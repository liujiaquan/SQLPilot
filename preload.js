const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('dbAPI', {
  testConnection: (config) => ipcRenderer.invoke('db:test-connection', config),
  executeQuery: (config, sql) => ipcRenderer.invoke('db:execute-query', config, sql),
  getDatabases: (config) => ipcRenderer.invoke('db:get-databases', config),
  getTables: (config, database) => ipcRenderer.invoke('db:get-tables', config, database),
  getColumns: (config, database) => ipcRenderer.invoke('db:get-columns', config, database),
  getTableComments: (config, database) => ipcRenderer.invoke('db:get-table-comments', config, database),
  getDataDictionary: (config, database) => ipcRenderer.invoke('db:get-data-dictionary', config, database),
  getColumnComments: (config, database, table) => ipcRenderer.invoke('db:get-column-comments', config, database, table),
  getTableStructure: (config, database, table) => ipcRenderer.invoke('db:get-table-structure', config, database, table),
  loadConfig: () => ipcRenderer.invoke('config:load'),
  saveConfig: (config) => ipcRenderer.invoke('config:save', config),
  deleteConfig: (id) => ipcRenderer.invoke('config:delete', id),
  loadFavorites: () => ipcRenderer.invoke('favorites:load'),
  saveFavorites: (data) => ipcRenderer.invoke('favorites:save', data),
  deleteSqlFile: (filePath) => ipcRenderer.invoke('favorites:delete-file', filePath),
  deleteFolder: (folderPath) => ipcRenderer.invoke('favorites:delete-folder', folderPath),
  moveSqlFile: (oldPath, newPath) => ipcRenderer.invoke('favorites:move-file', oldPath, newPath),
  openFavoritesDir: () => ipcRenderer.invoke('favorites:open-dir'),
  selectFavoritesDir: () => ipcRenderer.invoke('favorites:select-dir'),
  selectSaveDir: () => ipcRenderer.invoke('favorites:select-save-dir'),
  getFavoritesDir: () => ipcRenderer.invoke('favorites:get-dir'),
  saveFileDirectly: (filePath, content) => ipcRenderer.invoke('file:save-directly', filePath, content)
});
