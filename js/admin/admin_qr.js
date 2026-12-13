// 檔案：js/admin/admin_qr.js
// 說明：現場活動報到 QR Code 高清立牌產生器（掃碼直達 LIFF 報到與桌次查詢頁）

function ensureEventQrModal() {
  let modal = document.getElementById('eventQrModal');
  if (modal) return modal;

  modal = document.createElement('div');
  modal.id = 'eventQrModal';
  modal.className = 'fixed inset-0 bg-[#0F172A]/85 z-[75] hidden flex flex-col items-center justify-center p-4 backdrop-blur-sm';
  modal.innerHTML = `
    <div class="bg-[#FAF8F5] rounded-[24px] shadow-2xl w-full max-w-md max-h-[92vh] flex flex-col overflow-hidden border border-[#E6DDD0]">
      <div class="p-4 border-b border-[#E6DDD0] flex justify-between items-center bg-white shrink-0">
        <div>
          <p class="text-[9px] font-bold tracking-[0.22em] text-[#A8894D] uppercase">EVENT CHECK-IN QR</p>
          <h3 class="font-black text-base text-[#1B2A4A]">現場報到立牌 QR Code</h3>
        </div>
        <button onclick="document.getElementById('eventQrModal').classList.add('hidden')" class="text-[#8C7E6A] hover:text-[#1B2A4A] text-2xl font-bold leading-none px-2">&times;</button>
      </div>
      <div class="p-4 overflow-y-auto flex-1 bg-[#F5F2EC] flex flex-col items-center space-y-3">
        <p class="text-xs text-[#8C7E6A] font-bold text-center">可直接列印成 A4／A5 桌牌擺放於報到處，手機可長按圖片儲存</p>
        <img id="eventQrPreviewImg" src="" alt="活動報到 QR 立牌" class="w-full h-auto rounded-xl shadow-md border border-[#E6DDD0] bg-white">
        <div class="w-full bg-white border border-[#E6DDD0] rounded-xl p-2.5 flex items-center gap-2">
          <input type="text" id="eventQrUrlInput" readonly class="flex-1 min-w-0 text-[11px] font-mono text-[#5A657A] bg-transparent outline-none">
          <button type="button" onclick="copyEventCheckinQrUrl()" class="shrink-0 bg-[#FAF8F5] border border-[#C8A96E] text-[#1B2A4A] text-xs font-bold px-3 py-1.5 rounded-lg hover:bg-[#1B2A4A] hover:text-[#F2DCAB] transition">複製連結</button>
        </div>
      </div>
      <div class="p-4 border-t border-[#E6DDD0] bg-white flex gap-3 shrink-0">
        <a id="eventQrDownloadLink" href="#" download="活動報到立牌.png" class="flex-1 bg-[#1B2A4A] text-[#F2DCAB] text-center font-bold py-3 rounded-xl shadow hover:bg-[#253860] transition">下載高清立牌 PNG</a>
        <button onclick="document.getElementById('eventQrModal').classList.add('hidden')" class="px-5 bg-[#EAE3D7] text-[#5C5346] font-bold py-3 rounded-xl hover:bg-[#DFD5C5] transition">關閉</button>
      </div>
    </div>
  `;
  document.body.appendChild(modal);
  return modal;
}

function copyEventCheckinQrUrl() {
  const input = document.getElementById('eventQrUrlInput');
  if (!input || !input.value) return;
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(input.value).then(() => alert('✅ 已複製活動報到專屬連結！'));
  } else {
    input.select();
    document.execCommand('copy');
    alert('✅ 已複製活動報到專屬連結！');
  }
}

