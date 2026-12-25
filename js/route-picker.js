
/* =========================================
   山中旅人 Mountain Journey
   即時關鍵字搜尋 V3.1
========================================= */

import {
    PEAKS,
    getPeakByName
} from './peaks.js';

import {
    initializeRoutes,
    importRouteFile,
    getRoutes,
    getRoutesForPeaks,
    getRouteDefaults,
    getRouteMode,
    setRouteMode,
    getRouteDatabaseStatus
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

    const databasePanel = el(
        'div', null, target
    );

    databasePanel.className = 'content-card';

    el(
        'h3',
        '百岳路線資料庫',
        databasePanel
    );

    const databaseActions = el(
        'div', null, databasePanel
    );

    databaseActions.style.display = 'grid';

    databaseActions.style.gridTemplateColumns =
        'repeat(2, minmax(0, 1fr))';

    databaseActions.style.gap = '8px';

    const publicButton = btn(
        '公開路線',
        databaseActions,
        () => switchDatabase('public')
    );

    const privateButton = btn(
        '私人路線',
        databaseActions,
        () => switchDatabase('private')
    );

    const status = el(
        'p', '', databasePanel
    );

    status.style.fontWeight = '600';

    const databaseNotice = el(
        'p', '', databasePanel
    );

    databaseNotice.style.fontSize = '13px';

    databaseNotice.style.color = '#64748b';

    const databaseMessage = el(
        'p', '', databasePanel
    );

    databaseMessage.style.color = '#946200';

    /* 公開資料載入異常提示 */

    const loadNotice = el(
        'p', '', databasePanel
    );

    loadNotice.style.color = '#946200';

    const retryButton = btn(

        '重新載入公開資料庫',

        databasePanel,

        async () => {

            databaseMessage.textContent = '';

            retryButton.disabled = true;

            publicButton.disabled = true;

            privateButton.disabled = true;

            file.disabled = true;

            loadNotice.textContent =
                '正在重新載入公開資料庫…';

            try {

                const info =
                    await initializeRoutes({
                        retry: true
                    });

                expandedRoute = null;

                routeLimit = 10;

                peakLimit = 10;

                if (info.publicLoadError) {

                    databaseMessage.textContent =
                        '公開資料重新載入失敗。';

                } else {

                    databaseMessage.textContent =
                        `公開資料庫載入成功：${info.public.count} 筆。`;
                }

            } catch (error) {

                databaseMessage.textContent =
                    `載入失敗：${error.message}`;

            } finally {

                retryButton.disabled = false;

                publicButton.disabled = false;

                privateButton.disabled = false;

                file.disabled = false;

                updateStatus();

                refresh();
            }
        }
    );

    retryButton.hidden = true;

    const database = el(
        'details', null, databasePanel
    );

    const summary = el(
        'summary',
        '私人資料庫管理',
        database
    );

    const file = el(
        'input', null, database
    );

    file.type = 'file';

    file.accept = '.json,application/json';

    file.setAttribute(
        'aria-label',
        '匯入私人路線資料庫'
    );

    file.style.maxWidth = '100%';

    file.style.marginTop = '12px';

    el(
        'p',
        '私人資料僅儲存於目前瀏覽器。' +
        '重新匯入將取代原有私人資料，' +
        '不影響公開資料庫。',
        database
    );

    el(
        'p',
        '私人保存不代表已取得再利用授權，' +
        '請遵守原始來源使用條款。',
        database
    );

    function switchDatabase(nextMode) {

        databaseMessage.textContent = '';

        try {

            setRouteMode(nextMode);

            expandedRoute = null;

            routeLimit = 10;

            peakLimit = 10;

            database.open = false;

            updateStatus();

            refresh();

        } catch (error) {

            databaseMessage.textContent =
                nextMode === 'public' &&
                !getRouteDatabaseStatus().public.loaded

                    ? '公開資料庫尚未載入，' +
                      '目前仍保留私人資料庫。'

                    : error.message;
        }
    }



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

    function missingValueText() {

        return getRouteMode() === 'public'

            ? '暫無合法且範圍一致的公開資料'

            : '未提供';
    }

    function valueText(value, unit) {

        return value == null

            ? missingValueText()

            : `${value} ${unit}`;
    }

    function rangeText(a, b, unit) {

        if (a == null && b == null) {

            return missingValueText();
        }

        if (a == null) {

            return `${b} ${unit}`;
        }

        if (b == null || a === b) {

            return `${a} ${unit}`;
        }

        return `${a}～${b} ${unit}`;
    }



    /* STEP 06-3-D-2 資料授權及來源標示 */

    function isOfficialReference(route) {
        return (
            route.dataRights?.scope ===
                'official_reference_only' &&
            route.source?.kind ===
                'official_route_reference'
        );
    }

    function renderRouteRights(route, parent) {

        const box = el('div', null, parent);

        box.style.marginTop = '16px';
        box.style.padding = '12px';
        box.style.border = '1px solid #dbe5ed';
        box.style.borderRadius = '8px';
        box.style.overflowWrap = 'anywhere';

        el('h4', '資料來源及再利用說明', box);

        const official = isOfficialReference(route);

        const labels = {
            public_allowed: '稽核標記可公開',
            attribution_required: '須標註來源',
            permission_required: '須另取得授權',
            private_only: '不納入公開版',
            unknown: '授權狀態未確認'
        };

        const fieldNames = {
            name: '路線名稱',
            peaks: '包含百岳',
            peakIds: '百岳編號',
            peakElevations: '百岳海拔',
            trailhead: '起登地點',
            endpoint: '結束地點',
            distance: '路線里程',
            elevation: '累計爬升',
            descent: '累計下降',
            days: '行程天數',
            daysMin: '最少天數',
            daysMax: '最多天數',
            minHours: '最短參考時間',
            maxHours: '最長參考時間',
            referenceTimeBasis: '時間計算基準',
            type: '路線類型',
            note: '補充說明',
            gpxDate: 'GPX 紀錄日期',
            gpxEndDate: 'GPX 結束日期',
            gpxUrl: 'GPX 原始連結',
            referenceRecordedMinutes: '山友紀錄時間'
        };

        const fieldLabel = key => {

            if (fieldNames[key]) {
                return fieldNames[key];
            }

            if (key.startsWith('peakElevations')) {
                return '百岳海拔明細';
            }

            return key;
        };

        function safeLink(label, value, target) {

            if (
                typeof value !== 'string' ||
                !value.trim()
            ) return;

            try {

                const url = new URL(value);

                if (
                    !['https:', 'http:'].includes(
                        url.protocol
                    )
                ) return;

                const row = el('p', null, target);
                const link = el('a', label, row);

                link.href = url.href;
                link.target = '_blank';
                link.rel = 'noopener noreferrer';

                link.style.color = '#2879a8';
                link.style.textDecoration = 'underline';

            } catch {
                return;
            }
        }

        /* 官方參考資料 */

        if (official) {

            el(
                'p',
                '資料性質：官方參考資料（公開版草案）',
                box
            );

            el(
                'p',
                '由山中旅人整理，不代表官方背書，亦非 GPX 實際登山紀錄。',
                box
            );

            const fields =
                route.dataRights?.fields || {};

            const sources = new Map();

            const unresolved = [];

            for (
                const [key, item] of
               
                [
                    ...Object.entries(fields),

                    ...(
                        route.dataRights?.peakElevations ?? []
                    ).map(item => [

                        `百岳海拔：${
                            item.officialName ??
                            item.peakId
                        }`,

                        item
                    ])
                ]

            ) {

                if (
                    !item ||
                    typeof item !== 'object'
                ) continue;

                if (
                    ![
                        'public_allowed',
                        'attribution_required'
                    ].includes(item.status)
                ) {

                    unresolved.push(
                        fieldLabel(key)
                    );

                    continue;
                }

                if (
                    !item.sourceUrl ||
                    !item.basisUrl ||
                    !item.attribution ||
                    !item.checkedOn
                ) {

                    unresolved.push(
                        fieldLabel(key)
                    );

                    continue;
                }

                const sourceKey = JSON.stringify([
                    item.sourceUrl,
                    item.basisUrl,
                    item.attribution,
                    item.checkedOn,
                    item.status
                ]);

                if (!sources.has(sourceKey)) {

                    sources.set(sourceKey, {
                        ...item,
                        fields: new Set()
                    });
                }

                sources.get(sourceKey)
                    .fields.add(fieldLabel(key));
            }

            if (!sources.size) {

                el(
                    'p',
                    '尚無完整的公開再利用依據。',
                    box
                );
            }

            let index = 1;

            for (const item of sources.values()) {

                const sourceBox = el(
                    'div',
                    null,
                    box
                );

                sourceBox.style.marginTop = '12px';
                sourceBox.style.paddingTop = '10px';
                sourceBox.style.borderTop =
                    '1px solid #dbe5ed';

                el(
                    'strong',
                    `資料來源 ${index}`,
                    sourceBox
                );

                el(
                    'p',
                    `適用欄位：${
                        [...item.fields].join('、')
                    }`,
                    sourceBox
                );

                el(
                    'p',
                    `稽核狀態：${
                        labels[item.status] ||
                        '尚未確認'
                    }`,
                    sourceBox
                );

                el(
                    'p',
                    item.attribution,
                    sourceBox
                );

                el(
                    'p',
                    `查核日期：${item.checkedOn}`,
                    sourceBox
                );

                safeLink(
                    '查看原始資料來源',
                    item.sourceUrl,
                    sourceBox
                );

                safeLink(
                    '查看授權或法律依據',
                    item.basisUrl,
                    sourceBox
                );

                index++;
            }

            if (unresolved.length) {

                const warning = el(
                    'p',
                    '部分欄位尚無完整公開依據：' +
                    [...new Set(unresolved)].join('、') +
                    '。不得據此認定已取得公開授權。',
                    box
                );

                warning.style.color = '#946200';
            }

            return;
        }

        /* 私人研究資料 */

        if (route.rightsAudit) {

            const audit = route.rightsAudit;

            el(
                'p',
                '資料性質：私人研究資料',
                box
            );

            el(
                'p',
                `路線稽核狀態：${
                    labels[audit.routeStatus] ||
                    '尚未確認'
                }`,
                box
            );

            if (audit.checkedOn) {

                el(
                    'p',
                    `授權查核日期：${audit.checkedOn}`,
                    box
                );
            }

            const details = el(
                'details',
                null,
                box
            );

            el(
                'summary',
                '查看主要欄位授權狀態',
                details
            );

            for (
                const [key, label] of
                Object.entries(fieldNames)
            ) {

                const field = audit.fields?.[key];

                if (!field) continue;

                el(
                    'p',
                    `${label}：${
                        labels[field.status] ||
                        '尚未確認'
                    }`,
                    details
                );
            }

        } else {

            el(
                'p',
                '資料性質：既有匯入資料，未附授權稽核資訊。',
                box
            );
        }

        const warning = el(
            'p',
            '私人保存不代表已取得再利用授權。' +
            '請遵守原始來源使用條款，' +
            '不得將未確認授權的資料重新公開。',
            box
        );

        warning.style.color = '#946200';
    }


    function renderRouteDetails(route, card) {

        const box = el('div', null, card);

        box.style.marginTop = '16px';
        box.style.paddingTop = '12px';
        box.style.borderTop = '1px solid #dbe5ed';
        box.style.lineHeight = '1.7';
        box.style.overflowWrap = 'anywhere';

        const show = (label, value) => {

            const row = el('p', null, box);

            row.style.margin = '6px 0';

            el('strong', `${label}：`, row);

            el(
                'span',
               value == null || value === ''
    ? missingValueText()
    : String(value),
                row
            );
        };

        const formatDate = value => {

            if (!value) return '未提供';

            return String(value).replace(/-/g, '/');
        };

        const formatMinutes = value => {

            if (
                value == null ||
                !Number.isFinite(value) ||
                value < 0
            ) {
                return '未提供';
            }

            const total = Math.round(value);

            const hours = Math.floor(total / 60);
            const minutes = total % 60;

            return `${hours} 小時 ${minutes} 分鐘`;
        };

        /* 資料核實狀態 */

        el('h3', '路線詳細資訊', box);

        const verification = el('p', null, box);

        verification.style.padding = '10px 12px';
        verification.style.borderRadius = '8px';
        verification.style.fontWeight = '600';

        
        if (isOfficialReference(route)) {

            verification.textContent =
                '官方路線參考｜非 GPX 實績';

            verification.style.background = '#e8f1f8';
            verification.style.color = '#305f7c';

        } else if (
            route.verified === true &&
            route.verificationStatus ===
                'verified_scope_stats_latest_located'
        ) {


            verification.textContent =
                'GPX 已核對｜本次檢索取得近期適配紀錄';

            verification.style.background = '#e8f3ec';
            verification.style.color = '#286044';

        } else if (
            route.verified === true &&
            route.verificationStatus ===
                'verified_scope_stats_recency_not_exhaustive'
        ) {

            verification.textContent =
                'GPX 已核對｜未確認是否為最新紀錄';

            verification.style.background = '#e8f3ec';
            verification.style.color = '#286044';

        } else if (
            route.verificationStatus ===
                'insufficient_data'
        ) {

            verification.textContent =
                '資料不足｜部分資訊尚未核實';

            verification.style.background = '#fff3dc';
            verification.style.color = '#946200';

        } else if (route.verified === true) {

            verification.textContent =
                '資料庫標記已核對｜核實範圍請參考來源';

            verification.style.background = '#e8f3ec';
            verification.style.color = '#286044';

        } else {

            verification.textContent =
                '尚未核實｜僅供行程規劃參考';

            verification.style.background = '#eef2f6';
            verification.style.color = '#526579';
        }

        /* 路線基本資料 */

        show('路線類型', route.type);
        show('起登地點', route.trailhead);
        show('結束地點', route.endpoint);

        /* 山岳名稱與海拔 */

        el('h4', '路線包含百岳', box);

        if (!route.peaks.length) {

            el('p', '山岳關聯尚待核對', box);

        } else {

            const peakList = el('div', null, box);

            for (const name of route.peaks) {

                const item = Array.isArray(
                    route.peakElevations
                )
                    ? route.peakElevations.find(
                        p => p.name === name
                    )
                    : null;

                const peak = getPeakByName(name);

                
                const elevation =
                    isOfficialReference(route)

                        ? item?.elevationM ?? null

                        : item?.elevationM ??
                          peak?.elevation ??
                          null;


                const row = el(
                    'div',
                    null,
                    peakList
                );

                row.style.display = 'flex';
                row.style.justifyContent =
                    'space-between';

                row.style.gap = '12px';
                row.style.padding = '6px 0';

                row.style.borderBottom =
                    '1px solid #e8eef3';

                el('span', name, row);

                el(
                    'span',
                    elevation == null
                        ? '海拔未提供'
                        : `${elevation} m`,
                    row
                );
            }
        }

        if (
            route.verified !== true ||
            (
                route.peakMappingStatus &&
                route.peakMappingStatus !==
                    'scope_checked'
            )
        ) {

            el(
                'p',
                '上述山岳為資料庫關聯項目，不代表已確認完整登頂範圍。',
                box
            );
        }

       
        /* 區分官方參考與 GPX 實際紀錄 */

        if (isOfficialReference(route)) {

            el('h4', '官方參考行程資訊', box);

            show(
                '參考行程天數',
                rangeText(
                    route.daysMin,
                    route.daysMax,
                    '天'
                )
            );

            show(
                '官方參考時間',
                rangeText(
                    route.minHours,
                    route.maxHours,
                    '小時'
                )
            );

            if (route.referenceTimeBasis) {

                show(
                    '時間計算基準',
                    route.referenceTimeBasis
                );
            }


            el(
                'p',
                '官方參考時間並非山友實際紀錄，' +
                '也不是個人體能預估。',
                box
            );

        } else {

            el('h4', 'GPX 山友參考紀錄', box);

            show(
                '實際登山日期',
                formatDate(route.gpxDate)
            );

            if (
                route.gpxEndDate &&
                route.gpxEndDate !== route.gpxDate
            ) {

                show(
                    '實際結束日期',
                    formatDate(route.gpxEndDate)
                );
            }

            show(
                '山友紀錄時間',
                formatMinutes(
                    route.referenceRecordedMinutes
                )
            );

            show(
                '時間計算基準',
                route.referenceTimeBasis
            );
        }



        const checkedThrough =
            route.source?.checkedThrough;

        if (checkedThrough) {

            show(
                '資料查核截至',
                formatDate(checkedThrough)
            );
        }

        /* 安全處理外部連結 */

        function addSourceLink(label, value) {

            if (
                typeof value !== 'string' ||
                !value.trim()
            ) {
                return false;
            }

            let url;

            try {

                url = new URL(value);

                if (
                    !['https:', 'http:'].includes(
                        url.protocol
                    )
                ) {
                    return false;
                }

            } catch {

                return false;
            }

            const row = el('p', null, box);

            const link = el('a', label, row);

            link.href = url.href;
            link.target = '_blank';
            link.rel = 'noopener noreferrer';

            link.style.color = '#2879a8';
            link.style.textDecoration = 'underline';

            return true;
        }

        el('h4', '資料來源', box);

        
        const hasGpx =
            !isOfficialReference(route) &&
            addSourceLink(
                '查看 GPX 原始紀錄',
                route.gpxUrl
            );

        if (
            !isOfficialReference(route) &&
            !hasGpx
        ) {

            el(
                'p',
                'GPX 原始紀錄：未提供',
                box
            );
        }


        const sources = new Set();

        const source = route.source;

        if (typeof source === 'string') {

            sources.add(source);

        } else if (source) {

            if (source.url) {
                sources.add(source.url);
            }

            for (const key of [
                'referenceUrls',
                'geometryEvidenceUrls'
            ]) {

                if (Array.isArray(source[key])) {

                    for (const url of source[key]) {
                        sources.add(url);
                    }
                }
            }
        }

        if (
            Array.isArray(
                route.geometrySourceUrls
            )
        ) {

            for (
                const url of
                route.geometrySourceUrls
            ) {
                sources.add(url);
            }
        }

        sources.delete(route.gpxUrl);

        let sourceIndex = 1;

        for (const url of sources) {

            if (
                addSourceLink(
                    `查看參考來源 ${sourceIndex}`,
                    url
                )
            ) {
                sourceIndex++;
            }
        }

        if (
            !hasGpx &&
            sourceIndex === 1
        ) {

            el(
                'p',
                '其他來源連結：未提供',
                box
            );
        }
        /* STEP 06-3-D-2 授權及來源資訊 */

        renderRouteRights(route, box);
        /* 補充說明 */

        if (route.note) {

            el('h4', '路線補充說明', box);

            const note = el(
                'p',
                route.note,
                box
            );

            note.style.whiteSpace = 'pre-wrap';
        }

        /* 使用限制 */

        const warning = el(
            'p',
            '以上數值為路線或山友實際紀錄的參考資料，並非個人體能預估。路線開放、天候、入園及入山申請狀態，請於出發前另行確認。',
            box
        );

        warning.style.fontSize = '13px';
        warning.style.color = '#64748b';
        warning.style.marginTop = '16px';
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
`${isOfficialReference(route)
    ? '官方參考天數'
    : '建議天數'}：${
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
                `${isOfficialReference(route)
    ? '官方參考時間'
    : '參考時間'}：${
                    rangeText(
                        route.minHours,
                        route.maxHours,
                        '小時'
                    )
                }`,
                card
            );

           /* STEP 06-3-C 路線詳細資訊 */

renderRouteDetails(route, card);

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
                getRouteMode() === 'public'
    ? ` ${peak.name}`
    : ` ${peak.name}｜${peak.elevation} m`,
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

    function updateStatus() {

        const info = getRouteDatabaseStatus();

        const current = getRouteMode();

        const isPublic = current === 'public';

        const active = info[current];

        publicButton.textContent =
            info.public.loaded
                ? `公開路線（${info.public.count}）`
                : '公開路線（尚未載入）';

        privateButton.textContent =
            `私人路線（${info.private.count}）`;

        publicButton.className =
            isPublic
                ? 'primary-button'
                : 'secondary-button';

        privateButton.className =
            isPublic
                ? 'secondary-button'
                : 'primary-button';

        publicButton.setAttribute(
            'aria-pressed',
            String(isPublic)
        );

        privateButton.setAttribute(
            'aria-pressed',
            String(!isPublic)
        );

        status.textContent =
            `${isPublic ? '公開' : '私人'}資料庫：` +
            `${active.count} 筆路線`;

        databaseNotice.textContent =
            isPublic

                ? '官方參考資料，非 GPX 實際紀錄。' +
                  '公開再利用依據請查看各路線來源。'

                : '本機私人研究資料，' +
                  '不會透過此匯入功能上傳伺服器。';

        /* 公開及私人資料載入狀態 */

        const messages = [];

        if (info.initializing) {

            messages.push(
                '路線資料庫載入中…'
            );

        } else if (info.publicLoadError) {

            messages.push(
                '公開資料載入異常：' +
                info.publicLoadError
            );

            if (info.public.loaded) {

                messages.push(
                    '目前保留上次成功載入的公開資料。'
                );

            } else {

                messages.push(
                    '可暫時使用私人資料或手動新增。'
                );
            }
        }

        if (info.privateLoadError) {

            messages.push(
                '私人資料讀取異常：' +
                info.privateLoadError +
                '。原始儲存資料未被刪除。'
            );
        }

        loadNotice.textContent =
            messages.join(' ');

        loadNotice.hidden =
            messages.length === 0;

        retryButton.hidden =

            info.initializing ||

            (
                info.public.loaded &&
                !info.publicLoadError
            );

        database.hidden = isPublic;

        summary.textContent =
            `私人資料庫管理（${info.private.count} 筆）`;
    }

    /* 匯入私人資料 */

    file.addEventListener(
        'change',
        async () => {

            databaseMessage.textContent = '';

            try {

                if (!file.files[0]) return;

                const info =
                    getRouteDatabaseStatus();

                if (info.private.count > 0) {

                    const accepted = confirm(
                        `目前已有 ${info.private.count} 筆私人路線。` +
                        '\n重新匯入將取代原有私人資料。' +
                        '\n確定繼續嗎？'
                    );

                    if (!accepted) return;
                }

                file.disabled = true;

                publicButton.disabled = true;

                privateButton.disabled = true;

                const rows = await importRouteFile(
                    file.files[0]
                );

                routeLimit = 10;

                peakLimit = 10;

                expandedRoute = null;

                database.open = false;

                updateStatus();

                databaseMessage.textContent =
                    `私人資料庫匯入成功：${rows.length} 筆。`;

                refresh();

            } catch (error) {

                updateStatus();

                databaseMessage.textContent =
                    `匯入失敗：${error.message}`;

            } finally {

                file.value = '';

                file.disabled = false;

                publicButton.disabled = false;

                privateButton.disabled = false;
            }
        }
    );


    /* STEP 06-3-D-4-4
       使用全站共用初始化結果 */

    updateStatus();

    refresh();

    const initialization = initializeRoutes();

    if (getRouteDatabaseStatus().initializing) {

        publicButton.disabled = true;

        privateButton.disabled = true;

        file.disabled = true;

        updateStatus();
    }

    initialization.then(() => {

        if (!databasePanel.isConnected) return;

        publicButton.disabled = false;

        privateButton.disabled = false;

        file.disabled = false;

        updateStatus();

        refresh();

    }).catch(error => {

        if (!databasePanel.isConnected) return;

        publicButton.disabled = false;

        privateButton.disabled = false;

        file.disabled = false;

        databaseMessage.textContent =
            `讀取失敗：${error.message}`;

        updateStatus();

        refresh();
    });
}

