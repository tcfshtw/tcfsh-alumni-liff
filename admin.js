// 檔案：admin.js (v32.0 桌次新增 +伉儷/+家眷 快捷鍵(限1位) + 外部來賓自動建檔)

async function claimAdmin() {
  if(!confirm("確定綁定為首位系統管理員嗎？\n(請確認上方基本資料已經儲存完畢)")) return;
  document.getElementById('loadingView').classList.remove('hidden');
  try {
    const response = await fetch(GAS_API_URL, { method: 'POST', body: JSON.stringify({ action: 'claimAdmin', lineUserId: currentUserLineId }) });
    const result = await response.json();
    if (result.status === 'success') { alert("👑 恭喜成為系統管理員。"); location.reload(); } else { alert("❌ 失敗: " + result.message); document.getElementById('loadingView').classList.add('hidden'); }
  } catch(err) { alert("❌ 錯誤"); document.getElementById('loadingView').classList.add('hidden'); }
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
  resDiv.innerHTML = '<p class="text-sm text-gray-500 text-center">搜尋中...</p>'; resDiv.classList.remove('hidden');
  try {
    const payload = Object.assign({ action: action, callerId: currentUserLineId }, params);
    const response = await fetch(GAS_API_URL, { method: 'POST', body: JSON.stringify(payload) });
    const result = await response.json();
    if (result.status === 'success') {
      if(result.results.length === 0) { resDiv.innerHTML = '<p class="text-sm text-red-500 text-center">找不到會員</p>'; return; }
      resDiv.innerHTML = '';
      result.results.forEach(m => {
        const roleOptions = ['一般會員(校友)', '理事長', '副理事長', '名譽理事長', '友會理事長', '常務監事', '常務理事', '監事', '理事', '顧問', '校長', '會長', '幹部', '幹部(管理員)'].map(r => `<option value="${r}" ${m.role === r ? 'selected' : ''}>${r}</option>`).join('');
        const grantBtnHtml = `<button onclick="grantAdminAction('${m.lineUserId}', '${escapeHtml(m.name)}')" class="mt-2 w-full bg-purple-100 text-purple-800 border border-purple-300 font-bold py-2 rounded text-sm">👑 授予系統管理員權限</button>`;
        resDiv.innerHTML += `
          <div class="bg-gray-50 p-4 rounded-lg border border-gray-200">
            <div class="flex justify-between items-center mb-2">
              <span class="font-bold text-blue-900">${escapeHtml(m.name)}</span>
              <div>
                <button onclick="viewMemberProfileAdmin('${m.lineUserId}')" class="bg-blue-600 text-white px-2 py-1 rounded text-xs font-bold mr-2">👁️ 檢視資料</button>
                <span class="text-xs font-mono bg-blue-100 text-blue-800 px-2 py-1 rounded">${escapeHtml(m.uniqueId)}</span>
              </div>
            </div>
            <div class="flex gap-2"><select id="roleSelect_${m.uniqueId}" class="flex-1 border p-2 rounded text-sm outline-none">${roleOptions}</select><button onclick="updateRoleAction('${m.lineUserId}', '${m.uniqueId}')" class="bg-slate-700 text-white px-3 py-2 rounded text-sm font-bold">更新</button></div>
            ${grantBtnHtml}
          </div>`;
      });
    }
  } catch(err) { resDiv.innerHTML = '<p class="text-sm text-red-500 text-center">搜尋錯誤</p>'; }
}

async function viewMemberProfileAdmin(targetLineId) {
  document.getElementById('loadingView').classList.remove('hidden');
  try {
    const response = await fetch(GAS_API_URL, { method: 'POST', body: JSON.stringify({ action: 'getMemberDetailsAdmin', callerId: currentUserLineId, targetLineId: targetLineId }) });
    const result = await response.json();
    document.getElementById('loadingView').classList.add('hidden');
    if (result.status === 'success') {
      const p = result.profile;
      document.getElementById('adminProfileContent').innerHTML = `
        <p><b>姓名：</b>${escapeHtml(p.name)} (${escapeHtml(p.gender)})</p><p><b>代碼：</b>${escapeHtml(p.uniqueId)}</p>
        <p><b>電話：</b>${escapeHtml(p.phone)}</p><p><b>學號：</b>${escapeHtml(p.studentId || '無')}</p>
        <hr class="my-2"><p><b>信箱：</b>${escapeHtml(p.email || '未提供')}</p><p><b>地址：</b>${escapeHtml(p.address || '未提供')}</p>
        <p><b>產業：</b>${escapeHtml(p.industry || '未提供')}</p><p><b>單位：</b>${escapeHtml(p.company || '未提供')}</p><p><b>職稱：</b>${escapeHtml(p.jobTitle || '未提供')}</p>
      `;
      document.getElementById('adminProfileModal').classList.remove('hidden');
    } else { alert("❌ " + result.message); }
  } catch(e) { document.getElementById('loadingView').classList.add('hidden'); alert("❌ 讀取錯誤"); }
}

async function updateRoleAction(targetLineId, uniqueId) {
  const newRole = document.getElementById(`roleSelect_${uniqueId}`).value;
  if(!confirm(`變更身分標籤為「${newRole}」嗎？`)) return;
  try {
    const response = await fetch(GAS_API_URL, { method: 'POST', body: JSON.stringify({ action: 'updateMemberRole', callerId: currentUserLineId, targetLineId: targetLineId, newRole: newRole }) });
    const result = await response.json();
    if (result.status === 'success') alert("✅ 更新成功！"); else alert("❌ 失敗");
  } catch(err) { alert("❌ 發生錯誤"); }
}

async function grantAdminAction(targetLineId, name) {
  if(!confirm(`授予「${name}」管理員權限嗎？`)) return;
  try {
    const response = await fetch(GAS_API_URL, { method: 'POST', body: JSON.stringify({ action: 'grantAdmin', callerId: currentUserLineId, targetLineId: targetLineId }) });
    const result = await response.json();
    if (result.status === 'success') alert("✅ 授權成功！"); else alert("❌ 失敗: " + result.message);
  } catch(err) { alert("❌ 發生錯誤"); }
}

// 🌟 理監事／顧問 Excel 批次匯入引擎
let pendingBoardMembers = [];

