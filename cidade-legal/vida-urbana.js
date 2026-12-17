/* ══════════════════════════════════════════════════════════════════════════
   Vida urbana: festas que aparecem na cidade, falas dos moradores, jornal do
   mês, turismo e bairros com identidade. A cena 3D lê estas funções para
   desenhar; aqui ficam as regras do jogo e os textos de Direito.
   ══════════════════════════════════════════════════════════════════════════ */

/* ── Festas visíveis ──────────────────────────────────────────────────────── */
// Eventos do mês que viram cenário (o sorteio de cada mês fica em s.eventosMes)
const FESTAS_VISIVEIS = ['carnaval', 'junina', 'natal', 'anoNovo'];
const diaDaSemana = () => (s && s.dias || 0) % 7;   // 0 = domingo
const NOMES_DIA = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];
// A feira livre monta aos domingos quando a cidade já tem moradores e algum comércio
const temFeira = () => !!s && diaDaSemana() === 0 && (s.pop || 0) >= 20 && s.mapa.some(t => t && VAREJO.includes(t.tipo));
function festasAtivas() {
  if (!s) return [];
  const f = (s.eventosMes || []).filter(e => FESTAS_VISIVEIS.includes(e));
  if (temFeira()) f.push('feira');
  return f;
}
// Primeira feira: explica a regra
function avisarFeira() {
  if (!temFeira() || s.viuFeira) return;
  s.viuFeira = true;
  registrar(`🧺 <b>Domingo é dia de feira livre!</b> As barracas ocupam a rua com licença da prefeitura. <i>⚖️ ${EVENTOS.feira.dica}</i>`);
  toast('🧺 Domingo de feira livre na cidade!', true);
}

