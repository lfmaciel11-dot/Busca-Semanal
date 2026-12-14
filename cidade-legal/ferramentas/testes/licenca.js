// Fluxo principal pela interface: aula → prova da licença → "Construir agora" → clique num terreno.
const { abrirJogo, comecar, verificar, rodar } = require('./comum');

// cliques pelo DOM: o seletor do Playwright usa RegExp e trava quando o teste simula um navegador antigo
const clicar = (pag, sel) => pag.evaluate(q => document.querySelector(q).click(), sel);

async function licencaEConstrucao(pag, tipo = 'casa') {
  await pag.evaluate(t => { s.dinheiro = Math.max(s.dinheiro, 5000); abrirAula(t, true); }, tipo);
  await clicar(pag, '#m-prova');
  for (let k = 0; k < 10; k++) {
    const prox = await pag.$('#m-prox');
    if (prox) { await clicar(pag, '#m-prox'); await pag.waitForTimeout(80); continue; }
    if (await pag.$('#m-ok')) break;
    const certa = await pag.evaluate(t => {
      const titulo = document.querySelector('#modal-caixa h2').textContent;
      const q = PREDIOS[t].licenca.find(x => x.p === titulo);
      return q ? q.c : null;
    }, tipo);
    if (certa === null) break;
    await clicar(pag, `#modal-caixa .opcao[data-i="${certa}"]`);
    await pag.waitForTimeout(80);
  }
  await clicar(pag, '#m-ok');
  await pag.waitForTimeout(200);
  const alvo = await pag.evaluate(() => {
    const ac = mapaDeAcesso(); // só terreno com acesso por rua pode ser construído
    for (let i = 0; i < s.mapa.length; i++) {
      if (s.mapa[i] || !liberado(i) || !temAcesso(i, ac)) continue;
      const p = Mapa.posTela(i, true);
      if (p && Mapa.loteNoPonto(p.x, p.y) === i) return { i, x: p.x, y: p.y };
    }
  });
  const caixa = await pag.$eval('#mapa', c => { const r = c.getBoundingClientRect(); return { x: r.left, y: r.top }; });
  await pag.mouse.click(caixa.x + alvo.x, caixa.y + alvo.y);
  await pag.waitForTimeout(300);
  return { lote: alvo.i, construido: await pag.evaluate(([i, t]) => !!(s.mapa[i] && s.mapa[i].tipo === t), [alvo.i, tipo]) };
}
module.exports = { licencaEConstrucao };

if (require.main === module) rodar('Licença e construção pela interface', async nav => {
  const { pag, erros } = await abrirJogo(nav);
  await comecar(pag);
  const r = await licencaEConstrucao(pag);
  verificar(await pag.evaluate(() => !!s.licencas.casa), 'licença da casa concedida');
  verificar(r.construido, `casa construída no lote ${r.lote} com um clique`);
  verificar(erros.length === 0, 'sem erros ' + erros.join(' | '));
});
