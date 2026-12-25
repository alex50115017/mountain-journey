
/* =========================================
   山中旅人 Mountain Journey
   路線資料庫搜尋引擎 V2.0
   STEP 06-3-D-3-1 公開與私人資料庫分流
========================================= */

import { getPeakByName } from './peaks.js';

/* 儲存設定 */

const KEY = 'mj_route_review_v1';

const MODE_KEY = 'mj_route_mode_v1';

const PUBLIC_STATUS =
    'public_draft_attribution_display_required';

const norm = v => String(v ?? '')
    .normalize('NFKC')
    .replace(/峯/g, '峰')
    .replace(/\s+/g, '')
    .toLowerCase();

const peakKey = v =>
    getPeakByName(v)?.id ?? norm(v);

const clone = value =>
    JSON.parse(JSON.stringify(value));

/* 獨立資料庫 */

const databases = {

    private: {
        routes: [],
        aliases: Object.create(null),
        version: null,
        loaded: false
    },

    public: {
        routes: [],
        aliases: Object.create(null),
        version: null,
        loaded: false
    }
};

let activeMode = 'private';

/* STEP 06-3-D-4-4 初始化狀態 */

let initializationPromise = null;

let publicLoadError = null;

let privateLoadError = null;

let initializing = false;

/* 資料庫模式 */

export function getRouteMode() {

    return activeMode;
}

export function setRouteMode(mode) {

    if (!['public', 'private'].includes(mode)) {

        throw new Error('不支援的資料庫模式');
    }

    if (!databases[mode].loaded) {

        throw new Error('此資料庫尚未載入');
    }

    localStorage.setItem(MODE_KEY, mode);

    activeMode = mode;

    return getRoutes();
}


export function getRouteDatabaseStatus() {

    return {

        activeMode,

        initializing,

        publicLoadError,

        privateLoadError,


        private: {

            count: databases.private.routes.length,

            version: databases.private.version,

            loaded: databases.private.loaded
        },

        public: {

            count: databases.public.routes.length,

            version: databases.public.version,

            loaded: databases.public.loaded
        }
    };
}

/* 安全網址檢查 */

function isSafeUrl(value) {

    if (
        typeof value !== 'string' ||
        !value.trim()
    ) return false;

    try {

        const url = new URL(value);

        return ['https:', 'http:']
            .includes(url.protocol);

    } catch {

        return false;
    }
}

/* 公開授權欄位檢查 */

function hasPublicRights(item) {

    return Boolean(

        item &&

        [
            'public_allowed',
            'attribution_required'
        ].includes(item.status) &&

        isSafeUrl(item.sourceUrl) &&

        isSafeUrl(item.basisUrl) &&

        typeof item.attribution === 'string' &&

        item.attribution.trim() &&

        typeof item.checkedOn === 'string' &&

        /^\d{4}-\d{2}-\d{2}$/
            .test(item.checkedOn)
    );
}

/* STEP 06-3-D-4-2
   公開資料欄位白名單 */

const PUBLIC_FIELD_KEYS = [

    'name',
    'peaks',
    'trailhead',
    'endpoint',
    'distance',
    'elevation',
    'descent',
    'days',
    'daysMin',
    'daysMax',
    'minHours',
    'maxHours',
    'referenceTimeBasis',
    'type',
    'note'
];

const PUBLIC_RIGHTS_KEYS = [

    'status',
    'sourceUrl',
    'basisUrl',
    'attribution',
    'checkedOn'
];

function assertAllowedKeys(
    object,
    allowed,
    label
) {

    if (

        !object ||

        typeof object !== 'object' ||

        Array.isArray(object)

    ) {

        throw new Error(
            `${label}：資料格式異常`
        );
    }

    for (const key of Object.keys(object)) {

        if (!allowed.includes(key)) {

            throw new Error(
                `${label}：不允許的公開欄位 ${key}`
            );
        }
    }
}

