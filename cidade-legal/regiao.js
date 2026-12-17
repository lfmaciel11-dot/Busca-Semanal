/* ══════════════════════════════════════════════════════════════════════════
   CIDADE LEGAL — Região: municípios vizinhos e parcerias
   A cidade não vive sozinha: divide rio, estradas, lixo e hospital com os vizinhos.
   Consórcios públicos (Lei 11.107/2005), convênios, termo de colaboração com OSC
   (Lei 13.019/2014), comitê de bacia (Lei 9.433/1997) e região metropolitana
   (CF, art. 25, §3º; Estatuto da Metrópole, Lei 13.089/2015).
══════════════════════════════════════════════════════════════════════════ */

// Os vizinhos ficam além das bordas do mapa, onde as avenidas saem da cidade
const VIZINHOS = [
  { id: 'serraAlta', nome: 'Serra Alta', lado: 'norte', icone: '⛰️', habitantes: '18 mil', perfil: 'Cidade serrana, rio acima: a água que chega aqui passa primeiro por lá.', cor: '#8D6E63', predios: 12, alto: 1.2 },
  { id: 'portoNovo', nome: 'Porto Novo', lado: 'leste', icone: '🏙️', habitantes: '420 mil', perfil: 'Polo regional, com porto, universidade e muitas empresas. Disputa investimentos com a sua cidade.', cor: '#78909C', predios: 26, alto: 3.4 },
  { id: 'ribeirao', nome: 'Ribeirão do Sul', lado: 'sul', icone: '🎣', habitantes: '35 mil', perfil: 'Cidade ribeirinha, rio abaixo: recebe a água que sai da sua cidade.', cor: '#4FC3F7', predios: 14, alto: 1.5 },
  { id: 'campoBelo', nome: 'Campo Belo', lado: 'oeste', icone: '🌾', habitantes: '9 mil', perfil: 'Município agrícola, de sítios e cooperativas.', cor: '#AED581', predios: 9, alto: .9 },
];
const vizinho = id => VIZINHOS.find(v => v.id === id);

const temCobertura = (k, minimo) => {
  const cob = ULTIMO_CALCULO && ULTIMO_CALCULO.cobertura && ULTIMO_CALCULO.cobertura[k];
  return !!cob && cob.total > 0 && cob.atendidos / cob.total >= minimo;
};

