/* Cidade Legal — trânsito nas ruas locais e duplicação de ruas
   Cada prédio gera viagens (moradores e quem trabalha nele) que seguem pelas ruas locais, pelo caminho mais
   curto, até a avenida. A carga de cada trecho é comparada com a capacidade dele: rua simples, rua duplicada
   (duas faixas por sentido) e rua com vagas na pista (o carro estacionado ocupa uma faixa).
   O transporte coletivo e a bicicleta tiram carros da rua; duplicar resolve na hora, mas atrai mais carros
   (demanda induzida), e a Política Nacional de Mobilidade Urbana manda priorizar o coletivo e o não motorizado. */

const CAP_RUA = 80, CAP_DUPLA = 190, CUSTO_DUPLICAR = 70, INDUZIDA = 1.12;
const LEI_PNMU = 'Lei 12.587/2012 (Política Nacional de Mobilidade Urbana), art. 6º, II: prioridade dos modos não motorizados sobre os motorizados e do transporte público coletivo sobre o individual motorizado.';
const LEI_EIV = 'Estatuto da Cidade (Lei 10.257/2001), arts. 36 e 37, V: o Estudo de Impacto de Vizinhança analisa a geração de tráfego e a demanda por transporte público.';
let TRANSITO = null; // atualizado a cada calcular() (não vai para o salvamento)

const ehRuaLocalT = i => s.mapa[i] && ['ruaLocal', 'ponteLocal'].includes(s.mapa[i].tipo);
const podeDuplicar = i => !!(s.mapa[i] && ['ruaLocal', 'ponteLocal'].includes(s.mapa[i].tipo) && !s.mapa[i].dupla);
// alargar a ponte é obra maior (sobre o rio, na APP): custa mais que alargar a rua
const CUSTO_DUPLICAR_PONTE = 160;
const ehPonteT = i => !!(s.mapa[i] && s.mapa[i].tipo === 'ponteLocal');
const custoDuplicar = l => (l && l.tipo === 'ponteLocal' ? CUSTO_DUPLICAR_PONTE : CUSTO_DUPLICAR);
const LEI_APP_OBRA = 'Lei 12.651/2012 (Código Florestal), art. 3º, VIII, "b", e art. 8º: obra do sistema viário é de utilidade pública e pode intervir na margem do rio (APP), com autorização do órgão ambiental.';
// transporte coletivo, bicicleta e patinete tiram parte das viagens de carro (até 35%)
function parteNoColetivo() {
  const ciclo = s.mapa.reduce((a, l) => a + (l && (l.acess || []).includes('ciclovia') ? 1 : 0), 0);
  return Math.min(.35, conta(s, 'terminal') * .06 + conta(s, 'estacaoTrem') * .08 + (conta(s, 'pontoOnibus') + conta(s, 'pontoAcessivel')) * .02
    + conta(s, 'micromobilidade') * .03 + ciclo * .005);
}
function capacidadeRua(i) {
  const l = s.mapa[i];
  let cap = l.dupla ? CAP_DUPLA : CAP_RUA;
  if (typeof VAGAS !== 'undefined' && VAGAS.includes(l.via)) cap *= .85;   // carro parado na pista
  if (l.via === 'lombada') cap *= .9;
  if (l.tipo === 'ponteLocal') cap *= .9;
  return cap;
}
// viagens que cada prédio gera na hora do rush: quem mora e quem trabalha nele
function viagensDoLote(i) {
  const t = s.mapa[i], p = t && PREDIOS[t.tipo];
  if (!p || !exigeAcesso(t.tipo) || !funciona(i)) return 0;
  return p.efeito.pop * multNivel(t) + vagasDoLote(t) * .7;
}
function calcularTransito() {
  const N = LARGURA * ALTURA, av = lotesAvenida(), carga = new Array(N).fill(0), pai = new Array(N).fill(-1), dist = new Array(N).fill(Infinity), fila = [];
  // caminho mais curto de cada trecho de rua local até a avenida
  av.forEach(i => { dist[i] = 0; fila.push(i); });
  for (let q = 0; q < fila.length; q++) {
    const i = fila[q];
    vizinhos4(i).forEach(j => { if (dist[j] === Infinity && ehRuaLocalT(j) && ligaRua(i, j)) { dist[j] = dist[i] + 1; pai[j] = i; fila.push(j); } });
  }
  const coletivo = parteNoColetivo();
  let viagens = 0;
  s.mapa.forEach((t, i) => {
    const v = viagensDoLote(i) * (1 - coletivo);
    if (!v) return;
    viagens += v;
    // sai pela rua mais próxima do prédio (até 2 quadras), a que leva mais rápido à avenida
    let origem = -1, melhor = Infinity;
    const r0 = Math.floor(i / LARGURA), c0 = i % LARGURA;
    for (let dr = -2; dr <= 2; dr++) for (let dc = -2; dc <= 2; dc++) {
      const r = r0 + dr, c = c0 + dc, d = Math.abs(dr) + Math.abs(dc);
      if (!d || d > 2 || r < 0 || r >= ALTURA || c < 0 || c >= LARGURA) continue;
      const j = r * LARGURA + c;
      if (dist[j] === Infinity) continue;
      const custo = d * 3 + dist[j];
      if (custo < melhor) { melhor = custo; origem = j; }
    }
    for (let j = origem; j >= 0 && !av.has(j); j = pai[j]) carga[j] += v;
  });
  const trechos = [];
  let penal = 0, congestionados = 0, lentos = 0, pior = null;
  s.mapa.forEach((l, i) => {
    if (!ehRuaLocalT(i) || dist[i] === Infinity) return;
    const c = carga[i] * (l.dupla ? INDUZIDA : 1), cap = capacidadeRua(i), razao = c / cap;
    const nivel = razao < .7 ? 'livre' : razao < 1 ? 'moderado' : razao < 1.4 ? 'lento' : 'parado';
    if (nivel === 'lento') lentos++;
    if (nivel === 'parado') congestionados++;
    penal += Math.max(0, razao - 1) * .6;
    const tr = { i, carga: Math.round(c), cap: Math.round(cap), razao, nivel, dupla: !!l.dupla };
    trechos[i] = tr;
    if (!pior || razao > pior.razao) pior = tr;
  });
  return { trechos, penal: Math.min(4, penal), congestionados, lentos, pior, coletivo, viagens: Math.round(viagens) };
}
const transitoDe = i => (TRANSITO && TRANSITO.trechos[i]) || null;
const NOME_NIVEL = { livre: '🟢 livre', moderado: '🟡 moderado', lento: '🟠 lento', parado: '🔴 congestionado' };
// velocidade dos carros no trecho (a animação 3D usa): congestionado anda a passo de tartaruga
function fluxoNoTrecho(i) {
  const t = transitoDe(i);
  if (!t || t.razao <= .8) return 1;
  return Math.max(.35, 1 - (t.razao - .8) * .7);
}

