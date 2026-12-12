// 檔案：js/admin/admin_seating.js (桌次資料狀態、防重複排座、加位／攜伴、智慧下拉選單與名單讀取模組)
// 備註：原畫面渲染、儲存與 CSV／座位圖匯出已依 500 行原則拆分至 js/admin/admin_seating_ui.js

let currentSeatingEventId = "";
let currentSeatingEventTitle = "";
let seatingData = [];
let sortedSeatingMembers = [];
let isLoadingSeatingMembers = false;
let seatingLoadError = "";
let isSeatImeComposing = false;
let isSelectingSeatMember = false;
let activeDropdownContext = { tableId: '', seatIndex: -1, matches: [] };

function normalizeTableStructure(table) {
  if (!table.baseSeats) {
    table.baseSeats = table.type === 'normal' ? 10 : table.seats;
  }
  if (!Array.isArray(table.guests)) table.guests = new Array(table.seats).fill("");
  if (!Array.isArray(table.notes)) table.notes = new Array(table.seats).fill("");
  while (table.guests.length < table.seats) table.guests.push("");
  while (table.notes.length < table.seats) table.notes.push("");
  return table;
}

function parseGuestIdentity(rawStr) {
  const s = (rawStr || '').trim();
  if (!s) return { baseName: '', meta: '', isCompanion: false };
  const isCompanion = s.includes('(伉儷)') || s.includes('(家眷)') || s.includes('（伉儷）') || s.includes('（家眷）');
  const baseName = s.split(' (')[0].split('(')[0].split('（')[0].trim();
  const metaMatch = s.match(/[\(（]([^\)）]+)[\)）]/);
  const meta = metaMatch ? metaMatch[1].trim() : '';
  return { baseName, meta, isCompanion };
}

function checkDuplicateSeatGuest(tableId, seatIndex, candidateVal) {
  const cand = parseGuestIdentity(candidateVal);
  if (!cand.baseName || cand.isCompanion) return true;

  for (let t of seatingData) {
    if (!t || !Array.isArray(t.guests)) continue;
    for (let i = 0; i < t.guests.length; i++) {
      if (t.id === tableId && i === seatIndex) continue;
      const other = parseGuestIdentity(t.guests[i]);
      if (!other.baseName || other.isCompanion) continue;

      if (other.baseName === cand.baseName) {
        if (!cand.meta || !other.meta || cand.meta === other.meta) {
          alert(`⚠️ 重複排座防呆提醒：\n「${cand.baseName}」已安排在【${t.name} 第 ${i + 1} 席】！\n\n若為同名同姓的不同貴賓，請在括號內註明不同的屆數或單位（例如：${cand.baseName} (50屆) 或 ${cand.baseName} (單位名)），以防浪費座位。`);
          return false;
        }
      }
    }
  }
  return true;
}

function toggleSeatNote(tableId, seatIndex, tag) {
  const table = seatingData.find(t => t.id === tableId);
  if (!table) return;
  normalizeTableStructure(table);

  let current = (table.notes[seatIndex] || '').split('、').filter(Boolean);
  if (current.includes(tag)) {
    current = current.filter(x => x !== tag);
  } else {
    current.push(tag);
  }
  table.notes[seatIndex] = current.join('、');
  renderSeatingGrid();
}

function clearSeatGuest(tableId, seatIndex) {
  const table = seatingData.find(t => t.id === tableId);
  if (!table) return;
  normalizeTableStructure(table);
  table.guests[seatIndex] = "";
  table.notes[seatIndex] = "";
  hideSeatDropdown();
  renderSeatingGrid();
}

function addExtraSeat(tableId) {
  const table = seatingData.find(t => t.id === tableId);
  if (!table) return;
  normalizeTableStructure(table);

  const maxSeats = table.baseSeats + 2;
  if (table.seats >= maxSeats) {
    alert(`⚠️ 「${table.name}」已達加位上限（每桌最多額外加開 2 個座位）。`);
    return;
  }

  const filledCount = table.guests.filter(g => g && String(g).trim() !== '').length;
  if (filledCount < table.seats) {
    alert(`⚠️ 請先將「${table.name}」目前的 ${table.seats} 個座位皆填滿後，再點擊加開額外座位！\n（目前尚有 ${table.seats - filledCount} 個空位）`);
    return;
  }

  const extraNum = (table.seats - table.baseSeats) + 1;
  if (!confirm(`💡 加開座位確認（第 ${extraNum} / 2 個加位）：\n\n「${table.name}」標準席位已滿，確定要額外加開 1 個座位嗎？\n（適用於素食套餐、兒童座椅或特別加位）`)) {
    return;
  }

  table.seats += 1;
  table.guests.push("");
  table.notes.push("");
  renderSeatingGrid();
}

