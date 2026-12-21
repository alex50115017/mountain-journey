
/* =========================================
   山中旅人 Mountain Journey
   登山申請入口管理 V1.0
========================================= */

export const PERMITS_VERSION = "2.0.0";

const OFFICIAL_URL = "https://hike.taiwan.gov.tw/";

export const PERMIT_PORTALS = Object.freeze([
    {
        id: "central",
        name: "臺灣登山申請一站式服務網",
        url: OFFICIAL_URL
    },
    {
        id: "taroko",
        name: "太魯閣國家公園",
        url: OFFICIAL_URL
    },
    {
        id: "sheipa",
        name: "雪霸國家公園",
        url: OFFICIAL_URL
    },
    {
        id: "yushan",
        name: "玉山國家公園",
        url: OFFICIAL_URL
    },
    {
        id: "forest",
        name: "林業及自然保育署",
        url: OFFICIAL_URL
    },
    {
        id: "police",
        name: "警政署入山申請",
        url: OFFICIAL_URL
    },
    {
        id: "reserve",
        name: "自然保護及保留區",
        url: OFFICIAL_URL
    }
].map(item => Object.freeze({
    ...item,
    lastVerified: "2026-12-20",
    linkType: "official-portal"
})));

export function getPermitPortal(id) {
    return PERMIT_PORTALS.find(
        item => item.id === id
    ) || PERMIT_PORTALS[0];
}

export function getPermitPortals() {
    return [...PERMIT_PORTALS];
}

export function getPermitChecklist() {
    return [
        {
            id: "route-status",
            name: "確認登山路線開放狀態",
            completed: false
        },
        {
            id: "entry",
            name: "確認入園申請規定",
            completed: false
        },
        {
            id: "mountain",
            name: "確認入山申請規定",
            completed: false
        },
        {
            id: "accommodation",
            name: "確認山屋及營地申請規定",
            completed: false
        },
        {
            id: "deadline",
            name: "確認申請開放及截止日期",
            completed: false
        },
        {
            id: "approval",
            name: "確認申請審核結果",
            completed: false
        },
        {
            id: "payment",
            name: "確認是否需要繳費",
            completed: false
        }
    ];
}

export function getPermitDefaults() {
    return {
        portalId: "central",
        applicationStatus: "unchecked",
        applicationOpenDate: null,
        applicationDeadline: null,
        lotteryDate: null,
        paymentDeadline: null,
        applicationNumber: "",
        lastVerified: null,
        checklist: getPermitChecklist(),
        notes: ""
    };
}

/* =========================================
   STEP 07-4｜登山申請管理 V2.0
========================================= */

const PERMIT_TYPES = [
    '入園申請',
    '入山申請',
    '自然保留區申請',
    '自然保護區申請',
    '山屋申請',
    '營地申請',
    '林道通行申請',
    '其他申請'
];

const PERMIT_STATUSES = [
    '尚未確認',
    '待申請',
    '已送件',
    '審核／抽籤中',
    '已核准',
    '未中籤',
    '未核准',
    '免申請',
    '已取消'
];

const PERMIT_DAY = 86400000;

const permitToday = () =>
    new Date(Date.now() + 8 * 3600000)
        .toISOString().slice(0, 10);

const permitDateValue = value =>
    Date.parse(value + 'T00:00:00Z');

const permitEsc = value => String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

function safePermitUrl(value) {

    try {

        const url = new URL(value);

        return url.protocol === 'https:'
            ? url.href
            : '';

    } catch {

        return '';
    }
}

/* 建立單筆申請 */

function newPermit() {

    return {
        ...getPermitDefaults(),

        id: crypto.randomUUID(),

        type: '入園申請',

        name: '',

        agency: '',

        applicationStatus: '尚未確認',

        accommodation: '',

        accommodationDate: '',

        paymentStatus: '尚未確認',

        customUrl: '',

        fee: '',

        notes: ''
    };
}

/* 日期倒數 */

function permitCountdown(date) {

    if (!date) return '尚未設定';

    const days = (
        permitDateValue(date) -
        permitDateValue(permitToday())
    ) / PERMIT_DAY;

    if (!Number.isFinite(days)) {
        return '日期未確認';
    }

    if (days === 0) return '今天';

    if (days > 0) {
        return `剩餘 ${days} 天`;
    }

    return `已過 ${Math.abs(days)} 天`;
}

/* 申請期限提示 */

