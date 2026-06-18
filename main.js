const { app, BrowserWindow, ipcMain, Menu, globalShortcut, shell, dialog } = require('electron');
const path = require('path');
const fs = require('fs');
const mysql = require('mysql2/promise');

let mainWindow;
const configPath = path.join(__dirname, 'data', 'connections.json');
const settingsPath = path.join(__dirname, 'data', 'settings.json');
const defaultFavoritesDir = path.join(__dirname, 'data', 'favorites');

// Get favorites directory from settings
function getFavoritesDir() {
  try {
    if (fs.existsSync(settingsPath)) {
      const settings = JSON.parse(fs.readFileSync(settingsPath, 'utf-8'));
      if (settings.favoritesDir && fs.existsSync(settings.favoritesDir)) {
        return settings.favoritesDir;
      }
    }
  } catch (e) {
    console.error('Failed to load settings:', e);
  }
  return defaultFavoritesDir;
}

// Save favorites directory to settings
function saveFavoritesDir(dir) {
  try {
    const settings = { favoritesDir: dir };
    const settingsDir = path.dirname(settingsPath);
    if (!fs.existsSync(settingsDir)) {
      fs.mkdirSync(settingsDir, { recursive: true });
    }
    fs.writeFileSync(settingsPath, JSON.stringify(settings, null, 2), 'utf-8');
    return true;
  } catch (e) {
    console.error('Failed to save settings:', e);
    return false;
  }
}

function loadConfig() {
  try {
    if (fs.existsSync(configPath)) {
      return JSON.parse(fs.readFileSync(configPath, 'utf-8'));
    }
  } catch (e) {
    console.error('Failed to load config:', e);
  }
  return [];
}

