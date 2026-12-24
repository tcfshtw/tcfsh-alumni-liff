/**
 * 檔案：js/admin/admin_labels.js
 * 說明：80×80mm 智慧熱感貼紙列印中心核心邏輯
 * 功能：雙軌驗權 (LIFF ID Token / 電腦端通行碼)、排桌資料載入、
 *       公司職銜智慧自適應縮字與兩行斷行、即時 1:1 預覽、雲端儲存與單張/批次列印。
 */

const LABEL_PASSCODE_STORAGE_KEY = 'tcfsh_label_passcode';
const DEFAULT_ORG_TITLE = '臺中一中校友總會';

// 螢幕預覽 280px 對應實體 80mm（約 302.36px @ 96dpi），縮放比例約 0.926
const PREVIEW_PT_SCALE = 0.92;

// 常見中文職稱關鍵字（用於長文字智慧兩行斷行）
const SMART_TITLE_KEYWORDS = [
  '常務監事', '常務理事', '榮譽理事長', '副理事長', '理事長',
  '副總經理', '執行長', '策略長', '總幹事', '副總幹事',
  '秘書長', '副校長', '副院長', '副主任', '副局長', '副處長',
  '董事長', '總經理', '總監', '局長', '處長', '校長', '院長',
  '主任', '教授', '醫師', '律師', '會計師', '建築師',
  '經理', '協理', '社長', '會長', '顧問', '代表', '特助',
  '合夥人', '創辦人', '負責人', '主委', '委員'
];

const labelState = {
  idToken: '',
  adminPasscode: '',
  events: [],
  currentEventId: '',
  items: [],
  settings: {
    fontStyle: 'serif', // 'serif' | 'sans'
    defaultOrgTitle: DEFAULT_ORG_TITLE
  },
  dirty: false
};

