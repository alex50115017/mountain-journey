
/* =========================================
   山中旅人 Mountain Journey
   台灣百岳資料庫 V1.0
========================================= */

export const PEAKS_VERSION = "1.0.0";

export const PEAKS_SOURCE = {
    name: "台灣百岳公開名冊",
    url: "https://hikingtw.com/100peaks/",
    reference: "https://www.sunriver.com.tw/takayama/",
    updatedAt: "2026-12-20"
};

const ranges = {
    Y: "玉山山脈",
    S: "雪山山脈",
    C: "中央山脈"
};

/*
格式：
山岳名稱 | 海拔 | 山脈代碼 | 別名
*/

const rawData = `
玉山|3952|Y|玉山主峰,新高山
雪山|3886|S|雪山主峰,次高山
玉山東峰|3869|Y|
玉山北峰|3858|Y|
玉山南峰|3844|Y|
秀姑巒山|3805|C|
馬博拉斯山|3765|C|烏拉孟山
南湖大山|3742|C|南湖主峰
東小南山|3711|Y|
中央尖山|3705|C|
雪山北峰|3703|S|雪北
關山|3668|C|
南湖大山東峰|3632|C|南湖東峰
大水窟山|3630|C|
東郡大山|3619|C|
奇萊主山北峰|3607|C|奇萊北峰
向陽山|3603|C|
大劍山|3594|S|
雲峰|3564|C|
奇萊主峰|3560|C|奇萊主山
馬利加南山|3546|C|
南湖北山|3536|C|
大雪山|3530|S|
品田山|3524|S|
玉山西峰|3518|Y|
頭鷹山|3510|S|
三叉山|3496|C|三叉峰
大霸尖山|3492|S|
南湖大山南峰|3475|C|南湖南峰
東巒大山|3468|C|
無明山|3451|C|
巴巴山|3449|C|
馬西山|3443|C|
合歡山北峰|3422|C|合歡北峰
合歡山東峰|3421|C|合歡東峰
小霸尖山|3418|S|
合歡山主峰|3417|C|合歡主峰
南玉山|3383|Y|
畢祿山|3371|C|
卓社大山|3369|C|
奇萊主山南峰|3358|C|奇萊南峰
南雙頭山|3356|C|
能高南峰|3349|C|
白姑大山|3341|S|白姑
八通關山|3335|C|
新康山|3331|C|
丹大山|3325|C|
桃山|3325|S|
佳陽山|3314|S|
火石山|3310|S|
池有山|3303|S|
伊澤山|3297|S|江澤山
卑南主山|3295|C|
郡大山|3292|Y|
志佳陽大山|3289|S|志佳陽
干卓萬山|3284|C|
太魯閣大山|3283|C|
轆轆山|3279|C|
喀西帕南山|3276|C|
內嶺爾山|3275|C|
鈴鳴山|3272|C|
能高山|3262|C|能高主峰
萬東山西峰|3258|C|火山
小劍山|3253|S|劍山
屏風山|3250|C|
小關山|3249|C|
義西請馬至山|3245|C|
牧山|3241|C|
玉山前峰|3239|Y|
石門山|3237|C|
無雙山|3231|C|
塔關山|3222|C|
馬比杉山|3211|C|
達芬尖山|3208|C|
雪山東峰|3201|S|雪東
南華山|3184|C|能高北峰
關山嶺山|3176|C|
海諾南山|3175|C|
中雪山|3173|S|
閂山|3168|C|
甘薯峰|3158|C|
合歡山西峰|3145|C|合歡西峰
審馬陣山|3141|C|
喀拉業山|3133|S|
庫哈諾辛山|3115|C|
加利山|3112|S|
白石山|3110|C|
磐石山|3106|C|盤石山
帕托魯山|3101|C|
北大武山|3092|C|大武山
西巒大山|3081|Y|巒大山
塔芬山|3070|C|
立霧主山|3070|C|
安東軍山|3068|C|
光頭山|3060|C|
羊頭山|3035|C|
盆駒山|3022|C|
布拉克桑山|3020|C|
六順山|2999|C|
鹿山|2981|Y|
`.trim();

/* 建立百岳資料 */

export const PEAKS = Object.freeze(
    rawData.split("\n").map((line, index) => {

        const [
            name,
            elevation,
            range,
            aliases = ""
        ] = line.split("|");

        return Object.freeze({
            id: `TW${String(index + 1).padStart(3, "0")}`,

            rank: index + 1,

            name,

            elevation: Number(elevation),

            range: ranges[range],

            aliases: Object.freeze(
                aliases.split(",").filter(Boolean)
            ),

            counties: Object.freeze([]),

            lat: null,

            lng: null
        });
    })
);

/* 統一名稱格式 */

export function normalizePeakName(value) {
    return String(value ?? "")
        .normalize("NFKC")
        .replace(/峯/g, "峰")
        .replace(/\s+/g, "")
        .trim();
}

/* 依 ID 查詢 */

export function getPeakById(id) {
    return PEAKS.find(peak => peak.id === id) || null;
}

/* 依山名或別名精確查詢 */

export function getPeakByName(name) {

    const keyword = normalizePeakName(name);

    if (!keyword) return null;

    return PEAKS.find(peak =>
        normalizePeakName(peak.name) === keyword ||
        peak.aliases.some(alias =>
            normalizePeakName(alias) === keyword
        )
    ) || null;
}

/* 搜尋百岳 */

export function searchPeaks(keyword = "", range = "") {

    const query = normalizePeakName(keyword);

    return PEAKS.filter(peak => {

        const matchRange =
            !range || peak.range === range;

        const matchName =
            !query ||
            normalizePeakName(peak.name).includes(query) ||
            peak.aliases.some(alias =>
                normalizePeakName(alias).includes(query)
            );

        return matchRange && matchName;
    });
}

/* 依山脈分類 */

export function getPeaksByRange(range) {
    return PEAKS.filter(peak => peak.range === range);
}

/* 百岳資料完整性檢查 */

export function validatePeaks() {

    const ids = new Set(PEAKS.map(peak => peak.id));

    const names = new Set(PEAKS.map(peak => peak.name));

    const errors = [];

    if (PEAKS.length !== 100) {
        errors.push("百岳總數不是100座");
    }

    if (ids.size !== PEAKS.length) {
        errors.push("存在重複識別碼");
    }

    if (names.size !== PEAKS.length) {
        errors.push("存在重複山岳名稱");
    }

    for (const peak of PEAKS) {

        if (!peak.name) {
            errors.push(`${peak.id} 缺少名稱`);
        }

        if (!Number.isFinite(peak.elevation) ||
            peak.elevation <= 0) {
            errors.push(`${peak.name} 海拔錯誤`);
        }

        if (!peak.range) {
            errors.push(`${peak.name} 缺少山脈`);
        }
    }

    return {
        valid: errors.length === 0,
        total: PEAKS.length,
        uniqueIds: ids.size,
        uniqueNames: names.size,
        mapped: PEAKS.filter(peak =>
            Number.isFinite(peak.lat) &&
            Number.isFinite(peak.lng)
        ).length,
        errors
    };
}

export default PEAKS;
