
/* =========================================
   山中旅人 Mountain Journey
   STEP 07-6-3｜登山氣象管理介面
   Version 1.0.0
========================================= */

import {
    fetchForecast,
    filterTripForecast,
    getForecastAvailability,
    assessWeatherRisk,
    getTripReminder,
    getWeatherLinks
} from './trip-weather.js';

import {
    getTripLocations,
    renderLocationPicker,
    getLocationMapUrl
} from './trip-location.js';

export const WEATHER_PANEL_VERSION = '1.0.0';

const esc = value => String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

const LEVELS = {
    normal: {
        label: '未觸發風險門檻',
        color: '#527A61'
    },
    notice: {
        label: '氣象注意事項',
        color: '#8A742C'
    },
    medium: {
        label: '需注意氣象風險',
        color: '#B36B19'
    },
    high: {
        label: '高風險提示',
        color: '#B33A3A'
    }
};

function formatValue(value, unit) {

    return value == null
        ? '未提供'
        : `${esc(value)} ${unit}`;
}

function formatTime(value) {

    if (!value) return '尚未更新';

    const date = new Date(value);

    if (!Number.isFinite(date.getTime())) {
        return '時間不明';
    }

    return date.toLocaleString('zh-TW', {
        timeZone: 'Asia/Taipei',
        hour12: false
    });
}

/* 外部氣象連結 */

function externalLink(url, label) {

    if (!url) return '';

    return `
        <a
            href="${esc(url)}"
            target="_blank"
            rel="noopener noreferrer">
            ${esc(label)}
        </a>
    `;
}

/* 行前提醒摘要 */

export function weatherReminderSummary(plan) {

    const reminder = getTripReminder(plan);

    if (!reminder) return '';

    return `
        <article class="content-card"
            style="margin:12px 0">

            <h3>${esc(reminder.title)}提醒</h3>

            <ul>

                ${reminder.items.map(item => `
                    <li>${esc(item)}</li>
                `).join('')}

            </ul>

        </article>
    `;
}

/* 行程氣象摘要 */

export function weatherSummary(plan) {

    const locations = getTripLocations(plan);

    const availability =
        getForecastAvailability(
            plan.startDate,
            plan.endDate
        );

    return `
        <article class="content-card"
            style="margin:16px 0">

            <h3>登山氣象摘要</h3>

            <p>
                ${esc(availability.message)}
            </p>

            <p>
                已設定 ${locations.length}
                個氣象查詢地點
            </p>

            ${locations.length ? `

                <ul>

                    ${locations.map(location => `
                        <li>

                            ${esc(location.name)}

                            ｜${esc(location.type)}

                            ｜海拔：
                            ${formatValue(
                                location.elevation,
                                'm'
                            )}

                        </li>
                    `).join('')}

                </ul>

            ` : `

                <p>
                    尚未設定氣象查詢地點。
                </p>

            `}

            <p>
                即時預報請進入登山氣象管理查詢。
            </p>

            ${weatherReminderSummary(plan)}

        </article>
    `;
}

/* 每日氣象卡片 */

function forecastCard(day, plan) {

    const risk = assessWeatherRisk(day);

    const level = LEVELS[risk.level];

    const dayNumber = Math.round(
        (
            Date.parse(day.date + 'T00:00:00Z') -
            Date.parse(plan.startDate + 'T00:00:00Z')
        ) / 86400000
    ) + 1;

    return `
        <article
            class="content-card"
            style="
                margin:12px 0;
                border-left:4px solid ${level.color};
            ">

            <div class="section-heading">

                <h4>
                    D${dayNumber}
                    ｜${esc(day.date)}
                </h4>

                <span style="color:${level.color}">
                    ${level.label}
                </span>

            </div>

            <h3>
                ${esc(day.description)}
            </h3>

            <p style="font-size:1.4rem">

                <strong>

                    ${formatValue(
                        day.temperatureMin,
                        '°C'
                    )}

                    ～

                    ${formatValue(
                        day.temperatureMax,
                        '°C'
                    )}

                </strong>

            </p>

            <div class="stats-grid">

                <article class="stat-card">

                    <p>最大降雨機率</p>

                    <h3>
                        ${formatValue(
                            day.rainProbability,
                            '%'
                        )}
                    </h3>

                </article>

                <article class="stat-card">

                    <p>每日累計降雨量</p>

                    <h3>
                        ${formatValue(
                            day.rainAmount,
                            'mm'
                        )}
                    </h3>

                </article>

                <article class="stat-card">

                    <p>最大風速</p>

                    <h3>
                        ${formatValue(
                            day.windSpeed,
                            'km/h'
                        )}
                    </h3>

                </article>

                <article class="stat-card">

                    <p>最大陣風</p>

                    <h3>
                        ${formatValue(
                            day.windGust,
                            'km/h'
                        )}
                    </h3>

                </article>

            </div>

            ${risk.warnings.length ? `

                <h4>氣象風險提醒</h4>

                <ul>

                    ${risk.warnings.map(item => `

                        <li style="
                            color:${LEVELS[item.level]?.color
                                || '#555'}
                        ">

                            ${esc(item.message)}

                        </li>

                    `).join('')}

                </ul>

            ` : `

                <p>
                    目前資料未觸發自訂風險門檻，
                    不代表登山安全無虞。
                </p>

            `}

        </article>
    `;
}