function validatePublicSchema(route) {

    const label = route.name;

    assertAllowedKeys(

        route,

        [

            ...PUBLIC_FIELD_KEYS,

            'id',
            'peakIds',
            'peakElevations',
            'source',
            'dataRights',
            'verified',
            'verificationStatus',

            /* 僅允許空值的相容欄位 */

            'gpxDate',
            'gpxEndDate',
            'gpxUrl',
            'referenceRecordedMinutes'
        ],

        label
    );

    assertAllowedKeys(

        route.source,

        [

            'kind',
            'url',
            'checkedThrough'
        ],

        `${label}／來源`
    );

    assertAllowedKeys(

        route.dataRights,

        [

            'scope',
            'fields',
            'peakElevations'
        ],

        `${label}／授權`
    );

    assertAllowedKeys(

        route.dataRights.fields,

        PUBLIC_FIELD_KEYS,

        `${label}／欄位授權`
    );

    for (
        const [key, item] of
        Object.entries(route.dataRights.fields)
    ) {

        assertAllowedKeys(

            item,

            PUBLIC_RIGHTS_KEYS,

            `${label}／${key}`
        );

        if (!hasPublicRights(item)) {

            throw new Error(
                `${label}：${key} 授權資料異常`
            );
        }
    }

    /* 文字欄位格式 */

    for (const key of [

        'trailhead',
        'endpoint',
        'type',
        'note',
        'referenceTimeBasis'

    ]) {

        if (

            route[key] != null &&

            typeof route[key] !== 'string'

        ) {

            throw new Error(
                `${label}：${key} 格式異常`
            );
        }
    }

    if (

        route.days != null &&

        (
            !Number.isInteger(route.days) ||
            route.days < 1
        )

    ) {

        throw new Error(
            `${label}：行程天數異常`
        );
    }

    if (

        route.peakIds != null &&

        (
            !Array.isArray(route.peakIds) ||

            route.peakIds.some(
                id => typeof id !== 'string'
            )
        )

    ) {

        throw new Error(
            `${label}：百岳識別碼異常`
        );
    }

    const elevations =
        route.peakElevations ?? [];

    const elevationRights =
        route.dataRights.peakElevations ?? [];

    if (

        !Array.isArray(elevations) ||

        !Array.isArray(elevationRights)

    ) {

        throw new Error(
            `${label}：百岳海拔格式異常`
        );
    }

    for (const item of elevations) {

        assertAllowedKeys(

            item,

            [

                'peakId',
                'name',
                'elevationM'
            ],

            `${label}／百岳海拔`
        );

        if (

            typeof item.peakId !== 'string' ||

            typeof item.name !== 'string' ||

            !route.peaks.includes(item.name)

        ) {

            throw new Error(
                `${label}：百岳海拔識別異常`
            );
        }
    }

    for (const item of elevationRights) {

        assertAllowedKeys(

            item,

            [

                ...PUBLIC_RIGHTS_KEYS,

                'peakId',
                'officialName'
            ],

            `${label}／海拔授權`
        );

        if (

            typeof item.peakId !== 'string' ||

            typeof item.officialName !== 'string' ||

            !hasPublicRights(item)

        ) {

            throw new Error(
                `${label}：海拔授權資料異常`
            );
        }
    }
}


/* 公開資料安全檢查 */

