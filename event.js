// 檔案：event.js (前台自助報到 + 本人誤觸取消報到 + 唯讀席次檢索)

// 🛡️ 基礎資安防護：HTML 字元跳脫，防止 XSS 攻擊
function escapeHtml(str) {
  if (str === null || str === undefined) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function toggleRoleInput() {
  const role = document.getElementById('evRole').value;
  const cohortDiv = document.getElementById('cohortInputDiv');
  if (role === '限定屆數') cohortDiv.classList.remove('hidden'); 
  else { cohortDiv.classList.add('hidden'); document.getElementById('evCohort').value = ""; }
}

let selectedImages = [];
let pendingUploads = 0; 

function getDriveThumbnailUrl(url) {
  if (!url) return '';
  const match = String(url).match(/id=([a-zA-Z0-9_-]+)/);
  if (match && match[1]) {
    return `https://drive.google.com/thumbnail?id=${match[1]}&sz=w1000`;
  }
  return url;
}

function compressImageTo1080p(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.readAsDataURL(file);
    reader.onload = (event) => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        const MAX_WIDTH = 1920;
        const MAX_HEIGHT = 1080;
        let width = img.width;
        let height = img.height;

        if (width > height) {
          if (width > MAX_WIDTH) { height *= MAX_WIDTH / width; width = MAX_WIDTH; }
        } else {
          if (height > MAX_HEIGHT) { width *= MAX_HEIGHT / height; height = MAX_HEIGHT; }
        }
        
        canvas.width = width; 
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, width, height);
        
        const dataUrl = canvas.toDataURL('image/jpeg', 0.85);
        resolve({ base64: dataUrl.split(',')[1], mime: 'image/jpeg', dataUrl: dataUrl });
      };
      img.onerror = () => reject(new Error("圖片解析失敗，請確認檔案格式"));
      img.src = event.target.result;
    };
    reader.onerror = error => reject(error);
  });
}

function getSafeFilenamePrefix() {
  const title = document.getElementById('evTitle').value || '未命名活動';
  const dateStr = document.getElementById('evDate').value ? String(document.getElementById('evDate').value).split('T')[0] : '未定日期';
  return `${String(title).replace(/[:\\/?*\[\]]/g, '')}_${dateStr}`;
}

async function handleImagePreview(event) {
  const files = event.target.files;
  if (!files || files.length === 0) return;
  const container = document.getElementById('imagePreviewContainer');
  container.classList.remove('hidden');

  for (let file of files) {
    pendingUploads++; 
    const placeholderId = 'img_' + Date.now() + Math.floor(Math.random() * 100);
    const imgDiv = document.createElement('div');
    imgDiv.id = placeholderId;
    imgDiv.className = "relative min-w-[80px] h-20 bg-gray-200 bg-cover bg-center rounded border border-gray-300 snap-start shrink-0 flex items-center justify-center p-2 text-center";
    imgDiv.innerHTML = `<span class="text-[10px] text-gray-500 font-bold loading-text animate-pulse">壓縮上傳中...</span>`;
    container.appendChild(imgDiv);

    try {
      const baseData = await compressImageTo1080p(file);
      imgDiv.style.backgroundImage = `url('${baseData.dataUrl}')`;
      imgDiv.innerHTML = `<span class="bg-black/60 text-white px-2 py-0.5 rounded text-[10px] font-bold absolute bottom-1">上傳中...</span>`;

      const filename = `${getSafeFilenamePrefix()}_宣傳圖_${Date.now().toString().slice(-4)}.jpg`;
      const payload = { action: 'uploadImage', base64: baseData.base64, mime: baseData.mime, filename: filename };
      
      const res = await fetch(GAS_API_URL, { 
        method: 'POST', 
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        redirect: 'follow',
        body: JSON.stringify(payload) 
      });
      const result = await res.json();

      if (result.status === 'success') {
        selectedImages.push(result.url); 
        renderImagePreviews(); 
      } else {
        const errMsg = result.message || '未知錯誤';
        const el = document.getElementById(placeholderId);
        if (el) {
          el.innerHTML = `
            <span class="bg-red-600 text-white px-1 py-0.5 rounded text-[10px] font-bold">上傳失敗</span>
            <button type="button" onclick="this.parentElement.remove();" class="absolute -top-2 -right-2 bg-red-600 text-white rounded-full w-5 h-5 flex items-center justify-center text-xs font-bold shadow-md z-10">&times;</button>
          `;
        }
        alert("❌ 主視覺圖片上傳失敗，後端回報原因：\n" + errMsg);
      }
    } catch(e) {
      const el = document.getElementById(placeholderId);
      if (el) {
        el.innerHTML = `
          <span class="bg-red-600 text-white px-1 py-0.5 rounded text-[10px] font-bold">網路異常</span>
          <button type="button" onclick="this.parentElement.remove();" class="absolute -top-2 -right-2 bg-red-600 text-white rounded-full w-5 h-5 flex items-center justify-center text-xs font-bold shadow-md z-10">&times;</button>
        `;
      }
      alert("❌ 圖片上傳發生連線異常：\n" + e.message);
    } finally {
      pendingUploads--; 
    }
  }
  event.target.value = '';
}

