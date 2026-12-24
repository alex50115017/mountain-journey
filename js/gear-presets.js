
/* =========================================
   山中旅人 Mountain Journey
   個人裝備記憶及常用範本 V1.0
   STEP 08-2
========================================= */

const KEY = 'mj_gear_presets_v1';

const clone = value =>
    JSON.parse(JSON.stringify(value));

const norm = value =>
    String(value ?? '')
        .normalize('NFKC')
        .replace(/\s+/g, '')
        .toLowerCase();

/* 讀取個人設定 */

function read() {

    const raw = localStorage.getItem(KEY);

    if (raw === null) {

        return {
            version: 1,
            weights: [],
            presets: []
        };
    }

    const data = JSON.parse(raw);

    if (
        data?.version !== 1 ||
        !Array.isArray(data.weights) ||
        !Array.isArray(data.presets)
    ) {
        throw new Error('個人裝備設定格式異常');
    }

    return data;
}

/* 儲存個人設定 */

function save(data) {

    localStorage.setItem(
        KEY,
        JSON.stringify(data)
    );

    return true;
}

/* 確認重量是否有效 */

function knownWeight(value) {

    return (
        (
            typeof value === 'number' ||
            typeof value === 'string'
        ) &&
        String(value).trim() !== '' &&
        Number.isFinite(Number(value)) &&
        Number(value) >= 0
    );
}

/* 取得常用裝備重量 */

export function getRememberedWeights() {

    return clone(read().weights);
}

/* 記住本次清單的基礎裝備重量 */

export function rememberGearWeights(items) {

    if (!Array.isArray(items)) {
        throw new Error('裝備清單格式錯誤');
    }

    const data = read();

    const weights = new Map(
        data.weights.map(item => [
            norm(item.name),
            item
        ])
    );

    const candidates = new Map();

    for (const item of items) {

        if (
            item.kind !== '基礎裝備' ||
            !norm(item.name) ||
            !knownWeight(item.weight)
        ) {
            continue;
        }

        const key = norm(item.name);
        const weight = Number(item.weight);

        if (
            candidates.has(key) &&
            candidates.get(key).weight !== weight
        ) {
            throw new Error(
                `同名裝備重量不同：${item.name}，請先區分名稱`
            );
        }

        candidates.set(key, {
            name: String(item.name).trim(),
            weight
        });
    }

    for (const [key, item] of candidates) {

        weights.set(key, {
            ...item,
            updatedAt: new Date().toISOString()
        });
    }

    data.weights = [...weights.values()];

    save(data);

    return candidates.size;
}

/* 自動帶入個人裝備重量 */

export function applyRememberedWeights(
    items,
    overwrite = false
) {

    const weights = new Map(
        read().weights.map(item => [
            norm(item.name),
            item.weight
        ])
    );

    return items.map(item => {

        const next = clone(item);

        if (
            next.kind !== '基礎裝備'
        ) {
            return next;
        }

        const weight = weights.get(
            norm(next.name)
        );

        if (
            knownWeight(weight) &&
            (
                overwrite ||
                !knownWeight(next.weight)
            )
        ) {
            next.weight = weight;
        }

        return next;
    });
}

/* 刪除個人裝備重量記憶 */

export function forgetGearWeight(name) {

    const data = read();

    const next = data.weights.filter(
        item => norm(item.name) !== norm(name)
    );

    if (
        next.length === data.weights.length
    ) {
        return false;
    }

    data.weights = next;

    save(data);

    return true;
}

/* 取得常用範本 */

export function getGearPresets() {

    return clone(read().presets);
}

/* 儲存常用範本 */

export function saveGearPreset(
    name,
    items,
    id = null
) {

    name = String(name ?? '').trim();

    if (!name) {
        throw new Error('請輸入範本名稱');
    }

    if (
        !Array.isArray(items) ||
        !items.length
    ) {
        throw new Error('裝備清單不可為空');
    }

    if (items.some(item =>
        !norm(item.name) ||
        !Number.isInteger(Number(item.quantity)) ||
        Number(item.quantity) < 1 ||
        (
            item.weight != null &&
            String(item.weight).trim() !== '' &&
            !knownWeight(item.weight)
        )
    )) {
        throw new Error('請確認裝備名稱、數量及重量');
    }

    const data = read();

    const index = id
        ? data.presets.findIndex(
            item => item.id === id
        )
        : -1;

    if (id && index < 0) {
        throw new Error('找不到指定範本');
    }

    if (data.presets.some(item =>
        item.id !== id &&
        norm(item.name) === norm(name)
    )) {
        throw new Error('已有相同名稱的範本');
    }

    const now = new Date().toISOString();

    const preset = {
        id: id || crypto.randomUUID(),

        name,

        items: clone(items).map(item => ({
            ...item,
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

/* 套用個人常用範本 */

export function loadGearPreset(id) {

    const preset = read().presets.find(
        item => item.id === id
    );

    if (!preset) {
        throw new Error('找不到指定範本');
    }

    const items = clone(preset.items).map(
        item => ({
            ...item,
            id: crypto.randomUUID(),
            done: false
        })
    );

    return applyRememberedWeights(
        items,
        true
    );
}

/* 刪除常用範本 */

export function deleteGearPreset(id) {

    const data = read();

    const next = data.presets.filter(
        item => item.id !== id
    );

    if (
        next.length === data.presets.length
    ) {
        return false;
    }

    data.presets = next;

    save(data);

    return true;
}
