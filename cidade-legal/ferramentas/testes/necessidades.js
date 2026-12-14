// Necessidades da cidade: cobertura dos serviços por alcance e capacidade, população real, trabalho e o painel.
const { abrirJogo, comecar, verificar, rodar } = require('./comum');

rodar('Necessidades da cidade', async nav => {
  const { pag, erros } = await abrirJogo(nav);
  await comecar(pag);
  await pag.waitForTimeout(800);

  // casas num canto e uma escola longe delas: quem mora perto é atendido, quem mora longe não
  const r = await pag.evaluate(() => {
    s.bairros = Object.fromEntries(BAIRROS.map(b => [b.id, true]));
    const livres = s.mapa.map((l, i) => (!l && beiraRua(i)) ? i : -1).filter(i => i >= 0);
    const lin = i => Math.floor(i / LARGURA), col = i => i % LARGURA;
    const a = livres[0], perto = livres.filter(i => Math.hypot(lin(i) - lin(a), col(i) - col(a)) <= 3).slice(0, 10);
    const longe = livres.filter(i => Math.hypot(lin(i) - lin(a), col(i) - col(a)) >= 12);
    perto.forEach(i => { s.mapa[i] = { tipo: 'casa', nivel: 1 }; });
    s.felicidade = 100; s.mapa[longe[0]] = { tipo: 'escola', nivel: 1 };
    for (let k = 0; k < 5; k++) calcular();
    const c = calcular(), edu = c.cobertura.educacao;
    const dist = i => Math.max(...perto.map(j => Math.hypot(lin(i) - lin(j), col(i) - col(j)))); // longe da casa mais distante
    const escolaPerto = s.mapa.map((l, i) => (!l && s.bairros[bairroDe(i).id] ? i : -1)).filter(i => i >= 0).sort((x, y) => dist(x) - dist(y))[0];
    s.mapa[longe[0]] = null; s.mapa[escolaPerto] = { tipo: 'escola', nivel: 1 };
    for (let k = 0; k < 5; k++) calcular();
    const c2 = calcular();
    const popCap = perto.length * PREDIOS.casa.efeito.pop;
    return { semLonge: Math.round(edu.sem), total: Math.round(edu.total), semPerto: Math.round(c2.cobertura.educacao.sem), pop: c2.pop, totalReal: Math.round(c2.cobertura.educacao.total), popCap,
      faltaLonge: c.faltas.includes('educacao') };
  });
  verificar(r.faltaLonge && r.semLonge === r.total, `escola longe não atende ninguém: ${r.semLonge} de ${r.total} sem escola`);
  verificar(r.semPerto === 0, `escola perto atende todas as casas (${r.semPerto} sem escola)`);
  verificar(r.totalReal <= r.popCap && Math.abs(r.totalReal - r.pop) <= 2, `a necessidade conta a população real (${r.totalReal}) e não a capacidade das casas (${r.popCap})`);

  // capacidade: uma escola só atende ~60 pessoas; o resto fica "perto, mas sem vaga"
  const cap = await pag.evaluate(() => {
    const esc = s.mapa.findIndex(t => t && t.tipo === 'escola'), lin = Math.floor(esc / LARGURA), col = esc % LARGURA;
    const livres = s.mapa.map((l, i) => (!l && Math.hypot(Math.floor(i / LARGURA) - lin, i % LARGURA - col) <= 4) ? i : -1).filter(i => i >= 0);
    livres.slice(0, 16).forEach(i => { s.mapa[i] = { tipo: 'casa', nivel: 1 }; });
    s.felicidade = 100; const c = calcular();
    return { total: Math.round(c.cobertura.educacao.total), sem: Math.round(c.cobertura.educacao.sem), atendidos: Math.round(c.cobertura.educacao.atendidos) };
  });
  verificar(cap.atendidos <= 60 && cap.sem > 0, `escola lotada: atende ${cap.atendidos}, ${cap.sem} ficam sem vaga`);

  // os balões de "falta escola" saem das casas sem atendimento
  const balao = await pag.evaluate(() => {
    for (let k = 0; k < 8; k++) calcular(); // a felicidade muda a ocupação: deixa a conta assentar
    const c = calcular(), f = falasDosMoradores().filter(x => x.tipo === 'servico');
    return { n: f.length, ok: f.every(x => c.cobertura[x.servico].lotes.some(l => l.i === x.tile && l.falta >= 1)) };
  });
  verificar(balao.n > 0 && balao.ok, `balões de falta de serviço nas casas sem aquele atendimento (${balao.n})`);

  // trabalho: muitas casas e nenhuma vaga = desemprego; muitas empresas e poucas casas = falta mão de obra
  const trab = await pag.evaluate(() => {
    const c = calcular();
    const desemprego = { taxa: c.emprego.taxa, fala: falasDosMoradores().some(x => x.tipo === 'emprego') };
    const casas = s.mapa.map((t, i) => (t && t.tipo === 'casa' ? i : -1)).filter(i => i >= 0);
    casas.slice(2).forEach(i => { s.mapa[i] = { tipo: 'fabrica', nivel: 1 }; });
    const c2 = calcular();
    return { desemprego, fator: c2.emprego.fator, abertas: c2.emprego.abertas, fala: falasDosMoradores().some(x => x.tipo === 'maoDeObra') };
  });
  verificar(trab.desemprego.taxa > .1 && trab.desemprego.fala, `casas sem vagas: ${Math.round(trab.desemprego.taxa * 100)}% de desemprego e morador pedindo emprego`);
  verificar(trab.fator < 1 && trab.abertas > 0 && trab.fala, `empresas sem trabalhadores produzem menos (fator ${trab.fator.toFixed(2)}, ${trab.abertas} vagas abertas)`);

  // painel e camada de cobertura
  await pag.evaluate(() => { render(); document.getElementById('btn-necessidades').click(); });
  await pag.waitForTimeout(400);
  const painel = await pag.evaluate(() => { const m = document.querySelector('.modal:not(.oculto)'); return m ? m.innerText : ''; });
  verificar(/Necessidades da cidade/.test(painel) && /Trabalho/.test(painel) && /CF, art/.test(painel), 'botão 📋 abre o painel de necessidades com a lei de cada item');
  const leg = await pag.evaluate(() => { const b = document.querySelector('[data-ver]'); if (!b) return ''; b.click(); return document.getElementById('legenda-visao').innerText; });
  verificar(/Cobertura de/.test(leg) && /sem vaga/.test(leg), '"Ver no mapa" liga a camada de cobertura com a legenda');
  verificar(!erros.length, 'sem erros no console: ' + erros.join(' | '));
});
