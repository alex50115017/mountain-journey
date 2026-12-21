
/* =========================================
   山中旅人 Mountain Journey
   個人登山紀錄管理 V2.0
========================================= */

import {
    renderAchievements
} from './achievements.js';

import {
    renderRoutePicker
} from './route-picker.js';

const STORAGE_KEY = 'mj_journeys_v1';

const CATEGORIES = [
    '百岳',
    '小百岳',
    '中級山',
    '郊山',
    '縱走',
    '其他'
];

let container = null;
let context = null;
let records = [];

/* 基礎工具 */

function el(tag, text, parent) {

    const node = document.createElement(tag);

    if (text != null) {
        node.textContent = text;
    }

    if (parent) {
        parent.append(node);
    }

    return node;
}

function button(
    text,
    parent,
    action,
    type = 'secondary'
) {

    const node = el(
        'button',
        text,
        parent
    );

    node.type = 'button';

    node.className = `${type}-button`;

    node.addEventListener(
        'click',
        action
    );

    return node;
}

function today() {

    const parts = new Intl.DateTimeFormat(
        'en-CA',
        {
            timeZone: 'Asia/Taipei',
            year: 'numeric',
            month: '2-digit',
            day: '2-digit'
        }
    ).formatToParts(new Date());

    const get = type => parts.find(
        p => p.type === type
    ).value;

    return [
        get('year'),
        get('month'),
        get('day')
    ].join('-');
}

function numberOrNull(value) {

    if (
        value == null ||
        String(value).trim() === ''
    ) {
        return null;
    }

    const n = Number(value);

    if (!Number.isFinite(n) || n < 0) {
        throw new Error('請輸入有效的非負數值');
    }

    return n;
}

function displayNumber(value, unit) {

    return value == null || value === ''

        ? '未提供'

        : `${value} ${unit}`;
}

function displayTime(minutes) {

    if (minutes == null || minutes === '') {
        return '未提供';
    }

    return `${Math.floor(minutes / 60)} 小時 ` +
        `${minutes % 60} 分鐘`;
}

function peakNames(value) {

    return [...new Set(

        (
            Array.isArray(value)

                ? value

                : String(value || '')
                    .split(/[、，,；;\n／]+/)

        ).map(v => String(v).trim())
            .filter(Boolean)
    )];
}

/* 資料讀取及儲存 */

function loadRecords() {

    const raw = localStorage.getItem(
        STORAGE_KEY
    );

    const data = JSON.parse(raw || '[]');

    if (!Array.isArray(data)) {
        throw new Error('登山紀錄格式異常');
    }

    records = data;
}

function saveRecords(next) {

    localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify(next)
    );

    records = next;
}

export function getJourneys() {

    loadRecords();

    return JSON.parse(
        JSON.stringify(records)
    );
}

/* 模組入口 */

export function render(target, appContext) {

    container = target;
    context = appContext;

    try {

        loadRecords();
        renderList();

    } catch (error) {

        container.replaceChildren();

        el(
            'p',
            `無法讀取登山紀錄：${error.message}`,
            container
        );
    }
}

/* 新增紀錄入口 */

export function openCreateForm() {

    if (!container) return;

    renderPicker([]);
}

/* 頁面標題 */

function heading(title, subtitle) {

    const box = el(
        'div',
        null,
        container
    );

    box.className = 'section-heading';

    el('h2', title, box);

    if (subtitle) {
        el('p', subtitle, box);
    }

    return box;
}

/* 登山紀錄列表 */

