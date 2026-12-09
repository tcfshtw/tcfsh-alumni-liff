// 檔案：event.js (v24.0 聚餐自動帶出桌次 + 僅限參與名單即時搜尋 + 現場報到速查)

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
    content: document.getElementById('evContent').value, images: selectedImages, votingOptions: votingOptionsData 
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
      document.getElementById('createEventFormTitle').innerHTML = `<span class="bg-red-100 p-1.5 rounded-lg text-red-700">📅</span> 建立專屬活動`;
      btn.innerText = "極速建立活動";
      btn.className = "w-full bg-red-700 text-white font-bold py-4 rounded-xl shadow-lg mt-4 text-lg hover:bg-red-800 transition active:scale-95 border-b-4 border-red-900";
      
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

// 🌟 解析聚餐活動的桌次名單（嚴格只取出有填寫姓名的實際參與者）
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

// 🌟 渲染本人座位卡片（自動比對已登入會員姓名）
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
      <div class="flex items-center justify-between bg-white px-3 py-2 rounded-lg border border-purple-100 shadow-sm mt-2">
        <span class="font-bold text-gray-800 text-sm">${escapeHtml(m.name)}</span>
        <span class="bg-purple-600 text-white text-xs font-black px-3 py-1 rounded-full">${escapeHtml(m.tableName)} 第 ${m.seatNum} 號</span>
      </div>
    `).join('');
    boxEl.innerHTML = `
      <div class="text-xs font-bold text-purple-800">🎉 系統已自動為您找到座位：</div>
      ${seatsHtml}
    `;
    boxEl.classList.remove('hidden');
  } else {
    boxEl.classList.add('hidden');
    boxEl.innerHTML = '';
  }
}

// 🌟 共用即時搜尋渲染器（僅顯示本場參與名單，絕不亂跳）
function renderSeatSearchResults(containerEl, entries, keyword) {
  if (!containerEl) return;
  const q = keyword ? keyword.trim().toLowerCase() : '';
  if (!q) {
    containerEl.innerHTML = '';
    return;
  }
  const matches = entries.filter(e => e.name.toLowerCase().includes(q) || e.tableName.toLowerCase().includes(q));
  if (matches.length === 0) {
    containerEl.innerHTML = `<p class="text-xs text-gray-400 text-center py-2">查無符合「${escapeHtml(keyword.trim())}」的本場名單</p>`;
    return;
  }
  containerEl.innerHTML = matches.map(m => `
    <div class="flex items-center justify-between bg-gray-50 px-3 py-2.5 rounded-xl border border-gray-200">
      <span class="font-bold text-gray-800 text-sm">${escapeHtml(m.name)}</span>
      <span class="bg-blue-700 text-white text-xs font-bold px-3 py-1 rounded-full whitespace-nowrap">${escapeHtml(m.tableName)}・第 ${m.seatNum} 號</span>
    </div>
  `).join('');
}

async function loadEvents() {
  const container = document.getElementById('eventsListContainer'); container.innerHTML = '<p class="text-center text-gray-500 py-4">同步中...</p>';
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
      if (result.events.length === 0) { container.innerHTML = '<p class="text-center text-gray-500 py-4">目前沒有活動</p>'; return; }
      container.innerHTML = '';
      result.events.forEach(evt => {
        const urlArray = evt.imageUrls ? String(evt.imageUrls).split(',') : [];
        const coverImgRaw = urlArray.length > 0 && urlArray[0] !== "" ? urlArray[0] : "";
        const coverImg = getDriveThumbnailUrl(coverImgRaw);
        
        const coverHtml = coverImg 
          ? `<div class="w-full bg-gray-100 flex justify-center items-center"><img src="${coverImg}" class="w-full h-auto block object-contain" alt="${escapeHtml(evt.title || '活動圖片')}"></div>`
          : `<div class="h-16 w-full bg-gradient-to-r from-blue-900 to-blue-700"></div>`;
        
        let statusHtml = '';
        const isPassed = evt.deadline && new Date() > new Date(evt.deadline);
        const isEligible = checkEligibility(evt.targetRoles, evt.targetCohorts);
        const isSurveyOrVote = String(evt.type).includes('問卷') || String(evt.type).includes('投票');
        
        if (evt.userParticipated) {
          statusHtml = `<span class="bg-blue-100 text-blue-700 text-xs font-bold px-2 py-1 rounded">✅ 已${isSurveyOrVote ? '投票' : '報名'}</span>`;
        } else if (isPassed) {
          statusHtml = `<span class="bg-red-100 text-red-700 text-xs font-bold px-2 py-1 rounded">已截止</span>`;
        } else {
          statusHtml = isEligible ? `<span class="bg-green-100 text-green-700 text-xs font-bold px-2 py-1 rounded">✅ 可參與</span>` : `<span class="bg-gray-200 text-gray-500 text-xs font-bold px-2 py-1 rounded">🚫 資格不符</span>`;
        }

        container.innerHTML += `
          <div onclick="openEventDetail('${evt.id}', ${isEligible})" class="bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden cursor-pointer transform transition active:scale-95 mb-4 relative">
            ${coverHtml}
            <div class="p-4">
              <span class="inline-block bg-red-600 text-white text-[10px] font-bold px-2 py-0.5 rounded-full mb-1.5">${escapeHtml(evt.type || '活動')} | 限：${escapeHtml(evt.targetRoles || '無')}</span>
              <h3 class="text-gray-900 font-bold text-lg leading-snug mb-2">${escapeHtml(evt.title || '未命名')}</h3>
              <div class="flex justify-between items-center pt-2 border-t border-gray-100">
                <span class="text-xs text-gray-500">🕒 ${escapeHtml(String(evt.date || '').replace('T', ' '))}</span>
                ${statusHtml}
              </div>
            </div>
          </div>`;
      });
    }
  } catch(err) { container.innerHTML = '<p class="text-center text-red-500">載入失敗</p>'; }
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
        imgBox.innerHTML += `<img src="${thumbUrl}" class="w-full h-auto max-h-[70vh] object-contain flex-shrink-0 snap-center cursor-pointer shadow-sm rounded bg-black/20" onclick="window.open('${url}', '_blank')">`; 
      });
    } else { imgBox.classList.add('hidden'); }

    // 🌟 聚餐活動桌次查詢區塊初始化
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
        voteSectionTitle.innerText = "🔘 請選擇您的方案 (舊版相容模式)";
        notice.innerText = "💡 這是早期的單選活動，送出將覆蓋舊選擇。";
        
        let answersHtml = '';
        options.forEach((opt, idx) => {
          if(typeof opt !== 'object') return; 
          const thumbOptUrl = opt.imgUrl ? getDriveThumbnailUrl(opt.imgUrl) : '';
          const imgHtml = thumbOptUrl ? `<img src="${thumbOptUrl}" class="w-16 h-16 object-contain bg-gray-50 rounded ml-3 cursor-pointer shadow-sm border border-gray-200" onclick="window.open('${opt.imgUrl}', '_blank'); event.preventDefault();">` : '';
          
          answersHtml += `
            <label class="relative block cursor-pointer group mb-3">
              <input type="radio" name="voteOption_legacy" value="${escapeHtml(opt.title || '選項')}" class="peer sr-only">
              <div class="rounded-xl border-2 border-gray-100 bg-white p-3 transition-all peer-checked:border-purple-600 peer-checked:bg-purple-50 flex items-center justify-between shadow-sm hover:border-purple-200">
                <div class="flex items-center">
                    <div class="w-5 h-5 rounded-full border-2 border-gray-300 flex items-center justify-center mr-3 peer-checked:border-purple-600 transition-colors">
                      <div class="w-2.5 h-2.5 bg-purple-600 rounded-full scale-0 peer-checked:scale-100 transition-transform duration-200"></div>
                    </div>
                    <div>
                        <div class="text-gray-700 font-bold text-sm peer-checked:text-purple-900">${escapeHtml(opt.title || '未命名選項')}</div>
                        <div class="text-xs text-gray-500">${escapeHtml(opt.desc || '')}</div>
                    </div>
                </div>
                ${imgHtml}
              </div>
            </label>`;
        });
        if (answersHtml) voteList.innerHTML = `<div class="p-5 border border-gray-100 rounded-2xl mb-5 bg-white shadow-sm">${answersHtml}</div>`;
        
      } else {
        voteSectionTitle.innerText = "📝 請填寫以下問卷/投票";
        notice.innerText = "💡 再次送出將會覆蓋您的舊答案。";

        options.forEach((opt, idx) => {
          if(typeof opt !== 'object') return;
          const thumbOptUrl = opt.imgUrl ? getDriveThumbnailUrl(opt.imgUrl) : '';
          const imgHtml = thumbOptUrl ? `<img src="${thumbOptUrl}" class="w-full h-auto max-h-80 object-contain bg-gray-50 rounded-lg mt-2 mb-4 cursor-pointer shadow-sm border border-gray-200" onclick="window.open('${opt.imgUrl}', '_blank'); event.preventDefault();">` : '';
          
          let answersHtml = '';
          if (opt.qType === 'text') {
            answersHtml = `<input type="text" name="voteOption_${idx}" data-title="${escapeHtml(opt.title || '簡答題')}" class="w-full border-b-2 border-gray-300 p-2 outline-none text-gray-800 focus:border-purple-600 transition bg-transparent" placeholder="您的回答">`;
          } else {
            const ansArray = Array.isArray(opt.answers) ? opt.answers : [];
            const isCheckbox = (opt.qType === 'checkbox');
            const inputType = isCheckbox ? 'checkbox' : 'radio';
            
            ansArray.forEach(ans => {
               let indicatorHtml = '';
               
               if (isCheckbox) {
                 indicatorHtml = `
                   <div class="w-5 h-5 rounded-md border-2 border-gray-300 flex items-center justify-center mr-3 peer-checked:border-purple-600 peer-checked:bg-purple-600 transition-colors">
                     <svg class="w-3 h-3 text-white opacity-0 peer-checked:opacity-100 transition-opacity" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="3" d="M5 13l4 4L19 7"></path></svg>
                   </div>`;
               } else {
                 indicatorHtml = `
                   <div class="w-5 h-5 rounded-full border-2 border-gray-300 flex items-center justify-center mr-3 peer-checked:border-purple-600 transition-colors">
                     <div class="w-2.5 h-2.5 bg-purple-600 rounded-full scale-0 peer-checked:scale-100 transition-transform duration-200"></div>
                   </div>`;
               }
               
               answersHtml += `
                 <label class="relative block cursor-pointer group mb-3">
                   <input type="${inputType}" name="voteOption_${idx}" value="${escapeHtml(ans)}" class="peer sr-only">
                   <div class="rounded-xl border-2 border-gray-100 bg-white p-3 transition-all duration-300 peer-checked:border-purple-600 peer-checked:bg-purple-50 peer-checked:shadow-sm hover:border-purple-200 flex items-center">
                     ${indicatorHtml}
                     <span class="text-gray-700 font-bold text-sm peer-checked:text-purple-900 transition-colors">${escapeHtml(ans)}</span>
                   </div>
                 </label>`;
            });
          }

          voteList.innerHTML += `
            <div class="p-5 border border-gray-100 rounded-2xl mb-5 bg-white shadow-sm">
              <div class="font-bold text-gray-800 text-lg mb-1 leading-tight"><span class="text-purple-600 mr-1">${idx+1}.</span> ${escapeHtml(opt.title || '未命名題目')}</div>
              ${opt.desc ? `<div class="text-xs text-gray-500 mb-3">${escapeHtml(opt.desc)}</div>` : ''}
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
      btn.disabled = true; btn.className = "w-full bg-red-800 text-gray-300 font-bold py-4 rounded-xl cursor-not-allowed";
      btn.innerText = "🚫 已超過截止日期";
    } else if (isEligible) {
      btn.disabled = false; btn.className = "w-full bg-red-600 hover:bg-red-700 text-white font-bold py-4 rounded-xl shadow-md transition active:scale-95";
      if (evt.userParticipated) {
        btn.innerText = isSurveyOrVote ? "✏️ 修改我的問卷" : "✏️ 修改我的報名";
      } else {
        btn.innerText = isSurveyOrVote ? "📤 確定送出" : "🎟️ 確定送出報名";
      }
    } else {
      btn.disabled = true; btn.className = "w-full bg-gray-300 text-gray-500 font-bold py-4 rounded-xl cursor-not-allowed";
      btn.innerText = "🚫 您的身分/屆數不符";
    }

    document.getElementById('eventModal').classList.remove('hidden');
  } catch(e) {
    alert("讀取活動內容時發生例外錯誤，已自動擋下崩潰：" + e.message);
  }
}