function getOrCreateSeatDropdown() {
  let dd = document.getElementById('customSeatDropdown');
  if (!dd) {
    dd = document.createElement('div');
    dd.id = 'customSeatDropdown';
    dd.className = 'fixed z-[90] hidden bg-white border border-[#C8A96E] rounded-2xl shadow-2xl max-h-64 overflow-y-auto divide-y divide-[#F0EAE0]';
    document.body.appendChild(dd);

    document.addEventListener('click', (e) => {
      if (!e.target.closest('#customSeatDropdown') && !e.target.closest('.seat-input-wrap')) {
        hideSeatDropdown();
      }
    });
  }
  return dd;
}

function hideSeatDropdown() {
  const dd = document.getElementById('customSeatDropdown');
  if (dd) dd.classList.add('hidden');
  activeDropdownContext = { tableId: '', seatIndex: -1, matches: [] };
}

function positionSeatDropdown(dd, anchorEl) {
  const rect = anchorEl.getBoundingClientRect();
  const spaceBelow = window.innerHeight - rect.bottom;
  const maxW = Math.min(Math.max(rect.width, 280), window.innerWidth - 20);
  const leftPos = Math.min(Math.max(10, rect.left), window.innerWidth - maxW - 10);

  dd.style.width = `${maxW}px`;
  dd.style.left = `${leftPos}px`;
  if (spaceBelow < 240 && rect.top > 260) {
    dd.style.top = 'auto';
    dd.style.bottom = `${window.innerHeight - rect.top + 6}px`;
  } else {
    dd.style.bottom = 'auto';
    dd.style.top = `${rect.bottom + 6}px`;
  }
}

async function showSeatDropdownForInput(inputEl, tableId, seatIndex, forceAll = false) {
  const dd = getOrCreateSeatDropdown();
  const rowEl = inputEl.closest('.seat-input-wrap') || inputEl;
  const keyword = forceAll ? '' : (inputEl.value || '').trim().toLowerCase();

  if (!forceAll && keyword.length === 0) {
    hideSeatDropdown();
    return;
  }

  if (sortedSeatingMembers.length === 0) {
    activeDropdownContext = { tableId: tableId, seatIndex: seatIndex, matches: [] };
    positionSeatDropdown(dd, rowEl);
    dd.innerHTML = `<div class="px-4 py-3.5 text-xs font-bold text-[#8C7E6A] text-center">⏳ 正在載入排序名單，請稍候...</div>`;
    dd.classList.remove('hidden');

    await fetchSortedSeatingMembers();

    if (sortedSeatingMembers.length === 0) {
      dd.innerHTML = `<div class="px-4 py-3.5 text-xs font-bold text-rose-600 text-center">${escapeHtml(seatingLoadError || '目前尚無可選會員名單，請先至後台匯入或建檔')}</div>`;
      return;
    }
  }

  let matches = sortedSeatingMembers;
  if (keyword) {
    matches = sortedSeatingMembers.filter(m =>
      m.display.toLowerCase().includes(keyword) ||
      m.role.toLowerCase().includes(keyword)
    );
  }

  if (matches.length === 0) {
    if (forceAll) {
      positionSeatDropdown(dd, rowEl);
      dd.innerHTML = `<div class="px-4 py-3 text-xs text-[#8C7E6A] text-center">目前無可選名單</div>`;
      dd.classList.remove('hidden');
    } else {
      hideSeatDropdown();
    }
    return;
  }

  const sliced = matches.slice(0, 60);
  activeDropdownContext = { tableId: tableId, seatIndex: seatIndex, matches: sliced };
  positionSeatDropdown(dd, rowEl);

  const getRoleBadge = (role) => {
    const cleanRole = role === '名譽理事長' ? '榮譽理事長' : role;
    if (!cleanRole || cleanRole === '一般會員(校友)') {
      return `<span class="shrink-0 text-[10px] font-bold px-2 py-0.5 rounded-full bg-gray-100 text-gray-500">貴賓</span>`;
    }
    if (cleanRole.includes('理事長') || cleanRole === '校長' || cleanRole === '會長') {
      return `<span class="shrink-0 text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-100 text-amber-900 border border-amber-200">${escapeHtml(cleanRole)}</span>`;
    }
    if (cleanRole.includes('理事') || cleanRole.includes('監事')) {
      return `<span class="shrink-0 text-[10px] font-bold px-2 py-0.5 rounded-full bg-purple-100 text-purple-800">${escapeHtml(cleanRole)}</span>`;
    }
    return `<span class="shrink-0 text-[10px] font-bold px-2 py-0.5 rounded-full bg-blue-50 text-blue-700">${escapeHtml(cleanRole)}</span>`;
  };

  dd.innerHTML = sliced.map((m, idx) => `
    <div onclick="event.stopPropagation(); selectSeatMemberByIdx(${idx})" class="px-3.5 py-3 hover:bg-[#FAF8F5] active:bg-[#EFE9DF] cursor-pointer flex items-center justify-between gap-2 select-none">
      <span class="text-sm font-bold text-[#1B2A4A] truncate">${escapeHtml(m.display)}</span>
      ${getRoleBadge(m.role)}
    </div>
  `).join('') + (matches.length > 60 ? `<div class="px-3 py-2 text-[11px] text-center text-gray-400">尚有 ${matches.length - 60} 筆，請輸入關鍵字縮小範圍</div>` : '');

  dd.classList.remove('hidden');
}

