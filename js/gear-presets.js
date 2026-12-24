
/* 山中旅人｜個人裝備及常用範本 V2.0 */

const KEY = 'mj_gear_presets_v1';

const clone = v => JSON.parse(JSON.stringify(v));

const norm = v => String(v ?? '')
    .normalize('NFKC')
    .replace(/\s+/g, '')
    .toLowerCase();

const known = v =>
    (typeof v === 'number' || typeof v === 'string') &&
    String(v).trim() !== '' &&
    Number.isFinite(Number(v)) &&
    Number(v) >= 0;

function read() {
    const raw = localStorage.getItem(KEY);

    const data = raw === null
        ? { version: 1, weights: [], presets: [] }
        : JSON.parse(raw);

    if (
        data.version !== 1 ||
        !Array.isArray(data.weights) ||
        !Array.isArray(data.presets)
    ) {
        throw new Error('裝備資料格式異常');
    }

    if (!Array.isArray(data.catalog)) {
        data.catalog = data.weights.map(x => ({
            name: x.name,
            weight: x.weight,
            category: '其他',
            kind: '基礎裝備',
            quantity: 1,
            carried: true,
            required: true,
            notes: '',
            owner: '個人'
        }));
    }

    return data;
}

function save(data) {
    localStorage.setItem(KEY, JSON.stringify(data));
}

function validate(item) {
    if (!norm(item.name)) {
        throw new Error('請輸入裝備名稱');
    }

    if (
        !Number.isSafeInteger(Number(item.quantity)) ||
        Number(item.quantity) < 1
    ) {
        throw new Error('數量必須為正整數');
    }

    if (
        item.weight != null &&
        String(item.weight).trim() !== '' &&
        !known(item.weight)
    ) {
        throw new Error('重量必須為非負數');
    }
}

function putCatalog(data, item) {
    validate(item);

    if (
        item.kind !== '基礎裝備' ||
        item.owner !== '個人'
    ) return false;

    const key = norm(item.name);

    const old = data.catalog.find(
        x => norm(x.name) === key
    );

    const weight = known(item.weight)
        ? Number(item.weight)
        : known(old?.weight)
            ? Number(old.weight)
            : '';

    const next = {
        name: String(item.name).trim(),
        category: item.category || '其他',
        kind: '基礎裝備',
        owner: '個人',
        quantity: 1,
        weight,
        carried: item.carried !== false,
        required: item.required !== false,
        notes: String(item.notes ?? ''),
        updatedAt: new Date().toISOString()
    };

    data.catalog = data.catalog.filter(
        x => norm(x.name) !== key
    );

    data.catalog.push(next);

    if (known(weight)) {
        data.weights = data.weights.filter(
            x => norm(x.name) !== key
        );

        data.weights.push({
            name: next.name,
            weight,
            updatedAt: next.updatedAt
        });
    }

    return true;
}

export function rememberGearItem(item) {
    const data = read();

    const result = putCatalog(data, item);

    if (result) save(data);

    return result;
}

export function getGearCatalog(keyword = '') {
    const q = norm(keyword);

    return clone(
        read().catalog
            .filter(x => norm(x.name).includes(q))
            .sort((a, b) =>
                a.name.localeCompare(b.name, 'zh-Hant')
            )
    );
}

export function forgetGearItem(name) {
    const data = read();
    const key = norm(name);

    data.catalog = data.catalog.filter(
        x => norm(x.name) !== key
    );

    data.weights = data.weights.filter(
        x => norm(x.name) !== key
    );

    save(data);
    return true;
}

export function getRememberedWeights() {
    return clone(read().weights);
}

export function rememberGearWeights(items) {
    const data = read();
    const candidates = new Map();

    for (const item of items) {
        if (
            item.kind !== '基礎裝備' ||
            item.owner !== '個人' ||
            !known(item.weight)
        ) continue;

        const key = norm(item.name);

        if (
            candidates.has(key) &&
            Number(candidates.get(key).weight) !==
                Number(item.weight)
        ) {
            throw new Error(
                '同名裝備重量不同：' + item.name
            );
        }

        candidates.set(key, item);
    }

    for (const item of candidates.values()) {
        putCatalog(data, item);
    }

    save(data);

    return candidates.size;
}

export function applyRememberedWeights(
    items,
    overwrite = false
) {
    const weights = new Map(
        read().weights.map(x => [
            norm(x.name),
            x.weight
        ])
    );

    return clone(items).map(item => {
        if (
            item.kind !== '基礎裝備' ||
            item.owner !== '個人'
        ) return item;

        const weight = weights.get(norm(item.name));

        if (
            known(weight) &&
            (overwrite || !known(item.weight))
        ) {
            item.weight = weight;
        }

        return item;
    });
}

export function forgetGearWeight(name) {
    const data = read();
    const key = norm(name);

    data.weights = data.weights.filter(
        x => norm(x.name) !== key
    );

    data.catalog = data.catalog.map(x =>
        norm(x.name) === key
            ? { ...x, weight: '' }
            : x
    );

    save(data);
    return true;
}

export function getGearPresets() {
    return clone(read().presets);
}

export function saveGearPreset(name, items, id = null) {
    name = String(name ?? '').trim();

    if (!name) {
        throw new Error('請輸入範本名稱');
    }

    if (!Array.isArray(items) || !items.length) {
        throw new Error('裝備清單不可為空');
    }

    items.forEach(validate);

    const data = read();

    const index = id
        ? data.presets.findIndex(x => x.id === id)
        : -1;

    if (id && index < 0) {
        throw new Error('找不到指定範本');
    }

    if (data.presets.some(x =>
        x.id !== id && norm(x.name) === norm(name)
    )) {
        throw new Error('已有相同名稱的範本');
    }

    const now = new Date().toISOString();

    const preset = {
        id: id || crypto.randomUUID(),
        name,
        items: clone(items).map(x => ({
            ...x,
            done: false
        })),
        createdAt: index >= 0
            ? data.presets[index].createdAt
            : now,
        updatedAt: now
    };

    if (index >= 0) {
        data.presets[index] = preset;
    } else {
        data.presets.push(preset);
    }

    save(data);

    return clone(preset);
}

export function loadGearPreset(id) {
    const preset = read().presets.find(
        x => x.id === id
    );

    if (!preset) {
        throw new Error('找不到指定範本');
    }

    return applyRememberedWeights(
        clone(preset.items).map(x => ({
            ...x,
            id: crypto.randomUUID(),
            done: false
        })),
        true
    );
}

export function deleteGearPreset(id) {
    const data = read();

    data.presets = data.presets.filter(
        x => x.id !== id
    );

    save(data);
    return true;
}
