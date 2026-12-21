
/* =========================================
   山中旅人 Mountain Journey
   STEP 07-6-1｜登山氣象核心模組
   Version 1.0.0
========================================= */

export const WEATHER_VERSION = '1.0.0';

const API =
    'https://api.open-meteo.com/v1/forecast';

const TIMEZONE = 'Asia/Taipei';

const DAY = 86400000;

export const FORECAST_DAYS = 16;

const DAILY_FIELDS = [
    'weather_code',
    'temperature_2m_max',
    'temperature_2m_min',
    'precipitation_probability_max',
    'precipitation_sum',
    'wind_speed_10m_max',
    'wind_gusts_10m_max'
];

export function getTaiwanToday() {

    return new Date(
        Date.now() + 8 * 3600000
    ).toISOString().slice(0, 10);
}

function parseDate(value) {

    if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
        return NaN;
    }

    const date = Date.parse(
        `${value}T00:00:00Z`
    );

    if (!Number.isFinite(date)) {
        return NaN;
    }

    return new Date(date)
        .toISOString()
        .slice(0, 10) === value
        ? date
        : NaN;
}

/* 驗證經緯度 */

export function validateCoordinates(
    latitude,
    longitude
) {

    if (
        latitude == null ||
        longitude == null ||
        String(latitude).trim() === '' ||
        String(longitude).trim() === ''
    ) {
        return false;
    }

    const lat = Number(latitude);
    const lon = Number(longitude);

    return (
        Number.isFinite(lat) &&
        Number.isFinite(lon) &&
        lat >= -90 &&
        lat <= 90 &&
        lon >= -180 &&
        lon <= 180
    );
}

/* 計算距離出發天數 */

export function daysUntilDeparture(
    startDate
) {

    const start = parseDate(startDate);

    const today = parseDate(
        getTaiwanToday()
    );

    if (!Number.isFinite(start)) {
        return null;
    }

    return Math.round(
        (start - today) / DAY
    );
}

/* 判斷預報日期範圍 */

export function getForecastAvailability(
    startDate,
    endDate
) {

    const today = parseDate(
        getTaiwanToday()
    );

    const start = parseDate(startDate);

    const end = parseDate(endDate);

    const limit =
        today + (FORECAST_DAYS - 1) * DAY;

    const result = {
        status: '',
        message: '',
        daysUntil: daysUntilDeparture(
            startDate
        ),
        forecastStart: getTaiwanToday(),
        forecastEnd: new Date(limit)
            .toISOString()
            .slice(0, 10)
    };

    if (
        !Number.isFinite(start) ||
        !Number.isFinite(end) ||
        end < start
    ) {

        result.status = 'invalid';

        result.message =
            '請確認行程日期';

        return result;
    }

    if (end < today) {

        result.status = 'past';

        result.message =
            '行程日期已過，不提供歷史氣象預報';

        return result;
    }

    if (start > limit) {

        result.status = 'too-early';

        result.message =
            '尚未進入可查詢的氣象預報期間';

        return result;
    }

    if (
        start < today ||
        end > limit
    ) {

        result.status = 'partial';

        result.message =
            '目前僅能提供部分行程日期的預報';

        return result;
    }

    result.status = 'available';

    result.message =
        '已進入氣象預報期間';

    return result;
}

/* WMO 天氣代碼轉換 */

export function weatherDescription(code) {

    if (code == null) {
        return '未提供';
    }

    const descriptions = {
        0: '晴天',
        1: '大致晴朗',
        2: '局部多雲',
        3: '陰天',
        45: '霧',
        48: '霧及霧淞',
        51: '微量毛毛雨',
        53: '毛毛雨',
        55: '較強毛毛雨',
        56: '輕度凍毛毛雨',
        57: '強凍毛毛雨',
        61: '小雨',
        63: '中雨',
        65: '大雨',
        66: '輕度凍雨',
        67: '強凍雨',
        71: '小雪',
        73: '中雪',
        75: '大雪',
        77: '雪粒',
        80: '小陣雨',
        81: '中度陣雨',
        82: '強陣雨',
        85: '小陣雪',
        86: '強陣雪',
        95: '雷雨',
        96: '雷雨伴隨冰雹',
        99: '強雷雨伴隨冰雹'
    };

    return descriptions[code] ||
        '未知天氣狀況';
}

