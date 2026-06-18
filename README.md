<div align="center">

# SQLPilot

**轻量、优雅、高效的 MySQL 数据库管理工具**

*为数据分析师和开发者打造的桌面端 SQL 工作台*

[![Electron](https://img.shields.io/badge/Electron-28-47848F?logo=electron&logoColor=white)](https://www.electronjs.org/)
[![MySQL](https://img.shields.io/badge/MySQL-8.0-4479A1?logo=mysql&logoColor=white)](https://www.mysql.com/)
[![License](https://img.shields.io/badge/License-MIT-green)](LICENSE)
[![Platform](https://img.shields.io/badge/Platform-Windows-0078D4?logo=windows&logoColor=white)]()

</div>

---

## 为什么选择 SQLPilot？

> 在数据驱动的时代，快速、流畅地访问数据库是每个分析师和开发者的基本需求。

SQLPilot 是一款**轻量级桌面 MySQL 客户端**，专为追求效率的你设计。告别臃肿的数据库管理工具，用最简洁的方式完成最核心的工作。

### 核心亮点

- **极简设计** — Supabase 风格的翠绿主题，清爽不刺眼
- **闪电启动** — 秒开即用，无需漫长等待
- **智能编辑器** — 基于 Monaco Editor（VS Code 同款），语法高亮 + 智能补全
- **分屏对比** — 同一份 SQL 左右对照，上下文一目了然
- **一键打包** — 生成独立 exe，无需安装即可运行

---

## 截图展示

<!-- 请在此处添加截图，建议尺寸 1280x800 -->

| 主界面 | 暗色模式 | 分屏编辑 |
|:---:|:---:|:---:|
| ![主界面](screenshots/light.png) | ![暗色模式](screenshots/dark.png) | ![分屏编辑](screenshots/split.png) |

---

## 功能特性

### 数据库管理
- 连接管理：新建 / 编辑 / 删除数据库连接，配置持久化保存
- 一键连接：快速测试连接状态，自动加载数据库列表
- 树形浏览：数据库 → 表结构，一目了然

### SQL 编辑器
- **Monaco Editor**：VS Code 同款编辑器，支持 MySQL 语法高亮
- **智能补全**：基于数据库 Schema 的表名、字段名自动补全
- **分屏编辑**：同一份 SQL 左右对照，长查询不再迷失
- **语法检查**：一键检测 SQL 语法错误
- **SQL 格式化**：自动美化 SQL 代码
- **代码片段**：内置常用 SQL 模板（CTE、窗口函数、JOIN 等）
- **多标签页**：同时编辑多个 SQL 文件

### 查询结果
- **分页浏览**：大数据集分页展示，支持自定义每页行数
- **列固定**：冻结关键列，水平滚动时始终可见
- **列宽调整**：拖拽调整列宽，适配不同数据长度
- **字段注释**：一键显示数据库字段注释
- **行选中**：点击高亮，方便定位数据

### 个性化
- **明暗主题**：一键切换亮色 / 暗色模式
- **中英双语**：支持中文 / English 界面切换
- **字体调节**：编辑器字体大小随心调

### 工作流
- **SQL 收藏**：将常用 SQL 保存到工作目录，支持多级文件夹管理
- **导出功能**：查询结果支持导出

---

## 快速开始

### 系统要求

- **操作系统**：Windows 10/11（64 位）
- **Node.js**：v18.0.0 或更高版本
- **MySQL**：8.0 或更高版本

### 方式一：直接下载（推荐）

1. 下载最新版本：[Releases 页面](../../releases)
2. 运行 `SQLPilot Setup x.x.x.exe`
3. 开始使用！

### 方式二：从源码构建

```bash
# 1. 克隆仓库
git clone https://github.com/your-username/SQLPilot.git
cd SQLPilot

# 2. 安装依赖
npm install

# 3. 启动开发模式
npm start
```

### 方式三：打包为 exe

```powershell
# 设置国内镜像（解决下载慢问题）
$env:ELECTRON_MIRROR="https://npmmirror.com/mirrors/electron/"
$env:ELECTRON_BUILDER_BINARIES_MIRROR="https://npmmirror.com/mirrors/electron-builder-binaries/"

# 执行打包
npm run build
```

打包完成后，安装包位于 `dist/SQLPilot Setup x.x.x.exe`。

> **提示**：首次打包需要下载 Electron 二进制文件（约 108MB），请确保网络畅通。

---

## 使用指南

### 创建数据库连接

1. 点击左侧「**新建连接**」按钮
2. 填写连接信息：
   - **名称**：自定义连接名称
   - **主机**：数据库服务器地址（如 `localhost`）
   - **端口**：MySQL 端口（默认 `3306`）
   - **用户**：数据库用户名
   - **密码**：数据库密码
   - **数据库**：可选，默认数据库
3. 点击「**测试连接**」验证配置
4. 点击「**保存**」完成创建

### 执行 SQL 查询

1. 在左侧连接列表中选择数据库
2. 在编辑器中输入 SQL 语句
3. 按 `Ctrl + Enter` 或点击「**执行**」按钮
4. 在下方查看查询结果

### 分屏编辑

1. 点击工具栏的「**分屏**」按钮
2. 左右两个编辑器显示同一份 SQL
3. 拖拽中间手柄调整比例
4. 两个编辑器独立滚动，方便对比

### 固定列

1. 点击工具栏的「**固定列**」复选框
2. 在列头勾选需要固定的列
3. 水平滚动时，固定列始终可见

---

## 技术栈

| 技术 | 用途 |
|------|------|
| [Electron](https://www.electronjs.org/) | 桌面应用框架 |
| [Monaco Editor](https://microsoft.github.io/monaco-editor/) | SQL 编辑器（VS Code 同款） |
| [mysql2](https://github.com/sidorares/node-mysql2) | MySQL 驱动 |
| [electron-builder](https://www.electron.build/) | 打包工具 |

---

## 项目结构

```
SQLPilot/
├── package.json          # 项目配置
├── main.js               # Electron 主进程
├── preload.js            # IPC 安全桥接
├── build.ps1             # 一键打包脚本
├── src/
│   ├── index.html        # 主页面
│   ├── styles.css        # 样式表
│   ├── app.js            # 前端逻辑
│   ├── i18n.js           # 国际化模块
│   └── lib/              # 第三方库
│       ├── sql-formatter.min.js
│       └── mysql.umd.js
└── data/
    └── connections.json  # 连接配置（运行时生成）
```

---

## 常见问题

### 启动时窗口未显示
检查任务栏，应用可能在后台运行。

### 连接 MySQL 失败
- 确认 MySQL 服务已启动
- 检查主机、端口、用户名、密码是否正确
- 确认 MySQL 用户有访问权限
- 检查防火墙是否阻止连接

### SQL 编辑器加载慢
首次启动需要从 CDN 加载 Monaco Editor，需联网。加载完成后会缓存。

### 打包时下载失败
使用国内镜像（见「打包为 exe」章节）。

---

## 贡献

欢迎提交 Issue 和 Pull Request！

1. Fork 本仓库
2. 创建功能分支：`git checkout -b feature/amazing-feature`
3. 提交更改：`git commit -m 'Add amazing feature'`
4. 推送分支：`git push origin feature/amazing-feature`
5. 提交 Pull Request

---

## 许可证

本项目采用 [MIT 许可证](LICENSE) 开源。

---

<div align="center">

**如果 SQLPilot 帮助到了你，请给个 Star 支持一下！感谢！**

Made with passion for data professionals

</div>