function selectSeatMemberByIdx(idx) {
  if (isSelectingSeatMember) return;
  const { tableId, seatIndex, matches } = activeDropdownContext;
  const chosen = matches[idx];
  if (!tableId || seatIndex < 0 || !chosen) return;

  isSelectingSeatMember = true;
  isSeatImeComposing = false;
  try {
    if (!checkDuplicateSeatGuest(tableId, seatIndex, chosen.display)) {
      hideSeatDropdown();
      return;
    }
    updateGuestName(tableId, seatIndex, chosen.display);
    hideSeatDropdown();
    renderSeatingGrid();
  } finally {
    setTimeout(() => { isSelectingSeatMember = false; }, 220);
  }
}

function handleSeatInput(inputEl, tableId, seatIndex) {
  if (isSelectingSeatMember) return;
  updateGuestName(tableId, seatIndex, inputEl.value);
  if (isSeatImeComposing) return;
  showSeatDropdownForInput(inputEl, tableId, seatIndex, false);
}

function handleSeatBlur(inputEl, tableId, seatIndex) {
  setTimeout(() => {
    if (isSelectingSeatMember) return;
    const t = seatingData.find(item => item.id === tableId);
    if (!t) return;
    const val = inputEl.value;
    if (val.trim() && !checkDuplicateSeatGuest(tableId, seatIndex, val)) {
      updateGuestName(tableId, seatIndex, '');
      renderSeatingGrid();
    } else if (t.guests[seatIndex] !== val) {
      updateGuestName(tableId, seatIndex, val);
      renderSeatingGrid();
    }
  }, 180);
}

function toggleSeatDropdownBtn(tableId, seatIndex) {
  const dd = getOrCreateSeatDropdown();
  const isSameOpen = !dd.classList.contains('hidden') &&
    activeDropdownContext.tableId === tableId &&
    activeDropdownContext.seatIndex === seatIndex;

  if (isSameOpen) {
    hideSeatDropdown();
    return;
  }
  const inputEl = document.getElementById(`seatInput_${tableId}_${seatIndex}`);
  if (!inputEl) return;
  showSeatDropdownForInput(inputEl, tableId, seatIndex, true);
}

