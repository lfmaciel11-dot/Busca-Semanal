// Região: mapa maior com áreas novas, municípios vizinhos, parcerias e disputas com os vizinhos.
const { abrirJogo, comecar, verificar, rodar } = require('./comum');

rodar('Região: mapa maior, vizinhos e parcerias', async nav => {
  const { pag, erros } = await abrirJogo(nav);
  await comecar(pag);
  await pag.waitForTimeout(800);

  // mapa maior: 40×30, todo lote pertence a um bairro, avenidas e rio seguem até as bordas novas
  const m = await pag.evaluate(() => {
    const semBairro = s.mapa.map((l, i) => i).filter(i => { const r = Math.floor(i / LARGURA), c = i % LARGURA; return !BAIRROS.some(b => r >= b.r0 && r <= b.r1 && c >= b.c0 && c <= b.c1); });
    const rua = (r, c) => s.mapa[r * LARGURA + c] && ['rua', 'ponte'].includes(s.mapa[r * LARGURA + c].tipo);
    const agua = r => s.mapa.slice(r * LARGURA, (r + 1) * LARGURA).some(l => l && ['agua', 'ponte'].includes(l.tipo));
    return { L: LARGURA, A: ALTURA, n: s.mapa.length, semBairro: semBairro.length, leste: rua(13, 39), sul: rua(29, 16), rio: agua(29),
      novos: ['logistico', 'horizonte', 'varzea', 'distrito'].map(id => BAIRROS.find(b => b.id === id)).filter(Boolean).map(b => [b.id, zonaDe(b.r0 * LARGURA + b.c0)]) };
  });
  verificar(m.L === 40 && m.A === 30 && m.n === 1200 && !m.semBairro, `o mapa tem 40×30 lotes e todos pertencem a um bairro (${m.semBairro} sem bairro)`);
  verificar(m.leste && m.sul && m.rio, 'as avenidas chegam às bordas novas a leste e ao sul, e o rio atravessa a área nova');
  verificar(m.novos.length === 4 && m.novos.map(x => x[1]).join() === 'industrial,mista,rural,mista', `4 áreas novas com zona definida: ${m.novos.map(x => x.join(' = ')).join(', ')}`);

  // áreas novas só abrem com o porte pedido
  const b = await pag.evaluate(() => {
    s.dinheiro = 50000; render();
    const trava = bairroTravado(BAIRROS.find(x => x.id === 'logistico'));
    const aba = document.getElementById('aba-bairros').textContent;
    abrirBairro(BAIRROS.find(x => x.id === 'logistico'));
    const botao = !!document.querySelector('#m-comprar'); fecharModal();
    return { trava: trava && trava.nome, aba: /Abre quando a cidade for/.test(aba), botao, regiao: !!document.querySelector('#aba-bairros [data-abrir-regiao]') };
  });
  verificar(b.trava === 'Cidade pequena' && b.aba && !b.botao, 'o Polo Logístico só pode ser comprado quando a cidade for Cidade pequena, mesmo com dinheiro');
  verificar(b.regiao, 'a aba Bairros tem o botão do painel Região');

  // jogo salvo no mapa de 32×24: os lotes ficam no lugar e o mapa ganha as áreas novas
  const g = await pag.evaluate(() => {
    const atual = s, velho = JSON.parse(JSON.stringify(s));
    velho.mapa = Array(32 * 24).fill(null);
    for (let r = 0; r < 24; r++) for (let c = 0; c < 32; c++) velho.mapa[r * 32 + c] = s.mapa[r * LARGURA + c];
    velho.mapa[5 * 32 + 30] = { tipo: 'casa', nivel: 1 };
    velho.pendentes = [{ caso: 0, tile: 5 * 32 + 30, expira: 99 }];
    s = velho; migrarEstado();
    const res = { n: s.mapa.length, casa: s.mapa[5 * LARGURA + 30] && s.mapa[5 * LARGURA + 30].tipo, pend: s.pendentes[0].tile === 5 * LARGURA + 30,
      leste: s.mapa[13 * LARGURA + 39] && s.mapa[13 * LARGURA + 39].tipo, pref: s.mapa.filter(l => l && l.tipo === 'prefeitura').length };
    s = atual; return res;
  });
  verificar(g.n === 1200 && g.casa === 'casa' && g.pend && g.leste === 'rua' && g.pref === 1, 'um jogo salvo no mapa de 32×24 abre no mapa novo com os lotes e os casos no mesmo lugar');

  // parcerias: pedir sem requisito, errar a pergunta, acertar e ver o efeito
  const p = await pag.evaluate(() => {
    const av = lotesAvenida(), ac = mapaDeAcesso();
    const livres = s.mapa.map((l, i) => (!l && !av.has(i) && !emAPP(i) && ac.dist[i] <= DIST_ACESSO && ['central', 'residencial'].includes(zonaDe(i)) ? i : -1)).filter(i => i >= 0);
    livres.slice(0, 40).forEach(i => { s.mapa[i] = { tipo: 'casa', nivel: 1 }; });
    s.felicidade = 100; s.reputacao = 20;
    const semReq = faltasParceria('consorcioSaude').length;
    s.mapa[livres[41]] = { tipo: 'saude', nivel: 1 };
    for (let k = 0; k < 4; k++) calcular();
    const antes = calcular().cobertura.saude;
    abrirRegiao();
    const painel = document.querySelector('.modal').textContent;
    const vizinhos = VIZINHOS.every(v => painel.includes(v.nome)), parc = Object.values(PARCERIAS).every(x => painel.includes(x.nome));
    document.querySelector('[data-assinar="consorcioSaude"]').click();
    const errada = [...document.querySelectorAll('[data-op]')].find(x => +x.dataset.op !== PARCERIAS.consorcioSaude.pergunta.c); errada.click();
    const errou = !parceriaAtiva('consorcioSaude') && s.regiao.tentativas.consorcioSaude === s.mes;
    fecharModal();
    s.regiao.tentativas = {}; const din = s.dinheiro;
    perguntaParceria('consorcioSaude');
    document.querySelector(`[data-op="${PARCERIAS.consorcioSaude.pergunta.c}"]`).click();
    const depois = calcular();
    fecharModal();
    return { semReq, vizinhos, parc, errou, ativa: parceriaAtiva('consorcioSaude'), regional: temParceriaRegional(), pagou: din - s.dinheiro,
      semAntes: Math.round(antes.sem), semDepois: Math.round(depois.cobertura.saude.sem), manut: depois.manut };
  });
  verificar(p.semReq === 1, 'o consórcio de saúde pede um posto de saúde na cidade');
  verificar(p.vizinhos && p.parc, 'o painel Região mostra os 4 vizinhos e as 6 parcerias');
  verificar(p.errou, 'resposta errada: a parceria não é assinada e só pode tentar de novo no mês seguinte');
  verificar(p.ativa && p.regional, `resposta certa: o consórcio é assinado (caixa: ${p.pagou > 0 ? '−' : '+'}${Math.abs(p.pagou)}, com adesão e prêmios de missão)`);
  verificar(p.semAntes > 0 && p.semDepois < p.semAntes, `o hospital regional atende quem estava sem saúde (${p.semAntes} → ${p.semDepois})`);

  // disputas: esgoto sem tratamento desce o rio; Porto Novo propõe guerra fiscal
  const d = await pag.evaluate(() => {
    const n = s.diario.length;
    s.regiao.mesesPoluido = 0;
    mesRegional({ pop: 150, cobertura: { esgoto: { total: 200, sem: 150, atendidos: 50 } } });
    const queixa = s.diario.slice(n).concat(s.diario.slice(0, 3)).some(x => /Ribeirão do Sul/.test(JSON.stringify(x)));
    const proposta = s.regiao.iss === 'proposta';
    abrirRegiao(); document.querySelector('[data-iss="baixar"]').click();
    const nula = /nula/.test(document.querySelector('.modal').textContent); fecharModal();
    pedirDivisa('portoNovo'); const divisa = /plebiscito/.test(document.querySelector('.modal').textContent); fecharModal();
    return { queixa, proposta, barrado: s.regiao.iss === 'barrado', nula, divisa, penal: penalRegional({ esgoto: { total: 200, sem: 150 } }) > penalRegional({ esgoto: { total: 200, sem: 10 } }) };
  });
  verificar(d.queixa && d.penal, 'com o esgoto sem tratamento, Ribeirão do Sul (rio abaixo) reclama e a cidade fica menos feliz');
  verificar(d.proposta && d.barrado && d.nula, 'a guerra fiscal do ISS de 1% é barrada: a lei seria nula (LC 116/2003, art. 8º-A)');
  verificar(d.divisa, 'pedir terras do vizinho explica a regra da divisa (CF, art. 18, §4º)');

  // 3D: vizinhos além das bordas e câmera que voa até eles
  const v = await pag.evaluate(() => { if (!Mapa.focarVizinho) return false; Mapa.focarVizinho('leste'); return true; });
  verificar(v, 'o mapa 3D mostra as cidades vizinhas e a câmera voa até elas');
  await pag.waitForTimeout(3500);
  await pag.screenshot({ path: process.env.SHOT || '/tmp/regiao.png' });

  // viagens: de casa a Porto Novo, de lá a Ribeirão do Sul e de volta para casa (a estrada é pulada no teste)
  const modal = () => pag.evaluate(() => $('modal').classList.contains('oculto') ? '' : $('modal-caixa').textContent);
  const chegar = async () => {
    await pag.evaluate(() => Mapa.adiantarViagem(.97));
    const t0 = Date.now(); while (await pag.evaluate(() => !!Mapa.emViagem()) && Date.now() - t0 < 60000) await pag.waitForTimeout(400);
    await pag.waitForTimeout(1800);
  };
  await pag.evaluate(() => abrirRegiao());
  const bt = await pag.evaluate(() => [...document.querySelectorAll('#modal-caixa [data-viajar]')].map(b => b.dataset.viajar).join());
  await pag.click('#modal-caixa [data-viajar="leste"]');
  const ida = await pag.evaluate(() => ({ v: Mapa.emViagem(), rot: $('passeio-rotulo').textContent, barra: !$('barra-passeio').classList.contains('oculto') }));
  verificar(bt === 'norte,leste,sul,oeste' && ida.v && ida.v.destino === 'leste' && ida.barra && /Viajando para Porto Novo/.test(ida.rot),
    'o painel Região tem "Viajar até" cada vizinho; o carro pega a estrada e a câmera vai junto');
  await chegar();
  const m1 = await modal(), xp1 = await pag.evaluate(() => !!(s.regiao.visitas || {}).portoNovo);
  verificar(/Bem-vindo a Porto Novo/.test(m1) && /art\. 5º, XV/.test(m1) && xp1, 'ao chegar a Porto Novo: boas-vindas, a regra da locomoção (CF, art. 5º, XV) e a visita registrada');
  await pag.click('#modal-caixa [data-viajar="sul"]');
  await chegar();
  verificar(/Bem-vindo a Ribeirão do Sul/.test(await modal()), 'dá para ir de um vizinho a outro (Porto Novo → Ribeirão do Sul) passando pela sua cidade');
  await pag.click('#modal-caixa [data-viajar="casa"]');
  await chegar();
  const volta = await pag.evaluate(() => ({ v: Mapa.emViagem(), modal: !$('modal').classList.contains('oculto'), passeio: Mapa.emPasseio() }));
  verificar(!volta.v && !volta.modal && !volta.passeio, 'a viagem de volta termina em casa, com a câmera de novo sobre a cidade');
  verificar(!erros.length, `sem erros no console${erros.length ? ': ' + erros.join(' | ') : ''}`);
});
