<!DOCTYPE html>
<html lang="zh-TW">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no">
  <title>中華民國臺中一中校友總會</title>
  <script src="https://cdn.tailwindcss.com"></script>
  <script charset="utf-8" src="https://static.line-scdn.net/liff/edge/2/sdk.js"></script>
  <script src="https://cdn.sheetjs.com/xlsx-0.20.3/package/dist/xlsx.full.min.js"></script>
  <script src="https://cdn.jsdelivr.net/npm/qrcode-generator@1.4.4/qrcode.min.js"></script>
  <style>
    .no-scrollbar::-webkit-scrollbar { display: none; }
    .no-scrollbar { -ms-overflow-style: none; scrollbar-width: none; }
    body { padding-bottom: 84px; background-color: #F5F2EC; color: #1B2A4A; }
    @media print {
      body * { visibility: hidden; }
      #view-seating, #view-seating * { visibility: visible; }
      #view-seating { position: absolute; left: 0; top: 0; width: 100%; height: auto !important; overflow: visible !important; background: white; z-index: 9999; }
      .no-print { display: none !important; }
      #printableSeating { padding: 0; overflow: visible !important; }
      .page-break-avoid { break-inside: avoid; page-break-inside: avoid; }
    }
  </style>
</head>
<body class="bg-[#F5F2EC] min-h-screen font-sans text-[#1B2A4A] antialiased">

  <header class="bg-[#1B2A4A] text-white px-4 py-3.5 shadow-[0_6px_20px_-6px_rgba(27,42,74,0.35)] border-b border-[#C8A96E]/40 sticky top-0 z-50 flex items-center gap-3 no-print">
    <img src="logo2.jpg" alt="Logo" class="h-9 w-9 object-contain bg-white rounded-full p-0.5 cursor-pointer ring-2 ring-[#C8A96E]/60 shadow-sm" onclick="handleSecretDoor()">
    <div>
      <p class="text-[9px] font-bold tracking-[0.24em] text-[#DFC38C] uppercase leading-none mb-0.5">TCFSH ALUMNI ASSOCIATION</p>
      <h1 class="text-[16px] font-bold tracking-wider leading-tight">中華民國臺中一中校友總會</h1>
    </div>
  </header>

  <div id="loadingView" class="fixed inset-0 bg-[#F5F2EC]/85 z-40 flex flex-col items-center justify-center backdrop-blur-md px-6 text-center">
    <div class="animate-spin rounded-full h-11 w-11 border-[3px] border-[#1B2A4A] border-t-[#C8A96E] mb-4"></div>
    <p id="statusMsg" class="text-[#1B2A4A] text-sm font-bold tracking-[0.15em]">系統連線中...</p>
  </div>

  <div id="adminModal" class="fixed inset-0 bg-[#0F172A]/70 z-50 hidden flex flex-col items-center justify-center px-4 backdrop-blur-sm">
    <div class="bg-[#FAF8F5] p-6 rounded-[24px] shadow-2xl w-full max-w-sm border border-[#E6DDD0]">
      <p class="text-[10px] font-bold tracking-[0.22em] text-[#A8894D] uppercase mb-1">ADMIN ACCESS</p>
      <h3 class="text-xl font-black text-[#1B2A4A] mb-4">管理員身分驗證</h3>
      <input type="password" id="adminPwd" class="w-full bg-white border border-[#DFD5C5] p-3.5 rounded-xl outline-none mb-4 focus:border-[#B89758] focus:ring-2 focus:ring-[#B89758]/20 transition font-bold" placeholder="請輸入管理密碼" autocapitalize="off" autocorrect="off">
      <div class="flex gap-3">
        <button onclick="skipAdmin()" class="w-1/2 bg-[#EAE3D7] text-[#5C5346] font-bold py-3 rounded-xl hover:bg-[#DFD5C5] transition">取消</button>
        <button onclick="verifyAdminPwd()" class="w-1/2 bg-[#1B2A4A] text-[#F2DCAB] font-bold py-3 rounded-xl hover:bg-[#253860] shadow-md transition">解鎖進入</button>
      </div>
      <p id="pwdErrorMsg" class="text-rose-600 text-xs mt-3 hidden text-center font-bold">密碼錯誤，請重新確認</p>
    </div>
  </div>

  <div id="adminProfileModal" class="fixed inset-0 bg-[#0F172A]/75 z-50 hidden flex flex-col items-center justify-center p-4 backdrop-blur-sm">
    <div class="bg-[#FAF8F5] rounded-[24px] shadow-2xl w-full max-w-md p-6 border border-[#E6DDD0]">
      <div class="flex justify-between items-start mb-4 pb-3 border-b border-[#E6DDD0]">
        <div>
          <p class="text-[10px] font-bold tracking-[0.2em] text-[#A8894D] uppercase">MEMBER PROFILE</p>
          <h3 class="font-black text-xl text-[#1B2A4A]">會員詳細履歷</h3>
        </div>
        <button onclick="document.getElementById('adminProfileModal').classList.add('hidden')" class="text-[#8C7E6A] hover:text-[#1B2A4A] text-2xl font-bold leading-none px-1">&times;</button>
      </div>
      <div id="adminProfileContent" class="space-y-2.5 text-sm text-[#3D485E]"></div>
    </div>
  </div>

  <div id="adminEventResultModal" class="fixed inset-0 bg-[#0F172A]/75 z-50 hidden flex flex-col items-center justify-center p-4 backdrop-blur-sm">
    <div class="bg-[#FAF8F5] rounded-[24px] shadow-2xl w-full max-w-md max-h-[90vh] flex flex-col overflow-hidden border border-[#E6DDD0]">
      <div class="p-6 flex-1 overflow-y-auto">
        <div class="flex justify-between items-start mb-4 pb-3 border-b border-[#E6DDD0]">
          <h3 class="font-black text-lg text-[#1B2A4A] leading-tight" id="resultModalTitle">活動數據結果</h3>
          <button onclick="document.getElementById('adminEventResultModal').classList.add('hidden')" class="text-[#8C7E6A] hover:text-[#1B2A4A] text-2xl font-bold leading-none px-1">&times;</button>
        </div>
        <div id="resultModalContent" class="space-y-3"></div>
      </div>
    </div>
  </div>

  <!-- 現場臨時報到與即時排位彈窗（管理員專屬） -->
  <div id="onsiteWalkinModal" class="fixed inset-0 bg-[#0F172A]/80 z-[65] hidden flex flex-col items-center justify-center p-4 backdrop-blur-sm">
    <div class="bg-[#FAF8F5] rounded-[26px] shadow-2xl w-full max-w-md max-h-[90vh] flex flex-col overflow-hidden border border-[#C8A96E]">
      <div class="px-5 py-4 bg-[#1B2A4A] text-white flex justify-between items-center shrink-0">
        <div>
          <p class="text-[9px] font-bold tracking-[0.22em] text-[#DFC38C] uppercase">ONSITE WALK-IN</p>
          <h3 class="font-black text-base tracking-wide">現場臨時報到／排位</h3>
        </div>
        <button type="button" onclick="closeOnsiteWalkinModal()" class="text-[#DFC38C] hover:text-white text-2xl font-bold leading-none px-1">&times;</button>
      </div>
      <div class="p-5 overflow-y-auto space-y-4">
        <div>
          <label class="block text-[11px] font-bold text-[#8C7E6A] mb-1.5 ml-1">貴賓／校友姓名 *</label>
          <input type="text" id="walkinNameInput" oninput="onWalkinNameInput(this.value)" placeholder="輸入姓名，系統自動比對校友名冊..." class="w-full border border-[#DFD5C5] bg-white p-3 rounded-xl outline-none focus:border-[#B89758] focus:ring-2 focus:ring-[#B89758]/20 transition font-bold text-sm text-[#1B2A4A]">
          <div id="walkinMatchHint" class="mt-2 space-y-1.5"></div>
        </div>

        <div id="walkinNewGuestFields" class="space-y-3 bg-white p-4 rounded-2xl border border-[#E6DDD0]">
          <p class="text-[11px] font-black text-[#1B2A4A]">新貴賓／未在冊人員資料（將自動建檔）</p>
          <div class="grid grid-cols-2 gap-3">
            <div>
              <label class="block text-[11px] font-bold text-[#8C7E6A] mb-1 ml-1">屆數（非校友填 **）</label>
              <input type="text" id="walkinCohortInput" placeholder="例：75 或 **" class="w-full border border-[#DFD5C5] bg-[#FAF8F5] p-2.5 rounded-xl outline-none focus:bg-white focus:border-[#B89758] transition font-bold text-sm text-[#1B2A4A]">
            </div>
            <div>
              <label class="block text-[11px] font-bold text-[#8C7E6A] mb-1 ml-1">身分職稱 *</label>
              <select id="walkinRoleSelect" class="w-full border border-[#DFD5C5] bg-[#FAF8F5] p-2.5 rounded-xl outline-none focus:bg-white focus:border-[#B89758] transition font-bold text-sm text-[#1B2A4A]">
                <option value="貴賓" selected>貴賓</option>
                <option value="一般會員(校友)">一般會員(校友)</option>
                <option value="理事長">理事長</option>
                <option value="副理事長">副理事長</option>
                <option value="榮譽理事長">榮譽理事長</option>
                <option value="友會理事長">友會理事長</option>
                <option value="常務監事">常務監事</option>
                <option value="常務理事">常務理事</option>
                <option value="監事">監事</option>
                <option value="理事">理事</option>
                <option value="校友顧問">校友顧問</option>
                <option value="特別顧問">特別顧問</option>
                <option value="顧問">顧問</option>
                <option value="校長">校長</option>
                <option value="會長">會長</option>
                <option value="執行長">執行長</option>
                <option value="策略長">策略長</option>
                <option value="總幹事">總幹事</option>
                <option value="副總幹事">副總幹事</option>
                <option value="幹部">幹部</option>
              </select>
            </div>
          </div>
        </div>

        <div>
          <label class="block text-[11px] font-bold text-[#8C7E6A] mb-1.5 ml-1">安排入座桌次（自動配入該桌第一個空位）</label>
          <select id="walkinTableSelect" class="w-full border border-[#DFD5C5] bg-white p-3 rounded-xl outline-none focus:border-[#B89758] transition font-bold text-sm text-[#1B2A4A]"></select>
        </div>

        <div>
          <label class="block text-[11px] font-bold text-[#8C7E6A] mb-1.5 ml-1">特殊備註（選填）</label>
          <input type="text" id="walkinNoteInput" placeholder="例：素食、兒童椅、陪同眷屬..." class="w-full border border-[#DFD5C5] bg-white p-3 rounded-xl outline-none focus:border-[#B89758] transition font-bold text-sm text-[#1B2A4A]">
        </div>
      </div>
      <div class="p-4 border-t border-[#E6DDD0] bg-white flex gap-3 shrink-0">
        <button type="button" onclick="closeOnsiteWalkinModal()" class="w-1/3 bg-[#EAE3D7] text-[#5C5346] font-bold py-3 rounded-xl hover:bg-[#DFD5C5] transition text-sm">取消</button>
        <button type="button" id="walkinSubmitBtn" onclick="submitOnsiteWalkinCheckin()" class="w-2/3 bg-[#1B2A4A] text-[#F2DCAB] font-black py-3 rounded-xl shadow-md hover:bg-[#253860] transition active:scale-[0.98] text-sm">確認排位並完成報到</button>
      </div>
    </div>
  </div>

  <div id="seatingChartModal" class="fixed inset-0 bg-[#0F172A]/85 z-[70] hidden flex flex-col items-center justify-center p-4 backdrop-blur-sm">
    <div class="bg-[#FAF8F5] rounded-[24px] shadow-2xl w-full max-w-2xl max-h-[90vh] flex flex-col overflow-hidden border border-[#E6DDD0]">
      <div class="p-4 border-b border-[#E6DDD0] flex justify-between items-center bg-white shrink-0">
        <h3 class="font-black text-base text-[#1B2A4A] tracking-wide">餐會座位圖預覽</h3>
        <button onclick="document.getElementById('seatingChartModal').classList.add('hidden')" class="text-[#8C7E6A] hover:text-[#1B2A4A] text-2xl font-bold leading-none px-2">&times;</button>
      </div>
      <div class="p-4 overflow-y-auto flex-1 bg-[#F5F2EC] flex flex-col items-center">
        <p class="text-xs text-[#8C7E6A] font-bold mb-3">手機／LINE 內建瀏覽器可「長按圖片」直接儲存或分享</p>
        <img id="seatingChartPreviewImg" src="" alt="餐會座位圖" class="w-full h-auto rounded-xl shadow-md border border-[#E6DDD0] bg-white">
      </div>
      <div class="p-4 border-t border-[#E6DDD0] bg-white flex gap-3 shrink-0">
        <a id="seatingChartDownloadLink" href="#" download="餐會座位圖.png" class="flex-1 bg-[#1B2A4A] text-[#F2DCAB] text-center font-bold py-3 rounded-xl shadow hover:bg-[#253860] transition">下載 PNG 圖片</a>
        <button onclick="document.getElementById('seatingChartModal').classList.add('hidden')" class="px-5 bg-[#EAE3D7] text-[#5C5346] font-bold py-3 rounded-xl hover:bg-[#DFD5C5] transition">關閉</button>
      </div>
    </div>
  </div>

  <div id="eventModal" class="fixed inset-0 bg-[#F5F2EC] z-50 hidden flex flex-col overflow-hidden">
    <div class="bg-white/95 backdrop-blur-md shadow-sm border-b border-[#E6DDD0] px-4 py-3 flex justify-between items-center shrink-0">
       <button onclick="closeEventModal()" class="text-[#1B2A4A] font-bold px-2 py-1 flex items-center gap-1 text-sm hover:text-[#A8894D] transition">
         <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2.2" d="M15 19l-7-7 7-7"></path></svg> 返回
       </button>
       <span id="modalTarget" class="bg-[#1B2A4A] text-[#F2DCAB] text-[11px] font-bold px-3 py-1 rounded-full tracking-wide">限定身分</span>
    </div>
    <div class="flex-1 overflow-y-auto p-0 pb-32">
      <div id="modalImageContainer" class="w-full flex overflow-x-auto snap-x hidden bg-[#151E32] shrink-0 p-3 gap-3"></div>
      <div class="p-6 bg-white border-b border-[#E6DDD0] mb-4 shadow-sm">
        <h2 id="modalTitle" class="text-2xl font-black mb-4 text-[#1B2A4A] leading-snug tracking-tight">活動標題</h2>
        <div class="text-sm text-[#5A657A] space-y-2.5 mb-5">
          <p class="flex items-center gap-2.5"><span class="text-[#A8894D]">🕒</span> <span>時間：<span id="modalDate" class="font-bold text-[#1B2A4A]"></span></span></p>
          <p class="flex items-center gap-2.5"><span class="text-[#A8894D]">📍</span> <span>地點：<span id="modalLocation" class="font-bold text-[#1B2A4A]"></span></span></p>
          <p class="flex items-center gap-2.5"><span class="text-[#A8894D]">👥</span> <span>限定屆數：<span id="modalCohorts" class="font-bold text-[#1B2A4A]"></span></span></p>
          <div id="modalCapacityInfo" class="hidden"></div>
          <p class="flex items-center gap-2 text-[#9F3A38] font-bold bg-[#FDF4F4] border border-[#F5DCDC] px-3.5 py-2.5 rounded-xl text-xs">⏳ <span id="modalDeadlineLabel">截止日期：</span><span id="modalDeadline"></span></p>
        </div>
        <div id="modalContent" class="text-[#3D485E] text-sm whitespace-pre-wrap leading-relaxed"></div>
      </div>

      <div id="modalSeatingLookupSection" class="hidden mx-4 mb-4 bg-[#FAF8F5] p-5 rounded-[22px] border border-[#E6DDD0] shadow-sm space-y-4">
        <h3 class="text-base font-black text-[#1B2A4A] flex items-center gap-2">聚餐桌次查詢</h3>
        <div id="modalMySeatBox" class="hidden bg-white border border-[#E6DDD0] rounded-xl p-4"></div>
        <div>
          <label class="block text-xs font-bold text-[#8C7E6A] mb-1.5">查詢自己或貴賓桌次（僅顯示本場名單）</label>
          <input type="text" id="modalSeatSearchInput" oninput="filterModalSeating(this.value)" placeholder="輸入姓名關鍵字..." class="w-full border border-[#DFD5C5] bg-white p-3 rounded-xl outline-none focus:border-[#B89758] transition font-bold text-sm text-[#1B2A4A]">
          <div id="modalSeatSearchResults" class="mt-2 space-y-2 max-h-56 overflow-y-auto"></div>
        </div>
      </div>

      <div id="eventExtraInputs" class="mb-4 mx-4 space-y-4 bg-white p-5 rounded-[22px] border border-[#E6DDD0] shadow-sm">
        <div><label class="block text-xs font-bold text-[#8C7E6A] tracking-wider mb-2">參加人數</label><input type="number" id="evAttendeeCount" min="1" value="1" class="w-full border border-[#DFD5C5] bg-[#FAF8F5] p-3 rounded-xl outline-none focus:bg-white focus:border-[#B89758] transition font-bold text-lg text-center text-[#1B2A4A]"></div>
        <div><label class="block text-xs font-bold text-[#8C7E6A] tracking-wider mb-2">匯款帳號末 5 碼 <span class="text-[11px] text-[#B4A898] font-normal">(若需繳費)</span></label><input type="text" id="evPaymentDigits" maxlength="5" placeholder="無則免填" class="w-full border border-[#DFD5C5] bg-[#FAF8F5] p-3 rounded-xl outline-none focus:bg-white focus:border-[#B89758] transition font-mono text-center tracking-widest text-lg text-[#1B2A4A]"></div>
      </div>

      <div id="modalVotingSection" class="hidden px-4 mb-4">
        <h3 class="text-base font-black text-[#1B2A4A] mb-3 ml-1" id="votingSectionTitle">請選擇您的方案</h3>
        <div id="votingOptionsList" class="space-y-4"></div>
      </div>
    </div>
    <div class="absolute bottom-0 w-full p-4 bg-white/95 backdrop-blur-md border-t border-[#E6DDD0] shadow-[0_-10px_25px_-5px_rgba(27,42,74,0.08)] pb-7" id="modalActionFooter">
      <button id="registerEvtBtn" onclick="submitUserAction()" class="w-full bg-gradient-to-r from-[#1B2A4A] to-[#273B66] text-[#F2DCAB] font-black py-4 rounded-2xl shadow-lg hover:brightness-110 transition active:scale-[0.98] text-base tracking-widest">確定送出</button>
      <p id="voteNotice" class="text-[11px] text-[#8C7E6A] text-center mt-2.5 font-bold hidden">再次送出將會覆蓋舊選擇</p>
    </div>
  </div>

  <div class="max-w-md mx-auto p-4 no-print">

    <!-- 視圖 1：會員首頁 -->
    <div id="view-profile" class="view-section hidden space-y-5">
      <div class="relative rounded-[26px] bg-gradient-to-br from-[#1B2A4A] via-[#213359] to-[#141F36] p-6 text-white shadow-[0_16px_38px_-14px_rgba(27,42,74,0.45)] border border-[#C8A96E]/40 overflow-hidden">
        <div class="absolute -right-10 -top-10 w-36 h-36 rounded-full bg-[#C8A96E]/10 pointer-events-none"></div>
        <div class="flex justify-between items-start mb-5">
          <div>
            <p class="text-[10px] font-bold tracking-[0.24em] text-[#DFC38C] uppercase mb-1">ALUMNI MEMBER CARD</p>
            <h2 class="text-xl font-black tracking-wide text-white">校友專屬名片</h2>
          </div>
          <span id="displayRole" class="bg-white/10 border border-[#DFC38C]/40 text-[#F3E1B8] text-[11px] font-bold px-3 py-1 rounded-full tracking-wide">一般會員(校友)</span>
        </div>
        <div class="space-y-2.5 text-sm">
          <div class="flex justify-between items-center border-b border-white/10 pb-2.5"><span class="text-white/60 text-xs font-bold tracking-wider">真實姓名</span><span id="cardName" class="font-bold text-white text-base">尚未設定</span></div>
          <div class="flex justify-between items-center border-b border-white/10 pb-2.5"><span class="text-white/60 text-xs font-bold tracking-wider">專屬代碼</span><span id="cardUniqueId" class="font-mono font-bold text-[#E8C988] bg-white/10 px-2.5 py-0.5 rounded-lg text-xs">尚未產生</span></div>
          <div class="flex justify-between items-center border-b border-white/10 pb-2.5"><span class="text-white/60 text-xs font-bold tracking-wider">聯絡電話</span><span id="cardPhone" class="font-mono font-bold text-white/95">尚未設定</span></div>
          <div class="flex justify-between items-center border-b border-white/10 pb-2.5"><span class="text-white/60 text-xs font-bold tracking-wider">在學學號</span><span id="cardStudentId" class="font-mono font-bold text-white/90">未提供</span></div>
          <div class="flex justify-between items-center pt-0.5"><span class="text-white/60 text-xs font-bold tracking-wider whitespace-nowrap">聯絡地址</span><span id="cardAddress" class="text-right w-2/3 truncate font-bold text-white/90 text-xs">未提供</span></div>
        </div>
      </div>

      <div class="bg-[#FAF8F5] p-6 rounded-[26px] shadow-[0_10px_30px_-14px_rgba(27,42,74,0.12)] border border-[#E6DDD0]">
        <p class="text-[10px] font-bold tracking-[0.22em] text-[#A8894D] uppercase mb-0.5">BASIC PROFILE</p>
        <h3 class="text-lg font-black text-[#1B2A4A] mb-5">更新基本資料</h3>
        <form class="space-y-4">
          <div class="grid grid-cols-2 gap-3.5">
            <div><label class="block text-[11px] font-bold text-[#8C7E6A] mb-1.5 ml-1">真實姓名 *</label><input type="text" id="userName" class="w-full border border-[#DFD5C5] bg-white p-3 rounded-xl outline-none focus:border-[#B89758] focus:ring-2 focus:ring-[#B89758]/20 transition font-bold text-sm text-[#1B2A4A]"></div>
            <div><label class="block text-[11px] font-bold text-[#8C7E6A] mb-1.5 ml-1">性別 *</label><select id="userGender" class="w-full border border-[#DFD5C5] bg-white p-3 rounded-xl outline-none focus:border-[#B89758] focus:ring-2 focus:ring-[#B89758]/20 transition font-bold text-sm text-[#1B2A4A]"><option value="男">男</option><option value="女">女</option><option value="其他">其他</option></select></div>
          </div>
          <div><label class="block text-[11px] font-bold text-[#8C7E6A] mb-1.5 ml-1">畢業屆數 *</label><select id="userCohort" onchange="updateUniqueIdPreview()" class="w-full border border-[#DFD5C5] bg-white p-3 rounded-xl outline-none focus:border-[#B89758] focus:ring-2 focus:ring-[#B89758]/20 transition font-bold text-sm text-[#1B2A4A]"></select></div>
          <div><label class="block text-[11px] font-bold text-[#8C7E6A] mb-1.5 ml-1">聯絡電話 *</label><input type="tel" id="userPhone" oninput="updateUniqueIdPreview()" class="w-full border border-[#DFD5C5] bg-white p-3 rounded-xl outline-none focus:border-[#B89758] focus:ring-2 focus:ring-[#B89758]/20 transition font-bold text-sm text-[#1B2A4A]"></div>
          <div><label class="block text-[11px] font-bold text-[#8C7E6A] mb-1.5 ml-1">在學學號</label><input type="text" id="userStudentId" class="w-full border border-[#DFD5C5] bg-white p-3 rounded-xl outline-none focus:border-[#B89758] focus:ring-2 focus:ring-[#B89758]/20 transition font-bold text-sm text-[#1B2A4A]"></div>
          <button type="button" onclick="saveBasicProfile()" id="saveBasicBtn" class="w-full bg-[#1B2A4A] text-[#F2DCAB] font-black py-3.5 rounded-2xl shadow-md hover:bg-[#253860] transition active:scale-[0.98] mt-2 text-sm tracking-[0.15em]">儲存基本資料</button>
        </form>
      </div>

      <div class="border border-[#E6DDD0] rounded-[24px] overflow-hidden shadow-sm bg-[#FAF8F5]">
        <button type="button" onclick="toggleAdvanced()" class="w-full bg-white font-bold px-6 py-4 flex justify-between items-center hover:bg-[#FAF8F5] transition">
          <span class="text-[#1B2A4A] text-sm font-black tracking-wide">展開進階資料（聯絡與職涯）</span>
          <span id="advToggleIcon" class="text-[#A8894D] text-xs">▼</span>
        </button>
        <div id="advancedFields" class="hidden p-6 space-y-4 border-t border-[#E6DDD0]">
          <div><label class="block text-[11px] font-bold text-[#8C7E6A] mb-1.5 ml-1">電子信箱</label><input type="email" id="userEmail" class="w-full border border-[#DFD5C5] bg-white p-3 rounded-xl outline-none focus:border-[#B89758] transition font-bold text-sm text-[#1B2A4A]"></div>
          <div><label class="block text-[11px] font-bold text-[#8C7E6A] mb-1.5 ml-1">聯絡地址</label><input type="text" id="userAddress" class="w-full border border-[#DFD5C5] bg-white p-3 rounded-xl outline-none focus:border-[#B89758] transition font-bold text-sm text-[#1B2A4A]"></div>
          <div><label class="block text-[11px] font-bold text-[#8C7E6A] mb-1.5 ml-1">服務產業</label><input type="text" id="userIndustry" class="w-full border border-[#DFD5C5] bg-white p-3 rounded-xl outline-none focus:border-[#B89758] transition font-bold text-sm text-[#1B2A4A]"></div>
          <div><label class="block text-[11px] font-bold text-[#8C7E6A] mb-1.5 ml-1">服務單位</label><input type="text" id="userCompany" class="w-full border border-[#DFD5C5] bg-white p-3 rounded-xl outline-none focus:border-[#B89758] transition font-bold text-sm text-[#1B2A4A]"></div>
          <div><label class="block text-[11px] font-bold text-[#8C7E6A] mb-1.5 ml-1">職稱</label><input type="text" id="userJobTitle" class="w-full border border-[#DFD5C5] bg-white p-3 rounded-xl outline-none focus:border-[#B89758] transition font-bold text-sm text-[#1B2A4A]"></div>
          <button type="button" onclick="saveDetailProfile()" id="saveDetailBtn" class="w-full bg-gradient-to-r from-[#C8A662] to-[#B08D47] text-white font-black py-3.5 rounded-2xl shadow-md hover:brightness-105 transition active:scale-[0.98] mt-2 text-sm tracking-[0.15em]">儲存進階資料</button>
        </div>
      </div>

      <button id="claimAdminBtn" onclick="claimAdmin()" class="hidden w-full bg-[#C8A662] text-white font-black py-4 rounded-2xl shadow-md text-sm tracking-widest">成為首位系統管理員</button>
      <button id="adminEntryBtn" onclick="promptAdminModal()" class="hidden w-full bg-[#1B2A4A] text-[#DFC38C] border border-[#C8A96E]/50 font-black py-4 rounded-2xl shadow-md hover:bg-[#253860] transition active:scale-[0.98] text-sm tracking-[0.16em]">進入系統管理後台</button>
    </div>

    <!-- 視圖 2：系統管理後台（雙分頁隔離：現場報到 vs 常規管理） -->
    <div id="view-admin" class="view-section hidden space-y-4">
      <div class="bg-white p-1.5 rounded-2xl border border-[#DFD5C5] shadow-sm grid grid-cols-2 gap-1.5 sticky top-[66px] z-30">
        <button type="button" id="adminSubTab-onsite" onclick="switchAdminSubTab('onsite')" class="py-2.5 px-3 rounded-xl text-xs font-black transition bg-[#1B2A4A] text-[#F2DCAB] shadow-sm">📍 現場報到與調度</button>
        <button type="button" id="adminSubTab-general" onclick="switchAdminSubTab('general')" class="py-2.5 px-3 rounded-xl text-xs font-black transition text-[#6E6252] hover:text-[#1B2A4A]">⚙️ 常規後台管理</button>
      </div>

      <!-- 管理員子分頁 1：現場報到與調度（預設開啟，極速不干擾） -->
      <div id="adminPanel-onsite" class="space-y-4">
        <div id="adminCheckinMonitorCard" class="bg-[#FAF8F5] p-5 rounded-[26px] border border-[#C8A96E] shadow-[0_12px_32px_-12px_rgba(27,42,74,0.16)]">
          <div class="flex items-start justify-between gap-2 mb-3">
            <div>
              <p class="text-[10px] font-bold tracking-[0.22em] text-[#A8894D] uppercase mb-0.5">CHECK-IN MONITOR</p>
              <h2 class="text-lg font-black text-[#1B2A4A]">現場報到狀況與協助報到</h2>
            </div>
            <button onclick="loadAdminCheckinOverview()" class="shrink-0 bg-white text-[#1B2A4A] border border-[#DFD5C5] font-bold px-3 py-1.5 rounded-full text-xs hover:border-[#B89758] shadow-sm transition">🔄 刷新</button>
          </div>
          <div class="space-y-3">
            <select id="adminCheckinEventSelect" onchange="loadAdminCheckinOverview()" class="w-full border border-[#DFD5C5] bg-white p-3 rounded-xl outline-none focus:border-[#B89758] transition font-bold text-sm text-[#1B2A4A]">
              <option value="">請先載入活動或選擇場次...</option>
            </select>
            <div id="adminCheckinOverviewBody" class="space-y-3"></div>
          </div>
        </div>
      </div>

      <!-- 管理員子分頁 2：常規後台管理（會員、活動、建置、匯入與衝突） -->
      <div id="adminPanel-general" class="hidden space-y-5">
        <div class="bg-[#FAF8F5] p-6 rounded-[26px] border border-[#E6DDD0] shadow-sm">
          <p class="text-[10px] font-bold tracking-[0.22em] text-[#A8894D] uppercase mb-0.5">MEMBER DIRECTORY</p>
          <h2 class="text-lg font-black text-[#1B2A4A] mb-4">會員查詢與權限</h2>
          <div class="flex gap-2 mb-3">
            <input type="text" id="searchKeyword" class="w-full border border-[#DFD5C5] bg-white p-3 rounded-xl outline-none flex-1 focus:border-[#B89758] transition font-bold text-sm text-[#1B2A4A]" placeholder="姓名或代碼">
            <button onclick="searchMemberBtn()" class="bg-[#1B2A4A] text-[#F2DCAB] px-5 rounded-xl font-bold text-sm hover:bg-[#253860] shadow-sm transition">搜尋</button>
          </div>
          <div class="flex gap-2 mb-2">
            <select id="searchCohort" class="w-full border border-[#DFD5C5] bg-white p-3 rounded-xl outline-none flex-1 focus:border-[#B89758] transition font-bold text-sm text-[#1B2A4A]"></select>
            <button onclick="searchByCohortBtn()" class="bg-[#33466E] text-white px-5 rounded-xl font-bold text-sm hover:bg-[#1B2A4A] shadow-sm transition">依屆次</button>
          </div>
          <div id="searchResults" class="space-y-3 mt-4 hidden"></div>
        </div>

        <div class="bg-[#FAF8F5] p-6 rounded-[26px] border border-[#E6DDD0] shadow-sm">
          <p class="text-[10px] font-bold tracking-[0.22em] text-[#A8894D] uppercase mb-0.5">EVENT MANAGEMENT</p>
          <h2 class="text-lg font-black text-[#1B2A4A] mb-4">既有活動管理</h2>
          <button onclick="loadAdminEvents()" class="w-full bg-white text-[#1B2A4A] border border-[#DFD5C5] font-bold py-3 rounded-xl hover:border-[#B89758] transition mb-4 text-sm shadow-sm">載入／重整 活動列表</button>
          <div id="adminEventsContainer" class="space-y-4"></div>
        </div>

        <div class="bg-[#FAF8F5] p-6 rounded-[26px] border border-[#E6DDD0] shadow-sm">
          <p class="text-[10px] font-bold tracking-[0.22em] text-[#A8894D] uppercase mb-0.5">CREATE EVENT</p>
          <h2 id="createEventFormTitle" class="text-lg font-black text-[#1B2A4A] mb-4">建立專屬活動</h2>
          <form id="createEventForm" class="space-y-4">
            <div><label class="block text-[11px] font-bold text-[#8C7E6A] mb-1 ml-1">主標題 *</label><input type="text" id="evTitle" class="w-full border border-[#DFD5C5] bg-white p-3 rounded-xl outline-none focus:border-[#B89758] transition font-bold text-sm text-[#1B2A4A]" required></div>
            <div class="grid grid-cols-2 gap-3">
              <div>
                <label class="block text-[11px] font-bold text-[#8C7E6A] mb-1 ml-1">活動類型 *</label>
                <select id="evType" onchange="toggleAdminVotingSection()" class="w-full border border-[#DFD5C5] bg-white p-3 rounded-xl outline-none focus:border-[#B89758] transition font-bold text-sm text-[#1B2A4A]">
                  <option value="一般活動">一般活動</option>
                  <option value="聚餐">聚餐</option>
                  <option value="演講">演講</option>
                  <option value="進階問卷">📝 進階問卷/投票</option>
                  <option value="其他">其他</option>
                </select>
              </div>
              <div><label class="block text-[11px] font-bold text-[#8C7E6A] mb-1 ml-1">日期時間</label><input type="datetime-local" id="evDate" class="w-full border border-[#DFD5C5] bg-white p-3 rounded-xl outline-none focus:border-[#B89758] transition font-bold text-sm text-[#1B2A4A]" required></div>
            </div>
            <div class="grid grid-cols-2 gap-3">
              <div><label class="block text-[11px] font-bold text-[#8C7E6A] mb-1 ml-1">報名/投票截止日</label><input type="datetime-local" id="evDeadline" class="w-full border border-[#DFD5C5] bg-white p-3 rounded-xl outline-none focus:border-[#B89758] transition font-bold text-sm text-[#1B2A4A]"></div>
              <div><label class="block text-[11px] font-bold text-[#8C7E6A] mb-1 ml-1">地點</label><input type="text" id="evLoc" class="w-full border border-[#DFD5C5] bg-white p-3 rounded-xl outline-none focus:border-[#B89758] transition font-bold text-sm text-[#1B2A4A]"></div>
            </div>
            <div class="grid grid-cols-2 gap-3">
              <div>
                <label class="block text-[11px] font-bold text-[#8C7E6A] mb-1 ml-1">限定身分 *</label>
                <select id="evRole" onchange="toggleRoleInput()" class="w-full border border-[#DFD5C5] bg-white p-3 rounded-xl outline-none focus:border-[#B89758] transition font-bold text-sm text-[#1B2A4A]">
                  <option value="全體">全體</option>
                  <option value="限定屆數">限定屆數</option>
                  <option value="校友會理監事、顧問及幹部">校友會理監事、顧問及幹部</option>
                </select>
              </div>
              <div>
                <label class="block text-[11px] font-bold text-[#8C7E6A] mb-1 ml-1">名額上限（留空或 0 不限）</label>
                <input type="number" id="evMaxCapacity" min="0" placeholder="不限" class="w-full border border-[#DFD5C5] bg-white p-3 rounded-xl outline-none focus:border-[#B89758] transition font-bold text-sm text-[#1B2A4A]">
              </div>
            </div>
            <div id="cohortInputDiv" class="hidden"><label class="block text-[11px] font-bold text-[#8C7E6A] mb-1 ml-1">輸入屆數 (例: 70-75)</label><input type="text" id="evCohort" class="w-full border border-[#DFD5C5] bg-white p-3 rounded-xl outline-none focus:border-[#B89758] transition font-bold text-sm text-[#1B2A4A]"></div>

            <label class="flex items-center justify-between bg-white border border-[#E6DDD0] p-3.5 rounded-2xl cursor-pointer hover:border-[#C8A96E] transition">
              <div>
                <div class="text-xs font-black text-[#1B2A4A]">📌 設為長時間置頂活動</div>
                <div class="text-[11px] text-[#8C7E6A] mt-0.5">勾選後將固定顯示於「活動總覽」最上方</div>
              </div>
              <input type="checkbox" id="evPinned" class="w-5 h-5 accent-[#1B2A4A] rounded cursor-pointer">
            </label>

            <div><label class="block text-[11px] font-bold text-[#8C7E6A] mb-1 ml-1">內文說明</label><textarea id="evContent" rows="4" class="w-full border border-[#DFD5C5] bg-white p-3 rounded-xl outline-none focus:border-[#B89758] transition font-bold text-sm text-[#1B2A4A]"></textarea></div>
            <div class="bg-white p-4 rounded-2xl border border-[#E6DDD0]">
              <div class="flex justify-between items-center mb-3"><label class="block text-xs font-bold text-[#1B2A4A]">主視覺宣傳圖</label><button type="button" onclick="document.getElementById('evImageInput').click()" class="bg-[#FAF8F5] border border-[#C8A96E] text-[#1B2A4A] text-xs font-bold px-3 py-1.5 rounded-lg hover:bg-[#F5F2EC] transition">+ 添加照片</button></div>
              <input type="file" id="evImageInput" accept="image/*" multiple class="hidden" onchange="handleImagePreview(event)">
              <div id="imagePreviewContainer" class="flex gap-3 overflow-x-auto snap-x py-2 hidden mt-2"></div>
            </div>
            <div id="adminVotingSection" class="hidden bg-white p-5 rounded-2xl border border-[#E6DDD0]">
              <div class="flex justify-between items-center mb-4"><h3 class="font-black text-[#1B2A4A] text-base">表單問卷設計</h3><button type="button" onclick="addVotingOptionUI()" class="bg-[#1B2A4A] text-[#F2DCAB] text-xs font-bold px-4 py-2 rounded-lg shadow hover:bg-[#253860] transition">+ 新增題目</button></div>
              <div id="votingOptionsContainer" class="space-y-5"></div>
            </div>
            <button type="button" onclick="submitCreateEvent()" id="createEventBtn" class="w-full bg-[#1B2A4A] text-[#F2DCAB] font-black py-4 rounded-2xl shadow-lg mt-4 text-base tracking-[0.14em] hover:bg-[#253860] transition active:scale-[0.98]">極速建立活動</button>
          </form>
        </div>

        <div class="border border-[#E6DDD0] rounded-[24px] overflow-hidden shadow-sm bg-[#FAF8F5]">
          <button type="button" onclick="toggleAdminDataTools()" class="w-full bg-white font-bold px-6 py-4 flex justify-between items-center hover:bg-[#FAF8F5] transition">
            <div class="text-left">
              <p class="text-[9px] font-bold tracking-[0.22em] text-[#A8894D] uppercase">DATABASE TOOLS</p>
              <span class="text-[#1B2A4A] text-sm font-black tracking-wide">理監事 Excel 匯入與資料衝突管理</span>
            </div>
            <span id="adminDataToolsIcon" class="text-[#A8894D] text-xs font-bold px-2.5 py-1 rounded-full bg-[#FAF8F5] border border-[#E6DDD0]">▼ 展開</span>
          </button>

          <div id="adminDataToolsBody" class="hidden p-5 space-y-5 border-t border-[#E6DDD0]">
            <div class="bg-white p-5 rounded-2xl border border-[#E6DDD0] shadow-sm">
              <p class="text-[10px] font-bold tracking-[0.22em] text-emerald-700 uppercase mb-0.5">BATCH IMPORT</p>
              <h3 class="text-base font-black text-[#1B2A4A] mb-1.5">理監事／顧問 Excel 匯入</h3>
              <p class="text-xs text-[#8C7E6A] mb-3.5 leading-relaxed">支援 `.xlsx` / `.xls` / `.csv`（請選擇綠色 X 圖示的 Excel 檔，自動辨識身分並對標防重複）。</p>
              <div class="flex gap-2 mb-2">
                <label class="flex-1 bg-[#FAF8F5] border-2 border-dashed border-[#C8A96E] text-[#1B2A4A] font-bold py-3 px-4 rounded-xl text-center cursor-pointer hover:bg-[#F5F2EC] transition text-xs">
                  📂 選擇 Excel / CSV 檔案
                  <input type="file" id="boardExcelInput" class="hidden" onchange="handleBoardExcelFile(event)">
                </label>
              </div>
              <div id="boardImportPreviewBox" class="hidden space-y-3 mt-3">
                <div id="boardImportSummary" class="text-xs font-bold text-emerald-800 bg-emerald-50 p-3 rounded-xl border border-emerald-200"></div>
                <div id="boardImportList" class="max-h-48 overflow-y-auto space-y-1.5 text-xs"></div>
                <button type="button" id="confirmBoardImportBtn" onclick="executeBoardImport()" class="w-full bg-emerald-700 text-white font-bold py-3 rounded-xl shadow hover:bg-emerald-800 transition active:scale-95 text-xs">確認併入會員資料庫</button>
              </div>
            </div>

            <div class="bg-white p-5 rounded-2xl border border-[#E6DDD0] shadow-sm">
              <p class="text-[10px] font-bold tracking-[0.22em] text-amber-700 uppercase mb-0.5">CONFLICT RESOLUTION</p>
              <h3 class="text-base font-black text-[#1B2A4A] mb-1.5">資料衝突管理（自動隔離）</h3>
              <p class="text-xs text-[#8C7E6A] mb-3.5 leading-relaxed">當校友自行登入填寫資料與原匯入資料衝突時，系統會以校友為優先，並將舊資料自動移至此處供您檢視或合併身分。</p>
              <button onclick="loadConflictMembers()" class="w-full bg-[#FAF8F5] text-[#1B2A4A] border border-[#DFD5C5] font-bold py-2.5 rounded-xl hover:border-[#B89758] transition mb-3 text-xs shadow-sm">載入／重整 衝突名單</button>
              <div id="conflictMembersContainer" class="space-y-3"></div>
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- 視圖 3：活動總覽 -->
    <div id="view-events" class="view-section hidden">
      <div class="flex justify-between items-end mb-5 px-1">
        <div>
          <p class="text-[10px] font-bold tracking-[0.24em] text-[#A8894D] uppercase mb-0.5">UPCOMING EVENTS</p>
          <h2 class="text-2xl font-black text-[#1B2A4A] tracking-wide">近期活動總覽</h2>
        </div>
        <button onclick="loadEvents()" class="flex items-center gap-1.5 text-xs bg-white border border-[#E2D8C8] shadow-sm text-[#6E6252] px-3.5 py-2 rounded-full font-bold hover:border-[#B89758] hover:text-[#1B2A4A] active:scale-95 transition">
          <svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"></path></svg>
          <span>重新整理</span>
        </button>
      </div>
      <div id="eventsListContainer" class="space-y-5 pb-4"></div>
    </div>

    <!-- 視圖 4：貴賓報到與席次導覽 -->
    <div id="view-checkin" class="view-section hidden">
      <div class="bg-[#FAF8F5] rounded-[28px] border border-[#E6DDD0] shadow-[0_14px_40px_-14px_rgba(27,42,74,0.14)] overflow-hidden">
        <div class="px-6 pt-6 pb-5 border-b border-[#ECE4D8] flex items-start justify-between gap-3 bg-gradient-to-b from-[#FFFFFF] to-[#FAF8F5]">
          <div>
            <p class="text-[10px] font-bold tracking-[0.25em] text-[#A8894D] uppercase mb-1">VIP CHECK-IN</p>
            <h2 class="text-[22px] font-black text-[#1B2A4A] tracking-wide leading-tight" id="checkinHeaderTitle">貴賓報到與席次導覽</h2>
          </div>
          <button onclick="initCheckinTab(true)" class="shrink-0 mt-1 flex items-center gap-1.5 text-xs font-bold text-[#6E6252] bg-white border border-[#E2D8C8] px-3.5 py-2 rounded-full shadow-sm hover:border-[#B89758] hover:text-[#1B2A4A] active:scale-95 transition">
            <svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"></path></svg>
            <span>重新整理</span>
          </button>
        </div>

        <div class="p-6 space-y-6">
          <div>
            <label class="block text-[11px] font-bold tracking-[0.14em] text-[#8C7E6A] uppercase mb-2">選擇活動場次</label>
            <div class="relative">
              <select id="checkinEventSelect" onchange="onCheckinEventChange()" class="w-full appearance-none bg-white border border-[#DFD5C5] text-[#1B2A4A] text-sm font-bold pl-4 pr-10 py-3.5 rounded-2xl shadow-sm outline-none focus:border-[#B89758] focus:ring-2 focus:ring-[#B89758]/20 transition"></select>
              <svg class="w-4 h-4 text-[#A8894D] absolute right-4 top-1/2 -translate-y-1/2 pointer-events-none" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2.5" d="M19 9l-7 7-7-7"></path></svg>
            </div>
          </div>

          <div id="checkinMySeatBox" class="hidden"></div>

          <div id="checkinSeatingSearchWrapper" class="hidden space-y-5">
            <div class="flex items-center gap-3">
              <div class="h-px flex-1 bg-[#E7DFD2]"></div>
              <span class="text-[11px] font-bold tracking-[0.18em] text-[#9E907C]">席次快速檢索</span>
              <div class="h-px flex-1 bg-[#E7DFD2]"></div>
            </div>

            <div>
              <div class="relative">
                <svg class="w-4 h-4 text-[#A8894D] absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2.2" d="M21 21l-4.35-4.35M17 11a6 6 0 11-12 0 6 6 0 0112 0z"></path></svg>
                <input type="text" id="checkinSeatSearchInput" oninput="filterCheckinSeating(this.value)" placeholder="輸入貴賓姓名或桌次查詢（僅限本場名單）" class="w-full bg-white border border-[#DFD5C5] pl-11 pr-4 py-3.5 rounded-2xl text-sm font-bold text-[#1B2A4A] placeholder-[#B4A898] shadow-sm outline-none focus:border-[#B89758] focus:ring-2 focus:ring-[#B89758]/20 transition">
              </div>
              <div id="checkinSeatSearchResults" class="mt-3.5 space-y-2.5 max-h-72 overflow-y-auto"></div>
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>

  <div id="view-seating" class="view-section hidden fixed inset-0 h-[100dvh] w-full bg-[#F5F2EC] z-[60] flex flex-col overflow-hidden">
    <div class="bg-[#1B2A4A] text-white border-b border-[#C8A96E]/40 shadow-sm p-3 flex items-center justify-between gap-2 shrink-0 no-print">
      <button onclick="closeSeatingManager()" class="text-[#F2DCAB] font-bold px-3 py-2 rounded-xl bg-white/10 hover:bg-white/20 whitespace-nowrap shrink-0 text-sm">返回</button>
      <h2 class="font-bold text-base text-white truncate flex-1 text-center tracking-wide" id="seatingEventTitle">桌次安排</h2>
      <button onclick="saveSeatingToServer()" id="saveSeatingBtn" class="bg-gradient-to-r from-[#D4B475] to-[#C8A662] text-[#1B2A4A] px-4 py-2 rounded-xl shadow text-sm font-black whitespace-nowrap shrink-0 hover:brightness-105">儲存</button>
    </div>
    <div class="p-3 bg-[#FAF8F5] border-b border-[#E6DDD0] flex gap-2 overflow-x-auto no-scrollbar shrink-0 no-print">
      <button onclick="addTable('main', 15)" class="shrink-0 whitespace-nowrap bg-white border border-[#C8A96E] text-[#1B2A4A] px-3 py-2 rounded-xl text-xs font-bold shadow-sm">+ 主桌(15人)</button>
      <button onclick="addTable('main', 16)" class="shrink-0 whitespace-nowrap bg-white border border-[#C8A96E] text-[#1B2A4A] px-3 py-2 rounded-xl text-xs font-bold shadow-sm">+ 主桌(16人)</button>
      <button onclick="addTable('normal', 10)" class="shrink-0 whitespace-nowrap bg-white border border-[#DFD5C5] text-[#5A657A] px-3 py-2 rounded-xl text-xs font-bold shadow-sm">+ 一般桌(10人)</button>
      <button id="unassignedRegistrantsBtn" onclick="toggleUnassignedDrawer()" class="shrink-0 whitespace-nowrap bg-amber-50 border border-amber-300 text-amber-800 px-3 py-2 rounded-xl text-xs font-bold shadow-sm">待排桌名單</button>
      <button onclick="openSeatingStandaloneSheet()" class="shrink-0 whitespace-nowrap bg-emerald-700 text-white px-3 py-2 rounded-xl text-xs font-bold shadow-sm hover:bg-emerald-800">獨立桌次表</button>
      <button onclick="importSeatingFromSheet()" class="shrink-0 whitespace-nowrap bg-sky-700 text-white px-3 py-2 rounded-xl text-xs font-bold shadow-sm hover:bg-sky-800">從試算表同步</button>
      <button onclick="exportSeatingCSV()" class="shrink-0 whitespace-nowrap bg-white border border-[#DFD5C5] text-[#1B2A4A] px-3 py-2 rounded-xl text-xs font-bold shadow-sm">匯出 CSV</button>
      <button onclick="exportSeatingChartImage()" class="shrink-0 whitespace-nowrap bg-[#A8894D] text-white px-3 py-2 rounded-xl text-xs font-bold shadow-sm hover:bg-[#8F733E]">匯出座位圖</button>
      <button onclick="window.print()" class="shrink-0 whitespace-nowrap bg-[#1B2A4A] text-white px-3 py-2 rounded-xl text-xs font-bold">列印</button>
    </div>
    <div id="printableSeating" class="flex-1 overflow-y-auto overscroll-contain p-4 pb-24 space-y-6"></div>
  </div>

  <datalist id="memberDatalist"></datalist>

  <nav class="fixed bottom-0 w-full bg-white/95 backdrop-blur-md border-t border-[#E6DDD0] flex justify-around items-center h-[72px] z-50 pb-safe no-print shadow-[0_-6px_20px_-6px_rgba(27,42,74,0.08)]">
    <button onclick="switchTab('profile')" class="flex flex-col items-center justify-center w-1/3 text-[#1B2A4A] transition active:scale-90" id="tab-profile">
      <svg class="w-6 h-6 mb-1" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z"></path></svg>
      <span class="text-[10px] font-bold tracking-wider">會員首頁</span>
    </button>
    <button onclick="switchTab('checkin')" class="flex flex-col items-center justify-center w-1/3 text-gray-400 transition hover:text-[#1B2A4A] active:scale-90" id="tab-checkin">
      <svg class="w-6 h-6 mb-1" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"></path></svg>
      <span class="text-[10px] font-bold tracking-wider">活動報到</span>
    </button>
    <button onclick="switchTab('events')" class="flex flex-col items-center justify-center w-1/3 text-gray-400 transition hover:text-[#1B2A4A] active:scale-90" id="tab-events">
      <svg class="w-6 h-6 mb-1" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z"></path></svg>
      <span class="text-[10px] font-bold tracking-wider">活動總覽</span>
    </button>
  </nav>

  <script>
    (function() {
      var bust = Date.now();
      var scripts = [
        'js/core/config.js',
        'js/core/auth_guard.js',
        'js/member/member.js',
        'js/event/event.js',
        'js/event/event_checkin.js',
        'js/event/event_detail.js',
        'js/admin/admin.js',
        'js/admin/admin_checkin.js',
        'js/admin/admin_seating.js',
        'js/admin/admin_seating_ui.js',
        'js/admin/admin_qr.js',
        'js/admin/admin_import.js',
        'js/admin/admin_survey_ui.js',
        'js/core/main.js'
      ];
      scripts.forEach(function(src) {
        var el = document.createElement('script');
        el.src = src + '?v=' + bust;
        el.async = false;
        el.onerror = function() {
          var statusEl = document.getElementById('statusMsg');
          if (statusEl) {
            statusEl.textContent = '❌ 系統模組載入失敗，請重新整理頁面或稍後再試';
          }
        };
        document.body.appendChild(el);
      });
    })();
  </script>
</body>
</html>
