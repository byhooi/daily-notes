// 当前数据和配置
let currentEntries = [];
let currentGrade = '5A';
const loadedData = new Map(); // 缓存已加载并排好序的数据数组
const cardOriginalHtml = new WeakMap(); // 在内存中保存卡片原始 HTML，避免 DOM attribute 膨胀
const highlightedCards = new WeakSet(); // 仅记录被搜索高亮改写过的卡片，减少无效 innerHTML 重建
let printEventListenersAdded = false; // 标记打印事件监听器是否已添加

// 按日期降序排序(最新在前),数据加载时只排一次,渲染时直接复用
function sortEntriesByDateDesc(data) {
    // 'YYYY-MM-DD' 的字典序即时间序,直接比较字符串,避免走 Date 的时区解析
    return data.sort((a, b) => b.date.localeCompare(a.date));
}

// 解析当前页面对应的年级代码：优先读取模板写入的 <html data-grade="...">，
// 缺失时回退扫描全局 window.dataXX 数组，新增年级无需同步修改此文件。
function detectCurrentGrade() {
    const declared = document.documentElement.dataset.grade;
    if (declared && Array.isArray(window[`data${declared}`])) {
        return declared;
    }
    for (const key of Object.keys(window)) {
        const match = key.match(/^data(\d+[AB])$/);
        if (match && Array.isArray(window[key])) {
            return match[1];
        }
    }
    return declared || '5A';
}

// 读取入口页同步预加载的年级数据。
// 各年级页互不相通,数据总是随页面预加载好,因此不需要动态加载与并发去重。
function loadGradeData(grade) {
    if (loadedData.has(grade)) {
        return loadedData.get(grade);
    }

    const dataVar = `data${grade}`;
    const data = window[dataVar];
    if (!Array.isArray(data)) {
        throw new Error(`数据加载失败: ${dataVar} 不存在或不是数组`);
    }

    sortEntriesByDateDesc(data);
    loadedData.set(grade, data);
    return data;
}

// 显示错误状态
function showErrorState(message) {
    const cardView = document.getElementById('cardView');
    const errorDiv = document.createElement('div');
    errorDiv.className = 'flex justify-center items-center py-12';
    const messageDiv = document.createElement('div');
    messageDiv.className = 'text-lg text-red-500';
    messageDiv.textContent = `加载失败: ${message}`; // 使用 textContent 防止 XSS
    errorDiv.appendChild(messageDiv);
    cardView.innerHTML = '';
    cardView.appendChild(errorDiv);
}