function validatePublicRoute(route) {

    validatePublicSchema(route);

    if (!route.id.startsWith('PUB-')) {

        throw new Error(
            `${route.name}：公開路線 ID 異常`
        );
    }

    if (
        route.dataRights?.scope !==
            'official_reference_only' ||

        route.source?.kind !==
            'official_route_reference' ||

        !isSafeUrl(route.source?.url)
    ) {

        throw new Error(
            `${route.name}：缺少官方來源資訊`
        );
    }

    if (
        route.verified !== false ||

        route.verificationStatus !==
            'official_reference_scope_only_not_gpx_verified'
    ) {

        throw new Error(
            `${route.name}：公開路線核實狀態異常`
        );
    }

    /* 不允許私人 GPX 資料混入 */

    for (const key of [

        'gpxDate',
        'gpxEndDate',
        'gpxUrl',
               'referenceRecordedMinutes',
        'gpx',
        'gpxFile',
        'track',
        'trackPoints',
        'geometry',
        'geometrySourceUrls',
        'rightsAudit'

    ]) {

        if (route[key] != null) {

            throw new Error(
                `${route.name}：包含非公開欄位 ${key}`
            );
        }
    }

    /* 官方參考時間基準 */

    if (route.referenceTimeBasis != null) {

        if (

            route.referenceTimeBasis !==
                '官方規劃參考時數（非山友實測／移動時間）' ||

            (
                route.minHours == null &&
                route.maxHours == null
            )

        ) {

            throw new Error(
                `${route.name}：公開參考時間基準異常`
            );
        }
    }


    const fields = route.dataRights?.fields;

    if (!fields || typeof fields !== 'object') {

        throw new Error(
            `${route.name}：缺少欄位授權資訊`
        );
    }

    /* 有數值的欄位必須有公開依據 */

    for (const key of [

        'name',
        'peaks',
        'trailhead',
        'endpoint',
        'distance',
        'elevation',
        'descent',
        'days',
        'daysMin',
        'daysMax',
                'minHours',
        'maxHours',
        'referenceTimeBasis',
        'type',
        'note'

    ]) {

        const value = route[key];

        if (
            value == null ||
            value === '' ||
            (
                Array.isArray(value) &&
                !value.length
            )
        ) continue;

        if (!hasPublicRights(fields[key])) {

            throw new Error(
                `${route.name}：${key} 缺少完整公開依據`
            );
        }
    }

    /* 百岳海拔使用獨立授權依據 */

    const elevations = route.peakElevations ?? [];

    const elevationRights =
        route.dataRights?.peakElevations ?? [];

    if (
        !Array.isArray(elevations) ||
        !Array.isArray(elevationRights)
    ) {

        throw new Error(
            `${route.name}：百岳海拔資料格式異常`
        );
    }

    for (const peak of elevations) {

        if (peak.elevationM == null) continue;

        if (
            !Number.isFinite(peak.elevationM) ||
            peak.elevationM < 0
        ) {

            throw new Error(
                `${route.name}：百岳海拔數值異常`
            );
        }

        const rights = elevationRights.find(
            item => item.peakId === peak.peakId
        );

        if (!hasPublicRights(rights)) {

            throw new Error(
                `${route.name}：${peak.name} 缺少海拔公開依據`
            );
        }
    }
}

/* 共用資料驗證 */

function prepareRouteData(data, mode) {

    if (!Array.isArray(data?.routes)) {

        throw new Error('路線資料格式錯誤');
    }

    if (
        mode === 'public' &&
        data.publicationStatus !== PUBLIC_STATUS
    ) {

        throw new Error(
            '公開資料庫版本或發布狀態不符'
        );
    }

    if (
        mode === 'private' &&
        data.publicationStatus === PUBLIC_STATUS
    ) {

        throw new Error(
            '這是公開版資料，不可覆蓋私人資料庫'
        );
    }

    const ids = new Set();

    const next = data.routes.map(r => {

        if (
            !r ||

            typeof r.id !== 'string' ||

            !r.id.trim() ||

            typeof r.name !== 'string' ||

            !r.name.trim() ||

            ids.has(r.id) ||

            !Array.isArray(r.peaks) ||

            r.peaks.some(
                p => typeof p !== 'string'
            )
        ) {

            throw new Error('路線識別資料異常');
        }

        if (
            mode === 'private' &&
            r.id.startsWith('PUB-')
        ) {

            throw new Error(
                '公開路線不可匯入私人資料庫'
            );
        }

        ids.add(r.id);

        for (const k of [

            'distance',
            'elevation',
            'descent',
            'minHours',
            'maxHours',
            'daysMin',
            'daysMax'

        ]) {

            if (
                r[k] != null &&

                (
                    !Number.isFinite(r[k]) ||
                    r[k] < 0
                )
            ) {

                throw new Error(
                    `${r.name}：${k} 數值異常`
                );
            }
        }

        if (
            r.daysMin != null &&
            r.daysMax != null &&
            r.daysMin > r.daysMax
        ) {

            throw new Error(
                `${r.name}：行程天數範圍異常`
            );
        }

        if (
            r.minHours != null &&
            r.maxHours != null &&
            r.minHours > r.maxHours
        ) {

            throw new Error(
                `${r.name}：參考時間範圍異常`
            );
        }

        if (mode === 'public') {

            validatePublicRoute(r);
        }

        return {

            ...clone(r),

            peakIds: [
                ...new Set(
                    r.peaks.map(peakKey)
                )
            ]
        };
    });

    /* 保留原有路線 ID 別名 */

    const nextAliases = Object.create(null);

    if (mode === 'private') {

        for (
            const [oldId, newId] of
            Object.entries(
                data.routeAliases ?? {}
            )
        ) {

            if (

                typeof newId === 'string' &&

                !oldId.startsWith('PUB-') &&

                !ids.has(oldId) &&

                ids.has(newId)

            ) {

                nextAliases[oldId] = newId;
            }
        }
    }

    return {

        routes: next,

        aliases: nextAliases,

        version: data.version ?? null,

        loaded: true
    };
}

