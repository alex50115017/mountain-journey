
/* =========================================
   山中旅人 Mountain Journey
   STEP 07-3｜每日行程規劃 V1.0
========================================= */

const DAY = 86400000;

const esc = value => String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

const TYPES = [
    '起床',
    '集合',
    '交通接駁',
    '起登',
    '抵達山岳',
    '登頂',
    '休息',
    '午餐',
    '取水',
    '抵達山屋',
    '抵達營地',
    '下山',
    '其他'
];

function dateAt(start, index) {

    return new Date(
        Date.parse(start + 'T00:00:00Z')
        + index * DAY
    ).toISOString().slice(0, 10);
}

function countDays(plan) {

    return (
        Date.parse(plan.endDate + 'T00:00:00Z') -
        Date.parse(plan.startDate + 'T00:00:00Z')
    ) / DAY + 1;
}

function dayLabel(index) {

    return 'DAY ' +
        String(index + 1).padStart(2, '0');
}

function emptyDay() {

    return {
        title: '',
        distance: '',
        ascent: '',
        descent: '',
        accommodation: '',
        water: '',
        notes: '',
        points: []
    };
}

function sortedPoints(points) {

    return [...points].sort((a, b) =>
        (a.time || '99:99').localeCompare(
            b.time || '99:99'
        )
    );
}

function totals(days, field) {

    const values = days
        .map(d => d[field])
        .filter(v =>
            v !== '' &&
            v != null &&
            Number.isFinite(Number(v))
        );

    if (!values.length) return '未填寫';

    const sum = values.reduce(
        (total, value) =>
            total + Number(value), 0
    );

    return Number(sum.toFixed(2)) +
        (values.length < days.length
            ? '（部分）'
            : '');
}

/* 行程摘要 */

export function itinerarySummary(plan) {

    const count = countDays(plan);

    const days = Array.isArray(plan.itinerary)
        ? plan.itinerary.slice(0, count)
        : [];

    if (!days.length) {

        return '<p>尚未建立每日行程。</p>';
    }

    return `
        <article class="content-card"
            style="margin:16px 0">

            <h3>每日行程摘要</h3>

            <p>已填寫里程合計：
                ${esc(totals(days, 'distance'))} km
            </p>

            <p>已填寫爬升合計：
                ${esc(totals(days, 'ascent'))} m
            </p>

            <p>已填寫下降合計：
                ${esc(totals(days, 'descent'))} m
            </p>

            ${days.map((day, index) => `

                <details style="margin:12px 0">

                    <summary>
                        ${dayLabel(index)}
                        ｜${dateAt(plan.startDate, index)}
                        ｜${esc(day.title || '未命名')}
                    </summary>

                    <p>里程：
                        ${esc(day.distance || '未填寫')} km
                    </p>

                    <p>爬升：
                        ${esc(day.ascent || '未填寫')} m
                    </p>

                    <p>下降：
                        ${esc(day.descent || '未填寫')} m
                    </p>

                    ${sortedPoints(day.points || [])
                        .map(point => `
                            <p>
                                ${esc(point.time || '未定')}
                                ｜${esc(point.type)}
                                ｜${esc(point.name)}
                            </p>
                        `).join('')}

                    <p>住宿：
                        ${esc(day.accommodation || '未設定')}
                    </p>

                    <p>水源：
                        ${esc(day.water || '未設定')}
                    </p>

                    <p style="white-space:pre-wrap">
                        備註：${esc(day.notes || '無')}
                    </p>

                </details>

            `).join('')}

            <p>以上為預計行程，非實際登山紀錄。</p>

        </article>
    `;
}

/* 每日行程編輯器 */

