// Toolbar click toggles Twemoji for the current site (stored by hostname, synced).

chrome.action.onClicked.addListener(async (tab) => {
  let host;
  try {
    const u = new URL(tab.url || '');
    if (u.protocol !== 'http:' && u.protocol !== 'https:') return;
    host = u.hostname;
  } catch {
    return;
  }
  const { disabledHosts = [] } = await chrome.storage.sync.get('disabledHosts');
  const set = new Set(disabledHosts);
  if (set.has(host)) set.delete(host);
  else set.add(host);
  await chrome.storage.sync.set({ disabledHosts: [...set] });
  chrome.tabs.reload(tab.id);
});

chrome.runtime.onMessage.addListener((msg, sender) => {
  if (!msg || msg.type !== 'twemoji-state' || !sender.tab || sender.frameId !== 0) return;
  const tabId = sender.tab.id;
  chrome.action.setBadgeBackgroundColor({ tabId, color: '#888' });
  chrome.action.setBadgeText({ tabId, text: msg.on ? '' : 'OFF' });
  chrome.action.setTitle({
    tabId,
    title: msg.on ? 'Twemoji：已启用（点击在此站停用）' : 'Twemoji：此站已停用（点击启用）',
  });
});
