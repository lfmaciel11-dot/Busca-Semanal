/* ══════════════════════════════════════════════════════════════════════════
   CIDADE LEGAL — Cena 3D (Three.js r147, em vendor/)
   Cada lote mede 1×1 unidade. O chão, as ruas e a água usam InstancedMesh;
   cada prédio é um THREE.Group montado com primitivas (caixas, cilindros,
   cones, esferas) e fachadas com janelas desenhadas em canvas.
   Há um relógio próprio: o sol cruza o céu, anoitece (janelas e postes
   acendem) e cada "Próximo mês" passa um dia acelerado. O mês do calendário
   define a estação (cor das árvores e da grama, ipês floridos). Bairros não
   comprados ficam sombreados, com mata e placa de preço.
   Mesma interface pública do renderizador isométrico.
══════════════════════════════════════════════════════════════════════════ */

const Cena = (() => {
  let renderer, scene, camera, controls, cv, aoClicar, aoClicarPessoa, pessoaSobMouse = -1;
  let sol, lua, hemi, estrelas, plano, destaque, rotulo, relogioEl, ceuMat, solDisco, luaDisco, grama;
  let mostrarPlacas = true, reduzido = false, diaParado = 0;
  let hora = 9, lapso = null, estacaoAtual = '', bairrosDesenhados = '', voo = null;
  const pessoas = [], zonas = {};
  const predios = {};      // lote → THREE.Group
  const postesLocais = []; // postes de luz das ruas locais (saem da ponta da faixa de pedestres)
  const tiposNoLote = {};  // lote → tipo desenhado (para detectar mudanças)
  const vias = {}, viasNoLote = {}; // dispositivos de trânsito sobre as ruas
  const emendas = {}, emendasNoLote = {}; // abertura da calçada da avenida onde chega uma rua local
  const acessos = {}, acessosNoLote = {}; // acessibilidade sobre as ruas (vários por trecho)
  const enfeites = {};     // lote → árvore decorativa
  const baloes = {};       // lote → sprite ❗
  const brotando = {};     // lote → instante da construção
  const carros = [], nuvens = [], postes = [], luzesRua = [];
  let ruaIluminada = false;
  const animados = []; // funções (t) chamadas a cada quadro: espuma, cachoeira, brilho das luzes
  let fantasma = null, fantasmaTipo = null, hover = -1, cursor = -1;
  let moverPorTeclado = () => {};
  let matAguaRio = null, texAgua = [], matRua, matCruz, matAvenida, matGrama, matCampo, chuva, pmrem, envCena, envAlvo, envDia = -1, envChuva = null, diaAtual = 1;
  let relogioExtra = 0; // os testes adiantam o relógio para simular minutos de trânsito de uma vez
  const relogio = () => performance.now() / 1000 + relogioExtra;

  const posX = c => c - LARGURA / 2 + .5;
  const posZ = r => r - ALTURA / 2 + .5;

  /* ── Materiais e texturas (com cache) ───────────────────────────────────── */
  const cacheMat = {};
  function mat(cor, extra = {}) {
    const k = cor + JSON.stringify(extra);
    if (cacheMat[k]) return cacheMat[k];
    const m = cacheMat[k] = new THREE.MeshStandardMaterial({ color: cor, roughness: .85, metalness: 0, ...extra });
    if (extra.metalness || extra.roughness < .3) materiaisReflexo.push(m);
    return m;
  }
  const materiaisNoturnos = []; // materiais que acendem à noite
  let luzesAgora = 0;
  const basicosDia = []; // materiais sem luz (espuma, queda d'água): escurecem à noite
  const escurecerNoite = m => { m.userData.base = m.color.clone(); basicosDia.push(m); return m; };            // 0 de dia, 1 à noite (atualizado em aplicarHora)
  // poça de luz amarelada no chão sob os postes (soma de cor; some de dia)
  let texPoca = null;
  const matPoca = new THREE.MeshBasicMaterial({ color: '#FFC877', transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 });
  function pocaDeLuz(raio, x = 0, y = .02, z = 0) {
    garantirTexPoca();
    const m = new THREE.Mesh(new THREE.PlaneGeometry(raio * 2, raio * 2), matPoca);
    m.rotation.x = -Math.PI / 2; m.position.set(x, y, z); m.renderOrder = 5; m.castShadow = m.receiveShadow = false; return m;
  }
  function garantirTexPoca() {
    if (!texPoca) {
      texPoca = canvasTex(128, 128, (ctx) => { const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(.35, 'rgba(255,255,255,.55)'); g.addColorStop(1, 'rgba(255,255,255,0)'); ctx.fillStyle = g; ctx.fillRect(0, 0, 128, 128); });
      matPoca.map = texPoca; matPoca.needsUpdate = true; matHalo.map = texPoca; matHalo.needsUpdate = true;
      PECAS.facho.map = texPoca; PECAS.facho.needsUpdate = true;
    }
  }
  const materiaisReflexo = [];  // vidros, água e metais: refletem o céu

  function canvasTex(w, h, desenhar, linear = false) {
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    desenhar(c.getContext('2d'), w, h);
    const t = new THREE.CanvasTexture(c);
    t.anisotropy = anisoMax; if (!linear) t.encoding = THREE.sRGBEncoding;
    return t;
  }

  /* ── Texturas PBR geradas (texturas.js): cor + relevo ───────────────────── */
  const IMG = {};
  let pronto = false, anisoMax = 4;
  function carregarImagens() {
    if (typeof TEXTURAS === 'undefined') return Promise.resolve(); // const global não fica em window
    const tarefas = [];
    Object.entries(TEXTURAS).forEach(([nome, tx]) => ['cor', 'relevo'].forEach(tipo => tarefas.push(new Promise(ok => {
      const im = new Image();
      im.onload = () => { IMG[nome + '_' + tipo] = im; ok(); };
      im.onerror = ok; im.src = tx[tipo];
    }))));
    return Promise.all(tarefas);
  }
  function texImagem(nome, tipo, rx = 1, ry = rx) {
    const im = IMG[nome + '_' + tipo];
    if (!im) return null;
    const tx = new THREE.Texture(im);
    tx.needsUpdate = true; tx.wrapS = tx.wrapT = THREE.RepeatWrapping; tx.repeat.set(rx, ry); tx.anisotropy = anisoMax;
    if (tipo === 'cor') tx.encoding = THREE.sRGBEncoding;
    return tx;
  }
  const cachePbr = {};
  // Material com textura de cor e de relevo; "extra.color" tinge a textura
  function pbr(nome, rx = 1, ry = rx, extra = {}) {
    const k = [nome, rx, ry, JSON.stringify(extra)].join('|');
    if (cachePbr[k]) return cachePbr[k];
    const m = new THREE.MeshStandardMaterial({ roughness: .9, ...extra });
    const cor = texImagem(nome, 'cor', rx, ry), rel = texImagem(nome, 'relevo', rx, ry);
    if (cor) m.map = cor; else if (!extra.color) m.color.set('#9A9A9A');
    if (rel) m.normalMap = rel;
    return (cachePbr[k] = m);
  }
  // Desenha a imagem repetida rep×rep vezes no retângulo
  function ladrilhar(ctx, nome, tipo, x, y, w, h, rep = 1) {
    const im = IMG[nome + '_' + tipo];
    if (!im) return false;
    for (let i = 0; i < rep; i++) for (let j = 0; j < rep; j++) ctx.drawImage(im, x + i * w / rep, y + j * h / rep, w / rep, h / rep);
    return true;
  }

  // Texturas de parede desenhadas em canvas: reboco, tijolo, concreto, madeira e vidro espelhado
  function pintarParede(ctx, W, H, cor, tipo) {
    ctx.fillStyle = cor; ctx.fillRect(0, 0, W, H);
    const pontilhar = (n, a) => { for (let k = 0; k < n; k++) { ctx.fillStyle = Math.random() < .5 ? `rgba(0,0,0,${a})` : `rgba(255,255,255,${a})`; ctx.fillRect(Math.random() * W, Math.random() * H, 2, 2); } };
    if (tipo === 'tijolo') {
      for (let y = 0, l = 0; y < H; y += 8, l++) for (let x = (l % 2) * -8; x < W; x += 16) {
        const v = Math.random() * .16 - .08;
        ctx.fillStyle = v > 0 ? `rgba(255,255,255,${v})` : `rgba(0,0,0,${-v})`; ctx.fillRect(x + 1, y + 1, 14, 6);
        ctx.fillStyle = 'rgba(235,225,210,.55)'; ctx.fillRect(x, y, 1, 8);
      }
      ctx.fillStyle = 'rgba(235,225,210,.55)'; for (let y = 0; y < H; y += 8) ctx.fillRect(0, y, W, 1);
    } else if (tipo === 'concreto') {
      pontilhar(500, .06);
      ctx.fillStyle = 'rgba(0,0,0,.12)'; for (let x = 0; x < W; x += 32) ctx.fillRect(x, 0, 1, H); for (let y = 0; y < H; y += 32) ctx.fillRect(0, y, W, 1);
    } else if (tipo === 'madeira') {
      for (let x = 0; x < W; x += 10) { ctx.fillStyle = 'rgba(0,0,0,.18)'; ctx.fillRect(x, 0, 1, H); ctx.fillStyle = 'rgba(0,0,0,.05)'; ctx.fillRect(x + 4, 0, 1, H); }
    } else if (tipo === 'vidro') {
      const g = ctx.createLinearGradient(0, 0, W, H); g.addColorStop(0, tom(cor, .35)); g.addColorStop(.5, cor); g.addColorStop(1, tom(cor, -.25));
      ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    } else pontilhar(350, .05); // reboco
  }
  function tom(hex, k) {
    const c = new THREE.Color(hex); return '#' + (k > 0 ? c.lerp(new THREE.Color('#FFFFFF'), k) : c.lerp(new THREE.Color('#000000'), -k)).getHexString();
  }
  // Repetição de textura para telhados (telhas de barro) e pisos
  const texRepetida = (w, h, desenhar, rx, ry) => { const tx = canvasTex(w, h, desenhar); tx.wrapS = tx.wrapT = THREE.RepeatWrapping; tx.repeat.set(rx, ry); return tx; };
  let texTelha, texPedra, texPiso;
  function texturasBase() {
    // folhagem: manchas de folhas claras e escuras (a cor vem da estação)
    const folhas = (claro) => texRepetida(128, 128, (ctx) => {
      ctx.fillStyle = claro ? '#E2E2E2' : '#C8C8C8'; ctx.fillRect(0, 0, 128, 128);
      for (let k = 0; k < 900; k++) {
        const v = 150 + Math.floor(Math.random() * 105);
        ctx.fillStyle = `rgb(${v},${v},${v})`;
        ctx.save(); ctx.translate(Math.random() * 128, Math.random() * 128); ctx.rotate(Math.random() * 3.2);
        ctx.beginPath(); ctx.ellipse(0, 0, 3.2, 1.6, 0, 0, 7); ctx.fill(); ctx.restore();
      }
    }, 2, 2);
    const tf = folhas(true), tp = folhas(false);
    [FOLHAS.copa, FOLHAS.clara, FOLHAS.ipe].forEach(m => { m.map = tf; m.needsUpdate = true; });
    FOLHAS.pinho.map = tp; FOLHAS.pinho.needsUpdate = true;
    [FOLHASV.copa, FOLHASV.clara, FOLHASV.ipe].forEach(m => { m.map = tf; m.needsUpdate = true; }); FOLHASV.pinho.map = tp; FOLHASV.pinho.needsUpdate = true;
    texTelha = texRepetida(64, 64, (ctx) => {
      ctx.fillStyle = '#F2F2F2'; ctx.fillRect(0, 0, 64, 64);
      for (let y = 0; y < 64; y += 10) for (let x = (y / 10 % 2) * -6; x < 64; x += 12) {
        const g = ctx.createLinearGradient(x, 0, x + 12, 0); g.addColorStop(0, '#BDBDBD'); g.addColorStop(.5, '#FFFFFF'); g.addColorStop(1, '#A8A8A8');
        ctx.fillStyle = g; ctx.fillRect(x, y, 12, 9);
        ctx.fillStyle = 'rgba(0,0,0,.25)'; ctx.fillRect(x, y + 9, 12, 1);
      }
    }, 3, 3);
    texPedra = texRepetida(128, 128, (ctx) => { // calçadão de pedra portuguesa em ondas
      ctx.fillStyle = '#F4F1EA'; ctx.fillRect(0, 0, 128, 128);
      ctx.strokeStyle = '#2B2B2B'; ctx.lineWidth = 9;
      for (let k = -1; k < 4; k++) { ctx.beginPath(); for (let x = 0; x <= 128; x += 4) { const y = k * 40 + 20 + Math.sin(x / 128 * Math.PI * 2) * 14; x ? ctx.lineTo(x, y) : ctx.moveTo(x, y); } ctx.stroke(); }
      for (let k = 0; k < 400; k++) { ctx.fillStyle = 'rgba(0,0,0,.06)'; ctx.fillRect(Math.random() * 128, Math.random() * 128, 2, 2); }
    }, 2, 2);
    texPiso = texRepetida(64, 64, (ctx) => {
      ctx.fillStyle = '#E2DDD2'; ctx.fillRect(0, 0, 64, 64);
      ctx.fillStyle = 'rgba(0,0,0,.12)'; for (let x = 0; x < 64; x += 16) ctx.fillRect(x, 0, 1, 64); for (let y = 0; y < 64; y += 16) ctx.fillRect(0, y, 64, 1);
    }, 4, 4);
  }
  const cacheTelha = {};
  function matTelha(cor) {
    if (cacheTelha[cor]) return cacheTelha[cor];
    const m = IMG.telha_cor ? pbr('telha', 2.4, 2.4, { color: cor, roughness: .75 }) : new THREE.MeshStandardMaterial({ color: cor, map: texTelha, roughness: .8 });
    [m.map, m.normalMap].forEach(tx => { if (tx) { tx.center.set(.5, .5); tx.rotation = Math.PI / 2; } });
    return (cacheTelha[cor] = m);
  }

  // Fachada: parede com textura (tijolo, reboco, concreto, madeira ou vidro) e janelas
  // com moldura, vidro e reflexo; o emissiveMap acende as janelas à noite
  const PAREDES = { tijolo: { rep: 2, tingir: 0 }, reboco: { rep: 1, tingir: 1 }, concreto: { rep: 1, tingir: .45 }, madeira: { rep: 1, tingir: 0 } };
  const cacheFachada = {};
  function fachada(cor, cols, linhas, opc = {}) {
    const parede = opc.parede || 'reboco', vidro = opc.vidro || '#7FA9C4';
    const k = [cor, cols, linhas, vidro, parede].join('|');
    if (cacheFachada[k]) return cacheFachada[k];
    const cortina = parede === 'vidro', cfg = PAREDES[parede];
    const janelas = (ctx, W, modo) => {
      for (let i = 0; i < cols; i++) for (let j = 0; j < linhas; j++) {
        const x = W * (i + (cortina ? .03 : .24)) / cols, y = W * (j + (cortina ? .04 : .2)) / linhas;
        const w = W * (cortina ? .94 : .52) / cols, h = W * (cortina ? .9 : .52) / linhas, m = W / 100;
        if (modo === 'luz') { ctx.fillStyle = ((i * 7 + j * 5) % 4) ? '#FFD27A' : '#000'; ctx.fillRect(x, y, w, h); continue; }
        if (modo === 'relevo') { ctx.fillStyle = 'rgb(128,128,255)'; ctx.fillRect(x - m, y - m, w + 2 * m, h + 3 * m); continue; }
        if (!cortina) { ctx.fillStyle = '#E9E6DF'; ctx.fillRect(x - m, y - m, w + 2 * m, h + 2 * m); } // moldura
        const g = ctx.createLinearGradient(x, y, x + w * .4, y + h);
        g.addColorStop(0, tom(vidro, .35)); g.addColorStop(.45, vidro); g.addColorStop(1, tom(vidro, -.55));
        ctx.fillStyle = g; ctx.fillRect(x, y, w, h);
        ctx.fillStyle = 'rgba(255,255,255,.16)'; // reflexo do céu
        ctx.beginPath(); ctx.moveTo(x, y + h * .75); ctx.lineTo(x + w * .55, y); ctx.lineTo(x + w * .8, y); ctx.lineTo(x, y + h); ctx.fill();
        ctx.fillStyle = cortina ? 'rgba(40,50,60,.8)' : '#E9E6DF';             // caixilhos
        const e = cortina ? Math.max(1, m * .5) : m * .7;
        ctx.fillRect(x + w / 2 - e / 2, y, e, h); if (!cortina) ctx.fillRect(x, y + h * .45, w, e);
        if (!cortina) { ctx.fillStyle = 'rgba(0,0,0,.35)'; ctx.fillRect(x - m, y + h + m, w + 2 * m, m * 1.4); } // peitoril
      }
    };
    // Desgaste: sujeira junto ao chão, sombra sob o beiral, escorridos sob as janelas e manchas
    const envelhecer = (ctx, S, vidro) => {
      let g = ctx.createLinearGradient(0, S, 0, S * .8);
      g.addColorStop(0, 'rgba(55,42,30,.38)'); g.addColorStop(1, 'rgba(55,42,30,0)');
      ctx.fillStyle = g; ctx.fillRect(0, S * .8, S, S * .2);
      g = ctx.createLinearGradient(0, 0, 0, S * .07);
      g.addColorStop(0, 'rgba(0,0,0,.22)'); g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g; ctx.fillRect(0, 0, S, S * .07);
      if (vidro) return;
      for (let i = 0; i < cols; i++) for (let j = 0; j < linhas; j++) {
        const x = S * (i + .24) / cols, y = S * (j + .2) / linhas + S * .55 / linhas, w = S * .52 / cols, h = S * .4 / linhas;
        g = ctx.createLinearGradient(0, y, 0, y + h);
        g.addColorStop(0, 'rgba(40,35,30,.16)'); g.addColorStop(1, 'rgba(40,35,30,0)');
        ctx.fillStyle = g; ctx.fillRect(x + w * .15, y, w * .7, h);
      }
      for (let k = 0; k < 7; k++) {
        const x = Math.random() * S, y = Math.random() * S, r = S * (.05 + Math.random() * .12);
        g = ctx.createRadialGradient(x, y, 0, x, y, r);
        g.addColorStop(0, `rgba(${Math.random() < .5 ? '60,50,40' : '255,255,255'},.07)`); g.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = g; ctx.fillRect(x - r, y - r, r * 2, r * 2);
      }
    };
    const W = 512;
    const map = canvasTex(W, W, (ctx) => {
      if (cortina) { ctx.fillStyle = tom(cor, -.3); ctx.fillRect(0, 0, W, W); }
      else if (cfg && ladrilhar(ctx, parede, 'cor', 0, 0, W, W, cfg.rep)) {
        if (cfg.tingir) { ctx.globalCompositeOperation = 'multiply'; ctx.globalAlpha = cfg.tingir; ctx.fillStyle = cor; ctx.fillRect(0, 0, W, W); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over'; }
      } else pintarParede(ctx, W, W, cor, parede);
      janelas(ctx, W, 'cor');
      envelhecer(ctx, W, cortina);
    });
    const normalMap = canvasTex(256, 256, (ctx) => {
      if (cortina || !cfg || !ladrilhar(ctx, parede, 'relevo', 0, 0, 256, 256, cfg.rep)) { ctx.fillStyle = 'rgb(128,128,255)'; ctx.fillRect(0, 0, 256, 256); }
      janelas(ctx, 256, 'relevo');
    }, true);
    const emissiveMap = canvasTex(256, 256, (ctx) => { ctx.fillStyle = '#000'; ctx.fillRect(0, 0, 256, 256); janelas(ctx, 256, 'luz'); });
    const lateral = new THREE.MeshStandardMaterial({ map, normalMap, emissiveMap, emissive: 0xffffff, emissiveIntensity: 0,
      roughness: cortina ? .18 : .88, metalness: cortina ? .35 : 0 });
    lateral.userData.fachada = { cor, cols, linhas, cortina, parede };
    materiaisNoturnos.push(lateral);
    if (cortina) materiaisReflexo.push(lateral);
    const topo = mat(tom(cor, -.1));
    return (cacheFachada[k] = [lateral, lateral, topo, topo, lateral, lateral]);
  }

  /* ── Construtores de geometria ──────────────────────────────────────────── */
  function malha(geo, material, x = 0, y = 0, z = 0) {
    const m = new THREE.Mesh(geo, material);
    m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true;
    return m;
  }
  const caixa = (w, h, d, material, x = 0, y = 0, z = 0) =>
    malha(new THREE.BoxGeometry(w, h, d), typeof material === 'string' ? mat(material) : material, x, y + h / 2, z);
  const cilindro = (rt, rb, h, cor, x = 0, y = 0, z = 0, seg = 16) =>
    malha(new THREE.CylinderGeometry(rt, rb, h, seg), typeof cor === 'string' ? mat(cor) : cor, x, y + h / 2, z);
  /* ── Iluminação pública: poste com braço, lâmpada LED, halo e poça de luz ── */
  const matLampada = new THREE.MeshStandardMaterial({ color: '#FFF6D0', emissive: '#FFD9A0', emissiveIntensity: 0 });
  matLampada.userData = { farol: true, poste: true }; materiaisNoturnos.push(matLampada);
  const matHalo = new THREE.SpriteMaterial({ color: '#FFD49A', transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending });
  const cabecasPoste = []; // marca o ponto de cada lâmpada: as luzes reais vão para as mais próximas da câmera
  function montarPoste(x, z, ax, az, esc = 1) { // (ax, az): sentido do braço, para dentro da pista
    garantirTexPoca();
    const metal = mat('#5B6470', { metalness: .5, roughness: .45 });
    const g = new THREE.Group();
    g.add(cilindro(.026, .03, .04, '#7A808A', 0, 0, 0, 8));            // base
    g.add(cilindro(.011, .017, .6, metal, 0, .02, 0, 8));             // coluna
    const braco = new THREE.Group(); braco.rotation.y = Math.atan2(-az, ax);
    const curva = new THREE.Mesh(new THREE.TorusGeometry(.06, .007, 6, 10, Math.PI / 2), metal);
    curva.position.set(.06, .62, 0); curva.rotation.z = Math.PI / 2; braco.add(curva);
    braco.add(caixa(.16, .012, .012, metal, .14, .676, 0));
    braco.add(caixa(.11, .02, .05, mat('#3A414B', { metalness: .4, roughness: .5 }), .25, .665, 0)); // luminária
    const led = caixa(.09, .004, .036, matLampada, .25, .661, 0); led.castShadow = false; braco.add(led);
    const halo = new THREE.Sprite(matHalo); halo.position.set(.25, .64, 0); halo.scale.setScalar(.27); halo.raycast = () => {}; halo.renderOrder = 6; braco.add(halo);
    const cabeca = new THREE.Object3D(); cabeca.position.set(.25, .6, 0); braco.add(cabeca); cabecasPoste.push(cabeca);
    braco.add(pocaDeLuz(.52, .22, .022 / esc, 0));
    g.add(braco); g.userData.braco = braco;
    g.position.set(x, 0, z); g.scale.setScalar(esc);
    return g;
  }
  // Junta várias geometrias numa só, com cor por vértice: um objeto para desenhar em vez de dezenas
  const Mx = (x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx) =>
    new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(sx, sy, sz));
  function juntar(partes) { // [geometria, cor (hex ou função(x, y, z, k) → [r, g, b] linear), matriz?]
    const prep = partes.filter(Boolean).map(([geo, cor, m], k) => {
      const g = geo.index ? geo.toNonIndexed() : geo.clone();
      if (m) g.applyMatrix4(m);
      if (!g.attributes.normal) g.computeVertexNormals();
      return [g, cor, k];
    });
    const total = prep.reduce((soma, [g]) => soma + g.attributes.position.count, 0);
    const pos = new Float32Array(total * 3), nor = new Float32Array(total * 3), col = new Float32Array(total * 3), uv = new Float32Array(total * 2);
    let o = 0; const c = new THREE.Color();
    prep.forEach(([g, cor, k]) => {
      const p = g.attributes.position, n = p.count;
      pos.set(p.array, o * 3); nor.set(g.attributes.normal.array, o * 3);
      if (g.attributes.uv) uv.set(g.attributes.uv.array, o * 2);
      if (typeof cor === 'function') for (let v = 0; v < n; v++) col.set(cor(p.getX(v), p.getY(v), p.getZ(v), k), (o + v) * 3);
      else { c.set(cor); for (let v = 0; v < n; v++) { col[(o + v) * 3] = c.r; col[(o + v) * 3 + 1] = c.g; col[(o + v) * 3 + 2] = c.b; } }
      o += n; g.dispose();
    });
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3)); geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    return geo;
  }
  const cacheVC = {};
  const matVC = (rugosidade = .8, metal = 0) => {
    const k = rugosidade + '|' + metal;
    if (!cacheVC[k]) { cacheVC[k] = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: rugosidade, metalness: metal }); if (metal) materiaisReflexo.push(cacheVC[k]); }
    return cacheVC[k];
  };
  const hashR = a => { const x = Math.sin(a * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
  const linear = hex => { const c = new THREE.Color(hex); return [c.r, c.g, c.b]; };
  let matCont = null; // contêiner: chapa ondulada (a cor vem do vértice)
  function matConteiner() {
    if (!matCont) {
      const tx = canvasTex(128, 64, (ctx, W, H) => {
        ctx.fillStyle = '#FFFFFF'; ctx.fillRect(0, 0, W, H);
        for (let x = 0; x < W; x += 6) { ctx.fillStyle = 'rgba(0,0,0,.2)'; ctx.fillRect(x, 0, 2, H); ctx.fillStyle = 'rgba(255,255,255,.5)'; ctx.fillRect(x + 3, 0, 1, H); }
        ctx.strokeStyle = 'rgba(0,0,0,.5)'; ctx.lineWidth = 5; ctx.strokeRect(2, 2, W - 4, H - 4);
        ctx.fillStyle = 'rgba(255,255,255,.75)'; ctx.fillRect(12, 10, 34, 9);
      });
      matCont = new THREE.MeshStandardMaterial({ map: tx, vertexColors: true, roughness: .6, metalness: .15 });
    }
    return matCont;
  }
  function cupula(r, cor, x, y, z, extra) {
    return malha(new THREE.SphereGeometry(r, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2), mat(cor, extra), x, y, z);
  }
  function telhado4(w, d, h) { // quatro águas com cumeeira ao longo do lado maior
    const c = Math.max(0, (w - d) / 2), hw = w / 2, hd = d / 2;
    const P = [[-hw, 0, -hd], [hw, 0, -hd], [hw, 0, hd], [-hw, 0, hd], [-c, h, 0], [c, h, 0]];
    const F = [[0, 4, 5], [0, 5, 1], [1, 5, 2], [2, 5, 4], [2, 4, 3], [3, 4, 0]];
    const pos = [], uv = [];
    F.forEach(t => t.forEach(k => { pos.push(...P[k]); uv.push(P[k][0] / w + .5, P[k][2] / d + .5 + P[k][1]); }));
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    geo.computeVertexNormals(); return geo;
  }
  function duasAguas(w, h, d, cor, y) { // cumeeira ao longo de z
    const forma = new THREE.Shape();
    forma.moveTo(-w / 2, 0); forma.lineTo(w / 2, 0); forma.lineTo(0, h); forma.lineTo(-w / 2, 0);
    const geo = new THREE.ExtrudeGeometry(forma, { depth: d, bevelEnabled: false });
    geo.translate(0, 0, -d / 2);
    return malha(geo, matTelha(cor), 0, y, 0);
  }
  // Materiais de folhagem compartilhados: mudam de cor conforme a estação
  const FOLHAS = {
    copa: new THREE.MeshStandardMaterial({ color: '#4FA64C', roughness: .85 }),
    clara: new THREE.MeshStandardMaterial({ color: '#66BF5C', roughness: .85 }),
    pinho: new THREE.MeshStandardMaterial({ color: '#2E7D4F', roughness: .85 }),
    ipe: new THREE.MeshStandardMaterial({ color: '#4FA64C', roughness: .85 }),
  };
  const ESTACOES = {
    verao: { copa: '#3F9A45', clara: '#5DB956', pinho: '#2C7A4B', grama: '#5FAE45', tinta: '#BFD0B0' },
    outono: { copa: '#8FA43E', clara: '#C9A23D', pinho: '#3B7A4E', grama: '#7AA84A', tinta: '#CBBF8E' },
    inverno: { copa: '#6E9346', clara: '#88A85A', pinho: '#3A6E4C', grama: '#8AAA55', tinta: '#C2B98C' },
    primavera: { copa: '#4BAE4E', clara: '#7CCB5A', pinho: '#2E7D4F', grama: '#5DB847', tinta: '#C4D8B2' },
  };
  // Árvores: tronco e copa são duas peças, com cor por vértice — a copa fica mais escura por baixo e
  // por dentro (sombra entre as folhas) e mais clara nas pontas. Tipos: 0 copa (3 formatos), 1 pinheiro,
  // 2 ipê, 3 palmeira (coqueiro), 4 araucária. As geometrias ficam guardadas e são reaproveitadas.
  const FOLHASV = {};
  Object.keys(FOLHAS).forEach(k => { FOLHASV[k] = new THREE.MeshStandardMaterial({ color: FOLHAS[k].color.clone(), roughness: .88, vertexColors: true }); });
  const matCasca = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .95 });
  const cacheArvore = {};
  function bolota(r, x, y, z, s, ax = 1, ay = .9) {
    const g = new THREE.IcosahedronGeometry(r, 1), p = g.attributes.position;
    for (let k = 0; k < p.count; k++) {
      const vx = p.getX(k), vy = p.getY(k), vz = p.getZ(k), d = 1 + .24 * (hashR(vx * 31.7 + vy * 17.3 + vz * 13.1 + s) - .5);
      p.setXYZ(k, vx * d * ax, vy * d * ay, vz * d * ax);
    }
    g.translate(x, y, z); return g;
  }
  function geoArvore(tipo, v) {
    const k = tipo + ':' + v;
    if (cacheArvore[k]) return cacheArvore[k];
    const casca = (y0, y1) => (x, y, z, n) => { const t = Math.max(0, Math.min(1, (y - y0) / (y1 - y0))), s = .55 + .45 * t + .08 * hashR(n); return [.2 * s, .12 * s, .07 * s]; };
    const partesTronco = [], partesCopa = [];
    let material = FOLHASV.copa, sombra;
    if (tipo === 1) { // pinheiro: camadas com borda irregular, a de baixo mais escura
      partesTronco.push([new THREE.CylinderGeometry(.018, .034, .3, 7), null, Mx(0, .15)]);
      const camadas = [[.19, .2, .17], [.16, .19, .26], [.13, .17, .35], [.095, .15, .44], [.055, .12, .52]];
      camadas.forEach(([r, h, y], n) => {
        const c = new THREE.ConeGeometry(r * (1 + v * .08), h, 12, 2), p = c.attributes.position;
        for (let q = 0; q < p.count; q++) if (p.getY(q) < h / 2 - .01) { const d = 1 + .3 * (hashR(p.getX(q) * 50 + p.getZ(q) * 70 + n) - .5); p.setX(q, p.getX(q) * d); p.setZ(q, p.getZ(q) * d); p.setY(q, p.getY(q) - (d - 1) * .05); }
        c.translate(0, y, 0); partesCopa.push([c, (x, yy, z) => { const t = (yy - (y - h / 2)) / h, s = .5 + .55 * t + n * .05; return [.75 * s, s, .8 * s]; }]);
      });
      material = FOLHASV.pinho;
    } else if (tipo === 3) { // palmeira: tronco em gomos inclinado, folhas pendentes e cocos
      let x = 0, y = 0;
      for (let n = 0; n < 7; n++) { const seg = new THREE.CylinderGeometry(.019 * (1 - n * .05), .024 * (1 - n * .05), .09, 7); partesTronco.push([seg, n % 2 ? '#7A5A3F' : '#937254', Mx(x, y + .045, 0, 0, 0, -n * .045)]); x += Math.sin(n * .045) * .09; y += .086; }
      [0, 2.1, 4.2].forEach(a => partesTronco.push([new THREE.SphereGeometry(.017, 8, 6), '#6B4F1D', Mx(x + Math.cos(a) * .022, y - .018, Math.sin(a) * .022)]));
      for (let n = 0; n < 10; n++) {
        const f = new THREE.ConeGeometry(.032, .32, 4, 4); f.translate(0, .16, 0); f.scale(1, 1, .2);
        const p = f.attributes.position; for (let q = 0; q < p.count; q++) { const t = p.getY(q) / .32; p.setZ(q, p.getZ(q) + t * t * .09); } // folha arqueada
        partesCopa.push([f, () => { const s = .75 + .35 * hashR(n); return [.8 * s, s, .7 * s]; }, new THREE.Matrix4().makeRotationY(n / 10 * Math.PI * 2 + v).multiply(new THREE.Matrix4().makeRotationX(1.05 + (n % 3) * .22)).setPosition(x, y, 0)]);
      }
      material = FOLHASV.clara;
    } else if (tipo === 4) { // araucária: tronco alto e copa em candelabro, achatada em cima
      partesTronco.push([new THREE.CylinderGeometry(.016, .03, .62, 7), null, Mx(0, .31)]);
      for (let n = 0; n < 6; n++) { const a = n / 6 * Math.PI * 2 + v; partesTronco.push([new THREE.CylinderGeometry(.006, .009, .17, 5), null, Mx(Math.cos(a) * .06, .55, Math.sin(a) * .06, Math.sin(a) * .9, 0, -Math.cos(a) * .9)]); }
      partesCopa.push([bolota(.09, 0, .66, 0, 3 + v, 1.6, .35)]);
      for (let n = 0; n < 7; n++) { const a = n / 7 * Math.PI * 2 + v; partesCopa.push([bolota(.075, Math.cos(a) * .13, .62 + (n % 2) * .02, Math.sin(a) * .13, n + v * 9, 1.3, .38)]); }
      sombra = [.55, .7]; material = FOLHASV.pinho;
    } else { // copa redonda, oval ou larga (ipê usa a larga)
      const larga = v === 2 || tipo === 2, oval = v === 1 && tipo !== 2;
      const cy = oval ? .44 : larga ? .38 : .4, R = larga ? .16 : .12, N = larga ? 12 : 10;
      partesTronco.push([new THREE.CylinderGeometry(.02, .04, cy - .05, 7), null, Mx(0, (cy - .05) / 2)]);
      partesTronco.push([new THREE.ConeGeometry(.06, .05, 7), null, Mx(0, .025)]); // raiz alargada
      [-1, 1, 0].forEach((l, n) => partesTronco.push([new THREE.CylinderGeometry(.007, .012, .16, 5), null, Mx(l * .04, cy - .1, (n === 2 ? .04 : 0), n === 2 ? .7 : 0, 0, -l * .7)]));
      partesCopa.push([bolota(larga ? .15 : .14, 0, cy, 0, v * 7 + tipo, larga ? 1.25 : 1, oval ? 1.25 : larga ? .7 : .9)]);
      for (let n = 0; n < N; n++) {
        const a = n * 2.39 + v, el = (hashR(n + v * 13) - .35) * (oval ? 1.4 : .8), rr = R * (.8 + .3 * hashR(n * 3 + v));
        partesCopa.push([bolota(.075 + .045 * hashR(n * 7 + v), Math.cos(a) * rr, cy + el * .12 + (oval ? (n / N - .5) * .14 : 0), Math.sin(a) * rr, n * 11 + v, 1, larga ? .75 : .9)]);
      }
      sombra = [cy - .17, cy + .14];
      material = tipo === 2 ? FOLHASV.ipe : v === 1 ? FOLHASV.clara : FOLHASV.copa;
    }
    const [y0, y1] = sombra || [.15, .55];
    const corCopa = (x, y, z, n) => {
      const t = Math.max(0, Math.min(1, (y - y0) / (y1 - y0))), fora = Math.min(1, Math.hypot(x, z) / .2);
      const s = (.45 + .55 * t + .18 * fora) * (.88 + .24 * hashR(n * 5.3 + tipo));
      return [s * (1 + (t - .5) * .12), s, s * .82];
    };
    const tronco = juntar(partesTronco.map(([g, cor, m]) => [g, cor || casca(0, .45), m]));
    const copa = juntar(partesCopa.map(([g, cor, m]) => [g, cor || corCopa, m]));
    return (cacheArvore[k] = { tronco, copa, material });
  }
  function arvore(tipo = 0, esc = 1) {
    const v = Math.floor(Math.random() * (tipo === 0 ? 3 : 2));
    const { tronco, copa, material } = geoArvore(tipo, v);
    const g = new THREE.Group();
    g.add(malha(tronco, matCasca)); g.add(malha(copa, material));
    g.scale.setScalar(esc);
    return g;
  }
  function aplicarEstacao(mesIdx) {
    const nome = [11, 0, 1].includes(mesIdx) ? 'verao' : mesIdx <= 4 ? 'outono' : mesIdx <= 7 ? 'inverno' : 'primavera';
    const chave = nome + mesIdx;
    if (chave === estacaoAtual) return;
    estacaoAtual = chave;
    const e = ESTACOES[nome];
    FOLHAS.copa.color.set(e.copa); FOLHAS.clara.color.set(e.clara); FOLHAS.pinho.color.set(e.pinho);
    // ipê-roxo floresce em junho/julho; ipê-amarelo em agosto/setembro
    FOLHAS.ipe.color.set(mesIdx === 5 || mesIdx === 6 ? '#B45FCB' : mesIdx === 7 || mesIdx === 8 ? '#F2C51C' : e.copa);
    Object.keys(FOLHASV).forEach(k => FOLHASV[k].color.copy(FOLHAS[k].color));
    if (matGrama) matGrama.color.set(IMG.grama_cor ? e.tinta : e.grama);
    if (matCampo) matCampo.color.copy(matGrama.color).multiplyScalar(.86); // campo de fora um pouco mais escuro que a cidade
  }
  function calcada(g, tam = .94) { const c = caixa(tam, .03, tam, IMG.piso_cor ? pbr('piso', 1) : new THREE.MeshStandardMaterial({ color: '#E6E0D4', map: texPiso })); c.castShadow = false; g.add(c); }
  function porta(g, d, cor = '#6B4B32', y = .03, x = 0) { // batente, folha com almofadas, maçaneta e degrau
    const z = d / 2, esc = tom(cor, -.25);
    const m = malha(juntar([
      [new THREE.BoxGeometry(.142, .214, .012), '#EDE8DF', Mx(x, y + .107, z + .004)],
      [new THREE.BoxGeometry(.114, .198, .016), cor, Mx(x, y + .099, z + .007)],
      [new THREE.BoxGeometry(.04, .07, .004), esc, Mx(x - .025, y + .14, z + .016)], [new THREE.BoxGeometry(.04, .07, .004), esc, Mx(x + .025, y + .14, z + .016)],
      [new THREE.BoxGeometry(.04, .06, .004), esc, Mx(x - .025, y + .05, z + .016)], [new THREE.BoxGeometry(.04, .06, .004), esc, Mx(x + .025, y + .05, z + .016)],
      [new THREE.SphereGeometry(.006, 6, 4), '#D4AF37', Mx(x + .04, y + .1, z + .018)],
      [new THREE.BoxGeometry(.17, .014, .05), '#B9B2A6', Mx(x, y + .007, z + .025)],
    ]), matVC(.7));
    g.add(m); return m;
  }
  // vidro de guarda-corpo e vitrines (meio transparente)
  let matGuarda = null;
  const vidroGuarda = () => matGuarda || (matGuarda = new THREE.MeshStandardMaterial({ color: '#BFE3F2', transparent: true, opacity: .42, roughness: .08, metalness: .3, depthWrite: false }));
  // interior iluminado das vitrines: acende à noite junto com as janelas
  let matVitrine = null;
  const luzVitrine = () => { if (!matVitrine) { matVitrine = new THREE.MeshStandardMaterial({ color: '#F3E7D0', emissive: '#FFD08A', emissiveIntensity: 0, roughness: .9 }); materiaisNoturnos.push(matVitrine); } return matVitrine; };
  // Floreira com flores coloridas sob a janela
  const floreira = (x, y, z, w, n) => [
    [new THREE.BoxGeometry(w, .022, .03), '#8D6E63', Mx(x, y, z)],
    ...[0, 1, 2, 3].map(k => [new THREE.IcosahedronGeometry(.012, 0), ['#E53935', '#FDD835', '#EC407A', '#AB47BC', '#FFFFFF'][(n + k) % 5], Mx(x - w * .36 + k * w * .24, y + .018, z, 0, 0, 0, 1, .8, 1)]),
    ...[0, 1, 2].map(k => [new THREE.IcosahedronGeometry(.013, 0), '#3E8E41', Mx(x - w * .25 + k * w * .25, y + .012, z - .004)]),
  ];
  // Arbusto redondo de jardim
  const arbusto = (x, z, r, cor = '#4C9A45') => [new THREE.IcosahedronGeometry(r, 1), cor, Mx(x, r * .8, z, 0, 0, 0, 1, .8, 1)];
  // Prédio de vários andares: térreo, sacadas com guarda-corpo de vidro, coroamento e casa de máquinas
  function edificio(g, o) {
    const { w, d, andares, cor, x = 0, z = 0, cols = 3 } = o, hA = o.hA || .2, y0 = .03;
    const hT = o.terreo ? .24 : 0, H = andares * hA, topo = y0 + hT + H;
    const partes = [], vidros = [];
    if (o.terreo) { // térreo com portaria/lojas de vidro e marquise
      g.add(caixa(w, hT, d, fachada(tom(cor, -.45), cols + 1, 1, { parede: 'vidro', vidro: '#8FB9CF' }), x, y0, z));
      partes.push([new THREE.BoxGeometry(w + .02, .018, d + .02), '#E9E5DC', Mx(x, y0 + hT, z)]);
      partes.push([new THREE.BoxGeometry(w * .5, .016, .12), '#F4F1EA', Mx(x, y0 + hT - .05, z + d / 2 + .06)]); // marquise
      [-1, 1].forEach(sx => partes.push([new THREE.CylinderGeometry(.007, .007, hT - .05, 6), '#90A4AE', Mx(x + sx * w * .23, y0 + (hT - .05) / 2, z + d / 2 + .11)]));
    }
    g.add(caixa(w, H, d, fachada(cor, cols, andares, { parede: o.parede || 'reboco', vidro: o.vidro }), x, y0 + hT, z));
    // faixas entre os andares e pilares de canto em tom mais escuro
    const fx = tom(cor, -.18);
    for (let k = 1; k < andares; k++) partes.push([new THREE.BoxGeometry(w + .008, .01, d + .008), fx, Mx(x, y0 + hT + k * hA, z)]);
    [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([a, b]) => partes.push([new THREE.BoxGeometry(.03, H, .03), fx, Mx(x + a * (w / 2 - .01), y0 + hT + H / 2, z + b * (d / 2 - .01))]));
    // sacadas na frente (+z): laje, guarda-corpo de vidro e corrimão
    if (o.sacadas) for (let k = 0; k < andares; k++) {
      const yb = y0 + hT + k * hA + .004;
      for (let c = 0; c < cols; c++) {
        if ((c + k) % (o.sacadas === 'todas' ? 1 : 2)) continue;
        const cx = x - w / 2 + w * (c + .5) / cols, bw = w / cols * .86;
        partes.push([new THREE.BoxGeometry(bw, .012, .06), '#EDE9E1', Mx(cx, yb, z + d / 2 + .03)]);
        partes.push([new THREE.BoxGeometry(bw, .004, .004), '#7B8A94', Mx(cx, yb + .05, z + d / 2 + .058)]);
        vidros.push([new THREE.BoxGeometry(bw, .042, .003), '#FFFFFF', Mx(cx, yb + .027, z + d / 2 + .058)]);
      }
    }
    // coroamento: platibanda, casa de máquinas, caixa d'água e antena
    partes.push([new THREE.BoxGeometry(w + .03, .05, d + .03), o.coroa || '#E7E2D8', Mx(x, topo + .025, z)]);
    partes.push([new THREE.BoxGeometry(w - .03, .01, d - .03), '#9AA0A6', Mx(x, topo + .03, z)]);
    partes.push([new THREE.BoxGeometry(w * .36, .12, d * .3), '#D5D0C6', Mx(x - w * .15, topo + .09, z - d * .15)]);
    partes.push([new THREE.CylinderGeometry(.05, .05, .1, 10), '#B0BEC5', Mx(x + w * .22, topo + .1, z - d * .2)]);
    partes.push([new THREE.CylinderGeometry(.004, .004, .22, 4), '#78909C', Mx(x + w * .3, topo + .14, z + d * .25)]);
    // aparelhos de ar-condicionado na lateral
    for (let k = 0; k < andares; k += 2) partes.push([new THREE.BoxGeometry(.03, .035, .055), '#E8EAED', Mx(x + w / 2 + .015, y0 + hT + k * hA + hA * .35, z + d * (k % 4 ? .18 : -.18))]);
    g.add(malha(juntar(partes), matVC(.75)));
    if (vidros.length) { const v = malha(juntar(vidros), vidroGuarda()); v.castShadow = false; g.add(v); }
    return topo;
  }
  function luzPiscante(cor) {
    const m = new THREE.MeshStandardMaterial({ color: cor, emissive: cor, emissiveIntensity: 1 });
    return m;
  }

  /* ── Prédios ────────────────────────────────────────────────────────────── */
  // Cada construtor devolve um Group; userData.tick(t) anima partes; userData.altura posiciona a placa
  const CORES_CASA = ['#F4E1C1', '#CDE7F0', '#F6D6D6', '#E2F0CB', '#FFF1B8'];
  const CORES_TELHA = ['#C8643C', '#B4502F', '#9A5B3C', '#6F6A66'];
  // Cada bairro tem seu jeito: cores, materiais e o que há no quintal
  function estiloBairro(id, n) {
    switch (id) {
      case 'rio': return { cor: ['#FF7043', '#29B6F6', '#FFCA28', '#AB47BC', '#66BB6A', '#EC407A'][n % 6], varal: n % 2 === 0, arvore: 3 };          // casas coloridas, varal e coqueiro
      case 'serra': return { cor: ['#8D6E63', '#A1887F', '#795548'][n % 3], parede: 'madeira', v: 0, telha: '#5D4037', arvore: 4 };              // madeira, chaminé e araucária
      case 'chacaras': return { cerca: true, pomar: true, v: n % 2, cor: ['#FFF3E0', '#F1E3C8', '#E8F5E9'][n % 3] };                                // cerca e pomar
      case 'industrial': return { parede: 'tijolo', v: 1, telha: '#6D4C41', muro: '#8D6E63' };                                                     // vila operária de tijolo
      case 'esperanca': return conta(s, 'reurb') ? { cor: ['#FFB74D', '#4FC3F7', '#AED581', '#F48FB1'][n % 4], varal: true }                      // depois da Reurb: reboco e cor
        : { parede: 'tijolo', v: 0, telha: '#9EA7AA', muro: '#9E9E9E', varal: true };                                                               // blocos aparentes e telha de fibrocimento
      case 'sul': return { flores: true };
      case 'varzea': return { cerca: true, pomar: n % 2 === 0, v: 0, cor: ['#FFF8E1', '#EFEBE9', '#F1F8E9'][n % 3], telha: '#A1542F' };                  // sítios com cerca
      case 'distrito': return { cor: ['#FFFDE7', '#E1F5FE', '#FCE4EC', '#FFF3E0'][n % 4], telha: '#B4502F', flores: n % 2 === 1 };                    // casario colonial do distrito                                                                                                          // jardins floridos
      default: return {};
    }
  }
  const MODELOS = {
    prefeitura(g) {
      g.add(caixa(.92, .06, .92, '#CFC6B4')); g.add(caixa(.84, .05, .84, '#DDD5C4', 0, .06));
      g.add(caixa(.74, .55, .56, fachada('#F3EBDD', 4, 2), 0, .11, -.04));
      for (let i = 0; i < 6; i++) g.add(cilindro(.028, .028, .55, '#FFFFFF', -.3 + i * .12, .11, .3, 8));
      g.add(caixa(.8, .05, .66, '#E6DCC6', 0, .66));
      g.add(duasAguas(.8, .16, .66, '#C9B48A', .71));
      g.add(cilindro(.17, .17, .12, '#F3EBDD', 0, .8, -.04));
      g.add(cupula(.18, '#E2B33C', 0, .92, -.04, { metalness: .5, roughness: .35 }));
      g.add(cilindro(.012, .012, .7, '#666666', .32, .66, -.28, 6));
      const bandeira = new THREE.Group();
      bandeira.add(caixa(.24, .15, .01, '#1E9E5A', .12, 0, 0));
      const losango = caixa(.09, .09, .012, '#F2D20F', .12, .03, 0); losango.rotation.z = Math.PI / 4; bandeira.add(losango);
      const ceu = cilindro(.03, .03, .014, '#2347A8', .12, .067, 0, 12); ceu.rotation.x = Math.PI / 2; ceu.position.y = .075; bandeira.add(ceu);
      bandeira.position.set(.32, 1.2, -.28); g.add(bandeira);
      g.userData.tick = t => { bandeira.rotation.y = Math.sin(t * 2.5) * .25; };
      g.userData.altura = 1.4;
    },
    casa(g, n, i) {
      const nivel = i >= 0 && s.mapa[i] ? (s.mapa[i].nivel || 1) : 1, est = estiloBairro(i >= 0 ? bairroDe(i).id : 'centro', n), v = est.v !== undefined ? est.v : n % 3;
      calcada(g, .9);
      const cor = est.cor || CORES_CASA[n % CORES_CASA.length], telha = est.telha || CORES_TELHA[n % CORES_TELHA.length];
      const andares = nivel >= 2 ? 2 : 1, h = andares === 2 ? .6 : .36;
      const w = nivel >= 2 ? .46 : .5, d = .42, x0 = nivel >= 2 ? -.12 : 0, zc = -.06;
      const detalhes = [];
      // quintal gramado, caminho até a porta e mureta com portão na frente
      detalhes.push([new THREE.BoxGeometry(.84, .006, .84), '#6DAA4F', Mx(0, .033, 0)]);
      detalhes.push([new THREE.BoxGeometry(.13, .008, .2), '#CFC6B6', Mx(x0, .036, zc + d / 2 + .11)]);
      const muro = est.muro || tom(cor, -.12);
      if (est.cerca) { // chácara: cerca de madeira em volta do terreno
        [[-.43, .41, .86, 0], [-.43, -.41, .86, 0], [-.43, -.41, .82, 1], [.43, -.41, .82, 1]].forEach(([x, z, comp, lado]) => {
          for (let k = 0; k <= 6; k++) detalhes.push([new THREE.BoxGeometry(.014, .09, .014), '#8D6E63', Mx(lado ? x : x + k * comp / 6, .075, lado ? z + k * comp / 6 : z)]);
          [.06, .1].forEach(y => detalhes.push([new THREE.BoxGeometry(lado ? .008 : comp, .01, lado ? comp : .008), '#A1887F', Mx(lado ? x : x + comp / 2, y, lado ? z + comp / 2 : z)]));
        });
      }
      if (!est.cerca) [[-.43, -.08 + x0 * .5], [.43, .08 + x0 * .5]].forEach(([a, b]) => {
        const comp = Math.abs(a - (x0 + (a < 0 ? -.075 : .075)));
        detalhes.push([new THREE.BoxGeometry(comp, .06, .025), muro, Mx((a + x0 + (a < 0 ? -.075 : .075)) / 2, .063, .41)]);
        detalhes.push([new THREE.BoxGeometry(comp + .01, .008, .033), '#EEEAE2', Mx((a + x0 + (a < 0 ? -.075 : .075)) / 2, .097, .41)]);
      });
      if (!est.cerca) for (let k = 0; k < 5; k++) detalhes.push([new THREE.BoxGeometry(.006, .06, .006), '#37474F', Mx(x0 - .06 + k * .03, .063, .41)]); // portão
      if (est.flores) for (let k = 0; k < 14; k++) detalhes.push([new THREE.SphereGeometry(.012, 6, 4), ['#E91E63', '#FFEB3B', '#FF7043', '#AB47BC', '#FFFFFF'][(k + n) % 5], Mx(-.38 + (k % 7) * .045 + (k > 6 ? .52 : 0), .045, .32 + (k % 2) * .03)]); // canteiro de flores
      if (est.pomar) [[-.3, -.32], [.0, -.36], [.3, -.32]].forEach(([x, z], k) => { // pomar no fundo do quintal
        detalhes.push([new THREE.CylinderGeometry(.008, .011, .1, 6), '#6D4C41', Mx(x, .08, z)], [new THREE.IcosahedronGeometry(.055, 1), '#4E8F3A', Mx(x, .16, z)]);
        for (let f = 0; f < 4; f++) detalhes.push([new THREE.SphereGeometry(.009, 6, 4), ['#FB8C00', '#E53935', '#FDD835'][(k + n) % 3], Mx(x + Math.cos(f * 1.6) * .05, .15 + (f % 2) * .03, z + Math.sin(f * 1.6) * .05)]);
      });
      if (est.varal) { // varal de roupas no quintal
        detalhes.push([new THREE.BoxGeometry(.006, .12, .006), '#9E9E9E', Mx(-.38, .09, -.2)], [new THREE.BoxGeometry(.006, .12, .006), '#9E9E9E', Mx(-.38, .09, .2)], [new THREE.BoxGeometry(.002, .002, .4), '#ECEFF1', Mx(-.38, .148, 0)]);
        for (let k = 0; k < 5; k++) detalhes.push([new THREE.BoxGeometry(.004, .04, .045), ['#E53935', '#1E88E5', '#FDD835', '#FFFFFF', '#43A047'][(k + n) % 5], Mx(-.38, .125, -.15 + k * .075)]);
      }
      detalhes.push([new THREE.BoxGeometry(.035, .03, .025), '#C62828', Mx(x0 + .12, .11, .41)]); // caixa de correio
      [[-.36, .3], [.36, .3], [-.36, -.36]].forEach(([a, b], k) => { if (!(nivel >= 2 && a > 0)) detalhes.push(arbusto(a, b, .045 + (n + k) % 3 * .008, k % 2 ? '#3F8A3B' : '#5AA84A')); });
      const corpo = new THREE.Group(); corpo.position.set(x0, 0, zc); g.add(corpo);
      corpo.add(caixa(w, h, d, fachada(cor, 2, andares, { parede: est.parede || (v === 2 ? 'concreto' : 'reboco') }), 0, .03));
      detalhes.push([new THREE.BoxGeometry(w + .012, .04, d + .012), tom(cor, -.3), Mx(x0, .05, zc)]); // rodapé
      porta(corpo, d, ['#6B4B32', '#2E5E8C', '#8E3B2E', '#3E6B48'][n % 4]);
      // floreiras sob as janelas da frente
      for (let a = 0; a < andares; a++) [-1, 1].forEach(sx => detalhes.push(...floreira(x0 + sx * w * .25, .03 + h * (a + .26) / andares, zc + d / 2 + .018, w * .3, n + a + sx)));
      if (v === 0) { // duas águas com beiral largo, chaminé e alpendre com colunas
        corpo.add(duasAguas(w + .14, .26, d + .16, telha, h + .03));
        detalhes.push([new THREE.BoxGeometry(.08, .26, .08), '#9C6B4E', Mx(x0 + w * .28, h + .16, zc - .1)]);
        detalhes.push([new THREE.BoxGeometry(.1, .02, .1), '#7A5038', Mx(x0 + w * .28, h + .3, zc - .1)]);
        detalhes.push([new THREE.BoxGeometry(w * .8, .014, .14), '#D9D2C5', Mx(x0, .04, zc + d / 2 + .07)]);
        [-1, 1].forEach(sx => detalhes.push([new THREE.CylinderGeometry(.01, .012, h * .78, 8), '#FAF7F0', Mx(x0 + sx * w * .36, .04 + h * .39, zc + d / 2 + .12)]));
        const alp = duasAguas(w * .86, .07, .16, telha, .04 + h * .78); alp.rotation.y = Math.PI / 2; alp.position.set(x0, alp.position.y, zc + d / 2 + .08); alp.scale.set(.15 / .16, 1, 1); g.add(alp);
      } else if (v === 1) { // quatro águas com beiral e varanda de madeira (pergolado)
        const tel = malha(telhado4(w + .14, d + .14, .2), matTelha(telha), 0, h + .03, 0); corpo.add(tel);
        detalhes.push([new THREE.BoxGeometry(w * .9, .012, .16), '#A1887F', Mx(x0, .038, zc + d / 2 + .08)]);
        [-1, 0, 1].forEach(sx => detalhes.push([new THREE.BoxGeometry(.014, h * .74, .014), '#8D6E63', Mx(x0 + sx * w * .42, .04 + h * .37, zc + d / 2 + .15)]));
        detalhes.push([new THREE.BoxGeometry(w * .92, .014, .02), '#8D6E63', Mx(x0, .04 + h * .74, zc + d / 2 + .15)]);
        for (let k = 0; k < 7; k++) detalhes.push([new THREE.BoxGeometry(.01, .012, .17), '#A1887F', Mx(x0 - w * .42 + k * w * .14, .046 + h * .74, zc + d / 2 + .075)]);
      } else { // moderna: laje com platibanda, ripado de madeira, porta de vidro e jardineira
        detalhes.push([new THREE.BoxGeometry(w + .05, .05, d + .05), '#F2F2F0', Mx(x0, h + .055, zc)]);
        detalhes.push([new THREE.BoxGeometry(w + .12, .014, d * .5), '#E0E0DC', Mx(x0 + .03, h * .62, zc + d * .3)]); // brise sobre a entrada
        for (let k = 0; k < 9; k++) detalhes.push([new THREE.BoxGeometry(.009, h * .84, .012), '#9A6B48', Mx(x0 + w * .14 + k * .019, .03 + h * .42, zc + d / 2 + .008)]);
        detalhes.push([new THREE.BoxGeometry(.16, .1, .12), '#CFD8DC', Mx(x0 - .08, h + .13, zc - .08)]);
        detalhes.push([new THREE.BoxGeometry(.18, .008, .14), '#263238', Mx(x0 + .1, h + .085, zc - .06, -.25)]); // placa solar
      }
      if (nivel >= 2) { // sobrado: sacada no 2º andar e garagem com portão basculante
        detalhes.push([new THREE.BoxGeometry(w * .5, .012, .07), '#ECE8E0', Mx(x0, .03 + h / 2, zc + d / 2 + .035)]);
        detalhes.push([new THREE.BoxGeometry(w * .5, .004, .004), '#5D6D77', Mx(x0, .03 + h / 2 + .05, zc + d / 2 + .068)]);
        for (let k = 0; k < 7; k++) detalhes.push([new THREE.BoxGeometry(.003, .05, .003), '#5D6D77', Mx(x0 - w * .24 + k * w * .08, .03 + h / 2 + .025, zc + d / 2 + .068)]);
        const portao = canvasTex(64, 64, ctx => { ctx.fillStyle = '#ECEFF1'; ctx.fillRect(0, 0, 64, 64); ctx.fillStyle = '#B0BEC5'; for (let y = 4; y < 64; y += 7) ctx.fillRect(0, y, 64, 2); });
        const gx = x0 + w / 2 + .13;
        g.add(caixa(.26, .24, .4, fachada(tom(cor, -.06), 1, 1), gx, .03, zc));
        g.add(caixa(.2, .17, .006, new THREE.MeshStandardMaterial({ map: portao, roughness: .5, metalness: .2 }), gx, .03, zc + .203));
        detalhes.push([new THREE.BoxGeometry(.3, .03, .44), '#ECEFF1', Mx(gx, .285, zc)]);
        detalhes.push([new THREE.BoxGeometry(.2, .006, .2), '#9E9E9E', Mx(gx, .035, zc + .3)]); // rampa da garagem
      }
      if (nivel >= 3) { // piscina com deque, guarda-sol e espreguiçadeiras
        g.add(caixa(.38, .02, .2, IMG.madeira_cor ? pbr('madeira', 1) : mat('#A1887F'), -.22, .03, -.36));
        const p = caixa(.26, .012, .12, mat('#4FC3F7', { roughness: .08, metalness: .1, emissive: '#06425E' }), -.22, .045, -.36); p.castShadow = false; g.add(p);
        detalhes.push([new THREE.CylinderGeometry(.004, .004, .14, 5), '#ECEFF1', Mx(.02, .1, -.36)]);
        detalhes.push([new THREE.ConeGeometry(.08, .04, 8), n % 2 ? '#E53935' : '#1E88E5', Mx(.02, .18, -.36)]);
        [.04, .1].forEach(dz => detalhes.push([new THREE.BoxGeometry(.035, .01, .08), '#FFFFFF', Mx(-.42, .05, -.36 + dz - .07, .15)]));
      } else if (est.arvore !== undefined) { const a = arvore(est.arvore, .55); a.position.set(.3, .03, -.3); g.add(a); }
      else if (n % 4 === 1) { const a = arvore(0, .62); a.position.set(-.34, .03, -.3); g.add(a); }
      g.add(malha(juntar(detalhes), matVC(.8)));
      g.userData.altura = h + .36;
    },

    aluguel(g, n, i) {
      const nivel = i >= 0 && s.mapa[i] ? (s.mapa[i].nivel || 1) : 1;
      calcada(g);
      const cor = ['#9AA9BC', '#C9B8A6', '#A7B9A0', '#D8C3A5', '#B7A3B8'][n % 5];
      const topo = edificio(g, { w: .66, d: .6, andares: 5 + 2 * (nivel - 1), cor, z: -.03, terreo: true, sacadas: n % 2 ? 'todas' : 'alternadas',
        parede: n % 3 === 1 ? 'tijolo' : 'concreto', coroa: tom(cor, -.25) });
      porta(g, .54, '#40536E', .03);
      const extras = [arbusto(-.3, .36, .04), arbusto(.3, .36, .04), [new THREE.BoxGeometry(.6, .025, .06), '#8D8D8D', Mx(0, .043, .4)]];
      g.add(malha(juntar(extras), matVC(.85)));
      g.userData.altura = topo + .25;
    },

    mercado(g, n, i) {
      const nivel = i >= 0 && s.mapa[i] ? (s.mapa[i].nivel || 1) : 1;
      calcada(g);
      const corToldo = ['#E07B2A', '#2E7D32', '#C62828', '#1565C0'][n % 4], corParede = ['#F7F1E3', '#EFE6D2', '#E8EEF2', '#F3E3E0'][n % 4];
      const W = .8, D = .66, H = .44, z = -.05, fz = z + D / 2;
      // corpo com paredes laterais de tijolo e fachada de loja
      g.add(caixa(W, H, D, fachada(corParede, 3, 1, { parede: n % 2 ? 'tijolo' : 'reboco' }), 0, .03, z));
      const det = [], vid = [];
      // vitrines: caixilho escuro, vidro e mercadorias atrás
      [-1, 1].forEach(sx => {
        const cx = sx * .24;
        det.push([new THREE.BoxGeometry(.26, .2, .012), '#263238', Mx(cx, .16, fz + .004)]);
        vid.push([new THREE.BoxGeometry(.24, .18, .004), '#FFFFFF', Mx(cx, .16, fz + .013)]);
        for (let k = 0; k < 3; k++) for (let j = 0; j < 2; j++) det.push([new THREE.BoxGeometry(.05, .035, .006), ['#E53935', '#FDD835', '#43A047', '#1E88E5', '#FB8C00'][(n + k + j * 2 + sx) % 5], Mx(cx - .07 + k * .07, .1 + j * .07, fz + .011)]);
        det.push([new THREE.BoxGeometry(.28, .03, .03), '#B0A99E', Mx(cx, .045, fz + .015)]); // peitoril
      });
      // porta de vidro dupla no meio
      det.push([new THREE.BoxGeometry(.16, .24, .012), '#263238', Mx(0, .15, fz + .004)]);
      vid.push([new THREE.BoxGeometry(.14, .22, .004), '#FFFFFF', Mx(0, .15, fz + .013)]);
      det.push([new THREE.BoxGeometry(.004, .22, .006), '#263238', Mx(0, .15, fz + .015)]);
      // platibanda alta onde vai o letreiro, com friso
      det.push([new THREE.BoxGeometry(W + .02, .1, .03), tom(corParede, -.08), Mx(0, H + .08, fz)]);
      det.push([new THREE.BoxGeometry(W + .03, .012, .04), '#FFFFFF', Mx(0, H + .03, fz)]);
      // caixotes de frutas e verduras na calçada, um vaso e um carrinho de compras
      [[-.3, '#E53935'], [-.18, '#FDD835'], [.2, '#43A047'], [.32, '#FB8C00']].forEach(([cx, c], k) => {
        det.push([new THREE.BoxGeometry(.1, .05, .07), '#A1774F', Mx(cx, .055, fz + .1, k % 2 ? 0 : -.25)]);
        for (let a = 0; a < 3; a++) det.push([new THREE.IcosahedronGeometry(.016, 0), c, Mx(cx - .03 + a * .03, .088, fz + .1)]);
      });
      det.push([new THREE.CylinderGeometry(.03, .022, .06, 8), '#5D4037', Mx(.08, .06, fz + .2)], arbusto(.08, fz + .2, .035));
      det.push([new THREE.BoxGeometry(.06, .04, .04), '#B0BEC5', Mx(-.08, .07, fz + .17)], [new THREE.BoxGeometry(.004, .05, .004), '#78909C', Mx(-.11, .09, fz + .17)]);
      // ar-condicionado e caixa d'água no telhado
      det.push([new THREE.BoxGeometry(.14, .06, .1), '#E0E0E0', Mx(.22, H + .06, z - .15)], [new THREE.CylinderGeometry(.06, .06, .1, 10), '#90A4AE', Mx(-.22, H + .08, z - .15)]);
      if (nivel >= 2) { // sobreloja: um andar de moradia em cima, com janelas e sacada
        g.add(caixa(W * .9, .3, D * .8, fachada(tom(corParede, -.04), 3, 1, { parede: 'reboco' }), 0, H + .03, z - .05));
        det.push([new THREE.BoxGeometry(W * .92, .04, D * .82), '#E2DDD3', Mx(0, H + .35, z - .05)]);
        det.push([new THREE.BoxGeometry(W * .5, .01, .06), '#ECE8E0', Mx(0, H + .14, z - .05 + D * .4 + .03)]);
        det.push([new THREE.BoxGeometry(W * .5, .004, .004), '#5D6D77', Mx(0, H + .19, z - .05 + D * .4 + .058)]);
      }
      const fundo = malha(juntar([[new THREE.BoxGeometry(.24, .18, .001), '#FFFFFF', Mx(-.24, .16, fz + .0105)], [new THREE.BoxGeometry(.24, .18, .001), '#FFFFFF', Mx(.24, .16, fz + .0105)], [new THREE.BoxGeometry(.14, .22, .001), '#FFFFFF', Mx(0, .15, fz + .0105)]]), luzVitrine());
      fundo.castShadow = false; g.add(fundo);
      g.add(malha(juntar(det), matVC(.7)));
      const v = malha(juntar(vid), vidroGuarda()); v.castShadow = false; g.add(v);
      // toldo listrado com babado
      const listras = canvasTex(64, 16, (ctx) => { for (let k = 0; k < 8; k++) { ctx.fillStyle = k % 2 ? '#FFFFFF' : corToldo; ctx.fillRect(k * 8, 0, 8, 16); } });
      const mtoldo = new THREE.MeshStandardMaterial({ map: listras, roughness: .8 });
      const toldo = caixa(W + .02, .012, .2, mtoldo, 0, .29, fz + .08); toldo.rotation.x = .38; g.add(toldo);
      const babado = caixa(W + .02, .035, .006, mtoldo, 0, .228, fz + .175); g.add(babado);
      g.userData.altura = nivel >= 2 ? H + .55 : .82;
    },

    fabrica(g) {
      calcada(g);
      g.add(caixa(.84, .5, .6, fachada('#A8553A', 4, 1, { parede: 'tijolo' }), 0, .03, .1));
      for (let i = 0; i < 3; i++) {
        const tel = duasAguas(.28, .16, .6, '#7D8794', .53); tel.position.x = -.28 + i * .28; tel.position.z = .1; g.add(tel);
      }
      g.add(cilindro(.07, .1, 1.3, '#8C5A3C', .28, .03, -.3, 12));
      g.add(cilindro(.075, .075, .06, '#F4F4F4', .28, 1.15, -.3, 12));
      const fumaca = [];
      for (let i = 0; i < 5; i++) {
        const b = malha(new THREE.SphereGeometry(.09, 10, 8), new THREE.MeshStandardMaterial({ color: '#EEEEEE', transparent: true, opacity: .7, roughness: 1 }));
        b.castShadow = false; fumaca.push(b); g.add(b);
      }
      g.userData.tick = t => fumaca.forEach((b, i) => {
        const f = (t * .3 + i / fumaca.length) % 1;
        b.position.set(.28 + f * .35, 1.35 + f * 1.1, -.3 - f * .15);
        b.scale.setScalar(.6 + f * 1.6); b.material.opacity = .7 * (1 - f);
      });
      g.userData.altura = 1.5;
    },
    escola(g) {
      calcada(g);
      g.add(caixa(.86, .52, .6, fachada('#F2C14E', 4, 2, { parede: 'reboco' }), 0, .03));
      g.add(duasAguas(.94, .2, .68, '#C0392B', .55));
      g.add(caixa(.18, .28, .18, '#F2C14E', 0, .6, 0));
      const torre = malha(new THREE.ConeGeometry(.15, .18, 4), mat('#C0392B'), 0, .97, 0); torre.rotation.y = Math.PI / 4; g.add(torre);
      const rel = cilindro(.06, .06, .02, '#FFFFFF', 0, .0, 0, 16); rel.rotation.x = Math.PI / 2; rel.position.set(0, .76, .1); g.add(rel);
      porta(g, .6, '#8E3B2E');
      g.add(cilindro(.01, .01, .7, '#777777', .5, .03, .4, 6));
      g.add(caixa(.18, .1, .01, '#1E9E5A', .6, .63, .4));
      g.userData.altura = 1.15;
    },
    saude(g) {
      calcada(g);
      g.add(caixa(.78, .7, .7, fachada('#FFFFFF', 3, 2, { vidro: '#A9DDF2' }), 0, .03));
      const vermelho = new THREE.MeshStandardMaterial({ color: '#E53935', emissive: '#7A1010' });
      g.add(caixa(.08, .26, .02, vermelho, 0, .4, .36)); g.add(caixa(.26, .08, .02, vermelho, 0, .49, .36));
      g.add(cilindro(.26, .26, .02, '#9AA3AE', 0, .73, 0, 24));
      const anel = malha(new THREE.TorusGeometry(.2, .015, 6, 32), vermelho, 0, .76, 0); anel.rotation.x = Math.PI / 2; g.add(anel);
      g.userData.altura = 1;
    },
    parque(g) {
      g.add(caixa(.96, .04, .96, IMG.grama_cor ? pbr('grama', 1, 1, { color: '#DDF5C8' }) : mat('#58B04F')));
      g.add(caixa(.96, .045, .14, '#E8D8A8')); g.add(caixa(.14, .045, .96, '#E8D8A8'));
      g.add(cilindro(.16, .18, .08, '#9AA3AE', 0, .04, 0, 20));
      g.add(cilindro(.14, .14, .02, mat('#5EC4F0', { emissive: '#0E3A55' }), 0, .1, 0, 20));
      const jato = cilindro(.02, .04, .2, mat('#BFEFFF', { transparent: true, opacity: .8 }), 0, .1, 0, 8);
      g.add(jato);
      [[-.3, -.3, 0, 1], [.3, -.32, 1, .9], [-.32, .3, 1, .85], [.3, .3, 0, 1.05]].forEach(([x, z, t, e]) => {
        const a = arvore(t, e); a.position.set(x, .04, z); g.add(a);
      });
      g.add(caixa(.2, .05, .06, '#8C5A3C', .3, .1, .08));
      g.userData.tick = t => { jato.scale.y = .8 + Math.abs(Math.sin(t * 3)) * .6; };
      g.userData.altura = .7;
    },
    delegacia(g) {
      calcada(g);
      g.add(caixa(.76, .58, .7, fachada('#2F4E7E', 3, 2, { parede: 'concreto' }), 0, .03));
      g.add(caixa(.78, .07, .72, '#FFFFFF', 0, .46));
      porta(g, .7, '#1B2E4B');
      const r = luzPiscante('#FF3030'), a = luzPiscante('#2F6BFF');
      g.add(caixa(.14, .07, .1, r, -.08, .61)); g.add(caixa(.14, .07, .1, a, .08, .61));
      g.userData.tick = t => { const on = Math.floor(t * 3) % 2; r.emissiveIntensity = on ? 1.6 : .1; a.emissiveIntensity = on ? .1 : 1.6; };
      g.userData.altura = .9;
    },
    forum(g) {
      g.add(caixa(.94, .05, .94, '#C9C6BE')); g.add(caixa(.86, .05, .86, '#D8D5CD', 0, .05));
      g.add(caixa(.62, .6, .5, fachada('#E1DCD0', 3, 2, { parede: 'concreto' }), 0, .1, -.08));
      for (let i = 0; i < 6; i++) g.add(cilindro(.03, .03, .6, '#F7F4EC', -.3 + i * .12, .1, .27, 10));
      for (let i = 0; i < 4; i++) g.add(cilindro(.03, .03, .6, '#F7F4EC', .38, .1, -.3 + i * .18, 10));
      g.add(caixa(.84, .05, .7, '#E8E3D6', 0, .7));
      g.add(duasAguas(.84, .18, .7, '#D2CCBC', .75));
      g.userData.altura = 1.1;
    },
    camara(g) {
      calcada(g);
      g.add(caixa(.8, .52, .7, fachada('#E8D9B5', 4, 2), 0, .03));
      g.add(cilindro(.22, .22, .12, '#D9C79E', 0, .55, 0, 24));
      g.add(cupula(.22, '#3A6EA5', 0, .67, 0, { metalness: .3, roughness: .4 }));
      g.add(cilindro(.02, .02, .14, '#E2B33C', 0, .88, 0, 6));
      porta(g, .7, '#7A5A2E');
      g.userData.altura = 1.15;
    },
    cartorio(g) {
      calcada(g, .82);
      g.add(caixa(.62, .68, .6, fachada('#A9472F', 2, 2, { vidro: '#F4EAD8', parede: 'tijolo' }), 0, .03));
      g.add(duasAguas(.7, .26, .68, '#6E3324', .71));
      porta(g, .6, '#5A2A1C');
      g.userData.altura = 1.15;
    },
    dados(g) {
      calcada(g);
      const leds = canvasTex(64, 64, (ctx) => {
        ctx.fillStyle = '#2B2F3A'; ctx.fillRect(0, 0, 64, 64);
        for (let i = 0; i < 6; i++) for (let j = 0; j < 8; j++) { ctx.fillStyle = (i + j) % 3 ? '#3DF5C8' : '#5EE36B'; ctx.fillRect(4 + i * 10, 4 + j * 7.5, 5, 2); }
      });
      const m = new THREE.MeshStandardMaterial({ map: leds, emissiveMap: leds, emissive: '#FFFFFF', emissiveIntensity: .8 });
      g.add(caixa(.76, .85, .76, [m, m, mat('#2B2F3A'), mat('#2B2F3A'), m, m], 0, .03));
      g.add(cilindro(.012, .012, .5, '#AAB4C3', -.2, .88, -.2, 6));
      const ponta = malha(new THREE.SphereGeometry(.035, 8, 6), luzPiscante('#FF4D4D'), -.2, 1.4, -.2); g.add(ponta);
      const antena = cupula(.14, '#DDE3EA', .15, .92, .15); antena.rotation.x = -2.2; g.add(antena);
      g.userData.tick = t => { m.emissiveIntensity = .6 + Math.abs(Math.sin(t * 5)) * .5; ponta.material.emissiveIntensity = Math.floor(t * 2) % 2 ? 1.5 : .1; };
      g.userData.altura = 1.5;
    },
    terminal(g) {
      g.add(caixa(.94, .05, .94, '#9AA3AE'));
      g.add(caixa(.94, .052, .08, '#F2D20F', 0, 0, .38));
      [[-.38, -.3], [.38, -.3], [-.38, .2], [.38, .2]].forEach(([x, z]) => g.add(cilindro(.02, .02, .4, '#59626E', x, .05, z, 6)));
      g.add(caixa(.9, .04, .66, mat('#0D7896', { metalness: .2 }), 0, .45, -.05));
      g.add(caixa(.4, .06, .1, '#8C5A3C', 0, .14, -.3));
      const onibus = criarVeiculo('onibus'); onibus.scale.setScalar(.85); onibus.position.set(0, .05, .2); g.add(onibus);
      g.userData.altura = .75;
    },
    fazenda(g) {
      calcada(g);
      g.add(caixa(.72, .9, .72, fachada('#3E7C59', 3, 4, { parede: 'concreto' }), 0, .03));
      porta(g, .72, '#24493A');
      const moeda = cilindro(.14, .14, .03, mat('#F2B705', { metalness: .6, roughness: .3, emissive: '#3A2A00' }), 0, 0, 0, 24);
      moeda.rotation.x = Math.PI / 2; moeda.position.set(0, 1.2, 0); g.add(moeda);
      g.userData.tick = t => { moeda.rotation.z = t * 2; moeda.position.y = 1.2 + Math.sin(t * 2) * .04; };
      g.userData.altura = 1.5;
    },
  };

  function bandeiraBrasil(g, x, y, z) {
    g.add(cilindro(.012, .012, .7, '#777777', x, y, z, 6));
    const b = new THREE.Group();
    b.add(caixa(.24, .15, .01, '#1E9E5A', .12, 0, 0));
    const losango = caixa(.09, .09, .012, '#F2D20F', .12, .03, 0); losango.rotation.z = Math.PI / 4; b.add(losango);
    b.position.set(x, y + .55, z); g.add(b);
    return b;
  }
  function texEmoji(emoji, fundo) {
    return canvasTex(128, 128, (ctx) => {
      ctx.fillStyle = fundo; ctx.fillRect(0, 0, 128, 128);
      ctx.font = '84px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(emoji, 64, 70);
    });
  }
  function orientacaoRua(i) {
    const r = Math.floor(i / LARGURA), c = i % LARGURA;
    const rua = j => j >= 0 && j < LARGURA * ALTURA && s.mapa[j] && ['rua', 'ponte', 'ruaLocal'].includes(s.mapa[j].tipo);
    const h = (c > 0 && rua(i - 1)) || (c < LARGURA - 1 && rua(i + 1));
    const v = (r > 0 && rua(i - LARGURA)) || (r < ALTURA - 1 && rua(i + LARGURA));
    return h && v ? 'x' : v ? 'v' : 'h';
  }
  Object.assign(MODELOS, {
    banco(g) {
      calcada(g);
      g.add(caixa(.82, .62, .62, fachada('#ECEAE4', 4, 2, { parede: 'concreto', vidro: '#7FB8D6' }), 0, .03, -.04));
      for (let i = 0; i < 4; i++) g.add(cilindro(.035, .035, .62, '#FAFAF7', -.27 + i * .18, .03, .3, 12));
      g.add(caixa(.86, .1, .7, '#1F6F8B', 0, .65));
      g.add(caixa(.86, .04, .7, '#F2B705', 0, .75));
      const atm = caixa(.1, .2, .06, '#37474F', .36, .03, .34); g.add(atm);
      g.add(caixa(.06, .04, .005, luzPiscante('#4FC3F7'), .36, .17, .372));
      g.userData.altura = 1;
    },
    inss(g) {
      calcada(g);
      g.add(caixa(.8, .55, .62, fachada('#F4F6FA', 4, 2, { parede: 'concreto' }), 0, .03));
      g.add(caixa(.82, .1, .64, '#1F4E9A', 0, .42));
      porta(g, .62, '#1F4E9A');
      const rampa = caixa(.36, .02, .2, '#B0BEC5', -.18, .03, .4); rampa.rotation.x = -.18; g.add(rampa);
      const b = bandeiraBrasil(g, .34, .03, .36);
      g.userData.tick = t => { b.rotation.y = Math.sin(t * 2.5) * .25; };
      g.userData.altura = .95;
    },
    condominio(g, n, i) {
      const nivel = i >= 0 && s.mapa[i] ? (s.mapa[i].nivel || 1) : 1;
      calcada(g);
      const det = [];
      // muro com gradil, guarita e jardim
      det.push([new THREE.BoxGeometry(.84, .006, .84), '#6DAA4F', Mx(0, .033, 0)]);
      [[0, .42, .84, .025], [0, -.42, .84, .025], [.42, 0, .025, .84], [-.42, 0, .025, .84]].forEach(([x, z, a, b]) => {
        det.push([new THREE.BoxGeometry(a, .05, b), '#CBBFB5', Mx(x, .055, z)]);
        det.push([new THREE.BoxGeometry(a, .035, b * .4 + .002), '#455A64', Mx(x, .098, z)]);
      });
      det.push([new THREE.BoxGeometry(.12, .12, .1), '#EFE8DF', Mx(.3, .09, .34)], [new THREE.BoxGeometry(.15, .015, .13), '#8D6E63', Mx(.3, .157, .34)]);
      det.push(arbusto(-.33, .3, .04), arbusto(.33, -.33, .045), arbusto(-.1, .33, .035));
      g.add(malha(juntar(det), matVC(.85)));
      const topo = edificio(g, { w: .48, d: .46, andares: 8 + 2 * (nivel - 1), cor: ['#D9C9B9', '#C5D3DD', '#E2D6C8'][n % 3], x: -.14, z: -.14, cols: 3, sacadas: 'todas', coroa: '#A1887F', vidro: '#86B6D3' });
      porta(g, .46, '#5D4037', .03, -.14); g.children[g.children.length - 1].position.z = -.14;
      g.add(caixa(.3, .02, .18, '#E0E0E0', .2, .03, .14));
      const piscina = caixa(.24, .012, .12, mat('#4FC3F7', { emissive: '#06425E', roughness: .1 }), .2, .045, .14); piscina.castShadow = false; g.add(piscina);
      g.userData.altura = topo + .25;
    },

    templo(g) {
      calcada(g);
      g.add(caixa(.46, .5, .66, fachada('#F5F1E8', 1, 2, { parede: 'reboco', vidro: '#B39DDB' }), 0, .03, -.06));
      g.add(duasAguas(.54, .26, .72, '#8D6E63', .53));
      const torre = caixa(.2, .82, .2, fachada('#F5F1E8', 1, 3, { parede: 'reboco', vidro: '#B39DDB' }), 0, .03, .32); g.add(torre);
      const pin = malha(new THREE.ConeGeometry(.15, .36, 4), matTelha('#8D6E63'), 0, 1.03, .32); pin.rotation.y = Math.PI / 4; g.add(pin);
      g.add(malha(new THREE.SphereGeometry(.035, 10, 8), mat('#E2B33C', { metalness: .6, roughness: .3 }), 0, 1.24, .32));
      const rosa = cilindro(.07, .07, .01, mat('#9575CD', { emissive: '#311B92', emissiveIntensity: .4 }), 0, 0, 0, 16);
      rosa.rotation.x = Math.PI / 2; rosa.position.set(0, .42, .235); g.add(rosa);
      porta(g, .44, '#5D4037', .03); g.children[g.children.length - 1].position.z = .43;
      g.userData.altura = 1.3;
    },
    empresa(g) {
      calcada(g);
      g.add(caixa(.86, .24, .86, fachada('#CFD8DC', 6, 1, { parede: 'concreto', vidro: '#90CAF9' }), 0, .03));
      g.add(caixa(.6, 2.5, .6, fachada('#5D8AA8', 4, 12, { parede: 'vidro', vidro: '#8EC3E6' }), 0, .27));
      g.add(caixa(.5, .14, .5, '#455A64', 0, 2.77));
      g.add(caixa(.3, .08, .02, mat('#2B6CB0', { emissive: '#2B6CB0', emissiveIntensity: .6 }), 0, 2.8, .26));
      g.add(cilindro(.01, .01, .35, '#B0BEC5', .15, 2.91, -.15, 6));
      g.userData.altura = 3.05;
    },
    bombeiros(g) {
      calcada(g);
      g.add(caixa(.86, .5, .62, fachada('#B23A2E', 3, 1, { parede: 'tijolo' }), 0, .03, -.08));
      const portao = canvasTex(64, 64, ctx => { ctx.fillStyle = '#ECEFF1'; ctx.fillRect(0, 0, 64, 64); ctx.fillStyle = '#B0BEC5'; for (let y = 4; y < 64; y += 8) ctx.fillRect(0, y, 64, 2); });
      [-.2, .2].forEach(x => g.add(caixa(.3, .32, .01, new THREE.MeshStandardMaterial({ map: portao }), x, .03, .235)));
      g.add(caixa(.88, .06, .64, '#FFFFFF', 0, .38, -.08));
      g.add(caixa(.18, 1.1, .18, fachada('#B23A2E', 1, 4, { parede: 'tijolo' }), .32, .03, -.28));
      carroParado(g, 'bombeiro', '#D32F2F', -.2, .36);
      g.userData.altura = 1.3;
    },
    ecoponto(g) {
      g.add(caixa(.94, .04, .94, IMG.concreto_cor ? pbr('concreto', 1, 1, { color: '#D8D8D8' }) : mat('#BDBDBD')));
      const cores = ['#1E63C4', '#D32F2F', '#2E7D32', '#F9C80E', '#6D4C41']; // papel, plástico, vidro, metal, orgânico
      cores.forEach((c, k) => { g.add(caixa(.12, .2, .14, c, -.32 + k * .16, .04, .25)); g.add(caixa(.13, .03, .15, tom(c, -.25), -.32 + k * .16, .24, .25)); });
      g.add(caixa(.5, .32, .32, fachada('#7CB342', 2, 1, { parede: 'madeira' }), -.1, .04, -.2));
      const placa = caixa(.3, .3, .02, [mat('#2E7D32'), mat('#2E7D32'), mat('#2E7D32'), mat('#2E7D32'), new THREE.MeshStandardMaterial({ map: texEmoji('♻️', '#E8F5E9') }), mat('#2E7D32')], .3, .2, -.12);
      g.add(placa); g.add(cilindro(.012, .012, .2, '#555555', .3, .04, -.13, 6));
      g.userData.altura = .75;
    },
    cultura(g) {
      calcada(g);
      const parede = fachada('#F8BBD0', 6, 2, { parede: 'concreto', vidro: '#CE93D8' })[0];
      g.add(cilindro(.38, .38, .58, parede, 0, .03, -.04, 24));
      g.add(cilindro(.41, .41, .05, '#AD1457', 0, .61, -.04, 24));
      g.add(caixa(.62, .07, .2, mat('#C2185B', { emissive: '#4A0E2A' }), 0, .34, .38));
      const poster = new THREE.MeshStandardMaterial({ map: texEmoji('🎭', '#FFF3E0') });
      [-.22, .22].forEach(x => g.add(caixa(.16, .22, .02, [mat('#333333'), mat('#333333'), mat('#333333'), mat('#333333'), poster, mat('#333333')], x, .06, .43)));
      g.userData.altura = .9;
    },
    arvore(g, n) {
      const a = arvore(n % 5 === 3 ? 3 : n % 7 === 6 ? 4 : n % 3 === 2 ? 2 : n % 2, 1.15); g.add(a);
      g.add(cilindro(.12, .12, .02, '#6D4C41', 0, 0, 0, 12));
      g.userData.altura = .7;
    },
    mataCiliar(g, n) {
      // vegetação nativa na beira do rio: capim, arbustos e árvores de tamanhos variados
      const capim = new THREE.Mesh(new THREE.CylinderGeometry(.46, .48, .03, 10), mat('#4E7D3A', { roughness: 1 })); capim.receiveShadow = true; g.add(capim);
      [[-.22, -.2, 1, 0], [.2, -.24, .85, 2], [-.18, .22, .9, 1], [.22, .18, 1.05, 0], [0, 0, .75, 4]].forEach(([x, z, e, t], k) => {
        const a = arvore((t + n + k) % 5, e * .75); a.position.set(x, 0, z); a.rotation.y = k * 1.7 + n; g.add(a);
      });
      for (let k = 0; k < 7; k++) g.add(malha(new THREE.IcosahedronGeometry(.05 + (k % 3) * .015, 0), FOLHAS.clara, Math.cos(k * 2.3 + n) * .34, .04, Math.sin(k * 2.3 + n) * .34));
      g.userData.altura = .7;
    },
    canteiro(g, n) {
      g.add(caixa(.72, .06, .72, '#9E9E9E'));
      g.add(caixa(.64, .07, .64, '#5D4037', 0, .01));
      const cores = ['#E91E63', '#FFEB3B', '#FF5722', '#9C27B0', '#FFFFFF', '#F06292'];
      for (let k = 0; k < 16; k++) {
        const x = ((k % 4) - 1.5) * .15, z = (Math.floor(k / 4) - 1.5) * .15;
        g.add(malha(new THREE.IcosahedronGeometry(.045, 0), FOLHAS.clara, x, .1, z));
        g.add(malha(new THREE.SphereGeometry(.03, 8, 6), mat(cores[(k + n) % cores.length]), x + .01, .15, z));
      }
      g.userData.altura = .3;
    },
    praca(g, n, i) {
      const piso = caixa(.98, .03, .98, IMG.pedra_cor ? pbr('pedra', 1) : new THREE.MeshStandardMaterial({ map: texPedra })); piso.castShadow = false; g.add(piso);
      g.add(cilindro(.14, .16, .07, '#B0BEC5', 0, .03, 0, 20));
      g.add(cilindro(.12, .12, .02, mat('#4FC3F7', { emissive: '#06425E' }), 0, .09, 0, 20));
      const jato = cilindro(.015, .03, .16, mat('#E1F5FE', { transparent: true, opacity: .8 }), 0, .09, 0, 8); g.add(jato);
      [[-.3, .3, 0], [.3, -.3, Math.PI]].forEach(([x, z, r]) => { const b = caixa(.22, .05, .07, '#8D6E63', x, .08, z); b.rotation.y = r; g.add(b); g.add(caixa(.02, .05, .05, '#455A64', x - .09, .03, z)); g.add(caixa(.02, .05, .05, '#455A64', x + .09, .03, z)); });
      const a = arvore(2, .9); a.position.set(.3, .03, .3); g.add(a);
      const lamp = new THREE.MeshStandardMaterial({ color: '#FFF6D0', emissive: '#FFD27A', emissiveIntensity: 0 });
      materiaisNoturnos.push(lamp); lamp.userData = { farol: true };
      g.add(cilindro(.012, .016, .45, '#37474F', -.32, .03, -.32, 6)); g.add(malha(new THREE.SphereGeometry(.04, 8, 6), lamp, -.32, .5, -.32));
      const pombos = [0, 1, 2].map(k => { const p = malha(new THREE.SphereGeometry(.018, 6, 5), mat('#90A4AE'), -.1 + k * .09, .045, .18); p.castShadow = false; g.add(p); return p; });
      g.userData.tick = t => { jato.scale.y = .8 + Math.abs(Math.sin(t * 3)) * .5; pombos.forEach((p, k) => { p.position.y = .045 + Math.max(0, Math.sin(t * 6 + k * 2)) * .012; }); };
      detalhesPraca(g, i, [[-.4, .4], [.4, -.4]]);
      g.userData.altura = .55;
    },
  });

  /* ── Ruas locais com formato (reta, curva, T, cruzamento, balão) e dispositivos de trânsito ── */
  const DIRV = [[0, -1], [1, 0], [0, 1], [-1, 0]]; // norte, leste, sul, oeste em (x, z)
  const conexoesDe = i => (i >= 0 ? conexoes(i) : null);
  function anel(r0, r1, ini, comp, material, cx, cz, y) {
    const m = malha(new THREE.RingGeometry(r0, r1, 28, 1, ini, comp), material, cx, y, cz);
    m.rotation.x = -Math.PI / 2; m.castShadow = false; return m;
  }
  const matAsfalto = () => IMG.asfalto_cor ? pbr('asfalto', 2, 2, { color: '#FFFFFF', roughness: .92 }) : mat('#3A3D42');
  const matPiso = () => IMG.piso_cor ? pbr('piso', 2) : mat('#E6E0D4');
  function curvaRua(g, con, avenida = false) {
    const sx = con.includes(1) ? 1 : -1, sz = con.includes(2) ? 1 : -1, cx = sx * .5, cz = sz * .5;
    // o quarto de círculo aponta para dentro do lote; ângulos no plano antes de deitar a peça (y → −z)
    const a1 = Math.atan2(0, -sx), a2 = Math.atan2(sz, 0);
    const norm = a => ((a % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI);
    const ini = Math.abs(norm(a2 - a1) - Math.PI / 2) < .01 ? a1 : a2, q = Math.PI / 2;
    g.add(anel(.001, .11, ini, q, matPiso(), cx, cz, .006));
    g.add(anel(.11, .89, ini, q, matAsfalto(), cx, cz, .004));
    g.add(anel(.89, 1, ini, q, matPiso(), cx, cz, .006));
    const amarelo = mat('#E2B71A'), branco = mat('#EEEEEA');
    if (avenida) {
      g.add(anel(.483, .495, ini, q, amarelo, cx, cz, .007)); g.add(anel(.505, .517, ini, q, amarelo, cx, cz, .007));
      for (let k = 0; k < 4; k++) [.305, .69].forEach(rr => g.add(anel(rr, rr + .009, ini + (k + .2) * q / 4, q / 8, branco, cx, cz, .007)));
    } else for (let k = 0; k < 4; k++) g.add(anel(.494, .506, ini + (k + .2) * q / 4, q / 8, amarelo, cx, cz, .007));
  }
  function balaoRua(g, d) {
    const r = caixa(.5, .012, 1, matRua, 0, 0, 0); r.castShadow = false;
    const [dx, dz] = DIRV[d]; r.position.x = dx * .25; r.position.z = dz * .25; r.rotation.y = dz ? Math.PI / 2 : 0; g.add(r);
    const disco = cilindro(.39, .39, .015, matAsfalto(), 0, 0, 0, 36); disco.castShadow = false; g.add(disco);
    g.add(anel(.39, .47, 0, Math.PI * 2, matPiso(), 0, 0, .016));
    g.add(cilindro(.06, .06, .03, '#BDBDBD', 0, 0, 0, 16)); g.add(cilindro(.05, .05, .034, '#6FB14F', 0, 0, 0, 16));
  }
  // placas: textura desenhada em canvas, na face voltada para +z
  const cacheTexPlaca = {};
  function texPlaca(tipo) {
    if (cacheTexPlaca[tipo]) return cacheTexPlaca[tipo];
    const seta = (ctx, cor, W) => { // seta em U de retorno à esquerda
      ctx.strokeStyle = cor; ctx.fillStyle = cor; ctx.lineWidth = W * .1; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(W * .62, W * .8); ctx.lineTo(W * .62, W * .45); ctx.arc(W * .5, W * .45, W * .12, 0, Math.PI, true); ctx.lineTo(W * .38, W * .6); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(W * .26, W * .58); ctx.lineTo(W * .5, W * .58); ctx.lineTo(W * .38, W * .76); ctx.closePath(); ctx.fill();
    };
    return (cacheTexPlaca[tipo] = canvasTex(256, 256, (ctx, W) => {
      if (tipo === 'proibido') {
        ctx.fillStyle = '#FFFFFF'; ctx.beginPath(); ctx.arc(W / 2, W / 2, W * .48, 0, Math.PI * 2); ctx.fill();
        seta(ctx, '#111111', W);
        ctx.strokeStyle = '#D32F2F'; ctx.lineWidth = W * .09; ctx.beginPath(); ctx.arc(W / 2, W / 2, W * .42, 0, Math.PI * 2); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(W * .22, W * .22); ctx.lineTo(W * .78, W * .78); ctx.stroke();
      } else if (tipo === 'permitido') {
        ctx.fillStyle = '#1565C0'; ctx.fillRect(0, 0, W, W); ctx.strokeStyle = '#FFFFFF'; ctx.lineWidth = 8; ctx.strokeRect(10, 10, W - 20, W - 20);
        seta(ctx, '#FFFFFF', W);
      } else if (tipo === 'preferencia') { // R-2: dê a preferência
        ctx.fillStyle = '#D32F2F'; ctx.beginPath(); ctx.moveTo(W * .04, W * .1); ctx.lineTo(W * .96, W * .1); ctx.lineTo(W / 2, W * .92); ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#FFFFFF'; ctx.beginPath(); ctx.moveTo(W * .2, W * .2); ctx.lineTo(W * .8, W * .2); ctx.lineTo(W / 2, W * .74); ctx.closePath(); ctx.fill();
      } else if (tipo === 'chao') { // seta pintada no asfalto
        ctx.clearRect(0, 0, W, W); seta(ctx, 'rgba(245,245,245,.95)', W);
      }
    }));
  }
  function placaVia(g, tipo, x, z, rot = 0) {
    g.add(cilindro(.009, .009, .4, '#455A64', x, 0, z, 6));
    const cinza = mat('#90A4AE'), face = new THREE.MeshStandardMaterial({ map: texPlaca(tipo), transparent: tipo !== 'permitido', roughness: .6 });
    const p = caixa(.13, .13, .008, [cinza, cinza, cinza, cinza, face, cinza], x, .33, z + .01);
    p.rotation.y = rot; g.add(p);
  }
  Object.assign(MODELOS, {
    ruaLocal(g, n, i) {
      const con = conexoesDe(i) || [1, 3], dupla = i >= 0 && s.mapa[i] && s.mapa[i].dupla;
      if (con.length === 2 && (con[0] + 2) % 4 !== con[1]) curvaRua(g, con, dupla);
      else if (con.length === 1) balaoRua(g, con[0]);
      else {
        const cruz = con.length >= 3, emZ = con.includes(0) || con.includes(2);
        const r = caixa(1, .012, 1, cruz ? matCruz : dupla ? matAvenida : matRua, 0, 0, 0);
        r.castShadow = false; r.rotation.y = !cruz && emZ ? Math.PI / 2 : 0; g.add(r);
        if (dupla && !cruz) { // canteiro central com grama e arbustos separa os dois sentidos
          g.add(caixa(emZ ? .05 : .9, .03, emZ ? .9 : .05, '#BDBDBD', 0, 0, 0)); g.add(caixa(emZ ? .036 : .88, .034, emZ ? .88 : .036, '#6FB14F', 0, 0, 0));
          [-.28, .1].forEach(u => g.add(malha(new THREE.SphereGeometry(.03, 8, 6), mat('#3E8E41'), emZ ? 0 : u, .05, emZ ? u : 0)));
        }
        if (cruz) [0, 1, 2, 3].filter(d => !con.includes(d)).forEach(d => { // lado fechado do T vira calçada
          const [dx, dz] = DIRV[d];
          g.add(caixa(dx ? .16 : 1, .02, dz ? .16 : 1, matPiso(), dx * .42, 0, dz * .42));
        });
        else if (i >= 0 && (Math.floor(i / LARGURA) + i % LARGURA) % 2 === 0) { // poste em lotes alternados da rua reta
          const lado = Math.floor(i / LARGURA) % 2 ? 1 : -1, emX = con.includes(1); // rua leste-oeste: poste na borda norte/sul
          const pl = montarPoste(emX ? 0 : .47 * lado, emX ? .47 * lado : 0, emX ? 0 : -lado, emX ? -lado : 0, .85);
          pl.userData.local = { lado, emX, i }; postesLocais.push(pl); g.add(pl); // ajustarPostesAvenida o tira da ponta da faixa
        }
      }
      if (i >= 0) { const av = lotesAvenida(); con.forEach(d => {
        const j = vizinhoNa(i, d); if (j < 0 || !av.has(j)) return;
        const [hx, hz] = DIRV[d], rx = -hz, rz = hx; // lado direito de quem sai da rua local
        g.add(caixa(hx ? .03 : .36, .006, hz ? .03 : .36, '#F5F5F5', hx * .44 + rx * .2, .012, hz * .44 + rz * .2));
        // PARE (R-1) na calçada à direita de quem sai da rua local, antes da linha de retenção e voltada para o motorista
        placaSinal(g, 'pare', hx * .3 + rx * .44, hz * .3 + rz * .44, Math.atan2(-hx, -hz));
      }); }
      g.userData.altura = .1;
    },
    rotatoria(g, n, i) {
      const con = conexoesDe(i) || [0, 1, 2, 3];
      const base = caixa(1, .006, 1, matAsfalto(), 0, 0, 0); base.castShadow = false; g.add(base);
      [0, 1, 2, 3].filter(d => !con.includes(d)).forEach(d => {
        const [dx, dz] = DIRV[d];
        g.add(caixa(dx ? .12 : 1, .02, dz ? .12 : 1, matPiso(), dx * .44, 0, dz * .44));
      });
      [[1, 1], [1, -1], [-1, 1], [-1, -1]].forEach(([x, z]) => g.add(caixa(.12, .02, .12, matPiso(), x * .44, 0, z * .44)));
      for (let k = 0; k < 16; k++) g.add(anel(.45, .465, k * Math.PI / 8, Math.PI / 14, mat('#F5F5F5'), 0, 0, .008));
      g.add(cilindro(.19, .2, .04, '#BDBDBD', 0, 0, 0, 32)); g.add(cilindro(.175, .175, .045, '#6FB14F', 0, 0, 0, 32));
      const a = arvore(1, .75); a.position.y = .04; g.add(a);
      for (let k = 0; k < 6; k++) g.add(caixa(.03, .03, .03, ['#E91E63', '#FDD835', '#FFFFFF'][k % 3], Math.cos(k) * .13, .045, Math.sin(k) * .13));
      con.forEach(d => { // linha de "dê a preferência" em cada entrada e a placa R-2
        const [dx, dz] = DIRV[d], [rx, rz] = [-(-dz), -dx]; // lado direito de quem entra
        for (let k = 0; k < 4; k++) g.add(caixa(dx ? .015 : .05, .004, dz ? .015 : .05, '#F5F5F5', dx * .47 + rx * (.06 + k * .09), .006, dz * .47 + rz * (.06 + k * .09)));
      });
      if (con.includes(2) || con.includes(1)) placaVia(g, 'preferencia', .44, .44);
      g.userData.altura = .45;
    },
    retorno(g, n, i) {
      const con = conexoesDe(i) || [1, 3];
      const grp = new THREE.Group(); g.add(grp);
      if (con.includes(0) || con.includes(2)) grp.rotation.y = Math.PI / 2;
      grp.add(caixa(.6, .004, .07, matAsfalto(), 0, 0, 0));
      for (let x = -.25; x <= .25; x += .1) grp.add(caixa(.05, .005, .012, '#E2B71A', x, 0, 0));
      [[.2, 0], [-.2, Math.PI]].forEach(([z, rot]) => {
        const m = new THREE.Mesh(new THREE.PlaneGeometry(.22, .22), new THREE.MeshStandardMaterial({ map: texPlaca('chao'), transparent: true, depthWrite: false }));
        m.rotation.set(-Math.PI / 2, 0, rot + Math.PI / 2); m.position.set(0, .008, z); grp.add(m);
      });
      placaVia(g, 'permitido', .44, .44);
      g.userData.altura = .5;
    },
    placaRetorno(g) {
      placaVia(g, 'proibido', .44, .44);
      g.userData.altura = .5;
    },
  });


  /* ── Infraestrutura, saneamento e enfeites com água ─────────────────────── */
  const matAguaLimpa = () => mat('#3FA7DE', { roughness: .08, metalness: .15 });
  // 'h' = a pista corre no sentido leste-oeste; 'v' = norte-sul
  function orientacaoPonte(i, visto = new Set()) {
    const r = Math.floor(i / LARGURA), c = i % LARGURA, dentro = j => j >= 0 && j < LARGURA * ALTURA;
    const tipo = j => dentro(j) && s.mapa[j] ? s.mapa[j].tipo : null;
    const N = r > 0 ? i - LARGURA : -1, S = r < ALTURA - 1 ? i + LARGURA : -1, O = c > 0 ? i - 1 : -1, L = c < LARGURA - 1 ? i + 1 : -1;
    // 1) a ponte segue a rua que chega nela (rua, avenida ou outra ponte)
    const via = j => ['rua', 'ponte', 'ruaLocal'].includes(tipo(j));
    const rv = via(N) || via(S), rh = via(O) || via(L);
    if (rv && !rh) return 'v';
    if (rh && !rv) return 'h';
    // 2) emendada em outra ponte local: segue a mesma direção dela (rio de 2 ou mais lotes de largura)
    visto.add(i);
    const ponte = j => tipo(j) === 'ponteLocal' && !visto.has(j);
    const pv = [N, S].filter(ponte), ph = [O, L].filter(ponte);
    if (pv.length && !ph.length) return 'v';
    if (ph.length && !pv.length) return 'h';
    for (const j of [...pv, ...ph]) { const o = orientacaoPonte(j, visto); if ((o === 'v' && pv.includes(j)) || (o === 'h' && ph.includes(j))) return o; }
    // 3) sem rua por perto: atravessa a água
    const agua = j => tipo(j) === 'agua';
    const av = agua(N) || agua(S), ah = agua(O) || agua(L);
    return av && !ah ? 'h' : ah && !av ? 'v' : 'h';
  }
  // forma da ponte local pelas ligações: reta (h/v) ou junção (cruzamento, T, curva)
  function formaPonte(i) {
    const con = i >= 0 ? conexoes(i) : [];
    if (con.length >= 3 || (con.length === 2 && (con[0] + 2) % 4 !== con[1])) return { junta: true, con };
    if (con.length) return { o: con[0] % 2 === 0 ? 'v' : 'h', con };
    return { o: orientacaoPonte(i), con };
  }
  function plataformaPonte(g, con) {
    const concreto = IMG.concreto_cor ? pbr('concreto', 1, 1, { color: '#D8D4CC' }) : mat('#BDB8AE');
    g.add(caixa(1, .06, 1, concreto, 0, -.02, 0));                                     // laje
    [[-.3, -.3], [.3, -.3], [-.3, .3], [.3, .3]].forEach(([x, z]) => g.add(cilindro(.05, .06, .34, '#B9B2A6', x, -.36, z, 10))); // pilares
    const pista = caixa(1, .012, 1, matCruz, 0, .04, 0); pista.castShadow = false; g.add(pista);
    const partes = [];
    [0, 1, 2, 3].forEach(d => {
      const [dx, dz] = DIRV[d], aberto = con.includes(d);
      if (aberto) return; // a boca da rua já tem a faixa de pedestres pintada no asfalto do cruzamento (matCruz)
      // lado fechado: calçada e parapeito com balaústres, como na ponte reta
      partes.push([new THREE.BoxGeometry(dx ? .09 : 1, .022, dz ? .09 : 1), '#D9D4CA', Mx(dx * .41, .051, dz * .41)]);
      partes.push([new THREE.BoxGeometry(dx ? .034 : 1, .012, dz ? .034 : 1), '#E7E0D2', Mx(dx * .47, .108, dz * .47)]);
      for (let u = -.46; u <= .47; u += .046) partes.push([new THREE.CylinderGeometry(.006, .008, .05, 6), '#E7E0D2', Mx(dx ? dx * .47 : u, .077, dz ? dz * .47 : u)]);
    });
    // cantos de calçada, emendando as calçadas das pontes vizinhas
    [[1, 1], [1, -1], [-1, 1], [-1, -1]].forEach(([x, z]) => partes.push([new THREE.BoxGeometry(.19, .022, .19), '#D9D4CA', Mx(x * .405, .051, z * .405)]));
    g.add(malha(juntar(partes), matVC(.85)));
    g.userData.altura = .3;
  }
  Object.assign(MODELOS, {
    estacaoAgua(g) {
      calcada(g);
      const concreto = IMG.concreto_cor ? pbr('concreto', 1, 1, { color: '#E0E0E0' }) : mat('#BDBDBD');
      [[-.2, .15], [.2, .15]].forEach(([x, z]) => {
        g.add(caixa(.34, .12, .3, concreto, x, .03, z));
        g.add(caixa(.3, .01, .26, matAguaLimpa(), x, .13, z));
      });
      g.add(caixa(.36, .3, .26, fachada('#E3F2FD', 3, 1, { parede: 'concreto' }), -.18, .03, -.26));
      [[.16, -.14], [.36, -.14], [.16, -.34], [.36, -.34]].forEach(([x, z]) => g.add(cilindro(.012, .012, .42, '#78909C', x, .03, z, 6)));
      g.add(cilindro(.13, .13, .22, '#ECEFF1', .26, .45, -.24, 20));
      g.add(cilindro(.135, .135, .04, '#1E88E5', .26, .58, -.24, 20));
      g.add(malha(new THREE.ConeGeometry(.14, .07, 20), mat('#B0BEC5'), .26, .7, -.24));
      const cano = cilindro(.025, .025, .4, '#1E88E5', 0, 0, 0, 10); cano.rotation.z = Math.PI / 2; cano.position.set(0, .1, -.02); g.add(cano);
      g.userData.altura = .8;
    },
    esgoto(g) {
      g.add(caixa(.96, .04, .96, IMG.concreto_cor ? pbr('concreto', 1, 1, { color: '#CFCFCF' }) : mat('#BDBDBD')));
      const bracos = [];
      [[-.2, .18], [.22, -.16]].forEach(([x, z]) => {
        g.add(cilindro(.21, .22, .12, '#B0BEC5', x, .04, z, 28));
        g.add(cilindro(.19, .19, .01, mat('#6B7B3A', { roughness: .3 }), x, .155, z, 28));
        g.add(cilindro(.03, .03, .05, '#607D8B', x, .15, z, 10));
        const braco = new THREE.Group(); braco.add(caixa(.4, .02, .04, '#FFB300', 0, 0, 0)); braco.position.set(x, .18, z); g.add(braco); bracos.push(braco);
      });
      g.add(caixa(.3, .26, .24, fachada('#DCE775', 2, 1, { parede: 'concreto' }), .24, .04, .26));
      const vapor = [];
      for (let k = 0; k < 6; k++) {
        const b = malha(new THREE.SphereGeometry(.05, 10, 8), new THREE.MeshStandardMaterial({ color: '#F5F5F5', transparent: true, opacity: .4, roughness: 1, depthWrite: false }));
        b.castShadow = false; vapor.push(b); g.add(b);
      }
      g.userData.tick = t => {
        bracos.forEach((b, k) => { b.rotation.y = t * (.5 + k * .2); });
        vapor.forEach((b, k) => {
          const f = (t * .18 + k / vapor.length) % 1, c = k % 2 ? [-.2, .18] : [.22, -.16];
          b.position.set(c[0] + Math.sin(k * 3) * .08, .17 + f * .45, c[1] + Math.cos(k * 3) * .08);
          b.scale.setScalar(.6 + f * 1.4); b.material.opacity = .35 * (1 - f);
        });
      };
      g.userData.altura = .5;
    },
    usina(g) {
      g.add(caixa(.96, .03, .96, '#9E9E8E'));
      const celulas = canvasTex(128, 128, (ctx) => {
        const gr = ctx.createLinearGradient(0, 0, 128, 128); gr.addColorStop(0, '#2B4C8C'); gr.addColorStop(1, '#122650');
        ctx.fillStyle = gr; ctx.fillRect(0, 0, 128, 128);
        ctx.strokeStyle = 'rgba(200,220,255,.45)'; ctx.lineWidth = 2;
        for (let k = 0; k <= 128; k += 21) { ctx.beginPath(); ctx.moveTo(k, 0); ctx.lineTo(k, 128); ctx.stroke(); ctx.beginPath(); ctx.moveTo(0, k); ctx.lineTo(128, k); ctx.stroke(); }
      });
      const painel = new THREE.MeshStandardMaterial({ map: celulas, roughness: .22, metalness: .5 });
      materiaisReflexo.push(painel);
      for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) {
        const x = -.3 + c * .3, z = -.3 + r * .27;
        const p = caixa(.26, .012, .17, [mat('#90A4AE'), mat('#90A4AE'), painel, mat('#455A64'), mat('#90A4AE'), mat('#90A4AE')], 0, 0, 0);
        p.rotation.x = -.45; p.position.set(x, .13, z); g.add(p);
        g.add(caixa(.02, .1, .02, '#78909C', x, .03, z + .04));
      }
      g.add(caixa(.12, .14, .08, '#ECEFF1', .38, .03, .42));
      g.userData.altura = .45;
    },
    iluminacao(g) {
      calcada(g, .7);
      const lamp = new THREE.MeshStandardMaterial({ color: '#FFF6D0', emissive: '#FFD27A', emissiveIntensity: 0 });
      materiaisNoturnos.push(lamp); lamp.userData = { farol: true };
      [[-.22, -.22], [.22, .22], [-.22, .22], [.22, -.22]].forEach(([x, z]) => {
        // poste colonial: base larga, coluna fina com anel, lanterna de vidro e chapéu
        const ferro = mat('#1F2A2E', { metalness: .4, roughness: .5 });
        g.add(cilindro(.03, .036, .06, ferro, x, .03, z, 10));
        g.add(cilindro(.011, .016, .6, ferro, x, .09, z, 8));
        g.add(cilindro(.02, .02, .015, ferro, x, .3, z, 10));
        g.add(cilindro(.022, .012, .03, ferro, x, .66, z, 8));
        g.add(malha(new THREE.CylinderGeometry(.034, .024, .07, 6), lamp, x, .725, z));
        g.add(cilindro(.012, .052, .035, ferro, x, .76, z, 6));
        g.add(malha(new THREE.SphereGeometry(.01, 6, 4), ferro, x, .8, z));
        g.add(pocaDeLuz(.28, x, .045, z));
      });
      g.add(caixa(.24, .05, .07, IMG.madeira_cor ? pbr('madeira', 1) : mat('#8D6E63'), 0, .08, 0));
      g.userData.altura = .9;
    },
    telecom(g) {
      g.add(caixa(.6, .03, .6, '#B0BEC5'));
      const trelica = (cor, y, h, rb, rt) => {
        const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, 4, 5, true), new THREE.MeshBasicMaterial({ color: cor, wireframe: true }));
        m.position.set(0, y + h / 2, 0); m.rotation.y = Math.PI / 4; g.add(m);
      };
      trelica('#E53935', .03, .6, .16, .11); trelica('#ECEFF1', .63, .6, .11, .07); trelica('#E53935', 1.23, .6, .07, .03);
      [0, Math.PI / 2, Math.PI, -Math.PI / 2].forEach(a => { const ant = caixa(.03, .12, .015, '#ECEFF1', Math.cos(a) * .06, 1.5, Math.sin(a) * .06); ant.rotation.y = -a; g.add(ant); });
      const luz = luzPiscante('#FF1744'); g.add(malha(new THREE.SphereGeometry(.025, 8, 6), luz, 0, 1.86, 0));
      g.add(caixa(.18, .14, .14, '#CFD8DC', .2, .03, .2));
      g.userData.tick = t => { luz.emissiveIntensity = Math.floor(t * 1.5) % 2 ? 2 : .1; };
      g.userData.altura = 1.9;
    },
    piscinao(g) {
      const concreto = IMG.concreto_cor ? pbr('concreto', 1, 1, { color: '#D6D6D6' }) : mat('#BDBDBD');
      g.add(caixa(.96, .02, .96, concreto));
      [[0, -.45, .96, .06], [0, .45, .96, .06], [-.45, 0, .06, .84], [.45, 0, .06, .84]].forEach(([x, z, w, d]) => g.add(caixa(w, .14, d, concreto, x, .02, z)));
      const agua = caixa(.84, .01, .84, mat('#4E8A8A', { roughness: .15, metalness: .1 }), 0, .06, 0); agua.castShadow = false; g.add(agua);
      for (let k = 0; k < 5; k++) g.add(caixa(.12, .02, .04, concreto, .34, .03 + k * .025, -.3 + k * .04));
      for (let k = 0; k < 6; k++) g.add(cilindro(.008, .008, .12, '#455A64', -.46 + k * .184, .16, .48, 5));
      g.add(caixa(.94, .01, .01, '#455A64', 0, .26, .48));
      g.userData.tick = t => { agua.position.y = .055 + Math.sin(t * .4) * .015; };
      g.userData.altura = .35;
    },
    ponteLocal(g, n, i) {
      // ponte que é cruzamento, T ou curva sobre a água: laje quadrada em pilares, asfalto inteiro,
      // parapeito só nos lados fechados (antes cada lote virava uma ponte reta e o parapeito cortava a outra pista)
      const forma = formaPonte(i);
      if (forma.junta) { plataformaPonte(g, forma.con); return; }
      // ponte de tijolos em arco, com calçadas, parapeito com balaústres e dois lampiões
      const o = forma.o;
      const deck = new THREE.Group();
      const f = new THREE.Shape();
      f.moveTo(-.5, -.3); f.lineTo(-.4, -.3); f.absarc(0, -.3, .4, Math.PI, 0, true); f.lineTo(.5, -.3); f.lineTo(.5, -.02); f.lineTo(-.5, -.02); f.lineTo(-.5, -.3);
      const arco = new THREE.ExtrudeGeometry(f, { depth: .78, bevelEnabled: false }); arco.translate(0, 0, -.39);
      deck.add(malha(arco, IMG.tijolo_cor ? pbr('tijolo', 2, 2, { color: '#E6CDB5' }) : mat('#B5734E')));
      deck.add(caixa(1, .06, .82, IMG.concreto_cor ? pbr('concreto', 1, 1, { color: '#D8D4CC' }) : mat('#BDB8AE'), 0, -.02));
      // ponte duplicada: pista alargada até quase o parapeito, duas faixas por sentido e mureta no meio
      const dupla = i >= 0 && s.mapa[i] && s.mapa[i].dupla;
      const pista = caixa(1, .012, dupla ? .74 : .62, dupla ? matAvenida : matRua, 0, .04); pista.castShadow = false; deck.add(pista);
      const parapeito = [];
      if (dupla) {
        parapeito.push([new THREE.BoxGeometry(1, .03, .03), '#C9C4BA', Mx(0, .06, 0)]);                 // mureta central
        [-1, 1].forEach(l => { for (let x = -.45; x < .5; x += .2) parapeito.push([new THREE.BoxGeometry(.1, .004, .012), '#F5F5F5', Mx(x + .05, .048, l * .195)]); }); // tracejado entre as faixas
      }
      [-1, 1].forEach(l => {
        if (dupla) parapeito.push([new THREE.BoxGeometry(1, .022, .03), '#D9D4CA', Mx(0, .051, l * .385)]); // calçada estreita (a pista ocupou o resto)
        else parapeito.push([new THREE.BoxGeometry(1, .022, .09), '#D9D4CA', Mx(0, .051, l * .355)]);   // calçada
        parapeito.push([new THREE.BoxGeometry(1, .012, .03), '#C7B9A6', Mx(0, .046, l * .405)]);
        for (let x = -.46; x <= .47; x += .046) parapeito.push([new THREE.CylinderGeometry(.006, .008, .05, 6), '#E7E0D2', Mx(x, .077, l * .405)]);
        parapeito.push([new THREE.BoxGeometry(1, .012, .034), '#E7E0D2', Mx(0, .108, l * .405)]);
        parapeito.push([new THREE.CylinderGeometry(.012, .016, .1, 8), '#E7E0D2', Mx(-.47, .1, l * .405)], [new THREE.CylinderGeometry(.012, .016, .1, 8), '#E7E0D2', Mx(.47, .1, l * .405)]);
      });
      deck.add(malha(juntar(parapeito), matVC(.85)));
      const lamp = new THREE.MeshStandardMaterial({ color: '#FFF6D0', emissive: '#FFD27A', emissiveIntensity: 0 });
      materiaisNoturnos.push(lamp); lamp.userData = { farol: true };
      [[-.47, .405], [.47, -.405]].forEach(([x, z]) => {
        deck.add(cilindro(.006, .009, .22, '#1F2A2E', x, .15, z, 6));
        deck.add(malha(new THREE.CylinderGeometry(.022, .016, .045, 6), lamp, x, .39, z));
        deck.add(cilindro(.008, .03, .02, '#1F2A2E', x, .41, z, 6));
        deck.add(pocaDeLuz(.25, x * .8, .06, z * .8));
      });
      deck.rotation.y = o === 'v' ? Math.PI / 2 : 0; g.add(deck);
      // chegando a um cruzamento sobre a água: linha de retenção antes da faixa de pedestres, na metade de quem chega
      // (Resolução CONTRAN 973/2022, MBST vol. IV — sinalização horizontal)
      if (i >= 0) forma.con.forEach(d => {
        const j = vizinhoNa(i, d); if (j < 0 || !s.mapa[j] || s.mapa[j].tipo !== 'ponteLocal' || !formaPonte(j).junta) return;
        const [hx, hz] = DIRV[d], rx = -hz, rz = hx, larg = dupla ? .34 : .28, meio = dupla ? .19 : .155;
        const lr = caixa(hx ? .03 : larg, .003, hz ? .03 : larg, '#F5F5F5', hx * .46 + rx * meio, .052, hz * .46 + rz * meio); lr.castShadow = false; g.add(lr);
      });
      g.userData.altura = .35;
    },
    lagoa(g, n) {
      // contorno irregular (orgânico), praia de areia, pedras, taboas e vitórias-régias
      const raio = (a, r) => r * (1 + .07 * Math.sin(3 * a + n) + .045 * Math.sin(5 * a + 2 * n) + .03 * Math.cos(7 * a));
      const disco = (r, y, material) => {
        const f = new THREE.Shape();
        for (let k = 0; k <= 48; k++) { const a = k / 48 * Math.PI * 2, rr = raio(a, r); k ? f.lineTo(Math.cos(a) * rr, Math.sin(a) * rr) : f.moveTo(Math.cos(a) * rr, Math.sin(a) * rr); }
        const m = malha(new THREE.ShapeGeometry(f, 2), material, 0, y, 0); m.rotation.x = -Math.PI / 2; m.castShadow = false; g.add(m); return m;
      };
      disco(.47, .012, IMG.terra_cor ? pbr('terra', 1, 1, { color: '#D8C79E' }) : mat('#C9B48A'));
      disco(.43, .016, mat('#5E5A3C', { roughness: 1 })); // lama na beira
      disco(.4, .02, matAguaRio || matAguaLimpa());
      const pedra = new THREE.MeshStandardMaterial({ color: '#8D8A82', roughness: .9, flatShading: true });
      for (let k = 0; k < 12; k++) {
        const a = k / 12 * Math.PI * 2 + n * .7 + Math.sin(k * 3.1) * .2, rr = raio(a, .45);
        const p = malha(new THREE.DodecahedronGeometry(.022 + (k % 3) * .008, 0), pedra, Math.cos(a) * rr, .018, -Math.sin(a) * rr);
        p.scale.y = .6; p.rotation.y = k; g.add(p);
      }
      const haste = mat('#4E7D3A'), espiga = mat('#6B4426');
      [0, 2.1, 4.2].forEach((a0, j) => {
        const a = a0 + n, rr = raio(a, .41), cx = Math.cos(a) * rr, cz = -Math.sin(a) * rr;
        for (let k = 0; k < 6; k++) {
          const x = cx + Math.sin(k * 2.3 + j) * .035, z = cz + Math.cos(k * 1.7 + j) * .035, h = .12 + (k % 3) * .035;
          const folha = malha(new THREE.ConeGeometry(.006, h, 3), FOLHAS.pinho, x, .015 + h / 2, z); folha.rotation.set(Math.sin(k) * .25, 0, Math.cos(k) * .25); folha.castShadow = false; g.add(folha);
          if (k % 2 === 0) { const e = malha(new THREE.CapsuleGeometry(.007, .03, 2, 6), espiga, x, .03 + h, z); e.castShadow = false; g.add(e); g.add(malha(new THREE.CylinderGeometry(.002, .002, h, 3), haste, x, .02 + h / 2, z)); }
        }
      });
      const vitoria = mat('#3E8E3A', { roughness: .6, side: THREE.DoubleSide });
      for (let k = 0; k < 7; k++) {
        const a = k * 2.4 + n, r = .12 + (k % 3) * .08;
        const folha = malha(new THREE.CircleGeometry(.03 + (k % 2) * .012, 14, .3, Math.PI * 2 - .4), vitoria, Math.cos(a) * r, .024, Math.sin(a) * r);
        folha.rotation.set(-Math.PI / 2, 0, a); folha.castShadow = false; g.add(folha);
        if (k % 3 === 0) { const flor = malha(new THREE.SphereGeometry(.011, 8, 6), mat('#F48FB1'), Math.cos(a) * r, .03, Math.sin(a) * r); flor.scale.y = .6; flor.castShadow = false; g.add(flor); }
      }
      const patos = [0, 1].map(k => {
        const p = new THREE.Group();
        p.add(malha(new THREE.SphereGeometry(.035, 10, 8), mat(k ? '#FFFFFF' : '#FFD54F'), 0, .03, 0));
        p.add(malha(new THREE.SphereGeometry(.02, 8, 6), mat(k ? '#FFFFFF' : '#FFD54F'), .03, .065, 0));
        p.add(malha(new THREE.ConeGeometry(.008, .02, 6), mat('#FF8F00'), .052, .065, 0)).children.slice(-1)[0].rotation.z = -Math.PI / 2;
        g.add(p); return p;
      });
      g.userData.tick = t => patos.forEach((p, k) => {
        const a = t * (.35 + k * .1) + k * Math.PI;
        p.position.set(Math.cos(a) * (.18 + k * .08), .022 + Math.sin(t * 3 + k) * .004, Math.sin(a) * (.18 + k * .08));
        p.rotation.y = -a - Math.PI / 2;
      });
      g.userData.altura = .3;
    },
    micromobilidade(g) {
      calcada(g);
      g.add(caixa(.8, .006, .32, '#00897B', 0, .03, .15));
      for (let k = 0; k < 4; k++) {
        const x = -.3 + k * .2;
        g.add(cilindro(.012, .012, .1, '#455A64', x, .03, .02, 6));
        const b = k < 2 ? criarBicicletaParada(k) : criarPatinete(false); b.rotation.y = Math.PI / 2; b.position.set(x, .03, .14); g.add(b);
      }
      g.add(caixa(.08, .3, .06, '#00897B', .38, .03, -.25)); g.add(caixa(.06, .08, .005, mat('#4FC3F7', { emissive: '#0277BD', emissiveIntensity: .5 }), .38, .22, -.217));
      g.userData.altura = .45;
    },
    motofrete(g, n) {
      calcada(g);
      g.add(caixa(.6, .3, .36, fachada('#FFE0B2', 3, 1), -.1, .03, -.22));
      g.add(caixa(.64, .04, .4, '#E65100', -.1, .33, -.22));
      [-.3, -.1, .1, .3].forEach((x, k) => { const m = criarMoto(['#C62828', '#1565C0', '#212121', '#F9A825'][(k + n) % 4], false); m.rotation.y = -Math.PI / 2; m.position.set(x, .03, .22); g.add(m); });
      g.add(caixa(.12, .1, .1, '#E65100', .36, .03, -.2)); g.add(caixa(.11, .02, .11, '#BF360C', .36, .13, -.2)); // baú de entrega
      g.userData.altura = .5;
    },
    rodoviaria(g) {
      g.add(caixa(.98, .03, .98, IMG.piso_cor ? pbr('piso', 2) : mat('#BDBDBD')));
      // terminal com fachada de vidro e cobertura em abóbada
      g.add(caixa(.92, .2, .26, fachada('#ECEFF1', 8, 1, { vidro: '#90CAF9', parede: 'concreto' }), 0, .03, -.33));
      const abobada = malha(new THREE.CylinderGeometry(.14, .14, .94, 24, 1, false, 0, Math.PI), mat('#B0BEC5', { metalness: .45, roughness: .4 }), 0, .23, -.33);
      abobada.rotation.z = Math.PI / 2; abobada.scale.set(.5, 1, 1); g.add(abobada);
      g.add(caixa(.92, .012, .06, '#1565C0', 0, .2, -.175));     // marquise
      // plataforma com piso de alerta e cobertura apoiada em colunas finas
      const plat = [[new THREE.BoxGeometry(.9, .022, .1), '#E0E0E0', Mx(0, .041, -.1)], [new THREE.BoxGeometry(.9, .002, .012), '#F2C200', Mx(0, .053, -.054)]];
      [-.4, -.13, .13, .4].forEach(x => plat.push([new THREE.CylinderGeometry(.007, .007, .26, 6), '#ECEFF1', Mx(x, .18, -.12)]));
      plat.push([new THREE.BoxGeometry(.94, .012, .24), '#1565C0', Mx(0, .315, -.04, -.05)]);
      for (let x = -.38; x <= .38; x += .19) plat.push([new THREE.BoxGeometry(.004, .002, .2), '#F5F5F5', Mx(x + .095, .031, .18, 0, -.5)]); // vagas inclinadas
      [-.25, .1].forEach(x => plat.push([new THREE.BoxGeometry(.08, .012, .025), '#8D6E63', Mx(x, .064, -.12)]));   // bancos
      g.add(malha(juntar(plat), matVC(.6)));
      ['#1565C0', '#C62828', '#2E7D32'].forEach((c, k) => { const o = criarVeiculo('rodoviario', c); o.scale.setScalar(.52); o.rotation.y = Math.PI / 2 + .5; o.position.set(-.3 + k * .3, .03, .2); g.add(o); });
      // relógio
      g.add(cilindro(.008, .008, .4, '#455A64', .45, .03, .44, 6));
      const relogio = new THREE.Mesh(new THREE.CircleGeometry(.04, 20), new THREE.MeshStandardMaterial({ map: canvasTex(64, 64, (ctx) => {
        ctx.fillStyle = '#FFFFFF'; ctx.beginPath(); ctx.arc(32, 32, 30, 0, 7); ctx.fill(); ctx.strokeStyle = '#263238'; ctx.lineWidth = 4; ctx.stroke();
        ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(32, 32); ctx.lineTo(32, 12); ctx.moveTo(32, 32); ctx.lineTo(46, 36); ctx.stroke();
      }) }));
      relogio.position.set(.45, .44, .448); g.add(relogio);
      g.userData.altura = .6;
    },
    portal(g) {
      calcada(g);
      const pedra = IMG.reboco_cor ? pbr('reboco', 1, 1, { color: '#D7C9B4' }) : mat('#C8BBA8');
      g.add(caixa(.4, .12, .4, pedra, 0, .03, 0)); g.add(caixa(.18, .5, .18, pedra, 0, .15, 0));
      const brasao = malha(new THREE.CylinderGeometry(.11, .11, .025, 6), mat('#F2B705', { metalness: .5, roughness: .3 }), 0, .45, .1); brasao.rotation.x = Math.PI / 2; g.add(brasao);
      g.add(caixa(.11, .11, .012, '#1565C0', 0, .45, .115));
      [[-.32, '#2E7D32'], [.32, '#1565C0'], [0, '#F2B705']].forEach(([x, c]) => { g.add(cilindro(.008, .008, .7, '#ECEFF1', x, .03, -.35, 6)); g.add(caixa(.003, .1, .16, c, x, .62, -.27)); });
      for (let k = 0; k < 6; k++) g.add(caixa(.05, .05, .05, ['#E91E63', '#FDD835', '#FF7043'][k % 3], -.25 + k * .1, .03, .32));
      g.userData.altura = .8;
    },
    pontoAcessivel(g) {
      calcada(g);
      g.add(caixa(.84, .05, .28, '#C9C9C9', 0, .03, .3));                       // plataforma no nível do piso do ônibus
      g.add(caixa(.84, .052, .03, '#F2C200', 0, .03, .43));                     // piso tátil de alerta na borda
      g.add(caixa(.2, .03, .12, '#BDBDBD', -.3, .03, .1)); g.add(caixa(.04, .032, .12, '#F2C200', -.3, .03, .1)); // rampa de acesso
      const vidro = mat('#B3E5FC', { transparent: true, opacity: .45, roughness: .1, metalness: .2 });
      g.add(caixa(.6, .3, .02, vidro, .05, .08, .2)); g.add(caixa(.68, .03, .2, '#0D7896', .05, .39, .28));
      [-.25, .35].forEach(x => g.add(cilindro(.012, .012, .32, '#455A64', x, .08, .2, 6)));
      g.add(caixa(.3, .04, .07, IMG.madeira_cor ? pbr('madeira', 1) : mat('#8D6E63'), .05, .15, .25));
      g.add(caixa(.1, .14, .02, '#ECEFF1', .38, .08, .22)); for (let k = 0; k < 6; k++) g.add(caixa(.008, .008, .006, '#90A4AE', .35 + (k % 3) * .03, .15 + Math.floor(k / 3) * .03, .232)); // mapa em braile
      placaSinal(g, 'pcd', -.42, .44);
      g.userData.altura = .55;
    },
    pontoOnibus(g) {
      calcada(g, .8);
      const vidro = mat('#B3E5FC', { transparent: true, opacity: .45, roughness: .1, metalness: .2 });
      g.add(caixa(.5, .3, .02, vidro, 0, .03, -.18));
      g.add(caixa(.56, .03, .22, '#0D7896', 0, .34, -.1));
      [-.26, .26].forEach(x => g.add(cilindro(.012, .012, .32, '#455A64', x, .03, -.18, 6)));
      g.add(caixa(.36, .04, .08, IMG.madeira_cor ? pbr('madeira', 1) : mat('#8D6E63'), 0, .1, -.12));
      g.add(cilindro(.01, .01, .45, '#455A64', .34, .03, .2, 6));
      const placa = caixa(.12, .12, .01, [mat('#1565C0'), mat('#1565C0'), mat('#1565C0'), mat('#1565C0'), new THREE.MeshStandardMaterial({ map: texEmoji('🚏', '#1565C0') }), mat('#1565C0')], .34, .4, .2);
      g.add(placa);
      g.userData.altura = .55;
    },
    // ── zona rural ──
    lavoura(g, n) {
      g.add(caixa(.94, .03, .94, IMG.terra_cor ? pbr('terra', 1) : mat('#7B5B3A')));
      const [cor, alt, topo] = [['#4E8B2F', .14, '#E5C04A'], ['#5FA33A', .06, null], ['#D9B44A', .1, null]][n % 3]; // milho, soja ou trigo
      for (let k = 0; k < 7; k++) {
        const z = -.39 + k * .13;
        g.add(caixa(.66, alt, .06, cor, -.1, .03, z));
        if (topo) for (let x = -.38; x < .2; x += .12) g.add(caixa(.025, .03, .03, topo, x, .03 + alt, z));
      }
      g.add(cilindro(.08, .08, .36, mat('#B0BEC5', { metalness: .5, roughness: .35 }), .35, .03, -.3, 14));
      g.add(cupula(.08, '#90A4AE', .35, .39, -.3, { metalness: .5, roughness: .35 }));
      g.add(cilindro(.06, .06, .26, mat('#B0BEC5', { metalness: .5, roughness: .35 }), .35, .03, -.08, 14));
      g.add(cupula(.06, '#90A4AE', .35, .29, -.08, { metalness: .5, roughness: .35 }));
      const trator = criarVeiculo('trator'); trator.position.set(.33, .03, .28); trator.rotation.y = -Math.PI / 2; g.add(trator);
      g.userData.altura = .5;
    },
    pecuaria(g, n) {
      const madeira = '#8D6E63';
      for (let k = 0; k <= 5; k++) {
        const v = -.44 + k * .176;
        [[v, -.44], [v, .44], [-.44, v], [.44, v]].forEach(([x, z]) => g.add(cilindro(.009, .009, .16, madeira, x, 0, z, 5)));
      }
      [.07, .13].forEach(y => {
        g.add(caixa(.9, .012, .012, madeira, 0, y, -.44)); g.add(caixa(.9, .012, .012, madeira, 0, y, .44));
        g.add(caixa(.012, .012, .9, madeira, -.44, y, 0)); g.add(caixa(.012, .012, .9, madeira, .44, y, 0));
      });
      g.add(caixa(.3, .2, .24, fachada('#B23A2E', 1, 1), -.24, 0, -.24));
      const telhado = duasAguas(.34, .12, .28, '#5D4037', .2); telhado.position.set(-.24, .2, -.24); g.add(telhado);
      g.add(caixa(.08, .12, .01, '#FFF3E0', -.24, 0, -.117));
      g.add(caixa(.22, .04, .06, '#78909C', .22, 0, -.3)); g.add(caixa(.2, .01, .05, mat('#4FC3F7', { roughness: .1 }), .22, .035, -.3));
      const vaca = (x, z, rot, malhada) => {
        const v = new THREE.Group(), pelo = malhada ? '#FAFAFA' : '#8D5A3B';
        v.add(caixa(.15, .07, .065, pelo, 0, .055, 0));
        if (malhada) { v.add(caixa(.05, .072, .067, '#263238', .02, .054, 0)); v.add(caixa(.03, .072, .067, '#263238', -.05, .054, 0)); }
        v.add(caixa(.05, .045, .045, pelo, .09, .085, 0)); v.add(caixa(.02, .02, .03, '#F8BBD0', .12, .088, 0));
        [[.05, .022], [.05, -.022], [-.05, .022], [-.05, -.022]].forEach(([a, b]) => v.add(cilindro(.008, .008, .056, pelo, a, 0, b, 5)));
        v.position.set(x, 0, z); v.rotation.y = rot; g.add(v); return v;
      };
      const gado = [vaca(.15, .1, .4, true), vaca(-.12, .22, 2.6, n % 2 === 0), vaca(.25, .3, -1.2, false)];
      g.userData.tick = t => gado.forEach((v, k) => { v.rotation.y += Math.sin(t * .3 + k * 2) * .002; });
      g.userData.altura = .45;
    },
    cooperativa(g) {
      calcada(g);
      g.add(caixa(.6, .3, .36, fachada('#E8DCC4', 3, 1), 0, .03, -.2));
      const telhado = duasAguas(.4, .14, .64, '#2E7D32', .33); telhado.rotation.y = Math.PI / 2; telhado.position.z = -.2; g.add(telhado);
      ['#E53935', '#FB8C00', '#1E88E5'].forEach((cor, k) => {
        const x = -.28 + k * .28;
        g.add(caixa(.2, .07, .12, IMG.madeira_cor ? pbr('madeira', 1) : mat('#8D6E63'), x, .03, .26));
        [['#FF7043', -.05], ['#7CB342', 0], ['#FDD835', .05]].forEach(([c, dx]) => g.add(caixa(.04, .025, .08, c, x + dx, .1, .26)));
        g.add(caixa(.22, .012, .16, cor, x, .25, .26));
        [-.1, .1].forEach(dx => g.add(cilindro(.006, .006, .22, '#ECEFF1', x + dx, .03, .33, 5)));
      });
      g.userData.altura = .55;
    },

    // ── indústria e logística ──
    galpao(g, n) {
      g.add(caixa(.94, .03, .94, '#9AA3AE'));
      g.add(caixa(.82, .34, .5, fachada('#CFD8DC', 1, 1), 0, .03, -.18));
      const telhado = duasAguas(.54, .08, .86, '#78909C', .37); telhado.rotation.y = Math.PI / 2; telhado.position.z = -.18; g.add(telhado);
      for (let k = 0; k < 4; k++) g.add(caixa(.14, .18, .012, '#455A64', -.3 + k * .2, .03, .072));
      const cores = ['#C62828', '#1565C0', '#2E7D32', '#EF6C00'];
      [[-.32, .3, 2], [-.32, .18, 1], [.32, .3, 1]].forEach(([x, z, alto], k) => {
        for (let a = 0; a < alto; a++) g.add(caixa(.26, .1, .1, cores[(k + a + n) % 4], x, .03 + a * .1, z));
      });
      const cam = criarVeiculo('caminhao', cores[n % 4]); cam.position.set(.02, .03, .3); cam.rotation.y = Math.PI / 2; g.add(cam);
      g.userData.altura = .6;
    },
    industria(g) {
      g.add(caixa(.94, .03, .94, '#8E9AA6'));
      g.add(caixa(.5, .42, .42, fachada('#78909C', 3, 2), -.15, .03, .05));
      const metal = mat('#CFD8DC', { metalness: .6, roughness: .3 });
      [[.28, .25], [.28, -.05]].forEach(([x, z]) => { g.add(cilindro(.11, .11, .4, metal, x, .03, z, 18)); g.add(cupula(.11, '#B0BEC5', x, .43, z, { metalness: .6, roughness: .3 })); });
      g.add(caixa(.3, .03, .03, metal, .14, .3, .1)); g.add(caixa(.03, .03, .3, metal, .28, .38, .1));
      [[-.3, -.32], [-.08, -.34]].forEach(([x, z]) => {
        g.add(cilindro(.05, .07, 1.15, '#8D6E63', x, .03, z, 12));
        [.8, 1.0].forEach(y => g.add(cilindro(.056, .056, .06, y === .8 ? '#E53935' : '#FAFAFA', x, y, z, 12)));
      });
      const fumaca = [];
      for (let k = 0; k < 8; k++) {
        const b = malha(new THREE.SphereGeometry(.09, 10, 8), new THREE.MeshStandardMaterial({ color: '#E0E0E0', transparent: true, opacity: .7, roughness: 1 }));
        b.castShadow = false; fumaca.push(b); g.add(b);
      }
      g.userData.tick = t => fumaca.forEach((b, k) => {
        const f = (t * .28 + k / 4) % 1, x = k % 2 ? -.3 : -.08, z = k % 2 ? -.32 : -.34;
        b.position.set(x + f * .4, 1.2 + f * 1.1, z - f * .2);
        b.scale.setScalar(.6 + f * 1.7); b.material.opacity = .65 * (1 - f);
      });
      g.userData.altura = 1.4;
    },
    aterro(g) {
      [[.92, '#6D4C41'], [.74, '#7CB342'], [.54, '#8D6E63'], [.34, '#7CB342']].forEach(([w, cor], k) => g.add(caixa(w, .06, w, cor, 0, k * .06, 0)));
      [[-.2, -.2], [.18, .1], [-.05, .25]].forEach(([x, z]) => g.add(cilindro(.012, .012, .1, '#9E9E9E', x, .18, z, 6)));
      g.add(caixa(.18, .1, .12, '#ECEFF1', .34, .06, .36)); g.add(caixa(.2, .02, .14, '#6D8B3A', .34, .16, .36));
      const trator = new THREE.Group();
      trator.add(caixa(.11, .05, .07, '#F9A825', 0, .02, 0)); trator.add(caixa(.05, .04, .06, '#F9A825', -.02, .07, 0));
      trator.add(caixa(.015, .04, .09, '#616161', .065, .01, 0)); trator.add(caixa(.12, .025, .08, '#37474F', 0, 0, 0));
      trator.position.set(-.05, .24, .02); g.add(trator);
      g.userData.altura = .4;
    },

    // ── transporte ──
    pontoTaxi(g) {
      calcada(g);
      g.add(caixa(.2, .18, .16, fachada('#FFF8E1', 1, 1), -.28, .03, -.28));
      g.add(caixa(.24, .03, .2, '#F9A825', -.28, .21, -.28));
      [[.05, -.05], [.05, .2]].forEach(([x, z]) => { const t = criarVeiculo('taxi'); t.position.set(x + .12, .03, z); g.add(t); });
      g.add(caixa(.5, .005, .02, '#F9A825', .17, .03, .34));
      g.userData.altura = .4;
    },
    estacionamento(g, n) {
      g.add(caixa(.94, .03, .94, IMG.asfalto_cor ? pbr('asfalto', 1) : mat('#3A3D42')));
      for (let k = 0; k < 5; k++) [-.25, .25].forEach(z => g.add(caixa(.012, .003, .22, '#F5F5F5', -.36 + k * .18, .03, z)));
      g.add(caixa(.16, .003, .2, '#1565C0', .27, .03, .25));
      for (let k = 0; k < 4; k++) [-.25, .25].forEach((z, f) => {
        if ((k + f + n) % 3 === 2) return; // algumas vagas livres
        const c = criarVeiculo('carro', CORES_CARRO[(k * 2 + f + n) % CORES_CARRO.length]);
        c.position.set(-.27 + k * .18, .03, z); c.rotation.y = f ? -Math.PI / 2 : Math.PI / 2; g.add(c);
      });
      g.add(caixa(.1, .13, .09, fachada('#ECEFF1', 1, 1), .42, .03, 0));
      g.add(cilindro(.01, .01, .42, '#455A64', .42, .03, .42, 6));
      const p = mat('#1565C0');
      g.add(caixa(.13, .13, .012, [p, p, p, p, new THREE.MeshStandardMaterial({ map: texEmoji('🅿️', '#1565C0') }), p], .42, .4, .42));
      g.userData.altura = .5;
    },
    posto(g) {
      g.add(caixa(.94, .03, .94, '#B0BEC5'));
      [[-.06, -.04], [.4, -.04], [-.06, .3], [.4, .3]].forEach(([x, z]) => g.add(cilindro(.016, .016, .32, '#ECEFF1', x, .03, z, 8)));
      g.add(caixa(.56, .03, .44, '#C62828', .17, .33, .13)); g.add(caixa(.54, .03, .42, '#FAFAFA', .17, .36, .13));
      [.08, .26].forEach(x => { g.add(caixa(.07, .03, .2, '#ECEFF1', x, .03, .13)); g.add(caixa(.05, .12, .04, '#C62828', x, .06, .13)); g.add(caixa(.052, .03, .042, '#FAFAFA', x, .18, .13)); });
      g.add(caixa(.28, .2, .4, fachada('#FFE7C2', 2, 1), -.3, .03, .05)); g.add(caixa(.3, .03, .42, '#C62828', -.3, .23, .05));
      g.add(cilindro(.012, .012, .3, '#455A64', .4, .03, -.36, 6)); g.add(caixa(.1, .2, .03, '#C62828', .4, .3, -.36));
      g.userData.altura = .55;
    },
    estacaoTrem(g) {
      g.add(caixa(.94, .02, .94, '#BDBDBD'));
      for (let x = -.42; x <= .42; x += .08) g.add(caixa(.025, .01, .26, '#6D4C41', x, .02, 0));
      [-.07, .07].forEach(z => g.add(caixa(.94, .015, .015, mat('#90A4AE', { metalness: .6, roughness: .35 }), 0, .03, z)));
      g.add(caixa(.94, .06, .18, '#E0E0E0', 0, .02, -.28)); g.add(caixa(.94, .006, .02, '#FDD835', 0, .08, -.2));
      g.add(caixa(.9, .03, .24, '#00897B', 0, .36, -.28));
      [-.38, 0, .38].forEach(x => g.add(cilindro(.012, .012, .28, '#ECEFF1', x, .08, -.33, 6)));
      const vlt = new THREE.Group();
      vlt.add(caixa(.74, .16, .14, fachada('#00897B', 6, 1, { vidro: '#CFE9F7' }), 0, .045, 0));
      vlt.add(caixa(.7, .02, .12, '#ECEFF1', 0, .205, 0)); vlt.add(caixa(.01, .08, .08, '#455A64', 0, .225, 0));
      g.add(vlt);
      g.add(caixa(.5, .22, .18, fachada('#E0F2F1', 3, 1), 0, .02, .34)); g.add(caixa(.54, .03, .22, '#00897B', 0, .24, .34));
      g.userData.altura = .6;
    },

    // ── porto e aeroporto ──
    porto(g, n, i) {
      // o cais (+z) fica virado para a água vizinha
      const b = new THREE.Group(); g.add(b);
      if (i >= 0) {
        const d = [0, 1, 2, 3].find(d => { const j = vizinhoNa(i, d); return j >= 0 && s.mapa[j] && ['agua', 'ponte'].includes(s.mapa[j].tipo); });
        if (d !== undefined) b.rotation.y = Math.atan2(DIRV[d][0], DIRV[d][1]);
      }
      b.add(caixa(.98, .07, .98, IMG.concreto_cor ? pbr('concreto', 1, 1, { color: '#CFCFCF' }) : mat('#9E9E9E'), 0, -.04));
      const cais = [[new THREE.BoxGeometry(.98, .003, .016), '#F2C200', Mx(0, .0315, .43)], [new THREE.BoxGeometry(.98, .003, .01), '#F2C200', Mx(0, .0315, .08)]];
      for (let k = 0; k < 5; k++) {
        cais.push([new THREE.CylinderGeometry(.012, .016, .03, 10), '#2B2F33', Mx(-.4 + k * .2, .045, .465)]);
        cais.push([new THREE.CylinderGeometry(.018, .012, .008, 10), '#2B2F33', Mx(-.4 + k * .2, .063, .465)]);
        cais.push([new THREE.BoxGeometry(.06, .05, .022), '#151515', Mx(-.3 + k * .2, .0, .497)]); // defensas de borracha
      }
      [.16, .4].forEach(z => cais.push([new THREE.BoxGeometry(.98, .005, .01), '#77797C', Mx(0, .033, z)])); // trilhos do guindaste
      b.add(malha(juntar(cais), matVC(.7)));
      // contêineres empilhados (chapas onduladas)
      const cores = ['#C62828', '#1565C0', '#2E7D32', '#EF6C00', '#6A1B9A', '#F9A825', '#00838F', '#ECEFF1'], pilhas = [];
      [-.37, -.15, .07, .29].forEach((x, a) => [-.37, -.22, -.07].forEach((z, c) => {
        const alto = 1 + (a * 3 + c + n) % 4;
        for (let k = 0; k < alto; k++) pilhas.push([new THREE.BoxGeometry(.2, .074, .13), cores[(a * 5 + c * 3 + k + n) % cores.length], Mx(x, .068 + k * .076, z)]);
      }));
      b.add(malha(juntar(pilhas), matConteiner()));
      // guindaste de pórtico (portêiner): pernas sobre os trilhos e lança sobre a água
      const L = '#D84315', B = '#ECEFF1', gq = [];
      [-.14, .14].forEach(x => {
        [.16, .4].forEach(z => gq.push([new THREE.BoxGeometry(.028, .56, .028), L, Mx(x, .31, z)]));
        gq.push([new THREE.BoxGeometry(.03, .03, .3), L, Mx(x, .58, .28)]);
        gq.push([new THREE.BoxGeometry(.02, .02, .26), L, Mx(x, .24, .28)]);
        gq.push([new THREE.BoxGeometry(.012, .3, .012), L, Mx(x, .72, .2, -.25)]);
      });
      gq.push([new THREE.BoxGeometry(.31, .03, .03), L, Mx(0, .58, .16)], [new THREE.BoxGeometry(.31, .03, .03), L, Mx(0, .58, .4)]);
      gq.push([new THREE.BoxGeometry(.1, .035, 1.08), B, Mx(0, .62, .4)]);                // lança
      gq.push([new THREE.BoxGeometry(.13, .08, .12), B, Mx(0, .68, -.02)]);               // casa de máquinas
      gq.push([new THREE.BoxGeometry(.06, .05, .06), '#26324A', Mx(.07, .575, .32)]);    // cabine do operador
      b.add(malha(juntar(gq), matVC(.55, .2)));
      const carro = new THREE.Group(); carro.position.y = .6; b.add(carro);
      carro.add(caixa(.07, .025, .07, '#455A64', 0, -.012, 0));
      const cabo = caixa(.003, 1, .003, '#263238', 0, -1, 0); carro.add(cabo);
      const garra = new THREE.Group(); carro.add(garra);
      garra.add(caixa(.2, .012, .05, '#F2C200', 0, 0, 0)); garra.add(caixa(.2, .074, .13, cores[n % cores.length], 0, -.076, 0));
      // navio atracado
      const navio = criarBarco('navio'); navio.position.set(0, -.08, .72); navio.scale.setScalar(1.15); b.add(navio);
      // torre de iluminação
      b.add(cilindro(.01, .014, .7, '#9E9E9E', .46, .03, -.46, 6)); b.add(caixa(.07, .03, .03, '#455A64', .46, .73, -.46));
      b.add(pocaDeLuz(.5, .3, .035, -.3));
      g.userData.tick = t => {
        const u = (Math.sin(t * .35) + 1) / 2, sobe = .16 + .2 * (Math.cos(t * .7) * .5 + .5);
        carro.position.z = .12 + .62 * u; garra.position.y = -sobe; cabo.scale.y = sobe; cabo.position.y = -sobe;
        navio.position.y = -.08 + Math.sin(t * 1.3) * .004;
      };
      g.userData.altura = .95;
    },
    aeroporto(g) {
      const concreto = IMG.concreto_cor ? pbr('concreto', 1, 1, { color: '#C9CDD1' }) : mat('#B0B5BA');
      g.add(caixa(.98, .015, .56, concreto, 0, 0, -.21));
      const pista = [[new THREE.BoxGeometry(.98, .02, .26), '#3A3F44', Mx(0, .01, .3)]];
      for (let x = -.4; x <= .4; x += .12) pista.push([new THREE.BoxGeometry(.06, .002, .01), '#F5F5F5', Mx(x, .021, .3)]);
      [.18, .42].forEach(z => pista.push([new THREE.BoxGeometry(.98, .002, .006), '#F5F5F5', Mx(0, .021, z)]));
      [-.45, .45].forEach(x => { for (let z = .21; z <= .39; z += .035) pista.push([new THREE.BoxGeometry(.04, .002, .016), '#F5F5F5', Mx(x, .021, z)]); });
      pista.push([new THREE.BoxGeometry(.006, .002, .27), '#F2C200', Mx(.3, .017, .03)], [new THREE.BoxGeometry(.4, .002, .006), '#F2C200', Mx(.1, .017, -.1)]); // linhas de táxi
      g.add(malha(juntar(pista), matVC(.85)));
      // balizas da pista (acendem à noite)
      const balizas = [];
      for (let x = -.46; x <= .46; x += .092) [.176, .424].forEach(z => balizas.push([new THREE.SphereGeometry(.006, 6, 4), '#FFFFFF', Mx(x, .025, z)]));
      g.add(malha(juntar(balizas), PECAS.farol));
      // terminal: vidro, cobertura curva e ponte de embarque até o avião
      g.add(caixa(.6, .14, .2, fachada('#ECEFF1', 8, 1, { vidro: '#7FB8DA', parede: 'vidro' }), .1, .015, -.36));
      const cobertura = malha(new THREE.CylinderGeometry(.13, .13, .64, 24, 1, false, 0, Math.PI), mat('#D5DADF', { metalness: .5, roughness: .35 }), .1, .155, -.36);
      cobertura.rotation.z = Math.PI / 2; cobertura.scale.set(.35, 1, 1); g.add(cobertura);
      g.add(caixa(.035, .035, .15, '#CFD8DC', .04, .085, -.18)); g.add(cilindro(.008, .008, .085, '#90A4AE', .04, .015, -.13, 6));
      g.add(caixa(.045, .045, .03, '#B0BEC5', .04, .08, -.1));
      const aviao = criarAviao('#C62828'); aviao.scale.setScalar(.8); aviao.position.set(-.06, .015, -.06); g.add(aviao);
      // torre de controle
      g.add(cilindro(.026, .034, .48, '#ECEFF1', -.37, .015, -.36, 12));
      g.add(cilindro(.06, .045, .03, '#B0BEC5', -.37, .495, -.36, 12));
      g.add(cilindro(.068, .06, .055, mat('#4FC3F7', { roughness: .08, metalness: .6 }), -.37, .525, -.36, 12));
      g.add(cilindro(.075, .075, .016, '#283593', -.37, .58, -.36, 12));
      g.add(cilindro(.003, .003, .1, '#455A64', -.37, .596, -.36, 4));
      const luz = luzPiscante('#FF1744'); g.add(malha(new THREE.SphereGeometry(.009, 8, 6), luz, -.37, .7, -.36));
      // biruta
      g.add(cilindro(.004, .004, .15, '#9E9E9E', -.45, .015, .08, 4));
      const biruta = malha(new THREE.CylinderGeometry(.012, .006, .06, 8, 1, true), mat('#FF6D00', { side: THREE.DoubleSide }), -.42, .155, .08); biruta.rotation.z = Math.PI / 2; g.add(biruta);
      g.userData.tick = t => { luz.emissiveIntensity = Math.floor(t * 1.2) % 2 ? 2 : .1; biruta.rotation.y = Math.sin(t * .8) * .3; };
      g.userData.altura = .75;
    },
  });

  /* ── Folhas caindo no outono ────────────────────────────────────────────── */
  const folhasCaindo = [];
  function montarFolhas() {
    const cores = ['#D2691E', '#E0A030', '#B5452B', '#C8A23D'];
    for (let k = 0; k < 70; k++) {
      const f = new THREE.Mesh(new THREE.PlaneGeometry(.035, .022), new THREE.MeshStandardMaterial({ color: cores[k % 4], side: THREE.DoubleSide, roughness: .9 }));
      f.castShadow = false; f.userData = { x: (Math.random() - .5) * LARGURA, z: (Math.random() - .5) * ALTURA, y: Math.random() * .7, v: .05 + Math.random() * .06, fase: Math.random() * 6 };
      scene.add(f); folhasCaindo.push(f);
    }
  }
  function moverFolhas(dt, t) {
    const outono = estacaoAtual.startsWith('outono');
    folhasCaindo.forEach(f => {
      f.visible = outono;
      if (!outono || reduzido) return;
      const u = f.userData;
      u.y -= u.v * dt;
      if (u.y < 0) { u.y = .6 + Math.random() * .3; u.x = (Math.random() - .5) * LARGURA; u.z = (Math.random() - .5) * ALTURA; }
      f.position.set(u.x + Math.sin(t * 1.3 + u.fase) * .08, u.y, u.z + Math.cos(t * 1.1 + u.fase) * .06);
      f.rotation.set(t * 2 + u.fase, t + u.fase, 0);
    });
  }

  /* ── Barcos no rio e bando de pássaros ──────────────────────────────────── */
  const barcos = [], passaros = [];
  function montarBarcosEPassaros() {
    const caminho = CURSO_RIO.map((c, r) => new THREE.Vector3(posX(c), 0, posZ(r)));
    [['#FFFFFF', '#C62828', 0, 1], ['#FFD54F', '#1565C0', .55, -1]].forEach(([casco, faixa, t0, dir]) => {
      const b = new THREE.Group(), corpo = criarBarco('lancha', casco, faixa);
      b.add(corpo); b.position.y = -.08; scene.add(b);
      barcos.push({ obj: b, corpo, t: t0, dir, caminho });
    });
    for (let k = 0; k < 7; k++) {
      const p = new THREE.Group();
      const asa = x => { const a = caixa(.07, .004, .025, '#37474F', x, 0, 0); a.castShadow = false; a.geometry.translate(x > 0 ? .035 : -.035, 0, 0); a.position.x = 0; p.add(a); return a; };
      const e = asa(1), d = asa(-1);
      p.userData = { e, d, ang: k * .35, raio: 6 + (k % 3) * .4, alt: 3.2 + (k % 2) * .3, fase: k };
      scene.add(p); passaros.push(p);
    }
  }
  // navio de carga no rio quando há porto; avião circulando quando há aeroporto
  let navio = null, aviaoCeu = null;
  function sincronizarNavioEAviao() {
    const temPorto = conta(s, 'porto') > 0;
    if (temPorto && !navio) {
      const b = new THREE.Group(), corpo = criarBarco('navio');
      corpo.position.y = -.01; b.add(corpo); b.position.y = -.08; scene.add(b);
      navio = { obj: b, corpo, t: .3, dir: 1, caminho: barcos[0].caminho, lento: true };
      barcos.push(navio);
    } else if (!temPorto && navio) { scene.remove(navio.obj); barcos.splice(barcos.indexOf(navio), 1); navio = null; }
    const i = s.mapa.findIndex(l => l && l.tipo === 'aeroporto');
    if (i >= 0 && !aviaoCeu) { const obj = criarAviao(); obj.scale.setScalar(2.4); scene.add(obj); aviaoCeu = { obj, ang: 0, i }; }
    else if (i < 0 && aviaoCeu) { scene.remove(aviaoCeu.obj); aviaoCeu = null; }
    if (aviaoCeu) aviaoCeu.i = i;
  }
  function moverAviao(dt) {
    if (!aviaoCeu) return;
    const a = aviaoCeu, cx = posX(a.i % LARGURA), cz = posZ(Math.floor(a.i / LARGURA)), R = 5.5;
    if (!reduzido) a.ang += dt * .12;
    a.obj.position.set(cx + Math.cos(a.ang) * R, 2 + Math.sin(a.ang * 2) * .4, cz + Math.sin(a.ang) * R * .7);
    a.obj.rotation.set(0, Math.atan2(-Math.cos(a.ang) * .7, -Math.sin(a.ang)), 0);
    a.obj.rotateX(.25); // inclina na curva
  }
  function moverBarcosEPassaros(dt, t) {
    sincronizarNavioEAviao();
    moverAviao(dt);
    barcos.forEach(b => {
      if (!reduzido) b.t = (b.t + dt * (b.lento ? .011 : .018) * b.dir + 1) % 1;
      const n = b.caminho.length - 1, f = b.t * n, k = Math.min(n - 1, Math.floor(f)), u = f - k;
      const a = b.caminho[k], c = b.caminho[k + 1];
      b.obj.position.x = a.x + (c.x - a.x) * u; b.obj.position.z = a.z + (c.z - a.z) * u;
      b.obj.rotation.y = Math.atan2(-(c.z - a.z) * b.dir, (c.x - a.x) * b.dir);
      b.corpo.position.y = Math.sin(t * 2 + b.dir) * .006; b.corpo.rotation.z = Math.sin(t * 1.4) * .03;
      const r = Math.round(b.obj.position.z + ALTURA / 2 - .5), col = Math.round(b.obj.position.x + LARGURA / 2 - .5);
      const lote = s.mapa[r * LARGURA + col];
      b.obj.visible = !(lote && ['ponte', 'ponteLocal'].includes(lote.tipo)); // passa por baixo da ponte
    });
    const voando = diaAtual > .35 && !s.chuva;
    passaros.forEach(p => {
      p.visible = voando;
      if (!voando) return;
      const u = p.userData;
      if (!reduzido) u.ang += dt * .12;
      p.position.set(Math.cos(u.ang) * u.raio, u.alt + Math.sin(t + u.fase) * .15, Math.sin(u.ang) * u.raio * .7);
      p.rotation.y = -u.ang;
      const bate = reduzido ? 0 : Math.sin(t * 9 + u.fase) * .6;
      u.e.rotation.z = bate; u.d.rotation.z = -bate;
    });
  }

  /* ── Semáforos nos cruzamentos ──────────────────────────────────────────── */
  // ciclo de 14 s: avenida horizontal verde → amarelo → todos vermelhos → vertical verde → amarelo
  function estadoSemaforo(t) {
    const p = t % 14;
    return {
      h: p < 5.5 ? 'verde' : p < 7 ? 'amarelo' : 'vermelho',
      v: p >= 7.5 && p < 12.5 ? 'verde' : p >= 12.5 ? 'amarelo' : 'vermelho',
    };
  }
  const LUZES = {}, HALOS = {};
  let texHalo = null;
  ['h', 'v'].forEach(eixo => {
    LUZES[eixo] = {}; HALOS[eixo] = {};
    [['vermelho', '#FF1744'], ['amarelo', '#FFC400'], ['verde', '#00E676']].forEach(([nome, cor]) => {
      LUZES[eixo][nome] = new THREE.MeshStandardMaterial({ color: cor, emissive: cor, emissiveIntensity: .05 });
      HALOS[eixo][nome] = new THREE.SpriteMaterial({ color: cor, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending });
    });
  });
  const semaforos = {};
  function criarSemaforo(i) {
    if (!texHalo) {
      texHalo = canvasTex(64, 64, (ctx) => { const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(.3, 'rgba(255,255,255,.35)'); g.addColorStop(1, 'rgba(255,255,255,0)'); ctx.fillStyle = g; ctx.fillRect(0, 0, 64, 64); });
      ['h', 'v'].forEach(e => Object.values(HALOS[e]).forEach(m => { m.map = texHalo; m.needsUpdate = true; }));
    }
    const g = new THREE.Group(), metal = mat('#2F3740', { metalness: .45, roughness: .5 }), preto = mat('#16181B', { roughness: .6 });
    const cabeca = (eixo, x, z, rot) => {
      // braço: do poste da esquina até sobre a faixa de quem chega
      // o poste fica na quina de fora (além da calçada), para não ficar na frente das rampas de acessibilidade
      const bx = eixo === 'v' ? -Math.sign(x) * .29 : 0, bz = eixo === 'h' ? -Math.sign(z) * .29 : 0;
      g.add(cilindro(.013, .016, .58, metal, x, 0, z, 8));
      g.add(cilindro(.022, .026, .03, '#6B7178', x, 0, z, 8));
      const braco = caixa(Math.abs(bx) + .01, .012, Math.abs(bz) + .01, metal, x + bx / 2, .56, z + bz / 2); g.add(braco);
      const c = new THREE.Group();
      c.add(caixa(.075, .175, .008, mat('#111317'), 0, -.012, -.026));       // placa de fundo (contraste)
      c.add(caixa(.052, .155, .045, preto, 0, 0, 0));
      ['vermelho', 'amarelo', 'verde'].forEach((nome, k) => {
        const y = .124 - k * .047;
        const l = malha(new THREE.SphereGeometry(.016, 12, 8), LUZES[eixo][nome], 0, y, .02); l.scale.z = .5; l.castShadow = false; c.add(l);
        const pala = malha(new THREE.CylinderGeometry(.02, .02, .03, 10, 1, true, -Math.PI / 2, Math.PI), mat('#16181B', { roughness: .6, side: THREE.DoubleSide }), 0, y + .003, .034);
        pala.rotation.x = -Math.PI / 2; pala.castShadow = false; c.add(pala);
        const halo = new THREE.Sprite(HALOS[eixo][nome]); halo.scale.set(.11, .11, 1); halo.position.set(0, y, .05); c.add(halo);
      });
      c.position.set(x + bx, .45, z + bz); c.rotation.y = rot; g.add(c);
    };
    const Q = .55; // quina externa do cruzamento
    cabeca('h', -Q, Q, -Math.PI / 2); cabeca('h', Q, -Q, Math.PI / 2);
    cabeca('v', Q, Q, 0); cabeca('v', -Q, -Q, Math.PI);
    g.position.set(posX(i % LARGURA), 0, posZ(Math.floor(i / LARGURA)));
    return g;
  }
  function sincronizarSemaforos() {
    const tipoRua = j => s.mapa[j] && ['rua', 'ruaLocal'].includes(s.mapa[j].tipo);
    const quer = new Set();
    s.mapa.forEach((l, i) => { if (tipoRua(i) && temSemaforo(i)) quer.add(i); });
    Object.keys(semaforos).forEach(i => { if (!quer.has(+i)) { scene.remove(semaforos[i]); delete semaforos[i]; } });
    quer.forEach(i => { if (!semaforos[i]) { semaforos[i] = criarSemaforo(i); scene.add(semaforos[i]); } });
  }
  function acenderSemaforos(t) {
    const e = estadoSemaforo(t);
    ['h', 'v'].forEach(eixo => Object.entries(LUZES[eixo]).forEach(([nome, m]) => { const ligado = e[eixo] === nome; m.emissiveIntensity = ligado ? 2.2 : .04; HALOS[eixo][nome].opacity = ligado ? .35 + .55 * luzesAgora : 0; }));
    return e;
  }

  /* ── Veículos ───────────────────────────────────────────────────────────── */
  const CORES_CARRO = ['#E53935', '#1E88E5', '#FDD835', '#43A047', '#FB8C00', '#8E24AA', '#ECEFF1'];
  // peças compartilhadas pelos carros; a lanterna e o facho dos faróis acendem à noite (aplicarHora)
  const PECAS = {
    parachoque: new THREE.MeshStandardMaterial({ color: '#2A2D31', roughness: .55, metalness: .2 }),
    placa: new THREE.MeshStandardMaterial({ color: '#F2F2F2', roughness: .4 }),
    lanterna: new THREE.MeshStandardMaterial({ color: '#B71C1C', emissive: '#FF1A1A', emissiveIntensity: .15 }),
    facho: new THREE.MeshBasicMaterial({ color: '#FFE9B0', transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }),
    farol: new THREE.MeshStandardMaterial({ color: '#FFF6C8', emissive: '#FFF0A0', emissiveIntensity: 0 }),
  };
  PECAS.farol.userData = { farol: true }; materiaisNoturnos.push(PECAS.farol);
  const VIDRO_CARRO = mat('#1C2836', { roughness: .06, metalness: .65 });
  // Carroceria de carro (sedã, hatch e SUV): lataria com caixas de roda, cabine de vidro com teto e colunas
  // pintados, pneus, rodas, para-choques, grade, placas, retrovisores. Geometrias guardadas por modelo.
  const CARROCERIAS = {};
  function carroceria(modelo) {
    if (CARROCERIAS[modelo]) return CARROCERIAS[modelo];
    const suv = modelo === 'suv', hatch = modelo === 'hatch';
    const L = hatch ? .158 : .176, cint = suv ? .1 : .088, chao = suv ? .04 : .03, rr = suv ? .036 : .032, W = suv ? .13 : .122;
    const rodas = [-(L - .062), L - .066];
    const f = new THREE.Shape();
    f.moveTo(-L + .014, chao);
    f.lineTo(rodas[0] - rr - .005, chao); f.absarc(rodas[0], chao + .003, rr + .005, Math.PI, 0, true);
    f.lineTo(rodas[1] - rr - .005, chao); f.absarc(rodas[1], chao + .003, rr + .005, Math.PI, 0, true);
    f.lineTo(L - .012, chao); f.quadraticCurveTo(L + .004, chao + .002, L + .004, chao + .022);
    f.lineTo(L + .001, cint - .018); f.quadraticCurveTo(L - .006, cint - .003, L - .036, cint);
    f.lineTo(-L + .03, cint + .004); f.quadraticCurveTo(-L - .002, cint + .002, -L - .002, cint - .02);
    f.lineTo(-L - .002, chao + .016); f.quadraticCurveTo(-L - .001, chao, -L + .014, chao);
    const corpo = new THREE.ExtrudeGeometry(f, { depth: W, bevelEnabled: true, bevelThickness: .012, bevelSize: .01, bevelSegments: 3, curveSegments: 8 });
    corpo.translate(0, 0, -W / 2);
    // cabine: para-brisa inclinado, teto e vidro traseiro (no hatch e no SUV a traseira é quase reta)
    const teto = suv ? .166 : hatch ? .147 : .143, pf = L - (suv ? .068 : .07), xt = suv || hatch ? -L + .03 : -L + .1;
    const tf = suv ? pf - .052 : pf - .075, pt = suv || hatch ? -L + .008 : -L + .048;
    const c = new THREE.Shape();
    c.moveTo(pf, cint - .004); c.quadraticCurveTo(pf - .03, cint + .035, tf, teto);
    c.lineTo(xt, teto + .001); c.quadraticCurveTo(suv || hatch ? -L + .01 : -L + .072, teto - .004, pt, cint + .002); c.lineTo(pf, cint - .004);
    const WC = W - .008;
    const vidro = new THREE.ExtrudeGeometry(c, { depth: WC, bevelEnabled: true, bevelThickness: .006, bevelSize: .004, bevelSegments: 2, curveSegments: 6 });
    vidro.translate(0, 0, -WC / 2);
    const coluna = (x0, y0, x1, y1, z) => { const h = Math.hypot(x1 - x0, y1 - y0); return [new THREE.BoxGeometry(.012, h, .009), '#FFFFFF', Mx((x0 + x1) / 2, (y0 + y1) / 2, z, 0, 0, Math.atan2(x0 - x1, y1 - y0))]; };
    const zc = WC / 2 + .006, xb = (tf + xt) / 2 - .012;
    const pintura = juntar([
      [corpo, '#FFFFFF'],
      [new THREE.BoxGeometry(tf - xt + .012, .009, WC + .016), '#FFFFFF', Mx((tf + xt) / 2, teto + .004)],   // teto
      ...[-zc, zc].flatMap(z => [coluna(pf, cint, tf, teto, z), coluna(xb, cint, xb, teto, z), coluna(pt, cint, xt, teto, z)]),
    ]);
    const escuro = '#1B1D20', cromo = '#C3C9CF';
    const pecas = [];
    rodas.forEach(x => [-1, 1].forEach(l => {
      pecas.push([new THREE.CylinderGeometry(rr, rr, .028, 18), escuro, Mx(x, chao + .003, l * (W / 2 + .004), Math.PI / 2)]);
      pecas.push([new THREE.CylinderGeometry(rr * .62, rr * .62, .03, 10), cromo, Mx(x, chao + .003, l * (W / 2 + .005), Math.PI / 2)]);
      pecas.push([new THREE.BoxGeometry(.014, .01, .018), escuro, Mx(pf - .004, cint + .01, l * (W / 2 + .016))]); // retrovisor
    }));
    [1, -1].forEach(s => {
      pecas.push([new THREE.BoxGeometry(.014, .02, W + .02), '#2A2D31', Mx(s * (L + .008), chao + .014)]);      // para-choque
      pecas.push([new THREE.BoxGeometry(.004, .013, .042), '#F4F4F4', Mx(s * (L + .016), chao + .016)]);      // placa
    });
    pecas.push([new THREE.BoxGeometry(.006, .016, .06), '#111214', Mx(L + .006, cint - .028)]);               // grade
    pecas.push([new THREE.BoxGeometry(2 * L - .12, .008, W + .022), '#26282B', Mx(0, chao + .004)]);           // soleira
    const luz = (s, h, w) => juntar([-1, 1].map(l => [new THREE.BoxGeometry(.008, h, w), '#FFFFFF', Mx(s * (L + .002), cint - .016, l * (W / 2 - .018))]));
    return (CARROCERIAS[modelo] = { pintura, vidro, pecas: juntar(pecas), farol: luz(1, .015, .034), lanterna: luz(-1, .017, .038), teto, W, L });
  }

  // Avião de linha: fuselagem, asas enflechadas, motores sob as asas, cauda pintada, janelas e trem de pouso.
  // Tudo numa peça só (cor por vértice); nariz para +x.
  const cacheAviao = {};
  function criarAviao(cor = '#1E4FA8') {
    if (!cacheAviao[cor]) {
      const asa = (envergadura, corda, recuo, esp) => {
        const s = new THREE.Shape();
        s.moveTo(corda / 2, 0); s.lineTo(corda / 2 - recuo, envergadura); s.lineTo(corda / 2 - recuo - corda * .45, envergadura); s.lineTo(-corda / 2, .03);
        s.lineTo(-corda / 2, -.03); s.lineTo(corda / 2 - recuo - corda * .45, -envergadura); s.lineTo(corda / 2 - recuo, -envergadura); s.lineTo(corda / 2, 0);
        return new THREE.ExtrudeGeometry(s, { depth: esp, bevelEnabled: false });
      };
      const deriva = new THREE.Shape(); deriva.moveTo(-.17, 0); deriva.lineTo(-.25, .11); deriva.lineTo(-.29, .11); deriva.lineTo(-.28, 0);
      const branco = '#F7F8FA', cinza = '#B9C1C9', escuro = '#26324A';
      const partes = [
        [new THREE.CapsuleGeometry(.034, .3, 8, 18), branco, Mx(-.01, .05, 0, 0, 0, Math.PI / 2)],
        [new THREE.ConeGeometry(.034, .12, 18), branco, Mx(-.215, .058, 0, 0, 0, Math.PI / 2, 1, 1, .85)],    // cone da cauda
        [asa(.25, .13, .12, .008), branco, Mx(.0, .035, 0, -Math.PI / 2)],
        [asa(.1, .06, .05, .006), branco, Mx(-.24, .068, 0, -Math.PI / 2)],
        [new THREE.ExtrudeGeometry(deriva, { depth: .008, bevelEnabled: false }), cor, Mx(0, .07, -.004)],
        [new THREE.BoxGeometry(.3, .007, .0695), escuro, Mx(.0, .063, 0)],              // janelas (faixa escura dos dois lados)
        [new THREE.BoxGeometry(.03, .012, .05), escuro, Mx(.165, .068, 0, 0, 0, -.35)], // cabine de comando
        [new THREE.BoxGeometry(.34, .006, .0698), cor, Mx(-.02, .042, 0)],              // faixa da companhia
      ];
      [-1, 1].forEach(l => {
        partes.push([new THREE.CylinderGeometry(.017, .015, .075, 14), cinza, Mx(.035, .02, l * .1, 0, 0, Math.PI / 2)]);
        partes.push([new THREE.CylinderGeometry(.013, .013, .004, 12), escuro, Mx(.0735, .02, l * .1, 0, 0, Math.PI / 2)]);
        partes.push([new THREE.BoxGeometry(.006, .018, .004), cinza, Mx(.02, .03, l * .1)]);
        partes.push([new THREE.CylinderGeometry(.007, .007, .006, 8), '#222222', Mx(-.03, .008, l * .04, Math.PI / 2)]);
      });
      partes.push([new THREE.CylinderGeometry(.006, .006, .006, 8), '#222222', Mx(.14, .008, 0, Math.PI / 2)]);
      cacheAviao[cor] = juntar(partes);
    }
    const g = new THREE.Group();
    g.add(malha(cacheAviao[cor], matVC(.35, .15)));
    return g;
  }

  // Barcos: lancha de passeio e navio de carga (casco com proa afilada)
  const cacheBarco = {};
  function casco(comp, larg, alt, proa) {
    const s = new THREE.Shape();
    s.moveTo(-comp / 2, -larg / 2); s.lineTo(comp / 2 - proa, -larg / 2);
    s.quadraticCurveTo(comp / 2 - proa * .2, -larg * .45, comp / 2, 0); s.quadraticCurveTo(comp / 2 - proa * .2, larg * .45, comp / 2 - proa, larg / 2);
    s.lineTo(-comp / 2, larg / 2); s.lineTo(-comp / 2, -larg / 2);
    const g = new THREE.ExtrudeGeometry(s, { depth: alt, bevelEnabled: true, bevelThickness: .004, bevelSize: .004, bevelSegments: 1 });
    g.rotateX(-Math.PI / 2); return g;
  }
  function criarBarco(tipo, corCasco = '#FFFFFF', faixa = '#C62828') {
    const k = tipo + corCasco + faixa;
    if (!cacheBarco[k]) {
      const p = [];
      if (tipo === 'navio') {
        p.push([casco(.7, .17, .035, .14), '#9E1B1B'], [casco(.7, .17, .045, .14), '#263238', Mx(0, .035)]);
        p.push([new THREE.BoxGeometry(.66, .004, .14), '#7A2D2D', Mx(-.01, .082)]);
        const cores = ['#C62828', '#1565C0', '#2E7D32', '#EF6C00', '#F9A825', '#00838F'];
        for (let a = 0; a < 4; a++) for (let b = 0; b < 2; b++) for (let h = 0; h < 1 + (a + b) % 3; h++) p.push([new THREE.BoxGeometry(.1, .045, .065), cores[(a * 2 + b + h) % 6], Mx(.17 - a * .105, .107 + h * .046, b ? .034 : -.034)]);
        p.push([new THREE.BoxGeometry(.1, .13, .15), '#F2F2F2', Mx(-.27, .148)], [new THREE.BoxGeometry(.102, .016, .152), '#26324A', Mx(-.27, .19)]);
        p.push([new THREE.BoxGeometry(.12, .008, .16), '#F2F2F2', Mx(-.265, .217)], [new THREE.CylinderGeometry(.018, .02, .06, 10), '#C62828', Mx(-.3, .25)]);
      } else {
        p.push([casco(.3, .11, .025, .08), faixa], [casco(.3, .11, .025, .08), corCasco, Mx(0, .025)]);
        p.push([new THREE.BoxGeometry(.28, .004, .09), '#B98A5B', Mx(-.01, .055)]);
        p.push([new THREE.BoxGeometry(.1, .05, .08), '#F5F5F5', Mx(-.03, .08)], [new THREE.BoxGeometry(.004, .03, .07), '#26324A', Mx(.021, .085, 0, 0, 0, -.5)]);
        p.push([new THREE.BoxGeometry(.11, .008, .09), faixa, Mx(-.035, .109)]);
      }
      cacheBarco[k] = juntar(p);
    }
    const g = new THREE.Group(); g.add(malha(cacheBarco[k], matVC(.45, .1)));
    return g;
  }
  function criarVeiculo(tipo, cor = '#E53935') {
    const g = new THREE.Group();
    const roda = (x, z) => {
      const r = cilindro(.032, .032, .026, '#1E1E1E', x, 0, z, 14); r.rotation.x = Math.PI / 2; r.position.y = .034; g.add(r);
      const c = cilindro(.016, .016, .028, '#B0BEC5', x, 0, z, 10); c.rotation.x = Math.PI / 2; c.position.y = .034; g.add(c);
    };
    if (tipo === 'moto') return criarMoto(cor, true, CORES_CARRO.indexOf(cor));
    if (tipo === 'rodoviario') { // ônibus de viagem: frente arredondada, faixa de vidros escuros, pintura da empresa
      const k = 'rodo' + cor;
      if (!cacheBarco[k]) {
        const f = new THREE.Shape();
        f.moveTo(-.37, .045); f.lineTo(.36, .045); f.quadraticCurveTo(.384, .045, .384, .075); f.lineTo(.378, .25);
        f.quadraticCurveTo(.372, .29, .33, .292); f.lineTo(-.365, .292); f.quadraticCurveTo(-.381, .29, -.381, .27); f.lineTo(-.381, .06); f.quadraticCurveTo(-.381, .045, -.37, .045);
        const corpo = new THREE.ExtrudeGeometry(f, { depth: .196, bevelEnabled: true, bevelThickness: .008, bevelSize: .007, bevelSegments: 2, curveSegments: 6 }); corpo.translate(0, 0, -.098);
        const escura = tom(cor, -.35), vidro = '#1C2836', p = [[corpo, '#FAFAFA'],
          [new THREE.BoxGeometry(.64, .07, .216), vidro, Mx(-.05, .225)], [new THREE.BoxGeometry(.012, .13, .19), vidro, Mx(.382, .2, 0, 0, 0, .12)],
          [new THREE.BoxGeometry(.74, .03, .217), cor, Mx(0, .1)], [new THREE.BoxGeometry(.5, .012, .217), escura, Mx(-.1, .125, 0, 0, 0, .04)],
          [new THREE.BoxGeometry(.05, .17, .004), '#263238', Mx(.3, .135, .111)], [new THREE.BoxGeometry(.014, .02, .23), '#2A2D31', Mx(.392, .06)],
          [new THREE.BoxGeometry(.03, .006, .006), '#212121', Mx(.4, .25, .11)], [new THREE.BoxGeometry(.03, .006, .006), '#212121', Mx(.4, .25, -.11)]];
        [-.27, -.15, .25].forEach(x => [-1, 1].forEach(l => {
          p.push([new THREE.CylinderGeometry(.036, .036, .028, 16), '#1B1D20', Mx(x, .036, l * .1, Math.PI / 2)]);
          p.push([new THREE.CylinderGeometry(.022, .022, .03, 10), '#C3C9CF', Mx(x, .036, l * .1, Math.PI / 2)]);
        }));
        cacheBarco[k] = juntar(p);
      }
      g.add(malha(cacheBarco[k], matVC(.35, .2)));
      g.add(caixa(.008, .02, .04, PECAS.farol, .387, .07, .07)); g.add(caixa(.008, .02, .04, PECAS.farol, .387, .07, -.07));
      g.add(caixa(.008, .03, .03, PECAS.lanterna, -.386, .08, .08)); g.add(caixa(.008, .03, .03, PECAS.lanterna, -.386, .08, -.08));
      return g;
    }
    if (tipo === 'bike') return criarBicicleta(Math.max(0, CORES_CARRO.indexOf(cor)));
    if (tipo === 'patinete') return criarPatinete(true, Math.max(0, CORES_CARRO.indexOf(cor)));
    if (tipo === 'onibus') { // piso baixo, símbolo de acessibilidade e rampa na porta da direita (+z)
      g.add(caixa(.62, .22, .2, fachada('#F2B705', 5, 1, { vidro: '#CFE9F7' }), 0, .04));
      [-.2, .2].forEach(x => { roda(x, .1); roda(x, -.1); });
      g.add(caixa(.07, .15, .004, '#263238', .2, .045, .101));
      const sim = new THREE.Mesh(new THREE.PlaneGeometry(.06, .06), new THREE.MeshStandardMaterial({ map: texSinal('pcd') })); sim.position.set(.08, .19, .103); g.add(sim);
      const rampa = new THREE.Group(); rampa.position.set(.2, .045, .1); rampa.rotation.x = .35;
      rampa.add(caixa(.07, .006, .14, '#90A4AE', 0, 0, .07)); rampa.add(caixa(.07, .007, .02, '#F2C200', 0, 0, .13));
      rampa.visible = false; rampa.scale.z = .02; g.add(rampa); g.userData.rampa = rampa;
      return g;
    }
    const vidroCab = mat('#1C2836', { roughness: .1, metalness: .5 });
    const sirene = cor => { const m = luzPiscante(cor); g.userData.sirene = m; return m; };
    if (['caminhao', 'bombeiro', 'lixo'].includes(tipo)) { // caminhões: cabine na frente (+x) e carga atrás
      const cabine = { caminhao: cor, bombeiro: '#C62828', lixo: '#2E7D32' }[tipo];
      g.add(caixa(.52, .03, .15, '#37474F', 0, .04, 0));
      g.add(caixa(.13, .15, .16, mat(cabine, { roughness: .35, metalness: .3 }), .18, .05, 0));
      g.add(caixa(.004, .06, .13, vidroCab, .247, .13, 0));
      if (tipo === 'caminhao') g.add(caixa(.36, .17, .16, ['#ECEFF1', '#C62828', '#1565C0', '#EF6C00'][Math.floor(Math.random() * 4)], -.07, .07, 0));
      if (tipo === 'lixo') { g.add(caixa(.34, .16, .16, '#ECEFF1', -.07, .07, 0)); g.add(caixa(.34, .03, .162, '#2E7D32', -.07, .12, 0)); }
      if (tipo === 'bombeiro') {
        g.add(caixa(.34, .12, .16, '#C62828', -.07, .07, 0)); g.add(caixa(.34, .015, .162, '#FAFAFA', -.07, .12, 0));
        g.add(caixa(.36, .015, .05, '#CFD8DC', -.06, .2, 0));
        g.add(caixa(.04, .02, .12, sirene('#FF3030'), .18, .2, 0));
      }
      [.17, -.09, -.17].forEach(x => { roda(x, .08); roda(x, -.08); });
      return g;
    }
    if (tipo === 'ambulancia') {
      g.add(caixa(.36, .17, .15, mat('#FAFAFA', { roughness: .35, metalness: .2 }), 0, .04, 0));
      g.add(caixa(.004, .06, .12, vidroCab, .181, .13, 0));
      g.add(caixa(.36, .025, .152, '#E53935', 0, .1, 0));
      g.add(caixa(.04, .02, .1, sirene('#FF3030'), .12, .21, 0));
      [.11, -.11].forEach(x => { roda(x, .075); roda(x, -.075); });
      return g;
    }
    if (tipo === 'trator') {
      const verde = mat('#2E7D32', { roughness: .45, metalness: .2 });
      g.add(caixa(.14, .07, .09, verde, .04, .05, 0)); g.add(caixa(.08, .05, .1, verde, -.05, .05, 0));
      [[-.04, .05], [-.04, -.05], [.03, .05], [.03, -.05]].forEach(([x, z]) => g.add(cilindro(.004, .004, .1, '#263238', x, .1, z, 4)));
      g.add(caixa(.1, .01, .12, '#FAFAFA', -.005, .2, 0)); g.add(cilindro(.008, .008, .06, '#263238', .08, .12, 0, 6));
      [[-.06, .065, .055], [-.06, -.065, .055], [.07, .055, .032], [.07, -.055, .032]].forEach(([x, z, r]) => {
        const p = cilindro(r, r, .028, '#1E1E1E', x, 0, z, 14); p.rotation.x = Math.PI / 2; p.position.y = r; g.add(p);
        const c = cilindro(r * .5, r * .5, .03, '#F9A825', x, 0, z, 10); c.rotation.x = Math.PI / 2; c.position.y = r; g.add(c);
      });
      return g;
    }
    const modelo = tipo === 'policia' || tipo === 'taxi' ? 'seda' : ['seda', 'hatch', 'suv', 'hatch', 'seda'][Math.floor(Math.random() * 5)];
    const C = carroceria(modelo);
    const pintura = mat(tipo === 'policia' || tipo === 'taxi' ? '#F4F4F4' : cor, { roughness: .25, metalness: .45, vertexColors: true });
    g.add(malha(C.pintura, pintura));
    g.add(malha(C.vidro, VIDRO_CARRO));
    g.add(malha(C.pecas, matVC(.55, .25)));
    const z = C.W / 2 + .0115;
    if (tipo === 'taxi') {
      [-z, z].forEach(zz => g.add(caixa(.3, .012, .003, '#E65100', 0, .06, zz)));
      const placa = new THREE.MeshStandardMaterial({ color: '#FDD835', emissive: '#FFB300', emissiveIntensity: .25 });
      g.add(caixa(.06, .022, .05, placa, -.03, C.teto + .008, 0));
    }
    if (tipo === 'policia') {
      [-z, z].forEach(zz => g.add(caixa(.14, .018, .003, '#1E3A8A', .02, .052, zz)));
      const sir = luzPiscante('#FF3030'); g.add(caixa(.05, .02, .09, sir, -.03, C.teto + .008)); g.userData.sirene = sir;
    }
    g.add(new THREE.Mesh(C.farol, PECAS.farol)); g.add(new THREE.Mesh(C.lanterna, PECAS.lanterna));
    garantirTexPoca();
    const luzChao = new THREE.Mesh(new THREE.PlaneGeometry(.34, .18), PECAS.facho); luzChao.rotation.x = -Math.PI / 2; luzChao.position.set(.36, .008, 0); luzChao.renderOrder = 5; g.add(luzChao);
    return g;
  }
  /* ── Motos e patinetes (frente para +x) ── */
  function criarMoto(cor, piloto = true, n = 0) {
    const g = new THREE.Group(), lataria = mat(cor, { metalness: .4, roughness: .35 });
    const rodas = [-.06, .06].map(x => { const r = malha(new THREE.TorusGeometry(.024, .009, 6, 16), mat('#1E1E1E'), x, .033, 0); r.castShadow = false; g.add(r); return r; });
    g.add(caixa(.1, .03, .032, lataria, 0, .04, 0)); g.add(caixa(.045, .02, .03, lataria, .03, .07, 0));
    g.add(caixa(.055, .012, .03, '#212121', -.03, .072, 0)); g.add(caixa(.006, .006, .06, '#9E9E9E', .056, .1, 0));
    g.add(cilindro(.004, .004, .05, '#9E9E9E', .055, .05, 0, 6));
    const farol = new THREE.MeshStandardMaterial({ color: '#FFF6C8', emissive: '#FFF0A0', emissiveIntensity: 0 });
    materiaisNoturnos.push(farol); farol.userData = { farol: true };
    g.add(caixa(.008, .014, .016, farol, .066, .085, 0));
    g.userData.rodas = rodas;
    if (piloto) {
      const p = criarPessoa(n * 3 + 4, false); p.scale.setScalar(.75); p.position.set(-.02, .03, 0); p.rotation.y = Math.PI / 2;
      p.userData.br1.rotation.x = p.userData.br2.rotation.x = -1.1; p.userData.pe1.rotation.x = p.userData.pe2.rotation.x = -.9;
      const capacete = malha(new THREE.SphereGeometry(.027, 14, 10), mat(['#C62828', '#FAFAFA', '#212121', '#1565C0'][n % 4], { roughness: .3 }), 0, .155, 0); capacete.castShadow = false; p.add(capacete);
      g.add(p);
    }
    return g;
  }
  function criarPatinete(piloto = true, n = 0) {
    const g = new THREE.Group(), metal = mat('#9E9E9E', { metalness: .5, roughness: .4 });
    g.add(caixa(.09, .007, .026, '#2E7D32', 0, .012, 0));
    [-.045, .045].forEach(x => { const r = cilindro(.011, .011, .01, '#212121', x, 0, 0, 12); r.rotation.x = Math.PI / 2; r.position.y = .011; g.add(r); });
    g.add(cilindro(.003, .003, .1, metal, .045, .015, 0, 6)); g.add(caixa(.004, .004, .055, metal, .045, .115, 0));
    if (piloto) {
      const p = criarPessoa(n * 3 + 6, false); p.scale.setScalar(.72); p.position.set(-.005, .019, 0); p.rotation.y = Math.PI / 2;
      p.userData.br1.rotation.x = p.userData.br2.rotation.x = -1.2; g.add(p);
    }
    return g;
  }

  // tamanho de cada veículo na faixa (para manter distância do da frente)
  const COMPRIMENTO = { turismo: .76, rodoviario: .76, moto: .2, bike: .16, patinete: .14, onibus: .62, caminhao: .54, bombeiro: .54, lixo: .54, ambulancia: .38, trator: .24 };
  function sincronizarCarros() {
    const desejado = [];
    // hora do rush (7h–9h e 17h–19h) enche as avenidas; de madrugada quase ninguém circula
    const rush = (hora >= 7 && hora < 9) || (hora >= 17 && hora < 19), madrugada = hora >= 23 || hora < 5;
    const n = Math.round((2 + Math.min(8, Math.floor((s.pop || 0) / 20))) * (rush ? 1.7 : madrugada ? .35 : 1));
    for (let i = 0; i < n; i++) desejado.push('carro');
    const vezes = (tipo, q) => { for (let i = 0; i < q; i++) desejado.push(tipo); };
    vezes('onibus', Math.min(3, conta(s, 'terminal') + conta(s, 'estacaoTrem')));
    vezes('rodoviario', conta(s, 'rodoviaria') ? 3 : 0); // viagens que chegam e partem pelas estradas
    vezes('taxi', Math.min(4, conta(s, 'pontoTaxi') * 2));
    vezes('caminhao', Math.min(4, conta(s, 'fabrica') + conta(s, 'galpao') * 2 + conta(s, 'industria') + conta(s, 'porto') * 2));
    vezes('moto', Math.min(5, 1 + Math.floor((s.pop || 0) / 80) + conta(s, 'motofrete') * 2));
    vezes('bike', Math.min(3, 1 + (conta(s, 'ciclovia') ? 1 : 0) + conta(s, 'micromobilidade')));
    vezes('patinete', Math.min(3, conta(s, 'micromobilidade') * 2));
    if (conta(s, 'delegacia')) desejado.push('policia');
    if (conta(s, 'saude')) desejado.push('ambulancia');
    if (conta(s, 'bombeiros')) desejado.push('bombeiro');
    if ((conta(s, 'aterro') || conta(s, 'ecoponto')) && (hora >= 21 || hora < 7)) desejado.push('lixo'); // coleta de lixo à noite e de madrugada
    if (s.turismo && s.turismo.turistas >= 25 && hora >= 7 && hora < 20) desejado.push('turismo');   // ônibus de excursão
    if (conta(s, 'lavoura') + conta(s, 'pecuaria') + conta(s, 'cooperativa')) desejado.push('trator');
    // cada tipo é comparado pela quantidade, não pela posição na lista: quando muda a hora do rush ou a população,
    // os veículos que já estão na rua continuam onde estão; os que sobram seguem até o fim da estrada e só então somem,
    // e os novos chegam pela estrada, de fora da cidade (antes eram recriados no meio da avenida, "do nada")
    const quer = {}; desejado.forEach(tipo => { quer[tipo] = (quer[tipo] || 0) + 1; });
    const tem = {};
    carros.forEach(k => { if (!k.saindo) tem[k.tipo] = (tem[k.tipo] || 0) + 1; });
    // sobrando: o mais distante do centro da cidade é o que vai embora
    const longe = k => { const tr = trajetoAvenida(k.horizontal ? 'h' : 'v'); return k.sentido > 0 ? k.p : tr.len - k.p; };
    Object.keys(tem).forEach(tipo => {
      let sobra = tem[tipo] - (quer[tipo] || 0);
      if (sobra <= 0) return;
      carros.filter(k => k.tipo === tipo && !k.saindo).sort((a, b) => longe(b) - longe(a)).slice(0, sobra).forEach(k => { k.saindo = true; });
    });
    Object.keys(quer).forEach(tipo => {
      let falta = quer[tipo] - (tem[tipo] || 0);
      // quem estava indo embora e voltou a ser preciso fica na rua
      carros.filter(k => k.tipo === tipo && k.saindo).slice(0, Math.max(0, falta)).forEach(k => { delete k.saindo; falta--; });
      for (; falta > 0; falta--) carros.push(novoCarroNaAvenida(tipo, carros.length));
    });
    if (reduzido) for (let n = carros.length - 1; n >= 0; n--) if (carros[n].saindo) scene.remove(carros.splice(n, 1)[0].obj); // sem animação, ninguém anda até o fim
    if (carros.length) sincronizarCarros.jaRodou = true; // ao abrir o jogo a avenida já começa cheia; depois, quem chega vem pela estrada
  }
  // veículo novo: escolhe o sentido com menos gente e entra pela ponta da estrada, fora da cidade
  function novoCarroNaAvenida(tipo, n) {
    const usados = [[true, 1], [true, -1], [false, 1], [false, -1]].map(([h, sn]) => ({ h, sn, q: carros.filter(k => !k.saindo && k.horizontal === h && k.sentido === sn).length + Math.random() * .5 }));
    const { h: horizontal, sn: sentido } = usados.sort((a, b) => a.q - b.q)[0];
    const obj = tipo === 'turismo' ? criarVeiculo('rodoviario', '#FF8F00') : criarVeiculo(tipo, CORES_CARRO[n % CORES_CARRO.length]);
    scene.add(obj);
    const v = { turismo: .6, rodoviario: .75, onibus: .6, trator: .35, caminhao: .75, lixo: .55, bombeiro: 1.1, ambulancia: 1.1, bike: .32, patinete: .4, moto: 1.2 + Math.random() * .3 }[tipo] || .9 + Math.random() * .6;
    // a posição é a distância percorrida no trajeto da avenida, que segue pela estrada além da cidade
    const faixa = LENTOS.includes(tipo) || MICRO.includes(tipo) || Math.random() < .35 ? 1 : 0;
    const comp = COMPRIMENTO[tipo] || .34, lat = MICRO.includes(tipo) ? LAT_MICRO : FAIXAS_AV[faixa];
    const k = { tipo, obj, horizontal, sentido, comp, p: 0, v, faixa, lat };
    if (sincronizarCarros.jaRodou) { k.surgindo = 0; obj.scale.setScalar(.01); }
    k.p = !sincronizarCarros.jaRodou ? lugarLivre(horizontal, sentido, comp, lat) : lugarNaEntrada(horizontal, sentido, comp, lat);
    return k;
  }
  // começo da estrada de quem chega à cidade: o veículo novo aparece lá longe e vem andando
  function lugarNaEntrada(horizontal, sentido, comp, lat) {
    const len = trajetoAvenida(horizontal ? 'h' : 'v').len, frota = carros.concat(carrosLocais.filter(c => c.av).map(c => c.av));
    const mesmos = frota.filter(o => o.horizontal === horizontal && o.sentido === sentido && Math.abs((o.lat ?? .1) - lat) < .16);
    for (let d = .3; d < 6; d += .25) {
      const p = sentido > 0 ? d : len - d;
      if (!mesmos.some(o => Math.abs(o.p - p) < (comp + o.comp) / 2 + .3)) return p;
    }
    return sentido > 0 ? .3 : len - .3;
  }
  // ponto do trajeto com espaço para um veículo novo (não surge em cima da fila parada no semáforo)
  function lugarLivre(horizontal, sentido, comp, lat) {
    const len = trajetoAvenida(horizontal ? 'h' : 'v').len, frota = carros.concat(carrosLocais.filter(c => c.av).map(c => c.av));
    let melhor = Math.random() * len, folgaMelhor = -1;
    for (let t = 0; t < 24; t++) {
      const p = Math.random() * len;
      const folga = Math.min(Infinity, ...frota.filter(o => o.horizontal === horizontal && o.sentido === sentido && Math.abs((o.lat ?? .1) - lat) < .16)
        .map(o => Math.abs(o.p - p) - (comp + o.comp) / 2));
      if (folga > .5) return p;
      if (folga > folgaMelhor) { folgaMelhor = folga; melhor = p; }
    }
    return melhor;
  }
  // dispositivos instalados nas avenidas, como posições ao longo de cada eixo
  function posicionarCarro(k, faixa, peloMovimento) {
    const [px, pz, tx, tz] = pontoNoTrajeto(trajetoAvenida(k.horizontal ? 'h' : 'v'), k.p);
    const x = px - tz * faixa, z = pz + tx * faixa; // faixa > 0: à direita de quem anda no sentido do trajeto
    // o carro aponta para onde a pista vai (nunca pelo deslocamento do quadro: parado, um ajuste de lado o fazia girar),
    // com uma leve guinada enquanto troca de faixa
    const anda = k.pAnt === undefined ? 0 : (k.p - k.pAnt) * k.sentido, lado = k.faixaAnt === undefined ? 0 : (faixa - k.faixaAnt) * k.sentido;
    const guinada = anda > 1e-4 ? Math.max(-.35, Math.min(.35, Math.atan2(lado, anda))) : 0;
    k.guinada = (k.guinada || 0) + (guinada - (k.guinada || 0)) * .3;
    k.obj.rotation.y = Math.atan2(-tz * k.sentido, tx * k.sentido) - k.guinada;
    // na meia-volta do retorno o carro gira de verdade: aí a direção vem do próprio movimento
    if (peloMovimento) { const dx = x - k.obj.position.x, dz = z - k.obj.position.z; if (Math.hypot(dx, dz) > 1e-4) k.obj.rotation.y = Math.atan2(-dz, dx); }
    k.pAnt = k.p; k.faixaAnt = faixa;
    k.obj.position.set(x, 0, z);
  }
  function viasNasAvenidas() {
    const novo = () => ({ rot: [], ret: [], faixa: [], radar: [], onibus: [], paradas: [], juncoes: [], semPed: [] }), v = { h: novo(), v: novo() }, av = lotesAvenida();
    ['h', 'v'].forEach(e => { const tr = trajetoAvenida(e); tr.lotes.forEach(i => {
      const l = s.mapa[i]; if (l && l.via === 'rotatoria') v[e].rot.push(tr.tileS[i]); if (l && l.via === 'retorno') v[e].ret.push(tr.tileS[i]);
      if (l && l.via === 'faixaPedestre') v[e].faixa.push({ s: tr.tileS[i], i }); if (l && l.via === 'radar') v[e].radar.push(tr.tileS[i]);
      if (l && l.via === 'faixaOnibus') v[e].onibus.push(tr.tileS[i]);
      if (l && l.via === 'semaforoPedestre') v[e].semPed.push({ s: tr.tileS[i], i });
      [0, 1, 2, 3].forEach(d => { // pontos de ônibus e ruas locais ao lado da avenida
        const j = vizinhoNa(i, d); if (j < 0 || av.has(j)) return;
        if (s.mapa[j] && ['pontoOnibus', 'pontoAcessivel', 'terminal'].includes(s.mapa[j].tipo)) v[e].paradas.push({ s: tr.tileS[i], d });
        if (s.mapa[j] && s.mapa[j].tipo === 'rodoviaria') v[e].paradas.push({ s: tr.tileS[i], d, rodo: true });
        if (ehLocal(j) && ligaRua(i, j)) v[e].juncoes.push({ s: tr.tileS[i], i, d });
      });
    }); });
    return v;
  }
  // avenidas com duas faixas em cada sentido: interna (esquerda, mais rápida) e externa (direita, ônibus e caminhões)
  const FAIXAS_AV = [.1, .29];
  const LENTOS = ['onibus', 'turismo', 'rodoviario', 'caminhao', 'lixo', 'trator', 'bombeiro'];
  const MICRO = ['bike', 'patinete'], LAT_MICRO = .345; // bicicletas e patinetes no bordo da pista (CTB, art. 58)
  function moverCarros(dt, sinal) {
    const vias = viasNasAvenidas(), agora = relogio();
    const cruzRot = s.mapa[LINHA_RUA * LARGURA + COLUNA_RUA].via === 'rotatoria';
    const CRUZ = LINHA_RUA * LARGURA + COLUNA_RUA, centroDe = o => trajetoAvenida(o.horizontal ? 'h' : 'v').tileS[CRUZ];
    const pedCruz = { h: naTravessiaCentral('h'), v: naTravessiaCentral('v') };
    // carros que vieram das ruas locais andam junto com os da avenida
    const frota = carros.concat(carrosLocais.filter(c => c.av && !c.manobra).map(c => c.av));
    // quem está entrando na avenida já reserva o lugar onde vai chegar: os de trás contam com ele
    const obst = frota.concat(carrosLocais.filter(c => c.manobra && c.reservaAv).map(c => c.reservaAv));
    frota.forEach(k => {
      const eixo = k.horizontal ? 'h' : 'v', tr = trajetoAvenida(eixo);
      if (k.lat === undefined) k.lat = FAIXAS_AV[k.faixa || 0];
      if (k.volta) { // meia-volta no retorno, da faixa interna para a interna do outro sentido
        const f = (k.volta.f = Math.min(1, k.volta.f + (reduzido ? 0 : k.v * .6 * dt / (Math.PI * .1))));
        const ang = f * Math.PI, s0 = k.volta.s0;
        k.p = k.volta.c + s0 * .1 * Math.sin(ang);
        posicionarCarro(k, s0 * .1 * Math.cos(ang), true);
        if (f >= 1) { k.sentido = -s0; k.p = k.volta.c; k.volta = null; k.lat = .1; }
        return;
      }
      if (k.parado > 0) { // ônibus no ponto: baixa a rampa, espera e recolhe
        k.parado -= reduzido ? 0 : dt;
        const r = k.obj.userData.rampa;
        if (r) { const a = Math.min(1, Math.min(2.8 - k.parado, k.parado) * 2.5); r.visible = a > .02; r.scale.z = Math.max(.02, a); }
        posicionarCarro(k, k.sentido * k.lat);
        return;
      }
      const emerg = emergenciaAtiva() && ['ambulancia', 'bombeiro', 'policia'].includes(k.tipo);
      let passo = reduzido ? 0 : k.v * (emerg ? 1.5 : 1) * k.sentido * dt * fatorCurva(tr, k.p, k.sentido * k.lat);
      // semáforo do cruzamento das avenidas; com rotatória, cede a vez a quem já está nela
      const ate = ((centroDe(k) - k.sentido * .66) - k.p) * k.sentido;
      if (cruzRot) {
        const naRotatoria = frota.some(o => o.horizontal !== k.horizontal && Math.abs(o.p - centroDe(o)) < .5);
        if (naRotatoria && ate >= 0 && ate < .3) passo = 0;
      } else if (sinal[eixo] !== 'verde' && ate >= 0 && ate < .3 && !emerg) passo = 0; // socorro com sirene tem livre passagem (CTB, art. 29, VII)
      if (pedCruz[eixo] && ate >= 0 && ate < .3) passo = 0; // pedestre na faixa do cruzamento: todos esperam ele passar (CTB, art. 70)
      // perto do radar todos reduzem; na faixa de pedestres, param enquanto alguém atravessa
      if (vias[eixo].radar.some(r => Math.abs(r - k.p) < 1.6)) passo *= .55;
      vias[eixo].faixa.forEach(f => { const a = ((f.s - k.sentido * .55) - k.p) * k.sentido; if (a >= 0 && a < .3 && faixaReservada(f.i, agora)) passo = 0; });
      vias[eixo].semPed.forEach(f => { const a = ((f.s - k.sentido * .55) - k.p) * k.sentido; if (a >= 0 && a < .3 && faseSemPed(f.i, agora).carros !== 'verde') passo = 0; });
      // faixa da direita para os lentos; na faixa exclusiva, só ônibus
      let alvo = LENTOS.includes(k.tipo) ? 1 : (k.faixa || 0);
      if (k.tipo !== 'onibus' && vias[eixo].onibus.some(sO => Math.abs(sO - k.p) < 1)) alvo = 0;
      if (k.plano) alvo = 0; // vai converter à esquerda: aproxima-se do eixo da via
      if (emerg) alvo = 0;
      // sirene atrás: deixa livre a faixa da esquerda (CTB, art. 29, VII, "b")
      if (!emerg && frota.some(o => o.sentido === k.sentido && o.horizontal === k.horizontal && ['ambulancia', 'bombeiro', 'policia'].includes(o.tipo) && emergenciaAtiva() && (k.p - o.p) * k.sentido > 0 && (k.p - o.p) * k.sentido < 2)) { alvo = 1; passo *= .6; }
      // bicicleta ou patinete à frente: ultrapassa pela faixa da esquerda, com distância (CTB, art. 201)
      if (!MICRO.includes(k.tipo) && frota.some(o => MICRO.includes(o.tipo) && o.horizontal === k.horizontal && o.sentido === k.sentido && (o.p - k.p) * k.sentido > 0 && (o.p - k.p) * k.sentido < 1.4)) alvo = 0;
      // troca de faixa só se houver espaço ao lado (não "fecha" quem já está lá)
      const latAlvo = MICRO.includes(k.tipo) ? LAT_MICRO : FAIXAS_AV[alvo], dLat = latAlvo - k.lat;
      const ladoLivre = Math.abs(dLat) < .01 || !obst.some(o => o !== k && o.horizontal === k.horizontal && o.sentido === k.sentido &&
        Math.abs((o.lat ?? .1) - latAlvo) < .09 && Math.abs((o.p - k.p) * k.sentido) < (k.comp + o.comp) / 2 + .1);
      // quem já começou a trocar de faixa termina a manobra (parado entre as duas faixas, travaria as duas)
      const naFaixa = [...FAIXAS_AV, LAT_MICRO].some(f => Math.abs(k.lat - f) < .01);
      if (ladoLivre || !naFaixa) k.lat += Math.sign(dLat) * Math.min(Math.abs(dLat), dt * .35);
      // não encosta no carro da frente na mesma faixa: o passo nunca passa do espaço que sobra,
      // e quem já ficou colado (ou lado a lado no meio de uma troca de faixa) espera o outro abrir distância
      const iK = obst.indexOf(k);
      obst.forEach((o, iO) => {
        if (o === k || o.horizontal !== k.horizontal || o.sentido !== k.sentido || Math.abs((o.lat ?? .1) - k.lat) > .14) return;
        // na curva a faixa de dentro é mais curta que o eixo: mede também a distância no chão, a menor das duas
        let folga = (o.p - k.p) * k.sentido;
        const minimo = (k.comp + o.comp) / 2 + .12;
        if (folga > 0 && folga < minimo + 1 && o.obj && o.obj.visible && k.obj.visible) folga = Math.min(folga, Math.hypot(o.obj.position.x - k.obj.position.x, o.obj.position.z - k.obj.position.z));
        if (folga > 0 && folga < minimo + Math.abs(passo)) passo = Math.sign(passo) * Math.min(Math.abs(passo), Math.max(0, folga - minimo));
        else if (folga === 0 && iK > iO) passo = 0;
      });
      // ônibus para no ponto que fica à sua direita
      if (['onibus', 'rodoviario'].includes(k.tipo) && passo) {
        const par = vias[eixo].paradas.find(pa => (k.tipo === 'onibus' || pa.rodo) && (pa.s - k.p) * k.sentido > 0 && (pa.s - k.p - passo) * k.sentido <= 0 && ladoDireito(tr, pa.s, k.sentido) === pa.d);
        if (par) { k.p = par.s; k.parado = 2.8; posicionarCarro(k, k.sentido * k.lat); return; }
      }
      // retorno permitido: às vezes o carro da faixa interna dá meia-volta, se o outro sentido estiver livre
      const ret = vias[eixo].ret.find(c => (c - k.p) * k.sentido > 0 && (c - k.p - passo) * k.sentido <= 0);
      if (ret !== undefined && passo && !LENTOS.includes(k.tipo) && !MICRO.includes(k.tipo) && k.lat < .15 && Math.random() < .45 &&
          !frota.some(o => o !== k && o.horizontal === k.horizontal && o.sentido !== k.sentido && Math.abs(o.p - ret) < .9)) {
        k.p = ret; k.volta = { c: ret, f: 0, s0: k.sentido }; return;
      }
      // quem veio de uma rua local pode sair por outra, virando à direita
      if (k.dono) {
        k.desde += Math.abs(passo);
        // conversão à esquerda: escolhe a rua com antecedência, passa para a faixa da esquerda
        // e, na hora de virar, cede passagem a quem vem no sentido contrário (CTB, art. 38, parágrafo único)
        if (k.desde > 1.5 && !k.plano && !MICRO.includes(k.tipo)) { // bicicleta e patinete andam no bordo direito: só viram à direita
          const jn = vias[eixo].juncoes.find(x => { const a = (x.s - k.p) * k.sentido; return a > .8 && a < 2.5 && x.s !== k.recusou && ladoDireito(tr, x.s, -k.sentido) === x.d; });
          if (jn) { if (Math.random() < .5) { k.plano = jn; k.esperaPlano = 0; } else k.recusou = jn.s; }
        }
        if (k.plano) {
          if ((k.plano.s - k.p - passo) * k.sentido <= 0) {
            const vem = frota.some(o => o !== k && o.horizontal === k.horizontal && o.sentido !== k.sentido && Math.abs(o.p - k.plano.s) < 1.3) || pedestreNaBoca(k.plano);
            // espera um pouco; se o outro sentido não abre (ou não conseguiu ir para a faixa da esquerda), desiste e segue em frente,
            // em vez de travar a avenida inteira atrás de si
            if ((vem || k.lat > .15) && (k.esperaPlano = (k.esperaPlano || 0) + dt) > 4) { k.recusou = k.plano.s; k.plano = null; }
            else if (vem || k.lat > .15) { k.p = k.plano.s; passo = 0; }
            else { const j = k.plano; k.plano = null; sairDaAvenida(k, j); return; }
          }
        }
        // conversão à direita: começa um pouco antes da esquina, porque a faixa onde entra na rua fica do lado de cá dela
        const antesDaEsquina = jn => jn.s - k.sentido * .35;
        const j = !k.plano && k.desde > 1.5 && vias[eixo].juncoes.find(jn => (antesDaEsquina(jn) - k.p) * k.sentido > 0 && (antesDaEsquina(jn) - k.p - passo) * k.sentido <= 0 && ladoDireito(tr, jn.s, k.sentido) === jn.d);
        if (j && !pedestreNaBoca(j) && Math.random() < .6) { sairDaAvenida(k, j); return; }
        if (k.p + passo < .6 || k.p + passo > tr.len - .6) { k.dono.av = null; reposicionar(k.dono); return; }
      }
      k.p += passo;
      // quem não é mais preciso vai embora pelo fim da estrada (some longe, sem sumir no meio da cidade)
      if (k.saindo && (k.p > tr.len - .2 || k.p < .2)) { k.remover = true; return; }
      if (k.p > tr.len) k.p -= tr.len;
      if (k.p < 0) k.p += tr.len;
      // na rotatória as duas faixas viram uma só, contornando a ilha central
      let w = 0;
      vias[eixo].rot.forEach(c => { const d = k.p - c; if (Math.abs(d) < .5) w = Math.max(w, (1 + Math.cos(Math.PI * d / .5)) / 2); });
      posicionarCarro(k, k.sentido * (k.lat + (.37 - k.lat) * w));
      k.obj.visible = k.p > .15 && k.p < tr.len - .15;
      if (!k.dono) { // nas pontas da estrada o veículo cresce ao chegar e encolhe ao partir, em vez de piscar
        if (k.surgindo !== undefined) { k.surgindo = Math.min(1, k.surgindo + dt * 2); if (k.surgindo >= 1) delete k.surgindo; }
        const ponta = Math.min(1, Math.min(k.p, tr.len - k.p) / 1.2), esc = Math.max(.01, Math.min(ponta, k.surgindo ?? 1));
        if (Math.abs(k.obj.scale.x - esc) > 1e-3) k.obj.scale.setScalar(esc);
      }
      animarDuasRodas(k.obj, agora, passo !== 0);
      if (k.obj.userData.sirene) k.obj.userData.sirene.emissiveIntensity = emerg && Math.floor(agora * 4) % 2 ? 1.8 : .1;
    });
    for (let n = carros.length - 1; n >= 0; n--) if (carros[n].remover) scene.remove(carros.splice(n, 1)[0].obj);
  }
  // na curva, a faixa de fora é mais longa que o eixo da via e a de dentro, mais curta: o passo é medido no chão
  // (antes, quem ia por fora "acelerava" na curva); e todos reduzem nas curvas fechadas
  function fatorCurva(tr, p, faixa) {
    const d = .15, a = pontoNoTrajeto(tr, p - d), b = pontoNoTrajeto(tr, p + d);
    const giro = Math.acos(Math.max(-1, Math.min(1, a[2] * b[2] + a[3] * b[3])));
    if (giro < .01) return 1;
    const chao = Math.hypot((b[0] - b[3] * faixa) - (a[0] - a[3] * faixa), (b[1] + b[2] * faixa) - (a[1] + a[2] * faixa)) / (2 * d);
    const reduz = 1 / (1 + .3 * giro / (2 * d)); // curvatura (1/raio): raio de meio lote anda a ~60%
    return reduz / Math.max(.4, chao);
  }
  // pedal da bicicleta e rodas das motos, bicicletas e patinetes
  function animarDuasRodas(obj, t, andando) {
    const u = obj.userData;
    if (u.ciclista) animarPasso(u.ciclista, t * 10, andando);
    if (u.rodas && andando && !reduzido) u.rodas.forEach(r => { r.rotation.z = -t * 12; });
  }
  const emergenciaAtiva = () => (s.ocorrencias || []).length > 0;
  // lado do lote (0 a 3) que fica à direita de quem anda no trajeto na posição p
  function ladoDireito(tr, p, sentido) {
    const [, , tx, tz] = pontoNoTrajeto(tr, p), hx = tx * sentido, hz = tz * sentido, rx = -hz, rz = hx;
    return DIRV.findIndex(([dx, dz]) => dx * rx + dz * rz > .9);
  }
  // curva de manobra (entrar ou sair da avenida): Bézier cúbica que sai de E na direção h e chega em X já na direção hFim
  // da pista (antes, a curva terminava torta e o carro girava de repente ao entrar na faixa)
  function manobra(c, E, h, X, fim, hFim) {
    const dist = Math.hypot(X[0] - E[0], X[1] - E[1]), a = Math.min(.6, dist * .5);
    const P1 = [E[0] + h[0] * a, E[1] + h[1] * a], P2 = [X[0] - hFim[0] * a, X[1] - hFim[1] * a];
    const len = (dist + a * 2 + Math.hypot(P2[0] - P1[0], P2[1] - P1[1])) / 2 || .1; // aproximação do comprimento da curva
    c.manobra = { P: [E, P1, P2, X], u: 0, len, fim };
  }
  function moverManobra(c, dt) {
    const m = c.manobra, [A, B, C, D] = m.P;
    m.u = Math.min(1, m.u + (reduzido ? 0 : c.v * dt / m.len));
    const u = m.u, a = 1 - u;
    const pt = k => a * a * a * A[k] + 3 * a * a * u * B[k] + 3 * a * u * u * C[k] + u * u * u * D[k];
    const tg = k => 3 * a * a * (B[k] - A[k]) + 6 * a * u * (C[k] - B[k]) + 3 * u * u * (D[k] - C[k]);
    c.obj.position.set(pt(0), .013, pt(1));
    if (Math.hypot(tg(0), tg(1)) > 1e-6) c.obj.rotation.y = Math.atan2(-tg(1), tg(0));
    if (m.u >= 1) { const f = m.fim; delete c.manobra; f(); }
  }
  // rua local → avenida: para no PARE, espera um espaço e entra virando à direita, na faixa da direita
  function entrarNaAvenida(c, A, dt) {
    const eixo = caminhoAvenida('h').includes(A) ? 'h' : 'v', tr = trajetoAvenida(eixo), sA = tr.tileS[A];
    const h = DIRV[c.sai];
    if (!c.vira) c.vira = Math.random() < .5 ? 'esquerda' : 'direita';
    let esq = c.vira === 'esquerda', novo = esq ? [h[1], -h[0]] : [-h[1], h[0]]; // direção depois da conversão
    let sentidoDe = (() => { const [, , tx, tz] = pontoNoTrajeto(tr, sA); return novo[0] * tx + novo[1] * tz > 0 ? 1 : -1; })();
    let pDest = null;
    if (curvasDaAvenida().has(A)) { // na curva: sai por um dos dois lados da avenida, entrando no trecho reto seguinte
      const op = ligacoesAvenida(A); if (!op.includes(c.ladoCurva)) c.ladoCurva = op[Math.floor(Math.random() * op.length)];
      const D = DIRV[c.ladoCurva], [ax, az] = centroLote(A), borda = [ax + D[0] * .5, az + D[1] * .5];
      const perto = u => { const [x, z] = pontoNoTrajeto(tr, sA + u); return Math.hypot(x - borda[0], z - borda[1]); };
      sentidoDe = perto(.4) < perto(-.4) ? 1 : -1;
      esq = !(D[0] === -h[1] && D[1] === h[0]); // à direita de quem sai da rua local é conversão à direita
      pDest = sA + sentidoDe * .75;
    }
    c.pare = (c.pare || 0) + dt;
    if (c.pare < .9) return; // parada obrigatória
    if (pedestreEm(c.obj.position.x + h[0] * .27, c.obj.position.z + h[1] * .27, .3)) return; // alguém passando na calçada: espera
    // à direita basta o sentido em que vai entrar estar livre; à esquerda cruza a avenida: os dois sentidos precisam estar livres
    const frota = carros.concat(carrosLocais.filter(o => o.av).map(o => o.av));
    if (frota.some(o => o.horizontal === (eixo === 'h') && (esq || o.sentido === sentidoDe) && Math.abs(o.p - sA) < (esq ? 1.5 : 1.2))) { if (c.pare > 8) sumir(c); return; }
    const lat = FAIXAS_AV[esq ? 0 : 1];
    if (pDest === null) pDest = sA + sentidoDe * (esq ? .55 : .4);
    const [px, pz, tx, tz] = pontoNoTrajeto(tr, pDest);
    const X = [px - tz * sentidoDe * lat, pz + tx * sentidoDe * lat];
    c.reservaAv = { horizontal: eixo === 'h', sentido: sentidoDe, p: pDest, comp: COMPRIMENTO[c.tipo] || .3, lat: MICRO.includes(c.tipo) ? LAT_MICRO : lat };
    manobra(c, [c.obj.position.x, c.obj.position.z], h, X, () => {
      const micro = MICRO.includes(c.tipo); delete c.reservaAv;
      // chega na faixa onde a manobra terminou; bicicleta e patinete vão depois para o bordo, aos poucos
      c.av = { tipo: c.tipo || 'carro', obj: c.obj, horizontal: eixo === 'h', sentido: sentidoDe, p: pDest, comp: COMPRIMENTO[c.tipo] || .3, v: micro ? c.v + .05 : c.tipo === 'moto' ? 1.2 : .8 + Math.random() * .3,
        faixa: esq ? 0 : (Math.random() < .5 ? 1 : 0), lat, dono: c, desde: 0 };
      c.tile = -2; c.pare = 0; c.vira = null; c.ladoCurva = null;
    }, [tx * sentidoDe, tz * sentidoDe]);
  }
  // avenida → rua local, virando à direita
  function sairDaAvenida(k, j) {
    const c = k.dono, L = vizinhoNa(j.i, j.d), ent = (j.d + 2) % 4, h = DIRV[j.d];
    const [cx, cz] = centroLote(L), X = [cx - h[0] * .35 - h[1] * FAIXA_LOCAL, cz - h[1] * .35 + h[0] * FAIXA_LOCAL];
    const [, , tx, tz] = pontoNoTrajeto(trajetoAvenida(k.horizontal ? 'h' : 'v'), k.p);
    c.av = null;
    manobra(c, [c.obj.position.x, c.obj.position.z], [tx * k.sentido, tz * k.sentido], X, () => { entrarNoLote(c, L, ent); c.s = Math.min(.15, c.tr.len); }, h);
  }


  /* ── Estacionamento e sinalização sobre as ruas ── */
  const cacheSinal = {};
  function texSinal(tipo) {
    if (cacheSinal[tipo]) return cacheSinal[tipo];
    const cadeirante = (ctx, cor, W) => {
      ctx.fillStyle = cor; ctx.strokeStyle = cor; ctx.lineWidth = W * .07; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.arc(W * .44, W * .2, W * .07, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.moveTo(W * .42, W * .32); ctx.lineTo(W * .42, W * .55); ctx.lineTo(W * .62, W * .55); ctx.lineTo(W * .72, W * .76); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(W * .42, W * .42); ctx.lineTo(W * .58, W * .42); ctx.stroke();
      ctx.beginPath(); ctx.arc(W * .44, W * .66, W * .17, .35 * Math.PI, 1.85 * Math.PI); ctx.stroke();
    };
    const circulo = (ctx, W, fundo, aro) => {
      ctx.fillStyle = fundo; ctx.beginPath(); ctx.arc(W / 2, W / 2, W * .47, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = aro; ctx.lineWidth = W * .09; ctx.beginPath(); ctx.arc(W / 2, W / 2, W * .42, 0, Math.PI * 2); ctx.stroke();
    };
    const texto = (ctx, W, t, cor, tam, y = .5) => { ctx.fillStyle = cor; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.font = `900 ${W * tam}px Nunito, "Segoe UI", sans-serif`; ctx.fillText(t, W / 2, W * y); };
    return (cacheSinal[tipo] = canvasTex(256, 256, (ctx, W) => {
      if (tipo === 'r6a' || tipo === 'r6b') { // proibido estacionar / estacionamento regulamentado
        circulo(ctx, W, '#FFFFFF', '#D32F2F'); texto(ctx, W, 'E', '#111111', .5, .53);
        if (tipo === 'r6a') { ctx.strokeStyle = '#D32F2F'; ctx.lineWidth = W * .09; ctx.beginPath(); ctx.moveTo(W * .2, W * .2); ctx.lineTo(W * .8, W * .8); ctx.stroke(); }
      } else if (tipo === 'r6c') { // proibido parar e estacionar
        circulo(ctx, W, '#1565C0', '#D32F2F');
        ctx.strokeStyle = '#D32F2F'; ctx.lineWidth = W * .09;
        ctx.beginPath(); ctx.moveTo(W * .22, W * .22); ctx.lineTo(W * .78, W * .78); ctx.moveTo(W * .78, W * .22); ctx.lineTo(W * .22, W * .78); ctx.stroke();
      } else if (tipo === 'vel60' || tipo === 'vel30') {
        circulo(ctx, W, '#FFFFFF', '#D32F2F'); texto(ctx, W, tipo.slice(3), '#111111', .36, .5); texto(ctx, W, 'km/h', '#111111', .1, .72);
      } else if (tipo === 'pcd' || tipo === 'pedestre') {
        ctx.fillStyle = '#1565C0'; ctx.fillRect(0, 0, W, W); ctx.strokeStyle = '#FFFFFF'; ctx.lineWidth = 8; ctx.strokeRect(10, 10, W - 20, W - 20);
        if (tipo === 'pcd') cadeirante(ctx, '#FFFFFF', W);
        else { // pedestre na faixa
          ctx.fillStyle = '#FFFFFF'; ctx.beginPath(); ctx.moveTo(W * .5, W * .12); ctx.lineTo(W * .9, W * .85); ctx.lineTo(W * .1, W * .85); ctx.closePath(); ctx.fill();
          ctx.fillStyle = '#111111'; ctx.beginPath(); ctx.arc(W * .5, W * .36, W * .05, 0, Math.PI * 2); ctx.fill();
          ctx.strokeStyle = '#111111'; ctx.lineWidth = W * .05; ctx.lineCap = 'round';
          ctx.beginPath(); ctx.moveTo(W * .5, W * .43); ctx.lineTo(W * .48, W * .6); ctx.lineTo(W * .4, W * .75); ctx.moveTo(W * .48, W * .6); ctx.lineTo(W * .58, W * .75); ctx.moveTo(W * .4, W * .5); ctx.lineTo(W * .6, W * .52); ctx.stroke();
          for (let k = 0; k < 4; k++) { ctx.fillStyle = '#111111'; ctx.fillRect(W * (.3 + k * .11), W * .78, W * .07, W * .04); }
        }
      } else if (tipo === 'zona' || tipo === 'idoso') {
        ctx.fillStyle = '#1565C0'; ctx.fillRect(0, 0, W, W); ctx.strokeStyle = '#FFFFFF'; ctx.lineWidth = 8; ctx.strokeRect(10, 10, W - 20, W - 20);
        if (tipo === 'zona') { texto(ctx, W, 'E', '#FFFFFF', .42, .38); texto(ctx, W, 'ZONA AZUL', '#FFFFFF', .13, .76); }
        else { texto(ctx, W, '60+', '#FFFFFF', .34, .4); texto(ctx, W, 'IDOSO', '#FFFFFF', .15, .76); }
      } else if (tipo === 'pare') { // R-1: parada obrigatória
        ctx.fillStyle = '#D32F2F'; ctx.beginPath();
        for (let k = 0; k < 8; k++) { const a = Math.PI / 8 + k * Math.PI / 4; ctx.lineTo(W / 2 + Math.cos(a) * W * .47, W / 2 + Math.sin(a) * W * .47); }
        ctx.closePath(); ctx.fill(); ctx.strokeStyle = '#FFFFFF'; ctx.lineWidth = W * .03; ctx.stroke();
        texto(ctx, W, 'PARE', '#FFFFFF', .26);
      } else if (tipo === 'lombada') { // A-18: saliência ou lombada
        ctx.save(); ctx.translate(W / 2, W / 2); ctx.rotate(Math.PI / 4);
        ctx.fillStyle = '#111111'; ctx.fillRect(-W * .34, -W * .34, W * .68, W * .68); ctx.fillStyle = '#F9C80E'; ctx.fillRect(-W * .31, -W * .31, W * .62, W * .62);
        ctx.restore(); ctx.fillStyle = '#111111'; ctx.fillRect(W * .25, W * .6, W * .5, W * .05);
        ctx.beginPath(); ctx.ellipse(W / 2, W * .6, W * .14, W * .1, 0, Math.PI, 0); ctx.fill();
      } else if (tipo === 'listras') { // pintura amarela e preta da lombada
        ctx.fillStyle = '#F9C80E'; ctx.fillRect(0, 0, W, W); ctx.fillStyle = '#212121';
        for (let x = -W; x < W * 2; x += W / 4) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x + W / 8, 0); ctx.lineTo(x + W / 8 + W, W); ctx.lineTo(x + W, W); ctx.fill(); }
      } else if (tipo === 'busFaixa') {
        ctx.fillStyle = '#1565C0'; ctx.fillRect(0, 0, W, W); ctx.strokeStyle = '#FFFFFF'; ctx.lineWidth = 8; ctx.strokeRect(10, 10, W - 20, W - 20);
        texto(ctx, W, '🚌', '#FFFFFF', .36, .4); texto(ctx, W, 'EXCLUSIVO', '#FFFFFF', .13, .78);
      } else if (tipo === 'chaoOnibus') { ctx.clearRect(0, 0, W, W); texto(ctx, W, 'ÔNIBUS', 'rgba(250,250,250,.95)', .2); }
      else if (tipo === 'chaoPcd') { ctx.clearRect(0, 0, W, W); cadeirante(ctx, 'rgba(250,250,250,.95)', W); }
      else if (tipo === 'chaoIdoso') { ctx.clearRect(0, 0, W, W); texto(ctx, W, 'IDOSO', 'rgba(250,250,250,.95)', .22); }
    }));
  }
  // rot: giro da placa; a face (desenhada em +z) fica voltada para (sin rot, cos rot)
  function placaSinal(g, tipo, x, z, rot = 0) {
    const p = new THREE.Group(); p.position.set(x, 0, z); p.rotation.y = rot; g.add(p);
    p.add(cilindro(.009, .009, .4, '#455A64', 0, 0, 0, 6));
    const cinza = mat('#90A4AE'), face = new THREE.MeshStandardMaterial({ map: texSinal(tipo), transparent: ['r6a', 'r6b', 'r6c', 'vel60', 'vel30', 'pare', 'lombada'].includes(tipo), roughness: .6 });
    p.add(caixa(.13, .13, .008, [cinza, cinza, cinza, cinza, face, cinza], 0, .33, .01));
  }
  function eixoRua(g, i) {
    const grp = new THREE.Group(), con = conexoesDe(i) || [1, 3];
    if (con.includes(0) || con.includes(2)) grp.rotation.y = Math.PI / 2;
    g.add(grp); return grp; // dentro do grupo, a rua corre ao longo de x
  }
  // baias na beira da rua (sobre a calçada), com carros estacionados que mudam a cada mês
  function baias(grp, i, lados, especial) {
    lados.forEach(lado => {
      grp.add(caixa(.84, .004, .12, matAsfalto(), 0, 0, lado * .445));
      [-.42, 0, .42].forEach(x => grp.add(caixa(.012, .006, .11, '#F5F5F5', x, 0, lado * .445)));
      [-.21, .21].forEach((x, k) => {
        const reservada = especial && lado === 1 && k === 0;
        if (reservada) {
          grp.add(caixa(.4, .005, .1, '#1E63B5', x, 0, lado * .445));
          const m = new THREE.Mesh(new THREE.PlaneGeometry(.1, .1), new THREE.MeshStandardMaterial({ map: texSinal(especial === 'pcd' ? 'chaoPcd' : 'chaoIdoso'), transparent: true, depthWrite: false }));
          m.rotation.x = -Math.PI / 2; m.position.set(x, .008, lado * .445); grp.add(m);
        }
        const h = (Math.abs(i) * 7 + k * 13 + (lado + 1) * 5 + (s.mes || 1) * 3) % 10;
        if (h < (reservada ? 3 : 6)) {
          const c = criarVeiculo('carro', CORES_CARRO[h % CORES_CARRO.length]);
          c.scale.setScalar(.85); c.position.set(x, 0, lado * .44); c.rotation.y = lado > 0 ? 0 : Math.PI; grp.add(c);
        }
      });
    });
  }
  // travessia na faixa de pedestres: de tempos em tempos alguém atravessa (0 a 1), senão −1
  function travessia(i, t) {
    const f = (t + (Math.abs(i) * 1.37) % 10) % 10;
    return f < 3.2 ? f / 3.2 : -1;
  }
  // a faixa fica reservada um pouco antes de a pessoa pisar nela: quem vem chegando já para
  function faixaReservada(i, t) {
    const f = (t + (Math.abs(i) * 1.37) % 10) % 10;
    return f < 3.4 || f > 8.8;
  }
  const linhaAmarela = grp => [-.38, .38].forEach(z => grp.add(caixa(.98, .005, .03, '#F2C200', 0, 0, z)));
  Object.assign(MODELOS, {
    faixaOnibus(g, n, i) {
      const grp = eixoRua(g, i);
      [1, -1].forEach(lado => {
        grp.add(caixa(1, .004, .17, '#A93226', 0, 0, lado * .29));
        const m = new THREE.Mesh(new THREE.PlaneGeometry(.18, .18), new THREE.MeshStandardMaterial({ map: texSinal('chaoOnibus'), transparent: true, depthWrite: false }));
        m.rotation.set(-Math.PI / 2, 0, lado > 0 ? -Math.PI / 2 : Math.PI / 2); m.position.set(0, .007, lado * .29); grp.add(m);
      });
      placaSinal(g, 'busFaixa', .47, .47); g.userData.altura = .5;
    },
    zonaAzul(g, n, i) { baias(eixoRua(g, i), i, [1, -1]); placaSinal(g, 'zona', .47, .47); g.userData.altura = .5; },
    vagaPcd(g, n, i) { baias(eixoRua(g, i), i, [1], 'pcd'); placaSinal(g, 'pcd', .47, .47); g.userData.altura = .5; },
    vagaIdoso(g, n, i) { baias(eixoRua(g, i), i, [1], 'idoso'); placaSinal(g, 'idoso', .47, .47); g.userData.altura = .5; },
    proibidoEstacionar(g, n, i) { linhaAmarela(eixoRua(g, i)); placaSinal(g, 'r6a', .47, .47); g.userData.altura = .5; },
    proibidoParar(g, n, i) { linhaAmarela(eixoRua(g, i)); placaSinal(g, 'r6c', .47, .47); g.userData.altura = .5; },
    faixaPedestre(g, n, i) {
      const grp = eixoRua(g, i);
      for (let z = -.33; z <= .34; z += .11) grp.add(caixa(.24, .005, .06, '#F5F5F5', 0, 0, z));
      placaSinal(g, 'pedestre', .47, .47);
      const p = criarPessoa(Math.abs(i) * 3 + 1, false); p.visible = false; grp.add(p);
      g.userData.tick = t => {
        const u = travessia(i, t);
        p.visible = u >= 0;
        if (u < 0) return;
        const ida = Math.floor((t + (Math.abs(i) * 1.37) % 10) / 10) % 2 ? 1 : -1;
        p.position.set(-.05, 0, ida * (-.47 + .94 * u)); p.rotation.y = ida > 0 ? 0 : Math.PI;
        animarPasso(p, t * 9, true);
      };
      g.userData.altura = .5;
    },
    radar(g, n, i) {
      g.add(cilindro(.014, .016, .55, '#455A64', .47, 0, .47, 8));
      g.add(caixa(.22, .016, .016, '#455A64', .37, .5, .47));
      g.add(caixa(.07, .05, .05, '#37474F', .27, .44, .47)); g.add(cilindro(.014, .014, .012, '#1C2836', .27, .455, .5, 10).rotateX(Math.PI / 2));
      placaSinal(g, i >= 0 && s.mapa[i] && s.mapa[i].tipo === 'rua' ? 'vel60' : 'vel30', -.47, .47);
      g.userData.altura = .6;
    },
  });

  /* ── Acessibilidade sobre as ruas: ciclofaixa, rampas, piso tátil e semáforo sonoro ── */
  function criarBicicleta(n) {
    const g = new THREE.Group(), quadro = mat(['#1565C0', '#C62828', '#2E7D32', '#F9A825'][n % 4], { metalness: .4, roughness: .4 });
    const rodas = [-.045, .045].map(x => { const r = malha(new THREE.TorusGeometry(.028, .004, 6, 18), mat('#212121'), x, .032, 0); r.castShadow = false; g.add(r); return r; });
    g.add(caixa(.09, .006, .006, quadro, 0, .045, 0)); g.add(caixa(.006, .03, .006, quadro, -.015, .045, 0));
    g.add(caixa(.02, .005, .012, '#212121', -.018, .078, 0)); g.add(caixa(.006, .006, .04, '#9E9E9E', .04, .08, 0));
    const ciclista = criarPessoa(n * 3 + 2, false); ciclista.scale.setScalar(.75); ciclista.position.set(-.012, .012, 0); ciclista.rotation.y = Math.PI / 2;
    ciclista.userData.br1.rotation.x = ciclista.userData.br2.rotation.x = -1.1; g.add(ciclista);
    g.userData = { rodas, ciclista };
    return g;
  }
  function criarBicicletaParada(n) {
    const g = new THREE.Group(), quadro = mat(['#00897B', '#43A047'][n % 2], { metalness: .4, roughness: .4 });
    [-.045, .045].forEach(x => { const r = malha(new THREE.TorusGeometry(.028, .004, 6, 18), mat('#212121'), x, .032, 0); r.castShadow = false; g.add(r); });
    g.add(caixa(.09, .006, .006, quadro, 0, .045, 0)); g.add(caixa(.006, .03, .006, quadro, -.015, .045, 0)); g.add(caixa(.02, .005, .012, '#212121', -.018, .078, 0));
    g.add(caixa(.03, .02, .03, '#00897B', .05, .06, 0)); // cestinha
    return g;
  }
  function criarCadeirante(n) {
    const g = new THREE.Group(), cadeira = mat('#37474F', { metalness: .4, roughness: .45 });
    g.add(caixa(.05, .008, .05, cadeira, 0, .05, 0)); g.add(caixa(.05, .05, .006, cadeira, 0, .055, -.025));
    const rodas = [-.031, .031].map(x => {
      const w = new THREE.Group(); w.position.set(x, .033, -.004); w.rotation.y = Math.PI / 2;
      const t = malha(new THREE.TorusGeometry(.03, .0045, 6, 18), mat('#212121')); t.castShadow = false; w.add(t);
      w.add(caixa(.055, .003, .003, '#B0BEC5', 0, -.0015, 0)); g.add(w); return w;
    });
    [-.02, .02].forEach(x => g.add(cilindro(.008, .008, .006, '#212121', x, .002, .025, 8)));
    const camisa = mat(CAMISAS[n % CAMISAS.length]), pele = mat(PELES[n % PELES.length]);
    const corpo = malha(new THREE.CapsuleGeometry(.022, .03, 3, 10), camisa, 0, .09, -.006); corpo.castShadow = false; g.add(corpo);
    const coxas = caixa(.04, .014, .04, '#37474F', 0, .056, .014); g.add(coxas); g.add(caixa(.036, .035, .012, '#37474F', 0, .022, .034));
    const cabeca = malha(new THREE.SphereGeometry(.02, 14, 10), pele, 0, .142, -.006); cabeca.castShadow = false; g.add(cabeca);
    g.add(malha(new THREE.SphereGeometry(.0215, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2.1), mat(CABELOS[n % CABELOS.length]), 0, .146, -.008));
    const alvo = new THREE.Mesh(new THREE.BoxGeometry(.14, .22, .14), new THREE.MeshBasicMaterial({ visible: false }));
    alvo.position.y = .09; alvo.userData.alvoPessoa = true; g.add(alvo);
    g.userData = { rodas, cadeirante: true };
    return g;
  }
  let matTatil = null;
  function pisoTatilMat() {
    if (matTatil) return matTatil;
    const t = canvasTex(64, 64, (ctx, W) => {
      ctx.fillStyle = '#F2C200'; ctx.fillRect(0, 0, W, W);
      ctx.fillStyle = '#C79A00'; for (let y = 6; y < W; y += 16) ctx.fillRect(0, y, W, 5); // relevo direcional, em linhas
    });
    t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(8, 1);
    return (matTatil = new THREE.MeshStandardMaterial({ map: t, roughness: .7 }));
  }
  Object.assign(MODELOS, {
    ciclovia(g, n, i) {
      const grp = eixoRua(g, i), bikes = [];
      [1, -1].forEach((lado, k) => {
        grp.add(caixa(1, .004, .07, '#C0392B', 0, 0, lado * .335));
        grp.add(caixa(1, .005, .008, '#F5F5F5', 0, 0, lado * .296));
        for (let x = -.4; x < .5; x += .4) grp.add(caixa(.06, .005, .02, '#F5F5F5', x, 0, lado * .335)); // símbolo da faixa
        const b = k === 1 && i >= 0 && conta(s, 'micromobilidade') ? criarPatinete(true, Math.abs(i)) : criarBicicleta(Math.abs(i) + k);
        b.rotation.y = lado > 0 ? 0 : Math.PI; b.position.z = lado * .335; grp.add(b);
        bikes.push({ b, lado, fase: (Math.abs(i) * .37 + k * .5) % 1 });
      });
      g.userData.tick = t => bikes.forEach(({ b, lado, fase }) => {
        const u = (t * .22 + fase) % 1;
        b.position.x = lado * (-.5 + u); b.visible = u > .04 && u < .96;
        if (b.userData.rodas) b.userData.rodas.forEach(r => { r.rotation.z = -t * 9; });
        if (b.userData.ciclista) animarPasso(b.userData.ciclista, t * 10, true);
      });
      g.userData.altura = .3;
    },
    rampa(g, n, i) {
      const con = conexoesDe(i) || [0, 1, 2, 3], cinza = mat('#B0BEC5'), alerta = mat('#F2C200');
      // o poste do semáforo fica na quina de fora (±.55, ±.55), fora do caminho da rampa
      // a rampa fica na calçada da rua que chega ao cruzamento (fora do asfalto), na ponta da faixa de travessia;
      // o aviso tátil amarelo fica na borda, voltado para a faixa
      const esquina = (x, z) => {
        if (con.includes(x > 0 ? 1 : 3)) { // rua a leste/oeste: calçada do lado z
          g.add(caixa(.12, .008, .09, cinza, x * .57, .006, z * .445)); g.add(caixa(.025, .01, .09, alerta, x * .52, .006, z * .445));
        }
        if (con.includes(z > 0 ? 2 : 0)) { // rua a norte/sul: calçada do lado x
          g.add(caixa(.09, .008, .12, cinza, x * .445, .006, z * .57)); g.add(caixa(.09, .01, .025, alerta, x * .445, .006, z * .52));
        }
      };
      const curva = con.length === 2 && (con[0] + 2) % 4 !== con[1];
      // avenida onde chega rua local: a calçada da avenida continua e só se abre na boca da rua;
      // as rampas ficam dos dois lados da boca, encostadas no asfalto dela (quem anda na calçada atravessa a rua local)
      const avs = i >= 0 ? lotesAvenida() : null;
      const bocas = avs && avs.has(i) ? con.filter(d => { const j = vizinhoNa(i, d); return j >= 0 && !avs.has(j); }) : [];
      if (bocas.length) {
        bocas.forEach(d => { const [dx, dz] = DIRV[d]; [1, -1].forEach(l => {
          if (dx) { g.add(caixa(.1, .008, .08, cinza, dx * .445, .006, l * .45)); g.add(caixa(.1, .01, .022, alerta, dx * .445, .006, l * .401)); }
          else { g.add(caixa(.08, .008, .1, cinza, l * .45, .006, dz * .445)); g.add(caixa(.022, .01, .1, alerta, l * .401, .006, dz * .445)); }
        }); });
      } else if (con.length >= 3) [[1, 1], [1, -1], [-1, 1], [-1, -1]].forEach(([x, z]) => esquina(x, z));
      else if (curva) esquina(con.includes(1) ? 1 : -1, con.includes(2) ? 1 : -1); // na esquina de dentro da curva
      else {
        // com faixa de pedestres no trecho, a rampa fica na ponta da faixa; senão, longe do poste de luz (meio do lote)
        const grp = eixoRua(g, i), via = i >= 0 && s.mapa[i] && s.mapa[i].via, x0 = ['faixaPedestre', 'semaforoPedestre'].includes(via) ? 0 : .24;
        [1, -1].forEach(lado => { grp.add(caixa(.22, .008, .1, cinza, x0, 0, lado * .445)); grp.add(caixa(.22, .01, .025, alerta, x0, 0, lado * .405)); });
      }
      g.userData.altura = .2;
    },
    pisoTatil(g, n, i) {
      const grp = eixoRua(g, i);
      [1, -1].forEach(lado => grp.add(caixa(1, .005, .03, pisoTatilMat(), 0, 0, lado * .458)));
      g.userData.altura = .2;
    },
    semaforoSonoro(g, n, i) {
      const ondas = [];
      // botoeiras presas aos postes: no cruzamento, nas quinas de fora; no semáforo de pedestres, nos postes dele
      const ped = i >= 0 && s.mapa[i] && s.mapa[i].via === 'semaforoPedestre', alvo = ped ? eixoRua(g, i) : g;
      const pos = ped ? [[-.34, .46], [.34, -.46]] : [[.55, .55], [-.55, -.55], [.55, -.55], [-.55, .55]];
      pos.forEach(([x, z], k) => {
        const g = alvo;
        g.add(caixa(.03, .05, .025, '#212121', x, .24, z));
        g.add(caixa(.016, .016, .003, mat('#E53935', { emissive: '#B71C1C', emissiveIntensity: .8 }), x, .265, z + .013));
        g.add(caixa(.016, .016, .003, mat('#43A047', { emissive: '#1B5E20', emissiveIntensity: .8 }), x, .245, z + .013));
        g.add(caixa(.03, .04, .02, '#F2C200', x, .14, z)); g.add(cilindro(.007, .007, .003, '#212121', x, .165, z + .011, 10).rotateX(Math.PI / 2));
        if (k < 2) {
          const o = new THREE.Mesh(new THREE.TorusGeometry(.03, .003, 6, 20), new THREE.MeshBasicMaterial({ color: '#43A047', transparent: true, depthWrite: false }));
          o.position.set(x, .26, z); g.add(o); ondas.push(o);
        }
      });
      g.userData.tick = t => ondas.forEach((o, k) => { const f = (t * 1.2 + k * .5) % 1; o.scale.setScalar(1 + f * 2.5); o.material.opacity = .7 * (1 - f); });
      g.userData.altura = .5;
    },
  });

  /* ── Semáforo de pedestres e lombada ── */
  // ciclo de 15 s (defasado por lote): carros no verde, amarelo, depois vermelho enquanto os pedestres atravessam
  function faseSemPed(i, t) {
    const f = (t + (Math.abs(i) * 2.3) % 15) % 15;
    return {
      carros: f < 9 ? 'verde' : f < 11 ? 'amarelo' : 'vermelho',
      ped: f >= 11 && f < 14 ? 'verde' : f >= 14 ? 'piscando' : 'vermelho',
      u: f >= 11 && f < 14 ? (f - 11) / 3 : -1, ida: Math.floor((t + (Math.abs(i) * 2.3) % 15) / 15) % 2 ? 1 : -1,
    };
  }
  Object.assign(MODELOS, {
    semaforoPedestre(g, n, i) {
      const grp = eixoRua(g, i);
      for (let z = -.33; z <= .34; z += .11) grp.add(caixa(.24, .005, .06, '#F5F5F5', 0, 0, z));
      [-.25, .25].forEach(x => grp.add(caixa(.03, .005, .36, '#F5F5F5', x, 0, x < 0 ? .19 : -.19))); // linhas de retenção
      const luz = cor => new THREE.MeshStandardMaterial({ color: cor, emissive: cor, emissiveIntensity: .05 });
      const carro = { verde: luz('#2ECC71'), amarelo: luz('#F1C40F'), vermelho: luz('#E74C3C') }, ped = { verde: luz('#2ECC71'), vermelho: luz('#E74C3C') };
      [[-.34, .46, -1], [.34, -.46, 1]].forEach(([x, z, frente]) => { // um poste em cada calçada, ao lado da faixa (a rampa fica na ponta dela)
        grp.add(cilindro(.011, .013, .5, '#37474F', x, 0, z, 6));
        const cab = new THREE.Group(); cab.position.set(x, .44, z);
        cab.add(caixa(.035, .12, .045, '#212121', 0, -.06, 0));
        ['vermelho', 'amarelo', 'verde'].forEach((c, k) => { const l = malha(new THREE.SphereGeometry(.012, 10, 8), carro[c], frente * .019, .035 - k * .035, 0); l.castShadow = false; cab.add(l); });
        grp.add(cab);
        const pc = new THREE.Group(); pc.position.set(x, .27, z);
        pc.add(caixa(.04, .07, .025, '#212121', 0, -.035, 0));
        [['vermelho', .016], ['verde', -.016]].forEach(([c, y]) => pc.add(caixa(.026, .024, .003, ped[c], 0, y, -Math.sign(z) * .014)));
        grp.add(pc);
        grp.add(caixa(.025, .035, .02, '#F2C200', x + .02, .12, z - Math.sign(z) * .012)); // botoeira
      });
      const p = criarPessoa(Math.abs(i) * 5 + 2, false); p.visible = false; grp.add(p);
      g.userData.tick = t => {
        const f = faseSemPed(i, t), pisca = f.ped === 'piscando' && Math.floor(t * 4) % 2;
        Object.entries(carro).forEach(([c, m]) => { m.emissiveIntensity = f.carros === c ? 2.2 : .05; });
        ped.verde.emissiveIntensity = f.ped === 'verde' ? 2.2 : .05;
        ped.vermelho.emissiveIntensity = f.ped === 'vermelho' || pisca ? 2.2 : .05;
        p.visible = f.u >= 0;
        if (f.u >= 0) { p.position.set(.05, 0, f.ida * (-.47 + .94 * f.u)); p.rotation.y = f.ida > 0 ? 0 : Math.PI; animarPasso(p, t * 9, true); }
      };
      g.userData.altura = .55;
    },
    lombada(g, n, i) {
      const grp = eixoRua(g, i);
      const lomb = malha(new THREE.CylinderGeometry(.06, .06, .76, 16, 1, false, 0, Math.PI), new THREE.MeshStandardMaterial({ map: texSinal('listras'), roughness: .8 }), 0, 0, 0);
      lomb.rotation.set(Math.PI / 2, Math.PI / 2, 0); lomb.scale.set(1, 1, .3); lomb.castShadow = false; grp.add(lomb);
      placaSinal(g, 'lombada', .47, .47);
      g.userData.altura = .5;
    },
  });

  /* ── Ocorrências no mapa: incêndio e acidente, com socorro a caminho ─────── */
  const cenasOcorrencia = {};
  function criarOcorrencia(o) {
    const g = new THREE.Group(), [x, z] = centroLote(o.tile), ticks = [];
    g.position.set(x, 0, z);
    if (o.tipo === 'incendio') {
      const alt = (predios[o.tile] && predios[o.tile].userData.altura) || .8, chamas = [], fumaca = [];
      for (let k = 0; k < 7; k++) {
        const m = malha(new THREE.ConeGeometry(.07, .22, 8), new THREE.MeshBasicMaterial({ color: k % 2 ? '#FF7A00' : '#FFC400', transparent: true, opacity: .9 }), 0, 0, 0);
        m.castShadow = false; m.userData = { x: (Math.random() - .5) * .5, z: (Math.random() - .5) * .5, f: Math.random() * 6 }; chamas.push(m); g.add(m);
      }
      for (let k = 0; k < 6; k++) { const b = malha(new THREE.SphereGeometry(.1, 8, 6), new THREE.MeshStandardMaterial({ color: '#4A4A4A', transparent: true, opacity: .6, roughness: 1 })); b.castShadow = false; fumaca.push(b); g.add(b); }
      const luz = new THREE.PointLight('#FF8A00', 1.2, 2.5); luz.position.y = alt; g.add(luz);
      ticks.push(t => {
        chamas.forEach(m => { const u = m.userData; m.position.set(u.x, alt * .6 + Math.abs(Math.sin(t * 7 + u.f)) * .08, u.z); m.scale.set(1, .7 + Math.abs(Math.sin(t * 9 + u.f)) * .6, 1); });
        fumaca.forEach((b, k) => { const f = (t * .25 + k / fumaca.length) % 1; b.position.set(Math.sin(k) * .1 + f * .3, alt + f * 1.4, Math.cos(k) * .1); b.scale.setScalar(.7 + f * 2); b.material.opacity = .55 * (1 - f); });
        luz.intensity = 1 + Math.sin(t * 13) * .3;
      });
    } else {
      const c1 = criarVeiculo('carro', '#E53935'), c2 = criarVeiculo('carro', '#1E88E5');
      c1.position.set(-.08, 0, .1); c1.rotation.y = .5; c2.position.set(.1, 0, -.02); c2.rotation.set(0, -1.1, .06);
      g.add(c1, c2);
      const tri = malha(new THREE.ConeGeometry(.035, .05, 3), mat('#E53935', { emissive: '#B71C1C', emissiveIntensity: .6 }), -.38, .025, .1); g.add(tri); // triângulo de sinalização (CTB, art. 46)
      const vidros = []; for (let k = 0; k < 6; k++) { const v = caixa(.015, .003, .015, '#CFE9F7', (Math.random() - .5) * .3, .002, (Math.random() - .5) * .2); vidros.push(v); g.add(v); }
    }
    // socorro: o veículo de emergência estaciona ao lado com a sirene ligada
    const socorro = o.tipo === 'incendio' ? (conta(s, 'bombeiros') ? 'bombeiro' : null) : (conta(s, 'saude') ? 'ambulancia' : conta(s, 'delegacia') ? 'policia' : null);
    if (socorro) {
      const v = criarVeiculo(socorro); v.position.set(.38, .013, .3); v.rotation.y = Math.PI / 2; g.add(v);
      if (v.userData.sirene) ticks.push(t => { v.userData.sirene.emissiveIntensity = Math.floor(t * 4) % 2 ? 1.8 : .1; });
      if (socorro === 'bombeiro') { // jato de água na direção do fogo
        const jato = []; for (let k = 0; k < 8; k++) { const b = malha(new THREE.SphereGeometry(.015, 6, 4), new THREE.MeshBasicMaterial({ color: '#B3E5FC', transparent: true, opacity: .8 })); b.castShadow = false; jato.push(b); g.add(b); }
        ticks.push(t => jato.forEach((b, k) => { const f = (t * 1.5 + k / jato.length) % 1; b.position.set(.38 - f * .38, .25 + Math.sin(f * Math.PI) * .25, .3 - f * .3); }));
      }
    }
    g.userData.tick = t => ticks.forEach(f => f(t));
    return g;
  }
  function sincronizarOcorrencias() {
    const quer = new Set((s.ocorrencias || []).map(o => o.tile + o.tipo + (o.socorro || '')));
    Object.keys(cenasOcorrencia).forEach(k => { if (!quer.has(k)) { scene.remove(cenasOcorrencia[k]); delete cenasOcorrencia[k]; } });
    (s.ocorrencias || []).forEach(o => { const k = o.tile + o.tipo + (o.socorro || ''); if (!cenasOcorrencia[k]) { cenasOcorrencia[k] = criarOcorrencia(o); scene.add(cenasOcorrencia[k]); } });
  }

  /* ── Entradas da cidade: placa de boas-vindas ou pórtico (com o Portal da cidade) ── */
  const entradas = [];
  let chaveEntradas = '';
  function texBoasVindas(cima, nome, baixo, fundo = '#1F3A5F', corTexto = '#FFFFFF', W = 1024, H = 256) {
    return canvasTex(W, H, ctx => {
      ctx.fillStyle = fundo; ctx.fillRect(0, 0, W, H);
      ctx.strokeStyle = '#F2B705'; ctx.lineWidth = 10; ctx.strokeRect(12, 12, W - 24, H - 24);
      ctx.fillStyle = corTexto; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.font = `700 ${H * .15}px Nunito, "Segoe UI", sans-serif`; ctx.fillText(cima, W / 2, H * .24);
      let fs = H * .36; ctx.font = `900 ${fs}px Fredoka, Nunito, sans-serif`;
      while (ctx.measureText(nome).width > W * .88 && fs > 20) { fs -= 4; ctx.font = `900 ${fs}px Fredoka, Nunito, sans-serif`; }
      ctx.fillText(nome, W / 2, H * .55);
      ctx.font = `600 ${H * .12}px Nunito, "Segoe UI", sans-serif`; ctx.fillStyle = '#FFE082'; ctx.fillText(baixo, W / 2, H * .82);
    });
  }
  function sincronizarEntradas() {
    const portal = conta(s, 'portal') > 0, pop = Math.round((s.pop || 0) / 10) * 10;
    const chave = [s.nome, pop, portal, s.avenidas].join('|');
    if (chave === chaveEntradas) return;
    chaveEntradas = chave;
    entradas.forEach(g => scene.remove(g)); entradas.length = 0;
    const nome = (s.nome || 'Cidade Legal').toUpperCase();
    const frente = new THREE.MeshStandardMaterial({ map: texBoasVindas('BEM-VINDO(A) A', nome, `${fmt(pop)} habitantes · cidade de todos`), roughness: .5 });
    const verso = new THREE.MeshStandardMaterial({ map: texBoasVindas('OBRIGADO PELA VISITA', nome, 'volte sempre!', '#2E7D32'), roughness: .5 });
    saidasAvenidas().forEach(o => {
      const g = new THREE.Group(), L = [-o.dz, o.dx];
      g.position.set(o.x + o.dx * 2.3, 0, o.z + o.dz * 2.3);
      g.rotation.y = Math.atan2(o.dx, o.dz); // a frente da placa olha para quem chega de fora
      if (!portal) {
        const lado = .78;
        [-.2, .2].forEach(x => g.add(cilindro(.014, .016, .42, '#455A64', lado + x, 0, 0, 6)));
        const placa = new THREE.Mesh(new THREE.BoxGeometry(.62, .18, .02), [mat('#455A64'), mat('#455A64'), mat('#455A64'), mat('#455A64'), frente, verso]);
        placa.position.set(lado, .48, 0); placa.castShadow = true; g.add(placa);
        g.add(caixa(.6, .04, .16, '#6D4C41', lado, 0, .14)); for (let k = 0; k < 5; k++) g.add(caixa(.05, .05, .05, ['#E91E63', '#FDD835', '#FFFFFF'][k % 3], lado - .22 + k * .11, .04, .14));
      } else {
        const pedra = IMG.reboco_cor ? pbr('reboco', 1, 2, { color: '#D7C9B4' }) : mat('#C8BBA8'), larg = .72;
        [-1, 1].forEach(sx => {
          g.add(caixa(.16, .9, .16, pedra, sx * larg, 0, 0));
          g.add(caixa(.2, .06, .2, '#8D6E63', sx * larg, .9, 0));
          const luz = new THREE.MeshStandardMaterial({ color: '#FFF6D0', emissive: '#FFD27A', emissiveIntensity: 0 }); luz.userData = { farol: true };
          materiaisNoturnos.push(luz); g.add(malha(new THREE.SphereGeometry(.05, 10, 8), luz, sx * larg, 1.0, 0));
          g.add(cilindro(.008, .008, .5, '#ECEFF1', sx * (larg + .3), 0, -.1, 6));
          const bandeira = caixa(.003, .12, .18, sx < 0 ? '#2E7D32' : '#1565C0', sx * (larg + .3), .38, -.01); g.add(bandeira);
          g.add(caixa(.34, .06, .22, '#6D4C41', sx * (larg + .1), 0, .26));
          for (let k = 0; k < 4; k++) g.add(caixa(.05, .05, .05, ['#E91E63', '#FDD835', '#FF7043'][k % 3], sx * (larg + .1) - .12 + k * .08, .06, .26));
        });
        const viga = new THREE.Mesh(new THREE.BoxGeometry(1.6, .24, .1), [mat('#5D4037'), mat('#5D4037'), mat('#5D4037'), mat('#5D4037'), frente, verso]);
        viga.position.y = .74; viga.castShadow = true; g.add(viga);
        g.add(caixa(1.7, .05, .14, '#4E342E', 0, .86, 0));
        const brasao = malha(new THREE.CylinderGeometry(.09, .09, .02, 6), mat('#F2B705', { metalness: .5, roughness: .3 }), 0, 1.0, 0); brasao.rotation.x = Math.PI / 2; g.add(brasao);
      }
      scene.add(g); entradas.push(g);
    });
  }

  /* ── Cultura e esporte ── */
  function texQuadra(tipo) {
    return canvasTex(256, 256, (ctx, W) => {
      const fundo = { basquete: '#D2691E', futsal: '#1E88E5', campo: '#3E9A3E' }[tipo];
      ctx.fillStyle = fundo; ctx.fillRect(0, 0, W, W);
      if (tipo === 'campo') for (let k = 0; k < 8; k++) { ctx.fillStyle = k % 2 ? '#3E9A3E' : '#46A846'; ctx.fillRect(k * W / 8, 0, W / 8, W); }
      ctx.strokeStyle = '#FFFFFF'; ctx.lineWidth = 4;
      ctx.strokeRect(12, 20, W - 24, W - 40); ctx.beginPath(); ctx.moveTo(W / 2, 20); ctx.lineTo(W / 2, W - 20); ctx.stroke();
      ctx.beginPath(); ctx.arc(W / 2, W / 2, W * .12, 0, Math.PI * 2); ctx.stroke();
      if (tipo === 'basquete') [12, W - 12].forEach(x => { ctx.beginPath(); ctx.arc(x, W / 2, W * .3, x < W / 2 ? -Math.PI / 2 : Math.PI / 2, x < W / 2 ? Math.PI / 2 : Math.PI * 1.5); ctx.stroke(); });
      else [12, W - 58].forEach(x => ctx.strokeRect(x, W * .3, 46, W * .4));
    });
  }
  // jogadores que correm em volta (ou seguem a bola) dentro de um retângulo
  function jogadores(g, n, w, d, cores, semente, alt = 0) {
    const lista = [];
    for (let k = 0; k < n; k++) {
      const p = criarPessoa(semente + k * 7, false); p.scale.setScalar(.8);
      p.traverse(o => { if (o.isMesh && !o.userData.alvoPessoa && o.material && o.material.color && o.position.y > .07 && o.position.y < .12) o.material = mat(cores[k % 2]); }); // uniforme do time
      g.add(p); lista.push({ p, f: k * 1.7, r: .4 + (k % 3) * .2 });
    }
    const bola = malha(new THREE.SphereGeometry(.018, 10, 8), mat('#FAFAFA')); g.add(bola);
    return t => {
      const bx = Math.sin(t * .7) * w * .35, bz = Math.sin(t * 1.1) * d * .3;
      bola.position.set(bx, alt + .02 + Math.abs(Math.sin(t * 5)) * .03, bz);
      lista.forEach(({ p, f, r }) => {
        const x = bx * r + Math.sin(t * .9 + f) * w * .25, z = bz * r + Math.cos(t * .8 + f) * d * .25;
        const dx = x - p.position.x, dz = z - p.position.z;
        p.position.set(x, alt, z); if (Math.hypot(dx, dz) > 1e-4) p.rotation.y = Math.atan2(dx, dz);
        animarPasso(p, t * 10 + f, true);
      });
    };
  }
  Object.assign(MODELOS, {
    shopping(g) {
      g.add(caixa(.96, .03, .96, IMG.piso_cor ? pbr('piso', 2) : mat('#E6E0D4')));
      g.add(caixa(.86, .42, .6, fachada('#F8BBD0', 5, 2, { parede: 'vidro', vidro: '#B3E5FC' }), 0, .03, -.15));
      g.add(caixa(.9, .05, .64, '#AD1457', 0, .45, -.15));
      g.add(cilindro(.16, .16, .52, mat('#B3E5FC', { transparent: true, opacity: .55, roughness: .1, metalness: .3 }), .28, .03, .12, 20));
      g.add(cupula(.16, '#AD1457', .28, .55, .12));
      g.add(caixa(.5, .006, .3, '#90A4AE', -.18, .03, .3)); for (let k = 0; k < 4; k++) g.add(caixa(.008, .007, .1, '#FAFAFA', -.38 + k * .12, .03, .3));
      [-.32, -.06].forEach((x, k) => { const c = criarVeiculo('carro', CORES_CARRO[k + 2]); c.scale.setScalar(.85); c.rotation.y = Math.PI / 2; c.position.set(x, .03, .3); g.add(c); });
      g.userData.altura = .75;
    },
    teatro(g) {
      calcada(g);
      g.add(caixa(.8, .5, .56, fachada('#F3E5F5', 4, 2), 0, .03, -.12));
      for (let k = 0; k < 5; k++) g.add(cilindro(.03, .03, .42, '#FAFAFA', -.3 + k * .15, .03, .2, 10));
      g.add(caixa(.8, .06, .14, '#E1BEE7', 0, .45, .2));
      const fr = new THREE.Shape(); fr.moveTo(-.42, 0); fr.lineTo(.42, 0); fr.lineTo(0, .16); fr.lineTo(-.42, 0);
      const front = malha(new THREE.ExtrudeGeometry(fr, { depth: .16, bevelEnabled: false }), mat('#6A1B9A'), 0, .51, .13); g.add(front);
      const mask = new THREE.Mesh(new THREE.PlaneGeometry(.14, .1), new THREE.MeshStandardMaterial({ map: texEmoji('🎭', '#6A1B9A') })); mask.position.set(0, .58, .295); g.add(mask);
      g.add(caixa(.24, .14, .015, '#4A148C', 0, .03, .155));
      g.userData.altura = .75;
    },
    museu(g) {
      calcada(g);
      g.add(caixa(.84, .06, .64, '#D7CCC8', 0, .03, -.05)); g.add(caixa(.76, .36, .5, fachada('#EFEBE9', 3, 1), 0, .09, -.08));
      for (let k = 0; k < 4; k++) g.add(cilindro(.025, .028, .34, '#FAFAFA', -.27 + k * .18, .09, .22, 10));
      g.add(caixa(.8, .04, .12, '#EFEBE9', 0, .43, .2));
      g.add(cupula(.17, '#B0BEC5', 0, .45, -.08, { metalness: .4, roughness: .3 }));
      g.add(caixa(.1, .12, .1, '#8D6E63', -.36, .03, .38)); g.add(malha(new THREE.SphereGeometry(.04, 10, 8), mat('#B08D57', { metalness: .6, roughness: .3 }), -.36, .19, .38)); // estátua
      g.userData.altura = .8;
    },
    biblioteca(g) {
      calcada(g);
      g.add(caixa(.78, .38, .5, fachada('#FFF3E0', 4, 1, { parede: 'tijolo' }), 0, .03, -.12));
      g.add(caixa(.82, .04, .54, '#5D4037', 0, .41, -.12));
      g.add(caixa(.3, .22, .02, '#3E2723', 0, .03, .135));
      const livro = (x, c, h) => g.add(caixa(.04, h, .1, c, x, .03, .32));
      ['#C62828', '#1565C0', '#2E7D32', '#F9A825', '#6A1B9A'].forEach((c, k) => livro(-.2 + k * .045, c, .1 + (k % 2) * .03));
      g.add(caixa(.3, .03, .14, IMG.madeira_cor ? pbr('madeira', 1) : mat('#8D6E63'), .22, .1, .3));
      g.userData.altura = .6;
    },
    estadio(g, n) {
      const campo = new THREE.Mesh(new THREE.PlaneGeometry(.66, .46), new THREE.MeshStandardMaterial({ map: texQuadra('campo'), roughness: .9 }));
      campo.rotation.x = -Math.PI / 2; campo.position.y = .035; g.add(campo);
      g.add(caixa(.96, .03, .96, '#9E9E9E'));
      const arq = mat('#ECEFF1');
      [[0, -.4, .9, .12, 0], [0, .4, .9, .12, 0], [-.42, 0, .12, .66, 1], [.42, 0, .12, .66, 1]].forEach(([x, z, w, d], k) => {
        for (let deg = 0; deg < 3; deg++) {
          const ww = k < 2 ? w : w + deg * .02, dd = k < 2 ? d + deg * .02 : d;
          const off = (k < 2 ? Math.sign(z) : Math.sign(x)) * deg * .03;
          g.add(caixa(ww, .06, dd, deg % 2 ? arq : mat(['#2E7D32', '#F9A825', '#1565C0', '#C62828'][k]), x + (k >= 2 ? off : 0), .03 + deg * .06, z + (k < 2 ? off : 0)));
        }
      });
      // torcida colorida
      const torcida = new THREE.InstancedMesh(new THREE.BoxGeometry(.02, .025, .02), new THREE.MeshStandardMaterial({ vertexColors: false }), 80);
      const o = new THREE.Object3D(), cor = new THREE.Color();
      for (let k = 0; k < 80; k++) {
        const lado = k % 4, u = (k / 80) * 2 - 1;
        const pos = [[u * .4, -.42], [u * .4, .42], [-.44, u * .3], [.44, u * .3]][lado];
        o.position.set(pos[0], .22, pos[1]); o.updateMatrix(); torcida.setMatrixAt(k, o.matrix);
        torcida.setColorAt(k, cor.set(['#FFFFFF', '#F9A825', '#2E7D32', '#E53935', '#1565C0'][k % 5]));
      }
      g.add(torcida);
      [[-.44, -.42], [.44, -.42], [-.44, .42], [.44, .42]].forEach(([x, z]) => {
        g.add(cilindro(.012, .014, .7, '#455A64', x, .03, z, 6));
        const refl = new THREE.MeshStandardMaterial({ color: '#FFFFFF', emissive: '#FFF6D0', emissiveIntensity: 0 }); refl.userData = { farol: true }; materiaisNoturnos.push(refl);
        g.add(caixa(.08, .05, .02, refl, x, .72, z));
      });
      [-.3, .3].forEach(x => { g.add(caixa(.01, .05, .1, '#FAFAFA', x, .035, 0)); });
      const jogo = jogadores(g, 8, .6, .4, ['#E53935', '#1E88E5'], n, .035);
      g.userData.tick = t => { jogo(t); torcida.position.y = Math.abs(Math.sin(t * 6)) * .01; };
      g.userData.altura = .8;
    },
    quadraBasquete(g, n) {
      calcada(g);
      const q = new THREE.Mesh(new THREE.PlaneGeometry(.8, .54), new THREE.MeshStandardMaterial({ map: texQuadra('basquete'), roughness: .8 }));
      q.rotation.x = -Math.PI / 2; q.position.y = .032; g.add(q);
      [-1, 1].forEach(s0 => {
        g.add(cilindro(.01, .01, .32, '#455A64', s0 * .43, .03, 0, 6)); g.add(caixa(.01, .08, .12, '#FAFAFA', s0 * .41, .3, 0));
        const aro = malha(new THREE.TorusGeometry(.025, .004, 6, 14), mat('#E65100'), s0 * .38, .29, 0); aro.rotation.x = Math.PI / 2; g.add(aro);
      });
      const jogo = jogadores(g, 4, .7, .4, ['#F9A825', '#6A1B9A'], n, .032);
      g.userData.tick = jogo; g.userData.altura = .45;
    },
    quadraFutsal(g, n) {
      calcada(g);
      const q = new THREE.Mesh(new THREE.PlaneGeometry(.84, .56), new THREE.MeshStandardMaterial({ map: texQuadra('futsal'), roughness: .8 }));
      q.rotation.x = -Math.PI / 2; q.position.y = .032; g.add(q);
      [-1, 1].forEach(s0 => { const trave = new THREE.Group(); trave.add(caixa(.008, .08, .008, '#FAFAFA', 0, .032, -.06)); trave.add(caixa(.008, .08, .008, '#FAFAFA', 0, .032, .06)); trave.add(caixa(.008, .008, .13, '#FAFAFA', 0, .11, 0)); trave.position.x = s0 * .41; g.add(trave); });
      // alambrado
      [[0, -.33, .9, .01], [0, .33, .9, .01], [-.46, 0, .01, .66], [.46, 0, .01, .66]].forEach(([x, z, w, d]) => g.add(caixa(w, .2, d, mat('#90A4AE', { transparent: true, opacity: .35 }), x, .03, z)));
      const jogo = jogadores(g, 6, .76, .46, ['#FAFAFA', '#2E7D32'], n, .032);
      g.userData.tick = jogo; g.userData.altura = .45;
    },
    pistaAtletismo(g, n) {
      g.add(caixa(.96, .03, .96, '#9E9E9E'));
      const pista = malha(new THREE.RingGeometry(.3, .44, 40), mat('#C0392B', { roughness: .9 }), 0, .036, 0); pista.rotation.x = -Math.PI / 2; pista.scale.set(1, .75, 1); g.add(pista);
      [.33, .37, .41].forEach(r => { const l = malha(new THREE.RingGeometry(r, r + .004, 40), mat('#FAFAFA'), 0, .037, 0); l.rotation.x = -Math.PI / 2; l.scale.set(1, .75, 1); g.add(l); });
      const gr = malha(new THREE.CircleGeometry(.3, 32), mat('#4CAF50'), 0, .035, 0); gr.rotation.x = -Math.PI / 2; gr.scale.set(1, .75, 1); g.add(gr);
      const corredores = [0, 1, 2].map(k => { const p = criarPessoa(n + k * 5, false); p.scale.setScalar(.8); g.add(p); return { p, r: .33 + k * .04 + .02, v: .8 + k * .12 }; });
      g.userData.tick = t => corredores.forEach(({ p, r, v }, k) => {
        const a = t * v + k * .4; p.position.set(Math.cos(a) * r, .036, Math.sin(a) * r * .75); p.rotation.y = -a; animarPasso(p, t * 14 + k, true);
      });
      g.userData.altura = .3;
    },
    academiaAoAr(g, n) {
      calcada(g);
      const verde = mat('#00897B', { metalness: .3 }), amarelo = mat('#F9A825', { metalness: .3 });
      [[-.25, -.2], [.2, -.2], [-.2, .2], [.25, .2]].forEach(([x, z], k) => {
        g.add(cilindro(.012, .012, .24, k % 2 ? verde : amarelo, x, .03, z, 8));
        g.add(caixa(.16, .012, .012, k % 2 ? amarelo : verde, x, .24, z));
        g.add(caixa(.07, .01, .05, '#455A64', x + .04, .12, z));
      });
      const p = criarPessoa(n + 3, false); p.position.set(-.25, .03, -.13); g.add(p);
      g.userData.tick = t => { animarPasso(p, t * 4, true); };
      g.userData.altura = .35;
    },
  });

  /* ── Trajeto das avenidas: centro de cada lote, com arcos nas curvas e a estrada além da borda ── */
  const centroLote = i => [posX(i % LARGURA), posZ(Math.floor(i / LARGURA))];
  // lados do lote ligados a outro lote da mesma avenida (ruas locais não entram)
  function ligacoesAvenida(i) {
    const av = new Set([...caminhoAvenida('h'), ...caminhoAvenida('v')]);
    if (!av.has(i)) return conexoes(i);
    return [0, 1, 2, 3].filter(d => { const j = vizinhoNa(i, d); return j >= 0 && av.has(j); })
      .concat(['h', 'v'].flatMap(e => { const t = caminhoAvenida(e); return [t[0], t[t.length - 1]].includes(i) ? [ladoBorda(i)] : []; }));
  }
  function ladoBorda(i) { const r = Math.floor(i / LARGURA), c = i % LARGURA; return r === 0 ? 0 : c === LARGURA - 1 ? 1 : r === ALTURA - 1 ? 2 : 3; }
  // ponto na borda do mapa onde cada ponta de avenida vira estrada, e a direção para fora
  function saidasAvenidas() {
    return ['h', 'v'].flatMap(e => { const t = caminhoAvenida(e); return [t[0], t[t.length - 1]]; }).map(i => {
      const [dx, dz] = DIRV[ladoBorda(i)], [x, z] = centroLote(i);
      return { x: x + dx * .5, z: z + dz * .5, dx, dz };
    });
  }
  const trajetos = {};
  function trajetoAvenida(eixo) {
    const chave = eixo + (s.avenidas || 'curvas');
    if (trajetos[chave]) return trajetos[chave];
    const lotes = caminhoAvenida(eixo), pts = [], tileS = {}, FORA = 10.5;
    const acum = [0], soma = () => { const k = pts.length - 1; if (k > 0) acum.push(acum[k - 1] + Math.hypot(pts[k][0] - pts[k - 1][0], pts[k][1] - pts[k - 1][1])); };
    const add = p => { pts.push(p); soma(); };
    const [x0, z0] = centroLote(lotes[0]), [dx0, dz0] = DIRV[ladoBorda(lotes[0])];
    add([x0 + dx0 * FORA, z0 + dz0 * FORA]);
    lotes.forEach((i, k) => {
      const c = centroLote(i), ant = k ? centroLote(lotes[k - 1]) : null, prox = k < lotes.length - 1 ? centroLote(lotes[k + 1]) : null;
      const curva = ant && prox && (ant[0] - c[0]) * (prox[0] - c[0]) + (ant[1] - c[1]) * (prox[1] - c[1]) === 0;
      if (!curva) { add(c); tileS[i] = acum[acum.length - 1]; return; }
      const E = [(ant[0] + c[0]) / 2, (ant[1] + c[1]) / 2], X = [(prox[0] + c[0]) / 2, (prox[1] + c[1]) / 2];
      for (let n = 0; n <= 8; n++) { const u = n / 8, a = 1 - u; add([a * a * E[0] + 2 * a * u * c[0] + u * u * X[0], a * a * E[1] + 2 * a * u * c[1] + u * u * X[1]]); if (n === 4) tileS[i] = acum[acum.length - 1]; }
    });
    const ul = lotes[lotes.length - 1], [x1, z1] = centroLote(ul), [dx1, dz1] = DIRV[ladoBorda(ul)];
    add([x1 + dx1 * FORA, z1 + dz1 * FORA]);
    return (trajetos[chave] = { pts, acum, len: acum[acum.length - 1], tileS, lotes });
  }
  // ponto e direção do trajeto na distância p
  function pontoNoTrajeto(tr, p) {
    let a = 0, b = tr.acum.length - 1;
    while (b - a > 1) { const m = (a + b) >> 1; if (tr.acum[m] < p) a = m; else b = m; }
    const P = tr.pts[a], Q = tr.pts[b], seg = (tr.acum[b] - tr.acum[a]) || 1, u = Math.max(0, Math.min(1, (p - tr.acum[a]) / seg));
    // a direção muda aos poucos de um segmento para o outro (antes girava aos saltos nas curvas, a cada ponto do trajeto)
    const dir = k => { const A = tr.pts[k], B = tr.pts[k + 1], L = Math.hypot(B[0] - A[0], B[1] - A[1]) || 1; return [(B[0] - A[0]) / L, (B[1] - A[1]) / L]; };
    let [tx, tz] = dir(a);
    const viz = u < .5 ? a - 1 : a + 1;
    if (viz >= 0 && viz < tr.pts.length - 1) { const [vx, vz] = dir(viz), w = u < .5 ? .5 - u : u - .5; tx += (vx - tx) * w; tz += (vz - tz) * w; const L = Math.hypot(tx, tz) || 1; tx /= L; tz /= L; }
    return [P[0] + (Q[0] - P[0]) * u, P[1] + (Q[1] - P[1]) * u, tx, tz];
  }

  /* ── Carros nas ruas locais: seguem curvas, giram na rotatória e retornam onde é permitido ── */
  const carrosLocais = [];
  const FAIXA_LOCAL = .17;
  const ehLocal = i => i >= 0 && i < LARGURA * ALTURA && s.mapa[i] && ['ruaLocal', 'ponteLocal'].includes(s.mapa[i].tipo);
  function vizinhoNa(i, d) {
    const r = Math.floor(i / LARGURA) + PASSOS[d][0], c = i % LARGURA + PASSOS[d][1];
    return r >= 0 && r < ALTURA && c >= 0 && c < LARGURA ? r * LARGURA + c : -1;
  }
  // trajeto dentro do lote (coordenadas locais), entrando pelo lado "ent" e saindo pelo lado "sai"
  // rua duplicada: entre dois trechos duplicados o carro segue na sua faixa (interna ou externa); senão, na faixa única
  const duplaEm = j => ehLocal(j) && !!s.mapa[j].dupla;
  const faixaNaBorda = (i, d, pista) => (pista && duplaEm(i) && duplaEm(vizinhoNa(i, d)) ? pista : FAIXA_LOCAL);
  function trajetoLocal(i, ent, sai, pista) {
    const hin = [-DIRV[ent][0], -DIRV[ent][1]], hout = DIRV[sai];
    const borda = (d, h) => { const f = faixaNaBorda(i, d, pista); return [DIRV[d][0] * .5 - h[1] * f, DIRV[d][1] * .5 + h[0] * f]; }; // mão direita
    const E = borda(ent, hin), X = borda(sai, hout), pts = [];
    const bez = (P, n = 14) => { for (let k = 0; k <= n; k++) { const u = k / n, a = 1 - u;
      pts.push(P.length === 3 ? [a * a * P[0][0] + 2 * a * u * P[1][0] + u * u * P[2][0], a * a * P[0][1] + 2 * a * u * P[1][1] + u * u * P[2][1]]
        : [a * a * a * P[0][0] + 3 * a * a * u * P[1][0] + 3 * a * u * u * P[2][0] + u * u * u * P[3][0], a * a * a * P[0][1] + 3 * a * a * u * P[1][1] + 3 * a * u * u * P[2][1] + u * u * u * P[3][1]]); } };
    if (s.mapa[i].via === 'rotatoria') { // gira com a ilha à esquerda (sentido anti-horário visto de cima)
      const te = Math.atan2(E[1], E[0]), tx = Math.atan2(X[1], X[0]);
      let delta = ((te - tx) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI); if (delta < .3) delta += 2 * Math.PI;
      pts.push(E);
      for (let k = 0; k <= 20; k++) { const a = te - delta * k / 20; pts.push([Math.cos(a) * .31, Math.sin(a) * .31]); }
      pts.push(X);
    } else if (sai === ent) { const L = conexoes(i).length === 1 ? .62 : .5; bez([E, [E[0] + hin[0] * L, E[1] + hin[1] * L], [X[0] + hin[0] * L, X[1] + hin[1] * L], X]); }
    else if (sai === (ent + 2) % 4) pts.push(E, X);
    else bez([E, hin[0] === 0 ? [E[0], X[1]] : [X[0], E[1]], X]);
    const acum = [0];
    for (let k = 1; k < pts.length; k++) acum.push(acum[k - 1] + Math.hypot(pts[k][0] - pts[k - 1][0], pts[k][1] - pts[k - 1][1]));
    return { pts, acum, len: acum[acum.length - 1] };
  }
  function escolherSaida(i, ent) {
    const opcoes = conexoes(i).filter(d => d !== ent);
    if (!opcoes.length) return ent;                                         // rua sem saída: volta pelo balão
    if (s.mapa[i].via === 'retorno' && Math.random() < .4) return ent;      // retorno permitido
    return opcoes[Math.floor(Math.random() * opcoes.length)];
  }
  function entrarNoLote(c, i, ent) {
    c.tile = i; c.ent = ent; c.sai = escolherSaida(i, ent); c.tr = trajetoLocal(i, ent, c.sai, c.pista); c.s = 0; c.vira = null; c.ladoCurva = null;
  }
  // rua local ligada à avenida (pelo cálculo do trânsito): só nela circulam carros, como diz o painel da rua
  const ligadaAvenida = i => (typeof TRANSITO === 'undefined' || !TRANSITO || !TRANSITO.trechos) ? true : !!TRANSITO.trechos[i];
  function reposicionar(c) {
    const lotes = [];
    s.mapa.forEach((l, i) => { if (ehLocal(i) && conexoes(i).length && ligadaAvenida(i)) lotes.push(i); });
    if (!lotes.length) { c.obj.visible = false; c.tile = -1; return; }
    // surge num trecho sem outro carro (nem nos vizinhos), para não aparecer em cima de ninguém
    const ocupados = new Set(carrosLocais.filter(o => o !== c && o.tile >= 0).flatMap(o => [o.tile, ...[0, 1, 2, 3].map(d => vizinhoNa(o.tile, d))]));
    const livres = lotes.filter(j => !ocupados.has(j)), base = livres.length ? livres : lotes;
    const i = base[Math.floor(Math.random() * base.length)], con = conexoes(i);
    entrarNoLote(c, i, con[Math.floor(Math.random() * con.length)]);
    c.s = Math.random() * c.tr.len * .5; c.obj.visible = true; c.surgindo = 0;
  }
  const RECUO_PARE = .2; // o centro do carro para a .3 do meio do lote: a frente fica antes da linha branca (a .44)
  // o carro some encolhendo (e reaparece em outro trecho, ou sai de vez), em vez de piscar
  function sumir(c) { if (c.sumindo === undefined) { c.sumindo = c.surgindo ?? 1; delete c.surgindo; } }
  function moverCarrosLocais(dt, sinal) {
    let n = 0;
    s.mapa.forEach((l, i) => { if (ehLocal(i) && ligadaAvenida(i)) n++; });
    const T = typeof TRANSITO !== 'undefined' && TRANSITO; // mais viagens, mais carros nas ruas locais
    const desejado = Math.min(16, Math.floor(n / 3) + (T ? Math.min(6, Math.floor(T.viagens / 120)) : 0));
    // carros a mais terminam o que estão fazendo e somem aos poucos; se voltarem a ser precisos, ficam
    let ativos = carrosLocais.filter(c => !c.sair).length;
    for (let k = carrosLocais.length - 1; k >= 0 && ativos > desejado; k--) if (!carrosLocais[k].sair) { carrosLocais[k].sair = true; ativos--; }
    for (let k = 0; k < carrosLocais.length && ativos < desejado; k++) if (carrosLocais[k].sair) { delete carrosLocais[k].sair; ativos++; }
    if (!n) for (let k = carrosLocais.length - 1; k >= 0; k--) if (carrosLocais[k].sair && !carrosLocais[k].av && !carrosLocais[k].manobra) scene.remove(carrosLocais.splice(k, 1)[0].obj); // não há mais rua
    while (carrosLocais.filter(c => !c.sair).length < desejado) {
      const k = carrosLocais.length, micro = conta(s, 'micromobilidade') > 0;
      const tipo = k % 5 === 1 ? 'moto' : k % 5 === 3 ? 'bike' : k % 5 === 4 && micro ? 'patinete' : conta(s, 'pontoTaxi') && k % 3 === 2 ? 'taxi' : 'carro';
      const c = { tipo, obj: criarVeiculo(tipo, CORES_CARRO[(k * 3 + 1) % CORES_CARRO.length]), v: { moto: .7, bike: .3, patinete: .35 }[tipo] || .5 + Math.random() * .25,
        pista: MICRO.includes(tipo) || k % 2 ? .29 : .1 }; // faixa que usa nas ruas duplicadas (bicicleta e patinete na da direita)
      c.base = MICRO.includes(tipo) || tipo === 'moto' ? 1 : .85;
      c.obj.scale.setScalar(c.base); scene.add(c.obj); reposicionar(c); carrosLocais.push(c);
    }
    const avenida = lotesAvenida();
    carrosLocais.forEach(c => {
      if (c.manobra && c.tile >= 0 && !ehLocal(c.tile)) { delete c.manobra; delete c.reservaAv; sumir(c); } // a rua de onde saía foi demolida
      if (c.manobra) { moverManobra(c, dt); return; }
      if (c.av) return; // está na avenida: anda com os carros de lá
      if (c.sair && c.sumindo === undefined) sumir(c);
      if (c.sumindo !== undefined) {
        c.sumindo = reduzido ? 0 : c.sumindo - dt * 2.5;
        if (c.sumindo > 0) { c.obj.scale.setScalar((c.base || .85) * c.sumindo); return; }
        delete c.sumindo;
        if (c.sair) { c.remover = true; return; }
        c.obj.scale.setScalar(.01); reposicionar(c); return;
      }
      if (c.tile < 0 || !ehLocal(c.tile) || !ligadaAvenida(c.tile)) { if (c.tile < 0) reposicionar(c); else sumir(c); return; } // rua demolida ou que ficou sem ligação
      let passo = reduzido ? 0 : c.v * dt;
      if (s.mapa[c.tile].via === 'radar') passo *= .55;
      if (s.mapa[c.tile].via === 'lombada') passo *= .45;
      if (typeof fluxoNoTrecho === 'function') passo *= fluxoNoTrecho(c.tile); // rua congestionada no rush: anda devagar (transito.js)
      // não encosta no carro da frente no mesmo trajeto (na rua duplicada, só o da mesma faixa, ou quem ficou perto demais)
      const perto = o => Math.hypot(o.obj.position.x - c.obj.position.x, o.obj.position.z - c.obj.position.z) < .3;
      carrosLocais.forEach((o, iO) => {
        if (o === c || o.tile !== c.tile) return;
        if (o.ent === c.ent && o.s > c.s && o.s - c.s < .32 + passo && (o.pista === c.pista || !duplaEm(c.tile) || perto(o))) passo = Math.max(0, Math.min(passo, o.s - c.s - .32));
        // trajetos que se cruzam ou voltam (balão, cruzamento): quem está mais adiante no seu trajeto passa primeiro
        else if ((o.s > c.s || (o.s === c.s && iO < carrosLocais.indexOf(c))) && Math.hypot(o.obj.position.x - c.obj.position.x, o.obj.position.z - c.obj.position.z) < .22) passo = 0;
      });
      // já dentro do trecho com faixa: se alguém começou a atravessar, para antes das listras
      const vt = s.mapa[c.tile].via, linha = c.tr.len / 2 - .24;
      if (((vt === 'faixaPedestre' && travessia(c.tile, relogio()) >= 0) || (vt === 'semaforoPedestre' && faseSemPed(c.tile, relogio()).carros === 'vermelho')) && c.s <= linha && c.s + passo > linha) passo = Math.max(0, linha - c.s);
      // PARE: para antes da linha de retenção, sem pôr a frente na calçada nem na faixa de pedestres da avenida
      const proxAv = vizinhoNa(c.tile, c.sai), recuo = !ehLocal(proxAv) && avenida.has(proxAv) ? RECUO_PARE : 0;
      if (c.s + passo >= c.tr.len - recuo) {
        const prox = proxAv;
        if (!ehLocal(prox)) {
          if (!avenida.has(prox)) { sumir(c); return; }
          c.s = c.tr.len - recuo; entrarNaAvenida(c, prox, dt); // espera um espaço e entra na avenida
          if (c.manobra) return;
          passo = 0;
        } else {
        const ent = (c.sai + 2) % 4, lp = s.mapa[prox], eixo = c.sai % 2 ? 'h' : 'v';
        const ocupado = carrosLocais.some(o => o !== c && o.tile === prox && (lp.via === 'rotatoria' || conexoes(prox).length === 1 || (o.ent === ent && o.s < .3 && (o.pista === c.pista || !(duplaEm(prox) && duplaEm(c.tile)) || perto(o)))));
        const semaforo = temSemaforo(prox) && sinal[eixo] !== 'verde';
        const pedestre = (lp.via === 'faixaPedestre' && faixaReservada(prox, relogio())) || (lp.via === 'semaforoPedestre' && faseSemPed(prox, relogio()).carros !== 'verde');
        if (ocupado || semaforo || pedestre) passo = Math.max(0, c.tr.len - c.s - .001); // espera: preferência de quem está na rotatória / sinal fechado
        else { const resto = c.s + passo - c.tr.len; entrarNoLote(c, prox, ent); c.s = resto; passo = 0; c.pare = 0; }
        }
      }
      if (passo > 0 && pedestreNaFaixaDaPonte(c)) passo = 0; // dá a vez a quem atravessa na faixa da ponte (CTB, art. 70)
      c.s += passo;
      // rede de segurança: parado tempo demais (fora do PARE) num impasse que a regra não previu, some e reaparece em outro trecho
      c.paradoHa = passo > 0 || c.pare ? 0 : (c.paradoHa || 0) + dt;
      if (c.paradoHa > 20) { c.paradoHa = 0; sumir(c); }
      const { pts, acum } = c.tr;
      let k = 1; while (k < pts.length - 1 && acum[k] < c.s) k++;
      const u = Math.max(0, Math.min(1, (c.s - acum[k - 1]) / ((acum[k] - acum[k - 1]) || 1)));
      const x = pts[k - 1][0] + (pts[k][0] - pts[k - 1][0]) * u, z = pts[k - 1][1] + (pts[k][1] - pts[k - 1][1]) * u;
      c.obj.position.set(posX(c.tile % LARGURA) + x, .013, posZ(Math.floor(c.tile / LARGURA)) + z);
      c.obj.rotation.y = Math.atan2(-(pts[k][1] - pts[k - 1][1]), pts[k][0] - pts[k - 1][0]);
      animarDuasRodas(c.obj, relogio(), passo !== 0);
      if (s.mapa[c.tile].via === 'lombada') { const d = Math.abs(c.s - c.tr.len / 2); if (d < .12) c.obj.position.y += .016 * (1 - d / .12); } // sobe a lombada
      if (c.surgindo !== undefined) { c.surgindo = Math.min(1, c.surgindo + dt * 3); c.obj.scale.setScalar((c.base || .85) * Math.max(.01, c.surgindo)); if (c.surgindo >= 1) delete c.surgindo; }
    });
    for (let k = carrosLocais.length - 1; k >= 0; k--) if (carrosLocais[k].remover) scene.remove(carrosLocais.splice(k, 1)[0].obj);
  }

  /* ── Terreno ────────────────────────────────────────────────────────────── */
  // manchas na grama: trechos mais verdes, outros secos e amarelados (quebra a repetição da textura)
  function corGrama(x, z) {
    const v = .92 + .08 * Math.sin(x * .42 + 1.3) * Math.cos(z * .37 - .4) + .05 * Math.sin(x * 1.6 + z * 1.2) * Math.sin(z * 1.9 - x * .8);
    const seco = Math.max(0, 1 - v) * 1.6;
    // Macrozona Rural (Chácaras e Serra): pasto mais claro e dourado, com faixas de roça, marcando o fim da área urbana
    const c = Math.floor(x + LARGURA / 2), r = Math.floor(z + ALTURA / 2);
    if (typeof zonaDe === 'function' && c >= 0 && r >= 0 && c < LARGURA && r < ALTURA && zonaDe(r * LARGURA + c) === 'rural') {
      const roca = .5 + .5 * Math.sin(z * 9 + Math.sin(x * .7) * 2), f = .06 * roca;
      return [v * (1.1 + seco * .5 + f), v * (1.02 + f * .4), v * (.78 - seco * .4)];
    }
    return [v * (1 + seco * .5), v, v * (1 - seco * .6)];
  }
  /* ── Margens do rio: praia de areia e seixos, espuma na beira, pedras e juncos ── */
  let semente3d = 11;
  const rand3d = () => (semente3d = (semente3d * 16807) % 2147483647) / 2147483647;
  function texAreia() {
    const tx = canvasTex(256, 128, (ctx, W, H) => {
      const g = ctx.createLinearGradient(0, 0, 0, H);
      g.addColorStop(0, '#6F6A3E'); g.addColorStop(.2, '#9C8A62'); g.addColorStop(.6, '#8A7652'); g.addColorStop(1, '#5E5040');
      ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
      for (let k = 0; k < 1400; k++) { const v = Math.random() < .5 ? 0 : 255; ctx.fillStyle = `rgba(${v},${v},${v},.06)`; ctx.fillRect(Math.random() * W, Math.random() * H, 2, 2); }
      for (let k = 0; k < 150; k++) { // seixos arredondados
        const x = Math.random() * W, y = H * (.25 + Math.random() * .75), r = 2 + Math.random() * 4.5, c = 120 + Math.floor(Math.random() * 90);
        ctx.fillStyle = 'rgba(0,0,0,.25)'; ctx.beginPath(); ctx.ellipse(x + 1, y + 1.2, r, r * .7, 0, 0, 7); ctx.fill();
        ctx.fillStyle = `rgb(${c},${c - 6},${c - 14})`; ctx.beginPath(); ctx.ellipse(x, y, r, r * .7, 0, 0, 7); ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,.25)'; ctx.beginPath(); ctx.ellipse(x - r * .3, y - r * .25, r * .35, r * .2, 0, 0, 7); ctx.fill();
      }
      for (let k = 0; k < 220; k++) { ctx.fillStyle = `rgba(70,${110 + Math.random() * 60},50,.7)`; ctx.fillRect(Math.random() * W, Math.random() * H * .18, 1.5, 3 + Math.random() * 4); } // capim
    });
    tx.wrapS = THREE.RepeatWrapping; return tx;
  }
  function texEspuma() {
    const tx = canvasTex(256, 64, (ctx, W, H) => {
      ctx.clearRect(0, 0, W, H);
      for (let k = 0; k < 520; k++) {
        const y = Math.pow(Math.random(), 1.8) * H, a = .85 * (1 - y / H);
        ctx.fillStyle = `rgba(255,255,255,${a})`; ctx.beginPath(); ctx.ellipse(Math.random() * W, y, 2 + Math.random() * 7, 1 + Math.random() * 2.2, 0, 0, 7); ctx.fill();
      }
      const g = ctx.createLinearGradient(0, 0, 0, H * .3); g.addColorStop(0, 'rgba(255,255,255,.75)'); g.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = g; ctx.fillRect(0, 0, W, H * .3);
    });
    tx.wrapS = THREE.RepeatWrapping; return tx;
  }
  function montarMargens(ehAgua) {
    const areia = [], espuma = [], pedras = [], juncos = [];
    // faixa inclinada ao longo de uma borda: a (início) → b (fim), n = normal para a água
    const faixa = (lista, ax, az, bx, bz, nx, nz, d0, d1, y0, y1, comp) => {
      const k = lista.p.length / 3;
      [[ax + nx * d0, y0, az + nz * d0, 0, 0], [bx + nx * d0, y0, bz + nz * d0, comp, 0], [bx + nx * d1, y1, bz + nz * d1, comp, 1], [ax + nx * d1, y1, az + nz * d1, 0, 1]]
        .forEach(([x, y, z, u, v]) => { lista.p.push(x, y, z); lista.uv.push(u, v); });
      lista.i.push(k, k + 1, k + 2, k, k + 2, k + 3);
    };
    // quina convexa: leque que liga o fim de duas faixas
    const quina = (lista, kx, kz, n1, n2, d0, d1, y0, y1) => {
      const k = lista.p.length / 3, dx = (n1[0] + n2[0]) * .71, dz = (n1[1] + n2[1]) * .71;
      [[n1[0], n1[1]], [dx, dz], [n2[0], n2[1]]].forEach(([nx, nz]) => {
        lista.p.push(kx + nx * d0, y0, kz + nz * d0, kx + nx * d1, y1, kz + nz * d1); lista.uv.push(0, 0, .3, 1);
      });
      lista.i.push(k, k + 1, k + 3, k, k + 3, k + 2, k + 2, k + 3, k + 5, k + 2, k + 5, k + 4);
    };
    const A = { p: [], uv: [], i: [] }, F = { p: [], uv: [], i: [] };
    s.mapa.forEach((l, i) => {
      if (l && ['agua', 'ponte', 'rua'].includes(l.tipo)) return;
      const r = Math.floor(i / LARGURA), c = i % LARGURA, cx = posX(c), cz = posZ(r);
      DIRV.forEach(([dx, dz], d) => {
        if (!ehAgua(r + dz, c + dx)) return;
        const [px, pz] = DIRV[(d + 1) % 4];
        const mx = cx + dx * .5, mz = cz + dz * .5;
        const ax = mx - px * .5, az = mz - pz * .5, bx = mx + px * .5, bz = mz + pz * .5;
        faixa(A, ax, az, bx, bz, dx, dz, -.05, .17, .004, -.1, 2);
        faixa(F, ax, az, bx, bz, dx, dz, .05, .2, -.056, -.056, 1.4);
        if (ehAgua(r + pz, c + px)) { // a próxima borda (sentido horário) também é água: quina convexa
          quina(A, bx, bz, [dx, dz], [px, pz], -.05, .17, .004, -.1);
          quina(F, bx, bz, [dx, dz], [px, pz], .05, .2, -.056, -.056);
        }
        for (let k = 0; k < 3; k++) {
          const t = rand3d() - .5, o = .02 + rand3d() * .08, x = mx + px * t + dx * o, z = mz + pz * t + dz * o;
          if (rand3d() < .55) pedras.push([x, -.04 + rand3d() * .02, z, .5 + rand3d() * .9, rand3d() * 6]);
          else if (rand3d() < .6) for (let j = 0; j < 5; j++) juncos.push([x + (rand3d() - .5) * .07, -.06, z + (rand3d() - .5) * .07, .6 + rand3d() * .7, (rand3d() - .5) * .3]);
        }
      });
    });
    const geo = L => { // faixas quase planas: normal para cima e material dos dois lados
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(L.p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(L.uv, 2));
      g.setAttribute('normal', new THREE.Float32BufferAttribute(L.p.map((v, n) => n % 3 === 1 ? 1 : 0), 3)); g.setIndex(L.i); return g;
    };
    if (!A.p.length) return;
    const praia = new THREE.Mesh(geo(A), new THREE.MeshStandardMaterial({ map: texAreia(), roughness: .95, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }));
    praia.receiveShadow = true; scene.add(praia);
    const mEsp = new THREE.MeshBasicMaterial({ map: texEspuma(), transparent: true, opacity: .4, depthWrite: false, side: THREE.DoubleSide });
    escurecerNoite(mEsp);
    const esp = new THREE.Mesh(geo(F), mEsp); esp.renderOrder = 3; scene.add(esp);
    animados.push(t => { mEsp.map.offset.x = Math.sin(t * .35) * .06 + t * .015; mEsp.opacity = .32 + Math.sin(t * 1.3) * .1; });
    const o = new THREE.Object3D();
    const instanciar = (lista, g, m, rotX) => {
      if (!lista.length) return;
      const im = new THREE.InstancedMesh(g, m, lista.length);
      lista.forEach(([x, y, z, e, r], n) => { o.position.set(x, y, z); o.rotation.set(rotX ? r : 0, rotX ? 0 : r, rotX ? r * .7 : 0); o.scale.setScalar(e); o.updateMatrix(); im.setMatrixAt(n, o.matrix); });
      im.castShadow = true; im.receiveShadow = true; scene.add(im);
    };
    const geoPedra = new THREE.DodecahedronGeometry(.04, 0); geoPedra.scale(1, .55, .85);
    instanciar(pedras, geoPedra, new THREE.MeshStandardMaterial({ color: '#8D8A82', roughness: .9, flatShading: true }));
    const geoJunco = new THREE.ConeGeometry(.007, .16, 4); geoJunco.translate(0, .08, 0);
    instanciar(juncos, geoJunco, FOLHAS.pinho, true);
  }
  function montarTerreno() {
    const matriz = new THREE.Object3D();
    const lotes = { grama: [], agua: [], rua: [], ponte: [] };
    s.mapa.forEach((l, i) => lotes[l && lotes[l.tipo] ? l.tipo : 'grama'].push(i));
    // curvas das avenidas: o lote recebe grama por baixo e o asfalto em arco por cima
    const curvasAv = lotes.rua.filter(i => { const d = ligacoesAvenida(i); return d.length === 2 && (d[0] + 2) % 4 !== d[1]; });
    lotes.rua = lotes.rua.filter(i => !curvasAv.includes(i)); lotes.grama.push(...curvasAv);

    // grama: uma só superfície com coordenadas de textura do mundo (sem repetição lote a lote);
    // barrancos de terra nas bordas da ilha e nas margens do rio
    const pos = [], nor = [], uv = [], idTopo = [], idLado = [];
    const col = [];
    const quad = (pts, n, uvs, lista) => {
      const k = pos.length / 3;
      pts.forEach((p, j) => { pos.push(...p); nor.push(...n); uv.push(...uvs[j]); col.push(...corGrama(p[0], p[2])); });
      lista.push(k, k + 1, k + 2, k, k + 2, k + 3);
    };
    const ehAgua = (r, c) => r >= 0 && r < ALTURA && c >= 0 && c < LARGURA && s.mapa[r * LARGURA + c] && ['agua', 'ponte'].includes(s.mapa[r * LARGURA + c].tipo);
    const fora = (r, c) => r < 0 || r >= ALTURA || c < 0 || c >= LARGURA;
    const E = 4; // unidades de mundo por repetição da textura de grama
    lotes.grama.forEach(i => {
      const r = Math.floor(i / LARGURA), c = i % LARGURA;
      const x0 = posX(c) - .5, x1 = x0 + 1, z0 = posZ(r) - .5, z1 = z0 + 1, b = -.1;
      quad([[x0, 0, z0], [x0, 0, z1], [x1, 0, z1], [x1, 0, z0]], [0, 1, 0], [[x0 / E, -z0 / E], [x0 / E, -z1 / E], [x1 / E, -z1 / E], [x1 / E, -z0 / E]], idTopo);
      const barranco = (rr, cc) => ehAgua(rr, cc) || fora(rr, cc);
      if (barranco(r + 1, c)) quad([[x0, 0, z1], [x0, b, z1], [x1, b, z1], [x1, 0, z1]], [0, 0, 1], [[x0, 0], [x0, -.05], [x1, -.05], [x1, 0]], idLado);
      if (barranco(r - 1, c)) quad([[x1, 0, z0], [x1, b, z0], [x0, b, z0], [x0, 0, z0]], [0, 0, -1], [[x1, 0], [x1, -.05], [x0, -.05], [x0, 0]], idLado);
      if (barranco(r, c + 1)) quad([[x1, 0, z1], [x1, b, z1], [x1, b, z0], [x1, 0, z0]], [1, 0, 0], [[z1, 0], [z1, -.05], [z0, -.05], [z0, 0]], idLado);
      if (barranco(r, c - 1)) quad([[x0, 0, z0], [x0, b, z0], [x0, b, z1], [x0, 0, z1]], [-1, 0, 0], [[z0, 0], [z0, -.05], [z1, -.05], [z1, 0]], idLado);
    });
    const geoGrama = new THREE.BufferGeometry();
    geoGrama.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geoGrama.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    geoGrama.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    geoGrama.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    geoGrama.setIndex(idTopo.concat(idLado));
    geoGrama.addGroup(0, idTopo.length, 0); geoGrama.addGroup(idTopo.length, idLado.length, 1);
    matGrama = IMG.grama_cor ? pbr('grama', 1, 1, { color: '#FFFFFF', roughness: 1 }) : mat('#6FB14F');
    matGrama.vertexColors = true;
    grama = new THREE.Mesh(geoGrama, [matGrama, IMG.terra_cor ? pbr('terra', 1, 1) : mat('#8A5A3B')]);
    grama.receiveShadow = true; scene.add(grama);

    // água: textura de ondas que desliza, com relevo e reflexo do céu
    const matAgua = IMG.agua_cor ? pbr('agua', 1, 1, { color: '#6A9EA0', transparent: true, opacity: .93, roughness: .1, metalness: .1 })
      : new THREE.MeshStandardMaterial({ color: '#3FA7DE', transparent: true, opacity: .9, roughness: .2 });
    texAgua = [matAgua.map, matAgua.normalMap].filter(Boolean);
    materiaisReflexo.push(matAgua);
    const agua = new THREE.InstancedMesh(new THREE.BoxGeometry(1, .08, 1), matAgua, lotes.agua.length + lotes.ponte.length);
    agua.receiveShadow = true;
    lotes.agua.concat(lotes.ponte).forEach((i, n) => {
      matriz.position.set(posX(i % LARGURA), -.1, posZ(Math.floor(i / LARGURA))); matriz.updateMatrix(); agua.setMatrixAt(n, matriz.matrix);
    });
    scene.add(agua);
    matAguaRio = matAgua;
    montarMargens(ehAgua);

    // ruas: asfalto, calçadas de piso, meio-fio e pintura; girada nos trechos verticais
    matRua = materialRua(false); matCruz = materialRua(true); matAvenida = materialRua(false, true);
    materiaisReflexo.push(matRua, matCruz, matAvenida);
    const cruzamentos = lotes.rua.filter(i => ligacoesAvenida(i).length >= 3);
    const ruas = lotes.rua.filter(i => !cruzamentos.includes(i));
    const rua = new THREE.InstancedMesh(new THREE.BoxGeometry(1, .1, 1), matAvenida, ruas.length);
    rua.receiveShadow = true;
    ruas.forEach((i, n) => {
      const r = Math.floor(i / LARGURA), d = ligacoesAvenida(i);
      matriz.position.set(posX(i % LARGURA), -.05, posZ(r)); matriz.rotation.set(0, d.includes(1) || d.includes(3) ? 0 : Math.PI / 2, 0); matriz.updateMatrix();
      rua.setMatrixAt(n, matriz.matrix);
    });
    scene.add(rua);
    cruzamentos.forEach(i => { const cruz = caixa(1, .1, 1, matCruz, posX(i % LARGURA), -.1, posZ(Math.floor(i / LARGURA))); cruz.castShadow = false; scene.add(cruz); });
    curvasAv.forEach(i => {
      const g = new THREE.Group(); curvaRua(g, ligacoesAvenida(i), true); gruposCurva[i] = g;
      g.position.set(posX(i % LARGURA), 0, posZ(Math.floor(i / LARGURA))); scene.add(g);
    });
    montarArredores(matAgua);

    // pontes da avenida: tabuleiro de concreto com a pista, pilares no rio e arcos de aço com pendurais
    const concretoPonte = IMG.concreto_cor ? pbr('concreto', 1, 1, { color: '#D8D4CC' }) : mat('#BDB8AE');
    const R = .52, metade = Math.asin(.5 / R), yc = -R * Math.cos(metade), arcoGeo = [];
    [-.47, .47].forEach(z => {
      arcoGeo.push([new THREE.TorusGeometry(R, .016, 8, 28, metade * 2), '#ECEFF1', Mx(0, yc, z, 0, 0, Math.PI / 2 - metade)]);
      for (let x = -.4; x <= .41; x += .1) { const h = yc + Math.sqrt(R * R - x * x); arcoGeo.push([new THREE.CylinderGeometry(.0035, .0035, h, 4), '#90A4AE', Mx(x, h / 2, z)]); }
      arcoGeo.push([new THREE.BoxGeometry(1, .04, .022), '#D8D4CC', Mx(0, .02, z * 1.03)]); // barreira de concreto
    });
    [-.2, 0, .2].forEach(x => arcoGeo.push([new THREE.BoxGeometry(.014, .014, .94), '#ECEFF1', Mx(x, yc + Math.sqrt(R * R - x * x) - .006, 0)]));
    const geoArcos = juntar(arcoGeo);
    lotes.ponte.forEach(i => {
      const r = Math.floor(i / LARGURA), c = i % LARGURA, g = new THREE.Group();
      const horizontal = r === LINHA_RUA;
      const pista = caixa(1, .03, 1, matAvenida, 0, -.03); pista.castShadow = false; g.add(pista);
      g.add(caixa(1, .06, .9, concretoPonte, 0, -.09));
      [-.3, .3].forEach(z => g.add(cilindro(.045, .055, .3, concretoPonte, 0, -.38, z, 12)));
      g.add(caixa(.12, .04, .72, concretoPonte, 0, -.12, 0));
      g.add(malha(geoArcos, matVC(.4, .35)));
      g.position.set(posX(c), 0, posZ(r)); g.rotation.y = horizontal ? 0 : Math.PI / 2;
      scene.add(g);
    });

    // postes de luz ao longo das avenidas: um a cada dois lotes, alternando as calçadas
    ['h', 'v'].forEach(e => caminhoAvenida(e).forEach((i, k) => {
      const d = ligacoesAvenida(i), horizontal = d.includes(1) && d.includes(3), vertical = d.includes(0) && d.includes(2);
      if (k % 2 !== 1 || s.mapa[i].tipo === 'ponte' || horizontal === vertical) return; // só em trecho reto
      const lado = (k >> 1) % 2 ? -1 : 1;
      const g = montarPoste(posX(i % LARGURA) + (vertical ? .46 * lado : 0), posZ(Math.floor(i / LARGURA)) - (horizontal ? .46 * lado : 0), vertical ? -lado : 0, horizontal ? lado : 0);
      g.userData.av = { i, lado, horizontal };
      scene.add(g); postes.push(g);
    }));
    ajustarPostesAvenida();

    // plano invisível para descobrir o lote clicado
    plano = new THREE.Mesh(new THREE.PlaneGeometry(LARGURA, ALTURA), new THREE.MeshBasicMaterial({ visible: false }));
    plano.rotation.x = -Math.PI / 2; scene.add(plano);
  }

  // Cachoeira: queda d'água em parábola (textura que escorre), pedras, poço de cima, espuma e névoa embaixo
  function montarCachoeira(C, altura) {
    const g = new THREE.Group(); scene.add(g);
    const dx = C.px - C.cx, dz = C.pz - C.cz, d = Math.hypot(dx, dz), ux = dx / d, uz = dz / d, vx = -uz, vz = ux;
    const topo = altura(C.cx, C.cz);
    // poço de cima, no platô
    const poco = new THREE.Mesh(new THREE.CircleGeometry(.42, 24), matAguaRio); poco.rotation.x = -Math.PI / 2; poco.position.set(C.cx + ux * .3, topo + .03, C.cz + uz * .3); g.add(poco);
    // véu d'água: faixa curva do alto (s = .95) até o poço de baixo (s = 1.8)
    const texQueda = canvasTex(128, 256, (ctx, W, H) => {
      ctx.clearRect(0, 0, W, H);
      for (let k = 0; k < 140; k++) {
        const x = Math.random() * W, w = 1 + Math.random() * 4, a = .35 + Math.random() * .55;
        const gr = ctx.createLinearGradient(0, 0, 0, H); const y0 = Math.random();
        gr.addColorStop(0, `rgba(255,255,255,${a * .3})`); gr.addColorStop(y0, `rgba(255,255,255,${a})`); gr.addColorStop(1, `rgba(220,240,255,${a * .5})`);
        ctx.fillStyle = gr; ctx.fillRect(x, 0, w, H);
      }
    });
    texQueda.wrapS = texQueda.wrapT = THREE.RepeatWrapping; texQueda.repeat.set(1.5, 1);
    const matQueda = new THREE.MeshBasicMaterial({ map: texQueda, color: '#E8F6FF', transparent: true, opacity: .9, depthWrite: false, side: THREE.DoubleSide });
    const N = 14, larg = .55, pos = [], uv = [], idx = [];
    for (let k = 0; k <= N; k++) {
      const f = k / N, s = .95 + f * .85, y = topo - .02 - (topo + .1) * f * f, lw = larg * (1 + f * .35);
      [-1, 1].forEach(lado => { pos.push(C.cx + ux * s + vx * lado * lw / 2, y, C.cz + uz * s + vz * lado * lw / 2); uv.push(lado < 0 ? 0 : 1, 1 - f); });
      if (k) { const a = (k - 1) * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geo.setIndex(idx);
    escurecerNoite(matQueda);
    const queda = new THREE.Mesh(geo, matQueda); queda.renderOrder = 4; g.add(queda);
    // pedras dos dois lados da queda e na borda do platô
    const rocha = new THREE.MeshStandardMaterial({ color: '#7E776C', roughness: .95, flatShading: true });
    const o = new THREE.Object3D(), lista = [];
    for (let k = 0; k < 26; k++) {
      const lado = k % 2 ? 1 : -1, s = .85 + (k / 26) * .9, off = larg * .55 + .1 + Math.sin(k * 1.9) * .12;
      const x = C.cx + ux * s + vx * lado * off, z = C.cz + uz * s + vz * lado * off;
      lista.push([x, altura(x, z) - .05, z, .22 + Math.abs(Math.sin(k * 2.7)) * .22, k]);
    }
    for (let k = 0; k <= 9; k++) { // paredão de pedra atrás do véu
      const f = k / 9, s = .9 + f * .75, y = topo - .02 - (topo + .1) * f * f - .18;
      [-1, 0, 1].forEach(l => { const x = C.cx + ux * (s - .2) + vx * l * .2, z = C.cz + uz * (s - .2) + vz * l * .2; lista.push([x, Math.max(y, altura(x, z) - .1), z, .2 + ((k + l) % 3) * .05, k * 7 + l]); });
    }
    for (let k = 0; k < 10; k++) { const a = k / 10 * Math.PI * 2, x = C.cx + Math.cos(a) * .8, z = C.cz + Math.sin(a) * .8; if (Math.cos(a) * ux + Math.sin(a) * uz > .8) continue; lista.push([x, altura(x, z) - .08, z, .18 + (k % 3) * .06, k * 3]); }
    for (let k = 0; k < 7; k++) { const a = k / 7 * Math.PI * 2, x = C.px + Math.cos(a) * .55, z = C.pz + Math.sin(a) * .55; lista.push([x, -.12, z, .09 + (k % 3) * .04, k * 5]); }
    const im = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(1, 0), rocha, lista.length);
    lista.forEach(([x, y, z, e, r], n) => { o.position.set(x, y, z); o.rotation.set(r * .7, r, r * .3); o.scale.set(e, e * .8, e); o.updateMatrix(); im.setMatrixAt(n, o.matrix); });
    im.castShadow = true; im.receiveShadow = true; g.add(im);
    // espuma e névoa no pé da queda
    const fim = [C.cx + ux * 1.8, C.cz + uz * 1.8];
    const espuma = new THREE.Mesh(new THREE.CircleGeometry(.38, 24), new THREE.MeshBasicMaterial({ map: texEspuma(), transparent: true, opacity: .75, depthWrite: false }));
    espuma.rotation.x = -Math.PI / 2; espuma.position.set(fim[0], -.065, fim[1]); g.add(espuma); escurecerNoite(espuma.material);
    const nevoa = new THREE.Sprite(new THREE.SpriteMaterial({ map: canvasTex(64, 64, (ctx) => {
      const gr = ctx.createRadialGradient(32, 32, 2, 32, 32, 32); gr.addColorStop(0, 'rgba(255,255,255,.75)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); ctx.fillStyle = gr; ctx.fillRect(0, 0, 64, 64);
    }), transparent: true, depthWrite: false, opacity: .6 }));
    escurecerNoite(nevoa.material); nevoa.position.set(fim[0], .12, fim[1]); nevoa.scale.set(.9, .5, 1); g.add(nevoa);
    animados.push(t => {
      texQueda.offset.y = t * 1.1;
      espuma.material.map.offset.x = t * .05; espuma.rotation.z = t * .2;
      const p = 1 + Math.sin(t * 2.3) * .08; nevoa.scale.set(.9 * p, .5 * p, 1); nevoa.material.opacity = .45 + Math.sin(t * 3.1) * .12;
    });
  }

  /* ── Arredores: campo, morros, plantações, rios e estradas além do mapa ─── */
  // A cidade não fica mais numa ilha solta no céu: o chão continua até a névoa do horizonte.
  const CENTROS_VIZINHOS = {}; // centro de cada cidade vizinha no mundo 3D, por lado
  const ROTAS_VIZ = {}; // caminho da praça de cada vizinho até o cruzamento das avenidas: [x, z, faixa]
  let viagem = null;    // carro do jogador viajando entre as cidades
  let iniciarViagem = () => false;
  function montarArredores(matAgua) {
    const R = 120, MX = LARGURA / 2, MZ = ALTURA / 2;
    const suave = (a, b, v) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
    const distMapa = (x, z) => Math.hypot(Math.max(Math.abs(x) - MX, 0), Math.max(Math.abs(z) - MZ, 0));
    // rios que entram e saem do mapa: [z da borda, sentido, x na borda, meandro]
    const canais = [
      [-MZ, -1, posX(CURSO_RIO[0]), t => 4 * Math.sin(t * .07)],
      [MZ, 1, posX(CURSO_RIO[ALTURA - 1]), t => 3 + 3 * Math.sin(t * .06 + .5)], // afasta-se da estrada do sul
      ...CORREGO.filter(([r]) => r === ALTURA - 1).slice(0, 1).map(([, c]) => [MZ, 1, posX(c), t => -3 * Math.sin(t * .08)]),
    ];
    // cachoeira ao norte, ao lado do rio que entra na cidade: morro com poço em cima, queda e poço embaixo
    const [z0N, , x0N, meandroN] = canais[0];
    const CAI = { px: x0N + 3.4, pz: z0N - 4, cx: x0N + 4.6, cz: z0N - 5.4, h: 1.7 };
    const xRiacho = x0N + suave(0, 10, 4) * meandroN(4);
    const distCanal = (x, z) => Math.min(
      Math.hypot(x - CAI.px, z - CAI.pz) - .45,                                                     // poço de baixo
      Math.abs(z - CAI.pz) + Math.max(0, xRiacho - x, x - CAI.px),                                // riacho até o rio
      ...canais.map(([z0, sentido, x0, meandro]) => {
        const t = (z - z0) * sentido;
        return t < 0 ? Infinity : Math.abs(x - (x0 + suave(0, 10, t) * meandro(t)));
      }));
    const penhasco = (x, z) => CAI.h * suave(1.9, .9, Math.hypot(x - CAI.cx, z - CAI.cz));
    const saidas = saidasAvenidas();
    const distRua = (x, z) => Math.min(...saidas.map(o => {
      const t = (x - o.x) * o.dx + (z - o.z) * o.dz;
      return t < 0 ? Infinity : Math.abs((x - o.x) * o.dz - (z - o.z) * o.dx);
    }));
    // Cidades vizinhas (regiao.js), longe da divisa, cada uma com seu jeito: o chão é aplainado debaixo delas
    const DESENHO_VIZ = {
      portoNovo: { dist: 25, lat: 8.5, raio: 7.5, nivel: 0, extra: 5.5 },     // metrópole: arranha-céus, estádio e porto
      serraAlta: { dist: 21, lat: 6.5, raio: 5, nivel: 1.1 },  // serrana: chalés, igreja e araucárias num platô
      ribeirao: { dist: 21, lat: 6, raio: 5.5, nivel: 0 },     // ribeirinha: casario colorido dos dois lados do rio
      campoBelo: { dist: 20, lat: 6.5, raio: 6.5, nivel: 0 },  // agrícola: sítios, silos, celeiro e lavouras
    };
    const LADO_SAIDA = o => o.dz < 0 ? 'norte' : o.dx > 0 ? 'leste' : o.dz > 0 ? 'sul' : 'oeste';
    const cidadesViz = typeof VIZINHOS === 'undefined' ? [] : saidas.map(o => {
      const v = VIZINHOS.find(x => x.lado === LADO_SAIDA(o)), d = v && DESENHO_VIZ[v.id];
      if (!d) return null;
      const u = [o.dx, o.dz], q = [o.dz, -o.dx];
      let lado = 1;
      if (v.id === 'ribeirao') { // do lado do rio que sai ao sul
        const xr = posX(CURSO_RIO[ALTURA - 1]) + 3; lado = Math.sign((xr - o.x) * q[0] + 1e-6);
      } else if (v.id === 'serraAlta') lado = -1; // longe da cachoeira
      const s = [q[0] * lado, q[1] * lado];
      return { v, d, o, u, s, cx: o.x + u[0] * d.dist + s[0] * d.lat, cz: o.z + u[1] * d.dist + s[1] * d.lat };
    }).filter(Boolean);
    const altura = (x, z) => {
      const morro = Math.max(0, 1.1 + Math.sin(x * .11 + 1.3) * Math.cos(z * .09 - .7) * 1.7 + Math.sin(x * .23 + z * .17) * .6);
      let h = -.004 + suave(6, 30, distMapa(x, z)) * morro * (1 + distMapa(x, z) * .03);
      for (const c of cidadesViz) { const e = c.d.raio + (c.d.extra || 1.2), w = suave(e + 3.5, e, Math.hypot(x - c.cx, z - c.cz)); h = h * (1 - w) + c.d.nivel * w; }
      h = -.004 + (h + .004) * suave(1.2, 5, distRua(x, z));
      h += penhasco(x, z);
      return -.22 + (h + .22) * suave(.5, 1.2, distCanal(x, z));
    };

    // chão em grade de 1 unidade, com buraco no lugar do mapa; usa o mesmo material da grama (muda com as estações)
    const N = 2 * R + 1, pos = new Float32Array(N * N * 3), uv = new Float32Array(N * N * 2), idx = [];
    const E = 4;
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const x = i - R, z = j - R, k = j * N + i;
      pos.set([x, altura(x, z), z], k * 3); uv.set([x / E, -z / E], k * 2);
    }
    for (let j = 0; j < N - 1; j++) for (let i = 0; i < N - 1; i++) {
      const cx = i - R + .5, cz = j - R + .5;
      if (Math.abs(cx) < MX && Math.abs(cz) < MZ) continue;
      const a = j * N + i;
      idx.push(a, a + N, a + N + 1, a, a + N + 1, a + 1);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    const cores = new Float32Array(N * N * 3);
    for (let k = 0; k < N * N; k++) {
      const x = pos[k * 3], z = pos[k * 3 + 2], c = corGrama(x, z), molhado = 1 - suave(.4, 1.4, distCanal(x, z)), pedra = penhasco(x, z) > .25 && penhasco(x, z) < CAI.h - .1 ? 1 : 0;
      cores.set([c[0] * (1 - .3 * molhado) * (1 - pedra * .3) + pedra * .1, c[1] * (1 - .38 * molhado) * (1 - pedra * .45) + pedra * .08, c[2] * (1 - .3 * molhado) * (1 - pedra * .2) + pedra * .08], k * 3);
    }
    geo.setAttribute('color', new THREE.BufferAttribute(cores, 3));
    geo.setIndex(idx); geo.computeVertexNormals();
    matCampo = matGrama.clone(); matCampo.color.multiplyScalar(.86);
    const chao = new THREE.Mesh(geo, matCampo); chao.receiveShadow = true; scene.add(chao);
    montarCachoeira(CAI, altura);

    // água dos rios fora do mapa: quatro faixas em volta do mapa, abaixo do nível do campo
    [[0, -(R + MZ) / 2, 2 * R, R - MZ], [0, (R + MZ) / 2, 2 * R, R - MZ], [-(R + MX) / 2, 0, R - MX, 2 * MZ], [(R + MX) / 2, 0, R - MX, 2 * MZ]].forEach(([x, z, w, h]) => {
      const g = new THREE.PlaneGeometry(w, h), u = g.attributes.uv;
      for (let n = 0; n < u.count; n++) u.setXY(n, u.getX(n) * w, u.getY(n) * h);
      const m = new THREE.Mesh(g, matAgua); m.rotation.x = -Math.PI / 2; m.position.set(x, -.07, z); m.receiveShadow = true; scene.add(m);
    });

    // estradas: as avenidas seguem para fora da cidade
    const trechos = [];
    saidas.forEach(o => { for (let d = .5; d < R - 1 - MX; d++) trechos.push([o.x + o.dx * d, o.z + o.dz * d, o.dz !== 0 ? 1 : 0]); });
    const estrada = new THREE.InstancedMesh(new THREE.BoxGeometry(1, .1, 1), matAvenida, trechos.length);
    const o = new THREE.Object3D();
    trechos.forEach(([x, z, vert], n) => { o.position.set(x, -.045, z); o.rotation.set(0, vert ? Math.PI / 2 : 0, 0); o.updateMatrix(); estrada.setMatrixAt(n, o.matrix); });
    estrada.receiveShadow = true; scene.add(estrada);

    // plantações perto da cidade: faixas de cultivo em cores diferentes
    let semente = 7;
    const rand = () => (semente = (semente * 16807) % 2147483647) / 2147483647;
    const CULTIVOS = [['#6E9B3A', '#5C8530'], ['#C9B24A', '#B39A3A'], ['#8A6A4A', '#755A3E'], ['#7FAF45', '#6A9839']];
    const texCultivo = CULTIVOS.map(([a, b]) => canvasTex(64, 64, ctx => {
      for (let y = 0; y < 64; y += 8) { ctx.fillStyle = a; ctx.fillRect(0, y, 64, 5); ctx.fillStyle = b; ctx.fillRect(0, y + 5, 64, 3); }
    }));
    const matCultivo = texCultivo.map(t => { t.wrapS = t.wrapT = THREE.RepeatWrapping; return new THREE.MeshStandardMaterial({ map: t, roughness: 1, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }); });
    const ocupado = [[CAI.cx, CAI.cz, 2.3], [CAI.px, CAI.pz, 1.2], [(xRiacho + CAI.px) / 2, CAI.pz, 1.2]];
    const livre = (x, z, folga) => distMapa(x, z) > folga && distCanal(x, z) > folga && distRua(x, z) > folga && ocupado.every(([ox, oz, or]) => Math.hypot(x - ox, z - oz) > or + folga);

    // Municípios vizinhos (regiao.js): placa de divisa onde cada avenida sai do mapa e, mais adiante, a cidade vizinha
    if (typeof VIZINHOS !== 'undefined') {
      const postesViz = [], calcadasViz = []; // postes e calçadas das ruas dos vizinhos (instanciados no fim)
      const placa = (linhas, fundo, w, h) => {
        const tex = canvasTex(512, Math.round(512 * h / w), (ctx, W, H) => {
          ctx.fillStyle = fundo; ctx.fillRect(0, 0, W, H);
          ctx.strokeStyle = '#fff'; ctx.lineWidth = 10; ctx.strokeRect(12, 12, W - 24, H - 24);
          ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
          linhas.forEach(([txt, tam, y]) => { do ctx.font = `bold ${tam--}px sans-serif`; while (ctx.measureText(txt).width > W - 48 && tam > 12); ctx.fillText(txt, W / 2, H * y); });
        }, true);
        const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthWrite: false }));
        sp.scale.set(w, h, 1); return sp;
      };
      const matPoste = mat('#9E9E9E'), matRuaViz = mat('#77787A');
      saidas.forEach(o => {
        const lado = o.dz < 0 ? 'norte' : o.dx > 0 ? 'leste' : o.dz > 0 ? 'sul' : 'oeste', v = VIZINHOS.find(x => x.lado === lado);
        if (!v) return;
        const [qx, qz] = [o.dz, -o.dx]; // perpendicular à estrada
        // placa verde de divisa na beira da estrada
        const sx = o.x + o.dx * 1.6 + qx * 1.1, sz = o.z + o.dz * 1.6 + qz * 1.1, sy = altura(sx, sz);
        const poste = new THREE.Mesh(new THREE.CylinderGeometry(.03, .03, 1.1, 6), matPoste); poste.position.set(sx, sy + .55, sz); scene.add(poste);
        const pl = placa([['DIVISA MUNICIPAL', 46, .3], [v.nome.toUpperCase(), 84, .66]], '#1B6E3A', 2.2, .75); pl.position.set(sx, sy + 1.45, sz); scene.add(pl);
        ocupado.push([sx, sz, .8]);
        const C = cidadesViz.find(c => c.v === v);
        if (!C) return;
        CENTROS_VIZINHOS[lado] = [C.cx, C.cz];
        montarCidadeVizinha(C);
        ocupado.push([C.cx, C.cz, C.d.raio + 1.5]);
        const [cx, cz] = [C.cx, C.cz];
        const nome = placa([[`${v.icone} ${v.nome}`, 78, .42], [`município vizinho · ${v.habitantes} hab.`, 40, .8]], 'rgba(0,105,92,.88)', 3.4, 1);
        nome.position.set(cx, altura(cx, cz) + v.alto * 2 + 2.4, cz); scene.add(nome);
      });
      function postoDeGasolina(por, a, b) {
        const g = new THREE.Group();
        [[-.35, -.25], [.35, -.25], [-.35, .25], [.35, .25]].forEach(([x, z]) => g.add(caixa(.04, .4, .04, '#ECEFF1', x, 0, z)));
        g.add(caixa(.95, .06, .7, '#C62828', 0, .4, 0)); g.add(caixa(.97, .02, .72, '#FFFFFF', 0, .38, 0));
        [-.18, .18].forEach(x => g.add(caixa(.08, .18, .1, '#FAFAFA', x, 0, 0)));
        g.add(caixa(.5, .32, .4, fachada('#FFFFFF', 2, 1), .1, 0, -.65)); // loja de conveniência
        g.add(caixa(.04, .6, .04, '#9E9E9E', .6, 0, .45)); g.add(caixa(.22, .18, .04, '#C62828', .6, .55, .45));
        g.traverse(m => { if (m.isMesh) m.castShadow = true; });
        por(g, a, b);
      }
      // Carros, ônibus, trator e pedestres circulando; fumaça, guindastes e barcos trabalhando
      function vidaNaCidade(C, segs, extras) {
        const N = { portoNovo: [26, 34, 2], serraAlta: [6, 12, 0], ribeirao: [8, 18, 1], campoBelo: [4, 8, 0] }[C.v.id] || [4, 6, 0];
        const coresCarro = ['#E53935', '#1E88E5', '#FAFAFA', '#212121', '#9E9E9E', '#FDD835', '#43A047', '#6D4C41'];
        const moveis = [];
        const novo = (obj, vel, lateral) => {
          if (!segs.length) return;
          const seg = segs[Math.floor(rand() * segs.length)], [A, B] = seg, len = Math.hypot(B[0] - A[0], B[1] - A[1]);
          scene.add(obj); moveis.push({ obj, seg, len, s: rand() * len, ida: rand() < .5, vel, lateral, fase: rand() * 6 });
        };
        for (let k = 0; k < N[0]; k++) {
          const trator = C.v.id === 'campoBelo' && k === 0, g = new THREE.Group();
          if (trator) {
            g.add(caixa(.22, .1, .13, '#2E7D32', 0, .04)); g.add(caixa(.09, .1, .1, '#263238', -.05, .14));
            [-.07, .07].forEach(z => { const r = malha(new THREE.CylinderGeometry(.07, .07, .04, 10), mat('#212121'), -.08, .07, z); r.rotation.x = Math.PI / 2; g.add(r); });
          } else { g.add(caixa(.26, .07, .13, coresCarro[k % coresCarro.length], 0, .02)); g.add(caixa(.14, .06, .115, '#37474F', -.01, .09)); g.add(caixa(.012, .025, .1, matLampada, .131, .04)); } // faróis acendem à noite
          g.traverse(m => { if (m.isMesh) m.castShadow = true; });
          novo(g, trator ? .12 : .45 + rand() * .3, .08);
        }
        for (let k = 0; k < N[2]; k++) { const bus = new THREE.Group(); bus.add(caixa(.5, .15, .15, '#FBC02D', 0, .02)); bus.add(caixa(.48, .05, .155, '#37474F', 0, .1)); novo(bus, .35, .08); }
        const roupas = ['#E53935', '#1E88E5', '#FDD835', '#43A047', '#8E24AA', '#FF7043', '#26A69A', '#ECEFF1'], peles = ['#F1C27D', '#C68642', '#8D5524', '#E0AC69'];
        for (let k = 0; k < N[1]; k++) {
          const p = new THREE.Group(); p.add(cilindro(.022, .028, .09, roupas[k % roupas.length], 0, .02)); p.add(malha(new THREE.SphereGeometry(.022, 8, 6), mat(peles[k % peles.length]), 0, .13, 0));
          novo(p, .06 + rand() * .05, .22);
        }
        const puffs = extras.fumaca.flatMap(([x, y, z, esc]) => Array.from({ length: 5 }, (_, i) => {
          const b = new THREE.Mesh(new THREE.SphereGeometry(.12 * esc, 8, 6), new THREE.MeshStandardMaterial({ color: '#E0E0E0', transparent: true, opacity: .6, roughness: 1, depthWrite: false }));
          scene.add(b); return { b, x, y, z, esc, i };
        }));
        const chao = (x, z) => C.ponte && Math.abs(z - C.ponte.z) < .35 && x > C.ponte.x0 && x < C.ponte.x1 ? .062 : altura(x, z); // na ponte, em cima do tabuleiro
        // fim da rua: segue por outra rua que passa ali (esquina); só faz o retorno se a rua não tiver saída
        function dobrarEsquina(m) {
          const fim = m.s > m.len, [A, B] = m.seg, P = fim ? B : A, op = [];
          for (const g of segs) {
            if (g === m.seg) continue;
            const [G, H] = g, len = Math.hypot(H[0] - G[0], H[1] - G[1]), k = ((P[0] - G[0]) * (H[0] - G[0]) + (P[1] - G[1]) * (H[1] - G[1])) / (len * len);
            if (k < -.05 || k > 1.05) continue;
            if (Math.hypot(P[0] - G[0] - (H[0] - G[0]) * k, P[1] - G[1] - (H[1] - G[1]) * k) < .3) op.push([g, len, Math.max(0, Math.min(len, k * len))]);
          }
          if (!op.length) { m.s = Math.max(0, Math.min(m.len, m.s)); m.ida = !m.ida; return; }
          const [g, len, s0] = op[Math.floor(Math.random() * op.length)];
          m.seg = g; m.len = len; m.s = s0;
          m.ida = s0 < .3 ? true : s0 > len - .3 ? false : Math.random() < .5;
        }
        let ultimo = null;
        animados.push(t => {
          const dt = ultimo === null ? 0 : Math.min(.1, t - ultimo); ultimo = t;
          if (reduzido) return;
          for (const m of moveis) {
            m.s += m.vel * dt * (m.ida ? 1 : -1);
            if (m.s > m.len || m.s < 0) dobrarEsquina(m);
            const [A, B] = m.seg, ux = (B[0] - A[0]) / m.len, uz = (B[1] - A[1]) / m.len, sentido = m.ida ? 1 : -1;
            const x = A[0] + ux * m.s - uz * m.lateral * sentido, z = A[1] + uz * m.s + ux * m.lateral * sentido;
            m.obj.position.set(x, chao(x, z) + .012 + (m.lateral > .2 ? Math.abs(Math.sin(t * 9 + m.fase)) * .01 : 0), z);
            const alvo = Math.atan2(-uz * sentido, ux * sentido);
            if (m.rot === undefined) m.rot = alvo;
            m.rot += Math.atan2(Math.sin(alvo - m.rot), Math.cos(alvo - m.rot)) * Math.min(1, dt * 7); // vira suave na esquina
            m.obj.rotation.y = m.rot;
          }
          puffs.forEach(({ b, x, y, z, esc, i }) => {
            const f = (t * .25 + i / 5) % 1;
            b.position.set(x + f * .5 * esc, y + f * 1.2 * esc, z + f * .2); b.scale.setScalar(.6 + f * 1.8); b.material.opacity = .55 * (1 - f);
          });
          extras.guindastes.forEach(({ partes, fase }) => {
            const px = -.4 + (Math.sin(t * .25 + fase) * .5 + .5) * 1.1, sobe = Math.max(0, Math.sin(t * .5 + fase)) * .5;
            partes.forEach((p, k) => { p.position.x = px; if (k === 2) p.position.y = .36 + sobe; if (k === 1) { p.scale.y = 1 - sobe / 1.3; p.position.y = 1.5 - .9 * p.scale.y; } });
          });
          extras.barcos.forEach(o => {
            const z = o.z0 + Math.sin(t * .05 + o.fase) * 1.6, vz = Math.cos(t * .05 + o.fase);
            o.barco.position.set(o.xRio(z) + o.lado, -.12 + Math.sin(t * 1.5 + o.fase) * .012, z);
            o.barco.rotation.y = Math.atan2(vz, 0) * -1 + Math.sin(t * .7 + o.fase) * .05; // proa para onde vai
          });
        });
      }
      function montarCidadeVizinha(C) {
        const { v, d, u, s } = C;
        const ponto = (a, b) => [C.cx + u[0] * a + s[0] * b, C.cz + u[1] * a + s[1] * b];
        const ang = Math.atan2(-u[1], u[0]); // gira os objetos para acompanhar a estrada
        const livreAqui = (x, z, f = .7) => distRua(x, z) > f + .4 && distCanal(x, z) > f;
        const por = (obj, a, b, rot = 0, dy = 0) => {
          const [x, z] = ponto(a, b);
          obj.position.set(x, altura(x, z) + dy, z); obj.rotation.y = ang + rot; scene.add(obj); return obj;
        };
        const grupo = (...partes) => { const g = new THREE.Group(); partes.forEach(p => g.add(p)); g.traverse(m => { if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; } }); return g; };
        // o que já ocupa cada pedaço da cidade (casas, igreja, estádio...): nada é posto por cima de outra coisa
        const ocup = [];
        const marca = (a, b, r) => ocup.push([a, b, r]);
        const livreLocal = (a, b, r) => ocup.every(([oa, ob, or]) => Math.hypot(a - oa, b - ob) > r + or) && ruas.every(([[a0, b0], [a1, b1]]) => distSeg(a, b, a0, b0, a1, b1) > r + .2);
        const distSeg = (pa, pb, a0, b0, a1, b1) => { const da = a1 - a0, db = b1 - b0, l2 = da * da + db * db || 1, k = Math.max(0, Math.min(1, ((pa - a0) * da + (pb - b0) * db) / l2)); return Math.hypot(pa - a0 - da * k, pb - b0 - db * k); };
        // gira o objeto para a frente (eixo z local) olhar na direção (da, db) da cidade
        const virar = (obj, da, db) => { obj.rotation.y = Math.atan2(u[0] * da + s[0] * db, u[1] * da + s[1] * db); return obj; };
        const calcadas = [];
        const casa = (w, dd, h, parede, telha, cols = 2) => grupo(caixa(w, h, dd, fachada(parede, cols, 1)), duasAguas(w * 1.12, h * .55, dd * 1.1, telha, h));
        const igreja = (parede, enfeite) => {
          const g = grupo(caixa(.9, .75, 1.5, fachada(parede, 2, 1)), duasAguas(1, .45, 1.55, enfeite, .75),
            caixa(.42, 1.7, .42, mat(parede), 0, 0, .7), cilindro(0, .3, .55, enfeite, 0, 1.7, .7, 4), caixa(.03, .3, .03, '#ECEFF1', 0, 2.25, .7), caixa(.16, .03, .03, '#ECEFF1', 0, 2.38, .7));
          return g;
        };
        const rua = (a0, b0, a1, b1, larg = .34, solto = false, ponte = false) => { // trecho reto de rua no chão (só dentro da cidade, salvo a ligação com a estrada)
          const n = Math.max(1, Math.round(Math.hypot(a1 - a0, b1 - b0) / .5));
          let ini = null, ult = null;
          const fecha = () => { if (ini && ult && Math.hypot(ini[0] - ult[0], ini[1] - ult[1]) > .9) ruas.push([ini, ult]); ini = ult = null; };
          for (let k = 0; k <= n; k++) {
            const a = a0 + (a1 - a0) * k / n, b = b0 + (b1 - b0) * k / n, [x, z] = ponto(a, b);
            if (ponte && distCanal(x, z) < .5) { if (!ini) ini = [a, b]; ult = [a, b]; continue; } // sobre a ponte
            if (distCanal(x, z) < .5 || (!solto && Math.hypot(a, b) > R + (d.extra || 1.2) - .3)) { fecha(); continue; }
            // na subida da serra a rua acompanha o morro em rampa, sem degraus soltos
            const yaw = ang + (a1 - a0 === 0 ? Math.PI / 2 : 0), dx = Math.cos(yaw) * .28, dz = -Math.sin(yaw) * .28;
            const h1 = altura(x - dx, z - dz), h2 = altura(x + dx, z + dz);
            const m = caixa(.6, .02, larg, matRuaViz); m.position.set(x, (h1 + h2) / 2 + .005 - .01, z); m.rotation.y = yaw; m.rotateZ(Math.atan2(h2 - h1, .56)); m.receiveShadow = true; scene.add(m);
            if (!solto || v.id === 'ribeirao') calcadas.push([a, b, a1 - a0 === 0]);
            if (!ini) ini = [a, b]; ult = [a, b];
            if (k % 3 === 1) { // poste de luz na calçada (acende à noite)
              const lado = k % 2 ? 1 : -1, [px, pz] = a1 - a0 === 0 ? ponto(a + .3 * lado, b) : ponto(a, b + .3 * lado);
              if (distRua(px, pz) > .5) postesViz.push([px, altura(px, pz), pz]);
            }
          }
          fecha();
        };
        const ruas = [];
        const extras = { fumaca: [], guindastes: [], barcos: [] };
        const R = d.raio;
        // ligação com a estrada e posto de gasolina na entrada da cidade
        const LIG = v.id === 'ribeirao' ? -1.1 : 0;
        C.ligacao = LIG;
        rua(LIG, -d.lat + .6, LIG, v.id === 'ribeirao' ? R : 0, .4, true, v.id === 'ribeirao');
        postoDeGasolina(por, LIG + .95, -d.lat + 1.6); marca(LIG + .95, -d.lat + 1.6, .7);
        if (v.id === 'portoNovo') {
          const vidros = [['#5E8FB5', '#9FC3DD'], ['#4E7D73', '#8FC1B5'], ['#6C7A89', '#AFC0CF'], ['#3F5F7F', '#7FA9C4']];
          const mats = [...vidros.map(([c, vd]) => fachada(c, 3, 9, { parede: 'vidro', vidro: vd })), fachada('#E8E2D6', 3, 9), fachada('#C9B79C', 3, 9), fachada('#B5654A', 3, 8, { parede: 'tijolo' })];
          for (let a = -R; a <= R; a += 2.5) rua(a, -R * .9, a, R * .9);
          for (let b = -R * .9; b <= R * .9; b += 2.5) rua(-R, b, R, b);
          let maisAlto = null;
          for (let a = -R + 1.25; a < R; a += 2.5) for (let b = -R * .9 + 1.25; b < R * .9; b += 2.5) for (const [da, db] of [[-.5, -.5], [.5, -.5], [-.5, .5], [.5, .5]]) {
            const aa = a + da * 1.05, bb = b + db * 1.05, [x, z] = ponto(aa, bb), dc = Math.hypot(aa, bb) / R;
            if (dc > 1 || !livreAqui(x, z) || rand() < .08 || (Math.abs(aa + 1.25) < 1.2 && Math.abs(bb - 3.75) < 1.2)) continue;
            if (dc > .78) { // comércio de rua: lojas com toldo colorido
              const cor = ['#FFE0B2', '#F8BBD0', '#C8E6C9', '#FFF9C4', '#D1C4E9'][Math.floor(rand() * 5)], toldo = ['#E53935', '#1E88E5', '#43A047', '#FB8C00', '#8E24AA'][Math.floor(rand() * 5)];
              const loja = por(grupo(caixa(.85, .42, .8, fachada(cor, 3, 1)), caixa(.88, .03, .2, toldo, 0, .3, .48), caixa(.5, .1, .02, '#FFFFFF', 0, .45, .41)), aa, bb, 0, -.03);
              if (rand() < .5) virar(loja, Math.sign(da), 0); else virar(loja, 0, Math.sign(db)); // toldo para a calçada
              marca(aa, bb, .5);
              continue;
            }
            const h = .7 + 7.5 * Math.pow(Math.max(0, 1 - dc), 1.6) * (.55 + rand() * .7), w = .72 + rand() * .2, dd = .72 + rand() * .2;
            const torre = grupo(caixa(w, h, dd, mats[Math.floor(rand() * mats.length)]), caixa(w * .7, .18, dd * .7, '#8A8F94', 0, h));
            if (h > 4 && rand() < .5) torre.add(caixa(w * .55, h * .18, dd * .55, mats[0], 0, h)); // torre escalonada
            por(torre, aa, bb, 0, -.03); marca(aa, bb, .5);
            if (!maisAlto || h > maisAlto.h) maisAlto = { torre, h };
          }
          if (maisAlto) { // antena com luz vermelha no prédio mais alto
            maisAlto.torre.add(cilindro(.02, .03, 1.4, '#B0BEC5', 0, maisAlto.h + .18));
            maisAlto.torre.add(malha(new THREE.SphereGeometry(.06, 8, 6), new THREE.MeshBasicMaterial({ color: '#FF3D00' }), 0, maisAlto.h + 1.6, 0));
          }
          // estádio, porto de contêineres com guindastes e chaminés da zona industrial
          const [ex, ez] = ponto(-R * .2, R + 2.2);
          if (livreAqui(ex, ez, 2)) {
            por(grupo(cilindro(1.9, 2.1, .55, '#ECEFF1', 0, 0, 0, 28), cilindro(1.45, 1.45, .57, '#4CAF50', 0, 0, 0, 28), caixa(1.4, .58, .9, '#66BB6A')), -R * .2, R + 2.2);
            marca(-R * .2, R + 2.2, 2.2);
          }
          const coresCont = ['#E53935', '#1E88E5', '#FB8C00', '#43A047', '#8E24AA', '#FDD835'];
          for (let k = 0; k < 18; k++) {
            const a = R + 1.4 + (k % 6) * .62, b = -R * .5 + Math.floor(k / 6) * .34;
            for (let andar = 0; andar < 1 + (k * 7) % 3; andar++) por(caixa(.58, .24, .26, coresCont[(k + andar) % 6]), a, b, 0, andar * .24);
          }
          for (const b of [-R * .5 - .5, -R * .5 + 1.3]) {
            const carro = caixa(.3, .25, .3, '#455A64', -.4, 1.5, 0), cabo = caixa(.02, .9, .02, '#263238', -.4, .6, 0), carga = caixa(.58, .24, .26, coresCont[Math.floor(rand() * 6)], -.4, .36, 0);
            const gu = grupo(caixa(.08, 1.7, .08, '#F57C00', -.9, 0, 0), caixa(.08, 1.7, .08, '#F57C00', .9, 0, 0), caixa(2.4, .12, .14, '#F57C00', .2, 1.7, 0), carro, cabo, carga);
            por(gu, R + 2.9, b, Math.PI / 2);
            extras.guindastes.push({ partes: [carro, cabo, carga], fase: rand() * 6 });
          }
          [[R + 1, R * .6], [R + 1.8, R * .4]].forEach(([a, b]) => { const ch = por(grupo(cilindro(.16, .22, 2.4, '#B0BEC5'), cilindro(.17, .17, .25, '#E53935', 0, 1.9), cilindro(.17, .17, .25, '#E53935', 0, 1.4)), a, b); extras.fumaca.push([ch.position.x, ch.position.y + 2.45, ch.position.z, 1.4]); });
          // parque arborizado com lago num quarteirão perto do centro
          por(caixa(2, .02, 2, '#7CB342'), -1.25, 3.75);
          por(cilindro(.5, .5, .03, '#4FC3F7', 0, 0, 0, 20), -1.25, 3.75);
          [[-.7, -.7], [.7, -.7], [-.7, .7], [.7, .7], [0, -.8], [-.85, 0]].forEach(([x, z]) => por(arvore(0, .8), -1.25 + x, 3.75 + z));
          // árvores nas calçadas
          marca(-1.25, 3.75, 1.1);
          for (let a = -R + 1; a < R; a += 1.25) for (const b of [-R * .9 + 2.5 - .36, R * .9 - 2.5 + .36]) { const [x, z] = ponto(a, b); if (livreAqui(x, z, .4) && ocup.every(([oa, ob, or]) => Math.hypot(a - oa, b - ob) > or + .15) && rand() < .7) por(arvore(0, .55), a, b); }
        } else if (v.id === 'serraAlta') {
          // praça com a igreja no alto, chalés de madeira em volta e araucárias
          por(caixa(1.8, .02, 1.8, '#BCAAA4'), 0, 0);
          por(igreja('#F5F0E6', '#5D4037'), 0, -.2, Math.PI); marca(0, 0, 1.1);
          const madeiras = ['#8D6E63', '#A1887F', '#795548', '#BCAAA4', '#FFF3E0'];
          rua(-R, 1.6, R, 1.6); rua(-R, -1.6, R, -1.6);
          let n = 0;
          for (let k = 0; k < 220 && n < 28; k++) {
            const ang2 = rand() * Math.PI * 2, r = 1.9 + rand() * (R - 1.6), a = Math.cos(ang2) * r, b = Math.sin(ang2) * r, [x, z] = ponto(a, b);
            if (!livreAqui(x, z) || !livreLocal(a, b, .42)) continue;
            const ch = virar(por(casa(.62, .5, .42 + rand() * .15, madeiras[n % madeiras.length], '#4E342E'), a, b), 0, Math.abs(b - 1.6) < Math.abs(b + 1.6) ? Math.sign(1.6 - b) : Math.sign(-1.6 - b)); n++;
            marca(a, b, .42);
            if (n % 4 === 1) { // fogão a lenha: a fumaça sai da chaminé
              const chamine = caixa(.08, .3, .08, '#8D6E63', .15, .45, .1); ch.add(chamine); ch.updateMatrixWorld(true);
              const w = chamine.localToWorld(new THREE.Vector3(0, .32, 0)); extras.fumaca.push([w.x, w.y, w.z, .6]);
            }
          }
          for (let k = 0; k < 26; k++) {
            const ang2 = rand() * Math.PI * 2, r = R * .6 + rand() * R * .8, a = Math.cos(ang2) * r, b = Math.sin(ang2) * r, [x, z] = ponto(a, b);
            if (livreAqui(x, z, 1) && livreLocal(a, b, .3)) { por(arvore(4, 1.1 + rand() * .5), a, b); marca(a, b, .3); }
          }
          { const [x, z] = ponto(R + 2.5, R * .8); if (livreAqui(x, z, 1)) por(grupo(caixa(.12, 2.4, .12, '#ECEFF1'), caixa(.5, .08, .08, '#ECEFF1', 0, 2.1), caixa(.12, .12, .12, '#E53935', 0, 2.4)), R + 2.5, R * .8); } // torre de rádio no morro, fora da vila
        } else if (v.id === 'ribeirao') {
          // casario colorido dos dois lados do rio, igreja na praça, caixa-d'água, ponte e barcos de pesca
          const cores = ['#FF7043', '#29B6F6', '#FFCA28', '#AB47BC', '#66BB6A', '#EC407A', '#FFFFFF', '#26A69A'];
          por(caixa(1.6, .02, 1.8, '#D7CCC8'), 0, .3);
          por(igreja('#FFFFFF', '#1976D2'), 0, .3, Math.PI / 2); marca(0, .3, 1);
          for (let a = -R; a <= R; a += 2.2) if (Math.abs(a - LIG) > .1) rua(a, -d.lat + .6, a, R, .34, true);
          let n = 0;
          for (let a = -R + .5; a <= R; a += .72) for (const b of [-R + .6, -R / 2 + .4, .9, 2.1, R / 2 + 1, R - .4]) {
            const aa = a + (rand() - .5) * .12, bb = b + (rand() - .5) * .2, [x, z] = ponto(aa, bb), resto = (aa + R) % 2.2;
            if (!livreAqui(x, z, .75) || resto < .5 || resto > 1.7 || !livreLocal(aa, bb, .33) || rand() < .15) continue;
            virar(por(casa(.5, .5, .36 + rand() * .14, cores[n++ % cores.length], ['#C8643C', '#B4502F', '#9A5B3C'][n % 3]), aa, bb), resto < 1.1 ? -1 : 1, 0); // de frente para a rua
            marca(aa, bb, .33);
          }
          for (let k = 0; k < 30; k++) { const a = (rand() - .5) * 2 * R, b = (rand() - .5) * 2 * R, [x, z] = ponto(a, b); if (livreAqui(x, z, .6) && distCanal(x, z) < 1.6 && livreLocal(a, b, .25)) { por(arvore(3, .9), a, b); marca(a, b, .25); } } // coqueiros na beira do rio
          por(grupo(...[[-.25, -.25], [.25, -.25], [-.25, .25], [.25, .25]].map(([x, z]) => caixa(.05, 1.3, .05, '#90A4AE', x, 0, z)), cilindro(.42, .42, .55, '#E0E0E0', 0, 1.3, 0, 18), cilindro(0, .44, .18, '#B0BEC5', 0, 1.85, 0, 18)), R * .7, -R * .6);
          // rio que sai da cidade para o sul: ponte e barcos
          const z0 = MZ, x0 = posX(CURSO_RIO[ALTURA - 1]), meandro = t => 3 + 3 * Math.sin(t * .06 + .5);
          const xRio = z => x0 + suave(0, 10, z - z0) * meandro(z - z0);
          const zp = ponto(LIG, 0)[1], xp = xRio(zp); // a ponte continua a rua que vem da estrada
          const ponte = grupo(caixa(2.8, .1, .5, '#9E9E9E'), caixa(2.8, .12, .04, '#ECEFF1', 0, .1, .24), caixa(2.8, .12, .04, '#ECEFF1', 0, .1, -.24));
          ponte.position.set(xp, -.04, zp); scene.add(ponte);
          C.ponte = { x0: xp - 1.4, x1: xp + 1.4, z: zp };
          [-3.4, -2.4, 1.8, 3.4].forEach((dz, k) => {
            const z = C.cz + dz, x = xRio(z) + (k % 2 ? .35 : -.35);
            const barco = grupo(caixa(.55, .12, .2, ['#E53935', '#1E88E5', '#FFFFFF', '#FFB300'][k], 0, 0, 0), caixa(.18, .14, .14, '#ECEFF1', -.1, .12, 0));
            barco.position.set(x, -.12, z); barco.rotation.y = Math.PI / 2 + (rand() - .5) * .5; scene.add(barco);
            extras.barcos.push({ barco, z0: z, fase: rand() * 6, lado: k % 2 ? .35 : -.35, xRio });
          });
        } else if (v.id === 'campoBelo') {
          // vilarejo pequeno com igreja, e em volta lavouras, silos, celeiro e casas de sítio
          por(caixa(1.4, .02, 1.4, '#D7CCC8'), 0, 0);
          por(igreja('#FFF8E1', '#8D6E63'), 0, .1, Math.PI); marca(0, .2, 1);
          rua(-R, -1.2, R, -1.2);
          [[-1.8, 1.7], [-.6, 2], [.6, 2], [1.8, 1.7], [-1.6, -2], [0, -2.1], [1.6, -2]].forEach(([a, b], k) => { if (livreLocal(a, b, .35)) { virar(por(casa(.55, .48, .4, ['#FFF3E0', '#E8F5E9', '#FFFDE7', '#F1E3C8'][k % 4], '#B4502F'), a, b), 0, b > 0 ? -1 : 1); marca(a, b, .35); } });
          // silos e armazém de grãos
          for (let k = 0; k < 4; k++) por(grupo(cilindro(.34, .34, 1.5, '#CFD8DC'), cilindro(0, .36, .35, '#B0BEC5', 0, 1.5)), R * .6 + (k % 2) * .8, -R * .6 + Math.floor(k / 2) * .8);
          por(grupo(caixa(.3, 2.3, .3, '#B0BEC5'), caixa(.5, .3, .5, '#90A4AE', 0, 2.3)), R * .6 + 1.7, -R * .6 + .4);
          // celeiro vermelho e casa da fazenda
          por(grupo(caixa(1.1, .7, 1.5, fachada('#B23A2E', 2, 1)), duasAguas(1.2, .55, 1.55, '#6D4C41', .7), caixa(.5, .45, .02, '#FFFFFF', 0, .05, .76)), -R * .6, R * .55);
          // gado no pasto, cercado
          for (let k = 0; k < 7; k++) {
            const a = -R * .6 + (rand() - .5) * 2.6, b = R * .55 - 1.3 - rand() * 1.8, [x, z] = ponto(a, b);
            if (livreAqui(x, z, .5)) por(grupo(caixa(.24, .13, .11, k % 3 ? '#FAFAFA' : '#6D4C41', 0, .07), caixa(.08, .09, .08, '#4E342E', .15, .14), ...[[-.08, -.04], [-.08, .04], [.08, -.04], [.08, .04]].map(([px, pz]) => caixa(.025, .07, .025, '#3E2723', px, 0, pz))), a, b, rand() * 6.3);
          }
          // cerca fechada em volta do pasto
          const [ca0, ca1, cb0, cb1] = [-R * .6 - 1.5, -R * .6 + 1.5, R * .55 - 3.4, R * .55 - .9];
          const mourao = (a, b, giro) => { const [x, z] = ponto(a, b); if (livreAqui(x, z, .3)) por(grupo(caixa(.03, .16, .03, '#8D6E63'), caixa(.26, .02, .02, '#A1887F', 0, .12)), a, b, giro); };
          for (let a = ca0; a <= ca1 + .01; a += .25) { mourao(a, cb0, 0); mourao(a, cb1, 0); }
          for (let b = cb0 + .25; b < cb1; b += .25) { mourao(ca0, b, Math.PI / 2); mourao(ca1, b, Math.PI / 2); }
          por(casa(.8, .6, .45, '#FFFFFF', '#B4502F'), -R * .6 + 2.4, R * .55 + .3); // sede da fazenda, ao lado do celeiro
          // lavouras em faixas
          [[R * .55, R * .55, 2.6, 2], [-R * .55, -R * .55, 2.4, 2.2], [0, R * .9 + .4, 3, 1.4], [R * .9, 0, 1.6, 2.4]].forEach(([a, b, w, h], k) => {
            const [x, z] = ponto(a, b);
            if (!livreAqui(x, z, 1)) return;
            const g = new THREE.PlaneGeometry(w, h), uvs = g.attributes.uv;
            for (let n = 0; n < uvs.count; n++) uvs.setXY(n, uvs.getX(n) * w / 2, uvs.getY(n) * h / 2);
            const m = new THREE.Mesh(g, matCultivo[k % matCultivo.length]); m.rotation.set(-Math.PI / 2, 0, ang); m.position.set(x, altura(x, z) + .004, z); m.receiveShadow = true; scene.add(m);
          });
          for (let k = 0; k < 10; k++) { const a = (rand() - .5) * 2 * R, b = (rand() - .5) * 2 * R, [x, z] = ponto(a, b); if (livreAqui(x, z, 1) && Math.hypot(a, b) > 2.5) por(arvore(0, 1 + rand() * .4), a, b); }
        }
        calcadas.forEach(([a, b, vert]) => [-1, 1].forEach(lado => {
          const pa = vert ? a + .24 * lado : a, pb = vert ? b : b + .24 * lado;
          if (ruas.some(([[a0, b0], [a1, b1]]) => distSeg(pa, pb, a0, b0, a1, b1) < .2)) return; // esquina: a calçada não passa por cima da outra rua
          const [x, z] = ponto(pa, pb);
          if (distRua(x, z) > .6 && distCanal(x, z) > .5) calcadasViz.push([x, altura(x, z) + .012, z, ang + (vert ? Math.PI / 2 : 0)]);
        }));
        vidaNaCidade(C, ruas.map(([[a0, b0], [a1, b1]]) => [ponto(a0, b0), ponto(a1, b1)]), extras);
      }
      // ── Estradas entre as cidades: rotas, trânsito intermunicipal e a viagem do jogador ──
      const IDX_LADO = { norte: 0, leste: 1, sul: 2, oeste: 3 }, CRUZ_V = LINHA_RUA * LARGURA + COLUNA_RUA;
      const fazerRota = pts => { const cum = [0]; for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1])); return { pts, cum, total: cum[cum.length - 1] }; };
      const naRota = (r, s, dir) => { // posição na rota, na faixa da direita de quem anda no sentido dir
        s = Math.max(0, Math.min(r.total, s));
        let i = 1; while (i < r.cum.length - 1 && r.cum[i] < s) i++;
        const A = r.pts[i - 1], B = r.pts[i], L = (r.cum[i] - r.cum[i - 1]) || 1, f = (s - r.cum[i - 1]) / L;
        const dx = (B[0] - A[0]) / L * dir, dz = (B[1] - A[1]) / L * dir, lat = dir > 0 ? A[2] : B[2];
        const x = A[0] + (B[0] - A[0]) * f - dz * lat, z = A[1] + (B[1] - A[1]) * f + dx * lat;
        return { x, y: altura(x, z) + .014, z, yaw: Math.atan2(-dz, dx) };
      };
      const veiculo = (cor, tipo) => {
        const g = new THREE.Group();
        if (tipo === 'caminhao') { g.add(caixa(.42, .17, .15, '#ECEFF1', -.07, .02)); g.add(caixa(.13, .13, .14, cor, .21, .02)); g.add(caixa(.02, .05, .12, '#37474F', .28, .09)); }
        else if (tipo === 'onibus') { g.add(caixa(.55, .16, .15, cor, 0, .02)); g.add(caixa(.53, .05, .155, '#37474F', 0, .11)); g.add(caixa(.4, .02, .03, '#FFFFFF', 0, .06, .077)); }
        else { g.add(caixa(.27, .07, .13, cor, 0, .02)); g.add(caixa(.14, .06, .115, '#37474F', -.01, .09)); }
        g.add(caixa(.012, .025, .1, matLampada, tipo === 'caminhao' ? .28 : tipo === 'onibus' ? .276 : .136, .04)); // faróis
        g.traverse(m => { if (m.isMesh) m.castShadow = true; });
        return g;
      };
      const intermunicipais = [];
      cidadesViz.forEach(C => {
        const L = C.ligacao || 0, o = C.o, lat = C.d.lat;
        const pv = (a, b) => [C.cx + C.u[0] * a + C.s[0] * b, C.cz + C.u[1] * a + C.s[1] * b];
        let av = [];
        ['h', 'v'].forEach(e => {
          const tl = caminhoAvenida(e);
          if (av.length) return;
          if (ladoBorda(tl[0]) === IDX_LADO[C.v.lado]) av = tl.slice();
          else if (ladoBorda(tl[tl.length - 1]) === IDX_LADO[C.v.lado]) av = tl.slice().reverse();
        });
        const k = av.indexOf(CRUZ_V); if (k >= 0) av = av.slice(0, k + 1);
        const cidade = [[...pv(L, 0), .08], [...pv(L, -lat + .6), .08], [...pv(L, -lat), .24]];
        ROTAS_VIZ[C.v.lado] = cidade.concat([[o.x, o.z, .24]], av.map(i => [...centroLote(i), .24]));
        // trânsito entre a cidade vizinha e a sua: some onde os carros das avenidas também somem (10,5 lotes fora do mapa)
        const r = fazerRota(cidade.concat([[o.x + C.u[0] * 10.5, o.z + C.u[1] * 10.5, .24]]));
        const frota = C.v.id === 'portoNovo' ? [['#1E88E5', 'carro'], ['#E53935', 'caminhao'], ['#FAFAFA', 'carro'], ['#00897B', 'onibus', true], ['#FB8C00', 'caminhao']]
          : [['#43A047', 'carro'], ['#FDD835', 'carro'], ['#6D4C41', 'caminhao']];
        frota.forEach(([cor, tipo, linha], n) => {
          const obj = veiculo(cor, tipo); obj.visible = false; scene.add(obj);
          intermunicipais.push({ obj, r, s: rand() * r.total, dir: n % 2 ? 1 : -1, espera: 0, vel: tipo === 'carro' ? 1.5 : 1.1, linha });
        });
      });
      let ultimoT = null;
      animados.push(t => {
        const dt = ultimoT === null ? 0 : Math.min(.1, t - ultimoT); ultimoT = t;
        if (!reduzido) for (const m of intermunicipais) {
          // a linha intermunicipal de ônibus só roda com a parceria assinada (painel Região)
          if (m.linha && !(typeof parceriaAtiva === 'function' && parceriaAtiva('transporte'))) { m.obj.visible = false; continue; }
          if (m.espera > 0) { m.espera -= dt; m.obj.visible = false; continue; }
          m.s += m.vel * dt * m.dir;
          if (m.s >= m.r.total) { m.s = m.r.total; m.dir = -1; m.espera = 2 + Math.random() * 5; m.obj.visible = false; continue; } // entrou na sua cidade
          if (m.s <= 0) { m.s = 0; m.dir = 1; m.espera = 3 + Math.random() * 6; m.obj.visible = false; continue; }      // estacionou na praça
          const q = naRota(m.r, m.s, m.dir); m.obj.visible = true; m.obj.position.set(q.x, q.y, q.z); m.obj.rotation.y = q.yaw;
        }
        if (viagem) {
          const v = viagem, falta = v.r.total - v.s;
          v.s += dt * (v.s < 1.2 || falta < 2.2 ? 1.1 : 3.4); // devagar na cidade, mais rápido na estrada
          const q = naRota(v.r, v.s, 1);
          v.obj.position.set(q.x, q.y, q.z);
          v.rot = v.rot === undefined ? q.yaw : v.rot + Math.atan2(Math.sin(q.yaw - v.rot), Math.cos(q.yaw - v.rot)) * Math.min(1, dt * 6);
          v.obj.rotation.y = v.rot;
          if (v.s >= v.r.total) {
            const seguindo = passeioRua && passeioRua.obj === v.obj;
            viagem = null; scene.remove(v.obj);
            if (seguindo) sairDoPasseio();
            dispatchEvent(new CustomEvent('viagem-fim', { detail: { origem: v.origem, destino: v.destino } }));
          }
        }
      });
      // o jogador viaja: de casa ('casa') ou de um vizinho (pelo lado) até outro
      iniciarViagem = (origem, destino) => {
        if (viagem || origem === destino) return false;
        const ida = origem === 'casa' ? [] : ROTAS_VIZ[origem], volta = destino === 'casa' ? [] : ROTAS_VIZ[destino];
        if (!ida || !volta) return false;
        const pts = ida.concat(volta.slice().reverse().slice(ida.length ? 1 : 0));
        if (pts.length < 2) return false;
        const obj = veiculo('#1565C0', 'carro');
        obj.add(caixa(.06, .04, .06, '#FFD600', -.01, .15)); // luzinha no teto: o carro do prefeito
        viagem = { obj, r: fazerRota(pts), s: 0, origem, destino };
        const q = naRota(viagem.r, 0, 1); obj.position.set(q.x, q.y, q.z); obj.rotation.y = viagem.rot = q.yaw;
        scene.add(obj);
        entrarNoPasseio('carro'); // a câmera vai atrás do carro
        return true;
      };
      if (calcadasViz.length) {
        const cal = new THREE.InstancedMesh(new THREE.BoxGeometry(.6, .025, .12), mat('#CFCBC4'), calcadasViz.length);
        const o3 = new THREE.Object3D();
        calcadasViz.forEach(([x, y, z, r], k) => { o3.position.set(x, y, z); o3.rotation.set(0, r, 0); o3.updateMatrix(); cal.setMatrixAt(k, o3.matrix); });
        cal.receiveShadow = true; scene.add(cal);
      }
      if (postesViz.length) {
        const haste = new THREE.InstancedMesh(new THREE.CylinderGeometry(.012, .016, .34, 5).translate(0, .17, 0), mat('#546E7A'), postesViz.length);
        const luz = new THREE.InstancedMesh(new THREE.SphereGeometry(.03, 6, 5), matLampada, postesViz.length);
        const o2 = new THREE.Object3D();
        postesViz.forEach(([x, y, z], k) => { o2.position.set(x, y, z); o2.updateMatrix(); haste.setMatrixAt(k, o2.matrix); o2.position.y = y + .35; o2.updateMatrix(); luz.setMatrixAt(k, o2.matrix); });
        scene.add(haste, luz);
      }
      // linha tracejada da divisa em volta do município
      const marcas = [];
      for (let x = -MX + .25; x < MX; x += 1) marcas.push([x, -MZ - .12, 0], [x, MZ + .12, 0]);
      for (let z = -MZ + .25; z < MZ; z += 1) marcas.push([-MX - .12, z, 1], [MX + .12, z, 1]);
      const tracos = new THREE.InstancedMesh(new THREE.BoxGeometry(.5, .04, .07), new THREE.MeshBasicMaterial({ color: '#FFD54F' }), marcas.length);
      const ob = new THREE.Object3D();
      marcas.forEach(([x, z, vert], k) => { ob.position.set(x + (vert ? 0 : .25), .01, z + (vert ? .25 : 0)); ob.rotation.set(0, vert ? Math.PI / 2 : 0, 0); ob.updateMatrix(); tracos.setMatrixAt(k, ob.matrix); });
      scene.add(tracos);
    }
    for (let n = 0, tent = 0; n < 22 && tent < 400; tent++) {
      const ang = rand() * Math.PI * 2, d = 2 + rand() * 6;
      const x = Math.round(Math.cos(ang) * (MX + d)), z = Math.round(Math.sin(ang) * (MZ + d)), w = 3 + Math.floor(rand() * 3), h = 2 + Math.floor(rand() * 3);
      if (![[x - w / 2, z - h / 2], [x + w / 2, z - h / 2], [x - w / 2, z + h / 2], [x + w / 2, z + h / 2], [x, z]].every(([a, b]) => livre(a, b, 1.2))) continue;
      const g = new THREE.PlaneGeometry(w - .3, h - .3), u = g.attributes.uv;
      for (let k = 0; k < u.count; k++) u.setXY(k, u.getX(k) * w / 2, u.getY(k) * h / 2);
      const m = new THREE.Mesh(g, matCultivo[n % matCultivo.length]);
      m.rotation.set(-Math.PI / 2, 0, rand() < .5 ? 0 : Math.PI / 2); m.position.set(x, -.002, z); m.receiveShadow = true;
      scene.add(m); ocupado.push([x, z, Math.hypot(w, h) / 2]); n++;
    }

    // matas e bosques: árvores instanciadas, mais densas nos morros
    const copas = [], pinhos = [];
    for (let tent = 0; tent < 9000 && copas.length + pinhos.length < 1400; tent++) {
      const x = (rand() * 2 - 1) * 80, z = (rand() * 2 - 1) * 80, d = distMapa(x, z);
      if (d < 1.5 || d > 62 || !livre(x, z, .8)) continue;
      const bosque = .5 + .5 * Math.sin(x * .19 + 2) * Math.sin(z * .21 - 1);
      if (rand() > .12 + bosque * .7 * suave(3, 12, d)) continue;
      (rand() < .35 + suave(10, 35, d) * .3 ? pinhos : copas).push([x, altura(x, z) - .02, z, .8 + rand() * .9, rand() * 6.3]);
    }
    const instanciar = (lista, geo, material) => {
      const im = new THREE.InstancedMesh(geo, material, lista.length);
      lista.forEach(([x, y, z, e, r], n) => { o.position.set(x, y, z); o.rotation.set(0, r, 0); o.scale.setScalar(e); o.updateMatrix(); im.setMatrixAt(n, o.matrix); });
      im.castShadow = true; scene.add(im);
    };
    const tronco = mat('#6D4C35');
    const geoTronco = new THREE.CylinderGeometry(.03, .045, .3, 6); geoTronco.translate(0, .15, 0);
    // as matas usam as mesmas copas das árvores da cidade (com sombra interna), em escala maior
    const copasV = [0, 1, 2].map(v => copas.filter((c, k) => k % 3 === v)), pinhosV = [pinhos.filter((c, k) => k % 3), pinhos.filter((c, k) => !(k % 3))];
    instanciar(copas.concat(pinhos), geoTronco, tronco);
    copasV.forEach((lista, v) => { const a = geoArvore(0, v); instanciar(lista.map(([x, y, z, e, r]) => [x, y, z, e * 1.3, r]), a.copa, a.material); });
    pinhosV.forEach((lista, v) => { const a = geoArvore(v ? 4 : 1, 0), l = lista.map(([x, y, z, e, r]) => [x, y, z, e * (v ? 1 : 1.25), r]); instanciar(l, a.copa, a.material); if (v) instanciar(l, a.tronco, matCasca); });
  }

  function materialRua(cruzamento, avenida = false) {
    const W = 1024, calc = 112, guia = 12;
    const faixas = (ctx, S, modo) => { // modo 'cor' pinta; 'relevo' marca a tinta como superfície lisa
      const k = S / W, liso = 'rgb(128,128,255)';
      const pinta = (cor, x, y, w, h) => { ctx.fillStyle = modo === 'cor' ? cor : liso; ctx.fillRect(x * k, y * k, w * k, h * k); };
      if (cruzamento) {
        for (let n = 0; n < 9; n++) {
          const p = 170 + n * 76;
          pinta('rgba(240,240,236,.92)', p, 20, 40, 120); pinta('rgba(240,240,236,.92)', p, W - 140, 40, 120);
          pinta('rgba(240,240,236,.92)', 20, p, 120, 40); pinta('rgba(240,240,236,.92)', W - 140, p, 120, 40);
        }
        return;
      }
      const branco = 'rgba(240,240,236,.9)';
      pinta(branco, 0, calc + guia + 14, W, 6); pinta(branco, 0, W - calc - guia - 20, W, 6);   // bordas da pista
      if (avenida) { // duas faixas em cada sentido, separadas por linha branca tracejada
        pinta('#E2B71A', 0, W / 2 - 16, W, 9); pinta('#E2B71A', 0, W / 2 + 7, W, 9);     // faixa dupla amarela: proibido ultrapassar
        for (let x = 40; x < W; x += 260) { pinta(branco, x, W / 2 - 199, 150, 8); pinta(branco, x, W / 2 + 191, 150, 8); }
      } else for (let x = 50; x < W; x += 230) pinta('#E2B71A', x, W / 2 - 5, 120, 10); // mão dupla: amarela tracejada
    };
    // desgaste do asfalto: trilhas dos pneus, manchas de óleo, rachaduras, remendo e tampa de bueiro
    const desgaste = (ctx, S) => {
      const faixasPneu = cruzamento ? [] : avenida ? [S / 2 - 300, S / 2 - 100, S / 2 + 100, S / 2 + 300] : [S / 2 - 190, S / 2 + 190];
      faixasPneu.forEach(y => [-38, 38].forEach(o => {
        const g = ctx.createLinearGradient(0, y + o - 16, 0, y + o + 16);
        g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(.5, 'rgba(10,10,12,.13)'); g.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = g; ctx.fillRect(0, y + o - 16, S, 32);
      }));
      faixasPneu.forEach(y => { for (let k = 0; k < 3; k++) { // óleo pinga no meio da faixa
        const x = Math.random() * S, r = 14 + Math.random() * 26, g = ctx.createRadialGradient(x, y, 0, x, y, r);
        g.addColorStop(0, 'rgba(15,12,10,.3)'); g.addColorStop(1, 'rgba(15,12,10,0)'); ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(x, y, r * 1.6, r, 0, 0, 7); ctx.fill();
      } });
      ctx.strokeStyle = 'rgba(20,20,20,.38)'; ctx.lineWidth = 1.6;
      for (let k = 0; k < 9; k++) { // rachaduras finas
        let x = 140 + Math.random() * (S - 280), y = 150 + Math.random() * (S - 300); ctx.beginPath(); ctx.moveTo(x, y);
        for (let j = 0; j < 7; j++) { x += (Math.random() - .5) * 46; y += (Math.random() - .3) * 30; ctx.lineTo(x, y); } ctx.stroke();
      }
      if (!cruzamento && Math.random() < .9) { // remendo de asfalto mais escuro
        const x = 200 + Math.random() * 500, y = S / 2 + (Math.random() < .5 ? -260 : 90);
        ctx.fillStyle = 'rgba(20,22,26,.35)'; ctx.fillRect(x, y, 150, 120); ctx.strokeStyle = 'rgba(0,0,0,.4)'; ctx.lineWidth = 3; ctx.strokeRect(x, y, 150, 120);
      }
      // tampa de bueiro (poço de visita) de ferro
      const mx = cruzamento ? S / 2 : S * .36, my = cruzamento ? S / 2 : S / 2 + (avenida ? 200 : 190);
      ctx.fillStyle = '#2B2A28'; ctx.beginPath(); ctx.arc(mx, my, 38, 0, 7); ctx.fill();
      ctx.fillStyle = '#4A4844'; ctx.beginPath(); ctx.arc(mx, my, 33, 0, 7); ctx.fill();
      ctx.strokeStyle = '#2E2D2A'; ctx.lineWidth = 3;
      for (let k = -24; k <= 24; k += 8) { ctx.beginPath(); ctx.moveTo(mx - 30, my + k); ctx.lineTo(mx + 30, my + k); ctx.stroke(); }
      ctx.strokeStyle = 'rgba(255,255,255,.12)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(mx, my, 35, 3.6, 5.4); ctx.stroke();
    };
    const cor = canvasTex(W, W, (ctx) => {
      if (!ladrilhar(ctx, 'asfalto', 'cor', 0, 0, W, W, 1)) { ctx.fillStyle = '#3A3D42'; ctx.fillRect(0, 0, W, W); }
      if (!cruzamento) {
        [[0, 0], [0, W - calc]].forEach(([x, y]) => {
          ctx.save(); ctx.beginPath(); ctx.rect(x, y, W, calc); ctx.clip();
          for (let px = 0; px < W; px += calc * 2) ladrilhar(ctx, 'piso', 'cor', px, y - calc / 2, calc * 2, calc * 2, 1);
          ctx.restore();
        });
        // meio-fio com volume: aresta clara em cima, face mais escura e sombra na sarjeta
        [[calc, 1], [W - calc - guia, -1]].forEach(([y, s]) => {
          ctx.fillStyle = '#9C9A93'; ctx.fillRect(0, y, W, guia);
          ctx.fillStyle = '#D9D7D0'; ctx.fillRect(0, s > 0 ? y : y + guia - 4, W, 4);
          for (let x = 0; x < W; x += 64) { ctx.fillStyle = 'rgba(0,0,0,.18)'; ctx.fillRect(x, y, 1.5, guia); }
          const gy = s > 0 ? y + guia : y - 16, gr = ctx.createLinearGradient(0, gy, 0, gy + 16);
          gr.addColorStop(s > 0 ? 0 : 1, 'rgba(0,0,0,.32)'); gr.addColorStop(s > 0 ? 1 : 0, 'rgba(0,0,0,0)');
          ctx.fillStyle = gr; ctx.fillRect(0, gy, W, 16);
          // boca de lobo (bueiro de sarjeta)
          const bx = s > 0 ? 690 : 250, by = s > 0 ? y + guia + 2 : y - 30;
          ctx.fillStyle = '#3B3A38'; ctx.fillRect(bx, by, 84, 28); ctx.fillStyle = '#1A1A19';
          for (let k = 0; k < 7; k++) ctx.fillRect(bx + 6 + k * 11, by + 5, 6, 18);
        });
        // sujeira na beira das calçadas
        ctx.fillStyle = 'rgba(70,60,45,.12)'; ctx.fillRect(0, calc - 8, W, 8); ctx.fillRect(0, W - calc, W, 8);
      }
      desgaste(ctx, W);
      faixas(ctx, W, 'cor');
    });
    const relevo = canvasTex(512, 512, (ctx) => {
      if (!ladrilhar(ctx, 'asfalto', 'relevo', 0, 0, 512, 512, 1)) { ctx.fillStyle = 'rgb(128,128,255)'; ctx.fillRect(0, 0, 512, 512); }
      if (!cruzamento) {
        const c2 = calc / 2;
        [[0, 0], [0, 512 - c2]].forEach(([x, y]) => {
          ctx.save(); ctx.beginPath(); ctx.rect(x, y, 512, c2); ctx.clip();
          for (let px = 0; px < 512; px += c2 * 2) ladrilhar(ctx, 'piso', 'relevo', px, y - c2 / 2, c2 * 2, c2 * 2, 1);
          ctx.restore();
        });
      }
      faixas(ctx, 512, 'relevo');
    }, true);
    return new THREE.MeshStandardMaterial({ map: cor, normalMap: relevo, roughness: .92 });
  }

  /* ── Bairros bloqueados ─────────────────────────────────────────────────── */
  function placaBairro(b) {
    const tex = canvasTex(512, 200, (ctx) => {
      ctx.fillStyle = 'rgba(18,35,58,.88)';
      ctx.beginPath(); ctx.roundRect ? ctx.roundRect(8, 8, 496, 184, 36) : ctx.rect(8, 8, 496, 184); ctx.fill();
      ctx.strokeStyle = '#F2B705'; ctx.lineWidth = 8; ctx.stroke();
      ctx.fillStyle = '#FFFFFF'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.font = '700 58px Nunito, sans-serif'; ctx.fillText(`🔒 ${b.nome}`, 256, 72);
      ctx.fillStyle = '#FFD54A'; ctx.font = '800 50px Nunito, sans-serif'; ctx.fillText(`💰 ${b.preco.toLocaleString('pt-BR')}`, 256, 140);
    });
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthTest: false, transparent: true, toneMapped: false }));
    sp.layers.set(1);
    sp.renderOrder = 11;
    const w = Math.min(2.6, (b.c1 - b.c0 + 1) * .9 + .6);
    sp.scale.set(w, w * 200 / 512, 1);
    return sp;
  }
  function sincronizarBairros() {
    const chave = BAIRROS.map(b => s.bairros[b.id] ? 1 : 0).join('');
    if (chave === bairrosDesenhados) return;
    bairrosDesenhados = chave;
    BAIRROS.forEach(b => {
      const dono = s.bairros[b.id];
      if (dono && zonas[b.id]) { // comprado agora: some a sombra e parte da mata
        zonas[b.id].forEach(o => scene.remove(o)); delete zonas[b.id];
        for (let r = b.r0; r <= b.r1; r++) for (let c = b.c0; c <= b.c1; c++) {
          const i = r * LARGURA + c;
          if (enfeites[i] && enfeites[i].userData.mata) { scene.remove(enfeites[i]); enfeites[i] = null; }
        }
      }
      if (!dono && !zonas[b.id]) {
        const w = b.c1 - b.c0 + 1, h = b.r1 - b.r0 + 1, cx = posX(b.c0) + (w - 1) / 2, cz = posZ(b.r0) + (h - 1) / 2;
        const sombra = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: '#0E1A10', transparent: true, opacity: .2, depthWrite: false }));
        sombra.rotation.x = -Math.PI / 2; sombra.position.set(cx, .025, cz); sombra.renderOrder = 2;
        const borda = new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints([
          new THREE.Vector3(-w / 2, 0, -h / 2), new THREE.Vector3(w / 2, 0, -h / 2), new THREE.Vector3(w / 2, 0, h / 2), new THREE.Vector3(-w / 2, 0, h / 2)]),
          new THREE.LineDashedMaterial({ color: '#F2B705', dashSize: .25, gapSize: .15 }));
        borda.computeLineDistances(); borda.position.set(cx, .05, cz);
        const placa = placaBairro(b); placa.position.set(cx, 1.3, cz);
        zonas[b.id] = [sombra, borda, placa];
        zonas[b.id].forEach(o => scene.add(o));
      }
    });
  }

  /* ── Pedestres nas calçadas das avenidas ────────────────────────────────── */
  const CAMISAS = ['#E53935', '#1E88E5', '#FDD835', '#43A047', '#FB8C00', '#8E24AA', '#FFFFFF', '#00ACC1', '#F06292'];
  const PELES = ['#F1C27D', '#C68642', '#8D5524', '#E0AC69', '#FFDBAC'];
  const CABELOS = ['#2B1B10', '#5D4037', '#111111', '#C9A26B', '#8D6E63', '#E0E0E0'];
  // Pessoa: corpo, pernas e braços são cinco peças com cor por vértice (roupa, pele, cabelo, sapatos).
  // Proporções mais humanas: pescoço, ombros, cintura, mãos, nariz, orelhas e olhos; várias roupas e penteados.
  const cachePessoa = {};
  function criarPessoa(n, crianca = false) {
    const idoso = !crianca && n % 9 === 4;
    const calca = ['#2B3A55', '#3E2723', '#37474F', '#1565C0', '#5D6D3E', '#C8B89A'][n % 6];
    const camisa = CAMISAS[n % CAMISAS.length], pele = PELES[n % PELES.length];
    const cabelo = idoso ? ['#E0E0E0', '#BDBDBD'][n % 2] : CABELOS[n % CABELOS.length];
    const sapato = ['#1B1B1B', '#5D4037', '#ECEFF1', '#B71C1C', '#1565C0'][n % 5];
    const roupa = crianca ? ['bermuda', 'calca', 'vestido'][n % 3] : ['calca', 'calca', 'saia', 'bermuda', 'vestido', 'calca'][n % 6];
    const manga = n % 4 === 1 ? 'longa' : 'curta', estilo = n % 5, chapeu = n % 7 === 3, bolsa = n % 5 === 2, mochila = crianca && n % 2 === 0;
    const k = [calca, camisa, pele, cabelo, sapato, roupa, manga, estilo, chapeu, bolsa, mochila].join('|');
    if (!cachePessoa[k]) {
      const cap = (r, h) => new THREE.CapsuleGeometry(r, h, 3, 8), esf = (r, a = 10, b = 8) => new THREE.SphereGeometry(r, a, b);
      const pernaNua = roupa === 'saia' || roupa === 'vestido' || roupa === 'bermuda';
      // perna: pivô no quadril (y = 0), coxa, canela e sapato
      const perna = juntar([
        [cap(.0098, .03), roupa === 'saia' || roupa === 'vestido' ? pele : calca, Mx(0, -.022)],
        [cap(.0085, .03), pernaNua ? pele : calca, Mx(0, -.052)],
        [new THREE.BoxGeometry(.017, .011, .028), sapato, Mx(0, -.073, .005)],
      ]);
      // braço: pivô no ombro, manga, antebraço e mão
      const braco = juntar([
        [cap(.0078, manga === 'longa' ? .045 : .016), camisa, Mx(0, manga === 'longa' ? -.026 : -.012)],
        manga === 'curta' && [cap(.0066, .026), pele, Mx(0, -.038)],
        [esf(.0072, 8, 6), pele, Mx(0, -.058)],
      ]);
      const partes = [
        [new THREE.CylinderGeometry(.019, .021, .022, 12), roupa === 'vestido' ? camisa : roupa === 'saia' ? ['#AD1457', '#6A1B9A', '#00838F'][n % 3] : calca, Mx(0, .081, 0, 0, 0, 0, 1, 1, .75)], // quadril
        [new THREE.CylinderGeometry(.026, .02, .048, 14), camisa, Mx(0, .113, 0, 0, 0, 0, 1, 1, .7)],  // tronco: ombros mais largos que a cintura
        [cap(.011, .034), camisa, Mx(0, .133, 0, 0, 0, Math.PI / 2, 1, 1, .8)],                         // ombros arredondados
        [new THREE.CylinderGeometry(.0068, .0075, .014, 8), pele, Mx(0, .144)],                         // pescoço
        [esf(.0165, 16, 12), pele, Mx(0, .16, 0, 0, 0, 0, .95, 1.1, 1)],                                 // cabeça
        [new THREE.ConeGeometry(.0032, .007, 6), pele, Mx(0, .158, .017, Math.PI / 2)],                  // nariz
        [esf(.0042, 6, 4), pele, Mx(-.0158, .159, 0, 0, 0, 0, .6, 1, 1)], [esf(.0042, 6, 4), pele, Mx(.0158, .159, 0, 0, 0, 0, .6, 1, 1)], // orelhas
        [esf(.0024, 6, 4), '#1A1A1A', Mx(-.0062, .163, .0148)], [esf(.0024, 6, 4), '#1A1A1A', Mx(.0062, .163, .0148)],                       // olhos
        [new THREE.BoxGeometry(.008, .0015, .002), tom(pele, -.3), Mx(0, .151, .0158)],                 // boca
        estilo !== 4 && [new THREE.SphereGeometry(.0178, 16, 8, 0, Math.PI * 2, 0, Math.PI / 1.9), cabelo, Mx(0, .162, -.002, -.25, 0, 0, estilo === 3 ? 1.2 : 1, estilo === 3 ? 1.3 : 1, estilo === 3 ? 1.2 : 1)],
        estilo === 4 && [new THREE.SphereGeometry(.0172, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2.6), cabelo, Mx(0, .163, -.001)],
        estilo === 1 && [new THREE.BoxGeometry(.03, .042, .01), cabelo, Mx(0, .142, -.013)],               // cabelo comprido
        estilo === 2 && [esf(.0085, 8, 6), cabelo, Mx(0, .176, -.013)],                                    // coque
        roupa === 'saia' && [new THREE.CylinderGeometry(.021, .03, .04, 14), ['#AD1457', '#6A1B9A', '#00838F'][n % 3], Mx(0, .062)],
        roupa === 'vestido' && [new THREE.CylinderGeometry(.021, .031, .045, 14), camisa, Mx(0, .06)],
        roupa !== 'vestido' && roupa !== 'saia' && [new THREE.CylinderGeometry(.0205, .0205, .004, 14), '#3E2723', Mx(0, .091, 0, 0, 0, 0, 1, 1, .76)], // cinto
        chapeu && [new THREE.CylinderGeometry(.026, .026, .003, 16), '#E8D3A3', Mx(0, .176)],
        chapeu && [new THREE.CylinderGeometry(.015, .017, .014, 14), '#E8D3A3', Mx(0, .183)],
        bolsa && [new THREE.BoxGeometry(.022, .028, .01), ['#6D4C41', '#AD1457', '#263238'][n % 3], Mx(.03, .088)],
        bolsa && [new THREE.BoxGeometry(.002, .05, .002), '#3E2723', Mx(.018, .118, 0, 0, 0, .45)],
        mochila && [new THREE.BoxGeometry(.03, .036, .016), ['#E53935', '#1E88E5', '#FDD835'][n % 3], Mx(0, .11, -.022)],
      ];
      cachePessoa[k] = { corpo: juntar(partes), perna, braco };
    }
    const G = cachePessoa[k], m = matVC(.8), g = new THREE.Group();
    const peca = (geo, x, y) => { const p = new THREE.Mesh(geo, m); p.position.set(x, y, 0); p.castShadow = false; p.receiveShadow = true; g.add(p); return p; };
    peca(G.corpo, 0, 0);
    const pe1 = peca(G.perna, -.0105, .079), pe2 = peca(G.perna, .0105, .079);
    const br1 = peca(G.braco, -.031, .134), br2 = peca(G.braco, .031, .134);
    br1.rotation.z = -.08; br2.rotation.z = .08;
    if (idoso) g.rotation.x = .06;
    if (crianca) g.scale.setScalar(.68);
    // área de clique invisível, maior que o boneco, para facilitar tocar nas pessoas
    const alvo = new THREE.Mesh(new THREE.BoxGeometry(.14, .26, .14), new THREE.MeshBasicMaterial({ visible: false }));
    alvo.position.y = .1; alvo.userData.alvoPessoa = true; g.add(alvo);
    g.userData = { pe1, pe2, br1, br2 };
    return g;
  }
  // Rede de proteção, justiça e cidadania digital
  /* ── Prédios do crescimento da cidade (crescimento.js) ──────────────────── */
  Object.assign(MODELOS, {
    upa(g) {
      calcada(g);
      g.add(caixa(.84, .42, .56, fachada('#FFFFFF', 4, 1, { vidro: '#A9DDF2' }), 0, .03, -.14));
      g.add(caixa(.86, .05, .58, '#E53935', 0, .45, -.14));                 // faixa vermelha no alto
      g.add(caixa(.4, .03, .26, '#ECEFF1', .18, .36, .26));                  // marquise da ambulância
      [[.0, .37], [.36, .37]].forEach(([x, z]) => g.add(cilindro(.012, .012, .33, '#B0BEC5', x, .03, z, 6)));
      const amb = new THREE.Group(); amb.add(caixa(.22, .09, .1, '#FFFFFF', 0, .02, 0)); amb.add(caixa(.08, .06, .1, '#FFFFFF', .14, .02, 0));
      amb.add(caixa(.2, .012, .102, '#E53935', 0, .07, 0)); amb.add(caixa(.03, .015, .04, mat('#FF1744', { emissive: '#B00020' }), -.02, .115, 0));
      amb.position.set(.18, .03, .26); g.add(amb);
      plaquinhaEmoji(g, '🚑', '#FFFFFF', -.2, .3, .145, .12);
      porta(g, .28, '#C62828', .03, -.2);
      g.userData.altura = .6;
    },
    escolaTecnica(g) {
      calcada(g);
      g.add(caixa(.84, .5, .44, fachada('#B2DFDB', 4, 2, { parede: 'concreto' }), 0, .03, -.2));
      g.add(caixa(.86, .04, .46, '#00796B', 0, .53, -.2));
      // oficina com telhado em dente de serra
      g.add(caixa(.5, .2, .26, '#CFD8DC', -.12, .03, .26));
      for (let k = 0; k < 3; k++) { const d = duasAguas(.17, .07, .26, '#00897B', .23); d.rotation.y = Math.PI / 2; d.position.set(-.3 + k * .17, 0, .26 + .13); g.add(d); }
      plaquinhaEmoji(g, '🛠️', '#E0F2F1', .25, .38, .025, .12);
      porta(g, .04, '#004D40', .03, .25);
      g.userData.altura = .7;
    },
    universidade(g) {
      g.add(caixa(.96, .03, .96, IMG.grama_cor ? pbr('grama', 1, 1, { color: '#DDF5C8' }) : mat('#58B04F')));
      g.add(caixa(.2, .035, .5, '#E8D8A8', 0, 0, .23));                     // caminho até a entrada
      [-1, 1].forEach(l => g.add(caixa(.26, .5, .62, fachada('#ECEFF1', 2, 3, { parede: 'tijolo' }), l * .33, .03, -.1)));
      g.add(caixa(.4, .56, .4, fachada('#FFF8E1', 3, 3, { parede: 'concreto' }), 0, .03, -.18));
      for (let k = 0; k < 5; k++) g.add(cilindro(.018, .018, .44, '#FAFAFA', -.16 + k * .08, .03, .04, 10)); // colunata
      g.add(caixa(.42, .05, .1, '#FAFAFA', 0, .47, .04));
      const front = duasAguas(.42, .1, .1, '#FAFAFA', .52); front.position.z = -.01; g.add(front);
      g.add(malha(new THREE.SphereGeometry(.13, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2), mat('#5C6BC0', { metalness: .3, roughness: .4 }), 0, .59, -.2)); // cúpula
      plaquinhaEmoji(g, '🎓', '#E8EAF6', 0, .36, .095, .1);
      [[-.36, .36], [.36, .36]].forEach(([x, z]) => { const a = arvore(0, .75); a.position.set(x, .03, z); g.add(a); });
      g.userData.altura = .9;
    },
    creas(g) {
      calcada(g);
      g.add(caixa(.74, .42, .52, fachada('#EDE7F6', 4, 1, { parede: 'reboco' }), 0, .03, -.12));
      g.add(caixa(.78, .05, .56, '#6A1B9A', 0, .45, -.12));
      porta(g, .28, '#4A148C');
      g.add(caixa(.5, .02, .2, '#6A1B9A', 0, .3, .25));
      [-.23, .23].forEach(x => g.add(cilindro(.01, .01, .27, '#9E9E9E', x, .03, .34, 6)));
      plaquinhaEmoji(g, '🛡️', '#EDE7F6', .24, .16, .145, .09);
      g.userData.altura = .65;
    },
    cemiterio(g) {
      g.add(caixa(.96, .03, .96, IMG.grama_cor ? pbr('grama', 1, 1, { color: '#CFE8BC' }) : mat('#6DAA5F')));
      const partes = [];
      [[0, -.46, .96, .04], [-.46, 0, .04, .96], [.46, 0, .04, .96]].forEach(([x, z, w, d]) => partes.push([new THREE.BoxGeometry(w, .1, d), '#ECEFF1', Mx(x, .08, z)]));
      [-.46, .46].forEach(x => partes.push([new THREE.BoxGeometry(.32, .1, .04), '#ECEFF1', Mx(x * .7, .08, .46)])); // muro com o portão no meio
      for (let r = 0; r < 4; r++) for (let c = 0; c < 5; c++) {
        const x = -.32 + c * .16, z = -.3 + r * .17;
        partes.push([new THREE.BoxGeometry(.08, .025, .11), '#B0BEC5', Mx(x, .045, z)]);
        partes.push([new THREE.BoxGeometry(.06, .08, .015), '#CFD8DC', Mx(x, .09, z - .05)]);
        if ((r + c) % 3 === 0) { partes.push([new THREE.BoxGeometry(.012, .07, .012), '#9E9E9E', Mx(x, .16, z - .05)]); partes.push([new THREE.BoxGeometry(.04, .012, .012), '#9E9E9E', Mx(x, .17, z - .05)]); }
      }
      partes.push([new THREE.BoxGeometry(.16, .16, .14), '#FFF8E1', Mx(.33, .11, .3)]);          // capela
      g.add(malha(juntar(partes), matVC(.9)));
      const tel = duasAguas(.2, .08, .16, '#8D6E63', .19); tel.position.set(.33, 0, .3 - .08); g.add(tel);
      [[-.42, .4], [.42, -.4], [-.42, -.4]].forEach(([x, z]) => { const a = arvore(1, .7); a.position.set(x, .03, z); g.add(a); });
      g.userData.altura = .45;
    },
    subestacao(g) {
      g.add(caixa(.96, .03, .96, '#9E9E8E'));
      const partes = [];
      for (let k = 0; k < 4; k++) {                                          // cerca de tela
        const [x, z, w, d] = [[0, -.46, .94, .01], [0, .46, .94, .01], [-.46, 0, .01, .94], [.46, 0, .01, .94]][k];
        partes.push([new THREE.BoxGeometry(w, .16, d), '#90A4AE', Mx(x, .11, z)]);
      }
      [[-.2, -.15], [.15, -.15], [-.2, .18], [.15, .18]].forEach(([x, z]) => {  // transformadores
        partes.push([new THREE.BoxGeometry(.16, .16, .14), '#78909C', Mx(x, .11, z)]);
        for (let k = -1; k <= 1; k++) partes.push([new THREE.CylinderGeometry(.012, .016, .1, 6), '#ECEFF1', Mx(x + k * .045, .24, z)]);
        for (let k = 0; k < 4; k++) partes.push([new THREE.BoxGeometry(.005, .12, .16), '#607D8B', Mx(x - .08, .1, z, 0, 0, 0)]);
      });
      [[-.36, 0], [.36, 0]].forEach(([x, z]) => {                            // pórticos das linhas
        partes.push([new THREE.BoxGeometry(.03, .6, .03), '#B0BEC5', Mx(x, .33, z - .3)], [new THREE.BoxGeometry(.03, .6, .03), '#B0BEC5', Mx(x, .33, z + .3)]);
        partes.push([new THREE.BoxGeometry(.03, .03, .64), '#B0BEC5', Mx(x, .62, z)]);
      });
      g.add(malha(juntar(partes), matVC(.6, .4)));
      plaquinhaEmoji(g, '⚡', '#FFF59D', .3, .14, .465, .1);
      g.userData.altura = .7;
    },
    reciclagem(g) {
      calcada(g);
      g.add(caixa(.84, .32, .46, fachada('#E8F5E9', 3, 1, { parede: 'concreto' }), 0, .03, -.2));
      const tel = duasAguas(.9, .12, .5, '#43A047', .35); tel.position.z = -.45; g.add(tel);
      [['#1E88E5', -.3], ['#E53935', -.1], ['#43A047', .1], ['#FDD835', .3]].forEach(([cor, x]) => {   // lixeiras da coleta seletiva
        g.add(caixa(.12, .14, .1, cor, x, .03, .3)); g.add(caixa(.13, .015, .11, tom(cor, -.2), x, .17, .3));
      });
      [[-.32, .14], [-.18, .14]].forEach(([x, z]) => g.add(caixa(.12, .1, .1, '#BCAAA4', x, .03, z))); // fardos prensados
      plaquinhaEmoji(g, '♻️', '#E8F5E9', .26, .2, .035, .12);
      g.userData.altura = .5;
    },
    agroindustria(g) {
      g.add(caixa(.96, .03, .96, '#C8B88A'));
      g.add(caixa(.56, .3, .44, fachada('#FFF3E0', 3, 1, { parede: 'tijolo' }), -.14, .03, -.16));
      const tel = duasAguas(.62, .16, .5, '#8D6E63', .33); tel.position.set(-.14, 0, -.41); g.add(tel);
      g.add(cilindro(.1, .1, .42, '#ECEFF1', .3, .03, -.18, 16));                // tanque de leite
      g.add(malha(new THREE.SphereGeometry(.1, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), mat('#ECEFF1'), .3, .45, -.18));
      g.add(caixa(.2, .1, .12, '#8D6E63', .2, .03, .3)); g.add(caixa(.22, .015, .14, '#5D4037', .2, .13, .3)); // carroça de entrega
      plaquinhaEmoji(g, '🧀', '#FFF3E0', -.14, .2, .065, .11);
      g.userData.altura = .55;
    },
    silo(g) {
      g.add(caixa(.96, .03, .96, '#C8B88A'));
      [[-.2, -.2], [.2, -.2]].forEach(([x, z]) => {
        g.add(cilindro(.15, .15, .6, mat('#CFD8DC', { metalness: .5, roughness: .4 }), x, .03, z, 20));
        for (let k = 1; k < 5; k++) g.add(cilindro(.152, .152, .008, '#90A4AE', x, .03 + k * .12, z, 20));
        g.add(malha(new THREE.ConeGeometry(.16, .12, 20), mat('#B0BEC5', { metalness: .5 }), x, .69, z));
      });
      g.add(caixa(.6, .22, .3, fachada('#D7CCC8', 3, 1, { parede: 'concreto' }), 0, .03, .25));
      const tel = duasAguas(.64, .1, .34, '#A1887F', .25); tel.position.set(0, 0, .08); g.add(tel);
      const esteira = cilindro(.012, .012, .4, '#78909C', 0, 0, 0, 6); esteira.rotation.z = Math.PI / 2; esteira.position.set(0, .56, -.2); g.add(esteira); // esteira entre os silos
      g.userData.altura = .85;
    },
    feiraProdutor(g) {
      g.add(caixa(.96, .03, .96, IMG.piso_cor ? pbr('piso', 1) : mat('#E6E0D4')));
      const partes = [];
      [[-.24, -.22, 0, '#43A047'], [.24, -.22, 0, '#FB8C00'], [-.24, .22, Math.PI, '#E53935'], [.24, .22, Math.PI, '#1E88E5']].forEach(([x, z, r, cor], k) => barraca(partes, x, z, r, cor, k));
      g.add(malha(juntar(partes), matVC(.85)));
      const placa = new THREE.Group(); placa.add(caixa(.01, .3, .01, '#6D4C41', 0, .03, 0)); placa.position.set(.42, 0, 0); g.add(placa);
      plaquinhaEmoji(g, '🥕', '#FFF8E1', .42, .36, .01, .1);
      g.userData.altura = .45;
    },
    poloTecnologico(g) {
      calcada(g);
      g.add(caixa(.36, 1.05, .36, fachada('#B3E5FC', 3, 6, { parede: 'vidro', vidro: '#4FC3F7' }), -.2, .03, -.18));
      g.add(caixa(.34, .7, .4, fachada('#E1F5FE', 3, 4, { parede: 'vidro', vidro: '#81D4FA' }), .22, .03, .02));
      g.add(caixa(.1, .05, .2, '#90A4AE', .0, .45, -.06));                     // passarela entre os prédios
      g.add(cilindro(.006, .006, .3, '#B0BEC5', -.2, 1.08, -.18, 6));
      const luz = new THREE.MeshStandardMaterial({ color: '#40C4FF', emissive: '#0091EA', emissiveIntensity: 1 });
      g.add(malha(new THREE.SphereGeometry(.02, 8, 6), luz, -.2, 1.39, -.18));
      plaquinhaEmoji(g, '🔬', '#E1F5FE', .22, .3, .225, .11);
      g.userData.altura = 1.45;
    },
    habitacaoPopular(g) {
      calcada(g);
      [[-.22, '#F8BBD0'], [.22, '#FFE0B2']].forEach(([x, cor]) => {
        g.add(caixa(.36, .62, .7, fachada(cor, 2, 4, { parede: 'reboco' }), x, .03, -.04));
        g.add(caixa(.38, .03, .72, tom(cor, -.35), x, .65, -.04));
        g.add(caixa(.1, .12, .1, '#CFD8DC', x, .68, -.2));                       // caixa d'água
      });
      g.add(caixa(.06, .4, .5, '#B0BEC5', 0, .03, -.04));                        // escada entre os blocos
      porta(g, .66, '#AD1457', .03, -.22); porta(g, .66, '#E65100', .03, .22);
      g.userData.altura = .85;
    },
    edificio(g) {
      calcada(g);
      g.add(caixa(.6, 1.9, .6, fachada('#ECEFF1', 3, 10, { parede: 'concreto', vidro: '#90A4AE' }), 0, .03, -.06));
      g.add(caixa(.64, .04, .64, '#546E7A', 0, 1.93, -.06));
      g.add(caixa(.2, .14, .16, '#B0BEC5', .1, 1.97, -.1));                      // casa de máquinas do elevador
      for (let k = 1; k < 10; k += 2) g.add(caixa(.62, .012, .03, '#B0BEC5', 0, .03 + k * .19, .25)); // sacadas
      porta(g, .48, '#37474F');
      g.userData.altura = 2.15;
    },
  });
  function plaquinhaEmoji(g, emoji, fundo, x, y, z, tam = .1) {
    const p = new THREE.Mesh(new THREE.PlaneGeometry(tam, tam), new THREE.MeshStandardMaterial({ map: texEmoji(emoji, fundo) }));
    p.position.set(x, y, z); g.add(p);
  }
  function carroParado(g, tipo, cor, x, z) {
    const c = criarVeiculo(tipo, cor); c.scale.setScalar(.85); c.rotation.y = Math.PI / 2; c.position.set(x, .03, z); g.add(c);
  }
  Object.assign(MODELOS, {
    delegaciaMulher(g) {
      calcada(g);
      g.add(caixa(.78, .5, .6, fachada('#F3E5F5', 4, 2, { parede: 'concreto', vidro: '#B39DDB' }), 0, .03, -.06));
      g.add(caixa(.82, .08, .64, '#8E24AA', 0, .53, -.06));
      porta(g, .48, '#6A1B9A');
      plaquinhaEmoji(g, '💜', '#F3E5F5', .26, .16, .245);
      carroParado(g, 'policia', '#FFFFFF', -.26, .36);
      g.userData.altura = .8;
    },
    conselhoTutelar(g) {
      calcada(g);
      g.add(caixa(.6, .36, .46, fachada('#FFF3E0', 3, 1, { parede: 'reboco' }), 0, .03, -.08));
      const telhado = duasAguas(.68, .22, .54, '#E65100', .39); telhado.position.z = -.08; g.add(telhado);
      porta(g, .3, '#E65100');
      plaquinhaEmoji(g, '🧒', '#FFF3E0', .2, .14, .155, .09);
      carroParado(g, 'carro', '#FFFFFF', .26, .34);
      g.userData.altura = .7;
    },
    creche(g) {
      calcada(g);
      g.add(caixa(.86, .006, .38, IMG.grama_cor ? pbr('grama', 1, 1, { color: '#DDF5C8' }) : mat('#8BC34A'), 0, .03, .24));
      g.add(caixa(.72, .3, .42, fachada('#FFFDE7', 4, 1, { parede: 'reboco', vidro: '#81D4FA' }), 0, .03, -.2));
      ['#E53935', '#FBC02D', '#43A047', '#1E88E5'].forEach((c, k) => g.add(caixa(.18, .05, .46, c, -.27 + k * .18, .33, -.2)));
      porta(g, .02, '#1E88E5');
      // escorregador, balanço e caixa de areia
      g.add(caixa(.05, .16, .05, '#E53935', .22, .03, .14));
      const esc = caixa(.06, .01, .22, '#1E88E5', .22, .1, .25); esc.rotation.x = .6; g.add(esc);
      g.add(cilindro(.008, .008, .16, '#757575', -.32, .03, .2, 6)); g.add(cilindro(.008, .008, .16, '#757575', -.12, .03, .2, 6));
      g.add(caixa(.22, .012, .012, '#757575', -.22, .19, .2));
      g.add(caixa(.06, .008, .03, '#FBC02D', -.22, .08, .2));
      g.add(caixa(.16, .02, .12, '#E6D3A3', .02, .03, .36));
      g.add(caixa(.9, .05, .008, '#81C784', 0, .03, .45));
      g.userData.altura = .5;
    },
    defensoria(g) {
      calcada(g);
      g.add(caixa(.8, .55, .6, fachada('#E8F5E9', 4, 2, { parede: 'concreto' }), 0, .03, -.06));
      g.add(caixa(.84, .08, .64, '#2E7D32', 0, .58, -.06));
      porta(g, .48, '#1B5E20');
      const rampa = caixa(.34, .02, .18, '#B0BEC5', -.2, .03, .34); rampa.rotation.x = -.16; g.add(rampa);
      plaquinhaEmoji(g, '🛡️', '#E8F5E9', .26, .16, .245);
      g.userData.altura = .85;
    },
    ministerioPublico(g) {
      calcada(g);
      g.add(caixa(.84, .06, .7, '#CFD8DC', 0, .03, -.04));
      g.add(caixa(.8, .6, .52, fachada('#ECEFF1', 4, 2, { parede: 'concreto' }), 0, .09, -.1));
      for (let k = 0; k < 4; k++) g.add(cilindro(.03, .032, .5, '#FAFAFA', -.27 + k * .18, .09, .24, 12));
      g.add(caixa(.84, .08, .14, '#ECEFF1', 0, .59, .24));
      g.add(caixa(.86, .07, .66, '#B71C1C', 0, .69, -.05));
      const b = bandeiraBrasil(g, .38, .03, .4);
      g.userData.tick = t => { b.rotation.y = Math.sin(t * 2.3) * .25; };
      g.userData.altura = 1.05;
    },
    procon(g) {
      calcada(g);
      g.add(caixa(.7, .42, .5, fachada('#E3F2FD', 3, 2, { parede: 'reboco' }), 0, .03, -.1));
      g.add(caixa(.74, .07, .54, '#1565C0', 0, .45, -.1));
      g.add(caixa(.74, .02, .54, '#FDD835', 0, .52, -.1));
      porta(g, .3, '#0D47A1');
      plaquinhaEmoji(g, '🧾', '#E3F2FD', .22, .14, .155, .09);
      g.userData.altura = .7;
    },
    cras(g) {
      calcada(g);
      g.add(caixa(.74, .4, .52, fachada('#FFF3E0', 4, 1, { parede: 'tijolo' }), 0, .03, -.12));
      g.add(caixa(.78, .05, .56, '#EF6C00', 0, .43, -.12));
      porta(g, .28, '#BF360C');
      g.add(caixa(.5, .02, .2, '#EF6C00', 0, .28, .25));
      [-.23, .23].forEach(x => g.add(cilindro(.01, .01, .25, '#9E9E9E', x, .03, .34, 6)));
      g.add(caixa(.2, .03, .06, '#8D6E63', -.12, .08, .3)); g.add(caixa(.2, .05, .015, '#8D6E63', -.12, .1, .27));
      plaquinhaEmoji(g, '🤝', '#FFF3E0', .24, .15, .145, .09);
      g.userData.altura = .65;
    },
    hospital(g) {
      calcada(g);
      g.add(caixa(.86, 1.1, .6, fachada('#FFFFFF', 4, 4, { parede: 'concreto', vidro: '#90CAF9' }), 0, .03, -.14));
      const vermelho = new THREE.MeshStandardMaterial({ color: '#E53935', emissive: '#7A1010' });
      g.add(caixa(.07, .22, .02, vermelho, 0, .74, .165)); g.add(caixa(.22, .07, .02, vermelho, 0, .815, .165));
      g.add(caixa(.9, .04, .64, '#D32F2F', 0, 1.13, -.14));
      g.add(cilindro(.22, .22, .02, '#607D8B', 0, 1.17, -.14, 24));
      g.add(caixa(.025, .006, .14, '#FFFFFF', -.04, 1.19, -.14)); g.add(caixa(.025, .006, .14, '#FFFFFF', .04, 1.19, -.14)); g.add(caixa(.08, .006, .025, '#FFFFFF', 0, 1.19, -.14));
      g.add(caixa(.42, .03, .24, '#D32F2F', .2, .3, .28));
      [.02, .38].forEach(x => g.add(cilindro(.01, .01, .27, '#B0BEC5', x, .03, .38, 6)));
      porta(g, .32, '#90A4AE');
      carroParado(g, 'ambulancia', '#FFFFFF', -.26, .34);
      g.userData.altura = 1.35;
    },
    direitoDigital(g) {
      calcada(g);
      g.add(caixa(.66, .8, .56, fachada('#263238', 3, 4, { parede: 'vidro', vidro: '#5C6BC0' }), 0, .03, -.08));
      g.add(caixa(.7, .05, .6, '#1A237E', 0, .83, -.08));
      g.add(cilindro(.01, .01, .32, '#B0BEC5', .2, .88, -.14, 6));
      g.add(malha(new THREE.SphereGeometry(.025, 10, 8), luzPiscante('#00E5FF'), .2, 1.2, -.14));
      const disco = malha(new THREE.SphereGeometry(.06, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), mat('#ECEFF1', { side: THREE.DoubleSide }), -.18, .88, -.14);
      disco.rotation.x = -.9; g.add(disco);
      porta(g, .4, '#1A237E');
      plaquinhaEmoji(g, '💻', '#1A237E', .22, .16, .205, .09);
      g.userData.altura = 1.2;
    },
    trabalhoApp(g) {
      calcada(g);
      g.add(caixa(.72, .44, .5, fachada('#E0F2F1', 3, 2, { parede: 'reboco', vidro: '#80CBC4' }), 0, .03, -.12));
      g.add(caixa(.76, .06, .54, '#00897B', 0, .47, -.12));
      porta(g, .3, '#00695C');
      g.add(caixa(.56, .02, .22, '#00897B', 0, .3, .24));
      [-.25, .25].forEach(x => g.add(cilindro(.01, .01, .27, '#9E9E9E', x, .03, .34, 6)));
      ['#E53935', '#FDD835'].forEach((cor, k) => carroParado(g, 'moto', cor, -.16 + k * .3, .33));
      plaquinhaEmoji(g, '🛵', '#E0F2F1', .23, .15, .135, .09);
      g.userData.altura = .7;
    },
    defesaCivil(g) {
      calcada(g);
      g.add(caixa(.74, .46, .52, fachada('#FFF3E0', 3, 2, { parede: 'concreto' }), 0, .03, -.12));
      g.add(caixa(.78, .07, .56, '#EF6C00', 0, .49, -.12));
      porta(g, .3, '#E65100');
      // torre de alerta com sirene e pluviômetro
      g.add(cilindro(.018, .022, .62, '#B0BEC5', .3, .52, -.26, 8));
      g.add(cilindro(.06, .04, .07, '#ECEFF1', .3, 1.14, -.26, 12));
      g.add(malha(new THREE.SphereGeometry(.028, 10, 8), luzPiscante('#FF6D00'), .3, 1.24, -.26));
      g.add(cilindro(.03, .03, .1, '#90A4AE', -.28, .56, -.26, 10));
      carroParado(g, 'carro', '#EF6C00', -.18, .33);
      plaquinhaEmoji(g, '🆘', '#FFF3E0', .2, .16, .145, .09);
      g.userData.altura = 1.25;
    },
    reurb(g) {
      calcada(g);
      g.add(caixa(.62, .4, .46, fachada('#EFEBE9', 3, 1, { parede: 'tijolo' }), -.08, .03, -.14));
      g.add(duasAguas(.7, .2, .54, '#8D6E63', .43));
      porta(g, .24, '#4E342E');
      // marcos de lote e trena: o bairro sendo medido e regularizado
      [[.3, .1], [.3, .36], [.06, .36]].forEach(([x, z]) => g.add(caixa(.03, .07, .03, '#F5F5F5', x, .03, z)));
      g.add(caixa(.24, .005, .008, '#FDD835', .18, .05, .36));
      g.add(caixa(.008, .005, .26, '#FDD835', .3, .05, .23));
      plaquinhaEmoji(g, '🗝️', '#EFEBE9', -.08, .2, .095, .1);
      g.userData.altura = .75;
    },
    encomendas(g) {
      calcada(g);
      g.add(caixa(.76, .4, .52, fachada('#FFFDE7', 3, 1, { parede: 'concreto' }), 0, .03, -.12));
      g.add(caixa(.8, .06, .56, '#1565C0', 0, .43, -.12));
      g.add(caixa(.8, .03, .56, '#F9A825', 0, .49, -.12));
      porta(g, .36, '#0D47A1');
      // caixas empilhadas e uma van de entregas
      [[.24, .3, .11], [.33, .3, .09], [.28, .37, .08]].forEach(([x, z, l], k) => g.add(caixa(l, l * .8, l, ['#BCAAA4', '#D7CCC8', '#A1887F'][k], x, .03 + (k === 2 ? .09 : 0), z)));
      carroParado(g, 'carro', '#F9A825', -.2, .33);
      plaquinhaEmoji(g, '📮', '#FFFDE7', -.24, .16, .145, .09);
      g.userData.altura = .65;
    },
    caps(g) {
      calcada(g);
      g.add(caixa(.74, .42, .5, fachada('#E0F2F1', 4, 1, { parede: 'reboco', vidro: '#B2DFDB' }), 0, .03, -.14));
      g.add(caixa(.78, .05, .54, '#26A69A', 0, .45, -.14));
      porta(g, .28, '#00796B');
      // jardim de convivência com banco e árvore
      g.add(caixa(.3, .015, .2, '#81C784', .22, .03, .28));
      g.add(caixa(.14, .03, .04, '#8D6E63', .2, .07, .3));
      g.add(cilindro(.015, .02, .16, '#6D4C41', .3, .03, .24, 6));
      g.add(malha(new THREE.SphereGeometry(.08, 12, 10), mat('#66BB6A'), .3, .24, .24));
      plaquinhaEmoji(g, '🧠', '#E0F2F1', -.2, .15, .115, .09);
      g.userData.altura = .7;
    },
  });
  function animarPasso(obj, fase, andando) {
    const passo = andando && !reduzido ? Math.sin(fase) : 0;
    obj.userData.pe1.rotation.x = passo * .5; obj.userData.pe2.rotation.x = -passo * .5;
    obj.userData.br1.rotation.x = -passo * .45; obj.userData.br2.rotation.x = passo * .45;
    return passo;
  }
  // Frequentadores: quem passeia, espera ou brinca perto de cada tipo de prédio
  const FREQUENTADORES = {
    parque: { n: 5, criancas: 2, raio: .33 }, praca: { n: 3, raio: .28 }, escola: { n: 4, criancas: 4, raio: .44 },
    mercado: { n: 2, raio: .47 }, terminal: { n: 3, parados: true }, banco: { n: 3, fila: true }, inss: { n: 3, fila: true },
    pontoAcessivel: { n: 3, parados: true }, shopping: { n: 5, raio: .46 }, teatro: { n: 4, fila: true }, museu: { n: 3, raio: .46 }, biblioteca: { n: 2, raio: .46 }, rodoviaria: { n: 4, parados: true }, templo: { n: 2, raio: .47 }, cultura: { n: 3, raio: .47 }, condominio: { n: 2, raio: .47 }, saude: { n: 6, fila: true, lotacao: 'saude' },
    creche: { n: 2, criancas: 3, raio: .42 }, defensoria: { n: 3, fila: true }, procon: { n: 3, fila: true }, cras: { n: 3, fila: true }, hospital: { n: 3, parados: true }, delegaciaMulher: { n: 2, fila: true }, trabalhoApp: { n: 3, parados: true }, encomendas: { n: 3, fila: true }, caps: { n: 3, raio: .44 }, reurb: { n: 2, raio: .46 },
    lagoa: { n: 3, criancas: 1, raio: .47 }, pontoOnibus: { n: 2, parados: true }, iluminacao: { n: 2, raio: .33 },
    padaria: { n: 2, fila: true }, farmacia: { n: 2, fila: true }, acougue: { n: 1, fila: true }, petshop: { n: 1, raio: .46 }, salao: { n: 1, fila: true }, lavanderia: { n: 1, fila: true },
    lanchonete: { n: 3, raio: .46 }, sorveteria: { n: 3, criancas: 2, raio: .46 }, restaurante: { n: 3, raio: .47 }, bar: { n: 4, raio: .46 }, roupas: { n: 2, raio: .47 }, eletronicos: { n: 2, fila: true },
    oficina: { n: 1, raio: .47 }, bancaJornal: { n: 2, raio: .4 }, foodTruck: { n: 3, raio: .36 }, camelodromo: { n: 5, raio: .3 },
    pracaCoreto: { n: 4, raio: .33 }, parquinho: { n: 2, criancas: 4, raio: .3 }, pracaAlimentacao: { n: 4, raio: .22 }, calcadao: { n: 5, raio: .38 },
  };
  function criarFrequentadores(g, tipo, semente) {
    const f = FREQUENTADORES[tipo];
    if (!f) return;
    g.userData.gente = [];
    for (let k = 0; k < f.n; k++) {
      const p = criarPessoa(semente + k * 3, k < (f.criancas || 0));
      const e = { obj: p, ang: (k / f.n) * Math.PI * 2, raio: f.raio || 0, v: (.5 + (k % 3) * .2) * (k % 2 ? 1 : -1), fase: k * 1.7 };
      if (f.fila) p.position.set(.12, .03, .4 + k * .07);
      if (f.parados) { p.position.set(-.3 + k * .14, .05, -.1); p.rotation.y = Math.PI / 2; }
      e.modo = f.fila ? 'fila' : f.parados ? 'parado' : 'roda';
      g.add(p); g.userData.gente.push(e);
    }
    if (f.lotacao) g.userData.lotacao = f.lotacao;
    // passeando com o cachorro nas praças, parques e lagoas
    if (['parque', 'praca', 'lagoa', 'pracaCoreto', 'calcadao'].includes(tipo)) { const dono = g.userData.gente.find(e => e.modo === 'roda' && e.raio); if (dono) { dono.cao = criarCachorro(semente); g.add(dono.cao); } }
  }
  function moverFrequentadores(g, dt, t, luzes) {
    const l = s.mapa[g.userData.tile], fechado = l && ['mercado', 'banco', 'inss', 'empresa', 'cartorio', 'escola', 'cultura', 'creche', 'procon', 'cras', 'defensoria', 'encomendas', 'reurb', 'padaria', 'farmacia', 'acougue', 'petshop', 'salao', 'lavanderia', 'roupas', 'eletronicos', 'oficina', 'bancaJornal', 'camelodromo'].includes(l.tipo) && (hora >= 22 || hora < 6);
    // fila do posto cresce quando falta atendimento de saúde na cidade
    const naFila = g.userData.lotacao ? 2 + Math.min(4, Math.ceil(((window.lotacaoServicos || {})[g.userData.lotacao] || 0) / 15)) : 99;
    (g.userData.gente || []).forEach((e, k) => {
      e.obj.visible = !fechado && !(luzes > .6 && k % 2) && k < naFila;
      if (e.modo === 'roda') {
        if (!reduzido) e.ang += e.v * dt;
        e.obj.position.set(Math.cos(e.ang) * e.raio, .03, Math.sin(e.ang) * e.raio);
        e.obj.rotation.y = -e.ang + (e.v > 0 ? 0 : Math.PI); // de frente para o sentido da volta
        e.obj.position.y = .03 + Math.abs(animarPasso(e.obj, t * 9 + e.fase, true)) * .005;
        if (e.cao) { // o cachorro vai um pouco à frente do dono
          const a2 = e.ang + (e.v > 0 ? .5 : -.5) / Math.max(.2, e.raio) * .15;
          e.cao.visible = e.obj.visible; e.cao.position.set(Math.cos(a2) * e.raio, .03, Math.sin(a2) * e.raio); e.cao.rotation.y = e.obj.rotation.y;
          if (!reduzido) e.cao.userData.patas.forEach((p, q) => { p.rotation.x = Math.sin(t * 14 + q * Math.PI / 2 * (q % 2 ? 1 : 3)) * .6; });
        }
      } else {
        animarPasso(e.obj, 0, false);
        e.obj.rotation.z = reduzido ? 0 : Math.sin(t * 1.5 + e.fase) * .04; // balança parado
        if (e.modo === 'fila') e.obj.rotation.y = Math.PI;
      }
    });
  }

  // aparecer e sumir sem piscar: a escala vai de 0 a 1 (e volta) em meio segundo
  function desvanecer(k, quer, dt) {
    if (k.base === undefined) k.base = k.obj.scale.x || 1;
    if (k.esc === undefined) k.esc = quer ? 1 : 0;
    k.esc = reduzido ? (quer ? 1 : 0) : Math.max(0, Math.min(1, k.esc + (quer ? 1 : -1) * dt * 2));
    const e = k.base * Math.max(.01, k.esc);
    if (Math.abs(k.obj.scale.x - e) > 1e-4) k.obj.scale.setScalar(e);
    return k.esc > 0;
  }
  function sincronizarPessoas() {
    const alvo = Math.min(40, 4 + Math.floor((s.pop || 0) / 5));
    // quem sobra vai embora aos poucos; se a população voltar a crescer, fica
    let ativos = pessoas.filter(k => !k.sair).length;
    for (let n = pessoas.length - 1; n >= 0 && ativos > alvo; n--) if (!pessoas[n].sair) { pessoas[n].sair = true; ativos--; }
    for (let n = 0; n < pessoas.length && ativos < alvo; n++) if (pessoas[n].sair) { delete pessoas[n].sair; ativos++; }
    for (let n = pessoas.length - 1; n >= 0; n--) if (pessoas[n].sair && pessoas[n].esc === 0) scene.remove(pessoas.splice(n, 1)[0].obj);
    while (pessoas.length < alvo) {
      const n = pessoas.length, horizontal = n % 2 === 0;
      const obj = n % 6 === 3 ? criarCadeirante(n) : criarPessoa(n * 5 + 1, n % 6 === 5); scene.add(obj);
      const [a, b] = trechoReto(horizontal ? 'h' : 'v'), centro = horizontal ? posX : posZ;
      const ini = centro(a) - .5, fim = centro(b) + .5;
      pessoas.push({ obj, horizontal, lado: n % 4 < 2 ? 1 : -1, sentido: Math.random() < .5 ? 1 : -1, ini, fim,
        p: foraDoCruzamento(horizontal, ini + .3 + Math.random() * (fim - ini - .6)), v: .12 + Math.random() * .1, fase: Math.random() * 6,
        esc: sincronizarPessoas.jaRodou ? 0 : undefined });
    }
  }
  // pedestres a pé nas calçadas das avenidas (moradores, turistas, estudantes e gari visíveis)
  function pedestresAndando() { return pessoas.concat(extras).filter(k => k.obj.visible && k.obj.parent); }
  function pedestreEm(x, z, r) { return pedestresAndando().some(k => Math.hypot(k.obj.position.x - x, k.obj.position.z - z) < r); }
  // boca de uma rua local na avenida (j: { i: lote da avenida, d: lado da rua local })
  function pedestreNaBoca(j) { const [cx, cz] = centroLote(j.i), h = DIRV[j.d]; return pedestreEm(cx + h[0] * .445, cz + h[1] * .445, .34); }
  // quem anda pela calçada de uma avenida cruza a outra avenida no cruzamento central
  const centroCruzamento = horizontal => horizontal ? posX(COLUNA_RUA) : posZ(LINHA_RUA);
  // quem surge na calçada não aparece no meio da travessia (entraria sem esperar o sinal)
  function foraDoCruzamento(horizontal, p) { const c = centroCruzamento(horizontal), d = p - c; return Math.abs(d) < .6 ? c + (d < 0 ? -.6 : .6) : p; }
  function naTravessiaCentral(eixoCarro) { // há alguém atravessando a pista deste eixo?
    return pedestresAndando().some(k => k.horizontal === (eixoCarro === 'v') && Math.abs(k.p - centroCruzamento(k.horizontal)) < .5);
  }
  function podeAtravessarCentral(horizontal, t) {
    const eixo = horizontal ? 'v' : 'h', CRUZ = LINHA_RUA * LARGURA + COLUNA_RUA; // pista que vai cruzar
    const c = trajetoAvenida(eixo).tileS[CRUZ], frota = carros.concat(carrosLocais.filter(o => o.av).map(o => o.av)).filter(o => o.horizontal === (eixo === 'h'));
    if (s.mapa[CRUZ].via === 'rotatoria') return !frota.some(o => Math.abs(o.p - c) < 1.1); // sem semáforo: espera não vir carro
    // mesmo ciclo de estadoSemaforo: só começa com a pista fechada, tempo de sobra e ninguém ainda dentro do cruzamento
    // (com poucos quadros por segundo o carro que passou no amarelo demora a sair)
    const p = t % 14, aberto = eixo === 'v' ? p < 4.5 : p >= 7 && p < 11.5;
    return aberto && !frota.some(o => Math.abs(o.p - c) < .64);
  }
  // passo de quem anda na calçada: espera na esquina e atravessa sem demorar quando o sinal abre
  function passoNaCalcada(k, dt, t) {
    if (reduzido) return 0;
    const c = centroCruzamento(k.horizontal), passo = k.v * k.sentido * dt;
    if (Math.abs(k.p - c) < .5) { k.espera = false; return passo * 2.2; }
    if ((k.p - c) * k.sentido < 0 && (k.p + passo - c) * k.sentido > -.5 && !podeAtravessarCentral(k.horizontal, t)) { k.espera = true; return 0; }
    k.espera = false; return passo;
  }
  function moverPessoas(dt, t, luzes) {
    sincronizarPessoas.jaRodou = true;
    pessoas.forEach((k, n) => {
      k.p += passoNaCalcada(k, dt, t);
      // no fim da calçada (curva ou ponta da avenida) dá meia-volta, em vez de sumir e reaparecer na outra ponta
      if (k.p > k.fim - .08) { k.p = k.fim - .08; k.sentido = -1; }
      if (k.p < k.ini + .08) { k.p = k.ini + .08; k.sentido = 1; }
      const calcada = .445 * k.lado + (n % 3 - 1) * .015;
      if (k.horizontal) { k.obj.position.set(k.p, 0, posZ(LINHA_RUA) + calcada); k.obj.rotation.y = k.sentido > 0 ? Math.PI / 2 : -Math.PI / 2; } // rosto (+z) para onde anda
      else { k.obj.position.set(posX(COLUNA_RUA) + calcada, 0, k.p); k.obj.rotation.y = k.sentido > 0 ? 0 : Math.PI; }
      const passo = k.obj.userData.cadeirante ? 0 : animarPasso(k.obj, t * 9 + k.fase, !k.espera);
      if (k.obj.userData.cadeirante && !reduzido && !k.espera) k.obj.userData.rodas.forEach(w => { w.children[0].rotation.z = t * 6 * k.sentido; });
      k.obj.position.y = Math.abs(passo) * .006;
      // à noite, metade das pessoas vai para casa, uma de cada vez
      const naRua = k.obj.userData.seguida || (!k.sair && !(n % 2 && luzes > .6 + (n % 7) * .05));
      k.obj.visible = desvanecer(k, naRua, dt);
    });
  }

  /* ── Pedestres nas pontes locais: calçadas das pontes retas (simples e duplicadas) e dos cruzamentos sobre a água ── */
  // cada "linha" é uma fileira de pontes seguidas no mesmo eixo; quem anda nela cruza as ruas do cruzamento pela faixa pintada
  const pedestresPonte = [];
  let linhasPonte = [], chavePontes = null;
  const CALCADA_JUNCAO = .41; // nos cruzamentos sobre a água a calçada (e a faixa pintada no asfalto) fica a .41 do meio
  const eixosPonte = i => { const f = formaPonte(i); return f.junta ? ['h', 'v'] : [f.o]; };
  const ehPonteLocal = i => i >= 0 && !!s.mapa[i] && s.mapa[i].tipo === 'ponteLocal';
  // (a ponte pode ter sido demolida: quem ainda anda nela está indo embora e só precisa de um afastamento qualquer)
  function afastamentoPonte(i) { if (!ehPonteLocal(i)) return .355; const f = formaPonte(i); return f.junta ? CALCADA_JUNCAO : s.mapa[i].dupla ? .385 : .355; }
  function montarLinhasPonte() {
    const pontes = [];
    s.mapa.forEach((l, i) => { if (l && l.tipo === 'ponteLocal') pontes.push(i); });
    const chave = pontes.map(i => { const f = formaPonte(i); return i + (f.junta ? 'j' + f.con.join('') : f.o) + (s.mapa[i].dupla ? 'd' : ''); }).join(',');
    if (chave === chavePontes) return;
    chavePontes = chave;
    const tem = new Set(pontes), linhas = [];
    ['h', 'v'].forEach(e => {
      const usado = new Set(), passo = e === 'h' ? 1 : LARGURA;
      pontes.forEach(i => {
        if (usado.has(i) || !eixosPonte(i).includes(e)) return;
        const ok = j => tem.has(j) && eixosPonte(j).includes(e) && (e === 'v' || Math.floor(j / LARGURA) === Math.floor(i / LARGURA));
        let a = i; while (ok(a - passo)) a -= passo;
        const tiles = []; for (let j = a; ok(j); j += passo) { tiles.push(j); usado.add(j); }
        const c0 = e === 'h' ? posX(tiles[0] % LARGURA) : posZ(Math.floor(tiles[0] / LARGURA));
        linhas.push({ e, tiles, ini: c0 - .5, fim: c0 - .5 + tiles.length, id: e + tiles[0] + ':' + tiles.length,
          eixo: e === 'h' ? posZ(Math.floor(tiles[0] / LARGURA)) : posX(tiles[0] % LARGURA) });
      });
    });
    linhasPonte = linhas;
    // vagas estáveis: quem continua numa linha que não mudou fica; quem perdeu a linha vai embora aos poucos
    const vagas = [];
    linhas.forEach(L => { const n = Math.min(4, Math.max(1, Math.round(L.tiles.length * .8))); for (let q = 0; q < n; q++) vagas.push({ id: L.id + '#' + q, L, q }); });
    vagas.splice(16);
    const ids = new Set(vagas.map(v => v.id));
    pedestresPonte.forEach(k => { if (!ids.has(k.id)) k.sair = true; else delete k.sair; });
    vagas.forEach(v => {
      const k = pedestresPonte.find(o => o.id === v.id);
      if (k) { k.L = v.L; return; }
      const n = pedestresPonte.length + v.L.tiles[0];
      const obj = n % 6 === 3 ? criarCadeirante(n) : criarPessoa(n * 7 + 3, n % 5 === 4); scene.add(obj);
      const lado = v.q % 2 ? -1 : 1, larg = v.L.fim - v.L.ini;
      let p = v.L.ini + .15 + ((v.q * .37 + v.L.tiles[0] * .13) % 1) * Math.max(0, larg - .3);
      pedestresPonte.push({ id: v.id, L: v.L, obj, lado, sentido: v.q % 3 ? 1 : -1, p, v: .1 + ((n * .29) % 1) * .08, fase: n, esc: 0 });
    });
  }
  // o pedestre está (ou entraria) na faixa do cruzamento: lote da junção com a rua aberta do lado em que ele anda
  function faixaDaPonte(k, p) {
    const L = k.L, idx = Math.floor(p - L.ini);
    if (idx < 0 || idx >= L.tiles.length) return null;
    const i = L.tiles[idx];
    if (!ehPonteLocal(i)) return null;
    const f = formaPonte(i);
    if (!f.junta) return null;
    const lado = L.e === 'h' ? (k.lado > 0 ? 2 : 0) : (k.lado > 0 ? 1 : 3);
    if (!f.con.includes(lado)) return null;
    const meio = L.ini + idx + .5;
    if (Math.abs(p - meio) > .31) return null;
    const [cx, cz] = [posX(i % LARGURA), posZ(Math.floor(i / LARGURA))], [dx, dz] = DIRV[lado];
    return { i, x: cx + dx * CALCADA_JUNCAO, z: cz + dz * CALCADA_JUNCAO };
  }
  const carroPerto = (x, z, r) => carrosLocais.some(c => c.obj.visible && c.sumindo === undefined && !c.av && Math.hypot(c.obj.position.x - x, c.obj.position.z - z) < r);
  function moverPedestresPonte(dt, t, luzes) {
    montarLinhasPonte();
    pedestresPonte.forEach((k, n) => {
      const L = k.L;
      let passo = reduzido ? 0 : k.v * k.sentido * dt;
      const agora = faixaDaPonte(k, k.p);
      k.naFaixa = !!agora;
      if (agora) passo *= 2; // na faixa atravessa sem demorar
      else if (passo) {
        // antes de pôr o pé na faixa, olha os carros (depois de esperar muito, só não entra com carro em cima da faixa)
        const adiante = faixaDaPonte(k, k.p + passo + .06 * k.sentido);
        if (adiante && carroPerto(adiante.x, adiante.z, (k.espera || 0) > 6 ? .2 : .45)) { k.espera = (k.espera || 0) + dt; passo = 0; }
        else k.espera = 0;
      }
      k.p += passo;
      if (k.p > L.fim - .1) { k.p = L.fim - .1; k.sentido = -1; }
      if (k.p < L.ini + .1) { k.p = L.ini + .1; k.sentido = 1; }
      // afastamento do meio da pista: muda suave de uma ponte para a outra (simples, duplicada, cruzamento)
      const rel = k.p - L.ini, idx = Math.max(0, Math.min(L.tiles.length - 1, Math.floor(rel))), fr = rel - idx;
      let af = afastamentoPonte(L.tiles[idx]);
      if (fr < .12 && idx > 0) af += (afastamentoPonte(L.tiles[idx - 1]) - af) * (.5 - fr / .24);
      if (fr > .88 && idx < L.tiles.length - 1) af += (afastamentoPonte(L.tiles[idx + 1]) - af) * (.5 - (1 - fr) / .24);
      const lat = L.eixo + k.lado * (af + (n % 3 - 1) * .006), y = k.naFaixa ? .046 : .062;
      if (L.e === 'h') { k.obj.position.set(k.p, y, lat); k.obj.rotation.y = k.sentido > 0 ? Math.PI / 2 : -Math.PI / 2; }
      else { k.obj.position.set(lat, y, k.p); k.obj.rotation.y = k.sentido > 0 ? 0 : Math.PI; }
      const anda = passo !== 0;
      const passada = k.obj.userData.cadeirante ? 0 : animarPasso(k.obj, t * 9 + k.fase, anda);
      if (k.obj.userData.cadeirante && !reduzido && anda) k.obj.userData.rodas.forEach(w => { w.children[0].rotation.z = t * 6 * k.sentido; });
      k.obj.position.y += Math.abs(passada) * .006;
      const fora = k.sair || (n % 2 && luzes > .6 + (n % 7) * .05); // à noite metade vai para casa
      k.obj.visible = desvanecer(k, !fora, dt);
    });
    for (let n = pedestresPonte.length - 1; n >= 0; n--) if (pedestresPonte[n].sair && pedestresPonte[n].esc === 0) scene.remove(pedestresPonte.splice(n, 1)[0].obj);
  }
  // o carro da rua local para antes de quem já está atravessando a faixa do cruzamento sobre a ponte
  function pedestreNaFaixaDaPonte(c) {
    if (!pedestresPonte.length) return false;
    const r = c.obj.rotation.y, fx = Math.cos(r), fz = -Math.sin(r), p = c.obj.position;
    return pedestresPonte.some(k => k.naFaixa && k.obj.visible && [.1, .2].some(d => Math.hypot(k.obj.position.x - (p.x + fx * d), k.obj.position.z - (p.z + fz * d)) < .12));
  }

  /* ══ Vida urbana: festas, falas dos moradores, turistas, estudantes, gari ══ */
  const GRUPO_VIDA = { festa: null, chaveFesta: '', falas: null, chaveFalas: '', porticos: null, chavePorticos: '', checar: 0 };
  const corLin = hex => linear(hex);
  // lotes livres perto do centro, à beira da rua, sem árvore decorativa: palco das festas
  function lotesDeFesta() {
    const pref = s.mapa.findIndex(t => t && t.tipo === 'prefeitura');
    const cr = pref >= 0 ? Math.floor(pref / LARGURA) : LINHA_RUA, cc = pref >= 0 ? pref % LARGURA : COLUNA_RUA;
    const livres = [];
    s.mapa.forEach((l, i) => {
      if (l || !s.bairros[bairroDe(i).id] || !beiraRua(i) || enfeites[i]) return;
      livres.push([Math.hypot(Math.floor(i / LARGURA) - cr, i % LARGURA - cc), i]);
    });
    return livres.sort((a, b) => a[0] - b[0]).map(x => x[1]);
  }
  // varal de bandeirinhas (ou de lâmpadas) entre dois pontos, com a corda caindo no meio
  function varal(partes, a, b, cores, lampadas = false, k0 = 0) {
    const n = Math.max(4, Math.round(a.distanceTo(b) / .05));
    for (let k = 0; k <= n; k++) {
      const t = k / n, p = a.clone().lerp(b, t); p.y -= Math.sin(t * Math.PI) * .06;
      const ang = Math.atan2(b.x - a.x, b.z - a.z);
      if (k < n) { const q = a.clone().lerp(b, (k + 1) / n); q.y -= Math.sin((k + 1) / n * Math.PI) * .06; const len = p.distanceTo(q);
        partes.push([new THREE.BoxGeometry(.003, .003, len), '#5D4037', Mx((p.x + q.x) / 2, (p.y + q.y) / 2, (p.z + q.z) / 2, Math.atan2(p.y - q.y, Math.hypot(q.x - p.x, q.z - p.z)), ang)]); }
      const cor = cores[(k + k0) % cores.length];
      if (lampadas) partes.push([new THREE.SphereGeometry(.009, 6, 4), cor, Mx(p.x, p.y - .012, p.z)]);
      else if (k % 1 === 0) partes.push([new THREE.ConeGeometry(.016, .034, 3), cor, Mx(p.x, p.y - .02, p.z, Math.PI, ang + Math.PI / 2, 0, 1, 1, .15)]);
    }
  }
  const CORES_FESTA = ['#E53935', '#FDD835', '#1E88E5', '#43A047', '#FB8C00', '#8E24AA', '#FFFFFF'];
  function barraca(partes, x, z, rot, corToldo, k) {
    const M = (dx, y, dz) => { const c = Math.cos(rot), s2 = Math.sin(rot); return [x + dx * c + dz * s2, y, z - dx * s2 + dz * c]; };
    const P = (geo, cor, dx, y, dz, ry = 0) => { const [a, b2, c] = M(dx, y, dz); partes.push([geo, cor, Mx(a, b2, c, 0, rot + ry)]); };
    P(new THREE.BoxGeometry(.24, .012, .12), '#D7CCC8', 0, .1, 0);                   // tampo
    [[-.11, -.05], [.11, -.05], [-.11, .05], [.11, .05]].forEach(([a, b2]) => P(new THREE.BoxGeometry(.008, .2, .008), '#8D6E63', a, .1, b2));
    for (let f = 0; f < 6; f++) P(new THREE.BoxGeometry(.042, .006, .15), f % 2 ? '#FFFFFF' : corToldo, -.105 + f * .042, .205, 0); // toldo listrado
    for (let f = 0; f < 6; f++) P(new THREE.SphereGeometry(.014, 6, 4), ['#E53935', '#FB8C00', '#FDD835', '#7CB342', '#8E24AA'][(f + k) % 5], -.09 + f * .036, .118, -.02 + (f % 2) * .03);
  }
  function fogueira(g) {
    const partes = [];
    for (let k = 0; k < 6; k++) partes.push([new THREE.CylinderGeometry(.012, .014, .16, 6), '#6D4C41', Mx(0, .05, 0, 1.05, k * Math.PI / 3)]);
    for (let k = 0; k < 9; k++) partes.push([new THREE.SphereGeometry(.024, 6, 4), '#9E9E9E', Mx(Math.cos(k / 9 * 6.28) * .1, .015, Math.sin(k / 9 * 6.28) * .1)]);
    g.add(malha(juntar(partes), matVC(.9)));
    const chama = new THREE.Mesh(new THREE.ConeGeometry(.055, .16, 8), new THREE.MeshBasicMaterial({ color: '#FFB300', transparent: true, opacity: .9, toneMapped: false }));
    chama.position.y = .13; g.add(chama);
    const miolo = new THREE.Mesh(new THREE.ConeGeometry(.03, .1, 8), new THREE.MeshBasicMaterial({ color: '#FFF59D', toneMapped: false })); miolo.position.y = .1; g.add(miolo);
    const luz = new THREE.PointLight('#FF9800', 0, 1.6, 2); luz.position.y = .2; g.add(luz);
    g.userData.tick = t => { const f = 1 + Math.sin(t * 17) * .12 + Math.sin(t * 7.3) * .08; chama.scale.set(1, f, 1); miolo.scale.set(1, f * .9, 1); luz.intensity = luzesAgora * (1.4 + Math.sin(t * 13) * .3); };
  }
  function mastroSaoJoao(g) {
    g.add(malha(juntar([[new THREE.CylinderGeometry(.008, .011, .6, 8), '#8D6E63', Mx(0, .3, 0)], [new THREE.BoxGeometry(.1, .07, .004), '#E53935', Mx(.05, .56, 0)],
      [new THREE.CircleGeometry(.018, 12), '#FDD835', Mx(.05, .56, .003)]]), matVC(.8)));
  }
  // gente dançando em roda (quadrilha) ou pulando (bloco de carnaval)
  function dancarinos(g, n, raio, semente, modo) {
    const gente = [];
    for (let k = 0; k < n; k++) { const p = criarPessoa(semente + k * 5, false); g.add(p); gente.push({ obj: p, ang: k / n * Math.PI * 2, fase: k * .9 }); }
    g.userData.dancar = (t, dt) => gente.forEach((e, k) => {
      if (modo === 'roda') {
        if (!reduzido) e.ang += dt * .5;
        e.obj.position.set(Math.cos(e.ang) * raio, .03 + Math.abs(Math.sin(t * 6 + e.fase)) * .01, Math.sin(e.ang) * raio);
        e.obj.rotation.y = -e.ang; animarPasso(e.obj, t * 8 + e.fase, true);
        e.obj.userData.br1.rotation.z = -.9; e.obj.userData.br2.rotation.z = .9; // de mãos dadas
      } else {
        const pulo = reduzido ? 0 : Math.abs(Math.sin(t * 7 + e.fase)) * .035;
        e.obj.position.y = .02 + pulo; e.obj.userData.br1.rotation.x = -2.6 + Math.sin(t * 7 + e.fase) * .4; e.obj.userData.br2.rotation.x = -2.6 - Math.sin(t * 7 + e.fase) * .4;
      }
    });
    return gente;
  }
  function confetes(g, w, h, d) {
    const n = 90, pos = new Float32Array(n * 3), cor = new Float32Array(n * 3), vel = [];
    for (let k = 0; k < n; k++) { pos.set([(Math.random() - .5) * w, Math.random() * h, (Math.random() - .5) * d], k * 3); cor.set(corLin(CORES_FESTA[k % 6]), k * 3); vel.push(.08 + Math.random() * .1); }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('color', new THREE.BufferAttribute(cor, 3));
    const pts = new THREE.Points(geo, new THREE.PointsMaterial({ size: .025, vertexColors: true, toneMapped: false })); g.add(pts);
    g.userData.confete = dt => { if (reduzido) return; for (let k = 0; k < n; k++) { let y = pos[k * 3 + 1] - vel[k] * dt; if (y < 0) y = h; pos[k * 3 + 1] = y; pos[k * 3] += Math.sin(y * 20 + k) * .002; } geo.attributes.position.needsUpdate = true; };
  }
  // ── fogos de artifício (Ano Novo): estouros com partículas que caem e apagam
  const fogos = []; let proximoFogo = 0, ultimoFogo = 0, texFaisca = null;
  function estourarFogo(x, y, z) {
    const n = 70, pos = new Float32Array(n * 3), vel = [], cor = corLin(['#FF5252', '#FFD740', '#69F0AE', '#40C4FF', '#E040FB', '#FFFFFF'][Math.floor(Math.random() * 6)]);
    for (let k = 0; k < n; k++) { pos.set([x, y, z], k * 3); const v = new THREE.Vector3().randomDirection().multiplyScalar(.9 + Math.random() * .5); vel.push(v); }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    texFaisca = texFaisca || canvasTex(64, 64, ctx => { const gr = ctx.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(.25, 'rgba(255,255,255,.85)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); ctx.fillStyle = gr; ctx.fillRect(0, 0, 64, 64); });
    const m = new THREE.PointsMaterial({ size: .2, map: texFaisca, color: new THREE.Color(...cor), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false });
    const pts = new THREE.Points(geo, m); scene.add(pts); fogos.push({ pts, geo, vel, idade: 0 }); ultimoFogo = performance.now();
  }
  function moverFogos(dt, ativo) {
    const noite = hora >= 19 || hora < 5;
    if (ativo && noite && !reduzido && performance.now() > proximoFogo) {
      proximoFogo = performance.now() + 500 + Math.random() * 1100;
      estourarFogo(posX(COLUNA_RUA) + (Math.random() - .5) * 8, 2.9 + Math.random() * 1.6, posZ(LINHA_RUA) + (Math.random() - .5) * 6);
    }
    for (let k = fogos.length - 1; k >= 0; k--) {
      const f = fogos[k]; f.idade += dt;
      const p = f.geo.attributes.position;
      for (let q = 0; q < p.count; q++) { f.vel[q].y -= dt * .6; f.vel[q].multiplyScalar(1 - dt * 1.2); p.setXYZ(q, p.getX(q) + f.vel[q].x * dt, p.getY(q) + f.vel[q].y * dt, p.getZ(q) + f.vel[q].z * dt); }
      p.needsUpdate = true; f.pts.material.opacity = Math.max(0, 1 - f.idade / 1.8);
      if (f.idade > 1.8) { scene.remove(f.pts); f.geo.dispose(); f.pts.material.dispose(); fogos.splice(k, 1); }
    }
  }
  function montarFestas(lista, lotes) {
    const g = new THREE.Group(), partes = [], luzinhas = [];
    const [a, b] = trechoReto('h'), zAv = posZ(LINHA_RUA);
    const usar = () => lotes.shift();
    const noLote = (i, monta) => { if (i === undefined) return null; const q = new THREE.Group(); q.position.set(posX(i % LARGURA), 0, posZ(Math.floor(i / LARGURA))); q.userData.lote = i; monta(q); g.add(q); return q; };
    if (lista.includes('carnaval')) {
      for (let c = a; c <= b; c += 2) varal(partes, new THREE.Vector3(posX(c), .62, zAv - .47), new THREE.Vector3(posX(c), .62, zAv + .47), CORES_FESTA, false, c);
      // bloco na calçada: anda devagar pela avenida, pulando com os braços para cima
      const bloco = new THREE.Group(); bloco.userData.bloco = { p: posX(a), ini: posX(a), fim: posX(b) };
      const gente = dancarinos(bloco, 9, 0, 300, 'pulo');
      gente.forEach((e, k) => { e.obj.position.set((k % 5) * .07 - .14, .02, Math.floor(k / 5) * .07); e.obj.rotation.y = Math.PI / 2; });
      const estandarte = malha(juntar([[new THREE.CylinderGeometry(.004, .004, .3, 6), '#8D6E63', Mx(0, .15)], [new THREE.BoxGeometry(.004, .09, .12), '#8E24AA', Mx(0, .26)], [new THREE.BoxGeometry(.005, .02, .1), '#FDD835', Mx(0, .26)]]), matVC(.7));
      estandarte.position.set(.2, 0, 0); bloco.add(estandarte);
      confetes(bloco, .5, .5, .3); bloco.position.set(posX(a), 0, zAv + .44); g.add(bloco); g.userData.bloco = bloco;
    }
    if (lista.includes('junina')) noLote(usar(), q => {
      q.add(malha(new THREE.CircleGeometry(.46, 24).rotateX(-Math.PI / 2), mat('#B58B5A'), 0, .028, 0));
      const fogo = new THREE.Group(); fogueira(fogo); q.add(fogo); q.userData.fogo = fogo;
      const mastro = new THREE.Group(); mastroSaoJoao(mastro); mastro.position.set(-.36, .03, -.36); q.add(mastro);
      const p = [];
      [[-.42, -.42], [.42, -.42], [.42, .42], [-.42, .42]].forEach(([x, z], k) => { p.push([new THREE.CylinderGeometry(.005, .006, .5, 6), '#8D6E63', Mx(x, .27, z)]); varal(p, new THREE.Vector3(x, .5, z), new THREE.Vector3(0, .5, 0), CORES_FESTA, false, k); });
      barraca(p, .3, -.34, 0, '#E53935', 1); barraca(p, -.3, .34, Math.PI, '#1E88E5', 2);
      q.add(malha(juntar(p), matVC(.8)));
      const roda = new THREE.Group(); dancarinos(roda, 8, .22, 500, 'roda'); roda.position.y = .0; q.add(roda); q.userData.roda = roda;
    });
    if (lista.includes('feira')) noLote(usar(), q => {
      const p = [[new THREE.BoxGeometry(.9, .006, .9), '#B0A79A', Mx(0, .032, 0)]];
      barraca(p, -.2, -.22, 0, '#43A047', 0); barraca(p, .2, -.22, 0, '#FB8C00', 1); barraca(p, -.2, .22, Math.PI, '#E53935', 2); barraca(p, .2, .22, Math.PI, '#1E88E5', 3);
      for (let k = 0; k < 6; k++) p.push([new THREE.BoxGeometry(.05, .03, .04), '#A1887F', Mx(-.36 + k * .14, .05, (k % 2 ? 1 : -1) * .38)]); // caixotes
      q.add(malha(juntar(p), matVC(.8)));
      const roda = new THREE.Group(); const gente = dancarinos(roda, 6, .02, 700, 'pulo');
      gente.forEach((e, k) => { const pos = [[-.2, -.1], [.2, -.1], [-.2, .1], [.2, .1], [0, -.05], [.05, .08]][k]; e.obj.position.set(pos[0], .03, pos[1]); e.obj.rotation.y = k < 2 ? Math.PI : k < 4 ? 0 : k; });
      roda.userData.parados = gente; q.add(roda); q.userData.feira = true;
    });
    if (lista.includes('natal')) {
      const cores = ['#FFEB3B', '#FF5252', '#69F0AE', '#40C4FF', '#FFFFFF'];
      for (let c = a; c <= b; c += 2) varal(luzinhas, new THREE.Vector3(posX(c), .6, zAv - .47), new THREE.Vector3(posX(c), .6, zAv + .47), cores, true, c);
      noLote(usar(), q => {
        const p = [[new THREE.CylinderGeometry(.025, .03, .1, 8), '#6D4C41', Mx(0, .08)]];
        [[.3, .3, .3], [.24, .26, .5], [.17, .22, .68], [.1, .18, .84]].forEach(([r, h, y]) => p.push([new THREE.ConeGeometry(r, h, 12), '#2E7D32', Mx(0, y)]));
        p.push([new THREE.OctahedronGeometry(.045), '#FFD600', Mx(0, .97)]);
        for (let k = 0; k < 4; k++) p.push([new THREE.BoxGeometry(.07, .06, .07), ['#E53935', '#1E88E5', '#FDD835', '#8E24AA'][k], Mx(Math.cos(k * 1.6) * .22, .06, Math.sin(k * 1.6) * .22, 0, k)]); // presentes
        q.add(malha(juntar(p), matVC(.7)));
        const bolas = [];
        for (let k = 0; k < 26; k++) { const y = .25 + (k / 26) * .55, r = .27 * (1 - (y - .2) / .75) + .02, an = k * 2.4; bolas.push([new THREE.SphereGeometry(.016, 6, 4), cores[k % 5], Mx(Math.cos(an) * r, y, Math.sin(an) * r)]); }
        juntarLuzes(q, bolas);
      });
    }
    if (partes.length) g.add(malha(juntar(partes), matVC(.8)));
    if (luzinhas.length) juntarLuzes(g, luzinhas);
    return g;
  }
  // lâmpadas coloridas: piscam e brilham mais à noite
  function juntarLuzes(g, partes) {
    const m = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false });
    const luzes = new THREE.Mesh(juntar(partes), m); luzes.castShadow = false; g.add(luzes);
    const tick = t => { const b = .55 + luzesAgora * .9 + (reduzido ? 0 : Math.sin(t * 3) * .15); m.color.setScalar(b); };
    (g.userData.luzes = g.userData.luzes || []).push(tick);
  }
  function sincronizarFestas() {
    const lista = typeof festasAtivas === 'function' ? festasAtivas() : [];
    const precisa = (lista.includes('junina') ? 1 : 0) + (lista.includes('feira') ? 1 : 0) + (lista.includes('natal') ? 1 : 0);
    const lotes = precisa ? lotesDeFesta().slice(0, precisa) : [];
    const chave = lista.join(',') + '|' + lotes.join(',');
    if (chave === GRUPO_VIDA.chaveFesta) return;
    GRUPO_VIDA.chaveFesta = chave;
    if (GRUPO_VIDA.festa) { scene.remove(GRUPO_VIDA.festa); GRUPO_VIDA.festa = null; }
    if (lista.length) { GRUPO_VIDA.festa = montarFestas(lista, lotes.slice()); scene.add(GRUPO_VIDA.festa); }
  }
  function animarFestas(dt, t) {
    const g = GRUPO_VIDA.festa;
    moverFogos(dt, (s.eventosMes || []).includes('anoNovo'));
    if (!g) return;
    (g.userData.luzes || []).forEach(f => f(t));
    const dia = hora >= 9 && hora < 22;
    const bloco = g.userData.bloco;
    if (bloco) {
      bloco.visible = dia;
      const b = bloco.userData.bloco;
      if (!reduzido) { b.p += dt * .09; if (b.p > b.fim) b.p = b.ini; }
      bloco.position.x = b.p; bloco.userData.dancar(t, dt); if (bloco.userData.confete) bloco.userData.confete(dt);
    }
    g.children.forEach(q => {
      (q.userData.luzes || []).forEach(f => f(t));
      if (q.userData.fogo) q.userData.fogo.userData.tick(t);
      if (q.userData.roda) { q.userData.roda.visible = hora >= 16 || hora < 1; q.userData.roda.userData.dancar(t, dt); }
      if (q.userData.feira) { q.visible = hora >= 6 && hora < 14; q.children.forEach(c => { if (c.userData.parados) c.userData.parados.forEach((e, k) => { e.obj.rotation.z = reduzido ? 0 : Math.sin(t * 1.5 + k) * .04; animarPasso(e.obj, 0, false); }); }); }
    });
  }

  // ── Falas dos moradores: balões de conversa sobre casas e lojas; clicar explica e sugere a solução
  const cacheFala = {};
  function spriteFala(emoji, problema) {
    const k = emoji + problema;
    if (!cacheFala[k]) {
      const tex = canvasTex(160, 140, ctx => {
        ctx.fillStyle = 'rgba(0,0,0,.22)'; ctx.beginPath(); ctx.roundRect ? ctx.roundRect(10, 10, 144, 96, 30) : ctx.rect(10, 10, 144, 96); ctx.fill();
        ctx.fillStyle = problema ? '#FFF8E1' : '#FFFFFF'; ctx.strokeStyle = problema ? '#F57C00' : '#43A047'; ctx.lineWidth = 7;
        ctx.beginPath(); ctx.roundRect ? ctx.roundRect(6, 6, 144, 96, 30) : ctx.rect(6, 6, 144, 96); ctx.fill(); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(40, 98); ctx.lineTo(30, 132); ctx.lineTo(70, 100); ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.fillRect(42, 92, 26, 10);
        ctx.font = '58px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillStyle = '#000'; ctx.fillText(emoji, 78, 58);
      });
      cacheFala[k] = new THREE.SpriteMaterial({ map: tex, depthTest: false, sizeAttenuation: false, toneMapped: false });
    }
    const sp = new THREE.Sprite(cacheFala[k]); sp.layers.set(1); sp.renderOrder = 9; sp.center.set(.2, 0);
    return sp;
  }
  let falasAtuais = [];
  function sincronizarFalas() {
    const lista = typeof falasDosMoradores === 'function' ? falasDosMoradores() : [];
    const chave = lista.map(f => f.tile + f.emoji).join(',');
    if (chave === GRUPO_VIDA.chaveFalas) return;
    GRUPO_VIDA.chaveFalas = chave; falasAtuais = lista;
    if (GRUPO_VIDA.falas) scene.remove(GRUPO_VIDA.falas);
    const g = GRUPO_VIDA.falas = new THREE.Group(); scene.add(g);
    lista.forEach((f, k) => {
      const alvo = predios[f.tile]; if (!alvo || baloes[f.tile]) return;
      const sp = spriteFala(f.emoji, f.tipo !== 'elogio'); sp.scale.set(.062, .054, 1);
      sp.position.set(alvo.position.x + .12, (alvo.userData.altura || .6) + .25, alvo.position.z);
      sp.userData = { fala: f, base: sp.position.y, fase: k * 1.3 }; g.add(sp);
    });
  }
  function falaNoPonto(cx, cy) {
    if (!pronto || !GRUPO_VIDA.falas || !GRUPO_VIDA.falas.visible) return null;
    const b = cv.getBoundingClientRect(), ray = new THREE.Raycaster();
    ray.setFromCamera(new THREE.Vector2(((cx - b.left) / b.width) * 2 - 1, -((cy - b.top) / b.height) * 2 + 1), camera);
    ray.layers.enable(1);
    const hit = ray.intersectObjects(GRUPO_VIDA.falas.children, false)[0];
    return hit ? hit.object.userData.fala : null;
  }

  // ── Pórtico dos bairros completos: placa com o nome e uma estrela
  function sincronizarPorticos() {
    const feitos = BAIRROS.filter(b => s.bairrosCompletos && s.bairrosCompletos[b.id] && s.bairros[b.id]);
    const chave = feitos.map(b => b.id).join(',');
    if (chave === GRUPO_VIDA.chavePorticos) return;
    GRUPO_VIDA.chavePorticos = chave;
    if (GRUPO_VIDA.porticos) scene.remove(GRUPO_VIDA.porticos);
    const g = GRUPO_VIDA.porticos = new THREE.Group(); scene.add(g);
    feitos.forEach(b => {
      const tex = canvasTex(512, 160, ctx => {
        ctx.fillStyle = '#1B5E20'; ctx.fillRect(0, 0, 512, 160); ctx.strokeStyle = '#F2B705'; ctx.lineWidth = 12; ctx.strokeRect(6, 6, 500, 148);
        ctx.fillStyle = '#FFFFFF'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.font = '800 62px Nunito, sans-serif'; ctx.fillText(`⭐ ${b.nome}`, 256, 84);
      });
      // no canto do bairro mais perto do centro da cidade
      const cantos = [[b.r0, b.c0, -1, -1], [b.r0, b.c1, -1, 1], [b.r1, b.c0, 1, -1], [b.r1, b.c1, 1, 1]];
      const [r, c, dr, dc] = cantos.sort((p, q) => Math.hypot(p[0] - LINHA_RUA, p[1] - COLUNA_RUA) - Math.hypot(q[0] - LINHA_RUA, q[1] - COLUNA_RUA))[0];
      const q = new THREE.Group();
      q.add(malha(juntar([[new THREE.BoxGeometry(.025, .5, .025), '#5D4037', Mx(-.24, .25)], [new THREE.BoxGeometry(.025, .5, .025), '#5D4037', Mx(.24, .25)]]), matVC(.8)));
      const placa = new THREE.Mesh(new THREE.BoxGeometry(.52, .16, .02), [mat('#1B5E20'), mat('#1B5E20'), mat('#1B5E20'), mat('#1B5E20'), new THREE.MeshStandardMaterial({ map: tex, roughness: .6 }), new THREE.MeshStandardMaterial({ map: tex, roughness: .6 })]);
      placa.position.y = .44; q.add(placa);
      q.position.set(posX(c) + dc * .5, 0, posZ(r) + dr * .5);
      q.rotation.y = Math.atan2(posX(COLUNA_RUA) - q.position.x, posZ(LINHA_RUA) - q.position.z); // placa virada para o centro
      g.add(q);
    });
  }

  // ── Mais gente na rua: turistas, crianças indo para a escola e o gari de manhã
  const extras = [];
  function criarTurista(n) {
    const p = criarPessoa(n * 11 + 3);
    p.add(malha(juntar([
      [new THREE.BoxGeometry(.03, .04, .018), ['#FF7043', '#26A69A', '#5C6BC0'][n % 3], Mx(0, .11, -.026)],   // mochila
      [new THREE.CylinderGeometry(.027, .027, .003, 14), '#FFF3E0', Mx(0, .177)], [new THREE.CylinderGeometry(.016, .018, .013, 12), '#FFF3E0', Mx(0, .184)], // chapéu
      [new THREE.BoxGeometry(.018, .012, .01), '#212121', Mx(0, .118, .026)],                                    // câmera no peito
    ]), matVC(.7)));
    return p;
  }
  function criarGari(n) {
    const p = criarPessoa(n * 13 + 2);
    p.add(malha(juntar([
      [new THREE.CylinderGeometry(.028, .023, .05, 12), '#FF6D00', Mx(0, .113, 0, 0, 0, 0, 1, 1, .75)],  // colete laranja
      [new THREE.CylinderGeometry(.0285, .0285, .006, 12), '#E0E0E0', Mx(0, .11, 0, 0, 0, 0, 1, 1, .76)], // faixa refletiva
      [new THREE.CylinderGeometry(.003, .003, .17, 5), '#A1887F', Mx(.035, .085, .03, .5)],             // vassoura
      [new THREE.BoxGeometry(.05, .012, .02), '#FBC02D', Mx(.035, .012, .07, .5)],
    ]), matVC(.8)));
    return p;
  }
  function sincronizarExtras() {
    const tur = Math.min(6, Math.floor(((s.turismo && s.turismo.turistas) || 0) / 10));
    const escola = conta(s, 'escola') + conta(s, 'creche') > 0 ? Math.min(6, 2 + Math.floor((s.pop || 0) / 40)) : 0;
    const gari = (s.pop || 0) >= 20 ? 1 : 0;
    // cada um tem sua identidade (tipo e número): quem continua não é recriado, quem sobra vai embora aos poucos
    const quer = new Map();
    for (let k = 0; k < tur; k++) quer.set('turista' + k, () => [criarTurista(k), 'turista', .1, k + 1]);
    for (let k = 0; k < escola; k++) quer.set('escolar' + k, () => [criarPessoa(k * 4 + 2, true), 'escolar', .16, k + 2]); // números pares: com mochila
    if (gari) quer.set('gari0', () => [criarGari(1), 'gari', .05, 3]);
    extras.forEach(k => { if (quer.has(k.id)) { delete k.sair; quer.delete(k.id); } else k.sair = true; });
    quer.forEach((fazer, id) => {
      const [obj, tipo, v, n] = fazer();
      const horizontal = n % 2 === 0, [a, b] = trechoReto(horizontal ? 'h' : 'v'), centro = horizontal ? posX : posZ;
      const ini = centro(a) - .5, fim = centro(b) + .5; scene.add(obj);
      extras.push({ id, obj, tipo, horizontal, lado: n % 4 < 2 ? 1 : -1, sentido: n % 3 ? 1 : -1, ini, fim, p: foraDoCruzamento(horizontal, ini + .3 + ((n * .37) % 1) * (fim - ini - .6)), v, fase: n, esc: 0 });
    });
  }
  function moverExtras(dt, t) {
    const escolar = (hora >= 6.5 && hora < 8) || (hora >= 11.5 && hora < 13) || (hora >= 17 && hora < 18.5);
    extras.forEach((k, n) => {
      // cada um chega e vai embora no seu horário, sumindo devagar (não todos no mesmo quadro)
      const atraso = (n % 5) * .07;
      const ver = !k.sair && (k.tipo === 'turista' ? hora >= 8 + atraso && hora < 21 - atraso : k.tipo === 'escolar' ? escolar || (k.obj.visible && hora >= 18.5 && hora < 18.5 + atraso) : hora >= 5 && hora < 10);
      k.obj.visible = desvanecer(k, ver, dt);
      if (!k.obj.visible) return;
      k.p += passoNaCalcada(k, dt, t);
      if (k.p > k.fim - .08) { k.p = k.fim - .08; k.sentido = -1; }
      if (k.p < k.ini + .08) { k.p = k.ini + .08; k.sentido = 1; }
      const calcada = .43 * k.lado + (n % 3 - 1) * .012;
      if (k.horizontal) { k.obj.position.set(k.p, 0, posZ(LINHA_RUA) + calcada); k.obj.rotation.y = k.sentido > 0 ? Math.PI / 2 : -Math.PI / 2; }
      else { k.obj.position.set(posX(COLUNA_RUA) + calcada, 0, k.p); k.obj.rotation.y = k.sentido > 0 ? 0 : Math.PI; }
      const passo = animarPasso(k.obj, t * (k.tipo === 'gari' ? 5 : 9) + k.fase, !k.espera);
      k.obj.position.y = Math.abs(passo) * .006;
      if (k.tipo === 'turista' && !reduzido && !k.espera && Math.abs(k.p - centroCruzamento(k.horizontal)) > .6 && Math.sin(t * .7 + n * 2) > .93) { k.p -= k.v * k.sentido * dt; animarPasso(k.obj, 0, false); } // parou para tirar foto
    });
    for (let n = extras.length - 1; n >= 0; n--) if (extras[n].sair && extras[n].esc === 0) scene.remove(extras.splice(n, 1)[0].obj);
  }
  function criarCachorro(n) {
    const pelo = ['#8D6E63', '#F5F5F5', '#212121', '#D7A86E'][n % 4];
    const corpo = juntar([[new THREE.CapsuleGeometry(.014, .04, 3, 8), pelo, Mx(0, .035, 0, Math.PI / 2)], [new THREE.SphereGeometry(.014, 8, 6), pelo, Mx(0, .05, .033)],
      [new THREE.BoxGeometry(.012, .01, .014), tom(pelo, -.25), Mx(0, .046, .047)], [new THREE.BoxGeometry(.008, .012, .004), tom(pelo, -.3), Mx(-.008, .064, .03)], [new THREE.BoxGeometry(.008, .012, .004), tom(pelo, -.3), Mx(.008, .064, .03)],
      [new THREE.CylinderGeometry(.003, .002, .03, 5), pelo, Mx(0, .05, -.035, -.8)]]);
    const pata = juntar([[new THREE.CylinderGeometry(.004, .004, .026, 5), pelo, Mx(0, -.013)]]);
    const g = new THREE.Group(), m = matVC(.9);
    g.add(new THREE.Mesh(corpo, m));
    const patas = [[-.008, .018], [.008, .018], [-.008, -.018], [.008, -.018]].map(([x, z]) => { const p = new THREE.Mesh(pata, m); p.position.set(x, .026, z); g.add(p); return p; });
    g.userData.patas = patas;
    return g;
  }

  /* ── Chuva ──────────────────────────────────────────────────────────────── */
  function montarChuva() {
    const n = 1400, pos = new Float32Array(n * 6);
    for (let k = 0; k < n; k++) {
      const x = (Math.random() - .5) * (LARGURA + 4), y = Math.random() * 9, z = (Math.random() - .5) * (ALTURA + 4);
      pos.set([x, y, z, x + .03, y + .28, z], k * 6);
    }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    chuva = new THREE.LineSegments(geo, new THREE.LineBasicMaterial({ color: '#B8CDE6', transparent: true, opacity: .55 }));
    chuva.visible = false; chuva.frustumCulled = false; scene.add(chuva);
  }
  function moverChuva(dt) {
    chuva.visible = !!s.chuva;
    if (!chuva.visible || reduzido) return;
    const p = chuva.geometry.attributes.position.array;
    for (let k = 0; k < p.length; k += 6) {
      p[k + 1] -= 11 * dt; p[k + 4] -= 11 * dt;
      if (p[k + 1] < 0) { p[k + 1] += 9; p[k + 4] += 9; }
    }
    chuva.geometry.attributes.position.needsUpdate = true;
  }

  /* ── Céu, sol e lua ─────────────────────────────────────────────────────── */
  function montarCeu() {
    ceuMat = new THREE.ShaderMaterial({
      uniforms: { topo: { value: new THREE.Color('#3E8EDB') }, base: { value: new THREE.Color('#BFE3FA') } },
      vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: 'uniform vec3 topo; uniform vec3 base; varying vec3 vP; void main(){ float h = clamp(vP.y * 1.8 + .05, 0., 1.); gl_FragColor = vec4(mix(base, topo, pow(h, .7)), 1.);\n#include <encodings_fragment>\n}',
      side: THREE.BackSide, depthWrite: false, fog: false, toneMapped: false,
    });
    const ceu = new THREE.Mesh(new THREE.SphereGeometry(95, 32, 16), ceuMat);
    ceu.renderOrder = -1; scene.add(ceu);
    const disco = (desenhar) => {
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: canvasTex(128, 128, desenhar), fog: false, depthWrite: false, transparent: true, toneMapped: false }));
      sp.scale.set(9, 9, 1); scene.add(sp); return sp;
    };
    solDisco = disco((ctx) => {
      const g = ctx.createRadialGradient(64, 64, 4, 64, 64, 64);
      g.addColorStop(0, 'rgba(255,255,240,1)'); g.addColorStop(.25, 'rgba(255,240,180,1)'); g.addColorStop(.4, 'rgba(255,210,120,.35)'); g.addColorStop(1, 'rgba(255,200,100,0)');
      ctx.fillStyle = g; ctx.fillRect(0, 0, 128, 128);
    });
    luaDisco = disco((ctx) => {
      const g = ctx.createRadialGradient(64, 64, 18, 64, 64, 64);
      g.addColorStop(0, 'rgba(200,215,255,.25)'); g.addColorStop(1, 'rgba(200,215,255,0)');
      ctx.fillStyle = g; ctx.fillRect(0, 0, 128, 128);
      ctx.fillStyle = '#F2F0E0'; ctx.beginPath(); ctx.arc(64, 64, 20, 0, 7); ctx.fill();
      ctx.fillStyle = 'rgba(160,160,150,.5)'; [[58, 58, 5], [70, 68, 4], [62, 74, 3]].forEach(([x, y, r]) => { ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill(); });
    });
    luaDisco.scale.set(6, 6, 1);
  }

  // O céu atual vira mapa de ambiente: vidros, água e metais refletem o dia, o entardecer e a noite
  function atualizarAmbiente() {
    if (Math.abs(diaAtual - envDia) < .08 && envChuva === !!s.chuva) return;
    envDia = diaAtual; envChuva = !!s.chuva;
    if (!envCena) { envCena = new THREE.Scene(); envCena.add(new THREE.Mesh(new THREE.SphereGeometry(50, 32, 16), ceuMat)); }
    const novo = pmrem.fromScene(envCena, 0, .1, 100);
    if (envAlvo) envAlvo.dispose();
    envAlvo = novo;
    materiaisReflexo.forEach(m => { if (!m.envMap) m.needsUpdate = true; m.envMap = novo.texture; });
  }

  const lerpCor = (a, b, k) => new THREE.Color(a).lerp(new THREE.Color(b), k);
  const suave = x => x * x * (3 - 2 * x);
  // Ajusta toda a iluminação para a hora h (0–24)
  function aplicarHora(h) {
    const ang = (h - 6) / 13 * Math.PI;          // sol nasce às 6h e se põe às 19h
    const elev = Math.sin(ang);
    const dia = suave(Math.max(0, Math.min(1, (elev + .06) / .4)));
    diaAtual = dia;
    const crep = Math.max(0, 1 - Math.abs(elev) / .32) * (h > 4 && h < 21 ? 1 : 0);
    const nublado = s.chuva ? 1 : 0;
    if (matRua && matRua.userData.molhado !== nublado) {
      [matRua, matCruz, matAvenida, matAsfalto()].forEach(m => { m.roughness = nublado ? .28 : .92; m.metalness = nublado ? .15 : 0; m.userData.molhado = nublado; });
      if (matGrama) matGrama.roughness = nublado ? .7 : 1;
      if (matCampo) matCampo.roughness = matGrama.roughness;
    }
    const luzes = Math.max(0, Math.min(1, 1 - dia * (nublado ? 1.1 : 1.7)));

    const dirSol = new THREE.Vector3(Math.cos(ang) * 1, Math.max(elev, -.3), -.45).normalize();
    const dirLuz = new THREE.Vector3(Math.cos(ang), Math.max(elev, .3), -.45).normalize(); // sombra nunca rasante
    const centro = controls ? new THREE.Vector3(Math.round(controls.target.x), 0, Math.round(controls.target.z)) : new THREE.Vector3();
    sol.position.copy(centro).addScaledVector(dirLuz, 30); sol.target.position.copy(centro); sol.target.updateMatrixWorld(); sol.intensity = 1.7 * dia * (nublado ? .3 : 1);
    sol.color.copy(lerpCor('#FFF3DD', '#FF9A55', crep * .85));
    const dirLua = new THREE.Vector3(-Math.cos(ang), Math.max(-elev, .25), .35).normalize();
    lua.position.copy(dirLua).multiplyScalar(30); lua.intensity = .5 * (1 - dia);
    solDisco.position.copy(dirSol).multiplyScalar(80); solDisco.visible = elev > -.1;
    luaDisco.position.copy(dirLua).multiplyScalar(80); luaDisco.visible = dia < .6;

    const topo = lerpCor('#0A1430', '#3E8EDB', dia), base = lerpCor('#1A2A4F', '#BFE3FA', dia);
    base.lerp(new THREE.Color('#F59A5B'), crep * .75); topo.lerp(new THREE.Color('#4E5FA0'), crep * .4);
    if (nublado) { topo.lerp(new THREE.Color('#5F6B7A'), .65 * dia + .2); base.lerp(new THREE.Color('#8C97A3'), .6 * dia + .2); }
    solDisco.visible = solDisco.visible && !nublado;
    ceuMat.uniforms.topo.value.copy(topo); ceuMat.uniforms.base.value.copy(base);
    scene.fog.color.copy(base);
    hemi.intensity = .3 + .42 * dia;
    hemi.color.copy(lerpCor('#4A5E96', '#D6EEFF', dia)); hemi.groundColor.copy(lerpCor('#1A2233', '#5E7F45', dia));
    estrelas.material.opacity = 1 - dia;
    const iluminada = conta(s, 'iluminacao') > 0; // sem iluminação pública, os postes ficam quase apagados
    basicosDia.forEach(m => m.color.copy(m.userData.base).multiplyScalar(.18 + .82 * dia));
    // os postes sempre acendem à noite; sem a 💡 Iluminação Pública são lâmpadas antigas, alaranjadas e mais fracas,
    // e com o serviço viram LED de luz branca-quente, mais forte
    luzesAgora = luzes; ruaIluminada = iluminada; matPoca.opacity = luzes * (iluminada ? .72 : .55);
    matHalo.opacity = luzes * (iluminada ? .85 : .65);
    if (matLampada.userData.led !== iluminada) {
      matLampada.userData.led = iluminada;
      const [a, b] = iluminada ? ['#FFD9A0', '#FFC877'] : ['#FF9F45', '#FF9A3C'];
      matLampada.emissive.set(a); matHalo.color.set(a); matPoca.color.set(b);
      luzesRua.forEach(l => l.color.set(iluminada ? '#FFC98A' : '#FF9A45'));
    }
    PECAS.lanterna.emissiveIntensity = .15 + luzes * 1.6; PECAS.facho.opacity = luzes * .32;
    materiaisNoturnos.forEach(m => { m.emissiveIntensity = m.userData.poste ? luzes * (iluminada ? 2.4 : 1.5) : m.userData.farol ? luzes * 1.8 : luzes * .95; });
    nuvens.forEach(n => n.children.forEach(b => { b.material.color.copy(lerpCor('#3A4763', '#FFFFFF', dia)).lerp(new THREE.Color('#FFC59A'), crep * .5); b.material.opacity = .3 + .65 * dia; if (nublado) b.material.color.lerp(new THREE.Color('#6B7380'), .6); }));
    return luzes;
  }

  /* ── Placas (sprites com emoji) ─────────────────────────────────────────── */
  const cacheSprite = {};
  function spriteEmoji(emoji, fundo = 'rgba(255,255,255,.92)', borda = null) {
    const k = emoji + fundo + borda;
    if (!cacheSprite[k]) {
      const tex = canvasTex(128, 128, (ctx) => {
        ctx.fillStyle = 'rgba(0,0,0,.25)'; ctx.beginPath(); ctx.arc(66, 70, 52, 0, 7); ctx.fill();
        ctx.fillStyle = fundo; ctx.beginPath(); ctx.arc(64, 64, 52, 0, 7); ctx.fill();
        if (borda) { ctx.strokeStyle = borda; ctx.lineWidth = 8; ctx.stroke(); }
        ctx.font = '64px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif';
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(emoji, 64, 70);
      });
      cacheSprite[k] = new THREE.SpriteMaterial({ map: tex, depthTest: false, sizeAttenuation: false, toneMapped: false }); // tamanho fixo na tela
    }
    const sp = new THREE.Sprite(cacheSprite[k]);
    sp.layers.set(1);
    sp.renderOrder = 10;
    return sp;
  }

  /* ── Comércio de rua e praças (comercio.js) ──────────────────────────────── */
  const listrado = (cor, cor2 = '#FFFFFF', n = 8) => new THREE.MeshStandardMaterial({ roughness: .8, map: canvasTex(64, 16, ctx => { for (let k = 0; k < n; k++) { ctx.fillStyle = k % 2 ? cor2 : cor; ctx.fillRect(k * 64 / n, 0, 64 / n, 16); } }) });
  const nivelDoLote = i => (i >= 0 && s.mapa[i] ? (s.mapa[i].nivel || 1) : 1);
  // mesinha com cadeiras (e guarda-sol, se tiver cor)
  function mesinha(det, x, z, corMesa, corCadeira, sol) {
    det.push([new THREE.CylinderGeometry(.045, .045, .01, 12), corMesa, Mx(x, .1, z)], [new THREE.CylinderGeometry(.006, .006, .07, 6), '#616161', Mx(x, .065, z)]);
    [[-.07, 0], [.07, 0]].forEach(([dx, dz]) => { det.push([new THREE.BoxGeometry(.04, .008, .04), corCadeira, Mx(x + dx, .07, z + dz)], [new THREE.BoxGeometry(.006, .045, .04), corCadeira, Mx(x + dx * 1.3, .095, z + dz)]); });
    if (sol) { det.push([new THREE.CylinderGeometry(.004, .004, .2, 4), '#ECEFF1', Mx(x, .2, z)], [new THREE.ConeGeometry(.11, .05, 8), sol, Mx(x, .31, z)]); }
  }
  // varal de lampadinhas entre dois pontos (acende à noite)
  function varalLuzes(g, a, b, y, n = 7) {
    const partes = [];
    for (let k = 0; k <= n; k++) { const f = k / n; partes.push([new THREE.SphereGeometry(.009, 6, 4), '#FFFFFF', Mx(a[0] + (b[0] - a[0]) * f, y - Math.sin(f * Math.PI) * .04, a[1] + (b[1] - a[1]) * f)]); }
    g.add(malha(juntar(partes), matLampada));
  }
  // Loja de rua: corpo, vitrines, porta, faixa do letreiro, toldo e andares que crescem com o nível
  function lojaRua(g, n, i, o) {
    const nivel = nivelDoLote(i), W = o.W || .72, H = .42, D = o.D || .5, z = o.z === undefined ? -.1 : o.z, fz = z + D / 2;
    calcada(g);
    g.add(caixa(W, H, D, fachada(o.parede, 3, 1, { parede: o.mat || 'reboco', vidro: o.vidro }), 0, .03, z));
    const det = [], vid = [], fundos = [];
    if (!o.semVitrine) [-1, 1].forEach(sx => {
      const cx = sx * W * .29;
      det.push([new THREE.BoxGeometry(W * .34, .2, .012), '#263238', Mx(cx, .165, fz + .004)]);
      vid.push([new THREE.BoxGeometry(W * .32, .18, .004), '#FFFFFF', Mx(cx, .165, fz + .013)]);
      fundos.push([new THREE.BoxGeometry(W * .32, .18, .001), '#FFFFFF', Mx(cx, .165, fz + .0105)]);
      det.push([new THREE.BoxGeometry(W * .36, .025, .03), '#B0A99E', Mx(cx, .055, fz + .015)]);
      if (o.vitrine) o.vitrine(det, cx, fz + .012, sx);
    });
    det.push([new THREE.BoxGeometry(.15, .24, .012), '#263238', Mx(0, .15, fz + .004)]);       // porta
    vid.push([new THREE.BoxGeometry(.13, .22, .004), '#FFFFFF', Mx(0, .15, fz + .013)]);
    det.push([new THREE.BoxGeometry(W + .02, .1, .02), tom(o.parede, -.3), Mx(0, .335, fz + .008)]); // faixa do letreiro
    det.push([new THREE.BoxGeometry(W + .03, .04, D + .03), '#E7E2D8', Mx(0, H + .05, z)]);         // platibanda
    for (let k = 1; k < nivel; k++) {                                                              // sobrado: um andar por nível
      const y = .03 + H + .04 + (k - 1) * .3;
      g.add(caixa(W * .94, .28, D * .86, fachada(tom(o.parede, .08), 3, 1, { parede: o.mat === 'vidro' ? 'vidro' : 'reboco', vidro: o.vidro }), 0, y, z - .03));
      det.push([new THREE.BoxGeometry(W * .97, .03, D * .9), '#E2DDD3', Mx(0, y + .295, z - .03)]);
      det.push([new THREE.BoxGeometry(W * .5, .01, .06), '#ECE8E0', Mx(0, y + .02, z - .03 + D * .43 + .03)], [new THREE.BoxGeometry(W * .5, .004, .004), '#5D6D77', Mx(0, y + .07, z - .03 + D * .43 + .058)]);
    }
    if (nivel < 2) det.push([new THREE.BoxGeometry(.12, .05, .09), '#E0E0E0', Mx(W * .28, H + .095, z - .12)]); // ar-condicionado no telhado
    const topo = H + .07 + (nivel - 1) * .3;
    if (o.extra) o.extra(det, g, fz, topo, nivel);
    if (fundos.length) { const f = malha(juntar(fundos), luzVitrine()); f.castShadow = false; g.add(f); }
    g.add(malha(juntar(det), matVC(.7)));
    const v = malha(juntar(vid), vidroGuarda()); v.castShadow = false; g.add(v);
    if (o.toldo) {
      const mt = listrado(o.toldo, o.toldo2);
      const t = caixa(W * .92, .012, .17, mt, 0, .262, fz + .075); t.rotation.x = .38; g.add(t);
      g.add(caixa(W * .92, .03, .006, mt, 0, .2, fz + .158));
    }
    g.userData.altura = topo + (o.alturaExtra || .1);
    return { W, D, z, fz };
  }
  // Praças: canteiros e postes no nível 2, mais árvores e pergolado no 3; lixo e mato quando largada
  function detalhesPraca(g, i, livres) {
    const l = i >= 0 ? s.mapa[i] : null, nivel = l ? (l.nivel || 1) : 1, det = [];
    const cantos = livres || [[-.4, -.4], [.4, -.4], [-.4, .4], [.4, .4]];
    if (nivel >= 2) {
      cantos.forEach(([x, z], k) => {
        det.push([new THREE.BoxGeometry(.14, .04, .14), '#8D6E63', Mx(x, .05, z)]);
        for (let f = 0; f < 4; f++) det.push([new THREE.IcosahedronGeometry(.02, 0), ['#E53935', '#FDD835', '#EC407A', '#AB47BC'][(f + k) % 4], Mx(x - .04 + (f % 2) * .08, .08, z - .04 + Math.floor(f / 2) * .08)]);
      });
      [[0, -.44], [0, .44]].forEach(([x, z]) => { det.push([new THREE.CylinderGeometry(.008, .011, .38, 6), '#37474F', Mx(x, .22, z)]); });
      g.add(malha(juntar([[new THREE.SphereGeometry(.03, 8, 6), '#FFFFFF', Mx(0, .42, -.44)], [new THREE.SphereGeometry(.03, 8, 6), '#FFFFFF', Mx(0, .42, .44)]]), matLampada));
    }
    if (nivel >= 3) {
      [[-.42, 0], [.42, 0]].forEach(([x, z]) => { const a = arvore(1, .75); a.position.set(x, .03, z); g.add(a); });
      [[-.12, -.44], [.12, -.44]].forEach(([x, z]) => det.push([new THREE.BoxGeometry(.012, .2, .012), '#6D4C41', Mx(x, .13, z)]));
      det.push([new THREE.BoxGeometry(.3, .012, .08), '#8D6E63', Mx(0, .23, -.44)]);
      for (let k = 0; k < 4; k++) det.push([new THREE.IcosahedronGeometry(.03, 0), '#66BB6A', Mx(-.12 + k * .08, .25, -.44)]);
    }
    if (l && l.suja) {
      for (let k = 0; k < 9; k++) det.push([new THREE.BoxGeometry(.03, .006, .02), ['#ECEFF1', '#E53935', '#90A4AE', '#FDD835'][k % 4], Mx(Math.sin(k * 2.4) * .36, .036, Math.cos(k * 1.7) * .36, 0, k)]);
      for (let k = 0; k < 8; k++) det.push([new THREE.ConeGeometry(.025, .09, 5), '#827717', Mx(Math.sin(k * 1.9 + 1) * .42, .075, Math.cos(k * 2.3) * .42)]);
      det.push([new THREE.CylinderGeometry(.03, .025, .07, 8), '#5D6D77', Mx(.2, .05, -.25, 0, 0, Math.PI / 2)]); // lixeira caída
    }
    if (det.length) g.add(malha(juntar(det), matVC(.85)));
  }
  function bancoPraca(det, x, z, ry) {
    det.push([new THREE.BoxGeometry(.2, .015, .06), '#8D6E63', Mx(x, .08, z, 0, ry)], [new THREE.BoxGeometry(.2, .05, .012), '#8D6E63', Mx(x - Math.sin(ry) * .028, .11, z - Math.cos(ry) * .028, 0, ry)]);
    [-1, 1].forEach(k => det.push([new THREE.BoxGeometry(.015, .06, .05), '#455A64', Mx(x + Math.cos(ry) * k * .08, .05, z - Math.sin(ry) * k * .08, 0, ry)]));
  }
  Object.assign(MODELOS, {
    padaria(g, n, i) {
      lojaRua(g, n, i, { parede: '#FFF3E0', toldo: '#8D5524', toldo2: '#F5E6C8',
        vitrine: (det, cx, fz) => { for (let k = 0; k < 4; k++) for (let j = 0; j < 2; j++) det.push([new THREE.IcosahedronGeometry(.018, 0), j ? '#C68A3E' : '#E0B072', Mx(cx - .07 + k * .047, .11 + j * .06, fz, 0, 0, 0, 1.7, .8, 1)]); },
        extra: (det, g2, fz) => { mesinha(det, .26, fz + .2, '#FFFFFF', '#5D4037'); det.push([new THREE.BoxGeometry(.08, .12, .01), '#263238', Mx(-.25, .09, fz + .16, -.2)]); } });
    },
    farmacia(g, n, i) {
      const { W, fz } = lojaRua(g, n, i, { parede: '#F1F8E9', vidro: '#A5D6A7',
        vitrine: (det, cx, fz) => { for (let k = 0; k < 4; k++) for (let j = 0; j < 3; j++) det.push([new THREE.BoxGeometry(.03, .04, .01), ['#FFFFFF', '#42A5F5', '#EF5350', '#66BB6A'][(k + j) % 4], Mx(cx - .06 + k * .04, .1 + j * .05, fz)]); } });
      const cruz = new THREE.MeshStandardMaterial({ color: '#43A047', emissive: '#2E7D32', emissiveIntensity: .9 });
      const sup = caixa(.012, .012, .1, '#90A4AE', W / 2 - .06, .43, fz + .05); g.add(sup);
      g.add(malha(new THREE.BoxGeometry(.012, .1, .03), cruz, W / 2 - .06, .45, fz + .11)); g.add(malha(new THREE.BoxGeometry(.012, .03, .1), cruz, W / 2 - .06, .45, fz + .11));
    },
    acougue(g, n, i) {
      lojaRua(g, n, i, { parede: '#FAFAFA', toldo: '#C62828',
        vitrine: (det, cx, fz) => { det.push([new THREE.BoxGeometry(.2, .06, .03), '#ECEFF1', Mx(cx, .09, fz)]); for (let k = 0; k < 5; k++) det.push([new THREE.IcosahedronGeometry(.016, 0), k % 2 ? '#C62828' : '#E57373', Mx(cx - .08 + k * .04, .13, fz, 0, 0, 0, 1.4, .7, 1)]); for (let k = 0; k < 3; k++) det.push([new THREE.BoxGeometry(.02, .06, .015), '#D84343', Mx(cx - .05 + k * .05, .21, fz)]); },
        extra: det => { det.push([new THREE.BoxGeometry(.06, .02, .06), '#ECEFF1', Mx(-.3, .045, .3)]); } });
    },
    petshop(g, n, i) {
      const { fz } = lojaRua(g, n, i, { parede: '#F3E5F5', toldo: '#8E24AA',
        vitrine: (det, cx, fz) => { for (let k = 0; k < 4; k++) det.push([new THREE.BoxGeometry(.04, .09, .025), ['#FFB300', '#43A047', '#E53935', '#1E88E5'][k], Mx(cx - .07 + k * .047, .115, fz)]); det.push([new THREE.CylinderGeometry(.03, .03, .015, 12), '#E53935', Mx(cx, .2, fz)]); } });
      const cao = criarCachorro(n + 3); cao.position.set(.26, .03, fz + .2); cao.rotation.y = -.6; g.add(cao);
      plaquinhaEmoji(g, '🐾', '#F3E5F5', -.26, .42, fz + .02, .08);
    },
    salao(g, n, i) {
      const { W, fz } = lojaRua(g, n, i, { parede: '#FCE4EC', vidro: '#F8BBD0',
        vitrine: (det, cx, fz) => { det.push([new THREE.BoxGeometry(.12, .14, .005), '#ECEFF1', Mx(cx, .17, fz - .006)], [new THREE.BoxGeometry(.07, .05, .05), '#212121', Mx(cx, .1, fz - .03)], [new THREE.BoxGeometry(.06, .07, .01), '#212121', Mx(cx, .14, fz - .05)]); } });
      const poste = cilindro(.018, .018, .16, listrado('#E53935', '#FFFFFF', 6), -W / 2 + .045, .12, fz + .03, 12); poste.rotation.z = .0; g.add(poste);
      g.add(cilindro(.02, .02, .02, '#B0BEC5', -W / 2 + .045, .1, fz + .03, 12)); g.add(cilindro(.02, .02, .02, '#B0BEC5', -W / 2 + .045, .28, fz + .03, 12));
      g.userData.tick = t => { poste.rotation.y = reduzido ? 0 : t * 2; };
    },
    lavanderia(g, n, i) {
      lojaRua(g, n, i, { parede: '#E1F5FE', vidro: '#81D4FA', toldo: '#0288D1',
        vitrine: (det, cx, fz) => { [-1, 1].forEach(k => { det.push([new THREE.BoxGeometry(.08, .1, .04), '#FAFAFA', Mx(cx + k * .05, .12, fz - .025)], [new THREE.CylinderGeometry(.025, .025, .006, 14), '#37474F', Mx(cx + k * .05, .12, fz - .003, Math.PI / 2)]); }); } });
      plaquinhaEmoji(g, '🧺', '#E1F5FE', .28, .42, .17, .08);
    },
    lanchonete(g, n, i) {
      lojaRua(g, n, i, { parede: '#FFF8E1', toldo: '#F57C00', toldo2: '#FFEB3B', alturaExtra: .25,
        vitrine: (det, cx, fz) => { det.push([new THREE.BoxGeometry(.2, .03, .04), '#BDBDBD', Mx(cx, .1, fz - .02)]); for (let k = 0; k < 3; k++) det.push([new THREE.CylinderGeometry(.02, .02, .025, 10), ['#FFB300', '#8D6E63', '#E53935'][k], Mx(cx - .05 + k * .05, .13, fz - .02)]); },
        extra: (det, g2, fz, topo) => {
          mesinha(det, -.24, fz + .22, '#FFFFFF', '#E53935', '#F57C00'); mesinha(det, .24, fz + .22, '#FFFFFF', '#E53935', '#FFEB3B');
          [['#E0A040', .07, .05], ['#4E342E', .03, .045], ['#66BB6A', .012, .052], ['#E0A040', .05, .045]].reduce((y, [cor, h, r]) => { det.push([new THREE.CylinderGeometry(r, r, h, 14), cor, Mx(0, y + h / 2, -.1)]); return y + h; }, topo); // hambúrguer gigante no telhado
        } });
    },
    sorveteria(g, n, i) {
      lojaRua(g, n, i, { parede: '#FCE4EC', toldo: '#EC407A', toldo2: '#FFFFFF', alturaExtra: .3,
        vitrine: (det, cx, fz) => { for (let k = 0; k < 4; k++) det.push([new THREE.BoxGeometry(.035, .03, .04), ['#F8BBD0', '#FFF59D', '#A5D6A7', '#8D6E63'][k], Mx(cx - .06 + k * .04, .1, fz - .02)]); },
        extra: (det, g2, fz, topo) => {
          det.push([new THREE.ConeGeometry(.05, .16, 12), '#D7A15A', Mx(0, topo + .08, -.1, Math.PI)], [new THREE.SphereGeometry(.06, 12, 8), '#F48FB1', Mx(0, topo + .19, -.1)], [new THREE.SphereGeometry(.05, 12, 8), '#FFF9C4', Mx(0, topo + .27, -.1)]);
          bancoPraca(det, .25, fz + .22, 0);
        } });
    },
    restaurante(g, n, i) {
      lojaRua(g, n, i, { parede: '#EFEBE9', mat: 'tijolo', toldo: '#2E7D32', toldo2: '#FFFFFF', W: .82,
        vitrine: (det, cx, fz) => { mesinha(det, cx, fz - .08, '#FFFFFF', '#6D4C41'); },
        extra: (det, g2, fz) => {
          [[-.3, '#FFFFFF'], [0, '#FFFFFF'], [.3, '#FFFFFF']].forEach(([x, c]) => mesinha(det, x, fz + .22, c, '#5D4037', '#C62828'));
          [[-.42, fz + .05], [.42, fz + .05]].forEach(([x, z]) => det.push([new THREE.CylinderGeometry(.03, .022, .06, 8), '#5D4037', Mx(x, .06, z)], arbusto(x, z, .04)));
        } });
    },
    bar(g, n, i) {
      const { fz } = lojaRua(g, n, i, { parede: '#FFE0B2', mat: 'tijolo', toldo: '#FFA000', toldo2: '#4E342E',
        vitrine: (det, cx, fz) => { for (let k = 0; k < 5; k++) det.push([new THREE.CylinderGeometry(.01, .012, .06, 6), ['#558B2F', '#6D4C41', '#F9A825'][k % 3], Mx(cx - .08 + k * .04, .2, fz - .01)]); det.push([new THREE.BoxGeometry(.22, .012, .03), '#8D6E63', Mx(cx, .17, fz - .01)]); },
        extra: (det, g2, fz) => {
          [[-.28, .22], [0, .3], [.28, .22]].forEach(([x, dz]) => mesinha(det, x, fz + dz, '#FDD835', '#FDD835')); // mesa e cadeira de plástico amarelas
          for (let k = 0; k < 3; k++) det.push([new THREE.BoxGeometry(.08, .04, .06), '#C62828', Mx(-.4, .05 + k * .042, fz + .08)]); // engradados
          [[-.4, fz + .32], [.4, fz + .32]].forEach(([x, z]) => det.push([new THREE.CylinderGeometry(.006, .006, .34, 5), '#5D4037', Mx(x, .2, z)]));
        } });
      varalLuzes(g, [-.4, fz + .32], [.4, fz + .32], .36);
    },
    roupas(g, n, i) {
      lojaRua(g, n, i, { parede: '#F3E5F5', W: .78, mat: 'vidro', vidro: '#CE93D8',
        vitrine: (det, cx, fz, sx) => { [-1, 0, 1].forEach(k => { det.push([new THREE.CylinderGeometry(.018, .025, .1, 8), ['#7B1FA2', '#E91E63', '#1E88E5'][(k + 1 + (sx > 0 ? 1 : 0)) % 3], Mx(cx + k * .07, .13, fz - .03)], [new THREE.SphereGeometry(.014, 8, 6), '#ECEFF1', Mx(cx + k * .07, .195, fz - .03)], [new THREE.CylinderGeometry(.003, .003, .06, 4), '#9E9E9E', Mx(cx + k * .07, .07, fz - .03)]); }); } });
    },
    eletronicos(g, n, i) {
      const { W, fz } = lojaRua(g, n, i, { parede: '#E3F2FD', W: .8, mat: 'vidro', vidro: '#64B5F6',
        vitrine: (det, cx, fz) => { [[-.06, .17, .09, .06], [.06, .17, .09, .06], [0, .1, .16, .05]].forEach(([dx, y, w, h]) => det.push([new THREE.BoxGeometry(w, h, .01), '#212121', Mx(cx + dx, y, fz - .02)])); } });
      const tela = new THREE.MeshStandardMaterial({ color: '#0D47A1', emissive: '#1E88E5', emissiveIntensity: .7 });
      [[-W * .29 - .06, .17, .08, .05], [-W * .29 + .06, .17, .08, .05], [W * .29 - .06, .17, .08, .05], [W * .29 + .06, .17, .08, .05], [-W * .29, .1, .15, .04], [W * .29, .1, .15, .04]].forEach(([x, y, w, h]) => g.add(malha(new THREE.PlaneGeometry(w, h), tela, x, y, fz - .014)));
    },
    oficina(g, n, i) {
      calcada(g);
      const nivel = nivelDoLote(i), z = -.08, D = .56, fz = z + D / 2, det = [];
      g.add(caixa(.84, .4, D, fachada('#CFD8DC', 3, 1, { parede: 'concreto' }), 0, .03, z));
      det.push([new THREE.BoxGeometry(.46, .3, .02), '#263238', Mx(-.1, .18, fz + .002)]);                     // portão aberto
      det.push([new THREE.BoxGeometry(.48, .06, .04), '#FBC02D', Mx(-.1, .36, fz + .01)]);
      det.push([new THREE.BoxGeometry(.86, .1, .02), '#37474F', Mx(0, .45, fz + .008)]);
      for (let k = 0; k < 3; k++) det.push([new THREE.TorusGeometry(.035, .015, 6, 12), '#212121', Mx(.3, .05 + k * .03, fz + .12, Math.PI / 2)]); // pneus empilhados
      det.push([new THREE.CylinderGeometry(.03, .03, .08, 10), '#1565C0', Mx(.38, .07, fz + .04)]);                  // tambor de óleo usado
      det.push([new THREE.BoxGeometry(.06, .05, .03), '#C62828', Mx(.38, .06, fz - .04)]);
      if (nivel >= 2) { g.add(caixa(.4, .26, D * .8, fachada('#B0BEC5', 2, 1, { parede: 'concreto' }), .2, .43, z - .04)); det.push([new THREE.BoxGeometry(.42, .02, D * .82), '#90A4AE', Mx(.2, .7, z - .04)]); }
      g.add(malha(juntar(det), matVC(.7)));
      carroParado(g, 'carro', ['#E53935', '#1E88E5', '#FDD835'][n % 3], -.1, fz - .02);
      g.userData.altura = nivel >= 2 ? .8 : .55;
    },
    bancaJornal(g, n) {
      calcada(g);
      const det = [];
      det.push([new THREE.BoxGeometry(.38, .3, .26), '#2E7D32', Mx(0, .18, -.02)], [new THREE.BoxGeometry(.46, .02, .34), '#1B5E20', Mx(0, .34, .01)]);
      for (let k = 0; k < 5; k++) for (let j = 0; j < 3; j++) det.push([new THREE.BoxGeometry(.055, .07, .006), ['#E53935', '#FDD835', '#1E88E5', '#FFFFFF', '#AB47BC', '#FB8C00'][(k + j * 2 + n) % 6], Mx(-.14 + k * .07, .1 + j * .075, .113)]);
      bancoPraca(det, .3, .3, 0); det.push(arbusto(-.36, .36, .06));
      g.add(malha(juntar(det), matVC(.75)));
      const a = arvore(n % 2, .7); a.position.set(-.36, .03, -.34); g.add(a);
      g.userData.altura = .5;
    },
    foodTruck(g, n) {
      g.add(caixa(.96, .03, .96, IMG.piso_cor ? pbr('piso', 1) : mat('#E6E0D4')));
      const cor = ['#00ACC1', '#F57C00', '#7CB342'][n % 3], det = [];
      det.push([new THREE.BoxGeometry(.5, .24, .24), cor, Mx(-.04, .2, -.18)], [new THREE.BoxGeometry(.14, .17, .22), tom(cor, -.2), Mx(.27, .165, -.18)]);
      det.push([new THREE.BoxGeometry(.1, .08, .23), '#263238', Mx(.29, .2, -.18)]);                                   // para-brisa
      det.push([new THREE.BoxGeometry(.28, .09, .01), '#263238', Mx(-.06, .24, -.055)], [new THREE.BoxGeometry(.3, .02, .03), '#B0BEC5', Mx(-.06, .19, -.045)]);
      [[-.2, -.06], [.12, -.06], [-.2, -.3], [.12, -.3], [.27, -.06], [.27, -.3]].forEach(([x, z]) => det.push([new THREE.CylinderGeometry(.035, .035, .03, 12), '#212121', Mx(x, .05, z, Math.PI / 2)]));
      [[-.25, .2], [.05, .28], [.32, .18]].forEach(([x, z], k) => mesinha(det, x, z, '#FFFFFF', ['#E53935', '#FDD835', '#1E88E5'][k]));
      [[-.44, .42], [.44, .42]].forEach(([x, z]) => det.push([new THREE.CylinderGeometry(.006, .006, .38, 5), '#5D4037', Mx(x, .22, z)]));
      g.add(malha(juntar(det), matVC(.6)));
      const t = caixa(.3, .01, .12, listrado(cor), -.06, .3, -.01); t.rotation.x = .3; g.add(t);
      varalLuzes(g, [-.44, .42], [.44, .42], .4);
      plaquinhaEmoji(g, ['🌮', '🍔', '🥤'][n % 3], '#FFFFFF', -.04, .27, -.057, .07);
      g.userData.altura = .5;
    },
    camelodromo(g, n) {
      g.add(caixa(.96, .03, .96, IMG.piso_cor ? pbr('piso', 1) : mat('#E6E0D4')));
      const partes = [];
      [[-.24, -.24, 0], [.24, -.24, 0], [-.24, .24, Math.PI], [.24, .24, Math.PI], [-.24, 0, Math.PI / 2], [.24, 0, -Math.PI / 2]].forEach(([x, z, r], k) => barraca(partes, x, z, r, ['#1E88E5', '#E53935', '#FDD835', '#43A047', '#8E24AA', '#FB8C00'][k], k + n));
      [[-.44, -.44], [.44, -.44], [-.44, .44], [.44, .44]].forEach(([x, z]) => partes.push([new THREE.BoxGeometry(.025, .42, .025), '#90A4AE', Mx(x, .24, z)]));
      partes.push([new THREE.BoxGeometry(.6, .06, .02), '#F9A825', Mx(0, .38, .45)]);
      g.add(malha(juntar(partes), matVC(.8)));
      const teto = caixa(.96, .02, .96, mat('#64B5F6', { transparent: true, opacity: .55 }), 0, .45, 0); teto.castShadow = false; g.add(teto);
      g.userData.altura = .6;
    },
    pracaCoreto(g, n, i) {
      const piso = caixa(.98, .03, .98, IMG.pedra_cor ? pbr('pedra', 1) : new THREE.MeshStandardMaterial({ map: texPedra })); piso.castShadow = false; g.add(piso);
      const det = [];
      det.push([new THREE.CylinderGeometry(.22, .23, .07, 8), '#ECEFF1', Mx(0, .065, 0)]);
      for (let k = 0; k < 8; k++) { const a = k / 8 * Math.PI * 2; det.push([new THREE.CylinderGeometry(.008, .008, .22, 6), '#FFFFFF', Mx(Math.cos(a) * .19, .21, Math.sin(a) * .19)]); }
      det.push([new THREE.CylinderGeometry(.2, .2, .02, 8, 1, true), '#FFFFFF', Mx(0, .14, 0)]);
      det.push([new THREE.ConeGeometry(.26, .14, 8), '#C62828', Mx(0, .39, 0)], [new THREE.SphereGeometry(.02, 8, 6), '#FDD835', Mx(0, .47, 0)]);
      [[-.36, .1, Math.PI / 2], [.36, .1, -Math.PI / 2], [0, .38, 0], [-.1, -.38, Math.PI]].forEach(([x, z, r]) => bancoPraca(det, x, z, r));
      g.add(malha(juntar(det), matVC(.75)));
      // músicos da banda no coreto
      [0, 1, 2].forEach(k => { const p = criarPessoa(n + k * 5); const a = k / 3 * Math.PI * 2; p.position.set(Math.cos(a) * .1, .1, Math.sin(a) * .1); p.rotation.y = -a - Math.PI / 2; p.scale.setScalar(.9); g.add(p); });
      [[-.38, -.38], [.38, -.38]].forEach(([x, z]) => { const a = arvore(2, .8); a.position.set(x, .03, z); g.add(a); });
      detalhesPraca(g, i, [[-.4, .4], [.4, .4]]);
      g.userData.altura = .55;
    },
    parquinho(g, n, i) {
      const piso = caixa(.98, .03, .98, mat('#7CB342')); piso.castShadow = false; g.add(piso);
      const areia = caixa(.66, .012, .6, mat('#E8D5A3'), 0, .03, -.05); areia.castShadow = false; g.add(areia);
      const det = [];
      // escorregador: escada, plataforma e rampa
      det.push([new THREE.BoxGeometry(.012, .22, .012), '#1E88E5', Mx(-.3, .14, -.26)], [new THREE.BoxGeometry(.012, .22, .012), '#1E88E5', Mx(-.3, .14, -.16)]);
      for (let k = 0; k < 4; k++) det.push([new THREE.BoxGeometry(.008, .008, .1), '#FDD835', Mx(-.3, .07 + k * .05, -.21)]);
      det.push([new THREE.BoxGeometry(.1, .012, .1), '#E53935', Mx(-.25, .25, -.21)]);
      det.push([new THREE.BoxGeometry(.26, .012, .08), '#FDD835', Mx(-.08, .15, -.21, 0, 0, -.72)]);
      // balanço: pórtico
      [[.1, -.32], [.1, -.04], [.38, -.32], [.38, -.04]].forEach(([x, z]) => det.push([new THREE.BoxGeometry(.012, .3, .012), '#E53935', Mx(x, .18, z)]));
      det.push([new THREE.BoxGeometry(.3, .014, .014), '#E53935', Mx(.24, .33, -.32)], [new THREE.BoxGeometry(.3, .014, .014), '#E53935', Mx(.24, .33, -.04)]);
      det.push([new THREE.BoxGeometry(.012, .014, .3), '#E53935', Mx(.24, .33, -.18)]);
      // gangorra (base) e bancos para os pais
      det.push([new THREE.BoxGeometry(.03, .05, .03), '#6D4C41', Mx(-.15, .055, .2)]);
      [[.3, .36, Math.PI], [-.38, .32, Math.PI]].forEach(([x, z, r]) => bancoPraca(det, x, z, r));
      det.push([new THREE.BoxGeometry(.04, .04, .04), '#8E24AA', Mx(.05, .05, .15)]); // brinquedo adaptado: balanço-cadeirinha
      g.add(malha(juntar(det), matVC(.7)));
      const balancos = [.18, .3].map(x => { const b = new THREE.Group(); b.position.set(x, .33, -.18); b.add(caixa(.004, .2, .004, '#90A4AE', -.025, -.2, 0)); b.add(caixa(.004, .2, .004, '#90A4AE', .025, -.2, 0)); b.add(caixa(.07, .01, .04, '#FDD835', 0, -.21, 0)); g.add(b); return b; });
      const prancha = caixa(.32, .012, .04, '#43A047', 0, 0, 0); const gang = new THREE.Group(); gang.position.set(-.15, .085, .2); gang.add(prancha); g.add(gang);
      g.userData.tick = t => { if (reduzido) return; balancos.forEach((b, k) => { b.rotation.z = Math.sin(t * 2.4 + k * 1.5) * .45; }); gang.rotation.z = Math.sin(t * 1.6) * .22; };
      const a = arvore(1, .85); a.position.set(.4, .03, .38); g.add(a);
      detalhesPraca(g, i, [[-.42, .42], [.42, -.42]]);
      g.userData.altura = .5;
    },
    pracaAlimentacao(g, n, i) {
      const piso = caixa(.98, .03, .98, IMG.piso_cor ? pbr('piso', 1) : mat('#E6E0D4')); piso.castShadow = false; g.add(piso);
      const det = [];
      [[-.3, '#E64A19'], [0, '#00897B'], [.3, '#FBC02D']].forEach(([x, cor], k) => {
        det.push([new THREE.BoxGeometry(.24, .2, .16), '#FFF8E1', Mx(x, .13, -.36)], [new THREE.BoxGeometry(.26, .02, .2), cor, Mx(x, .24, -.34)]);
        det.push([new THREE.BoxGeometry(.2, .03, .02), '#8D6E63', Mx(x, .12, -.27)], [new THREE.BoxGeometry(.18, .07, .006), '#263238', Mx(x, .17, -.279)]);
        det.push([new THREE.BoxGeometry(.2, .04, .01), cor, Mx(x, .29, -.26)]);
      });
      [[-.25, .05], [.25, .05], [-.25, .32], [.25, .32], [0, .2]].forEach(([x, z], k) => mesinha(det, x, z, '#FFFFFF', '#78909C', ['#E64A19', '#00897B', '#FBC02D', '#1E88E5', '#8E24AA'][k]));
      g.add(malha(juntar(det), matVC(.75)));
      [['🌮', -.3], ['🍕', 0], ['🍹', .3]].forEach(([e, x]) => plaquinhaEmoji(g, e, '#FFFFFF', x, .29, -.254, .05));
      detalhesPraca(g, i, [[-.44, .44], [.44, .44]]);
      g.userData.altura = .5;
    },
    calcadao(g, n, i) {
      const ondas = new THREE.MeshStandardMaterial({ roughness: .9, map: canvasTex(128, 128, ctx => {
        ctx.fillStyle = '#F5F1E8'; ctx.fillRect(0, 0, 128, 128); ctx.fillStyle = '#3E3A36';
        for (let y = -16; y < 140; y += 32) { ctx.beginPath(); ctx.moveTo(0, y); for (let x = 0; x <= 128; x += 4) ctx.lineTo(x, y + Math.sin(x / 128 * Math.PI * 4) * 7); for (let x = 128; x >= 0; x -= 4) ctx.lineTo(x, y + 12 + Math.sin(x / 128 * Math.PI * 4) * 7); ctx.closePath(); ctx.fill(); }
      }) });
      const piso = caixa(1, .032, 1, ondas); piso.castShadow = false; g.add(piso);
      const det = [];
      [[-.3, -.3], [.3, .3]].forEach(([x, z]) => det.push([new THREE.BoxGeometry(.16, .06, .16), '#A1887F', Mx(x, .06, z)]));
      bancoPraca(det, .3, -.3, Math.PI / 2); bancoPraca(det, -.3, .3, -Math.PI / 2);
      [[-.42, 0], [.42, 0]].forEach(([x, z]) => det.push([new THREE.CylinderGeometry(.008, .011, .4, 6), '#37474F', Mx(x, .23, z)]));
      g.add(malha(juntar(det), matVC(.8)));
      g.add(malha(juntar([[new THREE.SphereGeometry(.03, 8, 6), '#FFFFFF', Mx(-.42, .44, 0)], [new THREE.SphereGeometry(.03, 8, 6), '#FFFFFF', Mx(.42, .44, 0)]]), matLampada));
      [[-.3, -.3], [.3, .3]].forEach(([x, z]) => { const a = arvore(1, .65); a.position.set(x, .09, z); g.add(a); });
      detalhesPraca(g, i, [[-.38, .38], [.38, -.38]]);
      g.userData.altura = .5;
    },
  });

  /* ── Detalhes de fachada: letreiros e aparelhos de ar-condicionado ─────── */
  // [texto, largura, altura, x, y, z, fundo, cor do texto] — z é a face da frente de cada modelo
  const LETREIROS = {
    prefeitura: ['PREFEITURA', .5, .045, 0, .685, .332, '#1F3A5F', '#F2D20F'], escola: ['ESCOLA MUNICIPAL', .5, .06, 0, .47, .302, '#C0392B'],
    saude: ['POSTO DE SAÚDE', .46, .06, 0, .62, .352, '#C62828'], delegacia: ['POLÍCIA CIVIL', .5, .05, 0, .495, .362, '#FFFFFF', '#1B2E4B'],
    forum: ['FÓRUM', .3, .04, 0, .725, .352, '#5D4037'], camara: ['CÂMARA MUNICIPAL', .52, .055, 0, .49, .352, '#3A6EA5'],
    cartorio: ['CARTÓRIO', .36, .06, 0, .6, .302, '#5A2A1C'], banco: ['BANCO', .4, .07, 0, .7, .352, '#1F6F8B'],
    inss: ['INSS', .3, .07, 0, .47, .322, '#1F4E9A'], bombeiros: ['BOMBEIROS', .5, .05, 0, .41, .243, '#FFFFFF', '#B71C1C'],
    cultura: ['CENTRO CULTURAL', .58, .06, 0, .375, .482, '#C2185B'], fazenda: ['SEC. DA FAZENDA', .5, .06, 0, .8, .362, '#24493A'],
    mercado: ['MERCADO', .44, .08, 0, .52, .295, null], empresa: ['ESCRITÓRIOS', .5, .07, 0, .15, .432, '#263238'],
    terminal: ['TERMINAL', .5, .035, 0, .51, .282, '#0D7896'], estacaoAgua: ['ÁGUA', .28, .045, -.18, .27, -.128, '#1E88E5'],
    esgoto: ['ESGOTO', .24, .04, .24, .25, .382, '#6D8B3A'], condominio: ['RESIDENCIAL', .4, .05, 0, .09, .432, '#5D4037'],
    aluguel: ['EDIFÍCIO', .3, .035, 0, .245, .39, '#40536E'],
    cooperativa: ['COOPERATIVA', .4, .06, 0, .2, -.02, '#2E7D32'], galpao: ['LOGÍSTICA', .36, .06, 0, .29, .072, '#455A64'],
    pontoTaxi: ['TÁXI', .16, .05, -.28, .15, -.2, '#F9A825', '#212121'], posto: ['CONVENIÊNCIA', .24, .045, -.3, .17, .25, '#C62828'],
    estacaoTrem: ['ESTAÇÃO', .3, .05, 0, .17, .43, '#00897B'], shopping: ['SHOPPING', .4, .07, 0, .36, .152, '#AD1457'],
    teatro: ['TEATRO MUNICIPAL', .48, .05, 0, .47, .274, '#4A148C'], museu: ['MUSEU', .3, .05, 0, .44, .262, '#5D4037'], biblioteca: ['BIBLIOTECA', .36, .06, 0, .3, .135, '#5D4037'], rodoviaria: ['RODOVIÁRIA', .46, .065, 0, .3, -.149, '#1565C0'], motofrete: ['MOTOFRETE', .4, .06, -.1, .2, -.038, '#E65100'], aeroporto: ['AEROPORTO', .3, .04, -.16, .175, -.188, '#283593'],
    delegaciaMulher: ['DELEGACIA DA MULHER', .56, .05, 0, .45, .245, '#6A1B9A'], conselhoTutelar: ['CONSELHO TUTELAR', .44, .05, 0, .3, .155, '#E65100'],
    creche: ['CRECHE', .3, .06, 0, .24, .015, '#F9A825', '#3E2723'], defensoria: ['DEFENSORIA PÚBLICA', .56, .05, 0, .5, .245, '#1B5E20'],
    ministerioPublico: ['MINISTÉRIO PÚBLICO', .56, .05, 0, .63, .315, '#7F0000'], procon: ['PROCON', .3, .07, 0, .36, .155, '#0D47A1', '#FDD835'],
    trabalhoApp: ['TRABALHADOR DE APP', .46, .05, -.06, .395, .135, '#00695C'], defesaCivil: ['DEFESA CIVIL', .4, .06, -.08, .4, .145, '#E65100'],
    reurb: ['REGULARIZAÇÃO', .36, .05, -.08, .33, .095, '#4E342E'], encomendas: ['ENCOMENDAS', .4, .06, .1, .35, .145, '#0D47A1', '#F9A825'],
    caps: ['CAPS', .24, .07, .12, .35, .115, '#00796B'],
    cras: ['CRAS', .22, .06, 0, .36, .145, '#BF360C'], hospital: ['HOSPITAL · UPA 24h', .5, .06, 0, .5, .165, '#C62828'],
    direitoDigital: ['CRIMES CIBERNÉTICOS', .5, .05, 0, .3, .205, '#1A237E'],
    padaria: ['PADARIA', .48, .07, 0, .335, .17, '#8D5524', '#FFF3E0'], farmacia: ['FARMÁCIA', .48, .07, 0, .335, .17, '#2E7D32'], acougue: ['AÇOUGUE', .48, .07, 0, .335, .17, '#B71C1C'],
    petshop: ['PET SHOP', .48, .07, 0, .335, .17, '#8E24AA'], salao: ['SALÃO DE BELEZA', .5, .07, 0, .335, .17, '#AD1457'], lavanderia: ['LAVANDERIA', .48, .07, 0, .335, .17, '#0277BD'],
    lanchonete: ['LANCHES', .48, .07, 0, .335, .17, '#E65100', '#FFEB3B'], sorveteria: ['SORVETES', .48, .07, 0, .335, .17, '#EC407A'], restaurante: ['RESTAURANTE', .56, .07, 0, .335, .17, '#3E2723', '#FFD54F'],
    bar: ['BAR', .3, .07, 0, .335, .17, '#4E342E', '#FFC107'], roupas: ['MODA', .4, .07, 0, .335, .17, '#6A1B9A'], eletronicos: ['ELETRÔNICOS', .56, .07, 0, .335, .17, '#0D47A1'],
    oficina: ['OFICINA MECÂNICA', .6, .07, 0, .45, .21, '#37474F', '#FBC02D'], bancaJornal: ['BANCA', .3, .045, 0, .3, .11, '#1B5E20'], camelodromo: ['CAMELÓDROMO', .56, .05, 0, .38, .461, '#F9A825', '#3E2723'],
  };
  const cacheLetreiro = {};
  function letreiro(g, tipo, n) {
    const L = LETREIROS[tipo];
    if (!L) return;
    const [texto, w, h, x, y, z, fundoBase, corTexto = '#FFFFFF'] = L;
    const fundo = fundoBase || ['#E07B2A', '#2E7D32', '#C62828', '#1565C0'][n % 4];
    const k = texto + fundo + corTexto;
    if (!cacheLetreiro[k]) {
      const W = 512, H = Math.max(48, Math.round(512 * h / w));
      cacheLetreiro[k] = new THREE.MeshStandardMaterial({ roughness: .6, map: canvasTex(W, H, (ctx) => {
        ctx.fillStyle = fundo; ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = 'rgba(255,255,255,.18)'; ctx.fillRect(0, 0, W, H * .12);
        ctx.fillStyle = corTexto; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        let fs = H * .62; ctx.font = `800 ${fs}px Nunito, "Segoe UI", sans-serif`;
        while (ctx.measureText(texto).width > W * .9 && fs > 10) { fs -= 2; ctx.font = `800 ${fs}px Nunito, "Segoe UI", sans-serif`; }
        ctx.fillText(texto, W / 2, H / 2 + 2);
      }) });
    }
    const placa = new THREE.Mesh(new THREE.PlaneGeometry(w, h), cacheLetreiro[k]);
    placa.position.set(x, y, z + .003); g.add(placa);
  }
  // [x da face lateral, z, alturas] dos aparelhos de ar-condicionado
  const APARELHOS = {
    escola: [.43, -.1, [.2, .42]], saude: [.39, -.12, [.22, .46]], cartorio: [.31, -.1, [.2, .48]], fazenda: [.36, -.12, [.25, .5, .72]],
    camara: [.4, -.12, [.2, .42]], delegacia: [.38, -.12, [.2, .38]],
  };
  function aparelhos(g, tipo) {
    const A = APARELHOS[tipo];
    if (!A) return;
    A[2].forEach((y, k) => {
      const ap = caixa(.03, .035, .055, '#E8EAED', A[0] + .015, y, A[1] + (k % 2) * .18); ap.castShadow = false; g.add(ap);
      const grade = caixa(.002, .024, .04, '#9AA4AE', A[0] + .031, y + .005, A[1] + (k % 2) * .18); grade.castShadow = false; g.add(grade);
    });
  }

  /* ── Canteiro de obras (tapume, andaime e guindaste) antes do prédio subir ── */
  const obras = {};
  let matTapume;
  function criarObra() {
    const g = new THREE.Group();
    matTapume = matTapume || new THREE.MeshStandardMaterial({ map: canvasTex(256, 32, (ctx) => {
      ctx.fillStyle = '#1565C0'; ctx.fillRect(0, 0, 256, 32);
      ctx.fillStyle = '#FFFFFF'; ctx.font = '800 18px Nunito, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('OBRA DA PREFEITURA', 128, 17);
    }) });
    const terra = caixa(.9, .012, .9, '#8D6E63'); terra.castShadow = false; g.add(terra);
    [[0, .45, .9, .02], [0, -.45, .9, .02], [.45, 0, .02, .9], [-.45, 0, .02, .9]].forEach(([x, z, w, d]) => g.add(caixa(w, .14, d, matTapume, x, 0, z)));
    [[-.22, -.22], [.22, -.22], [-.22, .22], [.22, .22]].forEach(([x, z]) => g.add(cilindro(.008, .008, .5, '#B0BEC5', x, 0, z, 5)));
    [.18, .36].forEach(y => g.add(caixa(.48, .012, .48, IMG.madeira_cor ? pbr('madeira', 1) : mat('#A1887F'), 0, y)));
    const mastro = new THREE.Mesh(new THREE.CylinderGeometry(.03, .03, 1.5, 4, 8, true), new THREE.MeshBasicMaterial({ color: '#F9A825', wireframe: true }));
    mastro.position.set(-.33, .75, -.33); mastro.rotation.y = Math.PI / 4; g.add(mastro);
    const lanca = new THREE.Group(); lanca.position.set(-.33, 1.5, -.33);
    lanca.add(caixa(1, .035, .04, '#F9A825', .3, 0, 0)); lanca.add(caixa(.14, .08, .08, '#455A64', -.2, -.02, 0));
    lanca.add(cilindro(.003, .003, .55, '#263238', .62, -.55, 0, 4)); lanca.add(caixa(.05, .04, .05, '#E53935', .62, -.6, 0));
    g.add(lanca);
    for (let k = 0; k < 8; k++) g.add(caixa(.06, .03, .03, '#B5523B', .25 + (k % 4) * .035, .012 + Math.floor(k / 4) * .03, .32));
    g.userData.tick = tt => { lanca.rotation.y = Math.sin(tt * .8) * 1.2; };
    return g;
  }

  /* ── Sincronização com o estado do jogo ─────────────────────────────────── */
  let matSombraContato;
  const MUDA_MODELO = ['casa', 'aluguel', 'mercado', 'condominio'];
  // modelos que já se orientam sozinhos ou ocupam o lote inteiro sem frente
  const SEM_GIRO = ['porto', 'ponteLocal', 'ruaLocal', 'rotatoria', 'retorno', 'lagoa', 'parque', 'praca', 'lavoura', 'pecuaria', 'aeroporto', 'estadio', 'piscinao', 'aterro', 'canteiro', 'arvore', 'pistaAtletismo', 'estacionamento', 'placaRetorno', 'portal'];
  const VIAS_FRENTE = ['rua', 'ruaLocal', 'ponte', 'rotatoria', 'retorno'];
  function ladoDaRua(i) { // lado (N, L, S, O) com rua vizinha; prefere a avenida
    const lados = [2, 0, 1, 3].filter(d => { const j = vizinhoNa(i, d); return j >= 0 && s.mapa[j] && VIAS_FRENTE.includes(s.mapa[j].tipo); });
    const av = lados.find(d => s.mapa[vizinhoNa(i, d)].tipo === 'rua'); return av !== undefined ? av : lados[0];
  }
  // Acabamento automático dos prédios de serviço: lê os volumes com fachada do modelo e acrescenta
  // rodapé, pilastras de canto, faixas entre andares, peitoris, cornija, equipamentos no telhado e,
  // no lote, canteiros, bancos e bicicletário — só onde não esbarra em nada que o modelo já tem.
  const COM_MOBILIARIO = ['governo', 'servicos', 'social', 'culturaLazer', 'economia', 'comunidade', 'moradia', 'transporte'];
  function acabamento(corpo, tipo, n) {
    corpo.updateMatrixWorld(true);
    const caixas = [], volumes = [];
    corpo.traverse(o => {
      if (!o.isMesh || o.userData.alvoPessoa || (o.material && o.material.visible === false)) return;
      const b = new THREE.Box3().setFromObject(o);
      if (b.max.y > .036) caixas.push(b);
      const f = Array.isArray(o.material) && o.material[0].userData.fachada;
      if (f && o.geometry.type === 'BoxGeometry' && o.parent === corpo && !o.rotation.x && !o.rotation.y && !o.rotation.z && o.scale.x === 1 && o.scale.y === 1)
        volumes.push({ f, w: o.geometry.parameters.width, h: o.geometry.parameters.height, d: o.geometry.parameters.depth, x: o.position.x, y: o.position.y - o.geometry.parameters.height / 2, z: o.position.z });
    });
    const livre = (b, folga = .006) => !caixas.some(c => c.min.x < b.max.x + folga && c.max.x > b.min.x - folga && c.min.y < b.max.y && c.max.y > b.min.y && c.min.z < b.max.z + folga && c.max.z > b.min.z - folga);
    const caixaDe = (x, y, z, w, h, d) => new THREE.Box3(new THREE.Vector3(x - w / 2, y, z - d / 2), new THREE.Vector3(x + w / 2, y + h, z + d / 2));
    const P = [];
    volumes.forEach(({ f, w, h, d, x, y, z }) => {
      if (h < .16 || w < .2) return;
      const vidro = f.cortina, tijolo = f.parede === 'tijolo';
      const pedra = tijolo ? '#E6E0D4' : tom(f.cor, -.1), base = tijolo ? '#8E8A84' : tom(f.cor, -.38);
      if (y < .1) P.push([new THREE.BoxGeometry(w + .014, .04, d + .014), base, Mx(x, y + .02, z)]); // rodapé
      if (!vidro) [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([a, b]) => P.push([new THREE.BoxGeometry(.03, h, .03), pedra, Mx(x + a * (w / 2 - .008), y + h / 2, z + b * (d / 2 - .008))]));
      for (let k = 1; k < f.linhas; k++) P.push([new THREE.BoxGeometry(w + .01, vidro ? .006 : .012, d + .01), vidro ? '#3A4A56' : pedra, Mx(x, y + h * k / f.linhas, z)]);
      P.push([new THREE.BoxGeometry(w + .03, .022, d + .03), vidro ? '#56636E' : tom(f.cor, .2), Mx(x, y + h + .011, z)]); // cornija
      // peitoris (alvenaria) ou montantes (pele de vidro) nas quatro faces
      [[w, d, 0], [w, d, Math.PI], [d, w, Math.PI / 2], [d, w, -Math.PI / 2]].forEach(([L, prof, rot]) => {
        const c = Math.cos(rot), sn = Math.sin(rot), em = (u, v, dz) => [x + u * c + (prof / 2 + dz) * sn, z - u * sn + (prof / 2 + dz) * c];
        if (vidro) for (let i = 1; i < f.cols; i++) { const [px, pz] = em(-L / 2 + L * i / f.cols, 0, .005); P.push([new THREE.BoxGeometry(.008, h, .012), '#2F3B44', Mx(px, y + h / 2, pz, 0, rot)]); }
        else for (let i = 0; i < f.cols; i++) for (let j = 0; j < f.linhas; j++) {
          const [px, pz] = em(-L / 2 + L * (i + .5) / f.cols, 0, .008);
          P.push([new THREE.BoxGeometry(L * .6 / f.cols, .009, .018), '#EEEAE2', Mx(px, y + h * (1 - (j + .72) / f.linhas) - .006, pz, 0, rot)]);
        }
      });
    });
    // telhado: aparelhos de ar-condicionado, casa de máquinas e caixa d'água, se houver laje livre
    const v0 = volumes.filter(v => v.h >= .16).sort((a, b) => b.w * b.d - a.w * a.d)[0];
    if (v0) {
      let topo = v0.y + v0.h, coberto = false; const lajes = [];
      corpo.traverse(o => {
        if (!o.isMesh || o.userData.alvoPessoa) return;
        const b = new THREE.Box3().setFromObject(o);
        if (b.min.x <= v0.x && b.max.x >= v0.x && b.min.z <= v0.z && b.max.z >= v0.z && b.max.y > topo - .005 && b.min.y > topo - .12) {
          if (o.geometry.type === 'BoxGeometry' && b.max.x - b.min.x > v0.w * .7) { topo = Math.max(topo, b.max.y); if (b.max.y - b.min.y < .13) lajes.push(b); } else if (b.max.y - b.min.y > .04) coberto = true;
        }
      });
      topo = Math.max(topo, v0.y + v0.h + .022);
      // laje: a placa colorida vira platibanda (borda) com manta cinza por dentro e ralos
      if (!coberto) lajes.filter(b => b.max.y >= topo - .002).slice(0, 1).forEach(b => {
        const lw = b.max.x - b.min.x, ld = b.max.z - b.min.z, cx = (b.max.x + b.min.x) / 2, cz = (b.max.z + b.min.z) / 2;
        P.push([new THREE.BoxGeometry(lw - .05, .004, ld - .05), (n % 3) ? '#8C9096' : '#9A938A', Mx(cx, b.max.y + .002, cz)]);
        P.push([new THREE.BoxGeometry(lw - .05, .003, .006), '#6E7277', Mx(cx, b.max.y + .0045, cz)]); // junta de dilatação
        [[-1, -1], [1, 1]].forEach(([a, c]) => P.push([new THREE.CylinderGeometry(.01, .01, .006, 8), '#4A4E53', Mx(cx + a * (lw / 2 - .06), b.max.y + .004, cz + c * (ld / 2 - .06))]));
        topo = b.max.y + .004;
      });
      if (!coberto && !lajes.some(b => b.max.y >= topo - .002) && !v0.f.cortina) { // sem placa: manta sobre a cornija
        P.push([new THREE.BoxGeometry(v0.w - .03, .004, v0.d - .03), (n % 3) ? '#8C9096' : '#9A938A', Mx(v0.x, v0.y + v0.h + .024, v0.z)]);
        topo = v0.y + v0.h + .026;
      }
      if (!coberto) [[-.3, -.28, .1, .05, .07, '#E3E6E8'], [.3, -.3, .07, .045, .06, '#E3E6E8'], [-.05, -.32, .12, .08, .1, '#D9D4CB'], [.3, .22, .08, .05, .06, '#E3E6E8']].forEach(([fx, fz, a, b, c, cor]) => {
        const px = v0.x + fx * v0.w, pz = v0.z + fz * v0.d, cx = caixaDe(px, topo, pz, a, b, c);
        if (Math.abs(fx * v0.w) + a / 2 < v0.w / 2 && Math.abs(fz * v0.d) + c / 2 < v0.d / 2 && livre(cx)) { P.push([new THREE.BoxGeometry(a, b, c), cor, Mx(px, topo + b / 2, pz)]); caixas.push(cx); }
      });
    }
    // lote: canteiros nos cantos, bancos, lixeira e bicicletário na frente, arbustos atrás
    if (COM_MOBILIARIO.includes(PREDIOS[tipo].cat)) {
      const itens = [
        [-.4, .4, .09, .07, .09, x => [[new THREE.BoxGeometry(.09, .03, .09), '#B8B0A2', Mx(x[0], .045, x[1])], arbusto(x[0], x[1], .04)]],
        [.4, .4, .09, .07, .09, x => [[new THREE.BoxGeometry(.09, .03, .09), '#B8B0A2', Mx(x[0], .045, x[1])], arbusto(x[0], x[1], .04, '#3F8A3B')]],
        [-.26, .43, .13, .05, .045, x => [[new THREE.BoxGeometry(.12, .01, .035), '#8D6E63', Mx(x[0], .058, x[1])], [new THREE.BoxGeometry(.12, .025, .006), '#8D6E63', Mx(x[0], .072, x[1] - .016)], [new THREE.BoxGeometry(.1, .024, .02), '#5D6D77', Mx(x[0], .042, x[1])]]],
        [.24, .43, .03, .06, .03, x => [[new THREE.CylinderGeometry(.013, .011, .05, 8), '#2E7D32', Mx(x[0], .055, x[1])]]],
        [.3, .43, .1, .05, .03, x => [0, 1, 2].map(k => [new THREE.TorusGeometry(.018, .003, 4, 10, Math.PI), '#90A4AE', Mx(x[0] - .03 + k * .03, .03, x[1])])],
        [-.42, -.42, .08, .07, .08, x => [arbusto(x[0], x[1], .04)]], [.42, -.42, .08, .07, .08, x => [arbusto(x[0], x[1], .045, '#3F8A3B')]],
      ];
      itens.forEach(([x, z, a, b, c, fazer], k) => {
        const cx = caixaDe(x, .031, z, a, b, c);
        if ((n + k) % 5 !== 4 && livre(cx, .012)) { P.push(...fazer([x, z])); caixas.push(cx); }
      });
    }
    if (P.length) corpo.add(malha(juntar(P), matVC(.8)));
  }
  function criarPredio(tipo, i) {
    const g = new THREE.Group(), corpo = new THREE.Group();
    const n = i * 7 + Math.floor(i / LARGURA);
    MODELOS[tipo](corpo, n, i);
    letreiro(corpo, tipo, n); aparelhos(corpo, tipo);
    if (!MUDA_MODELO.includes(tipo) && !SEM_GIRO.includes(tipo) && !ehDispositivo(tipo) && PREDIOS[tipo].cat !== 'enfeite') acabamento(corpo, tipo, n);
    const nivel = (s.mapa[i] && s.mapa[i].nivel) || 1;
    corpo.userData.escalaY = MUDA_MODELO.includes(tipo) ? 1 : 1 + .25 * (nivel - 1); // estes trocam de modelo; os demais ganham andares
    corpo.scale.y = corpo.userData.escalaY;
    g.add(corpo);
    g.userData.corpo = corpo; g.userData.tick = corpo.userData.tick;
    g.userData.altura = (corpo.userData.altura || 1) * corpo.userData.escalaY;
    if (!['enfeite'].includes(PREDIOS[tipo].cat) && !ehDispositivo(tipo) && !['ruaLocal', 'ponteLocal', 'parque'].includes(tipo)) {
      matSombraContato = matSombraContato || new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, toneMapped: false,
        map: canvasTex(128, 128, (ctx) => {
          const gr = ctx.createRadialGradient(64, 64, 20, 64, 64, 64);
          gr.addColorStop(0, 'rgba(0,0,0,.5)'); gr.addColorStop(.6, 'rgba(0,0,0,.25)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
          ctx.fillStyle = gr; ctx.fillRect(0, 0, 128, 128);
        }) });
      const sombra = new THREE.Mesh(new THREE.PlaneGeometry(1.25, 1.25), matSombraContato);
      sombra.rotation.x = -Math.PI / 2; sombra.position.y = .006; sombra.renderOrder = 1; g.add(sombra);
    }
    criarFrequentadores(g, tipo, i);
    g.position.set(posX(i % LARGURA), 0, posZ(Math.floor(i / LARGURA)));
    const frente = SEM_GIRO.includes(tipo) || PREDIOS[tipo].cat === 'enfeite' || ehDispositivo(tipo) ? undefined : ladoDaRua(i);
    if (frente !== undefined) g.rotation.y = Math.atan2(DIRV[frente][0], DIRV[frente][1]); // fachada (+z) virada para a rua
    else g.rotation.y = (i * 13 % 4) * Math.PI / 2 * (tipo === 'casa' || tipo === 'arvore' ? 1 : 0); // sem rua ao lado: casas viradas para lados diferentes
    g.userData.tile = i;
    if (PREDIOS[tipo].cat === 'enfeite') return g;
    const placa = spriteEmoji(PREDIOS[tipo].icone);
    placa.scale.set(.042, .042, 1); placa.position.y = (g.userData.altura || 1) + .22;
    placa.visible = mostrarPlacas; g.userData.placa = placa;
    g.add(placa);
    return g;
  }

  // Carregamento progressivo: uma cidade grande monta no máximo POR_QUADRO prédios por quadro,
  // para a tela aparecer logo e os modelos 3D surgirem aos poucos (sem travar o celular).
  const POR_QUADRO = 36;
  let continuarDepois = false;
  // poste da avenida não pode ficar onde chega uma rua: troca de calçada ou, se as duas tiverem rua, some
  function ajustarPostesAvenida() {
    const ehVia = j => j >= 0 && j < LARGURA * ALTURA && s.mapa[j] && ['rua', 'ruaLocal', 'ponteLocal', 'ponte', 'rotatoria', 'retorno'].includes(s.mapa[j].tipo);
    postes.forEach(g => {
      const a = g.userData.av; if (!a) return;
      const r = Math.floor(a.i / LARGURA), c = a.i % LARGURA;
      const vizinho = l => a.horizontal ? (r - l >= 0 && r - l < ALTURA ? (r - l) * LARGURA + c : -1) : (c + l >= 0 && c + l < LARGURA ? r * LARGURA + c + l : -1);
      const lado = !ehVia(vizinho(a.lado)) ? a.lado : !ehVia(vizinho(-a.lado)) ? -a.lado : 0;
      g.visible = lado !== 0; if (!lado) return;
      if (a.horizontal) { g.position.z = posZ(r) - .46 * lado; g.position.x = posX(c) + desvioPoste(a.i, -lado, true); g.userData.braco.rotation.y = Math.atan2(-lado, 0); }
      else { g.position.x = posX(c) + .46 * lado; g.position.z = posZ(r) + desvioPoste(a.i, lado, false); g.userData.braco.rotation.y = Math.atan2(0, -lado); }
    });
    for (let k = postesLocais.length - 1; k >= 0; k--) { // postes das ruas locais (os de ruas refeitas saem da lista)
      const pl = postesLocais[k]; let o = pl; while (o.parent) o = o.parent;
      if (o !== scene) { if (pl.userData.visto) postesLocais.splice(k, 1); continue; }
      pl.userData.visto = true;
      const { lado, emX, i } = pl.userData.local, d = desvioPoste(i, lado, emX);
      if (emX) pl.position.x = d; else pl.position.z = d;
    }
  }
  // com faixa de pedestres no trecho, o poste de luz sai do meio do lote (a ponta da faixa é da rampa);
  // vai para o lado sem a placa da faixa e sem o poste do semáforo de pedestres. lado: sinal da posição transversal do poste
  function desvioPoste(i, lado, horizontal) {
    const via = s.mapa[i] && s.mapa[i].via;
    if (via === 'faixaPedestre') return -.4;
    if (via === 'semaforoPedestre') return (horizontal ? 1 : -1) * Math.sign(lado) * .4;
    return 0;
  }
  // rua local chegando no lado de fora de uma curva da avenida: a curva vira um cruzamento de verdade
  // (asfalto no lote todo, faixas de pedestre, calçada só nos lados fechados) e a pintura da curva continua por cima
  const bocasCurva = {}, gruposCurva = {};
  function bocaNaCurva(i, lados) {
    const g = new THREE.Group(), con = ligacoesAvenida(i);
    const base = caixa(1, .012, 1, matCruz, 0, 0, 0); base.castShadow = false; g.add(base);
    [0, 1, 2, 3].filter(d => !con.includes(d) && !lados.includes(d)).forEach(d => { // lado fechado: calçada
      const [dx, dz] = DIRV[d]; g.add(caixa(dx ? .16 : 1, .02, dz ? .16 : 1, matPiso(), dx * .42, 0, dz * .42));
    });
    // pintura da curva (a mesma de curvaRua), um pouco acima do asfalto do cruzamento
    const sx = con.includes(1) ? 1 : -1, sz = con.includes(2) ? 1 : -1, cx = sx * .5, cz = sz * .5;
    const a1 = Math.atan2(0, -sx), a2 = Math.atan2(sz, 0), norm = a => ((a % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI);
    const ini = Math.abs(norm(a2 - a1) - Math.PI / 2) < .01 ? a1 : a2, q = Math.PI / 2, amarelo = mat('#E2B71A'), branco = mat('#EEEEEA');
    g.add(anel(.483, .495, ini, q, amarelo, cx, cz, .014)); g.add(anel(.505, .517, ini, q, amarelo, cx, cz, .014));
    for (let k = 0; k < 4; k++) [.305, .69].forEach(rr => g.add(anel(rr, rr + .009, ini + (k + .2) * q / 4, q / 8, branco, cx, cz, .014)));
    g.position.set(posX(i % LARGURA), 0, posZ(Math.floor(i / LARGURA)));
    return g;
  }
  function sincronizarBocasCurva() {
    curvasDaAvenida().forEach(i => {
      const lados = [0, 1, 2, 3].filter(d => !ligacoesAvenida(i).includes(d) && ehLocal(vizinhoNa(i, d))), chave = lados.join('');
      const b = bocasCurva[i];
      if (b && b.chave === chave) return;
      if (b) { scene.remove(b.g); delete bocasCurva[i]; }
      if (lados.length) { const g = bocaNaCurva(i, lados); scene.add(g); bocasCurva[i] = { chave, g }; }
      if (gruposCurva[i]) gruposCurva[i].visible = !lados.length;
    });
  }
  function atualizar() {
    if (!scene || !pronto) return;
    ajustarPostesAvenida();
    sincronizarBocasCurva();
    let orcamento = POR_QUADRO, faltou = false;
    const temReurb = conta(s, 'reurb') > 0;
    s.mapa.forEach((l, i) => {
      const tipo = l && MODELOS[l.tipo] ? l.tipo : null;
      const base = tipo === 'ruaLocal' ? tipo + conexoes(i).join('') + (l.dupla ? 'd' : '') : tipo === 'ponteLocal' ? tipo + (f => f.junta ? 'j' + f.con.join('') : f.o + f.con.filter(d => { const j = vizinhoNa(i, d); return j >= 0 && s.mapa[j] && s.mapa[j].tipo === 'ponteLocal' && formaPonte(j).junta; }).join(''))(formaPonte(i)) + (l.dupla ? 'd' : '') : tipo;
      const chave = base && base + ':' + ((l && l.nivel) || 1) + (l && l.suja ? ':suja' : '') + (tipo === 'casa' && temReurb && bairroDe(i).id === 'esperanca' ? ':reurb' : '');
      if (tiposNoLote[i] === chave) return;
      if (tipo && tipo !== 'ruaLocal' && orcamento-- <= 0) { faltou = true; return; }
      if (predios[i]) { scene.remove(predios[i]); delete predios[i]; }
      if (obras[i]) { scene.remove(obras[i]); delete obras[i]; }
      if (tipo) {
        predios[i] = criarPredio(tipo, i); scene.add(predios[i]);
        if (enfeites[i]) { scene.remove(enfeites[i]); delete enfeites[i]; }
      }
      tiposNoLote[i] = chave;
    });
    if (faltou && !continuarDepois) { continuarDepois = true; requestAnimationFrame(() => { continuarDepois = false; atualizar(); }); }
    // rotatórias, retornos e placas ficam sobre a rua (o desenho depende das ruas ligadas)
    s.mapa.forEach((l, i) => {
      const via = l && l.via && MODELOS[l.via] ? l.via : null, chave = via && via + conexoes(i).join('') + (VAGAS.includes(via) ? ':' + s.mes : '');
      if (viasNoLote[i] === chave) return;
      if (vias[i]) { scene.remove(vias[i]); delete vias[i]; }
      if (via) {
        const g = new THREE.Group(); MODELOS[via](g, i * 7, i);
        g.position.set(posX(i % LARGURA), .013, posZ(Math.floor(i / LARGURA))); g.userData.tile = i;
        scene.add(g); vias[i] = g;
      }
      viasNoLote[i] = chave;
    });
    s.mapa.forEach((l, i) => {
      const lista = l && l.acess ? l.acess.filter(k => MODELOS[k]) : [], chave = lista.length ? lista.join(',') + conexoes(i).join('') : null;
      if (acessosNoLote[i] === chave) return;
      if (acessos[i]) { scene.remove(acessos[i]); delete acessos[i]; }
      if (chave) {
        const g = new THREE.Group(), ticks = [];
        lista.forEach(k => { const sub = new THREE.Group(); MODELOS[k](sub, i * 7, i); if (sub.userData.tick) ticks.push(sub.userData.tick); g.add(sub); });
        g.userData.tick = t => ticks.forEach(f => f(t)); g.userData.altura = .5; g.userData.tile = i;
        g.position.set(posX(i % LARGURA), .014, posZ(Math.floor(i / LARGURA))); scene.add(g); acessos[i] = g;
      }
      acessosNoLote[i] = chave;
    });
    const avs = lotesAvenida();
    avs.forEach(i => {
      const l = s.mapa[i], lig = ligacoesAvenida(i), reto = lig.length === 2 && (lig[0] + 2) % 4 === lig[1];
      const lados = l && l.tipo === 'rua' && reto ? [0, 1, 2, 3].filter(d => { const j = vizinhoNa(i, d); return j >= 0 && !avs.has(j) && ehLocal(j); }) : [];
      const chave = lados.length ? lados.join('') : null;
      if (emendasNoLote[i] === chave) return;
      if (emendas[i]) { scene.remove(emendas[i]); delete emendas[i]; }
      if (chave) {
        const g = new THREE.Group();
        lados.forEach(d => { const [dx, dz] = DIRV[d]; const m = caixa(dx ? .13 : .78, .004, dz ? .13 : .78, matAsfalto(), dx * .445, 0, dz * .445); m.castShadow = false; g.add(m); });
        g.position.set(posX(i % LARGURA), .001, posZ(Math.floor(i / LARGURA))); scene.add(g); emendas[i] = g;
      }
      emendasNoLote[i] = chave;
    });
    // árvores decorativas em terrenos vazios; nos bairros ainda não comprados a mata é densa
    s.mapa.forEach((l, i) => {
      if (l || enfeites[i] !== undefined) return;
      const h = (i * 37 + 11) % 11, bloqueado = !s.bairros[bairroDe(i).id];
      if (h < 3 || (bloqueado && h < 7)) {
        const a = arvore(h % 5 === 4 ? 2 : !bloqueado && i % 5 === 1 ? 3 : bloqueado && i % 4 === 2 ? 4 : h % 2, .8 + (i % 3) * .12);
        if (bloqueado && h >= 3) { a.userData.mata = true; const b = arvore(1, .7); b.position.set(.25, 0, -.2); a.add(b); }
        a.position.set(posX(i % LARGURA) + ((i * 7) % 5 - 2) * .08, 0, posZ(Math.floor(i / LARGURA)) + ((i * 3) % 5 - 2) * .08);
        scene.add(a); enfeites[i] = a;
      } else enfeites[i] = null;
    });
    sincronizarBairros();
    sincronizarSemaforos();
    sincronizarOcorrencias();
    sincronizarEntradas();
    if (visaoAtiva) desenharVisao();
    aplicarEstacao((s.mes - 1) % 12);
    // balões ❗ dos cidadãos
    const pend = new Set((s.pendentes || []).map(p => p.tile));
    const alvo = i => predios[i] || vias[i] || acessos[i] || cenasOcorrencia[Object.keys(cenasOcorrencia).find(k => parseInt(k) === +i)];
    Object.keys(baloes).forEach(i => { if (!pend.has(+i) || !alvo(i)) { scene.remove(baloes[i]); delete baloes[i]; } });
    pend.forEach(i => {
      if (baloes[i] || !alvo(i)) return;
      const b = spriteEmoji('❗', '#FFFFFF', '#E53935');
      b.scale.set(.075, .075, 1); b.userData.base = (alvo(i).userData.altura || 1) + .55;
      b.position.set(alvo(i).position.x, b.userData.base, alvo(i).position.z);
      scene.add(b); baloes[i] = b;
    });
    Object.values(predios).forEach(g => { if (g.userData.placa) g.userData.placa.visible = mostrarPlacas && !pend.has(g.userData.tile); });
  }

  /* ── Visões de cobertura: alcance de cada serviço em volta dos prédios ──── */
  let visaoAtiva = null, malhaVisao = null;
  function desenharVisao() {
    if (malhaVisao) { scene.remove(malhaVisao); malhaVisao.geometry.dispose(); malhaVisao.material.dispose(); malhaVisao = null; }
    if (!visaoAtiva) return { raio: 0, semAtendimento: 0, pessoas: 0 };
    if (visaoAtiva === 'app') return desenharVisaoAPP();
    if (visaoAtiva === 'transito') return desenharVisaoTransito();
    if (visaoAtiva === 'zonas') return desenharVisaoZonas();
    // a mesma conta que a felicidade usa (jogo.js): alcance de cada prédio e vagas que ainda sobram nele
    const cob = calcular().cobertura[visaoAtiva];
    const falta = {}; cob.lotes.forEach(l => { falta[l.i] = l; });
    // água, esgoto, energia e justiça chegam pela rede à cidade toda: pintar cada terreno vazio de verde não diz nada
    // (e escondia o mapa). Nesses, só as moradias, os prédios que atendem e os prédios sem rua aparecem.
    const rede = cob.raio === Infinity, fonte = new Set(cob.fontes.map(f => f.i)), isolado = new Set(lotesSemAcesso());
    const lotes = s.mapa.map((l, i) => (!l || PREDIOS[l.tipo]) && s.bairros[bairroDe(i).id] && (!rede || falta[i] || fonte.has(i) || isolado.has(i)) ? i : -1).filter(i => i >= 0);
    const geo = new THREE.PlaneGeometry(.94, .94); geo.rotateX(-Math.PI / 2);
    malhaVisao = new THREE.InstancedMesh(geo, new THREE.MeshBasicMaterial({ transparent: true, opacity: .55, depthWrite: false, toneMapped: false }), lotes.length);
    const m = new THREE.Object3D(), verde = new THREE.Color('#2ECC71'), claro = new THREE.Color('#A3E4A0'), laranja = new THREE.Color('#F39C12'),
      vermelho = new THREE.Color('#E74C3C'), cinza = new THREE.Color('#95A5A6'), azul = new THREE.Color('#3A80F0'), c = new THREE.Color();
    let sem = 0, pessoas = 0;
    lotes.forEach((i, n) => {
      const r = Math.floor(i / LARGURA), col = i % LARGURA, d = falta[i];
      const folga = cob.fontes.reduce((b, f) => Math.max(b, folgaAte(f, i)), -1); // alcance medido andando por terra
      if (rede && fonte.has(i)) c.copy(azul);       // usina, estação, fórum: de onde sai o atendimento
      else if (isolado.has(i)) c.copy(cinza);       // sem rua até ele: a rede não chega
      else if (d && d.gente > 0) { // moradia: atendida, perto de prédio lotado, ou longe de tudo
        if (d.falta < .5) c.copy(verde);
        else { sem++; pessoas += d.falta; c.copy(folga >= 0 ? laranja : vermelho); }
      } else if (folga >= 0) c.copy(verde).lerp(claro, Math.max(0, 1 - Math.min(folga, 9) / 3));
      else c.copy(cinza);
      m.position.set(posX(col), .05, posZ(r)); m.updateMatrix(); malhaVisao.setMatrixAt(n, m.matrix); malhaVisao.setColorAt(n, c);
    });
    malhaVisao.renderOrder = 3; scene.add(malhaVisao);
    return { raio: cob.raio, semAtendimento: sem, pessoas: Math.round(pessoas), pintados: lotes.length };
  }

  // Zoneamento (zoneamento.js): a cor de cada zona; vermelho onde um uso está fora da zona ou incomoda as casas
  function desenharVisaoZonas() {
    const lotes = typeof lotesDaVisaoZonas === 'function' ? lotesDaVisaoZonas() : [];
    const geo = new THREE.PlaneGeometry(.94, .94); geo.rotateX(-Math.PI / 2);
    malhaVisao = new THREE.InstancedMesh(geo, new THREE.MeshBasicMaterial({ transparent: true, opacity: .5, depthWrite: false, toneMapped: false }), Math.max(1, lotes.length));
    malhaVisao.count = lotes.length;
    const m = new THREE.Object3D(), c = new THREE.Color();
    let problemas = 0;
    lotes.forEach((x, n) => {
      if (x.problema) problemas++;
      m.position.set(posX(x.i % LARGURA), .05, posZ(Math.floor(x.i / LARGURA))); m.updateMatrix(); malhaVisao.setMatrixAt(n, m.matrix); malhaVisao.setColorAt(n, c.set(x.cor));
    });
    malhaVisao.renderOrder = 3; scene.add(malhaVisao);
    return { raio: 0, semAtendimento: problemas, pessoas: problemas, pintados: lotes.length };
  }

  // Margens do rio (APP, Código Florestal art. 4º): livre, com vegetação/obra permitida, ou ocupada por prédio
  function desenharVisaoAPP() {
    const lotes = s.mapa.map((_, i) => (typeof estadoAPP === 'function' && estadoAPP(i) ? i : -1)).filter(i => i >= 0);
    const geo = new THREE.PlaneGeometry(.94, .94); geo.rotateX(-Math.PI / 2);
    malhaVisao = new THREE.InstancedMesh(geo, new THREE.MeshBasicMaterial({ transparent: true, opacity: .55, depthWrite: false, toneMapped: false }), lotes.length);
    const m = new THREE.Object3D(), cores = { livre: new THREE.Color('#26A69A'), verde: new THREE.Color('#2E7D32'), ocupado: new THREE.Color('#E74C3C') };
    let ocupados = 0;
    lotes.forEach((i, n) => {
      const e = estadoAPP(i); if (e === 'ocupado') ocupados++;
      m.position.set(posX(i % LARGURA), .05, posZ(Math.floor(i / LARGURA))); m.updateMatrix(); malhaVisao.setMatrixAt(n, m.matrix); malhaVisao.setColorAt(n, cores[e]);
    });
    malhaVisao.renderOrder = 3; scene.add(malhaVisao);
    return { raio: 0, semAtendimento: ocupados, pessoas: ocupados, pintados: lotes.length };
  }

  // Trânsito no rush (transito.js): cada trecho de rua local pela razão entre carga e capacidade; duplicada ganha contorno azul
  function desenharVisaoTransito() {
    if (typeof calcular === 'function') calcular();
    const T = typeof TRANSITO !== 'undefined' && TRANSITO, lista = T ? T.trechos.filter(Boolean) : [], duplas = lista.filter(x => x.dupla);
    const geo = new THREE.PlaneGeometry(.94, .94); geo.rotateX(-Math.PI / 2);
    malhaVisao = new THREE.InstancedMesh(geo, new THREE.MeshBasicMaterial({ transparent: true, opacity: .62, depthWrite: false, toneMapped: false }), lista.length + duplas.length);
    const m = new THREE.Object3D(), cores = { livre: new THREE.Color('#2ECC71'), moderado: new THREE.Color('#F1C40F'), lento: new THREE.Color('#F39C12'), parado: new THREE.Color('#E74C3C') };
    let n = 0, ruins = 0;
    // contorno azul por baixo (um pouco maior) para as duplicadas
    duplas.forEach(x => { m.position.set(posX(x.i % LARGURA), .048, posZ(Math.floor(x.i / LARGURA))); m.scale.set(1.06, 1, 1.06); m.updateMatrix(); malhaVisao.setMatrixAt(n, m.matrix); malhaVisao.setColorAt(n++, new THREE.Color('#3A80F0')); });
    m.scale.set(.86, 1, .86);
    lista.forEach(x => {
      if (x.nivel === 'lento' || x.nivel === 'parado') ruins++;
      m.position.set(posX(x.i % LARGURA), .05, posZ(Math.floor(x.i / LARGURA))); m.updateMatrix(); malhaVisao.setMatrixAt(n, m.matrix); malhaVisao.setColorAt(n++, cores[x.nivel]);
    });
    malhaVisao.renderOrder = 3; scene.add(malhaVisao);
    return { raio: 0, semAtendimento: ruins, pessoas: ruins, pintados: lista.length };
  }

  /* ── Miniaturas 3D de cada prédio para o menu de construção ─────────────── */
  const miniaturas = {};
  function gerarMiniaturas() {
    let r2;
    try { r2 = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true }); } catch (e) { return; }
    r2.setPixelRatio(1); r2.setSize(120, 120); r2.outputEncoding = THREE.sRGBEncoding;
    r2.toneMapping = THREE.ACESFilmicToneMapping; r2.toneMappingExposure = 1.15;
    const cena = new THREE.Scene();
    cena.add(new THREE.HemisphereLight('#FFFFFF', '#8FA3B8', 1.1));
    const luz = new THREE.DirectionalLight('#FFF4E0', 1.7); luz.position.set(3, 5, 4); cena.add(luz);
    const cam = new THREE.PerspectiveCamera(28, 1, .1, 50);
    const tipos = Object.keys(MODELOS).filter(k => PREDIOS[k]);
    let k = 0;
    const passo = () => {
      for (let q = 0; q < 3 && k < tipos.length; q++, k++) {
        const tipo = tipos[k], g = new THREE.Group();
        try { MODELOS[tipo](g, 7, -1); letreiro(g, tipo, 7); } catch (e) { continue; }
        cena.add(g);
        const alt = Math.max(.45, Math.min(3, g.userData.altura || 1));
        const d = .95 + alt * .55;
        cam.position.set(d * .9, .5 + alt * .55, d * 1.1); cam.lookAt(0, alt * .36, 0);
        r2.render(cena, cam);
        miniaturas[tipo] = r2.domElement.toDataURL('image/png');
        cena.remove(g);
      }
      if (k < tipos.length) setTimeout(passo, 20);
      else { r2.dispose(); r2.forceContextLoss(); window.dispatchEvent(new Event('miniaturas-prontas')); }
    };
    passo();
  }

  function atualizarFantasma() {
    const sobreAgua = hover >= 0 && s.mapa[hover] && s.mapa[hover].tipo === 'agua';
    const ehVia = ehDispositivo(s.selecionado);
    const livre = hover >= 0 && !!s.bairros[bairroDe(hover).id] && (ehVia ? !validarVia(s.selecionado, hover) : s.selecionado === 'ponteLocal' ? sobreAgua : !s.mapa[hover]);
    const tipo = s.selecionado && livre ? s.selecionado : null;
    if (tipo !== fantasmaTipo) {
      if (fantasma) scene.remove(fantasma);
      fantasma = null; fantasmaTipo = tipo;
      if (tipo) {
        fantasma = criarPredio(tipo, hover);
        fantasma.traverse(o => {
          if (o.isMesh) {
            o.material = (Array.isArray(o.material) ? o.material : [o.material]).map(m => { const c = m.clone(); c.transparent = true; c.opacity = .55; return c; });
            o.castShadow = false;
          }
        });
        scene.add(fantasma);
      }
    }
    if (fantasma && fantasma.userData.placa) fantasma.userData.placa.visible = false;
    if (fantasma) fantasma.position.set(posX(hover % LARGURA), ehVia ? .013 : 0, posZ(Math.floor(hover / LARGURA)));
    const foco = hover >= 0 ? hover : cursor;
    destaque.visible = foco >= 0;
    if (foco >= 0) {
      destaque.position.set(posX(foco % LARGURA), .02, posZ(Math.floor(foco / LARGURA)));
      const l = s.mapa[foco];
      const travado = !s.bairros[bairroDe(foco).id];
      const podeAqui = ehDispositivo(s.selecionado) ? !validarVia(s.selecionado, foco) : s.selecionado === 'ponteLocal' ? l && l.tipo === 'agua' : !l && !(typeof motivoBloqueio === 'function' && motivoBloqueio(foco, s.selecionado));
      destaque.material.color.set(modoDemolir ? (podeDemolir(foco) ? '#E53935' : '#FFFFFF') : travado ? '#F2B705' : s.selecionado ? (podeAqui ? (beiraRua(foco) ? '#F2B705' : '#FFFFFF') : '#E53935') : '#FFFFFF');
      destaque.material.opacity = s.selecionado || modoDemolir ? .55 : .35;
    }
  }

  /* ── Laço de animação ───────────────────────────────────────────────────── */
  let ultimo = performance.now();
  /* ── Modo passeio: a câmera desce para a rua e acompanha um morador ou um carro ── */
  let passeioRua = null, arrastando = false;
  function alvosPasseio(tipo) {
    if (viagem && tipo === 'carro') return [viagem.obj];
    if (tipo === 'carro') return carros.concat(carrosLocais).map(k => k.obj).filter(o => o && o.parent);
    return pessoas.filter(k => k.obj.parent && !k.obj.userData.cadeirante).map(k => k.obj)
      .concat(pessoas.filter(k => k.obj.parent && k.obj.userData.cadeirante).map(k => k.obj));
  }
  function escolherNoPasseio(tipo) {
    let lista = alvosPasseio(tipo);
    if (!lista.length) { tipo = tipo === 'carro' ? 'pessoa' : 'carro'; lista = alvosPasseio(tipo); }
    if (!lista.length) return false;
    const atual = passeioRua.obj, iAtual = lista.indexOf(atual);
    // prefere quem está visível agora (à noite parte das pessoas está em casa)
    let obj = null;
    for (let d = 1; d <= lista.length && !obj; d++) { const o = lista[(iAtual + d + lista.length) % lista.length]; if (o.visible && o !== atual) obj = o; }
    obj = obj || lista[(iAtual + 1) % lista.length];
    if (atual) atual.userData.seguida = false;
    obj.userData.seguida = true;
    passeioRua.tipo = tipo; passeioRua.obj = obj; passeioRua.ant = null;
    // câmera atrás e um pouco acima, olhando na direção em que o alvo anda
    const p = obj.getWorldPosition(new THREE.Vector3()), frente = (tipo === 'carro' ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 0, 1)).applyQuaternion(obj.getWorldQuaternion(new THREE.Quaternion()));
    frente.y = 0; if (frente.lengthSq() < 1e-6) frente.set(0, 0, 1); frente.normalize();
    const alt = tipo === 'carro' ? .11 : .12;
    controls.target.set(p.x, alt, p.z);
    camera.position.copy(controls.target).addScaledVector(frente, tipo === 'carro' ? -.85 : -.6).add(new THREE.Vector3(0, tipo === 'carro' ? .2 : .1, 0));
    return true;
  }
  function entrarNoPasseio(tipo) {
    if (passeioRua) { const ok = escolherNoPasseio(tipo); avisarPasseio(); return ok; }
    passeioRua = { obj: null, salvo: {
      min: controls.minDistance, max: controls.maxDistance, pmin: controls.minPolarAngle, pmax: controls.maxPolarAngle,
      near: camera.near, far: camera.far, alvo: controls.target.clone(), pos: camera.position.clone(),
      mouse: { ...controls.mouseButtons }, toque: { ...controls.touches }, pan: controls.enablePan, giro: controls.autoRotate } };
    if (!escolherNoPasseio(tipo)) { sairDoPasseio(); return false; }
    voo = null; controls.autoRotate = false;
    controls.minDistance = .3; controls.maxDistance = 3.5;
    controls.minPolarAngle = .35; controls.maxPolarAngle = 1.62;
    controls.enablePan = false;
    controls.mouseButtons = { LEFT: THREE.MOUSE.ROTATE, MIDDLE: THREE.MOUSE.DOLLY, RIGHT: THREE.MOUSE.ROTATE };
    controls.touches = { ONE: THREE.TOUCH.ROTATE, TWO: THREE.TOUCH.DOLLY_ROTATE };
    camera.near = .03; camera.far = 90; camera.updateProjectionMatrix();
    avisarPasseio();
    return true;
  }
  function sairDoPasseio() {
    if (!passeioRua) return;
    const v = passeioRua.salvo;
    if (passeioRua.obj) passeioRua.obj.userData.seguida = false;
    passeioRua = null; marcasDeBairro(true);
    Object.assign(controls, { minDistance: v.min, maxDistance: v.max, minPolarAngle: v.pmin, maxPolarAngle: v.pmax, enablePan: v.pan });
    controls.mouseButtons = v.mouse; controls.touches = v.toque;
    camera.near = v.near; camera.far = v.far; camera.updateProjectionMatrix();
    controls.target.copy(v.alvo); camera.position.copy(v.pos); controls.update();
    avisarPasseio();
  }
  function avisarPasseio() {
    dispatchEvent(new CustomEvent('passeio-rua', { detail: passeioRua ? { tipo: passeioRua.tipo } : null }));
  }
  function marcasDeBairro(ver) { Object.values(zonas).forEach(z => { z[1].visible = ver; z[2].visible = ver; }); }
  function seguirNoPasseio(dt) {
    marcasDeBairro(false); // na altura da rua, bordas e placas de bairro à venda cortariam a tela
    let o = passeioRua.obj;
    if (!o || !o.parent) { if (!escolherNoPasseio(passeioRua.tipo)) { sairDoPasseio(); return; } o = passeioRua.obj; avisarPasseio(); }
    const p = o.getWorldPosition(new THREE.Vector3());
    p.y = (passeioRua.tipo === 'carro' ? .11 : .12);
    const delta = p.clone().sub(controls.target);
    if (delta.lengthSq() > 2.5) { // deu a volta no fim da calçada: corta direto, sem atravessar a cidade voando
      controls.target.add(delta); camera.position.add(delta); passeioRua.ant = p; return;
    }
    controls.target.add(delta); camera.position.add(delta);
    // sem o jogador mexendo, a câmera vai voltando para trás do alvo, como quem acompanha a pé
    const ant = passeioRua.ant; passeioRua.ant = p;
    if (!ant || arrastando || reduzido) return;
    const mov = p.clone().sub(ant); mov.y = 0;
    if (mov.lengthSq() < 1e-8) return;
    const off = camera.position.clone().sub(controls.target), h = Math.hypot(off.x, off.z);
    const atras = mov.normalize().multiplyScalar(-h);
    const k = Math.min(1, dt * 1.6);
    off.x += (atras.x - off.x) * k; off.z += (atras.z - off.z) * k;
    const h2 = Math.hypot(off.x, off.z) || 1; off.x *= h / h2; off.z *= h / h2;
    camera.position.copy(controls.target).add(off);
  }

  // as 4 luzes reais iluminam fachadas, pessoas e carros perto dos postes mais próximos do centro da tela
  const naCena = o => { while (o.parent) { if (!o.visible) return false; o = o.parent; } return o === scene; };
  function posicionarLuzesRua() {
    for (let k = cabecasPoste.length - 1; k >= 0; k--) { let o = cabecasPoste[k]; while (o.parent) o = o.parent; if (o !== scene) cabecasPoste.splice(k, 1); }
    const visiveis = cabecasPoste.filter(naCena);
    const alvo = controls ? controls.target : new THREE.Vector3(), v = new THREE.Vector3();
    const perto = luzesAgora > .05 ? visiveis.map(c => [c.getWorldPosition(new THREE.Vector3()), c]).map(([p, c]) => [p.distanceToSquared(v.copy(alvo).setY(p.y)), p, c]).sort((a, b) => a[0] - b[0]).slice(0, luzesRua.length) : [];
    const desejadas = new Set(perto.map(x => x[2]));
    // a luz que sai do grupo apaga devagar; só depois de apagada vai para outro poste (sem salto nem piscada)
    luzesRua.forEach(l => { if (l.userData.alvo && !desejadas.has(l.userData.alvo)) l.userData.alvo = null; });
    perto.forEach(([, p, c]) => {
      if (luzesRua.some(l => l.userData.alvo === c)) return;
      const livre = luzesRua.find(l => !l.userData.alvo && l.userData.peso < .02);
      if (livre) { livre.userData.alvo = c; livre.position.copy(p); }
    });
  }
  function suavizarLuzesRua(dt) {
    luzesRua.forEach(l => {
      const u = l.userData; u.peso = Math.max(0, Math.min(1, u.peso + (u.alvo ? 1 : -1) * dt * 1.5));
      l.intensity = u.peso * luzesAgora * (ruaIluminada ? 1.7 : .9);
    });
  }
  function quadro(agora) {
    requestAnimationFrame(quadro);
    const dtReal = Math.min(1, Math.max(0, (agora - ultimo) / 1000)); // o relógio (e a arrecadação) seguem o tempo real, mesmo com poucos quadros por segundo
    const dt = Math.min(.05, dtReal); ultimo = agora;
    const t = relogio();
    // relógio: o dia (6h–19h) dura ~6 min e a noite ~2 min; "Próximo mês" passa um dia inteiro em 3 s
    if (lapso) {
      const x = Math.min(1, (agora - lapso.ini) / 3000);
      hora = (lapso.de + 24 * suave(x)) % 24;
      if (x >= 1) lapso = null;
    } else if (!reduzido) {
      const antes = hora;
      hora = (hora + dtReal * (hora >= 6 && hora < 19 ? 13 / 360 : 11 / 120)) % 24;
      // a cada hora do relógio entra uma parte da arrecadação (~28 s de dia, ~11 s à noite; às 6h é o amanhecer)
      if (Math.floor(antes) !== Math.floor(hora)) dispatchEvent(new CustomEvent('arrecadar', { detail: { hora: Math.floor(hora) } }));
    } else if ((diaParado += dtReal) >= 480 / 24) { // movimento reduzido: o relógio fica parado, mas o caixa continua entrando
      diaParado = 0; dispatchEvent(new CustomEvent('arrecadar', { detail: { hora: -1 } }));
    }
    const luzes = aplicarHora(hora);
    if (agora > (luzesRua.checar || 0)) { luzesRua.checar = agora + 500; posicionarLuzesRua(); }
    suavizarLuzesRua(dtReal);
    atualizarAmbiente();
    const hh = Math.floor(hora), mm = Math.floor((hora % 1) * 60);
    const rushAgora = (hora >= 7 && hora < 9) || (hora >= 17 && hora < 19);
    relogioEl.textContent = `${hora >= 6 && hora < 19 ? '☀️' : '🌙'} ${String(hh).padStart(2, '0')}:${String(mm - mm % 10).padStart(2, '0')}${rushAgora ? ' · 🚗 hora do rush' : emergenciaAtiva() ? ' · 🚨 emergência' : ''}`;

    const sinal = acenderSemaforos(t);
    sincronizarCarros(); moverCarros(dt, sinal); moverCarrosLocais(dt, sinal);
    sincronizarPessoas(); moverPessoas(dt, t, luzes); moverPedestresPonte(dt, t, luzes);
    if (agora > GRUPO_VIDA.checar) { GRUPO_VIDA.checar = agora + 1500; sincronizarFestas(); sincronizarFalas(); sincronizarPorticos(); sincronizarExtras(); }
    moverExtras(dt, t); animarFestas(dt, t);
    if (GRUPO_VIDA.falas) { GRUPO_VIDA.falas.visible = !passeioRua && !s.selecionado; GRUPO_VIDA.falas.children.forEach(sp => { sp.position.y = sp.userData.base + (reduzido ? 0 : Math.sin(t * 2 + sp.userData.fase) * .04); }); }
    if (!reduzido) {
      texAgua.forEach((tx, k) => tx.offset.set(t * (k ? -.03 : .05), t * (k ? .04 : .03)));
      animados.forEach(f => f(t));
      nuvens.forEach(n => { n.position.x += n.userData.v * dt; if (n.position.x > LARGURA) n.position.x = -LARGURA; });
    }
    Object.entries(predios).forEach(([i, g]) => {
      if (brotando[i] && agora < brotando[i]) { // ainda em obra
        g.userData.corpo.scale.set(1, .001, 1);
        if (obras[i]) obras[i].userData.tick(t);
      } else if (brotando[i]) {
        if (obras[i]) { scene.remove(obras[i]); delete obras[i]; }
        const x = Math.min(1, (agora - brotando[i]) / 600);
        const k = x >= 1 ? 1 : 1 + 2.2 * Math.pow(x - 1, 3) + 1.2 * Math.pow(x - 1, 2); // easeOutBack
        const corpo = g.userData.corpo, ey = corpo.userData.escalaY || 1;
        corpo.scale.set(1, Math.max(.02, k) * ey, 1);
        if (x >= 1) { delete brotando[i]; corpo.scale.set(1, ey, 1); }
      }
      if (g.userData.tick && !reduzido) g.userData.tick(t);
      if (g.userData.gente) moverFrequentadores(g, dt, t, luzes);
    });
    [...Object.values(vias), ...Object.values(acessos), ...Object.values(cenasOcorrencia)].forEach(g => { if (g.userData.tick && !reduzido) g.userData.tick(t); });
    moverChuva(dt);
    moverBarcosEPassaros(dt, t);
    moverFolhas(dt, t);
    Object.values(baloes).forEach(b => { b.position.y = b.userData.base + (reduzido ? 0 : Math.abs(Math.sin(t * 4)) * .18); });
    atualizarFantasma();
    if (!mostrarPlacas) Object.values(predios).forEach(g => { if (g.userData.placa) g.userData.placa.visible = g.userData.tile === hover && !baloes[g.userData.tile]; });
    if (voo) { // câmera cinematográfica: desliza até o lote
      const x = Math.min(1, (agora - voo.ini) / 1000), e = suave(x);
      controls.target.lerpVectors(voo.t0, voo.t1, e); camera.position.lerpVectors(voo.p0, voo.p1, e);
      if (x >= 1) voo = null;
    }
    moverPorTeclado(dt);
    if (passeioRua) seguirNoPasseio(dt);
    controls.update();
    // névoa acompanha o zoom: de perto o horizonte fica suave, de longe dá para ver a cidade inteira
    const distCam = camera.position.distanceTo(controls.target);
    scene.fog.far = Math.min(distCam * 1.8 + 45, 105); scene.fog.near = scene.fog.far * .42;
    desenhar(luzes, (agora - (quadro.anterior || agora)) / 1000); quadro.anterior = agora;
    atualizarRotulo();
  }

  function atualizarRotulo() {
    if (pessoaSobMouse >= 0) return; // o rótulo da pessoa é posicionado no movimento do mouse
    const foco = hover >= 0 ? hover : cursor;
    const l = foco >= 0 && s.mapa[foco];
    if (foco >= 0 && !s.bairros[bairroDe(foco).id]) {
      const b = bairroDe(foco), p = new THREE.Vector3(posX(foco % LARGURA), .4, posZ(Math.floor(foco / LARGURA))).project(camera);
      rotulo.hidden = false; rotulo.textContent = `🔒 ${b.nome} · clique para ver`;
      rotulo.style.left = ((p.x + 1) / 2 * cv.clientWidth) + 'px'; rotulo.style.top = ((1 - p.y) / 2 * cv.clientHeight) + 'px';
      return;
    }
    if (!l || !PREDIOS[l.tipo] || !predios[foco]) { rotulo.hidden = true; return; }
    const p = new THREE.Vector3(predios[foco].position.x, (predios[foco].userData.altura || 1) + .5, predios[foco].position.z).project(camera);
    rotulo.hidden = false;
    rotulo.textContent = `${PREDIOS[l.tipo].icone} ${PREDIOS[l.tipo].nome}`;
    rotulo.style.left = ((p.x + 1) / 2 * cv.clientWidth) + 'px';
    rotulo.style.top = ((1 - p.y) / 2 * cv.clientHeight) + 'px';
  }

  /* ── Câmera, tamanho e seleção ──────────────────────────────────────────── */
  // vista inicial: perto da Prefeitura, no cruzamento das avenidas
  const VISTA = { pos: new THREE.Vector3(4.5, 8.5, 10.5), alvo: new THREE.Vector3(-1.5, 0, -.8) };
  let composer = null, passoSSAO, passoBrilho, passoContorno, passoFinal, graficosAltos = false, escolhaDoUsuario = false;
  const medidor = { quadros: 0, tempo: 0 };
  function montarPosProcessamento() {
    if (!THREE.EffectComposer || !THREE.SSAOPass || !THREE.UnrealBloomPass) return;
    try {
      const flutuante = renderer.capabilities.isWebGL2 && renderer.extensions.has('EXT_color_buffer_float');
      const tipo = flutuante ? THREE.HalfFloatType : THREE.UnsignedByteType; // HDR antes dos tons de cinema
      const tam = renderer.getSize(new THREE.Vector2()), pr = renderer.getPixelRatio();
      composer = new THREE.EffectComposer(renderer, new THREE.WebGLRenderTarget(tam.x * pr, tam.y * pr, { type: tipo }));
      composer.setPixelRatio(pr);
      passoSSAO = new THREE.SSAOPass(scene, camera, tam.x, tam.y);
      passoSSAO.beautyRenderTarget.texture.type = tipo;
      passoSSAO.kernelRadius = .7; passoSSAO.minDistance = .0005; passoSSAO.maxDistance = .06;
      composer.addPass(passoSSAO);
      passoContorno = new THREE.OutlinePass(new THREE.Vector2(tam.x, tam.y), scene, camera);
      Object.assign(passoContorno, { edgeStrength: 4, edgeThickness: 1.4, edgeGlow: .2 });
      passoContorno.visibleEdgeColor.set('#FFD54A'); passoContorno.hiddenEdgeColor.set('#7A5C00');
      composer.addPass(passoContorno);
      passoBrilho = new THREE.UnrealBloomPass(new THREE.Vector2(tam.x, tam.y), .15, .45, .92);
      composer.addPass(passoBrilho);
      // passe final: efeito maquete (desfoque nas bordas de cima e de baixo), cores mais vivas,
      // vinheta suave, tons de cinema (ACES) e conversão sRGB
      passoFinal = new THREE.ShaderPass({
        uniforms: { tDiffuse: { value: null }, resolucao: { value: new THREE.Vector2(tam.x * pr, tam.y * pr) }, forca: { value: 3.2 * pr } },
        vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
        fragmentShader: [
          'uniform sampler2D tDiffuse; uniform vec2 resolucao; uniform float forca; varying vec2 vUv;',
          'void main(){',
          '  float d = smoothstep(.2, .55, abs(vUv.y - .55));',
          '  vec2 px = forca * d / resolucao;',
          '  vec4 c = texture2D(tDiffuse, vUv) * .2;',
          '  for (int k = 0; k < 8; k++) {',
          '    float a = float(k) * .785398;',
          '    vec2 o = vec2(cos(a), sin(a));',
          '    c += texture2D(tDiffuse, vUv + o * px) * .06 + texture2D(tDiffuse, vUv + o * px * 2.2) * .04;',
          '  }',
          '  vec3 cor = c.rgb;',
          '  float l = dot(cor, vec3(.2126, .7152, .0722));',
          '  cor = mix(vec3(l), cor, 1.14);',
          '  vec2 q = vUv - .5; cor *= 1.0 - dot(q, q) * .38;',
          '  gl_FragColor = vec4(cor, 1.0);',
          '#include <tonemapping_fragment>',
          '#include <encodings_fragment>',
          '}'].join('\n'),
      });
      composer.addPass(passoFinal);
      composer.setSize(tam.x, tam.y);
      let pref = null;
      try { pref = localStorage.getItem('cidade-legal-graficos'); } catch (e) { /* ignora */ }
      escolhaDoUsuario = !!pref;
      graficosAltos = pref ? pref === 'altos' : matchMedia('(pointer: fine)').matches && window.innerWidth >= 1000 && !reduzido;
    } catch (e) { composer = null; }
  }
  // Desenha a cena: com efeitos (camada 0) e depois as placas por cima (camada 1)
  function desenhar(luzes = 0, dt = 0) {
    // aparelho lento: se os efeitos derrubarem a fluidez, volta sozinho para os gráficos leves
    if (graficosAltos && !escolhaDoUsuario && dt) {
      medidor.quadros++; medidor.tempo += dt;
      if (medidor.quadros >= 45) {
        if (medidor.tempo / medidor.quadros > .045) { graficosAltos = false; document.getElementById('btn-graficos').classList.remove('ativo'); }
        medidor.quadros = 0; medidor.tempo = 0; escolhaDoUsuario = true; // mede só uma vez
      }
    }
    if (graficosAltos && composer) {
      passoFinal.uniforms.forca.value = passeioRua ? 0 : 3.2 * renderer.getPixelRatio(); // sem efeito maquete na rua
      passoBrilho.strength = .12 + .7 * luzes; passoBrilho.threshold = .92 - .25 * luzes;
      const foco = hover >= 0 ? hover : cursor;
      passoContorno.selectedObjects = foco >= 0 && predios[foco] && !s.selecionado ? [predios[foco].userData.corpo] : [];
      camera.layers.set(0); composer.render();
      camera.layers.set(1); renderer.autoClear = false; renderer.clearDepth(); renderer.render(scene, camera); renderer.autoClear = true;
      camera.layers.enableAll();
    } else { camera.layers.enableAll(); renderer.render(scene, camera); }
  }

  function redimensionar() {
    const W = cv.parentElement.clientWidth;
    if (!W) return;
    const estreito = W < 640;
    const H = cv.parentElement.clientHeight || Math.round(estreito ? Math.min(window.innerHeight * .62, W * 1.15) : Math.min(W * .62, Math.max(380, window.innerHeight * .74)));
    renderer.setSize(W, H, true);
    if (composer) {
      composer.setSize(W, H);
      const pr = renderer.getPixelRatio();
      passoFinal.uniforms.resolucao.value.set(W * pr, H * pr);
    }
    camera.aspect = W / H;
    camera.fov = estreito ? 52 : 40;
    camera.updateProjectionMatrix();
  }
  // Pedestre sob o ponteiro: devolve um número estável para escolher o morador
  function pessoaNoPonto(cx, cy) {
    if (!pronto) return -1;
    const b = cv.getBoundingClientRect();
    const ray = new THREE.Raycaster();
    ray.setFromCamera(new THREE.Vector2(((cx - b.left) / b.width) * 2 - 1, -((cy - b.top) / b.height) * 2 + 1), camera);
    const alvos = pessoas.filter(k => k.obj.visible).map(k => k.obj);
    Object.values(predios).forEach(g => (g.userData.gente || []).forEach(e => { if (e.obj.visible) alvos.push(e.obj); }));
    const hit = ray.intersectObjects(alvos, true).find(h => h.object.userData.alvoPessoa);
    if (!hit) return -1;
    const obj = hit.object.parent;
    const n = pessoas.findIndex(k => k.obj === obj);
    return n >= 0 ? n : 100 + alvos.indexOf(obj);
  }
  function loteNoPonto(cx, cy) {
    if (!pronto) return -1;
    const b = cv.getBoundingClientRect();
    const mouse = new THREE.Vector2(((cx - b.left) / b.width) * 2 - 1, -((cy - b.top) / b.height) * 2 + 1);
    const ray = new THREE.Raycaster(); ray.setFromCamera(mouse, camera);
    const alvos = Object.values(predios);
    const hit = ray.intersectObjects(alvos, true).find(h => !h.object.isSprite);
    if (hit) { let o = hit.object; while (o && o.userData.tile === undefined) o = o.parent; if (o) return o.userData.tile; }
    const chao = ray.intersectObject(plano)[0];
    if (!chao) return -1;
    const c = Math.floor(chao.point.x + LARGURA / 2), r = Math.floor(chao.point.z + ALTURA / 2);
    return r >= 0 && r < ALTURA && c >= 0 && c < LARGURA ? r * LARGURA + c : -1;
  }

  function init(canvas, clique, cliquePessoa) {
    try {
      renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
    } catch (e) { return false; }
    cv = canvas; aoClicar = clique; aoClicarPessoa = cliquePessoa;
    reduzido = matchMedia('(prefers-reduced-motion: reduce)').matches;
    // placas: por padrão só aparecem quando importam (caso pendente ou prédio sob o mouse)
    mostrarPlacas = false;
    try { mostrarPlacas = localStorage.getItem('cidade-legal-placas') === 'todas'; } catch (e) { /* ignora */ }
    renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    THREE.ColorManagement.legacyMode = false;          // cores hex em sRGB, luz calculada em espaço linear
    renderer.outputEncoding = THREE.sRGBEncoding;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1;

    scene = new THREE.Scene();
    scene.fog = new THREE.Fog('#BFE3FA', 28, 75);
    camera = new THREE.PerspectiveCamera(40, 1.6, .1, 200);
    camera.position.copy(VISTA.pos);

    hemi = new THREE.HemisphereLight('#DFF2FF', '#6A8F4E', .65); scene.add(hemi);
    for (let k = 0; k < 4; k++) { const l = new THREE.PointLight('#FFC98A', 0, 2.4, 1.6); l.userData = { alvo: null, peso: 0 }; luzesRua.push(l); scene.add(l); }
    lua = new THREE.DirectionalLight('#9DB7FF', .3); scene.add(lua);
    sol = new THREE.DirectionalLight('#FFF4E0', 1.05);
    sol.position.set(10, 18, 8); sol.castShadow = true;
    const movel = matchMedia('(max-width: 640px)').matches;
    sol.shadow.mapSize.set(movel ? 1024 : 2048, movel ? 1024 : 2048);
    Object.assign(sol.shadow.camera, { left: -14, right: 14, top: 12, bottom: -12, near: 1, far: 50 });
    sol.shadow.bias = -.0006; sol.shadow.normalBias = .04;
    scene.add(sol, sol.target);

    const geoE = new THREE.BufferGeometry(), pos = [];
    for (let k = 0; k < 400; k++) { const a = Math.random() * Math.PI * 2, e = Math.random() * .5 + .08; pos.push(Math.cos(a) * 80 * Math.cos(e), 80 * Math.sin(e), Math.sin(a) * 80 * Math.cos(e)); }
    geoE.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    estrelas = new THREE.Points(geoE, new THREE.PointsMaterial({ color: '#FFFFFF', size: .35, fog: false, transparent: true, depthWrite: false }));
    scene.add(estrelas);
    montarCeu();

    for (let k = 0; k < 6; k++) {
      const n = new THREE.Group();
      for (let j = 0; j < 4; j++) {
        const b = malha(new THREE.IcosahedronGeometry(.32 + Math.random() * .26, 1), new THREE.MeshStandardMaterial({ color: '#FFFFFF', flatShading: true, transparent: true, opacity: .95 }), j * .42 - .6, Math.random() * .18, Math.random() * .35);
        b.receiveShadow = false; n.add(b);
      }
      n.position.set(-LARGURA + k * 7, 7 + (k % 3) * .7, -ALTURA / 2 + (k * 5) % ALTURA);
      n.userData.v = .35 + (k % 3) * .12; nuvens.push(n); scene.add(n);
    }

    destaque = new THREE.Mesh(new THREE.BoxGeometry(.98, .02, .98), new THREE.MeshBasicMaterial({ color: '#FFFFFF', transparent: true, opacity: .35, depthWrite: false }));
    destaque.visible = false; scene.add(destaque);

    rotulo = document.createElement('div');
    rotulo.className = 'rotulo-3d'; rotulo.hidden = true;
    cv.parentElement.appendChild(rotulo);
    relogioEl = document.createElement('div');
    relogioEl.className = 'relogio-mapa'; relogioEl.setAttribute('aria-hidden', 'true');
    cv.parentElement.appendChild(relogioEl);

    controls = new THREE.OrbitControls(camera, cv);
    controls.target.copy(VISTA.alvo);
    controls.enableDamping = true; controls.dampingFactor = .08;
    controls.minDistance = 4; controls.maxDistance = 52;
    controls.maxPolarAngle = 1.32; controls.minPolarAngle = .25;
    controls.screenSpacePanning = false; controls.panSpeed = 1.1; controls.rotateSpeed = .8; controls.zoomSpeed = 1.2;
    // como num mapa: arrastar move a cidade; botão direito (ou dois dedos) gira
    controls.mouseButtons = { LEFT: THREE.MOUSE.PAN, MIDDLE: THREE.MOUSE.DOLLY, RIGHT: THREE.MOUSE.ROTATE };
    controls.touches = { ONE: THREE.TOUCH.PAN, TWO: THREE.TOUCH.DOLLY_ROTATE };
    controls.addEventListener('change', () => {
      if (passeioRua) return; // no passeio o alvo é quem está sendo seguido (carros saem um pouco do mapa)
      // dá para ir um pouco além da divisa, até as cidades vizinhas
      controls.target.x = Math.max(-LARGURA / 2 - 30, Math.min(LARGURA / 2 + 30, controls.target.x));
      controls.target.z = Math.max(-ALTURA / 2 - 30, Math.min(ALTURA / 2 + 30, controls.target.z));
      controls.target.y = 0;
    });
    controls.addEventListener('start', () => { arrastando = true; });
    controls.addEventListener('end', () => { arrastando = false; });
    // teclado: W A S D movem, Q E giram (setas continuam escolhendo o lote para quem usa leitor de tela)
    const teclas = new Set();
    addEventListener('keydown', e => {
      if (/^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement && document.activeElement.tagName) || e.ctrlKey || e.metaKey || e.altKey) return;
      const k = e.key.toLowerCase();
      if ('wasdqe'.includes(k) && k.length === 1) { teclas.add(k); voo = null; }
    });
    addEventListener('keyup', e => teclas.delete(e.key.toLowerCase()));
    addEventListener('blur', () => teclas.clear());
    moverPorTeclado = dt => {
      if (!teclas.size) return;
      const dir = camera.position.clone().sub(controls.target);
      const frente = new THREE.Vector3(-dir.x, 0, -dir.z).normalize(), lado = new THREE.Vector3(-frente.z, 0, frente.x);
      const v = new THREE.Vector3(), passo = dt * (4 + dir.length() * .9);
      if (teclas.has('w')) v.add(frente); if (teclas.has('s')) v.sub(frente);
      if (teclas.has('d')) v.add(lado); if (teclas.has('a')) v.sub(lado);
      if (v.lengthSq() && !passeioRua) { v.setLength(passo); controls.target.add(v); camera.position.add(v); }
      const giro = (teclas.has('q') ? 1 : 0) - (teclas.has('e') ? 1 : 0);
      if (giro) { dir.applyAxisAngle(new THREE.Vector3(0, 1, 0), giro * dt * 1.4); camera.position.copy(controls.target).add(dir); }
      controls.dispatchEvent({ type: 'change' });
    };

    new ResizeObserver(redimensionar).observe(cv.parentElement);
    redimensionar();
    montarPosProcessamento();

    // clique = apertar e soltar sem arrastar
    let ini = null;
    cv.addEventListener('pointerdown', e => { ini = { x: e.clientX, y: e.clientY, t: performance.now() }; voo = null; });
    cv.addEventListener('pointerup', e => {
      if (!ini || e.button > 0) { ini = null; return; }
      const parado = Math.hypot(e.clientX - ini.x, e.clientY - ini.y) < 7 && performance.now() - ini.t < 600;
      ini = null;
      if (!parado) return;
      const fala = !s.selecionado && !modoDemolir ? falaNoPonto(e.clientX, e.clientY) : null;
      if (fala) { dispatchEvent(new CustomEvent('fala-morador', { detail: fala })); return; }
      const pessoa = aoClicarPessoa && !s.selecionado ? pessoaNoPonto(e.clientX, e.clientY) : -1;
      if (pessoa >= 0) { aoClicarPessoa(pessoa); return; }
      const i = loteNoPonto(e.clientX, e.clientY);
      if (i >= 0) { if (e.pointerType !== 'mouse') hover = i; aoClicar(i); }
    });
    cv.addEventListener('pointermove', e => {
      if (e.pointerType !== 'mouse' || ini) return;
      pessoaSobMouse = s.selecionado ? -1 : pessoaNoPonto(e.clientX, e.clientY);
      hover = pessoaSobMouse >= 0 ? -1 : loteNoPonto(e.clientX, e.clientY);
      cv.style.cursor = pessoaSobMouse >= 0 ? 'pointer' : '';
      if (pessoaSobMouse >= 0) { rotulo.hidden = false; rotulo.textContent = '👤 Clique para conhecer'; rotulo.style.left = (e.clientX - cv.getBoundingClientRect().left) + 'px'; rotulo.style.top = (e.clientY - cv.getBoundingClientRect().top - 12) + 'px'; }
    });
    cv.addEventListener('pointerleave', () => { hover = -1; });
    cv.addEventListener('contextmenu', e => e.preventDefault());

    cv.addEventListener('focus', () => { if (cursor < 0) cursor = s.mapa.findIndex(l => l && l.tipo === 'prefeitura'); anunciar(); });
    cv.addEventListener('blur', () => { cursor = -1; });
    cv.addEventListener('keydown', e => {
      const mov = { ArrowUp: -LARGURA, ArrowDown: LARGURA, ArrowLeft: -1, ArrowRight: 1 }[e.key];
      if (mov) {
        e.preventDefault();
        const n = cursor + mov;
        if (n >= 0 && n < LARGURA * ALTURA && !(Math.abs(mov) === 1 && Math.floor(n / LARGURA) !== Math.floor(cursor / LARGURA))) cursor = n;
        hover = -1; anunciar();
      } else if ((e.key === 'Enter' || e.key === ' ') && cursor >= 0) { e.preventDefault(); aoClicar(cursor); }
    });

    anisoMax = Math.min(8, renderer.capabilities.getMaxAnisotropy());
    pmrem = new THREE.PMREMGenerator(renderer);
    const aviso = document.createElement('div');
    aviso.className = 'carregando-mapa'; aviso.textContent = 'Carregando texturas…';
    cv.parentElement.appendChild(aviso);
    // se as texturas demorarem (conexão ou aparelho lento), a cidade abre mesmo assim com cores lisas
    Promise.race([carregarImagens(), new Promise(ok => setTimeout(ok, 8000))]).then(() => {
      texturasBase();
      montarTerreno();
      montarChuva();
      montarBarcosEPassaros();
      montarFolhas();
      pronto = true;
      // as miniaturas do menu ficam para quando o navegador estiver livre
      setTimeout(() => (window.requestIdleCallback || (f => setTimeout(f, 600)))(gerarMiniaturas, { timeout: 2500 }), 600);
      aviso.remove();
      atualizar();
      requestAnimationFrame(quadro);
    });
    return true;
  }
  function anunciar() {
    if (cursor < 0) return;
    const l = s.mapa[cursor], r = Math.floor(cursor / LARGURA) + 1, c = cursor % LARGURA + 1;
    const nome = !l ? 'terreno vazio' : PREDIOS[l.tipo] ? PREDIOS[l.tipo].nome : { agua: 'rio', rua: 'rua', ponte: 'ponte' }[l.tipo];
    document.getElementById('anuncio').textContent = `Linha ${r}, coluna ${c}: ${nome}${(s.pendentes || []).some(p => p.tile === cursor) ? ', cidadão esperando' : ''}`;
  }

  return {
    init, atualizar,
    ultimoFogo: () => ultimoFogo, festasNaCena: () => GRUPO_VIDA.chaveFesta, falasNaCena: () => (GRUPO_VIDA.falas ? GRUPO_VIDA.falas.children.length : 0),
    posTelaFala(k) { const sp = GRUPO_VIDA.falas && GRUPO_VIDA.falas.children[k]; if (!sp) return null; const v = sp.position.clone().project(camera), b = cv.getBoundingClientRect(); return { x: b.left + (v.x + 1) / 2 * b.width + 6, y: b.top + (1 - v.y) / 2 * b.height - 14 }; },
    extras: () => extras.filter(k => k.obj.visible).map(k => k.tipo),
    // todos os que andam pela cidade, com a escala em relação ao tamanho normal (para testar que ninguém pisca)
    // para os testes: avança o trânsito e os pedestres em passos de 50 ms, sem desenhar (como se o jogo rodasse liso)
    simular(segundos) {
      for (let q = 0; q < segundos * 20; q++) {
        relogioExtra += .05; const t = relogio(), sinal = acenderSemaforos(t);
        sincronizarCarros(); moverCarros(.05, sinal); moverCarrosLocais(.05, sinal);
        sincronizarPessoas(); moverPessoas(.05, t, luzesAgora); moverPedestresPonte(.05, t, luzesAgora); moverExtras(.05, t);
      }
    },
    atores: () => carros.map(k => ({ obj: k.obj, tipo: 'avenida', esc: k.obj.scale.x, saindo: !!k.saindo }))
      .concat(carrosLocais.map(c => ({ obj: c.obj, tipo: 'local', esc: c.obj.scale.x / (c.base || .85), estado: c.manobra ? 'manobra' : c.av ? 'avenida' : 'rua', tile: c.tile, manobra: c.manobra && { P: c.manobra.P.map(q => q.map(v => +v.toFixed(2))), u: +c.manobra.u.toFixed(2) }, vira: c.vira, ladoCurva: c.ladoCurva, ent: c.ent, sai: c.sai, s: c.s, pare: c.pare || 0, veiculo: c.tipo })))
      .concat(pessoas.map(k => ({ obj: k.obj, tipo: 'pessoa', esc: k.obj.scale.x / (k.base || 1) })))
      .concat(extras.map(k => ({ obj: k.obj, tipo: k.tipo, esc: k.obj.scale.x / (k.base || 1) })))
      .concat(pedestresPonte.map(k => ({ obj: k.obj, tipo: 'pessoaPonte', esc: k.obj.scale.x / (k.base || 1), naFaixa: !!k.naFaixa, linha: k.L.id, espera: k.espera || 0 }))),
    posBloco: () => (GRUPO_VIDA.festa && GRUPO_VIDA.festa.userData.bloco ? GRUPO_VIDA.festa.userData.bloco.position.clone() : null),
    miniatura: tipo => miniaturas[tipo],
    visao(k) { visaoAtiva = k; return desenharVisao(); },
    focar(i, perto, distancia) {
      if (!pronto || i < 0) return;
      sairDoPasseio();
      const alvo = new THREE.Vector3(posX(i % LARGURA), 0, posZ(Math.floor(i / LARGURA)));
      const dir = camera.position.clone().sub(controls.target);
      const dist = distancia || (perto ? 6.5 : Math.min(Math.max(dir.length(), 7), 11));
      const p1 = alvo.clone().add(dir.setLength(dist));
      if (reduzido) { controls.target.copy(alvo); camera.position.copy(p1); return; }
      voo = { ini: performance.now(), t0: controls.target.clone(), p0: camera.position.clone(), t1: alvo, p1 };
    },
    focarVizinho(lado) { // olha da divisa para a cidade vizinha
      const c = CENTROS_VIZINHOS[lado]; if (!c || !pronto) return;
      sairDoPasseio();
      const u = new THREE.Vector3(c[0], 0, c[1]).normalize();
      const alvo = new THREE.Vector3(c[0] - u.x * 3, 0, c[1] - u.z * 3), p1 = new THREE.Vector3(c[0] - u.x * 19, 13, c[1] - u.z * 19);
      if (reduzido) { controls.target.copy(alvo); camera.position.copy(p1); return; }
      voo = { ini: performance.now(), t0: controls.target.clone(), p0: camera.position.clone(), t1: alvo, p1 };
    },
    focarPonto(x, z, distancia = 8) { // ponto do mundo (para mostrar a cachoeira e outros arredores)
      if (!pronto) return;
      sairDoPasseio();
      const dir = camera.position.clone().sub(controls.target).setLength(distancia);
      controls.target.set(x, 0, z); camera.position.copy(controls.target).add(dir); voo = null;
    },
    graficos(alternar) {
      if (!composer) return false;
      if (alternar) { graficosAltos = !graficosAltos; escolhaDoUsuario = true; try { localStorage.setItem('cidade-legal-graficos', graficosAltos ? 'altos' : 'leves'); } catch (e) { /* ignora */ } }
      return graficosAltos;
    },
    passeio(tipo) { // tipo: 'pessoa' | 'carro' entra ou troca o alvo; false sai; sem nada alterna
      if (!pronto) return false;
      if (tipo === false || (tipo === undefined && passeioRua)) { sairDoPasseio(); return false; }
      return entrarNoPasseio(tipo || 'pessoa');
    },
    pedestres: () => pessoas.map(k => { const r = k.obj.rotation.y; return { x: k.obj.position.x, z: k.obj.position.z, fx: Math.sin(r), fz: Math.cos(r) }; }),
    // trânsito no cruzamento central: quem anda nas calçadas (e se está esperando) e onde estão os carros
    orientacaoPonte: i => orientacaoPonte(i),
    formaPonte: i => formaPonte(i),
    transito: () => ({ cx: posX(COLUNA_RUA), cz: posZ(LINHA_RUA), pessoas: pedestresAndando().map(k => ({ x: k.obj.position.x, z: k.obj.position.z, h: k.horizontal, p: k.p, espera: !!k.espera })),
      carros: carros.concat(carrosLocais.filter(c => c.av).map(c => c.av)).map(k => ({ x: k.obj.position.x, z: k.obj.position.z, h: k.horizontal })) }),
    // todos os veículos visíveis (avenidas e ruas locais), com direção e comprimento, para conferir que não se encostam
    // para os testes: coloca uma fila de carros na avenida, a partir da distância p0 (eixo 'h' ou 'v')
    filaNaAvenida(eixo, p0, n, sentido, lat, gap) {
      const tr = trajetoAvenida(eixo), alvo = tr.tileS[[...curvasDaAvenida()].find(i => tr.tileS[i] !== undefined)];
      const lista = carros.filter(k => k.horizontal === (eixo === 'h') && !k.volta && !k.parado && !k.saindo && k.tipo === 'carro').slice(0, n);
      carros.filter(k => k.horizontal === (eixo === 'h') && !lista.includes(k)).forEach((k, m) => { k.p = .3 + m * .8; if (k.p > alvo - 4) k.p += 8; k.volta = null; k.parado = 0; }); // os outros vão para a estrada, longe da cidade
      carros.forEach(k => { k.fila = lista.includes(k); });
      lista.forEach((k, m) => { k.sentido = sentido; k.p = (p0 ?? alvo + sentido * .45) - sentido * m * gap; k.lat = lat; k.faixa = lat > .2 ? 1 : 0; k.v = m ? 1.5 : .001; posicionarCarro(k, sentido * lat); }); // o da frente parado logo depois da curva: a fila se forma nela
      const [x, z] = pontoNoTrajeto(tr, alvo);
      return { curva: alvo, n: lista.length, x, z };
    },
    bocaNaCurva: i => !!bocasCurva[i],
    // para os testes: põe o primeiro carro das ruas locais no fim do lote i, saindo pelo lado 'sai' (lado: lado da avenida a seguir na curva)
    carroLocalNoPare(i, ent, sai, lado) {
      const c = carrosLocais.find(o => !o.manobra && !o.av && !MICRO.includes(o.tipo) && o.tipo !== 'moto'); if (!c) return false;
      c.tile = i; c.ent = ent; c.sai = sai; c.tr = trajetoLocal(i, ent, sai, c.pista); c.s = c.tr.len - RECUO_PARE; c.vira = null; c.ladoCurva = lado ?? null; c.pare = 0;
      c.obj.visible = true; delete c.surgindo; delete c.sumindo; delete c.sair; c.obj.scale.setScalar(c.base || .85); c.teste = true; carrosLocais.forEach(o => { if (o !== c) o.teste = false; });
      return true;
    },
    carroDeTeste() { const c = carrosLocais.find(o => o.teste); if (!c) return null; const k = c.av; return { x: c.obj.position.x, z: c.obj.position.z, manobra: !!c.manobra, av: !!k, lat: k && k.lat, p: k && k.p, sentido: k && k.sentido, tile: c.tile }; },
    veiculos: () => carros.map(k => ({ k, local: false })).concat(carrosLocais.map(c => ({ k: c.av || c, local: !c.av, c })))
      .filter(({ k }) => k.obj && k.obj.visible && (!k.obj.userData || true))
      .map(({ k, local, c }) => { const r = k.obj.rotation.y; return { x: k.obj.position.x, z: k.obj.position.z, fx: Math.cos(r), fz: -Math.sin(r), comp: local ? .3 : k.comp || .34, tipo: k.tipo, local, manobra: !!(c && c.manobra), tile: c ? c.tile : -3, h: k.horizontal, sentido: k.sentido, lat: k.lat, p: k.p, fila: !!k.fila, plano: !!k.plano, dono: !!k.dono, parado: k.parado > 0, saindo: !!k.saindo }; }),
    viajar(origem, destino) { return iniciarViagem(origem, destino); },
    emViagem: () => viagem && { origem: viagem.origem, destino: viagem.destino, feito: viagem.s / viagem.r.total },
    adiantarViagem: f => { if (viagem) viagem.s = Math.max(viagem.s, viagem.r.total * f); }, // pular parte da estrada
    emPasseio: () => passeioRua && { tipo: passeioRua.tipo, x: controls.target.x, y: controls.target.y, z: controls.target.z, dist: camera.position.distanceTo(controls.target) },
    girando: () => !!(controls && controls.autoRotate),
    voltaAerea() { if (passeioRua) sairDoPasseio(); controls.autoRotate = !controls.autoRotate; controls.autoRotateSpeed = .7; return controls.autoRotate; },
    hora: () => hora,
    emergencia: () => emergenciaAtiva(),
    alvoCamera: () => controls && { x: controls.target.x + LARGURA / 2 - .5, z: controls.target.z + ALTURA / 2 - .5, dist: camera.position.distanceTo(controls.target) },
    imagem() { desenhar(); return renderer.domElement.toDataURL('image/jpeg', .92); },
    foto(nome) {
      desenhar();
      const a = document.createElement('a');
      a.href = renderer.domElement.toDataURL('image/png'); a.download = nome || 'cidade.png';
      document.body.appendChild(a); a.click(); a.remove();
    },
    passarTempo() { if (!reduzido) lapso = { ini: performance.now(), de: hora }; },
    definirHora(h) { hora = h; lapso = null; },
    brotar(i) {
      const g = predios[i], l = s.mapa[i];
      const comObra = g && l && PREDIOS[l.tipo] && PREDIOS[l.tipo].cat !== 'enfeite' && !['ruaLocal', 'ponteLocal'].includes(l.tipo);
      if (comObra && !reduzido) {
        if (obras[i]) scene.remove(obras[i]);
        obras[i] = criarObra(); obras[i].position.copy(g.position); scene.add(obras[i]);
        brotando[i] = performance.now() + 1700; // o prédio sobe quando a obra termina
      } else brotando[i] = performance.now();
    },
    zoom(delta) {
      if (delta === 0) { sairDoPasseio(); camera.position.copy(VISTA.pos); controls.target.copy(VISTA.alvo); controls.update(); return; }
      const dir = camera.position.clone().sub(controls.target);
      const d = Math.max(controls.minDistance, Math.min(controls.maxDistance, dir.length() * (delta > 0 ? .72 : 1.38)));
      camera.position.copy(controls.target).add(dir.setLength(d));
    },
    alternarPlacas() {
      mostrarPlacas = !mostrarPlacas;
      try { localStorage.setItem('cidade-legal-placas', mostrarPlacas ? 'todas' : 'inteligentes'); } catch (e) { /* ignora */ }
      atualizar(); return mostrarPlacas;
    },
    placas: () => mostrarPlacas,
    loteNoPonto: (x, y) => loteNoPonto(x, y),
    posTela(i, noChao) {
      const b = cv.getBoundingClientRect(), g = predios[i];
      const p = new THREE.Vector3(posX(i % LARGURA), noChao ? 0 : g ? (g.userData.altura || 1) : .3, posZ(Math.floor(i / LARGURA))).project(camera);
      return { x: b.left + (p.x + 1) / 2 * b.width, y: b.top + (1 - p.y) / 2 * b.height };
    },
  };
})();
