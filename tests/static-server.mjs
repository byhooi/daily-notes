import { createServer } from 'node:http';
import { readFileSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { dirname, extname, join, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const grades = JSON.parse(readFileSync(join(root, 'grades.json'), 'utf8'));
const allowedTopLevelFiles = new Set([
    ...grades.map(g => g.file),
    'admin.html',
    '404.html',
    'ddd.html',
    'favicon.ico',
]);
const mime = {
    '.html': 'text/html',
    '.js': 'text/javascript',
    '.css': 'text/css',
    '.png': 'image/png',
    '.ico': 'image/x-icon',
    '.webmanifest': 'application/manifest+json'
};
const port = Number(process.env.PORT) || 4173;
createServer(async (req, res) => {
    try {
        const path = decodeURIComponent(new URL(req.url, 'http://127.0.0.1').pathname);
        const relative = path === '/' ? 'index.html' : path.slice(1);
        const allowed = relative.startsWith('assets/') || relative.startsWith('data/') || allowedTopLevelFiles.has(relative);
        if (!allowed || relative.split(/[\\/]/).includes('..')) {
            res.writeHead(404).end();
            return;
        }
        const file = resolve(root, relative);
        if (!file.startsWith(root + sep)) { res.writeHead(403).end(); return; }
        const content = await readFile(file);
        res.writeHead(200, { 'Content-Type': `${mime[extname(file)] || 'application/octet-stream'}; charset=utf-8`, 'Cache-Control': 'no-store' });
        res.end(content);
    } catch {
        res.writeHead(404).end();
    }
}).listen(port, '127.0.0.1');