function renderList() {

    container.replaceChildren();

    heading(
        '我的登山足跡',
        '記錄每一次登山旅程'
    );

    const actions = el(
        'div',
        null,
        container
    );

    actions.className = 'form-actions';

    button(
        '＋ 新增登山紀錄',
        actions,
        () => renderPicker([]),
        'primary'
    );

    button(
        '百岳成就',
        actions,
        showAchievements
    );

    button(
        '備份登山紀錄',
        actions,
        backupRecords
    );

    /* 統計資料 */

    const grid = el(
        'div',
        null,
        container
    );

    grid.className = 'stats-grid';

    const sum = key => {

        const values = records

            .filter(r =>
                r[key] != null &&
                r[key] !== '' &&
                (
                    r.metricSources?.[key] ||
                    r.dataSource
                ) !== 'reference'
            )

            .map(r => Number(r[key]))

            .filter(Number.isFinite);

        return values.length

            ? values.reduce(
                (a, b) => a + b,
                0
            )

            : null;
    };

    const distance = sum('distance');
    const elevation = sum('elevation');

    const stats = [

        ['登山次數', `${records.length} 次`],

        [
            '累計實際里程',
            distance == null
                ? '未提供'
                : `${distance.toFixed(1)} km`
        ],

        [
            '累計實際爬升',
            elevation == null
                ? '未提供'
                : `${Math.round(elevation)} m`
        ]

    ];

    for (const [label, value] of stats) {

        const card = el(
            'div',
            null,
            grid
        );

        card.className = 'stat-card';

        el('p', label, card);
        el('h2', value, card);
    }

    /* 搜尋紀錄 */

    const search = el(
        'input',
        null,
        container
    );

    search.placeholder =
        '搜尋行程名稱、山岳、日期或分類';

    search.setAttribute(
        'aria-label',
        '搜尋登山紀錄'
    );

    const list = el(
        'div',
        null,
        container
    );

    function updateList() {

        list.replaceChildren();

        const q = search.value
            .trim()
            .toLowerCase();

        const filtered = records

            .filter(r => [

                r.name,
                r.date,
                r.category,
                ...peakNames(r.peaks)

            ].join(' ')
                .toLowerCase()
                .includes(q))

            .sort((a, b) =>

                String(b.date || '')
                    .localeCompare(
                        String(a.date || '')
                    )
            );

        if (!filtered.length) {

            const empty = el(
                'div',
                '目前沒有符合條件的登山紀錄',
                list
            );

            empty.className = 'empty-state';

            return;
        }

        for (const r of filtered) {

            const card = el(
                'div',
                null,
                list
            );

            card.className = 'content-card';

            el(
                'h3',
                r.name || '未命名行程',
                card
            );

            el(
                'p',
                `${r.date || '日期未提供'}｜` +
                `${r.category || '其他'}｜` +
                `${r.days ?? '未提供'} 天`,
                card
            );

            el(
                'p',
                `登頂山岳：${
                    peakNames(r.peaks)
                        .join('、') || '未提供'
                }`,
                card
            );

            const metric = (key, unit) => {

                const source =
                    r.metricSources?.[key] ||
                    r.dataSource;

                const value = displayNumber(
                    r[key],
                    unit
                );

                return source === 'reference' &&
                    r[key] != null

                    ? `${value}（參考）`

                    : value;
            };

            el(
                'p',
                `里程：${metric('distance', 'km')}｜` +
                `爬升：${metric('elevation', 'm')}｜` +
                `下降：${metric('descent', 'm')}`,
                card
            );

            el(
                'p',
                `實際時間：${displayTime(r.minutes)}`,
                card
            );

            if (r.notes) {

                const details = el(
                    'details',
                    null,
                    card
                );

                el(
                    'summary',
                    '查看登山心得',
                    details
                );

                const notes = el(
                    'p',
                    r.notes,
                    details
                );

                notes.style.whiteSpace =
                    'pre-wrap';
            }

            const controls = el(
                'div',
                null,
                card
            );

            controls.className = 'form-actions';

            button(
                '編輯',
                controls,
                () => renderForm(r)
            );

            button(
                '刪除',
                controls,
                () => deleteRecord(r.id),
                'danger'
            );
        }
    }

    search.addEventListener(
        'input',
        updateList
    );

    updateList();
}

/* 百岳成就 */

function showAchievements() {

    container.replaceChildren();

    heading(
        '百岳成就',
        '搜尋、選取及管理登頂紀錄'
    );

    button(
        '返回登山紀錄',
        container,
        renderList
    );

    const target = el(
        'div',
        null,
        container
    );

    renderAchievements(target, {

        onCreate: names => renderPicker(names)

    });
}

