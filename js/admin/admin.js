// 檔案：js/admin/admin.js (核心管理模組：20項職務、活動管理、貼紙列印中心入口、QR立牌與問卷統計)

const ALL_ROLE_LIST = [
  '一般會員(校友)', '理事長', '副理事長', '榮譽理事長', '友會理事長',
  '常務監事', '常務理事', '監事', '理事',
  '校友顧問', '特別顧問', '顧問',
  '校長', '會長',
  '執行長', '策略長', '總幹事', '副總幹事', '幹部',
  '貴賓'
];

const AUTO_ADMIN_ROLES = ['理事長', '執行長', '策略長', '總幹事', '副總幹事', '幹部'];

function openLabelStudio(eventId) {
  const qs = eventId ? `?eventId=${encodeURIComponent(eventId)}` : '';
  window.location.href = `labels.html${qs}`;
}

function openLabelStudioFromSeating() {
  const evtId = (typeof currentSeatingEventId !== 'undefined' && currentSeatingEventId) ? currentSeatingEventId : '';
  openLabelStudio(evtId);
}

function getAdminTokenSafe() {
  try {
    if (typeof liff !== 'undefined' && typeof liff.getIDToken === 'function') {
      return liff.getIDToken() || '';
    }
  } catch (e) {}
  return '';
}

async function postAdminApi(payload) {
  const fullPayload = Object.assign({
    callerId: currentUserLineId,
    idToken: getAdminTokenSafe()
  }, payload);

  const response = await fetch(GAS_API_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    redirect: 'follow',
    body: JSON.stringify(fullPayload)
  });
  return await response.json();
}

function normalizeTargetRoleLabel(role) {
  const r = String(role || '').trim();
  if (r === '校友會成員') return '校友會理監事、顧問及幹部';
  return r || '全體';
}