function renderImagePreviews() {
  const container = document.getElementById('imagePreviewContainer'); 
  container.innerHTML = "";
  if (selectedImages.length === 0) {
    container.classList.add('hidden');
    return;
  }
  container.classList.remove('hidden');
  selectedImages.forEach((url, idx) => {
    const imgDiv = document.createElement('div'); 
    imgDiv.className = "relative min-w-[80px] h-20 bg-cover bg-center rounded border border-gray-300 snap-start shrink-0 cursor-pointer shadow-sm bg-gray-100 flex items-center justify-center text-xs text-gray-400";
    
    const thumbUrl = getDriveThumbnailUrl(url);
    imgDiv.style.backgroundImage = `url('${thumbUrl}')`;
    imgDiv.onclick = () => window.open(url, '_blank'); 
    
    const delBtn = document.createElement('button');
    delBtn.innerHTML = "&times;";
    delBtn.className = "absolute -top-2 -right-2 bg-red-600 text-white rounded-full w-5 h-5 flex items-center justify-center text-xs font-bold shadow-md hover:bg-red-700 z-10";
    delBtn.onclick = (e) => { 
      e.stopPropagation(); 
      selectedImages.splice(idx, 1); 
      renderImagePreviews(); 
    };
    imgDiv.appendChild(delBtn);
    container.appendChild(imgDiv);
  });
}

async function handleVotingImageUpload(inputEl, optId) {
  if (!inputEl.files || inputEl.files.length === 0) return;
  pendingUploads++; 
  const file = inputEl.files[0];
  const previewEl = document.getElementById(`preview_${optId}`);
  const hiddenUrlEl = document.querySelector(`#${optId} .vote-opt-img-url`);

  try {
    const baseData = await compressImageTo1080p(file);
    previewEl.style.backgroundImage = `url('${baseData.dataUrl}')`;
    previewEl.innerHTML = `<span class="bg-black/60 text-white px-2 py-0.5 rounded text-[10px] font-bold absolute top-1 left-1">上傳中...</span>`;
    previewEl.classList.remove('hidden');
    previewEl.classList.add('relative');

    const optDivs = document.getElementById('votingOptionsContainer').querySelectorAll('.question-block');
    let orderNum = "01";
    optDivs.forEach((div, index) => {
      if (div.id === optId) orderNum = String(index + 1).padStart(2, '0');
    });

    const filename = `${getSafeFilenamePrefix()}_Q${orderNum}.jpg`;
    
    const payload = { action: 'uploadImage', base64: baseData.base64, mime: baseData.mime, filename: filename };
    const response = await fetch(GAS_API_URL, { 
      method: 'POST', 
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      redirect: 'follow',
      body: JSON.stringify(payload) 
    });
    const result = await response.json();
    
    if (result.status === 'success') {
      previewEl.innerHTML = `
        <span class="bg-green-500 text-white px-2 py-0.5 rounded text-[10px] font-bold absolute top-1 left-1">✅ 完成</span>
        <button type="button" class="absolute -top-2 -right-2 bg-red-600 text-white rounded-full w-6 h-6 flex items-center justify-center font-bold shadow-md hover:bg-red-700 z-10" onclick="event.stopPropagation(); document.getElementById('preview_${optId}').classList.remove('relative'); document.getElementById('preview_${optId}').classList.add('hidden'); document.querySelector('#${optId} .vote-opt-img-url').value = '';">&times;</button>
      `;
      hiddenUrlEl.value = result.url;
    } else {
      const errMsg = result.message || '失敗';
      previewEl.innerHTML = `
        <span class="bg-red-500 text-white px-2 py-0.5 rounded text-[10px] font-bold absolute top-1 left-1">❌ 失敗</span>
        <button type="button" class="absolute -top-2 -right-2 bg-red-600 text-white rounded-full w-6 h-6 flex items-center justify-center font-bold shadow-md hover:bg-red-700 z-10" onclick="event.stopPropagation(); document.getElementById('preview_${optId}').classList.remove('relative'); document.getElementById('preview_${optId}').classList.add('hidden'); document.querySelector('#${optId} .vote-opt-img-url').value = '';">&times;</button>
      `;
      alert("❌ 題目圖片上傳失敗，後端回報原因：\n" + errMsg);
    }
  } catch(e) {
    previewEl.innerHTML = `
      <span class="bg-red-500 text-white px-2 py-0.5 rounded text-[10px] font-bold absolute top-1 left-1">❌ 網路異常</span>
      <button type="button" class="absolute -top-2 -right-2 bg-red-600 text-white rounded-full w-6 h-6 flex items-center justify-center font-bold shadow-md hover:bg-red-700 z-10" onclick="event.stopPropagation(); document.getElementById('preview_${optId}').classList.remove('relative'); document.getElementById('preview_${optId}').classList.add('hidden'); document.querySelector('#${optId} .vote-opt-img-url').value = '';">&times;</button>
    `;
    alert("❌ 題目圖片上傳發生連線異常：\n" + e.message);
  } finally {
    pendingUploads--; 
    inputEl.value = '';
  }
}