/* 百岳及路線選取 */

function renderPicker(initialPeaks = []) {

    container.replaceChildren();

    heading(
        '新增登山紀錄',
        '選擇百岳與登山路線'
    );

    button(
        '返回登山紀錄',
        container,
        renderList
    );

    const target = el(
        'div',
        null,
        container
    );

    target.className = 'content-card';

    renderRoutePicker(target, {

        initialPeaks,

        onSelect: route => {

            renderForm({

                name: route.name,

                category: '百岳',

                peaks: (
                    route.selectedPeaks || []
                ).join('、'),

                routeId: route.routeId,

                suggestedPeaks:
                    route.suggestedPeaks || [],

                distance: route.distance,

                elevation: route.elevation,

                descent: route.descent,

                days: route.days,

                daysMin: route.daysMin,

                daysMax: route.daysMax,

                referenceMinHours:
                    route.referenceMinHours,

                referenceMaxHours:
                    route.referenceMaxHours,

                routeReference: {

                    distance: route.distance,

                    elevation: route.elevation,

                    descent: route.descent,

                    daysMin: route.daysMin,

                    daysMax: route.daysMax,

                    minHours:
                        route.referenceMinHours,

                    maxHours:
                        route.referenceMaxHours,

                    source: route.source

                },

                dataSource: 'reference',

                minutes: null

            });
        },

        onManual: names => {

            renderForm({

                name: names.join('、'),

                category: names.length
                    ? '百岳'
                    : '其他',

                peaks: names.join('、'),

                dataSource: 'manual'

            });
        }

    });
}

/* 新增及編輯表單 */

