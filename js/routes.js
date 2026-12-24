
/* =========================================
   山中旅人 Mountain Journey
   路線資料庫搜尋引擎 V1.0
========================================= */

import { getPeakByName } from './peaks.js';

const KEY = 'mj_route_review_v1';

const norm = v => String(v ?? '')
    .normalize('NFKC')
    .replace(/峯/g, '峰')
    .replace(/\s+/g, '')
    .toLowerCase();

const peakKey = v =>
    getPeakByName(v)?.id ?? norm(v);

let routes = [];
let routeAliases = {};

export function loadRouteData(data) {

    if (!Array.isArray(data?.routes)) {
        throw new Error('路線資料格式錯誤');
    }

    const ids = new Set();

    const next = data.routes.map(r => {

        if (
            !r.id ||
            !r.name ||
            ids.has(r.id) ||
            !Array.isArray(r.peaks)
        ) {
            throw new Error('路線識別資料異常');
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

        return {
            ...r,
            peakIds: [
                ...new Set(r.peaks.map(peakKey))
            ]
        };
    });

    const nextAliases = Object.create(null);

for (const [oldId, newId] of Object.entries(
    data.routeAliases ?? {}
)) {
    if (
        typeof newId === 'string' &&
        !ids.has(oldId) &&
        ids.has(newId)
    ) {
        nextAliases[oldId] = newId;
    }
}

routes = next;
routeAliases = nextAliases;

return getRoutes();
}

export async function importRouteFile(file) {

    const data = JSON.parse(await file.text());

    loadRouteData(data);

    localStorage.setItem(
        KEY,
        JSON.stringify(data)
    );

    return getRoutes();
}

export function restoreRoutes() {

    const raw = localStorage.getItem(KEY);

    return raw
        ? loadRouteData(JSON.parse(raw))
        : getRoutes();
}

export function getRoutes() {
    return JSON.parse(JSON.stringify(routes));
}

export function getRouteById(id) {

    const direct = routes.find(
        r => r.id === id
    );

    if (direct) {
        return JSON.parse(JSON.stringify(direct));
    }

    const mappedId = Object.prototype
        .hasOwnProperty.call(routeAliases, id)
        ? routeAliases[id]
        : null;

    if (!mappedId) return null;

    const mapped = routes.find(
        r => r.id === mappedId
    );

    return mapped
        ? JSON.parse(JSON.stringify(mapped))
        : null;
}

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

        (p && r.peakIds.includes(p.id))
    );
}

export function getRoutesForPeaks(
    names = [],
    exact = false
) {

    const ids = [
        ...new Set(names.map(peakKey))
    ];

    return ids.length

        ? getRoutes().filter(r =>

            ids.every(id =>
                r.peakIds.includes(id)
            ) &&

            (
                !exact ||
                r.peakIds.length === ids.length
            )
        )

        : [];
}

export function getRouteDefaults(id) {

    const r = getRouteById(id);

    if (!r) return null;

    return {
        routeId: r.id,
        name: r.name,
        peaks: r.peaks.join('、'),
        distance: r.distance ?? null,
        elevation: r.elevation ?? null,
        descent: r.descent ?? null,

        days: r.daysMin === r.daysMax
            ? r.daysMin
            : null,

        daysMin: r.daysMin,
        daysMax: r.daysMax,
        referenceMinHours: r.minHours,
        referenceMaxHours: r.maxHours,
        minutes: null,
        dataSource: 'reference',
        verified: false,
        source: r.source
    };
}

export function validateRoutes() {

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
                    .filter(p => !getPeakByName(p))
            )
        ],

        verified: routes.filter(
            r => r.verified === true
        ).length
    };
}