async function submitCreateEvent() {
  if (pendingUploads > 0) {
    alert("⏳ 還有圖片正在上傳中，請等出現「✅ 完成」後再點擊儲存！");
    return;
  }

  const title = document.getElementById('evTitle').value; 
  const date = document.getElementById('evDate').value; 
  const type = document.getElementById('evType').value;
  const deadline = document.getElementById('evDeadline').value;
  const isPinned = document.getElementById('evPinned') ? document.getElementById('evPinned').checked : false;

  if (!title || !date) { alert("請填寫主標題與日期！"); return; }
  
  const btn = document.getElementById('createEventBtn'); btn.disabled = true; btn.innerText = "資料處理中...";
  const targetRole = document.getElementById('evRole').value;

  let votingOptionsData = [];
  if (String(type).includes('問卷') || String(type).includes('投票')) {
    const optDivs = document.getElementById('votingOptionsContainer').querySelectorAll('.question-block');
    
    for(let div of optDivs) {
      let vTitle = div.querySelector('.vote-opt-title').value;
      let vDesc = div.querySelector('.vote-opt-desc').value;
      let imgUrl = div.querySelector('.vote-opt-img-url').value; 
      let qType = div.querySelector('.vote-opt-type').value; 
      
      let answers = [];
      if (qType !== 'text') {
        const ansInputs = div.querySelectorAll('.ans-input');
        ansInputs.forEach((input, idx) => {
          if (input.value.trim()) {
            const letter = String.fromCharCode(65 + idx);
            answers.push(`${letter}. ${input.value.trim()}`);
          }
        });
      }

      if(vTitle) {
        votingOptionsData.push({ title: vTitle, desc: vDesc, imgUrl: imgUrl, qType: qType, answers: answers });
      }
    }
    if (votingOptionsData.length === 0) { alert("請至少新增一個題目！"); btn.disabled = false; btn.innerText = window.editingEventId ? "💾 儲存修改" : "極速建立活動"; return; }
  }

  const isEditing = !!window.editingEventId;
  const actionName = isEditing ? 'updateEvent' : 'createEvent';

  const payload = {
    action: actionName, title: title, type: type, date: date, deadline: deadline, location: document.getElementById('evLoc').value,
    targetRoles: targetRole, targetCohorts: targetRole === '限定屆數' ? (document.getElementById('evCohort').value || "全部") : "不適用",
    content: document.getElementById('evContent').value, images: selectedImages, votingOptions: votingOptionsData,
    isPinned: isPinned
  };
  
  if (isEditing) payload.eventId = window.editingEventId;

  try {
    const response = await fetch(GAS_API_URL, { 
      method: 'POST', 
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      redirect: 'follow',
      body: JSON.stringify(payload) 
    });
    const result = await response.json();
    if (result.status === 'success') { 
      alert("✅ " + result.message); 
      
      document.getElementById('createEventForm').reset(); 
      selectedImages = []; renderImagePreviews(); 
      toggleRoleInput(); toggleAdminVotingSection(); 
      
      window.editingEventId = null;
      document.getElementById('createEventFormTitle').innerText = "建立專屬活動";
      btn.innerText = "極速建立活動";
      btn.className = "w-full bg-[#1B2A4A] text-[#F2DCAB] font-black py-4 rounded-2xl shadow-lg mt-4 text-base tracking-[0.14em] hover:bg-[#253860] transition active:scale-[0.98]";
      
      loadAdminEvents(); 
      loadEvents();
    } else alert("❌ 失敗：" + result.message);
  } catch (err) { alert("❌ 連線錯誤"); } finally { btn.disabled = false; if(!window.editingEventId) btn.innerText = "極速建立活動"; else btn.innerText = "💾 儲存修改"; }
}

