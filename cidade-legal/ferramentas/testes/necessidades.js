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
    const escolaPerto = s.mapa.map((l, i) => (!l && s.bairros[bairroDe(i).id] && temAcesso(i) ? i : -1)).filter(i => i >= 0).sort((x, y) => dist(x) - dist(y))[0];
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
    const d = distanciaPorTerra([esc]); // dentro do alcance andando por terra
    const livres = s.mapa.map((l, i) => (!l && temAcesso(i) && d[i] <= 5) ? i : -1).filter(i => i >= 0);
    livres.slice(0, 24).forEach(i => { s.mapa[i] = { tipo: 'casa', nivel: 1 }; });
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

  // casa perto da escola lotada: a fala diz que a escola está cheia (e não que não existe escola) e mostra qual é
  const lot = await pag.evaluate(() => {
    const esc = s.mapa.findIndex(t => t && t.tipo === 'escola'), orig = window.calcular;
    // os outros serviços (sem prédio nenhum) faltam mais e ocupariam os balões: aqui só a escola importa
    window.calcular = (...a) => { const c = orig(...a); c.faltas = c.faltas.filter(k => k === 'educacao'); return c; };
    let f; try { f = falasDosMoradores().find(x => x.servico === 'educacao'); } finally { window.calcular = orig; }
    if (!f) return { achou: false };
    abrirFala(f); const html = document.querySelector('.modal').textContent;
    const botao = !!document.getElementById('m-fala-lotado'); fecharModal();
    return { achou: true, lotado: f.lotado, esc, texto: f.texto, lei: f.lei, html, botao };
  });
  verificar(lot.achou && lot.lotado === lot.esc && /lotada/.test(lot.texto) && /ECA, art\. 53, V/.test(lot.lei),
    `casa ao alcance de escola cheia reclama de escola lotada, não de falta de escola ("${lot.texto}")`);
  verificar(lot.botao && /atende \d+ pessoas/.test(lot.html) && /amplie/.test(lot.html), 'a fala mostra quantas vagas a escola tem e como resolver (ampliar ou construir outra)');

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
  // acesso: prédio longe de rua (ou do outro lado do rio sem ponte) não pode ser construído e, se existir, não funciona
  const ac = await pag.evaluate(() => {
    s.mapa = s.mapa.map(t => (t && ['casa', 'fabrica', 'escola'].includes(t.tipo) ? null : t));
    const m = mapaDeAcesso(), longe = s.mapa.findIndex((t, i) => !t && m.dist[i] > DIST_ACESSO && m.dist[i] < Infinity);
    const dinheiro = s.dinheiro; s.selecionado = 'casa';
    construirEm(longe, PREDIOS.casa.custo);
    const bloqueou = !s.mapa[longe] && s.dinheiro === dinheiro;
    s.mapa[longe] = { tipo: 'casa', nivel: 1 }; s.felicidade = 100;
    const c = calcular();
    // terra do outro lado da água: a distância por terra não atravessa o rio (só a ponte)
    const agua = s.mapa.findIndex((t, i) => t && t.tipo === 'agua' && i % LARGURA > 0 && i % LARGURA < LARGURA - 1
      && !(s.mapa[i - 1] && s.mapa[i - 1].tipo === 'agua') && s.mapa[i + 1] && s.mapa[i + 1].tipo === 'agua' && !(s.mapa[i + 2] && s.mapa[i + 2].tipo === 'agua'));
    let rio = null;
    if (agua >= 0) { const d = distanciaPorTerra([agua - 1]); rio = d[agua + 2]; }
    const fala = falasDosMoradores().find(x => x.tipo === 'acesso');
    return { bloqueou, semAcesso: c.semAcesso.includes(longe), pop: c.pop, renda: rendaDoLote(longe), fala: fala && fala.tile === longe && fala.solucao === 'ruaLocal', rio };
  });
  verificar(ac.bloqueou, 'não deixa construir longe de qualquer rua ligada à cidade');
  verificar(ac.semAcesso && ac.pop === 0 && ac.renda === 0, `prédio sem acesso não tem moradores nem renda (pop ${ac.pop}, renda ${ac.renda})`);
  verificar(ac.fala, 'morador do prédio isolado pede uma rua até ele');
  await pag.evaluate(() => { fecharModal(); document.getElementById('btn-necessidades').click(); });
  await pag.waitForTimeout(300);
  const painel2 = await pag.evaluate(() => document.querySelector('.modal:not(.oculto)').innerText);
  verificar(/Acesso por rua/.test(painel2) && /6\.766/.test(painel2), 'o painel mostra o prédio isolado e a Lei 6.766/1979');
  verificar(ac.rio === null || ac.rio > 3, `a distância por terra contorna o rio pela ponte (margens a ${ac.rio} passos)`);

  // ponte local num rio de 2 lotes: os dois pedaços seguem a direção da rua (nenhum fica atravessado)
  const pontes = await pag.evaluate(() => {
    const T = j => s.mapa[j] && s.mapa[j].tipo, out = [];
    for (let i = LARGURA * 2; i < LARGURA * (ALTURA - 3) && out.length < 1; i++)
      if (T(i) === 'agua' && T(i + LARGURA) === 'agua' && !s.mapa[i - LARGURA] && T(i - 1) === 'agua' && T(i + 1) === 'agua') {
        s.mapa[i - LARGURA] = { tipo: 'ruaLocal', nivel: 1 }; s.mapa[i] = { tipo: 'ponteLocal', nivel: 1 }; s.mapa[i + LARGURA] = { tipo: 'ponteLocal', nivel: 1 };
        out.push(Mapa.orientacaoPonte(i), Mapa.orientacaoPonte(i + LARGURA));
      }
    for (let i = LARGURA; i < LARGURA * (ALTURA - 1) && out.length < 4; i++) {
      const c = i % LARGURA; if (c < 1 || c > LARGURA - 3) continue;
      if (T(i) === 'agua' && T(i + 1) === 'agua' && !s.mapa[i - 1] && T(i - LARGURA) === 'agua' && T(i + LARGURA) === 'agua') {
        s.mapa[i - 1] = { tipo: 'ruaLocal', nivel: 1 }; s.mapa[i] = { tipo: 'ponteLocal', nivel: 1 }; s.mapa[i + 1] = { tipo: 'ponteLocal', nivel: 1 };
        out.push(Mapa.orientacaoPonte(i), Mapa.orientacaoPonte(i + 1));
      }
    }
    return out.join('');
  });
  verificar(pontes === 'vvhh', `ponte de 2 lotes segue a rua nos dois pedaços (${pontes})`);
  // visão de energia (rede): não pinta a cidade inteira de verde, só moradias e prédios
  const rede = await pag.evaluate(() => {
    const ac = mapaDeAcesso(), i = s.mapa.findIndex((t, k) => !t && temAcesso(k, ac));
    s.mapa[i] = { tipo: 'usina', nivel: 1 };
    const pint = Mapa.visao('energia').pintados, vazios = s.mapa.filter(t => !t).length, alvo = s.mapa.filter(t => t && (RESIDENCIAIS.includes(t.tipo) || t.tipo === 'usina')).length;
    Mapa.visao(null);
    return { pint, vazios, alvo };
  });
  verificar(rede.pint <= rede.alvo + 5 && rede.pint < rede.vazios / 4, `visão de energia pinta só moradias e usinas (${rede.pint} lotes; ${rede.vazios} terrenos vazios ficam sem cor)`);
  verificar(!erros.length, 'sem erros no console: ' + erros.join(' | '));
});