function renderForm(data = {}) {

    container.replaceChildren();

    const editing = Boolean(data.id);

    heading(

        editing

            ? '編輯登山紀錄'

            : '新增登山紀錄',

        '請確認實際登頂山岳與行程數據'
    );

    const form = el(
        'form',
        null,
        container
    );

    form.className = 'content-card';

    const grid = el(
        'div',
        null,
        form
    );

    grid.className = 'form-grid';

    function field(
        label,
        name,
        type,
        value,
        required = false
    ) {

        const group = el(
            'div',
            null,
            grid
        );

        group.className = 'form-group';

        const lab = el(
            'label',
            label,
            group
        );

        lab.htmlFor = `journey-${name}`;

        const input = el(
            'input',
            null,
            group
        );

        input.id = `journey-${name}`;

        input.name = name;
        input.type = type;
        input.value = value ?? '';
        input.required = required;

        if (type === 'number') {

            input.min = '0';

            input.step =
                name === 'distance'
                    ? '0.01'
                    : '1';
        }

        return input;
    }

    const name = field(

        '行程名稱',

        'name',

        'text',

        data.name,

        true
    );

    const date = field(

        '登山日期',

        'date',

        'date',

        data.date || today(),

        true
    );

    /* 行程分類 */

    const categoryGroup = el(
        'div',
        null,
        grid
    );

    categoryGroup.className = 'form-group';

    const categoryLabel = el(
        'label',
        '行程分類',
        categoryGroup
    );

    categoryLabel.htmlFor =
        'journey-category';

    const category = el(
        'select',
        null,
        categoryGroup
    );

    category.id = 'journey-category';

    for (const item of CATEGORIES) {

        const option = el(
            'option',
            item,
            category
        );

        option.value = item;
    }

    category.value = CATEGORIES.includes(
        data.category
    )

        ? data.category

        : '百岳';

    const days = field(

        '實際行程天數',

        'days',

        'number',

        data.days ?? null
    );

    days.min = '1';

    const peaks = field(

        '實際登頂山岳（以頓號分隔）',

        'peaks',

        'text',

        peakNames(data.peaks).join('、')
    );

    /* 路線建議山岳 */

    if (data.suggestedPeaks?.length) {

        const box = el(
            'div',
            null,
            form
        );

        box.className = 'content-card';

        el(
            'h3',
            '確認實際登頂山岳',
            box
        );

        el(
            'p',
            '僅勾選實際完成登頂的山岳。',
            box
        );

        for (
            const p of data.suggestedPeaks
        ) {

            const label = el(
                'label',
                null,
                box
            );

            label.style.display = 'block';

            const check = el(
                'input',
                null,
                label
            );

            check.type = 'checkbox';

            check.checked = peakNames(
                peaks.value
            ).includes(p);

            el('span', ` ${p}`, label);

            check.addEventListener(
                'change',
                () => {

                    const set = new Set(
                        peakNames(peaks.value)
                    );

                    if (check.checked) {
                        set.add(p);
                    } else {
                        set.delete(p);
                    }

                    peaks.value =
                        [...set].join('、');
                }
            );

            peaks.addEventListener(
                'input',
                () => {

                    check.checked = peakNames(
                        peaks.value
                    ).includes(p);
                }
            );
        }
    }

    /* 實際及參考數據 */

    const metricSources = {};

    function metricField(label, key) {

        const input = field(

            label,

            key,

            'number',

            data[key]
        );

        const group = input.parentElement;

        const source = el(
            'select',
            null,
            group
        );

        source.setAttribute(
            'aria-label',
            `${label}資料來源`
        );

        for (const [value, text] of [

            ['manual', '個人實際數據'],

            ['reference', '路線參考數據'],

            ['gpx', 'GPX 實際數據']

        ]) {

            const option = el(
                'option',
                text,
                source
            );

            option.value = value;
        }

        source.value =
            data.metricSources?.[key] ||

            (
                data.dataSource === 'reference'

                    ? 'reference'

                    : 'manual'
            );

        if (!source.value) {
            source.value = 'manual';
        }

        metricSources[key] = source;

        return input;
    }

    const distance = metricField(

        '里程（km）',

        'distance'
    );

    const elevation = metricField(

        '累計爬升（m）',

        'elevation'
    );

    const descent = metricField(

        '累計下降（m）',

        'descent'
    );

    const hours = field(

        '實際登山時間（小時）',

        'hours',

        'number',

        data.minutes == null

            ? ''

            : Math.floor(data.minutes / 60)
    );

    const minutes = field(

        '實際登山時間（分鐘）',

        'minutes',

        'number',

        data.minutes == null

            ? ''

            : data.minutes % 60
    );

    minutes.max = '59';

    /* 參考行程資訊 */

    if (data.routeReference) {

        const ref = data.routeReference;

        const box = el(
            'div',
            null,
            form
        );

        box.className = 'content-card';

        el('h3', '路線參考資料', box);

        el(
            'p',
            `建議天數：${
                ref.daysMin ?? '未提供'
            }${
                ref.daysMax != null &&
                ref.daysMax !== ref.daysMin

                    ? '～' + ref.daysMax

                    : ''
            } 天`,
            box
        );

        el(
            'p',
            `參考時間：${
                ref.minHours ?? '未提供'
            }${
                ref.maxHours != null &&
                ref.maxHours !== ref.minHours

                    ? '～' + ref.maxHours

                    : ''
            } 小時`,
            box
        );

        el(
            'p',
            '參考數據尚未核實，請依實際行程確認。參考里程及爬升不計入個人實際體能統計。',
            box
        );
    }

    /* 登山心得 */

    const notesGroup = el(
        'div',
        null,
        form
    );

    notesGroup.className = 'form-group';

    const notesLabel = el(
        'label',
        '登山心得及備註',
        notesGroup
    );

    notesLabel.htmlFor = 'journey-notes';

    const notes = el(
        'textarea',
        null,
        notesGroup
    );

    notes.id = 'journey-notes';

    notes.rows = 5;

    notes.value = data.notes || '';

    /* 表單操作 */

    const actions = el(
        'div',
        null,
        form
    );

    actions.className = 'form-actions';

    const submit = el(

        'button',

        editing ? '儲存修改' : '儲存登山紀錄',

        actions
    );

    submit.type = 'submit';

    submit.className = 'primary-button';

    button(
        '取消',
        actions,
        renderList
    );

    /* 儲存登山紀錄 */

    form.addEventListener(
        'submit',
        event => {

            event.preventDefault();

            try {

                if (!name.value.trim()) {
                    throw new Error(
                        '請輸入行程名稱'
                    );
                }

                if (date.value > today()) {
                    throw new Error(
                        '未來行程請使用行程規劃功能'
                    );
                }

                const actualPeaks = peakNames(
                    peaks.value
                );

                if (
                    actualPeaks.length &&
                    !confirm(
                        '確認實際登頂山岳：\n' +
                        actualPeaks.join('、')
                    )
                ) {
                    return;
                }

                const h = numberOrNull(
                    hours.value
                );

                const m = numberOrNull(
                    minutes.value
                );

                const actualMinutes =

                    h == null && m == null

                        ? null

                        : (h || 0) * 60 +
                            (m || 0);

                const sources =
                    Object.fromEntries(

                        Object.entries(
                            metricSources
                        ).map(([key, input]) => [

                            key,
                            input.value

                        ])
                    );

                const now =
                    new Date().toISOString();

                loadRecords();

                const existing = records.find(
                    r => r.id === data.id
                );

                const record = {

                    ...data,

                    ...existing,

                    id: data.id ||
                        crypto.randomUUID(),

                    name: name.value.trim(),

                    date: date.value,

                    category: category.value,

                    peaks: actualPeaks.join('、'),

                    days: numberOrNull(
                        days.value
                    ),

                    distance: numberOrNull(
                        distance.value
                    ),

                    elevation: numberOrNull(
                        elevation.value
                    ),

                    descent: numberOrNull(
                        descent.value
                    ),

                    minutes: actualMinutes,

                    metricSources: sources,

                    dataSource:
                        Object.values(sources)
                            .includes('reference')

                            ? 'mixed'

                            : 'manual',

                    notes: notes.value.trim(),

                    createdAt:
                        existing?.createdAt ||
                        now,

                    updatedAt: now

                };

                const next = records.filter(
                    r => r.id !== record.id
                );

                next.push(record);

                saveRecords(next);

                renderList();

            } catch (error) {

                alert(
                    `儲存失敗：${error.message}`
                );
            }
        }
    );
}