/* 安全讀取氣象數值 */

function numeric(value) {

    if (
        value == null ||
        value === ''
    ) {
        return null;
    }

    const number = Number(value);

    return Number.isFinite(number)
        ? number
        : null;
}

/* 查詢每日氣象預報 */

export async function fetchForecast(
    latitude,
    longitude,
    options = {}
) {

    if (!validateCoordinates(
        latitude,
        longitude
    )) {

        throw new Error(
            '經緯度格式不正確'
        );
    }

    const params = new URLSearchParams({

        latitude: String(latitude),

        longitude: String(longitude),

        daily: DAILY_FIELDS.join(','),

        timezone: TIMEZONE,

        forecast_days: String(
            FORECAST_DAYS
        ),

        temperature_unit: 'celsius',

        wind_speed_unit: 'kmh',

        precipitation_unit: 'mm'
    });

    if (
        options.elevation != null &&
        String(options.elevation).trim() !== ''
    ) {

        const elevation = Number(
            options.elevation
        );

        if (
            !Number.isFinite(elevation) ||
            elevation < 0 ||
            elevation > 9000
        ) {

            throw new Error(
                '海拔高度格式不正確'
            );
        }

        params.set(
            'elevation',
            String(elevation)
        );
    }

    const controller =
        new AbortController();

    const timeout = setTimeout(
        () => controller.abort(),
        15000
    );

    try {

        const response = await fetch(
            `${API}?${params}`,
            {
                signal: controller.signal,
                cache: 'no-store'
            }
        );

        if (!response.ok) {

            throw new Error(
                `氣象服務錯誤：${response.status}`
            );
        }

        const data = await response.json();

        if (
            data.error ||
            !Array.isArray(data.daily?.time)
        ) {

            throw new Error(
                '氣象資料格式異常'
            );
        }

        const daily = data.daily;

        const forecasts = daily.time.map(
            (date, index) => {

                const code = numeric(
                    daily.weather_code?.[index]
                );

                return {

                    date,

                    weatherCode: code,

                    description:
                        weatherDescription(code),

                    temperatureMax: numeric(
                        daily.temperature_2m_max?.[index]
                    ),

                    temperatureMin: numeric(
                        daily.temperature_2m_min?.[index]
                    ),

                    rainProbability: numeric(
                        daily.precipitation_probability_max?.[index]
                    ),

                    rainAmount: numeric(
                        daily.precipitation_sum?.[index]
                    ),

                    windSpeed: numeric(
                        daily.wind_speed_10m_max?.[index]
                    ),

                    windGust: numeric(
                        daily.wind_gusts_10m_max?.[index]
                    )
                };
            }
        );

        return {

            source: 'Open-Meteo',

            sourceUrl:
                'https://open-meteo.com/',

            fetchedAt:
                new Date().toISOString(),

            timezone: TIMEZONE,

            requestedLatitude:
                Number(latitude),

            requestedLongitude:
                Number(longitude),

            latitude:
                numeric(data.latitude),

            longitude:
                numeric(data.longitude),

            elevation:
                numeric(data.elevation),

            forecasts
        };

    } catch (error) {

        if (error.name === 'AbortError') {

            throw new Error(
                '氣象查詢逾時，請稍後重試'
            );
        }

        throw error;

    } finally {

        clearTimeout(timeout);
    }
}

/* 擷取登山行程日期內的預報 */

export function filterTripForecast(
    forecasts,
    startDate,
    endDate
) {

    if (!Array.isArray(forecasts)) {
        return [];
    }

    const start = parseDate(startDate);
    const end = parseDate(endDate);

    if (
        !Number.isFinite(start) ||
        !Number.isFinite(end) ||
        end < start
    ) {
        return [];
    }

    return forecasts.filter(item =>
        item.date >= startDate &&
        item.date <= endDate
    );
}

/* 氣象風險提示 */