export function renderItinerary(
    target,
    plan,
    options = {}
) {

    const count = countDays(plan);

    if (
        !Number.isInteger(count) ||
        count < 1 ||
        count > 366
    ) {

        target.textContent =
            '每日行程規劃支援 1～366 天，請確認日期。';

        return;
    }

    const draft = JSON.parse(
        JSON.stringify(
            Array.isArray(plan.itinerary)
                ? plan.itinerary
                : []
        )
    );

    while (draft.length < count) {
        draft.push(emptyDay());
    }

    for (let i = 0; i < count; i++) {

        draft[i] = {
            ...emptyDay(),
            ...draft[i]
        };

        if (!Array.isArray(draft[i].points)) {
            draft[i].points = [];
        }
    }

    let activeDay = 0;

    function field(label, key, type = 'text') {

        const value = draft[activeDay][key];

        return `
            <div class="form-group">

                <label for="it-${key}">
                    ${label}
                </label>

                <input
                    id="it-${key}"
                    data-field="${key}"
                    type="${type}"
                    ${type === 'number'
                        ? 'min="0" step="any"'
                        : ''}
                    value="${esc(value)}">

            </div>
        `;
    }

    function renderEditor() {

        const day = draft[activeDay];

        target.innerHTML = `

            <article class="content-card"
                style="margin-top:20px">

                <h2>每日行程規劃</h2>

                <p>${esc(plan.name)}</p>

                <p>
                    ${esc(plan.startDate)}
                    ～ ${esc(plan.endDate)}
                    ｜共 ${count} 天
                </p>

                ${draft.length > count ? `
                    <p>
                        已保留 ${draft.length - count}
                        天超出目前日期範圍的資料。
                        延長行程後可重新顯示。
                    </p>
                ` : ''}

                <div class="form-group">

                    <label for="itDay">
                        選擇規劃日期
                    </label>

                    <select id="itDay">

                        ${Array.from(
                            { length: count },
                            (_, index) => `
                                <option value="${index}"
                                    ${index === activeDay
                                        ? 'selected'
                                        : ''}>
                                    ${dayLabel(index)}
                                    ｜${dateAt(
                                        plan.startDate,
                                        index
                                    )}
                                </option>
                            `
                        ).join('')}

                    </select>

                </div>

                <form id="itForm">

                    <h3>
                        ${dayLabel(activeDay)}
                        ｜${dateAt(
                            plan.startDate,
                            activeDay
                        )}
                    </h3>

                    ${field('每日行程標題', 'title')}

                    ${field(
                        '預計里程（km）',
                        'distance',
                        'number'
                    )}

                    ${field(
                        '預計爬升（m）',
                        'ascent',
                        'number'
                    )}

                    ${field(
                        '預計下降（m）',
                        'descent',
                        'number'
                    )}

                    <article class="content-card"
                        style="margin:16px 0">

                        <h3>時間及行程節點</h3>

                        ${day.points.length === 0
                            ? '<p>尚未新增行程節點。</p>'
                            : ''}

                        ${day.points.map(
                            (point, index) => `

                            <div class="content-card"
                                style="margin:12px 0">

                                <h4>
                                    節點 ${index + 1}
                                </h4>

                                <div class="form-group">

                                    <label>
                                        預計時間
                                    </label>

                                    <input type="time"
                                        data-point="${index}"
                                        data-key="time"
                                        value="${esc(point.time)}">

                                </div>

                                <div class="form-group">

                                    <label>節點類型</label>

                                    <select
                                        data-point="${index}"
                                        data-key="type">

                                        ${TYPES.map(type => `
                                            <option
                                                value="${type}"
                                                ${point.type === type
                                                    ? 'selected'
                                                    : ''}>
                                                ${type}
                                            </option>
                                        `).join('')}

                                    </select>

                                </div>

                                <div class="form-group">

                                    <label>地點或行程內容</label>

                                    <input
                                        data-point="${index}"
                                        data-key="name"
                                        placeholder="例如：桃山山屋"
                                        value="${esc(point.name)}">

                                </div>

                                <button
                                    type="button"
                                    class="secondary-button"
                                    data-remove="${index}">
                                    刪除節點
                                </button>

                            </div>

                        `).join('')}

                        <div class="form-actions">

                            <button type="button"
                                class="primary-button"
                                id="itAddPoint">
                                ＋ 新增行程節點
                            </button>

                            <button type="button"
                                class="secondary-button"
                                id="itSort">
                                依時間排序
                            </button>

                        </div>

                    </article>

                    ${field(
                        '山屋／營地／住宿地點',
                        'accommodation'
                    )}

                    ${field('水源及取水資訊', 'water')}

                    <div class="form-group">

                        <label for="itNotes">
                            注意事項及每日備註
                        </label>

                        <textarea
                            id="itNotes"
                            data-field="notes"
                            rows="5">${esc(day.notes)}</textarea>

                    </div>

                    <article class="content-card">

                        <h3>全程預計數據</h3>

                        <p id="itTotals"></p>

                    </article>

                    <div class="form-actions"
                        style="margin-top:16px">

                        <button type="submit"
                            class="primary-button">
                            儲存全部每日行程
                        </button>

                        <button type="button"
                            class="secondary-button"
                            id="itCancel">
                            取消
                        </button>

                    </div>

                </form>

            </article>
        `;

        const form = target.querySelector('#itForm');

        function updateTotals() {

            const visible = draft.slice(0, count);

            target.querySelector(
                '#itTotals'
            ).textContent =
                '里程：' +
                totals(visible, 'distance') +
                ' km｜爬升：' +
                totals(visible, 'ascent') +
                ' m｜下降：' +
                totals(visible, 'descent') +
                ' m';
        }

        function valid() {
            return form.reportValidity();
        }

        form.querySelectorAll('[data-field]')
            .forEach(input => {

                input.addEventListener('input', () => {

                    day[input.dataset.field] =
                        input.value;

                    updateTotals();
                });
            });

        form.querySelectorAll('[data-point]')
            .forEach(input => {

                const update = () => {

                    const index = Number(
                        input.dataset.point
                    );

                    day.points[index][
                        input.dataset.key
                    ] = input.value;
                };

                input.addEventListener('input', update);

                input.addEventListener('change', update);
            });

        target.querySelector('#itDay')
            .onchange = event => {

                if (!valid()) {

                    event.target.value = activeDay;

                    return;
                }

                activeDay = Number(event.target.value);

                renderEditor();
            };

        target.querySelector('#itAddPoint')
            .onclick = () => {

                if (!valid()) return;

                day.points.push({
                    time: '',
                    type: '其他',
                    name: ''
                });

                renderEditor();
            };

        target.querySelector('#itSort')
            .onclick = () => {

                if (!valid()) return;

                day.points = sortedPoints(day.points);

                renderEditor();
            };

        form.querySelectorAll('[data-remove]')
            .forEach(button => {

                button.onclick = () => {

                    if (!valid()) return;

                    if (!confirm('確定刪除此行程節點？')) {
                        return;
                    }

                    day.points.splice(
                        Number(button.dataset.remove),
                        1
                    );

                    renderEditor();
                };
            });

        target.querySelector('#itCancel')
            .onclick = () => {

                if (confirm(
                    '取消編輯？尚未儲存的變更將不會保留。'
                )) {

                    options.onCancel?.();
                }
            };

        form.addEventListener('submit', event => {

            event.preventDefault();

            if (!valid()) return;

            const result = JSON.parse(
                JSON.stringify(draft)
            );

            for (let i = 0; i < count; i++) {

                for (const key of [
                    'distance',
                    'ascent',
                    'descent'
                ]) {

                    const value = result[i][key];

                    if (
                        value !== '' &&
                        value != null &&
                        (
                            !Number.isFinite(Number(value)) ||
                            Number(value) < 0
                        )
                    ) {

                        activeDay = i;

                        renderEditor();

                        alert('請確認每日里程及高度數據');

                        return;
                    }
                }

                result[i].points = sortedPoints(
                    result[i].points
                );
            }

            options.onSave?.(result);
        });

        updateTotals();
    }

    renderEditor();

    target.scrollIntoView({
        behavior: 'smooth',
        block: 'start'
    });
}