function detectColumnIndex(headerRow, candidateKeys) {
  for (let cKey of candidateKeys) {
    const idx = headerRow.findIndex(h => String(h || '').trim().includes(cKey));
    if (idx !== -1) return idx;
  }
  return -1;
}

function handleBoardExcelFile(event) {
  const file = event.target.files[0];
  if (!file) return;
  if (typeof XLSX === 'undefined') {
    alert("❌ Excel 解析元件尚未載入，請重新整理網頁後再試。");
    return;
  }

  const reader = new FileReader();
  reader.onload = function(e) {
    try {
      const data = new Uint8Array(e.target.result);
      const workbook = XLSX.read(data, { type: 'array' });
      const firstSheet = workbook.Sheets[workbook.SheetNames[0]];
      const matrix = XLSX.utils.sheet_to_json(firstSheet, { header: 1, defval: '' });

      let headerRowIdx = -1;
      for (let i = 0; i < Math.min(matrix.length, 15); i++) {
        const row = matrix[i];
        if (Array.isArray(row) && row.some(cell => String(cell || '').trim().includes('姓名'))) {
          headerRowIdx = i;
          break;
        }
      }

      if (headerRowIdx === -1) {
        alert("⚠️ 檔案前 15 列中找不到包含「姓名」的標題列，請確認檔案格式。");
        return;
      }

      const headers = matrix[headerRowIdx].map(h => String(h || '').trim());
      const idxName = detectColumnIndex(headers, ['真實姓名', '姓名', '名字']);
      const idxCohort = detectColumnIndex(headers, ['畢業屆數', '屆數', '屆別', '屆次']);
      const idxRole = detectColumnIndex(headers, ['會員身分', '身份別', '身分', '身份', '職稱', '職務']);
      const idxPhone = detectColumnIndex(headers, ['聯絡電話', '手機', '電話']);
      const idxGender = detectColumnIndex(headers, ['性別']);
      const idxStudentId = detectColumnIndex(headers, ['在學學號', '學號']);
      const idxZip = detectColumnIndex(headers, ['郵遞區號', '郵遞', '區號']);
      const idxAddr = detectColumnIndex(headers, ['聯絡地址', '地址', '住址']);

      pendingBoardMembers = [];
      for (let r = headerRowIdx + 1; r < matrix.length; r++) {
        const row = matrix[r];
        if (!Array.isArray(row)) continue;

        const name = idxName !== -1 ? String(row[idxName] || '').trim() : '';
        if (!name) continue;

        const rawCohort = idxCohort !== -1 ? String(row[idxCohort] || '').trim() : '';
        const cohort = (!rawCohort || rawCohort.toUpperCase() === 'X' || rawCohort === '無') ? '**' : rawCohort;
        const role = idxRole !== -1 ? String(row[idxRole] || '').trim() : '';
        const rawPhone = idxPhone !== -1 ? String(row[idxPhone] || '').trim() : '';
        const phone = (rawPhone.toUpperCase() === 'X' || rawPhone === '無') ? '' : rawPhone;
        const gender = idxGender !== -1 ? String(row[idxGender] || '').trim() : '';
        const studentId = idxStudentId !== -1 ? String(row[idxStudentId] || '').trim() : '';

        const rawZip = idxZip !== -1 ? String(row[idxZip] || '').trim() : '';
        const rawAddr = idxAddr !== -1 ? String(row[idxAddr] || '').trim() : '';
        const cleanZip = (rawZip.toUpperCase() === 'X' || rawZip === '無') ? '' : rawZip;
        const cleanAddr = (rawAddr.toUpperCase() === 'X' || rawAddr === '無') ? '' : rawAddr;
        const mergedAddress = cleanZip && cleanAddr ? `${cleanZip} ${cleanAddr}` : (cleanAddr || cleanZip);

        pendingBoardMembers.push({ name, cohort, role, phone, gender, studentId, address: mergedAddress });
      }

      const previewBox = document.getElementById('boardImportPreviewBox');
      const summaryEl = document.getElementById('boardImportSummary');
      const listEl = document.getElementById('boardImportList');

      if (pendingBoardMembers.length === 0) {
        alert("⚠️ 找不到有效的名單資料列。");
        previewBox.classList.add('hidden');
        return;
      }

      summaryEl.innerText = `已解析「${file.name}」（自動定位第 ${headerRowIdx + 1} 列為表頭），共找到 ${pendingBoardMembers.length} 筆有效名單：`;
      listEl.innerHTML = pendingBoardMembers.slice(0, 30).map((m, i) => `
        <div class="bg-gray-50 px-3 py-2 rounded border border-gray-200 space-y-0.5">
          <div class="flex justify-between items-center">
            <span class="font-bold text-gray-800">${i + 1}. ${escapeHtml(m.name)} <span class="text-gray-400 font-normal">(${escapeHtml(m.cohort === '**' ? '非校友/未填' : m.cohort + '屆')})</span></span>
            <span class="bg-emerald-100 text-emerald-800 font-bold px-2 py-0.5 rounded">${escapeHtml(m.role || '一般會員(校友)')}</span>
          </div>
          ${m.address ? `<div class="text-[11px] text-gray-500 truncate">🏠 ${escapeHtml(m.address)}</div>` : ''}
        </div>
      `).join('') + (pendingBoardMembers.length > 30 ? `<p class="text-center text-gray-400 py-1">...其餘 ${pendingBoardMembers.length - 30} 筆將於送出時一併處理</p>` : '');

      previewBox.classList.remove('hidden');
    } catch (err) {
      alert("❌ 解析 Excel 失敗：" + err.message);
    } finally {
      event.target.value = '';
    }
  };
  reader.readAsArrayBuffer(file);
}

