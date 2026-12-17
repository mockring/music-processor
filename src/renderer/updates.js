document.addEventListener('DOMContentLoaded', async () => {
  const api = window.api;
  const banner = document.getElementById('app-update');
  const status = document.getElementById('app-update-status');
  const action = document.getElementById('app-update-action');
  const check = document.getElementById('check-app-update');
  const toolsButton = document.getElementById('update-download-tools');
  const toolsStatus = document.getElementById('download-tools-status');
  let updateState = 'idle';
  let manualCheck = false;

  function showUpdate(info) {
    updateState = info.status;
    const messages = {
      checking: '正在檢查程式更新…',
      available: 'Music Ring v' + info.version + ' 已推出',
      downloading: '正在下載程式更新 ' + Math.round(info.percent || 0) + '%',
      downloaded: 'Music Ring v' + info.version + ' 已下載，可重新啟動安裝',
      'not-available': 'Music Ring 已是最新版本',
      error: '程式更新失敗，請重新檢查更新',
      development: '開發模式無法檢查程式更新',
      'manual-arm64': 'ARM64 版本請使用 ARM64 安裝程式手動更新'
    };
    const showBanner = manualCheck || ['available', 'downloading', 'downloaded'].includes(updateState);
    const actionLabel = { available: '下載更新', downloaded: '重新啟動並安裝' }[updateState];
    banner.classList.toggle('hidden', !showBanner || !messages[updateState]);
    status.textContent = messages[updateState] || '';
    action.classList.toggle('hidden', !actionLabel);
    action.textContent = actionLabel || '';
    action.disabled = false;
  }

  async function checkForUpdate(manual) {
    manualCheck ||= manual;
    check.disabled = true;
    try {
      showUpdate(await api.checkForUpdates());
    } catch {
      showUpdate({ status: 'error' });
    } finally {
      check.disabled = false;
    }
  }

  check.addEventListener('click', () => checkForUpdate(true));
  action.addEventListener('click', async () => {
    action.disabled = true;
    manualCheck = true;
    try {
      if (updateState === 'available') {
        await api.downloadUpdate();
      } else if (updateState === 'downloaded') {
        const result = await api.installUpdate();
        if (!result.success) status.textContent = result.error;
      }
    } catch {
      showUpdate({ status: 'error' });
    } finally {
      if (updateState === 'downloaded') action.disabled = false;
    }
  });
  toolsButton.addEventListener('click', async () => {
    toolsButton.disabled = true;
    toolsStatus.textContent = '正在檢查及更新下載元件…';
    try {
      const result = await api.updateDownloadTools();
      toolsStatus.textContent = result.success
        ? (result.updated ? '已更新至 yt-dlp ' : '目前使用最新版 yt-dlp ') + result.version
        : result.error;
    } catch {
      toolsStatus.textContent = '更新下載元件失敗，請重試';
    } finally {
      toolsButton.disabled = false;
    }
  });

  api.onUpdateStatus(showUpdate);
  document.getElementById('app-version').textContent = 'v' + await api.getAppVersion();
  const state = await api.getUpdateStatus();
  showUpdate(state);
  if (state.status === 'idle') await checkForUpdate(false);
});
