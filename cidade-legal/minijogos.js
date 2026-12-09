/* ══ Minijogos: aula rápida (15 min), eleição simulada, Tribunal do Júri e sessão da Câmara ══ */

/* ── Conteúdo ─────────────────────────────────────────────────────────────── */
const TEMAS_AULA_RAPIDA = [
  { id: 'consumidor', nome: 'Direito do Consumidor', icone: '🛒', predios: ['mercado', 'procon', 'shopping', 'posto', 'banco', 'encomendas'] },
  { id: 'transito', nome: 'Trânsito e mobilidade', icone: '🚦', predios: ['terminal', 'faixaPedestre', 'radar', 'rotatoria', 'zonaAzul', 'lombada'] },
  { id: 'estado', nome: 'Cidadania e Justiça', icone: '⚖️', predios: ['camara', 'forum', 'defensoria', 'ministerioPublico', 'portal', 'reurb'] },
  { id: 'protecao', nome: 'Proteção social', icone: '🤝', predios: ['escola', 'conselhoTutelar', 'creche', 'cras', 'delegaciaMulher', 'hospital', 'caps'] },
  { id: 'ambiente', nome: 'Meio ambiente e cidade', icone: '🌳', predios: ['parque', 'defesaCivil', 'ecoponto', 'esgoto', 'estacaoAgua', 'industria', 'piscinao'] },
  { id: 'digital', nome: 'Direito Digital', icone: '💻', predios: ['dados', 'direitoDigital', 'telecom'] },
  { id: 'trabalho', nome: 'Trabalho e empresa', icone: '👷', predios: ['fabrica', 'trabalhoApp', 'empresa', 'inss', 'cooperativa'] },
];
const DURACAO_AULA_RAPIDA = 15 * 60; // segundos
const QUESTOES_AULA_RAPIDA = 10;

