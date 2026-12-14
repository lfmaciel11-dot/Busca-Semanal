// Gestão legal: APP e enchentes, licença ambiental, resíduos, desapropriação, tombamento, imóvel ocioso,
// planos obrigatórios, concurso, dilemas, concessões, Tribunal de Contas, cenários, conquistas e índice.
const { abrirJogo, comecar, verificar, rodar } = require('./comum');

rodar('Gestão legal da cidade', async nav => {
  const { pag, erros } = await abrirJogo(nav);
  await pag.waitForSelector('input[name="cenario"]', { timeout: 15000 });
  const cenarios = await pag.$$eval('input[name="cenario"]', l => l.length);
  verificar(cenarios === 4, `a tela inicial oferece ${cenarios} jeitos de começar (livre e 3 cenários-desafio)`);
  await comecar(pag);
  await pag.waitForTimeout(600);

  // APP: margem do rio não aceita casa, mas aceita mata ciliar; casa na margem alaga
  const app = await pag.evaluate(() => {
    s.bairros = Object.fromEntries(BAIRROS.map(b => [b.id, true])); s.licencas.casa = true; s.dinheiro = 5000;
    const ac = mapaDeAcesso(), i = s.mapa.findIndex((t, k) => !t && emAPP(k) && temAcesso(k, ac));
    s.selecionado = 'casa'; construirEm(i);
    const toast = [...document.querySelectorAll('.toast')].map(t => t.textContent).join(' ');
    const bloqueou = !s.mapa[i] && /Preservação Permanente/.test(toast);
    s.selecionado = 'mataCiliar'; construirEm(i);
    const mata = s.mapa[i] && s.mapa[i].tipo === 'mataCiliar';
    const j = s.mapa.findIndex((t, k) => !t && emAPP(k) && k !== i);
    s.mapa[j] = { tipo: 'casa' }; s.mapa[i] = null;
    const sem = enchente().custo;
    const dc = s.mapa.findIndex((t, k) => !t && !emAPP(k) && temAcesso(k, ac)); s.mapa[dc] = { tipo: 'defesaCivil' };
    const com = enchente().custo;
    s.mapa[j] = null; s.mapa[dc] = null; s.selecionado = null;
    return { bloqueou, mata, sem, com };
  });
  verificar(app.bloqueou, 'não deixa construir casa na margem do rio (APP, Código Florestal art. 4º)');
  verificar(app.mata, 'a mata ciliar pode ser plantada na APP');
  verificar(app.sem > 0 && app.com < app.sem, `casa na margem alaga no temporal (💰 ${app.sem}); com Defesa Civil o estrago cai (💰 ${app.com})`);

  // licença ambiental: aterro pede LP, LI e LO antes de construir
  const lic = await pag.evaluate(() => {
    s.licencas.aterro = true; s.selecionado = 'aterro';
    const ac = mapaDeAcesso(), i = s.mapa.findIndex((t, k) => !t && !emAPP(k) && temAcesso(k, ac));
    const antes = s.dinheiro; construirEm(i);
    const modal = document.querySelector('#modal:not(.oculto)').innerText;
    document.getElementById('m-lic').click();
    return { modal: /\(LP\)/.test(modal) && /EIA\/RIMA/.test(modal), licenca: !!(s.licAmb && s.licAmb.aterro), taxa: antes - s.dinheiro };
  });
  verificar(lic.modal && lic.licenca && lic.taxa === Math.round(300 * .1), `aterro passa pelo licenciamento ambiental (taxa 💰 ${lic.taxa})`);
  await pag.evaluate(() => { fecharModal(); s.selecionado = null; });

  // resíduos: sem aterro, o lixo vai para o lixão e a felicidade cai
  const lixo = await pag.evaluate(() => {
    s.mapa = s.mapa.map(t => (t && t.tipo === 'aterro' ? null : t));
    const sem = residuos(200), fsem = ajusteFelicidadeGestao(200);
    const i = s.mapa.findIndex((t, k) => !t && !emAPP(k)); s.mapa[i] = { tipo: 'aterro' };
    const com = residuos(200), fcom = ajusteFelicidadeGestao(200);
    s.mapa[i] = null;
    return { sem: sem.semDestino, com: com.semDestino, fsem, fcom };
  });
  verificar(lixo.sem === 200 && lixo.com === 0 && lixo.fsem < lixo.fcom, `sem aterro, ${lixo.sem} de lixo vão para o lixão e a felicidade cai; com aterro, nenhum`);

  // desapropriação: imóvel de moradores só sai pagando indenização
  const des = await pag.evaluate(() => {
    const ac = mapaDeAcesso(), lotes = s.mapa.map((t, k) => (!t && !emAPP(k) && temAcesso(k, ac) ? k : -1)).filter(k => k >= 0);
    const [a, b] = lotes;
    s.mapa[a] = { tipo: 'casa', desde: s.mes - 3 }; s.mapa[b] = { tipo: 'casa', desde: s.mes };
    let antes = s.dinheiro; demolir(a); const pagou = antes - s.dinheiro;
    antes = s.dinheiro; demolir(b); const recebeu = s.dinheiro - antes;
    return { pagou, recebeu, custo: PREDIOS.casa.custo };
  });
  verificar(des.pagou === des.custo, `demolir casa de moradores é desapropriação: a prefeitura paga 💰 ${des.pagou} de indenização`);
  verificar(des.recebeu === Math.floor(des.custo / 2), 'obra feita neste mês ainda pode ser desfeita devolvendo metade');

  // tombamento: protege e atrai turistas
  const tomb = await pag.evaluate(() => {
    const i = s.mapa.findIndex((t, k) => !t && !emAPP(k)); s.mapa[i] = { tipo: 'templo', nivel: 1 };
    const antes = calcularTurismo(80, 100).atracao, pode = podeTombar(i);
    tombar(i);
    const depois = calcularTurismo(80, 100).atracao, bloqueia = !podeDemolir(i);
    s.mapa[i] = null;
    return { pode, antes, depois, bloqueia };
  });
  verificar(tomb.pode && tomb.bloqueia && tomb.depois > tomb.antes, `templo tombado não pode ser demolido e atrai mais turistas (${tomb.antes} → ${tomb.depois})`);

  // imóvel ocioso: sem Plano Diretor não há como notificar; com ele, notificação e IPTU progressivo
  const oc = await pag.evaluate(() => {
    const i = s.mapa.findIndex((t, k) => !t && !emAPP(k) && temAcesso(k, mapaDeAcesso()));
    s.mapa[i] = { tipo: 'mercado', desde: 1, ocioso: { fase: 'abandonado', desde: s.mes } };
    const parado = !funciona(i) && rendaDoLote(i) === 0;
    abrirOcioso(i); document.querySelector('[data-op="notificar"]').click();
    const semPlano = s.mapa[i].ocioso.fase === 'abandonado' && /Plano Diretor/.test(document.getElementById('feedback').innerText);
    s.planos.diretor = { fase: 'aprovado' };
    abrirOcioso(i); document.querySelector('[data-op="notificar"]').click();
    const notificado = s.mapa[i].ocioso.fase;
    s.mapa[i].ocioso.notificado = s.mes - 2;
    const rnd = Math.random; Math.random = () => .9; avancarOciosos(); Math.random = rnd;
    const prog = s.mapa[i].ocioso.fase, receita = receitaGestao();
    s.mapa[i] = null; delete s.planos.diretor; fecharModal();
    return { parado, semPlano, notificado, prog, receita };
  });
  verificar(oc.parado, 'imóvel ocioso não tem moradores nem renda');
  verificar(oc.semPlano, 'sem Plano Diretor, a prefeitura não pode notificar o dono (CF, art. 182, §4º)');
  verificar(oc.notificado === 'notificado' && oc.prog === 'progressivo' && oc.receita > 0, `com Plano Diretor: notificação e depois IPTU progressivo (💰 ${oc.receita}/mês)`);

  // planos: elaboração com audiências e votação na Câmara
  const pl = await pag.evaluate(() => {
    s.dinheiro = 5000; elaborarPlano('diretor');
    const i = s.mapa.findIndex((t, k) => !t && !emAPP(k)); s.mapa[i] = { tipo: 'camara' };
    s.mes += 2; aoPassarMesGestao(calcular());
    const fase = s.planos.diretor.fase; s.mapa[i] = null;
    return { fase, bonus: ajusteFelicidadeGestao(0) };
  });
  verificar(pl.fase === 'aprovado' && pl.bonus >= 2, 'Plano Diretor elaborado em 2 meses e aprovado pela Câmara (+felicidade)');

  // servidores: faltando gente, o serviço atende menos; concurso resolve
  const qd = await pag.evaluate(() => {
    s.quadro.serv = 2; const ac = mapaDeAcesso();
    const lotes = s.mapa.map((t, k) => (!t && !emAPP(k) && temAcesso(k, ac) ? k : -1)).filter(k => k >= 0).slice(0, 4);
    lotes.forEach(k => { s.mapa[k] = { tipo: 'escola' }; });
    const antes = fatorQuadro(); abrirConcurso(20); s.mes += 2; aoPassarMesGestao(calcular());
    const depois = fatorQuadro(); lotes.forEach(k => { s.mapa[k] = null; });
    return { antes, depois, serv: s.quadro.serv, conquista: !!s.conquistas.concurso };
  });
  verificar(qd.antes < 1 && qd.depois === 1 && qd.serv === 22 && qd.conquista, `faltam servidores (atende ${Math.round(qd.antes * 100)}%); o concurso nomeia 20 e resolve`);

  // dilema de gestão: chega no balão da Prefeitura e a resposta certa dá confiança
  const dil = await pag.evaluate(() => {
    s.pendentes = []; const pend = gerarDilemaGestao(), rep = s.reputacao, d = DILEMAS_GESTAO.find(x => x.id === pend.d);
    abrirCaso(pend); document.querySelector(`.opcao[data-k="${d.c}"]`).click();
    const txt = document.getElementById('feedback').innerText; fecharModal();
    return { tile: s.mapa[pend.tile].tipo, sobe: s.reputacao > rep, saiu: !s.pendentes.includes(pend), lei: /📌/.test(txt) };
  });
  verificar(dil.tile === 'prefeitura' && dil.sobe && dil.saiu && dil.lei, 'dilema de gestão no balão da Prefeitura: decisão dentro da lei aumenta a confiança');

  // concessão: a empresa assume metade da manutenção; Tribunal de Contas reprova caixa no vermelho
  const con = await pag.evaluate(() => {
    const i = s.mapa.findIndex((t, k) => !t && !emAPP(k)); s.mapa[i] = { tipo: 'estacaoAgua' };
    const antes = calcular().manut; s.concessoes = { saneamento: { desde: s.mes } }; const depois = calcular().manut;
    s.dinheiro = -50; tribunalDeContas(calcular()); const parecer = s.contasAnuais.slice(-1)[0];
    s.dinheiro = 5000; s.mapa[i] = null; s.concessoes = {};
    return { antes, depois, ok: parecer.ok, motivo: parecer.motivos.join(' ') };
  });
  verificar(con.depois < con.antes, `concessão do saneamento reduz a manutenção (${con.antes} → ${con.depois})`);
  verificar(!con.ok && /vermelho/.test(con.motivo), 'Tribunal de Contas dá parecer contrário com o caixa no vermelho');

  // cenário, índice, painel e visão das margens
  const fim = await pag.evaluate(() => {
    const casas = conta(s, 'casa'); aplicarCenario('saneamento');
    const r = { casas: conta(s, 'casa') - casas, cenario: s.cenario.id, ind: indicadores().legalidade };
    abrirGestao(); r.painel = document.querySelector('#modal:not(.oculto)').innerText; fecharModal();
    escolherVisao('app'); r.legenda = document.getElementById('legenda-visao').innerText; r.pintados = Mapa.visao('app').pintados; escolherVisao('');
    return r;
  });
  verificar(fim.casas === 14 && fim.cenario === 'saneamento', 'cenário "Cidade sem saneamento" começa com 14 casas e a meta do Marco do Saneamento');
  verificar(fim.ind >= 0 && fim.ind <= 100, `índice de gestão legal entra no painel da cidade (${fim.ind}/100)`);
  verificar(/Gestão da prefeitura/.test(fim.painel) && /Conquistas/.test(fim.painel) && /CF art\. 212/.test(fim.painel), 'painel 🏛️ Gestão mostra contas, planos, servidores, concessões e conquistas');
  verificar(/APP/.test(fim.legenda) && fim.pintados > 0, `visão das margens pinta ${fim.pintados} lotes de APP`);
  verificar(!erros.length, 'sem erros no console: ' + erros.join(' | '));
});
