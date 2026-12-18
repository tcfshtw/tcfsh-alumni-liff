// 檔案：js/event/event_checkin.js (前台自助報到、未排桌非幹部防呆、掃碼直達場次、未建檔貴賓導引與唯讀席次檢索)

function isCurrentUserStaffOrAdmin() {
  const role = window.currentUserProfile && window.currentUserProfile.role
    ? String(window.currentUserProfile.role).trim()
    : '';
  const staffRoles = ['執行長', '策略長', '總幹事', '副總幹事', '幹部', '幹部(管理員)'];
  if (staffRoles.some(k => role.includes(k))) return true;
  const adminBtn = document.getElementById('adminEntryBtn');
  if (adminBtn && !adminBtn.classList.contains('hidden')) return true;
  return false;
}

function extractSeatingEntries(extraData) {
  let entries = [];
  if (!extraData) return entries;
  try {
    const tables = JSON.parse(extraData);
    if (!Array.isArray(tables)) return entries;
    tables.forEach(t => {
      if (t && Array.isArray(t.guests)) {
        t.guests.forEach((g, idx) => {
          const cleanName = g ? String(g).trim() : '';
          if (cleanName) {
            entries.push({
              name: cleanName,
              tableName: t.name || '未命名桌',
              seatNum: idx + 1
            });
          }
        });
      }
    });
  } catch (e) {}
  return entries;
}

function normalizeFrontendCheckinName(raw) {
  return String(raw || '').split(' (')[0].split('(')[0].split('（')[0].trim();
}

function renderMySeatCard(boxEl, entries) {
  if (!boxEl) return;
  const myName = window.currentUserProfile && window.currentUserProfile.name ? String(window.currentUserProfile.name).trim() : '';
  if (!myName || entries.length === 0) {
    boxEl.classList.add('hidden');
    boxEl.innerHTML = '';
    return;
  }

  const matched = entries.filter(e => normalizeFrontendCheckinName(e.name) === myName || e.name.includes(myName));
  if (matched.length > 0) {
    const seatsHtml = matched.map(m => `
      <div class="flex items-center justify-between bg-[#FAF8F5] px-3.5 py-2.5 rounded-xl border border-[#E6DDD0] mt-2">
        <span class="font-bold text-[#1B2A4A] text-sm">${escapeHtml(m.name)}</span>
        <span class="bg-[#1B2A4A] text-[#F2DCAB] text-xs font-black px-3 py-1 rounded-full">${escapeHtml(m.tableName)}・第 ${m.seatNum} 席</span>
      </div>
    `).join('');
    boxEl.innerHTML = `
      <div class="text-xs font-bold text-[#A8894D] tracking-wider">系統已自動為您找到專屬席次</div>
      ${seatsHtml}
    `;
    boxEl.classList.remove('hidden');
  } else {
    boxEl.classList.add('hidden');
    boxEl.innerHTML = '';
  }
}