/* ── Falas dos moradores (balões no mapa) ─────────────────────────────────── */
const SERVICO_PREDIO = { educacao: 'escola', saude: 'saude', seguranca: 'delegacia', lazer: 'parque', justica: 'defensoria', agua: 'estacaoAgua', esgoto: 'esgoto', energia: 'usina' };
const FALAS_SERVICO = {
  educacao: ['🏫', 'Meus filhos não têm escola perto de casa!', 'A educação é direito de todos e dever do Estado e da família (CF, art. 205). O ensino fundamental é obrigatório e gratuito (CF, art. 208, I).'],
  saude: ['🏥', 'Ficamos horas esperando: falta posto de saúde aqui!', 'A saúde é direito de todos e dever do Estado, com acesso universal e igualitário (CF, art. 196).'],
  seguranca: ['🚓', 'À noite a gente tem medo de sair: cadê a polícia?', 'Segurança pública é dever do Estado e responsabilidade de todos (CF, art. 144). O município pode criar guarda municipal (art. 144, §8º).'],
  lazer: ['🌳', 'As crianças não têm onde brincar!', 'O lazer é direito social (CF, art. 6º), e o poder público deve incentivá-lo como forma de promoção social (CF, art. 217, §3º).'],
  justica: ['⚖️', 'Não tenho dinheiro para pagar advogado. E agora?', 'O Estado presta assistência jurídica integral e gratuita a quem comprovar insuficiência de recursos (CF, art. 5º, LXXIV).'],
  agua: ['💧', 'Falta água na torneira de novo!', 'O saneamento básico inclui o abastecimento de água potável, e o serviço deve ser universal (Lei 11.445/2007, arts. 2º e 3º).'],
  esgoto: ['🚽', 'O esgoto corre a céu aberto na nossa rua!', 'Coleta e tratamento de esgoto fazem parte do saneamento básico, com meta de 90% da população atendida até 2033 (Lei 11.445/2007, art. 11-B).'],
  energia: ['⚡', 'A luz cai toda hora aqui no bairro!', 'Energia elétrica é serviço público essencial; quem presta deve oferecer serviço adequado, contínuo e seguro (Lei 8.987/1995, art. 6º).'],
};
// quando há prédio ao alcance, mas ele já está cheio (as vagas ficaram com quem mora mais perto), a fala é outra
const FALAS_LOTADO = {
  educacao: ['A escola aqui perto está lotada: não tem vaga para o meu filho!', 'Criança e adolescente têm direito a escola pública e gratuita perto de casa (ECA, art. 53, V). Não oferecer o ensino obrigatório, ou oferecê-lo de forma irregular, gera responsabilidade da autoridade (CF, art. 208, §2º).'],
  saude: ['O posto aqui perto vive lotado: não consigo consulta!', 'A saúde é direito de todos e dever do Estado, com acesso universal e igualitário (CF, art. 196). O atendimento deve ser integral (CF, art. 198, II).'],
  seguranca: ['A delegacia daqui não dá conta do bairro todo!', 'Segurança pública é dever do Estado e responsabilidade de todos (CF, art. 144). O município pode criar guarda municipal (art. 144, §8º).'],
  lazer: ['O parque aqui perto vive cheio: não cabe mais ninguém!', 'O lazer é direito social (CF, art. 6º), e o poder público deve incentivá-lo como forma de promoção social (CF, art. 217, §3º).'],
};
// prédio do serviço que alcança o lote mas está cheio (o mais perto), ou −1 se nenhum alcança
function predioLotadoPerto(x, i) {
  const perto = x.fontes.filter(f => folgaAte(f, i) >= 0).sort((a, b) => a.dist[i] - b.dist[i]);
  return perto.length ? perto[0].i : -1;
}
const residenciais = () => s.mapa.map((t, i) => (t && RESIDENCIAIS.includes(t.tipo) ? i : -1)).filter(i => i >= 0);
// Escolhe lotes de um jeito que muda devagar (a cada 6 horas do relógio), para os balões não pularem
function sortearLotes(lista, qtd, semente) {
  const r = lista.slice(); let x = semente * 9301 + 49297;
  for (let k = r.length - 1; k > 0; k--) { x = (x * 9301 + 49297) % 233280; const j = Math.floor(x / 233280 * (k + 1)); [r[k], r[j]] = [r[j], r[k]]; }
  return r.slice(0, qtd);
}
function falasDosMoradores() {
  if (!s || !s.mapa) return [];
  const c = calcular(), casas = residenciais().filter(funciona), falas = [], usados = new Set();
  const semente = (s.dias || 0) * 4 + Math.floor((Mapa.hora ? Mapa.hora() : 9) / 6) + s.mes * 31;
  const pendentes = new Set((s.pendentes || []).map(p => p.tile));
  const LEI_ACESSO = 'Toda construção precisa de acesso por via ligada à cidade: as vias de circulação fazem parte da infraestrutura básica, junto com água, esgoto e energia (Lei 6.766/1979, art. 2º, §5º), e as vias do loteamento devem se articular com as vias vizinhas (art. 4º, IV).';
  const por = (lista, qtd, f) => sortearLotes(lista.filter(i => !usados.has(i) && !pendentes.has(i)), qtd, semente + falas.length).forEach(i => { usados.add(i); falas.push({ tile: i, ...(typeof f === 'function' ? f(i) : f) }); });
  if (typeof falasNegocios === 'function') falasNegocios(por); // pedidos dos moradores e praças largadas (negocios.js)
  // 0) prédio sem acesso por rua: não funciona até chegar uma rua
  if (c.semAcesso && c.semAcesso.length)
    por(c.semAcesso, 1, { tipo: 'acesso', emoji: '🚧', texto: 'Não tem rua até aqui: ninguém consegue chegar, e nem água nem luz!', lei: LEI_ACESSO, solucao: 'ruaLocal' });
  // 1) serviços faltando: os balões saem das moradias que estão de fato sem atendimento (longe do prédio ou sem vaga nele)
  // (no máximo 4 balões de serviço, os que mais faltam primeiro, para sobrar espaço para trabalho, ônibus e impostos)
  c.faltas.slice().sort((a, b) => (c.descoberto[b] || 0) - (c.descoberto[a] || 0)).forEach(k => {
    if (falas.length >= 4) return;
    const [emoji, texto, lei] = FALAS_SERVICO[k];
    const sem = c.cobertura ? c.cobertura[k].lotes.filter(x => x.falta >= 1).map(x => x.i) : [];
    por(sem.length ? sem : casas, Math.min(2, Math.ceil((c.descoberto[k] || 0) / 40)), i => {
      const lotado = FALAS_LOTADO[k] && c.cobertura ? predioLotadoPerto(c.cobertura[k], i) : -1;
      if (lotado < 0) return { tipo: 'servico', servico: k, emoji, texto, lei, solucao: SERVICO_PREDIO[k] };
      return { tipo: 'servico', servico: k, emoji, texto: FALAS_LOTADO[k][0], lei: FALAS_LOTADO[k][1], solucao: SERVICO_PREDIO[k], lotado };
    });
  });
  // 1b) trabalho: desemprego nas casas; vaga sobrando na empresa que não acha gente
  const e = c.emprego;
  if (e && c.pop >= 40 && e.taxa > .1)
    por(casas, 1, { tipo: 'emprego', emoji: '💼', texto: 'Estou procurando emprego e não acho vaga aqui na cidade!', lei: 'O trabalho é direito social (CF, art. 6º), e a busca do pleno emprego é princípio da ordem econômica (CF, art. 170, VIII).', solucao: nivelAtual() >= 1 ? 'fabrica' : 'mercado' });
  if (e && e.fator < 1)
    por(s.mapa.map((t, i) => (t && precisaMaoDeObra(t.tipo) ? i : -1)).filter(i => i >= 0), 1,
      { tipo: 'maoDeObra', emoji: '📋', texto: 'Tenho vaga aberta e não encontro quem trabalhe aqui!', lei: 'A cidade cumpre sua função social quando une moradia e trabalho (CF, art. 182; Estatuto da Cidade, art. 2º, I). Mais moradias trazem trabalhadores.', solucao: 'casa' });
  if (typeof falasGestao === 'function') falasGestao(c, por, casas); // lixão e casas que alagam na margem do rio
  if (typeof falasZoneamento === 'function') falasZoneamento(por); // vizinho incômodo: fábrica, curral, aterro, esgoto
  // 2) ônibus
  if ((s.pop || 0) >= 60 && !conta(s, 'pontoOnibus') && !conta(s, 'terminal'))
    por(casas, 1, { tipo: 'onibus', emoji: '🚌', texto: 'Não passa ônibus aqui, gasto tudo com transporte!', lei: 'O transporte é direito social (CF, art. 6º, incluído pela EC 90/2015), e o transporte coletivo local é serviço público essencial do município (CF, art. 30, V).', solucao: 'pontoOnibus' });
  // 3) imposto pesado
  if (humorImpostos() < 0) por(casas, 1, { tipo: 'imposto', emoji: '💸', texto: 'O IPTU deste ano ficou pesado demais!', lei: 'Nenhum tributo pode ter efeito de confisco (CF, art. 150, IV). Imposto alto também faz a arrecadação cair (curva de Laffer).', acao: 'orcamento' });
  // 4) comércio sem clientes
  if (c.demanda < .8) por(s.mapa.map((t, i) => (t && VAREJO.includes(t.tipo) ? i : -1)).filter(i => i >= 0), 1,
    { tipo: 'comercio', emoji: '🛒', texto: 'A loja está vazia: faltam moradores no bairro!', lei: 'A ordem econômica se funda na livre iniciativa e na valorização do trabalho (CF, art. 170). Mais casas trazem mais clientes.', solucao: 'casa' });
  // 5) dívida
  if (s.dinheiro < 0) por(casas, 1, { tipo: 'divida', emoji: '😟', texto: 'Ouvi dizer que a prefeitura está devendo...', lei: 'A Lei de Responsabilidade Fiscal exige equilíbrio entre receitas e despesas (LC 101/2000, art. 1º, §1º).', acao: 'orcamento' });
  // 6) elogios, quando a cidade vai bem
  const lazer = conta(s, 'parque') + conta(s, 'praca') + conta(s, 'lagoa');
  if (c.fel >= 70 && falas.length < 4) por(casas, 1, { tipo: 'elogio', emoji: '😊', texto: 'Adoro morar aqui: a cidade está cada vez melhor!', lei: 'A política urbana deve garantir o pleno desenvolvimento das funções sociais da cidade e o bem-estar dos habitantes (CF, art. 182).' });
  if (lazer && c.fel >= 55 && falas.length < 5) por(casas, 1, { tipo: 'elogio', emoji: '🌳', texto: 'Domingo vamos todos para a praça!', lei: 'Praças e parques são bens públicos de uso comum do povo (Código Civil, art. 99, I).' });
  if (s.turismo && s.turismo.turistas >= 20 && falas.length < 5)
    por(s.mapa.map((t, i) => (t && ['mercado', 'shopping', 'museu', 'teatro'].includes(t.tipo) ? i : -1)).filter(i => i >= 0), 1,
      { tipo: 'elogio', emoji: '📸', texto: 'Hoje veio muito turista comprar aqui!', lei: 'O turista também é consumidor: tem direito à informação clara de preços e serviços (CDC, art. 6º, III).' });
  return falas.slice(0, 6);
}
function abrirFala(f) {
  if (!f) return;
  som('clique');
  const b = bairroDe(f.tile), p = f.solucao && PREDIOS[f.solucao];
  const bloqueado = p && p.nivel > nivelAtual(), semLicenca = p && p.aula && !s.licencas[f.solucao];
  const lotado = (() => { // fala de prédio cheio: quanto ele atende e a que distância está
    const l = f.lotado >= 0 && s.mapa[f.lotado]; if (!l || !PREDIOS[l.tipo]) return null;
    const x = calcular().cobertura[f.servico], fonte = x && x.fontes.find(o => o.i === f.lotado); if (!fonte) return null;
    const cap = Math.round(capacidadeServico(f.servico) * multNivel(l) * (typeof fatorQuadro === 'function' ? fatorQuadro() : 1));
    return { p: PREDIOS[l.tipo], dist: fonte.dist[f.tile], cap, atende: Math.round(cap - fonte.sobra) };
  })();
  const botao = f.acao === 'orcamento' ? '<button class="btn primario" id="m-fala-acao">📊 Abrir o Orçamento</button>'
    : f.acao === 'gestao' ? '<button class="btn primario" id="m-fala-acao">🗺️ Ver o Plano Diretor (Gestão)</button>'
    : f.acao === 'abrir' ? '<button class="btn primario" id="m-fala-acao">🔍 Ver a praça</button>'
    : p ? (bloqueado ? `<p class="nota">🔒 ${p.icone} ${p.nome} libera no título <b>${NIVEIS[p.nivel].titulo}</b>.</p>`
      : `<button class="btn primario" id="m-fala-acao">${semLicenca ? '📝 Tirar a licença de' : '🏗️ Construir'} ${p.icone} ${p.nome}</button>`) : '';
  abrirModal(`<div class="cab-modal" style="--cor:#3A80F0"><span class="icone-grande">${f.emoji}</span>
      <div><small>Morador(a) de ${b.icone} ${esc(b.nome)}</small><h2>Voz do bairro</h2></div></div>
    <blockquote class="fala">“${esc(f.texto)}”</blockquote>
    ${lotado ? `<p class="nota">${lotado.p.icone} <b>${esc(lotado.p.nome)}</b> fica a ${lotado.dist} quadra(s) daqui, mas já atende ${lotado.atende} pessoas: são todas as vagas que tem (${lotado.cap}). As vagas ficam com quem mora mais perto. Para atender aqui: <b>amplie</b> o prédio (+50% de vagas por nível) ou <b>construa outro</b> perto daqui.</p>` : ''}
    <p class="nota">⚖️ ${f.lei}</p>
    <div class="botoes">${lotado ? `<button class="btn" id="m-fala-lotado">🔍 Ver ${lotado.p.icone} ${esc(lotado.p.nome)}</button>` : ''}${botao}<button class="btn" id="m-fechar">Fechar</button></div>`, cx => {
    cx.querySelector('#m-fechar').onclick = fecharModal;
    const vl = cx.querySelector('#m-fala-lotado');
    if (vl) vl.onclick = () => { fecharModal(); if (Mapa.focar) Mapa.focar(f.lotado, true); setTimeout(() => abrirPredio(f.lotado), 250); };
    const a = cx.querySelector('#m-fala-acao');
    if (a) a.onclick = () => {
      fecharModal();
      if (f.acao === 'orcamento') return abrirOrcamento();
      if (f.acao === 'gestao') return abrirGestao();
      if (f.acao === 'abrir') { if (Mapa.focar) Mapa.focar(f.alvo, true); return setTimeout(() => abrirPredio(f.alvo), 250); }
      if (semLicenca) return abrirAula(f.solucao, true);
      s.selecionado = f.solucao; render();
      toast(`🏗️ Escolha um terreno vazio para ${p.icone} ${p.nome}.`);
    };
  });
}