/* 私人資料載入 */

export function loadRouteData(data) {

    const prepared =
        prepareRouteData(data, 'private');

    databases.private = prepared;

    activeMode = 'private';

    return getRoutes();
}

/* 公開資料載入 */

export function loadPublicRouteData(data) {

    const prepared =
        prepareRouteData(data, 'public');

    databases.public = prepared;

    return clone(prepared.routes);
}

/* 私人資料匯入 */

export async function importRouteFile(file) {

    const data = JSON.parse(
        await file.text()
    );

    /* 先驗證，不直接覆蓋既有資料 */

    const prepared =
        prepareRouteData(data, 'private');

    /* 儲存成功後才更新記憶體 */

    localStorage.setItem(
        KEY,
        JSON.stringify(data)
    );

    databases.private = prepared;

    activeMode = 'private';

    try {

        localStorage.setItem(
            MODE_KEY,
            'private'
        );

    } catch {

        /* 模式記憶失敗不影響已儲存資料 */
    }

    return getRoutes();
}

/* 還原既有私人資料 */

export function restoreRoutes() {

    const raw = localStorage.getItem(KEY);

    if (raw) {

        const prepared = prepareRouteData(
            JSON.parse(raw),
            'private'
        );

        databases.private = prepared;

    } else {

        databases.private = {

            routes: [],

            aliases: Object.create(null),

            version: null,

            loaded: true
        };
    }

    const savedMode =
        localStorage.getItem(MODE_KEY);

    if (
        ['public', 'private'].includes(
            savedMode
        ) &&

        databases[savedMode].loaded
    ) {

        activeMode = savedMode;

    } else if (
        !databases[activeMode].loaded
    ) {

        activeMode = 'private';
    }

    return getRoutes();
}

/* STEP 06-3-D-4-4
   公開資料庫自動載入及模式記憶 */

export function initializeRoutes(
    { retry = false } = {}
) {

    if (initializing && initializationPromise) {

        return initializationPromise;
    }

    if (initializationPromise && !retry) {

        return initializationPromise;
    }

    initializing = true;

    initializationPromise = (async () => {

        publicLoadError = null;

        privateLoadError = null;

        let savedMode = null;

        /* 還原私人資料 */

        try {

            restoreRoutes();

            savedMode =
                localStorage.getItem(MODE_KEY);

        } catch (error) {

            privateLoadError =
                error.message || String(error);

            console.warn(
                '私人路線資料還原失敗：',
                error
            );
        }

        /* 自動載入公開資料 */

        const controller =
            new AbortController();

        const timeout = setTimeout(
            () => controller.abort(),
            8000
        );

        try {

            const url = new URL(
                '../data/routes-public.json',
                import.meta.url
            );

            const response = await fetch(url, {

                cache: 'no-cache',

                signal: controller.signal
            });

            if (!response.ok) {

                throw new Error(
                    `HTTP ${response.status}`
                );
            }

            const data = await response.json();

            if (
                !Array.isArray(data.routes) ||
                !data.routes.length
            ) {

                throw new Error(
                    '公開資料庫沒有有效路線'
                );
            }

            /* 沿用既有白名單及授權驗證 */

            loadPublicRouteData(data);

        } catch (error) {

            publicLoadError =
                error.name === 'AbortError'

                    ? '公開資料載入逾時'

                    : error.message ||
                      String(error);

            console.warn(
                '公開路線資料載入失敗：',
                error
            );

        } finally {

            clearTimeout(timeout);
        }

        /* 重新讀取最新模式偏好 */

        try {

            savedMode =
                localStorage.getItem(MODE_KEY);

        } catch {

            /* 保留原本取得的模式 */
        }

        const preferredMode =

            ['public', 'private'].includes(
                savedMode
            )

                ? savedMode

                : databases.private.routes.length > 0

                    ? 'private'

                    : 'public';

        /* 還原模式，不覆寫原始偏好 */

        if (databases[preferredMode].loaded) {

            activeMode = preferredMode;

        } else if (databases.public.loaded) {

            activeMode = 'public';

        } else {

            activeMode = 'private';
        }

    })().finally(() => {

        initializing = false;

    }).then(() => {

        return getRouteDatabaseStatus();
    });

    return initializationPromise;
}