async function executeBoardImport() {
  if (pendingBoardMembers.length === 0) return;
  if (!confirm(`確定要將這 ${pendingBoardMembers.length} 筆名單併入會員資料庫嗎？\n（系統會自動略過已存在的同姓名+同屆數資料，並將郵遞區號與地址合併寫入）`)) return;

  const btn = document.getElementById('confirmBoardImportBtn');
  btn.disabled = true;
  btn.innerText = "正在比對並併入資料庫...";

  try {
    const response = await fetch(GAS_API_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      redirect: 'follow',
      body: JSON.stringify({
        action: 'importBoardMembers',
        callerId: currentUserLineId,
        members: pendingBoardMembers
      })
    });
    const result = await response.json();
    if (result.status === 'success') {
      alert(result.message);
      pendingBoardMembers = [];
      sortedSeatingMembers = [];
      document.getElementById('boardImportPreviewBox').classList.add('hidden');
    } else {
      alert("❌ 匯入失敗：" + result.message);
    }
  } catch (e) {
    alert("❌ 連線錯誤：" + e.message);
  } finally {
    btn.disabled = false;
    btn.innerText = "✅ 確認併入會員資料庫";
  }
}

// 🌟 衝突資料表檢視與合併管理引擎
async function loadConflictMembers() {
  const container = document.getElementById('conflictMembersContainer');
  if (!container) return;
  container.innerHTML = '<p class="text-xs text-gray-500 text-center py-2">讀取衝突資料表中...</p>';

  try {
    const response = await fetch(GAS_API_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      redirect: 'follow',
      body: JSON.stringify({ action: 'getConflictMembers', callerId: currentUserLineId })
    });
    const result = await response.json();
    if (result.status === 'success') {
      if (!result.conflicts || result.conflicts.length === 0) {
        container.innerHTML = '<p class="text-xs text-emerald-700 bg-emerald-50 p-3 rounded-lg text-center font-bold">✅ 目前沒有任何衝突資料，資料庫狀態乾淨！</p>';
        return;
      }
      container.innerHTML = result.conflicts.map(c => `
        <div class="bg-amber-50/60 border border-amber-200 rounded-xl p-3.5 space-y-2">
          <div class="flex justify-between items-center">
            <span class="font-bold text-gray-900 text-sm">${escapeHtml(c.name)} <span class="text-gray-500 font-normal">(${escapeHtml(c.cohort)}屆)</span></span>
            <span class="bg-amber-200 text-amber-900 text-xs font-bold px-2 py-0.5 rounded">${escapeHtml(c.oldRole || '無身分')}</span>
          </div>
          <div class="text-xs text-gray-600 space-y-0.5">
            <p>原電話：${escapeHtml(c.oldPhone || '無')} ｜ 原學號：${escapeHtml(c.oldStudentId || '無')}</p>
            <p class="text-[11px] text-gray-400">隔離時間：${escapeHtml(c.conflictTime)}</p>
          </div>
          <div class="flex gap-2 pt-1">
            <button onclick="handleConflictAction('${escapeHtml(c.conflictId)}', 'merge_role', '${escapeHtml(c.name)}', '${escapeHtml(c.oldRole || '原資料')}')" class="flex-1 bg-blue-600 text-white text-xs font-bold py-2 rounded-lg hover:bg-blue-700 transition">🔄 合併原身分至本人</button>
            <button onclick="handleConflictAction('${escapeHtml(c.conflictId)}', 'dismiss', '${escapeHtml(c.name)}', '')" class="px-3 bg-gray-200 text-gray-700 text-xs font-bold py-2 rounded-lg hover:bg-gray-300 transition">🗑️ 忽略</button>
          </div>
        </div>
      `).join('');
    } else {
      container.innerHTML = `<p class="text-xs text-red-500 text-center py-2">❌ ${escapeHtml(result.message)}</p>`;
    }
  } catch (e) {
    container.innerHTML = '<p class="text-xs text-red-500 text-center py-2">❌ 連線錯誤</p>';
  }
}

async function handleConflictAction(conflictId, mode, name, role) {
  const msg = mode === 'merge_role'
    ? `確定要將原匯入的「${role}」身分與缺漏欄位合併至「${name}」的 LINE 會員資料嗎？`
    : `確定要忽略並移除「${name}」這筆衝突資料嗎？`;
  if (!confirm(msg)) return;

  try {
    const response = await fetch(GAS_API_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      redirect: 'follow',
      body: JSON.stringify({
        action: 'resolveConflictAction',
        callerId: currentUserLineId,
        conflictId: conflictId,
        mode: mode
      })
    });
    const result = await response.json();
    if (result.status === 'success') {
      alert("✅ " + result.message);
      loadConflictMembers();
    } else {
      alert("❌ " + result.message);
    }
  } catch (e) {
    alert("❌ 連線錯誤");
  }
}

window.adminEvents = []; 
window.editingEventId = null;

async function loadAdminEvents() {
  const container = document.getElementById('adminEventsContainer');
  container.innerHTML = '<p class="text-sm text-gray-500">載入中...</p>';
  try {
    const response = await fetch(GAS_API_URL, { method: 'POST', body: JSON.stringify({ action: 'getEvents' }) });
    const result = await response.json();
    if (result.status === 'success') {
      window.adminEvents = result.events; 
      container.innerHTML = '';
      if(result.events.length === 0) container.innerHTML = '<p class="text-sm text-gray-500">目前無活動</p>';
      result.events.forEach(evt => {
        const seatingBtn = String(evt.type).includes('聚餐') ? `<button onclick="openSeatingManager('${evt.id}', '${escapeHtml(evt.title)}')" class="w-full bg-purple-600 text-white px-3 py-2 rounded text-sm font-bold shadow-sm mt-2 hover:bg-purple-700">🍽️ 進入桌次安排系統</button>` : '';
        const resultBtn = `<button onclick="viewEventResults('${evt.id}', '${String(evt.date).substring(0,4)}', '${escapeHtml(evt.title)}', '${escapeHtml(evt.type)}')" class="w-full bg-teal-600 text-white px-3 py-2 rounded text-sm font-bold shadow-sm mt-2 hover:bg-teal-700">📊 檢視參與/結果</button>`;
        const actionHtml = `
          <div class="flex gap-2 mt-2">
            <button onclick="editEventAction('${evt.id}')" class="flex-1 bg-amber-100 text-amber-700 px-3 py-2 rounded text-sm font-bold shadow-sm hover:bg-amber-200">✏️ 編輯修改</button>
            <button onclick="deleteEventAction('${evt.id}', '${escapeHtml(evt.title)}')" class="flex-1 bg-red-100 text-red-700 px-3 py-2 rounded text-sm font-bold shadow-sm hover:bg-red-200">🗑️ 刪除活動</button>
          </div>
        `;
        
        container.innerHTML += `
          <div class="border border-gray-200 p-4 rounded-lg bg-gray-50 mb-3 shadow-sm">
            <div class="font-bold text-gray-800 text-lg">${escapeHtml(evt.title || '未命名')}</div>
            <div class="text-xs text-gray-500 mt-1">📅 ${escapeHtml(String(evt.date || '').replace('T', ' '))} | 📍 ${escapeHtml(evt.location || '無')}</div>
            <div class="text-xs text-gray-500 mt-1">🏷️ ${escapeHtml(evt.type || '活動')} | 👥 ${escapeHtml(evt.targetRoles || '無')}</div>
            ${seatingBtn}
            ${resultBtn}
            ${actionHtml}
          </div>`;
      });
    }
  } catch(e) { container.innerHTML = '載入失敗'; }
}