/* ── Painel "Necessidades da cidade" ─────────────────────────────────────── */
// Junta num lugar só: cobertura de cada serviço (por alcance e vagas), trabalho, comércio, transporte e moradia
const corNecessidade = pct => pct >= .95 ? '#2ECC71' : pct >= .7 ? '#F2B705' : '#E74C3C';
const barraNecessidade = pct => `<div class="barra-nec"><i style="width:${Math.round(Math.max(0, Math.min(1, pct)) * 100)}%;background:${corNecessidade(pct)}"></i></div>`;
function diagnosticoServico(x) {
  // quem está sem atendimento: longe de qualquer prédio, ou perto de prédio já lotado
  let longe = 0, lotado = 0;
  x.lotes.forEach(l => {
    if (l.falta < .5) return;
    const perto = x.fontes.some(f => folgaAte(f, l.i) >= 0); // alcance por terra: o rio só se cruza pela ponte
    if (perto) lotado += l.falta; else longe += l.falta;
  });
  return { longe: Math.round(longe), lotado: Math.round(lotado) };
}
function construirSolucao(tipo, servico, lote) {
  const p = PREDIOS[tipo]; if (!p) return;
  fecharModal();
  if (p.nivel > nivelAtual()) return toast(`🔒 ${p.icone} ${p.nome} libera no título ${NIVEIS[p.nivel].titulo}.`);
  if (servico && typeof escolherVisao === 'function') escolherVisao(servico);
  if (lote >= 0 && Mapa.focar) Mapa.focar(lote, false, 9);
  if (p.aula && !s.licencas[tipo]) return abrirAula(tipo, true);
  s.selecionado = tipo; render();
  toast(tipo === 'ruaLocal' ? `🏗️ Ligue o prédio isolado a uma rua da cidade com ${p.icone} ${p.nome} (e ponte, se houver rio no caminho).`
    : `🏗️ Escolha um terreno vazio perto das casas em vermelho para ${p.icone} ${p.nome}.`);
}
function abrirNecessidades() {
  som('clique');
  const c = calcular(), cob = c.cobertura, e = c.emprego, piores = {};
  // o que mais falta aparece primeiro
  const ordem = Object.keys(SERVICOS).sort((a, b) => cob[b].sem - cob[a].sem);
  const linhas = ordem.map(k => {
    const x = cob[k], pct = x.total >= 1 ? x.atendidos / x.total : 1, sol = PREDIOS[SERVICO_PREDIO[k]];
    const pior = x.lotes.filter(l => l.falta >= 1).sort((a, b) => b.falta - a.falta)[0];
    piores[k] = pior ? pior.i : -1;
    const alcance = x.raio === Infinity ? (['agua', 'esgoto', 'energia'].includes(k) ? 'chega pela rede a toda a cidade' : 'atende a cidade toda (comarca)')
      : `alcance de ${x.raio} quadras andando por terra (o rio só pela ponte; mais a cada nível)`;
    const d = diagnosticoServico(x);
    const situacao = x.total < 1 ? 'Ainda não há moradores.'
      : !x.unidades ? `<b>Nenhum prédio</b>: ${fmt(Math.round(x.sem))} pessoas sem atendimento.`
      : x.sem < 1 ? 'Todos atendidos. 👏'
      : [d.longe ? `<b>${fmt(d.longe)}</b> moram longe de qualquer prédio` : '', d.lotado ? `<b>${fmt(d.lotado)}</b> estão perto, mas o prédio lotou (amplie ou construa outro)` : ''].filter(Boolean).join('; ') + '.';
    return `<li>
      <div class="nec-topo"><span>${SERVICOS[k]}</span><span>${x.total >= 1 ? `${fmt(Math.round(x.atendidos))} de ${fmt(Math.round(x.total))} (${Math.round(pct * 100)}%)` : '—'}</span></div>
      ${barraNecessidade(pct)}
      <small>${x.unidades} prédio(s) · ${alcance} · ${capacidadeServico(k)} pessoas por unidade</small>
      <small>${situacao}</small>
      ${x.sem >= 1 ? `<small class="lei">⚖️ ${FALAS_SERVICO[k][2]}</small>
      <div class="nec-acoes"><button class="chip" data-ver="${k}">👁️ Ver no mapa</button>${sol ? `<button class="chip" data-construir="${SERVICO_PREDIO[k]}" data-servico="${k}">🏗️ ${sol.icone} ${sol.nome}</button>` : ''}</div>` : ''}
    </li>`;
  }).join('');
  // trabalho
  const pctTrab = e.trabalhadores ? Math.min(1, e.vagas / e.trabalhadores) : 1;
  const solTrab = nivelAtual() >= 1 ? 'fabrica' : 'mercado';
  const trabalho = `<li>
      <div class="nec-topo"><span>💼 Trabalho</span><span>${fmt(e.vagas)} vagas · ${fmt(e.trabalhadores)} trabalhadores</span></div>
      ${barraNecessidade(e.fator < 1 ? e.fator : pctTrab)}
      <small>Cerca de 4 em cada 10 moradores trabalham; comércio, empresas, campo e serviços públicos abrem vagas.</small>
      <small>${e.desempregados && e.taxa > .1 ? `<b>${fmt(e.desempregados)}</b> moradores sem emprego (${Math.round(e.taxa * 100)}%): construa comércio ou empresas.`
        : e.fator < 1 ? `<b>${fmt(e.abertas)}</b> vagas sem trabalhador: as empresas produzem ${Math.round((1 - e.fator) * 100)}% menos. Construa moradias.`
        : 'Trabalho e moradia equilibrados. 👏'}</small>
      ${e.taxa > .1 || e.fator < 1 ? `<small class="lei">⚖️ ${e.fator < 1 ? 'A cidade cumpre sua função social quando une moradia e trabalho (CF, art. 182; Estatuto da Cidade, art. 2º, I).' : 'O trabalho é direito social (CF, art. 6º), e a busca do pleno emprego é princípio da ordem econômica (CF, art. 170, VIII).'}</small>
      <div class="nec-acoes"><button class="chip" data-construir="${e.fator < 1 ? 'casa' : solTrab}">🏗️ ${PREDIOS[e.fator < 1 ? 'casa' : solTrab].icone} ${PREDIOS[e.fator < 1 ? 'casa' : solTrab].nome}</button></div>` : ''}
    </li>`;
  const comercio = `<li>
      <div class="nec-topo"><span>🛒 Clientes do comércio</span><span>${Math.round(c.demanda * 100)}%</span></div>
      ${barraNecessidade(c.demanda)}
      <small>${c.demanda < .95 ? 'Há lojas demais para poucos moradores: cada loja fatura menos. Construa moradias antes de abrir mais comércio.' : 'O comércio tem clientes para todos. 👏'}</small>
    </li>`;
  const onibus = conta(s, 'pontoOnibus') + conta(s, 'terminal') + conta(s, 'pontoAcessivel');
  const transporte = `<li>
      <div class="nec-topo"><span>🚌 Transporte coletivo</span><span>${onibus} ponto(s)</span></div>
      ${barraNecessidade(c.pop < 60 || onibus ? 1 : 0)}
      <small>${c.pop < 60 ? 'Com mais de 60 moradores a cidade vai precisar de ônibus.' : onibus ? 'A cidade tem transporte coletivo. 👏' : 'Os moradores pedem ônibus (CF, art. 6º e art. 30, V).'}</small>
      ${c.pop >= 60 && !onibus ? `<div class="nec-acoes"><button class="chip" data-construir="pontoOnibus">🏗️ ${PREDIOS.pontoOnibus.icone} ${PREDIOS.pontoOnibus.nome}</button></div>` : ''}
    </li>`;
  const isolados = c.semAcesso || [];
  const acesso = isolados.length ? `<li>
      <div class="nec-topo"><span>🚧 Acesso por rua</span><span>${isolados.length} prédio(s) isolado(s)</span></div>
      ${barraNecessidade(0)}
      <small>${isolados.map(i => `${PREDIOS[s.mapa[i].tipo].icone} ${PREDIOS[s.mapa[i].tipo].nome}`).slice(0, 4).join(', ')}${isolados.length > 4 ? '…' : ''}: longe de qualquer rua ligada à cidade (ou do outro lado do rio, sem ponte). Ninguém mora ou trabalha neles, e não chegam água, esgoto, energia nem serviços — mas a manutenção continua sendo paga.</small>
      <small class="lei">⚖️ ${'Toda construção precisa de acesso por via ligada à cidade: as vias de circulação fazem parte da infraestrutura básica, junto com água, esgoto e energia (Lei 6.766/1979, art. 2º, §5º), e as vias do loteamento devem se articular com as vias vizinhas (art. 4º, IV).'}</small>
      <div class="nec-acoes"><button class="chip" data-ver-lote="${isolados[0]}">👁️ Ver no mapa</button><button class="chip" data-construir="ruaLocal" data-lote="${isolados[0]}">🏗️ ${PREDIOS.ruaLocal.icone} ${PREDIOS.ruaLocal.nome}</button></div>
    </li>` : '';
  const moradia = `<li>
      <div class="nec-topo"><span>🏠 Moradias ocupadas</span><span>${Math.round(c.ocup * 100)}%</span></div>
      ${barraNecessidade(c.ocup)}
      <small>População real: ${fmt(c.pop)} moradores. Quanto mais felizes, mais casas ficam ocupadas.</small>
    </li>`;
  abrirModal(`<div class="cab-modal" style="--cor:#3A80F0"><span class="icone-grande">📋</span>
      <div><small>${esc(s.nome)} · ${nomeMes(s.mes)}</small><h2>Necessidades da cidade</h2></div></div>
    <p class="nota">${(() => { const n = ordem.filter(k => cob[k].sem >= 1).length + (isolados.length ? 1 : 0) + (e.taxa > .1 && c.pop >= 40 ? 1 : 0) + (e.fator < 1 ? 1 : 0);
      return n ? `<b>${n} necessidade(s) em aberto.</b> ` : '<b>Nenhuma necessidade em aberto. 👏</b> '; })()}Cada prédio de serviço atende as moradias dentro do seu alcance, até a sua capacidade. Quem fica de fora reclama — e a felicidade cai.</p>
    <ul class="nec-lista">${acesso}${linhas}${typeof blocosNecessidadesGestao === 'function' ? blocosNecessidadesGestao(c) : ''}${typeof blocosNecessidadesNegocios === 'function' ? blocosNecessidadesNegocios(c) : ''}${trabalho}${comercio}${transporte}${moradia}</ul>
    <div class="botoes"><button class="btn" id="m-fechar">Fechar</button></div>`, cx => {
    cx.querySelector('#m-fechar').onclick = fecharModal;
    cx.querySelectorAll('[data-ver]').forEach(b => b.onclick = () => {
      const k = b.dataset.ver; fecharModal();
      if (typeof escolherVisao === 'function') escolherVisao(k);
      if (piores[k] >= 0 && Mapa.focar) Mapa.focar(piores[k], false, 9);
    });
    cx.querySelectorAll('[data-construir]').forEach(b => b.onclick = () => {
      const k = b.dataset.servico; construirSolucao(b.dataset.construir, k, k ? piores[k] : b.dataset.lote ? +b.dataset.lote : -1);
    });
    cx.querySelectorAll('[data-ver-lote]').forEach(b => b.onclick = () => { fecharModal(); if (Mapa.focar) Mapa.focar(+b.dataset.verLote, false, 9); });
  });
}

