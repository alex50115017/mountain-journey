
/* 山中旅人｜STEP 07-5 行前準備 V1.0 */

const esc = v => String(v ?? '').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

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

function template(index) {

    if (index === 6) return [];

    const a = [];

    const add = (g, n, k) =>
        n.forEach(x => a.push(make(x, g, k)));

    add(groups[0], [
        '登山背包',
        '登山鞋',
        '頭燈',
        '備用電池'
    ]);

    add(groups[1], [
        '排汗衣',
        '雨衣雨褲',
        '保暖衣物'
    ]);

    add(groups[3], [
        '行動糧'
    ], '食物及消耗品');

    add(groups[3], [
        '飲用水'
    ], '飲用水');

    add(groups[4], [
        '急救包',
        '離線地圖',
        '手機',
        '哨子',
        '緊急避難裝備'
    ]);

    add(groups[5], [
        '確認路線開放及申請規定',
        '確認天氣',
        '確認交通',
        '告知留守人員',
        '下載離線地圖'
    ], '行前確認');

    if (index >= 1) {
        add(groups[0], ['登山杖']);
        add(groups[4], ['行動電源']);
    }

    if (index >= 2) {
        add(groups[1], [
            '羽絨或保暖外套',
            '毛帽',
            '手套'
        ]);
    }

    if (index >= 3) {

        add(groups[1], ['備用衣物']);

        add(groups[5], [
            '確認住宿及供餐安排'
        ], '行前確認');

        add(groups[3], [
            '正餐'
        ], '食物及消耗品');
    }

    if (index === 3 || index === 5) {
        add(groups[2], ['睡袋', '睡墊']);
    }

    if (index === 5) {
        add(groups[2], [
            '帳篷',
            '爐具',
            '炊具',
            '瓦斯'
        ]);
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

    const known = x =>
        x.weight !== '' &&
        x.weight != null &&
        Number.isFinite(Number(x.weight)) &&
        Number(x.weight) >= 0;

    const sum = xs => xs.filter(known).reduce(
        (s, x) => s +
            Number(x.weight) * Number(x.quantity),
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

        unknown: carried.filter(x => !known(x)).length,

        parts: [
            sum(carried.filter(x =>
                x.owner === '個人' &&
                x.kind === '基礎裝備'
            )),
            sum(carried.filter(x =>
                x.owner === '個人' &&
                x.kind === '食物及消耗品'
            )),
            sum(carried.filter(x =>
                x.owner === '個人' &&
                x.kind === '飲用水'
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
            必要項目：${s.done} / ${s.total}
            （${s.percent}%）
            ｜全部已準備：${s.allDone} / ${s.all}
        </p>

        <progress
            max="100"
            value="${s.percent}"
            style="width:100%">
        </progress>

        <p>
            已知背包重量：${kg(s.weight)}
            ${s.unknown
                ? `（另有 ${s.unknown} 項重量未填）`
                : ''}
        </p>

        <p>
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
                                    ? '必要'
                                    : '選用'}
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

    let draft = JSON.parse(JSON.stringify(
        Array.isArray(plan.preparation)
            ? plan.preparation
            : []
    ));

    const others = (options.plans || []).filter(p =>
        p.id !== plan.id &&
        Array.isArray(p.preparation) &&
        p.preparation.length
    );

    const select = (key, values, value) => `
        <select data-key="${key}">

            ${values.map(v => `
                <option
                    ${v === value ? 'selected' : ''}
                    value="${esc(v)}">
                    ${esc(v)}
                </option>
            `).join('')}

        </select>
    `;

    const input = (
        key,
        value,
        type = 'text',
        extra = ''
    ) => `
        <input
            data-key="${key}"
            type="${type}"
            value="${esc(value)}"
            ${extra}>
    `;

    const check = (key, value, label) => `
        <label>
            <input
                type="checkbox"
                data-key="${key}"
                ${value ? 'checked' : ''}>
            ${label}
        </label>
    `;

    const valid = () => {

        if (!target.querySelector('form')
            .reportValidity()) {
            return false;
        }

        if (draft.some(x =>
            !x.name.trim() ||
            !Number.isInteger(Number(x.quantity)) ||
            Number(x.quantity) < 1 ||
            (
                x.weight !== '' &&
                (
                    !Number.isFinite(Number(x.weight)) ||
                    Number(x.weight) < 0
                )
            )
        )) {

            alert('請確認名稱、數量及重量');

            return false;
        }

        return true;
    };

    function draw() {

        target.innerHTML = `

            <article class="content-card"
                style="margin-top:20px">

                <h2>行前準備及裝備清單</h2>

                <h3>${esc(plan.name)}</h3>

                <div id="prepStats">
                    ${info(draft)}
                </div>

                <p>
                    範本僅供起始參考，
                    請依天氣、路線及住宿條件調整。
                    重量為自己實際背負的數量；
                    穿戴裝備可取消計入背包。
                </p>

                <div class="form-group">

                    <label>清單範本</label>

                    <select id="prepTemplate">

                        ${templates.map((v, i) => `
                            <option value="${i}">
                                ${v}
                            </option>
                        `).join('')}

                    </select>

                    <button
                        type="button"
                        id="prepApply"
                        class="secondary-button">
                        套用範本（取代清單）
                    </button>

                </div>

                ${others.length ? `

                    <div class="form-group">

                        <label>複製其他行程</label>

                        <select id="prepSource">

                            ${others.map((p, i) => `
                                <option value="${i}">
                                    ${esc(p.name)}
                                    ｜${esc(p.startDate)}
                                </option>
                            `).join('')}

                        </select>

                        <button
                            type="button"
                            id="prepCopy"
                            class="secondary-button">
                            複製清單（取代清單）
                        </button>

                    </div>

                ` : ''}

                <form id="prepForm">

                    ${groups.map(g => `

                        <section class="content-card"
                            style="margin:12px 0">

                            <h3>${g}</h3>

                            ${draft.map((x, i) =>
                                x.category !== g
                                ? ''
                                : `

                                <div
                                    data-index="${i}"
                                    class="content-card"
                                    style="margin:8px 0">

                                    <div class="form-group">

                                        ${check(
                                            'done',
                                            x.done,
                                            '已準備'
                                        )}

                                        ${check(
                                            'required',
                                            x.required,
                                            '必要項目'
                                        )}

                                    </div>

                                    <label>
                                        名稱
                                        ${input(
                                            'name',
                                            x.name,
                                            'text',
                                            'required'
                                        )}
                                    </label>

                                    <label>
                                        分類
                                        ${select(
                                            'category',
                                            groups,
                                            x.category
                                        )}
                                    </label>

                                    <label>
                                        重量類型
                                        ${select(
                                            'kind',
                                            kinds,
                                            x.kind
                                        )}
                                    </label>

                                    <label>
                                        分配
                                        ${select(
                                            'owner',
                                            [
                                                '個人',
                                                '團體公裝'
                                            ],
                                            x.owner
                                        )}
                                    </label>

                                    <label>
                                        數量
                                        ${input(
                                            'quantity',
                                            x.quantity,
                                            'number',
                                            'min="1" step="1" required'
                                        )}
                                    </label>

                                    <label>
                                        單件重量（g）
                                        ${input(
                                            'weight',
                                            x.weight,
                                            'number',
                                            'min="0" step="any"'
                                        )}
                                    </label>

                                    <p>
                                        ${check(
                                            'carried',
                                            x.carried,
                                            '計入背包重量'
                                        )}
                                    </p>

                                    <label>
                                        備註
                                        ${input(
                                            'notes',
                                            x.notes
                                        )}
                                    </label>

                                    <button
                                        type="button"
                                        data-remove="${i}"
                                        class="secondary-button">
                                        刪除項目
                                    </button>

                                </div>

                            `).join('')}

                            <button
                                type="button"
                                data-add="${g}"
                                class="secondary-button">
                                ＋ 新增項目
                            </button>

                        </section>

                    `).join('')}

                    <div class="form-actions">

                        <button
                            type="submit"
                            class="primary-button">
                            儲存行前準備
                        </button>

                        <button
                            type="button"
                            id="prepCancel"
                            class="secondary-button">
                            取消
                        </button>

                        <button
                            type="button"
                            id="prepReset"
                            class="secondary-button">
                            重設勾選進度
                        </button>

                    </div>

                </form>

            </article>
        `;

        const form = target.querySelector('form');

        form.addEventListener('input', e => {

            const el = e.target;
            const k = el.dataset.key;

            if (!k) return;

            const x = draft[Number(
                el.closest('[data-index]').dataset.index
            )];

            x[k] = el.type === 'checkbox'
                ? el.checked
                : el.value;

            target.querySelector('#prepStats')
                .innerHTML = info(draft);
        });

        form.addEventListener('change', e => {

            if (e.target.dataset.key === 'category') {
                draw();
            }
        });

        form.querySelectorAll('[data-add]')
            .forEach(b => b.onclick = () => {

                draft.push(make(
                    '',
                    b.dataset.add,
                    b.dataset.add === '行前確認'
                        ? '行前確認'
                        : '基礎裝備'
                ));

                draw();
            });

        form.querySelectorAll('[data-remove]')
            .forEach(b => b.onclick = () => {

                if (confirm('刪除此項目？')) {

                    draft.splice(
                        Number(b.dataset.remove),
                        1
                    );

                    draw();
                }
            });

        target.querySelector('#prepApply')
            .onclick = () => {

                if (
                    !draft.length ||
                    confirm('取代目前清單？')
                ) {

                    draft = template(Number(
                        target.querySelector(
                            '#prepTemplate'
                        ).value
                    ));

                    draw();
                }
            };

        const copy = target.querySelector('#prepCopy');

        if (copy) {

            copy.onclick = () => {

                if (
                    !draft.length ||
                    confirm('取代目前清單？')
                ) {

                    draft = others[Number(
                        target.querySelector(
                            '#prepSource'
                        ).value
                    )].preparation.map(x => ({
                        ...x,
                        id: crypto.randomUUID(),
                        done: false
                    }));

                    draw();
                }
            };
        }

        target.querySelector('#prepReset')
            .onclick = () => {

                if (confirm('清除所有已準備勾選？')) {

                    draft.forEach(x => x.done = false);

                    draw();
                }
            };

        target.querySelector('#prepCancel')
            .onclick = () => {

                if (confirm('取消未儲存變更？')) {
                    options.onCancel?.();
                }
            };

        form.onsubmit = e => {

            e.preventDefault();

            if (valid()) {

                options.onSave?.(
                    JSON.parse(JSON.stringify(draft))
                );
            }
        };
    }

    draw();

    target.scrollIntoView({
        behavior: 'smooth',
        block: 'start'
    });
}