const JURI_CASOS = [
  {
    titulo: 'A briga no bar', icone: '🍺',
    fatos: 'Depois de uma discussão por causa de uma mesa de sinuca, Rui é acusado de matar Jonas com uma faca. Testemunhas dizem que Jonas avançou primeiro com uma garrafa quebrada. Rui responde por homicídio (Código Penal, art. 121) e a defesa alega legítima defesa.',
    jurado: [
      { p: 'Por que este caso vai a júri popular, e não a um juiz sozinho?', ops: ['Porque é crime doloso contra a vida, e a Constituição reserva esses crimes ao Tribunal do Júri', 'Porque o réu escolheu ser julgado pelo júri', 'Porque todo crime grave vai a júri'], c: 0,
        exp: 'O Tribunal do Júri julga os crimes dolosos (com intenção) contra a vida: homicídio, feminicídio, infanticídio, aborto e induzimento ao suicídio ou à automutilação. Outros crimes graves, como o latrocínio, ficam com o juiz.', base: 'CF, art. 5º, XXXVIII, d; STF, Súmula 603' },
      { p: 'No intervalo, um colega jurado quer comentar o caso com você no corredor. Pode?', ops: ['Pode, desde que seja baixinho', 'Não: os jurados ficam incomunicáveis sobre o processo; conversar pode anular o julgamento e tirar o jurado do conselho, com multa', 'Pode, se o juiz não estiver vendo'], c: 1,
        exp: 'Sorteados, os jurados não podem conversar entre si nem com outras pessoas sobre o processo. A quebra da incomunicabilidade gera exclusão do conselho e multa, e pode anular o júri.', base: 'CPP, art. 466, §1º' },
      { p: 'Na sala especial, o juiz pergunta: "O jurado absolve o acusado?". Como é o voto?', ops: ['Cada jurado explica em voz alta seus motivos', 'O voto é secreto, com cédulas "sim" e "não"; vale a maioria e o jurado não precisa justificar', 'Os sete jurados precisam concordar'], c: 1,
        exp: 'O sigilo das votações é garantia constitucional. Os jurados votam com cédulas, sem justificar, e a decisão é por maioria: a apuração para quando um lado atinge quatro votos.', base: 'CF, art. 5º, XXXVIII, b; CPP, arts. 483, 485 e 487' },
    ],
    promotor: [
      { p: 'No plenário, você quer mostrar aos jurados um vídeo que encontrou ontem e que não está no processo. Pode?', ops: ['Pode: prova nova sempre ajuda', 'Não: só se pode exibir documento ou objeto juntado aos autos com pelo menos 3 dias úteis de antecedência, com ciência da defesa', 'Pode, desde que mostre só um trecho'], c: 1,
        exp: 'A regra evita surpresas e garante que a defesa possa se preparar. Prova apresentada sem essa antecedência não pode ser lida nem exibida no plenário.', base: 'CPP, art. 479' },
      { p: 'Para convencer os jurados, você diz: "O juiz já pronunciou o réu, então ele é culpado". Pode?', ops: ['Pode: a pronúncia prova a culpa', 'Não: é proibido usar a decisão de pronúncia como argumento de autoridade; isso pode anular o júri', 'Pode, se falar só uma vez'], c: 1,
        exp: 'A pronúncia só reconhece que há indícios suficientes para levar o caso ao júri. Usá-la como argumento de autoridade, para beneficiar ou prejudicar o acusado, gera nulidade.', base: 'CPP, art. 478, I' },
      { p: 'As provas mostram que Rui agiu mesmo em legítima defesa. O que você, promotor, pode fazer?', ops: ['Pedir a condenação de qualquer jeito, porque é seu papel', 'Pedir a absolvição: o Ministério Público defende a ordem jurídica, não a condenação a todo custo', 'Abandonar o plenário'], c: 1,
        exp: 'O Ministério Público tem independência funcional e o dever de defender a ordem jurídica. Se a prova indica legítima defesa, o promotor pode pedir a absolvição; quem decide são os jurados.', base: 'CF, art. 127, caput e §1º' },
    ],
  },
  {
    titulo: 'Ciúme não é desculpa', icone: '💔',
    fatos: 'Carlos é acusado de matar a ex-companheira, Ana, depois que ela terminou o relacionamento. Ele tinha ameaçado Ana várias vezes e havia medida protetiva contra ele. A defesa quer dizer aos jurados que Carlos agiu para "defender a honra".',
    jurado: [
      { p: 'A defesa diz que Carlos agiu em "legítima defesa da honra". Essa tese pode ser usada no júri?', ops: ['Sim, é uma tese tradicional', 'Não: o STF declarou essa tese inconstitucional, e usá-la no júri pode anular o julgamento', 'Só se a defesa provar a traição'], c: 1,
        exp: 'Para o STF, a "legítima defesa da honra" ofende a dignidade humana, a vida e a igualdade de gênero. Ela não pode ser alegada, direta ou indiretamente, pela defesa, pela acusação, pela autoridade policial nem pelo juiz.', base: 'STF, ADPF 779' },
      { p: 'Quantos jurados formam o Conselho de Sentença que vai decidir o caso?', ops: ['12, como nos filmes', '7, sorteados entre os 25 convocados para a sessão', '3'], c: 1,
        exp: 'São convocados 25 jurados para a reunião; para cada julgamento, 7 são sorteados e formam o Conselho de Sentença. Defesa e acusação podem recusar até 3 cada uma, sem justificar.', base: 'CPP, arts. 433, 447 e 468' },
      { p: 'Os jurados condenaram. A defesa diz que a decisão contraria totalmente as provas. O que pode acontecer?', ops: ['Nada: a decisão do júri nunca pode ser revista', 'O tribunal pode mandar o réu a um novo júri, uma única vez por esse motivo, mas não pode trocar o veredicto por outro', 'O juiz-presidente muda o resultado'], c: 1,
        exp: 'A soberania dos veredictos impede que juízes togados substituam a decisão dos jurados. Se ela for manifestamente contrária à prova, o tribunal pode mandar o réu a novo júri, e só uma vez por esse fundamento.', base: 'CF, art. 5º, XXXVIII, c; CPP, art. 593, III, d, e §3º' },
    ],
    promotor: [
      { p: 'Qual crime você vai sustentar no plenário?', ops: ['Lesão corporal', 'Feminicídio: matar mulher por razões da condição do sexo feminino, crime autônomo com pena de 20 a 40 anos', 'Homicídio culposo, sem intenção'], c: 1,
        exp: 'Desde 2024 o feminicídio é crime próprio no Código Penal. Há razões da condição do sexo feminino quando o crime envolve violência doméstica e familiar ou menosprezo e discriminação à condição de mulher. O descumprimento de medida protetiva aumenta a pena.', base: 'CP, art. 121-A (Lei 14.994/2024)' },
      { p: 'Nos debates, você quer dizer que Carlos ficou calado no interrogatório, "o que mostra a culpa". Pode?', ops: ['Pode: quem cala consente', 'Não: o silêncio é direito do acusado e não pode ser usado contra ele; mencioná-lo como argumento pode anular o júri', 'Pode, se for no fim do debate'], c: 1,
        exp: 'Ninguém é obrigado a produzir prova contra si. No júri, a lei proíbe expressamente que as partes usem o silêncio do acusado em seu prejuízo.', base: 'CF, art. 5º, LXIII; CPP, art. 478, II' },
      { p: 'Quanto tempo a acusação tem para falar nos debates?', ops: ['Quanto quiser', 'Uma hora e meia, e mais uma hora de réplica se quiser voltar a falar', 'Dez minutos'], c: 1,
        exp: 'Acusação e defesa têm uma hora e meia cada. Há ainda uma hora para a réplica da acusação e outra para a tréplica da defesa (o tempo aumenta quando há mais de um réu).', base: 'CPP, art. 477' },
    ],
  },
];

