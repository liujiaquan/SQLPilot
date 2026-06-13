const translations = {
  zh: {
    appName: 'SQLPilot',
    connections: '连接',
    newConnection: '新建连接',
    editConnection: '编辑连接',
    name: '名称',
    namePlaceholder: '我的数据库',
    host: '主机',
    hostPlaceholder: 'localhost',
    port: '端口',
    portPlaceholder: '3306',
    user: '用户',
    userPlaceholder: 'root',
    password: '密码',
    passwordPlaceholder: '••••••',
    database: '数据库',
    databasePlaceholder: '可选',
    testConnection: '测试连接',
    save: '保存',
    delete: '删除',
    connectionSuccessful: '连接成功!',
    connectionSaved: '配置已保存!',
    selectConnectionFirst: '请先选择一个连接',
    enterConnection: '请输入连接信息',
    sqlEditor: '选择数据库',
    execute: '执行',
    executing: '执行中...',
    results: '结果',
    noResults: '无结果',
    executeQueryHint: '执行查询查看结果',
    rows: '行',
    affectedRows: '受影响行数',
    error: '错误',
    code: '代码',
    state: '状态',
    unnamed: '未命名',
    deleteConfirm: '确定要删除此连接吗?',
    selectDatabase: '选择数据库',
    selectConnection: '选择连接',
    selectTable: '选择表',
    showComments: '显示字段注释',
    fitColumnWidth: '最小列宽',
    enableFreeze: '固定列',
    enablePagination: '分页',
    perPage: '每页',
    rowsUnit: '条',
    page: '页',
    language: '语言',
    chinese: '中文',
    english: 'English',
    format: '格式化',
    checkSyntax: '语法检查',
    snippet: '片段',
    clearTabs: '清除所有标签',
    darkTheme: '暗色主题',
    lightTheme: '亮色主题'
  },
  en: {
    appName: 'SQLPilot',
    connections: 'Connections',
    newConnection: 'New Connection',
    editConnection: 'Edit Connection',
    name: 'Name',
    namePlaceholder: 'My Database',
    host: 'Host',
    hostPlaceholder: 'localhost',
    port: 'Port',
    portPlaceholder: '3306',
    user: 'User',
    userPlaceholder: 'root',
    password: 'Password',
    passwordPlaceholder: '••••••',
    database: 'Database',
    databasePlaceholder: 'Optional',
    testConnection: 'Test Connection',
    save: 'Save',
    delete: 'Delete',
    connectionSuccessful: 'Connection successful!',
    connectionSaved: 'Connection saved!',
    selectConnectionFirst: 'Please select a connection first',
    enterConnection: 'Please enter connection details',
    sqlEditor: 'Select Database',
    execute: 'Execute',
    executing: 'Executing...',
    results: 'Results',
    noResults: 'No results',
    executeQueryHint: 'Execute a query to see results',
    rows: 'rows',
    affectedRows: 'Affected rows',
    error: 'Error',
    code: 'Code',
    state: 'State',
    unnamed: 'Unnamed',
    deleteConfirm: 'Are you sure you want to delete this connection?',
    selectDatabase: 'Select Database',
    selectConnection: 'Select Connection',
    selectTable: 'Select Table',
    showComments: 'Show Comments',
    fitColumnWidth: 'Fit Width',
    enableFreeze: 'Freeze Columns',
    enablePagination: 'Pagination',
    perPage: 'Per page',
    rowsUnit: 'rows',
    page: 'Page',
    language: 'Language',
    chinese: '中文',
    english: 'English',
    format: 'Format',
    checkSyntax: 'Check Syntax',
    snippet: 'Snippets',
    clearTabs: 'Clear All Tabs',
    darkTheme: 'Dark Theme',
    lightTheme: 'Light Theme'
  }
};

let currentLang = 'zh';

function t(key) {
  return translations[currentLang][key] || key;
}

function setLang(lang) {
  currentLang = lang;
  localStorage.setItem('lang', lang);
}

function getLang() {
  return currentLang;
}

function toggleLang() {
  currentLang = currentLang === 'zh' ? 'en' : 'zh';
  localStorage.setItem('lang', currentLang);
  return currentLang;
}

window.i18n = { t, setLang, getLang, toggleLang };
