// 檔案：js/admin/admin_checkin.js (管理員雙分頁切換、現場報到即時看板、雙入口臨時排位報到、防呆移除參與者)

let currentCheckinOverviewData = null;
let adminCheckinFilterMode = 'all'; // 'all' | 'unchecked' | 'checked'
let adminCheckinSearchQuery = '';
let onsiteMemberDirectoryCache = null;
let onsiteMatchedMember = null;
let onsiteWalkinSuggestions = [];

function getAdminIdTokenSafe() {
  try {
    if (typeof liff !== 'undefined' && typeof liff.getIDToken === 'function') {
      return liff.getIDToken() || '';
    }
  } catch (e) {}
  return '';
}

async function postAdminCheckinApi(payload) {
  const fullPayload = Object.assign({
    callerId: currentUserLineId,
    idToken: getAdminIdTokenSafe()
  }, payload);

  const response = await fetch(GAS_API_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    redirect: 'follow',
    body: JSON.stringify(fullPayload)
  });
  return await response.json();
}

function switchAdminSubTab(tab) {
  const onsitePanel = document.getElementById('adminPanel-onsite');
  const generalPanel = document.getElementById('adminPanel-general');
  const onsiteBtn = document.getElementById('adminSubTab-onsite');
  const generalBtn = document.getElementById('adminSubTab-general');
  if (!onsitePanel || !generalPanel) return;

  const isOnsite = (tab !== 'general');
  onsitePanel.classList.toggle('hidden', !isOnsite);
  generalPanel.classList.toggle('hidden', isOnsite);

  const activeCls = ['bg-[#1B2A4A]', 'text-[#F2DCAB]', 'shadow-sm'];
  const inactiveCls = ['text-[#6E6252]', 'hover:text-[#1B2A4A]'];

  if (onsiteBtn && generalBtn) {
    activeCls.forEach(c => {
      onsiteBtn.classList.toggle(c, isOnsite);
      generalBtn.classList.toggle(c, !isOnsite);
    });
    inactiveCls.forEach(c => {
      onsiteBtn.classList.toggle(c, !isOnsite);
      generalBtn.classList.toggle(c, isOnsite);
    });
  }
}

function syncAdminCheckinEventSelect(events) {
  const selectEl = document.getElementById('adminCheckinEventSelect');
  if (!selectEl) return;

  const validEvents = (events || []).filter(e => {
    const t = String(e.type || '');
    return !t.includes('問卷') && !t.includes('投票');
  });

  if (validEvents.length === 0) {
    selectEl.innerHTML = '<option value="">目前無可報到活動</option>';
    return;
  }

  const prevVal = selectEl.value;
  selectEl.innerHTML = validEvents.map(e =>
    `<option value="${escapeHtml(e.id)}">${escapeHtml(e.title)} (${escapeHtml(String(e.date || '').split('T')[0])})</option>`
  ).join('');

  if (prevVal && validEvents.some(e => e.id === prevVal)) {
    selectEl.value = prevVal;
  }
  loadAdminCheckinOverview();
}