const PROJETOS_CAMARA = [
  { titulo: 'Câmeras nas escolas', autor: 'Vereadora Lúcia', icone: '📹',
    texto: 'Obriga a prefeitura a instalar câmeras de segurança nas entradas e corredores das escolas municipais.',
    ops: ['Sim: vereador pode propor lei que gera despesa, se não mexer na estrutura dos órgãos nem no regime dos servidores', 'Não: só o prefeito pode propor leis que gerem qualquer despesa', 'Não: segurança é assunto exclusivo da União'], c: 0,
    exp: 'O STF decidiu que não invade a iniciativa do prefeito a lei que, embora crie despesa, não trata da estrutura ou das atribuições dos órgãos nem do regime jurídico dos servidores. O caso julgado era justamente de câmeras em escolas.', base: 'STF, Tema 917 (ARE 878.911)' },
  { titulo: 'Secretaria da Juventude', autor: 'Vereador Davi', icone: '🏢',
    texto: 'Cria a Secretaria Municipal da Juventude, com 20 cargos em comissão.',
    ops: ['Sim: juventude é interesse local', 'Não: criar órgãos e cargos no Executivo é iniciativa privativa do prefeito; o projeto tem vício de iniciativa', 'Sim: se o prefeito sancionar, o problema some'], c: 1,
    exp: 'Pela simetria com a Constituição, cabe ao chefe do Executivo propor leis que criem cargos ou órgãos da administração. E a sanção do prefeito não corrige o vício de iniciativa: a lei continua inconstitucional.', base: 'CF, art. 61, §1º, II, a e e' },
  { titulo: 'Multa municipal para celular ao volante', autor: 'Vereador Otávio', icone: '📵',
    texto: 'Cria uma nova infração de trânsito municipal, com multa própria, para quem usar o celular dirigindo.',
    ops: ['Sim: o trânsito da cidade é assunto local', 'Não: legislar sobre trânsito é competência privativa da União; o município fiscaliza e organiza o trânsito local seguindo o CTB', 'Sim, se a multa for menor que a do CTB'], c: 1,
    exp: 'Só a União pode criar infrações e penalidades de trânsito. O município, como órgão do Sistema Nacional de Trânsito, fiscaliza e aplica as multas que o próprio CTB prevê (usar o celular ao dirigir já é infração no CTB).', base: 'CF, art. 22, XI; CTB, arts. 24 e 252' },
  { titulo: 'Fim dos fogos com estampido', autor: 'Vereadora Sônia', icone: '🎆',
    texto: 'Proíbe soltar fogos de artifício que produzam estampido (barulho), para proteger pessoas autistas, idosos e animais.',
    ops: ['Sim: o município pode proibir fogos com estampido para proteger a saúde e o meio ambiente local', 'Não: só a União pode tratar de fogos de artifício', 'Não: é proibido limitar festas'], c: 0,
    exp: 'O STF julgou constitucional, formal e materialmente, a lei municipal que proíbe fogos e artefatos pirotécnicos com estampido: é proteção à saúde e ao meio ambiente de interesse local.', base: 'STF, Tema 1056 (RE 1.210.727)' },
  { titulo: 'Rua Professora Rosa', autor: 'Vereador Jair', icone: '🪧',
    texto: 'Dá o nome de "Rua Professora Rosa Lima" a uma rua do Bairro Oeste, em homenagem a uma professora falecida.',
    ops: ['Sim: tanto a Câmara (por lei) quanto o prefeito (por decreto) podem dar nome a ruas e praças', 'Não: só o prefeito pode dar nome a ruas', 'Não: só o Estado pode'], c: 0,
    exp: 'Para o STF, a competência para dar e mudar nomes de vias, logradouros e prédios públicos é comum ao Executivo (por decreto) e ao Legislativo (por lei).', base: 'STF, Tema 1070 (RE 1.151.237)' },
  { titulo: 'Horário dos bancos', autor: 'Vereadora Paula', icone: '🏦',
    texto: 'Fixa o horário de atendimento ao público das agências bancárias da cidade das 8h às 18h.',
    ops: ['Sim: horário do comércio é interesse local', 'Não: o horário bancário é fixado pela União; o município pode, porém, fixar o tempo máximo de espera na fila', 'Sim, mas só para os bancos públicos'], c: 1,
    exp: 'O horário de funcionamento das agências bancárias é matéria do sistema financeiro, de competência da União. Já o tempo de espera na fila é assunto de interesse local que o município pode regular.', base: 'STJ, Súmula 19; STF, Tema 272' },
];
const REGRAS_CAMARA = [
  { p: 'O prefeito vetou um projeto aprovado. Como a Câmara pode derrubar o veto?', ops: ['Por maioria simples dos presentes', 'Pelo voto da maioria absoluta dos vereadores, em votação aberta', 'Não pode: o veto é definitivo'], c: 1,
    exp: 'Pela simetria com a Constituição, seguida pelas Leis Orgânicas, o veto só é derrubado pela maioria absoluta dos membros da Casa. Desde a EC 76/2013 essa votação é aberta.', base: 'CF, art. 66, §4º' },
  { p: 'Um vereador critica duramente o prefeito na tribuna da Câmara. Ele pode ser processado por isso?', ops: ['Sim, por crime contra a honra', 'Não: vereadores são invioláveis por opiniões, palavras e votos no exercício do mandato e na circunscrição do município', 'Só se for em ano eleitoral'], c: 1,
    exp: 'A imunidade material protege o debate político: o vereador não responde civil nem penalmente pelo que diz no exercício do mandato, dentro do município.', base: 'CF, art. 29, VIII' },
  { p: 'Como a Lei Orgânica do Município é votada?', ops: ['Em um turno, por maioria simples', 'Em dois turnos, com intervalo mínimo de 10 dias, e aprovada por 2/3 dos vereadores', 'Pela Assembleia Legislativa do Estado'], c: 1,
    exp: 'A Lei Orgânica é a "constituição" do município. A Constituição exige dois turnos de votação, com interstício mínimo de dez dias, e quórum de dois terços da Câmara.', base: 'CF, art. 29, caput' },
  { p: 'O prefeito recebeu o projeto aprovado e passou 15 dias úteis sem sancionar nem vetar. O que acontece?', ops: ['O projeto é arquivado', 'O silêncio vale como sanção: o projeto vira lei', 'A Câmara precisa votar de novo'], c: 1,
    exp: 'É a sanção tácita: pela simetria com a Constituição, o silêncio do chefe do Executivo no prazo de 15 dias úteis importa sanção.', base: 'CF, art. 66, §§1º e 3º' },
];