// 字数口径(与 Word 的"字数"一致):每个汉字算 1,连续的英文字母/数字算 1 个词;
// 标点、空白和诗歌分隔符 "/" 都不计
function countChars(text) {
    if (!text) return 0;
    const matches = text.match(/\p{Script=Han}|[A-Za-z0-9]+(?:['’.][A-Za-z0-9]+)*/gu);
    return matches ? matches.length : 0;
}

// 卡片上的日期文本,不含开头的序号与竖线。
// 序号只是屏幕上的定位信息:留在 textContent 里会和年份粘成 "162026年",
// 既污染搜索结果(搜 "16" 命中全部卡片),复制时也会带出一串无意义数字。
function getDateText(card) {
    const label = card.querySelector('.date-label');
    if (!label) return '';
    const clone = label.cloneNode(true);
    clone.querySelectorAll('.date-no, .date-divider').forEach(node => node.remove());
    return clone.textContent.replace(/\s+/g, ' ').trim();
}

// 统一的创建卡片函数
function createCards(withAnimation = true) {
    const cardView = document.getElementById('cardView');

    if (!currentEntries || currentEntries.length === 0) {
        cardView.innerHTML = '<div class="flex justify-center items-center py-12"><div class="text-lg text-gray-500 dark:text-gray-400">暂无数据</div></div>';
        return;
    }

    const isPrinting = document.body.classList.contains('is-printing');

    cardView.innerHTML = '';

    // currentEntries 已在数据加载时按日期降序排好,打印时反转为最旧优先
    const sortedEntries = isPrinting ? [...currentEntries].reverse() : currentEntries;

    const fragment = document.createDocumentFragment();

    sortedEntries.forEach((entry, index) => {
        const card = document.createElement('div');
        card.className = 'card rounded-lg p-6';
        if (withAnimation) {
            // 入场交错由 CSS 动画读取 --animation-delay 完成,JS 不再逐张 setTimeout
            card.classList.add('fade-in');
            card.style.setProperty('--animation-delay', `${Math.min(index * 50, 500)}ms`);
        }
        card.setAttribute('data-date', entry.date);

        // 纯日期字符串按 UTC 午夜解析,负时区(如北美)会显示成前一天,补时间部分改为按本地午夜解析
        const dateObj = new Date(`${entry.date}T00:00:00`);
        const formattedDate = dateObj.toLocaleDateString('zh-CN', {
            year: 'numeric',
            month: 'numeric',
            day: 'numeric',
        }).replace(/(\d+)[\/\-](\d+)[\/\-](\d+)/, '$1年$2月$3日');

        const entryNumber = isPrinting ? index + 1 : sortedEntries.length - index;

        const cardInner = document.createElement('div');
        cardInner.className = 'relative h-full flex flex-col';

        const dateContainer = document.createElement('div');
        dateContainer.className = 'card-date-bar mb-3 pr-10';
        const dateLabel = document.createElement('span');
        dateLabel.className = 'date-label text-lg';
        const numberSpan = document.createElement('span');
        numberSpan.className = 'date-no';
        numberSpan.textContent = entryNumber;
        // 序号是屏幕上的定位辅助,读屏与复制都不该带上它
        numberSpan.setAttribute('aria-hidden', 'true');
        // 序号后不用半角句点:中文语境里它读成句号,像一句被截断的话;细竖线只做分隔,不参与朗读
        const divider = document.createElement('span');
        divider.className = 'date-divider';
        divider.setAttribute('aria-hidden', 'true');
        dateLabel.appendChild(numberSpan);
        dateLabel.appendChild(divider);
        dateLabel.appendChild(document.createTextNode(formattedDate));
        dateContainer.appendChild(dateLabel);
        cardInner.appendChild(dateContainer);

        const copyBtn = document.createElement('button');
        copyBtn.type = 'button';
        copyBtn.className = 'copy-btn';
        copyBtn.title = '复制内容';
        copyBtn.setAttribute('aria-label', '复制卡片内容');
        copyBtn.innerHTML = `
            <svg class="copy-icon" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
                <rect x="9" y="9" width="13" height="13" rx="2" ry="2"></rect>
                <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"></path>
            </svg>
            <span class="copy-tooltip">已复制</span>
        `;
        cardInner.appendChild(copyBtn);

        if (entry.title) {
            const titleElem = document.createElement('h3');
            titleElem.className = 'text-lg font-bold mb-2 dark-title';
            titleElem.textContent = entry.title;
            cardInner.appendChild(titleElem);
        }

        const contentDiv = document.createElement('div');
        contentDiv.className = 'prose text-lg flex-grow';
        contentDiv.innerHTML = entry.content;
        cardInner.appendChild(contentDiv);

        // 字数统计:只统计正文,口径见 countChars()
        // 元素始终渲染,打印时由 common.css 的 @media print 隐藏,不占用版面
        // 不带「共」字:它是汇总多篇的语气,单张卡片上只有本篇,「118 字」已是完整信息
        const wordCount = countChars(contentDiv.textContent);
        if (wordCount > 0) {
            const metaDiv = document.createElement('div');
            metaDiv.className = 'card-meta';
            metaDiv.textContent = `${wordCount} 字`;
            cardInner.appendChild(metaDiv);
            card.classList.add('card-has-meta');
        }

        card.appendChild(cardInner);
        fragment.appendChild(card);
    });

    cardView.appendChild(fragment);

    cardView.querySelectorAll('.card').forEach(card => {
        if (!cardOriginalHtml.has(card)) {
            cardOriginalHtml.set(card, card.innerHTML);
            const contentNode = card.querySelector('.prose');
            const titleNode = card.querySelector('.dark-title');
            const searchableText = [
                getDateText(card),
                titleNode ? titleNode.textContent : '',
                contentNode ? contentNode.textContent : ''
            ].map(part => part.replace(/\s+/g, '')).join('\n').toLowerCase();
            // 搜索比较时忽略空白:内容里"500 公斤"按排版规范加了空格,
            // 用户搜"500公斤"或"500 公斤"都应当命中;字段间保留换行避免跨字段粘连
            card.dataset.originalText = searchableText;
        }
    });
}

// 打印事件处理函数 - 使用命名函数以便管理
// 重建卡片后立即重新应用搜索:打印只输出当前搜出的卡片,打印结束后过滤与高亮也不丢失
function updatePrintPageFooter() {
    const label = document.documentElement.dataset.gradeLabel;
    if (!label) return;
    const escaped = label.replace(/\\/g, '\\\\').replace(/"/g, '\\"').replace(/[\r\n]/g, ' ');
    let styleEl = document.getElementById('printPageMetaStyle');
    if (!styleEl) {
        styleEl = document.createElement('style');
        styleEl.id = 'printPageMetaStyle';
        document.head.appendChild(styleEl);
    }
    styleEl.textContent = `@page { @bottom-left { content: "每日积累 · ${escaped}"; } }`;
}

function updatePrintFilterLabel(active) {
    const subtitle = document.querySelector('header p');
    if (!subtitle) return;
    if (!active || !currentSearch) {
        delete subtitle.dataset.printFilter;
        return;
    }
    const visibleCount = Array.from(document.querySelectorAll('#cardView .card'))
        .filter(card => card.style.display !== 'none').length;
    subtitle.dataset.printFilter = `筛选打印 · 共 ${visibleCount} 篇`;
}

function handleBeforePrint() {
    document.body.classList.add('is-printing');
    createCards(false); // 打印排序:最旧在前,不做入场动画
    updateCardVisibility();
    updatePrintFilterLabel(true);
}

function handleAfterPrint() {
    document.body.classList.remove('is-printing');
    updatePrintFilterLabel(false);
    createCards(false); // 恢复正常排序
    updateCardVisibility();
}

// 初始化打印事件监听器(仅一次)
function initPrintEventListeners() {
    if (printEventListenersAdded) return;

    window.addEventListener('beforeprint', handleBeforePrint);
    window.addEventListener('afterprint', handleAfterPrint);
    printEventListenersAdded = true;
}

// 搜索功能
let currentSearch = '';
let searchTimeout = null;

function escapeRegExp(str) {
    return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function highlightCardContent(card, searchTerm) {
    if (!searchTerm) return;

    // 与 updateCardVisibility() 的过滤规则保持一致:
    // 忽略空白构造正则(字符间允许 \s*),内容里的"500 公斤"才能被"500公斤"命中并高亮
    const compactSearch = searchTerm.toLowerCase().replace(/\s+/g, '');
    if (!compactSearch) return;

    const pattern = Array.from(compactSearch).map(escapeRegExp).join('\\s*');
    const regex = new RegExp(pattern, 'gi');
    const showText = window.NodeFilter ? NodeFilter.SHOW_TEXT : 4;
    const walker = document.createTreeWalker(card, showText, {
        acceptNode: function(node) {
            // 复制按钮的提示文字、字数统计与卡片序号不参与高亮(序号不在搜索文本里)
            if (node.parentElement && node.parentElement.closest('.copy-btn, .card-meta, .date-no')) {
                return NodeFilter.FILTER_REJECT;
            }
            return NodeFilter.FILTER_ACCEPT;
        }
    });
    const textNodes = [];

    while (walker.nextNode()) {
        textNodes.push(walker.currentNode);
    }

    textNodes.forEach(node => {
        if (node.parentElement && node.parentElement.closest('.copy-btn, .card-meta, .date-no')) {
            return;
        }

        const text = node.textContent;
        regex.lastIndex = 0;
        if (!regex.test(text)) {
            return;
        }

        regex.lastIndex = 0;
        const fragment = document.createDocumentFragment();
        let lastIndex = 0;
        let match;

        while ((match = regex.exec(text)) !== null) {
            const matchStart = match.index;
            const matchText = match[0];
            if (!matchText) break;

            if (matchStart > lastIndex) {
                fragment.appendChild(document.createTextNode(text.slice(lastIndex, matchStart)));
            }

            const highlightSpan = document.createElement('span');
            highlightSpan.className = 'search-highlight';
            highlightSpan.textContent = matchText;
            fragment.appendChild(highlightSpan);

            lastIndex = matchStart + matchText.length;
        }

        if (lastIndex < text.length) {
            fragment.appendChild(document.createTextNode(text.slice(lastIndex)));
        }

        node.parentNode.replaceChild(fragment, node);
    });
}

function updateCardVisibility() {
    let visibleCount = 0;
    const compactSearch = currentSearch.replace(/\s+/g, '');

    document.querySelectorAll('.card').forEach(card => {
        const searchTerm = currentSearch;
        const originalHtml = cardOriginalHtml.get(card);

        if (!searchTerm) {
            if (highlightedCards.has(card) && originalHtml !== undefined) {
                card.innerHTML = originalHtml;
                highlightedCards.delete(card);
            }
            card.style.display = '';
            visibleCount++;
            return;
        }

        const matches = card.dataset.originalText.includes(compactSearch);

        if (!matches) {
            card.style.display = 'none';
            return;
        }

        card.style.display = '';
        if (highlightedCards.has(card) && originalHtml !== undefined) {
            card.innerHTML = originalHtml;
            highlightedCards.delete(card);
        }
        highlightCardContent(card, searchTerm);
        highlightedCards.add(card);
        visibleCount++;
    });

    updateSearchMeta(visibleCount);
    updateNoResultsMessage(visibleCount > 0);
}

// 搜索命中数。不搜索时留空,元素本身保留 min-height 占位,出现时不会把卡片顶下去;
// 命中 0 篇时也留空——中间已有「没有找到相关内容」的大提示,这里不重复
function updateSearchMeta(count) {
    const meta = document.getElementById('searchMeta');
    if (!meta) return;
    meta.textContent = currentSearch && count > 0 ? `命中 ${count} 篇` : '';
}

// 搜索无匹配时显示提示,避免页面一片空白
function updateNoResultsMessage(hasVisibleCards) {
    const existing = document.getElementById('noResultsMessage');

    if (hasVisibleCards || !currentSearch) {
        if (existing) existing.remove();
        return;
    }

    if (existing) return;

    const message = document.createElement('div');
    message.id = 'noResultsMessage';
    message.className = 'flex justify-center items-center py-12';
    const text = document.createElement('div');
    text.className = 'text-lg text-gray-500 dark:text-gray-400';
    text.textContent = '没有找到相关内容，换个关键词试试吧';
    message.appendChild(text);
    document.getElementById('cardView').appendChild(message);
}

// 初始化页面
function initPage() {
    try {
        initTheme();
    } catch (error) {
        console.warn('主题初始化失败，继续加载正文:', error);
    }

    try {
        currentGrade = detectCurrentGrade();
        updatePrintPageFooter();

        currentEntries = loadGradeData(currentGrade);
        createCards(true);
    } catch (error) {
        console.error('初始化失败:', error);
        showErrorState(`初始化失败: ${error.message}`);
    }
}

// 将预加载的字体样式表切换为生效状态(替代内联 onload 处理器,配合收紧后的 CSP)
document.querySelectorAll('link[rel="preload"][as="style"]').forEach(link => {
    link.rel = 'stylesheet';
});

// 页面加载完成后初始化
document.addEventListener('DOMContentLoaded', function () {
    initPage();

    // CSP 已移除 'unsafe-inline',所有事件统一在此绑定
    const themeToggle = document.querySelector('.theme-toggle');
    if (themeToggle) {
        themeToggle.addEventListener('click', toggleTheme);
    }

    const backToTopButton = document.getElementById('backToTop');
    if (backToTopButton) {
        backToTopButton.addEventListener('click', scrollToTop);
    }

    // 初始化打印事件监听器
    initPrintEventListeners();

    // 搜索功能 - 添加防抖优化及一键清除
    const searchInput = document.getElementById('searchInput');
    const clearSearchBtn = document.getElementById('clearSearchBtn');
    
    if (searchInput) {
        let isComposing = false; // 中文输入法组合(打拼音)期间不触发搜索,避免卡片闪烁

        const scheduleSearch = value => {
            clearTimeout(searchTimeout);
            searchTimeout = setTimeout(() => {
                searchTimeout = null;
                if (isComposing || value !== searchInput.value) return;
                const nextSearch = value.trim().toLowerCase();
                if (nextSearch === currentSearch) return;
                currentSearch = nextSearch;
                updateCardVisibility();
            }, 300); // 300ms 防抖延迟
        };

        searchInput.addEventListener('compositionstart', () => {
            isComposing = true;
            clearTimeout(searchTimeout);
            searchTimeout = null;
        });

        // 各浏览器 compositionend 与 input 的先后顺序不一致,两处都调度一次,防抖会合并
        searchInput.addEventListener('compositionend', e => {
            isComposing = false;
            scheduleSearch(e.target.value);
        });

        searchInput.addEventListener('input', e => {
            if (clearSearchBtn) {
                if (e.target.value.length > 0) {
                    clearSearchBtn.classList.remove('hidden');
                } else {
                    clearSearchBtn.classList.add('hidden');
                }
            }

            if (isComposing) return;
            scheduleSearch(e.target.value);
        });

        if (clearSearchBtn) {
            clearSearchBtn.addEventListener('click', () => {
                clearTimeout(searchTimeout);
                searchTimeout = null;
                searchInput.value = '';
                clearSearchBtn.classList.add('hidden');
                currentSearch = '';
                updateCardVisibility();
                searchInput.focus();
            });
        }
    }

    // 搜索框默认收起，由右上角按钮展开。
    // 收起只隐藏控件，关键词与筛选结果保留——重新展开时还是上次的结果
    const searchToggle = document.getElementById('searchToggle');
    const searchContainer = document.getElementById('searchContainer');

    if (searchToggle && searchContainer) {
        const setSearchOpen = open => {
            searchContainer.hidden = !open;
            searchToggle.setAttribute('aria-expanded', String(open));
            searchToggle.setAttribute('aria-label', open ? '收起搜索' : '展开搜索');
            if (open && searchInput) searchInput.focus();
        };

        searchToggle.addEventListener('click', () => setSearchOpen(searchContainer.hidden));

        document.addEventListener('keydown', e => {
            const target = e.target instanceof Element ? e.target : null;
            const typing = target && (/^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName) || target.isContentEditable);

            // 正在输入时只认 Esc（由输入框自己的监听处理），不再抢 / 和 Ctrl+K
            if (typing) return;

            if (e.key === '/' || ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k')) {
                e.preventDefault();
                setSearchOpen(true);
            }
        });

        // 点击容器外部收起；按钮自身不在此列（否则点击会立刻收起）
        document.addEventListener('click', e => {
            if (searchContainer.hidden) return;
            if (searchContainer.contains(e.target) || searchToggle.contains(e.target)) return;
            setSearchOpen(false);
        });

        if (searchInput) {
            searchInput.addEventListener('keydown', e => {
                if (e.key !== 'Escape') return;
                e.stopPropagation();
                setSearchOpen(false);
                searchToggle.focus();
            });
        }
    }

    // 返回顶部按钮功能
    initBackToTop();

    // 初始化卡片复制功能监听器
    initCopyCardListener();
});

// 返回顶部按钮初始化和控制
function initBackToTop() {
    const backToTopButton = document.getElementById('backToTop');
    let isScrolling = false;

    // 滚动检测和按钮显示逻辑
    function handleScroll() {
        if (isScrolling) return;

        requestAnimationFrame(() => {
            const scrollTop = window.pageYOffset || document.documentElement.scrollTop;
            const shouldShow = scrollTop > 300; // 滚动超过300px时显示

            if (shouldShow) {
                backToTopButton.classList.add('show');
            } else {
                backToTopButton.classList.remove('show');
            }

            isScrolling = false;
        });

        isScrolling = true;
    }

    // 监听滚动事件，使用节流优化性能
    window.addEventListener('scroll', handleScroll, { passive: true });
}

// 平滑滚动到顶部
function scrollToTop() {
    const scrollTop = window.pageYOffset || document.documentElement.scrollTop;

    if (scrollTop === 0) return;

    // 使用现代浏览器的平滑滚动API
    if ('scrollBehavior' in document.documentElement.style) {
        window.scrollTo({
            top: 0,
            behavior: 'smooth'
        });
    } else {
        // 兼容旧浏览器的动画滚动
        const scrollStep = Math.PI / (500 / 15);
        const cosParameter = scrollTop / 2;
        let scrollCount = 0;
        let scrollMargin = 0;

        function scrollAnimation() {
            if (window.pageYOffset !== 0) {
                scrollCount = scrollCount + 1;
                scrollMargin = cosParameter - cosParameter * Math.cos(scrollCount * scrollStep);
                window.scrollTo(0, (scrollTop - scrollMargin));
                requestAnimationFrame(scrollAnimation);
            }
        }

        scrollAnimation();
    }
}

// 文本复制后备方案（兼容非 HTTPS 或不支持 Clipboard API 的环境）
function fallbackCopyText(text) {
    const textArea = document.createElement('textarea');
    textArea.value = text;
    textArea.style.position = 'fixed';
    textArea.style.top = '-9999px';
    textArea.style.left = '-9999px';
    textArea.setAttribute('readonly', '');
    document.body.appendChild(textArea);
    textArea.select();
    let successful = false;
    try {
        successful = document.execCommand('copy');
    } catch (err) {
        successful = false;
    }
    document.body.removeChild(textArea);
    return successful;
}

// 提取正文内容文本，保留有序/无序列表序号与排版
function extractContentText(contentElem) {
    if (!contentElem) return '';

    // 克隆节点以进行安全格式化，不影响页面真实 DOM
    const clone = contentElem.cloneNode(true);

    // 补全有序列表项序号（CSS counter 伪元素 marker 不会被浏览器 innerText 默认提取）
    const ols = clone.querySelectorAll('ol');
    ols.forEach(ol => {
        const startAttr = ol.getAttribute('start');
        const startIndex = startAttr ? parseInt(startAttr, 10) : 1;
        const lis = ol.querySelectorAll(':scope > li');
        lis.forEach((li, idx) => {
            const num = startIndex + idx;
            const trimmed = li.textContent.trim();
            if (!/^\d+[\.、．]/.test(trimmed)) {
                li.insertBefore(document.createTextNode(`${num}. `), li.firstChild);
            }
        });
    });

    // 确保列表项之间独立换行
    clone.querySelectorAll('li').forEach(li => {
        li.appendChild(document.createTextNode('\n'));
    });

    // 挂载到离线隐藏容器获取保留换行的格式化文本
    const tempContainer = document.createElement('div');
    tempContainer.style.position = 'fixed';
    tempContainer.style.left = '-9999px';
    tempContainer.style.top = '-9999px';
    tempContainer.style.whiteSpace = 'pre-wrap';
    tempContainer.appendChild(clone);
    document.body.appendChild(tempContainer);

    const rawText = tempContainer.innerText || tempContainer.textContent || '';
    document.body.removeChild(tempContainer);

    return rawText
        .split('\n')
        .map(line => line.trimEnd())
        .join('\n')
        .replace(/\n{3,}/g, '\n\n')
        .trim();
}

// 复制卡片内容并提供视觉反馈
async function copyCardContent(card, button) {
    if (!card || !button) return;
    if (button.classList.contains('copied')) return;

    const titleElem = card.querySelector('.dark-title');
    const contentElem = card.querySelector('.prose');
    if (!contentElem) return;

    const headerParts = [];
    // 序号不进剪贴板:它是屏幕上的定位信息,粘到别处只会变成一串数字
    const dateText = getDateText(card);
    if (dateText) headerParts.push(dateText);
    if (titleElem && titleElem.textContent.trim()) {
        headerParts.push(titleElem.textContent.trim());
    }

    const headerText = headerParts.join('\n');
    const bodyText = extractContentText(contentElem);
    const textToCopy = headerText ? (bodyText ? `${headerText}\n\n${bodyText}` : headerText) : bodyText;

    let success = false;
    if (navigator.clipboard && window.isSecureContext) {
        try {
            await navigator.clipboard.writeText(textToCopy);
            success = true;
        } catch (err) {
            success = fallbackCopyText(textToCopy);
        }
    } else {
        success = fallbackCopyText(textToCopy);
    }

    showCopyFeedback(button, success);
}

// 复制交互状态反馈
function showCopyFeedback(button, isSuccess) {
    const originalHtml = `
        <svg class="copy-icon" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
            <rect x="9" y="9" width="13" height="13" rx="2" ry="2"></rect>
            <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"></path>
        </svg>
        <span class="copy-tooltip">已复制</span>
    `;

    if (isSuccess) {
        button.classList.add('copied');
        button.innerHTML = `
            <svg class="check-icon" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
                <polyline points="20 6 9 17 4 12"></polyline>
            </svg>
            <span class="copy-tooltip">已复制</span>
        `;
    } else {
        button.classList.add('copy-failed');
        button.innerHTML = `
            <svg class="fail-icon" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <circle cx="12" cy="12" r="10"></circle>
                <line x1="12" y1="8" x2="12" y2="12"></line>
                <line x1="12" y1="16" x2="12.01" y2="16"></line>
            </svg>
            <span class="copy-tooltip">复制失败</span>
        `;
    }

    setTimeout(() => {
        button.classList.remove('copied', 'copy-failed');
        button.innerHTML = originalHtml;
    }, 1600);
}

// 卡片复制事件委托初始化（确保任何筛选或缓存恢复后依然有效）
function initCopyCardListener() {
    const cardView = document.getElementById('cardView');
    if (!cardView) return;

    cardView.addEventListener('click', e => {
        const button = e.target.closest('.copy-btn');
        if (!button) return;

        const card = button.closest('.card');
        if (!card) return;

        copyCardContent(card, button);
    });
}