/* ── Turismo ──────────────────────────────────────────────────────────────── */
// Pontos de atração de cada prédio; a felicidade e as festas multiplicam
const ATRACAO = { museu: 4, teatro: 4, cultura: 3, estadio: 5, shopping: 3, parque: 1.5, lagoa: 1.5, praca: .8, portal: 3, rodoviaria: 2, aeroporto: 5,
  templo: 1.5, biblioteca: 1, pistaAtletismo: 1, quadraFutsal: .5, quadraBasquete: .5, porto: 1 };
const FESTA_TURISMO = { carnaval: 1.6, junina: 1.3, anoNovo: 1.3, natal: 1.2 };
function calcularTurismo(fel, pop) {
  let atr = 0;
  s.mapa.forEach(t => { if (t && ATRACAO[t.tipo]) atr += ATRACAO[t.tipo] * (1 + ((t.nivel || 1) - 1) * .3) * (t.tombado ? 1.5 : 1); }); // patrimônio tombado atrai mais
  if (!atr || pop < 15) return { atracao: 0, turistas: 0, receita: 0, festa: 1 };
  const festa = (s.eventosMes || []).reduce((m, e) => m * (FESTA_TURISMO[e] || 1), 1);
  const seguro = conta(s, 'delegacia') + conta(s, 'bombeiros') ? 1 : .7; // sem segurança, o turista não volta
  const turistas = Math.round(atr * 6 * Math.max(.3, fel / 70) * festa * seguro);
  return { atracao: Math.round(atr * 10) / 10, turistas, receita: Math.round(turistas * .9), festa };
}

