// 檔案：js/event/event_detail.js (活動列表、嚴格校友會身分驗證、詳情視窗、名額與候補、報名與問卷送出)

function isEventDeadlinePassed(deadlineStr) {
  if (!deadlineStr) return false;
  const cleaned = String(deadlineStr).trim().replace(/\//g, '-').replace('T', ' ').slice(0, 16);
  if (!/^\d{4}-\d{2}-\d{2}/.test(cleaned)) return false;
  const now = new Date();
  const pad = n => String(n).padStart(2, '0');
  const nowStr = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())} ${pad(now.getHours())}:${pad(now.getMinutes())}`;
  const targetStr = cleaned.length === 10 ? cleaned + ' 23:59' : cleaned;
  return nowStr > targetStr;
}

// 🛡️ 嚴格判斷是否為「校友會成員」（理監事、校友顧問／顧問、執行長／策略長／總幹事／副總幹事／幹部等；一般會員(校友)不算）
function isAlumniAssociationMember(role) {
  const r = String(role || '').trim();
  if (!r || r.includes('一般會員') || r === '校友' || r === '貴賓') return false;
  const validKeywords = [
    '理事長', '副理事長', '榮譽理事長', '友會理事長',
    '常務理事', '常務監事', '理事', '監事',
    '校友顧問', '顧問', '校長', '會長',
    '執行長', '策略長', '總幹事', '副總幹事', '幹部'
  ];
  return validKeywords.some(k => r.includes(k));
}

function checkEligibility(targetRole, targetCohortStr) {
  if (!window.currentUserProfile) return false;
  const myRole = String(window.currentUserProfile.role || '').trim();
  const myCohortStr = String(window.currentUserProfile.cohort || '').trim();
  if (!targetRole || targetRole === '全體') return true;
  if (targetRole === '校友會成員') return isAlumniAssociationMember(myRole);
  if (targetRole === '限定屆數') {
    if (!targetCohortStr || targetCohortStr === "全部" || targetCohortStr === "不適用") return true;
    if (String(targetCohortStr).includes('-')) {
      const parts = String(targetCohortStr).split('-');
      const min = parseInt(parts[0], 10);
      const max = parseInt(parts[1], 10);
      const myC = parseInt(myCohortStr, 10);
      if (!isNaN(min) && !isNaN(max) && !isNaN(myC)) return myC >= min && myC <= max;
    }
    return String(targetCohortStr).includes(myCohortStr);
  }
  return false;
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

        const isPassed = isEventDeadlinePassed(evt.deadline);
        const isEligible = checkEligibility(evt.targetRoles, evt.targetCohorts);
        const isSurveyOrVote = String(evt.type || '').includes('問卷') || String(evt.type || '').includes('投票');
        const maxCap = Number(evt.maxCapacity) || 0;
        const regCount = Number(evt.registeredCount) || 0;
        const remaining = maxCap > 0 ? Math.max(0, maxCap - regCount) : null;
        const isFull = !isSurveyOrVote && maxCap > 0 && remaining === 0;
        const userRegStatus = String(evt.userRegStatus || '');
        const isUserWaitlisted = evt.userParticipated && userRegStatus.includes('候補');

        let statusHtml = '';
        if (evt.userParticipated) {
          if (isUserWaitlisted) {
            statusHtml = `<span class="bg-amber-50 text-amber-800 border border-amber-300 text-[11px] font-bold px-2.5 py-1 rounded-full">⏳ ${escapeHtml(userRegStatus)}</span>`;
          } else {
            statusHtml = `<span class="bg-[#EDF2FA] text-[#1B2A4A] border border-[#CFDCEF] text-[11px] font-bold px-2.5 py-1 rounded-full">✓ 已${isSurveyOrVote ? '投票' : '報名'}</span>`;
          }
        } else if (isPassed) {
          statusHtml = `<span class="bg-[#FDF2F2] text-[#9F3A38] border border-[#F5DCDC] text-[11px] font-bold px-2.5 py-1 rounded-full">已截止</span>`;
        } else if (!isEligible) {
          statusHtml = `<span class="bg-[#F2EFE9] text-[#8C7E6A] text-[11px] font-bold px-2.5 py-1 rounded-full">資格不符</span>`;
        } else if (isFull) {
          statusHtml = `<span class="bg-amber-50 text-amber-800 border border-amber-300 text-[11px] font-bold px-2.5 py-1 rounded-full">已額滿・可候補</span>`;
        } else {
          statusHtml = `<span class="bg-[#EEF7F2] text-[#1D6F42] border border-[#CBE7D6] text-[11px] font-bold px-2.5 py-1 rounded-full">開放參與</span>`;
        }

        let capacityBadgeHtml = '';
        if (!isSurveyOrVote && maxCap > 0) {
          capacityBadgeHtml = remaining > 0
            ? `<span class="inline-block bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10px] font-bold px-2 py-0.5 rounded-full">剩餘 ${remaining} 名額</span>`
            : `<span class="inline-block bg-amber-50 text-amber-800 border border-amber-200 text-[10px] font-bold px-2 py-0.5 rounded-full">正取已滿（候補 ${Number(evt.waitlistCount) || 0} 人）</span>`;
        }

        const pinnedBadgeHtml = evt.isPinned
          ? `<span class="inline-flex items-center gap-0.5 bg-[#1B2A4A] text-[#F2DCAB] border border-[#C8A96E] text-[10px] font-black px-2.5 py-0.5 rounded-full tracking-wider">📌 置頂</span>`
          : '';
        const cardBorderClass = evt.isPinned
          ? 'border-[#C8A96E] ring-1 ring-[#C8A96E]/30'
          : 'border-[#E6DDD0]';

        container.innerHTML += `
          <div onclick="openEventDetail('${escapeHtml(evt.id)}', ${isEligible})" class="bg-white rounded-[24px] shadow-[0_10px_28px_-12px_rgba(27,42,74,0.12)] border ${cardBorderClass} overflow-hidden cursor-pointer transform transition active:scale-[0.98] hover:border-[#C8A96E] mb-4 relative">
            ${coverHtml}
            <div class="p-5">
              <div class="flex items-center justify-between gap-2 mb-2 flex-wrap">
                <div class="flex items-center gap-1.5 flex-wrap">
                  ${pinnedBadgeHtml}
                  <span class="inline-block bg-[#FAF8F5] text-[#A8894D] border border-[#E6DDD0] text-[10px] font-bold px-2.5 py-0.5 rounded-full tracking-wider">${escapeHtml(evt.type || '活動')}・限 ${escapeHtml(evt.targetRoles || '全體')}</span>
                  ${capacityBadgeHtml}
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
  } catch (err) {
    container.innerHTML = '<p class="text-center text-rose-600 text-sm py-6 font-bold">載入失敗，請重試</p>';
  }
}

