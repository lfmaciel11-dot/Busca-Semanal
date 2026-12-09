// Funções compartilhadas pelos testes (Playwright + SwiftShader, sem placa de vídeo).
const path = require('path');
const { chromium, devices } = require('playwright');
const RAIZ = path.resolve(__dirname, '..', '..');
const URL_JOGO = 'file://' + path.join(RAIZ, 'index.html');

async function abrirNavegador() {
  return chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
}

// Abre o jogo já com gráficos leves e sem o guia inicial. extra(page) roda antes de carregar.
async function abrirJogo(nav, { celular = false, url = URL_JOGO, antesDeCarregar, armazenamento = {} } = {}) {
  const ctx = await nav.newContext(celular ? { ...devices['iPhone 13'] } : { viewport: { width: 1366, height: 820 } });
  const pag = await ctx.newPage();
  const erros = [];
  pag.on('pageerror', e => erros.push(e.message));
  pag.on('console', m => { if (m.type() === 'error' && !/favicon|Failed to load resource/.test(m.text())) erros.push(m.text()); });
  await pag.addInitScript(arm => {
    try {
      localStorage.setItem('cidade-legal-graficos', 'leves');
      localStorage.setItem('cidade-legal-guia-visto', '1');
      for (const [k, v] of Object.entries(arm)) localStorage.setItem(k, v);
    } catch (e) {}
  }, armazenamento);
  if (antesDeCarregar) await antesDeCarregar(pag);
  await pag.goto(url);
  return { ctx, pag, erros };
}

// Começa uma cidade nova (sem o modo campanha, para não abrir o capítulo 1).
async function comecar(pag, { campanha = false } = {}) {
  await pag.waitForSelector('#m-comecar', { timeout: 20000 });
  await pag.evaluate(campanha => {
    const h = document.getElementById('m-historia');
    if (h && !campanha) h.checked = false;
    document.getElementById('m-comecar').click();
  }, campanha);
  await pag.waitForTimeout(400);
}

function verificar(cond, msg) {
  if (!cond) throw new Error('FALHOU: ' + msg);
  console.log('  ok · ' + msg);
}

async function rodar(nome, fn) {
  console.log('▶ ' + nome);
  const nav = await abrirNavegador();
  try { await fn(nav); console.log('✔ ' + nome); }
  catch (e) { console.error('✘ ' + nome + '\n  ' + e.message); process.exitCode = 1; }
  finally { await nav.close(); }
}

module.exports = { RAIZ, URL_JOGO, abrirNavegador, abrirJogo, comecar, verificar, rodar };
