// 檔案：admin_survey_ui.js (後台進階問卷/投票動態題目建立器)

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