// Parcerias: cada uma tem requisitos, custo de adesão, custo mensal, efeito e a lei que a permite.
// Para assinar, o prefeito responde uma pergunta sobre essa lei.
const PARCERIAS = {
  consorcioSaude: {
    nome: 'Consórcio Intermunicipal de Saúde', icone: '🏥', com: ['serraAlta', 'ribeirao', 'campoBelo'], adesao: 500, mensal: 25,
    efeito: 'Hospital regional: atende mais 60 moradores em 🏥 saúde.', reforco: { saude: 60 },
    requisitos: [['🏥 Um posto de saúde na cidade', () => temAlgum('saude', 'upa')]],
    lei: 'Municípios podem se unir num consórcio público para prestar serviços juntos, como um hospital regional. O consórcio é criado por contrato, ratificado por lei em cada município (Lei 11.107/2005, arts. 1º e 5º). No SUS, os municípios podem formar consórcios para desenvolver juntos as ações de saúde (Lei 8.080/1990, art. 10).',
    pergunta: { q: 'Qual lei permite que municípios criem um consórcio público para dividir um hospital?', ops: ['A Lei 11.107/2005, dos consórcios públicos', 'O Código de Defesa do Consumidor', 'Não é permitido: cada cidade deve ter o seu hospital'], c: 0 },
  },
  consorcioResiduos: {
    nome: 'Consórcio de Resíduos Sólidos', icone: '♻️', com: ['portoNovo', 'campoBelo'], adesao: 700, mensal: 30,
    efeito: 'Aterro sanitário regional: recebe até 400 de lixo por mês da cidade.', aterro: 400,
    requisitos: [['👥 80 habitantes no jogo', () => (s.pop || 0) >= 80]],
    lei: 'Um aterro regional divide o custo entre as cidades. A Política Nacional de Resíduos Sólidos dá prioridade, nos recursos da União, aos municípios que se consorciam para cuidar do lixo (Lei 12.305/2010, arts. 18, §1º, I, e 45). O consórcio segue a Lei 11.107/2005.',
    pergunta: { q: 'Por que vale a pena entrar num consórcio de resíduos?', ops: ['Porque assim a cidade pode manter um lixão', 'Porque o custo do aterro é dividido e a lei dá prioridade aos consórcios nos recursos da União', 'Porque o lixo deixa de ser responsabilidade do município'], c: 1 },
  },
  comiteBacia: {
    nome: 'Comitê da Bacia do Rio', icone: '🌊', com: ['serraAlta', 'ribeirao'], adesao: 200, mensal: 10,
    efeito: 'Cobrança pelo uso da água volta em obras na bacia (+💰 25 por mês) e o rio mais cuidado alegra a cidade.', receita: 25, felicidade: 2,
    requisitos: [['🚽 Estação de esgoto na cidade', () => temAlgum('esgoto')], ['🚽 Esgoto tratado para 60% dos moradores', () => temCobertura('esgoto', .6)]],
    lei: 'A água é um bem de domínio público, e a bacia hidrográfica é a unidade de planejamento (Lei 9.433/1997, art. 1º, I e V). Os comitês de bacia reúnem União, Estados, municípios, usuários e sociedade civil (art. 39). O dinheiro da cobrança pelo uso da água é aplicado de preferência na própria bacia (art. 22).',
    pergunta: { q: 'Quem decide sobre o uso do rio que passa por várias cidades?', ops: ['Só a cidade que fica mais acima no rio', 'O comitê da bacia, com poder público, usuários e sociedade civil', 'O dono do terreno na margem'], c: 1 },
  },
  transporte: {
    nome: 'Linha intermunicipal de ônibus', icone: '🚍', com: ['portoNovo'], adesao: 300, mensal: 15,
    efeito: 'Gente de Porto Novo vem trabalhar e comprar na cidade (+💰 por morador) e quem mora aqui alcança mais empregos.', rendaPorMorador: .12, felicidade: 1,
    requisitos: [['🚍 Rodoviária', () => temAlgum('rodoviaria')]],
    lei: 'O ônibus dentro da cidade é serviço municipal (CF, art. 30, V). A linha entre duas cidades é do Estado, que a concede (CF, art. 25, §1º). Para integrar as linhas, Estado e municípios assinam um convênio de cooperação (CF, art. 241).',
    pergunta: { q: 'Quem organiza o ônibus que liga duas cidades do mesmo Estado?', ops: ['O Estado; o Município cuida do transporte dentro do seu território', 'A cidade maior das duas', 'A empresa de ônibus, sem regra nenhuma'], c: 0 },
  },
  osc: {
    nome: 'Termo de colaboração com OSC', icone: '🤲', com: [], adesao: 0, mensal: 20,
    efeito: 'Uma organização da sociedade civil abre creche comunitária e contraturno: atende mais 40 em 🏫 educação.', reforco: { educacao: 40 },
    requisitos: [['🤝 CRAS na cidade', () => temAlgum('cras')]],
    lei: 'A prefeitura pode fazer parcerias com organizações da sociedade civil (associações, fundações, entidades religiosas) por termo de colaboração ou de fomento (Lei 13.019/2014, art. 2º). A escolha da organização é feita por chamamento público, com regras claras (art. 24), e a OSC presta contas do dinheiro recebido (art. 63).',
    pergunta: { q: 'Como a prefeitura escolhe a organização da sociedade civil parceira?', ops: ['Escolhe a do amigo do prefeito', 'Por chamamento público, com regras e critérios iguais para todos', 'Por sorteio entre os vereadores'], c: 1 },
  },
  metropolitana: {
    nome: 'Região Metropolitana', icone: '🌐', com: ['serraAlta', 'portoNovo', 'ribeirao', 'campoBelo'], adesao: 0, mensal: 0,
    efeito: 'Planejamento integrado com os vizinhos: mais investimentos (+💰 por morador) e +2 de felicidade.', rendaPorMorador: .15, felicidade: 2,
    requisitos: [['🏙️ Cidade grande', () => typeof porteAtual === 'function' && porteAtual(ULTIMO_CALCULO || {}) >= PORTES.findIndex(p => p.id === 'grande')], ['🤝 Duas outras parcerias regionais', () => parceriasAtivas().filter(k => k !== 'metropolitana').length >= 2]],
    lei: 'Uma região metropolitana não nasce de contrato entre prefeitos: é criada pelo Estado, por lei complementar, para integrar o planejamento e as funções públicas de interesse comum (CF, art. 25, §3º). O Estatuto da Metrópole exige governança interfederativa e um plano de desenvolvimento urbano integrado (Lei 13.089/2015, arts. 7º-A e 10).',
    pergunta: { q: 'Quem cria uma região metropolitana?', ops: ['Os prefeitos, num acordo entre eles', 'O Estado, por lei complementar', 'O Presidente da República, por decreto'], c: 1 },
  },
};

