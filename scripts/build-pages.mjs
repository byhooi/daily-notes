// 从 templates/page.template.html 与 grades.json 生成各年级入口页与 sitemap.xml，
// 避免手工同步多份几乎相同的 HTML 和站点地图。
// 用法: npm run build:pages  (生成结果需提交到仓库)
//
// 本地资源使用固定路径，仅修改资源内容时无需重新生成入口。
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const projectRoot = join(dirname(fileURLToPath(import.meta.url)), '..');
const SITE_URL = 'https://daily.468024.xyz';
// Git 在 Windows 检出时可能转换换行符，统一文本以保持跨平台构建一致。
const readText = path => readFileSync(path, 'utf8').replace(/\r\n/g, '\n');

export function loadGrades(root = projectRoot) {
    const localConfig = join(root, 'grades.json');
    const configPath = existsSync(localConfig) ? localConfig : join(projectRoot, 'grades.json');
    return JSON.parse(readText(configPath)).map(item => ({
        ...item,
        title: `每日积累 - ${item.label}`,
        url: `${SITE_URL}${item.path}`,
    }));
}

export function renderPages(root = projectRoot) {
    function requireResource(relPath) {
        if (!existsSync(join(root, relPath))) throw new Error(`缺少资源: ${relPath}，请检查文件或运行 npm run build:css`);
        return relPath;
    }

    const template = readText(join(root, 'templates', 'page.template.html'));
    for (const match of template.matchAll(/(?:href|src)="(assets\/[^"?]+\.(?:css|js))"/g)) {
        requireResource(match[1]);
    }

    return loadGrades(root).map(page => {
        const html = template
            .replaceAll('{{GRADE}}', page.grade)
            .replaceAll('{{GRADE_LABEL}}', page.label)
            .replaceAll('{{TITLE}}', page.title)
            .replaceAll('{{DATA_FILE}}', requireResource(page.dataFile))
            .replaceAll('{{PAGE_URL}}', page.url);

        if (/\{\{[A-Z_]+\}\}/.test(html)) throw new Error(`模板中存在未替换的占位符: ${page.file}`);
        return { ...page, html };
    });
}

export function renderSitemap(root = projectRoot) {
    const urls = loadGrades(root)
        .map(page => `  <url>\n    <loc>${page.url}</loc>\n  </url>`)
        .join('\n');
    return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>`;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
    // 全部资源通过验证后再写入，避免缺文件时只更新部分入口。
    const pages = renderPages();
    const sitemap = renderSitemap();
    for (const page of pages) {
        writeFileSync(join(projectRoot, page.file), page.html, 'utf8');
        console.log(`生成 ${page.file} (${page.title})`);
    }
    writeFileSync(join(projectRoot, 'sitemap.xml'), sitemap, 'utf8');
    console.log('生成 sitemap.xml');
}
