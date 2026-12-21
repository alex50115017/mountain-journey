
/* =========================================
   山中旅人 Mountain Journey
   行程完成管理 V1.0
   STEP 07-7
========================================= */

const RESULTS = [
    ['complete', '完成原定行程'],
    ['partial', '部分完成行程'],
    ['retreat', '中途撤退']
];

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

function button(text, parent, action, primary = false) {

    const node = el('button', text, parent);

    node.type = 'button';

    node.className = primary
        ? 'primary-button'
        : 'secondary-button';

    node.addEventListener('click', action);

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

function peakNames(value) {

    const list = Array.isArray(value)
        ? value
        : String(value || '')
            .split(/[、，,；;\n／]+/);

    return [...new Set(

        list.map(item => {

            if (
                item &&
                typeof item === 'object'
            ) {
                return String(
                    item.name || ''
                ).trim();
            }

            return String(
                item || ''
            ).trim();

        }).filter(Boolean)

    )];
}

function dayCount(start, end) {

    const a = Date.parse(
        `${start}T00:00:00Z`
    );

    const b = Date.parse(
        `${end}T00:00:00Z`
    );

    if (
        !Number.isFinite(a) ||
        !Number.isFinite(b) ||
        b < a
    ) {
        return null;
    }

    return Math.round(
        (b - a) / 86400000
    ) + 1;
}

export function completionResultLabel(value) {

    return RESULTS.find(
        item => item[0] === value
    )?.[1] || '未提供';
}

/* 行程完成摘要 */

export function completionSummary(plan) {

    if (!plan?.journeyId) {
        return '';
    }

    const result = completionResultLabel(
        plan.completionResult
    );

    return `
        <div class="content-card">

            <h3>登山足跡轉入紀錄</h3>

            <p>轉入狀態：已建立登山足跡</p>

            <p>登山結果：${result}</p>

            <p>
                可前往我的登山足跡查看
                或編輯實際登山紀錄。
            </p>

        </div>
    `;
}

/* 行程完成管理介面 */

export function renderTripCompletion(
    target,
    plan,
    options = {}
) {

    if (!target || !plan) {
        return;
    }

    target.replaceChildren();

    const panel = el(
        'div',
        null,
        target
    );

    panel.className = 'content-card';

    el(
        'h2',
        '完成登山行程',
        panel
    );

    el(
        'p',
        '請依照實際登山結果填寫資料。',
        panel
    );

    if (plan.journeyId) {

        el(
            'p',
            '此行程已有登山足跡轉入紀錄。',
            panel
        );

        button(
            '返回',
            panel,
            () => options.onCancel?.()
        );

        return;
    }

    const form = el(
        'form',
        null,
        panel
    );

    const grid = el(
        'div',
        null,
        form
    );

    grid.className = 'form-grid';

    /* 表單欄位 */

    function field(
        label,
        type,
        value = '',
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

        const input = el(
            'input',
            null,
            group
        );

        input.id =
            'completion-' +
            crypto.randomUUID();

        lab.htmlFor = input.id;

        input.type = type;

        input.value = value ?? '';

        input.required = required;

        if (type === 'number') {

            input.min = '0';
            input.step = '1';
        }

        return input;
    }

    /* 基本行程資料 */

    const name = field(
        '行程名稱',
        'text',
        plan.name || '',
        true
    );

    const categoryGroup = el(
        'div',
        null,
        grid
    );

    categoryGroup.className = 'form-group';

    const categoryLabel = el(
        'label',
        '登山類型',
        categoryGroup
    );

    const category = el(
        'select',
        null,
        categoryGroup
    );

    category.id = 'completion-category';

    categoryLabel.htmlFor = category.id;

    const categories = [
        '百岳',
        '小百岳',
        '中級山',
        '郊山',
        '縱走',
        '其他'
    ];

    for (const item of categories) {

        const option = el(
            'option',
            item,
            category
        );

        option.value = item;
    }

    const initialCategory =
        options.category ||
        plan.category ||
        plan.type ||
        '其他';

    category.value = categories.includes(
        initialCategory
    )
        ? initialCategory
        : '其他';

    const startDate = field(
        '實際出發日期',
        'date',
        options.startDate ||
            plan.startDate ||
            today(),
        true
    );

    const endDate = field(
        '實際結束日期',
        'date',
        options.endDate ||
            plan.endDate ||
            today(),
        true
    );

    startDate.max = today();
    endDate.max = today();

    const days = field(
        '實際行程天數',
        'number',
        '',
        true
    );

    days.min = '1';

    function updateDays() {

        days.value = dayCount(
            startDate.value,
            endDate.value
        ) ?? '';
    }

    startDate.addEventListener(
        'change',
        updateDays
    );

    endDate.addEventListener(
        'change',
        updateDays
    );

    updateDays();

    /* 實際登山結果 */

    const resultGroup = el(
        'div',
        null,
        grid
    );

    resultGroup.className = 'form-group';

    const resultLabel = el(
        'label',
        '實際登山結果',
        resultGroup
    );

    const result = el(
        'select',
        null,
        resultGroup
    );

    result.id = 'completion-result';

    resultLabel.htmlFor = result.id;

    result.required = true;

    const placeholder = el(
        'option',
        '請選擇實際登山結果',
        result
    );

    placeholder.value = '';

    for (const [value, text] of RESULTS) {

        const option = el(
            'option',
            text,
            result
        );

        option.value = value;
    }

    result.value = '';

    /* 實際登山數據 */

    const distance = field(
        '實際里程（km）',
        'number'
    );

    distance.step = '0.01';

    const elevation = field(
        '實際累計爬升（m）',
        'number'
    );

    const descent = field(
        '實際累計下降（m）',
        'number'
    );

    const hours = field(
        '實際登山時間（小時）',
        'number'
    );

    const minutes = field(
        '實際登山時間（分鐘）',
        'number'
    );

    minutes.max = '59';

    el(
        'p',
        '未取得的實際數據可以留空，不會自動使用路線參考數據。',
        form
    );

    /* 實際登頂山岳 */

    const peakBox = el(
        'div',
        null,
        form
    );

    peakBox.className = 'content-card';

    el(
        'h3',
        '確認實際登頂山岳',
        peakBox
    );

    el(
        'p',
        '僅勾選實際完成登頂的山岳。未登頂者請勿勾選。',
        peakBox
    );

    const suggestedPeaks = peakNames([

        ...peakNames(options.suggestedPeaks),

        ...peakNames(plan.suggestedPeaks),

        ...peakNames(plan.peaks)

    ]);

    const checks = [];

    for (const peak of suggestedPeaks) {

        const label = el(
            'label',
            null,
            peakBox
        );

        label.style.display = 'block';

        const check = el(
            'input',
            null,
            label
        );

        check.type = 'checkbox';

        check.checked = false;

        el(
            'span',
            ` ${peak}`,
            label
        );

        checks.push({
            name: peak,
            input: check
        });
    }

    const extraLabel = el(
        'label',
        '其他實際登頂山岳',
        peakBox
    );

    extraLabel.htmlFor =
        'completion-extra-peaks';

    const extraPeaks = el(
        'input',
        null,
        peakBox
    );

    extraPeaks.id =
        'completion-extra-peaks';

    extraPeaks.type = 'text';

    extraPeaks.placeholder =
        '多座山岳請使用頓號分隔';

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

    notesLabel.htmlFor =
        'completion-notes';

    const notes = el(
        'textarea',
        null,
        notesGroup
    );

    notes.id = 'completion-notes';

    notes.rows = 5;

    notes.placeholder =
        '記錄登山過程、身體狀況、路況或撤退原因……';

    /* 確認實際資料 */

    const confirmLabel = el(
        'label',
        null,
        form
    );

    confirmLabel.style.display = 'block';

    const confirmed = el(
        'input',
        null,
        confirmLabel
    );

    confirmed.type = 'checkbox';

    confirmed.required = true;

    el(
        'span',
        ' 我已確認上述資料為實際登山結果。',
        confirmLabel
    );

    /* 操作按鈕 */

    const actions = el(
        'div',
        null,
        form
    );

    actions.className = 'form-actions';

    const submit = el(
        'button',
        '確認完成並轉入登山足跡',
        actions
    );

    submit.type = 'submit';

    submit.className = 'primary-button';

    button(
        '取消',
        actions,
        () => options.onCancel?.()
    );

    /* 表單提交 */

    form.addEventListener(
        'submit',
        async event => {

            event.preventDefault();

            if (submit.disabled) {
                return;
            }

            try {

                if (!plan.id) {

                    throw new Error(
                        '原始行程識別碼不存在'
                    );
                }

                if (!name.value.trim()) {

                    throw new Error(
                        '請輸入行程名稱'
                    );
                }

                if (
                    !startDate.value ||
                    !endDate.value ||
                    startDate.value > today() ||
                    endDate.value > today()
                ) {

                    throw new Error(
                        '實際登山日期不得為未來日期'
                    );
                }

                const actualDays = dayCount(
                    startDate.value,
                    endDate.value
                );

                if (
                    actualDays == null ||
                    actualDays < 1
                ) {

                    throw new Error(
                        '結束日期不得早於出發日期'
                    );
                }

                const enteredDays =
                    numberOrNull(days.value);

                if (enteredDays !== actualDays) {

                    throw new Error(
                        '行程天數必須符合實際起訖日期'
                    );
                }

                if (
                    !RESULTS.some(
                        item => item[0] === result.value
                    )
                ) {

                    throw new Error(
                        '請選擇實際登山結果'
                    );
                }

                if (!confirmed.checked) {

                    throw new Error(
                        '請先確認實際登山資料'
                    );
                }

                const actualPeaks = peakNames([

                    ...checks
                        .filter(
                            item => item.input.checked
                        )
                        .map(
                            item => item.name
                        ),

                    ...peakNames(
                        extraPeaks.value
                    )

                ]);

                const h = numberOrNull(
                    hours.value
                );

                const m = numberOrNull(
                    minutes.value
                );

                if (
                    (h != null && !Number.isInteger(h)) ||
                    (m != null && !Number.isInteger(m)) ||
                    (m != null && m > 59)
                ) {

                    throw new Error(
                        '登山時間格式不正確'
                    );
                }

                const actualMinutes =
                    h == null && m == null

                        ? null

                        : (h || 0) * 60 +
                            (m || 0);

                const record = {

                    sourcePlanId: plan.id,

                    name: name.value.trim(),

                    category: category.value,

                    date: startDate.value,

                    endDate: endDate.value,

                    days: actualDays,

                    peaks: actualPeaks.join('、'),

                    suggestedPeaks,

                    routeId:
                        options.routeId ||
                        plan.routeId ||
                        null,

                    routeReference:
                        options.routeReference ||
                        plan.routeReference ||
                        null,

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

                    completionResult:
                        result.value,

                    dataSource: 'manual',

                    metricSources: {

                        distance: 'manual',

                        elevation: 'manual',

                        descent: 'manual'
                    },

                    notes: notes.value.trim()
                };

                const message = [

                    '確認轉入登山足跡？',

                    '',

                    `行程：${record.name}`,

                    `登山結果：${
                        completionResultLabel(
                            record.completionResult
                        )
                    }`,

                    `實際登頂：${
                        record.peaks || '無登頂紀錄'
                    }`,

                    '',

                    '請確認沒有將未登頂山岳列入紀錄。'

                ].join('\n');

                if (!confirm(message)) {
                    return;
                }

                if (
                    typeof options.onComplete
                        !== 'function'
                ) {

                    throw new Error(
                        '登山足跡轉入功能尚未完成串接'
                    );
                }

                submit.disabled = true;

                const success =
                    await options.onComplete(record);

                if (success === false) {

                    submit.disabled = false;

                    return;
                }

                if (success !== true) {

                    throw new Error(
                        '尚未取得儲存成功確認'
                    );
                }

            } catch (error) {

                submit.disabled = false;

                alert(
                    `無法完成行程：${error.message}`
                );
            }
        }
    );

    panel.scrollIntoView({

        behavior: 'smooth',

        block: 'start'

    });
}
