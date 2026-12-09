// Versão offline (PWA): serve dist/site, deixa o service worker guardar o jogo,
// corta a internet e recarrega. O jogo tem de abrir e o manifesto tem de ser válido.
// Precisa de: python3 ferramentas/empacotar.py --offline
const path = require('path');
const http = require('http');
const fs = require('fs');
const { abrirJogo, comecar, verificar, rodar, RAIZ } = require('./comum');

const SITE = path.join(RAIZ, 'dist', 'site');
const TIPOS = { '.html': 'text/html', '.js': 'text/javascript', '.webmanifest': 'application/manifest+json', '.png': 'image/png' };

rodar('Versão offline (PWA)', async nav => {
  if (!fs.existsSync(path.join(SITE, 'sw.js'))) throw new Error('rode antes: python3 ferramentas/empacotar.py --offline');
  const servidor = http.createServer((req, res) => {
    const arq = path.join(SITE, decodeURIComponent(req.url.split('?')[0]).replace(/\/$/, '/index.html'));
    if (!arq.startsWith(SITE) || !fs.existsSync(arq)) { res.writeHead(404); return res.end(); }
    res.writeHead(200, { 'Content-Type': TIPOS[path.extname(arq)] || 'application/octet-stream' });
    fs.createReadStream(arq).pipe(res);
  }).listen(0);
  const url = `http://localhost:${servidor.address().port}/`;
  try {
    const { ctx, pag, erros } = await abrirJogo(nav, { url });
    await comecar(pag);
    const manifesto = await pag.evaluate(async () => (await fetch(document.querySelector('link[rel=manifest]').href)).json());
    verificar(manifesto.icons.some(i => i.sizes === '512x512') && manifesto.display === 'standalone', 'manifesto com ícone 512 e modo app');
    await pag.evaluate(() => navigator.serviceWorker.ready);
    await pag.waitForFunction(() => caches.keys().then(k => k.some(n => /^cidade-legal-/.test(n))), null, { timeout: 15000 });
    verificar(true, 'service worker ativo e jogo guardado no aparelho');
    await ctx.setOffline(true);
    await pag.reload();
    await pag.waitForFunction(() => typeof PREDIOS !== 'undefined' && document.getElementById('mapa'), null, { timeout: 20000 });
    verificar(await pag.evaluate(() => !!document.getElementById('nome-cidade')), 'sem internet, o jogo abre a partir da cópia guardada');
    verificar(erros.filter(e => !/fonts|ERR_INTERNET_DISCONNECTED/.test(e)).length === 0, 'sem erros ' + erros.join(' | '));
    await ctx.close();
  } finally { servidor.close(); }
});