const LEI_DIVISA = 'Os limites entre municípios só mudam por lei estadual, depois de estudo de viabilidade e de plebiscito com a população dos municípios envolvidos, dentro do período fixado por lei complementar federal (CF, art. 18, §4º). Como essa lei complementar federal ainda não foi editada, hoje essas mudanças estão travadas: para crescer, a cidade usa bem o próprio território e faz parcerias.';
const LEI_ISS = 'O ISS não pode ter alíquota abaixo de 2%, nem por desconto ou benefício disfarçado. A lei municipal que desrespeitar esse mínimo é nula (LC 116/2003, art. 8º-A, caput e §2º). A regra existe para acabar com a "guerra fiscal" entre cidades.';

function migrarRegiao() {
  s.regiao = s.regiao || {};
  s.regiao.parcerias = s.regiao.parcerias || {};
  s.regiao.tentativas = s.regiao.tentativas || {};
}
const parceriasAtivas = () => Object.keys((s && s.regiao && s.regiao.parcerias) || {}).filter(k => PARCERIAS[k]);
const parceriaAtiva = id => parceriasAtivas().includes(id);
const temParceriaRegional = () => parceriasAtivas().length > 0;

// Efeitos usados pelo motor do jogo (jogo.js e gestao.js)
const custoRegional = () => parceriasAtivas().reduce((t, k) => t + PARCERIAS[k].mensal, 0);
const reforcoRegional = k => parceriasAtivas().reduce((t, id) => t + ((PARCERIAS[id].reforco || {})[k] || 0), 0);
const capAterroRegional = () => parceriasAtivas().reduce((t, id) => t + (PARCERIAS[id].aterro || 0), 0);
const receitaRegional = pop => Math.round(parceriasAtivas().reduce((t, id) => t + (PARCERIAS[id].receita || 0) + pop * (PARCERIAS[id].rendaPorMorador || 0), 0));
// rio sujo: com mais de 40% do esgoto sem tratamento, a cidade vizinha rio abaixo reclama e a cidade fica triste
function rioPoluido(cob) {
  const e = cob && cob.esgoto;
  return !!e && e.total >= 100 && e.sem / e.total > .4;
}
const penalRegional = cob => (rioPoluido(cob) ? 2 : 0) - parceriasAtivas().reduce((t, id) => t + (PARCERIAS[id].felicidade || 0), 0);

function faltasParceria(id) {
  return PARCERIAS[id].requisitos.filter(([, ok]) => !ok()).map(([txt]) => txt);
}

