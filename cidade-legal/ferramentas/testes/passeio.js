// Modo passeio: a câmera desce para a calçada, acompanha um morador ou um carro e volta ao normal.
const path = require('path');
const { abrirJogo, comecar, verificar, rodar, RAIZ } = require('./comum');
const clicar = (pag, sel) => pag.evaluate(q => document.querySelector(q).click(), sel);
const estado = pag => pag.evaluate(() => Mapa.emPasseio());

const testePasseio = async nav => {
  const { pag, erros } = await abrirJogo(nav);
  await comecar(pag);
  await pag.waitForTimeout(1500);
  const antes = await pag.evaluate(() => Mapa.alvoCamera());
  await clicar(pag, '#btn-passeio');
  await pag.waitForTimeout(800);
  let e = await estado(pag);
  verificar(e && e.tipo === 'pessoa', 'botão de passeio segue um morador');
  verificar(e && e.y > .05 && e.dist < 1.5, 'câmera na altura da rua, perto da pessoa');
  verificar(!(await pag.$eval('#barra-passeio', b => b.classList.contains('oculto'))), 'barra do passeio aparece');
  const p1 = { x: e.x, z: e.z };
  await pag.waitForTimeout(1500);
  e = await estado(pag);
  verificar(Math.hypot(e.x - p1.x, e.z - p1.z) > .02, 'câmera anda junto com o morador');
  await clicar(pag, '#passeio-carro');
  await pag.waitForTimeout(800);
  e = await estado(pag);
  verificar(e && e.tipo === 'carro' && e.dist < 1.6, 'troca para seguir um carro');
  verificar(/trânsito/.test(await pag.$eval('#passeio-rotulo', x => x.textContent)), 'rótulo diz que está no trânsito');
  await pag.waitForTimeout(2500);
  e = await estado(pag);
  // a rodovia de entrada segue além da borda do mapa (|x| até ~26): o limite só pega a câmera fugindo
  verificar(e && e.dist < 1.6 && Math.abs(e.x) < 30 && Math.abs(e.z) < 26, 'carro continua sendo seguido de perto' + (e ? ` (dist ${e.dist.toFixed(2)} x ${e.x.toFixed(1)} z ${e.z.toFixed(1)})` : ' (fora do passeio)'));
  await pag.screenshot({ path: path.join(RAIZ, 'dist', 'passeio-carro.png') });
  await pag.keyboard.press('Escape');
  await pag.waitForTimeout(400);
  verificar(!(await estado(pag)), 'Esc sai do passeio');
  verificar(await pag.$eval('#barra-passeio', b => b.classList.contains('oculto')), 'barra some ao sair');
  const depois = await pag.evaluate(() => Mapa.alvoCamera());
  verificar(Math.abs(depois.dist - antes.dist) < .5 && Math.abs(depois.x - antes.x) < .5, 'câmera volta para onde estava');
  // construir com o passeio aberto devolve a câmera para cima (focar sai do passeio)
  await clicar(pag, '#btn-passeio'); await pag.waitForTimeout(300);
  await pag.evaluate(() => Mapa.focar(LINHA_RUA * LARGURA + 3));
  await pag.waitForTimeout(300);
  verificar(!(await estado(pag)), 'focar um lote encerra o passeio');
  verificar(!erros.length, 'sem erros no console: ' + erros.join(' | '));
};

// Todo pedestre da avenida anda de frente: o rosto (+z local) aponta para onde ele se move.
const testeFrente = async nav => {
  const { pag } = await abrirJogo(nav);
  await comecar(pag);
  await pag.waitForTimeout(1200);
  const amostra = () => pag.evaluate(() => Mapa.pedestres());
  const a = await amostra();
  await pag.waitForTimeout(700);
  const b = await amostra();
  let conferidos = 0, errados = 0;
  a.forEach((p, k) => {
    const q = b[k]; if (!q) return;
    const dx = q.x - p.x, dz = q.z - p.z, d = Math.hypot(dx, dz);
    if (d < .002 || d > 1) return; // parado ou deu a volta no fim da calçada
    conferidos++;
    if ((dx * q.fx + dz * q.fz) / d < .7) errados++;
  });
  verificar(conferidos >= 2, `pedestres em movimento conferidos: ${conferidos}`);
  verificar(errados === 0, `pedestres andando de costas: ${errados}`);
};

(async () => { await rodar('Modo passeio', testePasseio); await rodar('Pedestres andam de frente', testeFrente); })();
