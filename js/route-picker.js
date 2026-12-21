
/* =========================================
   山中旅人 Mountain Journey
   即時關鍵字搜尋 V3.1
========================================= */

import {
    PEAKS,
    getPeakByName
} from './peaks.js';

import {
    restoreRoutes,
    importRouteFile,
    getRoutes,
    getRoutesForPeaks,
    getRouteDefaults
} from './routes.js';

const norm = v => String(v ?? '')
    .normalize('NFKC')
    .replace(/峯/g, '峰')
    .replace(/\s+/g, '')
    .toLowerCase();

export function renderRoutePicker(
    target,
    {
        onSelect = () => {},
        onManual = () => {},
        initialPeaks = []
    } = {}
) {

    const selected = new Map();

    let routeLimit = 10;
    let peakLimit = 10;
    let expandedRoute = null;

    for (const name of initialPeaks) {

        const peak = getPeakByName(name);

        if (peak) {
            selected.set(peak.id, peak.name);
        }
    }

    /* 基礎工具 */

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

    const btn = (
        text,
        parent,
        action,
        primary = false
    ) => {

        const node = el(
            'button',
            text,
            parent
        );

        node.type = 'button';

        node.className = primary
            ? 'primary-button'
            : 'secondary-button';

        node.addEventListener(
            'click',
            action
        );

        return node;
    };

    target.replaceChildren();

    el(
        'h2',
        '搜尋登山路線',
        target
    );

    /* 路線資料庫管理 */

    const database = el(
        'details',
        null,
        target
    );

    const summary = el(
        'summary',
        '路線資料庫管理',
        database
    );

    const status = el(
        'p',
        '',
        database
    );

    const file = el(
        'input',
        null,
        database
    );

    file.type = 'file';

    file.accept = '.json,application/json';

    file.setAttribute(
        'aria-label',
        '匯入路線資料庫'
    );

    el(
        'p',
        '路線資料儲存在目前瀏覽器，重新匯入將取代原有資料。',
        database
    );

    /* 即時搜尋 */

    const searchBox = el(
        'div',
        null,
        target
    );

    searchBox.style.margin = '16px 0';

    const q = el(
        'input',
        null,
        searchBox
    );

    q.type = 'search';

    q.placeholder =
        '輸入山岳、路線或縱走關鍵字';

    q.style.width = '100%';

    q.autocomplete = 'off';

    q.setAttribute(
        'aria-label',
        '搜尋登山路線'
    );

    el(
        'p',
        '輸入部分名稱即可搜尋，例如：奇萊、武陵、屏風。',
        searchBox
    );

    btn(
        '清除搜尋',
        searchBox,
        () => {

            q.value = '';

            expandedRoute = null;

            routeLimit = 10;
            peakLimit = 10;

            refresh();

            q.focus();
        }
    );

    /* 路線篩選 V3.1 */

    const filters = el('div', null, target);

    filters.className = 'content-card';

    const makeFilter = (label, options) => {

        const wrapper = el('label', null, filters);

        wrapper.style.display = 'block';
        wrapper.style.marginBottom = '12px';

        el('span', label, wrapper);

        const control = el('select', null, wrapper);

        control.style.width = '100%';

        for (const [value, text] of options) {

            const option = el('option', text, control);

            option.value = value;
        }

        control.addEventListener('change', () => {

            routeLimit = 10;
            expandedRoute = null;

            refresh();
        });

        return control;
    };

    const mode = makeFilter('山岳比對方式', [
        ['all', '包含所選山岳及其他山岳'],
        ['exact', '僅包含所選山岳']
    ]);

    const days = makeFilter('行程天數', [
        ['all', '不限'],
        ['1', '單日行程'],
        ['2', '兩日行程'],
        ['3', '三日以上行程']
    ]);

    el(
        'p',
        '天數依資料庫參考範圍比對；未知天數僅在不限時顯示。',
        filters
    );

    btn('重設篩選', filters, () => {

        mode.value = 'all';
        days.value = 'all';

        routeLimit = 10;
        expandedRoute = null;

        refresh();
    });

    function matchesDays(route) {

        if (days.value === 'all') return true;

        const low = route.daysMin ?? route.daysMax;
        const high = route.daysMax ?? route.daysMin;

        if (
            !Number.isFinite(low) ||
            !Number.isFinite(high) ||
            low < 1 ||
            high < low
        ) {
            return false;
        }

        const n = Number(days.value);

        return n === 3
            ? high >= 3
            : low <= n && high >= n;
    }


    /* 已選百岳 */

    const selection = el(
        'div',
        null,
        target
    );

    const results = el(
        'div',
        null,
        target
    );

    const peakResults = el(
        'div',
        null,
        target
    );

    /* 手動新增 */

    const manualBox = el(
        'div',
        null,
        target
    );

    manualBox.style.marginTop = '16px';

    btn(
        '找不到路線？手動新增紀錄',
        manualBox,
        () => onManual(
            [...selected.values()]
        )
    );

    /* 關鍵字比對 */

    function matchesPeak(peak, keyword) {

        return [

            peak.name,

            ...(peak.aliases || [])

        ].some(name =>

            norm(name).includes(keyword)
        );
    }

    function matchesRoute(route, keyword) {

        const fields = [

            route.name,

            route.trailhead,

            route.endpoint,

            ...route.peaks

        ];

        for (const name of route.peaks) {

            const peak = getPeakByName(name);

            if (peak) {

                fields.push(

                    peak.name,

                    ...(peak.aliases || [])
                );
            }
        }

        return fields.some(value =>

            norm(value).includes(keyword)
        );
    }

    /* 顯示已選山岳 */

    function renderSelection() {

        selection.replaceChildren();

        if (!selected.size) return;

        const box = el(
            'div',
            null,
            selection
        );

        box.className = 'content-card';

        el(
            'h3',
            `已選取 ${selected.size} 座百岳`,
            box
        );

        const chips = el(
            'div',
            null,
            box
        );

        chips.className = 'form-actions';

        for (const [id, name] of selected) {

            btn(
                `${name} ×`,
                chips,
                () => {

                    selected.delete(id);

                    expandedRoute = null;

                    refresh();
                }
            );
        }

        btn(
            '清除已選百岳',
            box,
            () => {

                selected.clear();

                expandedRoute = null;

                refresh();
            }
        );
    }

    /* 數值格式 */

    function valueText(value, unit) {

        return value == null

            ? '未提供'

            : `${value} ${unit}`;
    }

    function rangeText(a, b, unit) {

        if (a == null && b == null) {
            return '未提供';
        }

        if (a == null) {
            return `${b} ${unit}`;
        }

        if (b == null || a === b) {
            return `${a} ${unit}`;
        }

        return `${a}～${b} ${unit}`;
    }

    /* 精簡路線清單 */

    function renderRoutes(routes) {

        results.replaceChildren();

        el(
            'h3',
            `符合路線：${routes.length} 筆`,
            results
        );

        if (!routes.length) {

            el(
                'p',
                '沒有符合的路線，請調整關鍵字、已選百岳或篩選條件。',
                results
            );

            return;
        }

        for (
            const route of routes.slice(
                0,
                routeLimit
            )
        ) {

            const card = el(
                'div',
                null,
                results
            );

            card.className = 'content-card';

            const opened =
                expandedRoute === route.id;

            const toggle = btn(

                route.name +
                    (opened ? ' ▴' : ' ›'),

                card,

                () => {

                    expandedRoute = opened

                        ? null

                        : route.id;

                    refresh();
                }
            );

            toggle.style.width = '100%';

            toggle.style.textAlign = 'left';

            toggle.setAttribute(
                'aria-expanded',
                String(opened)
            );

            el(
                'p',
                route.peaks.join('、') ||
                    '山岳關聯待核對',
                card
            );

            /* 未展開時只顯示名稱 */

            if (!opened) continue;

            el(
                'p',
                `距離：${
                    valueText(
                        route.distance,
                        'km'
                    )
                }`,
                card
            );

            el(
                'p',
                `累計爬升：${
                    valueText(
                        route.elevation,
                        'm'
                    )
                }`,
                card
            );

            el(
                'p',
                `累計下降：${
                    valueText(
                        route.descent,
                        'm'
                    )
                }`,
                card
            );

            el(
                'p',
                `建議天數：${
                    rangeText(
                        route.daysMin,
                        route.daysMax,
                        '天'
                    )
                }`,
                card
            );

            el(
                'p',
                `參考時間：${
                    rangeText(
                        route.minHours,
                        route.maxHours,
                        '小時'
                    )
                }`,
                card
            );

            el(
                'p',
                '路線及數值尚未核實，僅供參考。',
                card
            );

            btn(
                '使用此路線',
                card,
                () => {

                    const defaults =
                        getRouteDefaults(
                            route.id
                        );

                    if (!defaults) {

                        alert('找不到路線資料');

                        return;
                    }

                    onSelect({

                        ...defaults,

                        selectedPeaks: [
                            ...selected.values()
                        ],

                        suggestedPeaks: [
                            ...route.peaks
                        ]

                    });
                },
                true
            );
        }

        /* 分批顯示搜尋結果 */

        if (routes.length > routeLimit) {

            btn(
                `顯示更多路線（剩餘 ${
                    routes.length - routeLimit
                } 筆）`,
                results,
                () => {

                    routeLimit += 10;

                    refresh();
                }
            );
        }
    }

    /* 百岳搜尋及多選 */

    function renderPeaks(keyword, routes) {

        peakResults.replaceChildren();

        if (!keyword) return;

        const relatedIds = new Set();

        for (const route of routes) {

            for (const name of route.peaks) {

                const peak = getPeakByName(name);

                if (peak) {
                    relatedIds.add(peak.id);
                }
            }
        }

        const filtered = PEAKS.filter(peak =>

            matchesPeak(peak, keyword) ||

            relatedIds.has(peak.id)
        );

        filtered.sort((a, b) =>

            Number(matchesPeak(b, keyword)) -

            Number(matchesPeak(a, keyword))
        );

        if (!filtered.length) return;

        const box = el(
            'div',
            null,
            peakResults
        );

        box.className = 'content-card';

        el(
            'h3',
            `相關百岳：${filtered.length} 座`,
            box
        );

        el(
            'p',
            '可跨關鍵字勾選多座百岳。',
            box
        );

        for (
            const peak of filtered.slice(
                0,
                peakLimit
            )
        ) {

            const label = el(
                'label',
                null,
                box
            );

            label.style.display = 'block';

            label.style.padding = '6px 0';

            const check = el(
                'input',
                null,
                label
            );

            check.type = 'checkbox';

            check.checked =
                selected.has(peak.id);

            el(
                'span',
                ` ${peak.name}｜${peak.elevation} m`,
                label
            );

            check.addEventListener(
                'change',
                () => {

                    if (check.checked) {

                        selected.set(
                            peak.id,
                            peak.name
                        );

                    } else {

                        selected.delete(
                            peak.id
                        );
                    }

                    expandedRoute = null;

                    refresh();
                }
            );
        }

        if (filtered.length > peakLimit) {

            btn(
                '顯示更多百岳',
                box,
                () => {

                    peakLimit += 10;

                    refresh();
                }
            );
        }
    }

    /* 更新搜尋結果 */

    function refresh() {

        const keyword = norm(q.value);

        renderSelection();

        results.replaceChildren();

        peakResults.replaceChildren();

        /* 空白搜尋不顯示全部資料 */

        mode.disabled = !selected.size;

if (
    !keyword &&
    !selected.size &&
    days.value === 'all'
) {

            const hint = el(
                'p',
                '請輸入關鍵字開始搜尋。',
                results
            );

            hint.style.textAlign = 'center';

            hint.style.padding = '20px 0';

            return;
        }

        const allRoutes = getRoutes();

        const keywordMatches = keyword

            ? allRoutes.filter(route =>

                matchesRoute(
                    route,
                    keyword
                )
            )

            : allRoutes;

        let matched = keywordMatches;

        /* 已選百岳與關鍵字共同篩選 */

        if (selected.size) {

            const selectedRoutes =
    getRoutesForPeaks(
        [...selected.values()],
        mode.value === 'exact'
    );

            const ids = new Set(
                selectedRoutes.map(r => r.id)
            );

            matched = keywordMatches.filter(
                r => ids.has(r.id)
            );
        }
matched = matched.filter(matchesDays);
        /* 完全符合的路線優先 */

        matched.sort((a, b) => {

            const score = route => {

                const name = norm(route.name);

                if (!keyword) return 0;

                if (name === keyword) return 3;

                if (name.startsWith(keyword)) {
                    return 2;
                }

                if (name.includes(keyword)) {
                    return 1;
                }

                return 0;
            };

            return score(b) - score(a);
        });

        renderRoutes(matched);

        renderPeaks(
            keyword,
            keywordMatches
        );
    }

    /* 即時搜尋事件 */

    q.addEventListener(
        'input',
        () => {

            routeLimit = 10;

            peakLimit = 10;

            expandedRoute = null;

            refresh();
        }
    );

    /* 資料庫狀態 */

    function updateStatus(count) {

        status.textContent =
            `目前資料庫：${count} 筆路線`;

        summary.textContent =
            `路線資料庫管理（${count} 筆）`;
    }

    /* 匯入資料 */

    file.addEventListener(
        'change',
        async () => {

            try {

                if (!file.files[0]) return;

                const rows =
                    await importRouteFile(
                        file.files[0]
                    );

                updateStatus(rows.length);

                routeLimit = 10;
                peakLimit = 10;

                expandedRoute = null;

                database.open = false;

                refresh();

            } catch (error) {

                status.textContent =
                    `匯入失敗：${error.message}`;

            } finally {

                file.value = '';
            }
        }
    );

    /* 還原既有資料 */

    try {

        const routes = restoreRoutes();

        updateStatus(routes.length);

    } catch (error) {

        status.textContent =
            `讀取失敗：${error.message}`;
    }

    refresh();
}
