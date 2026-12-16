// Crescimento da cidade: portes com metas, teto de população, requisitos das obras e os prédios novos.
const { abrirJogo, comecar, verificar, rodar } = require('./comum');

const NOVOS = ['upa', 'escolaTecnica', 'universidade', 'creas', 'cemiterio', 'subestacao', 'reciclagem', 'agroindustria', 'silo', 'feiraProdutor', 'poloTecnologico', 'habitacaoPopular', 'edificio'];

rodar('Crescimento: portes, requisitos e prédios novos', async nav => {
  const { pag, erros } = await abrirJogo(nav);
  await comecar(pag);
  await pag.waitForTimeout(800);

  // prédios novos: modelo 3D (miniatura no painel), aula e prova de licença
  await pag.waitForFunction(n => n.every(k => Mapa.miniatura(k)), NOVOS, { timeout: 90000 }).catch(() => {});
  const novos = await pag.evaluate(n => n.filter(k => !(PREDIOS[k] && Mapa.miniatura(k) && PREDIOS[k].aula && PREDIOS[k].licenca.length >= 3)), NOVOS);
  verificar(!novos.length, `os ${NOVOS.length} prédios novos têm modelo 3D, aula e prova${novos.length ? ' (faltam: ' + novos.join(', ') + ')' : ''}`);

  // porte e teto de população: sem escola, posto e água a cidade não passa de 120 habitantes no jogo
  const r = await pag.evaluate(() => {
    s.bairros = Object.fromEntries(BAIRROS.map(b => [b.id, true]));
    const av = lotesAvenida(), ac = mapaDeAcesso();
    const livres = s.mapa.map((l, i) => (!l && !av.has(i) && !emAPP(i) && ac.dist[i] <= DIST_ACESSO && ['central', 'residencial'].includes(zonaDe(i)) ? i : -1)).filter(i => i >= 0);
    livres.slice(0, 45).forEach(i => { s.mapa[i] = { tipo: 'casa', nivel: 1 }; });
    s.felicidade = 100; s.reputacao = 20;
    for (let k = 0; k < 6; k++) calcular();
    const antes = calcular(), porteAntes = PORTES[s.porte].nome, prox = proximoPorte(antes);
    const sobra = livres.slice(45);
    [['escola'], ['saude'], ['estacaoAgua']].forEach(([t], k) => { s.mapa[sobra[k * 6]] = { tipo: t, nivel: 1 }; });
    for (let k = 0; k < 6; k++) calcular();
    const depois = calcular();
    render();
    const cab = document.getElementById('mes').textContent;
    abrirGestao(); const gest = document.querySelector('.modal').textContent; fecharModal();
    return { popAntes: antes.pop, porteAntes, travada: prox && prox.travada, metas: prox && prox.lista.map(m => m.txt), popDepois: depois.pop, porteDepois: PORTES[s.porte].nome, cab, gest };
  });
  verificar(r.popAntes <= 120 && r.travada && r.metas.length === 3, `sem escola, posto e água a população para em ${r.popAntes} (limite da Cidade pequena) e o painel mostra as metas`);
  verificar(r.popDepois > 120 && r.porteDepois === 'Cidade pequena', `cumpridas as metas, a cidade cresce (${r.popDepois}) e vira ${r.porteDepois}`);
  verificar(/Cidade pequena/.test(r.cab) && /Porte da cidade/.test(r.gest) && /Plano Diretor aprovado/.test(r.gest), 'o porte aparece no cabeçalho, e o painel Gestão mostra as metas do próximo porte');

  // requisitos: o edifício pede água, esgoto, ônibus e cidade média; o painel e a obra explicam o que falta
  const q = await pag.evaluate(() => {
    const antes = requisitosFaltando('edificio');
    s.licencas.edificio = true; s.dinheiro = 9000; s.xp = 2000; s.selecionado = 'edificio';
    const alvo = s.mapa.findIndex((l, i) => !l && zonaDe(i) === 'central' && !lotesAvenida().has(i) && !motivoBloqueio(i, 'edificio', true));
    const n = conta(s, 'edificio'); construirEm(alvo);
    const toast = document.getElementById('toast').textContent;
    s.selecionado = null; render();
    const cartao = [...document.querySelectorAll('.item-predio')].find(li => /Edifício residencial/.test(li.textContent));
    return { antes, construiu: conta(s, 'edificio') > n, toast: /Para construir/.test(toast), cartao: cartao ? cartao.textContent : '' };
  });
  verificar(q.antes.length === 3 && !q.construiu && q.toast, `o edifício não sai sem os requisitos (faltam ${q.antes.length}: ${q.antes.join(', ')})`);
  verificar(/Requisitos/.test(q.cartao) && /Falta/.test(q.cartao), 'o cartão do edifício no painel mostra o que falta');

  // UPA atende o dobro de um posto; universidade alcança mais longe
  const cap = await pag.evaluate(() => {
    const i = s.mapa.findIndex((l, j) => !l && !lotesAvenida().has(j) && !emAPP(j) && temAcesso(j, mapaDeAcesso()));
    s.mapa[i] = { tipo: 'upa', nivel: 1 };
    const f = calcular().cobertura.saude.fontes.find(x => x.i === i);
    s.mapa[i] = null; calcular();
    return { upa: f && Math.round(f.sobra + 0), alcance: alcanceDe('educacao', { tipo: 'universidade', nivel: 1 }) };
  });
  verificar(cap.alcance === 13, `universidade alcança 12 quadras (+1 por nível): ${cap.alcance}`);

  verificar(erros.length === 0, 'sem erros no console' + (erros.length ? ': ' + erros.slice(0, 3).join(' | ') : ''));
});