/* 刪除紀錄 */

function deleteRecord(id) {

    const record = records.find(
        r => r.id === id
    );

    if (!record) return;

    if (!confirm(
        `確定刪除「${record.name}」？`
    )) {
        return;
    }

    try {

        loadRecords();

        saveRecords(

            records.filter(r => r.id !== id)

        );

        renderList();

    } catch (error) {

        alert(
            `刪除失敗：${error.message}`
        );
    }
}

/* 備份既有紀錄 */

function backupRecords() {

    try {

        loadRecords();

        const blob = new Blob(

            [
                JSON.stringify(
                    records,
                    null,
                    2
                )
            ],

            {
                type: 'application/json'
            }
        );

        const url = URL.createObjectURL(blob);

        const link = document.createElement(
            'a'
        );

        link.href = url;

        link.download =
            `mountain-journey-${today()}.json`;

        document.body.append(link);

        link.click();

        link.remove();

        setTimeout(
            () => URL.revokeObjectURL(url),
            1000
        );

    } catch (error) {

        alert(
            `備份失敗：${error.message}`
        );
    }
}


/* =========================================
   STEP 07-7-3
   登山行程轉入登山足跡
========================================= */

/* 查詢行程是否已轉入 */

export function findJourneyByPlanId(planId) {

    if (!planId) return null;

    loadRecords();

    const record = records.find(
        item => item.sourcePlanId === planId
    );

    return record
        ? JSON.parse(JSON.stringify(record))
        : null;
}

/* 驗證實際登山日期 */

function isValidCompletionDate(value) {

    if (
        typeof value !== 'string' ||
        !/^\d{4}-\d{2}-\d{2}$/.test(value)
    ) {
        return false;
    }

    const date = new Date(
        `${value}T00:00:00Z`
    );

    return (
        Number.isFinite(date.getTime()) &&
        date.toISOString().slice(0, 10) === value
    );
}

/* 安全轉入登山足跡 */