function permitDeadlineText(item) {

    const status = item.applicationStatus;

    if ([
        '免申請',
        '已取消',
        '未中籤',
        '未核准'
    ].includes(status)) {

        return status;
    }

    if (status === '已核准') {

        if (
            item.paymentDeadline &&
            !['已繳費', '免繳費'].includes(
                item.paymentStatus
            )
        ) {

            return '繳費期限：' +
                permitCountdown(item.paymentDeadline);
        }

        return '已核准';
    }

    if ([
        '已送件',
        '審核／抽籤中'
    ].includes(status)) {

        return item.lotteryDate

            ? '抽籤日期：' +
                permitCountdown(item.lotteryDate)

            : '等待審核結果';
    }

    if (
        item.applicationOpenDate &&
        item.applicationOpenDate > permitToday()
    ) {

        return '距離開放申請：' +
            permitCountdown(item.applicationOpenDate);
    }

    if (item.applicationDeadline) {

        return '申請截止：' +
            permitCountdown(item.applicationDeadline);
    }

    return '尚未確認申請期限';
}

/* 申請摘要 */

export function permitSummary(plan) {

    const items = Array.isArray(plan.permits)
        ? plan.permits
        : [];

    if (!items.length) {

        return '<p>尚未建立登山申請事項。</p>';
    }

    const approved = items.filter(
        p => p.applicationStatus === '已核准'
    ).length;

    const exempt = items.filter(
        p => p.applicationStatus === '免申請'
    ).length;

    return `
        <article class="content-card"
            style="margin:16px 0">

            <h3>登山申請摘要</h3>

            <p>
                共 ${items.length} 項
                ｜已核准 ${approved} 項
                ｜免申請 ${exempt} 項
            </p>

            ${items.map(item => {

                const url = safePermitUrl(
                    item.customUrl ||
                    getPermitPortal(item.portalId).url
                );

                return `
                    <details style="margin:12px 0">

                        <summary>
                            ${permitEsc(
                                item.name || item.type
                            )}
                            ｜${permitEsc(
                                item.applicationStatus
                            )}
                        </summary>

                        <p>管理單位：
                            ${permitEsc(
                                item.agency || '未確認'
                            )}
                        </p>

                        <p>
                            ${permitEsc(
                                permitDeadlineText(item)
                            )}
                        </p>

                        <p>開放申請：
                            ${permitEsc(
                                item.applicationOpenDate ||
                                '未設定'
                            )}
                        </p>

                        <p>申請截止：
                            ${permitEsc(
                                item.applicationDeadline ||
                                '未設定'
                            )}
                        </p>

                        <p>抽籤日期：
                            ${permitEsc(
                                item.lotteryDate ||
                                '未設定'
                            )}
                        </p>

                        <p>繳費期限：
                            ${permitEsc(
                                item.paymentDeadline ||
                                '未設定'
                            )}
                        </p>

                        <p>繳費狀態：
                            ${permitEsc(
                                item.paymentStatus ||
                                '尚未確認'
                            )}
                        </p>

                        <p>申請編號：
                            ${permitEsc(
                                item.applicationNumber ||
                                '未填寫'
                            )}
                        </p>

                        <p>住宿地點：
                            ${permitEsc(
                                item.accommodation ||
                                '未設定'
                            )}
                        </p>

                        <p>住宿日期：
                            ${permitEsc(
                                item.accommodationDate ||
                                '未設定'
                            )}
                        </p>

                        <p>申請費用：
                            ${item.fee === '' ||
                              item.fee == null
                                ? '未填寫'
                                : 'NT$ ' +
                                    permitEsc(item.fee)}
                        </p>

                        <p>規定確認日期：
                            ${permitEsc(
                                item.lastVerified ||
                                '尚未確認'
                            )}
                        </p>

                        <p style="white-space:pre-wrap">
                            備註：${permitEsc(
                                item.notes || '無'
                            )}
                        </p>

                        ${url ? `
                            <a href="${permitEsc(url)}"
                                target="_blank"
                                rel="noopener noreferrer">
                                前往申請網站
                            </a>
                        ` : ''}

                    </details>
                `;

            }).join('')}

            <p>
                申請期限及狀態由使用者自行確認，
                不代表官方即時審核結果。
            </p>

        </article>
    `;
}

/* 申請管理編輯器 */

