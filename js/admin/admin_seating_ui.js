// ==========================================
// 桌次管理 UI 渲染、儲存與匯出模組（由 admin_seating.js 拆分）
// ==========================================

function renderSeatingGrid() {
  const container = document.getElementById('printableSeating'); container.innerHTML = '';
  if (seatingData.length === 0) { container.innerHTML = '<p class="text-center text-[#8C7E6A] py-10 font-bold">尚無桌次，請由上方選單新增</p>'; return; }
  seatingData.forEach(table => {
    normalizeTableStructure(table);
    const filledCount = table.guests.filter(g => g && String(g).trim() !== '').length;
    const isFull = filledCount >= table.seats;
    const canAddMore = table.seats < (table.baseSeats + 2);
    const vegCount = table.notes.filter(n => n && n.includes('素食')).length;
    const kidCount = table.notes.filter(n => n && n.includes('兒童')).length;

    let seatHtml = '';
    for (let i = 0; i < table.seats; i++) {
      const val = (table.guests[i] || '').trim();
      const noteStr = table.notes[i] || '';
      const isVeg = noteStr.includes('素食');
      const isKid = noteStr.includes('兒童');
      const isExtraSeat = i >= table.baseSeats;
      const isCompanionSeat = val.includes('(伉儷)') || val.includes('(家眷)');
      let companionControlsHtml = '';

      if (val && !isCompanionSeat) {
        const baseName = val.split(' (')[0].split('(')[0].split('（')[0].trim();
        const alreadyHasCompanion = table.guests.some(g => {
          const s = (g || '').trim();
          return s === `${baseName} (伉儷)` || s === `${baseName} (家眷)`;
        });

        if (alreadyHasCompanion) {
          companionControlsHtml = `<span class="no-print shrink-0 text-[10px] font-bold px-1.5 py-0.5 rounded bg-[#F0EAE0] text-[#8C7E6A] whitespace-nowrap">已加眷屬</span>`;
        } else {
          companionControlsHtml = `
            <button type="button" onclick="addCompanionSeat('${escapeJsAttr(table.id)}', ${i}, '伉儷')" class="no-print shrink-0 text-[10px] font-bold px-1.5 py-1 rounded bg-rose-50 text-rose-700 border border-rose-200 hover:bg-rose-100 active:scale-95 transition whitespace-nowrap">+伉儷</button>
            <button type="button" onclick="addCompanionSeat('${escapeJsAttr(table.id)}', ${i}, '家眷')" class="no-print shrink-0 text-[10px] font-bold px-1.5 py-1 rounded bg-amber-50 text-amber-800 border border-amber-200 hover:bg-amber-100 active:scale-95 transition whitespace-nowrap">+家眷</button>
          `;
        }
      }

      const noteControlsHtml = `
        <button type="button" onclick="toggleSeatNote('${escapeJsAttr(table.id)}', ${i}, '素食')" class="no-print shrink-0 text-[10px] font-bold px-1.5 py-1 rounded border transition whitespace-nowrap ${isVeg ? 'bg-emerald-600 text-white border-emerald-700 shadow-sm' : 'bg-white text-gray-400 border-gray-200 hover:border-emerald-400 hover:text-emerald-600'}" title="標記素食套餐">素</button>
        <button type="button" onclick="toggleSeatNote('${escapeJsAttr(table.id)}', ${i}, '兒童')" class="no-print shrink-0 text-[10px] font-bold px-1.5 py-1 rounded border transition whitespace-nowrap ${isKid ? 'bg-sky-600 text-white border-sky-700 shadow-sm' : 'bg-white text-gray-400 border-gray-200 hover:border-sky-400 hover:text-sky-600'}" title="標記兒童座位">童</button>
      `;

      const clearBtnHtml = val
        ? `<button type="button" onclick="clearSeatGuest('${escapeJsAttr(table.id)}', ${i})" class="no-print shrink-0 w-6 h-6 flex items-center justify-center rounded-full bg-rose-50 text-rose-500 hover:bg-rose-100 hover:text-rose-700 active:scale-90 transition font-bold text-xs ml-0.5" title="清除此座位">✕</button>`
        : `<span class="no-print shrink-0 w-6 h-6"></span>`;

      seatHtml += `
        <div class="seat-input-wrap flex items-center border-b border-[#EFE9DF] py-1.5 gap-1 ${isExtraSeat ? 'bg-[#FDFBF7] px-1 rounded-lg' : ''}">
          <span class="w-5 text-center text-xs ${isExtraSeat ? 'text-emerald-700 bg-emerald-50 rounded' : 'text-[#A8894D]'} font-bold shrink-0">${i+1}</span>
          <button type="button" onclick="event.stopPropagation(); toggleSeatDropdownBtn('${escapeJsAttr(table.id)}', ${i})" class="no-print shrink-0 w-7 h-7 flex items-center justify-center rounded-lg bg-[#FAF8F5] border border-[#E6DDD0] text-[#1B2A4A] hover:border-[#C8A96E] active:scale-90 transition" title="展開排序名單">
            <svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2.5" d="M19 9l-7 7-7-7"></path></svg>
          </button>
          <input
            type="text"
            id="seatInput_${escapeHtml(table.id)}_${i}"
            autocomplete="off"
            value="${escapeHtml(table.guests[i] || '')}"
            oncompositionstart="isSeatImeComposing=true; hideSeatDropdown();"
            oncompositionend="isSeatImeComposing=false; handleSeatInput(this, '${escapeJsAttr(table.id)}', ${i});"
            oninput="handleSeatInput(this, '${escapeJsAttr(table.id)}', ${i})"
            onblur="handleSeatBlur(this, '${escapeJsAttr(table.id)}', ${i})"
            placeholder="${isExtraSeat ? '加開席位' : '點左側選單或輸入'}"
            class="flex-1 min-w-0 bg-transparent outline-none px-1 py-1 text-sm font-bold ${isCompanionSeat ? 'text-rose-700' : 'text-[#1B2A4A]'} placeholder-[#C8BEB0]"
          >
          ${noteControlsHtml}
          ${companionControlsHtml}
          ${clearBtnHtml}
        </div>`;
    }

    const isMain = table.type === 'main';
    const metaBadges = [
      `已排 ${filledCount}/${table.seats} 位`,
      vegCount > 0 ? `素${vegCount}` : '',
      kidCount > 0 ? `童${kidCount}` : ''
    ].filter(Boolean).join('・');

    const addSeatBtnHtml = canAddMore
      ? `<button type="button" onclick="addExtraSeat('${escapeJsAttr(table.id)}')" class="no-print shrink-0 w-7 h-7 rounded-full flex items-center justify-center font-black text-base transition ${isFull ? 'bg-emerald-600 text-white shadow hover:bg-emerald-700 active:scale-90' : 'bg-black/10 text-gray-400 cursor-not-allowed'}" title="${isFull ? '點此加開 1 個額外座位（最多加2席）' : '填滿目前座位後可點擊加位'}">+</button>`
      : '';

    container.innerHTML += `
      <div class="table-card bg-white border ${isMain ? 'border-[#C8A96E]' : 'border-[#E6DDD0]'} rounded-2xl shadow-sm overflow-hidden mb-6 page-break-avoid">
        <div class="${isMain ? 'bg-[#1B2A4A] text-[#F2DCAB]' : 'bg-[#FAF8F5] text-[#1B2A4A]'} border-b ${isMain ? 'border-[#C8A96E]/40' : 'border-[#E6DDD0]'} px-4 py-3 flex justify-between items-center gap-2">
          <input type="text" value="${escapeHtml(table.name)}" onchange="updateTableName('${escapeJsAttr(table.id)}', this.value)" class="font-black bg-transparent outline-none flex-1 min-w-0">
          <span class="text-xs font-bold whitespace-nowrap ${isMain ? 'text-[#DFC38C]' : 'text-[#8C7E6A]'}">${metaBadges}</span>
          ${addSeatBtnHtml}
          <button onclick="removeTable('${escapeJsAttr(table.id)}')" class="text-rose-400 hover:text-rose-600 no-print font-bold text-2xl leading-none px-1">&times;</button>
        </div>
        <div class="p-3.5 grid grid-cols-1 md:grid-cols-2 gap-x-4 gap-y-1">${seatHtml}</div>
      </div>`;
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
      if (result.externalAdded > 0) sortedSeatingMembers = [];
      if (typeof loadEvents === 'function') loadEvents();
      if (typeof loadAdminCheckinOverview === 'function') loadAdminCheckinOverview();
    } else alert("❌ 儲存失敗");
  } catch(e) { alert("❌ 連線錯誤"); } finally { btn.innerText = "儲存"; btn.disabled = false; }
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

  let rows = [['桌次名稱', '桌型', '本桌已排人數', '座號', '貴賓姓名', '特殊備註(素食/兒童)']];
  seatingData.forEach(table => {
    normalizeTableStructure(table);
    const typeLabel = table.type === 'main' ? '主桌' : '一般桌';
    const filledCount = table.guests.filter(g => g && String(g).trim() !== '').length;
    const countLabel = `${filledCount}/${table.seats}位`;
    for (let i = 0; i < table.seats; i++) {
      const guestName = (table.guests && table.guests[i]) ? String(table.guests[i]).trim() : '';
      const noteStr = (table.notes && table.notes[i]) ? String(table.notes[i]).trim() : '';
      rows.push([table.name || '未命名桌', typeLabel, countLabel, i + 1, guestName, noteStr]);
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

  seatingData.forEach(normalizeTableStructure);
  const mainTables = seatingData.filter(t => t.type === 'main');
  const normalTables = seatingData.filter(t => t.type !== 'main');
  const totalGuests = seatingData.reduce((sum, t) => sum + t.guests.filter(g => g && String(g).trim() !== '').length, 0);
  const totalVeg = seatingData.reduce((sum, t) => sum + t.notes.filter(n => n && n.includes('素食')).length, 0);
  const totalKid = seatingData.reduce((sum, t) => sum + t.notes.filter(n => n && n.includes('兒童')).length, 0);

  const padding = 56;
  const colGap = 36;
  const rowGap = 36;
  const cardWidth = 540;
  const cols = 2;
  const canvasWidth = padding * 2 + cols * cardWidth + (cols - 1) * colGap;

  function calcCardHeight(table) {
    const rowsCount = Math.ceil(table.seats / 2);
    return 68 + rowsCount * 40 + 24;
  }

  let currentY = 230;
  const mainRowHeight = mainTables.length > 0 ? Math.max(...mainTables.map(calcCardHeight)) : 0;
  if (mainTables.length > 0) {
    currentY += mainRowHeight + rowGap + 16;
  }

  let normalRowHeights = [];
  for (let i = 0; i < normalTables.length; i += cols) {
    const slice = normalTables.slice(i, i + cols);
    const maxH = Math.max(...slice.map(calcCardHeight));
    normalRowHeights.push(maxH);
    currentY += maxH + rowGap;
  }

  const canvasHeight = currentY + padding + 20;
  const scale = 2;
  const canvas = document.createElement('canvas');
  canvas.width = canvasWidth * scale;
  canvas.height = canvasHeight * scale;
  const ctx = canvas.getContext('2d');
  ctx.scale(scale, scale);

  function roundRectPath(x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  ctx.fillStyle = '#F5F2EC';
  ctx.fillRect(0, 0, canvasWidth, canvasHeight);

  const headerGrad = ctx.createLinearGradient(0, 0, canvasWidth, 138);
  headerGrad.addColorStop(0, '#141F36');
  headerGrad.addColorStop(0.5, '#1B2A4A');
  headerGrad.addColorStop(1, '#141F36');
  ctx.fillStyle = headerGrad;
  ctx.fillRect(0, 0, canvasWidth, 138);

  ctx.fillStyle = '#C8A96E';
  ctx.fillRect(0, 135, canvasWidth, 3);

  ctx.fillStyle = '#DFC38C';
  ctx.font = 'bold 13px "Helvetica Neue", Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('TCFSH ALUMNI ASSOCIATION  ・  OFFICIAL SEATING PLAN', canvasWidth / 2, 36);

  ctx.fillStyle = '#FFFFFF';
  ctx.font = 'bold 30px "Microsoft JhengHei", "PingFang TC", sans-serif';
  ctx.fillText(`中華民國臺中一中校友總會｜${currentSeatingEventTitle}`, canvasWidth / 2, 78);

  ctx.fillStyle = '#E8D7B3';
  ctx.font = 'bold 16px "Microsoft JhengHei", "PingFang TC", sans-serif';
  let summaryLine = `總桌數：${seatingData.length} 桌　｜　已排定：${totalGuests} 位`;
  if (totalVeg > 0) summaryLine += `　｜　素食：${totalVeg} 位`;
  if (totalKid > 0) summaryLine += `　｜　兒童：${totalKid} 位`;
  ctx.fillText(summaryLine, canvasWidth / 2, 112);

  const stageW = 480;
  const stageX = (canvasWidth - stageW) / 2;
  roundRectPath(stageX, 162, stageW, 44, 22);
  ctx.fillStyle = '#1B2A4A';
  ctx.fill();
  ctx.strokeStyle = '#C8A96E';
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.fillStyle = '#F2DCAB';
  ctx.font = 'bold 18px "Microsoft JhengHei", "PingFang TC", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('舞 台  ／  主 席 台', canvasWidth / 2, 190);

  function drawTableCard(table, x, y, w, h) {
    const isMain = table.type === 'main';
    const filledCount = table.guests.filter(g => g && String(g).trim() !== '').length;

    ctx.save();
    ctx.shadowColor = 'rgba(27, 42, 74, 0.12)';
    ctx.shadowBlur = 18;
    ctx.shadowOffsetY = 6;
    roundRectPath(x, y, w, h, 18);
    ctx.fillStyle = '#FFFFFF';
    ctx.fill();
    ctx.restore();

    roundRectPath(x, y, w, h, 18);
    ctx.strokeStyle = isMain ? '#C8A96E' : '#DFD5C5';
    ctx.lineWidth = isMain ? 2.5 : 1.5;
    ctx.stroke();

    ctx.save();
    roundRectPath(x, y, w, h, 18);
    ctx.clip();

    ctx.fillStyle = isMain ? '#1B2A4A' : '#FAF8F5';
    ctx.fillRect(x, y, w, 54);
    ctx.fillStyle = isMain ? '#C8A96E' : '#E6DDD0';
    ctx.fillRect(x, y + 53, w, 1.5);
    ctx.restore();

    ctx.fillStyle = isMain ? '#F2DCAB' : '#1B2A4A';
    ctx.font = 'bold 21px "Microsoft JhengHei", "PingFang TC", sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(table.name || '未命名桌', x + 22, y + 35);

    ctx.textAlign = 'right';
    ctx.font = 'bold 14px "Microsoft JhengHei", "PingFang TC", sans-serif';
    ctx.fillStyle = isMain ? '#DFC38C' : '#A8894D';
    ctx.fillText(`目前 ${filledCount} / ${table.seats} 位`, x + w - 22, y + 34);

    const colW = (w - 44) / 2;
    for (let i = 0; i < table.seats; i++) {
      const colIdx = i % 2;
      const rowIdx = Math.floor(i / 2);
      const sx = x + 22 + colIdx * colW;
      const sy = y + 86 + rowIdx * 40;

      if (rowIdx < Math.ceil(table.seats / 2) - 1) {
        ctx.fillStyle = '#F2EDE4';
        ctx.fillRect(sx, sy + 11, colW - 14, 1);
      }

      ctx.fillStyle = isMain ? '#1B2A4A' : '#FAF8F5';
      ctx.beginPath();
      ctx.arc(sx + 12, sy - 5, 13, 0, Math.PI * 2);
      ctx.fill();
      if (!isMain) {
        ctx.strokeStyle = '#DFD5C5';
        ctx.lineWidth = 1;
        ctx.stroke();
      }

      ctx.fillStyle = isMain ? '#F2DCAB' : '#A8894D';
      ctx.font = 'bold 12px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(String(i + 1), sx + 12, sy - 1);

      const gName = (table.guests && table.guests[i]) ? String(table.guests[i]).trim() : '';
      const noteStr = (table.notes && table.notes[i]) ? String(table.notes[i]).trim() : '';
      const isVeg = noteStr.includes('素食');
      const isKid = noteStr.includes('兒童');
      const isComp = gName.includes('(伉儷)') || gName.includes('(家眷)');

      let badgePrefix = '';
      if (isVeg) badgePrefix += '[素]';
      if (isKid) badgePrefix += '[童]';

      ctx.fillStyle = gName ? (isComp ? '#9F3A38' : '#1B2A4A') : '#C8BEB0';
      ctx.font = gName ? 'bold 15px "Microsoft JhengHei", "PingFang TC", sans-serif' : '14px sans-serif';
      ctx.textAlign = 'left';

      const maxChars = badgePrefix ? 11 : 14;
      const cleanDisplay = gName ? (gName.length > maxChars ? gName.slice(0, maxChars) + '…' : gName) : '（空席）';
      const finalText = badgePrefix ? `${cleanDisplay} ${badgePrefix}` : cleanDisplay;
      ctx.fillText(finalText, sx + 32, sy);
    }
  }

  let drawY = 230;
  if (mainTables.length > 0) {
    const mainCardW = mainTables.length === 1 ? Math.min(cardWidth + 140, canvasWidth - padding * 2) : cardWidth;
    const totalMainW = mainTables.length * mainCardW + (mainTables.length - 1) * colGap;
    let startX = (canvasWidth - totalMainW) / 2;
    mainTables.forEach((t, idx) => {
      drawTableCard(t, startX + idx * (mainCardW + colGap), drawY, mainCardW, mainRowHeight);
    });
    drawY += mainRowHeight + rowGap + 16;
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
