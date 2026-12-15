// Trânsito: carga das ruas locais até a avenida, congestionamento, duplicação de rua (com a lição de mobilidade),
// visão do trânsito no mapa e veículos que nunca ficam colados uns nos outros.
const { abrirJogo, comecar, verificar, rodar } = require('./comum');

rodar('Trânsito e ruas duplicadas', async nav => {
  const { pag, erros } = await abrirJogo(nav);
  await comecar(pag);
  await pag.waitForTimeout(600);

  // uma rua local saindo da avenida para o norte, com moradias dos dois lados
  const rua = await pag.evaluate(() => {
    s.bairros = Object.fromEntries(BAIRROS.map(b => [b.id, true])); s.dinheiro = 50000;
    const livre = (r, c) => r >= 0 && c >= 0 && c < LARGURA && !s.mapa[r * LARGURA + c];
    let col = -1;
    for (let c = 2; c < LARGURA - 2 && col < 0; c++) {
      if (c === COLUNA_RUA || Math.abs(c - COLUNA_RUA) < 3) continue;
      let ok = true;
      for (let r = LINHA_RUA - 7; r < LINHA_RUA && ok; r++) for (const dc of [-1, 0, 1]) if (!livre(r, c + dc) || emAPP(r * LARGURA + c + dc)) ok = false;
      if (ok) col = c;
    }
    const trechos = [];
    for (let r = LINHA_RUA - 1; r >= LINHA_RUA - 7; r--) { const i = r * LARGURA + col; s.mapa[i] = { tipo: 'ruaLocal' }; trechos.push(i); }
    const casas = [];
    for (let r = LINHA_RUA - 7; r < LINHA_RUA; r++) for (const dc of [-1, 1]) { const i = r * LARGURA + col + dc; s.mapa[i] = { tipo: 'casa', nivel: 1 }; casas.push(i); }
    render();
    const T = TRANSITO, cargas = trechos.map(i => T.trechos[i] ? T.trechos[i].carga : -1);
    return { col, trechos, casas, cargas };
  });
  verificar(rua.col >= 0, `achou espaço para a rua de teste na coluna ${rua.col}`);
  const c = rua.cargas;
  verificar(c.every(x => x > 0) && c.every((x, k) => k === 0 || x <= c[k - 1]), `a carga cresce até a avenida: ${c.join(' > ')} viagens`);

  // adensar: prédios de apartamentos congestionam o trecho junto da avenida
  const cheio = await pag.evaluate(({ casas }) => {
    casas.forEach(i => { s.mapa[i] = { tipo: 'condominio', nivel: 3 }; });
    render();
    const T = TRANSITO;
    return { cong: T.congestionados + T.lentos, penal: T.penal, pior: T.pior };
  }, rua);
  verificar(cheio.cong > 0 && cheio.penal > 0, `rua adensada congestiona (${cheio.cong} trecho(s), −${cheio.penal.toFixed(1)} de felicidade)`);
  verificar(rua.trechos.slice(0, 2).includes(cheio.pior.i), 'o pior trecho fica junto da avenida');

  // painel da rua: botão de duplicar, confirmação com a lei, duplicação e desfazer
  const dup = await pag.evaluate(i => {
    abrirPredio(i);
    const painel = document.querySelector('.modal').innerHTML;
    document.getElementById('m-duplicar').click();
    const conf = document.querySelector('.modal').textContent;
    const antes = s.dinheiro, cargaAntes = TRANSITO.trechos[i].carga;
    document.getElementById('m-sim').click();
    const T = TRANSITO.trechos[i];
    return { painel: /Trânsito no rush/.test(painel) && /Duplicar a rua/.test(painel), conf, dupla: !!s.mapa[i].dupla, gasto: antes - s.dinheiro, cap: T.cap, induzida: T.carga > cargaAntes, razao: T.razao };
  }, rua.trechos[0]);
  verificar(dup.painel, 'o painel da rua mostra o trânsito e o botão de duplicar');
  verificar(/12\.587/.test(dup.conf) && /Demanda induzida/.test(dup.conf) && /EIV/.test(dup.conf), 'a confirmação ensina a PNMU (Lei 12.587/2012), a demanda induzida e o EIV');
  verificar(dup.dupla && dup.gasto === 70 && dup.cap === 190, `duplicou: −${dup.gasto}, capacidade ${dup.cap}`);
  verificar(dup.induzida, 'a rua duplicada atrai mais carros (demanda induzida)');
  const desfez = await pag.evaluate(i => { desfazerUltima(); const d = !s.mapa[i].dupla; s.mapa[i].dupla = true; render(); return d; }, rua.trechos[0]);
  verificar(desfez, 'desfazer volta a rua a uma faixa por sentido');

  // rua com dispositivo (lombada) também mostra o trânsito no painel
  const via = await pag.evaluate(i => { s.mapa[i].via = 'lombada'; abrirVia(i); const h = document.querySelector('.modal').innerHTML; fecharModal(); delete s.mapa[i].via; render(); return /Trânsito no rush/.test(h) && /Duplicar a rua/.test(h); }, rua.trechos[3]);
  verificar(via, 'o painel de uma rua com lombada também oferece duplicar');

  // PARE: o carro espera com a frente antes da linha de retenção, fora da calçada e da faixa de pedestres da avenida
  const pare = await pag.evaluate(async i => {
    if (!Mapa.carroLocalNoPare(i, 0, 2)) return null;
    await new Promise(r => setTimeout(r, 150));
    const c = Mapa.carroDeTeste(), borda = Math.floor(i / LARGURA) - ALTURA / 2 + 1; // divisa com a avenida, ao sul
    return { dist: borda - c.z, manobra: c.manobra || c.av };
  }, rua.trechos[0]);
  verificar(pare && !pare.manobra && pare.dist > .17 && pare.dist < .25, `no PARE o carro espera antes da linha (centro a ${pare && pare.dist.toFixed(2)} da divisa; a frente não passa da faixa branca)`);

  // ponte local também pode ser duplicada: custa mais e a confirmação explica a obra na margem do rio (APP)
  const ponte = await pag.evaluate(() => {
    const i = s.mapa.findIndex(l => l && l.tipo === 'agua'); if (i < 0) return null;
    s.mapa[i] = { tipo: 'ponteLocal' }; s.dinheiro = 5000; render();
    abrirPredio(i);
    const painel = document.querySelector('.modal').innerHTML;
    document.getElementById('m-duplicar').click();
    const conf = document.querySelector('.modal').textContent, antes = s.dinheiro;
    document.getElementById('m-sim').click();
    const r = { painel: /Duplicar a ponte/.test(painel), conf, dupla: !!s.mapa[i].dupla, gasto: antes - s.dinheiro, cap: TRANSITO.trechos[i] ? TRANSITO.trechos[i].cap : capacidadeRua(i) };
    desfazerUltima(); r.desfez = !s.mapa[i].dupla;
    s.mapa[i] = { tipo: 'agua' }; render(); return r;
  });
  verificar(ponte && ponte.painel && ponte.dupla && ponte.gasto === 160, `a ponte pode ser duplicada (−${ponte && ponte.gasto})`);
  verificar(ponte && /12\.651/.test(ponte.conf) && /APP|Preservação Permanente/.test(ponte.conf), 'a confirmação da ponte explica a obra na margem do rio (Código Florestal)');
  verificar(ponte && ponte.desfez, 'desfazer volta a ponte a uma faixa por sentido');

  // pontes que se cruzam ou fazem curva sobre a água: a junção vira plataforma aberta (sem parapeito cortando a pista)
  const juncao = await pag.evaluate(() => {
    const R = (r, c) => r * LARGURA + c, r0 = 3, c0 = 22, guardado = {};
    const por = (i, l) => { if (!(i in guardado)) guardado[i] = s.mapa[i]; s.mapa[i] = l; };
    for (let r = r0 - 2; r <= r0 + 2; r++) for (let c = c0 - 2; c <= c0 + 2; c++) por(R(r, c), { tipo: 'agua' });
    for (let k = -2; k <= 2; k++) { por(R(r0, c0 + k), { tipo: 'ponteLocal' }); por(R(r0 + k, c0), { tipo: 'ponteLocal' }); }
    render();
    const f = i => Mapa.formaPonte(i), r = { cruz: f(R(r0, c0)), reta: f(R(r0, c0 + 1)), retaV: f(R(r0 + 1, c0)) };
    Object.entries(guardado).forEach(([i, l]) => { s.mapa[i] = l; }); render();
    return r;
  });
  verificar(juncao.cruz.junta && juncao.cruz.con.length === 4 && juncao.reta.o === 'h' && juncao.retaV.o === 'v',
    'ponte em cruz sobre a água: o cruzamento vira plataforma aberta e os trechos seguem retos na direção da rua');

  // visão do trânsito e painel de necessidades
  const visao = await pag.evaluate(() => { escolherVisao('transito'); const leg = document.getElementById('legenda-visao').textContent; const r = Mapa.visao('transito'); escolherVisao(''); return { leg, pintados: r.pintados }; });
  verificar(/Trânsito no rush/.test(visao.leg) && visao.pintados >= 7, `visão 🚗 Trânsito pinta ${visao.pintados} trechos e explica as cores`);
  const nec = await pag.evaluate(() => { abrirNecessidades(); const h = document.querySelector('.modal').textContent; fecharModal(); return h; });
  verificar(/Trânsito nas ruas/.test(nec), 'o painel de necessidades mostra o trânsito');

  // modelo 3D da rua duplicada sem erro; salvar e carregar mantém a duplicação
  await pag.waitForTimeout(800);
  const salvo = await pag.evaluate(i => JSON.parse(JSON.stringify(s)).mapa[i].dupla === true, rua.trechos[0]);
  verificar(salvo, 'a duplicação vai junto no salvamento');

  // rua local chegando no lado de fora da curva da avenida: liga-se a ela (PARE e boca de asfalto na curva)
  const curva = await pag.evaluate(async () => {
    const av = lotesAvenida(); let alvo = -1, cv = -1;
    for (const c of curvasDaAvenida()) for (const j of vizinhos4(c)) if (alvo < 0 && !s.mapa[j] && !av.has(j) && liberado(j)) { alvo = j; cv = c; }
    s.selecionado = 'ruaLocal'; construirEm(alvo); s.selecionado = null; render();
    await new Promise(r => setTimeout(r, 600));
    const r = { achou: alvo >= 0, liga: conexoes(alvo).some(d => vizinhos4(alvo).includes(cv) && (Math.floor(alvo / LARGURA) + PASSOS[d][0]) * LARGURA + alvo % LARGURA + PASSOS[d][1] === cv), acesso: mapaDeAcesso().rede.has(alvo), boca: Mapa.bocaNaCurva(cv) };
    s.mapa[alvo] = null; render(); return r;
  });
  verificar(curva.achou && curva.liga && curva.acesso && curva.boca, 'rua que chega na curva da avenida se liga a ela, com a calçada da curva aberta');

  // carro da rua local entrando na avenida pela curva: vai para a faixa certa do lado escolhido, sem cortar a pista
  const entrada = await pag.evaluate(async () => {
    [[12, 4], [13, 4], [14, 4], [14, 5], [14, 6], [13, 6], [12, 6], [12, 5]].forEach(([r, c]) => { const i = r * LARGURA + c; if (!s.mapa[i]) s.mapa[i] = { tipo: 'ruaLocal' }; });
    render(); await new Promise(r => setTimeout(r, 1500));
    const curva = 11 * LARGURA + 4, local = 12 * LARGURA + 4, res = {};
    for (const lado of [0, 1]) { // a curva liga ao norte (0) e ao leste (1); a rua local chega pelo sul
      if (!Mapa.carroLocalNoPare(local, 2, 0, lado)) { res[lado] = 'sem carro'; continue; }
      let c = null;
      for (let k = 0; k < 300 && !(c && c.av); k++) { await new Promise(r => setTimeout(r, 30)); c = Mapa.carroDeTeste(); }
      res[lado] = c && c.av ? { lat: +c.lat.toFixed(2), x: +c.x.toFixed(2), z: +c.z.toFixed(2) } : 'não entrou';
    }
    return { res, cx: posXdo(curva) };
    function posXdo(i) { return [i % LARGURA - LARGURA / 2 + .5, Math.floor(i / LARGURA) - ALTURA / 2 + .5]; }
  });
  const [cxA, czA] = entrada.cx, n = entrada.res[0], l = entrada.res[1];
  verificar(Math.abs(n.lat - .1) < .05 && Math.abs(n.x - (cxA + n.lat)) < .06 && n.z < czA - .3, `entrando pela curva rumo ao norte: faixa da esquerda (${JSON.stringify(n)})`);
  verificar(Math.abs(l.lat - .29) < .05 && Math.abs(l.z - (czA + l.lat)) < .06 && l.x > cxA + .3, `entrando pela curva rumo ao leste (à direita): faixa da direita (${JSON.stringify(l)})`);

  // na curva a faixa de dentro é mais curta: o carro de trás para pela distância no chão e não encavala no da frente
  await pag.evaluate(() => { Object.defineProperty(s, 'pop', { get: () => 300, set() {}, configurable: true }); Mapa.definirHora(10); render(); });
  let menorCurva = 9;
  for (const [sent, lat] of [[1, .29], [-1, .29], [1, .1], [-1, .1]]) {
    const f = await pag.evaluate(([sent, lat]) => Mapa.filaNaAvenida('h', undefined, 2, sent, lat, 1.4), [sent, lat]);
    for (let k = 0; k < 35; k++) {
      const v = await pag.evaluate(() => Mapa.veiculos());
      const perto = v.filter(o => !o.local && o.fila && o.h && o.sentido === sent && Math.abs(o.lat - lat) < .05 && Math.hypot(o.x - f.x, o.z - f.z) < 2);
      for (let a = 0; a < perto.length; a++) for (let b = a + 1; b < perto.length; b++) menorCurva = Math.min(menorCurva, Math.hypot(perto[a].x - perto[b].x, perto[a].z - perto[b].z));
      await pag.waitForTimeout(200);
    }
  }
  verificar(menorCurva >= .4, `fila na curva da avenida: menor distância entre carros ${menorCurva.toFixed(2)} (sem encavalar)`);
  await pag.evaluate(() => { delete s.pop; s.pop = 300; });

  // veículos: nas avenidas ninguém fica colado no da frente; nas ruas locais ninguém passa por cima de ninguém
  await pag.evaluate(() => { s.pop = 300; Mapa.definirHora(17.5); render(); });
  await pag.waitForTimeout(1500);
  let colados = [], amostras = 0;
  for (let k = 0; k < 30; k++) {
    const v = await pag.evaluate(() => { s.pop = 300; return Mapa.veiculos(); });
    amostras++;
    for (let a = 0; a < v.length; a++) for (let b = a + 1; b < v.length; b++) {
      const A = v[a], B = v[b], d = Math.hypot(A.x - B.x, A.z - B.z);
      const alinh = A.fx * B.fx + A.fz * B.fz, lat = Math.abs((B.x - A.x) * -A.fz + (B.z - A.z) * A.fx);
      if ((!A.local && !B.local && alinh > .7 && lat < .08 && d < (A.comp + B.comp) / 2 * .8) || (A.local && B.local && !A.manobra && !B.manobra && d < .12))
        colados.push(`${A.tipo}/${B.tipo} d=${d.toFixed(2)}`);
    }
    if (k === 10) await pag.evaluate(() => Mapa.definirHora(6.9)); // muda o rush: entram carros novos
    await pag.waitForTimeout(350);
  }
  verificar(colados.length === 0, `veículos mantêm distância (${amostras} amostras): ${colados.slice(0, 5).join(', ') || 'nenhum colado'}`);
  // pedestres nas pontes: andam nas calçadas (simples, duplicada e cruzamento), atravessam pela faixa e os carros dão a vez
  const pp = await pag.evaluate(() => {
    const R = (r, c) => r * LARGURA + c, r0 = 7, c0 = 20, guardado = {};
    const por = (i, l) => { if (!(i in guardado)) guardado[i] = s.mapa[i]; s.mapa[i] = l; };
    for (let r = r0 - 2; r <= r0 + 2; r++) for (let c = c0 - 2; c <= c0 + 2; c++) por(R(r, c), { tipo: 'agua' });
    for (let k = -2; k <= 2; k++) { por(R(r0, c0 + k), { tipo: 'ponteLocal', dupla: k !== 0 }); por(R(r0 + k, c0), { tipo: 'ponteLocal' }); }
    for (let r = r0 + 3; r <= 10; r++) por(R(r, c0), { tipo: 'ruaLocal' });
    [R(r0, c0 - 3), R(r0, c0 + 3), R(r0 - 3, c0)].forEach(i => por(i, { tipo: 'ruaLocal' }));
    calcular(); render();
    const naPonte = (x, z) => { const i = Math.floor(z + ALTURA / 2) * LARGURA + Math.floor(x + LARGURA / 2); return s.mapa[i] && s.mapa[i].tipo === 'ponteLocal'; };
    const r = { linhas: new Set(), dupla: 0, faixa: 0, fora: 0, atropelo: 0 };
    for (let q = 0; q < 900; q++) {
      Mapa.definirHora(17.5); Mapa.simular(.05);
      const at = Mapa.atores(), pp = at.filter(a => a.tipo === 'pessoaPonte' && a.obj.visible && a.esc > .5);
      pp.forEach(a => {
        const p = a.obj.position; r.linhas.add(a.linha);
        if (!naPonte(p.x, p.z)) r.fora++;
        const i = Math.floor(p.z + ALTURA / 2) * LARGURA + Math.floor(p.x + LARGURA / 2); if (s.mapa[i] && s.mapa[i].dupla) r.dupla++;
        if (a.naFaixa) { r.faixa++; if (at.some(c => c.tipo === 'local' && c.obj.visible && Math.hypot(c.obj.position.x - p.x, c.obj.position.z - p.z) < .07)) r.atropelo++; }
      });
    }
    Object.entries(guardado).forEach(([i, l]) => { s.mapa[i] = l; }); calcular(); render();
    return { ...r, linhas: r.linhas.size };
  });
  verificar(pp.linhas >= 2 && pp.dupla > 0 && !pp.fora, `pedestres andam nas calçadas das pontes, inclusive da duplicada (${pp.linhas} linhas, ${pp.fora} fora da ponte)`);
  verificar(pp.faixa > 0 && !pp.atropelo, `no cruzamento sobre a água atravessam pela faixa e os carros dão a vez (${pp.atropelo} encostos)`);

  verificar(!erros.length, 'sem erros no console: ' + erros.join(' | '));
});