export function renderPermitManager(
    target,
    plan,
    options = {}
) {

    const draft = JSON.parse(
        JSON.stringify(
            Array.isArray(plan.permits)
                ? plan.permits
                : []
        )
    );

    let active = 0;

    function field(label, key, type = 'text') {

        const item = draft[active];

        return `
            <div class="form-group">

                <label for="permit-${key}">
                    ${label}
                </label>

                <input
                    id="permit-${key}"
                    type="${type}"
                    data-permit-field="${key}"
                    ${type === 'number'
                        ? 'min="0" step="1"'
                        : ''}
                    value="${permitEsc(item[key])}">

            </div>
        `;
    }

    function selectField(label, key, choices) {

        const item = draft[active];

        return `
            <div class="form-group">

                <label for="permit-${key}">
                    ${label}
                </label>

                <select
                    id="permit-${key}"
                    data-permit-field="${key}">

                    ${choices.map(choice => {

                        const value =
                            typeof choice === 'string'
                                ? choice
                                : choice.id;

                        const text =
                            typeof choice === 'string'
                                ? choice
                                : choice.name;

                        return `
                            <option
                                value="${permitEsc(value)}"
                                ${item[key] === value
                                    ? 'selected'
                                    : ''}>
                                ${permitEsc(text)}
                            </option>
                        `;

                    }).join('')}

                </select>

            </div>
        `;
    }

    function draw() {

        const item = draft[active];

        target.innerHTML = `

            <article class="content-card"
                style="margin-top:20px">

                <h2>登山申請管理</h2>

                <h3>${permitEsc(plan.name)}</h3>

                <p>
                    ${permitEsc(plan.startDate)}
                    ～ ${permitEsc(plan.endDate)}
                </p>

                <div class="stats-grid">

                    <article class="stat-card">

                        <p>待確認／待申請</p>

                        <h3>${draft.filter(p =>
                            [
                                '尚未確認',
                                '待申請'
                            ].includes(p.applicationStatus)
                        ).length} 項</h3>

                    </article>

                    <article class="stat-card">

                        <p>審核中</p>

                        <h3>${draft.filter(p =>
                            [
                                '已送件',
                                '審核／抽籤中'
                            ].includes(p.applicationStatus)
                        ).length} 項</h3>

                    </article>

                    <article class="stat-card">

                        <p>已核准</p>

                        <h3>${draft.filter(p =>
                            p.applicationStatus ===
                            '已核准'
                        ).length} 項</h3>

                    </article>

                </div>

                <div class="form-actions"
                    style="margin:16px 0">

                    <button type="button"
                        class="primary-button"
                        id="permitAdd">
                        ＋ 新增申請事項
                    </button>

                </div>

                ${!draft.length ? `

                    <div class="empty-state">
                        尚未建立申請事項。
                        請先確認登山路線所需申請。
                    </div>

                ` : `

                    <div class="form-group">

                        <label for="permitActive">
                            選擇申請事項
                        </label>

                        <select id="permitActive">

                            ${draft.map((p, index) => `

                                <option value="${index}"
                                    ${index === active
                                        ? 'selected'
                                        : ''}>
                                    ${index + 1}.
                                    ${permitEsc(
                                        p.name || p.type
                                    )}
                                </option>

                            `).join('')}

                        </select>

                    </div>

                    <form id="permitForm">

                        ${selectField(
                            '申請類型',
                            'type',
                            PERMIT_TYPES
                        )}

                        ${field(
                            '申請事項名稱',
                            'name'
                        )}

                        ${field(
                            '管理單位',
                            'agency'
                        )}

                        ${selectField(
                            '官方申請入口',
                            'portalId',
                            getPermitPortals()
                        )}

                        ${field(
                            '自訂申請網址（HTTPS）',
                            'customUrl',
                            'url'
                        )}

                        <p>
                            <a id="permitOfficialLink"
                                href="${permitEsc(
                                    safePermitUrl(
                                        item.customUrl ||
                                        getPermitPortal(
                                            item.portalId
                                        ).url
                                    )
                                ) || '#'}"
                                target="_blank"
                                rel="noopener noreferrer">
                                前往申請網站
                            </a>
                        </p>

                        ${selectField(
                            '申請狀態',
                            'applicationStatus',
                            PERMIT_STATUSES
                        )}

                        ${field(
                            '開放申請日期',
                            'applicationOpenDate',
                            'date'
                        )}

                        ${field(
                            '申請截止日期',
                            'applicationDeadline',
                            'date'
                        )}

                        ${field(
                            '抽籤日期',
                            'lotteryDate',
                            'date'
                        )}

                        ${field(
                            '繳費截止日期',
                            'paymentDeadline',
                            'date'
                        )}

                        <p id="permitCountdown"></p>

                        ${field(
                            '申請編號',
                            'applicationNumber'
                        )}

                        ${field(
                            '山屋／營地名稱',
                            'accommodation'
                        )}

                        ${field(
                            '住宿日期',
                            'accommodationDate',
                            'date'
                        )}

                        ${field(
                            '申請費用（NT$）',
                            'fee',
                            'number'
                        )}

                        ${selectField(
                            '繳費狀態',
                            'paymentStatus',
                            [
                                '尚未確認',
                                '待繳費',
                                '已繳費',
                                '免繳費'
                            ]
                        )}

                        ${field(
                            '最後確認規定日期',
                            'lastVerified',
                            'date'
                        )}

                        <article class="content-card"
                            style="margin:16px 0">

                            <h3>申請確認清單</h3>

                            ${(item.checklist || [])
                                .map((check, index) => `

                                <p>
                                    <label>

                                        <input
                                            type="checkbox"
                                            data-check="${index}"
                                            ${check.completed
                                                ? 'checked'
                                                : ''}>

                                        ${permitEsc(check.name)}

                                    </label>
                                </p>

                            `).join('')}

                        </article>

                        <div class="form-group">

                            <label for="permitNotes">
                                申請備註
                            </label>

                            <textarea
                                id="permitNotes"
                                data-permit-field="notes"
                                rows="5">${permitEsc(
                                    item.notes
                                )}</textarea>

                        </div>

                        <button type="button"
                            class="secondary-button"
                            id="permitDelete">
                            刪除此申請事項
                        </button>

                    </form>

                `}

                <div class="form-actions"
                    style="margin-top:20px">

                    <button type="button"
                        class="primary-button"
                        id="permitSave">
                        儲存全部申請事項
                    </button>

                    <button type="button"
                        class="secondary-button"
                        id="permitCancel">
                        取消
                    </button>

                </div>

                <p>
                    請以主管機關最新公告為準。
                    本功能不會自動提交申請。
                </p>

            </article>
        `;

        const form = target.querySelector('#permitForm');

        function valid() {

            if (form && !form.reportValidity()) {
                return false;
            }

            if (!item) return true;

            if (
                item.applicationOpenDate &&
                item.applicationDeadline &&
                item.applicationDeadline <
                    item.applicationOpenDate
            ) {

                alert('截止日期不可早於開放申請日期');

                return false;
            }

            if (
                item.customUrl &&
                !safePermitUrl(item.customUrl)
            ) {

                alert('請輸入有效的 HTTPS 網址');

                return false;
            }

            return true;
        }

        function refreshInfo() {

            if (!item) return;

            target.querySelector(
                '#permitCountdown'
            ).textContent =
                permitDeadlineText(item);

            const link = target.querySelector(
                '#permitOfficialLink'
            );

            const url = safePermitUrl(
                item.customUrl ||
                getPermitPortal(item.portalId).url
            );

            if (url) {

                link.href = url;

                link.hidden = false;

            } else {

                link.removeAttribute('href');

                link.hidden = true;
            }
        }

        target.querySelector('#permitAdd')
            .onclick = () => {

                if (!valid()) return;

                draft.push(newPermit());

                active = draft.length - 1;

                draw();
            };

        if (item && form) {

            form.addEventListener(
                'submit',
                event => event.preventDefault()
            );

            form.querySelectorAll('[data-permit-field]')
                .forEach(input => {

                    const update = () => {

                        item[input.dataset.permitField] =
                            input.value;

                        refreshInfo();
                    };

                    input.addEventListener(
                        'input', update
                    );

                    input.addEventListener(
                        'change', update
                    );
                });

            form.querySelectorAll('[data-check]')
                .forEach(input => {

                    input.onchange = () => {

                        item.checklist[
                            Number(input.dataset.check)
                        ].completed = input.checked;
                    };
                });

            target.querySelector('#permitActive')
                .onchange = event => {

                    if (!valid()) {

                        event.target.value = active;

                        return;
                    }

                    active = Number(event.target.value);

                    draw();
                };

            target.querySelector('#permitDelete')
                .onclick = () => {

                    if (!confirm(
                        '確定刪除此申請事項？'
                    )) return;

                    draft.splice(active, 1);

                    active = Math.max(0, active - 1);

                    draw();
                };

            refreshInfo();
        }

        target.querySelector('#permitSave')
            .onclick = () => {

                if (!valid()) return;

                for (let i = 0; i < draft.length; i++) {

                    const p = draft[i];

                    if (
                        (
                            p.applicationOpenDate &&
                            p.applicationDeadline &&
                            p.applicationDeadline <
                                p.applicationOpenDate
                        ) ||
                        (
                            p.customUrl &&
                            !safePermitUrl(p.customUrl)
                        ) ||
                        (
                            p.fee !== '' &&
                            p.fee != null &&
                            (
                                !Number.isInteger(
                                    Number(p.fee)
                                ) ||
                                Number(p.fee) < 0
                            )
                        )
                    ) {

                        active = i;

                        draw();

                        alert('請確認此筆申請資料');

                        return;
                    }
                }

                options.onSave?.(
                    JSON.parse(JSON.stringify(draft))
                );
            };

        target.querySelector('#permitCancel')
            .onclick = () => {

                if (confirm(
                    '取消編輯？未儲存的變更將不會保留。'
                )) {

                    options.onCancel?.();
                }
            };
    }

    draw();

    target.scrollIntoView({
        behavior: 'smooth',
        block: 'start'
    });
}
