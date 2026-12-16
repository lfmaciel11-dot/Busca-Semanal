// Zoneamento, saneamento e zona rural: distâncias do saneamento, usos incômodos, Plano Diretor e visão no mapa.
const { abrirJogo, comecar, verificar, rodar } = require('./comum');

rodar('Zoneamento e saneamento', async nav => {
  const { pag, erros } = await abrirJogo(nav);
  await comecar(pag);
  await pag.waitForTimeout(800);

  const r = await pag.evaluate(() => {
    s.bairros = Object.fromEntries(BAIRROS.map(b => [b.id, true]));
    const ac = mapaDeAcesso();
    // terreno vazio, com rua, fora da APP, com os vizinhos (raio 3) também vazios: o teste controla tudo em volta
    const av = lotesAvenida(), ok = j => j >= 0 && !s.mapa[j] && ac.dist[j] <= DIST_ACESSO && !emAPP(j) && !av.has(j);
    const livre = (zona, excluir = []) => s.mapa.findIndex((l, i) => ok(i) && zonaDe(i) === zona && !excluir.includes(i)
      && vizinhos(i, 2).every(j => !s.mapa[j] || ['ruaLocal', 'rua'].includes(s.mapa[j].tipo)));
    const res = {};
    // 1) saneamento (a regra de distância, que vem depois da checagem de rua): aterro e esgoto não ficam colados nas casas (com ou sem Plano Diretor)
    // casa com os lotes de teste em volta (a 2 lotes, na diagonal e a 3) vazios e com rua
    const perto = c => { const L = Math.floor(c / LARGURA), C = c % LARGURA; return (dr, dc) => (C + dc >= 0 && C + dc < LARGURA ? (L + dr) * LARGURA + C + dc : -1); };
    const vazio = j => j >= 0 && !s.mapa[j] && !emAPP(j) && !av.has(j);
    const casa = s.mapa.findIndex((l, i) => vazio(i) && ['central', 'residencial'].includes(zonaDe(i)) && [[0, 2], [1, 1], [0, 3], [2, 3]].every(([a, b]) => vazio(perto(i)(a, b)))
      && vizinhos(perto(i)(0, 3), 2).every(j => j === i || !s.mapa[j] || ['ruaLocal', 'rua'].includes(s.mapa[j].tipo)));
    res.achouCasa = casa >= 0;
    const ao = perto(casa);
    s.mapa[casa] = { tipo: 'casa', nivel: 1 };
    res.aterroColado = motivoZoneamento(ao(0, 2), 'aterro');
    res.esgotoColado = motivoZoneamento(ao(1, 1), 'esgoto');
    res.esgotoLonge = motivoZoneamento(ao(0, 2), 'esgoto');
    s.mapa[ao(0, 3)] = { tipo: 'esgoto', nivel: 1 };
    res.aguaPertoEsgoto = motivoZoneamento(ao(2, 3), 'estacaoAgua');
    s.mapa[ao(0, 3)] = null;
    // 2) indústria no bairro residencial: antes do Plano Diretor pode (com aviso); a casa vizinha reclama e a felicidade cai
    const ind = livre('residencial');
    res.indAntes = motivoBloqueio(ind, 'industria', true);
    res.aviso = avisoZoneamento(ind, 'industria');
    const vizinha = vizinhos(ind, 1).find(j => !s.mapa[j] && !emAPP(j) && !lotesAvenida().has(j));
    s.mapa[vizinha] = { tipo: 'casa', nivel: 1 };
    s.reputacao = 0; for (let k = 0; k < 4; k++) calcular();
    const felSem = calcular().fel;
    s.mapa[ind] = { tipo: 'industria', nivel: 1 };
    for (let k = 0; k < 4; k++) calcular();
    const c = calcular();
    res.conflitos = c.conflitos.length; res.felSem = felSem; res.felCom = c.fel;
    const orig = window.calcular; window.calcular = (...a) => { const x = orig(...a); x.faltas = []; return x; };
    try { res.fala = (falasDosMoradores().find(f => f.tipo === 'zoneamento') || {}); } finally { window.calcular = orig; }
    res.fala = { emoji: res.fala.emoji, texto: res.fala.texto, lei: res.fala.lei, acao: res.fala.acao };
    // 3) com o Plano Diretor aprovado, o zoneamento é lei: indústria fora da ZI é proibida; na ZI pode
    s.planos = s.planos || {}; s.planos.diretor = { fase: 'aprovado', aprovado: s.mes };
    const ind2 = livre('residencial', [ind]);
    res.indDepois = motivoBloqueio(ind2, 'industria', true);
    res.indNaZI = motivoBloqueio(livre('industrial'), 'industria', true);
    res.casaNaZI = motivoBloqueio(livre('industrial'), 'casa', true);
    res.pecuariaCentro = motivoBloqueio(s.mapa.findIndex((l, i) => ok(i) && zonaDe(i) === 'central'), 'pecuaria', true);
    res.pecuariaRural = motivoBloqueio(livre('rural'), 'pecuaria', true);
    res.avisoDepois = avisoZoneamento(ind2, 'industria');
    // 4) zona rural: nada de prédio de apartamentos, mas casa de sítio pode
    res.condRural = motivoBloqueio(livre('rural'), 'condominio', true);
    res.casaRural = motivoBloqueio(livre('rural'), 'casa', true);
    return res;
  });
  if (process.env.DEPURAR) console.log(JSON.stringify(r, null, 1));
  verificar(/Aterro sanitário/.test(r.aterroColado) && /NBR 13896/.test(r.aterroColado), 'aterro a 2 lotes de uma casa é proibido (Lei 12.305/2010, NBR 13896)');
  verificar(/esgoto/.test(r.esgotoColado) && r.esgotoLonge === '', 'estação de esgoto colada na casa não pode; com 1 lote livre entre elas, pode');
  verificar(/captação de água/.test(r.aguaPertoEsgoto), 'captação de água perto do esgoto é proibida (água potável)');
  verificar(r.indAntes === '' && /fora da zona/.test(r.aviso), 'sem Plano Diretor, a indústria no bairro residencial é construída com aviso');
  verificar(r.conflitos > 0 && r.felCom < r.felSem, `a casa vizinha da indústria fica incomodada e a felicidade cai (${r.felSem} → ${r.felCom})`);
  verificar(r.fala.emoji === '🏭' && /art\. 2º, VI, "b"/.test(r.fala.lei) && r.fala.acao === 'gestao', `o morador reclama da indústria e aponta o Plano Diretor ("${r.fala.texto}")`);
  verificar(/Plano Diretor aprovado/.test(r.indDepois) && r.indNaZI === '' && r.avisoDepois === '', 'com o Plano Diretor aprovado, indústria fora da Zona Industrial é proibida; dentro dela, pode');
  verificar(/Plano Diretor/.test(r.casaNaZI) && /Plano Diretor/.test(r.pecuariaCentro) && r.pecuariaRural === '', 'moradia na Zona Industrial e curral no Centro são proibidos; curral na zona rural, pode');
  verificar(/6\.766/.test(r.condRural) && r.casaRural === '', 'na zona rural não há prédio de apartamentos (Lei 6.766/1979, art. 3º), mas casa de sítio pode');

  // visão do zoneamento: pinta as zonas e marca em vermelho a indústria antiga que ficou fora da zona
  const visao = await pag.evaluate(() => { escolherVisao('zonas'); const leg = document.getElementById('legenda-visao').textContent; const v = Mapa.visao('zonas'); escolherVisao(''); return { leg, ...v }; });
  verificar(/Zoneamento/.test(visao.leg) && /ZEIS/.test(visao.leg) && visao.pintados > 100 && visao.semAtendimento > 0, `visão 🗺️ Zoneamento pinta ${visao.pintados} lotes e marca ${visao.semAtendimento} com problema`);

  verificar(erros.length === 0, 'sem erros no console' + (erros.length ? ': ' + erros.slice(0, 3).join(' | ') : ''));
});
