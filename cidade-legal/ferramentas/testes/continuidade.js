// Ninguém pisca na tela: carros e pedestres não somem nem aparecem "do nada" no meio da cidade quando muda a hora
// do rush, anoitece, os escolares vão para casa ou a população muda. Quem chega cresce aos poucos; quem vai embora encolhe.
const { abrirJogo, comecar, verificar, rodar } = require('./comum');

rodar('Carros e pedestres sem piscar', async nav => {
  const { pag, erros } = await abrirJogo(nav);
  await comecar(pag);
  await pag.waitForTimeout(600);

  // cidade com ruas locais, escola e gente
  await pag.evaluate(() => {
    s.bairros = Object.fromEntries(BAIRROS.map(b => [b.id, true])); s.dinheiro = 50000;
    const livre = i => !s.mapa[i] && !emAPP(i);
    let feitos = 0;
    for (let c = 2; c < LARGURA - 2 && feitos < 3; c += 4) {
      if (Math.abs(c - COLUNA_RUA) < 3) continue;
      const col = [];
      for (let r = LINHA_RUA - 1; r >= LINHA_RUA - 5; r--) col.push(r * LARGURA + c);
      if (!col.every(livre)) continue;
      col.forEach(i => { s.mapa[i] = { tipo: 'ruaLocal' }; });
      col.forEach(i => [i - 1, i + 1].forEach(j => { if (livre(j)) s.mapa[j] = { tipo: 'casa', nivel: 2 }; }));
      feitos++;
    }
    const e = s.mapa.findIndex((l, i) => !l && !emAPP(i) && beiraRua(i)); if (e >= 0) s.mapa[e] = { tipo: 'escola', nivel: 1 };
    render();
  });

  // registra, a cada quadro, quem está visível dentro da cidade e com que tamanho
  const medir = (antes, quadros) => pag.evaluate(async ({ antes, quadros }) => {
    eval(antes);
    const ids = new WeakMap(); let prox = 1;
    const id = o => { if (!ids.has(o)) ids.set(o, prox++); return ids.get(o); };
    const dentro = o => Math.abs(o.position.x) < LARGURA / 2 - .5 && Math.abs(o.position.z) < ALTURA / 2 - .5;
    const foto = () => { const m = new Map(); Mapa.atores().forEach(a => { if (a.obj.visible && a.obj.parent) m.set(id(a.obj), { tipo: a.tipo, esc: a.esc, dentro: dentro(a.obj) }); }); return m; };
    let ant = foto(); const pulos = [];
    for (let q = 0; q < quadros; q++) {
      await new Promise(r => requestAnimationFrame(() => r()));
      const agora = foto();
      agora.forEach((a, k) => { if (!ant.has(k) && a.dentro && a.esc > .5) pulos.push(`${a.tipo} apareceu inteiro (escala ${a.esc.toFixed(2)})`); });
      ant.forEach((a, k) => { if (!agora.has(k) && a.dentro && a.esc > .5) pulos.push(`${a.tipo} sumiu inteiro (escala ${a.esc.toFixed(2)})`); });
      ant = agora;
    }
    return { pulos, hora: Mapa.hora() };
  }, { antes, quadros });

  const congelarPop = v => `Object.defineProperty(s, 'pop', { get: () => ${v}, set() {}, configurable: true });`;
  const casos = [
    ['começa a hora do rush (17h)', congelarPop(240) + 'Mapa.definirHora(16.97);'],
    ['os escolares vão para casa (18h30)', 'Mapa.definirHora(18.47);'],
    ['acaba o rush e anoitece (19h)', 'Mapa.definirHora(18.97);'],
    ['a população cai pela metade', congelarPop(90)],
    ['a população volta a crescer', congelarPop(260)],
  ];
  for (const [nome, antes] of casos) {
    const r = await medir(antes, 50);
    verificar(r.pulos.length === 0, `${nome}: ninguém some nem aparece de repente${r.pulos.length ? ' — ' + r.pulos.slice(0, 4).join('; ') : ''}`);
  }

  // quem foi embora sai pela estrada, longe da cidade; os veículos que continuam são os mesmos objetos
  const estaveis = await pag.evaluate(async () => {
    Object.defineProperty(s, 'pop', { get: () => 240, set() {}, configurable: true }); Mapa.definirHora(12);
    for (let q = 0; q < 20; q++) await new Promise(r => requestAnimationFrame(() => r()));
    const ativos = () => new Set(Mapa.atores().filter(a => a.tipo === 'avenida' && !a.saindo).map(a => a.obj));
    const antes = ativos();
    Mapa.definirHora(17.5);
    for (let q = 0; q < 5; q++) await new Promise(r => requestAnimationFrame(() => r()));
    const depois = ativos();
    return { antes: antes.size, depois: depois.size, ficaram: [...antes].filter(o => depois.has(o)).length };
  });
  verificar(estaveis.depois > estaveis.antes && estaveis.ficaram === estaveis.antes,
    `no rush chegam mais veículos (${estaveis.antes} → ${estaveis.depois}) e os ${estaveis.ficaram} que já estavam continuam na avenida`);

  // pedestre que chega ao fim da calçada dá meia-volta, sem teleporte
  const calcada = await pag.evaluate(async () => {
    Mapa.definirHora(12);
    let maior = 0; const ant = new Map();
    for (let q = 0; q < 60; q++) {
      await new Promise(r => requestAnimationFrame(() => r()));
      Mapa.atores().filter(a => a.tipo === 'pessoa' && a.obj.visible).forEach(a => {
        const p = a.obj.position, o = ant.get(a.obj);
        if (o) maior = Math.max(maior, Math.hypot(p.x - o.x, p.z - o.z));
        ant.set(a.obj, { x: p.x, z: p.z });
      });
    }
    return maior;
  });
  verificar(calcada < .2, `pedestres andam sem saltos (maior deslocamento num quadro: ${calcada.toFixed(3)})`);

  verificar(erros.length === 0, 'sem erros no console' + (erros.length ? ': ' + erros.slice(0, 3).join(' | ') : ''));
});
