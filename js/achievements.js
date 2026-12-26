
/* =========================================
   山中旅人 Mountain Journey
   百岳成就管理 V2.0
========================================= */

import {
    PEAKS,
    getPeakByName,
    validatePeaks
} from './peaks.js';

import {
    initializePeakFacts,
    getPeakFactsStatus,
    getPeakFactById
} from './peak-facts.js';

const STORAGE_KEY = 'mj_journeys_v1';

const norm = v => String(v ?? '')
    .normalize('NFKC')
    .replace(/峯/g, '峰')
    .replace(/\s+/g, '')
    .toLowerCase();

/* 讀取既有登山紀錄 */

function loadJourneys() {

    const raw = localStorage.getItem(
        STORAGE_KEY
    );

    const records = JSON.parse(raw || '[]');

    if (!Array.isArray(records)) {
        throw new Error('登山紀錄格式異常');
    }

    return records;
}

/* 統計已完成百岳 */

export function getCompletedPeaks() {

    const completed = new Map();

    for (const journey of loadJourneys()) {

        const names = Array.isArray(journey.peaks)

            ? journey.peaks

            : String(journey.peaks || '')
                .split(/[、，,；;\n／]+/);

        const visited = new Set();

        for (const name of names) {

            const peak = getPeakByName(
                String(name).trim()
            );

            if (!peak || visited.has(peak.id)) {
                continue;
            }

            visited.add(peak.id);

            if (!completed.has(peak.id)) {
                completed.set(peak.id, []);
            }

            completed.get(peak.id).push({

                id: journey.id,
                name: journey.name,
                date: journey.date

            });
        }
    }

    for (const visits of completed.values()) {

        visits.sort((a, b) =>

            String(a.date || '').localeCompare(
                String(b.date || '')
            )
        );
    }

    return completed;
}

/* 百岳完成統計 */

export function getAchievementStats() {

    const total = PEAKS.length;

    const completed = getCompletedPeaks().size;

    return {
        total,
        completed,
        remaining: total - completed,

        percentage: total

            ? Math.round(
                completed / total * 100
            )

            : 0
    };
}

/* 百岳成就畫面 */

