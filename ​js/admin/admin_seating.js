// 檔案：admin_seating.js (桌次安排、左下拉/中素童/右清除按鈕佈局、滿座+2加位防呆與兩桌一排高質感座位圖)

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

function renderSeatingGrid() {
  const container = document.getElementById('printableSeating'); container.innerHTML = '';
  if (seatingData.length === 0) { container.innerHTML = '<p class="text-center text-[#8C7E6A] py-10 font-bold">尚無桌次，請由上方選單新增</p>'; return; }
  seatingData.forEach(table => {
    normalizeTableStructure(table);
    const filledCount = table.guests.filter(g => g && String(g).trim() !== '').length;
    const isFull = filledCount >= table.seats;
    const canAddMore = table.seats < (table.baseSeats + 2);
    const vegCount = table.notes.filter(n => n && n.includes('素食')).length;
    const kidCount = table.notes.filter(n => n && n.includes('兒童')).length;

    let seatHtml = '';
    for (let i = 0; i < table.seats; i++) {
      const val = (table.guests[i] || '').trim();
      const noteStr = table.notes[i] || '';
      const isVeg = noteStr.includes('素食');
      const isKid = noteStr.includes('兒童');
      const isExtraSeat = i >= table.baseSeats;
      const isCompanionSeat = val.includes('(伉儷)') || val.includes('(家眷)');
      let companionControlsHtml = '';

      if (val && !isCompanionSeat) {
        const baseName = val.split(' (')[0].split('(')[0].split('（')[0].trim();
        const alreadyHasCompanion = table.guests.some(g => {
          const s = (g || '').trim();
          return s === `${baseName} (伉儷)` || s === `${baseName} (家眷)`;
        });

        if (alreadyHasCompanion) {
          companionControlsHtml = `<span class="no-print shrink-0 text-[10px] font-bold px-1.5 py-0.5 rounded bg-[#F0EAE0] text-[#8C7E6A] whitespace-nowrap">已加眷屬</span>`;
        } else {
          companionControlsHtml = `
            <button type="button" onclick="addCompanionSeat('${escapeJsAttr(table.id)}', ${i}, '伉儷')" class="no-print shrink-0 text-[10px] font-bold px-1.5 py-1 rounded bg-rose-50 text-rose-700 border border-rose-200 hover:bg-rose-100 active:scale-95 transition whitespace-nowrap">+伉儷</button>
            <button type="button" onclick="addCompanionSeat('${escapeJsAttr(table.id)}', ${i}, '家眷')" class="no-print shrink-0 text-[10px] font-bold px-1.5 py-1 rounded bg-amber-50 text-amber-800 border border-amber-200 hover:bg-amber-100 active:scale-95 transition whitespace-nowrap">+家眷</button>
          `;
        }
      }

      const noteControlsHtml = `
        <button type="button" onclick="toggleSeatNote('${escapeJsAttr(table.id)}', ${i}, '素食')" class="no-print shrink-0 text-[10px] font-bold px-1.5 py-1 rounded border transition whitespace-nowrap ${isVeg ? 'bg-emerald-600 text-white border-emerald-700 shadow-sm' : 'bg-white text-gray-400 border-gray-200 hover:border-emerald-400 hover:text-emerald-600'}" title="標記素食套餐">素</button>
        <button type="button" onclick="toggleSeatNote('${escapeJsAttr(table.id)}', ${i}, '兒童')" class="no-print shrink-0 text-[10px] font-bold px-1.5 py-1 rounded border transition whitespace-nowrap ${isKid ? 'bg-sky-600 text-white border-sky-700 shadow-sm' : 'bg-white text-gray-400 border-gray-200 hover:border-sky-400 hover:text-sky-600'}" title="標記兒童座位">童</button>
      `;

      const clearBtnHtml = val
        ? `<button type="button" onclick="clearSeatGuest('${escapeJsAttr(table.id)}', ${i})" class="no-print shrink-0 w-6 h-6 flex items-center justify-center rounded-full bg-rose-50 text-rose-500 hover:bg-rose-100 hover:text-rose-700 active:scale-90 transition font-bold text-xs ml-0.5" title="清除此座位">✕</button>`
        : `<span class="no-print shrink-0 w-6 h-6"></span>`;

      seatHtml += `
        <div class="seat-input-wrap flex items-center border-b border-[#EFE9DF] py-1.5 gap-1 ${isExtraSeat ? 'bg-[#FDFBF7] px-1 rounded-lg' : ''}">
          <span class="w-5 text-center text-xs ${isExtraSeat ? 'text-emerald-700 bg-emerald-50 rounded' : 'text-[#A8894D]'} font-bold shrink-0">${i+1}</span>
          <button type="button" onclick="event.stopPropagation(); toggleSeatDropdownBtn('${escapeJsAttr(table.id)}', ${i})" class="no-print shrink-0 w-7 h-7 flex items-center justify-center rounded-lg bg-[#FAF8F5] border border-[#E6DDD0] text-[#1B2A4A] hover:border-[#C8A96E] active:scale-90 transition" title="展開排序名單">
            <svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2.5" d="M19 9l-7 7-7-7"></path></svg>
          </button>
          <input
            type="text"
            id="seatInput_${escapeHtml(table.id)}_${i}"
            autocomplete="off"
            value="${escapeHtml(table.guests[i] || '')}"
            oncompositionstart="isSeatImeComposing=true; hideSeatDropdown();"
            oncompositionend="isSeatImeComposing=false; handleSeatInput(this, '${escapeJsAttr(table.id)}', ${i});"
            oninput="handleSeatInput(this, '${escapeJsAttr(table.id)}', ${i})"
            onblur="handleSeatBlur(this, '${escapeJsAttr(table.id)}', ${i})"
            placeholder="${isExtraSeat ? '加開席位' : '點左側選單或輸入'}"
            class="flex-1 min-w-0 bg-transparent outline-none px-1 py-1 text-sm font-bold ${isCompanionSeat ? 'text-rose-700' : 'text-[#1B2A4A]'} placeholder-[#C8BEB0]"
          >
          ${noteControlsHtml}
          ${companionControlsHtml}
          ${clearBtnHtml}
        </div>`;
    }

    const isMain = table.type === 'main';
    const metaBadges = [
      `已排 ${filledCount}/${table.seats} 位`,
      vegCount > 0 ? `素${vegCount}` : '',
      kidCount > 0 ? `童${kidCount}` : ''
    ].filter(Boolean).join('・');

    const addSeatBtnHtml = canAddMore
      ? `<button type="button" onclick="addExtraSeat('${escapeJsAttr(table.id)}')" class="no-print shrink-0 w-7 h-7 rounded-full flex items-center justify-center font-black text-base transition ${isFull ? 'bg-emerald-600 text-white shadow hover:bg-emerald-700 active:scale-90' : 'bg-black/10 text-gray-400 cursor-not-allowed'}" title="${isFull ? '點此加開 1 個額外座位（最多加2席）' : '填滿目前座位後可點擊加位'}">+</button>`
      : '';

    container.innerHTML += `
      <div class="table-card bg-white border ${isMain ? 'border-[#C8A96E]' : 'border-[#E6DDD0]'} rounded-2xl shadow-sm overflow-hidden mb-6 page-break-avoid">
        <div class="${isMain ? 'bg-[#1B2A4A] text-[#F2DCAB]' : 'bg-[#FAF8F5] text-[#1B2A4A]'} border-b ${isMain ? 'border-[#C8A96E]/40' : 'border-[#E6DDD0]'} px-4 py-3 flex justify-between items-center gap-2">
          <input type="text" value="${escapeHtml(table.name)}" onchange="updateTableName('${escapeJsAttr(table.id)}', this.value)" class="font-black bg-transparent outline-none flex-1 min-w-0">
          <span class="text-xs font-bold whitespace-nowrap ${isMain ? 'text-[#DFC38C]' : 'text-[#8C7E6A]'}">${metaBadges}</span>
          ${addSeatBtnHtml}
          <button onclick="removeTable('${escapeJsAttr(table.id)}')" class="text-rose-400 hover:text-rose-600 no-print font-bold text-2xl leading-none px-1">&times;</button>
        </div>
        <div class="p-3.5 grid grid-cols-1 md:grid-cols-2 gap-x-4 gap-y-1">${seatHtml}</div>
      </div>`;
  });
}

