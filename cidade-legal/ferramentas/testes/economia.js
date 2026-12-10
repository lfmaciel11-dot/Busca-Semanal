// Economia: comércio depende de moradores, curva de Laffer, serviços cobrados aos poucos, repasses e empréstimo.
const { abrirJogo, comecar, verificar, rodar } = require('./comum');

rodar('Economia e caixa', async nav => {
  const { pag, erros } = await abrirJogo(nav);
  await comecar(pag);
  const r = await pag.evaluate(() => {
    const livres = () => s.mapa.map((l, i) => (!l && s.bairros[bairroDe(i).id] && beiraRua(i)) ? i : -1).filter(i => i >= 0);
    const out = {};
    // cidade só de lojas: falta clientela
    livres().slice(0, 8).forEach(i => { s.mapa[i] = { tipo: 'mercado', nivel: 1 }; });
    out.soLojas = calcular().demanda;
    // com moradores, o comércio volta a faturar
    livres().slice(0, 30).forEach(i => { s.mapa[i] = { tipo: 'casa', nivel: 1 }; });
    out.comMoradores = calcular().demanda;
    // Laffer: IPTU no máximo arrecada menos que um aumento moderado
    out.laffer = [1, 1.5, 2, 3].map(v => fatorAliquota('iptu', v));
    // serviços: a perda de felicidade é gradual (uma cidade pequena sem escola perde pouco)
    const c = calcular();
    out.faltas = c.faltas.length; out.repasses = c.repasses; out.saldo = c.saldo; out.receita = c.receita; out.manut = c.manut;
    // empréstimo
    const antes = s.dinheiro; contratarEmprestimo(c);
    out.emprestimo = { recebido: s.dinheiro - antes, parcela: s.emprestimo.parcela, restantes: s.emprestimo.restantes, saldoDepois: calcular().saldo };
    return out;
  });
  verificar(r.soLojas < .6, `só lojas: comércio fatura ${Math.round(r.soLojas * 100)}% (falta clientela)`);
  verificar(r.comMoradores > r.soLojas, `com moradores o comércio fatura mais (${Math.round(r.comMoradores * 100)}%)`);
  verificar(r.laffer[1] > r.laffer[0] && r.laffer[3] < r.laffer[1] && r.laffer[3] < r.laffer[2], 'curva de Laffer: IPTU máximo arrecada menos que o moderado ' + r.laffer.map(x => x.toFixed(2)).join(' / '));
  verificar(r.repasses.fpm > 20, `FPM entra no caixa (${r.repasses.fpm})`);
  verificar(r.saldo === r.receita - r.manut, 'saldo = receita (impostos + repasses) − manutenção');
  verificar(r.emprestimo.recebido >= 300 && r.emprestimo.restantes === 12, `empréstimo liberado: +${r.emprestimo.recebido} em 12x de ${r.emprestimo.parcela}`);
  verificar(r.emprestimo.saldoDepois === r.saldo - r.emprestimo.parcela, 'parcela entra na previsão do mês');
  // passa o mês: parcela é paga
  const depois = await pag.evaluate(() => { document.querySelectorAll('.modal').forEach(m => m.classList.add('oculto')); proximoMes(); return s.emprestimo && s.emprestimo.restantes; });
  verificar(depois === 11, 'uma parcela paga ao passar o mês');
  // painel do orçamento abre com o balanço
  await pag.evaluate(() => abrirOrcamento());
  const txt = await pag.$eval('#modal-caixa', e => e.textContent);
  verificar(/FPM/.test(txt) && /Previsão do próximo mês/.test(txt) && /parcela/i.test(txt), 'orçamento mostra repasses, parcela e previsão');
  verificar(!erros.length, 'sem erros no console: ' + erros.join(' | '));
});