let activeEventContext = null;
let activeModalSeatingEntries = [];

function filterModalSeating(keyword) {
  renderSeatSearchResults(document.getElementById('modalSeatSearchResults'), activeModalSeatingEntries, keyword);
}

function openEventDetail(eventId, isEligible) {
  try {
    const evt = window.allEvents.find(e => e.id === eventId);
    if (!evt) return;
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

    const capEl = document.getElementById('modalCapacityInfo');
    const maxCap = Number(evt.maxCapacity) || 0;
    const regCount = Number(evt.registeredCount) || 0;
    const waitCount = Number(evt.waitlistCount) || 0;
    const isFull = !isSurveyOrVote && maxCap > 0 && regCount >= maxCap;
    if (capEl) {
      if (!isSurveyOrVote && maxCap > 0) {
        const remaining = Math.max(0, maxCap - regCount);
        capEl.classList.remove('hidden');
        if (remaining > 0) {
          capEl.className = 'flex items-center gap-2 text-emerald-800 font-bold bg-emerald-50 border border-emerald-200 px-3.5 py-2.5 rounded-xl text-xs';
          capEl.textContent = `🎟️ 名額上限：${maxCap} 人｜已報名 ${regCount} 人，尚餘 ${remaining} 名額`;
        } else {
          capEl.className = 'flex items-center gap-2 text-amber-900 font-bold bg-amber-50 border border-amber-300 px-3.5 py-2.5 rounded-xl text-xs';
          capEl.textContent = `⏳ 正取 ${maxCap} 人已額滿（目前候補 ${waitCount} 人），送出將自動登記候補順位`;
        }
      } else {
        capEl.classList.add('hidden');
        capEl.textContent = '';
      }
    }

    const imgBox = document.getElementById('modalImageContainer');
    imgBox.innerHTML = "";
    const urlArray = evt.imageUrls ? String(evt.imageUrls).split(',').filter(u => u !== "") : [];
    if (urlArray.length > 0) {
      imgBox.classList.remove('hidden');
      urlArray.forEach(url => {
        const thumbUrl = getDriveThumbnailUrl(url);
        imgBox.innerHTML += `<img src="${thumbUrl}" class="w-full h-auto max-h-[70vh] object-contain flex-shrink-0 snap-center cursor-pointer shadow-sm rounded-xl bg-black/20" onclick="window.open('${escapeHtml(url)}', '_blank')">`;
      });
    } else {
      imgBox.classList.add('hidden');
    }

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
      voteSection.classList.remove('hidden');
      notice.classList.remove('hidden');
      extraInputs.classList.add('hidden');
      voteList.innerHTML = '';

      let options = [];
      try {
        const parsed = JSON.parse(evt.extraData || '[]');
        options = Array.isArray(parsed) ? parsed : [];
      } catch (e) {}

      const isLegacyFormat = options.length > 0 && options[0] && options[0].qType === undefined;

      if (isLegacyFormat) {
        voteSectionTitle.innerText = "請選擇您的方案 (舊版相容模式)";
        notice.innerText = "這是早期的單選活動，送出將覆蓋舊選擇";

        let answersHtml = '';
        options.forEach(opt => {
          if (typeof opt !== 'object') return;
          const thumbOptUrl = opt.imgUrl ? getDriveThumbnailUrl(opt.imgUrl) : '';
          const imgHtml = thumbOptUrl ? `<img src="${thumbOptUrl}" class="w-16 h-16 object-contain bg-[#FAF8F5] rounded-lg ml-3 cursor-pointer shadow-sm border border-[#E6DDD0]" onclick="window.open('${escapeHtml(opt.imgUrl)}', '_blank'); event.preventDefault();">` : '';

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
          if (typeof opt !== 'object') return;
          const thumbOptUrl = opt.imgUrl ? getDriveThumbnailUrl(opt.imgUrl) : '';
          const imgHtml = thumbOptUrl ? `<img src="${thumbOptUrl}" class="w-full h-auto max-h-80 object-contain bg-[#FAF8F5] rounded-xl mt-2 mb-4 cursor-pointer shadow-sm border border-[#E6DDD0]" onclick="window.open('${escapeHtml(opt.imgUrl)}', '_blank'); event.preventDefault();">` : '';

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
              <div class="font-black text-[#1B2A4A] text-base mb-1 leading-tight"><span class="text-[#A8894D] mr-1.5">${idx + 1}.</span>${escapeHtml(opt.title || '未命名題目')}</div>
              ${opt.desc ? `<div class="text-xs text-[#8C7E6A] mb-3">${escapeHtml(opt.desc)}</div>` : ''}
              ${imgHtml}
              <div class="mt-4">${answersHtml}</div>
            </div>`;
        });
      }
    } else {
      voteSection.classList.add('hidden');
      notice.classList.add('hidden');
      extraInputs.classList.remove('hidden');
      document.getElementById('evAttendeeCount').value = 1;
      document.getElementById('evPaymentDigits').value = "";
    }

    const btn = document.getElementById('registerEvtBtn');
    const isPassed = isEventDeadlinePassed(evt.deadline);
    const userRegStatus = String(evt.userRegStatus || '');
    const actualEligible = checkEligibility(evt.targetRoles, evt.targetCohorts);

    if (isPassed) {
      btn.disabled = true;
      btn.className = "w-full bg-[#9F3A38]/40 text-white/80 font-bold py-4 rounded-2xl cursor-not-allowed";
      btn.innerText = "已超過截止日期";
    } else if (actualEligible) {
      btn.disabled = false;
      if (evt.userParticipated) {
        btn.className = "w-full bg-gradient-to-r from-[#1B2A4A] to-[#273B66] hover:brightness-110 text-[#F2DCAB] font-black py-4 rounded-2xl shadow-lg transition active:scale-[0.98] tracking-widest";
        if (isSurveyOrVote) {
          btn.innerText = "修改我的問卷";
        } else {
          btn.innerText = userRegStatus.includes('候補') ? `修改我的報名（目前：${userRegStatus}）` : "修改我的報名";
        }
      } else if (isFull) {
        btn.className = "w-full bg-gradient-to-r from-[#B8860B] to-[#C8A662] hover:brightness-110 text-white font-black py-4 rounded-2xl shadow-lg transition active:scale-[0.98] tracking-widest";
        btn.innerText = "名額已滿・登記候補";
      } else {
        btn.className = "w-full bg-gradient-to-r from-[#1B2A4A] to-[#273B66] hover:brightness-110 text-[#F2DCAB] font-black py-4 rounded-2xl shadow-lg transition active:scale-[0.98] tracking-widest";
        btn.innerText = isSurveyOrVote ? "確定送出問卷" : "確定送出報名";
      }
    } else {
      btn.disabled = true;
      btn.className = "w-full bg-[#E2D8C8] text-[#8C7E6A] font-bold py-4 rounded-2xl cursor-not-allowed";
      btn.innerText = "您的身分／屆數不符";
    }

    document.getElementById('eventModal').classList.remove('hidden');
  } catch (e) {
    console.error('[EventDetailError]', e);
    alert("讀取活動內容失敗，請重新整理後再試");
  }
}

function closeEventModal() {
  document.getElementById('eventModal').classList.add('hidden');
  activeEventContext = null;
}

async function submitUserAction() {
  if (!activeEventContext) return;
  let actionType = activeEventContext.type || '一般活動';
  let actionValue = '已報名';
  let attendeeCount = 1;
  let paymentDigits = "";

  if (String(actionType).includes('問卷') || String(actionType).includes('投票')) {
    let resultsObj = {};
    let options = [];
    try {
      const parsed = JSON.parse(activeEventContext.extraData || '[]');
      options = Array.isArray(parsed) ? parsed : [];
    } catch (e) {}
    let isValid = true;

    const isLegacyFormat = options.length > 0 && options[0] && options[0].qType === undefined;

    if (isLegacyFormat) {
      const checked = document.querySelector('input[name="voteOption_legacy"]:checked');
      if (checked) {
        resultsObj['舊版投票選項'] = checked.value;
      } else {
        isValid = false;
      }
    } else {
      options.forEach((opt, idx) => {
        if (typeof opt !== 'object') return;
        if (opt.qType === 'text') {
          const input = document.querySelector(`input[name="voteOption_${idx}"]`);
          if (input && input.value.trim()) {
            resultsObj[opt.title || `Q${idx + 1}`] = input.value.trim();
          } else {
            isValid = false;
          }
        } else if (opt.qType === 'checkbox') {
          const checked = document.querySelectorAll(`input[name="voteOption_${idx}"]:checked`);
          if (checked.length > 0) {
            resultsObj[opt.title || `Q${idx + 1}`] = Array.from(checked).map(el => el.value).join(', ');
          } else {
            isValid = false;
          }
        } else {
          const checked = document.querySelector(`input[name="voteOption_${idx}"]:checked`);
          if (checked) {
            resultsObj[opt.title || `Q${idx + 1}`] = checked.value;
          } else {
            isValid = false;
          }
        }
      });
    }

    if (!isValid) {
      alert("請確保每一題都已填寫或選擇！");
      return;
    }
    actionValue = JSON.stringify(resultsObj);
  } else {
    attendeeCount = document.getElementById('evAttendeeCount').value || 1;
    paymentDigits = document.getElementById('evPaymentDigits').value || "";
  }

  const btn = document.getElementById('registerEvtBtn');
  btn.disabled = true;
  btn.innerText = "資料送出中...";
  try {
    const payload = {
      action: 'submitEventAction',
      eventId: activeEventContext.id,
      eventTitle: activeEventContext.title,
      eventDate: activeEventContext.date,
      lineUserId: currentUserLineId,
      actionType: actionType,
      actionValue: actionValue,
      attendeeCount: attendeeCount,
      paymentDigits: paymentDigits
    };
    const response = await fetch(GAS_API_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      redirect: 'follow',
      body: JSON.stringify(payload)
    });
    const result = await response.json();
    if (result.status === 'success') {
      alert("✅ " + result.message);
      closeEventModal();
      loadEvents();
    } else {
      alert("❌ " + (result.message || "送出失敗，請稍後再試"));
    }
  } catch (e) {
    alert("❌ 連線錯誤，請稍後再試");
  } finally {
    btn.disabled = false;
    btn.innerText = "完成";
  }
}
