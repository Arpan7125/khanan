// A small local server for trying the page: npm start, then http://localhost:4177
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
const root = join(import.meta.dirname, '..', 'web');
const type = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml' };
createServer(async (req, res) => {
  const path = normalize(decodeURI(new URL(req.url, 'http://x').pathname)).replace(/[\\/]$/, '/index.html');
  try {
    const body = await readFile(join(root, path));
    res.writeHead(200, { 'content-type': `${type[extname(path)] || 'application/octet-stream'}; charset=utf-8` }).end(body);
  } catch { res.writeHead(404).end('Not found'); }
}).listen(process.env.PORT || 4177, '127.0.0.1', () => console.log('http://localhost:4177'));
