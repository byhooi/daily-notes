// 深色模式切换
function toggleTheme() {
    const theme = document.documentElement.getAttribute('data-theme');
    const newTheme = theme === 'dark' ? 'light' : 'dark';
    applyTheme(newTheme);

    try {
        localStorage.setItem('theme', newTheme);
    } catch {
        // 禁用存储时仍允许在当前页面切换主题。
    }
    updateThemeIcon(newTheme);
}

// 更新主题图标与无障碍标签（与搜索图标统一为 19px / 1.85px 线性风格）
function updateThemeIcon(theme) {
    const themeToggle = document.querySelector('.theme-toggle');
    if (!themeToggle) return;
    const label = theme === 'dark' ? '切换到浅色模式' : '切换到深色模式';
    themeToggle.setAttribute('aria-label', label);
    themeToggle.setAttribute('title', label);
    themeToggle.innerHTML = ''; // 清空现有图标

    const svgNS = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(svgNS, 'svg');
    svg.setAttribute('width', '19');
    svg.setAttribute('height', '19');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('fill', 'none');
    svg.setAttribute('stroke', 'currentColor');
    svg.setAttribute('stroke-width', '1.85');
    svg.setAttribute('stroke-linecap', 'round');
    svg.setAttribute('stroke-linejoin', 'round');
    svg.setAttribute('aria-hidden', 'true');

    if (theme === 'dark') {
        const path = document.createElementNS(svgNS, 'path');
        path.setAttribute('d', 'M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z');
        svg.appendChild(path);
    } else {
        const circle = document.createElementNS(svgNS, 'circle');
        circle.setAttribute('cx', '12');
        circle.setAttribute('cy', '12');
        circle.setAttribute('r', '4.2');
        svg.appendChild(circle);

        const rays = [
            ['12', '2.5', '12', '4.5'],
            ['12', '19.5', '12', '21.5'],
            ['4.93', '4.93', '6.34', '6.34'],
            ['17.66', '17.66', '19.07', '19.07'],
            ['2.5', '12', '4.5', '12'],
            ['19.5', '12', '21.5', '12'],
            ['4.93', '19.07', '6.34', '17.66'],
            ['17.66', '6.34', '19.07', '4.93']
        ];
        rays.forEach(([x1, y1, x2, y2]) => {
            const line = document.createElementNS(svgNS, 'line');
            line.setAttribute('x1', x1);
            line.setAttribute('y1', y1);
            line.setAttribute('x2', x2);
            line.setAttribute('y2', y2);
            svg.appendChild(line);
        });
    }
    themeToggle.appendChild(svg);
}

// 检查系统/本地存储颜色模式并设置初始主题和图标
function readPreferredTheme() {
    try {
        const savedTheme = localStorage.getItem('theme');
        if (savedTheme === 'dark' || savedTheme === 'light') return savedTheme;
    } catch {
        // 存储不可用时回退到系统偏好，不影响正文初始化。
    }
    try {
        return window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
    } catch {
        return 'light';
    }
}

function applyTheme(theme) {
    document.documentElement.setAttribute('data-theme', theme);

    // 同步 Tailwind 的 dark: 变体
    if (theme === 'dark') {
        document.documentElement.classList.add('dark');
    } else {
        document.documentElement.classList.remove('dark');
    }
}

function initTheme() {
    const theme = readPreferredTheme();
    applyTheme(theme);
    updateThemeIcon(theme);
}

// 若页头内联脚本尚未应用主题（如独立调用），补设根元素偏好
if (!document.documentElement.hasAttribute('data-theme')) {
    applyTheme(readPreferredTheme());
}