/* ── Painel do trecho de rua: carga, capacidade e o botão de duplicar ── */
function extraTransito(i) {
  const l = s.mapa[i];
  if (!l || !ehRuaLocalT(i)) return '';
  const t = transitoDe(i);
  const linha = t ? `<p class="nota ${t.razao >= 1 ? 'aviso' : ''}">🚗 <b>Trânsito no rush:</b> ${NOME_NIVEL[t.nivel]}, ${fmt(t.carga)} viagens para capacidade de ${fmt(t.cap)}${l.dupla ? ' (rua duplicada)' : ''}.
      ${t.razao >= 1 && !l.dupla ? ` Dá para <b>duplicar</b> ${ehPonteT(i) ? 'a ponte' : 'a rua'}, mas ônibus, ciclofaixa e patinete também tiram carros dela.` : ''}</p>`
    : '<p class="nota">🚗 Este trecho ainda não está ligado à avenida: nenhum carro passa por ele.</p>';
  const custo = custoDuplicar(l), nome = ehPonteT(i) ? 'a ponte' : 'a rua';
  const botao = l.dupla ? `<div class="botoes"><button class="btn" id="m-desduplicar">↩️ Voltar ${nome} a uma faixa por sentido (+${fmt(Math.floor(custo / 2))})</button></div>`
    : `<div class="botoes"><button class="btn" id="m-duplicar" ${s.dinheiro < custo ? 'disabled' : ''}>↔️ Duplicar ${nome} (💰 ${fmt(custo)})</button></div>`;
  return linha + botao;
}
function aoAbrirTransito(i, cx) {
  const d = cx.querySelector('#m-duplicar');
  if (d) d.onclick = () => confirmarDuplicacao(i);
  const v = cx.querySelector('#m-desduplicar');
  if (v) v.onclick = () => { desduplicar(i); fecharModal(); };
}
function confirmarDuplicacao(i) {
  const t = transitoDe(i), ponte = ehPonteT(i), custo = custoDuplicar(s.mapa[i]);
  abrirModal(`<div class="cab-modal" style="--cor:#4E5663"><span class="icone-grande">↔️</span>
      <div><small>Mobilidade urbana</small><h2>Duplicar ${ponte ? 'esta ponte' : 'este trecho'}?</h2></div></div>
    <p>${ponte ? 'A ponte é alargada e passa a ter' : 'A rua passa a ter'} <b>duas faixas em cada sentido</b>, ${ponte ? 'separadas por uma mureta' : 'com canteiro central'}: a capacidade sobe de ${CAP_RUA} para ${CAP_DUPLA} viagens no rush${t ? ` (hoje: ${fmt(t.carga)})` : ''}.</p>
    ${ponte ? `<p class="nota">🌊 <b>Obra sobre o rio:</b> mexe na margem, que é Área de Preservação Permanente. <i>${LEI_APP_OBRA}</i> Por isso custa mais que alargar uma rua.</p>` : ''}
    <p class="nota">🚦 <b>Demanda induzida:</b> ${ponte ? 'ponte' : 'rua'} mais larga atrai mais carros (no jogo, +${Math.round((INDUZIDA - 1) * 100)}% no trecho). Só alargar ruas costuma adiar o congestionamento, não acabar com ele.</p>
    <p class="nota">⚖️ A lei manda priorizar o transporte coletivo e a bicicleta: <i>${LEI_PNMU}</i> Cidades com mais de 20 mil habitantes precisam de Plano de Mobilidade Urbana (art. 24, §1º).</p>
    <p class="nota">🏗️ Obras e empreendimentos que geram muito tráfego passam pelo <b>EIV</b>. <i>${LEI_EIV}</i></p>
    <div class="botoes"><button class="btn" id="m-nao">Cancelar</button><button class="btn primario" id="m-sim">↔️ Duplicar (💰 ${fmt(custo)})</button></div>`, cx => {
    cx.querySelector('#m-nao').onclick = () => (dispositivos(s.mapa[i]).length ? abrirVia(i) : abrirPredio(i));
    cx.querySelector('#m-sim').onclick = () => { if (duplicar(i)) fecharModal(); };
  });
}
function duplicar(i) {
  if (!podeDuplicar(i)) return false;
  const custo = custoDuplicar(s.mapa[i]), ponte = ehPonteT(i);
  if (s.dinheiro < custo) { toast(faltaCaixa(custo)); return false; }
  const antes = copia(s.mapa[i]);
  s.dinheiro -= custo;
  s.mapa[i].dupla = true;
  s.duplicadas = (s.duplicadas || 0) + 1;
  anotar(i, antes, -custo, ponte ? '↔️ duplicação da ponte' : '↔️ duplicação da rua');
  if (s.duplicadas === 1) registrar(`↔️ Primeira ${ponte ? 'ponte' : 'rua'} duplicada. Lembre: ônibus e ciclofaixa também desafogam o trânsito (Lei 12.587/2012, art. 6º, II).`);
  som('construir'); render();
  flutuar(i, `−${custo} 💰`, 'neg');
  return true;
}
function desduplicar(i) {
  const l = s.mapa[i];
  if (!l || !l.dupla) return;
  const antes = copia(l), volta = Math.floor(custoDuplicar(l) / 2);
  delete l.dupla; s.dinheiro += volta;
  anotar(i, antes, volta, l.tipo === 'ponteLocal' ? '↩️ ponte volta a uma faixa por sentido' : '↩️ rua volta a uma faixa por sentido');
  render();
}

