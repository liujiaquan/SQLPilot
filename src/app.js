let editor = null;
let currentConfig = null;
let configs = [];
const treeState = {};
const connectedState = {};

// Tab state
let tabs = [];
let activeTabId = null;
let tabIdCounter = 0;

// Schema cache for autocomplete: { 'db_name': { tables: ['t1','t2'], columns: { 't1': ['c1','c2'] } } }
const schemaCache = {};

// Workspace state
let workspace = { folders: [], items: [] };

const $ = (sel) => document.querySelector(sel);
const $$ = (sel) => document.querySelectorAll(sel);

// DOM Elements
const treeContainer = $('#tree-container');
const btnNewConnection = $('#btn-new-connection');
const btnTest = $('#btn-test');
const btnSave = $('#btn-save');
const btnDelete = $('#btn-delete');
const btnExecute = $('#btn-execute');
const btnLang = $('#btn-lang');
const btnModalClose = $('#btn-modal-close');
const modalOverlay = $('#modal-overlay');
const connectionStatus = $('#connection-status');
const resultContainer = $('#result-container');
const resultInfo = $('#result-info');
const queryStatus = $('#query-status');
const formTitle = $('#form-title');
const selectDatabase = $('#select-database');
const selectConn = $('#select-connection');
const resizeHandle = $('#resize-handle');
const queryPanel = $('.query-panel');
const resultPanel = $('#result-panel');
const showComments = $('#show-comments');
const fitColumnWidth = $('#fit-column-width');
const enableFreeze = $('#enable-freeze');
const enablePagination = $('#enable-pagination');
const pageSizeInput = $('#page-size');
const pagination = $('#pagination');
const btnPrevPage = $('#btn-prev-page');
const btnNextPage = $('#btn-next-page');
const pageInfo = $('#page-info');
const btnFormat = $('#btn-format');
const btnCheckSyntax = $('#btn-check-syntax');
const btnSnippet = $('#btn-snippet');
const snippetDropdown = $('#snippet-dropdown');
const btnFontDecrease = $('#btn-font-decrease');
const btnFontIncrease = $('#btn-font-increase');

// Pagination state
let queryResult = null;
let currentPage = 1;
let totalPages = 1;

// Result tabs state
const resultTabs = [];
let activeTabIndex = -1;
const resultTabsEl = $('#result-tabs');
const resultTabsListEl = $('#result-tabs-list');
const btnClearTabs = $('#btn-clear-tabs');

// Panel minimize/maximize state
let isPanelMaximized = false;
let isPanelMinimized = false;
let savedQueryHeight = null;
const btnMinimize = $('#btn-minimize');
const btnRestore = $('#btn-restore');
const btnMaximize = $('#btn-maximize');

// Split view state
let isSplit = false;
let secondEditor = null;
let splitPercentage = 50;

// Theme toggle
const btnTheme = $('#btn-theme');
const iconThemeLight = $('#icon-theme-light');
const iconThemeDark = $('#icon-theme-dark');

// Tab DOM elements
const tabBar = $('#tab-bar');
const tabList = $('#tab-list');
const btnNewTab = $('#btn-new-tab');

// Sidebar tabs
const sidebarTabs = document.querySelectorAll('.sidebar-tab');
const connectionsPanel = document.getElementById('connections-panel');
const workspacePanel = document.getElementById('workspace-panel');
const workspaceTree = document.getElementById('workspace-tree');
const btnNewFolder = document.getElementById('btn-new-folder');
const btnNewSqlFavorite = document.getElementById('btn-new-sql-favorite');
const btnOpenWorkspaceDir = document.getElementById('btn-open-workspace-dir');

// Split view elements
const btnSplit = document.getElementById('btn-split');
const splitContainer = document.getElementById('split-container');
const splitResize = document.getElementById('split-resize');
const editorSecondary = document.getElementById('editor-secondary');
const iconSplit = document.getElementById('icon-split');
const iconUnsolid = document.getElementById('icon-unsolid');

const inputs = {
  name: $('#conn-name'),
  host: $('#conn-host'),
  port: $('#conn-port'),
  user: $('#conn-user'),
  password: $('#conn-password'),
  database: $('#conn-database')
};

// Apply translations
function applyTranslations() {
  $$('[data-i18n]').forEach(el => {
    const key = el.getAttribute('data-i18n');
    el.textContent = window.i18n.t(key);
  });

  $$('[data-i18n-placeholder]').forEach(el => {
    const key = el.getAttribute('data-i18n-placeholder');
    el.placeholder = window.i18n.t(key);
  });

  if (currentConfig) {
    formTitle.textContent = window.i18n.t('editConnection');
  } else {
    formTitle.textContent = window.i18n.t('newConnection');
  }

  document.title = window.i18n.t('appName');
}

// Modal control
function openModal(isNew = true) {
  modalOverlay.style.display = 'flex';
  if (isNew) {
    clearForm();
  }
  setTimeout(() => inputs.name.focus(), 100);
}

function closeModal() {
  modalOverlay.style.display = 'none';
  hideStatus();
}