// lista única de itens (para a revisão espaçada e para a planilha de revisão jurídica)
const ITENS_JURI = JURI_CASOS.flatMap((c, ci) => ['jurado', 'promotor'].flatMap(papel => c[papel].map((q, i) => ({ ...q, caso: ci, papel, i }))));
const ITENS_CAMARA = [...PROJETOS_CAMARA.map(p => ({ ...p, p: `${p.titulo} (${p.autor}): ${p.texto} Como você vota?` })), ...REGRAS_CAMARA];

if (typeof perguntaDaRevisao === 'function') {
  const revisaoOriginal = perguntaDaRevisao;
  perguntaDaRevisao = function (r) {
    if (r.t === 'juri') { const q = ITENS_JURI[r.k]; return q && { area: 'Tribunal do Júri', p: q.p, ops: q.ops, c: q.c, exp: `${q.exp} (${q.base})` }; }
    if (r.t === 'camara') { const q = ITENS_CAMARA[r.k]; return q && { area: 'Processo Legislativo', p: q.p, ops: q.ops, c: q.c, exp: `${q.exp} (${q.base})` }; }
    return revisaoOriginal(r);
  };
}
function CONTEUDO_EXTRA_REVISAO() { // usado por ferramentas/revisao/extrair.js
  const r = (q) => ` → Resposta: ${q.ops[q.c]}. ${q.exp}`;
  return [
    ...JURI_CASOS.map(c => ({ onde: `Júri: ${c.titulo} › Fatos`, area: 'Tribunal do Júri', tipo: 'Júri simulado', texto: c.fatos, base: '' })),
    ...ITENS_JURI.map(q => ({ onde: `Júri: ${JURI_CASOS[q.caso].titulo} › ${q.papel} ${q.i + 1}`, area: 'Tribunal do Júri', tipo: 'Júri simulado', texto: q.p + r(q), base: q.base })),
    ...PROJETOS_CAMARA.map(q => ({ onde: `Câmara: ${q.titulo}`, area: 'Processo Legislativo', tipo: 'Sessão da Câmara', texto: q.texto + r(q), base: q.base })),
    ...REGRAS_CAMARA.map((q, i) => ({ onde: `Câmara: regra ${i + 1}`, area: 'Processo Legislativo', tipo: 'Sessão da Câmara', texto: q.p + r(q), base: q.base })),
  ];
}

