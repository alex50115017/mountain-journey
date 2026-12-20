import { renderAchievements } from "./achievements.js";
/* =========================================
   山中旅人 Mountain Journey
   我的登山足跡 V1.0
========================================= */

const STORAGE_KEY = "mj_journeys_v1";

let records = [];
let container = null;
let context = null;
let editingId = null;
let searchText = "";

const categories = [
    "百岳",
    "小百岳",
    "中級山",
    "郊山",
    "縱走",
    "其他"
];

/* 讀取紀錄 */

function loadRecords() {
    try {
        const data = JSON.parse(
            localStorage.getItem(STORAGE_KEY) || "[]"
        );

        if (!Array.isArray(data)) {
            throw new Error("Invalid data");
        }

        records = data;
        return true;

    } catch (error) {
        console.error(error);
        return false;
    }
}

/* 儲存紀錄 */

function saveRecords(nextRecords) {
    try {
        localStorage.setItem(
            STORAGE_KEY,
            JSON.stringify(nextRecords)
        );

        records = nextRecords;
        return true;

    } catch (error) {
        console.error(error);
        alert("儲存失敗，請確認瀏覽器儲存空間及權限。");
        return false;
    }
}

/* 安全文字 */

function esc(value) {
    return context.escapeHTML(value);
}

/* 日期 */

function today() {
    return new Intl.DateTimeFormat("en-CA", {
        timeZone: "Asia/Taipei",
        year: "numeric",
        month: "2-digit",
        day: "2-digit"
    }).format(new Date());
}

/* 統計 */

function getStats() {
    return records.reduce((result, item) => {
        result.count += 1;
        result.distance += Number(item.distance) || 0;
        result.elevation += Number(item.elevation) || 0;
        result.minutes += Number(item.minutes) || 0;
        return result;
    }, {
        count: 0,
        distance: 0,
        elevation: 0,
        minutes: 0
    });
}

/* 時間格式 */

function formatDuration(minutes) {
    const value = Number(minutes) || 0;
    const hours = Math.floor(value / 60);
    const mins = value % 60;

    return `${hours} 小時 ${mins} 分`;
}

/* 功能主畫面 */

function renderList() {

    const stats = getStats();

    container.innerHTML = `
        <div class="section-heading">
            <p>記錄屬於你的每一段山林旅程。</p>

            <button class="primary-button"
                    id="createJourney">
                ＋ 新增登山紀錄
            </button>
        </div>

        <div class="tabs">
                        <button class="tab-button" id="showAchievements">
                百岳成就
            </button>

            <button class="tab-button active">
                登山紀錄
            </button>

            <button class="tab-button" disabled>
                個人相簿（待建置）
            </button>
        </div>

        <div class="stats-grid"
             style="margin-bottom:20px">

            <article class="stat-card">
                <p>累計登山次數</p>
                <h3>${stats.count} 次</h3>
            </article>

            <article class="stat-card">
                <p>累計登山里程</p>
                <h3>${stats.distance.toFixed(1)} km</h3>
            </article>

            <article class="stat-card">
                <p>累計爬升高度</p>
                <h3>${Math.round(stats.elevation).toLocaleString()} m</h3>
            </article>

        </div>

        <article class="content-card">

            <div class="form-group">
                <label for="journeySearch">
                    搜尋登山紀錄
                </label>

                <input id="journeySearch"
                       type="search"
                       placeholder="輸入山名、行程名稱或分類"
                       value="${esc(searchText)}">
            </div>

            <div id="journeyList"></div>

        </article>

        <div id="journeyEditor"></div>
    `;

    container.querySelector("#createJourney")
        .addEventListener("click", openCreateForm);

    container.querySelector("#journeySearch")
        .addEventListener("input", event => {
            searchText = event.target.value;
            renderRecords();
        });
container.querySelector("#showAchievements")
    .addEventListener("click", () => {

        container.innerHTML = `
            <div class="section-heading">
                <h2>我的百岳成就</h2>

                <button class="secondary-button"
                        id="backToJourneys">
                    返回登山紀錄
                </button>
            </div>

            <div id="achievementContent"></div>
        `;

        container.querySelector("#backToJourneys")
            .addEventListener("click", renderList);

        renderAchievements(
            container.querySelector("#achievementContent")
        );
    });
    renderRecords();
}