async function saveSeatingToServer() {
  const btn = document.getElementById('saveSeatingBtn'); btn.innerText = "儲存中..."; btn.disabled = true;
  try {
    const response = await fetch(GAS_API_URL, { 
      method: 'POST', 
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      redirect: 'follow',
      body: JSON.stringify({
        action: 'saveSeatingData',
        callerId: currentUserLineId,
        eventId: currentSeatingEventId,
        seatingData: JSON.stringify(seatingData)
      }) 
    });
    const result = await response.json();
    if (result.status === 'success') {
      alert("✅ " + (result.message || "桌次儲存成功！"));
      if (result.externalAdded > 0) sortedSeatingMembers = [];
      if (typeof loadEvents === 'function') loadEvents();
      if (typeof loadAdminCheckinOverview === 'function') loadAdminCheckinOverview();
    } else alert("❌ 儲存失敗");
  } catch(e) { alert("❌ 連線錯誤"); } finally { btn.innerText = "儲存"; btn.disabled = false; }
}

function sanitizeCsvCell(val) {
  let str = (val === null || val === undefined) ? '' : String(val).trim();
  if (/^[=+\-@\t\r]/.test(str)) {
    str = "'" + str;
  }
  if (/[",\n\r]/.test(str)) {
    str = '"' + str.replace(/"/g, '""') + '"';
  }
  return str;
}

function exportSeatingCSV() {
  if (!seatingData || seatingData.length === 0) {
    alert("目前尚無任何桌次資料可以匯出！");
    return;
  }

  let rows = [['桌次名稱', '桌型', '本桌已排人數', '座號', '貴賓姓名', '特殊備註(素食/兒童)']];
  seatingData.forEach(table => {
    normalizeTableStructure(table);
    const typeLabel = table.type === 'main' ? '主桌' : '一般桌';
    const filledCount = table.guests.filter(g => g && String(g).trim() !== '').length;
    const countLabel = `${filledCount}/${table.seats}位`;
    for (let i = 0; i < table.seats; i++) {
      const guestName = (table.guests && table.guests[i]) ? String(table.guests[i]).trim() : '';
      const noteStr = (table.notes && table.notes[i]) ? String(table.notes[i]).trim() : '';
      rows.push([table.name || '未命名桌', typeLabel, countLabel, i + 1, guestName, noteStr]);
    }
  });

  const csvContent = "\uFEFF" + rows.map(r => r.map(sanitizeCsvCell).join(',')).join('\r\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const safeFileTitle = (currentSeatingEventTitle || '餐會活動').replace(/[:\\/?*\[\]]/g, '_');

  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', `${safeFileTitle}_座位資料表.csv`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function exportSeatingChartImage() {
  if (!seatingData || seatingData.length === 0) {
    alert("目前尚無任何桌次資料可以繪製座位圖！");
    return;
  }

  seatingData.forEach(normalizeTableStructure);
  const mainTables = seatingData.filter(t => t.type === 'main');
  const normalTables = seatingData.filter(t => t.type !== 'main');
  const totalGuests = seatingData.reduce((sum, t) => sum + t.guests.filter(g => g && String(g).trim() !== '').length, 0);
  const totalVeg = seatingData.reduce((sum, t) => sum + t.notes.filter(n => n && n.includes('素食')).length, 0);
  const totalKid = seatingData.reduce((sum, t) => sum + t.notes.filter(n => n && n.includes('兒童')).length, 0);

  const padding = 56;
  const colGap = 36;
  const rowGap = 36;
  const cardWidth = 540;
  const cols = 2;
  const canvasWidth = padding * 2 + cols * cardWidth + (cols - 1) * colGap;

  function calcCardHeight(table) {
    const rowsCount = Math.ceil(table.seats / 2);
    return 68 + rowsCount * 40 + 24;
  }

  let currentY = 230;
  const mainRowHeight = mainTables.length > 0 ? Math.max(...mainTables.map(calcCardHeight)) : 0;
  if (mainTables.length > 0) {
    currentY += mainRowHeight + rowGap + 16;
  }

  let normalRowHeights = [];
  for (let i = 0; i < normalTables.length; i += cols) {
    const slice = normalTables.slice(i, i + cols);
    const maxH = Math.max(...slice.map(calcCardHeight));
    normalRowHeights.push(maxH);
    currentY += maxH + rowGap;
  }

  const canvasHeight = currentY + padding + 20;
  const scale = 2;
  const canvas = document.createElement('canvas');
  canvas.width = canvasWidth * scale;
  canvas.height = canvasHeight * scale;
  const ctx = canvas.getContext('2d');
  ctx.scale(scale, scale);

  function roundRectPath(x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  ctx.fillStyle = '#F5F2EC';
  ctx.fillRect(0, 0, canvasWidth, canvasHeight);

  const headerGrad = ctx.createLinearGradient(0, 0, canvasWidth, 138);
  headerGrad.addColorStop(0, '#141F36');
  headerGrad.addColorStop(0.5, '#1B2A4A');
  headerGrad.addColorStop(1, '#141F36');
  ctx.fillStyle = headerGrad;
  ctx.fillRect(0, 0, canvasWidth, 138);

  ctx.fillStyle = '#C8A96E';
  ctx.fillRect(0, 135, canvasWidth, 3);

  ctx.fillStyle = '#DFC38C';
  ctx.font = 'bold 13px "Helvetica Neue", Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('TCFSH ALUMNI ASSOCIATION  ・  OFFICIAL SEATING PLAN', canvasWidth / 2, 36);

  ctx.fillStyle = '#FFFFFF';
  ctx.font = 'bold 30px "Microsoft JhengHei", "PingFang TC", sans-serif';
  ctx.fillText(`中華民國臺中一中校友總會｜${currentSeatingEventTitle}`, canvasWidth / 2, 78);

  ctx.fillStyle = '#E8D7B3';
  ctx.font = 'bold 16px "Microsoft JhengHei", "PingFang TC", sans-serif';
  let summaryLine = `總桌數：${seatingData.length} 桌　｜　已排定：${totalGuests} 位`;
  if (totalVeg > 0) summaryLine += `　｜　素食：${totalVeg} 位`;
  if (totalKid > 0) summaryLine += `　｜　兒童：${totalKid} 位`;
  ctx.fillText(summaryLine, canvasWidth / 2, 112);

  const stageW = 480;
  const stageX = (canvasWidth - stageW) / 2;
  roundRectPath(stageX, 162, stageW, 44, 22);
  ctx.fillStyle = '#1B2A4A';
  ctx.fill();
  ctx.strokeStyle = '#C8A96E';
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.fillStyle = '#F2DCAB';
  ctx.font = 'bold 18px "Microsoft JhengHei", "PingFang TC", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('舞 台  ／  主 席 台', canvasWidth / 2, 190);

  function drawTableCard(table, x, y, w, h) {
    const isMain = table.type === 'main';
    const filledCount = table.guests.filter(g => g && String(g).trim() !== '').length;

    ctx.save();
    ctx.shadowColor = 'rgba(27, 42, 74, 0.12)';
    ctx.shadowBlur = 18;
    ctx.shadowOffsetY = 6;
    roundRectPath(x, y, w, h, 18);
    ctx.fillStyle = '#FFFFFF';
    ctx.fill();
    ctx.restore();

    roundRectPath(x, y, w, h, 18);
    ctx.strokeStyle = isMain ? '#C8A96E' : '#DFD5C5';
    ctx.lineWidth = isMain ? 2.5 : 1.5;
    ctx.stroke();

    ctx.save();
    roundRectPath(x, y, w, h, 18);
    ctx.clip();

    ctx.fillStyle = isMain ? '#1B2A4A' : '#FAF8F5';
    ctx.fillRect(x, y, w, 54);
    ctx.fillStyle = isMain ? '#C8A96E' : '#E6DDD0';
    ctx.fillRect(x, y + 53, w, 1.5);
    ctx.restore();

    ctx.fillStyle = isMain ? '#F2DCAB' : '#1B2A4A';
    ctx.font = 'bold 21px "Microsoft JhengHei", "PingFang TC", sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(table.name || '未命名桌', x + 22, y + 35);

    ctx.textAlign = 'right';
    ctx.font = 'bold 14px "Microsoft JhengHei", "PingFang TC", sans-serif';
    ctx.fillStyle = isMain ? '#DFC38C' : '#A8894D';
    ctx.fillText(`目前 ${filledCount} / ${table.seats} 位`, x + w - 22, y + 34);

    const colW = (w - 44) / 2;
    for (let i = 0; i < table.seats; i++) {
      const colIdx = i % 2;
      const rowIdx = Math.floor(i / 2);
      const sx = x + 22 + colIdx * colW;
      const sy = y + 86 + rowIdx * 40;

      if (rowIdx < Math.ceil(table.seats / 2) - 1) {
        ctx.fillStyle = '#F2EDE4';
        ctx.fillRect(sx, sy + 11, colW - 14, 1);
      }

      ctx.fillStyle = isMain ? '#1B2A4A' : '#FAF8F5';
      ctx.beginPath();
      ctx.arc(sx + 12, sy - 5, 13, 0, Math.PI * 2);
      ctx.fill();
      if (!isMain) {
        ctx.strokeStyle = '#DFD5C5';
        ctx.lineWidth = 1;
        ctx.stroke();
      }

      ctx.fillStyle = isMain ? '#F2DCAB' : '#A8894D';
      ctx.font = 'bold 12px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(String(i + 1), sx + 12, sy - 1);

      const gName = (table.guests && table.guests[i]) ? String(table.guests[i]).trim() : '';
      const noteStr = (table.notes && table.notes[i]) ? String(table.notes[i]).trim() : '';
      const isVeg = noteStr.includes('素食');
      const isKid = noteStr.includes('兒童');
      const isComp = gName.includes('(伉儷)') || gName.includes('(家眷)');

      let badgePrefix = '';
      if (isVeg) badgePrefix += '[素]';
      if (isKid) badgePrefix += '[童]';

      ctx.fillStyle = gName ? (isComp ? '#9F3A38' : '#1B2A4A') : '#C8BEB0';
      ctx.font = gName ? 'bold 15px "Microsoft JhengHei", "PingFang TC", sans-serif' : '14px sans-serif';
      ctx.textAlign = 'left';

      const maxChars = badgePrefix ? 11 : 14;
      const cleanDisplay = gName ? (gName.length > maxChars ? gName.slice(0, maxChars) + '…' : gName) : '（空席）';
      const finalText = badgePrefix ? `${cleanDisplay} ${badgePrefix}` : cleanDisplay;
      ctx.fillText(finalText, sx + 32, sy);
    }
  }

  let drawY = 230;
  if (mainTables.length > 0) {
    const mainCardW = mainTables.length === 1 ? Math.min(cardWidth + 140, canvasWidth - padding * 2) : cardWidth;
    const totalMainW = mainTables.length * mainCardW + (mainTables.length - 1) * colGap;
    let startX = (canvasWidth - totalMainW) / 2;
    mainTables.forEach((t, idx) => {
      drawTableCard(t, startX + idx * (mainCardW + colGap), drawY, mainCardW, mainRowHeight);
    });
    drawY += mainRowHeight + rowGap + 16;
  }

  let rIdx = 0;
  for (let i = 0; i < normalTables.length; i += cols) {
    const slice = normalTables.slice(i, i + cols);
    const rowH = normalRowHeights[rIdx++];
    slice.forEach((t, cIdx) => {
      drawTableCard(t, padding + cIdx * (cardWidth + colGap), drawY, cardWidth, rowH);
    });
    drawY += rowH + rowGap;
  }

  const dataUrl = canvas.toDataURL('image/png');
  const safeFileTitle = (currentSeatingEventTitle || '餐會活動').replace(/[:\\/?*\[\]]/g, '_');

  const previewImg = document.getElementById('seatingChartPreviewImg');
  const dlLink = document.getElementById('seatingChartDownloadLink');
  if (previewImg) previewImg.src = dataUrl;
  if (dlLink) {
    dlLink.href = dataUrl;
    dlLink.setAttribute('download', `${safeFileTitle}_座位圖.png`);
  }
  document.getElementById('seatingChartModal').classList.remove('hidden');
}