/* ── Motor de perguntas compartilhado ─────────────────────────────────────── */
// itens: [{ p, ops, c, exp, base?, area, contexto?, rev? }]; opcoes: { titulo, icone, cor, tempo?, aoFim(acertos, total, segundos) }
function rodarQuiz(itens, opcoes) {
  let idx = 0, acertos = 0, relogio = null;
  const inicio = Date.now(), cor = opcoes.cor || '#7B40E8';
  const restante = () => opcoes.tempo ? Math.max(0, opcoes.tempo - Math.floor((Date.now() - inicio) / 1000)) : null;
  const mmss = t => `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`;
  const parar = () => { if (relogio) clearInterval(relogio); relogio = null; };
  const terminar = () => { parar(); opcoes.aoFim(acertos, itens.length, Math.round((Date.now() - inicio) / 1000)); };
  if (opcoes.tempo) relogio = setInterval(() => {
    const el = document.getElementById('quiz-relogio');
    if (!el) return parar(); // a janela foi fechada
    const t = restante();
    el.textContent = '⏱️ ' + mmss(t);
    el.classList.toggle('acabando', t <= 60);
    if (t <= 0) { toast('⏰ O tempo acabou!', true); terminar(); }
  }, 1000);
  const mostrar = () => {
    const q = itens[idx];
    const ordem = embaralhar(q.ops.map((t, i) => ({ t, i })));
    abrirModal(`<div class="cab-modal" style="--cor:${cor}"><span class="icone-grande">${q.icone || opcoes.icone}</span>
        <div><small>${esc(opcoes.titulo)} · ${idx + 1} de ${itens.length}${q.area ? ' · ' + esc(q.area) : ''}</small><h2>${esc(q.p)}</h2></div>
        ${opcoes.tempo ? `<span id="quiz-relogio" class="quiz-relogio">⏱️ ${mmss(restante())}</span>` : ''}</div>
      ${q.contexto ? `<div class="fala quiz-contexto">${q.contexto}</div>` : ''}
      <div class="passos">${itens.map((_, k) => `<i class="${k < idx ? 'feito' : k === idx ? 'agora' : ''}"></i>`).join('')}</div>
      ${htmlOpcoes(ordem, 'q', q.c)}
      <div id="feedback"></div>
      <div class="botoes"><button class="btn pequeno" id="quiz-sair">Sair</button></div>`, cx => {
      cx.querySelector('#quiz-sair').onclick = () => { parar(); fecharModal(); };
      cx.querySelectorAll('.opcao').forEach(b => b.onclick = () => {
        const certo = +b.dataset.q === q.c;
        if (certo) { acertos++; som('certo'); } else { som('erro'); b.classList.add('errada'); if (q.rev) agendarRevisao(q.rev); }
        if (q.area) registrarDesempenho(q.area, 'prova', certo);
        cx.querySelectorAll('.opcao').forEach(o => { o.disabled = true; if (+o.dataset.q === q.c) o.classList.add('certa'); });
        const ultima = idx === itens.length - 1;
        cx.querySelector('#feedback').innerHTML = `<div class="explicacao ${certo ? 'ok' : 'erro'}"><b>${certo ? '✅ Isso mesmo!' : '❌ Não é bem assim.'}</b> ${esc(q.exp)}${q.base ? ` <small>(${esc(q.base)})</small>` : ''}</div>
          <div class="botoes"><button class="btn primario" id="m-prox">${ultima ? 'Ver resultado' : 'Próxima ▶'}</button></div>`;
        cx.querySelector('#m-prox').onclick = () => { idx++; idx < itens.length ? mostrar() : terminar(); };
        cx.querySelector('#m-prox').focus();
      });
    });
  };
  mostrar();
}
function telaResultado({ icone, titulo, texto, acertos, total, pontos, botoes = '' }, aoAbrir) {
  const estrelas = acertos / total >= .9 ? 3 : acertos / total >= .7 ? 2 : acertos / total >= .5 ? 1 : 0;
  if (estrelas >= 2) { confete(); som('nivel'); }
  abrirModal(`<div class="resultado ${estrelas ? 'ok' : 'erro'}"><span class="icone-grande pulando">${icone}</span>
      <h2>${titulo}</h2><p class="estrelas">${'⭐'.repeat(estrelas)}${'☆'.repeat(3 - estrelas)}</p>
      <p>Você acertou <b>${acertos} de ${total}</b>${pontos != null ? ` · <b>${pontos} pontos</b>` : ''}.</p>${texto || ''}</div>
    <div class="botoes">${botoes}<button class="btn primario" id="m-fechar">Voltar à cidade</button></div>`, cx => {
    cx.querySelector('#m-fechar').onclick = () => { fecharModal(); render(); };
    if (aoAbrir) aoAbrir(cx);
  });
  salvar(); render();
}

