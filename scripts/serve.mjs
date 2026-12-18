// Local companion for the same export that runs on Pages.
import { createServer } from 'node:http';
import {
  existsSync,
  readFileSync,
  statSync,
  createReadStream,
  mkdirSync,
  renameSync,
  writeFileSync,
  copyFileSync,
} from 'node:fs';
import { resolve, sep, extname, join } from 'node:path';
import { networkInterfaces } from 'node:os';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const ts = require('typescript');
const model = readFileSync(new URL('../lib/model.ts', import.meta.url), 'utf8');
const { readArchive } = await import(
  'data:text/javascript;base64,' +
    Buffer.from(
      ts.transpile(model, { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ES2022 }),
    ).toString('base64')
);
const out = fileURLToPath(new URL('../out/', import.meta.url));
const data = resolve(process.env.DATA_DIR || 'data');
const db = join(data, 'archive.json');
if (!existsSync(join(out, 'index.html'))) throw Error('Сначала запустите npm run build');
mkdirSync(data, { recursive: true, mode: 0o700 });
const rev = () => (existsSync(db) ? readArchive(JSON.parse(readFileSync(db, 'utf8'))).rev : 0);
let revision = rev();
const lan = process.argv.includes('--lan');
const addresses = Object.values(networkInterfaces())
  .flat()
  .filter((a) => a?.family === 'IPv4' && !a.internal)
  .map((a) => a.address);
const hosts = new Set(['localhost', '127.0.0.1', ...(lan ? addresses : [])]);
const types = {
  '.html': 'text/html; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
  '.css': 'text/css',
  '.js': 'text/javascript',
  '.svg': 'image/svg+xml',
  '.woff2': 'font/woff2',
  '.json': 'application/json',
  '.jpg': 'image/jpeg',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
  '.webp': 'image/webp',
};
const server = createServer(async (req, res) => {
  const send = (status, text = '') => {
    res.statusCode = status;
    res.end(text);
  };
  try {
    const host = req.headers.host || '';
    if (!hosts.has(host.split(':')[0])) return send(403);
    const path = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', 'no-store');
    if (path === '/__archive' || path === '/runtime.json') {
      res.setHeader('Content-Type', 'application/json');
      if (req.headers.origin && req.headers.origin !== 'http://' + host) return send(403);
      if (req.headers['sec-fetch-site'] === 'cross-site') return send(403);
      if (path === '/runtime.json') return send(200, '{"local":true}');
      if (req.method === 'GET') {
        const tag = '"' + revision + '"';
        res.setHeader('ETag', tag);
        if (req.headers['if-none-match'] === tag) return send(304);
        if (!existsSync(db)) return send(200, 'null');
        return createReadStream(db).pipe(res);
      }
      if (
        req.method !== 'PUT' ||
        req.headers['content-type'] !== 'application/json' ||
        req.headers.origin !== 'http://' + host
      )
        return send(403);
      const chunks = [];
      let bytes = 0;
      for await (const part of req) {
        bytes += part.length;
        if (bytes > 150 * 1024 * 1024) return send(413);
        chunks.push(part);
      }
      const buf = Buffer.concat(chunks);
      let next;
      try {
        next = readArchive(JSON.parse(buf.toString('utf8')));
      } catch {
        return send(400);
      }
      if (next.rev !== revision + 1) return send(409);
      writeFileSync(db + '.tmp', buf, { mode: 0o600 });
      if (existsSync(db)) copyFileSync(db, db + '.prev');
      renameSync(db + '.tmp', db);
      revision = next.rev;
      return send(204);
    }
    if (req.method !== 'GET' && req.method !== 'HEAD') return send(405);
    let f = resolve(out, '.' + path);
    if (f !== resolve(out) && !f.startsWith(resolve(out) + sep)) return send(403);
    if (existsSync(f) && statSync(f).isDirectory()) f = join(f, 'index.html');
    if (!existsSync(f) || !statSync(f).isFile()) {
      f = join(out, '404.html');
      res.statusCode = 404;
    }
    res.setHeader('Content-type', types[extname(f)] || 'application/octet-stream');
    res.setHeader('Content-length', statSync(f).size);
    if (req.method === 'HEAD') return res.end();
    createReadStream(f).pipe(res);
  } catch {
    if (!res.headersSent) send(500);
    else res.end();
  }
});
const port = Number(process.env.PORT || 3000);
server.listen(port, lan ? '0.0.0.0' : '127.0.0.1', () => {
  console.log('Архив Терминала А • http://localhost:' + port);
  if (lan)
    for (const addr of addresses)
      console.log('Общий доступ в локальной сети без пароля • http://' + addr + ':' + port);
});
