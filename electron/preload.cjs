const { contextBridge, ipcRenderer } = require('electron');
function subscribe(channel, callback) {
  const listener = (_event, value) => callback(value);
  ipcRenderer.on(channel, listener);
  return () => ipcRenderer.removeListener(channel, listener);
}
contextBridge.exposeInMainWorld('kanso', {
  setLanguage: (language) => ipcRenderer.invoke('app:set-language', language),
  getLanguage: () => ipcRenderer.invoke('app:get-language'),
  takeFileLaunches: () => ipcRenderer.invoke('file:take-launches'),
  onFileLaunch: (callback) => subscribe('file:launch-pending', callback),
  openFile: () => ipcRenderer.invoke('file:open'),
  saveFile: (filePath, content) => ipcRenderer.invoke('file:save', { filePath, content }),
  saveAs: (suggestedName) => ipcRenderer.invoke('file:saveAs', suggestedName),
  loadSession: () => ipcRenderer.invoke('session:load'),
  saveSession: (snapshot) => ipcRenderer.invoke('session:save', snapshot),
  onMenuAction: (callback) => subscribe('app:menu-action', callback),
  onCloseRequested: (callback) => subscribe('app:close-requested', callback),
  confirmClose: () => ipcRenderer.send('app:close-confirmed'),
});
