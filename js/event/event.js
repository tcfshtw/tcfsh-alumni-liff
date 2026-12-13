// 檔案：js/event/event.js
// 說明：共用 HTML 跳脫工具、圖片壓縮上傳與建立／編輯活動送出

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
    } catch (e) {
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
  } catch (e) {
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
  const maxCapacityEl = document.getElementById('evMaxCapacity');
  const maxCapacity = maxCapacityEl ? (parseInt(maxCapacityEl.value, 10) || 0) : 0;

  if (!title || !date) { alert("請填寫主標題與日期！"); return; }
  
  const btn = document.getElementById('createEventBtn'); btn.disabled = true; btn.innerText = "資料處理中...";
  const targetRole = document.getElementById('evRole').value;

  let votingOptionsData = [];
  if (String(type).includes('問卷') || String(type).includes('投票')) {
    const optDivs = document.getElementById('votingOptionsContainer').querySelectorAll('.question-block');
    for (let div of optDivs) {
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

      if (vTitle) {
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
    isPinned: isPinned, maxCapacity: maxCapacity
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
  } catch (err) { alert("❌ 連線錯誤"); } finally { btn.disabled = false; if (!window.editingEventId) btn.innerText = "極速建立活動"; else btn.innerText = "💾 儲存修改"; }
}