function saveConfig(config) {
  try {
    const dir = path.dirname(configPath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    fs.writeFileSync(configPath, JSON.stringify(config, null, 2), 'utf-8');
    return true;
  } catch (e) {
    console.error('Failed to save config:', e);
    return false;
  }
}

// Load favorites from file system
function loadFavorites() {
  const folders = [];
  const items = [];
  const favDir = getFavoritesDir();
  
  try {
    if (!fs.existsSync(favDir)) {
      fs.mkdirSync(favDir, { recursive: true });
      return { folders, items };
    }
    
    // Recursively scan directory
    function scanDir(dirPath, parentId = null) {
      const entries = fs.readdirSync(dirPath, { withFileTypes: true });
      
      entries.forEach(entry => {
        const fullPath = path.join(dirPath, entry.name);
        
        if (entry.isDirectory()) {
          const folderId = 'folder_' + Buffer.from(path.relative(favDir, fullPath)).toString('base64').replace(/[=+/]/g, '');
          folders.push({
            id: folderId,
            name: entry.name,
            parentId: parentId,
            type: 'folder'
          });
          scanDir(fullPath, folderId);
        } else if (entry.isFile() && entry.name.endsWith('.sql')) {
          const relativePath = path.relative(favDir, fullPath).replace(/\\/g, '/');
          const itemId = 'sql_' + Buffer.from(relativePath).toString('base64').replace(/[=+/]/g, '');
          const name = entry.name.replace(/\.sql$/, '');
          
          items.push({
            id: itemId,
            name: name,
            content: fs.readFileSync(fullPath, 'utf-8'),
            folderId: parentId,
            type: 'sql',
            filePath: relativePath,
            createdAt: fs.statSync(fullPath).birthtime.toISOString()
          });
        }
      });
    }
    
    scanDir(favDir);
  } catch (e) {
    console.error('Failed to load favorites:', e);
  }
  
  return { folders, items };
}

// Save favorites to file system (only save SQL files, folders are managed by file system)
function saveFavorites(data) {
  try {
    const favDir = getFavoritesDir();
    
    // Save SQL items as .sql files
    if (data.items && Array.isArray(data.items)) {
      data.items.forEach(item => {
        if (item.type === 'sql' && item.content !== undefined) {
          const folderPath = getFolderPath(data.folders, item.folderId);
          const safeName = item.name.replace(/[<>:"/\\|?*]/g, '_');
          const filePath = folderPath ? `${folderPath}/${safeName}.sql` : `${safeName}.sql`;
          const fullPath = path.join(favDir, filePath);
          
          const fileDir = path.dirname(fullPath);
          if (!fs.existsSync(fileDir)) {
            fs.mkdirSync(fileDir, { recursive: true });
          }
          
          fs.writeFileSync(fullPath, item.content, 'utf-8');
        }
      });
    }
    
    return true;
  } catch (e) {
    console.error('Failed to save favorites:', e);
    return false;
  }
}

// Helper function to get folder path
function getFolderPath(folders, folderId) {
  if (!folderId) return '';
  
  const parts = [];
  let currentId = folderId;
  
  while (currentId) {
    const folder = folders.find(f => f.id === currentId);
    if (folder) {
      parts.unshift(folder.name);
      currentId = folder.parentId;
    } else {
      break;
    }
  }
  
  return parts.join('/');
}

// Delete SQL file
function deleteSqlFile(filePath) {
  try {
    if (filePath) {
      const favDir = getFavoritesDir();
      const fullPath = path.join(favDir, filePath);
      if (fs.existsSync(fullPath)) {
        fs.unlinkSync(fullPath);
      }
    }
    return true;
  } catch (e) {
    console.error('Failed to delete SQL file:', e);
    return false;
  }
}

// Delete folder
function deleteFolder(folderPath) {
  try {
    if (folderPath) {
      const favDir = getFavoritesDir();
      const fullPath = path.join(favDir, folderPath);
      if (fs.existsSync(fullPath)) {
        fs.rmSync(fullPath, { recursive: true, force: true });
      }
    }
    return true;
  } catch (e) {
    console.error('Failed to delete folder:', e);
    return false;
  }
}

// Helper function to move SQL file
function moveSqlFile(oldPath, newPath) {
  try {
    if (oldPath && newPath) {
      const favDir = getFavoritesDir();
      const oldFullPath = path.join(favDir, oldPath);
      const newFullPath = path.join(favDir, newPath);
      
      if (fs.existsSync(oldFullPath)) {
        const newDir = path.dirname(newFullPath);
        if (!fs.existsSync(newDir)) {
          fs.mkdirSync(newDir, { recursive: true });
        }
        fs.renameSync(oldFullPath, newFullPath);
      }
    }
    return true;
  } catch (e) {
    console.error('Failed to move SQL file:', e);
    return false;
  }
}

function createWindow() {
  Menu.setApplicationMenu(null);

  mainWindow = new BrowserWindow({
    width: 1280,
    height: 800,
    minWidth: 900,
    minHeight: 600,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false
    },
    title: 'SQLPilot',
    backgroundColor: '#ffffff'
  });

  mainWindow.maximize();
  mainWindow.loadFile(path.join(__dirname, 'src', 'index.html'));

  mainWindow.webContents.on('before-input-event', (event, input) => {
    if (input.control && input.shift && input.key.toLowerCase() === 'i') {
      mainWindow.webContents.toggleDevTools();
    }
  });
}

app.whenReady().then(() => {
  createWindow();

  ipcMain.handle('db:test-connection', async (event, config) => {
    let connection;
    try {
      connection = await mysql.createConnection({
        host: config.host,
        port: parseInt(config.port) || 3306,
        user: config.user,
        password: config.password,
        connectTimeout: 5000
      });
      await connection.ping();
      return { success: true, message: 'Connection successful' };
    } catch (error) {
      return { success: false, message: error.message };
    } finally {
      if (connection) {
        await connection.end().catch(() => {});
      }
    }
  });

  ipcMain.handle('db:execute-query', async (event, config, sql) => {
    let connection;
    const startTime = Date.now();
    try {
      connection = await mysql.createConnection({
        host: config.host,
        port: parseInt(config.port) || 3306,
        user: config.user,
        password: config.password,
        database: config.database || undefined,
        connectTimeout: 5000
      });

      const [rows, fields] = await connection.execute(sql);
      const elapsed = Date.now() - startTime;

      if (Array.isArray(rows)) {
        return {
          success: true,
          data: rows,
          fields: fields ? fields.map(f => f.name) : [],
          rowCount: rows.length,
          elapsed
        };
      } else {
        return {
          success: true,
          message: rows.message || 'Query executed successfully',
          affectedRows: rows.affectedRows || 0,
          elapsed
        };
      }
    } catch (error) {
      return {
        success: false,
        error: error.message,
        code: error.code,
        errno: error.errno,
        sqlState: error.sqlState,
        elapsed: Date.now() - startTime
      };
    } finally {
      if (connection) {
        await connection.end().catch(() => {});
      }
    }
  });

  ipcMain.handle('db:get-databases', async (event, config) => {
    let connection;
    try {
      connection = await mysql.createConnection({
        host: config.host,
        port: parseInt(config.port) || 3306,
        user: config.user,
        password: config.password,
        connectTimeout: 5000
      });
      const [rows] = await connection.execute('SHOW DATABASES');
      return { success: true, data: rows.map(r => r.Database) };
    } catch (error) {
      return { success: false, error: error.message };
    } finally {
      if (connection) await connection.end().catch(() => {});
    }
  });

  ipcMain.handle('db:get-tables', async (event, config, database) => {
    let connection;
    try {
      connection = await mysql.createConnection({
        host: config.host,
        port: parseInt(config.port) || 3306,
        user: config.user,
        password: config.password,
        database: database,
        connectTimeout: 5000
      });
      const [rows] = await connection.execute('SHOW TABLES');
      return { success: true, data: rows.map(r => Object.values(r)[0]) };
    } catch (error) {
      return { success: false, error: error.message };
    } finally {
      if (connection) await connection.end().catch(() => {});
    }
  });

  ipcMain.handle('db:get-column-comments', async (event, config, database, table) => {
    let connection;
    try {
      connection = await mysql.createConnection({
        host: config.host,
        port: parseInt(config.port) || 3306,
        user: config.user,
        password: config.password,
        database: database,
        connectTimeout: 5000
      });
      const [rows] = await connection.execute(
        'SELECT COLUMN_NAME, COLUMN_COMMENT FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA = ? AND TABLE_NAME = ?',
        [database, table]
      );
      const comments = {};
      rows.forEach(row => {
        if (row.COLUMN_COMMENT) {
          comments[row.COLUMN_NAME] = row.COLUMN_COMMENT;
        }
      });
      return { success: true, data: comments, columns: rows.map(r => r.COLUMN_NAME) };
    } catch (error) {
      return { success: false, error: error.message };
    } finally {
      if (connection) await connection.end().catch(() => {});
    }
  });

  ipcMain.handle('db:get-columns', async (event, config, database) => {
    let connection;
    try {
      connection = await mysql.createConnection({
        host: config.host,
        port: parseInt(config.port) || 3306,
        user: config.user,
        password: config.password,
        database: database,
        connectTimeout: 5000
      });
      const [rows] = await connection.execute(
        'SELECT TABLE_NAME, COLUMN_NAME, COLUMN_COMMENT FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA = ? ORDER BY TABLE_NAME, ORDINAL_POSITION',
        [database]
      );
      const columns = {};
      const comments = {};
      rows.forEach(row => {
        if (!columns[row.TABLE_NAME]) columns[row.TABLE_NAME] = [];
        columns[row.TABLE_NAME].push(row.COLUMN_NAME);
        if (row.COLUMN_COMMENT) {
          if (!comments[row.TABLE_NAME]) comments[row.TABLE_NAME] = {};
          comments[row.TABLE_NAME][row.COLUMN_NAME] = row.COLUMN_COMMENT;
        }
      });
      return { success: true, data: columns, comments };
    } catch (error) {
      return { success: false, error: error.message };
    } finally {
      if (connection) await connection.end().catch(() => {});
    }
  });

  ipcMain.handle('db:get-table-comments', async (event, config, database) => {
    let connection;
    try {
      connection = await mysql.createConnection({
        host: config.host,
        port: parseInt(config.port) || 3306,
        user: config.user,
        password: config.password,
        database: database,
        connectTimeout: 5000
      });
      const [rows] = await connection.execute(
        'SELECT TABLE_NAME, TABLE_COMMENT FROM INFORMATION_SCHEMA.TABLES WHERE TABLE_SCHEMA = ?',
        [database]
      );
      const comments = {};
      rows.forEach(row => {
        if (row.TABLE_COMMENT) {
          comments[row.TABLE_NAME] = row.TABLE_COMMENT;
        }
      });
      return { success: true, data: comments };
    } catch (error) {
      return { success: false, error: error.message };
    } finally {
      if (connection) await connection.end().catch(() => {});
    }
  });

  // 获取完整数据字典（表+字段+注释）
  ipcMain.handle('db:get-data-dictionary', async (event, config, database) => {
    let connection;
    try {
      connection = await mysql.createConnection({
        host: config.host,
        port: parseInt(config.port) || 3306,
        user: config.user,
        password: config.password,
        database: database,
        connectTimeout: 10000
      });

      // 获取表信息（表名+表注释）
      const [tables] = await connection.execute(
        'SELECT TABLE_NAME, TABLE_COMMENT FROM INFORMATION_SCHEMA.TABLES WHERE TABLE_SCHEMA = ? AND TABLE_TYPE = "BASE TABLE"',
        [database]
      );

      // 获取列信息（列名+列类型+列注释）
      const [columns] = await connection.execute(
        `SELECT TABLE_NAME, COLUMN_NAME, COLUMN_TYPE, COLUMN_COMMENT 
         FROM INFORMATION_SCHEMA.COLUMNS 
         WHERE TABLE_SCHEMA = ? 
         ORDER BY TABLE_NAME, ORDINAL_POSITION`,
        [database]
      );

      // 构建数据字典
      const dictionary = {};
      
      // 初始化所有表
      tables.forEach(row => {
        dictionary[row.TABLE_NAME] = {
          name: row.TABLE_NAME,
          label: row.TABLE_COMMENT || '',
          columns: []
        };
      });

      // 添加列信息
      columns.forEach(row => {
        if (dictionary[row.TABLE_NAME]) {
          dictionary[row.TABLE_NAME].columns.push({
            n: row.COLUMN_NAME,
            t: row.COLUMN_TYPE,
            c: row.COLUMN_COMMENT || ''
          });
        }
      });

      return { success: true, data: dictionary };
    } catch (error) {
      return { success: false, error: error.message };
    } finally {
      if (connection) await connection.end().catch(() => {});
    }
  });

  ipcMain.handle('db:get-table-structure', async (event, config, database, table) => {
    let connection;
    try {
      connection = await mysql.createConnection({
        host: config.host,
        port: parseInt(config.port) || 3306,
        user: config.user,
        password: config.password,
        database: database,
        connectTimeout: 5000
      });
      const [rows] = await connection.execute(
        `SELECT COLUMN_NAME, COLUMN_TYPE, IS_NULLABLE, COLUMN_KEY, COLUMN_DEFAULT, EXTRA, COLUMN_COMMENT 
         FROM INFORMATION_SCHEMA.COLUMNS 
         WHERE TABLE_SCHEMA = ? AND TABLE_NAME = ? 
         ORDER BY ORDINAL_POSITION`,
        [database, table]
      );
      return { success: true, data: rows };
    } catch (error) {
      return { success: false, error: error.message };
    } finally {
      if (connection) await connection.end().catch(() => {});
    }
  });

  ipcMain.handle('config:load', () => loadConfig());

  ipcMain.handle('config:save', (event, config) => saveConfig(config));

  ipcMain.handle('config:delete', (event, id) => {
    const configs = loadConfig();
    const filtered = configs.filter(c => c.id !== id);
    return saveConfig(filtered);
  });

  ipcMain.handle('favorites:load', () => loadFavorites());

  ipcMain.handle('favorites:save', (event, data) => saveFavorites(data));

  ipcMain.handle('favorites:delete-file', (event, filePath) => {
    return deleteSqlFile(filePath);
  });

  ipcMain.handle('favorites:delete-folder', (event, folderPath) => {
    return deleteFolder(folderPath);
  });

  ipcMain.handle('favorites:move-file', (event, oldPath, newPath) => {
    return moveSqlFile(oldPath, newPath);
  });

  ipcMain.handle('favorites:open-dir', () => {
    const favDir = getFavoritesDir();
    if (!fs.existsSync(favDir)) {
      fs.mkdirSync(favDir, { recursive: true });
    }
    shell.openPath(favDir);
    return true;
  });

  ipcMain.handle('favorites:select-dir', async () => {
    const result = await dialog.showOpenDialog(mainWindow, {
      properties: ['openDirectory'],
      title: '选择工作目录'
    });
    
    if (!result.canceled && result.filePaths.length > 0) {
      const dir = result.filePaths[0];
      saveFavoritesDir(dir);
      return { success: true, dir };
    }
    return { success: false };
  });

  ipcMain.handle('favorites:select-save-dir', async () => {
    const result = await dialog.showOpenDialog(mainWindow, {
      properties: ['openDirectory'],
      title: '选择保存目录'
    });
    
    if (!result.canceled && result.filePaths.length > 0) {
      return { success: true, dir: result.filePaths[0] };
    }
    return { success: false };
  });

  ipcMain.handle('favorites:get-dir', () => {
    return getFavoritesDir();
  });

  ipcMain.handle('file:save-directly', (event, filePath, content) => {
    try {
      const dir = path.dirname(filePath);
      if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
      }
      fs.writeFileSync(filePath, content, 'utf-8');
      return true;
    } catch (e) {
      console.error('Failed to save file:', e);
      return false;
    }
  });

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