/* ── Bairros com identidade ───────────────────────────────────────────────── */
// Um bairro fica "completo" com moradias e os quatro serviços básicos dentro dele
const BASICOS_BAIRRO = [['educacao', '🏫'], ['saude', '🏥'], ['seguranca', '🚓'], ['lazer', '🌳']];
function progressoBairro(b) {
  const tem = {}; let moradias = 0;
  for (let r = b.r0; r <= b.r1; r++) for (let c = b.c0; c <= b.c1; c++) {
    const t = s.mapa[r * LARGURA + c];
    if (!t || !PREDIOS[t.tipo]) continue;
    if (RESIDENCIAIS.includes(t.tipo)) moradias++;
    if (PREDIOS[t.tipo].servico) tem[PREDIOS[t.tipo].servico] = true;
  }
  const itens = BASICOS_BAIRRO.map(([k, ic]) => ({ k, ic, ok: !!tem[k] })).concat([{ k: 'moradia', ic: '🏠', ok: moradias >= 4, txt: `${Math.min(4, moradias)}/4` }]);
  return { itens, completo: itens.every(x => x.ok) };
}
function verificarBairrosCompletos() {
  if (!s || !s.bairros) return;
  s.bairrosCompletos = s.bairrosCompletos || {};
  BAIRROS.forEach(b => {
    if (!s.bairros[b.id] || s.bairrosCompletos[b.id] || !progressoBairro(b).completo) return;
    s.bairrosCompletos[b.id] = s.mes;
    s.reputacao = Math.min(30, s.reputacao + 2);
    ganharXp(40);
    registrar(`⭐ <b>${b.icone} ${b.nome} está completo!</b> O bairro tem moradias, escola, saúde, segurança e lazer. O pórtico com o nome do bairro foi inaugurado. <i>⚖️ É da competência do município promover o adequado ordenamento territorial (CF, art. 30, VIII).</i>`);
    setTimeout(() => { toast(`⭐ ${b.nome} está completo!`, true); confete(90); som('nivel'); }, 400);
  });
}
function htmlProgressoBairro(b) {
  if (!s.bairros[b.id]) return '';
  if (s.bairrosCompletos && s.bairrosCompletos[b.id]) return '<small class="selo ok">⭐ Bairro completo</small>';
  return `<small class="progresso-bairro" title="Para completar: moradias, escola, saúde, segurança e lazer dentro do bairro">${progressoBairro(b).itens.map(x => `<span class="${x.ok ? 'ok' : ''}">${x.ic}${x.txt ? ' ' + x.txt : ''}</span>`).join('')}</small>`;
}

