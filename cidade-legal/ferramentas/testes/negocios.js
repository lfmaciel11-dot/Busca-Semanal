// Negócios: comércio de rua, praças que evoluem, calçadão, pedidos dos moradores, empresários e eventos surpresa.
const { abrirJogo, comecar, verificar, rodar } = require('./comum');

const NOVOS = ['padaria', 'farmacia', 'acougue', 'petshop', 'salao', 'lavanderia', 'lanchonete', 'sorveteria', 'restaurante', 'bar',
  'camelodromo', 'foodTruck', 'bancaJornal', 'roupas', 'eletronicos', 'oficina', 'pracaCoreto', 'parquinho', 'pracaAlimentacao', 'calcadao'];

rodar('Negócios: comércio, praças, pedidos e surpresas', async nav => {
  const { pag, erros } = await abrirJogo(nav);
  await comecar(pag);
  await pag.waitForTimeout(800);

  // 20 prédios novos com modelo 3D, aula e prova; abas Comércio e Praças no painel
  await pag.waitForFunction(n => n.every(k => Mapa.miniatura(k)), NOVOS, { timeout: 90000 }).catch(() => {});
  const r = await pag.evaluate(n => {
    const falta = n.filter(k => !(PREDIOS[k] && Mapa.miniatura(k) && PREDIOS[k].aula && PREDIOS[k].licenca.length >= 3));
    const abas = ['comercio', 'pracas'].every(id => document.querySelector(`[data-cat="${id}"]`));
    document.querySelector('[data-cat="comercio"]').click();
    const cartoes = document.querySelectorAll('.lista-predios .item-predio').length;
    return { falta, abas, cartoes };
  }, NOVOS);
  verificar(!r.falta.length, `os ${NOVOS.length} prédios novos têm modelo 3D, aula e prova${r.falta.length ? ' (faltam: ' + r.falta.join(', ') + ')' : ''}`);
  verificar(r.abas && r.cartoes >= 16, `o painel Construir tem as abas Comércio e Praças (${r.cartoes} cartões em Comércio)`);

  // prepara um bairro com casas em volta de lotes vazios
  const base = await pag.evaluate(() => {
    s.bairros = Object.fromEntries(BAIRROS.map(b => [b.id, true]));
    const av = lotesAvenida(), ac = mapaDeAcesso();
    const livres = s.mapa.map((l, i) => (!l && !av.has(i) && !emAPP(i) && ac.dist[i] <= DIST_ACESSO && ['central', 'residencial', 'mista'].includes(zonaDe(i)) ? i : -1)).filter(i => i >= 0);
    livres.slice(0, 40).forEach(i => { s.mapa[i] = { tipo: 'casa', nivel: 1 }; });
    s.felicidade = 80; s.reputacao = 10; s.dinheiro = 5000;
    for (let k = 0; k < 4; k++) calcular();
    window.__livres = livres.slice(40);
    return { livres: window.__livres.length };
  });
  verificar(base.livres > 20, `há terrenos livres para os testes (${base.livres})`);

  // calçadão: a loja encostada nele vende 25% mais
  const c = await pag.evaluate(() => {
    const L = window.__livres, par = L.find(i => L.includes(i + 1) && Math.floor(i / LARGURA) === Math.floor((i + 1) / LARGURA));
    s.mapa[par] = { tipo: 'padaria', nivel: 1 };
    const antes = potencialDoLote(par);
    s.mapa[par + 1] = { tipo: 'calcadao', nivel: 1 };
    const depois = potencialDoLote(par);
    window.__padaria = par; window.__calcadao = par + 1;
    window.__livres = L.filter(i => i !== par && i !== par + 1);
    return { antes, depois };
  });
  verificar(Math.abs(c.depois / c.antes - 1.25) < .001, `a padaria encostada no calçadão vende 25% mais (${c.antes.toFixed(1)} → ${c.depois.toFixed(1)})`);

  // loja cresce sozinha com o movimento
  const g = await pag.evaluate(() => {
    const i = window.__padaria, mov = movimentoDoMes(i);
    s.mapa[i].mov = MOV_POR_NIVEL - .01;
    crescerComercio();
    abrirPredio(i); const modal = document.querySelector('.modal').textContent; fecharModal();
    return { mov, nivel: s.mapa[i].nivel, diario: s.diario.some(d => /cresceu com o movimento/.test(d.texto)), modal: /Movimento da loja/.test(modal) };
  });
  verificar(g.mov > 0 && g.nivel === 2 && g.diario, `com movimento (${g.mov.toFixed(2)}/mês), a padaria sobe sozinha para o nível 2 e o Diário anuncia`);
  verificar(g.modal, 'a janela da loja mostra o movimento para crescer');

  // praças: desgaste, praça largada, zeladoria, contrato e evolução com o uso
  const p = await pag.evaluate(() => {
    const i = window.__livres.shift();
    s.mapa[i] = { tipo: 'parquinho', nivel: 1, cons: 45 };
    const felAntes = fatorPraca(s.mapa[i]);
    mesPracas();
    const suja = s.mapa[i].suja, felSuja = fatorPraca(s.mapa[i]);
    const falas = falasDosMoradores().some(f => f.tipo === 'praca');
    abrirPredio(i);
    const modal = document.querySelector('.modal').textContent, temAmpliar = !!document.querySelector('#m-ampliar');
    const din = s.dinheiro; document.querySelector('#m-limpar').click();
    const limpa = !s.mapa[i].suja && s.mapa[i].cons === 100 && s.dinheiro < din;
    const manutAntes = calcular().manut;
    document.querySelector('#m-zeladoria').click();
    const manutDepois = calcular().manut; fecharModal();
    s.mapa[i].uso = USO_POR_NIVEL - 1; mesPracas();
    const nivel = s.mapa[i].nivel;
    s.zeladoria = false;
    return { felAntes, suja, felSuja, falas, modal: /Conservação/.test(modal) && /Praça nível/.test(modal), temAmpliar, limpa, manutAntes, manutDepois, nivel, cons: s.mapa[i].cons };
  });
  verificar(p.suja && p.felSuja < p.felAntes && p.falas, 'praça sem zeladoria se desgasta, fica largada (rende 30% da felicidade) e um morador reclama no balão');
  verificar(p.modal && !p.temAmpliar && p.limpa, 'a janela da praça mostra nível e conservação, sem "Ampliar"; a zeladoria limpa e cobra');
  verificar(p.manutDepois > p.manutAntes && p.nivel === 2 && p.cons === 100, `contrato de zeladoria entra nas despesas (${p.manutAntes} → ${p.manutDepois}) e a praça usada evolui para o nível 2`);

  // pedidos dos moradores: aparecem no balão, são atendidos com recompensa e expiram
  const q = await pag.evaluate(() => {
    s.pop = 80; s.pedidos = [];
    const ped = novoPedido();
    const fala = falasDosMoradores().find(f => f.tipo === 'pedido');
    abrirNecessidades(); const nec = /Pedidos dos moradores/.test(document.querySelector('.modal').textContent); fecharModal();
    const perto = lotesPerto(ped.casa, RAIO_PEDIDO).find(j => !s.mapa[j] && !lotesAvenida().has(j) && !emAPP(j) && !ehAguaLivre(j));
    const din = s.dinheiro, rep = s.reputacao;
    s.mapa[perto] = { tipo: ped.tipo, nivel: 1 };
    verificarMissoes();
    const atendido = !s.pedidos.length && s.dinheiro > din && s.reputacao > rep;
    const p2 = novoPedido(); p2.prazo = s.mes - 1; const rep2 = s.reputacao;
    verificarPedidos(true);
    return { ped: ped && PREDIOS[ped.tipo].nome, fala: fala && fala.solucao === ped.tipo && /faltam/.test(fala.texto), nec, atendido, expirou: !s.pedidos.length && s.reputacao < rep2 };
  });
  verificar(q.ped && q.fala && q.nec, `um morador pede ${q.ped} perto de casa: o pedido aparece no balão e no painel de necessidades`);
  verificar(q.atendido, 'construído o pedido a até 4 quadras, o morador agradece: dinheiro, XP e confiança');
  verificar(q.expirou, 'pedido sem resposta no prazo: o morador desiste e a confiança cai');

  // empresário: proposta com pergunta de Direito; a resposta certa traz a loja construída pela empresa
  const e = await pag.evaluate(() => {
    s.pendentes = []; s.propostasVistas = [];
    let pend = null; for (let k = 0; k < 10 && !pend; k++) pend = novaSurpresa('proposta');
    const d = PROPOSTAS.find(x => x.id === pend.id);
    const antes = conta(s, d.tipo), din = s.dinheiro;
    abrirCaso(pend);
    const modal = document.querySelector('.modal').textContent;
    document.querySelector(`.opcao[data-k="${d.c}"]`).click();
    const fb = document.querySelector('#feedback').textContent; fecharModal();
    return { modal: /Proposta de empresa/.test(modal), tipo: PREDIOS[d.tipo].nome, construiu: conta(s, d.tipo) === antes + 1, pagou: s.dinheiro > din, fb: /dentro da lei/.test(fb), pend: s.pendentes.length };
  });
  verificar(e.modal && e.fb && e.pend === 0, 'a proposta da empresa abre pelo balão ❗, com pergunta de Direito e explicação');
  verificar(e.construiu && e.pagou, `resposta dentro da lei: a empresa constrói ${e.tipo} por conta própria e paga taxas e ISS`);

  // evento surpresa: resposta errada custa confiança
  const v = await pag.evaluate(() => {
    s.pendentes = []; s.ultimoEvento = null;
    let pend = null; for (let k = 0; k < 10 && !pend; k++) pend = novaSurpresa('evento');
    const d = EVENTOS_SURPRESA.find(x => x.id === pend.id), rep = s.reputacao;
    render(); const dica = document.body.textContent.includes('Surpresa na cidade');
    abrirCaso(pend);
    const errada = d.ops.findIndex((o, k) => k !== d.c);
    document.querySelector(`.opcao[data-k="${errada}"]`).click(); fecharModal();
    return { titulo: d.titulo, dica, caiu: s.reputacao < rep };
  });
  verificar(v.dica && v.caiu, `evento surpresa "${v.titulo}": a dica avisa e a decisão fora da lei derruba a confiança`);

  // fim do mês: notícias no jornal e o bar incomoda as casas vizinhas
  const j = await pag.evaluate(() => {
    s.noticias = [{ t: 'Teste de notícia do comércio', sub: '...', ic: '📰' }];
    const jornal = montarJornal(calcular(), 10);
    return { jornal: jornal.manchetes.some(m => /Teste de notícia/.test(m.t)), bar: INCOMODO.bar === 1 && USO_PERMITIDO.bar.join() === 'central,mista' };
  });
  verificar(j.jornal, 'as notícias de lojas, praças e pedidos entram no Jornal da cidade');
  verificar(j.bar, 'o bar só é permitido nas zonas central e mista e incomoda as casas ao lado (lei do sossego)');

  // o mês passa sem erros com tudo isso no mapa
  await pag.evaluate(() => { s.pendentes = []; proximoMes(); proximoMes(); });
  await pag.waitForTimeout(1500);
  await pag.screenshot({ path: process.env.SHOT || '/tmp/negocios.png' });
  verificar(!erros.length, `sem erros no console${erros.length ? ': ' + erros.join(' | ') : ''}`);
});
