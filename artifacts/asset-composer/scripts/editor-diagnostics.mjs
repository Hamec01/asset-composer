import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const logfile = fileURLToPath(new URL('../../../editor-freeze-diagnostics.jsonl', import.meta.url));
const origins = new Set(['http://localhost:5173', 'http://127.0.0.1:5173']);
http.createServer((req, res) => {
  if (!origins.has(req.headers.origin)) { res.writeHead(403).end(); return; }
  res.setHeader('Access-Control-Allow-Origin', req.headers.origin);
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  if (req.method === 'OPTIONS') { res.writeHead(204).end(); return; }
  if (req.method !== 'POST' || req.url !== '/diagnostics') { res.writeHead(404).end(); return; }
  let body = '';
  req.on('data', chunk => { body += chunk; if (body.length > 2048) req.destroy(); });
  req.on('end', () => {
    try {
      const event = JSON.parse(body);
      const entry = { time: new Date().toISOString(), type: String(event.type).slice(0, 60),
        lastAction: String(event.lastAction).slice(0, 80), duration: Number(event.duration) || 0 };
      if (!fs.existsSync(logfile) || fs.statSync(logfile).size < 3_000_000) fs.appendFileSync(logfile, JSON.stringify(entry) + '\n');
      res.writeHead(204).end();
    } catch { res.writeHead(400).end(); }
  });
}).listen(5175, '127.0.0.1', () => console.log(`Freeze diagnostics: ${path.basename(logfile)}`));