function editEventAction(eventId) {
  try {
    const evt = window.adminEvents.find(e => e.id === eventId);
    if(!evt) return;

    window.editingEventId = eventId;
    
    document.getElementById('createEventFormTitle').innerHTML = `<span class="bg-blue-200 p-1.5 rounded-lg text-blue-800">✏️</span> 編輯活動修改 (ID: ${eventId.slice(-4)})`;
    const btn = document.getElementById('createEventBtn');
    btn.innerText = "💾 儲存修改";
    btn.className = "w-full bg-blue-700 text-white font-bold py-4 rounded-xl shadow-lg mt-4 text-lg hover:bg-blue-800 transition active:scale-95 border-b-4 border-blue-900";

    document.getElementById('evTitle').value = evt.title || '';
    document.getElementById('evType').value = evt.type || '';
    document.getElementById('evDate').value = evt.date ? String(evt.date).slice(0, 16) : '';
    document.getElementById('evDeadline').value = evt.deadline ? String(evt.deadline).slice(0, 16) : '';
    document.getElementById('evLoc').value = evt.location || '';
    document.getElementById('evRole').value = evt.targetRoles || '全體';
    toggleRoleInput();
    document.getElementById('evCohort').value = (evt.targetCohorts !== '全部' && evt.targetCohorts !== '不適用') ? (evt.targetCohorts || '') : '';
    document.getElementById('evContent').value = evt.content || '';

    selectedImages = evt.imageUrls ? String(evt.imageUrls).split(',').filter(u => u !== "") : [];
    if (typeof renderImagePreviews === 'function') renderImagePreviews();

    document.getElementById('votingOptionsContainer').innerHTML = "";
    votingOptionsCount = 0;
    toggleAdminVotingSection();

    const safeType = String(evt.type || '');
    if ((safeType.includes('問卷') || safeType.includes('投票')) && evt.extraData) {
      let options = [];
      try { 
        const parsed = JSON.parse(evt.extraData); 
        options = Array.isArray(parsed) ? parsed : [];
      } catch(e){}
      
      options.forEach(opt => {
        if(typeof opt === 'object') addVotingOptionUI(opt);
      });
    }

    document.getElementById('createEventForm').scrollIntoView({ behavior: 'smooth' });
  } catch (e) {
    alert("載入編輯資料時發生錯誤：" + e.message);
  }
}

async function deleteEventAction(eventId, title) {
  if(!confirm(`⚠️ 確定要永久刪除活動「${title}」嗎？\n\n這會將活動從前台撤下，但系統會安全保留報名歷史以防萬一。`)) return;
  document.getElementById('loadingView').classList.remove('hidden');
  try {
    const payload = { action: 'deleteEvent', eventId: eventId };
    const response = await fetch(GAS_API_URL, { 
      method: 'POST', 
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      redirect: 'follow',
      body: JSON.stringify(payload) 
    });
    const result = await response.json();
    document.getElementById('loadingView').classList.add('hidden');
    if (result.status === 'success') {
      alert("✅ 已成功刪除活動！");
      loadAdminEvents();
      if(typeof loadEvents === 'function') loadEvents(); 
    } else {
      alert("❌ 刪除失敗：" + result.message);
    }
  } catch(e) { 
    document.getElementById('loadingView').classList.add('hidden'); 
    alert("❌ 連線錯誤"); 
  }
}

