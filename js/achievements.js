
/* =========================================
   山中旅人 Mountain Journey
   百岳成就管理 V1.0
========================================= */

import {
    PEAKS,
    getPeakByName,
    validatePeaks
} from "./peaks.js";

const STORAGE_KEY = "mj_journeys_v1";

function escapeHTML(value) {
    return String(value ?? "").replace(
        /[&<>"']/g,
        char => ({
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#39;"
        })[char]
    );
}

/* 讀取登山紀錄 */

function readJourneys() {
    const records = JSON.parse(
        localStorage.getItem(STORAGE_KEY) || "[]"
    );

    if (!Array.isArray(records)) {
        throw new Error("Invalid journey records");
    }

    return records;
}

/* 建立百岳登頂紀錄 */

export function getCompletedPeaks() {

    const completed = new Map();

    for (const journey of readJourneys()) {

        const names = String(journey.peaks || "")
            .split(/[、，,；;\n／/]+/)
            .map(name => name.trim())
            .filter(Boolean);

        for (const name of names) {

            const peak = getPeakByName(name);

            if (!peak) continue;

            if (!completed.has(peak.id)) {
                completed.set(peak.id, []);
            }

            const visits = completed.get(peak.id);

            if (visits.some(
                visit => visit.id === journey.id
            )) continue;

            visits.push({
                id: journey.id,
                date: journey.date,
                name: journey.name
            });
        }
    }

    for (const visits of completed.values()) {
        visits.sort((a, b) =>
            String(a.date).localeCompare(
                String(b.date)
            )
        );
    }

    return completed;
}

/* 百岳完成率 */

export function getAchievementStats() {

    const completed = getCompletedPeaks();

    const total = PEAKS.length;

    return {
        total,
        completed: completed.size,
        remaining: total - completed.size,
        percentage: total
            ? completed.size / total * 100
            : 0
    };
}

/* 顯示百岳清單 */

export function renderAchievements(target) {

    let completed;
    let stats;

    const validation = validatePeaks();

    if (!validation.valid) {
        target.textContent =
            "百岳資料庫異常：" +
            validation.errors.join("、");
        return;
    }

    try {
        completed = getCompletedPeaks();
        stats = getAchievementStats();
    } catch (error) {
        console.error(error);
        target.textContent = "無法讀取登山紀錄";
        return;
    }

    target.innerHTML = `
        <div class="stats-grid"
             style="margin-bottom:20px">

            <article class="stat-card">
                <p>已完成百岳</p>
                <h3>${stats.completed} / ${stats.total}</h3>
            </article>

            <article class="stat-card">
                <p>尚未完成</p>
                <h3>${stats.remaining} 座</h3>
            </article>

            <article class="stat-card">
                <p>百岳完成率</p>
                <h3>${stats.percentage.toFixed(0)}%</h3>
            </article>

        </div>

        <article class="content-card">

            <h2>百岳成就進度</h2>

            <div style="
                height:10px;
                background:#dce8ef;
                border-radius:20px;
                overflow:hidden;
                margin:16px 0">

                <div style="
                    height:100%;
                    width:${stats.percentage}%;
                    background:#427c9b">
                </div>

            </div>

            <p>完成狀態依登山紀錄中的登頂山岳自動更新。</p>

        </article>

        <article class="content-card">

            <div class="form-grid">

                <div class="form-group">
                    <label>搜尋百岳</label>
                    <input id="peakSearch"
                           type="search"
                           placeholder="輸入山名或別名">
                </div>

                <div class="form-group">
                    <label>完成狀態</label>

                    <select id="peakStatus">
                        <option value="all">全部</option>
                        <option value="done">已完成</option>
                        <option value="todo">未完成</option>
                    </select>
                </div>

                <div class="form-group">
                    <label>山脈分類</label>

                    <select id="peakRange">
                        <option value="">全部山脈</option>
                        <option value="玉山山脈">玉山山脈</option>
                        <option value="雪山山脈">雪山山脈</option>
                        <option value="中央山脈">中央山脈</option>
                    </select>
                </div>

            </div>

            <p id="peakCount"></p>

            <div id="peakList"></div>

        </article>
    `;

    const search = target.querySelector("#peakSearch");
    const status = target.querySelector("#peakStatus");
    const range = target.querySelector("#peakRange");
    const list = target.querySelector("#peakList");
    const count = target.querySelector("#peakCount");

    function renderList() {

        const keyword = search.value
            .trim()
            .normalize("NFKC")
            .replace(/峯/g, "峰")
            .replace(/\s+/g, "");

        const filtered = PEAKS.filter(peak => {

            const done = completed.has(peak.id);

            const matchName = [
                peak.name,
                ...peak.aliases
            ].some(name =>
                name.includes(keyword)
            );

            const matchStatus =
                status.value === "all" ||
                (status.value === "done" && done) ||
                (status.value === "todo" && !done);

            const matchRange =
                !range.value ||
                peak.range === range.value;

            return matchName &&
                matchStatus &&
                matchRange;
        });

        count.textContent =
            `共 ${filtered.length} 座百岳`;

        if (!filtered.length) {
            list.innerHTML = `
                <div class="empty-state">
                    沒有符合條件的山岳
                </div>
            `;
            return;
        }

        list.innerHTML = filtered.map(peak => {

            const visits =
                completed.get(peak.id) || [];

            const done = visits.length > 0;

            return `
                <article style="
                    padding:16px 0;
                    border-bottom:1px solid #dce8ef">

                    <div style="
                        display:flex;
                        align-items:center;
                        justify-content:space-between;
                        gap:12px">

                        <div>
                            <h3>
                                ${String(peak.rank).padStart(3, "0")}
                                ｜${escapeHTML(peak.name)}
                            </h3>

                            <p>
                                ${peak.elevation.toLocaleString()} m
                                ｜${escapeHTML(peak.range)}
                            </p>
                        </div>

                        <span style="
                            color:${done ? "#43866b" : "#718895"};
                            font-weight:600;
                            white-space:nowrap">

                            ${done ? "✓ 已完成" : "未完成"}

                        </span>
                    </div>

                    ${done ? `
                        <p>
                            首次登頂：
                            ${escapeHTML(visits[0].date)}
                        </p>

                        <p>
                            累計登頂：${visits.length} 次
                        </p>
                    ` : ""}

                </article>
            `;

        }).join("");
    }

    search.addEventListener("input", renderList);
    status.addEventListener("change", renderList);
    range.addEventListener("change", renderList);

    renderList();
}
