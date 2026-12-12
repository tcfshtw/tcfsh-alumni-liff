/**
 * 檔案：auth_guard.js
 * 說明：【核心獨立模組】專職負責管理員通道解鎖、後端密碼驗證、彩蛋觸發與單次工作階段通行狀態。
 * 資安升級：前端不保留任何明文密碼或管理員 ID，一律透過 GAS 指令碼屬性與後端資料庫驗證。
 */

// 1. 獨立彩蛋計數器與防連點鎖
let guardSecretTapCount = 0;
let guardSecretTapTimer = null;
let isVerifyingAdminPwd = false;

// 2. 連點 5 下 Logo 觸發器 (手機、平板、電腦全平台通用)
function handleSecretDoor() {
  guardSecretTapCount++;
  clearTimeout(guardSecretTapTimer);
  guardSecretTapTimer = setTimeout(() => { guardSecretTapCount = 0; }, 2000);

  if (guardSecretTapCount >= 5) {
    guardSecretTapCount = 0;
    promptAdminModal();
  }
}

// 3. 喚醒密碼輸入視窗
function promptAdminModal() {
  const pwdInput = document.getElementById('adminPwd');
  const errMsg = document.getElementById('pwdErrorMsg');
  const modal = document.getElementById('adminModal');

  if (pwdInput) pwdInput.value = '';
  if (errMsg) errMsg.classList.add('hidden');
  if (modal) modal.classList.remove('hidden');
}

// 4. 關閉密碼輸入視窗
function skipAdmin() {
  const modal = document.getElementById('adminModal');
  if (modal) modal.classList.add('hidden');
}

// 5. 核心驗證與獨立強制跳轉引擎 (改為向 GAS 後端驗證指令碼屬性密碼)
async function verifyAdminPwd() {
  if (isVerifyingAdminPwd) return;

  const pwdInput = document.getElementById('adminPwd');
  const errMsg = document.getElementById('pwdErrorMsg');
  const modal = document.getElementById('adminModal');

  const inputVal = pwdInput ? pwdInput.value.trim() : "";
  if (!inputVal) {
    if (errMsg) {
      errMsg.textContent = "請輸入管理員驗證密碼";
      errMsg.classList.remove('hidden');
    }
    return;
  }

  isVerifyingAdminPwd = true;
  if (errMsg) errMsg.classList.add('hidden');

  try {
    const response = await fetch(GAS_API_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      redirect: 'follow',
      body: JSON.stringify({
        action: 'verifyAdminPasscode',
        callerId: typeof currentUserLineId !== 'undefined' ? currentUserLineId : '',
        passcode: inputVal
      })
    });
    const result = await response.json();

    if (result && result.status === 'success' && result.verified) {
      // A. 關閉密碼視窗
      if (modal) modal.classList.add('hidden');

      // B. 僅寫入單次工作階段記憶 (sessionStorage)，關閉視窗即自動失效
      sessionStorage.setItem('tcfsh_admin_session', 'true');
      localStorage.removeItem('tcfsh_is_admin');
      window.isVerifiedAdminSession = true;

      // C. 安全顯示首頁的管理員按鈕 (若有該元素的話)
      const entryBtn = document.getElementById('adminEntryBtn');
      if (entryBtn) entryBtn.classList.remove('hidden');

      // D. 獨立強制切換視圖至 view-admin (就算外部 switchTab 壞掉也能進後台)
      try {
        document.querySelectorAll('.view-section').forEach(el => el.classList.add('hidden'));
        const adminView = document.getElementById('view-admin');
        if (adminView) adminView.classList.remove('hidden');

        // 更新底部導覽列顏色狀態
        ['profile', 'checkin', 'events'].forEach(id => {
          const btn = document.getElementById(`tab-${id}`);
          if (btn) {
            if (id === 'profile') {
              btn.classList.remove('text-gray-400');
              btn.classList.add('text-blue-700');
            } else {
              btn.classList.remove('text-blue-700');
              btn.classList.add('text-gray-400');
            }
          }
        });

        // E. 嘗試呼叫後台活動載入函式 (用 try 包覆，就算活動模組壞掉也不影響進入後台)
        if (typeof loadAdminEvents === 'function') {
          loadAdminEvents();
        }
      } catch (e) {
        console.error("切換後台視圖時發生非致命警告:", e);
      }
    } else {
      if (errMsg) {
        errMsg.textContent = (result && result.message) ? result.message : "密碼錯誤，請重新輸入";
        errMsg.classList.remove('hidden');
      }
    }
  } catch (err) {
    if (errMsg) {
      errMsg.textContent = "驗證連線失敗，請稍後再試";
      errMsg.classList.remove('hidden');
    }
  } finally {
    isVerifyingAdminPwd = false;
  }
}

// 6. 統一管理首頁「管理員按鈕」的顯示狀態 (供 main.js 呼叫)
function applyAdminGuardStatus(serverResult, lineId) {
  const claimBtn = document.getElementById('claimAdminBtn');
  const adminBtn = document.getElementById('adminEntryBtn');

  // 自動清除舊版遺留的永久通行證
  localStorage.removeItem('tcfsh_is_admin');
  const isSessionAdmin = sessionStorage.getItem('tcfsh_admin_session') === 'true';

  // 處理首位管理員註冊按鈕
  if (claimBtn) {
    if (serverResult && !serverResult.hasAdmin) {
      claimBtn.classList.remove('hidden');
    } else {
      claimBtn.classList.add('hidden');
    }
  }

  // 處理進入管理後台按鈕：以後端 System_Admins / OWNER_LINE_ID 認證結果為主
  if (adminBtn) {
    if ((serverResult && serverResult.status === 'success' && serverResult.isAdmin) || isSessionAdmin) {
      adminBtn.classList.remove('hidden');
      if (serverResult && serverResult.isAdmin) {
        sessionStorage.setItem('tcfsh_admin_session', 'true');
      }
    } else {
      adminBtn.classList.add('hidden');
    }
  }
}
