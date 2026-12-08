import { defineConfig } from 'vite';
import { cpSync, createReadStream, readdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, resolve } from 'node:path';

const pdfRoot=dirname(createRequire(import.meta.url).resolve('pdfjs-dist/package.json'));
const pdfFolders=['cmaps','standard_fonts','wasm','iccs'];
import { completionURL } from './src/core.js';

// Only the local desktop preview relays requests; static builds use direct browser requests.
function relay(req, res, next) {
  if (req.url !== '/api/completions') return next();
  const send = (code, value) => {
    res.writeHead(code, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
    res.end(JSON.stringify(value));
  };
  const host = req.headers.host || '';
  if (req.method !== 'POST' || !/^(localhost|127\.0\.0\.1|\[::1\])(?::\d+)?$/.test(host) || !['127.0.0.1', '::1', '::ffff:127.0.0.1'].includes(req.socket.remoteAddress) || req.headers.origin !== `http://${host}` || !req.headers.authorization?.startsWith('Bearer ')) return send(403, {});
  if (!req.headers['content-type']?.startsWith('application/json')) return send(415, {});
  let parts = [], size = 0, tooLarge = false;
  req.on('data', chunk => {
    size += chunk.length;
    if (size > 512_000) {
      if (!tooLarge) { tooLarge = true; parts = []; send(413, {}); }
    } else parts.push(chunk);
  });
  req.on('end', async () => {
    if (tooLarge) return;
    let target, payload;
    try {
      const body = JSON.parse(Buffer.concat(parts).toString());
      target = completionURL(body.url);
      payload = body.payload;
      if (!payload || payload.stream !== false || typeof payload.model !== 'string' || !Array.isArray(payload.messages)) return send(400, {});
    } catch { return send(400, {}); }
    try {
      const upstream = await fetch(target, { method: 'POST', redirect: 'error', signal: AbortSignal.timeout(105_000),
        headers: { Authorization: req.headers.authorization, 'Content-Type': 'application/json' }, body: JSON.stringify(payload) });
      if (!upstream.ok) { await upstream.body?.cancel(); return send(upstream.status, {}); }
      const result = await upstream.json();
      send(200, { choices: [{ message: { content: result?.choices?.[0]?.message?.content } }] });
    } catch (err) { send(err.name === 'TimeoutError' ? 504 : 502, {}); }
  });
}

const codespaceHost = process.env.CODESPACE_NAME && process.env.GITHUB_CODESPACES_PORT_FORWARDING_DOMAIN
  ? `${process.env.CODESPACE_NAME}-4173.${process.env.GITHUB_CODESPACES_PORT_FORWARDING_DOMAIN}` : null;

const pdfAssets={
  name:'pdfjs-local-resources',
  configureServer(server) {
    const files=new Map(pdfFolders.flatMap(folder=>readdirSync(resolve(pdfRoot,folder)).map(file=>[`/pdfjs/${folder}/${file}`,resolve(pdfRoot,folder,file)])));
    server.middlewares.use((req,res,next)=>{
      const path=files.get(req.url);
      if(!path)return next();
      res.setHeader('Content-Type',path.endsWith('.wasm')?'application/wasm':path.endsWith('.js')?'application/javascript':'application/octet-stream');
      createReadStream(path).on('error',next).pipe(res);
    });
  },
  writeBundle(options) {
    for(const folder of pdfFolders)cpSync(resolve(pdfRoot,folder),resolve(options.dir,'pdfjs',folder),{recursive:true});
  }
};

export default defineConfig({ preview: { allowedHosts: codespaceHost ? [codespaceHost] : [] }, base: './', plugins: [pdfAssets, { name: 'local-completions-relay', configureServer(server) { server.middlewares.use(relay); }, configurePreviewServer(server) { server.middlewares.use(relay); } }] });