// Fim do mês: o vizinho rio abaixo cobra; Porto Novo propõe guerra fiscal
function mesRegional(c) {
  migrarRegiao();
  const R = s.regiao;
  if (rioPoluido(c.cobertura)) {
    R.mesesPoluido = (R.mesesPoluido || 0) + 1;
    if (R.mesesPoluido % 3 === 1) {
      registrar(`🎣 <b>Ribeirão do Sul</b> reclama: o esgoto sem tratamento da cidade desce pelo rio e chega lá. Lançar esgoto que cause poluição é crime ambiental (Lei 9.605/1998, art. 54), e o esgotamento sanitário é dever do município (Lei 11.445/2007). Trate o esgoto para acabar com a queixa.`);
      toast('🎣 Ribeirão do Sul reclama do esgoto no rio', true);
    }
  } else R.mesesPoluido = 0;
  if (!R.iss && c.pop >= 120) {
    R.iss = 'proposta';
    registrar('🏙️ <b>Porto Novo</b> anunciou ISS de 1% para atrair empresas. Os empresários pedem que a sua cidade faça o mesmo. Decida no painel 🗺️ Região.');
    toast('🏙️ Porto Novo baixou o ISS. Veja o painel Região', true);
  }
}

/* ── Painel da Região ─────────────────────────────────────────────────────── */
function abrirRegiao() {
  migrarRegiao();
  som('clique');
  const R = s.regiao, ativas = parceriasAtivas();
  const vizinhos = VIZINHOS.map(v => `<li><div class="nec-topo"><span>${v.icone} <b>${v.nome}</b> · ao ${v.lado} · ${v.habitantes} habitantes</span></div>
      <small>${v.perfil}</small>
      <small>${Object.entries(PARCERIAS).filter(([k, p]) => p.com.includes(v.id) && ativas.includes(k)).map(([, p]) => `${p.icone} ${p.nome}`).join(' · ') || 'Nenhuma parceria ainda.'}</small>
      <div class="nec-acoes">${Mapa && Mapa.viajar && ondeEstou !== v.lado ? `<button class="chip primario" data-viajar="${v.lado}">🚗 Viajar até ${v.nome}</button>` : ondeEstou === v.lado ? '<small>📍 Você está aqui.</small>' : ''}<button class="chip" data-divisa="${v.id}">📏 Pedir terras de ${v.nome}</button>${Mapa && Mapa.focarVizinho ? `<button class="chip" data-ver-vizinho="${v.id}">📍 Ver no mapa</button>` : ''}</div></li>`).join('');
  const parcerias = Object.entries(PARCERIAS).map(([k, p]) => {
    const ativa = ativas.includes(k), faltas = ativa ? [] : faltasParceria(k), esperar = !ativa && R.tentativas[k] === s.mes;
    const com = p.com.length ? `com ${p.com.map(id => vizinho(id).nome).join(', ')}` : 'com uma organização da cidade';
    return `<li class="${ativa ? 'parceria-ativa' : ''}"><div class="nec-topo"><span>${p.icone} <b>${p.nome}</b></span><small>${ativa ? '✅ Ativa' : faltas.length ? '🔒' : ''}</small></div>
      <small>${com}. ${p.efeito}</small>
      <small>💰 Adesão ${fmt(p.adesao)} · ${fmt(p.mensal)} por mês</small>
      ${faltas.length ? `<small class="falta-req">📋 Falta: ${faltas.join(' · ')}</small>` : ''}
      <small class="lei">⚖️ ${p.lei}</small>
      <div class="nec-acoes">${ativa ? `<button class="chip" data-sair="${k}">🚪 Sair da parceria</button>`
        : esperar ? '<small>Tente de novo no mês que vem.</small>'
        : !faltas.length ? `<button class="chip primario" data-assinar="${k}" ${s.dinheiro < p.adesao ? 'disabled' : ''}>✍️ Assinar${p.adesao ? ` (💰 ${fmt(p.adesao)})` : ''}</button>` : ''}</div></li>`;
  }).join('');
  const iss = R.iss === 'proposta' ? `<li><div class="nec-topo"><span>🏙️ <b>Guerra fiscal</b>: Porto Novo baixou o ISS para 1%</span></div>
      <small>As empresas pedem que a cidade faça o mesmo para não perder investimentos. O que a prefeitura faz?</small>
      <div class="nec-acoes"><button class="chip" data-iss="baixar">📉 Baixar o ISS para 1%</button><button class="chip" data-iss="manter">🏗️ Manter 2% e atrair empresas com infraestrutura</button></div></li>`
    : R.iss ? `<li><div class="nec-topo"><span>🏙️ Guerra fiscal</span></div><small>${R.iss === 'manteve' ? '✅ A cidade manteve o ISS dentro da lei.' : '⚖️ A lei de 1% foi barrada: seria nula.'}</small><small class="lei">⚖️ ${LEI_ISS}</small></li>` : '';
  abrirModal(`<div class="cab-modal" style="--cor:#00897B"><span class="icone-grande">🗺️</span>
      <div><small>${esc(s.nome)} e seus vizinhos</small><h2>Região</h2></div></div>
    <p class="resumo">Rio, estradas, lixo e hospital não param na divisa. Com parcerias, a cidade faz junto o que sozinha custaria caro. ${ativas.length ? `Parcerias ativas: <b>${ativas.length}</b>, custando 💰 ${fmt(custoRegional())} por mês.` : 'Nenhuma parceria ativa ainda.'}</p>
    <h3>🤝 Parcerias</h3><ul class="nec-lista">${parcerias}</ul>
    ${iss ? `<h3>⚖️ Disputas</h3><ul class="nec-lista">${iss}</ul>` : ''}
    <h3>🏘️ Municípios vizinhos</h3>${ondeEstou !== 'casa' && Mapa && Mapa.viajar ? `<p><button class="chip primario" data-viajar="casa">🏠 Voltar para ${esc(s.nome)}</button></p>` : ''}<ul class="nec-lista">${vizinhos}</ul>
    <div class="botoes"><button class="btn" id="m-fechar">Fechar</button></div>`, cx => {
    cx.querySelector('#m-fechar').onclick = fecharModal;
    cx.querySelectorAll('[data-assinar]').forEach(b => b.onclick = () => perguntaParceria(b.dataset.assinar));
    cx.querySelectorAll('[data-sair]').forEach(b => b.onclick = () => sairParceria(b.dataset.sair));
    cx.querySelectorAll('[data-divisa]').forEach(b => b.onclick = () => pedirDivisa(b.dataset.divisa));
    cx.querySelectorAll('[data-iss]').forEach(b => b.onclick = () => decidirIss(b.dataset.iss));
    cx.querySelectorAll('[data-viajar]').forEach(b => b.onclick = () => viajarPara(b.dataset.viajar));
    cx.querySelectorAll('[data-ver-vizinho]').forEach(b => b.onclick = () => { fecharModal(); Mapa.focarVizinho(vizinho(b.dataset.verVizinho).lado); });
  });
}

