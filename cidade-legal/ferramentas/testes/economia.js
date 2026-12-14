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
  verificar(/Arrecadação por hora/.test(txt), 'orçamento mostra a arrecadação por hora');
  // arrecadação do dia: a cada hora entra metade do saldo do mês
  const dia = await pag.evaluate(() => {
    const c = calcular(), antes = s.dinheiro;
    dispatchEvent(new CustomEvent('arrecadar', { detail: { hora: 6 } }));
    const ganho = s.dinheiro - antes;
    const manut = PREDIOS.prefeitura.efeito.manutencao; PREDIOS.prefeitura.efeito.manutencao = 99999;
    const a2 = s.dinheiro; dispatchEvent(new CustomEvent('arrecadar', { detail: { hora: 6 } }));
    PREDIOS.prefeitura.efeito.manutencao = manut;
    return { ganho, esperado: c.saldo < 0 ? 0 : Math.max(120, Math.round(c.saldo / 2)), negativo: s.dinheiro - a2, cabecalho: /\/h\b/.test(document.body.innerText) };
  });
  verificar(dia.ganho > 0 && dia.ganho === dia.esperado, `amanhecer: entram 💰 ${dia.ganho} (metade do saldo do mês, mínimo 120)`);
  verificar(dia.negativo === 0, 'com despesas maiores que a receita, o dia não arrecada');
  verificar(dia.cabecalho, 'painel Construir mostra quanto entra por hora');
  const antesSol = await pag.evaluate(() => { s.dinheiro = 100; Mapa.definirHora(5.97); return s.dinheiro; });
  await pag.waitForFunction(() => s.dinheiro > 100, null, { timeout: 30000 }).catch(() => {});
  const depoisSol = await pag.evaluate(() => s.dinheiro);
  verificar(depoisSol > antesSol, `o relógio da cidade amanhece e o caixa sobe (${antesSol} → ${depoisSol})`);
  const falta = await pag.evaluate(() => {
    s.dinheiro = 10; s.selecionado = 'casa';
    const ac = mapaDeAcesso(), i = s.mapa.findIndex((l, k) => !l && s.bairros[bairroDe(k).id] && temAcesso(k, ac));
    construirEm(i);
    return { msg: document.querySelector('.toast') ? document.querySelector('.toast').textContent : '', sel: s.selecionado, vazio: !s.mapa[i] };
  });
  verificar(/Faltam/.test(falta.msg) && /a cada hora/.test(falta.msg), 'sem caixa, o aviso diz quanto falta e quando o dinheiro entra: ' + falta.msg);
  verificar(falta.sel === 'casa' && falta.vazio, 'a casa continua escolhida para clicar de novo');
  verificar(!erros.length, 'sem erros no console: ' + erros.join(' | '));
});