async function viewEventResults(eventId, year, title, type) {
  document.getElementById('resultModalTitle').innerText = title + " (統計)";
  const content = document.getElementById('resultModalContent');
  content.innerHTML = '<p class="text-center text-gray-500 py-4">載入數據中...</p>';
  document.getElementById('adminEventResultModal').classList.remove('hidden');

  try {
    const response = await fetch(GAS_API_URL, { method: 'POST', body: JSON.stringify({ action: 'getEventResults', eventId: eventId, year: year, type: type }) });
    const result = await response.json();
    if (result.status === 'success') {
      if (result.total === 0) { content.innerHTML = '<p class="text-center text-gray-500 py-4">目前尚無任何紀錄</p>'; return; }
      content.innerHTML = `<p class="text-sm font-bold text-gray-700 mb-4 bg-gray-100 p-2 rounded">總計參與/作答數：${result.total} 筆</p>`;
      
      let sortedData = Object.entries(result.data).sort((a,b) => b[1] - a[1]);
      let currentQuestion = "";
      const safeType = String(type || '');

      sortedData.forEach(item => {
        const fullStr = String(item[0]);
        const count = item[1];
        
        if (safeType.includes('問卷') || safeType.includes('投票')) {
          let match = fullStr.match(/^\[(.*?)\]\s*(.*)$/);
          if (match) {
            let qTitle = match[1];
            let ansStr = match[2];
            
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
    } else { content.innerHTML = '<p class="text-center text-red-500 py-4">讀取失敗</p>'; }
  } catch(e) { content.innerHTML = '<p class="text-center text-red-500 py-4">發生錯誤</p>'; }
}

let currentSeatingEventId = "";
let currentSeatingEventTitle = "";
let seatingData = [];
let sortedSeatingMembers = [];
let isSeatImeComposing = false;

function getOrCreateSeatDropdown() {
  let dd = document.getElementById('customSeatDropdown');
  if (!dd) {
    dd = document.createElement('div');
    dd.id = 'customSeatDropdown';
    dd.className = 'fixed z-[80] hidden bg-white border border-slate-300 rounded-xl shadow-2xl max-h-60 overflow-y-auto divide-y divide-gray-100';
    document.body.appendChild(dd);

    document.addEventListener('click', (e) => {
      if (!e.target.closest('#customSeatDropdown') && !e.target.closest('.seat-input-wrap')) {
        dd.classList.add('hidden');
      }
    });
  }
  return dd;
}

function hideSeatDropdown() {
  const dd = document.getElementById('customSeatDropdown');
  if (dd) dd.classList.add('hidden');
}

function showSeatDropdownForInput(inputEl, tableId, seatIndex, forceAll = false) {
  const dd = getOrCreateSeatDropdown();
  const keyword = forceAll ? '' : (inputEl.value || '').trim().toLowerCase();

  if (!forceAll && keyword.length === 0) {
    dd.classList.add('hidden');
    return;
  }

  let matches = sortedSeatingMembers;
  if (keyword) {
    matches = sortedSeatingMembers.filter(m =>
      m.display.toLowerCase().includes(keyword) ||
      m.role.toLowerCase().includes(keyword)
    );
  }

  if (matches.length === 0) {
    dd.classList.add('hidden');
    return;
  }

  const rect = inputEl.getBoundingClientRect();
  const spaceBelow = window.innerHeight - rect.bottom;
  const maxW = Math.max(rect.width + 44, 260);
  const leftPos = Math.min(rect.left, window.innerWidth - maxW - 12);

  dd.style.width = `${maxW}px`;
  dd.style.left = `${Math.max(8, leftPos)}px`;
  if (spaceBelow < 220 && rect.top > 240) {
    dd.style.top = 'auto';
    dd.style.bottom = `${window.innerHeight - rect.top + 6}px`;
  } else {
    dd.style.bottom = 'auto';
    dd.style.top = `${rect.bottom + 6}px`;
  }

  const getRoleBadge = (role) => {
    if (!role || role === '一般會員(校友)') {
      return `<span class="shrink-0 text-[10px] font-bold px-2 py-0.5 rounded-full bg-gray-100 text-gray-500">貴賓</span>`;
    }
    if (role.includes('理事長') || role === '校長' || role === '會長') {
      return `<span class="shrink-0 text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-100 text-amber-900 border border-amber-200">${escapeHtml(role)}</span>`;
    }
    if (role.includes('理事') || role.includes('監事')) {
      return `<span class="shrink-0 text-[10px] font-bold px-2 py-0.5 rounded-full bg-purple-100 text-purple-800">${escapeHtml(role)}</span>`;
    }
    return `<span class="shrink-0 text-[10px] font-bold px-2 py-0.5 rounded-full bg-blue-50 text-blue-700">${escapeHtml(role)}</span>`;
  };

  dd.innerHTML = matches.slice(0, 60).map(m => `
    <div onmousedown="event.preventDefault()" onclick="selectSeatMember('${escapeHtml(tableId)}', ${seatIndex}, '${escapeHtml(m.display)}')" class="px-3.5 py-2.5 hover:bg-blue-50 active:bg-blue-100 cursor-pointer flex items-center justify-between gap-2">
      <span class="text-sm font-bold text-slate-800 truncate">${escapeHtml(m.display)}</span>
      ${getRoleBadge(m.role)}
    </div>
  `).join('') + (matches.length > 60 ? `<div class="px-3 py-2 text-[11px] text-center text-gray-400">尚有 ${matches.length - 60} 筆，請輸入關鍵字縮小範圍</div>` : '');

  dd.classList.remove('hidden');
}

function selectSeatMember(tableId, seatIndex, displayVal) {
  updateGuestName(tableId, seatIndex, displayVal);
  hideSeatDropdown();
  renderSeatingGrid();
}

function handleSeatInput(inputEl, tableId, seatIndex) {
  updateGuestName(tableId, seatIndex, inputEl.value);
  if (isSeatImeComposing) return;
  showSeatDropdownForInput(inputEl, tableId, seatIndex, false);
}

function toggleSeatDropdownBtn(tableId, seatIndex) {
  const inputEl = document.getElementById(`seatInput_${tableId}_${seatIndex}`);
  if (!inputEl) return;
  showSeatDropdownForInput(inputEl, tableId, seatIndex, true);
}

// 🌟 新增：一鍵加入「伉儷」或「家眷」至同桌空位（每位貴賓嚴格限加 1 位）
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

  // 優先填入緊鄰下一格，若非空則尋找同桌第一個空位
  let targetIdx = -1;
  if (seatIndex + 1 < table.seats && !(table.guests[seatIndex + 1] || '').trim()) {
    targetIdx = seatIndex + 1;
  } else {
    targetIdx = table.guests.findIndex(g => !(g || '').trim());
  }

  if (targetIdx === -1) {
    alert(`⚠️ 「${table.name}」目前已無空位，請先調整座位或新增桌次！`);
    return;
  }

  table.guests[targetIdx] = `${baseName} (${companionType})`;
  renderSeatingGrid();
}

async function openSeatingManager(eventId, title) {
  currentSeatingEventId = eventId;
  currentSeatingEventTitle = title || "餐會活動";
  document.getElementById('seatingEventTitle').innerText = currentSeatingEventTitle + " - 桌次安排";
  document.getElementById('view-seating').classList.remove('hidden');
  document.body.classList.add('overflow-hidden');
  hideSeatDropdown();
  
  if (sortedSeatingMembers.length === 0) {
    fetch(GAS_API_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      redirect: 'follow',
      body: JSON.stringify({ action: 'getSortedMembersForSeating', callerId: currentUserLineId })
    }).then(res => res.json()).then(res => {
      if (res.status === 'success' && Array.isArray(res.members)) {
        sortedSeatingMembers = res.members;
      }
    }).catch(() => {});
  }

  document.getElementById('printableSeating').innerHTML = '<p class="text-center py-10 text-gray-500">讀取中...</p>';
  try {
    const response = await fetch(GAS_API_URL, { method: 'POST', body: JSON.stringify({ action: 'getSeatingData', eventId: eventId }) });
    const result = await response.json();
    if (result.status === 'success') { seatingData = JSON.parse(result.seatingData || '[]'); renderSeatingGrid(); }
  } catch(e) { document.getElementById('printableSeating').innerHTML = '讀取失敗'; }
}

function closeSeatingManager() {
  hideSeatDropdown();
  document.getElementById('view-seating').classList.add('hidden');
  document.body.classList.remove('overflow-hidden');
}

function addTable(type, seats) {
  let num = seatingData.filter(t => t.type === 'normal').length + 1;
  let name = type === 'main' ? `主桌` : `第 ${num} 桌`;
  if (type === 'main') { const mainCount = seatingData.filter(t => t.type === 'main').length; if (mainCount > 0) name = `主桌 (${mainCount + 1})`; }
  seatingData.push({ id: 'T' + Date.now(), name: name, type: type, seats: seats, guests: new Array(seats).fill("") });
  renderSeatingGrid();
  const scrollBox = document.getElementById('printableSeating');
  if (scrollBox) scrollBox.scrollTo({ top: scrollBox.scrollHeight, behavior: 'smooth' });
}

function removeTable(tableId) { if(!confirm("刪除此桌？")) return; seatingData = seatingData.filter(t => t.id !== tableId); renderSeatingGrid(); }
function updateGuestName(tableId, seatIndex, value) { const t = seatingData.find(t => t.id === tableId); if(t) t.guests[seatIndex] = value; }
function updateTableName(tableId, val) { const t = seatingData.find(t => t.id === tableId); if(t) t.name = val; }

function renderSeatingGrid() {
  const container = document.getElementById('printableSeating'); container.innerHTML = '';
  if (seatingData.length === 0) { container.innerHTML = '<p class="text-center text-gray-400 py-10 font-bold">尚無桌次，請由上方選單新增</p>'; return; }
  seatingData.forEach(table => {
    let seatHtml = '';
    for (let i = 0; i < table.seats; i++) {
      const val = (table.guests[i] || '').trim();
      const isCompanionSeat = val.includes('(伉儷)') || val.includes('(家眷)');
      let companionControlsHtml = '';

      if (val && !isCompanionSeat) {
        const baseName = val.split(' (')[0].split('(')[0].split('（')[0].trim();
        const alreadyHasCompanion = table.guests.some(g => {
          const s = (g || '').trim();
          return s === `${baseName} (伉儷)` || s === `${baseName} (家眷)`;
        });

        if (alreadyHasCompanion) {
          companionControlsHtml = `<span class="no-print shrink-0 text-[10px] font-bold px-1.5 py-0.5 rounded bg-gray-100 text-gray-400 whitespace-nowrap">已加眷屬</span>`;
        } else {
          companionControlsHtml = `
            <button type="button" onclick="addCompanionSeat('${table.id}', ${i}, '伉儷')" class="no-print shrink-0 text-[10px] font-bold px-1.5 py-1 rounded bg-rose-50 text-rose-700 border border-rose-200 hover:bg-rose-100 active:scale-95 transition whitespace-nowrap">+伉儷</button>
            <button type="button" onclick="addCompanionSeat('${table.id}', ${i}, '家眷')" class="no-print shrink-0 text-[10px] font-bold px-1.5 py-1 rounded bg-amber-50 text-amber-800 border border-amber-200 hover:bg-amber-100 active:scale-95 transition whitespace-nowrap">+家眷</button>
          `;
        }
      }

      seatHtml += `
        <div class="seat-input-wrap flex items-center border-b border-gray-200 py-1.5 gap-1">
          <span class="w-6 text-center text-xs text-gray-500 font-bold shrink-0">${i+1}</span>
          <input
            type="text"
            id="seatInput_${table.id}_${i}"
            autocomplete="off"
            value="${escapeHtml(table.guests[i] || '')}"
            oncompositionstart="isSeatImeComposing=true; hideSeatDropdown();"
            oncompositionend="isSeatImeComposing=false; handleSeatInput(this, '${table.id}', ${i});"
            oninput="handleSeatInput(this, '${table.id}', ${i})"
            onchange="updateGuestName('${table.id}', ${i}, this.value); renderSeatingGrid();"
            placeholder="輸入或點右側選單"
            class="flex-1 min-w-0 bg-transparent outline-none p-1 text-sm font-bold ${isCompanionSeat ? 'text-rose-700' : 'text-blue-900'} placeholder-gray-300"
          >
          ${companionControlsHtml}
          <button type="button" onclick="toggleSeatDropdownBtn('${table.id}', ${i})" class="no-print shrink-0 w-7 h-7 flex items-center justify-center rounded-md text-slate-400 hover:bg-slate-100 hover:text-blue-700 active:scale-90 transition" title="展開排序名單">
            <svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2.5" d="M19 9l-7 7-7-7"></path></svg>
          </button>
        </div>`;
    }
    container.innerHTML += `<div class="table-card bg-white border border-gray-300 rounded-xl shadow-sm overflow-hidden mb-6 page-break-avoid"><div class="bg-gray-100 border-b border-gray-300 px-3 py-2.5 flex justify-between items-center gap-2"><input type="text" value="${escapeHtml(table.name)}" onchange="updateTableName('${table.id}', this.value)" class="font-bold text-gray-800 bg-transparent outline-none flex-1 min-w-0 focus:border-b border-gray-400"><span class="text-xs text-gray-500 font-bold whitespace-nowrap">${table.seats} 人桌</span><button onclick="removeTable('${table.id}')" class="text-red-500 hover:text-red-700 no-print font-bold text-2xl leading-none px-1">&times;</button></div><div class="p-3 grid grid-cols-1 md:grid-cols-2 gap-x-4 gap-y-1">${seatHtml}</div></div>`;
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
      if (result.externalAdded > 0) sortedSeatingMembers = []; // 若有自動建檔新來賓，清空快取以便下次同步
      if (typeof loadEvents === 'function') loadEvents();
    } else alert("❌ 儲存失敗");
  } catch(e) { alert("❌ 連線錯誤"); } finally { btn.innerText = "💾 儲存"; btn.disabled = false; }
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

  let rows = [['桌次名稱', '桌型', '座號', '貴賓姓名']];
  seatingData.forEach(table => {
    const typeLabel = table.type === 'main' ? '主桌' : '一般桌';
    for (let i = 0; i < table.seats; i++) {
      const guestName = (table.guests && table.guests[i]) ? String(table.guests[i]).trim() : '';
      rows.push([table.name || '未命名桌', typeLabel, i + 1, guestName]);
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

  const mainTables = seatingData.filter(t => t.type === 'main');
  const normalTables = seatingData.filter(t => t.type !== 'main');
  const totalGuests = seatingData.reduce((sum, t) => sum + (t.guests ? t.guests.filter(g => g && String(g).trim() !== '').length : 0), 0);

  const padding = 48;
  const colGap = 28;
  const rowGap = 28;
  const cardWidth = 440;
  const cols = normalTables.length >= 3 ? 3 : Math.max(normalTables.length, mainTables.length, 2);
  const canvasWidth = padding * 2 + cols * cardWidth + (cols - 1) * colGap;

  function calcCardHeight(table) {
    const rowsCount = Math.ceil(table.seats / 2);
    return 56 + rowsCount * 32 + 20;
  }

  let currentY = 185;
  const mainRowHeight = mainTables.length > 0 ? Math.max(...mainTables.map(calcCardHeight)) : 0;
  if (mainTables.length > 0) {
    currentY += mainRowHeight + rowGap + 12;
  }

  let normalRowHeights = [];
  for (let i = 0; i < normalTables.length; i += cols) {
    const slice = normalTables.slice(i, i + cols);
    const maxH = Math.max(...slice.map(calcCardHeight));
    normalRowHeights.push(maxH);
    currentY += maxH + rowGap;
  }

  const canvasHeight = currentY + padding;
  const scale = 2;
  const canvas = document.createElement('canvas');
  canvas.width = canvasWidth * scale;
  canvas.height = canvasHeight * scale;
  const ctx = canvas.getContext('2d');
  ctx.scale(scale, scale);

  ctx.fillStyle = '#F8FAFC';
  ctx.fillRect(0, 0, canvasWidth, canvasHeight);

  ctx.fillStyle = '#1E3A8A';
  ctx.fillRect(0, 0, canvasWidth, 108);
  ctx.fillStyle = '#FFFFFF';
  ctx.font = 'bold 28px "Microsoft JhengHei", "PingFang TC", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`中華民國臺中一中校友總會｜${currentSeatingEventTitle}`, canvasWidth / 2, 50);

  ctx.fillStyle = '#BFDBFE';
  ctx.font = 'bold 16px "Microsoft JhengHei", "PingFang TC", sans-serif';
  ctx.fillText(`總桌數：${seatingData.length} 桌　｜　已排定人數：${totalGuests} 人`, canvasWidth / 2, 84);

  const stageW = Math.min(canvasWidth - padding * 2, 460);
  const stageX = (canvasWidth - stageW) / 2;
  ctx.fillStyle = '#334155';
  ctx.fillRect(stageX, 126, stageW, 38);
  ctx.fillStyle = '#FFFFFF';
  ctx.font = 'bold 18px "Microsoft JhengHei", "PingFang TC", sans-serif';
  ctx.fillText('🎤 舞 台 / 主 席 台', canvasWidth / 2, 151);

  function drawTableCard(table, x, y, w, h) {
    const isMain = table.type === 'main';
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = isMain ? '#9333EA' : '#CBD5E1';
    ctx.lineWidth = isMain ? 2.5 : 1.5;
    ctx.strokeRect(x, y, w, h);

    ctx.fillStyle = isMain ? '#6B21A8' : '#1E40AF';
    ctx.fillRect(x, y, w, 44);
    ctx.fillStyle = '#FFFFFF';
    ctx.font = 'bold 18px "Microsoft JhengHei", "PingFang TC", sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(table.name || '未命名桌', x + 16, y + 29);

    ctx.textAlign = 'right';
    ctx.font = 'bold 13px "Microsoft JhengHei", "PingFang TC", sans-serif';
    ctx.fillStyle = isMain ? '#F3E8FF' : '#DBEAFE';
    ctx.fillText(`${table.seats} 人桌`, x + w - 16, y + 27);

    const colW = (w - 32) / 2;
    for (let i = 0; i < table.seats; i++) {
      const colIdx = i % 2;
      const rowIdx = Math.floor(i / 2);
      const sx = x + 16 + colIdx * colW;
      const sy = y + 68 + rowIdx * 32;

      ctx.fillStyle = isMain ? '#F3E8FF' : '#EFF6FF';
      ctx.beginPath();
      ctx.arc(sx + 10, sy - 5, 11, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = isMain ? '#6B21A8' : '#1E40AF';
      ctx.font = 'bold 11px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(String(i + 1), sx + 10, sy - 1);

      const gName = (table.guests && table.guests[i]) ? String(table.guests[i]).trim() : '';
      ctx.fillStyle = gName ? '#0F172A' : '#CBD5E1';
      ctx.font = gName ? 'bold 13px "Microsoft JhengHei", "PingFang TC", sans-serif' : '12px sans-serif';
      ctx.textAlign = 'left';
      const displayText = gName ? (gName.length > 14 ? gName.slice(0, 14) + '…' : gName) : '（空位）';
      ctx.fillText(displayText, sx + 26, sy);
    }
  }

  let drawY = 185;
  if (mainTables.length > 0) {
    const totalMainW = mainTables.length * cardWidth + (mainTables.length - 1) * colGap;
    let startX = (canvasWidth - totalMainW) / 2;
    mainTables.forEach((t, idx) => {
      drawTableCard(t, startX + idx * (cardWidth + colGap), drawY, cardWidth, mainRowHeight);
    });
    drawY += mainRowHeight + rowGap + 12;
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

let votingOptionsCount = 0;

function toggleAdminVotingSection() {
  const type = String(document.getElementById('evType').value || '');
  const section = document.getElementById('adminVotingSection');
  
  if (type.includes('問卷') || type.includes('投票')) { 
    section.classList.remove('hidden'); 
    if(votingOptionsCount === 0) addVotingOptionUI(); 
  } else { 
    section.classList.add('hidden'); 
    document.getElementById('votingOptionsContainer').innerHTML = ""; 
    votingOptionsCount = 0; 
  }
}

function handleQuestionTypeChange(selectEl, questionId) {
  const ansContainer = document.getElementById(`ansBlock_${questionId}`);
  if (selectEl.value === 'text') {
    ansContainer.classList.add('hidden');
  } else {
    ansContainer.classList.remove('hidden');
  }
}

function addVotingOptionUI(initialData = null) {
  votingOptionsCount++;
  const id = `voteOpt_${Date.now()}_${Math.floor(Math.random()*1000)}`;
  
  const titleVal = initialData ? (initialData.title || '') : '';
  const descVal = initialData && initialData.desc ? initialData.desc : '';
  const typeVal = initialData && initialData.qType ? initialData.qType : 'radio';
  const imgUrlVal = initialData && initialData.imgUrl ? initialData.imgUrl : '';
  
  let thumbUrl = '';
  if (imgUrlVal && typeof getDriveThumbnailUrl === 'function') {
    thumbUrl = getDriveThumbnailUrl(imgUrlVal);
  }
  
  const hasImage = !!imgUrlVal;
  
  const html = `
    <div id="${id}" class="bg-white p-5 rounded-xl border border-gray-200 border-t-8 border-t-purple-600 relative shadow-md question-block mb-6">
      <button type="button" onclick="document.getElementById('${id}').remove()" class="absolute top-3 right-3 text-red-400 hover:text-red-600 font-bold rounded-full w-6 h-6 flex items-center justify-center text-2xl">&times;</button>
      
      <div class="flex gap-4 mb-4 items-start">
        <div class="flex-1">
          <input type="text" placeholder="📝 題目 (例如：您的衣服尺寸？)" value="${escapeHtml(titleVal)}" class="vote-opt-title w-full border-b-2 border-gray-200 p-2 outline-none font-bold text-gray-800 text-lg focus:border-purple-600 transition" required>
        </div>
        <div class="w-1/3">
          <select class="vote-opt-type w-full border p-2 rounded-lg bg-gray-50 text-gray-700 outline-none focus:ring-2 ring-purple-300 font-bold" onchange="handleQuestionTypeChange(this, '${id}')">
            <option value="radio" ${typeVal === 'radio' ? 'selected' : ''}>🔘 單選題</option>
            <option value="checkbox" ${typeVal === 'checkbox' ? 'selected' : ''}>☑️ 多選題</option>
            <option value="text" ${typeVal === 'text' ? 'selected' : ''}>✍️ 簡答題</option>
          </select>
        </div>
      </div>
      
      <textarea placeholder="題目說明 (選填)" class="vote-opt-desc w-full border-b border-gray-200 p-2 text-sm outline-none mb-3 text-gray-500 focus:border-purple-600 transition resize-none" rows="1">${escapeHtml(descVal)}</textarea>
      
      <div class="flex items-center gap-2 mb-4">
        <label class="bg-gray-100 text-gray-600 px-3 py-1.5 rounded text-xs font-bold cursor-pointer hover:bg-gray-200 transition">
          📷 插入/替換圖片
          <input type="file" accept="image/*" class="hidden" onchange="handleVotingImageUpload(this, '${id}')">
        </label>
      </div>
      <input type="hidden" class="vote-opt-img-url" value="${escapeHtml(imgUrlVal)}">
      
      <div id="preview_${id}" class="${hasImage ? 'relative' : 'hidden'} mb-4 h-32 w-32 bg-gray-100 bg-cover bg-center rounded-lg border border-gray-200 shadow-sm cursor-pointer flex items-center justify-center text-xs text-gray-400" style="background-image: url('${thumbUrl}')">
        <button type="button" class="absolute -top-2 -right-2 bg-red-600 text-white rounded-full w-6 h-6 flex items-center justify-center font-bold shadow-md hover:bg-red-700 z-10" onclick="event.stopPropagation(); document.getElementById('preview_${id}').classList.remove('relative'); document.getElementById('preview_${id}').classList.add('hidden'); document.querySelector('#${id} .vote-opt-img-url').value = '';">&times;</button>
        ${hasImage ? '<span class="opacity-0 hover:opacity-100 w-full h-full flex items-center justify-center bg-black/30 rounded-lg text-white font-bold transition">點擊放大</span>' : ''}
      </div>

      <div id="ansBlock_${id}" class="${typeVal === 'text' ? 'hidden' : ''}">
        <div id="ansList_${id}" class="space-y-2 mb-3"></div>
        <button type="button" onclick="addAnswerOption('${id}')" class="text-purple-600 font-bold text-sm hover:underline px-2">+ 新增選項</button>
      </div>
    </div>`;
  document.getElementById('votingOptionsContainer').insertAdjacentHTML('beforeend', html);
  
  if (initialData && Array.isArray(initialData.answers) && typeVal !== 'text') {
    initialData.answers.forEach(ans => {
      let cleanAns = String(ans).replace(/^[A-Z]\.\s*/, '');
      addAnswerOption(id, cleanAns);
    });
  } else if (!initialData) {
    addAnswerOption(id);
    addAnswerOption(id);
  }
}

function addAnswerOption(questionId, initialText = '') {
  const container = document.getElementById(`ansList_${questionId}`);
  const count = container.children.length;
  const letter = String.fromCharCode(65 + count); 
  
  const html = `
    <div class="flex items-center gap-3 ans-item group">
       <div class="w-5 h-5 rounded-full border-2 border-gray-300"></div>
       <span class="font-bold text-gray-500 text-sm ans-letter w-4">${letter}.</span>
       <input type="text" placeholder="選項內容" value="${escapeHtml(initialText)}" class="ans-input flex-1 border-b border-gray-200 p-1 text-sm outline-none text-gray-700 focus:border-purple-600 transition">
       <button type="button" onclick="this.parentElement.remove(); updateAnswerLetters('${questionId}');" class="text-gray-300 hover:text-red-500 font-bold text-xl px-2 opacity-0 group-hover:opacity-100 transition">&times;</button>
    </div>
  `;
  container.insertAdjacentHTML('beforeend', html);
}

function updateAnswerLetters(questionId) {
  const container = document.getElementById(`ansList_${questionId}`);
  Array.from(container.children).forEach((item, idx) => {
    const letter = String.fromCharCode(65 + idx);
    item.querySelector('.ans-letter').innerText = `${letter}.`;
  });
}
