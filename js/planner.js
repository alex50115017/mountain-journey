
/* =========================================
   山中旅人 Mountain Journey
   STEP 07-5｜登山行程管理
========================================= */

import { renderRoutePicker } from './route-picker.js';

import {
    renderItinerary,
    itinerarySummary
} from './itinerary.js';

import {
    renderPermitManager,
    permitSummary
} from './permits.js';

import {
    renderPreparation,
    preparationSummary
} from './preparation.js';
import {
    renderTripWeather,
    weatherSummary,
    weatherReminderSummary
} from './trip-weather-panel.js';
const KEY = 'mj_planner_v1';

import {
    renderTripCompletion,
    completionSummary
} from './trip-completion.js';

import {
    findJourneyByPlanId,
    importCompletedTrip
} from './journeys.js';

const CATEGORIES = [
    '百岳',
    '小百岳',
    '中級山',
    '郊山',
    '縱走',
    '其他'
];

const STATUSES = [
    '待出發',
    '準備中',
    '已完成',
    '已取消'
];

const DAY = 86400000;

const today = () =>
    new Date(Date.now() + 8 * 3600000)
        .toISOString()
        .slice(0, 10);

const dateValue = value =>
    Date.parse(`${value}T00:00:00Z`);

const esc = value => String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

function readPlans() {

    const data = JSON.parse(
        localStorage.getItem(KEY) || '[]'
    );

    if (!Array.isArray(data)) {
        throw new Error('行程資料格式異常');
    }

    return data;
}

export function getPlans() {

    return JSON.parse(
        JSON.stringify(readPlans())
    );
}

function tripDays(start, end) {

    const result =
        (dateValue(end) - dateValue(start))
        / DAY + 1;

    return Number.isFinite(result)
        && result >= 1
        ? result
        : 0;
}

function countdown(plan) {

    if (plan.status === '已完成') {
        return '行程已完成';
    }

    if (plan.status === '已取消') {
        return '行程已取消';
    }

    const days =
        (dateValue(plan.startDate)
        - dateValue(today())) / DAY;

    if (!Number.isFinite(days)) {
        return '日期未確認';
    }

    if (days === 0) {
        return '今日出發';
    }

    if (days > 0) {
        return `距離出發 ${days} 天`;
    }

    if (
        dateValue(today()) <=
        dateValue(plan.endDate)
    ) {
        return '行程進行中';
    }

    return '行程日期已過，請更新狀態';
}

