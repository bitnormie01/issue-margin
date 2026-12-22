// Serves the files in web/ on this machine only. It holds no state and makes no
// outbound requests: the page itself reads Testnet from the browser.

import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { extname, join, resolve, sep } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const WEB_ROOT = fileURLToPath(new URL('./web/', import.meta.url));
const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.md': 'text/markdown; charset=utf-8',
};
const HEADERS = {
  'Content-Security-Policy': "frame-ancestors 'none'",
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'no-referrer',
  'Cache-Control': 'no-store',
};

export function createStaticServer(root = WEB_ROOT) {
  const base = resolve(root);
  return createServer(async (request, response) => {
    const reply = (status, type, body) => {
      response.writeHead(status, { ...HEADERS, 'Content-Type': type });
      response.end(request.method === 'HEAD' ? undefined : body);
    };
    if (request.method !== 'GET' && request.method !== 'HEAD') {
      return reply(405, 'text/plain', 'Method not allowed');
    }
    try {
      const pathname = decodeURIComponent(new URL(request.url, 'http://localhost').pathname);
      const file = join(base, pathname.endsWith('/') ? `${pathname}index.html` : pathname);
      const type = TYPES[extname(file)];
      if (!file.startsWith(base + sep) || !type) return reply(404, 'text/plain', 'Not found');
      return reply(200, type, await readFile(file));
    } catch {
      return reply(404, 'text/plain', 'Not found');
    }
  });
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const port = Number(process.env.PORT) || 4173;
  createStaticServer()
    .on('error', (error) => {
      console.error(
        error.code === 'EADDRINUSE' ? `Port ${port} is in use. Set PORT to another number.` : error.message,
      );
      process.exitCode = 1;
    })
    .listen(port, '127.0.0.1', () => console.log(`Issue Margin is at http://127.0.0.1:${port}`));
}