function addCompanionSeat(tableId, seatIndex, companionType) {
  const table = seatingData.find(t => t.id === tableId);
  if (!table || !table.guests) return;

  const rawGuest = (table.guests[seatIndex] || '').trim();
  if (!rawGuest) return;

  if (rawGuest.includes('(伉儷)') || rawGuest.includes('(家眷)')) {
    alert("⚠️ 眷屬席位無法再附帶其他人員。");
    return;
  }

  const baseName = rawGuest.split(' (')[0].split('(')[0].split('（')[0].trim();
  if (!baseName) return;

  const hasCompanion = table.guests.some(g => {
    const s = (g || '').trim();
    return s === `${baseName} (伉儷)` || s === `${baseName} (家眷)`;
  });
  if (hasCompanion) {
    alert(`⚠️ 「${baseName}」已新增過一位附帶人員（伉儷／家眷），每位貴賓僅限新增一位！`);
    return;
  }

  let targetIdx = -1;
  if (seatIndex + 1 < table.seats && !(table.guests[seatIndex + 1] || '').trim()) {
    targetIdx = seatIndex + 1;
  } else {
    targetIdx = table.guests.findIndex(g => !(g || '').trim());
  }

  if (targetIdx === -1) {
    alert(`⚠️ 「${table.name}」目前已無空位，請點擊本桌右上角「+」加位或新增桌次！`);
    return;
  }

  table.guests[targetIdx] = `${baseName} (${companionType})`;
  renderSeatingGrid();
}

async function fetchSortedSeatingMembers() {
  if (isLoadingSeatingMembers) return;
  isLoadingSeatingMembers = true;
  seatingLoadError = "";
  try {
    const res = await fetch(GAS_API_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      redirect: 'follow',
      body: JSON.stringify({ action: 'getSortedMembersForSeating', callerId: currentUserLineId })
    });
    const data = await res.json();
    if (data.status === 'success' && Array.isArray(data.members)) {
      sortedSeatingMembers = data.members;
    } else {
      seatingLoadError = data.message || "名單讀取失敗";
    }
  } catch (e) {
    seatingLoadError = "網路連線異常，請重試";
  } finally {
    isLoadingSeatingMembers = false;
  }
}

async function openSeatingManager(eventId, title) {
  currentSeatingEventId = eventId;
  currentSeatingEventTitle = title || "餐會活動";
  document.getElementById('seatingEventTitle').innerText = currentSeatingEventTitle + " - 桌次安排";
  document.getElementById('view-seating').classList.remove('hidden');
  document.body.classList.add('overflow-hidden');
  hideSeatDropdown();
  
  if (sortedSeatingMembers.length === 0) {
    fetchSortedSeatingMembers();
  }

  document.getElementById('printableSeating').innerHTML = '<p class="text-center py-10 text-[#8C7E6A] font-bold">讀取中...</p>';
  try {
    const response = await fetch(GAS_API_URL, { method: 'POST', body: JSON.stringify({ action: 'getSeatingData', eventId: eventId }) });
    const result = await response.json();
    if (result.status === 'success') {
      seatingData = JSON.parse(result.seatingData || '[]').map(normalizeTableStructure);
      renderSeatingGrid();
    }
  } catch(e) { document.getElementById('printableSeating').innerHTML = '讀取失敗'; }
}

function closeSeatingManager() {
  hideSeatDropdown();
  document.getElementById('view-seating').classList.add('hidden');
  document.body.classList.remove('overflow-hidden');
}

function addTable(type, seats) {
  const nextSeq = seatingData.length + 1;
  let name = type === 'main'
    ? (seatingData.filter(t => t.type === 'main').length === 0 ? `主桌` : `主桌 (${seatingData.filter(t => t.type === 'main').length + 1})`)
    : `第 ${nextSeq} 桌`;
  seatingData.push({
    id: 'T' + Date.now(),
    name: name,
    type: type,
    baseSeats: seats,
    seats: seats,
    guests: new Array(seats).fill(""),
    notes: new Array(seats).fill("")
  });
  renderSeatingGrid();
  const scrollBox = document.getElementById('printableSeating');
  if (scrollBox) scrollBox.scrollTo({ top: scrollBox.scrollHeight, behavior: 'smooth' });
}

function removeTable(tableId) { if(!confirm("刪除此桌？")) return; seatingData = seatingData.filter(t => t.id !== tableId); renderSeatingGrid(); }
function updateGuestName(tableId, seatIndex, value) { const t = seatingData.find(t => t.id === tableId); if(t) t.guests[seatIndex] = value; }
function updateTableName(tableId, val) { const t = seatingData.find(t => t.id === tableId); if(t) t.name = val; }