/* ── Jornal da cidade ─────────────────────────────────────────────────────── */
const VOCE_SABIA = [
  'O prefeito é eleito para um mandato de 4 anos e pode ser reeleito uma única vez seguida (CF, arts. 29, I, e 14, §5º).',
  'O número de vereadores depende da população: de 9, em cidades de até 15 mil habitantes, até 55 (CF, art. 29, IV).',
  'O município aplica pelo menos 25% da receita de impostos em educação (CF, art. 212) e 15% em saúde (LC 141/2012, art. 7º).',
  'A Lei Orgânica é a "constituição" do município, votada em dois turnos e aprovada por 2/3 da Câmara (CF, art. 29).',
  'Qualquer cidadão pode pedir informações públicas à prefeitura sem dizer por quê (Lei de Acesso à Informação, Lei 12.527/2011, art. 10, §3º).',
  'O IPTU pode ser progressivo para quem deixa terreno vazio e sem uso no centro da cidade (CF, art. 182, §4º, II).',
  'As contas do município ficam 60 dias por ano à disposição de qualquer contribuinte, que pode questioná-las (CF, art. 31, §3º).',
  'Feira livre, comércio ambulante e horário das lojas são assuntos de interesse local: quem regula é o município (CF, art. 30, I; Súmula Vinculante 38).',
  'Obras e compras da prefeitura dependem de licitação, salvo exceções da lei (CF, art. 37, XXI; Lei 14.133/2021).',
  'A publicidade da prefeitura deve ser educativa e informativa: é proibido usar nomes ou imagens que promovam o prefeito (CF, art. 37, §1º).',
  'Cidades com mais de 20 mil habitantes precisam de Plano Diretor (CF, art. 182, §1º).',
  'O orçamento participativo e as audiências públicas são formas de gestão democrática da cidade (Estatuto da Cidade, arts. 43 e 44).',
];
// Foto compacta do começo do mês (fica no jogo salvo, por isso só listas curtas)
function fotoDoMes() { return { mes: s.mes, pop: s.pop || 0, leis: Object.keys(s.leis || {}) }; }
function anotarObraDoMes(i) { s.obrasMes = (s.obrasMes || []).concat(i).slice(-40); }
// Chamado no fim do mês, antes de virar: compara com a foto do começo do mês
function montarJornal(c, saldo) {
  const antes = s.fotoMes || fotoDoMes(), manchetes = [];
  // obras inauguradas
  const novas = [...new Set(s.obrasMes || [])].filter(i => { const t = s.mapa[i]; return t && PREDIOS[t.tipo] && PREDIOS[t.tipo].cat !== 'enfeite' && !['ruaLocal', 'arvore', 'canteiro'].includes(t.tipo); });
  const peso = i => (PREDIOS[s.mapa[i].tipo].servico ? 3 : 0) + (PREDIOS[s.mapa[i].tipo].custo || 0) / 200;
  novas.sort((a, b) => peso(b) - peso(a));
  if (novas.length) {
    const p = PREDIOS[s.mapa[novas[0]].tipo], b = bairroDe(novas[0]);
    manchetes.push({ t: `Prefeitura inaugura ${p.nome} em ${b.nome}`, sub: novas.length > 1 ? `Mais ${novas.length - 1} obra(s) entregue(s) neste mês.` : 'Moradores comemoram a nova obra.', ic: p.icone });
  }
  if (s.noticias && s.noticias.length) { manchetes.push(...s.noticias.slice(-2)); s.noticias = []; } // lojas, praças, pedidos e surpresas (negocios.js)
  (s.eventosMes || []).forEach(e => { const ev = EVENTOS[e]; if (ev) manchetes.push({ t: ev.titulo.replace(/^\S+\s/, ''), sub: ev.texto, ic: ev.titulo.split(' ')[0] }); });
  Object.keys(s.leis || {}).forEach(id => { if (!antes.leis.includes(id)) { const pl = PROJETOS_LEI.find(x => x.id === id); if (pl) manchetes.push({ t: `${{ sancionada: 'Prefeito sanciona', vetada: 'Prefeito veta', derrubada: 'STF derruba' }[s.leis[id]] || 'Arquivado'}: ${pl.titulo}`, sub: 'A decisão foi publicada no Diário Oficial.', ic: '📜' }); } });
  if (c.faltas.length) { const k = c.faltas[0]; manchetes.push({ t: `Moradores reclamam: falta ${SERVICOS[k].replace(/^\S+\s/, '')}`, sub: `${fmt(c.descoberto[k])} pessoas sem atendimento.`, ic: SERVICOS[k].split(' ')[0] }); }
  if (c.turismo && c.turismo.turistas) manchetes.push({ t: `${fmt(c.turismo.turistas)} turistas visitam a cidade`, sub: `Hotéis, bares e passeios geram 💰 ${fmt(c.turismo.receita)} de ISS.`, ic: '📸' });
  const dPop = c.pop - antes.pop;
  if (dPop) manchetes.push({ t: dPop > 0 ? `Cidade ganha ${fmt(dPop)} novos moradores` : `${fmt(-dPop)} moradores deixam a cidade`, sub: `Agora são ${fmt(c.pop)} habitantes.`, ic: dPop > 0 ? '👶' : '🧳' });
  manchetes.push(saldo >= 0 ? { t: `Contas no azul: o mês fecha com 💰 ${fmt(saldo)} de saldo`, sub: 'Receita maior que as despesas, como pede a LRF.', ic: '📈' }
    : { t: `Prefeitura fecha o mês no vermelho (💰 ${fmt(saldo)})`, sub: 'Especialistas lembram a Lei de Responsabilidade Fiscal.', ic: '📉' });
  const cobertura = Math.round((Object.keys(SERVICOS).length - c.faltas.length) / Object.keys(SERVICOS).length * 100);
  return { mes: s.mes, manchetes: manchetes.slice(0, 4), pop: c.pop, fel: c.fel, saldo, cobertura,
    turistas: c.turismo ? c.turismo.turistas : 0, sabia: VOCE_SABIA[(s.mes * 7 + (s.dias || 0)) % VOCE_SABIA.length], lido: false };
}
function abrirJornal() {
  const j = s.jornal;
  som('clique');
  if (!j) { toast('📰 O primeiro jornal sai no fim deste mês: clique em Próximo mês.'); return; }
  j.lido = true; render();
  const [m1, ...outras] = j.manchetes;
  abrirModal(`<div class="jornal">
      <header><small>Edição de ${nomeMes(j.mes)} · Ano ${anoDe(j.mes)} · distribuição gratuita</small><h1>Jornal de ${esc(s.nome)}</h1></header>
      <article class="principal"><span class="foto">${m1.ic}</span><div><h2>${esc(m1.t)}</h2><p>${esc(m1.sub)}</p></div></article>
      <div class="colunas">${outras.map(m => `<article><h3>${m.ic} ${esc(m.t)}</h3><p>${esc(m.sub)}</p></article>`).join('')}</div>
      <div class="numeros">
        <div><small>Habitantes</small><b>${fmt(j.pop)}</b></div>
        <div><small>Aprovação</small><b>${j.fel}%</b></div>
        <div><small>Serviços em dia</small><b>${j.cobertura}%</b></div>
        <div><small>Turistas</small><b>${fmt(j.turistas)}</b></div>
      </div>
      <aside class="sabia"><b>⚖️ Você sabia?</b> ${j.sabia}</aside>
    </div>
    <div class="botoes"><button class="btn primario" id="m-fechar">Fechar o jornal</button></div>`, cx => { cx.querySelector('#m-fechar').onclick = fecharModal; });
}
function aoFecharMes(c, saldo) {
  s.jornal = montarJornal(c, saldo);
  setTimeout(() => toast(`📰 Saiu o Jornal de ${s.nome}: clique no 📰 para ler`), 1600);
}
function aoAbrirMes() { s.fotoMes = fotoDoMes(); s.obrasMes = []; }
