
/* =========================================
   山中旅人 Mountain Journey
   統一山岳與路線搜尋 V2.0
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

    for (const name of initialPeaks) {

        const peak = getPeakByName(name);

        if (peak) {
            selected.set(peak.id, peak.name);
        }
    }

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
        '搜尋百岳與登山路線',
        target
    );

    const status = el('p', '', target);

    /* 路線資料庫管理 */

    const database = el(
        'details',
        null,
        target
    );

    database.className = 'content-card';

    el(
        'summary',
        '路線資料庫管理',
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
        '匯入資料僅儲存在目前瀏覽器，重新匯入將取代原有路線資料。',
        database
    );

    /* 統一搜尋欄位 */

    const searchBox = el(
        'div',
        null,
        target
    );

    searchBox.className = 'content-card';

    const q = el(
        'input',
        null,
        searchBox
    );

    q.type = 'search';

    q.placeholder =
        '搜尋山岳、路線或縱走名稱';

    q.setAttribute(
        'aria-label',
        '搜尋山岳及登山路線'
    );

    el(
        'p',
        '例如：屏風山、奇萊南華、武陵四秀、嘉明湖',
        searchBox
    );

    /* 快速搜尋 */

    const quick = el(
        'div',
        null,
        searchBox
    );

    quick.className = 'form-actions';

    const popular = [

        '奇萊南華',
        '武陵四秀',
        '屏風山',
        '嘉明湖',
        '南橫三星',
        '西巒大山',
        '志佳陽大山',
        '白姑大山',
        '畢羊縱走'

    ];

    for (const name of popular) {

        btn(
            name,
            quick,
            () => {

                selected.clear();

                q.value = name;

                refresh();
            }
        );
    }

    btn(
        '清除全部搜尋及選取',
        searchBox,
        () => {

            q.value = '';

            selected.clear();

            refresh();
        }
    );

    /* 已選取百岳 */

    const selection = el(
        'div',
        null,
        target
    );

    selection.className = 'content-card';

    const selectedCount = el(
        'h3',
        '',
        selection
    );

    const chips = el(
        'div',
        null,
        selection
    );

    chips.className = 'form-actions';

    btn(
        '清除已選百岳',
        selection,
        () => {

            selected.clear();

            refresh();
        }
    );

    btn(
        '手動新增登山紀錄',
        selection,
        () => onManual(
            [...selected.values()]
        )
    );

    /* 路線搜尋結果 */

    const results = el(
        'div',
        null,
        target
    );

    /* 百岳搜尋結果 */

    const peakBox = el(
        'div',
        null,
        target
    );

    peakBox.className = 'content-card';

    const peakCount = el(
        'h3',
        '',
        peakBox
    );

    const peakList = el(
        'div',
        null,
        peakBox
    );

    peakList.style.maxHeight = '280px';

    peakList.style.overflowY = 'auto';

    /* 搜尋比對 */

    function matchesPeak(peak, keyword) {

        return [

            peak.name,

            ...(peak.aliases || [])

        ].some(name =>

            norm(name).includes(keyword)
        );
    }

    function matchesRoute(route, keyword) {

        if (!keyword) return true;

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

    /* 更新已選百岳 */

    function renderSelection() {

        chips.replaceChildren();

        selectedCount.textContent =
            `已選取 ${selected.size} 座百岳`;

        for (const [id, name] of selected) {

            btn(
                `${name} ×`,
                chips,
                () => {

                    selected.delete(id);

                    refresh();
                }
            );
        }
    }

    /* 更新百岳清單 */

    function renderPeaks(keyword, routes) {

        peakList.replaceChildren();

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

            !keyword ||

            matchesPeak(peak, keyword) ||

            relatedIds.has(peak.id)
        );

        peakCount.textContent =
            `相關百岳：${filtered.length} 座`;

        if (!filtered.length) {

            el(
                'p',
                '沒有符合條件的百岳。',
                peakList
            );

            return;
        }

        for (const peak of filtered) {

            const label = el(
                'label',
                null,
                peakList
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

                        selected.delete(peak.id);
                    }

                    refresh();
                }
            );
        }
    }

    /* 數值顯示 */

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

    /* 路線卡片 */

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
                '沒有符合路線，請調整關鍵字或清除已選百岳，也可以手動新增紀錄。',
                results
            );

            return;
        }

        for (const route of routes) {

            const card = el(
                'div',
                null,
                results
            );

            card.className = 'content-card';

            el('h3', route.name, card);

            el(
                'p',
                `包含百岳：${
                    route.peaks.join('、') ||
                    '山岳關聯待核對'
                }`,
                card
            );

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
                }｜累計下降：${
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

                    onSelect({

                        ...getRouteDefaults(
                            route.id
                        ),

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
    }

    /* 統一更新畫面 */

    function refresh() {

        const keyword = norm(q.value);

        const allRoutes = getRoutes();

        const keywordMatches = allRoutes.filter(

            route => matchesRoute(
                route,
                keyword
            )
        );

        let matched;

        if (selected.size) {

            matched = getRoutesForPeaks(
                [...selected.values()]
            );

            const ids = new Set(
                keywordMatches.map(r => r.id)
            );

            const intersection = matched.filter(
                r => ids.has(r.id)
            );

            if (intersection.length) {
                matched = intersection;
            }

        } else {

            matched = keywordMatches;
        }

        /* 完全相符的路線優先 */

        matched.sort((a, b) => {

            const score = r => {

                const name = norm(r.name);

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

        renderSelection();

        renderRoutes(matched);

        renderPeaks(
            keyword,
            keywordMatches
        );
    }

    /* 匯入私人資料庫 */

    file.addEventListener(
        'change',
        async () => {

            try {

                if (!file.files[0]) return;

                const rows =
                    await importRouteFile(
                        file.files[0]
                    );

                status.textContent =
                    `已匯入 ${rows.length} 筆路線`;

                refresh();

            } catch (error) {

                status.textContent =
                    `匯入失敗：${error.message}`;

            } finally {

                file.value = '';
            }
        }
    );

    q.addEventListener(
        'input',
        refresh
    );

    /* 讀取既有路線 */

    try {

        const routes = restoreRoutes();

        status.textContent =
            `目前資料庫：${routes.length} 筆路線`;

    } catch (error) {

        status.textContent =
            `讀取失敗：${error.message}`;
    }

    refresh();
}
