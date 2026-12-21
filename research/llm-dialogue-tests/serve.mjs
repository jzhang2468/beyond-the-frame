import { createReadStream } from 'node:fs';
import { readFile, stat } from 'node:fs/promises';
import { createServer } from 'node:http';
import { extname, resolve, sep } from 'node:path';
import { Readable } from 'node:stream';
import { fileURLToPath } from 'node:url';
import { POST } from './api.mjs';

const viewer = fileURLToPath(new URL('../../viewer', import.meta.url));
const port = Number(process.env.ARTWORK_PREVIEW_PORT || 8080);
const types = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.jpg': 'image/jpeg',
};

const server = createServer(async (request, response) => {
  try {
    const url = new URL(request.url, 'http://localhost');
    if (url.pathname === '/api/artwork-chat' && request.method === 'POST') {
      const result = await POST(new Request(url, {
        method: 'POST',
        headers: new Headers(request.headers),
        body: Readable.toWeb(request),
        duplex: 'half',
      }));
      response.writeHead(result.status, Object.fromEntries(result.headers));
      response.end(Buffer.from(await result.arrayBuffer()));
      return;
    }

    if (request.method !== 'GET' && request.method !== 'HEAD') {
      response.writeHead(405, { Allow: 'GET, HEAD' }).end();
      return;
    }

    const name = decodeURIComponent(url.pathname);
    if (name === '/' || name === '/viewer' || name === '/viewer/') {
      response.writeHead(302, { Location: '/viewer/index.html?ask=1#artwork' }).end();
      return;
    }

    const file = resolve(viewer, name.slice('/viewer/'.length));
    const type = types[extname(file)];
    if (!name.startsWith('/viewer/') || !file.startsWith(viewer + sep) || !type) {
      response.writeHead(404).end();
      return;
    }

    if (file === resolve(viewer, 'index.html')) {
      const page = (await readFile(file, 'utf8')).replace(
        'name="artwork-chat-endpoint" content=""',
        'name="artwork-chat-endpoint" content="/api/artwork-chat"',
      );
      response.writeHead(200, { 'Content-Type': type, 'Content-Length': Buffer.byteLength(page) });
      response.end(request.method === 'HEAD' ? undefined : page);
      return;
    }

    const details = await stat(file);
    if (!details.isFile()) {
      response.writeHead(404).end();
      return;
    }
    response.writeHead(200, {
      'Content-Type': type,
      'Content-Length': details.size,
      'X-Content-Type-Options': 'nosniff',
    });
    if (request.method === 'HEAD') response.end();
    else createReadStream(file).on('error', () => response.destroy()).pipe(response);
  } catch (error) {
    const code = error.code === 'ENOENT' ? 404 : error instanceof URIError ? 400 : 500;
    if (!response.headersSent) response.writeHead(code).end();
    else response.destroy();
  }
});

server.listen(port, '127.0.0.1', () => {
  console.log(`Monet guide tests are available at http://127.0.0.1:${port}/`);
});