/* ── ⚡ Aula rápida (15 min) ──────────────────────────────────────────────── */
function temasAulaRapida() {
  return TEMAS_AULA_RAPIDA.map(t => ({ ...t, predios: t.predios.filter(k => PREDIOS[k] && PREDIOS[k].aula) })).filter(t => t.predios.length);
}
function abrirAulaRapida() {
  const melhor = (s.aulaRapida && s.aulaRapida.porTema) || {};
  abrirModal(`<div class="cab-modal" style="--cor:#F59E0B"><span class="icone-grande">⚡</span>
      <div><small>Minijogo · cerca de 15 minutos</small><h2>Aula rápida</h2></div></div>
    <p>Escolha um tema: você lê uma aula-relâmpago e responde ${QUESTOES_AULA_RAPIDA} perguntas contra o relógio. Dá para usar no começo ou no fim de uma aula.</p>
    <div class="grade-temas">${temasAulaRapida().map(t => `<button class="tema-rapido" data-tema="${t.id}"><span>${t.icone}</span><b>${t.nome}</b>
      <small>${melhor[t.id] ? `Recorde: ${melhor[t.id]} pts` : `${t.predios.length} aulas`}</small></button>`).join('')}</div>
    <div class="botoes"><button class="btn" id="m-fechar">Fechar</button></div>`, cx => {
    cx.querySelector('#m-fechar').onclick = fecharModal;
    cx.querySelectorAll('[data-tema]').forEach(b => b.onclick = () => aulaRelampago(b.dataset.tema));
  });
}
function aulaRelampago(idTema) {
  const tema = temasAulaRapida().find(t => t.id === idTema);
  const ps = tema.predios.slice(0, 4);
  abrirModal(`<div class="cab-modal" style="--cor:#F59E0B"><span class="icone-grande">${tema.icone}</span>
      <div><small>Aula rápida · leia com atenção (2 a 3 minutos)</small><h2>${tema.nome}</h2></div></div>
    <div class="aula-texto aula-relampago">${ps.map(k => { const p = PREDIOS[k]; return `<h3>${p.icone} ${esc(p.area)}</h3><p class="resumo">${p.aula.resumo}</p>
      <ul class="pontos">${p.aula.pontos.slice(0, 2).map(x => `<li>${x}</li>`).join('')}</ul>`; }).join('')}</div>
    <div class="botoes"><button class="btn" id="m-voltar">Trocar de tema</button><button class="btn primario" id="m-desafio">⏱️ Começar o desafio</button></div>`, cx => {
    if (typeof marcarGlossario === 'function') extraSeguro(marcarGlossario, cx);
    cx.querySelector('#m-voltar').onclick = abrirAulaRapida;
    cx.querySelector('#m-desafio').onclick = () => desafioRapido(tema);
  });
}
function desafioRapido(tema) {
  const banco = [];
  tema.predios.forEach(k => PREDIOS[k].licenca.forEach((q, qi) => banco.push({ ...q, area: PREDIOS[k].area, icone: PREDIOS[k].icone, rev: { t: 'prova', k, q: qi } })));
  CASOS.forEach((c, i) => { if (tema.predios.includes(c.predio)) banco.push({ p: c.titulo + ': ' + c.texto, ops: c.ops, c: c.c, exp: c.exp, base: c.base, area: PREDIOS[c.predio].area, icone: '🙋', rev: { t: 'caso', k: i } }); });
  const itens = embaralhar(banco).slice(0, QUESTOES_AULA_RAPIDA);
  rodarQuiz(itens, { titulo: 'Aula rápida · ' + tema.nome, icone: tema.icone, cor: '#F59E0B', tempo: DURACAO_AULA_RAPIDA, aoFim: (acertos, total, seg) => {
    const bonusTempo = acertos ? Math.max(0, Math.round((DURACAO_AULA_RAPIDA - seg) / 30)) : 0;
    const pontos = acertos * 100 + bonusTempo * 10;
    const ar = s.aulaRapida = s.aulaRapida || { porTema: {}, partidas: 0 };
    ar.partidas++;
    const recorde = pontos > (ar.porTema[tema.id] || 0);
    if (recorde) ar.porTema[tema.id] = pontos;
    if (!ar.melhor || pontos > ar.melhor.pontos) ar.melhor = { tema: tema.nome, pontos, acertos, total };
    ganharXp(acertos * 6);
    registrar(`⚡ Aula rápida de <b>${tema.nome}</b>: ${acertos}/${total} acertos, ${pontos} pontos.`);
    telaResultado({ icone: '⚡', titulo: recorde ? 'Novo recorde!' : 'Aula rápida concluída', acertos, total, pontos,
      texto: `<p class="nota">Tempo: ${Math.floor(seg / 60)} min ${seg % 60} s · bônus de rapidez: ${bonusTempo * 10} pts · +${acertos * 6} XP</p>` +
        (acertos < total ? '<p class="nota">As perguntas que você errou voltam na revisão espaçada.</p>' : ''),
      botoes: '<button class="btn" id="m-outra">Outro tema</button>' }, cx => { cx.querySelector('#m-outra').onclick = abrirAulaRapida; });
  } });
}

