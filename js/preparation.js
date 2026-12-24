
/* 山中旅人｜行前準備 V2.0
   STEP 08-4 快速裝備清單 */

import {
    getGearCatalog,
    rememberGearItem,
    forgetGearItem,
    rememberGearWeights,
    applyRememberedWeights,
    getGearPresets,
    saveGearPreset,
    loadGearPreset,
    deleteGearPreset
} from './gear-presets.js';

const esc = v => String(v ?? '').replace(
    /[&<>"']/g,
    c => ({
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#39;'
    }[c])
);

const clone = v => JSON.parse(JSON.stringify(v));

const norm = v => String(v ?? '')
    .normalize('NFKC')
    .replace(/\s+/g, '')
    .toLowerCase();

const groups = [
    '背負及行走',
    '衣物及保暖',
    '住宿及炊事',
    '飲食及飲水',
    '安全及緊急',
    '行前確認',
    '其他'
];

const kinds = [
    '基礎裝備',
    '食物及消耗品',
    '飲用水',
    '行前確認'
];

const templates = [
    '郊山輕裝',
    '中級山單日',
    '百岳單攻',
    '百岳多日－山屋',
    '百岳多日－協作',
    '百岳多日－全自理',
    '自訂空白清單'
];

const make = (
    name = '',
    category = '其他',
    kind = '基礎裝備'
) => ({
    id: crypto.randomUUID(),
    name,
    category,
    kind,
    quantity: 1,
    weight: '',
    owner: '個人',
    required: true,
    done: false,
    carried: kind !== '行前確認',
    notes: ''
});

const known = v =>
    (typeof v === 'number' || typeof v === 'string') &&
    String(v).trim() !== '' &&
    Number.isFinite(Number(v)) &&
    Number(v) >= 0;

function template(index) {
    if (index === 6) return [];

    const a = [];

    const add = (g, names, k) =>
        names.forEach(n => a.push(make(n, g, k)));

    add(groups[0], [
        '登山背包', '登山鞋',
        '頭燈', '備用電池'
    ]);

    add(groups[1], [
        '排汗衣', '雨衣雨褲', '保暖衣物'
    ]);

    add(groups[3], ['行動糧'], kinds[1]);
    add(groups[3], ['飲用水'], kinds[2]);

    add(groups[4], [
        '急救包', '離線地圖',
        '手機', '哨子', '緊急避難裝備'
    ]);

    add(groups[5], [
        '確認路線開放及申請規定',
        '確認天氣',
        '確認交通',
        '告知留守人員',
        '下載離線地圖'
    ], kinds[3]);

    if (index >= 1) {
        add(groups[0], ['登山杖']);
        add(groups[4], ['行動電源']);
    }

    if (index >= 2) {
        add(groups[1], [
            '羽絨或保暖外套', '毛帽', '手套'
        ]);
    }

    if (index >= 3) {
        add(groups[1], ['備用衣物']);

        add(groups[5], [
            '確認住宿及供餐安排'
        ], kinds[3]);

        add(groups[3], ['正餐'], kinds[1]);
    }

    if (index === 3 || index === 5) {
        add(groups[2], ['睡袋', '睡墊']);
    }

    if (index === 5) {
        add(groups[2], ['帳篷', '爐具', '炊具']);
        add(groups[2], ['瓦斯'], kinds[1]);
    }

    a.filter(x =>
        ['登山鞋', '排汗衣'].includes(x.name)
    ).forEach(x => x.carried = false);

    return a;
}

function stats(items) {
    const required = items.filter(x => x.required);

    const done = required.filter(x => x.done).length;

    const carried = items.filter(x =>
        x.carried && x.kind !== '行前確認'
    );

    const sum = xs => xs
        .filter(x => known(x.weight))
        .reduce((s, x) =>
            s + Number(x.weight) * Number(x.quantity),
            0
        );

    return {
        done,
        total: required.length,
        allDone: items.filter(x => x.done).length,
        all: items.length,
        percent: required.length
            ? Math.round(done / required.length * 100)
            : 0,
        weight: sum(carried),
        unknown: carried.filter(
            x => !known(x.weight)
        ).length,
        parts: [
            sum(carried.filter(x =>
                x.owner === '個人' &&
                x.kind === kinds[0]
            )),
            sum(carried.filter(x =>
                x.owner === '個人' &&
                x.kind === kinds[1]
            )),
            sum(carried.filter(x =>
                x.owner === '個人' &&
                x.kind === kinds[2]
            )),
            sum(carried.filter(x =>
                x.owner === '團體公裝'
            ))
        ]
    };
}

const kg = g =>
    `${Number((g / 1000).toFixed(3))} kg`;

function info(items) {
    const s = stats(items);

    return `
        <p>
            必要項目：${s.done}/${s.total}
            （${s.percent}%）
            ｜全部已準備：${s.allDone}/${s.all}
        </p>

        <progress max="100"
            value="${s.percent}"
            style="width:100%">
        </progress>

        <h3>已知背包重量：${kg(s.weight)}</h3>

        ${s.unknown
            ? `<p>另有 ${s.unknown} 項重量未填</p>`
            : ''}

        <p style="font-size:13px">
            基礎裝備：${kg(s.parts[0])}
            ｜食物及消耗品：${kg(s.parts[1])}
            ｜飲用水：${kg(s.parts[2])}
            ｜分配公裝：${kg(s.parts[3])}
        </p>
    `;
}

export function preparationSummary(plan) {
    const a = plan.preparation;

    if (!Array.isArray(a) || !a.length) {
        return '<p>尚未建立行前準備清單。</p>';
    }

    return `
        <article class="content-card"
            style="margin:16px 0">

            <h3>行前準備摘要</h3>

            ${info(a)}

            ${groups.map(g => {
                const rows = a.filter(
                    x => x.category === g
                );

                return rows.length ? `
                    <details>
                        <summary>
                            ${esc(g)}
                            （${rows.filter(
                                x => x.done
                            ).length}/${rows.length}）
                        </summary>

                        ${rows.map(x => `
                            <p>
                                ${x.done ? '✓' : '□'}
                                ${esc(x.name)}
                                × ${esc(x.quantity)}
                                ｜${x.required
                                    ? '必要' : '選用'}
                                ｜${esc(x.owner)}
                            </p>
                        `).join('')}
                    </details>
                ` : '';
            }).join('')}

        </article>
    `;
}

export function renderPreparation(
    target,
    plan,
    options = {}
) {
    let draft = clone(
        Array.isArray(plan.preparation)
            ? plan.preparation : []
    );

    let editing = null;
    let selectedPreset = '';
    let selectedTemplate = '0';
    let catalogRows = [];
    let selectedCatalog = null;

    const others = (options.plans || []).filter(p =>
        p.id !== plan.id &&
        Array.isArray(p.preparation) &&
        p.preparation.length
    );

    const $ = selector =>
        target.querySelector(selector);

    const opts = (values, selected) =>
        values.map(v => `
            <option value="${esc(v)}"
                ${v === selected ? 'selected' : ''}>
                ${esc(v)}
            </option>
        `).join('');

    const button = (id, label, primary = false) => `
        <button type="button"
            id="${id}"
            class="${primary
                ? 'primary-button'
                : 'secondary-button'}">
            ${label}
        </button>
    `;

    function action(fn) {
        try {
            fn();
        } catch (error) {
            alert('操作失敗：' + error.message);
        }
    }

    function validItem(x) {
        if (!norm(x.name)) {
            throw new Error('請輸入裝備名稱');
        }

        if (
            !Number.isSafeInteger(Number(x.quantity)) ||
            Number(x.quantity) < 1
        ) {
            throw new Error('數量必須為正整數');
        }

        if (
            x.weight != null &&
            String(x.weight).trim() !== '' &&
            !known(x.weight)
        ) {
            throw new Error('請確認裝備重量');
        }
    }

    function validDraft() {
        draft.forEach(validItem);
    }

    function replaceList(items) {
        if (
            draft.length &&
            !confirm('取代目前行程的裝備清單？')
        ) return;

        draft = items;
        editing = null;
        clearInput();
        renderList();
        renderCatalog();
    }

    target.innerHTML = `
        <style>
            .mj-prep-grid {
                display:grid;
                grid-template-columns:
                    minmax(240px, 1fr)
                    minmax(0, 1.6fr);
                gap:16px;
                align-items:start;
            }

            .mj-prep-fields {
                display:grid;
                grid-template-columns:1fr 1fr;
                gap:10px;
            }

            .mj-prep-row {
                display:flex;
                align-items:center;
                flex-wrap:wrap;
                gap:8px;
                padding:10px 0;
                border-bottom:1px solid #dce5eb;
            }

            .mj-prep-row button {
                width:auto !important;
                padding:6px 10px;
                font-size:13px;
                margin:0;
            }

            .mj-prep-name {
                flex:1;
                min-width:90px;
                overflow-wrap:anywhere;
            }

            .mj-prep-name input {
                width:auto !important;
                margin-right:6px;
            }

            .mj-prep-catalog {
                max-height:360px;
                overflow-y:auto;
            }

            .mj-prep-grid label {
                display:block;
                margin:6px 0;
            }

            .mj-prep-grid input:not([type="checkbox"]),
            .mj-prep-grid select {
                width:100%;
                box-sizing:border-box;
            }

            .mj-prep-actions {
                display:flex;
                flex-wrap:wrap;
                gap:8px;
                margin:10px 0;
            }

            .mj-prep-actions button {
                width:auto !important;
            }

            @media(max-width:760px) {
                .mj-prep-grid {
                    grid-template-columns:1fr;
                }
            }
        </style>

        <article class="content-card">

            <h2>行前準備及裝備清單</h2>
            <h3>${esc(plan.name)}</h3>

            <div id="prepStats"></div>

            <details open style="margin:12px 0">
                <summary>裝備範本</summary>

                <label>系統預設範本</label>

                <select id="prepTemplate">
                    ${templates.map((v, i) => `
                        <option value="${i}">
                            ${esc(v)}
                        </option>
                    `).join('')}
                </select>

                <div class="mj-prep-actions">
                    ${button('prepApply', '套用系統範本')}
                </div>

                <label>我的常用範本</label>
                <select id="prepPersonalPreset"></select>

                <div class="mj-prep-actions">
                    ${button('prepLoadPreset', '套用')}
                    ${button('prepSavePreset', '另存新範本')}
                    ${button('prepUpdatePreset', '更新')}
                    ${button('prepDeletePreset', '刪除')}
                </div>

                ${others.length ? `
                    <label>複製其他行程</label>

                    <select id="prepSource">
                        ${others.map((p, i) => `
                            <option value="${i}">
                                ${esc(p.name)}
                                ｜${esc(p.startDate)}
                            </option>
                        `).join('')}
                    </select>

                    <div class="mj-prep-actions">
                        ${button('prepCopy', '複製清單')}
                    </div>
                ` : ''}
            </details>

            <div class="mj-prep-grid">

                <section class="content-card">

                    <h3 id="prepEditorTitle">
                        快速新增裝備
                    </h3>

                    <form id="prepQuickForm">

                        <label>
                            裝備名稱
                            <input id="prepName"
                                required
                                autocomplete="off"
                                placeholder="例如：登山杖">
                        </label>

                        <div class="mj-prep-fields">

                            <label>
                                單件重量（g）
                                <input id="prepWeight"
                                    type="number"
                                    min="0"
                                    step="any"
                                    placeholder="選填">
                            </label>

                            <label>
                                數量
                                <input id="prepQty"
                                    type="number"
                                    min="1"
                                    step="1"
                                    value="1"
                                    required>
                            </label>

                        </div>

                        <details id="prepAdvanced">

                            <summary>進階設定</summary>

                            <label>
                                分類
                                <select id="prepCategory">
                                    ${opts(groups, '其他')}
                                </select>
                            </label>

                            <label>
                                重量類型
                                <select id="prepKind">
                                    ${opts(kinds, kinds[0])}
                                </select>
                            </label>

                            <label>
                                分配
                                <select id="prepOwner">
                                    ${opts(
                                        ['個人', '團體公裝'],
                                        '個人'
                                    )}
                                </select>
                            </label>

                            <label>
                                <input type="checkbox"
                                    id="prepRequired"
                                    checked>
                                必要項目
                            </label>

                            <label>
                                <input type="checkbox"
                                    id="prepCarried"
                                    checked>
                                計入背包重量
                            </label>

                            <label>
                                備註
                                <input id="prepNotes">
                            </label>

                        </details>

                        <div class="mj-prep-actions">

                            <button type="submit"
                                id="prepAdd"
                                class="primary-button">
                                ＋ 新增裝備
                            </button>

                            ${button(
                                'prepClear',
                                '清除／取消編輯'
                            )}

                        </div>

                    </form>

                    <hr>

                    <h3>常用裝備紀錄</h3>

                    <p style="font-size:13px">
                        輸入名稱即可搜尋。
                        點擊加入可直接放入本次清單。
                    </p>

                    <input id="prepSearch"
                        placeholder="搜尋曾建立的裝備">

                    <div id="prepCatalog"
                        class="mj-prep-catalog">
                    </div>

                </section>

                <section class="content-card">

                    <h3>本次行程裝備</h3>

                    <div id="prepList"></div>

                    <div class="mj-prep-actions">
                        ${button(
                            'prepRemember',
                            '記住本次裝備重量'
                        )}

                        ${button(
                            'prepApplyWeights',
                            '補入已記憶重量'
                        )}

                        ${button(
                            'prepReset',
                            '重設勾選'
                        )}
                    </div>

                </section>

            </div>

            <p style="font-size:13px">
                常用裝備會儲存在目前瀏覽器。
                食物、飲水、公裝及行前確認不會
                自動記憶為個人基礎裝備。
            </p>

            <div class="mj-prep-actions">
                ${button(
                    'prepSave',
                    '儲存行前準備',
                    true
                )}

                ${button('prepCancel', '取消')}
            </div>

        </article>
    `;

    function clearInput() {
        editing = null;
        selectedCatalog = null;

        $('#prepQuickForm').reset();

        $('#prepCategory').value = '其他';
        $('#prepAdvanced').open = false;

        $('#prepEditorTitle').textContent =
            '快速新增裝備';

        $('#prepAdd').textContent = '＋ 新增裝備';
    }

    function fillInput(item) {
        $('#prepName').value = item.name;
        $('#prepWeight').value = item.weight ?? '';
        $('#prepQty').value = item.quantity || 1;

        $('#prepCategory').value =
            groups.includes(item.category)
                ? item.category : '其他';

        $('#prepKind').value =
            kinds.includes(item.kind)
                ? item.kind : kinds[0];

        $('#prepOwner').value =
            item.owner || '個人';

        $('#prepRequired').checked =
            item.required !== false;

        $('#prepCarried').checked =
            item.carried !== false;

        $('#prepNotes').value = item.notes || '';
    }

    function renderList() {
        $('#prepStats').innerHTML = info(draft);

        const list = $('#prepList');

        if (!draft.length) {
            list.innerHTML = `
                <p>尚未新增裝備。</p>
                <p>請使用快速新增或套用範本。</p>
            `;
            return;
        }

        list.innerHTML = groups.map(g => {
            const rows = draft.map((x, i) => ({
                x, i
            })).filter(({ x }) =>
                (groups.includes(x.category)
                    ? x.category : '其他') === g
            );

            if (!rows.length) return '';

            return `
                <h4 style="margin:16px 0 4px">
                    ${esc(g)}（${rows.length}）
                </h4>

                ${rows.map(({ x, i }) => `
                    <div class="mj-prep-row">

                        <label class="mj-prep-name"
                            style="${x.done
                                ? 'text-decoration:line-through;opacity:.65'
                                : ''}">

                            <input type="checkbox"
                                data-done="${i}"
                                ${x.done ? 'checked' : ''}>

                            ${esc(x.name)}

                        </label>

                        <span style="font-size:13px">
                            ×${esc(x.quantity)}
                        </span>

                        <span style="font-size:13px">
                            ${x.kind === kinds[3]
                                ? '確認事項'
                                : known(x.weight)
                                    ? `${Number(x.weight) *
                                        Number(x.quantity)} g`
                                    : '未填重量'}
                        </span>

                        ${!x.carried &&
                            x.kind !== kinds[3]
                            ? '<small>不計重</small>'
                            : ''}

                        ${x.owner === '團體公裝'
                            ? '<small>公裝</small>'
                            : ''}

                        <button type="button"
                            data-edit="${i}"
                            class="secondary-button">
                            編輯
                        </button>

                        <button type="button"
                            data-remove="${i}"
                            class="secondary-button">
                            移除
                        </button>

                    </div>
                `).join('')}
            `;
        }).join('');

        list.querySelectorAll('[data-done]')
            .forEach(el => el.onchange = () => {
                draft[Number(el.dataset.done)].done =
                    el.checked;

                renderList();
            });

        list.querySelectorAll('[data-edit]')
            .forEach(el => el.onclick = () => {
                const item =
                    draft[Number(el.dataset.edit)];

                editing = item.id;
                selectedCatalog = null;

                fillInput(item);

                $('#prepEditorTitle').textContent =
                    '編輯裝備';

                $('#prepAdd').textContent =
                    '儲存修改';

                $('#prepName').focus();
            });

        list.querySelectorAll('[data-remove]')
            .forEach(el => el.onclick = () => {
                const i = Number(el.dataset.remove);

                if (!confirm(
                    `移除「${draft[i].name}」？`
                )) return;

                if (editing === draft[i].id) {
                    clearInput();
                }

                draft.splice(i, 1);

                renderList();
                renderCatalog();
            });
    }

    function renderCatalog() {
        const keyword =
            $('#prepSearch').value.trim() ||
            $('#prepName').value.trim();

        catalogRows = getGearCatalog(keyword);

        const box = $('#prepCatalog');

        if (!catalogRows.length) {
            box.innerHTML =
                '<p>沒有符合的常用裝備，可直接新增。</p>';
            return;
        }

        box.innerHTML = catalogRows.map((x, i) => {
            const exists = draft.some(item =>
                norm(item.name) === norm(x.name) &&
                item.owner === '個人'
            );

            return `
                <div class="mj-prep-row">

                    <span class="mj-prep-name">
                        ${esc(x.name)}
                        <small>
                            ${known(x.weight)
                                ? `${x.weight} g`
                                : '未填重量'}
                        </small>
                    </span>

                    <button type="button"
                        data-pick="${i}"
                        class="secondary-button">
                        帶入
                    </button>

                    <button type="button"
                        data-use="${i}"
                        class="secondary-button"
                        ${exists ? 'disabled' : ''}>
                        ${exists ? '已加入' : '＋ 加入'}
                    </button>

                    <button type="button"
                        data-forget="${i}"
                        class="secondary-button">
                        刪除紀錄
                    </button>

                </div>
            `;
        }).join('');

        box.querySelectorAll('[data-pick]')
            .forEach(el => el.onclick = () => {
                clearInput();

                selectedCatalog = clone(
                    catalogRows[Number(el.dataset.pick)]
                );

                fillInput(selectedCatalog);
            });

        box.querySelectorAll('[data-use]')
            .forEach(el => el.onclick = () => action(() => {
                const item = clone(
                    catalogRows[Number(el.dataset.use)]
                );

                if (draft.some(x =>
                    norm(x.name) === norm(item.name) &&
                    x.owner === '個人'
                )) return;

                draft.push({
                    ...make(),
                    ...item,
                    id: crypto.randomUUID(),
                    done: false
                });

                renderList();
                renderCatalog();
            }));

        box.querySelectorAll('[data-forget]')
            .forEach(el => el.onclick = () => action(() => {
                const item =
                    catalogRows[Number(el.dataset.forget)];

                if (!confirm(
                    `刪除「${item.name}」的常用紀錄？` +
                    '既有行程不會受到影響。'
                )) return;

                forgetGearItem(item.name);
                renderCatalog();
            }));
    }

    function refreshPresets() {
        const presets = getGearPresets();

        $('#prepPersonalPreset').innerHTML = `
            <option value="">請選擇常用範本</option>

            ${presets.map(x => `
                <option value="${esc(x.id)}">
                    ${esc(x.name)}
                    （${x.items.length} 項）
                </option>
            `).join('')}
        `;

        $('#prepPersonalPreset').value =
            selectedPreset;
    }

    $('#prepName').oninput = () => action(() => {
        renderCatalog();
    });

    $('#prepSearch').oninput = () => action(() => {
        renderCatalog();
    });

    $('#prepKind').onchange = () => {
        if ($('#prepKind').value === kinds[3]) {
            $('#prepCategory').value = '行前確認';
            $('#prepCarried').checked = false;
        }
    };

    $('#prepClear').onclick = () => action(() => {
        clearInput();
        renderCatalog();
    });

    $('#prepQuickForm').onsubmit = e => {
        e.preventDefault();

        action(() => {
            const old = editing
                ? draft.find(x => x.id === editing)
                : null;

            const item = {
                ...(old || make()),
                name: $('#prepName').value.trim(),
                weight: $('#prepWeight').value === ''
                    ? ''
                    : Number($('#prepWeight').value),
                quantity: Number($('#prepQty').value),
                category: $('#prepCategory').value,
                kind: $('#prepKind').value,
                owner: $('#prepOwner').value,
                required: $('#prepRequired').checked,
                carried: $('#prepCarried').checked,
                notes: $('#prepNotes').value
            };

            if (item.kind === kinds[3]) {
                item.carried = false;
                item.weight = '';
            }

            validItem(item);

            const duplicate = draft.find(x =>
                x.id !== item.id &&
                norm(x.name) === norm(item.name) &&
                x.owner === item.owner
            );

            if (duplicate) {
                throw new Error(
                    '本次清單已有同名裝備，請直接編輯數量'
                );
            }

            if (!old && item.owner === '個人' &&
                item.kind === kinds[0]) {

                const saved = getGearCatalog().find(
                    x => norm(x.name) === norm(item.name)
                );

                if (
                    saved &&
                    known(saved.weight) &&
                    known(item.weight) &&
                    Number(saved.weight) !==
                        Number(item.weight)
                ) {
                    if (confirm(
                        '此裝備已有不同的常用重量，' +
                        '是否更新常用紀錄？'
                    )) {
                        rememberGearItem(item);
                    }
                } else {
                    rememberGearItem(item);
                }
            }

            if (old) {
                draft = draft.map(x =>
                    x.id === old.id ? item : x
                );
            } else {
                draft.push(item);
            }

            clearInput();
            $('#prepSearch').value = '';

            renderList();
            renderCatalog();

            $('#prepName').focus();
        });
    };

    $('#prepTemplate').onchange = e => {
        selectedTemplate = e.target.value;
    };

    $('#prepApply').onclick = () => action(() => {
        replaceList(
            applyRememberedWeights(
                template(Number(selectedTemplate))
            )
        );
    });

    $('#prepPersonalPreset').onchange = e => {
        selectedPreset = e.target.value;
    };

    $('#prepLoadPreset').onclick = () => action(() => {
        if (!selectedPreset) {
            throw new Error('請先選擇常用範本');
        }

        replaceList(loadGearPreset(selectedPreset));
    });

    $('#prepSavePreset').onclick = () => action(() => {
        validDraft();

        const name = prompt('請輸入常用範本名稱');

        if (!name?.trim()) return;

        const preset = saveGearPreset(name, draft);

        selectedPreset = preset.id;
        refreshPresets();

        alert('常用範本已儲存');
    });

    $('#prepUpdatePreset').onclick = () => action(() => {
        if (!selectedPreset) {
            throw new Error('請先選擇常用範本');
        }

        validDraft();

        const old = getGearPresets().find(
            x => x.id === selectedPreset
        );

        if (!old) {
            throw new Error('找不到指定範本');
        }

        const name = prompt(
            '確認或修改範本名稱',
            old.name
        );

        if (!name?.trim()) return;

        if (!confirm('以目前清單更新範本？')) return;

        saveGearPreset(name, draft, selectedPreset);

        refreshPresets();

        alert('範本已更新');
    });

    $('#prepDeletePreset').onclick = () => action(() => {
        if (!selectedPreset) {
            throw new Error('請先選擇常用範本');
        }

        if (!confirm('刪除所選範本？')) return;

        deleteGearPreset(selectedPreset);

        selectedPreset = '';
        refreshPresets();
    });

    if ($('#prepCopy')) {
        $('#prepCopy').onclick = () => action(() => {
            const source =
                others[Number($('#prepSource').value)];

            replaceList(
                clone(source.preparation).map(x => ({
                    ...x,
                    id: crypto.randomUUID(),
                    done: false
                }))
            );
        });
    }

    $('#prepRemember').onclick = () => action(() => {
        validDraft();

        if (!confirm(
            '將本次個人基礎裝備重量記為常用重量？'
        )) return;

        const count = rememberGearWeights(draft);

        renderCatalog();

        alert(`已記住 ${count} 項裝備重量`);
    });

    $('#prepApplyWeights').onclick = () => action(() => {
        draft = applyRememberedWeights(draft, false);
        renderList();
    });

    $('#prepReset').onclick = () => {
        if (!confirm('重設全部準備進度？')) return;

        draft.forEach(x => x.done = false);
        renderList();
    };

    $('#prepSave').onclick = () => action(() => {
        if (
            editing !== null ||
            $('#prepName').value.trim()
        ) {
            throw new Error(
                '尚有未完成的裝備輸入，請先新增、儲存修改或清除'
            );
        }

        validDraft();

        options.onSave?.(clone(draft));
    });

    $('#prepCancel').onclick = () => {
        if (confirm(
            '取消本次行程清單的未儲存變更？' +
            '已建立的常用裝備及範本仍會保留。'
        )) {
            options.onCancel?.();
        }
    };

    renderList();
    action(() => refreshPresets());
    action(() => renderCatalog());

    target.scrollIntoView({
        behavior: 'smooth',
        block: 'start'
    });
}
