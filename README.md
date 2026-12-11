# 每日积累

![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-3.4-38bdf8?style=flat-square)
![EdgeOne Pages](https://img.shields.io/badge/EdgeOne_Pages-Deploy-0052D9?style=flat-square)
![License](https://img.shields.io/badge/License-MIT-yellow?style=flat-square)

一个面向小学生的中文语言学习网站，提供每日语言学习内容展示。

🔗 **在线访问**: [daily.468024.xyz](https://daily.468024.xyz)

## 项目简介

这是一个轻量级的静态教育网站,使用原生 HTML、CSS、JavaScript 构建,专注于为小学生提供每日中文学习材料,包括文学摘录、写作示例和语言练习。

### 主要特性

- 📚 **多年级支持** - 覆盖三年级至五年级各学期，每个年级提供独立入口页面
- 🔍 **实时搜索** - 带内容高亮的快速搜索功能，输入框配一键清除按钮
- 🌓 **主题切换** - 深色/浅色模式自动保存
- 📱 **响应式设计** - 完美适配各种设备屏幕
- 🖨️ **打印优化** - 专门优化的打印布局
- ⚡ **智能加载** - 入口页同步预加载本年级数据，立即渲染
- ✨ **文本高亮** - 支持重点内容标记
- 🔗 **社交分享优化** - 完整的 Open Graph 和 Twitter Card 元数据配置

## 技术架构

### 技术栈

| 分类 | 技术 | 说明 |
|------|------|------|
| 结构 | HTML5 | 语义化标签，SEO 优化 |
| 样式 | Tailwind CSS 3.4 | 实用优先的 CSS 框架 |
| 交互 | 原生 JavaScript | ES6+，无框架依赖 |
| 字体 | LXGW WenKai (霞鹜文楷) | 非阻塞异步加载 |
| 部署 | EdgeOne Pages | 自定义域名 daily.468024.xyz |

### 开发环境要求

- **Node.js**: 建议使用 22 LTS（构建及自动化测试，CI 使用 Node 22）
- **npm**: ≥9.0（包管理器）
- **浏览器**: 支持 ES6、CSS Grid、CSS 自定义属性

### TailwindCSS 构建

```bash
# 初次设置
npm install
npm run build

# 开发模式（监听文件变化，需两个终端）
npm run watch:css          # 终端1：Tailwind 监听模式
python -m http.server 8000 # 终端2：本地服务器（或 npx serve .）

# 生产构建（优化压缩）
npm run build       # = build:css + build:pages
npm run build:pages # 从模板重新生成五个入口 HTML（修改页面结构后运行并提交）
npm test            # 构建逻辑单元测试
npm run test:e2e    # 桌面/手机 Chromium 回归测试
npm run check:generated # 只读检查生成 CSS、入口 HTML 与源码是否同步
```

> **仅修改学习文字、日期或标题时，直接提交数据文件即可，无需运行数据校验或重新生成 HTML。** 首次开发先运行 `npm install`；修改模板、Tailwind 配置或样式类名后，运行 `npm run build` 并提交有变化的生成文件。
>
> ⚠️ **入口页由模板生成**：`index.html` / `3A.html` / `3B.html` / `4A.html` / `4B.html` 不要直接编辑，修改 `templates/page.template.html` 后运行 `npm run build:pages`。

### 项目结构

```
daily-notes/
├── grades.json             # 年级单一配置文件（驱动入口页、sitemap 与测试）
├── templates/
│   └── page.template.html  # 各年级入口页的唯一模板
├── scripts/
│   ├── build-pages.mjs     # 入口页与 sitemap 生成脚本（npm run build:pages）
│   └── check-generated.mjs # 生成文件一致性检查（npm run check:generated）
├── index.html              # 主入口（默认五年级上）——模板生成，勿直接编辑
├── 3A.html / 3B.html / 4A.html / 4B.html # 各年级独立入口——模板生成，勿直接编辑
├── admin.html              # 内容管理工具
├── ddd.html                # 独立的“的、地、得”专项学习与 A4 打印练习页（自包含）
├── 404.html                # 自定义 404 页面
├── sitemap.xml / robots.txt # SEO 站点地图（build:pages 生成）与爬虫规则
├── assets/
│   ├── common.js          # 核心 JavaScript
│   ├── common.css         # 样式和主题定义
│   ├── tailwind.source.css # TailwindCSS 源文件
│   ├── tailwind.min.css   # TailwindCSS 构建生成文件（纳入版本控制，构建后需提交）
│   ├── theme.js           # 主题切换逻辑
│   └── logo/              # 网站图标
├── data/
│   ├── 3Adata.js          # 三年级上学期数据
│   ├── 3Bdata.js          # 三年级下学期数据
│   ├── 4Adata.js          # 四年级上学期数据
│   ├── 4Bdata.js          # 四年级下学期数据
│   └── 5Adata.js          # 五年级上学期数据
└── README.md              # 项目说明文档
```

### 核心架构

**加载策略**
```
入口加载   → 同步预加载本页年级数据 → 立即渲染
打印视图   → beforeprint/afterprint 切换排序并保留当前搜索过滤与高亮
```

**性能优化**
- CSS 动画完成卡片交错入场，尊重 prefers-reduced-motion
- CSS 自定义属性实现高效主题切换
- TreeWalker API 实现精确文本高亮
- DocumentFragment 优化 DOM 操作
- 搜索防抖：300ms 延迟，中文输入法打拼音期间不触发
- 静态资源使用固定 URL，普通学习内容更新不触发入口 HTML 重建

## 快速开始

### 本地开发

```bash
# 1. 克隆项目
git clone https://github.com/byhooi/daily-notes.git
cd daily-notes

# 2. 安装依赖
npm install

# 3. 构建（Tailwind CSS + 入口页）
npm run build

# 4. 启动开发服务器
python -m http.server 8000
# 或
npx serve .
```

访问地址：
- 主页面: http://localhost:8000/index.html
- 管理工具: http://localhost:8000/admin.html
- 专项练习: http://localhost:8000/ddd.html

### 添加新内容

1. **打开管理工具** - 访问 `admin.html`
2. **填写内容**
   - 选择日期（YYYY-MM-DD 格式）
   - 输入标题（可选）
   - 输入内容（每行一项）
   - 使用 `##文本##` 标记需要高亮的内容
3. **生成代码** - 点击"生成内容"按钮
4. **复制并添加** - 将生成的代码添加到对应的数据文件
5. **提交更新**（仅修改学习内容、不改变样式类名）
   ```bash
   git add data/4Adata.js
   git commit -m "add 1015"
   git push origin main
   ```

如果增删了内容中的 Tailwind 类名，还需运行 `npm run build` 和 `npm run check:generated`，并提交有变化的生成 CSS；修改入口模板时也需提交重新生成的 HTML。

### 数据格式

```javascript
window.data4A = [
  {
    date: "2025-10-15",
    title: "诗词鉴赏",  // 可选字段
    content: "<ol class='list-decimal list-inside space-y-2'>" +
      "<li>春眠不觉晓，处处闻啼鸟。</li>" +
      "<li>夜来风雨声，花落知多少。</li>" +
    "</ol>"
  }
];
```

> ⚠️ 必须使用 `window.dataXX` 格式确保全局可访问性

## 功能说明

### 搜索功能
- **实时搜索**：即时搜索所有内容
- **智能高亮**：自动高亮匹配文本
- **一键清除**：输入框右侧清除按钮，输入非空时显示
- **防抖优化**：300ms 延迟减少 CPU 占用
- **精确匹配**：使用 TreeWalker API 不破坏 HTML 结构

### 主题切换
- **双主题支持**：浅色/深色模式
- **持久化存储**：自动保存到 localStorage
- **系统偏好**：自动检测跟随系统主题

### 卡片字数统计
- **位置**：每张卡片右下角，弱化显示的 `N 字`（12px、右对齐、等宽数字，与正文拉开 12px）
- **为什么不写「共」**：「共」是汇总多篇的语气，单张卡片上只有本篇，`118 字` 已是完整信息
- **口径**：只统计正文，与 Word「字数」一致——每个汉字算 1，连续的英文字母或数字算 1 个词（`LGP`、`500`、`3.14` 各算 1）；标点、空白和诗歌分隔符 `/` 不计
- **不参与交互**：不计入搜索文本、不被搜索高亮、复制内容不包含
- **打印隐藏**：`@media print` 中隐藏，不占版面

### 卡片序号与日期
- **格式**：每张卡片顶部为 `16 │ 2026年10月23日`——序号（12px 实心圆形徽章、深绿底白字，深色模式反转为浅绿底深字、等宽数字）+ 1.5px 居中圆润细竖线 + 日期（18px、深绿）
- **为什么不用 `16.`**：半角句点在中文语境里读作句号，序号又和日期同字号同粗细，日期行看着像一句被截断的话
- **任何宽度都保留序号**：≤480px 不再隐藏；序号是最省地方的规模信息，不需要页头再补一行总篇数
- **序号不参与搜索与复制**：`getDateText()` 取日期文本时剔除 `.date-no`，避免序号与年份粘成 `162026年`；序号带 `aria-hidden` 与 `user-select: none`，读屏和选区都跳过它
- **打印**：序号为浅绿底细边框深绿字，置于淡绿日期眉条内，与深绿日期、细竖线照常输出；即使浏览器关闭背景图形，边框与文字层级依然完整清晰

### 打印优化
- **智能排序**：打印时日期按最旧优先，只输出当前搜索命中的卡片；结束后恢复原排序、搜索和高亮。
- **彩色优先**：保留深绿日期、序号和红色重点词，深色主题打印时自动采用浅色配色，不再强制全黑；重点词同时加粗，主动选择黑白打印也能辨认。页面请求保留原色，但无法替用户切换系统或打印机的“彩色/黑白”选项。
- **A4 单栏**：纵向 A4、上下 12mm / 左右 14mm 页边距；刊头左标右韵并附带年级标签与渐变绿底线，卡片采用圆角细框配淡绿日期眉条、左侧绿条小标题与柔红底重点标注，正文 12pt / 1.7 倍行高，卡片间距 3.2mm。
- **完整分页优先**：打印时将屏幕端 grid/flex 改为普通文档流；整张卡片、段落和列表项均禁止内部分页，剩余空间不足时优先整条移到下一页，不为了填满纸张拆段。单条内容或单个段落本身超过一页可打印高度时，浏览器无法保证完整同页，需要缩小打印比例或精简内容。
- **预览支持**：支持浏览器打印预览；建议使用 A4、100% 比例并关闭浏览器附加的页眉页脚，分页以实际预览为准。

### 年级入口

各年级页面为互不相通的独立入口（无站内导航，`404.html` 保留各年级链接）：

| 代码 | 年级 | 入口页面 |
|------|------|----------|
| 3A | 三年级上 | `3A.html` |
| 3B | 三年级下 | `3B.html` |
| 4A | 四年级上 | `4A.html` |
| 4B | 四年级下 | `4B.html` |
| 5A | 五年级上 | `index.html`（默认） |

### 专项学习页

- **`ddd.html`**：“的、地、得”魔法通关秘籍，自包含 HTML/CSS（未接入主导航，也不参与 `build:pages` 或 Tailwind 构建）。
- **错题顺序**：错题表按年级逆序（五上 → 四下 → 四上 → 三下 → 三上）且同年级内按日期从新到旧排列；后续在对应年级分组顶部追加行并顺延序号即可。
- **A4 打印**：优化为规则卡片 + 错题表（前 2 页，跨页重复表头）、巩固练习题（第 3 页）和独立家长参考答案（第 4 页）。

## 部署说明

项目通过 **EdgeOne Pages**（项目名 `daily-notes`，国际版全球可用区不含中国大陆）部署，绑定 GitHub 仓库 `main` 分支自动发布，站点域名为 **`daily.468024.xyz`**（已停用 Cloudflare Pages、GitHub Pages 与旧域名）。

仅修改学习数据的文字、日期或标题且不改变样式类名时，直接提交并推送数据文件即可自动部署，无需运行数据校验或重新生成入口 HTML。修改模板、Tailwind 配置或扫描内容中的样式类名时，发布前运行 `npm run build` 和 `npm run check:generated`，提交有变化的生成文件。`assets/tailwind.min.css` 与生成的入口 HTML 继续纳入版本控制，供静态托管平台直接从根目录发布；不要重新加入 `.gitignore`。

本地脚本、样式和数据均使用固定 URL，不再附加内容哈希。根目录下 `edgeone.json` 为 `/assets/*` 配置 1 小时浏览器缓存、为 `/assets/logo/*` 配置 7 天缓存，HTML 入口与 `/data/*` 保持 `max-age=0` 确保每日积累更新立即可见；若部署完成后仍看到旧样式，可尝试强制刷新。

页面规范链接（canonical）、分享元数据和站点地图统一使用 `daily.468024.xyz`。

部署后检查：

- EdgeOne Pages 最近一次部署成功
- `https://daily.468024.xyz` 可正常访问，HTTPS 证书有效
- 各年级入口及 `assets/tailwind.min.css` 均可正常加载
- 浏览器访问页面资源时无 404 或 CSP 报错

访问：[daily.468024.xyz](https://daily.468024.xyz)

## 安全措施

### 内容安全策略 (CSP)
```
# 入口页（index.html / 3A.html / 3B.html / 4A.html / 4B.html）
script-src:  'self' 'sha256-...'（仅放行 head 内极简防闪白主题脚本哈希，无其它内联脚本，事件统一在 JS 中绑定）
style-src:   'self' 'unsafe-inline' cdn.jsdelivr.net
font-src:    'self' cdn.jsdelivr.net
img-src:     'self' data: https:
```

### XSS 防护
- 用户可见内容使用 `textContent`
- `admin.html` 中 `escapeHtml()` 转义生成内容
- 只有可信数据源的 HTML 使用 `innerHTML`

## 测试检查清单

### 自动化验证

```bash
npm ci
npx playwright install chromium # 首次安装浏览器测试依赖
npm test
npm run build
npm run check:generated
npm run test:e2e
```

`npm test` 覆盖构建规则。浏览器测试覆盖五个入口、主题存储异常、搜索清空/中文输入法竞态、打印事件前后的排序与搜索状态、复制列表、管理工具本地日期及手机视口。测试会屏蔽外部字体请求，因此不代替真实设备、实际输入法、字体网络状况与系统打印对话框验收。

`.github/workflows/check.yml` 只做生成一致性检查、构建和测试，不部署。CI 使用 `npm ci` 和已提交的 `package-lock.json`；生成 CSS 或入口 HTML 与源码不一致仍会失败，但不再检查资源内容哈希，也不再执行独立的数据格式校验。普通学习文本更新无需运行本地命令或重建入口；模板或样式类名变更仍需本地构建并提交有变化的生成文件。数据语法或内容错误仍可能导致页面异常或浏览器回归失败。

### 基础功能测试
- [ ] 主题切换：浅色/深色模式切换，状态持久化
- [ ] 年级入口：各年级页面（3A/3B/4A/4B/5A）直接访问加载正常
- [ ] 搜索功能：实时搜索和内容高亮工作正常
- [ ] 打印优化：打印预览日期排序正确
- [ ] 响应式设计：移动端布局正常

### 高级功能测试
- [ ] 数据缓存：重复渲染（如打印前后）避免重复加载
- [ ] 错误处理：网络错误显示友好提示
- [ ] 文本高亮：`##文本##` 正确转换为红色
- [ ] HTML 渲染：有序列表渲染正确

### 用户体验测试
- [ ] 平滑动画：卡片显示动画流畅
- [ ] 键盘导航：支持 `/`、`Ctrl+K`、`Esc` 与 Tab 导航
- [ ] 无障碍访问：ARIA 标签与地标正确

## 浏览器支持

| 浏览器 | 最低版本 | 状态 |
|--------|----------|------|
| Chrome/Edge | 90+ | ✅ 完整支持 |
| Firefox | 88+ | ✅ 完整支持 |
| Safari | 14+ | ✅ 完整支持 |
| 移动端 | iOS/Android | ✅ 完整支持 |
| IE 11 | - | ❌ 不支持 |

## 未来改进方向

- [ ] 升级 Tailwind CSS v4（基于 Rust 的 JIT，产物更小）
- [ ] 拆分 common.js 为模块化结构
- [ ] 考虑 TypeScript 迁移
- [x] 集成 E2E 测试（Playwright，桌面与手机 Chromium）

## 许可证

[MIT License](LICENSE)

## 贡献

欢迎提交 Issue 和 Pull Request！

---

**Made with ❤️ for young Chinese language learners**