/* ── Painel de necessidades e falas dos moradores ── */
function blocoTransito() {
  const T = TRANSITO;
  if (!T || !T.pior) return '';
  const problema = T.congestionados + T.lentos, pct = Math.round(T.coletivo * 100), bons = T.trechos.filter(x => x && x.razao < 1).length, total = T.trechos.filter(Boolean).length;
  return `<li>
      <div class="nec-topo"><span>🚗 Trânsito nas ruas (rush)</span><span>${problema ? `${T.congestionados} parado(s), ${T.lentos} lento(s)` : 'fluindo'}</span></div>
      ${barraNecessidade(total ? bons / total : 1)}
      <small>${problema ? `O pior trecho tem ${fmt(T.pior.carga)} viagens para capacidade de ${fmt(T.pior.cap)}. Duplique a rua (clique nela), abra outro caminho até a avenida ou tire carros da rua com 🚍 ônibus e 🚲 ciclofaixa.` : 'As ruas dão conta do movimento no rush.'}
        ${pct ? ` Ônibus, trem, bicicleta e patinete já tiram ${pct}% das viagens de carro.` : ''}</small>
      ${problema ? `<small class="lei">⚖️ ${LEI_PNMU}</small>
      <div class="nec-acoes"><button class="chip" data-ver="transito">🚗 Ver o trânsito</button><button class="chip" data-ver-lote="${T.pior.i}">👁️ Pior trecho</button><button class="chip" data-construir="pontoOnibus">🏗️ ${PREDIOS.pontoOnibus.icone} ${PREDIOS.pontoOnibus.nome}</button></div>` : ''}
    </li>`;
}
if (typeof blocosNecessidadesGestao === 'function') {
  const original = blocosNecessidadesGestao;
  blocosNecessidadesGestao = c => original(c) + blocoTransito();
}
if (typeof falasGestao === 'function') {
  const original = falasGestao;
  falasGestao = (c, por, casas) => {
    original(c, por, casas);
    const T = TRANSITO;
    if (!T || !T.congestionados) return;
    // quem mora perto do trecho parado reclama
    const parados = T.trechos.filter(x => x && x.nivel === 'parado').map(x => x.i);
    const perto = casas.filter(i => parados.some(j => Math.abs(j % LARGURA - i % LARGURA) + Math.abs(Math.floor(j / LARGURA) - Math.floor(i / LARGURA)) <= 2));
    por(perto.length ? perto : casas, 1, { tipo: 'transito', emoji: '🚗', texto: 'Levo meia hora só para sair da minha rua no rush!', lei: LEI_PNMU, solucao: 'pontoOnibus' });
  };
}
