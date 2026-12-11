import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, readFileSync, writeFileSync, unlinkSync, rmdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createHash } from 'node:crypto';
import { createRequire } from 'node:module';
import { loadGrades, renderPages, renderSitemap } from '../../scripts/build-pages.mjs';

test('全部入口均来自模板与 grades.json，首屏防闪白内联且通过 CSP 哈希放行，资源使用固定路径', () => {
    const grades = loadGrades();
    const pages = renderPages();
    assert.equal(pages.length, grades.length);
    for (const page of pages) {
        const headHtml = page.html.slice(0, page.html.indexOf('</head>'));
        const inlineMatch = headHtml.match(/<script>([\s\S]*?)<\/script>/);
        assert.ok(inlineMatch, `${page.file} <head> 缺少首屏内联主题初始化脚本`);
        const sha256 = createHash('sha256').update(inlineMatch[1], 'utf8').digest('base64');
        assert.ok(headHtml.includes(`'sha256-${sha256}'`), `${page.file} CSP 缺少内联脚本哈希 sha256-${sha256}`);
        assert.doesNotMatch(headHtml, /<script[^>]+src=/, `${page.file} <head> 不应再包含阻塞外链脚本`);

        assert.ok(page.html.includes(`data-grade="${page.grade}"`));
        assert.ok(page.html.includes('src="assets/theme.js"'));
        assert.ok(page.html.includes(`src="${page.dataFile}"`));
        assert.ok(page.html.includes('src="assets/common.js"'));
        assert.ok(page.html.includes('href="assets/common.css"'));
        assert.ok(page.html.includes('href="assets/tailwind.min.css"'));
        assert.doesNotMatch(page.html, /(?:href|src)="(?:assets|data)\/[^"\s]*\?/);
        assert.ok(page.html.indexOf('src="assets/theme.js"') < page.html.indexOf('src="assets/common.js"'));
        assert.equal(page.html.match(/assets\/theme\.js/g).length, 1);
        assert.ok(!page.html.includes('{{'));
        assert.match(page.html, /daily\.468024\.xyz/);
    }

    const notFound = readFileSync(new URL('../../404.html', import.meta.url), 'utf8');
    const nfHead = notFound.slice(0, notFound.indexOf('</head>'));
    const nfInline = nfHead.match(/<script>([\s\S]*?)<\/script>/);
    assert.ok(nfInline, '404.html <head> 缺少首屏内联主题初始化脚本');
    const nfSha = createHash('sha256').update(nfInline[1], 'utf8').digest('base64');
    assert.ok(nfHead.includes(`'sha256-${nfSha}'`), '404.html CSP 缺少内联脚本哈希');
    assert.doesNotMatch(nfHead, /<script[^>]+src=/);

    const sitemap = renderSitemap();
    for (const page of grades) {
        assert.ok(sitemap.includes(`<loc>${page.url}</loc>`));
    }

    const edgeone = JSON.parse(readFileSync(new URL('../../edgeone.json', import.meta.url), 'utf8'));
    assert.ok(Array.isArray(edgeone.headers) && edgeone.headers.length >= 2);
    assert.equal(edgeone.headers.some(rule => rule.source === '/*' || rule.source.startsWith('/data')), false);
});

test('缺少数据时生成器报错，不写入入口', () => {
    const root = mkdtempSync(join(tmpdir(), 'daily-notes-build-test-'));
    const templates = join(root, 'templates');
    const file = join(templates, 'page.template.html');
    mkdirSync(templates);
    writeFileSync(file, '<script src="{{DATA_FILE}}"></script>');
    try {
        assert.throws(() => renderPages(root), /缺少资源/);
    } finally {
        unlinkSync(file);
        rmdirSync(templates);
        rmdirSync(root);
    }
});

test('换行符与资源内容变更不影响入口，模板变更仍更新入口且缺少资源仍报错', () => {
    const root = mkdtempSync(join(tmpdir(), 'daily-notes-build-eol-test-'));
    const directories = ['templates', 'assets', 'data'];
    const files = new Map([
        ['templates/page.template.html', [
            '<title>{{TITLE}}</title>',
            '<link rel="canonical" href="{{PAGE_URL}}">',
            '<link rel="stylesheet" href="assets/common.css">',
            '<script src="assets/common.js"></script>',
            '<script src="{{DATA_FILE}}"></script>',
            '',
        ].join('\n')],
        ['assets/common.css', 'body {\n    color: black;\n}\n'],
        ['assets/common.js', 'window.ready = true;\n'],
        ...['5A', '3A', '3B', '4A', '4B'].map(grade => [
            `data/${grade}data.js`, `window.data${grade} = [\n];\n`,
        ]),
    ]);
    try {
        for (const directory of directories) mkdirSync(join(root, directory));
        for (const [file, text] of files) writeFileSync(join(root, file), text);
        const lfPages = renderPages(root);
        for (const [file, text] of files) writeFileSync(join(root, file), text.replace(/\n/g, '\r\n'));
        assert.deepEqual(renderPages(root), lfPages);

        for (const file of [...files.keys()].filter(file => !file.startsWith('templates/'))) {
            writeFileSync(join(root, file), files.get(file) + '/* changed */\n');
            assert.deepEqual(renderPages(root), lfPages, `${file} 内容变更不应改变入口`);
            unlinkSync(join(root, file));
            assert.throws(() => renderPages(root), error => error.message.includes(`缺少资源: ${file}`));
            writeFileSync(join(root, file), files.get(file));
        }

        const template = 'templates/page.template.html';
        writeFileSync(join(root, template), files.get(template) + '<main></main>\n');
        const changedPages = renderPages(root);
        for (let index = 0; index < lfPages.length; index++) {
            assert.equal(changedPages[index].html, lfPages[index].html + '<main></main>\n');
        }
    } finally {
        for (const file of files.keys()) {
            try { unlinkSync(join(root, file)); } catch (error) { if (error.code !== 'ENOENT') throw error; }
        }
        for (const directory of directories) rmdirSync(join(root, directory));
        rmdirSync(root);
    }
});

test('Tailwind 直接扫描模板，构建与 CI 不再运行数据格式校验', () => {
    const require = createRequire(import.meta.url);
    const config = require('../../tailwind.config.js');
    assert.ok(config.content.includes('./templates/**/*.html'));
    const pkg = JSON.parse(readFileSync(new URL('../../package.json', import.meta.url), 'utf8'));
    assert.equal(pkg.scripts.build, 'npm run build:css && npm run build:pages');
    assert.equal(Object.hasOwn(pkg.scripts, 'check'), false);
    const workflow = readFileSync(new URL('../../.github/workflows/check.yml', import.meta.url), 'utf8');
    assert.doesNotMatch(workflow, /npm run check(?=\s|$)/);
    assert.ok(workflow.includes('npm run check:generated'));
    assert.ok(workflow.includes('npm run test:e2e'));
});
