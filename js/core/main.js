// 檔案：main.js (加入全域 LINE ID Token 安全攔截器、載入防呆、15秒連線超時保護與分頁高亮切換)

// 🛡️ 全域 GAS API 安全攔截器：自動為全站所有對 GAS_API_URL 的 JSON 請求附加 LINE ID Token 與 callerId
(function setupGasAuthFetchInterceptor() {
  if (window.__gasAuthFetchWrapped || typeof window.fetch !== 'function') return;
  window.__gasAuthFetchWrapped = true;

  const originalFetch = window.fetch.bind(window);
  window.fetch = function (resource, init) {
    try {
      const targetUrl = typeof resource === 'string' ? resource : (resource && resource.url ? resource.url : '');
      if (typeof GAS_API_URL !== 'undefined' && targetUrl === GAS_API_URL && init && typeof init.body === 'string') {
        const payload = JSON.parse(init.body);
        if (payload && typeof payload === 'object' && !Array.isArray(payload)) {
          if (typeof liff !== 'undefined' && typeof liff.isLoggedIn === 'function' && liff.isLoggedIn() && typeof liff.getIDToken === 'function') {
            const idToken = liff.getIDToken();
            if (idToken) payload.idToken = idToken;
          }
          if (!payload.callerId && typeof currentUserLineId !== 'undefined' && currentUserLineId) {
            payload.callerId = currentUserLineId;
          }
          const nextInit = Object.assign({}, init, { body: JSON.stringify(payload) });
          return originalFetch(resource, nextInit);
        }
      }
    } catch (e) {
      // 非 JSON 請求或攔截異常時維持原樣送出，避免影響正常連線
    }
    return originalFetch(resource, init);
  };
})();

window.__appInitialized = false;

function getInitialTab() {
  const urlParams = new URLSearchParams(window.location.search);
  let tabParam = urlParams.get('tab');

  if (!tabParam && urlParams.get('liff.state')) {
    const liffState = urlParams.get('liff.state');
    const stateQuery = liffState.includes('?') ? liffState.split('?')[1] : liffState;
    const stateParams = new URLSearchParams(stateQuery);
    tabParam = stateParams.get('tab');
  }

  const allowedTabs = ['profile', 'checkin', 'events'];
  if (tabParam && allowedTabs.includes(tabParam)) {
    return tabParam;
  }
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
      showLoadingErrorWithRetry('系統設定檔尚未載入完成，請點擊下方按鈕重試');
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
    showLoadingErrorWithRetry('初始化失敗：' + (err && err.message ? err.message : '請檢查網路連線'));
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
    document.getElementById('loadingView').classList.add('hidden'); 
    switchTab('profile'); 
    
    if (typeof applyAdminGuardStatus === 'function') {
      applyAdminGuardStatus(null, lineId);
    }
    
    const reason = err && err.name === 'AbortError' ? '連線逾時（超過 15 秒）' : (err.message || '網路異常');
    alert(`資料連線異常 (${reason})。\n\n💡 提示：若您是系統管理員，可點擊下方後台按鈕，或連續點擊左上角 Logo 5 次強制開啟管理員通道。`);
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

// 由於動態腳本依序載入，main.js 執行時前置模組皆已就緒，直接啟動初始化
initializeApp();