// 🌟 個人專屬 VIP 報到卡（未排桌或資格不符之非幹部不可自行報到，須由現場幹部處理）
function renderCheckinVipCard(boxEl, evt, entries, hasSeating) {
  if (!boxEl || !evt) return;
  const myName = window.currentUserProfile && window.currentUserProfile.name ? String(window.currentUserProfile.name).trim() : '';
  const myRole = window.currentUserProfile && window.currentUserProfile.role ? String(window.currentUserProfile.role).trim() : '一般會員(校友)';

  if (!myName) {
    boxEl.innerHTML = `
      <div class="rounded-2xl bg-gradient-to-br from-[#1B2A4A] via-[#213359] to-[#15213B] p-5 text-white shadow-[0_12px_30px_-10px_rgba(27,42,74,0.45)] border border-[#C8A96E]/40 space-y-3.5">
        <div class="flex items-center justify-between">
          <span class="text-[10px] font-bold tracking-[0.22em] text-[#DFC38C] uppercase">WELCOME GUEST</span>
          <span class="text-[11px] font-bold text-[#E8D7B3] bg-white/10 border border-[#DFC38C]/30 px-2.5 py-0.5 rounded-full">貴賓歡迎蒞臨</span>
        </div>
        <div>
          <p class="text-base font-black text-white mb-1">尚未查到您的校友會建檔資料</p>
          <p class="text-xs text-white/80 leading-relaxed">
            ${hasSeating ? '您可直接使用下方「席次快速檢索」輸入姓名查詢桌次，並請洽現場報到櫃台由幹部為您完成報到。' : '請洽現場報到櫃台由幹部為您完成報到。'}
          </p>
        </div>
        <button type="button" onclick="switchTab('profile')" class="w-full py-3 px-4 rounded-xl bg-gradient-to-r from-[#D4B475] via-[#E5C98E] to-[#C8A662] text-[#1B2A4A] font-black text-xs tracking-wider shadow hover:brightness-105 active:scale-[0.98] transition">
          校友請點此先建立基本資料（下次即可一鍵自助報到）
        </button>
      </div>
    `;
    boxEl.classList.remove('hidden');
    return;
  }

  const matched = hasSeating
    ? entries.filter(e => normalizeFrontendCheckinName(e.name) === myName)
    : [];
  const seatInfo = matched.length > 0 ? matched[0] : null;
  const displayGuestName = seatInfo ? seatInfo.name : myName;

  const isStaffOrAdmin = isCurrentUserStaffOrAdmin();
  const isEligible = typeof checkEligibility === 'function'
    ? checkEligibility(evt.targetRoles, evt.targetCohorts)
    : true;
  const isChecked = !!evt.userCheckedIn;
  const timeLabel = evt.checkinTime ? evt.checkinTime.slice(-5) : '';

  const rightLabel = hasSeating ? '專屬席次' : '活動類型';
  const rightValue = hasSeating
    ? (seatInfo ? `${seatInfo.tableName}・第 ${seatInfo.seatNum} 席` : '尚未排定桌次')
    : (evt.type || '一般活動');

  let actionAreaHtml = '';
  if (isChecked) {
    actionAreaHtml = `
      <div class="space-y-2.5">
        <div class="w-full py-3.5 px-4 rounded-xl bg-[#C8A96E]/20 border border-[#DFC38C]/50 text-[#F3E1B8] font-bold text-sm flex items-center justify-center gap-2 tracking-wider">
          <svg class="w-4 h-4 text-[#DFC38C]" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2.5" d="M5 13l4 4L19 7"></path></svg>
          <span>已完成報到${timeLabel ? `（${escapeHtml(timeLabel)}）` : ''}</span>
        </div>
        <button type="button" onclick="undoSelfCheckinAction('${escapeHtml(evt.id)}', '${escapeHtml(displayGuestName)}', this)" class="w-full text-center text-[11px] text-white/60 hover:text-[#DFC38C] underline py-1 transition">
          誤觸報到？點此取消並還原狀態
        </button>
      </div>`;
  } else if (hasSeating && !seatInfo && !isStaffOrAdmin) {
    actionAreaHtml = `
      <div class="w-full py-3.5 px-4 rounded-xl bg-amber-500/15 border border-amber-300/40 text-[#F8E7C1] text-xs leading-relaxed text-center">
        <p class="font-black text-sm text-[#F2DCAB] mb-1">尚未排定本場桌次</p>
        <p class="text-white/85">非幹部不可自行報到，請洽現場報到櫃台由幹部協助安排座位與完成報到。</p>
      </div>`;
  } else if (!seatInfo && !isEligible && !isStaffOrAdmin) {
    actionAreaHtml = `
      <div class="w-full py-3.5 px-4 rounded-xl bg-white/10 border border-white/20 text-white/90 text-xs leading-relaxed text-center">
        <p class="font-black text-sm text-[#F2DCAB] mb-1">本場限定「${escapeHtml(evt.targetRoles || '特定身分')}」參與</p>
        <p class="text-white/80">如需現場確認資格與報到，請洽報到櫃台幹部協助。</p>
      </div>`;
  } else {
    actionAreaHtml = `
      <button type="button" id="vipSelfCheckinBtn" onclick="submitSelfCheckinAction('${escapeHtml(evt.id)}', '${escapeHtml(displayGuestName)}', '${escapeHtml(seatInfo ? seatInfo.tableName : '')}', '${seatInfo ? seatInfo.seatNum : ''}', this)" class="w-full py-3.5 px-4 rounded-xl bg-gradient-to-r from-[#D4B475] via-[#E5C98E] to-[#C8A662] text-[#1B2A4A] font-black text-sm tracking-[0.14em] shadow-lg hover:brightness-105 active:scale-[0.98] transition flex items-center justify-center gap-2">
        <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2.5" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"></path></svg>
        <span>立即完成報到</span>
      </button>`;
  }

  boxEl.innerHTML = `
    <div class="relative rounded-2xl bg-gradient-to-br from-[#1B2A4A] via-[#213359] to-[#15213B] p-5 text-white shadow-[0_12px_30px_-10px_rgba(27,42,74,0.45)] border border-[#C8A96E]/40 overflow-hidden">
      <div class="absolute -right-8 -top-8 w-32 h-32 rounded-full bg-[#C8A96E]/10 pointer-events-none"></div>
      <div class="flex items-center justify-between mb-4">
        <span class="text-[10px] font-bold tracking-[0.22em] text-[#DFC38C] uppercase">${hasSeating ? 'GUEST PASS' : 'EVENT PASS'}</span>
        <span class="text-[11px] font-bold text-[#E8D7B3] bg-white/10 border border-[#DFC38C]/30 px-2.5 py-0.5 rounded-full">${escapeHtml(myRole)}</span>
      </div>
      <div class="flex items-end justify-between gap-3 pb-4 mb-4 border-b border-white/10">
        <div>
          <p class="text-[11px] text-white/60 mb-0.5">貴賓姓名</p>
          <p class="text-xl font-black tracking-wide text-white">${escapeHtml(displayGuestName)}</p>
        </div>
        <div class="text-right">
          <p class="text-[11px] text-white/60 mb-0.5">${rightLabel}</p>
          <p class="text-sm font-black text-[#E8C988] tracking-wide">${escapeHtml(rightValue)}</p>
        </div>
      </div>
      ${actionAreaHtml}
    </div>
  `;
  boxEl.classList.remove('hidden');
}

