
/* =========================================
   山中旅人 Mountain Journey
   登山申請入口管理 V1.0
========================================= */

export const PERMITS_VERSION = "1.0.0";

const OFFICIAL_URL = "https://hike.taiwan.gov.tw/";

export const PERMIT_PORTALS = Object.freeze([
    {
        id: "central",
        name: "臺灣登山申請一站式服務網",
        url: OFFICIAL_URL
    },
    {
        id: "taroko",
        name: "太魯閣國家公園",
        url: OFFICIAL_URL
    },
    {
        id: "sheipa",
        name: "雪霸國家公園",
        url: OFFICIAL_URL
    },
    {
        id: "yushan",
        name: "玉山國家公園",
        url: OFFICIAL_URL
    },
    {
        id: "forest",
        name: "林業及自然保育署",
        url: OFFICIAL_URL
    },
    {
        id: "police",
        name: "警政署入山申請",
        url: OFFICIAL_URL
    },
    {
        id: "reserve",
        name: "自然保護及保留區",
        url: OFFICIAL_URL
    }
].map(item => Object.freeze({
    ...item,
    lastVerified: "2026-12-20",
    linkType: "official-portal"
})));

export function getPermitPortal(id) {
    return PERMIT_PORTALS.find(
        item => item.id === id
    ) || PERMIT_PORTALS[0];
}

export function getPermitPortals() {
    return [...PERMIT_PORTALS];
}

export function getPermitChecklist() {
    return [
        {
            id: "route-status",
            name: "確認登山路線開放狀態",
            completed: false
        },
        {
            id: "entry",
            name: "確認入園申請規定",
            completed: false
        },
        {
            id: "mountain",
            name: "確認入山申請規定",
            completed: false
        },
        {
            id: "accommodation",
            name: "確認山屋及營地申請規定",
            completed: false
        },
        {
            id: "deadline",
            name: "確認申請開放及截止日期",
            completed: false
        },
        {
            id: "approval",
            name: "確認申請審核結果",
            completed: false
        },
        {
            id: "payment",
            name: "確認是否需要繳費",
            completed: false
        }
    ];
}

export function getPermitDefaults() {
    return {
        portalId: "central",
        applicationStatus: "unchecked",
        applicationOpenDate: null,
        applicationDeadline: null,
        lotteryDate: null,
        paymentDeadline: null,
        applicationNumber: "",
        lastVerified: null,
        checklist: getPermitChecklist(),
        notes: ""
    };
}