function closeEventModal() { document.getElementById('eventModal').classList.add('hidden'); activeEventContext = null; }

// 🌟 活動報到頁：現場桌次速查引擎
let checkinSeatingEntries = [];

async function initCheckinTab(forceReload = false) {
  const selectEl = document.getElementById('checkinEventSelect');
  const mySeatBox = document.getElementById('checkinMySeatBox');
  const resultsEl = document.getElementById('checkinSeatSearchResults');
  const inputEl = document.getElementById('checkinSeatSearchInput');
  if (!selectEl) return;

  if (forceReload || !window.allEvents || window.allEvents.length === 0) {
    selectEl.innerHTML = '<option value="">載入聚餐活動中...</option>';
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

  const diningEvents = (window.allEvents || []).filter(e => String(e.type || '').includes('聚餐'));
  if (diningEvents.length === 0) {
    selectEl.innerHTML = '<option value="">目前尚無聚餐活動</option>';
    checkinSeatingEntries = [];
    if (mySeatBox) mySeatBox.classList.add('hidden');
    if (resultsEl) resultsEl.innerHTML = '';
    return;
  }

  selectEl.innerHTML = diningEvents.map(e => `<option value="${escapeHtml(e.id)}">${escapeHtml(e.title)} (${escapeHtml(String(e.date || '').split('T')[0])})</option>`).join('');
  if (inputEl) inputEl.value = '';
  onCheckinEventChange();
}

function onCheckinEventChange() {
  const selectEl = document.getElementById('checkinEventSelect');
  const mySeatBox = document.getElementById('checkinMySeatBox');
  const resultsEl = document.getElementById('checkinSeatSearchResults');
  const inputEl = document.getElementById('checkinSeatSearchInput');
  if (!selectEl) return;

  const evt = (window.allEvents || []).find(e => e.id === selectEl.value);
  checkinSeatingEntries = evt ? extractSeatingEntries(evt.extraData) : [];
  renderMySeatCard(mySeatBox, checkinSeatingEntries);
  if (inputEl && inputEl.value.trim()) {
    renderSeatSearchResults(resultsEl, checkinSeatingEntries, inputEl.value);
  } else if (resultsEl) {
    resultsEl.innerHTML = checkinSeatingEntries.length === 0
      ? '<p class="text-xs text-gray-400 text-center py-2">本場活動尚未公布桌次名單</p>'
      : '';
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
