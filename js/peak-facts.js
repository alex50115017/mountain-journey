
/* =========================================
   山中旅人 Mountain Journey
   百岳公開事實資料模組 V1.0
========================================= */

import {
    PEAKS,
    getPeakById,
    getPeakByName,
    normalizePeakName
} from './peaks.js';

export const PEAK_FACTS_VERSION = '1.0.0';

let factsMap = new Map();
let loaded = false;
let loadError = null;
let loadingPromise = null;

const nonempty = value =>
    typeof value === 'string' &&
    value.trim().length > 0;

function isSafeUrl(value) {

    try {

        return ['https:', 'http:'].includes(
            new URL(value).protocol
        );

    } catch {

        return false;

    }

}

/* 驗證公開資料 */

function validateFacts(data) {

    if (
        !Array.isArray(data?.peaks) ||
        data.peaks.length !== 100
    ) {
        throw new Error('公開百岳資料必須為100座');
    }

    const next = new Map();

    for (const fact of data.peaks) {

        const peak = getPeakById(fact.id);

        if (!peak || next.has(fact.id)) {
            throw new Error(
                `百岳ID錯誤或重複：${fact.id}`
            );
        }

        if (
            normalizePeakName(peak.name) !==
            normalizePeakName(fact.name)
        ) {
            throw new Error(
                `百岳名稱不符：${fact.id}`
            );
        }

        if (
            !Number.isFinite(fact.elevationM) ||
            fact.elevationM <= 0 ||
            fact.elevationM !== peak.elevation
        ) {
            throw new Error(
                `百岳海拔待核對：${peak.name}`
            );
        }

        if (
            fact.publicStatus !==
                'attribution_required' ||
            !nonempty(fact.officialName) ||
            !nonempty(fact.credit) ||
            !isSafeUrl(fact.sourceUrl) ||
            !isSafeUrl(fact.licenseUrl) ||
            !/^\d{4}-\d{2}-\d{2}$/.test(
                fact.checkedOn
            )
        ) {
            throw new Error(
                `公開來源資訊不完整：${peak.name}`
            );
        }

        next.set(
            fact.id,
            Object.freeze({

                id: fact.id,

                name: fact.name,

                officialName: fact.officialName,

                elevationM: fact.elevationM,

                sourceUrl: fact.sourceUrl,

                licenseUrl: fact.licenseUrl,

                publicStatus: fact.publicStatus,

                credit: fact.credit,

                checkedOn: fact.checkedOn

            })
        );

    }

    if (
        !PEAKS.every(peak => next.has(peak.id))
    ) {
        throw new Error('公開百岳資料不完整');
    }

    return next;

}

/* 載入公開資料 */

export function initializePeakFacts(
    { retry = false } = {}
) {

    if (loadingPromise) {
        return loadingPromise;
    }

    if (loaded && !retry) {
        return Promise.resolve(
            getPeakFactsStatus()
        );
    }

    loadError = null;

    const controller = new AbortController();

    const timeout = setTimeout(
        () => controller.abort(),
        8000
    );

    loadingPromise = (async () => {

        try {

            const url = new URL(
                '../data/peaks-public-facts.json',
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

            const next = validateFacts(data);

            factsMap = next;
            loaded = true;

        } catch (error) {

            loadError =
                error.name === 'AbortError'
                    ? '公開百岳資料載入逾時'
                    : error.message || String(error);

            console.warn(
                '公開百岳資料載入失敗：',
                loadError
            );

        } finally {

            clearTimeout(timeout);

        }

    })()
    .finally(() => {
        loadingPromise = null;
    })
    .then(() => getPeakFactsStatus());

    return loadingPromise;

}

/* 查詢載入狀態 */

export function getPeakFactsStatus() {

    return {

        version: PEAK_FACTS_VERSION,

        loaded,

        loading: loadingPromise !== null,

        count: factsMap.size,

        error: loadError

    };

}

/* 依ID查詢 */

export function getPeakFactById(id) {

    const fact = factsMap.get(id);

    return fact ? { ...fact } : null;

}

/* 依山名或別名查詢 */

export function getPeakFactByName(name) {

    const peak = getPeakByName(name);

    return peak
        ? getPeakFactById(peak.id)
        : null;

}

/* 取得全部公開百岳資料 */

export function getPeakFacts() {

    return Array.from(
        factsMap.values(),
        fact => ({ ...fact })
    );

}

/* 整合原始百岳及公開來源資訊 */

export function getPeakWithFacts(id) {

    const peak = getPeakById(id);

    if (!peak) return null;

    return {

        ...peak,

        publicFact: getPeakFactById(id)

    };

}
