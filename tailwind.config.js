/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    "./templates/**/*.html",
    "./admin.html",
    "./assets/**/*.js",
    "./assets/common.css",
    "./data/**/*.js"
  ],
  safelist: [
    // 保留自定义高亮样式
    'highlight-red',
    'highlight-blue',
    'search-highlight',
    // 保留动画相关类
    'fade-in',
    'show',
    // 保留卡片相关类
    'card',
    'copy-btn',
    'copied',
    'copy-failed',
    'copy-tooltip',
    'is-printing',
    // 保留主题切换相关
    'dark',
    'theme-toggle',
    'back-to-top'
  ],
  darkMode: 'class',
  theme: {
    extend: {},
  },
  plugins: [],
}