// 安全 HTML 跳脫（防 XSS）
function escapeLabelHtml(str) {
  return String(str == null ? '' : str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

// 統一 API 呼叫（自動附帶有效身分憑證，不暴露內部錯誤細節）
async function callLabelApi(payload) {
  const body = Object.assign({}, payload);
  if (labelState.idToken) body.idToken = labelState.idToken;
  if (labelState.adminPasscode) body.adminPasscode = labelState.adminPasscode;

  const res = await fetch(GAS_API_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify(body)
  });

  if (!res.ok) {
    throw new Error('連線伺服器失敗，請稍後再試');
  }
  const data = await res.json();
  if (!data || data.status !== 'success') {
    throw new Error((data && data.message) ? data.message : '作業失敗，請稍後再試');
  }
  return data;
}

// 啟動初始化：優先嘗試 LIFF 驗權，否則切換電腦端通行碼驗證
window.addEventListener('DOMContentLoaded', async () => {
  const checkingBox = document.getElementById('authCheckingBox');
  const passcodeBox = document.getElementById('passcodeLoginBox');

  try {
    if (typeof liff !== 'undefined' && typeof MY_LIFF_ID !== 'undefined' && MY_LIFF_ID) {
      await liff.init({ liffId: MY_LIFF_ID });
      if (liff.isLoggedIn()) {
        const token = liff.getIDToken();
        if (token) {
          labelState.idToken = token;
          await enterLabelStudio();
          return;
        }
      }
    }
  } catch (e) {
    // 電腦瀏覽器非 LIFF 環境屬正常現象，改走通行碼流程
  }

  // 檢查同分頁 sessionStorage 是否已有驗證過的通行碼
  const savedPasscode = sessionStorage.getItem(LABEL_PASSCODE_STORAGE_KEY);
  if (savedPasscode) {
    try {
      labelState.adminPasscode = savedPasscode;
      await callLabelApi({ action: 'verifyAdminPasscode' });
      await enterLabelStudio();
      return;
    } catch (e) {
      sessionStorage.removeItem(LABEL_PASSCODE_STORAGE_KEY);
      labelState.adminPasscode = '';
    }
  }

  if (checkingBox) checkingBox.classList.add('hidden');
  if (passcodeBox) passcodeBox.classList.remove('hidden');
  const input = document.getElementById('labelPasscodeInput');
  if (input) input.focus();
});

// 電腦端提交管理員通行碼
async function submitLabelPasscode() {
  const input = document.getElementById('labelPasscodeInput');
  const errEl = document.getElementById('passcodeErrorMsg');
  const btn = document.getElementById('passcodeSubmitBtn');
  const code = input ? input.value.trim() : '';

  if (!code) {
    if (errEl) {
      errEl.textContent = '請輸入管理員通行碼';
      errEl.classList.remove('hidden');
    }
    return;
  }

  if (errEl) errEl.classList.add('hidden');
  if (btn) {
    btn.disabled = true;
    btn.textContent = '驗證中…';
  }

  try {
    labelState.adminPasscode = code;
    await callLabelApi({ action: 'verifyAdminPasscode' });
    sessionStorage.setItem(LABEL_PASSCODE_STORAGE_KEY, code);
    await enterLabelStudio();
  } catch (err) {
    labelState.adminPasscode = '';
    if (errEl) {
      errEl.textContent = err.message || '通行碼驗證失敗，請重新確認';
      errEl.classList.remove('hidden');
    }
  } finally {
    if (btn) {
      btn.disabled = false;
      btn.textContent = '驗證並進入列印中心';
    }
  }
}

// 驗證通過後進入工作台並載入活動清單
async function enterLabelStudio() {
  const gate = document.getElementById('labelAuthGate');
  const main = document.getElementById('labelStudioMain');
  if (gate) gate.classList.add('hidden');
  if (main) main.classList.remove('hidden');

  await loadLabelEvents();

  // 若網址帶有 ?eventId=... 自動切換並載入
  const params = new URLSearchParams(window.location.search);
  const urlEventId = params.get('eventId');
  if (urlEventId) {
    const sel = document.getElementById('labelEventSelect');
    if (sel && Array.from(sel.options).some(opt => opt.value === urlEventId)) {
      sel.value = urlEventId;
      await onLabelEventChange();
    }
  }
}

// 取得可列印貼紙的活動清單
async function loadLabelEvents() {
  const sel = document.getElementById('labelEventSelect');
  const statusEl = document.getElementById('labelCloudStatus');
  if (statusEl) statusEl.textContent = '正在載入活動清單…';

  try {
    const data = await callLabelApi({ action: 'getEventsForLabelPrint' });
    labelState.events = Array.isArray(data.events) ? data.events : [];

    if (sel) {
      sel.innerHTML = '<option value="">— 請選擇已排桌活動 —</option>' +
        labelState.events.map(ev => {
          const id = escapeLabelHtml(ev.id || ev.eventId || '');
          const dateStr = ev.date ? ` (${escapeLabelHtml(ev.date)})` : '';
          const title = escapeLabelHtml(ev.title || ev.name || id);
          return `<option value="${id}">${title}${dateStr}</option>`;
        }).join('');
    }
    if (statusEl) {
      statusEl.textContent = labelState.events.length > 0
        ? `已載入 ${labelState.events.length} 場活動，請選擇欲列印的場次`
        : '目前尚無可列印貼紙的活動';
    }
  } catch (err) {
    if (statusEl) statusEl.textContent = '載入活動清單失敗，請重新整理頁面';
    alert(err.message || '載入活動清單失敗');
  }
}

// 標準化單筆貼紙資料（相容各種後端欄位命名）
function normalizeLabelItem(raw, idx) {
  const orgTitle = (raw.orgTitle !== undefined ? raw.orgTitle
    : (raw.orgName !== undefined ? raw.orgName : labelState.settings.defaultOrgTitle));

  let roleTitle = String(raw.roleTitle !== undefined ? raw.roleTitle
    : (raw.assocTitle !== undefined ? raw.assocTitle : (raw.role || ''))).trim();
  if (roleTitle === '一般會員(校友)' || roleTitle === '一般會員') {
    roleTitle = '';
  }

  let cohort = String(raw.cohort || '').trim();
  if (cohort === '**' || cohort === '非校友' || cohort === '未知') {
    cohort = '';
  } else if (cohort && /^\d+$/.test(cohort)) {
    cohort = `${cohort}屆`;
  }

  const company = String(raw.company !== undefined ? raw.company
    : (raw.companyTitle !== undefined ? raw.companyTitle : '')).trim();

  const tableName = String(raw.tableName !== undefined ? raw.tableName
    : (raw.tableLabel !== undefined ? raw.tableLabel : (raw.table || ''))).trim();

  return {
    key: String(raw.key || raw.id || `item_${Date.now()}_${idx}`),
    orgTitle: String(orgTitle == null ? '' : orgTitle).trim(),
    roleTitle: roleTitle,
    name: String(raw.name || '').trim(),
    cohort: cohort,
    company: company,
    tableName: tableName,
    seatHint: String(raw.seatLabel || raw.seatHint || '').trim(),
    isCustom: Boolean(raw.isCustom),
    selected: raw.selected !== false
  };
}

// 切換活動並載入排桌與雲端微調資料
async function onLabelEventChange(forceIgnoreOverrides) {
  const sel = document.getElementById('labelEventSelect');
  const eventId = sel ? sel.value : '';
  const container = document.getElementById('labelCardsContainer');
  const statusEl = document.getElementById('labelCloudStatus');

  labelState.currentEventId = eventId;
  labelState.dirty = false;

  if (!eventId) {
    labelState.items = [];
    updateTableFilterOptions();
    renderLabelCards();
    if (statusEl) statusEl.textContent = '尚未選擇活動';
    return;
  }

  if (container) {
    container.innerHTML = '<div class="col-span-full bg-white rounded-2xl border border-slate-200 p-10 text-center text-blue-600 font-medium">正在載入排桌名單與會員服務單位資料…</div>';
  }

  try {
    const data = await callLabelApi({
      action: 'getEventLabelData',
      eventId: eventId,
      ignoreOverrides: Boolean(forceIgnoreOverrides)
    });

    const rawList = Array.isArray(data.items) ? data.items
      : (Array.isArray(data.labels) ? data.labels : []);

    if (data.settings && typeof data.settings === 'object') {
      if (data.settings.fontStyle === 'sans' || data.settings.fontStyle === 'serif') {
        labelState.settings.fontStyle = data.settings.fontStyle;
      }
      if (data.settings.defaultOrgTitle) {
        labelState.settings.defaultOrgTitle = String(data.settings.defaultOrgTitle);
      }
    }

    const fontSel = document.getElementById('labelFontSelect');
    if (fontSel) fontSel.value = labelState.settings.fontStyle;

    labelState.items = rawList.map((r, i) => normalizeLabelItem(r, i));
    updateTableFilterOptions();
    renderLabelCards();

    if (statusEl) {
      const updatedText = data.updatedAt ? `｜雲端最後儲存：${data.updatedAt}` : '｜尚未儲存雲端微調';
      statusEl.textContent = `共 ${labelState.items.length} 張貼紙${updatedText}`;
    }
  } catch (err) {
    if (container) {
      container.innerHTML = '<div class="col-span-full bg-red-50 rounded-2xl border border-red-200 p-8 text-center text-red-700">載入名單失敗，請稍後再試</div>';
    }
    alert(err.message || '載入活動貼紙資料失敗');
  }
}

// 重新從排桌同步（會詢問確認避免覆蓋未存修改）
async function reloadFromSeating() {
  if (!labelState.currentEventId) return;
  if (!confirm('將重新讀取目前排桌與會員資料庫，確定要重新載入嗎？')) return;
  await onLabelEventChange(false);
}

// 更新桌次下拉篩選器
function updateTableFilterOptions() {
  const filter = document.getElementById('labelTableFilter');
  if (!filter) return;
  const prev = filter.value || 'ALL';
  const tables = [];
  labelState.items.forEach(item => {
    const t = item.tableName || '未排桌';
    if (!tables.includes(t)) tables.push(t);
  });

  filter.innerHTML = '<option value="ALL">全部桌次 (' + labelState.items.length + ')</option>' +
    tables.map(t => `<option value="${escapeLabelHtml(t)}">${escapeLabelHtml(t)}</option>`).join('');

  if (prev !== 'ALL' && tables.includes(prev)) {
    filter.value = prev;
  } else {
    filter.value = 'ALL';
  }
}

// 取得目前篩選後可見的貼紙清單
function getFilteredItems() {
  const tableVal = (document.getElementById('labelTableFilter') || {}).value || 'ALL';
  const kw = ((document.getElementById('labelSearchInput') || {}).value || '').trim().toLowerCase();

  return labelState.items.filter(item => {
    const itemTable = item.tableName || '未排桌';
    if (tableVal !== 'ALL' && itemTable !== tableVal) return false;
    if (!kw) return true;
    const hay = `${item.orgTitle} ${item.roleTitle} ${item.name} ${item.cohort} ${item.company} ${item.tableName}`.toLowerCase();
    return hay.includes(kw);
  });
}

// 計算文字視覺長度（中文/全形計 1，英數/半形計 0.55）
function getVisualCharLength(str) {
  let len = 0;
  for (const ch of String(str || '')) {
    len += /[\u0000-\u00ff]/.test(ch) ? 0.55 : 1;
  }
  return len;
}

// 姓名自適應字級（基準 56pt）
function computeNameFontPt(name) {
  const len = getVisualCharLength((name || '').trim());
  if (len <= 3.1) return 56;
  if (len <= 4.1) return 44;
  if (len <= 5.2) return 34;
  return 28;
}

// 總會職稱自適應字級（基準 28pt）
function computeRoleFontPt(roleTitle) {
  const len = getVisualCharLength((roleTitle || '').trim());
  if (len <= 7) return 28;
  if (len <= 9) return 23;
  return 19;
}

// 個人公司及職銜智慧排版（基準 20pt：短字串單行，長字串優先依「/」或職稱關鍵字自動換兩行並縮字）
function computeCompanyLayout(rawText) {
  const text = String(rawText || '').trim();
  if (!text) return { lines: [], fontPt: 20 };

  // 1. 使用者手動以「/」或換行斷行
  if (text.includes('/') || text.includes('\n')) {
    const parts = text.split(/[\/\n]+/).map(s => s.trim()).filter(Boolean).slice(0, 2);
    const maxLen = Math.max(...parts.map(getVisualCharLength));
    let fontPt = 20;
    if (maxLen > 14) fontPt = 13;
    else if (maxLen > 12) fontPt = 15;
    else if (maxLen > 10.5) fontPt = 17;
    else if (maxLen > 9.5) fontPt = 18.5;
    return { lines: parts, fontPt };
  }

  // 2. 單行即可清楚容納（80mm 寬度下 20pt 約可容納 10 個全形字）
  const totalLen = getVisualCharLength(text);
  if (totalLen <= 10.2) {
    return { lines: [text], fontPt: 20 };
  }
  if (totalLen <= 12.2) {
    return { lines: [text], fontPt: 17 };
  }

  // 3. 超過 12.2 字：自動尋找最佳兩行斷點（優先空格，其次常見職稱關鍵字，最後中位切分）
  let line1 = '';
  let line2 = '';

  const spaceIdx = text.indexOf(' ');
  if (spaceIdx > 1 && spaceIdx < text.length - 1) {
    line1 = text.slice(0, spaceIdx).trim();
    line2 = text.slice(spaceIdx + 1).trim();
  } else {
    let splitIdx = -1;
    for (const kw of SMART_TITLE_KEYWORDS) {
      const idx = text.lastIndexOf(kw);
      if (idx >= 2 && idx <= text.length - kw.length) {
        splitIdx = idx;
        break;
      }
    }
    if (splitIdx > 0) {
      line1 = text.slice(0, splitIdx).trim();
      line2 = text.slice(splitIdx).trim();
    } else {
      const mid = Math.ceil(text.length * 0.55);
      line1 = text.slice(0, mid).trim();
      line2 = text.slice(mid).trim();
    }
  }

  const lines = [line1, line2].filter(Boolean);
  const maxLen = Math.max(...lines.map(getVisualCharLength));
  let fontPt = 19;
  if (maxLen > 15) fontPt = 12;
  else if (maxLen > 13) fontPt = 14;
  else if (maxLen > 11) fontPt = 16;
  else if (maxLen > 9.8) fontPt = 18;

  return { lines, fontPt };
}

// 產生單張貼紙內部 HTML（isPrintMode=true 用實際 pt；false 用螢幕預覽比例 pt）
function buildStickerInnerHtml(item, isPrintMode) {
  const scale = isPrintMode ? 1 : PREVIEW_PT_SCALE;
  const lineClass = isPrintMode ? 'thermal-line' : 'sticker-line';
  const companyClass = isPrintMode ? 'thermal-line thermal-line-company' : 'sticker-line sticker-line-company';

  const pt = (val) => `${(val * scale).toFixed(1)}pt`;
  const blocks = [];

  // 1. 臺中一中校友總會 (20pt)
  if (item.orgTitle) {
    blocks.push(`<div class="${lineClass}" style="font-size:${pt(20)}; margin-bottom:${isPrintMode ? '1.2mm' : '3px'};">${escapeLabelHtml(item.orgTitle)}</div>`);
  }

  // 2. 總會職稱 (28pt，過長自動微縮)
  if (item.roleTitle) {
    const rolePt = computeRoleFontPt(item.roleTitle);
    blocks.push(`<div class="${lineClass}" style="font-size:${pt(rolePt)}; margin-bottom:${isPrintMode ? '1.2mm' : '3px'};">${escapeLabelHtml(item.roleTitle)}</div>`);
  }

  // 3. 姓名 (56pt，4字以上自動縮放)
  if (item.name) {
    const namePt = computeNameFontPt(item.name);
    blocks.push(`<div class="${lineClass}" style="font-size:${pt(namePt)}; font-weight:700; line-height:1.08; margin:${isPrintMode ? '0.8mm 0 1.4mm' : '2px 0 4px'};">${escapeLabelHtml(item.name)}</div>`);
  }

  // 4. 屆數 (28pt)
  if (item.cohort) {
    blocks.push(`<div class="${lineClass}" style="font-size:${pt(28)}; margin-bottom:${isPrintMode ? '1.2mm' : '3px'};">${escapeLabelHtml(item.cohort)}</div>`);
  }

  // 5. 個人公司及職銜 (20pt，智慧自適應縮字與兩行排版)
  if (item.company) {
    const layout = computeCompanyLayout(item.company);
    const htmlLines = layout.lines.map(escapeLabelHtml).join('<br>');
    blocks.push(`<div class="${companyClass}" style="font-size:${pt(layout.fontPt)}; margin-bottom:${isPrintMode ? '1.4mm' : '4px'};">${htmlLines}</div>`);
  }

  // 6. 桌次 (22pt)
  if (item.tableName) {
    blocks.push(`<div class="${lineClass}" style="font-size:${pt(22)};">${escapeLabelHtml(item.tableName)}</div>`);
  }

  if (blocks.length === 0) {
    return '<div class="text-xs text-slate-400">（空白貼紙）</div>';
  }
  return blocks.join('');
}

// 渲染所有貼紙編輯卡片
function renderLabelCards() {
  const container = document.getElementById('labelCardsContainer');
  if (!container) return;

  updateSelectedCountBadge();
  const visibleItems = getFilteredItems();

  if (labelState.items.length === 0) {
    container.innerHTML = '<div class="col-span-full bg-white rounded-2xl border border-slate-200 p-10 text-center text-slate-400">此活動目前尚無貼紙名單，可點選「＋ 新增臨時貴賓貼紙」手動建立</div>';
    return;
  }

  if (visibleItems.length === 0) {
    container.innerHTML = '<div class="col-span-full bg-white rounded-2xl border border-slate-200 p-8 text-center text-slate-400">查無符合篩選條件的貼紙</div>';
    return;
  }

  const fontClass = labelState.settings.fontStyle === 'sans' ? 'sticker-font-sans' : 'sticker-font-serif';

  container.innerHTML = visibleItems.map(item => {
    const safeKey = escapeLabelHtml(item.key);
    const seatBadge = item.seatHint
      ? `<span class="text-xs bg-slate-100 text-slate-600 px-2 py-0.5 rounded-full">${escapeLabelHtml(item.seatHint)}</span>`
      : (item.isCustom ? '<span class="text-xs bg-amber-100 text-amber-800 px-2 py-0.5 rounded-full">臨時新增</span>' : '');

    return `
      <article class="bg-white rounded-2xl shadow-sm border ${item.selected ? 'border-blue-400 ring-1 ring-blue-100' : 'border-slate-200'} p-4 flex flex-col sm:flex-row gap-4 items-center sm:items-stretch">
        <!-- 左側：即時 80×80mm 等比例預覽 -->
        <div class="flex flex-col items-center gap-2 shrink-0">
          <div id="preview_${safeKey}" class="sticker-preview-box ${fontClass}">
            ${buildStickerInnerHtml(item, false)}
          </div>
          <div class="flex items-center gap-2 w-full justify-between px-1">
            <label class="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-700 cursor-pointer">
              <input type="checkbox" ${item.selected ? 'checked' : ''}
                onchange="toggleItemSelection('${safeKey}', this.checked)"
                class="w-4 h-4 accent-blue-700 rounded" />
              納入批次列印
            </label>
            <button onclick="printSingleLabel('${safeKey}')"
              class="px-2.5 py-1 text-xs bg-blue-50 hover:bg-blue-100 text-blue-700 font-bold rounded-lg transition">
              🖨️ 單張列印
            </button>
          </div>
        </div>

        <!-- 右側：6 行文字即時編輯表單 -->
        <div class="flex-1 w-full space-y-2">
          <div class="flex items-center justify-between gap-2 pb-1 border-b border-slate-100">
            <div class="flex items-center gap-2 flex-wrap">
              <span class="font-bold text-slate-800 text-sm">${escapeLabelHtml(item.name || '未命名貴賓')}</span>
              ${seatBadge}
            </div>
            ${item.isCustom ? `<button onclick="removeCustomLabel('${safeKey}')" class="text-xs text-red-500 hover:text-red-700 font-medium">刪除</button>` : ''}
          </div>

          <div class="grid grid-cols-2 gap-2">
            <div>
              <label class="block text-[11px] text-slate-500 mb-0.5">1. 抬頭 (20pt)</label>
              <input type="text" value="${escapeLabelHtml(item.orgTitle)}"
                oninput="updateItemField('${safeKey}', 'orgTitle', this.value)"
                class="w-full px-2.5 py-1.5 text-sm border border-slate-300 rounded-lg focus:ring-1 focus:ring-blue-500 focus:outline-none" />
            </div>
            <div>
              <label class="block text-[11px] text-slate-500 mb-0.5">2. 總會職稱 (28pt)</label>
              <input type="text" value="${escapeLabelHtml(item.roleTitle)}" placeholder="留空則自動隱藏"
                oninput="updateItemField('${safeKey}', 'roleTitle', this.value)"
                class="w-full px-2.5 py-1.5 text-sm border border-slate-300 rounded-lg focus:ring-1 focus:ring-blue-500 focus:outline-none" />
            </div>
          </div>

          <div class="grid grid-cols-2 gap-2">
            <div>
              <label class="block text-[11px] text-slate-500 mb-0.5">3. 姓名 (56pt 自適應)</label>
              <input type="text" value="${escapeLabelHtml(item.name)}"
                oninput="updateItemField('${safeKey}', 'name', this.value)"
                class="w-full px-2.5 py-1.5 text-sm font-bold border border-slate-300 rounded-lg focus:ring-1 focus:ring-blue-500 focus:outline-none" />
            </div>
            <div>
              <label class="block text-[11px] text-slate-500 mb-0.5">4. 屆數 (28pt)</label>
              <input type="text" value="${escapeLabelHtml(item.cohort)}" placeholder="如 48屆，留空隱藏"
                oninput="updateItemField('${safeKey}', 'cohort', this.value)"
                class="w-full px-2.5 py-1.5 text-sm border border-slate-300 rounded-lg focus:ring-1 focus:ring-blue-500 focus:outline-none" />
            </div>
          </div>

          <div>
            <label class="block text-[11px] text-slate-500 mb-0.5">5. 個人公司及職銜 (20pt 智慧縮字/兩行，輸入 / 可強制換行)</label>
            <input type="text" value="${escapeLabelHtml(item.company)}" placeholder="例：臺中市政府都發局/局長（留空隱藏）"
              oninput="updateItemField('${safeKey}', 'company', this.value)"
              class="w-full px-2.5 py-1.5 text-sm border border-slate-300 rounded-lg focus:ring-1 focus:ring-blue-500 focus:outline-none" />
          </div>

          <div>
            <label class="block text-[11px] text-slate-500 mb-0.5">6. 桌次 (22pt)</label>
            <input type="text" value="${escapeLabelHtml(item.tableName)}" placeholder="例：主桌、第3桌（留空隱藏）"
              oninput="updateItemField('${safeKey}', 'tableName', this.value)"
              class="w-full px-2.5 py-1.5 text-sm border border-slate-300 rounded-lg focus:ring-1 focus:ring-blue-500 focus:outline-none" />
          </div>
        </div>
      </article>
    `;
  }).join('');
}

// 即時更新單筆欄位並局部重繪預覽框（打字不失焦）
function updateItemField(key, field, value) {
  const item = labelState.items.find(i => i.key === key);
  if (!item) return;
  item[field] = value;
  labelState.dirty = true;

  const previewEl = document.getElementById(`preview_${key}`);
  if (previewEl) {
    previewEl.innerHTML = buildStickerInnerHtml(item, false);
  }
}

// 切換單張勾選狀態
function toggleItemSelection(key, checked) {
  const item = labelState.items.find(i => i.key === key);
  if (!item) return;
  item.selected = Boolean(checked);
  updateSelectedCountBadge();
}

// 全選 / 取消全選目前篩選出的清單
function toggleSelectVisible(checked) {
  const visibleKeys = new Set(getFilteredItems().map(i => i.key));
  labelState.items.forEach(item => {
    if (visibleKeys.has(item.key)) item.selected = Boolean(checked);
  });
  renderLabelCards();
}

// 更新已勾選張數徽章
function updateSelectedCountBadge() {
  const badge = document.getElementById('selectedCountBadge');
  if (!badge) return;
  const count = labelState.items.filter(i => i.selected).length;
  badge.textContent = String(count);
}

// 切換全域字體（標楷體 / 微軟正黑體）
function onGlobalFontChange() {
  const sel = document.getElementById('labelFontSelect');
  labelState.settings.fontStyle = (sel && sel.value === 'sans') ? 'sans' : 'serif';
  labelState.dirty = true;
  renderLabelCards();
}

// 新增現場臨時貴賓貼紙
function addCustomWalkinLabel() {
  if (!labelState.currentEventId) {
    alert('請先從上方選擇一場活動');
    return;
  }
  const newItem = {
    key: `custom_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
    orgTitle: labelState.settings.defaultOrgTitle || DEFAULT_ORG_TITLE,
    roleTitle: '貴賓',
    name: '',
    cohort: '',
    company: '',
    tableName: '',
    seatHint: '',
    isCustom: true,
    selected: true
  };
  labelState.items.unshift(newItem);
  labelState.dirty = true;
  updateTableFilterOptions();
  renderLabelCards();
}

// 刪除自訂臨時貼紙
function removeCustomLabel(key) {
  labelState.items = labelState.items.filter(i => i.key !== key);
  labelState.dirty = true;
  updateTableFilterOptions();
  renderLabelCards();
}

// 儲存目前所有微調內容至雲端試算表（平板編輯 ➔ 電腦直接印）
async function saveLabelsToCloud() {
  if (!labelState.currentEventId) {
    alert('請先選擇活動');
    return;
  }
  const btn = document.getElementById('saveCloudBtn');
  const statusEl = document.getElementById('labelCloudStatus');
  if (btn) {
    btn.disabled = true;
    btn.textContent = '儲存中…';
  }

  try {
    const data = await callLabelApi({
      action: 'saveEventLabelOverrides',
      eventId: labelState.currentEventId,
      items: labelState.items,
      labels: labelState.items,
      settings: labelState.settings
    });
    labelState.dirty = false;
    if (statusEl) {
      statusEl.textContent = `共 ${labelState.items.length} 張貼紙｜已儲存雲端 (${data.updatedAt || '剛剛'})`;
    }
    alert('已將貼紙微調設定儲存至雲端！電腦端重新整理即可直接列印。');
  } catch (err) {
    alert(err.message || '雲端儲存失敗，請稍後再試');
  } finally {
    if (btn) {
      btn.disabled = false;
      btn.textContent = '☁️ 儲存雲端微調';
    }
  }
}

// 執行列印（填入列印專用容器並呼叫瀏覽器列印）
function executeThermalPrint(targetItems) {
  if (!targetItems || targetItems.length === 0) {
    alert('請至少勾選 1 張貼紙再列印');
    return;
  }
  const printArea = document.getElementById('printSheetArea');
  if (!printArea) return;

  const fontClass = labelState.settings.fontStyle === 'sans' ? 'sticker-font-sans' : 'sticker-font-serif';

  printArea.innerHTML = targetItems.map(item => `
    <section class="thermal-sticker-page ${fontClass}">
      ${buildStickerInnerHtml(item, true)}
    </section>
  `).join('');

  window.print();
}

// 批次列印所有已勾選貼紙
function printSelectedLabels() {
  const selected = labelState.items.filter(i => i.selected);
  executeThermalPrint(selected);
}

// 單張快速列印
function printSingleLabel(key) {
  const target = labelState.items.find(i => i.key === key);
  if (!target) return;
  executeThermalPrint([target]);
}
