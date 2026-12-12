const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('api', {
  list: () => ipcRenderer.invoke('list'),
  secret: (id) => ipcRenderer.invoke('secret', id),
  add: (d) => ipcRenderer.invoke('add', d),
  update: (d) => ipcRenderer.invoke('update', d),
  remove: (id) => ipcRenderer.invoke('remove', id),
  open: (id) => ipcRenderer.invoke('open', id),
  exportData: (d) => ipcRenderer.invoke('export', d),
  importData: () => ipcRenderer.invoke('import')
});
