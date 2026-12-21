
/* =========================================
   山中旅人 Mountain Journey
   STEP 07-6-2｜登山地點定位模組
   Version 1.0.0
========================================= */

import {
    validateCoordinates
} from './trip-weather.js';

export const LOCATION_VERSION = '1.0.0';

const API =
    'https://nominatim.openstreetmap.org/search';

export const LOCATION_TYPES = [
    '山岳',
    '登山口',
    '山屋',
    '營地',
    '稜線',
    '其他'
];

const CACHE = new Map();

let lastRequest = 0;
let requestQueue = Promise.resolve();

const sleep = ms =>
    new Promise(resolve =>
        setTimeout(resolve, ms)
    );

const esc = value =>
    String(value ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');

/* 驗證海拔高度 */

export function normalizeElevation(value) {

    if (
        value == null ||
        String(value).trim() === ''
    ) {
        return null;
    }

    const text = String(value)
        .trim()
        .replace(/,/g, '')
        .replace(/\s*m$/i, '');

    const number = Number(text);

    if (
        !Number.isFinite(number) ||
        number < 0 ||
        number > 9000
    ) {
        return null;
    }

    return number;
}

/* 建立標準地點資料 */

export function createLocation(data = {}) {

    const name = String(
        data.name ?? ''
    ).trim();

    if (!name) {

        throw new Error(
            '請輸入氣象查詢地點名稱'
        );
    }

    if (!validateCoordinates(
        data.latitude,
        data.longitude
    )) {

        throw new Error(
            '請確認經緯度格式'
        );
    }

    const elevation =
        normalizeElevation(data.elevation);

    if (
        data.elevation != null &&
        String(data.elevation).trim() !== '' &&
        elevation === null
    ) {

        throw new Error(
            '請確認海拔高度格式'
        );
    }

    return {

        id: data.id ||
            crypto.randomUUID(),

        name,

        type: LOCATION_TYPES.includes(data.type)
            ? data.type
            : '其他',

        latitude: Number(data.latitude),

        longitude: Number(data.longitude),

        elevation,

        source: data.source ||
            '手動輸入',

        sourceUrl: data.sourceUrl || '',

        displayName: data.displayName || name,

        confirmed: data.confirmed === true,

        updatedAt:
            new Date().toISOString()
    };
}

/* 判斷地點類型 */

function detectType(item) {

    const type = item.type || '';

    const category =
        item.category || item.class || '';

    const name =
        item.display_name || '';

    if (type === 'peak') {
        return '山岳';
    }

    if (
        type === 'alpine_hut' ||
        type === 'wilderness_hut' ||
        /山屋|山莊/.test(name)
    ) {
        return '山屋';
    }

    if (
        type === 'camp_site' ||
        /營地/.test(name)
    ) {
        return '營地';
    }

    if (
        type === 'trailhead' ||
        /登山口/.test(name)
    ) {
        return '登山口';
    }

    if (
        type === 'ridge' ||
        /稜線/.test(name)
    ) {
        return '稜線';
    }

    if (
        category === 'natural' &&
        type === 'peak'
    ) {
        return '山岳';
    }

    return '其他';
}

/* 查詢 OpenStreetMap 地點 */

export async function searchLocations(
    keyword
) {

    const query = String(
        keyword ?? ''
    ).trim();

    if (query.length < 2) {

        throw new Error(
            '請至少輸入兩個字'
        );
    }

    const key = query.toLowerCase();

    if (CACHE.has(key)) {

        return CACHE.get(key).map(
            item => ({ ...item })
        );
    }

    const run = async () => {

        if (CACHE.has(key)) {

            return CACHE.get(key).map(
                item => ({ ...item })
            );
        }

        const elapsed =
            Date.now() - lastRequest;

        if (elapsed < 1100) {

            await sleep(
                1100 - elapsed
            );
        }

        const params =
            new URLSearchParams({

                q: query,

                format: 'jsonv2',

                countrycodes: 'tw',

                limit: '8',

                addressdetails: '1',

                extratags: '1',

                namedetails: '1',

                'accept-language':
                    'zh-TW,zh,en'
            });

        const controller =
            new AbortController();

        const timeout = setTimeout(
            () => controller.abort(),
            15000
        );

        try {

            lastRequest = Date.now();

            const response = await fetch(
                `${API}?${params}`,
                {
                    signal: controller.signal
                }
            );

            if (!response.ok) {

                throw new Error(
                    `地點查詢失敗：${response.status}`
                );
            }

            const data = await response.json();

            if (!Array.isArray(data)) {

                throw new Error(
                    '地點資料格式異常'
                );
            }

            const results = data
                .filter(item =>
                    validateCoordinates(
                        item.lat,
                        item.lon
                    )
                )
                .map(item => {

                    const name =
                        item.namedetails?.['name:zh-Hant'] ||
                        item.namedetails?.['name:zh-TW'] ||
                        item.namedetails?.['name:zh'] ||
                        item.name ||
                        item.display_name
                            ?.split(',')[0] ||
                        query;

                    const osmType =
                        item.osm_type;

                    const osmId =
                        item.osm_id;

                    const sourceUrl =
                        ['node', 'way', 'relation']
                            .includes(osmType) &&
                        /^\d+$/.test(String(osmId))
                            ? `https://www.openstreetmap.org/${osmType}/${osmId}`
                            : 'https://www.openstreetmap.org/';

                    return createLocation({

                        name,

                        type: detectType(item),

                        latitude: item.lat,

                        longitude: item.lon,

                        elevation:
                            normalizeElevation(
                                item.extratags?.ele
                            ),

                        source:
                            'OpenStreetMap',

                        sourceUrl,

                        displayName:
                            item.display_name,

                        confirmed: false
                    });
                });

            CACHE.set(key, results);

            return results.map(
                item => ({ ...item })
            );

        } catch (error) {

            if (error.name === 'AbortError') {

                throw new Error(
                    '地點查詢逾時，請稍後重試'
                );
            }

            throw error;

        } finally {

            clearTimeout(timeout);
        }
    };

    const task =
        requestQueue.then(run, run);

    requestQueue =
        task.catch(() => {});

    return task;
}

/* 取得地圖連結 */

export function getLocationMapUrl(location) {

    if (!validateCoordinates(
        location.latitude,
        location.longitude
    )) {
        return '';
    }

    const lat =
        Number(location.latitude);

    const lon =
        Number(location.longitude);

    return `https://www.openstreetmap.org/?mlat=${lat}&mlon=${lon}#map=15/${lat}/${lon}`;
}

/* 讀取行程已儲存的氣象地點 */

export function getTripLocations(plan) {

    if (!Array.isArray(
        plan.weatherLocations
    )) {
        return [];
    }

    return plan.weatherLocations
        .filter(item =>
            item &&
            validateCoordinates(
                item.latitude,
                item.longitude
            )
        )
        .map(item => ({ ...item }));
}

/* 地點選擇介面 */

export function renderLocationPicker(
    target,
    options = {}
) {

    let selected = null;
    let results = [];
    let searching = false;

    target.innerHTML = `

        <article class="content-card">

            <h3>新增氣象查詢地點</h3>

            <div class="form-group">

                <label for="weatherLocationSearch">
                    搜尋山岳或登山地點
                </label>

                <input
                    id="weatherLocationSearch"
                    type="search"
                    placeholder="例如：屏風山"
                    value="${esc(options.keyword || '')}">

                <button
                    type="button"
                    id="weatherLocationSearchBtn"
                    class="secondary-button">
                    搜尋地點
                </button>

            </div>

            <p>
                搜尋結果來自 OpenStreetMap，
                請核對實際位置。
                若找不到正確地點，
                可以手動輸入座標。
            </p>

            <div id="weatherLocationResults"></div>

            <form id="weatherLocationForm">

                <div class="form-group">

                    <label>地點名稱</label>

                    <input
                        name="name"
                        required
                        maxlength="100">

                </div>

                <div class="form-group">

                    <label>地點類型</label>

                    <select name="type">

                        ${LOCATION_TYPES.map(type => `
                            <option value="${type}">
                                ${type}
                            </option>
                        `).join('')}

                    </select>

                </div>

                <div class="form-group">

                    <label>緯度 Latitude</label>

                    <input
                        name="latitude"
                        type="number"
                        step="any"
                        min="-90"
                        max="90"
                        required>

                </div>

                <div class="form-group">

                    <label>經度 Longitude</label>

                    <input
                        name="longitude"
                        type="number"
                        step="any"
                        min="-180"
                        max="180"
                        required>

                </div>

                <div class="form-group">

                    <label>海拔高度（公尺）</label>

                    <input
                        name="elevation"
                        type="number"
                        min="0"
                        max="9000"
                        step="any"
                        placeholder="不確定可留空">

                </div>

                <div id="weatherLocationMap"></div>

                <p>
                    <label>

                        <input
                            name="confirmed"
                            type="checkbox"
                            required>

                        我已確認地點及座標正確

                    </label>
                </p>

                <div class="form-actions">

                    <button
                        type="submit"
                        class="primary-button">
                        確認新增地點
                    </button>

                    <button
                        type="button"
                        id="weatherLocationCancel"
                        class="secondary-button">
                        取消
                    </button>

                </div>

            </form>

            <p>
                地圖資料：
                <a
                    href="https://www.openstreetmap.org/copyright"
                    target="_blank"
                    rel="noopener noreferrer">
                    © OpenStreetMap contributors
                </a>
            </p>

        </article>
    `;

    const form = target.querySelector(
        '#weatherLocationForm'
    );

    const resultBox = target.querySelector(
        '#weatherLocationResults'
    );

    const searchButton = target.querySelector(
        '#weatherLocationSearchBtn'
    );

    const searchInput = target.querySelector(
        '#weatherLocationSearch'
    );

    function updateMap() {

        const latitude =
            form.elements.latitude.value;

        const longitude =
            form.elements.longitude.value;

        const url = getLocationMapUrl({
            latitude,
            longitude
        });

        target.querySelector(
            '#weatherLocationMap'
        ).innerHTML = url ? `

            <p>
                <a
                    href="${esc(url)}"
                    target="_blank"
                    rel="noopener noreferrer">
                    在地圖上確認座標位置
                </a>
            </p>

        ` : '';
    }

    function choose(location) {

        selected = location;

        form.elements.name.value =
            location.name;

        form.elements.type.value =
            location.type;

        form.elements.latitude.value =
            location.latitude;

        form.elements.longitude.value =
            location.longitude;

        form.elements.elevation.value =
            location.elevation ?? '';

        form.elements.confirmed.checked =
            false;

        updateMap();
    }

    function drawResults() {

        if (!results.length) {

            resultBox.textContent =
                '查無符合地點，請更換名稱或手動輸入座標。';

            return;
        }

        resultBox.innerHTML = results.map(
            (item, index) => `

                <article class="content-card"
                    style="margin:8px 0">

                    <h4>${esc(item.name)}</h4>

                    <p>
                        類型：${esc(item.type)}
                    </p>

                    <p>
                        ${esc(item.displayName)}
                    </p>

                    <p>
                        座標：
                        ${item.latitude.toFixed(6)},
                        ${item.longitude.toFixed(6)}
                    </p>

                    <p>
                        海拔：
                        ${item.elevation == null
                            ? '未提供'
                            : `${item.elevation} m`}
                    </p>

                    <a
                        href="${esc(getLocationMapUrl(item))}"
                        target="_blank"
                        rel="noopener noreferrer">
                        查看地圖
                    </a>

                    <button
                        type="button"
                        class="secondary-button"
                        data-location-index="${index}">
                        選擇此地點
                    </button>

                </article>

            `
        ).join('');

        resultBox.querySelectorAll(
            '[data-location-index]'
        ).forEach(button => {

            button.onclick = () => {

                choose(
                    results[Number(
                        button.dataset.locationIndex
                    )]
                );
            };
        });
    }

    async function search() {

        if (searching) return;

        searching = true;

        searchButton.disabled = true;

        resultBox.textContent =
            '正在查詢登山地點……';

        try {

            results = await searchLocations(
                searchInput.value
            );

            drawResults();

        } catch (error) {

            resultBox.textContent =
                error.message;

        } finally {

            searching = false;

            searchButton.disabled = false;
        }
    }

    searchButton.onclick = search;

    searchInput.addEventListener(
        'keydown',
        event => {

            if (event.key === 'Enter') {

                event.preventDefault();

                search();
            }
        }
    );

    form.addEventListener(
        'input',
        event => {

            if ([
                'latitude',
                'longitude',
                'elevation',
                'name',
                'type'
            ].includes(event.target.name)) {

                form.elements.confirmed.checked =
                    false;
            }

            if ([
                'latitude',
                'longitude'
            ].includes(event.target.name)) {

                selected = null;

                updateMap();
            }
        }
    );

    form.onsubmit = event => {

        event.preventDefault();

        const data = Object.fromEntries(
            new FormData(form)
        );

        try {

            const location = createLocation({

                ...data,

                source: selected
                    ? 'OpenStreetMap'
                    : '手動輸入',

                sourceUrl:
                    selected?.sourceUrl || '',

                displayName:
                    selected?.displayName ||
                    data.name,

                confirmed:
                    form.elements.confirmed.checked
            });

            if (!location.confirmed) {

                alert('請先確認地點座標');

                return;
            }

            options.onSelect?.(location);

        } catch (error) {

            alert(error.message);
        }
    };

    target.querySelector(
        '#weatherLocationCancel'
    ).onclick = () => {

        options.onCancel?.();
    };
}
