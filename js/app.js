
/* =========================================
   山中旅人 Mountain Journey
   V1.0｜網站核心控制程式
========================================= */

"use strict";

/* 網站基本設定 */

const APP_CONFIG = Object.freeze({
    name: "山中旅人",
    englishName: "Mountain Journey",
    version: "1.0.0",
    theme: "晴空山系",
    defaultPage: "dashboard",
    timezone: "Asia/Taipei"
});

/* 頁面設定 */

const PAGES = {
    dashboard: {
        title: "個人總覽"
    },
    journeys: {
        title: "我的登山足跡",
        description: "百岳地圖、登山歷史紀錄及個人照片。",
        module: "./journeys.js"
    },
    analysis: {
        title: "登山體能分析",
        description: "GPX、FIT、TCX、心率及運動數據分析。",
        module: "./gpx.js"
    },
    estimate: {
        title: "行程時間預估",
        description: "結合山友紀錄、路線資料及個人體能。",
        module: "./estimate.js"
    },
    planner: {
        title: "登山行程規劃",
        description: "未來行程、山屋、入園及保留區申請。",
        module: "./planner.js"
    },
    equipment: {
        title: "裝備管理",
        description: "個人裝備庫、背包重量及裝備清單。",
        module: "./equipment.js"
    },
    expenses: {
        title: "費用管理",
        description: "新增消費、歷史支出及費用統計。",
        module: "./expenses.js"
    },
    goals: {
        title: "年度目標與成就",
        description: "自訂年度目標及登山成就進度。",
        module: "./goals.js"
    },
    notifications: {
        title: "通知中心",
        description: "登山申請期限、行前提醒及氣象通知。",
        module: "./notifications.js"
    },
    settings: {
        title: "系統設定",
        description: "個人帳號、資料備份及隱私設定。",
        module: "./settings.js"
    }
};

/* 網站執行狀態 */

const appState = {
    currentPage: null,
    navigationId: 0,
    user: null,
    databaseConnected: false,
    loadedModules: new Map()
};

/* DOM 工具 */

const $ = (selector, parent = document) =>
    parent.querySelector(selector);

const $$ = (selector, parent = document) =>
    [...parent.querySelectorAll(selector)];

/* 日期格式 */

function formatDate(date = new Date()) {
    return new Intl.DateTimeFormat("zh-TW", {
        timeZone: APP_CONFIG.timezone,
        year: "numeric",
        month: "2-digit",
        day: "2-digit"
    }).format(new Date(date));
}

/* 數字格式 */

function formatNumber(value, decimals = 0) {
    return new Intl.NumberFormat("zh-TW", {
        maximumFractionDigits: decimals
    }).format(value);
}

/* 金額格式 */

function formatCurrency(value) {
    return new Intl.NumberFormat("zh-TW", {
        style: "currency",
        currency: "TWD",
        maximumFractionDigits: 0
    }).format(value);
}

/* 安全文字處理 */

function escapeHTML(value) {
    return String(value ?? "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#39;");
}

/* 取得頁面內容區域 */

function getPageContainer(page) {
    return document.getElementById(
        `${page}Content`
    );
}

/* 尚未開發的功能頁面 */

function renderPlaceholder(page) {

    const container = getPageContainer(page);

    if (!container) return;

    const config = PAGES[page];

    container.innerHTML = `
        <article class="content-card">

            <div class="section-heading">
                <h2>${escapeHTML(config.title)}</h2>

                <span class="status-tag status-pending">
                    建置中
                </span>
            </div>

            <p>${escapeHTML(config.description)}</p>

            <div class="empty-state">
                此功能尚未完成建置。
                <br>
                後續將逐步加入正式功能。
            </div>

        </article>
    `;
}

/* 載入功能模組 */

async function loadPageModule(page, navigationId) {

    const config = PAGES[page];

    if (!config?.module) return;

    const container = getPageContainer(page);

    if (!container) return;

    try {

        let module = appState.loadedModules.get(page);

        if (!module) {

            module = await import(config.module);

            appState.loadedModules.set(page, module);
        }

        if (
            appState.currentPage !== page ||
            appState.navigationId !== navigationId
        ) return;

        if (typeof module.render === "function") {

            await module.render(container, {
                config: APP_CONFIG,
                state: appState,
                navigate: navigateTo,
                formatDate,
                formatNumber,
                formatCurrency,
                escapeHTML
            });

        } else {

            renderPlaceholder(page);
        }

    } catch (error) {

        console.info(
            `功能模組尚未載入：${page}`,
            error
        );

        if (
            appState.currentPage === page &&
            appState.navigationId === navigationId
        ) {
            renderPlaceholder(page);
        }
    }
}

/* 頁面切換 */