function formatDateForInput(rawVal) {
  if (!rawVal) return '';
  const str = String(rawVal).trim();
  if (str.endsWith('Z') || /[+-]\d{2}:\d{2}$/.test(str)) {
    const d = new Date(str);
    if (!isNaN(d.getTime())) {
      const pad = n => String(n).padStart(2, '0');
      return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
    }
  }
  return str.replace(/\//g, '-').replace(' ', 'T').slice(0, 16);
}

function escapeJsAttr(str) {
  if (str === null || str === undefined) return '';
  return escapeHtml(String(str).replace(/\\/g, '\\\\').replace(/'/g, "\\'"));
}

let isSyncingSearchCohortLabels = false;
function syncSearchCohortLabels() {
  if (isSyncingSearchCohortLabels) return;
  const searchSelect = document.getElementById('searchCohort');
  if (!searchSelect || searchSelect.options.length === 0) return;

  isSyncingSearchCohortLabels = true;
  try {
    const userSelect = document.getElementById('userCohort');
    const labelMap = {};
    if (userSelect && userSelect.options.length > 0) {
      Array.from(userSelect.options).forEach(opt => {
        if (opt.value) labelMap[opt.value] = opt.textContent;
      });
    }

    Array.from(searchSelect.options).forEach(opt => {
      const val = String(opt.value || '').trim();
      if (!val) return;
      if (labelMap[val]) {
        opt.textContent = labelMap[val];
      } else if (val === '**') {
        opt.textContent = '非校友 / 貴賓 (**)';
      } else if (/^\d+$/.test(val)) {
        const n = parseInt(val, 10);
        opt.textContent = `第 ${n} 屆 (民國 ${n + 28} 年 / ${n + 1939} 畢業)`;
      }
    });
  } finally {
    isSyncingSearchCohortLabels = false;
  }
}

(function initSearchCohortObserver() {
  const searchSelect = document.getElementById('searchCohort');
  if (searchSelect && typeof MutationObserver !== 'undefined') {
    const observer = new MutationObserver(() => syncSearchCohortLabels());
    observer.observe(searchSelect, { childList: true });
  }
  syncSearchCohortLabels();
  window.addEventListener('load', syncSearchCohortLabels);
})();

async function claimAdmin() {
  if (!confirm('確定綁定為首位系統管理員嗎？\n(請確認上方基本資料已經儲存完畢)')) return;
  document.getElementById('loadingView').classList.remove('hidden');
  try {
    const result = await postAdminApi({ action: 'claimAdmin', lineUserId: currentUserLineId });
    if (result.status === 'success') {
      alert('👑 恭喜成為系統管理員。');
      location.reload();
    } else {
      alert('❌ 失敗：' + (result.message || '無法綁定'));
      document.getElementById('loadingView').classList.add('hidden');
    }
  } catch (err) {
    alert('❌ 連線異常，請稍後再試');
    document.getElementById('loadingView').classList.add('hidden');
  }
}

async function searchMemberBtn() {
  const keyword = document.getElementById('searchKeyword').value;
  if (!keyword) return;
  await executeSearch('searchMember', { keyword: keyword });
}

async function searchByCohortBtn() {
  const cohort = document.getElementById('searchCohort').value;
  if (!cohort) return;
  await executeSearch('searchByCohort', { cohort: cohort });
}

async function executeSearch(action, params) {
  const resDiv = document.getElementById('searchResults');
  resDiv.innerHTML = '<p class="text-sm text-gray-500 text-center">搜尋中...</p>';
  resDiv.classList.remove('hidden');
  try {
    const result = await postAdminApi(Object.assign({ action: action }, params));
    if (result.status === 'success') {
      if (!result.results || result.results.length === 0) {
        resDiv.innerHTML = '<p class="text-sm text-red-500 text-center">找不到會員</p>';
        return;
      }
      resDiv.innerHTML = '';
      result.results.forEach(m => {
        let normalizedRole = m.role || '一般會員(校友)';
        if (normalizedRole === '名譽理事長') normalizedRole = '榮譽理事長';
        if (normalizedRole === '幹部(管理員)') normalizedRole = '幹部';

        const roleOptions = ALL_ROLE_LIST.map(r =>
          `<option value="${r}" ${normalizedRole === r ? 'selected' : ''}>${r}</option>`
        ).join('');

        const grantBtnHtml = `<button onclick="grantAdminAction('${escapeJsAttr(m.lineUserId)}', '${escapeJsAttr(m.name)}')" class="mt-2 w-full bg-purple-100 text-purple-800 border border-purple-300 font-bold py-2 rounded text-sm">👑 授予系統管理員權限</button>`;
        resDiv.innerHTML += `
          <div class="bg-gray-50 p-4 rounded-lg border border-gray-200">
            <div class="flex justify-between items-center mb-2">
              <span class="font-bold text-blue-900">${escapeHtml(m.name)}</span>
              <div>
                <button onclick="viewMemberProfileAdmin('${escapeJsAttr(m.lineUserId)}')" class="bg-blue-600 text-white px-2 py-1 rounded text-xs font-bold mr-2">👁️ 檢視資料</button>
                <span class="text-xs font-mono bg-blue-100 text-blue-800 px-2 py-1 rounded">${escapeHtml(m.uniqueId)}</span>
              </div>
            </div>
            <div class="flex gap-2">
              <select id="roleSelect_${escapeHtml(m.uniqueId)}" class="flex-1 border p-2 rounded text-sm outline-none">${roleOptions}</select>
              <button onclick="updateRoleAction('${escapeJsAttr(m.lineUserId)}', '${escapeJsAttr(m.uniqueId)}')" class="bg-slate-700 text-white px-3 py-2 rounded text-sm font-bold">更新</button>
            </div>
            ${grantBtnHtml}
          </div>`;
      });
    } else {
      resDiv.innerHTML = `<p class="text-sm text-red-500 text-center">${escapeHtml(result.message || '搜尋失敗')}</p>`;
    }
  } catch (err) {
    resDiv.innerHTML = '<p class="text-sm text-red-500 text-center">搜尋錯誤，請稍後再試</p>';
  }
}

async function viewMemberProfileAdmin(targetLineId) {
  document.getElementById('loadingView').classList.remove('hidden');
  try {
    const result = await postAdminApi({ action: 'getMemberDetailsAdmin', targetLineId: targetLineId });
    document.getElementById('loadingView').classList.add('hidden');
    if (result.status === 'success') {
      const p = result.profile;
      document.getElementById('adminProfileContent').innerHTML = `
        <p><b>姓名：</b>${escapeHtml(p.name)} (${escapeHtml(p.gender)})</p>
        <p><b>代碼：</b>${escapeHtml(p.uniqueId)}</p>
        <p><b>電話：</b>${escapeHtml(p.phone)}</p>
        <p><b>學號：</b>${escapeHtml(p.studentId || '無')}</p>
        <hr class="my-2">
        <p><b>信箱：</b>${escapeHtml(p.email || '未提供')}</p>
        <p><b>地址：</b>${escapeHtml(p.address || '未提供')}</p>
        <p><b>產業：</b>${escapeHtml(p.industry || '未提供')}</p>
        <p><b>單位：</b>${escapeHtml(p.company || '未提供')}</p>
        <p><b>職稱：</b>${escapeHtml(p.jobTitle || '未提供')}</p>
      `;
      document.getElementById('adminProfileModal').classList.remove('hidden');
    } else {
      alert('❌ ' + (result.message || '讀取失敗'));
    }
  } catch (e) {
    document.getElementById('loadingView').classList.add('hidden');
    alert('❌ 讀取錯誤，請稍後再試');
  }
}

async function updateRoleAction(targetLineId, uniqueId) {
  const newRole = document.getElementById(`roleSelect_${uniqueId}`).value;
  const adminHint = AUTO_ADMIN_ROLES.includes(newRole)
    ? '\n（提醒：此職務將自動具備系統管理員與幹部權限）'
    : '';
  if (!confirm(`變更身分標籤為「${newRole}」嗎？${adminHint}`)) return;

  try {
    const result = await postAdminApi({
      action: 'updateMemberRole',
      targetLineId: targetLineId,
      newRole: newRole
    });
    if (result.status === 'success') alert('✅ 更新成功！');
    else alert('❌ ' + (result.message || '更新失敗'));
  } catch (err) {
    alert('❌ 發生錯誤，請稍後再試');
  }
}

async function grantAdminAction(targetLineId, name) {
  if (!confirm(`授予「${name}」管理員權限嗎？`)) return;
  try {
    const result = await postAdminApi({ action: 'grantAdmin', targetLineId: targetLineId });
    if (result.status === 'success') alert('✅ 授權成功！');
    else alert('❌ 失敗：' + (result.message || '無法授權'));
  } catch (err) {
    alert('❌ 發生錯誤，請稍後再試');
  }
}

window.adminEvents = [];
window.editingEventId = null;

async function loadAdminEvents() {
  syncSearchCohortLabels();
  const container = document.getElementById('adminEventsContainer');
  if (container) container.innerHTML = '<p class="text-sm text-gray-500">載入中...</p>';

  try {
    const result = await postAdminApi({ action: 'getEvents' });
    if (result.status === 'success') {
      window.adminEvents = result.events || [];

      if (typeof syncAdminCheckinEventSelect === 'function') {
        syncAdminCheckinEventSelect(window.adminEvents);
      }

      if (!container) return;
      container.innerHTML = '';
      if (window.adminEvents.length === 0) {
        container.innerHTML = '<p class="text-sm text-gray-500">目前無活動</p>';
        return;
      }

      window.adminEvents.forEach(evt => {
        const isPinned = !!evt.isPinned;
        const isSurvey = String(evt.type || '').includes('問卷') || String(evt.type || '').includes('投票');
        const displayTargetRole = normalizeTargetRoleLabel(evt.targetRoles);
        const capBadge = Number(evt.maxCapacity) > 0
          ? `<span class="inline-block bg-amber-50 text-amber-800 border border-amber-200 text-[10px] font-bold px-2 py-0.5 rounded-full ml-1">上限 ${Number(evt.maxCapacity)} 人</span>`
          : '';

        const pinBadgeHtml = isPinned
          ? '<span class="inline-block bg-[#1B2A4A] text-[#F2DCAB] border border-[#C8A96E] text-[10px] font-bold px-2 py-0.5 rounded-full mr-1.5">📌 置頂中</span>'
          : '';
        const pinBtnHtml = `<button onclick="togglePinEventAction('${escapeJsAttr(evt.id)}', ${!isPinned})" class="flex-1 ${isPinned ? 'bg-[#1B2A4A] text-[#F2DCAB]' : 'bg-[#FAF8F5] text-[#1B2A4A] border border-[#C8A96E]'} px-3 py-2 rounded-xl text-xs font-bold shadow-sm hover:opacity-90 transition">${isPinned ? '取消置頂' : '📌 設為置頂'}</button>`;

        const seatingBtn = String(evt.type || '').includes('聚餐')
          ? `<button onclick="openSeatingManager('${escapeJsAttr(evt.id)}', '${escapeJsAttr(evt.title)}')" class="w-full bg-[#1B2A4A] text-[#F2DCAB] px-3 py-2.5 rounded-xl text-sm font-bold shadow-sm mt-2 hover:bg-[#253860]">🍽️ 進入桌次安排系統</button>`
          : '';
        const labelBtn = !isSurvey
          ? `<button onclick="openLabelStudio('${escapeJsAttr(evt.id)}')" class="w-full bg-purple-700 text-white px-3 py-2.5 rounded-xl text-sm font-bold shadow-sm mt-2 hover:bg-purple-800">🏷️ 80×80mm 貼紙列印中心</button>`
          : '';
        const checkinMonitorBtn = !isSurvey
          ? `<button onclick="openAdminCheckinMonitor('${escapeJsAttr(evt.id)}')" class="w-full bg-[#A8894D] text-white px-3 py-2.5 rounded-xl text-sm font-bold shadow-sm mt-2 hover:bg-[#8F733E]">📋 檢視每桌報到狀態／現場調度</button>`
          : '';
        const qrBtn = !isSurvey
          ? `<button onclick="openCheckinQrModal('${escapeJsAttr(evt.id)}', '${escapeJsAttr(evt.title)}')" class="w-full bg-indigo-50 text-indigo-800 border border-indigo-200 px-3 py-2 rounded-xl text-xs font-bold shadow-sm mt-2 hover:bg-indigo-100">📱 匯出現場報到 QR 立牌</button>`
          : '';
        const resultBtn = `<button onclick="viewEventResults('${escapeJsAttr(evt.id)}', '${escapeJsAttr(String(evt.date).substring(0, 4))}', '${escapeJsAttr(evt.title)}', '${escapeJsAttr(evt.type)}')" class="w-full bg-teal-700 text-white px-3 py-2.5 rounded-xl text-sm font-bold shadow-sm mt-2 hover:bg-teal-800">📊 檢視參與/結果</button>`;
        const actionHtml = `
          <div class="flex gap-2 mt-2">
            ${pinBtnHtml}
            <button onclick="editEventAction('${escapeJsAttr(evt.id)}')" class="flex-1 bg-amber-100 text-amber-800 px-3 py-2 rounded-xl text-xs font-bold shadow-sm hover:bg-amber-200">✏️ 編輯</button>
            <button onclick="deleteEventAction('${escapeJsAttr(evt.id)}', '${escapeJsAttr(evt.title)}')" class="flex-1 bg-red-100 text-red-700 px-3 py-2 rounded-xl text-xs font-bold shadow-sm hover:bg-red-200">🗑️ 刪除</button>
          </div>`;

        container.innerHTML += `
          <div class="border ${isPinned ? 'border-[#C8A96E]' : 'border-[#E6DDD0]'} p-4 rounded-2xl bg-white mb-3 shadow-sm">
            <div class="font-bold text-[#1B2A4A] text-base flex items-center flex-wrap gap-y-1">${pinBadgeHtml}<span>${escapeHtml(evt.title || '未命名')}</span>${capBadge}</div>
            <div class="text-xs text-[#8C7E6A] mt-1">📅 ${escapeHtml(String(evt.date || '').replace('T', ' '))} | 📍 ${escapeHtml(evt.location || '無')}</div>
            <div class="text-xs text-[#8C7E6A] mt-1">🏷️ ${escapeHtml(evt.type || '活動')} | 👥 ${escapeHtml(displayTargetRole)}</div>
            ${seatingBtn}
            ${labelBtn}
            ${checkinMonitorBtn}
            ${qrBtn}
            ${resultBtn}
            ${actionHtml}
          </div>`;
      });
    }
  } catch (e) {
    if (container) container.innerHTML = '<p class="text-sm text-rose-600">載入失敗，請重試</p>';
  }
}

async function togglePinEventAction(eventId, targetPinState) {
  document.getElementById('loadingView').classList.remove('hidden');
  try {
    const result = await postAdminApi({
      action: 'toggleEventPin',
      eventId: eventId,
      isPinned: targetPinState
    });
    document.getElementById('loadingView').classList.add('hidden');
    if (result.status === 'success') {
      alert('✅ ' + result.message);
      loadAdminEvents();
      if (typeof loadEvents === 'function') loadEvents();
    } else {
      alert('❌ ' + (result.message || '操作失敗'));
    }
  } catch (e) {
    document.getElementById('loadingView').classList.add('hidden');
    alert('❌ 連線錯誤');
  }
}

function editEventAction(eventId) {
  try {
    const evt = window.adminEvents.find(e => e.id === eventId);
    if (!evt) return;

    if (typeof switchAdminSubTab === 'function') switchAdminSubTab('general');
    window.editingEventId = eventId;

    document.getElementById('createEventFormTitle').innerText = `編輯活動修改 (ID: ${eventId.slice(-4)})`;
    const btn = document.getElementById('createEventBtn');
    btn.innerText = '💾 儲存修改';
    btn.className = 'w-full bg-[#253860] text-[#F2DCAB] font-black py-4 rounded-2xl shadow-lg mt-4 text-base tracking-[0.14em] hover:brightness-110 transition active:scale-[0.98]';

    document.getElementById('evTitle').value = evt.title || '';
    document.getElementById('evType').value = evt.type || '';
    document.getElementById('evDate').value = formatDateForInput(evt.date);
    document.getElementById('evDeadline').value = formatDateForInput(evt.deadline);
    document.getElementById('evLoc').value = evt.location || '';
    document.getElementById('evRole').value = normalizeTargetRoleLabel(evt.targetRoles);
    if (document.getElementById('evMaxCapacity')) {
      document.getElementById('evMaxCapacity').value = Number(evt.maxCapacity) > 0 ? Number(evt.maxCapacity) : '';
    }
    toggleRoleInput();
    document.getElementById('evCohort').value = (evt.targetCohorts !== '全部' && evt.targetCohorts !== '不適用') ? (evt.targetCohorts || '') : '';
    if (document.getElementById('evPinned')) document.getElementById('evPinned').checked = !!evt.isPinned;
    document.getElementById('evContent').value = evt.content || '';

    selectedImages = evt.imageUrls ? String(evt.imageUrls).split(',').filter(u => u !== '') : [];
    if (typeof renderImagePreviews === 'function') renderImagePreviews();

    document.getElementById('votingOptionsContainer').innerHTML = '';
    votingOptionsCount = 0;
    toggleAdminVotingSection();

    const safeType = String(evt.type || '');
    if ((safeType.includes('問卷') || safeType.includes('投票')) && evt.extraData) {
      let options = [];
      try {
        const parsed = JSON.parse(evt.extraData);
        options = Array.isArray(parsed) ? parsed : [];
      } catch (e) {}
      options.forEach(opt => {
        if (typeof opt === 'object') addVotingOptionUI(opt);
      });
    }

    document.getElementById('createEventForm').scrollIntoView({ behavior: 'smooth' });
  } catch (e) {
    alert('載入編輯資料時發生錯誤，請重新整理後再試');
  }
}

async function deleteEventAction(eventId, title) {
  if (!confirm(`⚠️ 確定要永久刪除活動「${title}」嗎？\n\n這會將活動從前台撤下，但系統會安全保留報名歷史以防萬一。`)) return;
  document.getElementById('loadingView').classList.remove('hidden');
  try {
    const result = await postAdminApi({ action: 'deleteEvent', eventId: eventId });
    document.getElementById('loadingView').classList.add('hidden');
    if (result.status === 'success') {
      alert('✅ 已成功刪除活動！');
      loadAdminEvents();
      if (typeof loadEvents === 'function') loadEvents();
    } else {
      alert('❌ 刪除失敗：' + (result.message || '請稍後再試'));
    }
  } catch (e) {
    document.getElementById('loadingView').classList.add('hidden');
    alert('❌ 連線錯誤');
  }
}

async function viewEventResults(eventId, year, title, type) {
  document.getElementById('resultModalTitle').innerText = title + ' (統計)';
  const content = document.getElementById('resultModalContent');
  content.innerHTML = '<p class="text-center text-gray-500 py-4">載入數據中...</p>';
  document.getElementById('adminEventResultModal').classList.remove('hidden');

  try {
    const result = await postAdminApi({ action: 'getEventResults', eventId: eventId, year: year, type: type });
    if (result.status === 'success') {
      if (result.total === 0) {
        content.innerHTML = '<p class="text-center text-gray-500 py-4">目前尚無任何紀錄</p>';
        return;
      }
      content.innerHTML = `<p class="text-sm font-bold text-gray-700 mb-4 bg-gray-100 p-2 rounded">總計參與/作答數：${result.total} 筆</p>`;

      const sortedData = Object.entries(result.data).sort((a, b) => b[1] - a[1]);
      let currentQuestion = '';
      const safeType = String(type || '');

      sortedData.forEach(item => {
        const fullStr = String(item[0]);
        const count = item[1];

        if (safeType.includes('問卷') || safeType.includes('投票')) {
          const match = fullStr.match(/^\[(.*?)\]\s*(.*)$/);
          if (match) {
            const qTitle = match[1];
            const ansStr = match[2];
            if (qTitle !== currentQuestion) {
              content.innerHTML += `<div class="mt-4 mb-2 p-2 bg-purple-100 rounded-lg text-sm text-purple-900 font-black border border-purple-200">📌 Q: ${escapeHtml(qTitle)}</div>`;
              currentQuestion = qTitle;
            }
            if (!ansStr.match(/^[A-Z]\./)) {
              content.innerHTML += `<div class="mb-2 p-2 bg-purple-50 rounded text-sm text-gray-800 font-bold whitespace-pre-wrap ml-2 border-l-4 border-purple-400">${escapeHtml(ansStr)} <span class="text-blue-700 text-xs">(${count}人)</span></div>`;
            } else {
              const pct = Math.round((count / result.total) * 100);
              content.innerHTML += `
                <div class="mb-3 ml-2">
                  <div class="flex justify-between text-sm font-bold text-slate-700 mb-1">
                    <span>${escapeHtml(ansStr)}</span><span class="text-blue-700">${count}票 (${pct}%)</span>
                  </div>
                  <div class="w-full bg-gray-200 rounded-full h-3">
                    <div class="bg-blue-600 h-3 rounded-full" style="width: ${pct}%"></div>
                  </div>
                </div>`;
            }
          }
        } else {
          const pct = Math.round((count / result.total) * 100);
          content.innerHTML += `
            <div class="mb-3">
              <div class="flex justify-between text-sm font-bold text-slate-700 mb-1">
                <span>${escapeHtml(fullStr)}</span><span class="text-blue-700">${count}票 (${pct}%)</span>
              </div>
              <div class="w-full bg-gray-200 rounded-full h-3">
                <div class="bg-blue-600 h-3 rounded-full" style="width: ${pct}%"></div>
              </div>
            </div>`;
        }
      });
    } else {
      content.innerHTML = '<p class="text-center text-red-500 py-4">讀取失敗</p>';
    }
  } catch (e) {
    content.innerHTML = '<p class="text-center text-red-500 py-4">發生錯誤</p>';
  }
}
