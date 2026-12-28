// Shows the site on this computer at http://localhost:4177/
// Use: node tools/serve.js
const http = require('http'), fs = require('fs'), path = require('path');
const site = require('./folder.js'), port = 4177;
const types = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.ico': 'image/x-icon', '.xml': 'application/xml', '.txt': 'text/plain', '.webmanifest': 'application/manifest+json', '.woff2': 'font/woff2', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.mp4': 'video/mp4', '.vtt': 'text/vtt; charset=utf-8' };
http.createServer((req, res) => {
  let name;
  try { name = decodeURIComponent(new URL(req.url, 'http://localhost').pathname).slice(1) || 'index.html'; } catch { name = '.'; }
  const file = path.join(site, name), inside = path.relative(site, file);
  const hidden = inside.startsWith('..') || inside.split(path.sep).some(part => part.startsWith('.'));
  if (hidden || !fs.existsSync(file) || !fs.statSync(file).isFile()) { res.writeHead(404); return res.end('Not found'); }
  // Part of a file, as browsers ask for a film
  const size = fs.statSync(file).size, part = /^bytes=(\d+)-(\d*)$/.exec(req.headers.range || '');
  const start = part ? Number(part[1]) : 0, end = part && part[2] ? Math.min(Number(part[2]), size - 1) : size - 1;
  if (start > end && size) { res.writeHead(416, { 'Content-Range': `bytes */${size}` }); return res.end(); }
  const head = { 'Content-Type': types[path.extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-store', 'Accept-Ranges': 'bytes', 'Content-Length': size ? end - start + 1 : 0 };
  if (part) head['Content-Range'] = `bytes ${start}-${end}/${size}`;
  res.writeHead(part ? 206 : 200, head);
  const stream = fs.createReadStream(file, size ? { start, end } : {});
  res.on('close', () => stream.destroy());
  stream.pipe(res);
}).listen(port, 'localhost', () => console.log(`http://localhost:${port}/`));
