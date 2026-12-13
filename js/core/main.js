// 檔案：js/core/main.js
// 說明：全域 LINE ID Token 攔截器、LIFF 初始化、掃碼直達參數解析與分頁切換

window.__appInitialized = false;
window.__initialCheckinEventId = '';

(function installGasAuthFetchInterceptor() {
  if (window.__gasFetchInterceptorInstalled) return;
  window.__gasFetchInterceptorInstalled = true;
  const nativeFetch = window.fetch.bind(window);

  window.fetch = function(input, init) {
    try {
      const url = typeof input === 'string' ? input : (input && input.url ? input.url : '');
      if (typeof GAS_API_URL !== 'undefined' && url === GAS_API_URL && init && typeof init.body === 'string') {
        const parsed = JSON.parse(init.body);
        if (parsed && typeof parsed === 'object') {
          if (typeof liff !== 'undefined' && typeof liff.getIDToken === 'function') {
            const token = liff.getIDToken();
            if (token && !parsed.idToken) parsed.idToken = token;
          }
          if (typeof currentUserLineId !== 'undefined' && currentUserLineId && !parsed.callerId) {
            parsed.callerId = currentUserLineId;
          }
          init = Object.assign({}, init, { body: JSON.stringify(parsed) });
        }
      }
    } catch (e) {
      console.error('[AuthInterceptor]', e);
    }
    return nativeFetch(input, init);
  };
})();

function getInitialUrlParam(paramName) {
  const urlParams = new URLSearchParams(window.location.search);
  let val = urlParams.get(paramName);
  if (!val && urlParams.get('liff.state')) {
    const liffState = urlParams.get('liff.state');
    const stateQuery = liffState.includes('?') ? liffState.split('?')[1] : liffState;
    const stateParams = new URLSearchParams(stateQuery);
    val = stateParams.get(paramName);
  }
  return val ? val.trim() : '';
}

function getInitialTab() {
  const tabParam = getInitialUrlParam('tab');
  const eventIdParam = getInitialUrlParam('eventId');
  if (eventIdParam) {
    window.__initialCheckinEventId = eventIdParam;
  }
  const allowedTabs = ['profile', 'checkin', 'events'];
  if (tabParam && allowedTabs.includes(tabParam)) {
    return tabParam;
  }
  if (eventIdParam) return 'checkin';
  return 'profile';
}

function showLoadingErrorWithRetry(msgText) {
  const statusEl = document.getElementById('statusMsg');
  if (!statusEl) return;
  statusEl.textContent = msgText;

  const loadingBox = document.getElementById('loadingView');
  if (loadingBox && !document.getElementById('loadingRetryBtn')) {
    const btn = document.createElement('button');
    btn.id = 'loadingRetryBtn';
    btn.type = 'button';
    btn.textContent = '重新整理頁面';
    btn.className = 'mt-4 px-5 py-2.5 rounded-xl bg-[#1B2A4A] text-[#F2DCAB] text-xs font-bold shadow hover:bg-[#253860] transition';
    btn.onclick = () => location.reload();
    loadingBox.appendChild(btn);
  }
}

async function initializeApp() {
  if (window.__appInitialized) return;
  window.__appInitialized = true;

  try {
    if (typeof generateCohortOptions === 'function') {
      generateCohortOptions();
    }
    if (typeof liff === 'undefined' || typeof MY_LIFF_ID === 'undefined') {
      showLoadingErrorWithRetry('系統載入異常，請點擊下方按鈕重試');
      return;
    }

    await liff.init({ liffId: MY_LIFF_ID, withLoginOnExternalBrowser: true });
    if (liff.isLoggedIn()) {
      currentUserLineId = (await liff.getProfile()).userId;
      await checkUserData(currentUserLineId);
    } else {
      liff.login();
    }
  } catch (err) {
    console.error('[InitError]', err);
    showLoadingErrorWithRetry('系統連線異常，請檢查網路後重試');
  }
}

async function checkUserData(lineId) {
  const statusEl = document.getElementById('statusMsg');
  if (statusEl) statusEl.textContent = '正在讀取會員資料...';

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 15000);

  try {
    const response = await fetch(GAS_API_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      redirect: 'follow',
      signal: controller.signal,
      body: JSON.stringify({ action: 'checkUser', lineUserId: lineId })
    });
    clearTimeout(timeoutId);

    const result = await response.json();
    document.getElementById('loadingView').classList.add('hidden');
    
    if (result.profile) {
      window.currentUserProfile = result.profile;
      if (typeof fillMemberForm === 'function') fillMemberForm(result.profile); 
      if (typeof renderMemberCard === 'function') renderMemberCard(result.profile); 
    }
    
    switchTab(getInitialTab()); 
    
    if (typeof applyAdminGuardStatus === 'function') {
      applyAdminGuardStatus(result, lineId);
    }

  } catch (err) {
    clearTimeout(timeoutId);
    console.error('[CheckUserError]', err);
    document.getElementById('loadingView').classList.add('hidden'); 
    switchTab(getInitialTab()); 
    
    if (typeof applyAdminGuardStatus === 'function') {
      applyAdminGuardStatus(null, lineId);
    }
    
    alert('目前網路連線較慢或系統忙碌中，請稍後再試。\n\n💡 提示：若您是系統管理員，可點擊下方後台按鈕，或連續點擊左上角 Logo 5 次開啟管理員通道。');
  }
}

function switchTab(tabName) { 
  document.querySelectorAll('.view-section').forEach(el => el.classList.add('hidden')); 
  const targetView = document.getElementById(`view-${tabName}`);
  if (targetView) targetView.classList.remove('hidden'); 
  
  ['profile', 'checkin', 'events'].forEach(id => { 
    const btn = document.getElementById(`tab-${id}`); 
    if (!btn) return;
    const isActive = (id === tabName) || (id === 'profile' && tabName === 'admin');
    btn.classList.remove('text-gray-400', 'text-blue-700', 'text-[#1B2A4A]');
    btn.classList.add(isActive ? 'text-[#1B2A4A]' : 'text-gray-400');
  });

  if (tabName === 'events' && typeof loadEvents === 'function') loadEvents(); 
  if (tabName === 'checkin' && typeof initCheckinTab === 'function') initCheckinTab();
  if (tabName === 'admin' && typeof loadAdminEvents === 'function') loadAdminEvents(); 
}

function toggleAdvanced() {
  const advBox = document.getElementById('advancedFields');
  const icon = document.getElementById('advToggleIcon');
  if (advBox.classList.contains('hidden')) { advBox.classList.remove('hidden'); icon.innerText = '▲'; } 
  else { advBox.classList.add('hidden'); icon.innerText = '▼'; }
}

initializeApp();