function checkEligibility(targetRole, targetCohortStr) {
  if (!window.currentUserProfile) return false; 
  const myRole = window.currentUserProfile.role; const myCohortStr = window.currentUserProfile.cohort;
  if (targetRole === '全體') return true;
  if (targetRole === '校友會成員') return (myRole !== '一般會員(校友)' && myCohortStr !== '**');
  if (targetRole === '限定屆數') {
    if (!targetCohortStr || targetCohortStr === "全部" || targetCohortStr === "不適用") return true;
    if (String(targetCohortStr).includes('-')) {
      const parts = String(targetCohortStr).split('-'); const min = parseInt(parts[0], 10), max = parseInt(parts[1], 10), myC = parseInt(myCohortStr, 10);
      if(!isNaN(min) && !isNaN(max) && !isNaN(myC)) return myC >= min && myC <= max;
    }
    return String(targetCohortStr).includes(String(myCohortStr));
  }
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
  } catch(e) {}
  return entries;
}

function renderMySeatCard(boxEl, entries) {
  if (!boxEl) return;
  const myName = window.currentUserProfile && window.currentUserProfile.name ? String(window.currentUserProfile.name).trim() : '';
  if (!myName || entries.length === 0) {
    boxEl.classList.add('hidden');
    boxEl.innerHTML = '';
    return;
  }

  const matched = entries.filter(e => e.name.includes(myName) || myName.includes(e.name));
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

// 🌟 個人專屬 VIP 報到卡（含本人誤觸取消報到按鈕；協助他人報到已移至管理後台）
function renderCheckinVipCard(boxEl, evt, entries, hasSeating) {
  if (!boxEl || !evt) return;
  const myName = window.currentUserProfile && window.currentUserProfile.name ? String(window.currentUserProfile.name).trim() : '';
  const myRole = window.currentUserProfile && window.currentUserProfile.role ? String(window.currentUserProfile.role).trim() : '校友貴賓';
  if (!myName) {
    boxEl.classList.add('hidden');
    boxEl.innerHTML = '';
    return;
  }

  const matched = hasSeating ? entries.filter(e => e.name.includes(myName) || myName.includes(e.name)) : [];
  const seatInfo = matched.length > 0 ? matched[0] : null;
  const displayGuestName = seatInfo ? seatInfo.name : myName;

  const rightLabel = hasSeating ? '專屬席次' : '活動類型';
  const rightValue = hasSeating
    ? (seatInfo ? `${seatInfo.tableName}・第 ${seatInfo.seatNum} 席` : '現場彈性席位')
    : (evt.type || '一般活動');

  const isChecked = !!evt.userCheckedIn;
  const timeLabel = evt.checkinTime ? evt.checkinTime.slice(-5) : '';

  const actionAreaHtml = isChecked
    ? `<div class="space-y-2.5">
         <div class="w-full py-3.5 px-4 rounded-xl bg-[#C8A96E]/20 border border-[#DFC38C]/50 text-[#F3E1B8] font-bold text-sm flex items-center justify-center gap-2 tracking-wider">
           <svg class="w-4 h-4 text-[#DFC38C]" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2.5" d="M5 13l4 4L19 7"></path></svg>
           <span>已完成報到${timeLabel ? `（${escapeHtml(timeLabel)}）` : ''}</span>
         </div>
         <button type="button" onclick="undoSelfCheckinAction('${escapeHtml(evt.id)}', '${escapeHtml(displayGuestName)}', this)" class="w-full text-center text-[11px] text-white/60 hover:text-[#DFC38C] underline py-1 transition">
           誤觸報到？點此取消並還原狀態
         </button>
       </div>`
    : `<button type="button" id="vipSelfCheckinBtn" onclick="submitSelfCheckinAction('${escapeHtml(evt.id)}', '${escapeHtml(displayGuestName)}', '${escapeHtml(seatInfo ? seatInfo.tableName : '')}', '${seatInfo ? seatInfo.seatNum : ''}', this)" class="w-full py-3.5 px-4 rounded-xl bg-gradient-to-r from-[#D4B475] via-[#E5C98E] to-[#C8A662] text-[#1B2A4A] font-black text-sm tracking-[0.14em] shadow-lg hover:brightness-105 active:scale-[0.98] transition flex items-center justify-center gap-2">
         <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2.5" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"></path></svg>
         <span>立即完成報到</span>
       </button>`;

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

async function loadEvents() {
  const container = document.getElementById('eventsListContainer');
  container.innerHTML = '<p class="text-center text-[#8C7E6A] text-sm py-8 font-bold tracking-wider">活動同步中...</p>';
  try {
    const payload = { action: 'getEvents', callerId: currentUserLineId }; 
    const response = await fetch(GAS_API_URL, { 
      method: 'POST', 
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      redirect: 'follow',
      body: JSON.stringify(payload) 
    });
    const result = await response.json();
    if (result.status === 'success') {
      window.allEvents = result.events;
      if (result.events.length === 0) {
        container.innerHTML = '<p class="text-center text-[#8C7E6A] text-sm py-8 font-bold">目前尚無近期活動</p>';
        return;
      }
      container.innerHTML = '';
      result.events.forEach(evt => {
        const urlArray = evt.imageUrls ? String(evt.imageUrls).split(',') : [];
        const coverImgRaw = urlArray.length > 0 && urlArray[0] !== "" ? urlArray[0] : "";
        const coverImg = getDriveThumbnailUrl(coverImgRaw);
        
        const coverHtml = coverImg 
          ? `<div class="w-full bg-[#F5F2EC] flex justify-center items-center border-b border-[#ECE4D8]"><img src="${coverImg}" class="w-full h-auto block object-contain" alt="${escapeHtml(evt.title || '活動圖片')}"></div>`
          : `<div class="h-14 w-full bg-gradient-to-r from-[#1B2A4A] via-[#273B66] to-[#1B2A4A] flex items-center px-5"><span class="text-[10px] font-bold tracking-[0.24em] text-[#DFC38C] uppercase">TCFSH ALUMNI EVENT</span></div>`;
        
        let statusHtml = '';
        const isPassed = evt.deadline && new Date() > new Date(evt.deadline);
        const isEligible = checkEligibility(evt.targetRoles, evt.targetCohorts);
        const isSurveyOrVote = String(evt.type).includes('問卷') || String(evt.type).includes('投票');
        
        if (evt.userParticipated) {
          statusHtml = `<span class="bg-[#EDF2FA] text-[#1B2A4A] border border-[#CFDCEF] text-[11px] font-bold px-2.5 py-1 rounded-full">✓ 已${isSurveyOrVote ? '投票' : '報名'}</span>`;
        } else if (isPassed) {
          statusHtml = `<span class="bg-[#FDF2F2] text-[#9F3A38] border border-[#F5DCDC] text-[11px] font-bold px-2.5 py-1 rounded-full">已截止</span>`;
        } else {
          statusHtml = isEligible
            ? `<span class="bg-[#EEF7F2] text-[#1D6F42] border border-[#CBE7D6] text-[11px] font-bold px-2.5 py-1 rounded-full">開放參與</span>`
            : `<span class="bg-[#F2EFE9] text-[#8C7E6A] text-[11px] font-bold px-2.5 py-1 rounded-full">資格不符</span>`;
        }

        const pinnedBadgeHtml = evt.isPinned
          ? `<span class="inline-flex items-center gap-0.5 bg-[#1B2A4A] text-[#F2DCAB] border border-[#C8A96E] text-[10px] font-black px-2.5 py-0.5 rounded-full tracking-wider">📌 置頂</span>`
          : '';
        const cardBorderClass = evt.isPinned
          ? 'border-[#C8A96E] ring-1 ring-[#C8A96E]/30'
          : 'border-[#E6DDD0]';

        container.innerHTML += `
          <div onclick="openEventDetail('${evt.id}', ${isEligible})" class="bg-white rounded-[24px] shadow-[0_10px_28px_-12px_rgba(27,42,74,0.12)] border ${cardBorderClass} overflow-hidden cursor-pointer transform transition active:scale-[0.98] hover:border-[#C8A96E] mb-4 relative">
            ${coverHtml}
            <div class="p-5">
              <div class="flex items-center justify-between gap-2 mb-2 flex-wrap">
                <div class="flex items-center gap-1.5 flex-wrap">
                  ${pinnedBadgeHtml}
                  <span class="inline-block bg-[#FAF8F5] text-[#A8894D] border border-[#E6DDD0] text-[10px] font-bold px-2.5 py-0.5 rounded-full tracking-wider">${escapeHtml(evt.type || '活動')}・限 ${escapeHtml(evt.targetRoles || '全體')}</span>
                </div>
                ${statusHtml}
              </div>
              <h3 class="text-[#1B2A4A] font-black text-lg leading-snug mb-3 tracking-tight">${escapeHtml(evt.title || '未命名')}</h3>
              <div class="flex items-center justify-between pt-3 border-t border-[#F0EAE0] text-xs text-[#7D7160] font-bold">
                <span>🕒 ${escapeHtml(String(evt.date || '').replace('T', ' ').slice(0, 16))}</span>
                <span class="text-[#A8894D] text-[11px]">查看詳情 →</span>
              </div>
            </div>
          </div>`;
      });
    }
  } catch(err) { container.innerHTML = '<p class="text-center text-rose-600 text-sm py-6 font-bold">載入失敗，請重試</p>'; }
}

let activeEventContext = null;
let activeModalSeatingEntries = [];

function filterModalSeating(keyword) {
  renderSeatSearchResults(document.getElementById('modalSeatSearchResults'), activeModalSeatingEntries, keyword);
}

function openEventDetail(eventId, isEligible) {
  try {
    const evt = window.allEvents.find(e => e.id === eventId);
    if(!evt) return;
    activeEventContext = evt;
    
    document.getElementById('modalTitle').innerText = evt.title || '未命名活動'; 
    document.getElementById('modalDate').innerText = String(evt.date || '').replace('T', ' ');
    document.getElementById('modalLocation').innerText = evt.location || "未提供"; 
    document.getElementById('modalTarget').innerText = "限：" + (evt.targetRoles || '無限制');
    document.getElementById('modalCohorts').innerText = evt.targetRoles === '限定屆數' ? (evt.targetCohorts || '全部') : "全部"; 
    
    const safeType = String(evt.type || '');
    const isSurveyOrVote = safeType.includes('問卷') || safeType.includes('投票');
    
    const dlLabel = document.getElementById('modalDeadlineLabel');
    dlLabel.innerText = isSurveyOrVote ? '截止日：' : '報名截止日：';
    document.getElementById('modalDeadline').innerText = evt.deadline ? String(evt.deadline).replace('T', ' ') : '無限制';
    document.getElementById('modalContent').innerText = evt.content || '';
    
    const imgBox = document.getElementById('modalImageContainer'); imgBox.innerHTML = "";
    const urlArray = evt.imageUrls ? String(evt.imageUrls).split(',').filter(u => u !== "") : [];
    if (urlArray.length > 0) {
      imgBox.classList.remove('hidden');
      urlArray.forEach(url => { 
        const thumbUrl = getDriveThumbnailUrl(url); 
        imgBox.innerHTML += `<img src="${thumbUrl}" class="w-full h-auto max-h-[70vh] object-contain flex-shrink-0 snap-center cursor-pointer shadow-sm rounded-xl bg-black/20" onclick="window.open('${url}', '_blank')">`; 
      });
    } else { imgBox.classList.add('hidden'); }

    const seatingLookupSection = document.getElementById('modalSeatingLookupSection');
    const modalSeatSearchInput = document.getElementById('modalSeatSearchInput');
    const modalSeatSearchResults = document.getElementById('modalSeatSearchResults');
    activeModalSeatingEntries = [];
    if (modalSeatSearchInput) modalSeatSearchInput.value = '';
    if (modalSeatSearchResults) modalSeatSearchResults.innerHTML = '';

    if (safeType.includes('聚餐')) {
      activeModalSeatingEntries = extractSeatingEntries(evt.extraData);
      if (activeModalSeatingEntries.length > 0) {
        seatingLookupSection.classList.remove('hidden');
        renderMySeatCard(document.getElementById('modalMySeatBox'), activeModalSeatingEntries);
      } else {
        seatingLookupSection.classList.add('hidden');
      }
    } else {
      seatingLookupSection.classList.add('hidden');
    }
    
    const voteSection = document.getElementById('modalVotingSection');
    const voteList = document.getElementById('votingOptionsList');
    const notice = document.getElementById('voteNotice');
    const extraInputs = document.getElementById('eventExtraInputs');
    const voteSectionTitle = document.getElementById('votingSectionTitle');
    
    if (isSurveyOrVote) {
      voteSection.classList.remove('hidden'); notice.classList.remove('hidden'); extraInputs.classList.add('hidden');
      voteList.innerHTML = '';
      
      let options = [];
      try { 
        const parsed = JSON.parse(evt.extraData || '[]'); 
        options = Array.isArray(parsed) ? parsed : [];
      } catch(e) {}
      
      const isLegacyFormat = options.length > 0 && options[0] && options[0].qType === undefined;

      if (isLegacyFormat) {
        voteSectionTitle.innerText = "請選擇您的方案 (舊版相容模式)";
        notice.innerText = "這是早期的單選活動，送出將覆蓋舊選擇";
        
        let answersHtml = '';
        options.forEach((opt, idx) => {
          if(typeof opt !== 'object') return; 
          const thumbOptUrl = opt.imgUrl ? getDriveThumbnailUrl(opt.imgUrl) : '';
          const imgHtml = thumbOptUrl ? `<img src="${thumbOptUrl}" class="w-16 h-16 object-contain bg-[#FAF8F5] rounded-lg ml-3 cursor-pointer shadow-sm border border-[#E6DDD0]" onclick="window.open('${opt.imgUrl}', '_blank'); event.preventDefault();">` : '';
          
          answersHtml += `
            <label class="relative block cursor-pointer group mb-3">
              <input type="radio" name="voteOption_legacy" value="${escapeHtml(opt.title || '選項')}" class="peer sr-only">
              <div class="rounded-2xl border border-[#E6DDD0] bg-white p-3.5 transition-all peer-checked:border-[#1B2A4A] peer-checked:bg-[#FAF8F5] flex items-center justify-between shadow-sm">
                <div class="flex items-center">
                    <div class="w-5 h-5 rounded-full border-2 border-[#C8A96E] flex items-center justify-center mr-3 peer-checked:border-[#1B2A4A] transition-colors">
                      <div class="w-2.5 h-2.5 bg-[#1B2A4A] rounded-full scale-0 peer-checked:scale-100 transition-transform duration-200"></div>
                    </div>
                    <div>
                        <div class="text-[#1B2A4A] font-bold text-sm">${escapeHtml(opt.title || '未命名選項')}</div>
                        <div class="text-xs text-[#8C7E6A]">${escapeHtml(opt.desc || '')}</div>
                    </div>
                </div>
                ${imgHtml}
              </div>
            </label>`;
        });
        if (answersHtml) voteList.innerHTML = `<div class="p-5 border border-[#E6DDD0] rounded-[22px] mb-5 bg-white shadow-sm">${answersHtml}</div>`;
        
      } else {
        voteSectionTitle.innerText = "請填寫以下問卷／投票";
        notice.innerText = "再次送出將會覆蓋您的舊答案";

        options.forEach((opt, idx) => {
          if(typeof opt !== 'object') return;
          const thumbOptUrl = opt.imgUrl ? getDriveThumbnailUrl(opt.imgUrl) : '';
          const imgHtml = thumbOptUrl ? `<img src="${thumbOptUrl}" class="w-full h-auto max-h-80 object-contain bg-[#FAF8F5] rounded-xl mt-2 mb-4 cursor-pointer shadow-sm border border-[#E6DDD0]" onclick="window.open('${opt.imgUrl}', '_blank'); event.preventDefault();">` : '';
          
          let answersHtml = '';
          if (opt.qType === 'text') {
            answersHtml = `<input type="text" name="voteOption_${idx}" data-title="${escapeHtml(opt.title || '簡答題')}" class="w-full border-b-2 border-[#DFD5C5] p-2 outline-none text-[#1B2A4A] font-bold focus:border-[#B89758] transition bg-transparent" placeholder="請輸入您的回答">`;
          } else {
            const ansArray = Array.isArray(opt.answers) ? opt.answers : [];
            const isCheckbox = (opt.qType === 'checkbox');
            const inputType = isCheckbox ? 'checkbox' : 'radio';
            
            ansArray.forEach(ans => {
               let indicatorHtml = '';
               
               if (isCheckbox) {
                 indicatorHtml = `
                   <div class="w-5 h-5 rounded-md border-2 border-[#C8A96E] flex items-center justify-center mr-3 peer-checked:border-[#1B2A4A] peer-checked:bg-[#1B2A4A] transition-colors">
                     <svg class="w-3 h-3 text-[#F2DCAB] opacity-0 peer-checked:opacity-100 transition-opacity" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="3" d="M5 13l4 4L19 7"></path></svg>
                   </div>`;
               } else {
                 indicatorHtml = `
                   <div class="w-5 h-5 rounded-full border-2 border-[#C8A96E] flex items-center justify-center mr-3 peer-checked:border-[#1B2A4A] transition-colors">
                     <div class="w-2.5 h-2.5 bg-[#1B2A4A] rounded-full scale-0 peer-checked:scale-100 transition-transform duration-200"></div>
                   </div>`;
               }
               
               answersHtml += `
                 <label class="relative block cursor-pointer group mb-3">
                   <input type="${inputType}" name="voteOption_${idx}" value="${escapeHtml(ans)}" class="peer sr-only">
                   <div class="rounded-2xl border border-[#E6DDD0] bg-white p-3.5 transition-all duration-200 peer-checked:border-[#1B2A4A] peer-checked:bg-[#FAF8F5] peer-checked:shadow-sm hover:border-[#C8A96E] flex items-center">
                     ${indicatorHtml}
                     <span class="text-[#1B2A4A] font-bold text-sm transition-colors">${escapeHtml(ans)}</span>
                   </div>
                 </label>`;
            });
          }

          voteList.innerHTML += `
            <div class="p-5 border border-[#E6DDD0] rounded-[22px] mb-5 bg-white shadow-sm">
              <div class="font-black text-[#1B2A4A] text-base mb-1 leading-tight"><span class="text-[#A8894D] mr-1.5">${idx+1}.</span>${escapeHtml(opt.title || '未命名題目')}</div>
              ${opt.desc ? `<div class="text-xs text-[#8C7E6A] mb-3">${escapeHtml(opt.desc)}</div>` : ''}
              ${imgHtml}
              <div class="mt-4">${answersHtml}</div>
            </div>`;
        });
      }
    } else { 
      voteSection.classList.add('hidden'); notice.classList.add('hidden'); 
      extraInputs.classList.remove('hidden'); 
      document.getElementById('evAttendeeCount').value = 1;
      document.getElementById('evPaymentDigits').value = "";
    }

    const btn = document.getElementById('registerEvtBtn');
    const isPassed = evt.deadline && new Date() > new Date(evt.deadline);

    if (isPassed) {
      btn.disabled = true; btn.className = "w-full bg-[#9F3A38]/40 text-white/80 font-bold py-4 rounded-2xl cursor-not-allowed";
      btn.innerText = "已超過截止日期";
    } else if (isEligible) {
      btn.disabled = false; btn.className = "w-full bg-gradient-to-r from-[#1B2A4A] to-[#273B66] hover:brightness-110 text-[#F2DCAB] font-black py-4 rounded-2xl shadow-lg transition active:scale-[0.98] tracking-widest";
      if (evt.userParticipated) {
        btn.innerText = isSurveyOrVote ? "修改我的問卷" : "修改我的報名";
      } else {
        btn.innerText = isSurveyOrVote ? "確定送出問卷" : "確定送出報名";
      }
    } else {
      btn.disabled = true; btn.className = "w-full bg-[#E2D8C8] text-[#8C7E6A] font-bold py-4 rounded-2xl cursor-not-allowed";
      btn.innerText = "您的身分／屆數不符";
    }

    document.getElementById('eventModal').classList.remove('hidden');
  } catch(e) {
    alert("讀取活動內容時發生例外錯誤，已自動擋下崩潰：" + e.message);
  }
}

function closeEventModal() { document.getElementById('eventModal').classList.add('hidden'); activeEventContext = null; }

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
    } catch(e) {}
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

async function submitUserAction() {
  if(!activeEventContext) return;
  let actionType = activeEventContext.type || '一般活動'; 
  let actionValue = '已報名';
  let attendeeCount = 1; let paymentDigits = "";

  if (String(actionType).includes('問卷') || String(actionType).includes('投票')) {
    let resultsObj = {}; 
    let options = [];
    try { 
      const parsed = JSON.parse(activeEventContext.extraData || '[]');
      options = Array.isArray(parsed) ? parsed : [];
    } catch(e){}
    let isValid = true;
    
    const isLegacyFormat = options.length > 0 && options[0] && options[0].qType === undefined;

    if (isLegacyFormat) {
      const checked = document.querySelector(`input[name="voteOption_legacy"]:checked`);
      if (checked) {
         resultsObj['舊版投票選項'] = checked.value;
      } else {
         isValid = false;
      }
    } else {
      options.forEach((opt, idx) => {
        if(typeof opt !== 'object') return;
        if (opt.qType === 'text') {
          const input = document.querySelector(`input[name="voteOption_${idx}"]`);
          if (input && input.value.trim()) {
             resultsObj[opt.title || `Q${idx+1}`] = input.value.trim();
          } else {
             isValid = false; 
          }
        } else if (opt.qType === 'checkbox') {
          const checked = document.querySelectorAll(`input[name="voteOption_${idx}"]:checked`);
          if (checked.length > 0) {
             resultsObj[opt.title || `Q${idx+1}`] = Array.from(checked).map(el => el.value).join(', ');
          } else {
             isValid = false; 
          }
        } else { 
          const checked = document.querySelector(`input[name="voteOption_${idx}"]:checked`);
          if (checked) {
             resultsObj[opt.title || `Q${idx+1}`] = checked.value;
          } else {
             isValid = false; 
          }
        }
      });
    }

    if (!isValid) {
      alert("請確保每一題都已填寫或選擇！"); return;
    }
    actionValue = JSON.stringify(resultsObj);
  } else {
    attendeeCount = document.getElementById('evAttendeeCount').value || 1;
    paymentDigits = document.getElementById('evPaymentDigits').value || "";
  }

  const btn = document.getElementById('registerEvtBtn'); btn.disabled = true; btn.innerText = "資料送出中...";
  try {
    const payload = { 
      action: 'submitEventAction', eventId: activeEventContext.id, eventTitle: activeEventContext.title, 
      eventDate: activeEventContext.date, lineUserId: currentUserLineId, actionType: actionType, actionValue: actionValue,
      attendeeCount: attendeeCount, paymentDigits: paymentDigits 
    };
    const response = await fetch(GAS_API_URL, { 
      method: 'POST', 
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      redirect: 'follow',
      body: JSON.stringify(payload) 
    });
    const result = await response.json();
    if(result.status === 'success') { 
      alert("✅ " + result.message); 
      closeEventModal(); 
      loadEvents(); 
    } else alert("❌ " + result.message);
  } catch(e) { alert("❌ 連線錯誤"); } finally { btn.disabled = false; btn.innerText = "完成"; }
}