export function render(target) {

    let plans;

    try {

        plans = readPlans();

    } catch (error) {

        target.textContent =
            '無法讀取行程資料，請勿清除瀏覽器資料。';

        return;
    }

    let query = '';
    let statusFilter = '全部';

    function save(next) {

        try {

            localStorage.setItem(
                KEY,
                JSON.stringify(next)
            );

            plans = next;

            return true;

        } catch (error) {

            alert('儲存失敗：' + error.message);

            return false;
        }
    }

    /* 行程管理首頁 */

    function showList() {

        const pending = plans.filter(
            p => p.status === '待出發'
        ).length;

        const preparing = plans.filter(
            p => p.status === '準備中'
        ).length;

        const completed = plans.filter(
            p => p.status === '已完成'
        ).length;

        target.innerHTML = `

            <div class="section-heading">

                <p>
                    規劃每一段即將展開的山林旅程。
                </p>

                <button
                    type="button"
                    class="primary-button"
                    id="plannerAdd">
                    ＋ 新增登山行程
                </button>

            </div>

            <div class="stats-grid">

                <article class="stat-card">
                    <p>待出發</p>
                    <h3>${pending} 趟</h3>
                </article>

                <article class="stat-card">
                    <p>準備中</p>
                    <h3>${preparing} 趟</h3>
                </article>

                <article class="stat-card">
                    <p>已完成</p>
                    <h3>${completed} 趟</h3>
                </article>

            </div>

            <article class="content-card">

                <div class="form-group">

                    <label for="plannerSearch">
                        搜尋登山行程
                    </label>

                    <input
                        type="search"
                        id="plannerSearch"
                        placeholder="輸入山岳或行程名稱"
                        value="${esc(query)}">

                </div>

                <div class="form-group">

                    <label for="plannerFilter">
                        行程狀態
                    </label>

                    <select id="plannerFilter">

                        ${['全部', ...STATUSES]
                            .map(s => `
                                <option
                                    value="${s}"
                                    ${statusFilter === s
                                        ? 'selected'
                                        : ''}>
                                    ${s}
                                </option>
                            `).join('')}

                    </select>

                </div>

                <div id="plannerRows"></div>

            </article>

            <div id="plannerEditor"></div>
        `;

        target.querySelector('#plannerAdd')
            .onclick = () => showCreateOptions();

        target.querySelector('#plannerSearch')
            .oninput = event => {

                query = event.target.value;

                showRows();
            };

        target.querySelector('#plannerFilter')
            .onchange = event => {

                statusFilter = event.target.value;

                showRows();
            };

        showRows();
    }

    /* 顯示行程清單 */

    function showRows() {

        const rows = target.querySelector(
            '#plannerRows'
        );

        const keyword =
            query.trim().toLowerCase();

        const filtered = plans
            .filter(plan => {

                const text = [
                    plan.name,
                    plan.category,
                    plan.meetingPlace,
                    plan.notes,
                    ...(plan.peaks || [])
                ].join(' ').toLowerCase();

                return (
                    !keyword ||
                    text.includes(keyword)
                ) && (
                    statusFilter === '全部' ||
                    plan.status === statusFilter
                );
            })
            .sort((a, b) => {

                const rank = {
                    '待出發': 0,
                    '準備中': 0,
                    '已完成': 1,
                    '已取消': 2
                };

                return (
                    (rank[a.status] ?? 3) -
                    (rank[b.status] ?? 3)
                ) || a.startDate.localeCompare(
                    b.startDate
                );
            });

        if (!filtered.length) {

            rows.innerHTML = `
                <div class="empty-state">
                    目前沒有符合條件的登山行程。
                </div>
            `;

            return;
        }

        rows.innerHTML = filtered.map(plan => `

            <article
                class="content-card"
                style="margin-top:16px">

                <div class="section-heading">

                    <h3>${esc(plan.name)}</h3>

                    <span class="status-tag">
                        ${esc(plan.status)}
                    </span>

                </div>

                <p>
                    登山類型：
                    ${esc(plan.category)}
                </p>

                <p>
                    行程日期：
                    ${esc(plan.startDate)}
                    ～ ${esc(plan.endDate)}
                </p>

                <p>
                    行程天數：
                    ${tripDays(
                        plan.startDate,
                        plan.endDate
                    )} 天
                </p>

                <p>
                    <strong>
                        ${esc(countdown(plan))}
                    </strong>
                </p>
${weatherReminderSummary(plan)}
                <details>

                    <summary>
                        查看行程詳細資訊
                    </summary>

                    ${routeInfo(plan)}
                    ${itinerarySummary(plan)}
                    
${completionSummary(plan)}

                    ${permitSummary(plan)}
                    ${weatherSummary(plan)}
                    ${preparationSummary(plan)}

                    <p>
                        參加人數：
                        ${esc(plan.people)} 人
                    </p>

                    <p>
                        集合時間：
                        ${esc(plan.meetingTime || '未設定')}
                    </p>

                    <p>
                        集合地點：
                        ${esc(plan.meetingPlace || '未設定')}
                    </p>

                    <p style="white-space:pre-wrap">備註：
${esc(plan.notes || '無')}</p>

                </details>

                <div
                    class="form-actions"
                    style="margin-top:12px">

                    <button
                        type="button"
                        class="primary-button"
                        data-plan-itinerary="${esc(plan.id)}">
                        每日行程規劃
                    </button>

                    <button
                        type="button"
                        class="secondary-button"
                        data-plan-permits="${esc(plan.id)}">
                        登山申請管理
                    </button>

                    <button
                        type="button"
                        class="secondary-button"
                        data-plan-preparation="${esc(plan.id)}">
                        行前準備及裝備清單
                    </button>
<button
    type="button"
    class="secondary-button"
    data-plan-weather="${esc(plan.id)}">
    登山氣象管理
</button>

<button
    type="button"
    class="primary-button"
    data-plan-complete="${esc(plan.id)}"
    ${plan.journeyId ? 'disabled' : ''}>

    ${plan.journeyId
        ? '已轉入登山足跡'
        : '完成行程'}

</button>
                    
                    <button
                        type="button"
                        class="secondary-button"
                        data-plan-edit="${esc(plan.id)}">
                        編輯
                    </button>

                    <button
                        type="button"
                        class="secondary-button"
                        data-plan-delete="${esc(plan.id)}">
                        刪除
                    </button>

                </div>

            </article>

        `).join('');

        /* 每日行程規劃 */

        rows.querySelectorAll('[data-plan-itinerary]')
            .forEach(button => {

                button.onclick = () => {

                    const plan = plans.find(
                        p => p.id ===
                            button.dataset.planItinerary
                    );

                    if (!plan) return;

                    const editor = target.querySelector(
                        '#plannerEditor'
                    );

                    renderItinerary(
                        editor,
                        plan,
                        {
                            onSave: itinerary => {

                                const next = plans.map(p =>
                                    p.id === plan.id
                                        ? {
                                            ...p,
                                            itinerary,
                                            updatedAt:
                                                new Date()
                                                    .toISOString()
                                        }
                                        : p
                                );

                                if (save(next)) {

                                    showList();

                                    alert('每日行程已儲存');
                                }
                            },

                            onCancel: () => {
                                editor.replaceChildren();
                            }
                        }
                    );
                };
            });

        /* 登山申請管理 */

        rows.querySelectorAll('[data-plan-permits]')
            .forEach(button => {

                button.onclick = () => {

                    const plan = plans.find(
                        p => p.id ===
                            button.dataset.planPermits
                    );

                    if (!plan) return;

                    const editor = target.querySelector(
                        '#plannerEditor'
                    );

                    renderPermitManager(
                        editor,
                        plan,
                        {
                            onSave: permits => {

                                const next = plans.map(p =>
                                    p.id === plan.id
                                        ? {
                                            ...p,
                                            permits,
                                            updatedAt:
                                                new Date()
                                                    .toISOString()
                                        }
                                        : p
                                );

                                if (save(next)) {

                                    showList();

                                    alert('登山申請事項已儲存');
                                }
                            },

                            onCancel: () => {
                                editor.replaceChildren();
                            }
                        }
                    );
                };
            });

        /* STEP 07-5 行前準備及裝備清單 */

        rows.querySelectorAll('[data-plan-preparation]')
            .forEach(button => {

                button.onclick = () => {

                    const plan = plans.find(
                        p => p.id ===
                            button.dataset.planPreparation
                    );

                    if (!plan) return;

                    const editor = target.querySelector(
                        '#plannerEditor'
                    );

                    renderPreparation(
                        editor,
                        plan,
                        {
                            plans,

                            onSave: preparation => {

                                const next = plans.map(p =>
                                    p.id === plan.id
                                        ? {
                                            ...p,
                                            preparation,
                                            updatedAt:
                                                new Date()
                                                    .toISOString()
                                        }
                                        : p
                                );

                                if (save(next)) {

                                    showList();

                                    alert('行前準備及裝備清單已儲存');
                                }
                            },

                            onCancel: () => {
                                editor.replaceChildren();
                            }
                        }
                    );
                };
            });

/* STEP 07-6 登山氣象管理 */

rows.querySelectorAll('[data-plan-weather]')
    .forEach(button => {

        button.onclick = () => {

            const plan = plans.find(
                p => p.id ===
                    button.dataset.planWeather
            );

            if (!plan) return;

            const editor = target.querySelector(
                '#plannerEditor'
            );

            renderTripWeather(
                editor,
                plan,
                {
                    onSave: weatherLocations => {

                        const next = plans.map(p =>
                            p.id === plan.id
                                ? {
                                    ...p,
                                    weatherLocations,
                                    updatedAt:
                                        new Date()
                                            .toISOString()
                                }
                                : p
                        );

                        if (save(next)) {

                            showList();

                            alert('氣象查詢地點已儲存');

                            return true;
                        }

                        return false;
                    },

                    onCancel: () => {

                        editor.replaceChildren();
                    }
                }
            );
        };
    });

        /* 編輯行程 */

/* =========================================
   STEP 07-7-4
   完成行程及轉入登山足跡
========================================= */

rows.querySelectorAll('[data-plan-complete]')
    .forEach(button => {

        button.onclick = () => {

            const plan = plans.find(
                p => p.id ===
                    button.dataset.planComplete
            );

            if (!plan) return;

            const editor = target.querySelector(
                '#plannerEditor'
            );

            if (!editor) return;

            /* 更新原始行程完成狀態 */

            function finishPlan(journey) {

                const next = plans.map(p =>

                    p.id === plan.id

                        ? {

                            ...p,

                            status: '已完成',

                            journeyId:
                                journey.id,

                            completedAt:
                                journey.completedAt ||
                                new Date().toISOString(),

                            completionResult:
                                journey.completionResult,

                            updatedAt:
                                new Date().toISOString()

                        }

                        : p
                );

                if (!save(next)) {

                    alert(
                        '登山足跡已儲存，' +
                        '但原始行程狀態更新失敗。' +
                        '請重新點擊完成行程，' +
                        '系統不會重複新增紀錄。'
                    );

                    return false;
                }

                statusFilter = '全部';

                query = '';

                showList();

                alert(
                    '行程已完成，' +
                    '請前往我的登山足跡查看紀錄。'
                );

                return true;
            }

            try {

                /* 檢查是否已有轉入紀錄 */

                const existingJourney =
                    findJourneyByPlanId(
                        plan.id
                    );

                if (existingJourney) {

                    if (confirm(

                        '此行程已有登山足跡紀錄。' +
                        '\n是否同步原始行程完成狀態？' +
                        '\n不會重複建立登山足跡。'

                    )) {

                        finishPlan(
                            existingJourney
                        );
                    }

                    return;
                }

                if (plan.journeyId) {

                    alert(
                        '此行程已完成轉入，' +
                        '請前往我的登山足跡查看。'
                    );

                    return;
                }

                /* 開啟實際登山結果表單 */

                renderTripCompletion(

                    editor,

                    plan,

                    {

                        category:
                            plan.category,

                        startDate:
                            plan.startDate,

                        endDate:
                            plan.endDate,

                        suggestedPeaks:
                            plan.peaks || [],

                        routeId:
                            plan.routeId || null,

                        routeReference:
                            plan.routeReference || null,

                        onComplete: data => {

                            try {

                                const result =
                                    importCompletedTrip(
                                        data
                                    );

                                if (
                                    !result.success ||
                                    !result.journey
                                ) {

                                    throw new Error(
                                        '登山足跡儲存失敗'
                                    );
                                }

                                return finishPlan(
                                    result.journey
                                );

                            } catch (error) {

                                alert(

                                    '無法轉入登山足跡：' +

                                    error.message

                                );

                                return false;
                            }
                        },

                        onCancel: () => {

                            editor.replaceChildren();
                        }
                    }
                );

            } catch (error) {

                alert(

                    '無法開啟行程完成管理：' +

                    error.message

                );
            }
        };
    });


        rows.querySelectorAll('[data-plan-edit]')
            .forEach(button => {

                button.onclick = () => {

                    const plan = plans.find(
                        p => p.id ===
                            button.dataset.planEdit
                    );

                    if (plan) showEditor(plan);
                };
            });

        /* 刪除行程 */

        rows.querySelectorAll('[data-plan-delete]')
            .forEach(button => {

                button.onclick = () => {

                    const id =
                        button.dataset.planDelete;

                    const plan = plans.find(
                        p => p.id === id
                    );

                    if (!plan) return;

                    if (!confirm(
                        `確定刪除「${plan.name}」？`
                    )) return;

                    if (save(
                        plans.filter(p => p.id !== id)
                    )) {

                        showList();
                    }
                };
            });
    }

    /* 新增行程方式 */

    function showCreateOptions() {

        const editor = target.querySelector(
            '#plannerEditor'
        );

        editor.innerHTML = `
            <article class="content-card"
                style="margin-top:20px">

                <h2>選擇新增行程方式</h2>

                <div class="form-actions">

                    <button type="button"
                        class="primary-button"
                        id="plannerRoute">
                        搜尋登山路線
                    </button>

                    <button type="button"
                        class="secondary-button"
                        id="plannerManual">
                        手動新增行程
                    </button>

                    <button type="button"
                        class="secondary-button"
                        id="plannerBack">
                        取消
                    </button>

                </div>

            </article>
        `;

        editor.querySelector('#plannerRoute')
            .onclick = () => showRouteSearch();

        editor.querySelector('#plannerManual')
            .onclick = () => showEditor();

        editor.querySelector('#plannerBack')
            .onclick = () => editor.replaceChildren();

        editor.scrollIntoView({
            behavior: 'smooth',
            block: 'start'
        });
    }

    /* 串接百岳路線搜尋 */

    function showRouteSearch() {

        const editor = target.querySelector(
            '#plannerEditor'
        );

        editor.innerHTML = `
            <article class="content-card"
                style="margin-top:20px">

                <button type="button"
                    class="secondary-button"
                    id="plannerRouteBack">
                    返回新增方式
                </button>

                <div id="plannerRoutePicker"></div>

            </article>
        `;

        editor.querySelector('#plannerRouteBack')
            .onclick = () => showCreateOptions();

        renderRoutePicker(
            editor.querySelector('#plannerRoutePicker'),
            {
                onSelect: route => {

                    const days =
                        Number(route.daysMin ??
                            route.daysMax ?? 1);

                    const endDate = new Date(
                        dateValue(today()) +
                        (Math.max(1, Math.ceil(days)) - 1)
                        * DAY
                    ).toISOString().slice(0, 10);

                    showEditor(null, {

                        name: route.name,

                        category: '百岳',

                        startDate: today(),

                        endDate,

                        routeId: route.routeId,

                        peaks: route.suggestedPeaks || [],

                        distance: route.distance ?? null,

                        elevation: route.elevation ?? null,

                        descent: route.descent ?? null,

                        referenceMinHours:
                            route.referenceMinHours ?? null,

                        referenceMaxHours:
                            route.referenceMaxHours ?? null,

                        daysMin: route.daysMin ?? null,

                        daysMax: route.daysMax ?? null,

                        source: route.source ?? null,

                        dataSource: 'reference'
                    });
                },

                onManual: peaks => {

                    showEditor(null, {
                        name: peaks.join('、'),
                        peaks
                    });
                }
            }
        );

        editor.scrollIntoView({
            behavior: 'smooth',
            block: 'start'
        });
    }

    /* 路線參考資料顯示 */

    function routeInfo(plan) {

        if (!plan.routeId && !plan.peaks?.length) {
            return '';
        }

        const value = (v, unit) =>
            v == null
                ? '未提供'
                : `${esc(v)} ${unit}`;

        const range = (a, b, unit) => {

            if (a == null && b == null) {
                return '未提供';
            }

            if (a == null || b == null || a === b) {
                return value(a ?? b, unit);
            }

            return `${esc(a)}～${esc(b)} ${unit}`;
        };

        return `
            <article class="content-card"
                style="margin:16px 0">

                <h3>路線參考資訊</h3>

                <p>包含百岳：
                    ${esc(
                        (plan.peaks || []).join('、')
                        || '未提供'
                    )}
                </p>

                <p>參考里程：
                    ${value(plan.distance, 'km')}
                </p>

                <p>累計爬升：
                    ${value(plan.elevation, 'm')}
                </p>

                <p>累計下降：
                    ${value(plan.descent, 'm')}
                </p>

                <p>參考時間：
                    ${range(
                        plan.referenceMinHours,
                        plan.referenceMaxHours,
                        '小時'
                    )}
                </p>

                <p>建議天數：
                    ${range(
                        plan.daysMin,
                        plan.daysMax,
                        '天'
                    )}
                </p>

                <p>
                    以上為路線參考資料，
                    非個人實際登山紀錄。
                </p>

            </article>
        `;
    }

    /* 新增及編輯行程 */

    function showEditor(existing = null, seed = {}) {

        const plan = existing || {

            name: '',
            category: '百岳',
            startDate: today(),
            endDate: today(),
            people: 1,
            meetingTime: '',
            meetingPlace: '',
            status: '待出發',
            notes: '',
            ...seed
        };

        const editor = target.querySelector(
            '#plannerEditor'
        );

        editor.innerHTML = `

            <article
                class="content-card"
                style="margin-top:20px">

                <h2>
                    ${existing
                        ? '編輯登山行程'
                        : '新增登山行程'}
                </h2>

                ${routeInfo(plan)}

                <form id="plannerForm">

                    <div class="form-group">

                        <label for="planName">
                            行程名稱
                        </label>

                        <input
                            id="planName"
                            name="name"
                            required
                            maxlength="100"
                            placeholder="例如：屏風山"
                            value="${esc(plan.name)}">

                    </div>

                    <div class="form-group">

                        <label for="planCategory">
                            登山類型
                        </label>

                        <select
                            id="planCategory"
                            name="category">

                            ${CATEGORIES.map(c => `
                                <option
                                    value="${c}"
                                    ${plan.category === c
                                        ? 'selected'
                                        : ''}>
                                    ${c}
                                </option>
                            `).join('')}

                        </select>

                    </div>

                    <div class="form-group">

                        <label for="planStart">
                            出發日期
                        </label>

                        <input
                            type="date"
                            id="planStart"
                            name="startDate"
                            required
                            value="${esc(plan.startDate)}">

                    </div>

                    <div class="form-group">

                        <label for="planEnd">
                            結束日期
                        </label>

                        <input
                            type="date"
                            id="planEnd"
                            name="endDate"
                            required
                            value="${esc(plan.endDate)}">

                    </div>

                    <p id="planDays"></p>

                    <div class="form-group">

                        <label for="planPeople">
                            參加人數
                        </label>

                        <input
                            type="number"
                            id="planPeople"
                            name="people"
                            min="1"
                            step="1"
                            required
                            value="${esc(plan.people)}">

                    </div>

                    <div class="form-group">

                        <label for="planTime">
                            集合時間
                        </label>

                        <input
                            type="time"
                            id="planTime"
                            name="meetingTime"
                            value="${esc(plan.meetingTime)}">

                    </div>

                    <div class="form-group">

                        <label for="planPlace">
                            集合地點
                        </label>

                        <input
                            id="planPlace"
                            name="meetingPlace"
                            value="${esc(plan.meetingPlace)}">

                    </div>

                    <div class="form-group">

                        <label for="planStatus">
                            行程狀態
                        </label>

                        <select
                            id="planStatus"
                            name="status">

                            ${STATUSES.map(s => `
                                <option
                                    value="${s}"
                                    ${plan.status === s
                                        ? 'selected'
                                        : ''}>
                                    ${s}
                                </option>
                            `).join('')}

                        </select>

                    </div>

                    <div class="form-group">

                        <label for="planNotes">
                            行程備註
                        </label>

                        <textarea
                            id="planNotes"
                            name="notes"
                            rows="5">${esc(plan.notes)}</textarea>

                    </div>

                    <div class="form-actions">

                        <button
                            type="submit"
                            class="primary-button">
                            儲存行程
                        </button>

                        <button
                            type="button"
                            class="secondary-button"
                            id="plannerCancel">
                            取消
                        </button>

                    </div>

                </form>

            </article>
        `;

        const form = editor.querySelector(
            '#plannerForm'
        );

        const start = form.elements.startDate;
        const end = form.elements.endDate;

        function updateDays() {

            end.min = start.value;

            const days = tripDays(
                start.value,
                end.value
            );

            editor.querySelector(
                '#planDays'
            ).textContent = days
                ? `預計行程：${days} 天`
                : '請確認行程日期';
        }

        start.addEventListener('change', () => {

            if (end.value < start.value) {
                end.value = start.value;
            }

            updateDays();
        });

        end.addEventListener(
            'change',
            updateDays
        );

        updateDays();

        editor.querySelector('#plannerCancel')
            .onclick = () => {

                editor.replaceChildren();
            };

        form.addEventListener(
            'submit',
            event => {

                event.preventDefault();

                const data = Object.fromEntries(
                    new FormData(form)
                );

                data.name = data.name.trim();

                data.people = Number(data.people);

                if (!data.name) {

                    alert('請輸入行程名稱');

                    return;
                }

                if (!tripDays(
                    data.startDate,
                    data.endDate
                )) {

                    alert('請確認出發及結束日期');

                    return;
                }

                if (
                    !Number.isInteger(data.people) ||
                    data.people < 1
                ) {

                    alert('請確認參加人數');

                    return;
                }

                const record = {

                    ...plan,

                    ...data,

                    id: existing?.id ||
                        crypto.randomUUID(),

                    days: tripDays(
                        data.startDate,
                        data.endDate
                    ),

                    createdAt:
                        existing?.createdAt ||
                        new Date().toISOString(),

                    updatedAt:
                        new Date().toISOString()
                };

                const next = existing

                    ? plans.map(p =>
                        p.id === record.id
                            ? record
                            : p
                    )

                    : [...plans, record];

                if (save(next)) {

                    query = '';
                    statusFilter = '全部';

                    showList();
                }
            }
        );

        editor.scrollIntoView({
            behavior: 'smooth',
            block: 'start'
        });
    }

    showList();
}