async function navigateTo(
    page,
    options = {}
) {

    if (!Object.hasOwn(PAGES, page)) {
        page = APP_CONFIG.defaultPage;
    }

    const navigationId = ++appState.navigationId;

    appState.currentPage = page;

    /* 隱藏所有頁面 */

    $$(".page").forEach(section => {
        section.hidden = true;
        section.classList.remove("active");
    });

    /* 顯示指定頁面 */

    const target = document.getElementById(page);

    if (target) {
        target.hidden = false;
        target.classList.add("active");
    }

    /* 更新導覽列 */

    $$(".nav-item").forEach(button => {

        const active =
            button.dataset.page === page;

        button.classList.toggle("active", active);

        if (active) {
            button.setAttribute(
                "aria-current", "page"
            );
        } else {
            button.removeAttribute("aria-current");
        }
    });

    /* 更新網站標題 */

    document.title =
        `${PAGES[page].title}｜${APP_CONFIG.name}`;

    /* 更新網址 */

    if (options.updateHistory !== false) {

        const hash = `#${page}`;

        if (window.location.hash !== hash) {
            window.history.pushState(
                { page },
                "",
                hash
            );
        }
    }

    window.scrollTo({
        top: 0,
        behavior: "instant"
    });

    /* 載入指定功能 */

    if (page === "dashboard") {
        renderDashboard();
    } else {
        await loadPageModule(page, navigationId);
    }
}

/* 個人儀表板 */

function renderDashboard() {

    const dashboardValues = {
        peakCount: "— / 100",
        tripCount: "— 次",
        totalDistance: "— km",
        totalElevation: "— m",
        totalHours: "— hr",
        totalExpenses: "NT$ —"
    };

    Object.entries(dashboardValues)
        .forEach(([id, value]) => {

            const element =
                document.getElementById(id);

            if (element) {
                element.textContent = value;
            }
        });

    const upcomingTrip = $("#upcomingTrip");

    if (upcomingTrip) {
        upcomingTrip.textContent =
            "尚未建立預定行程";
    }

    const dashboardGoals = $("#dashboardGoals");

    if (dashboardGoals) {
        dashboardGoals.textContent =
            "尚未建立年度目標";
    }

    const recentJourneys = $("#recentJourneys");

    if (recentJourneys) {
        recentJourneys.textContent =
            "尚未建立登山紀錄";
    }
}

/* 新增登山紀錄入口 */

async function openNewJourney() {

    await navigateTo("journeys");

    const module =
        appState.loadedModules.get("journeys");

    if (
        appState.currentPage === "journeys" &&
        typeof module?.openCreateForm === "function"
    ) {
        module.openCreateForm();
    }
}

/* 全站事件監聽 */

function bindEvents() {

    document.addEventListener("click", event => {

        const button = event.target.closest(
            "button[data-page], button[data-action]"
        );

        if (!button) return;

        if (button.dataset.page) {

            navigateTo(button.dataset.page);

            return;
        }

        if (
            button.dataset.action === "new-journey"
        ) {
            openNewJourney();
        }
    });

    /* 通知中心 */

    $("#notificationButton")
        ?.addEventListener("click", () => {
            navigateTo("notifications");
        });

    /* 個人帳號 */

    $("#accountButton")
        ?.addEventListener("click", () => {
            navigateTo("settings");
        });

    /* 瀏覽器上一頁、下一頁及網址變更 */

    const restorePage = () => {

        const page =
            window.location.hash.slice(1) ||
            APP_CONFIG.defaultPage;

        if (page !== appState.currentPage) {
            navigateTo(page, {
                updateHistory: false
            });
        }
    };

    window.addEventListener(
        "popstate", restorePage
    );

    window.addEventListener(
        "hashchange", restorePage
    );
}

/* 網站初始化 */

async function initializeApp() {

    console.info(
        `${APP_CONFIG.name} V${APP_CONFIG.version}`
    );

    console.info(
        `網站風格：${APP_CONFIG.theme}`
    );


    /* STEP 06-3-D-4-4
       初始化登山路線資料庫 */

    try {

        const routesModule =
            await import('./routes.js');

        const routeStatus =
            await routesModule.initializeRoutes();

        console.info(
            '路線資料庫初始化完成',
            routeStatus
        );

    } catch (error) {

        console.warn(
            '路線資料庫初始化異常：',
            error
        );
    }

    bindEvents();

    const initialPage =

        window.location.hash.slice(1) ||
        APP_CONFIG.defaultPage;

    await navigateTo(initialPage, {
        updateHistory: false
    });

    console.info("山中旅人初始化完成");
}

/* 啟動網站 */

if (document.readyState === "loading") {

    document.addEventListener(
        "DOMContentLoaded",
        initializeApp,
        { once: true }
    );

} else {

    initializeApp();
}

/* 提供後續功能模組使用 */

export {
    APP_CONFIG,
    appState,
    navigateTo,
    formatDate,
    formatNumber,
    formatCurrency,
    escapeHTML
};