/* 氣象管理主要介面 */

export function renderTripWeather(
    target,
    plan,
    options = {}
) {

    let draft = getTripLocations(plan);

    let activeId = draft[0]?.id || null;

    let closed = false;

    const forecasts = new Map();

    const errors = new Map();

    const loading = new Set();

    const availability =
        getForecastAvailability(
            plan.startDate,
            plan.endDate
        );

    function canQuery() {

        return [
            'available',
            'partial'
        ].includes(availability.status);
    }

    function activeLocation() {

        return draft.find(
            item => item.id === activeId
        ) || null;
    }

    /* 顯示氣象查詢結果 */

    function forecastContent(location) {

        if (!location) {

            return `
                <p>
                    請先新增氣象查詢地點。
                </p>
            `;
        }

        const links = getWeatherLinks(
            location.latitude,
            location.longitude
        );

        const external = `

            <div class="form-actions">

                ${externalLink(
                    links.cwa,
                    '中央氣象署'
                )}

                ${externalLink(
                    links.windy,
                    'Windy 氣象地圖'
                )}

                ${externalLink(
                    links.openMeteo,
                    'Open-Meteo'
                )}

            </div>
        `;

        if (!location.confirmed) {

            return `
                <p>
                    此地點尚未確認座標，
                    請重新設定後再查詢。
                </p>

                ${external}
            `;
        }

        if (!canQuery()) {

            return `
                <article class="content-card">

                    <h3>
                        ${esc(availability.message)}
                    </h3>

                    <p>
                        目前預報範圍：
                        ${esc(availability.forecastStart)}
                        ～
                        ${esc(availability.forecastEnd)}
                    </p>

                    <p>
                        超出預報範圍的日期
                        不會產生推估數值。
                    </p>

                </article>

                ${external}
            `;
        }

        if (loading.has(location.id)) {

            return `
                <p role="status">
                    正在取得氣象預報……
                </p>

                ${external}
            `;
        }

        const result = forecasts.get(location.id);

        const error = errors.get(location.id);

        return `

            <div class="section-heading">

                <h3>
                    ${esc(location.name)}
                    ｜每日氣象預報
                </h3>

                <button
                    type="button"
                    id="weatherRefresh"
                    class="primary-button">

                    ${result
                        ? '更新氣象預報'
                        : '查詢氣象預報'}

                </button>

            </div>

            ${error ? `

                <p role="alert"
                    style="color:#B33A3A">

                    ${esc(error)}

                    ${result
                        ? '目前仍顯示上次取得的資料。'
                        : ''}

                </p>

            ` : ''}

            ${result ? `

                <p>
                    資料來源：
                    ${externalLink(
                        result.sourceUrl,
                        result.source
                    )}
                </p>

                <p>
                    資料取得時間：
                    ${esc(formatTime(result.fetchedAt))}
                </p>

                <p>
                    預報參考海拔：
                    ${formatValue(
                        result.elevation,
                        'm'
                    )}
                </p>

                <p>
                    預報網格座標：
                    ${formatValue(result.latitude, '')}
                    ｜
                    ${formatValue(result.longitude, '')}
                </p>

                ${result.tripDays.length

                    ? result.tripDays.map(day =>
                        forecastCard(day, plan)
                    ).join('')

                    : `
                        <p>
                            目前沒有符合行程日期的預報。
                        </p>
                    `
                }

                ${result.missingDates.length ? `

                    <p>
                        尚無預報的行程日期：
                        ${esc(
                            result.missingDates.join('、')
                        )}
                    </p>

                ` : ''}

            ` : `

                <p>
                    請點擊查詢氣象預報，
                    取得最新氣象資料。
                </p>

            `}

            ${external}

            <p style="font-size:0.9rem">

                氣象資料為數值模式預報，
                非山頂現場實測。
                高山地形可能造成局部風速、
                降雨及溫度差異。

                請搭配中央氣象署警特報、
                步道公告及現場狀況判斷。

            </p>
        `;
    }

    /* 計算尚未取得預報的日期 */

    function missingDates(days) {

        const known = new Set(
            days.map(day => day.date)
        );

        const start = Date.parse(
            plan.startDate + 'T00:00:00Z'
        );

        const end = Date.parse(
            plan.endDate + 'T00:00:00Z'
        );

        if (
            !Number.isFinite(start) ||
            !Number.isFinite(end) ||
            end < start
        ) {
            return [];
        }

        const missing = [];

        for (
            let date = start;
            date <= end;
            date += 86400000
        ) {

            const value = new Date(date)
                .toISOString()
                .slice(0, 10);

            if (!known.has(value)) {
                missing.push(value);
            }

            if (missing.length >= 60) {
                break;
            }
        }

        return missing;
    }

    /* 查詢指定地點氣象 */

    async function queryForecast(location) {

        if (
            closed ||
            !location ||
            !location.confirmed ||
            !canQuery() ||
            loading.has(location.id)
        ) {
            return;
        }

        loading.add(location.id);

        errors.delete(location.id);

        drawForecast();

        try {

            const result = await fetchForecast(
                location.latitude,
                location.longitude,
                {
                    elevation: location.elevation
                }
            );

            const tripDays = filterTripForecast(
                result.forecasts,
                plan.startDate,
                plan.endDate
            );

            if (
                !closed &&
                draft.some(
                    item => item.id === location.id
                )
            ) {

                forecasts.set(location.id, {

                    ...result,

                    tripDays,

                    missingDates:
                        missingDates(tripDays)
                });
            }

        } catch (error) {

            if (!closed) {

                errors.set(
                    location.id,
                    error.message ||
                    '氣象查詢失敗'
                );
            }

        } finally {

            loading.delete(location.id);

            if (
                !closed &&
                activeId === location.id
            ) {

                drawForecast();
            }
        }
    }

    /* 更新預報區域 */

    function drawForecast() {

        if (closed) return;

        const box = target.querySelector(
            '#tripWeatherForecast'
        );

        if (!box) return;

        const location = activeLocation();

        box.innerHTML = forecastContent(
            location
        );

        const refresh = box.querySelector(
            '#weatherRefresh'
        );

        if (refresh) {

            refresh.onclick = () =>
                queryForecast(location);
        }
    }

    /* 新增地點 */

    function showLocationPicker() {

        const box = target.querySelector(
            '#tripWeatherLocationEditor'
        );

        renderLocationPicker(
            box,
            {
                keyword:
                    plan.peaks?.[0] ||
                    plan.name ||
                    '',

                onSelect: location => {

                    const duplicate = draft.some(
                        item =>
                            item.latitude ===
                                location.latitude &&
                            item.longitude ===
                                location.longitude &&
                            item.elevation ===
                                location.elevation
                    );

                    if (duplicate) {

                        alert(
                            '此座標及海拔已存在於清單'
                        );

                        return;
                    }

                    draft.push(location);

                    activeId = location.id;

                    draw();
                },

                onCancel: () => {

                    box.replaceChildren();
                }
            }
        );

        box.scrollIntoView({
            behavior: 'smooth',
            block: 'start'
        });
    }

    /* 移除地點 */

    function removeLocation(id) {

        const location = draft.find(
            item => item.id === id
        );

        if (!location) return;

        if (!confirm(
            `確定移除「${location.name}」？`
        )) {
            return;
        }

        draft = draft.filter(
            item => item.id !== id
        );

        forecasts.delete(id);

        errors.delete(id);

        if (activeId === id) {

            activeId = draft[0]?.id || null;
        }

        draw();
    }

    /* 管理介面 */

    function draw() {

        if (closed) return;

        target.innerHTML = `

            <article class="content-card"
                style="margin-top:20px">

                <h2>登山氣象管理</h2>

                <h3>${esc(plan.name)}</h3>

                <p>
                    行程日期：
                    ${esc(plan.startDate)}
                    ～
                    ${esc(plan.endDate)}
                </p>

                <p>
                    ${esc(availability.message)}
                </p>

                ${weatherReminderSummary(plan)}

                <div class="section-heading">

                    <h3>氣象查詢地點</h3>

                    <button
                        type="button"
                        id="tripWeatherAdd"
                        class="primary-button">
                        ＋ 新增氣象地點
                    </button>

                </div>

                ${draft.length ? `

                    ${draft.map(location => `

                        <article
                            class="content-card"
                            style="
                                margin:10px 0;
                                ${activeId === location.id
                                    ? 'border-left:4px solid #527A61;'
                                    : ''}
                            ">

                            <h4>
                                ${esc(location.name)}
                            </h4>

                            <p>

                                ${esc(location.type)}

                                ｜海拔：
                                ${formatValue(
                                    location.elevation,
                                    'm'
                                )}

                            </p>

                            <p>

                                座標：
                                ${Number(
                                    location.latitude
                                ).toFixed(6)}

                                、

                                ${Number(
                                    location.longitude
                                ).toFixed(6)}

                            </p>

                            <p>

                                來源：
                                ${esc(location.source)}

                                ｜${location.confirmed
                                    ? '座標已確認'
                                    : '座標尚未確認'}

                            </p>

                            <div class="form-actions">

                                <button
                                    type="button"
                                    data-weather-select="${esc(location.id)}"
                                    class="${activeId === location.id
                                        ? 'primary-button'
                                        : 'secondary-button'}">

                                    ${activeId === location.id
                                        ? '目前查看地點'
                                        : '查看此地點氣象'}

                                </button>

                                ${externalLink(
                                    getLocationMapUrl(
                                        location
                                    ),
                                    '查看地圖'
                                )}

                                ${location.source === 'OpenStreetMap'
                                    ? externalLink(
                                        location.sourceUrl,
                                        '座標來源'
                                    )
                                    : ''}

                                <button
                                    type="button"
                                    data-weather-remove="${esc(location.id)}"
                                    class="secondary-button">
                                    移除地點
                                </button>

                            </div>

                        </article>

                    `).join('')}

                ` : `

                    <p>
                        尚未新增氣象查詢地點。
                        建議分別設定登山口、
                        山屋、營地或山頂。
                    </p>

                `}

                <div
                    id="tripWeatherLocationEditor">
                </div>

                <div
                    id="tripWeatherForecast">
                </div>

                <div class="form-actions"
                    style="margin-top:20px">

                    <button
                        type="button"
                        id="tripWeatherSave"
                        class="primary-button">
                        儲存氣象地點
                    </button>

                    <button
                        type="button"
                        id="tripWeatherCancel"
                        class="secondary-button">
                        取消
                    </button>

                </div>

                <p>
                    儲存內容為氣象查詢地點，
                    預報資料不會永久保存。
                </p>

            </article>
        `;

        target.querySelector(
            '#tripWeatherAdd'
        ).onclick = showLocationPicker;

        target.querySelectorAll(
            '[data-weather-select]'
        ).forEach(button => {

            button.onclick = () => {

                activeId =
                    button.dataset.weatherSelect;

                draw();
            };
        });

        target.querySelectorAll(
            '[data-weather-remove]'
        ).forEach(button => {

            button.onclick = () => {

                removeLocation(
                    button.dataset.weatherRemove
                );
            };
        });

        target.querySelector(
            '#tripWeatherSave'
        ).onclick = () => {

            const result = options.onSave?.(
                JSON.parse(
                    JSON.stringify(draft)
                )
            );

            if (result !== false) {
                closed = true;
            }
        };

        target.querySelector(
            '#tripWeatherCancel'
        ).onclick = () => {

            if (!confirm(
                '取消未儲存的氣象地點變更？'
            )) {
                return;
            }

            closed = true;

            options.onCancel?.();
        };

        drawForecast();
    }

    draw();

    target.scrollIntoView({
        behavior: 'smooth',
        block: 'start'
    });
}
