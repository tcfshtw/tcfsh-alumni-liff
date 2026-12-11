// 檔案：admin_import.js (折疊式理監事 Excel 批次匯入與自動隔離衝突資料管理)

function toggleAdminDataTools() {
  const body = document.getElementById('adminDataToolsBody');
  const icon = document.getElementById('adminDataToolsIcon');
  if (!body) return;
  if (body.classList.contains('hidden')) {
    body.classList.remove('hidden');
    if (icon) icon.innerText = '▲ 收合';
  } else {
    body.classList.add('hidden');
    if (icon) icon.innerText = '▼ 展開';
  }
}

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
      if (typeof sortedSeatingMembers !== 'undefined') sortedSeatingMembers = [];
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
            <button onclick="handleConflictAction('${escapeJsAttr(c.conflictId)}', 'merge_role', '${escapeJsAttr(c.name)}', '${escapeJsAttr(c.oldRole || '原資料')}')" class="flex-1 bg-blue-600 text-white text-xs font-bold py-2 rounded-lg hover:bg-blue-700 transition">🔄 合併原身分至本人</button>
            <button onclick="handleConflictAction('${escapeJsAttr(c.conflictId)}', 'dismiss', '${escapeJsAttr(c.name)}', '')" class="px-3 bg-gray-200 text-gray-700 text-xs font-bold py-2 rounded-lg hover:bg-gray-300 transition">🗑️ 忽略</button>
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