export function importCompletedTrip(data) {

    if (
        !data ||
        typeof data !== 'object' ||
        Array.isArray(data)
    ) {

        throw new Error(
            '登山行程資料格式不正確'
        );
    }

    const sourcePlanId = String(
        data.sourcePlanId || ''
    ).trim();

    if (!sourcePlanId) {

        throw new Error(
            '缺少原始行程識別碼'
        );
    }

    /* 重新讀取最新資料 */

    loadRecords();

    /* 防止重複轉入 */

    const existing = records.find(
        item => item.sourcePlanId === sourcePlanId
    );

    if (existing) {

        return {

            success: true,

            alreadyExists: true,

            journey: JSON.parse(
                JSON.stringify(existing)
            )
        };
    }

    /* 驗證行程名稱 */

    const name = String(
        data.name || ''
    ).trim();

    if (!name) {

        throw new Error(
            '請輸入登山行程名稱'
        );
    }

    /* 驗證實際日期 */

    const date = String(
        data.date || ''
    );

    const endDate = String(
        data.endDate || date
    );

    if (
        !isValidCompletionDate(date) ||
        !isValidCompletionDate(endDate)
    ) {

        throw new Error(
            '實際登山日期格式不正確'
        );
    }

    if (
        date > today() ||
        endDate > today()
    ) {

        throw new Error(
            '登山紀錄不得使用未來日期'
        );
    }

    if (endDate < date) {

        throw new Error(
            '結束日期不得早於出發日期'
        );
    }

    /* 計算實際行程天數 */

    const days = Math.round(

        (
            Date.parse(
                `${endDate}T00:00:00Z`
            ) -

            Date.parse(
                `${date}T00:00:00Z`
            )
        ) / 86400000

    ) + 1;

    if (
        data.days != null &&
        Number(data.days) !== days
    ) {

        throw new Error(
            '實際行程天數與日期不符'
        );
    }

    /* 驗證登山分類 */

    const category = CATEGORIES.includes(
        data.category
    )
        ? data.category
        : '其他';

    /* 驗證登山結果 */

    const allowedResults = [

        'complete',

        'partial',

        'retreat'
    ];

    if (!allowedResults.includes(
        data.completionResult
    )) {

        throw new Error(
            '登山完成結果不正確'
        );
    }

    /* 實際登頂山岳 */

    const actualPeaks = peakNames(
        data.peaks
    );

    const suggestedPeaks = peakNames(
        data.suggestedPeaks
    );

    /* 驗證實際數據 */

    const distance = numberOrNull(
        data.distance
    );

    const elevation = numberOrNull(
        data.elevation
    );

    const descent = numberOrNull(
        data.descent
    );

    const minutes = numberOrNull(
        data.minutes
    );

    if (
        minutes != null &&
        !Number.isInteger(minutes)
    ) {

        throw new Error(
            '登山時間必須為整數分鐘'
        );
    }

    /* 建立登山足跡 */

    const now = new Date()
        .toISOString();

    const record = {

        id: crypto.randomUUID(),

        sourcePlanId,

        name,

        date,

        endDate,

        category,

        days,

        peaks: actualPeaks.join('、'),

        suggestedPeaks,

        routeId:
            data.routeId || null,

        routeReference:
            data.routeReference || null,

        distance,

        elevation,

        descent,

        minutes,

        completionResult:
            data.completionResult,

        dataSource: 'manual',

        metricSources: {

            distance: 'manual',

            elevation: 'manual',

            descent: 'manual'
        },

        notes: String(
            data.notes || ''
        ).trim(),

        completedAt: now,

        createdAt: now,

        updatedAt: now
    };

    /* 保留原有紀錄 */

    const next = [

        ...records,

        record
    ];

    /* 儲存成功後才回傳結果 */

    try {

        saveRecords(next);

    } catch (error) {

        throw new Error(

            '登山足跡儲存失敗：' +

            error.message
        );
    }

    return {

        success: true,

        alreadyExists: false,

        journey: JSON.parse(
            JSON.stringify(record)
        )
    };
}