// 🌟 前台搜尋僅供校友查詢座位（唯讀，無代報到按鈕，避免訪客誤觸）
function renderSeatSearchResults(containerEl, entries, keyword) {
  if (!containerEl) return;
  const q = keyword ? keyword.trim().toLowerCase() : '';
  if (!q) {
    containerEl.innerHTML = '';
    return;
  }
  const matches = entries.filter(e => e.name.toLowerCase().includes(q) || e.tableName.toLowerCase().includes(q));
  if (matches.length === 0) {
    containerEl.innerHTML = `<p class="text-xs text-[#9E907C] text-center py-3">查無符合「${escapeHtml(keyword.trim())}」的本場名單</p>`;
    return;
  }

  containerEl.innerHTML = matches.map(m => `
    <div class="flex items-center justify-between gap-2 bg-white px-4 py-3 rounded-2xl border border-[#E7DFD2] shadow-sm">
      <span class="font-bold text-[#1B2A4A] text-sm truncate">${escapeHtml(m.name)}</span>
      <span class="shrink-0 bg-[#1B2A4A] text-[#F2DCAB] text-xs font-bold px-3 py-1 rounded-full whitespace-nowrap">${escapeHtml(m.tableName)}・第 ${m.seatNum} 席</span>
    </div>
  `).join('');
}

// 🌟 執行本人自助報到
async function submitSelfCheckinAction(eventId, guestName, tableName, seatNum, btnEl) {
  if (!eventId) return;
  const origHtml = btnEl ? btnEl.innerHTML : '';
  if (btnEl) {
    btnEl.disabled = true;
    btnEl.innerText = '報到中...';
  }

  try {
    const response = await fetch(GAS_API_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      redirect: 'follow',
      body: JSON.stringify({
        action: 'submitCheckin',
        eventId: eventId,
        callerId: currentUserLineId,
        lineUserId: currentUserLineId,
        guestName: guestName,
        tableName: tableName,
        seatNum: seatNum,
        isSelf: true
      })
    });
    const result = await response.json();
    if (result.status === 'success') {
      const evt = (window.allEvents || []).find(e => e.id === eventId);
      if (evt) {
        evt.userCheckedIn = true;
        evt.checkinTime = result.checkinTime || '';
        const hasSeating = String(evt.type || '').includes('聚餐') || checkinSeatingEntries.length > 0;
        renderCheckinVipCard(document.getElementById('checkinMySeatBox'), evt, checkinSeatingEntries, hasSeating);
      }
    } else {
      alert("❌ " + (result.message || "報到失敗"));
      if (btnEl) { btnEl.disabled = false; btnEl.innerHTML = origHtml; }
    }
  } catch (e) {
    alert("❌ 連線異常，請稍後再試");
    if (btnEl) { btnEl.disabled = false; btnEl.innerHTML = origHtml; }
  }
}

// 🌟 本人誤觸取消報到
async function undoSelfCheckinAction(eventId, guestName, btnEl) {
  if (!eventId) return;
  if (!confirm(`確定要取消「${guestName}」的報到狀態並還原為未報到嗎？`)) return;

  if (btnEl) {
    btnEl.disabled = true;
    btnEl.innerText = '正在還原狀態...';
  }

  try {
    const response = await fetch(GAS_API_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      redirect: 'follow',
      body: JSON.stringify({
        action: 'undoCheckin',
        eventId: eventId,
        callerId: currentUserLineId,
        lineUserId: currentUserLineId,
        guestName: guestName,
        isSelf: true
      })
    });
    const result = await response.json();
    if (result.status === 'success') {
      const evt = (window.allEvents || []).find(e => e.id === eventId);
      if (evt) {
        evt.userCheckedIn = false;
        evt.checkinTime = '';
        const hasSeating = String(evt.type || '').includes('聚餐') || checkinSeatingEntries.length > 0;
        renderCheckinVipCard(document.getElementById('checkinMySeatBox'), evt, checkinSeatingEntries, hasSeating);
      }
    } else {
      alert("❌ " + (result.message || "取消失敗"));
    }
  } catch (e) {
    alert("❌ 連線異常，請稍後再試");
  }
}