function perguntaParceria(id) {
  const p = PARCERIAS[id], ordem = embaralhar(p.pergunta.ops.map((t, k) => ({ t, k })));
  som('clique');
  abrirModal(`<div class="cab-modal" style="--cor:#00897B"><span class="icone-grande">${p.icone}</span>
      <div><small>Antes de assinar</small><h2>${p.nome}</h2></div></div>
    <p class="resumo">${p.pergunta.q}</p>
    <div class="opcoes">${ordem.map((o, n) => `<button class="opcao" data-op="${o.k}"><span class="letra">${'ABC'[n]}</span><span>${esc(o.t)}</span></button>`).join('')}</div>
    <div class="botoes"><button class="btn" id="m-voltar">Voltar</button></div>`, cx => {
    cx.querySelector('#m-voltar').onclick = abrirRegiao;
    cx.querySelectorAll('[data-op]').forEach(b => b.onclick = () => {
      const certo = +b.dataset.op === p.pergunta.c;
      if (certo) assinarParceria(id);
      else {
        s.regiao.tentativas[id] = s.mes;
        som('erro');
        abrirModal(`<div class="cab-modal" style="--cor:#E53935"><span class="icone-grande">📜</span><div><small>Ainda não</small><h2>Resposta errada</h2></div></div>
          <p class="resumo">A resposta certa é: <b>${p.pergunta.ops[p.pergunta.c]}</b>.</p><p class="nota">⚖️ ${p.lei}</p>
          <p>Estude a lei e tente de novo no mês que vem.</p><div class="botoes"><button class="btn primario" id="m-ok">Entendi</button></div>`,
        c2 => { c2.querySelector('#m-ok').onclick = abrirRegiao; });
      }
    });
  });
}

