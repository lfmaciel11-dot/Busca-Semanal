#!/usr/bin/env python3
"""Empacota o jogo num único arquivo HTML.

Uso (na pasta cidade-legal):
    python3 ferramentas/empacotar.py

Gera:
  ../Educa-Direito-Cidade-Legal.html   jogo completo em um arquivo (abre em qualquer navegador)
  dist/pagina.html                     a mesma página sem o esqueleto <html>/<head>/<body>,
                                       para publicar como Artifact no Claude (os botões de
                                       baixar arquivo ficam escondidos, porque lá não funcionam)

O CSS e os scripts entram no próprio HTML, as imagens da marca viram data URIs e as
texturas são reduzidas (cor 512 px, relevo 256 px) para o arquivo ficar leve.
"""
import base64
import io
import os
import re
import sys

from PIL import Image

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DIST = os.path.join(RAIZ, 'dist')
SAIDA_UNICA = os.path.join(os.path.dirname(RAIZ), 'Educa-Direito-Cidade-Legal.html')
TAM_TEXTURA = {'cor': (512, 80), 'relevo': (256, 85)}  # lado em px, qualidade JPEG


def ler(nome):
    with open(os.path.join(RAIZ, nome), encoding='utf-8') as f:
        return f.read()


def reduzir_texturas(js):
    """Reencoda as texturas embutidas em texturas.js num tamanho menor."""
    def trocar(m):
        tipo, dados = m.group(1), m.group(2)
        lado, qualidade = TAM_TEXTURA[tipo]
        img = Image.open(io.BytesIO(base64.b64decode(dados))).convert('RGB')
        if img.width > lado:
            img = img.resize((lado, lado), Image.LANCZOS)
        buf = io.BytesIO()
        img.save(buf, 'JPEG', quality=qualidade, optimize=True)
        return f"{tipo}: 'data:image/jpeg;base64,{base64.b64encode(buf.getvalue()).decode()}'"
    return re.sub(r"(cor|relevo): 'data:image/jpeg;base64,([A-Za-z0-9+/=]+)'", trocar, js)


def data_uri_marca(texto):
    """marca/arquivo.png → data:image/png;base64,…"""
    cache = {}

    def trocar(m):
        nome = m.group(0)
        if nome not in cache:
            with open(os.path.join(RAIZ, nome), 'rb') as f:
                cache[nome] = 'data:image/png;base64,' + base64.b64encode(f.read()).decode()
        return cache[nome]
    return re.sub(r'marca/[\w-]+\.png', trocar, texto)


def script_seguro(js):
    return js.replace('</script', '<\\/script')


def montar():
    html = ler('index.html')
    html = html.replace('<link rel="stylesheet" href="estilo.css">', '<style>\n' + ler('estilo.css') + '\n</style>')
    scripts = re.findall(r'<script src="([^"]+)"></script>', html)
    for src in scripts:
        js = ler(src)
        if src == 'texturas.js':
            js = reduzir_texturas(js)
        html = html.replace(f'<script src="{src}"></script>', '<script>\n' + script_seguro(js) + '\n</script>', 1)
    return data_uri_marca(html), scripts


def pagina_artifact(html):
    """Tira o esqueleto do documento: o Artifact já fornece <html>, <head> e <body>."""
    cabeca = re.search(r'<head>(.*?)</head>', html, re.S).group(1)
    cabeca = re.sub(r'<meta (charset|name="viewport")[^>]*>\s*', '', cabeca)
    corpo_m = re.search(r'<body([^>]*)>(.*)</body>', html, re.S)
    classe = re.search(r'class="([^"]+)"', corpo_m.group(1))
    marca_corpo = f"<script>document.body.classList.add({', '.join(repr(c) for c in classe.group(1).split())});</script>\n" if classe else ''
    esconder = '<style>.so-arquivo, .so-arquivo-entrada { display: none !important; }</style>\n'
    return cabeca.strip() + '\n' + esconder + marca_corpo + corpo_m.group(2).strip() + '\n'


def main():
    html, scripts = montar()
    os.makedirs(DIST, exist_ok=True)
    with open(SAIDA_UNICA, 'w', encoding='utf-8') as f:
        f.write(html)
    with open(os.path.join(DIST, 'pagina.html'), 'w', encoding='utf-8') as f:
        f.write(pagina_artifact(html))
    mb = lambda p: round(os.path.getsize(p) / 1e6, 2)
    print(f'{len(scripts)} scripts · arquivo único {mb(SAIDA_UNICA)} MB · página {mb(os.path.join(DIST, "pagina.html"))} MB')
    if '--offline' in sys.argv:
        import empacotar_offline
        empacotar_offline.gerar(html)


if __name__ == '__main__':
    sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
    main()