function openAdminCheckinMonitor(eventId) {
  switchAdminSubTab('onsite');
  const card = document.getElementById('adminCheckinMonitorCard');
  const selectEl = document.getElementById('adminCheckinEventSelect');
  if (selectEl && eventId) {
    selectEl.value = eventId;
  }
  if (card) {
    card.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
  loadAdminCheckinOverview();
}

async function loadAdminCheckinOverview() {
  const selectEl = document.getElementById('adminCheckinEventSelect');
  const bodyEl = document.getElementById('adminCheckinOverviewBody');
  if (!selectEl || !bodyEl) return;

  const eventId = selectEl.value;
  if (!eventId) {
    bodyEl.innerHTML = '<p class="text-xs text-[#8C7E6A] text-center py-3">請先載入活動並選擇場次</p>';
    return;
  }

  bodyEl.innerHTML = '<p class="text-xs text-[#8C7E6A] text-center py-4 font-bold">正在統計各桌報到狀態...</p>';

  try {
    const result = await postAdminCheckinApi({
      action: 'getEventCheckinOverview',
      eventId: eventId
    });
    if (result.status === 'success') {
      currentCheckinOverviewData = result;
      renderAdminCheckinOverview();
    } else {
      bodyEl.innerHTML = `<p class="text-xs text-rose-600 text-center py-3 font-bold">❌ ${escapeHtml(result.message || '讀取失敗')}</p>`;
    }
  } catch (e) {
    bodyEl.innerHTML = '<p class="text-xs text-rose-600 text-center py-3 font-bold">❌ 連線異常，請重試</p>';
  }
}

function setAdminCheckinFilter(mode) {
  adminCheckinFilterMode = mode;
  renderAdminCheckinOverview();
}

function onAdminCheckinSearchInput(val) {
  adminCheckinSearchQuery = val || '';
  renderAdminCheckinOverview();
}

function renderAdminCheckinOverview() {
  const bodyEl = document.getElementById('adminCheckinOverviewBody');
  const data = currentCheckinOverviewData;
  if (!bodyEl || !data) return;

  const totalAll = (data.summary.totalSeatedGuests || 0) + (data.summary.extraCount || 0);
  const checkedAll = (data.summary.totalSeatedCheckedIn || 0) + (data.summary.extraCheckedIn || 0);
  const uncheckedAll = Math.max(0, totalAll - checkedAll);
  const pct = totalAll > 0 ? Math.round((checkedAll / totalAll) * 100) : 0;

  const filterBtnClass = (mode) => adminCheckinFilterMode === mode
    ? 'bg-[#1B2A4A] text-[#F2DCAB] border-[#1B2A4A]'
    : 'bg-white text-[#6E6252] border-[#DFD5C5] hover:border-[#B89758]';

  let html = `
    <div class="rounded-2xl bg-gradient-to-r from-[#1B2A4A] to-[#273B66] p-4 text-white shadow-sm">
      <div class="flex items-center justify-between mb-2">
        <span class="text-xs text-[#DFC38C] font-bold tracking-wider">全場報到進度</span>
        <span class="text-sm font-black text-[#F2DCAB]">${checkedAll} / ${totalAll} 人（${pct}%）</span>
      </div>
      <div class="w-full h-2 bg-white/15 rounded-full overflow-hidden mb-3">
        <div class="h-full bg-gradient-to-r from-[#D4B475] to-[#E8C988] transition-all duration-300" style="width: ${pct}%"></div>
      </div>
      <div class="grid grid-cols-3 gap-2 text-center text-xs">
        <div class="bg-white/10 rounded-xl py-1.5"><span class="text-white/60 block text-[10px]">應到總數</span><span class="font-black">${totalAll}</span></div>
        <div class="bg-emerald-500/20 border border-emerald-400/30 rounded-xl py-1.5"><span class="text-emerald-200 block text-[10px]">已報到</span><span class="font-black text-emerald-300">${checkedAll}</span></div>
        <div class="bg-amber-500/20 border border-amber-400/30 rounded-xl py-1.5"><span class="text-amber-200 block text-[10px]">尚未報到</span><span class="font-black text-amber-300">${uncheckedAll}</span></div>
      </div>
    </div>

    <button type="button" onclick="openOnsiteWalkinModal('')" class="w-full py-3 px-4 rounded-xl bg-gradient-to-r from-[#C8A662] to-[#B08D47] text-white font-black text-xs shadow-sm hover:brightness-105 active:scale-[0.98] transition flex items-center justify-center gap-1.5">
      ＋ 現場臨時報到／排位（自動帶入名冊）
    </button>

    <div class="space-y-2">
      <div class="flex gap-1.5">
        <button type="button" onclick="setAdminCheckinFilter('all')" class="flex-1 py-1.5 rounded-xl border text-xs font-bold transition ${filterBtnClass('all')}">全部 (${totalAll})</button>
        <button type="button" onclick="setAdminCheckinFilter('unchecked')" class="flex-1 py-1.5 rounded-xl border text-xs font-bold transition ${filterBtnClass('unchecked')}">未報到 (${uncheckedAll})</button>
        <button type="button" onclick="setAdminCheckinFilter('checked')" class="flex-1 py-1.5 rounded-xl border text-xs font-bold transition ${filterBtnClass('checked')}">已報到 (${checkedAll})</button>
      </div>
      <input type="text" value="${escapeHtml(adminCheckinSearchQuery)}" oninput="onAdminCheckinSearchInput(this.value)" placeholder="搜尋貴賓姓名或桌名快速核銷..." class="w-full border border-[#DFD5C5] bg-white px-3.5 py-2.5 rounded-xl text-xs font-bold text-[#1B2A4A] outline-none focus:border-[#B89758]">
    </div>
  `;

  const q = adminCheckinSearchQuery.trim().toLowerCase();

  if (data.hasSeating && Array.isArray(data.tables)) {
    let renderedTables = 0;
    data.tables.forEach(t => {
      const tableMatch = q && String(t.name || '').toLowerCase().includes(q);
      const filteredSeats = (t.seats || []).filter(s => {
        if (adminCheckinFilterMode === 'checked' && !s.isCheckedIn) return false;
        if (adminCheckinFilterMode === 'unchecked' && s.isCheckedIn) return false;
        if (q && !tableMatch && !String(s.rawName || '').toLowerCase().includes(q)) return false;
        return true;
      });

      if (filteredSeats.length === 0 && (q || adminCheckinFilterMode !== 'all')) return;
      renderedTables++;

      const isAllArrived = t.filledCount > 0 && t.checkedCount >= t.filledCount;
      const badgeClass = isAllArrived ? 'bg-emerald-600 text-white' : 'bg-[#1B2A4A] text-[#F2DCAB]';
      const totalCap = Number(t.totalSeats || t.capacity || 0);
      const remainSeats = Math.max(0, totalCap - Number(t.filledCount || 0));

      const seatsHtml = filteredSeats.length === 0
        ? '<p class="text-[11px] text-[#9E907C] py-2 text-center">本桌尚無排定名單</p>'
        : filteredSeats.map(s => {
            const vegBadge = s.note && s.note.includes('素食') ? '<span class="text-[10px] font-bold px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200">素</span>' : '';
            const kidBadge = s.note && s.note.includes('兒童') ? '<span class="text-[10px] font-bold px-1.5 py-0.5 rounded bg-sky-50 text-sky-700 border border-sky-200">童</span>' : '';
            const timeLabel = s.checkinTime ? s.checkinTime.slice(-5) : '';

            const checkinBtn = s.isCheckedIn
              ? `<button type="button" onclick="adminUndoCheckin('${escapeJsAttr(data.eventId)}', '${escapeJsAttr(s.baseName)}', this)" class="shrink-0 px-2.5 py-1 rounded-lg bg-rose-50 text-rose-700 border border-rose-200 hover:bg-rose-100 text-[11px] font-bold transition">取消報到</button>`
              : `<button type="button" onclick="adminAssistCheckin('${escapeJsAttr(data.eventId)}', '${escapeJsAttr(s.baseName)}', '${escapeJsAttr(t.name)}', '${s.seatNum}', this)" class="shrink-0 px-2.5 py-1 rounded-lg bg-[#1B2A4A] text-[#F2DCAB] hover:bg-[#273B66] text-[11px] font-bold transition">協助報到</button>`;

            const removeBtn = `<button type="button" onclick="removeParticipantAction('${escapeJsAttr(data.eventId)}', '${escapeJsAttr(s.baseName)}', '${escapeJsAttr(t.id)}', '${s.seatNum}', '${escapeJsAttr(t.name)}', this)" class="shrink-0 px-2 py-1 rounded-lg bg-white text-[#9F3A38] border border-[#E6C7C7] hover:bg-rose-50 text-[11px] font-bold transition" title="移除參與並釋出座位">移除</button>`;

            return `
              <div class="flex items-center justify-between gap-2 py-2 border-b border-[#F2EDE4] last:border-b-0">
                <div class="flex items-center gap-2 min-w-0">
                  <span class="w-5 h-5 rounded-full text-[10px] font-black flex items-center justify-center shrink-0 ${s.isCheckedIn ? 'bg-emerald-600 text-white' : 'bg-[#F5F2EC] text-[#8C7E6A]'}">${s.seatNum}</span>
                  <div class="min-w-0">
                    <div class="text-xs font-bold text-[#1B2A4A] truncate flex items-center gap-1">${escapeHtml(s.rawName)} ${vegBadge}${kidBadge}</div>
                    <div class="text-[10px] font-bold ${s.isCheckedIn ? 'text-emerald-700' : 'text-[#9E907C]'}">${s.isCheckedIn ? `✓ 已報到${timeLabel ? ` (${escapeHtml(timeLabel)})` : ''}` : '尚未報到'}</div>
                  </div>
                </div>
                <div class="flex items-center gap-1.5 shrink-0">${checkinBtn}${removeBtn}</div>
              </div>`;
          }).join('');

      const walkinFooterBtn = remainSeats > 0
        ? `<button type="button" onclick="openOnsiteWalkinModal('${escapeJsAttr(t.id)}')" class="w-full py-2.5 bg-[#FAF8F5] hover:bg-[#F2ECE1] border-t border-[#EFE9DF] text-[#1B2A4A] text-xs font-black transition">＋ 本桌空位補登報到（剩 ${remainSeats} 席）</button>`
        : '';

      html += `
        <div class="bg-white rounded-2xl border ${isAllArrived ? 'border-emerald-300' : 'border-[#E6DDD0]'} overflow-hidden shadow-sm">
          <div class="px-4 py-2.5 bg-[#FAF8F5] border-b border-[#EFE9DF] flex items-center justify-between gap-2">
            <span class="font-black text-sm text-[#1B2A4A]">${escapeHtml(t.name)}</span>
            <span class="text-[11px] font-bold px-2.5 py-0.5 rounded-full ${badgeClass}">已報到 ${t.checkedCount} / ${t.filledCount} 位</span>
          </div>
          <div class="px-4 py-1 divide-y divide-[#F2EDE4]">${seatsHtml}</div>
          ${walkinFooterBtn}
        </div>`;
    });

    if (renderedTables === 0 && (q || adminCheckinFilterMode !== 'all')) {
      html += '<p class="text-xs text-[#9E907C] text-center py-3">無符合篩選條件的桌次名單</p>';
    }
  }

  const filteredExtra = (data.extraRecords || []).filter(rec => {
    if (adminCheckinFilterMode === 'checked' && !rec.isCheckedIn) return false;
    if (adminCheckinFilterMode === 'unchecked' && rec.isCheckedIn) return false;
    if (q && !String(rec.name || '').toLowerCase().includes(q)) return false;
    return true;
  });

  if (filteredExtra.length > 0 || !data.hasSeating) {
    const extraListHtml = filteredExtra.length === 0
      ? '<p class="text-[11px] text-[#9E907C] text-center py-2">尚無其他報名或現場補登紀錄</p>'
      : filteredExtra.map(rec => {
          const timeLabel = rec.checkinTime ? rec.checkinTime.slice(-5) : '';
          const btnHtml = rec.isCheckedIn
            ? `<button type="button" onclick="adminUndoCheckin('${escapeJsAttr(data.eventId)}', '${escapeJsAttr(rec.baseName)}', this)" class="shrink-0 px-2.5 py-1 rounded-lg bg-rose-50 text-rose-700 border border-rose-200 text-[11px] font-bold">取消報到</button>`
            : `<button type="button" onclick="adminAssistCheckin('${escapeJsAttr(data.eventId)}', '${escapeJsAttr(rec.baseName)}', '', '', this)" class="shrink-0 px-2.5 py-1 rounded-lg bg-[#1B2A4A] text-[#F2DCAB] text-[11px] font-bold">協助報到</button>`;
          const removeBtn = `<button type="button" onclick="removeParticipantAction('${escapeJsAttr(data.eventId)}', '${escapeJsAttr(rec.baseName)}', '', '', '未排桌名單', this)" class="shrink-0 px-2 py-1 rounded-lg bg-white text-[#9F3A38] border border-[#E6C7C7] hover:bg-rose-50 text-[11px] font-bold">移除</button>`;

          return `
            <div class="flex items-center justify-between gap-2 py-2 border-b border-[#F2EDE4] last:border-b-0">
              <div class="min-w-0">
                <div class="text-xs font-bold text-[#1B2A4A] truncate">${escapeHtml(rec.name)} ${rec.cohort ? `<span class="text-[#8C7E6A] font-normal">(${escapeHtml(rec.cohort)}屆)</span>` : ''}</div>
                <div class="text-[10px] font-bold ${rec.isCheckedIn ? 'text-emerald-700' : 'text-[#9E907C]'}">${rec.isCheckedIn ? `✓ 已報到${timeLabel ? ` (${escapeHtml(timeLabel)})` : ''}` : '尚未報到'}</div>
              </div>
              <div class="flex items-center gap-1.5 shrink-0">${btnHtml}${removeBtn}</div>
            </div>`;
        }).join('');

    html += `
      <div class="bg-white rounded-2xl border border-[#E6DDD0] p-4 space-y-3 shadow-sm">
        <div class="flex items-center justify-between">
          <span class="font-black text-xs text-[#1B2A4A]">${data.hasSeating ? '未排桌／臨時補登名單' : '現場貴賓補登與報到名單'}</span>
          <span class="text-[11px] font-bold text-[#A8894D]">${data.summary.extraCheckedIn} / ${data.summary.extraCount} 位</span>
        </div>
        <div>${extraListHtml}</div>
      </div>`;
  }

  bodyEl.innerHTML = html;
}

async function ensureOnsiteDirectoryLoaded() {
  if (Array.isArray(onsiteMemberDirectoryCache)) return;
  try {
    const res = await postAdminCheckinApi({ action: 'getSortedMembersForSeating' });
    if (res.status === 'success' && Array.isArray(res.members)) {
      onsiteMemberDirectoryCache = res.members;
      const inputEl = document.getElementById('walkinNameInput');
      if (inputEl && inputEl.value.trim()) {
        onWalkinNameInput(inputEl.value);
      }
    }
  } catch (e) {}
}

function openOnsiteWalkinModal(preselectedTableId) {
  const modal = document.getElementById('onsiteWalkinModal');
  const tableSelect = document.getElementById('walkinTableSelect');
  const nameInput = document.getElementById('walkinNameInput');
  const cohortInput = document.getElementById('walkinCohortInput');
  const roleSelect = document.getElementById('walkinRoleSelect');
  const noteInput = document.getElementById('walkinNoteInput');
  const hintEl = document.getElementById('walkinMatchHint');
  const newFieldsEl = document.getElementById('walkinNewGuestFields');
  if (!modal || !tableSelect || !currentCheckinOverviewData) return;

  onsiteMatchedMember = null;
  onsiteWalkinSuggestions = [];
  if (nameInput) nameInput.value = '';
  if (cohortInput) cohortInput.value = '';
  if (roleSelect) roleSelect.value = '貴賓';
  if (noteInput) noteInput.value = '';
  if (hintEl) hintEl.innerHTML = '';
  if (newFieldsEl) newFieldsEl.classList.remove('hidden');

  const options = [];
  if (currentCheckinOverviewData.hasSeating && Array.isArray(currentCheckinOverviewData.tables)) {
    currentCheckinOverviewData.tables.forEach(t => {
      const totalCap = Number(t.totalSeats || t.capacity || 0);
      const remain = Math.max(0, totalCap - Number(t.filledCount || 0));
      if (remain > 0) {
        options.push(`<option value="${escapeHtml(t.id)}">${escapeHtml(t.name)}（剩 ${remain} 席空位）</option>`);
      }
    });
  }
  options.push('<option value="">不排桌（僅列於未排桌名單並完成報到）</option>');
  tableSelect.innerHTML = options.join('');

  if (preselectedTableId) {
    tableSelect.value = preselectedTableId;
  }

  modal.classList.remove('hidden');
  ensureOnsiteDirectoryLoaded();
  if (nameInput) setTimeout(() => nameInput.focus(), 80);
}

function closeOnsiteWalkinModal() {
  const modal = document.getElementById('onsiteWalkinModal');
  if (modal) modal.classList.add('hidden');
}

function onWalkinNameInput(rawVal) {
  const hintEl = document.getElementById('walkinMatchHint');
  const newFieldsEl = document.getElementById('walkinNewGuestFields');
  if (!hintEl || !newFieldsEl) return;

  const q = String(rawVal || '').trim();
  onsiteMatchedMember = null;
  onsiteWalkinSuggestions = [];

  if (!q) {
    hintEl.innerHTML = '';
    newFieldsEl.classList.remove('hidden');
    return;
  }

  if (!Array.isArray(onsiteMemberDirectoryCache)) {
    hintEl.innerHTML = '<p class="text-[11px] text-[#8C7E6A] font-bold">正在比對校友名冊...</p>';
    newFieldsEl.classList.remove('hidden');
    return;
  }

  const exact = onsiteMemberDirectoryCache.find(m => String(m.name || '').trim() === q);
  if (exact) {
    applyWalkinMatchedMember(exact);
    return;
  }

  const partials = onsiteMemberDirectoryCache.filter(m => String(m.name || '').includes(q)).slice(0, 5);
  onsiteWalkinSuggestions = partials;

  let html = '<div class="text-[11px] font-bold text-amber-800 bg-amber-50 border border-amber-200 rounded-xl px-3 py-2">查無完全相符之在冊人員，請於下方填寫屆數與身分（將自動建檔）</div>';
  if (partials.length > 0) {
    html += '<div class="flex flex-wrap gap-1.5 pt-1">' + partials.map((m, idx) => {
      const tag = [m.role || '', m.cohort && m.cohort !== '**' ? m.cohort + '屆' : ''].filter(Boolean).join('・');
      return `<button type="button" onclick="selectWalkinSuggestion(${idx})" class="text-[11px] font-bold bg-white border border-[#C8A96E] text-[#1B2A4A] px-2.5 py-1 rounded-full hover:bg-[#FAF8F5] transition">帶入：${escapeHtml(m.name)}${tag ? ` (${escapeHtml(tag)})` : ''}</button>`;
    }).join('') + '</div>';
  }
  hintEl.innerHTML = html;
  newFieldsEl.classList.remove('hidden');
}

function selectWalkinSuggestion(idx) {
  const m = onsiteWalkinSuggestions[idx];
  if (!m) return;
  const nameInput = document.getElementById('walkinNameInput');
  if (nameInput) nameInput.value = m.name || '';
  applyWalkinMatchedMember(m);
}

function applyWalkinMatchedMember(member) {
  const hintEl = document.getElementById('walkinMatchHint');
  const newFieldsEl = document.getElementById('walkinNewGuestFields');
  onsiteMatchedMember = member;

  const cohortText = member.cohort && member.cohort !== '**' ? `${member.cohort}屆` : '非校友／無屆數';
  if (hintEl) {
    hintEl.innerHTML = `
      <div class="bg-emerald-50 border border-emerald-200 rounded-xl p-3 flex items-center justify-between gap-2">
        <div>
          <p class="text-xs font-black text-emerald-800">✓ 已帶入在冊人員資料</p>
          <p class="text-[11px] font-bold text-emerald-700 mt-0.5">${escapeHtml(member.name)}（${escapeHtml(member.role || '一般會員(校友)')}・${escapeHtml(cohortText)}）</p>
        </div>
      </div>`;
  }
  if (newFieldsEl) newFieldsEl.classList.add('hidden');
}

async function submitOnsiteWalkinCheckin() {
  if (!currentCheckinOverviewData || !currentCheckinOverviewData.eventId) return;

  const name = (document.getElementById('walkinNameInput')?.value || '').trim();
  const tableId = document.getElementById('walkinTableSelect')?.value || '';
  const note = (document.getElementById('walkinNoteInput')?.value || '').trim();
  const submitBtn = document.getElementById('walkinSubmitBtn');

  if (!name) {
    alert('請輸入貴賓或校友姓名！');
    return;
  }

  let cohort = '';
  let role = '貴賓';
  if (onsiteMatchedMember) {
    cohort = onsiteMatchedMember.cohort || '';
    role = onsiteMatchedMember.role || '一般會員(校友)';
  } else {
    cohort = (document.getElementById('walkinCohortInput')?.value || '').trim();
    role = document.getElementById('walkinRoleSelect')?.value || '貴賓';
  }

  if (submitBtn) {
    submitBtn.disabled = true;
    submitBtn.innerText = '排位報到中...';
  }

  try {
    const result = await postAdminCheckinApi({
      action: 'onsiteWalkinCheckin',
      eventId: currentCheckinOverviewData.eventId,
      name: name,
      cohort: cohort,
      role: role,
      tableId: tableId,
      note: note
    });

    if (result.status === 'success') {
      if (result.isNewMember) onsiteMemberDirectoryCache = null;
      closeOnsiteWalkinModal();
      alert('✅ ' + (result.message || '已完成現場排位與報到！'));
      await loadAdminCheckinOverview();
    } else {
      alert('❌ ' + (result.message || '現場補登失敗，請稍後再試'));
    }
  } catch (e) {
    alert('❌ 連線異常，請稍後再試');
  } finally {
    if (submitBtn) {
      submitBtn.disabled = false;
      submitBtn.innerText = '確認排位並完成報到';
    }
  }
}

async function removeParticipantAction(eventId, guestName, tableId, seatNum, tableName, btnEl) {
  if (!eventId || !guestName) return;

  const seatDesc = tableId && seatNum ? `${tableName} 第 ${seatNum} 席` : (tableName || '未排桌名單');
  const warningMsg =
    `⚠️ 防呆警示：確定要移除此位參與者嗎？\n\n` +
    `・貴賓姓名：${guestName}\n` +
    `・目前席次：${seatDesc}\n\n` +
    `執行後將會：\n` +
    `1. 刪除此人於本場活動的報名與報到紀錄\n` +
    `2. 立即釋出該座位（並同步更新獨立桌次表）\n` +
    `3. 保留校友會會員名冊資料不受影響\n\n` +
    `確定要移除嗎？`;

  if (!confirm(warningMsg)) return;

  if (btnEl) {
    btnEl.disabled = true;
    btnEl.innerText = '移除中';
  }

  try {
    const result = await postAdminCheckinApi({
      action: 'removeEventParticipant',
      eventId: eventId,
      guestName: guestName,
      tableId: tableId || '',
      seatNum: seatNum || ''
    });

    if (result.status === 'success') {
      await loadAdminCheckinOverview();
    } else {
      alert('❌ ' + (result.message || '移除失敗，請稍後再試'));
      if (btnEl) { btnEl.disabled = false; btnEl.innerText = '移除'; }
    }
  } catch (e) {
    alert('❌ 連線異常，請稍後再試');
    if (btnEl) { btnEl.disabled = false; btnEl.innerText = '移除'; }
  }
}

async function adminAssistCheckin(eventId, guestName, tableName, seatNum, btnEl) {
  if (!eventId || !guestName) return;
  if (btnEl) { btnEl.disabled = true; btnEl.innerText = '處理中...'; }

  try {
    const result = await postAdminCheckinApi({
      action: 'submitCheckin',
      eventId: eventId,
      guestName: guestName,
      tableName: tableName,
      seatNum: seatNum,
      isSelf: false
    });
    if (result.status === 'success') {
      await loadAdminCheckinOverview();
    } else {
      alert('❌ ' + (result.message || '協助報到失敗'));
      if (btnEl) { btnEl.disabled = false; btnEl.innerText = '協助報到'; }
    }
  } catch (e) {
    alert('❌ 連線異常');
    if (btnEl) { btnEl.disabled = false; btnEl.innerText = '協助報到'; }
  }
}

async function adminUndoCheckin(eventId, guestName, btnEl) {
  if (!eventId || !guestName) return;
  if (!confirm(`確定要取消「${guestName}」的報到狀態並還原為未報到嗎？`)) return;
  if (btnEl) { btnEl.disabled = true; btnEl.innerText = '還原中...'; }

  try {
    const result = await postAdminCheckinApi({
      action: 'undoCheckin',
      eventId: eventId,
      guestName: guestName,
      isSelf: false
    });
    if (result.status === 'success') {
      await loadAdminCheckinOverview();
    } else {
      alert('❌ ' + (result.message || '取消失敗'));
      if (btnEl) { btnEl.disabled = false; btnEl.innerText = '取消報到'; }
    }
  } catch (e) {
    alert('❌ 連線異常');
    if (btnEl) { btnEl.disabled = false; btnEl.innerText = '取消報到'; }
  }
}