export function renderAchievements(
    target,
    options = {}
) {

    const onCreate = typeof options.onCreate
        === 'function'

        ? options.onCreate

        : null;

    const selected = new Map();

    const el = (tag, text, parent) => {

        const node = document.createElement(tag);

        if (text != null) {
            node.textContent = text;
        }

        if (parent) {
            parent.append(node);
        }

        return node;
    };

    const btn = (text, parent, fn, primary = false) => {

        const node = el('button', text, parent);

        node.type = 'button';

        node.className = primary

            ? 'primary-button'

            : 'secondary-button';

        node.addEventListener('click', fn);

        return node;
    };

    target.replaceChildren();

    let completed;
    let stats;

    try {

        completed = getCompletedPeaks();
        stats = getAchievementStats();

    } catch (error) {

        el(
            'p',
            `無法讀取登山紀錄：${error.message}`,
            target
        );

        return;
    }

    /* 檢查百岳資料庫 */

    const validation = validatePeaks();

    if (validation.valid === false) {

        el(
            'p',
            '百岳資料庫存在待核對項目。',
            target
        );
    }

    /* 統計區 */

    el('h2', '百岳成就', target);

    /* 公開百岳資料來源狀態 */

    const factsPanel = el(
        'div',
        null,
        target
    );

    factsPanel.className = 'content-card';

    el(
        'strong',
        '百岳海拔資料來源',
        factsPanel
    );

    const factsNotice = el(
        'p',
        '正在載入公開海拔資料...',
        factsPanel
    );

    factsNotice.setAttribute(
        'aria-live',
        'polite'
    );

    const factsRetry = btn(
        '重新載入海拔來源',
        factsPanel,
        () => loadPeakFacts(true)
    );

    factsRetry.hidden = true;

    el(
        'small',
        '公開授權查核範圍僅限山名及海拔事實資料，不包含座標、排名及其他原始名冊欄位。',
        factsPanel
    );

    const statsGrid = el('div', null, target);

    statsGrid.className = 'stats-grid';

    const statItems = [

        ['百岳總數', stats.total],

        ['已完成', stats.completed],

        ['尚未完成', stats.remaining],

        ['完成比例', `${stats.percentage}%`]

    ];

    for (const [label, value] of statItems) {

        const card = el(
            'div',
            null,
            statsGrid
        );

        card.className = 'stat-card';

        el('p', label, card);
        el('h2', String(value), card);
    }

    /* 進度條 */

    const progress = el(
        'progress',
        null,
        target
    );

    progress.max = stats.total || 100;

    progress.value = stats.completed;

    progress.style.width = '100%';

    progress.style.height = '18px';

    el(
        'p',
        `已完成 ${stats.completed} / ${stats.total} 座百岳`,
        target
    );

    /* 搜尋與篩選 */

    const filters = el('div', null, target);

    filters.className = 'content-card';

    const search = el('input', null, filters);

    search.id = 'peakSearch';

    search.placeholder = '搜尋百岳名稱或別名';

    search.setAttribute(
        'aria-label',
        '搜尋百岳'
    );

    const status = el('select', null, filters);

    status.id = 'peakStatus';

    for (const [value, label] of [

        ['all', '全部百岳'],

        ['done', '已完成'],

        ['todo', '未完成']

    ]) {

        const option = el(
            'option',
            label,
            status
        );

        option.value = value;
    }

    const range = el('select', null, filters);

    range.id = 'peakRange';

    const allRange = el(
        'option',
        '全部山脈',
        range
    );

    allRange.value = 'all';

    const ranges = [...new Set(

        PEAKS.map(p => p.range).filter(Boolean)

    )];

    for (const name of ranges) {

        const option = el(
            'option',
            name,
            range
        );

        option.value = name;
    }

    btn(
        '清除搜尋與篩選',
        filters,
        () => {

            search.value = '';
            status.value = 'all';
            range.value = 'all';

            renderList();
        }
    );

    /* 多選操作區 */

    const selection = el(
        'div',
        null,
        target
    );

    selection.className = 'content-card';

    const count = el('p', '', selection);

    const chips = el('div', null, selection);

    const createSelected = btn(

        '新增所選百岳登頂紀錄',

        selection,

        () => createJourney(
            [...selected.values()]
        ),

        true
    );

    btn(
        '清除已選百岳',
        selection,
        () => {

            selected.clear();
            renderList();

        }
    );

    const resultCount = el('p', '', target);

    resultCount.id = 'peakCount';

    const list = el('div', null, target);

    list.id = 'peakList';

    /* 新增登頂紀錄 */

    function createJourney(names) {

        if (!names.length) {

            alert('請先選取百岳');

            return;
        }

        if (!onCreate) {

            alert(
                '登山紀錄模組尚未完成串接'
            );

            return;
        }

        onCreate(names);
    }

    /* 更新多選狀態 */

    function renderSelection() {

        count.textContent =
            `已選取 ${selected.size} 座百岳`;

        chips.replaceChildren();

        createSelected.disabled =
            selected.size === 0 || !onCreate;

        for (const [id, name] of selected) {

            btn(
                `${name} ×`,
                chips,
                () => {

                    selected.delete(id);
                    renderList();

                }
            );
        }
    }

    /* 更新公開海拔資料載入狀態 */

    function updateFactsNotice() {

        const state = getPeakFactsStatus();

        factsRetry.disabled = state.loading;

        factsRetry.hidden =
            state.loading || !state.error;

        if (state.loading) {

            factsNotice.textContent =
                '正在載入公開海拔資料...';

        } else if (state.error) {

            factsNotice.textContent = state.loaded

                ? '重新載入失敗，目前保留上次成功載入的公開來源資料。'

                : '公開海拔來源暫時無法載入，既有百岳及成就功能仍可正常使用。';

        } else if (state.loaded) {

            factsNotice.textContent =
                `已載入 ${state.count} 座百岳公開海拔來源，請展開各百岳卡片查看。`;

        } else {

            factsNotice.textContent =
                '尚未載入公開海拔來源。';

        }

    }

    /* 載入公開海拔來源 */

    async function loadPeakFacts(retry = false) {

        const request = initializePeakFacts({
            retry
        });

        updateFactsNotice();

        try {

            await request;

        } catch (error) {

            console.warn(
                '百岳公開來源載入異常：',
                error
            );

        } finally {

            if (factsPanel.isConnected) {

                updateFactsNotice();

                renderList();

            }

        }

    }

    /* 建立安全的來源連結 */

    function appendFactLink(parent, label, rawUrl) {

        try {

            const url = new URL(rawUrl);

            if (
                !['http:', 'https:'].includes(
                    url.protocol
                )
            ) {
                return;
            }

            const row = el(
                'p',
                null,
                parent
            );

            const link = el(
                'a',
                label,
                row
            );

            link.href = url.href;

            link.target = '_blank';

            link.rel = 'noopener noreferrer';

        } catch {

            el(
                'p',
                `${label}：網址無法使用`,
                parent
            );

        }

    }

    /* 顯示單座百岳公開來源資訊 */

    function renderPeakFact(card, peak) {

        const details = el(
            'details',
            null,
            card
        );

        details.className = 'peak-fact-details';

        details.style.margin = '8px 0';

        const summary = el(
            'summary',
            '海拔資料來源及授權資訊',
            details
        );

        summary.style.cursor = 'pointer';

        const fact = getPeakFactById(
            peak.id
        );

        if (!fact) {

            const state = getPeakFactsStatus();

            el(
                'p',

                state.loading

                    ? '正在載入公開海拔來源...'

                    : '暫無可顯示的公開海拔來源。',

                details
            );

            return;

        }

        el(
            'p',
            `官方山名：${fact.officialName}`,
            details
        );

        el(
            'p',
            `官方海拔：${fact.elevationM} m`,
            details
        );

        el(
            'p',
            '公開再利用狀態：需標註來源',
            details
        );

        const credit = el(
            'p',
            `來源標註：${fact.credit}`,
            details
        );

        credit.style.overflowWrap = 'anywhere';

        appendFactLink(
            details,
            '查看原始資料來源',
            fact.sourceUrl
        );

        appendFactLink(
            details,
            '查看授權依據',
            fact.licenseUrl
        );

        el(
            'p',
            `查核日期：${fact.checkedOn}`,
            details
        );

        el(
            'small',
            '授權查核範圍僅限山名及海拔事實資料。',
            details
        );

    }

    /* 更新百岳清單 */

    function renderList() {

        list.replaceChildren();

        renderSelection();

        const q = norm(search.value);

        const filtered = PEAKS.filter(peak => {

            const matchedName = [

                peak.name,

                ...(peak.aliases || [])

            ].some(name =>

                norm(name).includes(q)
            );

            const done = completed.has(
                peak.id
            );

            const matchedStatus =

                status.value === 'all' ||

                (
                    status.value === 'done' &&
                    done
                ) ||

                (
                    status.value === 'todo' &&
                    !done
                );

            const matchedRange =

                range.value === 'all' ||

                peak.range === range.value;

            return matchedName &&
                matchedStatus &&
                matchedRange;
        });

        resultCount.textContent =
            `符合條件：${filtered.length} 座`;

        if (!filtered.length) {

            el(
                'p',
                '沒有符合條件的百岳，請調整搜尋或篩選。',
                list
            );

            return;
        }

        for (const peak of filtered) {

            const visits = completed.get(
                peak.id
            ) || [];

            const card = el(
                'div',
                null,
                list
            );

            card.className = 'content-card';

            const label = el(
                'label',
                null,
                card
            );

            const checkbox = el(
                'input',
                null,
                label
            );

            checkbox.type = 'checkbox';

            checkbox.checked = selected.has(
                peak.id
            );

            el(
                'strong',
                ` ${peak.rank}. ${peak.name}`,
                label
            );

            checkbox.addEventListener(
                'change',
                () => {

                    if (checkbox.checked) {

                        selected.set(
                            peak.id,
                            peak.name
                        );

                    } else {

                        selected.delete(
                            peak.id
                        );
                    }

                    renderSelection();
                }
            );

            el(
                'p',
                `${peak.elevation} m｜${peak.range || '山脈待確認'}`,
                card
            );

            renderPeakFact(card, peak);

            const tag = el(

                'span',

                visits.length
                    ? '已完成'
                    : '未完成',

                card
            );

            tag.className = 'status-tag';

            if (visits.length) {

                el(
                    'p',
                    `首次紀錄：${visits[0].date || '未提供'}`,
                    card
                );

                el(
                    'p',
                    `登頂次數：${visits.length} 次`,
                    card
                );

                const history = el(
                    'details',
                    null,
                    card
                );

                el(
                    'summary',
                    '查看歷次登頂紀錄',
                    history
                );

                for (const visit of visits) {

                    el(
                        'p',
                        `${visit.date || '日期未提供'}｜${visit.name || peak.name}`,
                        history
                    );
                }
            }

            const create = btn(

                visits.length

                    ? '再次登頂紀錄'

                    : '新增登頂紀錄',

                card,

                () => createJourney([peak.name])
            );

            create.disabled = !onCreate;
        }
    }

    search.addEventListener(
        'input',
        renderList
    );

    status.addEventListener(
        'change',
        renderList
    );

    range.addEventListener(
        'change',
        renderList
    );

   
    renderList();

    loadPeakFacts();
}