/* 登山紀錄列表 */

function renderRecords() {

    const list = container.querySelector("#journeyList");

    const keyword = searchText.trim().toLowerCase();

    const filtered = records
        .filter(item => {
            return [
                item.name,
                item.peaks,
                item.category,
                item.date
            ].join(" ").toLowerCase().includes(keyword);
        })
        .sort((a, b) => b.date.localeCompare(a.date));

    if (!filtered.length) {
        list.innerHTML = `
            <div class="empty-state">
                ${keyword
                    ? "找不到符合條件的紀錄"
                    : "尚未建立登山紀錄"}
            </div>
        `;
        return;
    }

    list.innerHTML = filtered.map(item => `
        <article class="content-card">

            <div class="section-heading">

                <div>
                    <span class="status-tag">
                        ${esc(item.category)}
                    </span>

                    <h2 style="margin-top:10px">
                        ${esc(item.name)}
                    </h2>

                    <p>${esc(item.date)}</p>
                </div>

                <div class="form-actions">

                    <button class="secondary-button"
                            data-edit="${esc(item.id)}">
                        編輯
                    </button>

                    <button class="danger-button"
                            data-delete="${esc(item.id)}">
                        刪除
                    </button>

                </div>
            </div>

            <p>登頂山岳：${esc(item.peaks || "未填寫")}</p>

            <p>行程天數：${Number(item.days)} 天</p>

            <p>登山里程：${Number(item.distance)} km</p>

            <p>累計爬升：${Number(item.elevation)} m</p>

            <p>累計下降：${Number(item.descent)} m</p>

            <p>行程時間：${formatDuration(item.minutes)}</p>

            <p style="white-space:pre-wrap;overflow-wrap:anywhere">${esc(item.notes || "")}</p>

        </article>
    `).join("");

    list.querySelectorAll("[data-edit]")
        .forEach(button => {
            button.addEventListener("click", () => {
                openEditForm(button.dataset.edit);
            });
        });

    list.querySelectorAll("[data-delete]")
        .forEach(button => {
            button.addEventListener("click", () => {
                deleteRecord(button.dataset.delete);
            });
        });
}

/* 新增紀錄 */

export function openCreateForm() {
    editingId = null;
    renderForm();
}

/* 編輯紀錄 */

function openEditForm(id) {
    const record = records.find(item => item.id === id);

    if (!record) return;

    editingId = id;
    renderForm(record);
}

/* 紀錄表單 */