function assinarParceria(id) {
  const p = PARCERIAS[id];
  if (s.dinheiro < p.adesao || faltasParceria(id).length) return abrirRegiao();
  s.dinheiro -= p.adesao;
  s.regiao.parcerias[id] = { desde: s.mes };
  ganharXp(25);
  registrar(`🤝 ${p.icone} <b>${p.nome}</b> assinado(a)${p.com.length ? ` com ${p.com.map(v => vizinho(v).nome).join(', ')}` : ''}. ${p.efeito}`);
  confete(70); som('nivel'); toast(`🤝 Nova parceria: ${p.nome}!`, true);
  if (typeof verificarMissoes === 'function') verificarMissoes();
  render(); abrirRegiao();
}

function sairParceria(id) {
  const p = PARCERIAS[id];
  delete s.regiao.parcerias[id];
  registrar(`🚪 A cidade saiu de ${p.icone} ${p.nome}. Quem sai de um consórcio continua responsável pelo que deve até a saída (Lei 11.107/2005, art. 11).`);
  render(); abrirRegiao();
}

function pedirDivisa(id) {
  const v = vizinho(id);
  som('clique');
  if (!s.regiao.divisaVista) { s.regiao.divisaVista = true; ganharXp(5); }
  abrirModal(`<div class="cab-modal" style="--cor:#6D4C41"><span class="icone-grande">📏</span><div><small>Divisa com ${v.nome}</small><h2>Dá para aumentar o território?</h2></div></div>
    <p class="resumo">A prefeitura não pode simplesmente avançar sobre as terras de ${v.nome}, nem comprar parte do município vizinho.</p>
    <p class="nota">⚖️ ${LEI_DIVISA}</p>
    <div class="botoes"><button class="btn primario" id="m-ok">Entendi</button></div>`, cx => { cx.querySelector('#m-ok').onclick = abrirRegiao; });
}

function decidirIss(escolha) {
  if (escolha === 'baixar') {
    s.regiao.iss = 'barrado';
    som('erro');
    registrar(`⚖️ A lei do ISS de 1% foi barrada: seria nula. ${LEI_ISS}`);
    abrirModal(`<div class="cab-modal" style="--cor:#E53935"><span class="icone-grande">⚖️</span><div><small>Guerra fiscal</small><h2>Não pode!</h2></div></div>
      <p class="resumo">A procuradoria do município avisou a tempo: a lei seria nula, e as empresas que pagassem 1% teriam que pagar a diferença depois.</p>
      <p class="nota">⚖️ ${LEI_ISS}</p><div class="botoes"><button class="btn primario" id="m-ok">Entendi</button></div>`, cx => { cx.querySelector('#m-ok').onclick = abrirRegiao; });
  } else {
    s.regiao.iss = 'manteve';
    ganharXp(15);
    registrar(`🏗️ A cidade manteve o ISS em 2% e aposta em boas ruas, escolas e no 🚚 Polo Logístico para atrair empresas. ${LEI_ISS}`);
    toast('✅ Decisão dentro da lei!', true); abrirRegiao();
  }
}

