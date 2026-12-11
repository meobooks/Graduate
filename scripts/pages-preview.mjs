// Serves dist/ the way a GitHub Pages project site does (base path + 404.html fallback).
import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { extname, join, normalize, sep } from 'node:path';

const base = process.env.VITE_BASE_PATH ?? '/';
const port = Number(process.env.PORT ?? 4173);
const root = join(process.cwd(), 'dist');
const types = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
};

createServer(async (request, response) => {
  const { pathname } = new URL(request.url ?? '/', 'http://localhost');
  // Pages redirects the project root without a trailing slash.
  if (base !== '/' && pathname === base.slice(0, -1)) {
    response.writeHead(301, { location: base });
    response.end();
    return;
  }
  let file = '';
  if (pathname.startsWith(base)) {
    file = normalize(join(root, pathname.slice(base.length) || 'index.html'));
  }
  try {
    if (!file.startsWith(root + sep)) throw new Error('outside dist');
    const body = await readFile(file);
    response.writeHead(200, { 'content-type': types[extname(file)] ?? 'application/octet-stream' });
    response.end(body);
  } catch {
    const body = await readFile(join(root, '404.html'));
    response.writeHead(404, { 'content-type': types['.html'] });
    response.end(body);
  }
}).listen(port, () => console.log(`Preview: http://localhost:${port}${base}`));
