// 檔案：admin_checkin.js (管理後台專屬：每桌報到狀態即時看板、協助報到與誤觸一鍵還原)

let currentCheckinOverviewData = null;
let adminCheckinFilterMode = 'all'; // 'all' | 'unchecked' | 'checked'
let adminCheckinSearchQuery = '';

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
    const response = await fetch(GAS_API_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      redirect: 'follow',
      body: JSON.stringify({
        action: 'getEventCheckinOverview',
        callerId: currentUserLineId,
        eventId: eventId
      })
    });
    const result = await response.json();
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
    <!-- 全場即時統計總覽條 -->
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

    <!-- 篩選與快速搜尋 -->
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

  // 渲染每桌報到狀態卡片
  if (data.hasSeating && Array.isArray(data.tables)) {
    let renderedTables = 0;
    data.tables.forEach(t => {
      const tableMatch = q && t.name.toLowerCase().includes(q);
      const filteredSeats = (t.seats || []).filter(s => {
        if (adminCheckinFilterMode === 'checked' && !s.isCheckedIn) return false;
        if (adminCheckinFilterMode === 'unchecked' && s.isCheckedIn) return false;
        if (q && !tableMatch && !s.rawName.toLowerCase().includes(q)) return false;
        return true;
      });

      if (filteredSeats.length === 0 && (q || adminCheckinFilterMode !== 'all')) return;
      renderedTables++;

      const isAllArrived = t.filledCount > 0 && t.checkedCount >= t.filledCount;
      const badgeClass = isAllArrived
        ? 'bg-emerald-600 text-white'
        : 'bg-[#1B2A4A] text-[#F2DCAB]';

      const seatsHtml = filteredSeats.length === 0
        ? '<p class="text-[11px] text-[#9E907C] py-2 text-center">本桌尚無排定名單</p>'
        : filteredSeats.map(s => {
            const vegBadge = s.note && s.note.includes('素食') ? '<span class="text-[10px] font-bold px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200">素</span>' : '';
            const kidBadge = s.note && s.note.includes('兒童') ? '<span class="text-[10px] font-bold px-1.5 py-0.5 rounded bg-sky-50 text-sky-700 border border-sky-200">童</span>' : '';
            const timeLabel = s.checkinTime ? s.checkinTime.slice(-5) : '';

            const actionBtn = s.isCheckedIn
              ? `<button type="button" onclick="adminUndoCheckin('${escapeJsAttr(data.eventId)}', '${escapeJsAttr(s.baseName)}', this)" class="shrink-0 px-2.5 py-1 rounded-lg bg-rose-50 text-rose-700 border border-rose-200 hover:bg-rose-100 text-[11px] font-bold transition" title="誤觸報到可點此還原">取消報到</button>`
              : `<button type="button" onclick="adminAssistCheckin('${escapeJsAttr(data.eventId)}', '${escapeJsAttr(s.baseName)}', '${escapeJsAttr(t.name)}', '${s.seatNum}', this)" class="shrink-0 px-2.5 py-1 rounded-lg bg-[#1B2A4A] text-[#F2DCAB] hover:bg-[#273B66] text-[11px] font-bold transition">協助報到</button>`;

            return `
              <div class="flex items-center justify-between gap-2 py-2 border-b border-[#F2EDE4] last:border-b-0">
                <div class="flex items-center gap-2 min-w-0">
                  <span class="w-5 h-5 rounded-full text-[10px] font-black flex items-center justify-center shrink-0 ${s.isCheckedIn ? 'bg-emerald-600 text-white' : 'bg-[#F5F2EC] text-[#8C7E6A]'}">${s.seatNum}</span>
                  <div class="min-w-0">
                    <div class="text-xs font-bold text-[#1B2A4A] truncate flex items-center gap-1">${escapeHtml(s.rawName)} ${vegBadge}${kidBadge}</div>
                    <div class="text-[10px] font-bold ${s.isCheckedIn ? 'text-emerald-700' : 'text-[#9E907C]'}">${s.isCheckedIn ? `✓ 已報到${timeLabel ? ` (${escapeHtml(timeLabel)})` : ''}` : '尚未報到'}</div>
                  </div>
                </div>
                ${actionBtn}
              </div>`;
          }).join('');

      html += `
        <div class="bg-white rounded-2xl border ${isAllArrived ? 'border-emerald-300' : 'border-[#E6DDD0]'} overflow-hidden shadow-sm">
          <div class="px-4 py-2.5 bg-[#FAF8F5] border-b border-[#EFE9DF] flex items-center justify-between gap-2">
            <span class="font-black text-sm text-[#1B2A4A]">${escapeHtml(t.name)}</span>
            <span class="text-[11px] font-bold px-2.5 py-0.5 rounded-full ${badgeClass}">已報到 ${t.checkedCount} / ${t.filledCount} 位</span>
          </div>
          <div class="px-4 py-1 divide-y divide-[#F2EDE4]">${seatsHtml}</div>
        </div>`;
    });

    if (renderedTables === 0 && (q || adminCheckinFilterMode !== 'all')) {
      html += `<p class="text-xs text-[#9E907C] text-center py-3">無符合篩選條件的桌次名單</p>`;
    }
  }

  // 非桌次活動或未排桌的報名／現場補登名單
  const filteredExtra = (data.extraRecords || []).filter(rec => {
    if (adminCheckinFilterMode === 'checked' && !rec.isCheckedIn) return false;
    if (adminCheckinFilterMode === 'unchecked' && rec.isCheckedIn) return false;
    if (q && !rec.name.toLowerCase().includes(q)) return false;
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

          return `
            <div class="flex items-center justify-between gap-2 py-2 border-b border-[#F2EDE4] last:border-b-0">
              <div class="min-w-0">
                <div class="text-xs font-bold text-[#1B2A4A] truncate">${escapeHtml(rec.name)} ${rec.cohort ? `<span class="text-[#8C7E6A] font-normal">(${escapeHtml(rec.cohort)}屆)</span>` : ''}</div>
                <div class="text-[10px] font-bold ${rec.isCheckedIn ? 'text-emerald-700' : 'text-[#9E907C]'}">${rec.isCheckedIn ? `✓ 已報到${timeLabel ? ` (${escapeHtml(timeLabel)})` : ''}` : '尚未報到'}</div>
              </div>
              ${btnHtml}
            </div>`;
        }).join('');

    html += `
      <div class="bg-white rounded-2xl border border-[#E6DDD0] p-4 space-y-3 shadow-sm">
        <div class="flex items-center justify-between">
          <span class="font-black text-xs text-[#1B2A4A]">${data.hasSeating ? '未排桌／臨時補登名單' : '現場貴賓補登與報到名單'}</span>
          <span class="text-[11px] font-bold text-[#A8894D]">${data.summary.extraCheckedIn} / ${data.summary.extraCount} 位</span>
        </div>
        <div class="flex gap-2">
          <input type="text" id="adminWalkinGuestInput" placeholder="輸入臨時貴賓姓名直接補登報到..." class="flex-1 border border-[#DFD5C5] bg-[#FAF8F5] px-3 py-2 rounded-xl text-xs font-bold text-[#1B2A4A] outline-none focus:border-[#B89758]">
          <button type="button" onclick="adminWalkinCheckin('${escapeJsAttr(data.eventId)}')" class="shrink-0 bg-[#1B2A4A] text-[#F2DCAB] px-3 py-2 rounded-xl text-xs font-bold">補登報到</button>
        </div>
        <div>${extraListHtml}</div>
      </div>`;
  }

  bodyEl.innerHTML = html;
}