// Botão para o painel (usado na aba Bairros e no painel Gestão)
const htmlBotaoRegiao = () => `<button class="btn pequeno primario" data-abrir-regiao>🗺️ Região: vizinhos e parcerias${parceriasAtivas().length ? ` (${parceriasAtivas().length} ativa${parceriasAtivas().length > 1 ? 's' : ''})` : ''}</button>`;
document.addEventListener('click', e => { const b = e.target.closest && e.target.closest('[data-abrir-regiao]'); if (b) abrirRegiao(); });

/* ── Viagens entre as cidades ─────────────────────────────────────────────── */
// O prefeito pega a estrada: o carro sai do centro, segue pela avenida e pela rodovia, e a câmera vai atrás
let ondeEstou = 'casa';
const LEI_LOCOMOCAO = 'Ir de uma cidade a outra é livre: a Constituição garante a locomoção no território nacional em tempo de paz (CF, art. 5º, XV). Mas, ao cruzar a divisa, valem as leis do outro município: cada um é autônomo, com prefeito, Câmara e leis próprias (CF, arts. 18, 29 e 30).';
function viajarPara(destino) {
  if (!Mapa || !Mapa.viajar) return;
  if (Mapa.emViagem && Mapa.emViagem()) { toast('🚗 Já estamos na estrada!'); return; }
  fecharModal();
  if (!Mapa.viajar(ondeEstou, destino)) { toast('Não deu para pegar a estrada agora.'); return; }
  const v = VIZINHOS.find(x => x.lado === destino);
  som('clique');
  toast(destino === 'casa' ? `🚗 Voltando para ${s.nome}…` : `🚗 Pegando a estrada para ${v.nome}…`, true);
}
function abrirChegada(v) {
  migrarRegiao();
  const R = s.regiao, primeira = !(R.visitas || {})[v.id];
  R.visitas = R.visitas || {}; R.visitas[v.id] = true;
  if (primeira) ganharXp(5);
  const ativas = Object.entries(PARCERIAS).filter(([k, p]) => p.com.includes(v.id) && parceriaAtiva(k)).map(([, p]) => `${p.icone} ${p.nome}`);
  const outros = VIZINHOS.filter(x => x.lado !== v.lado);
  abrirModal(`<div class="cab-modal" style="--cor:#00897B"><span class="icone-grande">${v.icone}</span>
      <div><small>Você cruzou a divisa · ${v.habitantes} habitantes</small><h2>Bem-vindo a ${v.nome}!</h2></div></div>
    <p class="resumo">${v.perfil}</p>
    <p>${ativas.length ? `Parcerias com ${esc(s.nome)}: ${ativas.join(' · ')}.` : `${esc(s.nome)} ainda não tem parceria com ${v.nome}. Veja as opções no painel 🗺️ Região.`}</p>
    <p class="nota">⚖️ ${LEI_LOCOMOCAO}</p>
    <div class="nec-acoes">${outros.map(x => `<button class="chip" data-viajar="${x.lado}">🚗 Ir para ${x.icone} ${x.nome}</button>`).join('')}</div>
    <div class="botoes"><button class="btn" id="m-ficar">Ficar por aqui</button><button class="btn primario" data-viajar="casa">🏠 Voltar para ${esc(s.nome)}</button></div>`, cx => {
    cx.querySelector('#m-ficar').onclick = fecharModal;
    cx.querySelectorAll('[data-viajar]').forEach(b => b.onclick = () => viajarPara(b.dataset.viajar));
  });
}
addEventListener('viagem-fim', e => {
  const { destino } = e.detail || {};
  ondeEstou = destino;
  if (destino === 'casa') {
    if (Mapa && Mapa.focar) Mapa.focar(LINHA_RUA * LARGURA + COLUNA_RUA, false, 14);
    toast(`🏠 De volta a ${s.nome}!`, true);
    return;
  }
  const v = VIZINHOS.find(x => x.lado === destino);
  if (!v) return;
  if (Mapa && Mapa.focarVizinho) Mapa.focarVizinho(destino);
  setTimeout(() => abrirChegada(v), 900);
});