export function assessWeatherRisk(
    forecast
) {

    const warnings = [];

    const add = (level, type, message) =>
        warnings.push({
            level,
            type,
            message
        });

    const {
        temperatureMin,
        rainProbability,
        rainAmount,
        windSpeed,
        windGust,
        weatherCode
    } = forecast;

    if (temperatureMin != null) {

        if (temperatureMin <= 0) {

            add(
                'high',
                'temperature',
                '可能出現冰點以下低溫'
            );

        } else if (temperatureMin <= 5) {

            add(
                'medium',
                'temperature',
                '注意低溫及失溫風險'
            );
        }
    }

    if (rainProbability != null) {

        if (rainProbability >= 70) {

            add(
                'medium',
                'rain',
                '降雨機率偏高'
            );

        } else if (rainProbability >= 40) {

            add(
                'notice',
                'rain',
                '請準備防雨裝備'
            );
        }
    }

    if (
        rainAmount != null &&
        rainAmount >= 20
    ) {

        add(
            'high',
            'precipitation',
            '預估降雨量偏高，注意溪水及濕滑路況'
        );
    }

    if (
        windGust != null &&
        windGust >= 60
    ) {

        add(
            'high',
            'wind',
            '陣風偏強，注意稜線及暴露地形'
        );

    } else if (
        (windGust != null && windGust >= 40) ||
        (windSpeed != null && windSpeed >= 30)
    ) {

        add(
            'medium',
            'wind',
            '注意強風及體感溫度'
        );
    }

    if ([95, 96, 99].includes(weatherCode)) {

        add(
            'high',
            'thunderstorm',
            '可能發生雷雨，應重新評估行程'
        );
    }

    if (
        [56, 57, 66, 67, 71, 73,
         75, 77, 85, 86, 48]
            .includes(weatherCode)
    ) {

        add(
            'high',
            'snow',
            '可能出現冰雪或結冰路況'
        );
    }

    if (weatherCode === 45) {

        add(
            'medium',
            'visibility',
            '可能起霧，注意能見度及導航'
        );
    }

    const incomplete = [
        temperatureMin,
        rainProbability,
        rainAmount,
        windSpeed,
        windGust,
        weatherCode
    ].some(v => v == null);

    if (incomplete) {

        add(
            'notice',
            'data',
            '部分氣象資料缺失，請交叉確認'
        );
    }

    const level = warnings.some(
        x => x.level === 'high'
    ) ? 'high' : warnings.some(
        x => x.level === 'medium'
    ) ? 'medium' : warnings.length
        ? 'notice'
        : 'normal';

    return {
        level,
        warnings,
        incomplete
    };
}

/* 行前提醒 */

export function getTripReminder(plan) {

    if (
        plan.status === '已完成' ||
        plan.status === '已取消'
    ) {
        return null;
    }

    const days = daysUntilDeparture(
        plan.startDate
    );

    if (days === 3) {

        return {

            title: '出發前三天',

            items: [
                '查詢初步氣象預報',
                '確認登山申請及住宿',
                '確認裝備清單',
                '確認交通及集合安排'
            ]
        };
    }

    if (days === 1) {

        return {

            title: '出發前一天',

            items: [
                '更新氣象預報',
                '確認降雨及強風風險',
                '完成必要裝備準備',
                '確認隊員及留守人員'
            ]
        };
    }

    if (days === 0) {

        return {

            title: '今日出發',

            items: [
                '最後確認氣象及官方警特報',
                '確認步道開放狀態',
                '確認飲水及行動糧',
                '確認通訊及緊急聯絡方式'
            ]
        };
    }

    return null;
}

/* 外部氣象查詢連結 */

export function getWeatherLinks(
    latitude,
    longitude
) {

    const links = {

        cwa: 'https://www.cwa.gov.tw/',

        windy: 'https://www.windy.com/',

        openMeteo: 'https://open-meteo.com/'
    };

    if (validateCoordinates(
        latitude,
        longitude
    )) {

        links.windy =
            `https://www.windy.com/${Number(latitude)}/${Number(longitude)}`;
    }

    return links;
}
