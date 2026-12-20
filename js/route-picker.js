
/* =========================================
   山中旅人 Mountain Journey
   百岳搜尋與路線選取 V1.0
========================================= */

import { PEAKS } from './peaks.js';

import {
    restoreRoutes,
    importRouteFile,
    getRoutesForPeaks,
    searchRoutes,
    getRouteDefaults
} from './routes.js';

const norm = v => String(v ?? '')
    .normalize('NFKC')
    .replace(/峯/g, '峰')
    .replace(/\s+/g, '')
    .toLowerCase();

export function renderRoutePicker(
    target,
    {
        onSelect = () => {},
        onManual = () => {},
        initialPeaks = []
    } = {}
) {

    const selected = new Map(
        PEAKS.filter(
            p => initialPeaks.includes(p.name)
        ).map(p => [p.id, p.name])
    );

    const el = (tag, text, parent) => {

        const n = document.createElement(tag);

        if (text != null) {
            n.textContent = text;
        }

        if (parent) {
            parent.append(n);
        }

        return n;
    };

    const btn = (text, parent, fn) => {

        const n = el('button', text, parent);

        n.type = 'button';
        n.className = 'secondary-button';
        n.addEventListener('click', fn);

        return n;
    };

    target.replaceChildren();

    el('h2', '百岳與登山路線', target);

    const status = el('p', '', target);

    /* 私人路線資料庫匯入 */

    const file = el('input', null, target);

    file.type = 'file';
    file.accept = '.json,application/json';

    file.setAttribute(
        'aria-label',
        '匯入私人路線資料庫'
    );

    el(
        'p',
        '匯入 routes.json；資料僅儲存在目前瀏覽器，尚未核實的數值僅供參考。',
        target
    );

    /* 百岳搜尋 */

    const q = el('input', null, target);

    q.placeholder = '搜尋百岳名稱';

    q.setAttribute(
        'aria-label',
        '搜尋百岳'
    );

    const chips = el('div', null, target);
    const peaks = el('div', null, target);

    peaks.style.maxHeight = '240px';
    peaks.style.overflowY = 'auto';

    /* 路線搜尋 */

    const rq = el('input', null, target);

    rq.placeholder = '搜尋路線名稱（選填）';

    rq.setAttribute(
        'aria-label',
        '搜尋路線'
    );

    const results = el('div', null, target);

    btn(
        '清除選取與搜尋',
        target,
        () => {

            selected.clear();

            q.value = '';
            rq.value = '';

            refresh();
        }
    );

    btn(
        '不使用路線，手動新增紀錄',
        target,
        () => onManual([...selected.values()])
    );

    /* 更新搜尋結果 */

    function refresh() {

        chips.replaceChildren();
        peaks.replaceChildren();
        results.replaceChildren();

        el(
            'p',
            `已選取 ${selected.size} 座百岳`,
            chips
        );

        for (const [id, name] of selected) {

            btn(`${name} ×`, chips, () => {

                selected.delete(id);
                refresh();

            });
        }

        const filteredPeaks = PEAKS.filter(p =>

            [
                p.name,
                ...(p.aliases || [])
            ].some(n =>
                norm(n).includes(norm(q.value))
            )
        );

        for (const p of filteredPeaks) {

            const label = el(
                'label',
                null,
                peaks
            );

            label.style.display = 'block';

            const c = el(
                'input',
                null,
                label
            );

            c.type = 'checkbox';

            c.checked = selected.has(p.id);

            el(
                'span',
                ` ${p.name} ${p.elevation} m`,
                label
            );

            c.addEventListener('change', () => {

                if (c.checked) {

                    selected.set(p.id, p.name);

                } else {

                    selected.delete(p.id);

                }

                refresh();
            });
        }

        /* 搜尋符合山岳的路線 */

        const matches = selected.size

            ? getRoutesForPeaks(
                [...selected.values()]
            )

            : searchRoutes(rq.value);

        const filtered = matches.filter(r =>

            !rq.value ||

            norm([
                r.name,
                ...r.peaks
            ].join(' ')).includes(
                norm(rq.value)
            )
        );

        el(
            'h3',
            `符合路線：${filtered.length} 筆`,
            results
        );

        for (const r of filtered) {

            const card = el(
                'div',
                null,
                results
            );

            card.className = 'content-card';

            el('h4', r.name, card);

            el(
                'p',
                r.peaks.join('、') ||
                '山岳關聯待核對',
                card
            );

            const val = (v, u) =>

                v == null
                    ? '未提供'
                    : `${v} ${u}`;

            el(
                'p',
                `里程 ${val(r.distance, 'km')}｜` +
                `爬升 ${val(r.elevation, 'm')}｜` +
                `下降 ${val(r.descent, 'm')}`,
                card
            );

            const range = (a, b, u) =>

                a == null

                    ? '未提供'

                    : `${a}${
                        b != null && a !== b
                            ? '–' + b
                            : ''
                    } ${u}`;

            el(
                'p',
                `天數 ${
                    range(
                        r.daysMin,
                        r.daysMax,
                        '天'
                    )
                }｜參考時間 ${
                    range(
                        r.minHours,
                        r.maxHours,
                        '小時'
                    )
                }`,
                card
            );

            el(
                'p',
                '原始表格參考資料，路線及山岳關聯尚未核實。',
                card
            );

            btn(
                '使用此路線',
                card,
                () => onSelect({

                    ...getRouteDefaults(r.id),

                    selectedPeaks: [
                        ...selected.values()
                    ],

                    suggestedPeaks: [
                        ...r.peaks
                    ]
                })
            );
        }

        if (!filtered.length) {

            el(
                'p',
                '沒有符合路線，可調整搜尋或手動新增。',
                results
            );
        }
    }

    /* 匯入路線資料 */

    file.addEventListener(
        'change',
        async () => {

            try {

                if (!file.files[0]) return;

                const rows = await importRouteFile(
                    file.files[0]
                );

                status.textContent =
                    `已匯入 ${rows.length} 筆路線`;

                refresh();

            } catch (e) {

                status.textContent =
                    `匯入失敗：${e.message}`;

            } finally {

                file.value = '';
            }
        }
    );

    q.addEventListener('input', refresh);

    rq.addEventListener('input', refresh);

    /* 還原已匯入的路線 */

    try {

        status.textContent =
            `目前路線：${restoreRoutes().length} 筆`;

    } catch (e) {

        status.textContent =
            `讀取失敗：${e.message}`;
    }

    refresh();
}