// Initialize Monaco Editor
function initEditor() {
  require.config({ paths: { vs: 'https://cdn.jsdelivr.net/npm/monaco-editor@0.45.0/min/vs' } });
  
  // 加载中文语言包
  require.config({
    'vs/nls': {
      availableLanguages: { '*': 'zh-cn' }
    }
  });
  
  require(['vs/editor/editor.main'], () => {
    function registerSQLLanguage() {
      const tables = [];
      const columns = [];
      const dbName = selectDatabase.value;
      const keys = dbName && schemaCache[dbName] ? [dbName] : Object.keys(schemaCache);
      for (const key of keys) {
        if (schemaCache[key] && schemaCache[key].tables) tables.push(...schemaCache[key].tables);
        if (schemaCache[key] && schemaCache[key].columns) {
          Object.values(schemaCache[key].columns).forEach(cols => columns.push(...cols));
        }
      }
      const uniqueColumns = [...new Set(columns)];

      monaco.languages.setMonarchTokensProvider('mysql', {
        ignoreCase: true,
        tokenizer: {
          root: [
            [/--.*$/, 'comment'],
            [/\/\*/, 'comment', '@comment'],
            [/'([^'\\]|\\.)*'/, 'string'],
            [/"([^"\\]|\\.)*"/, 'string'],
            [/\d+(\.\d+)?/, 'number'],
            [/[A-Za-z_][\w$]*/, {
              cases: {
                '@keywords': 'keyword',
                '@functions': 'predefined',
                '@typeKeywords': 'type',
                '@tableNames': 'tag',
                '@columnNames': 'variable',
                '@default': 'identifier'
              }
            }],
            [/[=<>!+\-*/]+/, 'operator'],
            [/[;,.]/, 'delimiter'],
            [/\s+/, 'white']
          ],
          comment: [
            [/[^/*]+/, 'comment'],
            [/\*\//, 'comment', '@pop'],
            [/[/*]/, 'comment']
          ]
        },
        keywords: [
          'select','from','where','insert','into','values','update','set','delete','create',
          'table','alter','drop','index','view','trigger','database','schema','procedure',
          'function','event','log','tablespace','user','grant','revoke','flush',
          'show','describe','desc','explain','use','begin','commit','rollback','start',
          'transaction','savepoint','lock','unlock','declare','cursor','open','close',
          'fetch','iterate','leave','loop','repeat','while','handler','if','elseif','else',
          'case','when','then','end','and','or','not','in','like','between','is','null',
          'as','join','left','right','inner','cross','outer','on','using','group','by',
          'order','asc','desc','having','limit','offset','union','all','distinct','exists',
          'any','some','into','set','return','call','dual','true','false',
          'replace','table','data','insert','ignore','duplicate','key',
          'unsigned','zerofill','signed','primary','foreign','key','constraint',
          'references','auto_increment','default','comment','temporary',
          'with','recursive','cube','rollup','grouping','sets','window','over','partition',
          'rows','range','unbounded','preceding','current','row','following','ties',
          'first','last','nth_value','ntile','lag','lead','rank','dense_rank',
          'row_number','percent_rank','cume_dist','of','analyze','optimize','repair',
          'check','checksum','purge','reset','change','master','slave','replication',
          'channel','gtid','prepared','prepare','deallocate','execute',
          'cascade','restrict','algorithm','immediate','concurrent',
          'int','bigint','smallint','tinyint','mediumint','float','double','decimal',
          'numeric','real','bit','boolean','bool','char','varchar','binary','varbinary',
          'blob','text','tinyblob','tinytext','mediumblob','mediumtext','longblob',
          'longtext','enum','set','date','datetime','timestamp','time','year',
          'json','spatial','geometry','point','linestring','polygon',
          'multipoint','multilinestring','multipolygon','geometrycollection'
        ],
        typeKeywords: [
          'int','bigint','smallint','tinyint','mediumint','float','double','decimal',
          'char','varchar','text','blob','date','datetime','timestamp','time','year',
          'boolean','bool','json','geometry','point','linestring','polygon','enum','set'
        ],
        functions: [
          'concat','concat_ws','substring','substring_index','left','right',
          'length','char_length','bit_length','upper','lower','trim','ltrim','rtrim',
          'lpad','rpad','replace','reverse','repeat','space','format','hex','unhex',
          'ascii','ord','char','field','elt','export_set','insert','instr',
          'locate','position','find_in_set','make_set','strcmp',
          'abs','ceil','ceiling','floor','round','truncate','mod','pow','power',
          'sqrt','rand','sign','greatest','least','degrees','radians','pi',
          'cos','sin','tan','cot','acos','asin','atan','exp','ln','log','log2','log10',
          'now','curdate','current_date','curtime','current_time','sysdate',
          'date','year','month','day','hour','minute','second','microsecond',
          'week','weekday','weekofyear','dayofweek','dayofmonth','dayofyear',
          'quarter','monthname','dayname','time_to_sec','sec_to_time',
          'date_format','str_to_date','date_add','date_sub','addtime','subtime',
          'datediff','timediff','timestamp','timestampdiff','timestampadd',
          'from_days','to_days','from_unixtime','unix_timestamp','utc_date',
          'utc_time','utc_timestamp','convert_tz','makedate','maketime',
          'count','sum','avg','min','max','group_concat','bit_and','bit_or',
          'bit_xor','std','stddev','stddev_pop','stddev_samp','var_pop','var_samp',
          'if','ifnull','nullif','coalesce','case','cast','convert',
          'database','user','current_user','version','found_rows',
          'last_insert_id','row_count','connection_id',
          'inet_aton','inet_ntoa','is_free_lock','is_used_lock','release_lock','sleep',
          'uuid','md5','sha1','sha2','aes_encrypt','aes_decrypt',
          'json_array','json_object','json_quote','json_unquote','json_extract',
          'json_set','json_insert','json_replace','json_remove','json_merge',
          'json_merge_patch','json_merge_preserve','json_contains','json_contains_path',
          'json_keys','json_search','json_type','json_valid','json_length','json_depth',
          'json_pretty','json_storage_free','json_storage_size','json_table',
          'json_arrayagg','json_objectagg','json_overlaps','json_value',
          'any_value','default','ntile','lag','lead',
          'first_value','last_value','nth_value','rank','dense_rank','row_number',
          'percent_rank','cume_dist'
        ],
        tableNames: tables,
        columnNames: uniqueColumns
      });
    }

    registerSQLLanguage();
    window._registerSQLLanguage = registerSQLLanguage;
    const savedFontSize = parseInt(localStorage.getItem('editorFontSize')) || 14;
    editor = monaco.editor.create($('#editor'), {
      value: '',
      language: 'mysql',
      theme: localStorage.getItem('sqlpilot-theme') === 'dark' ? 'vs-dark' : 'vs',
      minimap: { enabled: false },
      fontSize: savedFontSize,
      fontFamily: '"JetBrains Mono", "Fira Code", ui-monospace, Menlo, Monaco, Consolas, monospace',
      fontLigatures: true,
      lineNumbers: 'on',
      scrollBeyondLastLine: false,
      wordWrap: 'on',
      automaticLayout: true,
      tabSize: 2,
      renderLineHighlight: 'line',
      padding: { top: 12, bottom: 12 },
      hover: {
        delay: 500
      },
      fixedOverflowWidgets: true
    });

    updateSuggestRowHeight(savedFontSize);

    // 自定义查找替换功能
    const findWidget = document.getElementById('find-widget');
    const findInput = document.getElementById('find-input');
    const replaceInput = document.getElementById('replace-input');
    const findInfo = document.getElementById('find-info');
    const findCaseBtn = document.getElementById('find-case');
    const findWordBtn = document.getElementById('find-word');
    const findRegexBtn = document.getElementById('find-regex');
    const findPrevBtn = document.getElementById('find-prev');
    const findNextBtn = document.getElementById('find-next');
    const findCloseBtn = document.getElementById('find-close');
    const replaceBtn = document.getElementById('replace-btn');
    const replaceAllBtn = document.getElementById('replace-all-btn');
    const replaceRow = document.getElementById('replace-row');
    
    let findState = {
      searchString: '',
      replaceString: '',
      isCaseSensitive: false,
      isWholeWord: false,
      isRegex: false,
      matches: [],
      currentMatchIndex: -1,
      decorationCollection: null
    };
    
    function showFindWidget(showReplace = false) {
      findWidget.classList.add('visible');
      replaceRow.style.display = showReplace ? 'flex' : 'none';
      
      // 获取编辑器选中的内容并填入搜索框
      const selection = editor.getSelection();
      const selectedText = editor.getModel().getValueInRange(selection);
      if (selectedText && !selectedText.includes('\n')) {
        findInput.value = selectedText;
      }
      
      findInput.focus();
      findInput.select();
      updateFindState();
    }
    
    function hideFindWidget() {
      findWidget.classList.remove('visible');
      clearHighlights();
    }
    
    function updateFindState() {
      findState.searchString = findInput.value;
      findState.replaceString = replaceInput.value;
      findMatches();
    }
    
    function findMatches() {
      clearHighlights();
      findState.matches = [];
      findState.currentMatchIndex = -1;
      
      if (!findState.searchString) {
        findInfo.textContent = '';
        return;
      }
      
      const model = editor.getModel();
      const content = model.getValue();
      const searchStr = findState.searchString;
      
      let regex;
      try {
        if (findState.isRegex) {
          regex = new RegExp(searchStr, findState.isCaseSensitive ? 'g' : 'gi');
        } else {
          const escaped = searchStr.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
          const flags = findState.isCaseSensitive ? 'g' : 'gi';
          regex = findState.isWholeWord ? new RegExp(`\\b${escaped}\\b`, flags) : new RegExp(escaped, flags);
        }
      } catch (e) {
        findInfo.textContent = '无效正则';
        return;
      }
      
      let match;
      while ((match = regex.exec(content)) !== null) {
        const startPos = model.getPositionAt(match.index);
        const endPos = model.getPositionAt(match.index + match[0].length);
        findState.matches.push({
          range: new monaco.Range(startPos.lineNumber, startPos.column, endPos.lineNumber, endPos.column),
          text: match[0]
        });
        if (findState.matches.length > 10000) break;
      }
      
      if (findState.matches.length > 0) {
        findState.currentMatchIndex = 0;
        highlightAllMatches();
        findInfo.textContent = `1 / ${findState.matches.length}`;
      } else {
        findInfo.textContent = '无匹配';
      }
    }
    
    function highlightAllMatches() {
      clearHighlights();
      if (findState.matches.length === 0) return;
      
      const decorations = findState.matches.map((match, index) => ({
        range: match.range,
        options: { 
          inlineClassName: index === findState.currentMatchIndex ? 'find-current' : 'find-match'
        }
      }));
      
      findState.decorationCollection = editor.createDecorationsCollection(decorations);
      
      // 聚焦到当前匹配项
      if (findState.currentMatchIndex >= 0) {
        const currentMatch = findState.matches[findState.currentMatchIndex];
        editor.setSelection(currentMatch.range);
        editor.revealRangeInCenter(currentMatch.range);
      }
    }
    
    function clearHighlights() {
      if (findState.decorationCollection) {
        findState.decorationCollection.clear();
        findState.decorationCollection = null;
      }
    }
    
    function findNext() {
      if (findState.matches.length === 0) return;
      findState.currentMatchIndex = (findState.currentMatchIndex + 1) % findState.matches.length;
      highlightAllMatches();
      findInfo.textContent = `${findState.currentMatchIndex + 1} / ${findState.matches.length}`;
    }
    
    function findPrev() {
      if (findState.matches.length === 0) return;
      findState.currentMatchIndex = (findState.currentMatchIndex - 1 + findState.matches.length) % findState.matches.length;
      highlightAllMatches();
      findInfo.textContent = `${findState.currentMatchIndex + 1} / ${findState.matches.length}`;
    }
    
    function replaceCurrent() {
      if (findState.currentMatchIndex < 0 || findState.matches.length === 0) return;
      const match = findState.matches[findState.currentMatchIndex];
      editor.executeEdits('find-replace', [{
        range: match.range,
        text: findState.replaceString
      }]);
      updateFindState();
    }
    
    function replaceAll() {
      if (findState.matches.length === 0) return;
      const edits = findState.matches.map(match => ({
        range: match.range,
        text: findState.replaceString
      }));
      editor.executeEdits('find-replace', edits);
      updateFindState();
    }
    
    // 事件绑定
    findInput.addEventListener('input', updateFindState);
    replaceInput.addEventListener('input', () => { findState.replaceString = replaceInput.value; });
    findCaseBtn.addEventListener('click', () => {
      findState.isCaseSensitive = !findState.isCaseSensitive;
      findCaseBtn.classList.toggle('active', findState.isCaseSensitive);
      updateFindState();
    });
    findWordBtn.addEventListener('click', () => {
      findState.isWholeWord = !findState.isWholeWord;
      findWordBtn.classList.toggle('active', findState.isWholeWord);
      updateFindState();
    });
    findRegexBtn.addEventListener('click', () => {
      findState.isRegex = !findState.isRegex;
      findRegexBtn.classList.toggle('active', findState.isRegex);
      updateFindState();
    });
    findNextBtn.addEventListener('click', findNext);
    findPrevBtn.addEventListener('click', findPrev);
    findCloseBtn.addEventListener('click', hideFindWidget);
    replaceBtn.addEventListener('click', replaceCurrent);
    replaceAllBtn.addEventListener('click', replaceAll);
    
    findInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.shiftKey ? findPrev() : findNext();
      } else if (e.key === 'Escape') {
        hideFindWidget();
      }
    });
    
    replaceInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        replaceCurrent();
      } else if (e.key === 'Escape') {
        hideFindWidget();
      }
    });
    
    // Ctrl+F 和 Ctrl+H 快捷键
    editor.addCommand(monaco.KeyMod.CtrlCmd | monaco.KeyCode.KeyF, () => showFindWidget(false));
    editor.addCommand(monaco.KeyMod.CtrlCmd | monaco.KeyCode.KeyH, () => showFindWidget(true));

    editor.addCommand(monaco.KeyMod.CtrlCmd | monaco.KeyCode.Enter, () => executeQuery());

    editor.onDidChangeModelContent(() => {
      if (activeTabId !== null) {
        const tab = tabs.find(t => t.id === activeTabId);
        if (tab) {
          tab.content = editor.getValue();
          if (!tab.modified) {
            tab.modified = true;
            renderTabs();
          }
        }
      }
    });

    const mysqlKeywords = [
      'select','from','where','insert','into','values','update','set','delete','create',
      'table','alter','drop','index','view','trigger','database','schema','procedure',
      'function','event','server','log','tablespace','user','grant','revoke','flush',
      'show','describe','desc','explain','use','begin','commit','rollback','start',
      'transaction','savepoint','lock','unlock','set','declare','cursor','open','close',
      'fetch','iterate','leave','loop','repeat','while','handler','if','elseif','else',
      'case','when','then','end','and','or','not','in','like','between','is','null',
      'as','join','left','right','inner','cross','outer','on','using','group','by',
      'order','asc','desc','having','limit','offset','union','all','distinct','exists',
      'any','some','where','into','values','set','return','into','call','dual',
      'true','false','true','false','break','continue','overwrite','partition',
      'replace','into','table','data','insert','ignore','duplicate','key','update',
      'charset','collate','engine','auto_increment','row_format','comment','temporary',
      'unsigned','zerofill','signed','integer','int','smallint','tinyint','mediumint',
      'bigint','float','double','decimal','numeric','real','bit','boolean','bool',
      'char','varchar','binary','varbinary','blob','text','tinyblob','tinytext',
      'mediumblob','mediumtext','longblob','longtext','enum','set','date','datetime',
      'timestamp','time','year','json','spatial','geometry','point','linestring',
      'polygon','multipoint','multilinestring','multipolygon','geometrycollection',
      'charset','collate','engine','row_format',
      'unsigned','zerofill','signed','integer','int','smallint','tinyint','mediumint',
      'bigint','float','double','decimal','numeric','real','bit','boolean','bool',
      'char','varchar','binary','varbinary','blob','text','tinyblob','tinytext',
      'mediumblob','mediumtext','longblob','longtext','enum','set','date','datetime',
      'timestamp','time','year','json','spatial','geometry','point','linestring',
      'polygon','multipoint','multilinestring','multipolygon','geometrycollection',
      'national','character','varying','precision',
      'with','recursive','cube','rollup','grouping','sets','window','over','partition',
      'rows','range','between','unbounded','preceding','current','row','following',
      'ties','first','last','nth_value','ntile','lag','lead','rank','dense_rank',
      'row_number','percent_rank','cume_dist','contains','interval','member','of',
      'json_table','json_arrayagg','json_objectagg','json_overlaps',
      'json_value','json_merge_patch','json_merge_preserve',
      'json_array_append','json_array_insert','json_contains','json_contains_path',
      'json_depth','json_extract','json_insert','json_keys','json_length','json_object',
      'json_pretty','json_quote','json_remove','json_replace','json_search','json_set',
      'json_storage_free','json_storage_size','json_type','json_unquote','json_valid',
      'analyze','optimize','repair','check','checksum','purge','reset',
      'change','master','slave','replication','channel','gtid',
      'execute','prepared','prepare','deallocate',
      'temporary','cascade','restrict','immediate','concurrent','algorithm',
      'auto_increment','start','transaction','read','write',
      'savepoint','rollback','lock','tables','unlock','flush',
      'stop','slave','reset','replica','change','replication','source',
      'source_host','source_user','source_password','source_port','source_log_file',
      'source_log_pos','source_connect_retry','source_retry_count','source_delay',
      'source_ssl','source_ssl_ca','source_ssl_cert','source_ssl_key','source_ssl_cipher'
    ];

    const mysqlFunctions = [
      'concat','concat_ws','substring','substring_index','left','right',
      'length','char_length','character_length','bit_length','octet_length',
      'upper','ucase','lower','lcase','trim','ltrim','rtrim','lpad','rpad',
      'replace','reverse','repeat','space','format','bin','hex','unhex',
      'ascii','ord','char','field','elt','export_set','insert_str','instr',
      'locate','position','find_in_set','make_set','pad','strcmp',
      'abs','ceil','ceiling','floor','round','truncate','mod','pow','power',
      'sqrt','rand','sign','greatest','least','degrees','radians','pi',
      'cos','sin','tan','cot','acos','asin','atan','atan2','exp','ln','log',
      'log2','log10','factorial','crc32','conv','from_base64','to_base64',
      'now','curdate','current_date','curtime','current_time','sysdate',
      'date','year','month','day','hour','minute','second','microsecond',
      'week','weekday','weekofyear','dayofweek','dayofmonth','dayofyear',
      'quarter','monthname','dayname','time_to_sec','sec_to_time',
      'date_format','str_to_date','date_add','date_sub','addtime','subtime',
      'datediff','timediff','timestamp','timestampdiff','timestampadd',
      'from_days','to_days','from_unixtime','unix_timestamp','utc_date',
      'utc_time','utc_timestamp','convert_tz','makedate','maketime',
      'period_add','period_diff','sec_to_time','time_to_sec',
      'extract','last_day','hour','minute','second','microsecond',
      'count','sum','avg','min','max','group_concat','bit_and','bit_or',
      'bit_xor','std','stddev','stddev_pop','stddev_samp','var_pop',
      'var_samp','variance','json_arrayagg','json_objectagg',
      'if','ifnull','nullif','coalesce','case','cast','convert',
      'database','user','current_user','version','found_rows',
      'last_insert_id','row_count','connection_id','current_role',
      'current_connections','total_connections','debug_sync',
      'inet_aton','inet_ntoa','inet6_aton','inet6_ntoa','is_ipv4','is_ipv6',
      'is_free_lock','is_used_lock','lock_name','release_lock','sleep',
      'uuid','uuid_short','uuid_to_bin','bin_to_uuid','random_bytes',
      'sha1','sha','sha2','md5','aes_encrypt','aes_decrypt','compress',
      'uncompress','uncompressed_length','password','old_password',
      'encrypt','decode','des_encrypt','des_decrypt','validate_password_strength',
      'any_value','default','in','not_in','multi_valued_index_check',
      'asynchronous_connection_failover_add_managed',
      'asynchronous_connection_failover_remove',
      'asynchronous_connection_failover_add_source',
      'asynchronous_connection_failover_delete_source',
      'asynchronous_connection_failover_set_manager',
      'asynchronous_connection_failover_set_source',
      'clone_clone','clone_apply','clone_reset',
      'group_replication_start','group_replication_stop',
      'replication_start','replication_stop',
      'replica_start','replica_stop',
      'stop_slave','start_slave',
      'stop_replica','start_replica',
      'reset_slave','reset_replica',
      'change_master_to','change_replication_source_to',
      'wait_for_executed_gtid_set','wait_until_sql_thread_after_gtid',
      'gtid_subset','gtid_subtract','server_uuid','server_id',
      'binlog_filename','binlog_position','relaylog_filename','relaylog_position',
      'json_array','json_object','json_quote','json_unquote','json_extract',
      'json_set','json_insert','json_replace','json_remove','json_merge',
      'json_merge_patch','json_merge_preserve','json_contains','json_contains_path',
      'json_keys','json_values','json_search','json_type','json_valid',
      'json_length','json_depth','json_quote','json_unquote','json_array_append',
      'json_array_insert','json_overlaps','json_pretty','json_storage_free',
      'json_storage_size','json_table','json_schema_valid',
      'json_schema_validation_report','json_value','json_table',
      'st_area','st_asbinary','st_astext','st_aswkb','st_aswkt','st_buffer',
      'st_centroid','st_contains','st_convexhull','st_crosses','st_difference',
      'st_dimension','st_disjoint','st_distance','st_endpoint','st_envelope',
      'st_equals','st_exteriorring','st_geomcollfromtext','st_geomcollfromwkb',
      'st_geometrycollection','st_geometryfromtext','st_geometryfromwkb',
      'st_geometryn','st_geometrytype','st_interiorringn','st_intersection',
      'st_intersects','st_isclosed','st_isempty','st_isvalid','st_length',
      'st_linefromtext','st_linefromwkb','st_linestring','st_mlinefromtext',
      'st_mlinefromwkb','st_multilinestring','st_mpointfromtext',
      'st_mpointfromwkb','st_multipoint','st_mpolyfromtext','st_mpolyfromwkb',
      'st_multipolygon','st_numgeometries','st_numinteriorrings','st_numpoints',
      'st_pointfromtext','st_pointfromwkb','st_point','st_pointn','st_pointn',
      'st_polyfromtext','st_polyfromwkb','st_polygon','st_set',
      'st_srid','st_startpoint','st_subdifference','st_symdifference',
      'st_touches','st_union','st_within','st_x','st_y','st_z',
      'window_function','ntile','lag','lead','first_value','last_value','nth_value',
      'rank','dense_rank','row_number','percent_rank','cume_dist','ntile',
      'window_frame','rows_between','range_between','unbounded_preceding',
      'unbounded_following','current_row','n_preceding','n_following',
      'grouping','rollup','cube','grouping_sets','with_cube','with_rollup',
      'with_grouping_sets','any_value','default'
    ];

    function resolveAlias(sqlText, alias) {
      const lower = sqlText.toLowerCase();
      const patterns = [
        /(?:from|join)\s+`?(\w+)`?\s+`?(\w+)`?/gi,
      ];
      const aliasMap = {};
      for (const pattern of patterns) {
        let match;
        while ((match = pattern.exec(lower)) !== null) {
          const tableName = match[1];
          const aliasName = match[2];
          if (aliasName !== 'on' && aliasName !== 'and' && aliasName !== 'or' && aliasName !== 'where' && aliasName !== 'set' && aliasName !== 'into' && aliasName !== 'as') {
            aliasMap[aliasName] = tableName;
          }
          if (aliasName === 'as') {
            const afterAs = lower.substring(match.index + match[0].length).match(/^\s*`?(\w+)`?/);
            if (afterAs) {
              aliasMap[afterAs[1]] = tableName;
            }
          }
        }
      }
      return aliasMap[alias] || alias;
    }

    function padCol(col, maxLen) {
      const pad = Math.max(1, maxLen - col.length);
      return col + ',' + ' '.repeat(pad);
    }

    monaco.languages.registerCompletionItemProvider('mysql', {
      triggerCharacters: ['.', ' ', '(', ',', '`'],
      provideCompletionItems: (model, position) => {
        const textUntilPosition = model.getValueInRange({
          startLineNumber: 1,
          startColumn: 1,
          endLineNumber: position.lineNumber,
          endColumn: position.column
        });
        const word = model.getWordUntilPosition(position);
        const range = {
          startLineNumber: position.lineNumber,
          startColumn: word.startColumn,
          endLineNumber: position.lineNumber,
          endColumn: word.endColumn
        };

        const suggestions = [];

        const afterDot = textUntilPosition.match(/(\w+)\.$/);
        if (afterDot) {
          const aliasOrTable = afterDot[1];
          const fullSql = model.getValue();
          const tableName = resolveAlias(fullSql, aliasOrTable);
          const dbName = selectDatabase.value;
          const cacheKeys = dbName && schemaCache[dbName] ? [dbName] : Object.keys(schemaCache);
          for (const key of cacheKeys) {
            const cache = schemaCache[key];
            const cols = cache.columns[tableName] || [];
            if (cols.length === 0) continue;
            const maxLen = cols.reduce((m, c) => Math.max(m, c.length), 0);
            const dotRange = {
              startLineNumber: position.lineNumber,
              startColumn: position.column,
              endLineNumber: position.lineNumber,
              endColumn: position.column
            };

            // * 展开所有字段
            const allFields = cols.map((col, idx) => {
              const comment = (cache.columnComments && cache.columnComments[tableName] && cache.columnComments[tableName][col]) || '';
              const field = aliasOrTable + '.' + col;
              const pad = Math.max(1, maxLen - col.length);
              const isLast = idx === cols.length - 1;
              if (isLast) {
                return comment ? field + ' '.repeat(pad + 1) + '-- ' + comment : field;
              } else {
                return comment ? field + ',' + ' '.repeat(pad) + '-- ' + comment : field + ',';
              }
            }).join('\n');
            suggestions.push({
              label: '*  (展开所有字段)',
              kind: monaco.languages.CompletionItemKind.Property,
              insertText: allFields,
              insertTextRules: monaco.languages.CompletionItemInsertTextRule.InsertAsSnippet,
              range: dotRange,
              additionalTextEdits: [{
                range: {
                  startLineNumber: position.lineNumber,
                  startColumn: position.column - aliasOrTable.length - 1,
                  endLineNumber: position.lineNumber,
                  endColumn: position.column
                },
                text: ''
              }]
            });

            // 字段列表（按表结构顺序）
            cols.forEach(col => {
              const comment = (cache.columnComments && cache.columnComments[tableName] && cache.columnComments[tableName][col]) || '';
              suggestions.push({
                label: comment ? { label: col, detail: '─ ' + comment } : col,
                kind: monaco.languages.CompletionItemKind.Field,
                insertText: comment ? padCol(col, maxLen) + ' -- ' + comment : col,
                range: dotRange
              });
            });
            if (suggestions.length > 0) return { suggestions };
          }
          return { suggestions };
        }

        const upperWord = word.word.toUpperCase();

        if (upperWord) {
          mysqlKeywords.forEach(kw => {
            if (kw.toUpperCase().startsWith(upperWord) && kw.toUpperCase() !== upperWord) {
              suggestions.push({
                label: kw,
                kind: monaco.languages.CompletionItemKind.Keyword,
                insertText: kw,
                detail: 'Keyword',
                range
              });
            }
          });

          mysqlFunctions.forEach(fn => {
            if (fn.toUpperCase().startsWith(upperWord) && fn.toUpperCase() !== upperWord) {
              suggestions.push({
                label: fn,
                kind: monaco.languages.CompletionItemKind.Function,
                insertText: fn + '(${1})',
                detail: 'Function',
                insertTextRules: monaco.languages.CompletionItemInsertTextRule.InsertAsSnippet,
                range
              });
            }
          });
        }

        const dbName = selectDatabase.value;
        const cacheKeys = dbName && schemaCache[dbName] ? [dbName] : Object.keys(schemaCache);
        for (const key of cacheKeys) {
          const cache = schemaCache[key];
          cache.tables.forEach(table => {
            suggestions.push({
              label: table,
              kind: monaco.languages.CompletionItemKind.Struct,
              insertText: table,
              detail: 'Table',
              range
            });
          });
          Object.keys(cache.columns).forEach(table => {
            const tableCols = cache.columns[table];
            const maxLen = tableCols.reduce((m, c) => Math.max(m, c.length), 0);
            tableCols.forEach(col => {
              const comment = (cache.columnComments && cache.columnComments[table] && cache.columnComments[table][col]) || '';
              suggestions.push({
                label: comment ? { label: col, detail: '─ ' + comment } : col,
                kind: monaco.languages.CompletionItemKind.Field,
                insertText: comment ? padCol(col, maxLen) + ' -- ' + comment : col,
                range
              });
            });
          });
        }

        return { suggestions };
      }
    });

    // 注册表注释 Hover Provider
    monaco.languages.registerHoverProvider('mysql', {
      provideHover: (model, position) => {
        // 获取鼠标下的单词
        const word = model.getWordAtPosition(position);
        if (!word) {
          return null;
        }
        
        const wordText = word.word;
        
        // 在 schemaCache 中查找表注释
        const dbName = selectDatabase.value;
        if (!dbName || !schemaCache[dbName] || !schemaCache[dbName].tableComments) {
          return null;
        }
        
        const tableComment = schemaCache[dbName].tableComments[wordText];
        if (!tableComment) {
          return null;
        }
        
        // 返回 hover 内容
        return {
          range: new monaco.Range(
            position.lineNumber,
            word.startColumn,
            position.lineNumber,
            word.endColumn
          ),
          contents: [
            { value: `**${wordText}** <span style="color:#999;font-size:12px;font-weight:normal;margin-left:8px;">ctrl+点击看详情</span>` },
            { value: tableComment }
          ]
        };
      }
    });

    // 注册搜索命令（右键菜单）
    const searchCommandId = 'searchTableInDict';
    editor.addAction({
      id: searchCommandId,
      label: '🔍 在数据字典中搜索',
      contextMenuGroupId: 'navigation',
      contextMenuOrder: 1.5,
      run: (ed) => {
        const selection = ed.getSelection();
        const word = ed.getModel().getWordAtPosition(selection.getStartPosition());
        if (word) {
          const tableName = word.word;
          openSearchDictDrawer();
          setTimeout(() => {
            const iframe = document.getElementById('search-dict-iframe');
            if (iframe && iframe.contentDocument) {
              const searchInput = iframe.contentDocument.getElementById('searchInput');
              if (searchInput) {
                searchInput.value = tableName;
                const searchBtn = iframe.contentDocument.getElementById('searchBtn');
                if (searchBtn) searchBtn.click();
              }
            }
          }, 150);
        }
      }
    });

    // Ctrl+鼠标点击触发搜索
    let isCtrlPressed = false;
    let currentHoverDecoration = null;
    const hoverDecorationCollection = editor.createDecorationsCollection([]);
    
    // 监听Ctrl键按下/释放
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Control' || e.key === 'Meta') {
        isCtrlPressed = true;
        updateHoverDecoration();
      }
    });
    
    document.addEventListener('keyup', (e) => {
      if (e.key === 'Control' || e.key === 'Meta') {
        isCtrlPressed = false;
        hoverDecorationCollection.clear();
      }
    });
    
    // 监听鼠标移动，当Ctrl按下时检测表名并添加下划线
    editor.onMouseMove((e) => {
      if (isCtrlPressed) {
        const word = editor.getModel().getWordAtPosition(e.target.position);
        if (word) {
          const dbName = selectDatabase.value;
          if (dbName && schemaCache[dbName] && schemaCache[dbName].tableComments && schemaCache[dbName].tableComments[word.word]) {
            // 检查是否已经是当前装饰的范围
            const newRange = new monaco.Range(
              e.target.position.lineNumber,
              word.startColumn,
              e.target.position.lineNumber,
              word.endColumn
            );
            
            if (!currentHoverDecoration || 
                currentHoverDecoration.range.startLineNumber !== newRange.startLineNumber ||
                currentHoverDecoration.range.startColumn !== newRange.startColumn ||
                currentHoverDecoration.range.endColumn !== newRange.endColumn) {
              currentHoverDecoration = {
                range: newRange,
                options: {
                  inlineClassName: 'ctrl-hover-link'
                }
              };
              hoverDecorationCollection.set([currentHoverDecoration]);
            }
            return;
          }
        }
      }
      hoverDecorationCollection.clear();
      currentHoverDecoration = null;
    });
    
    editor.onMouseLeave(() => {
      hoverDecorationCollection.clear();
      currentHoverDecoration = null;
    });
    
    // Ctrl+鼠标点击触发搜索
    editor.onMouseDown((e) => {
      if (e.event.ctrlKey || e.event.metaKey) {
        const word = editor.getModel().getWordAtPosition(e.target.position);
        if (word) {
          const dbName = selectDatabase.value;
          if (dbName && schemaCache[dbName] && schemaCache[dbName].tableComments && schemaCache[dbName].tableComments[word.word]) {
            e.event.preventDefault();
            e.event.stopPropagation();
            
            const tableName = word.word;
            openSearchDictDrawer();
            setTimeout(() => {
              const iframe = document.getElementById('search-dict-iframe');
              if (iframe && iframe.contentDocument) {
                const searchInput = iframe.contentDocument.getElementById('searchInput');
                if (searchInput) {
                  searchInput.value = tableName;
                  const searchBtn = iframe.contentDocument.getElementById('searchBtn');
                  if (searchBtn) searchBtn.click();
                }
              }
            }, 150);
          }
        }
      }
    });

    createTab();
    btnExecute.disabled = false;
  });
}

// Tab management
function createTab(sql = '', name = '') {
  const id = ++tabIdCounter;
  const tabName = name || 'SQL ' + id;
  tabs.push({ id, name: tabName, content: sql, modified: false });
  renderTabs();
  switchTab(id);
}

function switchTab(id) {
  if (activeTabId === id) return;

  const prevTab = tabs.find(t => t.id === activeTabId);
  if (prevTab && editor) {
    prevTab.content = editor.getValue();
  }

  activeTabId = id;
  const tab = tabs.find(t => t.id === id);
  if (tab && editor) {
    editor.setValue(tab.content);
    editor.focus();
  }
  renderTabs();
}

function closeTab(id) {
  if (tabs.length <= 1) return;
  const idx = tabs.findIndex(t => t.id === id);
  if (idx === -1) return;
  tabs.splice(idx, 1);
  if (activeTabId === id) {
    const newIdx = Math.min(idx, tabs.length - 1);
    switchTab(tabs[newIdx].id);
  }
  renderTabs();
}

function renderTabs() {
  tabList.innerHTML = '';
  tabs.forEach(tab => {
    const el = document.createElement('div');
    el.className = 'tab-item' + (tab.id === activeTabId ? ' active' : '');
    const modifiedMark = tab.modified ? ' *' : '';
    el.innerHTML = `
      <span>${tab.name}${modifiedMark}</span>
      <button class="tab-close" title="关闭">
        <svg width="10" height="10" viewBox="0 0 10 10" fill="none">
          <path d="M2 2l6 6M8 2l-6 6" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/>
        </svg>
      </button>
    `;
    el.addEventListener('click', (e) => {
      if (e.target.closest('.tab-close')) {
        closeTab(tab.id);
      } else {
        switchTab(tab.id);
      }
    });
    tabList.appendChild(el);
  });
}

// Load configurations
async function loadConfigs() {
  configs = await window.dbAPI.loadConfig();
  workspace = await window.dbAPI.loadFavorites();
  renderTree();
  renderWorkspaceTree();
  populateConnectionSelect();
}

// Load workspace
async function loadWorkspace() {
  workspace = await window.dbAPI.loadFavorites();
  renderWorkspaceTree();
}

// Save workspace
async function saveWorkspace() {
  await window.dbAPI.saveFavorites(workspace);
}

// Render workspace tree
function renderWorkspaceTree() {
  if (!workspaceTree) return;
  workspaceTree.innerHTML = '';
  
  const rootFolders = workspace.folders.filter(f => !f.parentId);
  const rootItems = workspace.items.filter(i => !i.folderId);
  
  rootFolders.forEach(folder => {
    const node = createFolderNode(folder);
    workspaceTree.appendChild(node);
  });
  
  rootItems.forEach(item => {
    const node = createSqlItemNode(item);
    workspaceTree.appendChild(node);
  });
  
  if (rootFolders.length === 0 && rootItems.length === 0) {
    workspaceTree.innerHTML = '<div class="empty-favorites"><p>暂无内容</p><p style="font-size:11px;margin-top:4px;">点击上方"保存SQL"按钮保存当前编辑器内容</p></div>';
  }
}

// Create folder node
function createFolderNode(folder, showActions = true) {
  const node = document.createElement('div');
  node.className = 'tree-node';
  node.dataset.folderId = folder.id;
  
  const isExpanded = treeState[`folder_${folder.id}`] || false;
  
  node.innerHTML = `
    <div class="tree-node-content" data-type="folder" data-id="${folder.id}">
      <span class="tree-arrow ${isExpanded ? 'expanded' : ''}">
        <svg width="12" height="12" viewBox="0 0 12 12" fill="none">
          <path d="M4 2l4 4-4 4" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/>
        </svg>
      </span>
      <svg class="tree-icon folder" viewBox="0 0 24 24" fill="none">
        <path d="M3 7v10a2 2 0 002 2h14a2 2 0 002-2V9a2 2 0 00-2-2h-6l-2-2H5a2 2 0 00-2 2z" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/>
      </svg>
      <span class="tree-label folder">${folder.name}</span>
      ${showActions ? `
      <div class="tree-actions">
        <button class="tree-action-btn" data-action="add-subfolder" data-id="${folder.id}" title="新建子文件夹">
          <svg width="12" height="12" viewBox="0 0 12 12" fill="none">
            <path d="M6 2v8M2 6h8" stroke="currentColor" stroke-width="1.2" stroke-linecap="round"/>
          </svg>
        </button>
        <button class="tree-action-btn" data-action="rename-folder" data-id="${folder.id}" title="重命名">
          <svg width="12" height="12" viewBox="0 0 12 12" fill="none">
            <path d="M8.5 1.5l2 2-7 7H1.5v-2l7-7z" stroke="currentColor" stroke-width="1.2" stroke-linecap="round"/>
          </svg>
        </button>
        <button class="tree-action-btn" data-action="delete-folder" data-id="${folder.id}" title="删除">
          <svg width="12" height="12" viewBox="0 0 12 12" fill="none">
            <path d="M3 3l6 6M9 3l-6 6" stroke="currentColor" stroke-width="1.2" stroke-linecap="round"/>
          </svg>
        </button>
      </div>
      ` : ''}
    </div>
    <div class="tree-children ${isExpanded ? '' : 'collapsed'}" data-children="folder_${folder.id}"></div>
  `;
  
  const content = node.querySelector('.tree-node-content');
  const arrow = node.querySelector('.tree-arrow');
  const children = node.querySelector('.tree-children');
  
  // Load children if expanded
  if (isExpanded) {
    renderFolderChildren(folder.id, children);
  }
  
  content.addEventListener('click', (e) => {
    if (e.target.closest('.tree-action-btn')) return;
    
    if (treeState[`folder_${folder.id}`]) {
      treeState[`folder_${folder.id}`] = false;
      arrow.classList.remove('expanded');
      children.classList.add('collapsed');
    } else {
      treeState[`folder_${folder.id}`] = true;
      arrow.classList.add('expanded');
      children.classList.remove('collapsed');
      
      if (children.children.length === 0) {
        renderFolderChildren(folder.id, children);
      }
    }
  });
  
  node.querySelector('[data-action="add-subfolder"]')?.addEventListener('click', (e) => {
    e.stopPropagation();
    createNewFolder(folder.id);
  });
  
  node.querySelector('[data-action="rename-folder"]')?.addEventListener('click', (e) => {
    e.stopPropagation();
    renameFavorite('folder', folder.id);
  });
  
  node.querySelector('[data-action="delete-folder"]')?.addEventListener('click', (e) => {
    e.stopPropagation();
    deleteFavorite('folder', folder.id);
  });
  
  return node;
}

// Render folder children
function renderFolderChildren(folderId, container) {
  container.innerHTML = '';
  const childFolders = workspace.folders.filter(f => f.parentId === folderId);
  const childItems = workspace.items.filter(i => i.folderId === folderId);
  
  childFolders.forEach(f => {
    container.appendChild(createFolderNode(f));
  });
  childItems.forEach(item => {
    container.appendChild(createSqlItemNode(item));
  });
}

// Create SQL item node
function createSqlItemNode(item) {
  const node = document.createElement('div');
  node.className = 'tree-node';
  node.dataset.itemId = item.id;
  
  node.innerHTML = `
    <div class="tree-node-content" data-type="sql" data-id="${item.id}">
      <span class="tree-arrow hidden">
        <svg width="12" height="12" viewBox="0 0 12 12" fill="none">
          <path d="M4 2l4 4-4 4" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/>
        </svg>
      </span>
      <svg class="tree-icon sql-file" viewBox="0 0 24 24" fill="none">
        <path d="M14 2H6a2 2 0 00-2 2v16a2 2 0 002 2h12a2 2 0 002-2V8l-6-6z" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/>
        <path d="M14 2v6h6M8 13h8M8 17h8M8 9h2" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>
      </svg>
      <span class="tree-label sql">${item.name}</span>
      <div class="tree-actions">
        <button class="tree-action-btn" data-action="rename-sql" data-id="${item.id}" title="重命名">
          <svg width="12" height="12" viewBox="0 0 12 12" fill="none">
            <path d="M8.5 1.5l2 2-7 7H1.5v-2l7-7z" stroke="currentColor" stroke-width="1.2" stroke-linecap="round"/>
          </svg>
        </button>
        <button class="tree-action-btn" data-action="delete-sql" data-id="${item.id}" title="删除">
          <svg width="12" height="12" viewBox="0 0 12 12" fill="none">
            <path d="M3 3l6 6M9 3l-6 6" stroke="currentColor" stroke-width="1.2" stroke-linecap="round"/>
          </svg>
        </button>
      </div>
    </div>
  `;
  
  const content = node.querySelector('.tree-node-content');
  
  content.addEventListener('click', (e) => {
    if (e.target.closest('.tree-action-btn')) return;
    loadSqlToEditor(item.content, item.name, item.id);
  });
  
  node.querySelector('[data-action="rename-sql"]')?.addEventListener('click', (e) => {
    e.stopPropagation();
    renameFavorite('item', item.id);
  });
  
  node.querySelector('[data-action="delete-sql"]')?.addEventListener('click', (e) => {
    e.stopPropagation();
    deleteFavorite('item', item.id);
  });
  
  return node;
}

// Load SQL to editor
function loadSqlToEditor(sql, name, favoriteId) {
  if (!editor) return;
  
  // Check if this favorite is already open
  if (favoriteId) {
    const existingTab = tabs.find(t => t.favoriteId === favoriteId);
    if (existingTab) {
      switchTab(existingTab.id);
      editor.focus();
      return;
    }
  }
  
  // Create new tab with the favorite name
  const id = ++tabIdCounter;
  const tabName = name || 'SQL ' + id;
  const tab = { id, name: tabName, content: sql, favoriteId: favoriteId || null };
  tabs.push(tab);
  renderTabs();
  switchTab(id);
}

// Show custom input dialog
function showInputDialog(title, defaultValue = '') {
  return new Promise((resolve) => {
    const overlay = document.createElement('div');
    overlay.className = 'modal-overlay';
    overlay.style.display = 'flex';
    overlay.innerHTML = `
      <div class="modal" style="width: 360px;">
        <div class="modal-header">
          <h2>${title}</h2>
          <button class="btn-icon modal-close input-dialog-close">
            <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
              <path d="M4 4l8 8M12 4l-8 8" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>
            </svg>
          </button>
        </div>
        <div class="modal-body">
          <input type="text" id="input-dialog-value" class="input-dialog-input" value="${defaultValue}" autofocus>
        </div>
        <div class="modal-footer" style="justify-content: center; gap: 16px;">
          <button class="btn btn-primary input-dialog-ok">确定</button>
          <button class="btn btn-secondary input-dialog-cancel">取消</button>
        </div>
      </div>
    `;
    
    document.body.appendChild(overlay);
    
    const input = overlay.querySelector('#input-dialog-value');
    const okBtn = overlay.querySelector('.input-dialog-ok');
    const cancelBtn = overlay.querySelector('.input-dialog-cancel');
    const closeBtn = overlay.querySelector('.input-dialog-close');
    
    input.focus();
    input.select();
    
    const cleanup = () => overlay.remove();
    
    const confirm = () => {
      const value = input.value.trim();
      cleanup();
      resolve(value || null);
    };
    
    const cancel = () => {
      cleanup();
      resolve(null);
    };
    
    okBtn.addEventListener('click', confirm);
    cancelBtn.addEventListener('click', cancel);
    closeBtn.addEventListener('click', cancel);
    overlay.addEventListener('click', (e) => {
      if (e.target === overlay) cancel();
    });
    input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') confirm();
      if (e.key === 'Escape') cancel();
    });
  });
}

// Create new folder
async function createNewFolder(parentId = null) {
  const name = await showInputDialog('新建文件夹', '新建文件夹');
  if (!name) return;
  
  const folder = {
    id: 'folder_' + Date.now(),
    name: name,
    parentId: parentId,
    type: 'folder'
  };
  
  workspace.folders.push(folder);
  await saveWorkspace();
  renderWorkspaceTree();
}

// Save current SQL to workspace
async function saveCurrentSqlToWorkspace() {
  if (!editor) {
    alert('请先打开编辑器');
    return;
  }
  
  const sql = editor.getValue().trim();
  if (!sql) {
    alert('编辑器内容为空');
    return;
  }
  
  const result = await showSaveFileDialog('SQL ' + (workspace.items.length + 1));
  if (!result) return;
  
  // If custom directory is selected, save directly to that directory
  if (result.customDir) {
    const safeName = result.name.replace(/[<>:"/\\|?*]/g, '_');
    const filePath = result.customDir + '/' + safeName + '.sql';
    await window.dbAPI.saveFileDirectly(filePath, sql);
    alert('文件已保存到: ' + filePath);
    return;
  }
  
  const item = {
    id: 'sql_' + Date.now(),
    name: result.name,
    content: sql,
    folderId: result.folderId || null,
    type: 'sql',
    createdAt: new Date().toISOString()
  };
  
  workspace.items.push(item);
  await saveWorkspace();
  renderWorkspaceTree();
  
  // Switch to workspace tab
  switchSidebarTab('workspace');
}

// Show save file dialog (combined folder picker + name input)
function showSaveFileDialog(defaultName = '') {
  return new Promise((resolve) => {
    const overlay = document.createElement('div');
    overlay.className = 'modal-overlay';
    overlay.style.display = 'flex';
    
    // Build folder tree HTML
    function buildFolderTreeHtml(parentId = null, level = 0) {
      const folders = workspace.folders.filter(f => f.parentId === parentId);
      let html = '';
      folders.forEach(folder => {
        const indent = level * 16;
        html += `
          <div class="folder-picker-item" data-folder-id="${folder.id}" style="padding-left: ${indent + 12}px;">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" style="color: var(--ink-mute-2);">
              <path d="M3 7v10a2 2 0 002 2h14a2 2 0 002-2V9a2 2 0 00-2-2h-6l-2-2H5a2 2 0 00-2 2z" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/>
            </svg>
            <span>${folder.name}</span>
          </div>
        `;
        html += buildFolderTreeHtml(folder.id, level + 1);
      });
      return html;
    }
    
    const folderTreeHtml = buildFolderTreeHtml();
    
    overlay.innerHTML = `
      <div class="modal" style="width: 880px; max-width: 90vw;">
        <div class="modal-header">
          <h2>保存SQL文件</h2>
          <button class="btn-icon modal-close save-dialog-close">
            <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
              <path d="M4 4l8 8M12 4l-8 8" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>
            </svg>
          </button>
        </div>
        <div class="modal-body" style="padding: 0;">
          <div class="save-dialog-content">
            <div class="save-dialog-left">
              <div class="save-dialog-section-title">选择目录</div>
              <div class="folder-picker-list">
                <div class="folder-picker-item folder-picker-root" data-folder-id="" style="padding-left: 12px;">
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" style="color: var(--ink-mute-2);">
                    <ellipse cx="12" cy="6" rx="8" ry="3" stroke="currentColor" stroke-width="2"/>
                    <path d="M4 6v6c0 1.657 3.582 3 8 3s8-1.343 8-3V6" stroke="currentColor" stroke-width="2"/>
                    <path d="M4 12v6c0 1.657 3.582 3 8 3s8-1.343 8-3v-6" stroke="currentColor" stroke-width="2"/>
                  </svg>
                  <span>根目录</span>
                </div>
                ${folderTreeHtml}
              </div>
              <button class="btn btn-secondary btn-sm save-dialog-browse" style="margin: 8px;">
                <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
                  <path d="M1.5 3.5v7a1 1 0 001 1h9a1 1 0 001-1V5a1 1 0 00-1-1H7.5L5.5 2.5H2.5a1 1 0 00-1 1z" stroke="currentColor" stroke-width="1.2" stroke-linejoin="round"/>
                </svg>
                浏览其他目录...
              </button>
            </div>
            <div class="save-dialog-right">
              <div class="save-dialog-section-title">文件名称</div>
              <input type="text" id="save-dialog-name" class="save-dialog-input" value="${defaultName}" autofocus>
            </div>
          </div>
        </div>
        <div class="modal-footer" style="justify-content: center; gap: 16px;">
          <button class="btn btn-primary save-dialog-ok">保存</button>
          <button class="btn btn-secondary save-dialog-cancel">取消</button>
        </div>
      </div>
    `;
    
    document.body.appendChild(overlay);
    
    let selectedFolderId = null;
    let customDir = null;
    const items = overlay.querySelectorAll('.folder-picker-item');
    const okBtn = overlay.querySelector('.save-dialog-ok');
    const cancelBtn = overlay.querySelector('.save-dialog-cancel');
    const closeBtn = overlay.querySelector('.save-dialog-close');
    const nameInput = overlay.querySelector('#save-dialog-name');
    const browseBtn = overlay.querySelector('.save-dialog-browse');
    
    items.forEach(item => {
      item.addEventListener('click', () => {
        items.forEach(i => i.classList.remove('selected'));
        item.classList.add('selected');
        selectedFolderId = item.dataset.folderId;
        customDir = null;
      });
    });
    
    browseBtn.addEventListener('click', async () => {
      const result = await window.dbAPI.selectSaveDir();
      if (result.success) {
        customDir = result.dir;
        items.forEach(i => i.classList.remove('selected'));
        selectedFolderId = null;
      }
    });
    
    const cleanup = () => overlay.remove();
    
    const confirm = () => {
      const name = nameInput.value.trim();
      if (!name) {
        nameInput.focus();
        nameInput.style.borderColor = 'var(--accent-tomato)';
        return;
      }
      cleanup();
      resolve({ name, folderId: selectedFolderId, customDir });
    };
    
    const cancel = () => {
      cleanup();
      resolve(null);
    };
    
    okBtn.addEventListener('click', confirm);
    cancelBtn.addEventListener('click', cancel);
    closeBtn.addEventListener('click', cancel);
    overlay.addEventListener('click', (e) => {
      if (e.target === overlay) cancel();
    });
    nameInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') confirm();
      if (e.key === 'Escape') cancel();
    });
    
    // Auto-select root directory
    const rootItem = overlay.querySelector('.folder-picker-root');
    if (rootItem) {
      rootItem.classList.add('selected');
    }
  });
}

// Show custom confirm dialog
function showConfirmDialog(message) {
  return new Promise((resolve) => {
    const overlay = document.createElement('div');
    overlay.className = 'modal-overlay';
    overlay.style.display = 'flex';
    overlay.innerHTML = `
      <div class="modal" style="width: 360px;">
        <div class="modal-header">
          <h2>确认</h2>
          <button class="btn-icon modal-close confirm-dialog-close">
            <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
              <path d="M4 4l8 8M12 4l-8 8" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>
            </svg>
          </button>
        </div>
        <div class="modal-body">
          <p>${message}</p>
        </div>
        <div class="modal-footer" style="justify-content: center; gap: 16px;">
          <button class="btn btn-danger confirm-dialog-ok">删除</button>
          <button class="btn btn-secondary confirm-dialog-cancel">取消</button>
        </div>
      </div>
    `;
    
    document.body.appendChild(overlay);
    
    const okBtn = overlay.querySelector('.confirm-dialog-ok');
    const cancelBtn = overlay.querySelector('.confirm-dialog-cancel');
    const closeBtn = overlay.querySelector('.confirm-dialog-close');
    
    const cleanup = () => overlay.remove();
    
    okBtn.addEventListener('click', () => { cleanup(); resolve(true); });
    cancelBtn.addEventListener('click', () => { cleanup(); resolve(false); });
    closeBtn.addEventListener('click', () => { cleanup(); resolve(false); });
    overlay.addEventListener('click', (e) => {
      if (e.target === overlay) { cleanup(); resolve(false); }
    });
  });
}

// Rename favorite
async function renameFavorite(type, id) {
  let item;
  if (type === 'folder') {
    item = workspace.folders.find(f => f.id === id);
  } else {
    item = workspace.items.find(i => i.id === id);
  }
  
  if (!item) return;
  
  const result = await showSaveFileDialog(item.name);
  if (!result) return;
  
  const newName = result.name;
  const newFolderId = result.folderId || null;
  
  if (newName === item.name && newFolderId === item.folderId) return;
  
  // For SQL items, move the file
  if (type === 'item' && item.filePath) {
    const oldFolderPath = item.folderId ? getFolderPath(item.folderId) : '';
    const newFolderPath = newFolderId ? getFolderPath(newFolderId) : '';
    const safeName = newName.replace(/[<>:"/\\|?*]/g, '_');
    const newFilePath = newFolderPath ? `${newFolderPath}/${safeName}.sql` : `${safeName}.sql`;
    
    await window.dbAPI.moveSqlFile(item.filePath, newFilePath);
    item.filePath = newFilePath;
  }
  
  item.name = newName;
  item.folderId = newFolderId;
  await saveFavorites();
  renderFavoritesTree();
}

// Helper function to get folder path in frontend
function getFolderPath(folderId) {
  const parts = [];
  let currentId = folderId;
  
  while (currentId) {
    const folder = workspace.folders.find(f => f.id === currentId);
    if (folder) {
      parts.unshift(folder.name);
      currentId = folder.parentId;
    } else {
      break;
    }
  }
  
  return parts.join('/');
}

// Delete favorite
async function deleteFavorite(type, id) {
  const confirmed = await showConfirmDialog('确定要删除吗?');
  if (!confirmed) return;
  
  if (type === 'folder') {
    // Get folder path before deleting from memory
    const folder = workspace.folders.find(f => f.id === id);
    if (folder) {
      const folderPath = getFolderPath(id);
      window.dbAPI.deleteFolder(folderPath);
    }
    
    // Delete folder and all its children from memory
    const deleteFolderAndChildren = (folderId) => {
      workspace.folders.filter(f => f.parentId === folderId).forEach(f => deleteFolderAndChildren(f.id));
      workspace.folders = workspace.folders.filter(f => f.id !== folderId);
      workspace.items = workspace.items.filter(i => i.folderId !== folderId);
    };
    deleteFolderAndChildren(id);
  } else {
    // Delete SQL file
    const item = workspace.items.find(i => i.id === id);
    if (item && item.filePath) {
      window.dbAPI.deleteSqlFile(item.filePath);
    }
    workspace.items = workspace.items.filter(i => i.id !== id);
  }
  
  renderWorkspaceTree();
}

// Switch sidebar tab
function switchSidebarTab(tab) {
  if (!sidebarTabs || sidebarTabs.length === 0) return;
  sidebarTabs.forEach(t => t.classList.remove('active'));
  const activeTab = document.querySelector(`[data-tab="${tab}"]`);
  if (activeTab) activeTab.classList.add('active');
  
  if (connectionsPanel && workspacePanel) {
    if (tab === 'connections') {
      connectionsPanel.style.display = 'flex';
      workspacePanel.style.display = 'none';
    } else {
      connectionsPanel.style.display = 'none';
      workspacePanel.style.display = 'flex';
    }
  }
}

// Populate connection dropdown
function populateConnectionSelect() {
  selectConn.innerHTML = `<option value="">${window.i18n.t('selectConnection')}</option>`;
  configs.forEach(config => {
    const option = document.createElement('option');
    option.value = config.id;
    option.textContent = config.name || `${config.host}:${config.port}`;
    selectConn.appendChild(option);
  });
  selectConn.disabled = configs.length === 0;

  // Restore saved selection
  const savedId = localStorage.getItem('selectedConnectionId');
  const savedDb = localStorage.getItem('selectedDatabase');
  if (savedId && configs.find(c => c.id === savedId)) {
    selectConn.value = savedId;
    onConnectionChange(true, savedDb);
  }
}

// Handle connection selection change
async function onConnectionChange(silent, savedDb) {
  const connId = selectConn.value;
  localStorage.setItem('selectedConnectionId', connId);

  // Clear database dropdown
  selectDatabase.innerHTML = `<option value="">${window.i18n.t('selectDatabase')}</option>`;
  selectDatabase.disabled = true;

  if (!connId) return;

  const config = configs.find(c => c.id === connId);
  if (!config) return;

  // Show loading state
  selectConn.classList.add('loading');
  selectConn.disabled = true;
  selectDatabase.classList.add('loading');

  // Connect and load databases
  const result = await window.dbAPI.testConnection(config);

  selectConn.classList.remove('loading');
  selectConn.disabled = false;
  selectDatabase.classList.remove('loading');

  if (result.success) {
    connectedState[config.id] = true;
    currentConfig = config;

    const dbResult = await window.dbAPI.getDatabases(config);
    if (dbResult.success) {
      const databases = dbResult.data.filter(db => !['information_schema', 'performance_schema', 'mysql', 'sys'].includes(db));
      databases.forEach(db => {
        const option = document.createElement('option');
        option.value = db;
        option.textContent = db;
        selectDatabase.appendChild(option);
      });
      selectDatabase.disabled = databases.length === 0;

      // Restore saved database
      if (savedDb && databases.includes(savedDb)) {
        selectDatabase.value = savedDb;
      } else if (databases.length > 0) {
        selectDatabase.value = databases[0];
      }
      onDatabaseChange();
    }
    renderTree();
  } else {
    selectConn.value = '';
    localStorage.removeItem('selectedConnectionId');
    showConnectError(config, result.message);
  }
}

// Render tree
function renderTree() {
  treeContainer.innerHTML = '';
  configs.forEach(config => {
    const node = createConnectionNode(config);
    treeContainer.appendChild(node);
  });
}

// Create connection node
function createConnectionNode(config) {
  const node = document.createElement('div');
  node.className = 'tree-node';
  node.dataset.id = config.id;

  const isExpanded = treeState[`conn_${config.id}`] || false;
  const isConnected = connectedState[config.id] || false;

  node.innerHTML = `
    <div class="tree-node-content" data-type="connection" data-id="${config.id}">
      <span class="tree-action-btn toggle-connect ${isConnected ? 'connected' : ''}" data-action="toggle-connect" data-id="${config.id}" title="${isConnected ? '断开连接' : '连接'}">
        ${isConnected
          ? '<svg width="14" height="14" viewBox="0 0 14 14" fill="none"><path d="M10 2a5 5 0 0 0-9 2.5h2.5a2 2 0 0 1 3.5-.3l.5.3a2 2 0 0 1 .5 2.5" stroke="currentColor" stroke-width="1.3" stroke-linecap="round"/><path d="M4 12a5 5 0 0 0 9-2.5h-2.5a2 2 0 0 1-3.5.3l-.5-.3a2 2 0 0 1-.5-2.5" stroke="currentColor" stroke-width="1.3" stroke-linecap="round"/></svg>'
          : '<svg width="14" height="14" viewBox="0 0 14 14" fill="none"><path d="M10 2a5 5 0 0 0-9 2.5" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" opacity="0.4"/><path d="M4 12a5 5 0 0 0 9-2.5" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" opacity="0.4"/></svg>'
        }
      </span>
      <svg class="tree-icon connection ${!isConnected ? 'disconnected' : ''}" viewBox="0 0 24 24" fill="none">
        <ellipse cx="12" cy="6" rx="8" ry="3" stroke="currentColor" stroke-width="2"/>
        <path d="M4 6v6c0 1.657 3.582 3 8 3s8-1.343 8-3V6" stroke="currentColor" stroke-width="2"/>
        <path d="M4 12v6c0 1.657 3.582 3 8 3s8-1.343 8-3v-6" stroke="currentColor" stroke-width="2"/>
      </svg>
      <span class="tree-label connection">${config.name || config.host}</span>
      <div class="tree-actions">
        <button class="tree-action-btn" data-action="edit" data-id="${config.id}" title="编辑">
          <svg width="12" height="12" viewBox="0 0 12 12" fill="none">
            <path d="M8.5 1.5l2 2-7 7H1.5v-2l7-7z" stroke="currentColor" stroke-width="1.2" stroke-linecap="round"/>
          </svg>
        </button>
        <button class="tree-action-btn" data-action="refresh" data-id="${config.id}" title="刷新">
          <svg width="12" height="12" viewBox="0 0 12 12" fill="none">
            <path d="M10 6a4 4 0 11-6-3.5M4 2.5V1h2" stroke="currentColor" stroke-width="1.2" stroke-linecap="round"/>
          </svg>
        </button>
      </div>
    </div>
    <div class="tree-children ${isExpanded ? '' : 'collapsed'}" data-children="conn_${config.id}"></div>
  `;

  const content = node.querySelector('.tree-node-content');
  const children = node.querySelector('.tree-children');

  content.addEventListener('click', (e) => {
    if (e.target.closest('.tree-action-btn[data-action="edit"]') ||
        e.target.closest('.tree-action-btn[data-action="refresh"]')) return;

    if (e.target.closest('.tree-action-btn[data-action="toggle-connect"]')) {
      e.stopPropagation();
      toggleConnect(config, node);
      return;
    }

    if (e.target.closest('.tree-node-content[data-type="connection"]')) {
      if (!isConnected) return;
      toggleConnection(config, children, node.querySelector('.tree-icon'));
    }
  });

  node.querySelector('[data-action="edit"]')?.addEventListener('click', (e) => {
    e.stopPropagation();
    selectConnection(config);
    openModal(false);
  });

  node.querySelector('[data-action="refresh"]')?.addEventListener('click', (e) => {
    e.stopPropagation();
    refreshConnection(config, children, node.querySelector('.tree-icon'));
  });

  return node;
}

// Toggle connect/disconnect
async function toggleConnect(config, nodeEl) {
  const isConnected = connectedState[config.id];

  if (isConnected) {
    connectedState[config.id] = false;
    treeState[`conn_${config.id}`] = false;
    renderTree();
    if (currentConfig?.id === config.id) {
      selectConn.value = '';
      selectDatabase.innerHTML = `<option value="">${window.i18n.t('selectDatabase')}</option>`;
      selectDatabase.disabled = true;
      localStorage.removeItem('selectedConnectionId');
      localStorage.removeItem('selectedDatabase');
    }
    return;
  }

  // Show loading spinner
  const toggleBtn = nodeEl.querySelector('.toggle-connect');
  if (toggleBtn) {
    toggleBtn.classList.add('loading');
    toggleBtn.innerHTML = '<svg width="14" height="14" viewBox="0 0 14 14"><circle cx="7" cy="7" r="5" fill="none" stroke="currentColor" stroke-width="1.5" stroke-dasharray="20 12"><animateTransform attributeName="transform" type="rotate" from="0 7 7" to="360 7 7" dur="0.8s" repeatCount="indefinite"/></circle></svg>';
  }

  const result = await window.dbAPI.testConnection(config);

  if (result.success) {
    connectedState[config.id] = true;
    renderTree();
    // Update connection dropdown
    selectConn.value = config.id;
    localStorage.setItem('selectedConnectionId', config.id);
    // Load databases
    const dbResult = await window.dbAPI.getDatabases(config);
    if (dbResult.success) {
      const databases = dbResult.data.filter(db => !['information_schema', 'performance_schema', 'mysql', 'sys'].includes(db));
      selectDatabase.innerHTML = `<option value="">${window.i18n.t('selectDatabase')}</option>`;
      databases.forEach(db => {
        const option = document.createElement('option');
        option.value = db;
        option.textContent = db;
        selectDatabase.appendChild(option);
      });
      selectDatabase.disabled = databases.length === 0;
      if (databases.length > 0) {
        selectDatabase.value = databases[0];
        onDatabaseChange();
      }
    }
  } else {
    // Restore icon on failure
    if (toggleBtn) {
      toggleBtn.classList.remove('loading');
      toggleBtn.innerHTML = '<svg width="14" height="14" viewBox="0 0 14 14" fill="none"><path d="M10 2a5 5 0 0 0-9 2.5" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" opacity="0.4"/><path d="M4 12a5 5 0 0 0 9-2.5" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" opacity="0.4"/></svg>';
    }
    showConnectError(config, result.message);
  }
}

function showConnectError(config, message) {
  const existing = document.querySelector('.connect-error-toast');
  if (existing) existing.remove();

  const toast = document.createElement('div');
  toast.className = 'connect-error-toast';
  toast.innerHTML = `
    <span class="connect-error-icon">!</span>
    <span>${config.name}: ${message}</span>
  `;
  document.body.appendChild(toast);
  setTimeout(() => toast.classList.add('show'), 10);
  setTimeout(() => {
    toast.classList.remove('show');
    setTimeout(() => toast.remove(), 300);
  }, 3000);
}

// Toggle connection node
async function toggleConnection(config, childrenEl) {
  const stateKey = `conn_${config.id}`;

  if (treeState[stateKey]) {
    treeState[stateKey] = false;
    childrenEl.classList.add('collapsed');
    return;
  }

  currentConfig = config;
  treeState[stateKey] = true;
  childrenEl.classList.remove('collapsed');

  if (childrenEl.children.length === 0) {
    childrenEl.innerHTML = '<div class="tree-node-content loading"><span class="tree-label" style="color: var(--ink-faint)">Loading...</span></div>';
    const result = await window.dbAPI.getDatabases(config);
    childrenEl.innerHTML = '';

    if (result.success) {
      const databases = result.data.filter(db => !['information_schema', 'performance_schema', 'mysql', 'sys'].includes(db));
      databases.forEach(db => {
        const dbNode = createDatabaseNode(config, db);
        childrenEl.appendChild(dbNode);
      });
      updateDatabaseSelect(databases);
    } else {
      childrenEl.innerHTML = `<div class="tree-node-content"><span class="tree-label" style="color: var(--danger)">${result.error}</span></div>`;
      updateDatabaseSelect([]);
    }
  } else {
    const databases = [];
    childrenEl.querySelectorAll('[data-type="database"]').forEach(el => {
      databases.push(el.dataset.db);
    });
    updateDatabaseSelect(databases);
  }
}

// Update database select dropdown
function updateDatabaseSelect(databases) {
  selectDatabase.innerHTML = `<option value="">${window.i18n.t('selectDatabase')}</option>`;
  databases.forEach(db => {
    const option = document.createElement('option');
    option.value = db;
    option.textContent = db;
    selectDatabase.appendChild(option);
  });
  selectDatabase.disabled = databases.length === 0;
}

// Handle database selection change
async function onDatabaseChange() {
  const dbName = selectDatabase.value;
  currentConfig._selectedDb = dbName;
  localStorage.setItem('selectedDatabase', dbName);

  if (!dbName || !currentConfig) return;

  const config = { ...currentConfig };
  config.database = dbName;

  if (!schemaCache[dbName] || !schemaCache[dbName]._loaded) {
    // 使用 getDataDictionary 一次性获取所有数据（表、字段、注释）
    const dictResult = await window.dbAPI.getDataDictionary(config, dbName);
    
    if (dictResult.success && dictResult.data) {
      const dictionary = dictResult.data;
      const tableNames = Object.keys(dictionary);
      
      if (!schemaCache[dbName]) {
        schemaCache[dbName] = { tables: [], columns: {}, columnComments: {}, tableComments: {}, dictionary: {} };
      }
      
      // 构建兼容旧代码的数据结构
      schemaCache[dbName].tables = tableNames;
      schemaCache[dbName].dictionary = dictionary;
      schemaCache[dbName].tableComments = {};
      
      tableNames.forEach(tableName => {
        const tableInfo = dictionary[tableName];
        // 列名列表
        schemaCache[dbName].columns[tableName] = tableInfo.columns.map(c => c.n);
        // 表注释
        if (tableInfo.label) {
          schemaCache[dbName].tableComments[tableName] = tableInfo.label;
        }
        // 列注释
        schemaCache[dbName].columnComments[tableName] = {};
        tableInfo.columns.forEach(col => {
          if (col.c) {
            schemaCache[dbName].columnComments[tableName][col.n] = col.c;
          }
        });
      });
      
      schemaCache[dbName]._loaded = true;
      window._registerSQLLanguage();
    }
  }
}

// Refresh connection
async function refreshConnection(config, childrenEl) {
  treeState[`conn_${config.id}`] = false;
  childrenEl.innerHTML = '';
  toggleConnection(config, childrenEl);
}

// Create database node
function createDatabaseNode(config, dbName) {
  const node = document.createElement('div');
  node.className = 'tree-node';

  node.innerHTML = `
    <div class="tree-node-content" data-type="database" data-db="${dbName}">
      <span class="tree-arrow">
        <svg width="12" height="12" viewBox="0 0 12 12" fill="none">
          <path d="M4 2l4 4-4 4" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/>
        </svg>
      </span>
      <svg class="tree-icon database" viewBox="0 0 24 24" fill="none">
        <ellipse cx="12" cy="6" rx="8" ry="3" stroke="currentColor" stroke-width="2"/>
        <path d="M4 6v6c0 1.657 3.582 3 8 3s8-1.343 8-3V6" stroke="currentColor" stroke-width="2"/>
        <path d="M4 12v6c0 1.657 3.582 3 8 3s8-1.343 8-3v-6" stroke="currentColor" stroke-width="2"/>
      </svg>
      <span class="tree-label database">${dbName}</span>
    </div>
    <div class="tree-children collapsed" data-children="db_${dbName}"></div>
  `;

  const content = node.querySelector('.tree-node-content');
  const arrow = node.querySelector('.tree-arrow');
  const children = node.querySelector('.tree-children');

  content.addEventListener('click', () => {
    toggleDatabase(config, dbName, children, arrow);
  });

  return node;
}

// Toggle database node
async function toggleDatabase(config, dbName, childrenEl, arrowEl) {
  const stateKey = `db_${dbName}`;

  if (treeState[stateKey]) {
    treeState[stateKey] = false;
    arrowEl.classList.remove('expanded');
    childrenEl.classList.add('collapsed');
    return;
  }

  treeState[stateKey] = true;
  arrowEl.classList.add('expanded');
  childrenEl.classList.remove('collapsed');

  if (childrenEl.children.length === 0) {
    childrenEl.innerHTML = '<div class="tree-node-content loading"><span class="tree-label" style="color: var(--ink-faint)">Loading...</span></div>';
    
    // 使用 getDataDictionary 一次性获取所有数据
    const dictResult = await window.dbAPI.getDataDictionary(config, dbName);
    childrenEl.innerHTML = '';

    if (dictResult.success && dictResult.data) {
      const dictionary = dictResult.data;
      const tableNames = Object.keys(dictionary);
      
      if (!schemaCache[dbName]) {
        schemaCache[dbName] = { tables: [], columns: {}, columnComments: {}, tableComments: {}, dictionary: {} };
      }
      
      // 构建兼容旧代码的数据结构
      schemaCache[dbName].tables = tableNames;
      schemaCache[dbName].dictionary = dictionary;
      schemaCache[dbName].tableComments = {};
      
      tableNames.forEach(tableName => {
        const tableInfo = dictionary[tableName];
        schemaCache[dbName].columns[tableName] = tableInfo.columns.map(c => c.n);
        if (tableInfo.label) {
          schemaCache[dbName].tableComments[tableName] = tableInfo.label;
        }
        schemaCache[dbName].columnComments[tableName] = {};
        tableInfo.columns.forEach(col => {
          if (col.c) {
            schemaCache[dbName].columnComments[tableName][col.n] = col.c;
          }
        });
      });
      
      schemaCache[dbName]._loaded = true;
      window._registerSQLLanguage();

      tableNames.forEach(table => {
        const tableNode = createTableNode(config, dbName, table);
        childrenEl.appendChild(tableNode);
      });
    } else {
      childrenEl.innerHTML = `<div class="tree-node-content"><span class="tree-label" style="color: var(--danger)">${dictResult.error || '加载失败'}</span></div>`;
    }
  }
}

// Create table node
function createTableNode(config, dbName, tableName) {
  const node = document.createElement('div');
  node.className = 'tree-node';

  node.innerHTML = `
    <div class="tree-node-content" data-type="table" data-table="${tableName}">
      <span class="tree-arrow hidden">
        <svg width="12" height="12" viewBox="0 0 12 12" fill="none">
          <path d="M4 2l4 4-4 4" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/>
        </svg>
      </span>
      <svg class="tree-icon table" viewBox="0 0 24 24" fill="none">
        <rect x="3" y="3" width="18" height="18" rx="2" stroke="currentColor" stroke-width="2"/>
        <path d="M3 9h18M3 15h18M9 3v18M15 3v18" stroke="currentColor" stroke-width="2"/>
      </svg>
      <span class="tree-label table">${tableName}</span>
      <div class="tree-actions">
        <button class="tree-action-btn btn-view-structure" title="查看结构">
          <svg width="12" height="12" viewBox="0 0 12 12" fill="none">
            <path d="M6 2C3 2 1 6 1 6s2 4 5 4 5-4 5-4-2-4-5-4z" stroke="currentColor" stroke-width="1.2"/>
            <circle cx="6" cy="6" r="1.5" stroke="currentColor" stroke-width="1.2"/>
          </svg>
        </button>
      </div>
    </div>
  `;

  node.querySelector('.tree-node-content').addEventListener('click', (e) => {
    if (e.target.closest('.btn-view-structure')) return;
    selectDatabase.value = dbName;
    onDatabaseChange();
    editor.setValue(`SELECT * FROM ${tableName} t LIMIT 100;`);
    editor.getAction('editor.action.formatDocument')?.run();
  });

  node.querySelector('.btn-view-structure').addEventListener('click', async (e) => {
    e.stopPropagation();
    await showTableStructure(config, dbName, tableName);
  });

  return node;
}

// Show table structure
async function showTableStructure(config, dbName, tableName) {
  btnExecute.disabled = true;
  queryStatus.textContent = window.i18n.t('executing');
  resultContainer.innerHTML = '';

  const result = await window.dbAPI.getTableStructure(config, dbName, tableName);

  btnExecute.disabled = false;
  queryStatus.textContent = '';

  if (result.success) {
    if (!schemaCache[dbName]) schemaCache[dbName] = { tables: [], columns: {}, columnComments: {}, tableComments: {}, dictionary: {} };
    schemaCache[dbName].columns[tableName] = result.data.map(r => r.COLUMN_NAME);
    window._registerSQLLanguage();

    const data = result.data.map(row => ({
      '字段名': row.COLUMN_NAME,
      '类型': row.COLUMN_TYPE,
      '可空': row.IS_NULLABLE,
      '键': row.COLUMN_KEY,
      '默认值': row.COLUMN_DEFAULT,
      '额外': row.EXTRA,
      '注释': row.COLUMN_COMMENT
    }));

    queryResult = { data, fields: Object.keys(data[0] || {}), rowCount: data.length, elapsed: 0 };
    currentPage = 1;

    renderTable(data, Object.keys(data[0] || {}), data.length, 0, null);
    resultInfo.textContent = `${tableName} - ${data.length} ${window.i18n.t('rows')}`;
  } else {
    renderError(result);
    resultInfo.textContent = window.i18n.t('error');
  }
}

// Clear form
function clearForm() {
  currentConfig = null;
  formTitle.textContent = window.i18n.t('newConnection');
  inputs.name.value = '';
  inputs.host.value = 'localhost';
  inputs.port.value = 3306;
  inputs.user.value = 'root';
  inputs.password.value = '';
  inputs.database.value = '';
  btnDelete.style.display = 'none';
  hideStatus();
}

// Show status
function showStatus(message, type) {
  connectionStatus.textContent = message;
  connectionStatus.className = `connection-status show ${type}`;
}

// Hide status
function hideStatus() {
  connectionStatus.className = 'connection-status';
}

// Get current form config
function getFormConfig() {
  return {
    id: currentConfig?.id || Date.now().toString(),
    name: inputs.name.value || `${inputs.host.value}:${inputs.port.value}`,
    host: inputs.host.value || 'localhost',
    port: inputs.port.value || 3306,
    user: inputs.user.value || 'root',
    password: inputs.password.value,
    database: inputs.database.value
  };
}

// Select connection for editing
function selectConnection(config) {
  currentConfig = config;
  formTitle.textContent = window.i18n.t('editConnection');
  inputs.name.value = config.name || '';
  inputs.host.value = config.host || 'localhost';
  inputs.port.value = config.port || 3306;
  inputs.user.value = config.user || 'root';
  inputs.password.value = config.password || '';
  inputs.database.value = config.database || '';
  btnDelete.style.display = 'inline-flex';
}

// Test connection
async function testConnection() {
  const config = getFormConfig();
  btnTest.disabled = true;
  btnTest.textContent = window.i18n.t('executing');
  hideStatus();

  const result = await window.dbAPI.testConnection(config);

  btnTest.disabled = false;
  btnTest.textContent = window.i18n.t('testConnection');

  if (result.success) {
    showStatus(window.i18n.t('connectionSuccessful'), 'success');
  } else {
    showStatus(result.message, 'error');
  }
}

// Save connection
async function saveConnection() {
  const config = getFormConfig();
  const exists = configs.find(c => c.id === config.id);

  if (exists) {
    Object.assign(exists, config);
  } else {
    configs.push(config);
  }

  await window.dbAPI.saveConfig(configs);
  currentConfig = config;
  formTitle.textContent = window.i18n.t('editConnection');
  btnDelete.style.display = 'inline-flex';
  renderTree();
  showStatus(window.i18n.t('connectionSaved'), 'success');
  setTimeout(() => closeModal(), 500);
}

// Delete connection
async function deleteConnection() {
  if (!currentConfig) return;
  if (!confirm(window.i18n.t('deleteConfirm'))) return;
  configs = configs.filter(c => c.id !== currentConfig.id);
  await window.dbAPI.saveConfig(configs);
  delete treeState[`conn_${currentConfig.id}`];
  currentConfig = null;
  closeModal();
  renderTree();
}

// Execute query
async function executeQuery() {
  if (!editor || !currentConfig) {
    openModal(true);
    return;
  }

  let sql;
  const selection = editor.getSelection();
  if (selection && !selection.isEmpty()) {
    sql = editor.getModel().getValueInRange(selection).trim();
  } else {
    sql = editor.getValue().trim();
  }
  if (!sql) {
    return;
  }

  btnExecute.disabled = true;
  queryStatus.textContent = window.i18n.t('executing');

  const config = { ...currentConfig };
  if (selectDatabase.value) {
    config.database = selectDatabase.value;
  }

  const result = await window.dbAPI.executeQuery(config, sql);

  btnExecute.disabled = false;

  if (result.success) {
    if (result.data) {
      queryResult = result;
      currentPage = 1;

      let comments = null;
      if (showComments.checked && config.database) {
        const tableName = extractTableName(sql);
        if (tableName) {
          const commentResult = await window.dbAPI.getColumnComments(config, config.database, tableName);
          if (commentResult.success) {
            comments = commentResult.data;
            if (commentResult.columns) {
              if (!schemaCache[config.database]) schemaCache[config.database] = { tables: [], columns: {}, columnComments: {} };
              schemaCache[config.database].columns[tableName] = commentResult.columns;
              window._registerSQLLanguage();
            }
          }
        }
      }

      createResultTab(result, comments);
      queryStatus.textContent = '';
    } else {
      createResultTab(result, null);
      queryStatus.textContent = '';
    }
  } else {
    renderError(result);
    queryStatus.textContent = '';
    resultInfo.textContent = window.i18n.t('error');
  }
}

function createResultTab(result, comments) {
  const idx = resultTabs.length;
  const label = `结果 ${idx + 1}`;
  resultTabs.push({ result, comments, label });

  resultTabsEl.style.display = 'flex';
  renderResultTabs();
  switchToTab(idx);
}

function renderResultTabs() {
  resultTabsListEl.innerHTML = resultTabs.map((tab, i) => `
    <div class="result-tab ${i === activeTabIndex ? 'active' : ''}" data-index="${i}">
      <span>${tab.label}</span>
      <div class="result-tab-close" data-close="${i}">
        <svg width="10" height="10" viewBox="0 0 10 10" fill="none">
          <path d="M2.5 2.5l5 5M7.5 2.5l-5 5" stroke="currentColor" stroke-width="1.3" stroke-linecap="round"/>
        </svg>
      </div>
    </div>
  `).join('');
}

function switchToTab(idx) {
  if (idx < 0 || idx >= resultTabs.length) return;
  activeTabIndex = idx;
  const { result, comments } = resultTabs[idx];

  renderResultTabs();

  if (result.success) {
    if (result.data) {
      queryResult = result;
      currentPage = 1;
      renderTable(result.data, result.fields, result.rowCount, result.elapsed, comments);
      resultInfo.textContent = `${result.rowCount} ${window.i18n.t('rows')} (${result.elapsed}ms)`;
    } else {
      resultContainer.innerHTML = `
        <div class="empty-state">
          <p>${result.message || window.i18n.t('noResults')}</p>
          ${result.affectedRows ? `<p>${window.i18n.t('affectedRows')}: ${result.affectedRows}</p>` : ''}
        </div>
      `;
      resultInfo.textContent = `OK (${result.elapsed}ms)`;
    }
  } else {
    renderError(result);
    resultInfo.textContent = window.i18n.t('error');
  }
}

function closeResultTab(idx) {
  resultTabs.splice(idx, 1);
  if (resultTabs.length === 0) {
    activeTabIndex = -1;
    resultTabsEl.style.display = 'none';
    resultContainer.innerHTML = `
      <div class="empty-state">
        <svg width="48" height="48" viewBox="0 0 48 48" fill="none">
          <ellipse cx="24" cy="12" rx="16" ry="6" stroke="#dfdfdf" stroke-width="2"/>
          <path d="M8 12v12c0 3.314 7.163 6 16 6s16-2.686 16-6V12" stroke="#dfdfdf" stroke-width="2"/>
          <path d="M8 24v12c0 3.314 7.163 6 16 6s16-2.686 16-6V24" stroke="#dfdfdf" stroke-width="2"/>
        </svg>
        <p data-i18n="executeQueryHint">执行查询查看结果</p>
      </div>
    `;
    resultInfo.textContent = '';
    queryResult = null;
  } else {
    const newIdx = idx < activeTabIndex ? activeTabIndex - 1 : (idx === activeTabIndex ? Math.min(idx, resultTabs.length - 1) : activeTabIndex);
    switchToTab(newIdx);
  }
}

resultTabsListEl.addEventListener('click', (e) => {
  const closeBtn = e.target.closest('.result-tab-close');
  if (closeBtn) {
    e.stopPropagation();
    closeResultTab(parseInt(closeBtn.dataset.close));
    return;
  }
  const tab = e.target.closest('.result-tab');
  if (tab) {
    switchToTab(parseInt(tab.dataset.index));
  }
});

btnClearTabs.addEventListener('click', () => {
  resultTabs.length = 0;
  activeTabIndex = -1;
  resultTabsEl.style.display = 'none';
  resultContainer.innerHTML = `
    <div class="empty-state">
      <svg width="48" height="48" viewBox="0 0 48 48" fill="none">
        <ellipse cx="24" cy="12" rx="16" ry="6" stroke="#dfdfdf" stroke-width="2"/>
        <path d="M8 12v12c0 3.314 7.163 6 16 6s16-2.686 16-6V12" stroke="#dfdfdf" stroke-width="2"/>
        <path d="M8 24v12c0 3.314 7.163 6 16 6s16-2.686 16-6V24" stroke="#dfdfdf" stroke-width="2"/>
      </svg>
      <p data-i18n="executeQueryHint">执行查询查看结果</p>
    </div>
  `;
  resultInfo.textContent = '';
  queryResult = null;
});

// Extract table name from SQL (simple parser)
function extractTableName(sql) {
  const patterns = [
    /FROM\s+[`"]?(\w+)[`"]?/i,
    /INTO\s+[`"]?(\w+)[`"]?/i,
    /UPDATE\s+[`"]?(\w+)[`"]?/i,
    /JOIN\s+[`"]?(\w+)[`"]?/i
  ];

  for (const pattern of patterns) {
    const match = sql.match(pattern);
    if (match) {
      return match[1];
    }
  }
  return null;
}

// Render with current page
function renderCurrentPage() {
  if (!queryResult || !queryResult.data) return;

  let comments = null;
  if (showComments.checked && currentConfig) {
    const sql = editor.getValue().trim();
    const tableName = extractTableName(sql);
    const config = { ...currentConfig };
    if (selectDatabase.value) {
      config.database = selectDatabase.value;
    }
    if (tableName && config.database) {
      window.dbAPI.getColumnComments(config, config.database, tableName).then(commentResult => {
        if (commentResult.success) {
          comments = commentResult.data;
          if (commentResult.columns) {
            if (!schemaCache[config.database]) schemaCache[config.database] = { tables: [], columns: {}, columnComments: {} };
            schemaCache[config.database].columns[tableName] = commentResult.columns;
            window._registerSQLLanguage();
          }
        }
        renderTable(queryResult.data, queryResult.fields, queryResult.rowCount, queryResult.elapsed, comments);
      });
      return;
    }
  }
  renderTable(queryResult.data, queryResult.fields, queryResult.rowCount, queryResult.elapsed, comments);
}

// Freeze state
let frozenColumns = new Set();

// Render result table
function renderTable(data, fields, rowCount, elapsed, comments = null) {
  if (!data || data.length === 0) {
    resultContainer.innerHTML = `<div class="empty-state"><p>${window.i18n.t('noResults')}</p></div>`;
    pagination.style.display = 'none';
    return;
  }

  const columns = fields || Object.keys(data[0]);
  const pageSize = parseInt(pageSizeInput.value) || 20;
  const isPaginated = enablePagination.checked;
  const showComm = showComments.checked;
  const isFitWidth = fitColumnWidth.checked;
  const isFreeze = enableFreeze.checked;

  if (isPaginated && data.length > pageSize) {
    totalPages = Math.ceil(data.length / pageSize);
    currentPage = Math.min(currentPage, totalPages);
  } else {
    currentPage = 1;
    totalPages = 1;
  }

  const startIndex = (currentPage - 1) * pageSize;
  const endIndex = Math.min(startIndex + pageSize, data.length);
  const pageData = isPaginated ? data.slice(startIndex, endIndex) : data;

  // Calculate column widths for fit mode - just enough to fit header text
  let colWidths = {};
  if (isFitWidth) {
    columns.forEach(col => {
      let len = 0;
      for (const ch of col) {
        len += ch.charCodeAt(0) > 127 ? 14 : 8;
      }
      colWidths[col] = Math.max(len + 16, 50);
    });
  }

  let html = '<table class="result-table">';

  if (isFitWidth) {
    html = '<table class="result-table" style="table-layout:fixed;width:100%">';
  }

  if (isFreeze || isFitWidth) {
    html += '<colgroup>';
    html += '<col class="col-index-col">';
    columns.forEach(col => {
      const width = colWidths[col] ? colWidths[col] + 'px' : '';
      html += `<col style="${width ? 'width:' + width : ''}">`;
    });
    html += '</colgroup>';
  }

  html += '<thead>';

  html += '<tr class="field-row">';
  html += '<th class="col-index">#</th>';
  columns.forEach((col, idx) => {
    const width = colWidths[col] ? `style="width:${colWidths[col]}px"` : '';
    const frozen = frozenColumns.has(idx) ? 'frozen' : '';
    html += `<th data-col="${idx}" class="${frozen}" ${width}>`;
    html += `<div class="th-inner">`;
    if (isFreeze) {
      html += `<input type="checkbox" class="col-freeze-checkbox" data-col="${idx}" ${frozenColumns.has(idx) ? 'checked' : ''}>`;
    }
    html += `<span class="th-label">${col}</span><div class="col-resize-handle"></div>`;
    html += `</div></th>`;
  });
  html += '</tr>';

  if (showComm) {
    const hasComments = columns.some(col => comments && comments[col]);
    if (hasComments) {
      html += '<tr class="comment-row">';
      html += '<th class="col-index"></th>';
      columns.forEach(col => {
        const comment = comments && comments[col] ? comments[col] : '';
        html += `<th class="comment-cell"><div class="th-inner">${comment}</div></th>`;
      });
      html += '</tr>';
    }
  }

  html += '</thead><tbody>';

  pageData.forEach((row, idx) => {
    const rowNum = startIndex + idx + 1;
    html += `<tr class="${idx % 2 === 0 ? '' : 'alt'}">`;
    html += `<td class="col-index">${rowNum}</td>`;
    columns.forEach((col, colIdx) => {
      const val = row[col];
      const frozen = frozenColumns.has(colIdx) ? 'frozen' : '';
      if (val === null) {
        html += `<td class="null ${frozen}">NULL</td>`;
      } else if (typeof val === 'object') {
        html += `<td class="${frozen}">${JSON.stringify(val)}</td>`;
      } else {
        html += `<td class="${frozen}" title="${String(val)}">${val}</td>`;
      }
    });
    html += '</tr>';
  });

  html += '</tbody></table>';
  resultContainer.innerHTML = html;

  initColumnResize();
  initFreezeHandlers();

  resultContainer.querySelectorAll('.result-table tbody tr').forEach(tr => {
    tr.addEventListener('click', () => {
      const prev = resultContainer.querySelector('.result-table tbody tr.selected');
      if (prev && prev !== tr) prev.classList.remove('selected');
      tr.classList.toggle('selected');
    });
  });

  if (isPaginated && data.length > pageSize) {
    pagination.style.display = 'flex';
    pageInfo.textContent = `${currentPage} / ${totalPages}`;
    btnPrevPage.disabled = currentPage <= 1;
    btnNextPage.disabled = currentPage >= totalPages;
  } else {
    pagination.style.display = 'none';
  }
}

// Initialize freeze checkbox handlers
function initFreezeHandlers() {
  document.querySelectorAll('.col-freeze-checkbox').forEach(cb => {
    cb.addEventListener('change', (e) => {
      const colIdx = parseInt(e.target.dataset.col);
      if (e.target.checked) {
        frozenColumns.add(colIdx);
      } else {
        frozenColumns.delete(colIdx);
      }
      applyFreezeStyles();
    });
  });
}

// Apply freeze styles
function applyFreezeStyles() {
  const table = resultContainer.querySelector('.result-table');
  if (!table) return;

  table.querySelectorAll('th, td').forEach(cell => {
    cell.classList.remove('frozen');
    cell.style.left = '';
  });
  table.classList.remove('has-frozen');

  const ths = table.querySelectorAll('.field-row th');
  if (ths.length === 0) return;

  // # column (idx=0) always frozen at left:0
  const indexTh = ths[0];
  indexTh.classList.add('frozen');
  indexTh.style.left = '0px';
  table.querySelectorAll('tbody tr').forEach(tr => {
    const td = tr.children[0];
    if (td) {
      td.classList.add('frozen');
      td.style.left = '0px';
    }
  });

  if (frozenColumns.size === 0) {
    table.classList.add('has-frozen');
    return;
  }

  // Calculate left positions for user-frozen columns
  let leftPos = indexTh.offsetWidth;
  const columnLefts = {};

  for (let i = 1; i < ths.length; i++) {
    const th = ths[i];
    const colIdx = parseInt(th.dataset.col);
    if (!isNaN(colIdx) && frozenColumns.has(colIdx)) {
      columnLefts[colIdx] = leftPos;
    }
    leftPos += th.offsetWidth;
  }

  // Apply frozen styles to user-frozen columns
  for (let i = 1; i < ths.length; i++) {
    const th = ths[i];
    const colIdx = parseInt(th.dataset.col);
    if (isNaN(colIdx) || !frozenColumns.has(colIdx)) continue;

    th.classList.add('frozen');
    th.style.left = columnLefts[colIdx] + 'px';

    table.querySelectorAll('tbody tr').forEach(tr => {
      const td = tr.children[i];
      if (td) {
        td.classList.add('frozen');
        td.style.left = columnLefts[colIdx] + 'px';
      }
    });
  }

  table.classList.add('has-frozen');
}

// Initialize column resize
function initColumnResize() {
  const table = resultContainer.querySelector('.result-table');
  if (!table) return;

  const handles = table.querySelectorAll('.col-resize-handle');
  handles.forEach(handle => {
    handle.addEventListener('mousedown', (e) => {
      e.preventDefault();
      e.stopPropagation();

      const th = handle.closest('th');
      const startX = e.pageX;
      const startWidth = th.offsetWidth;
      const colIndex = th.dataset.col;

      const onMouseMove = (e) => {
        const diff = e.pageX - startX;
        const newWidth = Math.max(50, startWidth + diff);
        th.style.width = newWidth + 'px';
        th.style.minWidth = newWidth + 'px';
        th.style.maxWidth = newWidth + 'px';

        const cells = table.querySelectorAll(`td:nth-child(${parseInt(colIndex) + 2})`);
        cells.forEach(cell => {
          cell.style.width = newWidth + 'px';
          cell.style.minWidth = newWidth + 'px';
          cell.style.maxWidth = newWidth + 'px';
        });
      };

      const onMouseUp = () => {
        document.removeEventListener('mousemove', onMouseMove);
        document.removeEventListener('mouseup', onMouseUp);
        document.body.style.cursor = '';
        document.body.style.userSelect = '';
      };

      document.addEventListener('mousemove', onMouseMove);
      document.addEventListener('mouseup', onMouseUp);
      document.body.style.cursor = 'col-resize';
      document.body.style.userSelect = 'none';
    });
  });
}

// Render error
function renderError(result) {
  let html = '<div class="error-display">';
  html += '<div class="error-title">';
  html += '<svg width="16" height="16" viewBox="0 0 16 16" fill="none"><circle cx="8" cy="8" r="7" stroke="currentColor" stroke-width="1.5"/><path d="M8 4v5M8 11v1" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>';
  html += window.i18n.t('error');
  html += '</div>';
  html += `<div class="error-message">${result.error || result.message}</div>`;
  if (result.code) {
    html += `<div class="error-code">${window.i18n.t('code')}: ${result.code} | ${window.i18n.t('state')}: ${result.sqlState || '-'}</div>`;
  }
  html += '</div>';
  resultContainer.innerHTML = html;
}

// Language toggle
function toggleLanguage() {
  window.i18n.toggleLang();
  applyTranslations();
  renderTree();
}

// Resize handle
let isResizing = false;

resizeHandle.addEventListener('mousedown', (e) => {
  isResizing = true;
  document.body.style.cursor = 'ns-resize';
  document.body.style.userSelect = 'none';
});

document.addEventListener('mousemove', (e) => {
  if (!isResizing) return;
  
  const mainRect = document.querySelector('.main').getBoundingClientRect();
  const mouseY = e.clientY - mainRect.top;
  const mainHeight = mainRect.height;
  
  const minHeight = 150;
  const handleHeight = 6;
  const resultMinHeight = 100;
  
  let queryHeight = mouseY;
  queryHeight = Math.max(minHeight, queryHeight);
  queryHeight = Math.min(mainHeight - resultMinHeight - handleHeight, queryHeight);
  
  queryPanel.style.height = queryHeight + 'px';
  queryPanel.style.flex = 'none';
});

document.addEventListener('mouseup', () => {
  if (isResizing) {
    isResizing = false;
    document.body.style.cursor = '';
    document.body.style.userSelect = '';
  }
});

// Event listeners
btnNewConnection.addEventListener('click', () => openModal(true));
btnNewTab.addEventListener('click', () => createTab());
btnModalClose.addEventListener('click', closeModal);
modalOverlay.addEventListener('click', (e) => {
  if (e.target === modalOverlay) closeModal();
});
btnTest.addEventListener('click', testConnection);
btnSave.addEventListener('click', saveConnection);
btnDelete.addEventListener('click', deleteConnection);
btnExecute.addEventListener('click', executeQuery);
if (btnLang) btnLang.addEventListener('click', toggleLanguage);
btnFormat.addEventListener('click', formatSQL);
btnSplit.addEventListener('click', toggleSplitView);

// Snippet dropdown
btnSnippet.addEventListener('click', (e) => {
  e.stopPropagation();
  snippetDropdown.style.display = snippetDropdown.style.display === 'none' ? 'block' : 'none';
});

document.addEventListener('click', () => {
  snippetDropdown.style.display = 'none';
});

snippetDropdown.addEventListener('click', (e) => {
  const item = e.target.closest('.snippet-item');
  if (!item || !editor) return;
  const snippet = item.dataset.snippet.replace(/\\n/g, '\n');
  editor.executeEdits('snippet', [{
    range: editor.getSelection(),
    text: snippet,
    forceMoveMarkers: true
  }]);
  editor.focus();
  snippetDropdown.style.display = 'none';
});

// Theme toggle
function applyTheme(dark) {
  if (dark) {
    document.body.classList.add('dark');
    iconThemeLight.style.display = 'none';
    iconThemeDark.style.display = '';
    if (editor) monaco.editor.setTheme('vs-dark');
  } else {
    document.body.classList.remove('dark');
    iconThemeLight.style.display = '';
    iconThemeDark.style.display = 'none';
    if (editor) monaco.editor.setTheme('vs');
  }
  localStorage.setItem('sqlpilot-theme', dark ? 'dark' : 'light');
  
  // 更新搜索抽屉的主题
  const iframe = document.getElementById('search-dict-iframe');
  if (iframe && iframe.contentWindow) {
    iframe.contentWindow.postMessage({
      type: 'updateTheme',
      isDark: dark
    }, '*');
  }
}

const savedTheme = localStorage.getItem('sqlpilot-theme');
if (savedTheme === 'dark') applyTheme(true);

btnTheme.addEventListener('click', () => {
  const isDark = document.body.classList.contains('dark');
  applyTheme(!isDark);
});

// Panel minimize/maximize/restore functions
function minimizePanel() {
  isPanelMinimized = true;
  isPanelMaximized = false;
  savedQueryHeight = queryPanel.style.height || queryPanel.offsetHeight + 'px';
  const mainHeight = document.querySelector('.main').offsetHeight;
  queryPanel.style.height = (mainHeight - 40) + 'px';
  queryPanel.style.flex = 'none';
}

function maximizePanel() {
  isPanelMaximized = true;
  isPanelMinimized = false;
  savedQueryHeight = queryPanel.style.height || queryPanel.offsetHeight + 'px';
  queryPanel.style.height = '150px';
  queryPanel.style.flex = 'none';
}

function restorePanel() {
  isPanelMinimized = false;
  isPanelMaximized = false;
  const mainHeight = document.querySelector('.main').offsetHeight;
  queryPanel.style.height = (mainHeight * 0.6) + 'px';
  queryPanel.style.flex = 'none';
}

if (btnMaximize) {
  btnMaximize.addEventListener('click', maximizePanel);
}
if (btnMinimize) {
  btnMinimize.addEventListener('click', minimizePanel);
}
if (btnRestore) {
  btnRestore.addEventListener('click', restorePanel);
}

// Split view functions
function toggleSplitView() {
  if (isSplit) {
    closeSplitView();
  } else {
    openSplitView();
  }
}

function openSplitView() {
  if (!editor || isSplit) return;
  
  isSplit = true;
  splitContainer.classList.add('split-active');
  
  // Show secondary editor and resize handle
  editorSecondary.style.display = 'block';
  splitResize.style.display = 'block';
  
  // Toggle icons
  iconSplit.style.display = 'none';
  iconUnsolid.style.display = '';
  
  // Get current font size
  const fontSize = parseInt(localStorage.getItem('editorFontSize')) || 14;
  
  // Create second editor with same model
  secondEditor = monaco.editor.create(editorSecondary, {
    model: editor.getModel(),
    theme: localStorage.getItem('sqlpilot-theme') === 'dark' ? 'vs-dark' : 'vs',
    minimap: { enabled: false },
    fontSize: fontSize,
    fontFamily: '"JetBrains Mono", "Fira Code", ui-monospace, Menlo, Monaco, Consolas, monospace',
    fontLigatures: true,
    lineNumbers: 'on',
    scrollBeyondLastLine: false,
    wordWrap: 'on',
    automaticLayout: true,
    tabSize: 2,
    renderLineHighlight: 'line',
    padding: { top: 12, bottom: 12 },
    hover: {
      delay: 500
    },
    fixedOverflowWidgets: true
  });
  
  // Add same keyboard shortcut
  secondEditor.addCommand(monaco.KeyMod.CtrlCmd | monaco.KeyCode.Enter, () => executeQuery());
  
  // Update layout
  updateSplitLayout();
  
  // Focus primary editor
  editor.focus();
}

function closeSplitView() {
  if (!isSplit) return;
  
  isSplit = false;
  splitContainer.classList.remove('split-active');
  
  // Dispose second editor
  if (secondEditor) {
    secondEditor.dispose();
    secondEditor = null;
  }
  
  // Hide secondary editor and resize handle
  editorSecondary.style.display = 'none';
  splitResize.style.display = 'none';
  
  // Toggle icons
  iconSplit.style.display = '';
  iconUnsolid.style.display = 'none';
  
  // Reset primary editor width
  document.getElementById('editor').style.width = '';
  
  // Trigger layout update
  editor.layout();
  
  // Focus primary editor
  editor.focus();
}

function updateSplitLayout() {
  if (!isSplit) return;
  
  const containerWidth = splitContainer.offsetWidth;
  const resizeWidth = 6;
  const availableWidth = containerWidth - resizeWidth;
  const primaryWidth = Math.floor(availableWidth * splitPercentage / 100);
  const secondaryWidth = availableWidth - primaryWidth;
  
  document.getElementById('editor').style.width = primaryWidth + 'px';
  editorSecondary.style.width = secondaryWidth + 'px';
  
  // Trigger layout update
  editor.layout();
  if (secondEditor) {
    secondEditor.layout();
  }
}

// Split resize logic
let isResizingSplit = false;

splitResize.addEventListener('mousedown', (e) => {
  isResizingSplit = true;
  document.body.style.cursor = 'col-resize';
  document.body.style.userSelect = 'none';
  e.preventDefault();
});

document.addEventListener('mousemove', (e) => {
  if (!isResizingSplit) return;
  
  const containerRect = splitContainer.getBoundingClientRect();
  const mouseX = e.clientX - containerRect.left;
  const containerWidth = containerRect.width;
  
  // Calculate percentage (with min/max limits)
  let percentage = (mouseX / containerWidth) * 100;
  percentage = Math.max(20, Math.min(80, percentage));
  
  splitPercentage = percentage;
  updateSplitLayout();
});

document.addEventListener('mouseup', () => {
  if (isResizingSplit) {
    isResizingSplit = false;
    document.body.style.cursor = '';
    document.body.style.userSelect = '';
  }
});

// Handle window resize for split view
window.addEventListener('resize', () => {
  if (isSplit) {
    updateSplitLayout();
  }
});

// Font size control
function updateSuggestRowHeight(fontSize) {
  const rowHeight = Math.round(fontSize * 1.6);
  document.documentElement.style.setProperty('--suggest-row-height', rowHeight + 'px');
}

function changeFontSize(delta) {
  if (!editor) return;
  const current = editor.getOption(monaco.editor.EditorOption.fontSize);
  const next = Math.min(32, Math.max(10, current + delta));
  editor.updateOptions({ fontSize: next });
  if (secondEditor) {
    secondEditor.updateOptions({ fontSize: next });
  }
  localStorage.setItem('editorFontSize', next);
  updateSuggestRowHeight(next);
}

btnFontDecrease.addEventListener('click', () => changeFontSize(-1));
btnFontIncrease.addEventListener('click', () => changeFontSize(1));
selectDatabase.addEventListener('change', onDatabaseChange);
selectConn.addEventListener('change', () => onConnectionChange(false));

// Toggle sidebar
const sidebar = document.getElementById('sidebar');
const sidebarToggle = document.getElementById('sidebar-toggle');
const toggleIcon = sidebarToggle.querySelector('svg path');

sidebarToggle.addEventListener('click', () => {
  sidebar.classList.toggle('collapsed');
  sidebarToggle.classList.toggle('expanded');
  const isCollapsed = sidebar.classList.contains('collapsed');
  toggleIcon.setAttribute('d', isCollapsed ? 'M6 3l5 5-5 5' : 'M10 3L5 8l5 5');
});

// Pagination events
btnPrevPage.addEventListener('click', () => {
  if (currentPage > 1) {
    currentPage--;
    renderCurrentPage();
  }
});

btnNextPage.addEventListener('click', () => {
  if (currentPage < totalPages) {
    currentPage++;
    renderCurrentPage();
  }
});

enablePagination.addEventListener('change', () => {
  currentPage = 1;
  renderCurrentPage();
});

showComments.addEventListener('change', () => {
  renderCurrentPage();
});

fitColumnWidth.addEventListener('change', () => {
  renderCurrentPage();
});

enableFreeze.addEventListener('change', () => {
  if (!enableFreeze.checked) {
    frozenColumns.clear();
  }
  renderCurrentPage();
});

pageSizeInput.addEventListener('change', () => {
  currentPage = 1;
  renderCurrentPage();
});

// Format SQL
function formatSQL() {
  if (!editor) return;
  const sql = editor.getValue().trim();
  if (!sql) return;
  try {
    const formatted = window.sqlFormatter.format(sql, {
      language: 'mysql',
      tabWidth: 2,
      keywordCase: 'upper',
      linesBetweenQueries: 1
    });
    editor.setValue(formatted);
  } catch (e) {
    // ignore formatting errors
  }
}

// Check SQL syntax
function checkSyntax() {
  if (!editor) return;

  let sql;
  const selection = editor.getSelection();
  if (selection && !selection.isEmpty()) {
    sql = editor.getModel().getValueInRange(selection).trim();
  } else {
    sql = editor.getValue().trim();
  }
  if (!sql) {
    resultContainer.innerHTML = '<div class="empty-state"><p>没有可检查的 SQL</p></div>';
    return;
  }

  try {
    const parser = new NodeSQLParser.Parser();
    parser.astify(sql, { database: 'MySQL' });
    resultContainer.innerHTML = `
      <div class="syntax-result syntax-success">
        <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
          <circle cx="8" cy="8" r="7" stroke="#3ecf8e" stroke-width="1.5"/>
          <path d="M5 8l2 2 4-4" stroke="#3ecf8e" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>
        </svg>
        <span>语法检查通过，未发现错误</span>
      </div>`;
  } catch (e) {
    const msg = e.message || String(e);
    let line = '';
    const lineMatch = msg.match(/at line (\d+)/i);
    if (lineMatch) line = ` (第 ${lineMatch[1]} 行)`;
    resultContainer.innerHTML = `
      <div class="syntax-result syntax-error">
        <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
          <circle cx="8" cy="8" r="7" stroke="#ff2201" stroke-width="1.5"/>
          <path d="M8 4v5M8 11v1" stroke="#ff2201" stroke-width="1.5" stroke-linecap="round"/>
        </svg>
        <span>语法错误${line}：${msg}</span>
      </div>`;
  }
}

btnCheckSyntax.addEventListener('click', checkSyntax);

// Sidebar tab switching
if (sidebarTabs && sidebarTabs.length > 0) {
  sidebarTabs.forEach(tab => {
    tab.addEventListener('click', () => {
      switchSidebarTab(tab.dataset.tab);
    });
  });
}

// Workspace buttons
if (btnNewFolder) {
  btnNewFolder.addEventListener('click', () => {
    const selectedFolder = document.querySelector('.workspace-tree .tree-node-content.selected');
    const parentId = selectedFolder?.dataset?.type === 'folder' ? selectedFolder.dataset.id : null;
    createNewFolder(parentId);
  });
}

if (btnNewSqlFavorite) {
  btnNewSqlFavorite.addEventListener('click', saveCurrentSqlToWorkspace);
}

if (btnOpenWorkspaceDir) {
  btnOpenWorkspaceDir.addEventListener('click', () => {
    window.dbAPI.openFavoritesDir();
  });
}

// Expand/Collapse all workspace
const btnToggleExpand = document.getElementById('btn-toggle-expand');
const iconExpand = document.getElementById('icon-expand');
const iconCollapse = document.getElementById('icon-collapse');
let allExpanded = false;

function updateExpandIcon() {
  if (allExpanded) {
    iconExpand.style.display = 'none';
    iconCollapse.style.display = 'block';
  } else {
    iconExpand.style.display = 'block';
    iconCollapse.style.display = 'none';
  }
}

function toggleExpandAll() {
  allExpanded = !allExpanded;
  workspace.folders.forEach(folder => {
    treeState[`folder_${folder.id}`] = allExpanded;
  });
  updateExpandIcon();
  renderWorkspaceTree();
}

if (btnToggleExpand) {
  btnToggleExpand.addEventListener('click', toggleExpandAll);
}

// Refresh workspace
const btnRefreshWorkspace = document.getElementById('btn-refresh-workspace');

async function refreshWorkspace() {
  workspace = await window.dbAPI.loadFavorites();
  renderWorkspaceTree();
}

if (btnRefreshWorkspace) {
  btnRefreshWorkspace.addEventListener('click', refreshWorkspace);
}

// Settings workspace directory
const btnSettingsWorkspace = document.getElementById('btn-settings-workspace');

async function settingsWorkspace() {
  const result = await window.dbAPI.selectFavoritesDir();
  if (result.success) {
    workspace = await window.dbAPI.loadFavorites();
    renderWorkspaceTree();
  }
}

if (btnSettingsWorkspace) {
  btnSettingsWorkspace.addEventListener('click', settingsWorkspace);
}

// Search Dict Drawer
const btnSearchDict = document.getElementById('btn-search-dict');
const searchDictDrawer = document.getElementById('search-dict-drawer');
const searchDictMask = document.getElementById('search-dict-mask');
const btnCloseSearchDict = document.getElementById('btn-close-search-dict');

function openSearchDictDrawer() {
  const titleEl = document.getElementById('search-dict-title');
  const dbName = selectDatabase.value || '';
  const connName = selectConn.options[selectConn.selectedIndex]?.text || '';
  
  // 统计表和字段数量
  let tableCount = 0;
  let fieldCount = 0;
  if (dbName && schemaCache[dbName]) {
    tableCount = schemaCache[dbName].tables?.length || 0;
    if (schemaCache[dbName].columns) {
      Object.values(schemaCache[dbName].columns).forEach(cols => {
        fieldCount += cols.length;
      });
    }
  }
  
  if (titleEl) {
    let title = '数据字典搜索';
    
    // 添加连接和数据库信息
    if (connName && dbName) {
      title += ` — ${connName} / ${dbName}`;
    } else if (connName) {
      title += ` — ${connName}`;
    } else if (dbName) {
      title += ` — ${dbName}`;
    }
    
    // 添加统计信息
    if (tableCount > 0) {
      title += ` (${tableCount} 张表, ${fieldCount} 个字段)`;
    }
    
    titleEl.textContent = title;
  }
  
  // 发送当前数据库的数据字典给 search.html
  sendDictionaryToSearch(dbName);
  
  searchDictDrawer.classList.add('open');
  searchDictMask.classList.add('show');
}

// 发送数据字典给 search.html iframe
function sendDictionaryToSearch(dbName) {
  const iframe = document.getElementById('search-dict-iframe');
  if (!iframe || !iframe.contentWindow) return;
  
  // 获取当前数据库的数据字典
  let dictionary = {};
  if (dbName && schemaCache[dbName] && schemaCache[dbName].dictionary) {
    dictionary = schemaCache[dbName].dictionary;
  }
  
  // 发送数据
  iframe.contentWindow.postMessage({
    type: 'updateDictionary',
    dbName: dbName,
    dictionary: dictionary
  }, '*');
  
  // 发送当前主题
  const isDark = localStorage.getItem('sqlpilot-theme') === 'dark';
  iframe.contentWindow.postMessage({
    type: 'updateTheme',
    isDark: isDark
  }, '*');
}

function closeSearchDictDrawer() {
  searchDictDrawer.classList.remove('open');
  searchDictMask.classList.remove('show');
}

if (btnSearchDict) {
  btnSearchDict.addEventListener('click', openSearchDictDrawer);
}

if (btnCloseSearchDict) {
  btnCloseSearchDict.addEventListener('click', closeSearchDictDrawer);
}

if (searchDictMask) {
  searchDictMask.addEventListener('click', closeSearchDictDrawer);
}

document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && searchDictDrawer.classList.contains('open')) {
    closeSearchDictDrawer();
  }
});

// Initialize
applyTranslations();
initEditor();
loadConfigs();