let checkinSeatingEntries = [];
let activeCheckinEventId = "";

async function initCheckinTab(forceReload = false) {
  const selectEl = document.getElementById('checkinEventSelect');
  const mySeatBox = document.getElementById('checkinMySeatBox');
  const searchWrapper = document.getElementById('checkinSeatingSearchWrapper');
  const resultsEl = document.getElementById('checkinSeatSearchResults');
  const inputEl = document.getElementById('checkinSeatSearchInput');
  if (!selectEl) return;

  if (forceReload || !window.allEvents || window.allEvents.length === 0) {
    selectEl.innerHTML = '<option value="">載入活動場次中...</option>';
    try {
      const res = await fetch(GAS_API_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        redirect: 'follow',
        body: JSON.stringify({ action: 'getEvents', callerId: currentUserLineId })
      });
      const result = await res.json();
      if (result.status === 'success') window.allEvents = result.events;
    } catch (e) {}
  }

  const checkinEvents = (window.allEvents || []).filter(e => {
    const t = String(e.type || '');
    return !t.includes('問卷') && !t.includes('投票');
  });

  if (checkinEvents.length === 0) {
    selectEl.innerHTML = '<option value="">目前尚無可報到活動</option>';
    checkinSeatingEntries = [];
    activeCheckinEventId = "";
    if (mySeatBox) mySeatBox.classList.add('hidden');
    if (searchWrapper) searchWrapper.classList.add('hidden');
    if (resultsEl) resultsEl.innerHTML = '';
    return;
  }

  selectEl.innerHTML = checkinEvents.map(e => `<option value="${escapeHtml(e.id)}">${escapeHtml(e.title)} (${escapeHtml(String(e.date || '').split('T')[0])})</option>`).join('');

  if (window.__initialCheckinEventId) {
    const targetId = String(window.__initialCheckinEventId).trim();
    const exists = checkinEvents.some(e => String(e.id) === targetId);
    if (exists) selectEl.value = targetId;
    window.__initialCheckinEventId = '';
  }

  if (inputEl) inputEl.value = '';
  onCheckinEventChange();
}

function onCheckinEventChange() {
  const selectEl = document.getElementById('checkinEventSelect');
  const mySeatBox = document.getElementById('checkinMySeatBox');
  const searchWrapper = document.getElementById('checkinSeatingSearchWrapper');
  const headerTitle = document.getElementById('checkinHeaderTitle');
  const resultsEl = document.getElementById('checkinSeatSearchResults');
  const inputEl = document.getElementById('checkinSeatSearchInput');
  if (!selectEl) return;

  const evt = (window.allEvents || []).find(e => e.id === selectEl.value);
  activeCheckinEventId = evt ? evt.id : "";
  checkinSeatingEntries = evt ? extractSeatingEntries(evt.extraData) : [];

  const hasSeating = !!(evt && (String(evt.type || '').includes('聚餐') || checkinSeatingEntries.length > 0));

  if (headerTitle) {
    headerTitle.innerText = hasSeating ? '貴賓報到與席次導覽' : '活動現場貴賓報到';
  }

  if (searchWrapper) {
    if (hasSeating) searchWrapper.classList.remove('hidden');
    else searchWrapper.classList.add('hidden');
  }

  renderCheckinVipCard(mySeatBox, evt, checkinSeatingEntries, hasSeating);

  if (hasSeating) {
    if (inputEl && inputEl.value.trim()) {
      renderSeatSearchResults(resultsEl, checkinSeatingEntries, inputEl.value);
    } else if (resultsEl) {
      resultsEl.innerHTML = checkinSeatingEntries.length === 0
        ? '<p class="text-xs text-[#9E907C] text-center py-2">本場活動尚未公布桌次名單</p>'
        : '';
    }
  } else {
    if (inputEl) inputEl.value = '';
    if (resultsEl) resultsEl.innerHTML = '';
  }
}

function filterCheckinSeating(keyword) {
  renderSeatSearchResults(document.getElementById('checkinSeatSearchResults'), checkinSeatingEntries, keyword);
}