/* ── 🗳️ Eleição simulada (Ano 1) ─────────────────────────────────────────── */
function abrirEleicaoSimulada(automatica) {
  abrirModal(`<div class="cab-modal" style="--cor:#2E7D32"><span class="icone-grande">🗳️</span>
      <div><small>Minijogo · treino para a eleição de verdade</small><h2>Eleição simulada</h2></div></div>
    <p>${automatica ? 'A escola da cidade organizou uma <b>eleição simulada</b> para os estudantes. ' : ''}Você faz uma campanha de mentirinha
      e decide o que pode e o que não pode na propaganda eleitoral. Nada aqui muda sua cidade, mas ajuda muito na eleição de verdade, no fim do Ano 4.</p>
    <p class="pratica"><b>💡 Lembre:</b> ${EVENTOS.eleicao.dica}</p>
    <div class="botoes"><button class="btn" id="m-fechar">Agora não</button><button class="btn primario" id="m-simular">Começar a campanha simulada</button></div>`, cx => {
    cx.querySelector('#m-fechar').onclick = fecharModal;
    cx.querySelector('#m-simular').onclick = () => {
      const idx = embaralhar(DILEMAS_ELEICAO.map((_, i) => i)).slice(0, 5);
      const itens = idx.map(i => ({ ...DILEMAS_ELEICAO[i], p: `${DILEMAS_ELEICAO[i].titulo}: ${DILEMAS_ELEICAO[i].texto}`, contexto: esc(DILEMAS_ELEICAO[i].quem), area: 'Direito Eleitoral', icone: '🗳️', rev: { t: 'elei', k: i } }));
      rodarQuiz(itens, { titulo: 'Eleição simulada', icone: '🗳️', cor: '#2E7D32', aoFim: (acertos, total) => {
        s.eleicaoSimulada = { feita: true, acertos, total, mes: s.mes };
        const votos = Math.round(30 + acertos / total * 45);
        ganharXp(acertos * 8);
        registrar(`🗳️ Eleição simulada: campanha ${acertos === total ? 'impecável' : acertos >= total * .6 ? 'quase limpa' : 'com problemas'} (${acertos}/${total}).`);
        telaResultado({ icone: acertos >= total * .6 ? '🏆' : '📚', titulo: acertos >= total * .6 ? `Você venceu com ${votos}% dos votos!` : `Você perdeu: ${votos}% dos votos`, acertos, total,
          texto: `<p>+${acertos * 8} XP. Na eleição de verdade, cada erro desses pode virar multa, cassação do registro ou inelegibilidade.</p>` });
      } });
    };
  });
}

/* ── ⚖️ Tribunal do Júri ──────────────────────────────────────────────────── */
function abrirJuri() {
  abrirModal(`<div class="cab-modal" style="--cor:#5D4037"><span class="icone-grande">⚖️</span>
      <div><small>Minijogo · Fórum da cidade</small><h2>Tribunal do Júri</h2></div></div>
    <p>O júri popular julga os crimes dolosos contra a vida. Escolha o caso e o seu papel no plenário.</p>
    <div class="grade-temas">${JURI_CASOS.map((c, ci) => `<div class="tema-rapido sem-clique"><span>${c.icone}</span><b>${esc(c.titulo)}</b>
      <div class="botoes-linha"><button class="btn pequeno" data-juri="${ci}:jurado">🧑‍⚖️ Ser jurado(a)</button><button class="btn pequeno" data-juri="${ci}:promotor">👩‍💼 Ser promotor(a)</button></div></div>`).join('')}</div>
    <div class="botoes"><button class="btn" id="m-fechar">Fechar</button></div>`, cx => {
    cx.querySelector('#m-fechar').onclick = fecharModal;
    cx.querySelectorAll('[data-juri]').forEach(b => b.onclick = () => { const [ci, papel] = b.dataset.juri.split(':'); jogarJuri(+ci, papel); });
  });
}
function jogarJuri(ci, papel) {
  const caso = JURI_CASOS[ci];
  const itens = ITENS_JURI.map((q, k) => ({ ...q, rev: { t: 'juri', k } })).filter(q => q.caso === ci && q.papel === papel)
    .map(q => ({ ...q, contexto: `<b>${caso.icone} ${esc(caso.titulo)}.</b> ${esc(caso.fatos)}`, area: 'Tribunal do Júri' }));
  rodarQuiz(itens, { titulo: `Júri · ${papel === 'jurado' ? 'você é jurado(a)' : 'você é promotor(a)'}`, icone: papel === 'jurado' ? '🧑‍⚖️' : '👩‍💼', cor: '#5D4037', aoFim: (acertos, total) => {
    s.minijogos = s.minijogos || {}; s.minijogos['juri-' + ci + '-' + papel] = Math.max(s.minijogos['juri-' + ci + '-' + papel] || 0, acertos);
    ganharXp(acertos * 10);
    if (acertos === total) s.reputacao = Math.min(30, (s.reputacao || 0) + 2);
    registrar(`⚖️ Júri simulado (${esc(caso.titulo)}) como ${papel}: ${acertos}/${total}.`);
    telaResultado({ icone: '⚖️', titulo: acertos === total ? 'Julgamento sem nenhuma nulidade!' : acertos >= 2 ? 'Bom trabalho no plenário' : 'O julgamento teria de ser anulado', acertos, total,
      texto: `<p>+${acertos * 10} XP.</p>`, botoes: '<button class="btn" id="m-outro">Outro caso ou papel</button>' }, cx => { cx.querySelector('#m-outro').onclick = abrirJuri; });
  } });
}

