"""Versão do jogo para instalar e jogar sem internet (PWA), pronta para o GitHub Pages.

Uso (na pasta cidade-legal):
    python3 ferramentas/empacotar.py --offline

Gera dist/site/ com:
  index.html             o jogo em um arquivo só, com o manifesto e o service worker ligados
  manifest.webmanifest   nome, cores e ícones do app
  sw.js                  guarda o jogo no aparelho; depois da primeira visita abre mesmo offline
  icones/                ícones 192 e 512 px (e versão "maskable" para Android)

O workflow .github/workflows/pages.yml publica essa pasta no GitHub Pages a cada push.
"""
import hashlib
import json
import os

from PIL import Image, ImageDraw

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SITE = os.path.join(RAIZ, 'dist', 'site')
ROXO = (130, 69, 252)

CABECA = '''<link rel="manifest" href="manifest.webmanifest">
<meta name="theme-color" content="#8245FC">
<meta name="mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-title" content="Cidade Legal">
<link rel="apple-touch-icon" href="icones/icone-192.png">
'''

REGISTRO = '''<script>
if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol)) {
  window.addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
}
</script>
'''

SW = '''// Service worker do Cidade Legal: guarda o jogo para abrir sem internet.
const VERSAO = 'cidade-legal-%(versao)s';
const ARQUIVOS = ['./', 'index.html', 'manifest.webmanifest', 'icones/icone-192.png', 'icones/icone-512.png'];
self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSAO).then(c => c.addAll(ARQUIVOS)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== VERSAO && k.startsWith('cidade-legal-')).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  // fontes do Google: guarda a primeira cópia e usa sempre a guardada
  if (/fonts\\.(googleapis|gstatic)\\.com$/.test(url.hostname)) {
    e.respondWith(caches.open(VERSAO + '-fontes').then(c => c.match(req).then(r => r || fetch(req).then(n => { c.put(req, n.clone()); return n; }))));
    return;
  }
  if (url.origin !== location.origin) return;
  // o jogo: responde com a cópia guardada na hora e busca uma nova em segundo plano
  e.respondWith(caches.open(VERSAO).then(c => c.match(req, { ignoreSearch: true }).then(guardado => {
    const rede = fetch(req).then(n => { if (n.ok) c.put(req, n.clone()); return n; }).catch(() => guardado);
    return guardado || rede;
  })));
});
'''


def icone(lado, maskable=False):
    fundo = Image.new('RGBA', (lado, lado), ROXO + (255,))
    if not maskable:  # cantos arredondados no ícone comum
        mascara = Image.new('L', (lado, lado), 0)
        ImageDraw.Draw(mascara).rounded_rectangle((0, 0, lado - 1, lado - 1), radius=lado // 5, fill=255)
        fundo.putalpha(mascara)
    marca = Image.open(os.path.join(RAIZ, 'marca', 'icone-roxo.png')).convert('RGBA')
    escala = (0.56 if maskable else 0.72) * lado / max(marca.size)
    marca = marca.resize((round(marca.width * escala), round(marca.height * escala)), Image.LANCZOS)
    branco = Image.new('RGBA', marca.size, (255, 255, 255, 255))
    branco.putalpha(marca.getchannel('A'))
    fundo.alpha_composite(branco, ((lado - marca.width) // 2, (lado - marca.height) // 2))
    return fundo


def gerar(html):
    os.makedirs(os.path.join(SITE, 'icones'), exist_ok=True)
    html = html.replace('</head>', CABECA + '</head>', 1).replace('</body>', REGISTRO + '</body>', 1)
    with open(os.path.join(SITE, 'index.html'), 'w', encoding='utf-8') as f:
        f.write(html)
    for lado in (192, 512):
        icone(lado).save(os.path.join(SITE, 'icones', f'icone-{lado}.png'))
    icone(512, maskable=True).save(os.path.join(SITE, 'icones', 'icone-maskable.png'))
    manifesto = {
        'name': 'Cidade Legal · Educa Direito', 'short_name': 'Cidade Legal',
        'description': 'Construa uma cidade e aprenda Direito brasileiro jogando.',
        'lang': 'pt-BR', 'start_url': './', 'scope': './', 'display': 'standalone', 'orientation': 'any',
        'background_color': '#1B1530', 'theme_color': '#8245FC',
        'icons': [
            {'src': 'icones/icone-192.png', 'sizes': '192x192', 'type': 'image/png'},
            {'src': 'icones/icone-512.png', 'sizes': '512x512', 'type': 'image/png'},
            {'src': 'icones/icone-maskable.png', 'sizes': '512x512', 'type': 'image/png', 'purpose': 'maskable'},
        ],
    }
    with open(os.path.join(SITE, 'manifest.webmanifest'), 'w', encoding='utf-8') as f:
        json.dump(manifesto, f, ensure_ascii=False, indent=1)
    versao = hashlib.sha1(html.encode()).hexdigest()[:10]
    with open(os.path.join(SITE, 'sw.js'), 'w', encoding='utf-8') as f:
        f.write(SW % {'versao': versao})
    with open(os.path.join(SITE, '.nojekyll'), 'w') as f:
        f.write('')
    print(f'versão offline em dist/site (cache {versao})')