async function adminAssistCheckin(eventId, guestName, tableName, seatNum, btnEl) {
  if (!eventId || !guestName) return;
  if (btnEl) { btnEl.disabled = true; btnEl.innerText = '處理中...'; }

  try {
    const response = await fetch(GAS_API_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      redirect: 'follow',
      body: JSON.stringify({
        action: 'submitCheckin',
        callerId: currentUserLineId,
        eventId: eventId,
        guestName: guestName,
        tableName: tableName,
        seatNum: seatNum,
        isSelf: false
      })
    });
    const result = await response.json();
    if (result.status === 'success') {
      await loadAdminCheckinOverview();
    } else {
      alert("❌ " + (result.message || "協助報到失敗"));
      if (btnEl) { btnEl.disabled = false; btnEl.innerText = '協助報到'; }
    }
  } catch (e) {
    alert("❌ 連線異常");
    if (btnEl) { btnEl.disabled = false; btnEl.innerText = '協助報到'; }
  }
}

async function adminUndoCheckin(eventId, guestName, btnEl) {
  if (!eventId || !guestName) return;
  if (!confirm(`確定要取消「${guestName}」的報到狀態並還原為未報到嗎？`)) return;
  if (btnEl) { btnEl.disabled = true; btnEl.innerText = '還原中...'; }

  try {
    const response = await fetch(GAS_API_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      redirect: 'follow',
      body: JSON.stringify({
        action: 'undoCheckin',
        callerId: currentUserLineId,
        eventId: eventId,
        guestName: guestName,
        isSelf: false
      })
    });
    const result = await response.json();
    if (result.status === 'success') {
      await loadAdminCheckinOverview();
    } else {
      alert("❌ " + (result.message || "取消失敗"));
      if (btnEl) { btnEl.disabled = false; btnEl.innerText = '取消報到'; }
    }
  } catch (e) {
    alert("❌ 連線異常");
    if (btnEl) { btnEl.disabled = false; btnEl.innerText = '取消報到'; }
  }
}

async function adminWalkinCheckin(eventId) {
  const inputEl = document.getElementById('adminWalkinGuestInput');
  const name = inputEl ? inputEl.value.trim() : '';
  if (!name) { alert("請先輸入貴賓姓名！"); return; }
  await adminAssistCheckin(eventId, name, '', '', null);
}