/* ── 🏛️ Sessão da Câmara ──────────────────────────────────────────────────── */
function abrirSessaoCamara() {
  const projetos = embaralhar(PROJETOS_CAMARA.map((p, i) => ({ p, i }))).slice(0, 4);
  const regra = Math.floor(Math.random() * REGRAS_CAMARA.length);
  const itens = [
    ...projetos.map(({ p, i }) => ({ ...p, p: `Como você vota? ${p.titulo}`, contexto: `<b>${p.icone} Projeto de lei · autoria: ${esc(p.autor)}</b><br>${esc(p.texto)}`, area: 'Processo Legislativo', rev: { t: 'camara', k: i } })),
    { ...REGRAS_CAMARA[regra], icone: '📜', area: 'Processo Legislativo', contexto: '<b>📜 Questão de ordem</b>', rev: { t: 'camara', k: PROJETOS_CAMARA.length + regra } },
  ];
  abrirModal(`<div class="cab-modal" style="--cor:#1565C0"><span class="icone-grande">🏛️</span>
      <div><small>Minijogo · você é vereador(a)</small><h2>Sessão da Câmara</h2></div></div>
    <p>Hoje há ${projetos.length} projetos na pauta. Vote como um(a) vereador(a) que conhece a Constituição: o projeto é do interesse local?
      Quem pode propor? Invade a competência da União? No fim, uma questão de ordem sobre as regras da Casa.</p>
    <div class="botoes"><button class="btn" id="m-fechar">Fechar</button><button class="btn primario" id="m-sessao">🔔 Abrir a sessão</button></div>`, cx => {
    cx.querySelector('#m-fechar').onclick = fecharModal;
    cx.querySelector('#m-sessao').onclick = () => rodarQuiz(itens, { titulo: 'Sessão da Câmara', icone: '🏛️', cor: '#1565C0', aoFim: (acertos, total) => {
      s.minijogos = s.minijogos || {}; s.minijogos.camara = (s.minijogos.camara || 0) + 1;
      ganharXp(acertos * 8);
      if (acertos >= total - 1) s.felicidade = Math.min(100, (s.felicidade || 0) + 2);
      registrar(`🏛️ Sessão da Câmara: ${acertos}/${total} votos de acordo com a Constituição.`);
      telaResultado({ icone: '🏛️', titulo: acertos === total ? 'Sessão exemplar!' : acertos >= 3 ? 'Boa sessão' : 'Algumas leis cairiam no STF', acertos, total,
        texto: `<p>+${acertos * 8} XP${acertos >= total - 1 ? ' · a população aprovou o trabalho da Câmara (+2 de felicidade)' : ''}.</p>`,
        botoes: '<button class="btn" id="m-outra">Nova sessão</button>' }, c2 => { c2.querySelector('#m-outra').onclick = abrirSessaoCamara; });
    } });
  });
}

/* ── Menu e gatilhos ──────────────────────────────────────────────────────── */
function htmlMinijogos() {
  return `<div class="cartao-minijogos"><b>🎲 Minijogos</b>
    <div class="botoes-linha">
      <button class="btn pequeno" data-minijogo="rapida">⚡ Aula rápida</button>
      <button class="btn pequeno" data-minijogo="juri">⚖️ Júri</button>
      <button class="btn pequeno" data-minijogo="camara">🏛️ Câmara</button>
      <button class="btn pequeno" data-minijogo="eleicao">🗳️ Eleição simulada</button>
    </div></div>`;
}
document.addEventListener('click', e => {
  const b = e.target.closest && e.target.closest('[data-minijogo]');
  if (!b) return;
  ({ rapida: abrirAulaRapida, juri: abrirJuri, camara: abrirSessaoCamara, eleicao: () => abrirEleicaoSimulada(false) })[b.dataset.minijogo]();
});
if (typeof aoPassarMes === 'function') {
  const passarOriginal = aoPassarMes;
  aoPassarMes = function () {
    const r = passarOriginal.apply(this, arguments);
    // no Ano 1, em outubro (mês das eleições), a escola organiza a eleição simulada
    if (!s.eleicaoSimulada && s.mes >= 10 && s.mes <= 12) {
      s.eleicaoSimulada = { oferecida: true };
      setTimeout(() => { if ($('modal').classList.contains('oculto')) abrirEleicaoSimulada(true); else toast('🗳️ Eleição simulada na escola! Abra em Missões → Minijogos.', true); }, 2200);
    }
    return r;
  };
}