function openEventCheckinQrModal(eventId, eventTitle, eventDate) {
  if (typeof MY_LIFF_ID === 'undefined' || !MY_LIFF_ID) {
    alert('尚未設定 LIFF ID，無法產生報到連結。');
    return;
  }
  if (typeof window.qrcode !== 'function') {
    alert('QR Code 繪製模組尚未載入完成，請重新整理頁面後再試。');
    return;
  }

  const checkinUrl = `https://liff.line.me/${MY_LIFF_ID}?tab=checkin&eventId=${encodeURIComponent(eventId)}`;
  const qr = window.qrcode(0, 'H');
  qr.addData(checkinUrl);
  qr.make();

  const baseW = 900;
  const baseH = 1240;
  const scale = 3;
  const canvas = document.createElement('canvas');
  canvas.width = baseW * scale;
  canvas.height = baseH * scale;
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

  // 底色與外框
  ctx.fillStyle = '#F5F2EC';
  ctx.fillRect(0, 0, baseW, baseH);

  // 頂部深藍標題帶
  const headerH = 250;
  const grad = ctx.createLinearGradient(0, 0, baseW, headerH);
  grad.addColorStop(0, '#141F36');
  grad.addColorStop(0.5, '#1B2A4A');
  grad.addColorStop(1, '#141F36');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, baseW, headerH);

  ctx.fillStyle = '#C8A96E';
  ctx.fillRect(0, headerH - 5, baseW, 5);

  ctx.textAlign = 'center';
  ctx.fillStyle = '#DFC38C';
  ctx.font = 'bold 24px "Microsoft JhengHei", "PingFang TC", sans-serif';
  ctx.fillText('中華民國臺中一中校友總會', baseW / 2, 68);

  const cleanTitle = (eventTitle || '校友會活動').trim();
  const titleSize = cleanTitle.length > 18 ? 34 : (cleanTitle.length > 12 ? 42 : 48);
  ctx.fillStyle = '#FFFFFF';
  ctx.font = `bold ${titleSize}px "Microsoft JhengHei", "PingFang TC", sans-serif`;
  ctx.fillText(cleanTitle, baseW / 2, 145, baseW - 90);

  if (eventDate) {
    ctx.fillStyle = '#E8D7B3';
    ctx.font = 'bold 22px "Microsoft JhengHei", "PingFang TC", sans-serif';
    ctx.fillText(`活動時間：${eventDate}`, baseW / 2, 206);
  }

  // 中央白底 QR 卡片
  const cardW = 620;
  const cardH = 620;
  const cardX = (baseW - cardW) / 2;
  const cardY = 300;

  ctx.save();
  ctx.shadowColor = 'rgba(27, 42, 74, 0.16)';
  ctx.shadowBlur = 28;
  ctx.shadowOffsetY = 10;
  roundRectPath(cardX, cardY, cardW, cardH, 32);
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();
  ctx.restore();

  roundRectPath(cardX, cardY, cardW, cardH, 32);
  ctx.strokeStyle = '#C8A96E';
  ctx.lineWidth = 3;
  ctx.stroke();

  // 繪製高對比向量 QR Code
  const moduleCount = qr.getModuleCount();
  const qrDrawSize = 516;
  const cellSize = qrDrawSize / moduleCount;
  const qrOffsetX = cardX + (cardW - qrDrawSize) / 2;
  const qrOffsetY = cardY + (cardH - qrDrawSize) / 2;

  ctx.fillStyle = '#1B2A4A';
  for (let row = 0; row < moduleCount; row++) {
    for (let col = 0; col < moduleCount; col++) {
      if (qr.isDark(row, col)) {
        ctx.fillRect(
          qrOffsetX + col * cellSize,
          qrOffsetY + row * cellSize,
          Math.ceil(cellSize),
          Math.ceil(cellSize)
        );
      }
    }
  }

  // 底部掃碼操作指引
  const badgeW = 520;
  const badgeX = (baseW - badgeW) / 2;
  roundRectPath(badgeX, 962, badgeW, 64, 32);
  ctx.fillStyle = '#1B2A4A';
  ctx.fill();
  ctx.fillStyle = '#F2DCAB';
  ctx.font = 'bold 28px "Microsoft JhengHei", "PingFang TC", sans-serif';
  ctx.fillText('掃碼快速報到  ・  查詢個人桌次', baseW / 2, 1004);

  ctx.fillStyle = '#1B2A4A';
  ctx.font = 'bold 22px "Microsoft JhengHei", "PingFang TC", sans-serif';
  ctx.fillText('① 已建檔校友／理監事：掃碼後點「確認報到」即完成', baseW / 2, 1084);

  ctx.fillStyle = '#5A657A';
  ctx.font = 'bold 20px "Microsoft JhengHei", "PingFang TC", sans-serif';
  ctx.fillText('② 尚未建檔貴賓：可先掃碼查詢桌次，再由現場櫃台協助報到', baseW / 2, 1134);

  ctx.fillStyle = '#A8894D';
  ctx.font = 'bold 17px "Microsoft JhengHei", "PingFang TC", sans-serif';
  ctx.fillText('歡迎點選「會員首頁」建立校友資料，未來活動一鍵即可完成報到', baseW / 2, 1188);

  const dataUrl = canvas.toDataURL('image/png');
  const safeName = cleanTitle.replace(/[:\\/?*\[\]]/g, '_');

  const modal = ensureEventQrModal();
  document.getElementById('eventQrPreviewImg').src = dataUrl;
  document.getElementById('eventQrUrlInput').value = checkinUrl;
  const dlLink = document.getElementById('eventQrDownloadLink');
  dlLink.href = dataUrl;
  dlLink.setAttribute('download', `${safeName}_現場報到立牌.png`);
  modal.classList.remove('hidden');
}
