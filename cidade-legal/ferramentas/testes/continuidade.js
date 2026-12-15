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

  // avenida sem travar: 4 minutos de rush simulados (bicicletas que vêm das ruas locais, conversões à esquerda,
  // ônibus, faixa e semáforo de pedestres); nenhum veículo fica 30 s parado no mesmo ponto da cidade
  const trava = await pag.evaluate(() => {
    const livre = i => i >= 0 && !s.mapa[i] && !emAPP(i);
    for (let r = 1; r < ALTURA - 1; r += 3) for (const lado of [-1, 1]) {
      const col = []; for (let k = 0; k < 4; k++) col.push(r * LARGURA + COLUNA_RUA + lado * (k + 1));
      if (!col.every(livre)) continue;
      col.forEach(i => { s.mapa[i] = { tipo: 'ruaLocal' }; });
      col.forEach(i => [i - LARGURA, i + LARGURA].forEach(j => { if (livre(j)) s.mapa[j] = { tipo: 'condominio', nivel: 3 }; }));
    }
    ['micromobilidade', 'terminal', 'pontoOnibus', 'fabrica', 'pontoTaxi', 'ciclovia'].forEach(tipo => { const i = s.mapa.findIndex((l, i) => livre(i) && beiraRua(i)); if (i >= 0) s.mapa[i] = { tipo, nivel: 1 }; });
    const vAv = [...lotesAvenida()].filter(i => i % LARGURA === COLUNA_RUA && Math.abs(Math.floor(i / LARGURA) - LINHA_RUA) > 2);
    if (vAv.length > 4) { s.mapa[vAv[2]].via = 'faixaPedestre'; s.mapa[vAv[vAv.length - 3]].via = 'semaforoPedestre'; }
    render();
    Object.defineProperty(s, 'pop', { get: () => 300, set() {}, configurable: true });
    const parado = new Map(); let pior = { t: 0 };
    for (let q = 0; q < 48; q++) {
      Mapa.definirHora(17.5);
      Mapa.simular(5);
      Mapa.atores().filter(a => (a.tipo === 'avenida' || a.tipo === 'local') && a.obj.visible).forEach(a => {
        const p = a.obj.position, o = parado.get(a.obj), dentro = Math.abs(p.x) < LARGURA / 2 && Math.abs(p.z) < ALTURA / 2;
        const t = o && dentro && Math.hypot(o.x - p.x, o.z - p.z) < .03 ? o.t + 5 : 0;
        parado.set(a.obj, { x: p.x, z: p.z, t });
        if (t > pior.t) pior = { t, x: p.x.toFixed(1), z: p.z.toFixed(1) };
      });
    }
    return pior;
  });
  verificar(trava.t < 30, `4 min de rush: a avenida não trava (maior tempo parado no mesmo ponto: ${trava.t} s${trava.t ? ` em ${trava.x}, ${trava.z}` : ''})`);

  // curvas e manobras: ninguém sai da rua, dá salto ou gira de repente (2 min de rush simulados, quadro a quadro)
  const curvas = await pag.evaluate(() => {
    const ruaEm = (x, z) => { const c = Math.floor(x + LARGURA / 2), r = Math.floor(z + ALTURA / 2); if (c < 0 || r < 0 || c >= LARGURA || r >= ALTURA) return true; const i = r * LARGURA + c; return ehRua(i) || lotesAvenida().has(i); };
    const ant = new Map(), achou = { fora: [], salto: [], giro: [] };
    for (let q = 0; q < 2400; q++) {
      Mapa.definirHora(17.5); Mapa.simular(.05);
      Mapa.atores().filter(a => a.tipo === 'local' || a.tipo === 'avenida').forEach(a => {
        if (!(a.obj.visible && a.esc > .5)) { ant.delete(a.obj); return; }
        const p = a.obj.position, ry = a.obj.rotation.y, o = ant.get(a.obj), onde = `${a.tipo}${a.estado ? '/' + a.estado : ''} em ${p.x.toFixed(1)}, ${p.z.toFixed(1)}`;
        if (!ruaEm(p.x, p.z)) achou.fora.push(onde);
        if (o) {
          const d = Math.hypot(p.x - o.x, p.z - o.z); if (d > .14) achou.salto.push(`${onde} (${d.toFixed(2)})`);
          let g = Math.abs(ry - o.ry) % (2 * Math.PI); if (g > Math.PI) g = 2 * Math.PI - g; if (g > .6) achou.giro.push(`${onde} (${g.toFixed(2)} rad)`);
        }
        ant.set(a.obj, { x: p.x, z: p.z, ry });
      });
    }
    return achou;
  });
  verificar(!curvas.fora.length, `nenhum veículo sai da rua${curvas.fora.length ? ': ' + curvas.fora.slice(0, 3).join('; ') : ''}`);
  verificar(!curvas.salto.length, `nenhum veículo salta de um quadro para o outro${curvas.salto.length ? ': ' + curvas.salto.slice(0, 3).join('; ') : ''}`);
  verificar(!curvas.giro.length, `nas curvas e manobras ninguém gira de repente${curvas.giro.length ? ': ' + curvas.giro.slice(0, 3).join('; ') : ''}`);

  // varredura de bugs: rua solta (sem ligação com a avenida) não recebe carros, e demolir logo após virar o mês não quebra
  const solta = await pag.evaluate(async () => {
    const vazio = k => !s.mapa[k] && liberado(k) && !emAPP(k) && !lotesAvenida().has(k);
    const semRua = k => !ehRua(k) && !lotesAvenida().has(k);
    const livre = [...Array(LARGURA * ALTURA).keys()].find(i => {
      const c = i % LARGURA, r = Math.floor(i / LARGURA);
      if (c < 2 || c > LARGURA - 4 || r < 2 || r > ALTURA - 3) return false;
      const viz = [-1, 2].flatMap(dc => [-1, 0, 1].map(dr => i + dc + dr * LARGURA)).concat([0, 1].flatMap(dc => [-1, 1].map(dr => i + dc + dr * LARGURA)));
      return vazio(i) && vazio(i + 1) && viz.every(semRua);
    });
    s.dinheiro += 5000; s.selecionado = 'ruaLocal';
    if (livre !== undefined) { construirEm(livre); construirEm(livre + 1); render(); }
    const feitas = livre !== undefined && ehRua(livre) && ehRua(livre + 1);
    Mapa.definirHora(17.5); Mapa.simular(20);
    const nela = feitas ? Mapa.atores().filter(a => a.tipo === 'local' && (a.tile === livre || a.tile === livre + 1) && a.obj.visible && a.esc > .5).length : 0;
    const casa = s.mapa.findIndex(l => l && RESIDENCIAIS.includes(l.tipo));
    proximoMes();
    if (casa >= 0) demolir(casa);
    await new Promise(r => setTimeout(r, 700));
    return { nela, pulou: !feitas };
  });
  verificar(solta.pulou || solta.nela === 0, `rua solta, sem ligação com a avenida, não recebe carros (${solta.pulou ? "sem espaço livre no mapa: teste pulado" : "achados: " + solta.nela})`);

  verificar(erros.length === 0, 'sem erros no console' + (erros.length ? ': ' + erros.slice(0, 3).join(' | ') : ''));
});
