// The only bridge between the page and the launcher's main process.
const { contextBridge, ipcRenderer } = require('electron');

const call = async (name, ...args) => {
  const r = await ipcRenderer.invoke(name, ...args);
  if (!r.ok) throw new Error(r.error);
  return r.value;
};
const on = (channel) => (fn) => {
  const h = (_e, payload) => fn(payload);
  ipcRenderer.on(channel, h);
  return () => ipcRenderer.removeListener(channel, h);
};

contextBridge.exposeInMainWorld('launcher', {
  state: () => call('state'),
  check: () => call('check'),
  install: (id) => call('install', id),
  cancel: (id) => call('cancel', id),
  play: (id) => call('play', id),
  uninstall: (id) => call('uninstall', id),
  updateAll: () => call('updateAll'),
  openFolder: (id) => call('openFolder', id),
  openReleases: (id) => call('openReleases', id),
  openUrl: (url) => call('openUrl', url),
  releaseNotes: (id) => call('releaseNotes', id),
  setSettings: (patch) => call('setSettings', patch),
  chooseGamesDir: () => call('chooseGamesDir'),
  win: (action) => call('win', action),
  selfCheck: () => call('selfCheck'),
  selfDownload: () => call('selfDownload'),
  selfApply: () => call('selfApply'),
  bonusRead: (id) => call('bonusRead', id),
  bonusCancel: (id) => call('bonusCancel', id),
  bonusDelete: (id) => call('bonusDelete', id),
  bonusOpenFile: (id) => call('bonusOpenFile', id),
  bonusSave: (id) => call('bonusSave', id),
  onBonusProgress: on('bonusProgress'),
  onSelf: on('self'),
  onState: on('state'),
  onProgress: on('progress'),
  onToast: on('toast'),
  onChecking: on('checking'),
  onWindow: on('window'),
});