function renderForm(record = {}) {

    const editor = container.querySelector("#journeyEditor");

    const totalMinutes = Number(record.minutes) || 0;

    editor.innerHTML = `
        <article class="content-card">

            <h2>
                ${editingId ? "編輯登山紀錄" : "新增登山紀錄"}
            </h2>

            <form id="journeyForm">

                <div class="form-grid">

                    <div class="form-group">
                        <label>行程名稱 *</label>
                        <input name="name"
                               required
                               maxlength="100"
                               value="${esc(record.name)}"
                               placeholder="例如：奇萊南華">
                    </div>

                    <div class="form-group">
                        <label>出發日期 *</label>
                        <input name="date"
                               type="date"
                               required
                               value="${esc(record.date || today())}">
                    </div>

                    <div class="form-group">
                        <label>登山分類</label>

                        <select name="category">
                            ${categories.map(category => `
                                <option value="${category}"
                                    ${record.category === category ? "selected" : ""}>
                                    ${category}
                                </option>
                            `).join("")}
                        </select>
                    </div>

                    <div class="form-group">
                        <label>行程天數</label>
                        <input name="days"
                               type="number"
                               min="1"
                               max="365"
                               required
                               value="${record.days || 1}">
                    </div>

                    <div class="form-group">
                        <label>登頂山岳</label>
                        <input name="peaks"
                               maxlength="500"
                               value="${esc(record.peaks)}"
                               placeholder="例如：奇萊南峰、南華山">
                    </div>

                    <div class="form-group">
                        <label>登山里程（km）</label>
                        <input name="distance"
                               type="number"
                               min="0"
                               step="0.01"
                               value="${record.distance ?? 0}">
                    </div>

                    <div class="form-group">
                        <label>累計爬升（m）</label>
                        <input name="elevation"
                               type="number"
                               min="0"
                               step="1"
                               value="${record.elevation ?? 0}">
                    </div>

                    <div class="form-group">
                        <label>累計下降（m）</label>
                        <input name="descent"
                               type="number"
                               min="0"
                               step="1"
                               value="${record.descent ?? 0}">
                    </div>

                    <div class="form-group">
                        <label>行程時間（小時）</label>
                        <input name="hours"
                               type="number"
                               min="0"
                               max="8760"
                               value="${Math.floor(totalMinutes / 60)}">
                    </div>

                    <div class="form-group">
                        <label>行程時間（分鐘）</label>
                        <input name="minutes"
                               type="number"
                               min="0"
                               max="59"
                               value="${totalMinutes % 60}">
                    </div>

                </div>

                <div class="form-group">
                    <label>登山心得及備註</label>
                    <textarea name="notes"
                              maxlength="10000"
                              placeholder="記錄路況、身體狀況、心得及注意事項">${esc(record.notes)}</textarea>
                </div>

                <div class="form-actions">

                    <button class="primary-button"
                            type="submit">
                        儲存紀錄
                    </button>

                    <button class="secondary-button"
                            id="cancelJourney"
                            type="button">
                        取消
                    </button>

                </div>

            </form>
        </article>
    `;

    editor.querySelector("#journeyForm")
        .addEventListener("submit", handleSubmit);

    editor.querySelector("#cancelJourney")
        .addEventListener("click", () => {
            editingId = null;
            editor.innerHTML = "";
        });

    editor.scrollIntoView({
        behavior: "smooth",
        block: "start"
    });
}

/* 儲存表單 */

function handleSubmit(event) {

    event.preventDefault();

    const form = new FormData(event.target);

    const name = String(form.get("name") || "").trim();

    if (!name) {
        alert("請輸入行程名稱。");
        return;
    }

    const existing = records.find(
        item => item.id === editingId
    );

    const record = {
        ...existing,

        id: editingId || crypto.randomUUID(),

        name,

        date: String(form.get("date")),

        category: String(form.get("category")),

        peaks: String(form.get("peaks") || "").trim(),

        days: Number(form.get("days")) || 1,

        distance: Number(form.get("distance")) || 0,

        elevation: Number(form.get("elevation")) || 0,

        descent: Number(form.get("descent")) || 0,

        minutes:
            (Number(form.get("hours")) || 0) * 60 +
            (Number(form.get("minutes")) || 0),

        notes: String(form.get("notes") || "").trim(),

        createdAt:
            existing?.createdAt || new Date().toISOString(),

        updatedAt: new Date().toISOString()
    };

    const nextRecords = editingId
        ? records.map(item =>
            item.id === editingId ? record : item
        )
        : [...records, record];

    if (!saveRecords(nextRecords)) return;

    editingId = null;

    renderList();
}

/* 刪除紀錄 */

function deleteRecord(id) {

    const record = records.find(item => item.id === id);

    if (!record) return;

    if (!confirm(`確定刪除「${record.name}」？`)) {
        return;
    }

    const nextRecords = records.filter(
        item => item.id !== id
    );

    if (!saveRecords(nextRecords)) return;

    editingId = null;

    renderList();
}

/* 提供其他功能讀取紀錄 */

export function getJourneys() {
    return JSON.parse(
        JSON.stringify(records)
    );
}

/* 模組初始化 */

export function render(target, appContext) {

    container = target;
    context = appContext;
    editingId = null;

    if (!loadRecords()) {
        container.innerHTML = `
            <div class="empty-state">
                無法讀取登山紀錄。
                請勿清除瀏覽器資料，先檢查儲存內容。
            </div>
        `;
        return;
    }

    renderList();
}