/* 取得目前資料庫路線 */

export function getRoutes(mode = activeMode) {

    if (!['public', 'private'].includes(mode)) {

        throw new Error('資料庫模式異常');
    }

    return clone(databases[mode].routes);
}

/* 路線 ID 查找 */

function findRouteInDatabase(id, mode) {

    const database = databases[mode];

    const direct = database.routes.find(
        r => r.id === id
    );

    if (direct) return clone(direct);

    const mappedId = Object.prototype
        .hasOwnProperty.call(
            database.aliases,
            id
        )
        ? database.aliases[id]
        : null;

    if (!mappedId) return null;

    const mapped = database.routes.find(
        r => r.id === mappedId
    );

    return mapped ? clone(mapped) : null;
}

/* 歷史行程跨資料庫查找 */

export function getRouteById(id) {

    if (typeof id !== 'string') {

        return null;
    }

    const mode = id.startsWith('PUB-')

        ? 'public'

        : 'private';

    return findRouteInDatabase(id, mode);
}

/* 關鍵字搜尋 */

export function searchRoutes(keyword = '') {

    const q = norm(keyword);

    const p = getPeakByName(keyword);

    return getRoutes().filter(r =>

        !q ||

        norm([

            r.name,

            r.trailhead,

            r.endpoint,

            ...r.peaks

        ].join(' ')).includes(q) ||

        (
            p &&
            r.peakIds.includes(p.id)
        )
    );
}

/* 百岳組合搜尋 */

export function getRoutesForPeaks(
    names = [],
    exact = false
) {

    const ids = [

        ...new Set(
            names.map(peakKey)
        )
    ];

    return ids.length

        ? getRoutes().filter(r =>

            ids.every(id =>
                r.peakIds.includes(id)
            ) &&

            (
                !exact ||

                r.peakIds.length ===
                    ids.length
            )
        )

        : [];
}

/* 行程預設資料 */

export function getRouteDefaults(id) {

    const r = getRouteById(id);

    if (!r) return null;

    const routeDatabase =
        r.id.startsWith('PUB-')

            ? 'public'

            : 'private';

    return {

        routeId: r.id,

        routeDatabase,

        name: r.name,

        peaks: r.peaks.join('、'),

        distance: r.distance ?? null,

        elevation: r.elevation ?? null,

        descent: r.descent ?? null,

        days: r.daysMin === r.daysMax

            ? r.daysMin ?? null

            : null,

        daysMin: r.daysMin ?? null,

        daysMax: r.daysMax ?? null,

        referenceMinHours:
            r.minHours ?? null,

        referenceMaxHours:
            r.maxHours ?? null,

        referenceTimeBasis:
            r.referenceTimeBasis ?? null,

        minutes: null,

        dataSource: 'reference',

        verified: false,

        source: r.source ?? null,

        dataRights: r.dataRights ?? null,

        verificationStatus:
            r.verificationStatus ?? null
    };
}

/* 資料庫驗證統計 */

export function validateRoutes(
    mode = activeMode
) {

    const routes = getRoutes(mode);

    return {

        total: routes.length,

        mapped: routes.filter(
            r => r.peaks.length
        ).length,

        unmapped: routes.filter(
            r => !r.peaks.length
        ).map(r => r.name),

        unrecognized: [

            ...new Set(

                routes.flatMap(r => r.peaks)

                    .filter(
                        p => !getPeakByName(p)
                    )
            )
        ],

        verified: routes.filter(
            r => r.verified === true
        ).length
    };
}
