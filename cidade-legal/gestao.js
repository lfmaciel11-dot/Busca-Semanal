/* ══════════════════════════════════════════════════════════════════════════
   CIDADE LEGAL — Gestão legal da cidade
   Território e meio ambiente (APP, mata ciliar, enchentes, licenciamento ambiental, resíduos),
   propriedade urbana (desapropriação, imóvel ocioso e IPTU progressivo, tombamento, planos obrigatórios),
   administração (servidores e concurso, LAI e dilemas de gestão, concessões, Tribunal de Contas anual)
   e jogo (cenários-desafio, conquistas e o índice de gestão legal).
   Depende de jogo.js (s, calcular, PREDIOS, vizinhos4, mapaDeAcesso…), carregado antes.
══════════════════════════════════════════════════════════════════════════ */

const lotesDo = tipo => s.mapa.map((t, i) => (t && t.tipo === tipo ? i : -1)).filter(i => i >= 0);
const prefeituraLote = () => s.mapa.findIndex(l => l && l.tipo === 'prefeitura');

/* ── 1. Área de Preservação Permanente (margem de rio e lago) ─────────────── */
// Lote de terra vizinho da água é APP (Código Florestal, Lei 12.651/2012, art. 4º, I e II).
// Ali só cabe o que é de utilidade pública ou de baixo impacto (art. 3º, VIII a X, e art. 8º).
const PERMITIDOS_APP = ['ruaLocal', 'ponteLocal', 'porto', 'estacaoAgua', 'esgoto', 'piscinao', 'arvore', 'mataCiliar', 'parque', 'lagoa'];
const LEI_APP = 'A margem de rio e lago é Área de Preservação Permanente (Código Florestal, Lei 12.651/2012, art. 4º, I e II): ali só se admite obra de utilidade pública, interesse social ou baixo impacto (art. 8º). Em área urbana consolidada, a lei municipal pode definir outras faixas, ouvidos os conselhos de meio ambiente (Lei 14.285/2021).';
function emAPP(i) {
  const t = s.mapa[i];
  if (i < 0 || (t && ['agua', 'ponte', 'rua'].includes(t.tipo))) return false;
  return vizinhos4(i).some(j => s.mapa[j] && s.mapa[j].tipo === 'agua');
}
// prédio fora da lei na APP (os de antes da regra continuam, como área consolidada, mas alagam)
const ocupaAPP = i => { const t = s.mapa[i]; return !!(t && PREDIOS[t.tipo] && emAPP(i) && !PERMITIDOS_APP.includes(t.tipo)); };
const lotesEmAPP = () => s.mapa.map((_, i) => (ocupaAPP(i) ? i : -1)).filter(i => i >= 0);

// motivo para não deixar construir neste terreno vazio ('' = pode)
function motivoBloqueio(i, tipo, fresco) {
  if (i < 0 || !tipo || !PREDIOS[tipo] || s.mapa[i]) return '';
  if (exigeAcesso(tipo) && !temAcesso(i, fresco ? mapaDeAcesso() : (ACESSO || mapaDeAcesso())))
    return '🚧 Sem acesso por rua: este terreno fica longe de qualquer rua ligada à cidade (ou do outro lado do rio, sem ponte). Construa uma 🛣️ rua local (e uma ponte, se precisar) até ele. Lei 6.766/1979, art. 2º, §5º.';
  if (emAPP(i) && !PERMITIDOS_APP.includes(tipo))
    return '🌿 Margem do rio é Área de Preservação Permanente: aqui só rua, ponte, porto, saneamento, parque, árvore ou 🌿 mata ciliar (Código Florestal, art. 4º e art. 8º).';
  if (typeof motivoZoneamento === 'function') return motivoZoneamento(i, tipo); // zoneamento e saneamento (zoneamento.js)
  return '';
}
const podeConstruirEm = (i, tipo) => !s.mapa[i] && !motivoBloqueio(i, tipo, true);

/* ── 2. Enchentes: a água volta para a margem ocupada ─────────────────────── */
// Chamada pelo temporal (jogo.js): devolve o custo extra e o texto para o Diário Oficial
function enchente() {
  const ocupados = lotesEmAPP();
  if (!ocupados.length) return { custo: 0, texto: '' };
  const matas = conta(s, 'mataCiliar'), dc = conta(s, 'defesaCivil') > 0;
  const custo = Math.round(ocupados.length * 20 * Math.max(.3, 1 - matas * .08) * (dc ? .5 : 1));
  s.reputacao = Math.max(-30, (s.reputacao || 0) - Math.min(6, Math.ceil(ocupados.length / 2)) * (dc ? .5 : 1));
  s.alagados = { mes: s.mes, lotes: ocupados };
  s.enchentes = (s.enchentes || 0) + 1;
  return { custo, texto: ` 🌊 A água subiu sobre ${ocupados.length} prédio(s) na margem do rio (APP): mais 💰 ${custo} em estragos${dc ? '; a 🦺 Defesa Civil avisou a tempo e retirou as famílias' : ''}${matas ? ` (a mata ciliar segurou parte da água)` : ''}. Margem de rio é área de preservação e de risco: o município deve mapear e impedir novas ocupações (Lei 12.608/2012, art. 8º).` };
}

/* ── 3. Licenciamento ambiental ───────────────────────────────────────────── */
// Obras de impacto pedem licença prévia, de instalação e de operação (Res. CONAMA 237/1997, art. 8º);
// as de impacto significativo, EIA/RIMA com audiência pública (CF, art. 225, §1º, IV; Res. CONAMA 1/1986, art. 2º).
const LICENCA_AMBIENTAL = { aterro: 'EIA/RIMA', porto: 'EIA/RIMA', aeroporto: 'EIA/RIMA', industria: 'EIA/RIMA', estacaoTrem: 'EIA/RIMA', esgoto: 'licenciamento simplificado', cemiterio: 'licenciamento simplificado', agroindustria: 'licenciamento simplificado' };
const precisaLicencaAmbiental = tipo => !!LICENCA_AMBIENTAL[tipo] && !(s.licAmb || {})[tipo];
function abrirLicencaAmbiental(tipo, continuar) {
  const p = PREDIOS[tipo], taxa = Math.round(p.custo * .1), multa = Math.round(p.custo * .5), estudo = LICENCA_AMBIENTAL[tipo];
  som('clique');
  abrirModal(`<div class="cab-modal" style="--cor:#2E7D32"><span class="icone-grande">🌱</span>
      <div><small>Licenciamento ambiental · ${p.icone} ${p.nome}</small><h2>Antes de construir: a licença</h2></div></div>
    <p>${p.icone} ${p.nome} é obra que pode causar impacto ambiental. ${estudo === 'EIA/RIMA' ? 'Ela exige <b>Estudo de Impacto Ambiental (EIA/RIMA)</b>, com audiência pública.' : 'Ela passa por <b>licenciamento simplificado</b>.'}</p>
    <p class="pergunta">Como a prefeitura deve fazer?</p>
    <div class="opcoes">
      <button class="opcao" id="m-lic">📄 Pedir as licenças em ordem: prévia (LP), de instalação (LI) e de operação (LO). Taxa 💰 ${fmt(taxa)}</button>
      <button class="opcao" id="m-sem">🚜 Começar a obra logo e regularizar depois</button>
    </div><div id="feedback"></div>`, cx => {
    const responder = certo => {
      cx.querySelectorAll('.opcao').forEach(o => { o.disabled = true; });
      registrarDesempenho('Direito Ambiental', 'caso', certo);
      if (certo) {
        if (s.dinheiro < taxa) { toast(faltaCaixa(taxa)); fecharModal(); return; }
        s.dinheiro -= taxa; s.licAmb = s.licAmb || {}; s.licAmb[tipo] = s.mes; ganharXp(8); som('certo');
        registrar(`🌱 Licença ambiental de ${p.icone} ${p.nome} concedida (LP, LI e LO; Res. CONAMA 237/1997). Taxa: 💰 ${fmt(taxa)}.`);
      } else {
        s.dinheiro -= multa; s.reputacao = Math.max(-30, (s.reputacao || 0) - 3); som('erro');
        registrar(`🚫 Obra de ${p.icone} ${p.nome} embargada por falta de licença ambiental: multa de 💰 ${fmt(multa)} (Lei 9.605/1998, art. 60).`);
      }
      cx.querySelector('#feedback').innerHTML = `<div class="explicacao ${certo ? 'ok' : 'erro'}"><b>${certo ? '✅ Licenças concedidas! Pode construir.' : `❌ Obra embargada e multa de 💰 ${fmt(multa)}.`}</b>
        Construir obra potencialmente poluidora sem licença é crime ambiental (Lei 9.605/1998, art. 60). A ordem é LP (aprova o local e o projeto), LI (autoriza a obra) e LO (autoriza funcionar).
        <small class="base">📌 Res. CONAMA 237/1997, art. 8º; CF, art. 225, §1º, IV</small></div>
        <div class="botoes"><button class="btn primario" id="m-ok">${certo ? '🏗️ Construir' : 'Entendi'}</button></div>`;
      cx.querySelector('#m-ok').onclick = () => { fecharModal(); render(); if (certo) continuar(); };
    };
    cx.querySelector('#m-lic').onclick = () => responder(true);
    cx.querySelector('#m-sem').onclick = () => responder(false);
  });
}

/* ── 4. Resíduos sólidos ──────────────────────────────────────────────────── */
// Cada morador gera lixo; o ecoponto recicla parte e o aterro sanitário recebe o resto.
// Lixão a céu aberto é proibido (Política Nacional de Resíduos Sólidos, Lei 12.305/2010, art. 47, II).
function residuos(pop) {
  const somaDe = (tipo, cap) => s.mapa.reduce((t, l) => t + (l && l.tipo === tipo ? cap * multNivel(l) : 0), 0);
  const lixo = Math.round(pop), reciclado = Math.min(Math.round(lixo * .35), Math.round(somaDe('ecoponto', 80)));
  const capAterro = Math.round(somaDe('aterro', 400) + (typeof capAterroRegional === 'function' ? capAterroRegional() : 0)), aterrado = Math.min(lixo - reciclado, capAterro);
  const semDestino = Math.max(0, lixo - reciclado - aterrado);
  return { lixo, reciclado, aterrado, capAterro, semDestino, ok: lixo ? 1 - semDestino / lixo : 1 };
}

/* ── 5. Propriedade: desapropriação, imóvel ocioso e tombamento ───────────── */
const PRIVADOS = ['moradia', 'economia', 'rural', 'industria'];
// prédio que já é de moradores ou empresas (construído antes deste mês): só sai por desapropriação
const ehPrivado = i => { const t = s.mapa[i], p = t && PREDIOS[t.tipo]; return !!(p && PRIVADOS.includes(p.cat) && t.desde !== s.mes && !t.publico); };
const indenizacao = i => valorInvestido(s.mapa[i]);
const LEI_DESAPROPRIACAO = 'A desapropriação por utilidade pública exige indenização prévia, justa e em dinheiro (CF, art. 5º, XXIV; Decreto-Lei 3.365/1941).';

const TOMBAVEIS = ['templo', 'teatro', 'museu', 'cultura', 'estacaoTrem', 'biblioteca', 'prefeitura', 'forum', 'camara', 'cartorio', 'portal', 'escola'];
const podeTombar = i => { const t = s.mapa[i]; return !!(t && TOMBAVEIS.includes(t.tipo) && !t.tombado && ((t.nivel || 1) >= 2 || ['templo', 'prefeitura', 'estacaoTrem', 'museu', 'teatro'].includes(t.tipo))); };
function tombar(i) {
  const t = s.mapa[i], p = PREDIOS[t.tipo];
  t.tombado = s.mes;
  ganharXp(10); som('nivel'); confete(30);
  registrar(`🏛️ ${p.icone} ${p.nome} foi <b>tombado(a)</b> como patrimônio histórico e cultural: não pode ser demolido(a) nem descaracterizado(a), e atrai mais turistas (Decreto-Lei 25/1937, arts. 17 e 18; CF, art. 216, §1º).`);
}

/* ── 6. Planos obrigatórios ───────────────────────────────────────────────── */
// O jogo usa 250 moradores como o "porte de 20 mil habitantes" da Constituição.
const PORTE_PLANO = 250;
const PLANOS = {
  diretor: { nome: 'Plano Diretor', icone: '🗺️', custo: 120,
    lei: 'O Plano Diretor, aprovado por lei da Câmara, é obrigatório para cidades com mais de 20 mil habitantes e é o instrumento básico da política urbana (CF, art. 182, §1º; Estatuto da Cidade, arts. 40 e 41). Deve ser feito com audiências públicas (art. 40, §4º, I) e revisto a cada 10 anos (art. 40, §3º). Com ele, o zoneamento vira lei: indústria, curral, aterro e moradia passam a ter zona certa (veja a visão 🗺️ Zoneamento).',
    obrigatorio: c => c.pop >= PORTE_PLANO || (s.turismo && s.turismo.turistas >= 40) || lotesEmAPP().length >= 4,
    motivo: c => c.pop >= PORTE_PLANO ? 'a cidade passou do porte de 20 mil habitantes' : (s.turismo && s.turismo.turistas >= 40) ? 'a cidade é turística (art. 41, IV)' : 'há ocupação em área de risco (art. 41, VI)' },
  mobilidade: { nome: 'Plano de Mobilidade Urbana', icone: '🚲', custo: 80,
    lei: 'Cidades com mais de 20 mil habitantes devem ter Plano de Mobilidade Urbana integrado ao Plano Diretor, priorizando pedestres, bicicletas e transporte coletivo (Lei 12.587/2012, arts. 6º, II, e 24, §1º).',
    obrigatorio: c => c.pop >= PORTE_PLANO, motivo: () => 'a cidade passou do porte de 20 mil habitantes' },
};
const planoAprovado = k => !!(s.planos && s.planos[k] && s.planos[k].fase === 'aprovado');
function elaborarPlano(k) {
  const pl = PLANOS[k]; s.planos = s.planos || {};
  if (s.dinheiro < pl.custo) { toast(faltaCaixa(pl.custo)); return false; }
  s.dinheiro -= pl.custo;
  s.planos[k] = { fase: 'elaborando', mes: s.mes };
  registrar(`${pl.icone} Começou a elaboração do <b>${pl.nome}</b>, com audiências públicas nos bairros (Estatuto da Cidade, art. 40, §4º). Em 2 meses ele vai à Câmara.`);
  return true;
}

/* ── 7. Servidores públicos e concurso ────────────────────────────────────── */
const PUBLICOS_EXTRA = ['prefeitura'];
function servidoresNecessarios() {
  return s.mapa.reduce((t, l) => {
    const p = l && PREDIOS[l.tipo];
    if (!p || p.cat === 'enfeite' || p.via) return t;
    const publico = p.servico || PUBLICOS_EXTRA.includes(l.tipo) || (typeof OBRAS_PUBLICAS !== 'undefined' && OBRAS_PUBLICAS.includes(l.tipo));
    return t + (publico ? 2 * ((l.nivel || 1)) : 0);
  }, 0);
}
const servidoresAtivos = () => (s.quadro ? s.quadro.serv + ((s.quadro.temp && s.quadro.tempAte >= s.mes) ? s.quadro.temp : 0) : 0);
// serviços com menos servidores que o necessário atendem menos gente (até a metade)
function fatorQuadro() {
  if (!s.quadro) return 1;
  const need = servidoresNecessarios();
  return need <= servidoresAtivos() ? 1 : Math.max(.5, servidoresAtivos() / need);
}
function abrirConcurso(vagas) {
  const custo = 10 + vagas * 4;
  if (s.quadro.concurso) { toast('📝 Já há um concurso em andamento.'); return false; }
  if (s.dinheiro < custo) { toast(faltaCaixa(custo)); return false; }
  s.dinheiro -= custo;
  s.quadro.concurso = { vagas, fim: s.mes + 2 };
  registrar(`📝 Edital de <b>concurso público</b> publicado: ${vagas} vagas (CF, art. 37, II). Provas e nomeação em 2 meses. Custo: 💰 ${custo}.`);
  return true;
}
function contratarTemporarios(n) {
  const legitimo = !!s.quadro.concurso || (s.alagados && s.alagados.mes >= s.mes - 1);
  s.quadro.temp = n; s.quadro.tempAte = s.mes + 6;
  if (legitimo) registrar(`🧾 ${n} servidores temporários contratados por até 6 meses para necessidade temporária de excepcional interesse público (CF, art. 37, IX), enquanto ${s.quadro.concurso ? 'o concurso não termina' : 'durar a emergência'}.`);
  else {
    s.reputacao = Math.max(-30, (s.reputacao || 0) - 3); s.quadro.irregular = (s.quadro.irregular || 0) + 1;
    registrar(`⚠️ ${n} temporários contratados sem concurso e sem emergência: o Tribunal de Contas apontou burla ao concurso público (CF, art. 37, II e IX). Felicidade −3.`);
  }
}

/* ── 8. Concessões ────────────────────────────────────────────────────────── */
const CONCESSOES = {
  onibus: { nome: 'Transporte coletivo', icone: '🚌', tipos: ['terminal', 'pontoOnibus', 'pontoAcessivel'], outorga: 150,
    lei: 'O município pode conceder o transporte coletivo a uma empresa escolhida por licitação (CF, art. 175; Lei 8.987/1995, arts. 2º, II, e 14). A empresa cobra a tarifa do contrato e deve prestar serviço adequado (art. 6º); a prefeitura fiscaliza (art. 29).' },
  saneamento: { nome: 'Água e esgoto', icone: '🚰', tipos: ['estacaoAgua', 'esgoto'], outorga: 250,
    lei: 'O saneamento pode ser concedido por licitação, com metas de atender 99% da população com água e 90% com esgoto até 2033 (Lei 11.445/2007, art. 11-B, incluído pelo Marco do Saneamento, Lei 14.026/2020).' },
};
const concessaoDe = tipo => Object.keys(CONCESSOES).find(k => s.concessoes && s.concessoes[k] && CONCESSOES[k].tipos.includes(tipo));
// a concessionária assume metade da manutenção dos prédios do serviço concedido
const fatorConcessao = tipo => (concessaoDe(tipo) ? .5 : 1);

/* ── 9. Contas: mínimos constitucionais ───────────────────────────────────── */
// 25% da receita de impostos em educação (CF, art. 212) e 15% em saúde (CF, art. 198, §2º, III; LC 141/2012, art. 7º)
function minimosConstitucionais(c) {
  const base = Math.max(1, c.renda + c.repasses.fpm);
  const gasto = servico => s.mapa.reduce((t, l) => {
    const p = l && PREDIOS[l.tipo];
    return t + (p && p.servico === servico ? p.efeito.manutencao * multManut(l) * fatorConcessao(l.tipo) : 0);
  }, 0);
  const edu = gasto('educacao') / base, sau = gasto('saude') / base;
  return { base: Math.round(base), edu, sau, eduOk: edu >= .25, sauOk: sau >= .15 };
}

/* ── Hooks usados por calcular() (jogo.js) ────────────────────────────────── */
// Felicidade: + planos e patrimônio; − lixo sem destino, planos atrasados e ordem judicial descumprida
function ajusteFelicidadeGestao(pop) {
  let v = 0;
  if (pop >= 80) { const r = residuos(pop); v -= Math.min(5, (r.semDestino / Math.max(1, pop)) * 6); }
  Object.keys(PLANOS).forEach(k => {
    if (planoAprovado(k)) v += 2;
    else if (s.planos && s.planos.obrigDesde && s.planos.obrigDesde[k] && s.mes - s.planos.obrigDesde[k] > 6) v -= 3;
  });
  v += Math.min(4, s.mapa.filter(t => t && t.tombado).length);
  if (s.ordem && s.ordem.prazo < s.mes) v -= 2;
  return v;
}
// IPTU progressivo no tempo sobre o imóvel ocioso notificado (CF, art. 182, §4º, II; Estatuto da Cidade, art. 7º)
function receitaGestao() {
  return s.mapa.reduce((t, l) => t + (l && l.ocioso && l.ocioso.fase === 'progressivo' ? Math.min(30, 6 * (s.mes - l.ocioso.desdeProg + 1)) : 0), 0);
}

/* ── 10. Dilemas de gestão (chegam no balão da Prefeitura) ────────────────── */
// certo: o que a lei manda. efeito errado: multa (💰) e felicidade (rep).
const DILEMAS_GESTAO = [
  { id: 'laiObra', area: 'Direito Administrativo', titulo: 'Quanto custou a praça?', quem: '🙋 Jornalista do bairro',
    texto: 'Fiz um pedido pela Lei de Acesso à Informação: quero o contrato e o valor pago na reforma da praça. O assessor disse que é "documento interno".',
    ops: ['Negar: contrato é documento interno da prefeitura', 'Entregar em até 20 dias: contratos e gastos públicos são informação pública', 'Só entregar se ele explicar por que quer saber'], c: 1,
    exp: 'A regra é a publicidade e o sigilo é exceção. O pedido deve ser respondido em até 20 dias, prorrogáveis por mais 10, e é proibido exigir os motivos do pedido.', base: 'Lei 12.527/2011, arts. 3º, I, 10, §3º, e 11, §§1º e 2º', multa: 30, lai: true },
  { id: 'laiSalario', area: 'Direito Administrativo', titulo: 'Salários no portal', quem: '👩‍💼 Sindicato dos servidores',
    texto: 'A prefeitura vai publicar no Portal da Transparência o salário de cada servidor, com o nome. Isso viola a privacidade, não?',
    ops: ['Viola: tirem tudo do ar', 'Pode publicar: o STF decidiu que é legítimo divulgar a remuneração dos servidores com o nome', 'Só pode publicar a média, sem nomes'], c: 1,
    exp: 'É legítima a publicação, inclusive em sítio eletrônico, dos nomes dos servidores e do valor dos vencimentos (STF, Tema 483, ARE 652.777). Dados como CPF e endereço continuam protegidos.', base: 'STF, ARE 652.777 (Tema 483); Lei 12.527/2011, art. 8º', multa: 0, lai: true },
  { id: 'nepotismo', area: 'Direito Administrativo', titulo: 'O sobrinho competente', quem: '👨 Seu irmão',
    texto: 'Meu filho acabou de se formar. Nomeia ele como assessor no seu gabinete? É um cargo em comissão, ninguém vai reparar.',
    ops: ['Nomear: cargo em comissão é de livre nomeação', 'Não nomear: nomear parente até o 3º grau para cargo em comissão é nepotismo', 'Nomear no gabinete de um vereador amigo, em troca'], c: 1,
    exp: 'Nomear cônjuge ou parente até o 3º grau da autoridade para cargo em comissão viola a Constituição, e a troca de nomeações ("nepotismo cruzado") também.', base: 'STF, Súmula Vinculante 13; CF, art. 37, caput', multa: 80 },
  { id: 'propina', area: 'Direito Administrativo', titulo: 'Um presente da construtora', quem: '🧑‍💼 Dono de uma construtora',
    texto: 'Se a minha empresa ganhar a licitação da escola, deixo um carro novo na sua garagem. Ninguém precisa saber.',
    ops: ['Aceitar: a escola sai do mesmo jeito', 'Recusar e comunicar ao Ministério Público', 'Recusar, mas deixar a empresa participar como se nada tivesse acontecido'], c: 1,
    exp: 'Receber vantagem para favorecer alguém é improbidade que gera enriquecimento ilícito (perda do cargo e dos bens, multa e suspensão dos direitos políticos) e crime de corrupção passiva. A tentativa de frustrar a licitação também é crime.', base: 'Lei 8.429/1992, art. 9º, I; Código Penal, arts. 317 e 337-F', multa: 300, grave: true },
  { id: 'fracionar', area: 'Licitações e contratos', titulo: 'Compra em pedacinhos', quem: '🧾 Secretário de Compras',
    texto: 'Precisamos de 300 computadores para as escolas. Que tal comprar em 10 notas pequenas, cada uma abaixo do limite, e assim dispensar a licitação?',
    ops: ['Boa ideia: é mais rápido', 'Não: dividir a compra para fugir da licitação é proibido; faz-se uma licitação (pode ser por lotes)', 'Comprar tudo de uma vez sem licitação, por urgência'], c: 1,
    exp: 'Os limites de dispensa somam todas as compras do mesmo objeto no ano: fracionar a despesa para fugir da licitação é ilegal e pode ser improbidade.', base: 'Lei 14.133/2021, art. 75, §1º; Lei 8.429/1992, art. 10, VIII', multa: 120 },
  { id: 'creche', area: 'Direito da Criança e do Adolescente', titulo: 'Vaga na creche', quem: '👩‍🍼 Mãe de um bebê de 2 anos',
    texto: 'Volto a trabalhar mês que vem e não tem vaga na creche do bairro. Disseram que é "fila de espera, sem previsão".',
    ops: ['É fila: ela precisa esperar', 'Garantir a vaga, em creche pública ou conveniada perto de casa: é dever do município e pode ser cobrado na Justiça', 'Dar a vaga só se ela provar que é pobre'], c: 1,
    exp: 'A educação infantil em creche e pré-escola é direito da criança e dever do Estado, que pode ser exigido judicialmente, e o município responde por ela.', base: 'CF, arts. 208, IV, e 211, §2º; STF, Tema 548 (RE 1.008.166)', multa: 60, ordem: 'creche' },
  { id: 'procon', area: 'Direito do Consumidor', titulo: 'Geladeira com defeito', quem: '🧊 Consumidora',
    texto: 'Comprei uma geladeira que parou em 10 dias. A loja diz que é só com a fábrica e não troca. A prefeitura pode fazer algo?',
    ops: ['Não: é briga entre particulares', 'Sim: o Procon municipal pode fiscalizar e multar, e a loja responde junto com a fábrica pelo defeito', 'Só se ela tiver guardado a caixa'], c: 1,
    exp: 'Loja e fabricante respondem juntos pelo vício do produto; se não for consertado em 30 dias, o consumidor escolhe troca, devolução do dinheiro ou abatimento. O município, pelo Procon, fiscaliza e aplica sanções.', base: 'CDC, arts. 18 e 55; Decreto 2.181/1997, art. 4º', multa: 0 },
  { id: 'fundeb', area: 'Direito Financeiro', titulo: 'Show com verba da escola', quem: '🎤 Secretário de Eventos',
    texto: 'Sobrou dinheiro do Fundeb. Dá para pagar o show de aniversário da cidade, que todo mundo adora!',
    ops: ['Pagar o show: é para a população', 'Não: o Fundeb só pode ser usado em educação básica, e 70% vai para os profissionais da educação', 'Pagar e devolver depois, se der'], c: 1,
    exp: 'Os recursos do Fundeb são vinculados à manutenção e ao desenvolvimento da educação básica; pelo menos 70% pagam os profissionais da educação. Desviar a finalidade é ilegal e pode ser improbidade.', base: 'Lei 14.113/2020, arts. 25 e 26; CF, art. 212-A', multa: 150 },
  { id: 'terreno', area: 'Licitações e contratos', titulo: 'Doação para a fábrica', quem: '🏭 Empresário amigo',
    texto: 'Me doa aquele terreno da prefeitura perto da avenida? Em troca, eu gero empregos. Sem papelada, a gente se entende.',
    ops: ['Doar: emprego é tudo', 'Só com lei autorizando, interesse público justificado, avaliação e licitação (ou caso que a lei dispense)', 'Doar e registrar no nome de um parente dele'], c: 1,
    exp: 'Bens públicos imóveis só podem ser alienados com interesse público justificado, autorização em lei, avaliação prévia e licitação, salvo as exceções da lei.', base: 'Lei 14.133/2021, art. 76, I', multa: 120 },
  { id: 'lgpd', area: 'Direito Digital', titulo: 'Vazaram os dados dos alunos', quem: '💻 Técnico de TI',
    texto: 'Um hacker copiou a planilha com nomes, endereços e notas dos alunos da rede municipal. Abafamos o caso?',
    ops: ['Abafar para não ter escândalo', 'Comunicar a ANPD e as famílias em prazo razoável e corrigir a falha', 'Apagar a planilha e fingir que não existia'], c: 1,
    exp: 'O controlador deve comunicar à Autoridade Nacional de Proteção de Dados e aos titulares o incidente que possa causar risco ou dano relevante, informando as medidas tomadas.', base: 'Lei 13.709/2018 (LGPD), art. 48', multa: 80 },
  { id: 'estavel', area: 'Direito Administrativo', titulo: 'Servidor crítico', quem: '😠 Seu chefe de gabinete',
    texto: 'Aquele servidor concursado criticou a prefeitura nas redes sociais. Demite ele amanhã!',
    ops: ['Demitir: quem manda é a prefeitura', 'Não: o servidor estável só perde o cargo por sentença, processo administrativo com ampla defesa ou avaliação de desempenho', 'Transferir ele para longe, como castigo'], c: 1,
    exp: 'O servidor estável só perde o cargo por sentença transitada em julgado, processo administrativo com ampla defesa ou avaliação periódica de desempenho. Remoção como castigo é desvio de finalidade.', base: 'CF, art. 41, §1º; CF, art. 5º, IV e LV', multa: 60 },
  { id: 'tarifa', area: 'Direito Administrativo', titulo: 'Tarifa nas alturas', quem: '🚌 Concessionária de ônibus', requer: () => s.concessoes && s.concessoes.onibus,
    texto: 'A partir de segunda a passagem sobe 40%. Os custos aumentaram e a gente decide.',
    ops: ['Tudo bem: a empresa é que sabe', 'Não: a tarifa é fixada no contrato e só muda pelas regras de reajuste e revisão, com a prefeitura analisando', 'Aceitar se a empresa doar para a festa da cidade'], c: 1,
    exp: 'A tarifa do serviço concedido é fixada pelo preço da proposta vencedora e preservada pelas regras de revisão do contrato; a concessionária não pode aumentá-la por conta própria.', base: 'Lei 8.987/1995, arts. 9º e 29, V', multa: 0 },
];
function gerarDilemaGestao() {
  const pref = prefeituraLote();
  if (pref < 0 || s.pendentes.length >= MAX_PENDENTES || s.pendentes.some(p => p.gest)) return null;
  s.dilemasVistos = s.dilemasVistos || [];
  let lista = DILEMAS_GESTAO.filter(d => !s.dilemasVistos.includes(d.id) && (!d.requer || d.requer()));
  if (!lista.length) { s.dilemasVistos = []; lista = DILEMAS_GESTAO.filter(d => !d.requer || d.requer()); }
  const d = lista[Math.floor(Math.random() * lista.length)];
  s.dilemasVistos.push(d.id);
  const pend = { gest: 'dilema', d: d.id, tile: pref, expira: s.mes + 2 };
  s.pendentes.push(pend);
  return pend;
}
function efeitoDilema(d, certo) {
  s.gestao = s.gestao || { certos: 0, erros: 0 };
  if (certo) { s.gestao.certos++; s.reputacao = Math.min(30, (s.reputacao || 0) + 2); ganharXp(15); if (d.lai) s.gestao.lai = (s.gestao.lai || 0) + 1; return '✅ Decisão dentro da lei! +15 XP e a população confia mais na prefeitura.'; }
  s.gestao.erros++;
  s.reputacao = Math.max(-30, (s.reputacao || 0) - (d.grave ? 8 : 3));
  if (d.multa) s.dinheiro -= d.multa;
  if (d.ordem === 'creche') {
    s.ordem = { tipo: 'creche', prazo: s.mes + 6, creches: conta(s, 'creche') };
    return '⚖️ A mãe foi à Justiça e o juiz mandou o município garantir a vaga: construa uma 🧸 creche em até 6 meses, ou a cidade paga multa todo mês.';
  }
  return `❌ ${d.grave ? 'O Ministério Público abriu ação de improbidade.' : 'Decisão ilegal.'}${d.multa ? ` A cidade pagou 💰 ${d.multa} (multa e ressarcimento).` : ''} A confiança caiu.`;
}
function abrirDilemaGestao(pend) {
  if (pend.gest === 'ocioso') return abrirOcioso(pend.tile, pend);
  const d = DILEMAS_GESTAO.find(x => x.id === pend.d);
  if (!d) { s.pendentes = s.pendentes.filter(x => x !== pend); render(); return; }
  const ordem = embaralhar(d.ops.map((t, i) => ({ t, i })));
  som('clique');
  abrirModal(`<div class="cab-modal" style="--cor:#5E35B1"><span class="icone-grande">🏛️</span>
      <div><small>Gestão da prefeitura · ${d.area}</small><h2>${d.titulo}</h2></div></div>
    <blockquote class="fala"><b>${d.quem}</b>${d.texto}</blockquote>
    <p class="pergunta">O que você decide?</p>${htmlOpcoes(ordem, 'k', d.c)}<div id="feedback"></div>`, cx => {
    cx.querySelectorAll('.opcao').forEach(b => b.onclick = () => {
      const certo = +b.dataset.k === d.c;
      registrarDesempenho(d.area, 'caso', certo);
      cx.querySelectorAll('.opcao').forEach(o => { o.disabled = true; if (+o.dataset.k === d.c) o.classList.add('certa'); });
      if (!certo) { b.classList.add('errada'); agendarRevisao({ t: 'gest', k: d.id }); }
      som(certo ? 'certo' : 'erro');
      s.pendentes = s.pendentes.filter(x => x !== pend);
      const titulo = efeitoDilema(d, certo);
      registrar(`🏛️ ${d.titulo}: ${titulo} <i>⚖️ ${d.base}</i>`);
      cx.querySelector('#feedback').innerHTML = `<div class="explicacao ${certo ? 'ok' : 'erro'}"><b>${titulo}</b> ${d.exp}<small class="base">📌 ${d.base}</small></div>
        <div class="botoes"><button class="btn primario" id="m-ok">Voltar à cidade</button></div>`;
      cx.querySelector('#m-ok').onclick = () => { fecharModal(); verificarMissoes(); render(); };
      cx.querySelector('#m-ok').focus();
    });
  });
}
// a revisão espaçada também traz os dilemas de gestão que o jogador errou
const perguntaDaRevisaoBase = perguntaDaRevisao;
perguntaDaRevisao = r => {
  if (r.t !== 'gest') return perguntaDaRevisaoBase(r);
  const d = DILEMAS_GESTAO.find(x => x.id === r.k);
  return d && { area: d.area, p: `${d.titulo}: ${d.texto}`, ops: d.ops, c: d.c, exp: `${d.exp} (${d.base})` };
};

/* ── 11. Imóvel ocioso: função social da propriedade ─────────────────────── */
function gerarOcioso(c) {
  if (c.pop < 60 || s.mapa.some(l => l && l.ocioso) || s.pendentes.length >= MAX_PENDENTES) return null;
  const candidatos = s.mapa.map((l, i) => (l && ['economia', 'moradia'].includes((PREDIOS[l.tipo] || {}).cat) && l.tipo !== 'reurb' && !l.tombado && ehPrivado(i) && funciona(i) ? i : -1)).filter(i => i >= 0);
  if (candidatos.length < 6) return null;
  const i = candidatos[Math.floor(Math.random() * candidatos.length)];
  s.mapa[i].ocioso = { fase: 'abandonado', desde: s.mes };
  const pend = { gest: 'ocioso', tile: i, expira: s.mes + 3 };
  s.pendentes.push(pend);
  registrar(`🏚️ O dono de ${PREDIOS[s.mapa[i].tipo].icone} ${PREDIOS[s.mapa[i].tipo].nome} abandonou o imóvel, que está vazio e sem uso. Os vizinhos reclamam.`);
  return pend;
}
function abrirOcioso(i, pend) {
  const t = s.mapa[i];
  if (!t || !t.ocioso) { if (pend) s.pendentes = s.pendentes.filter(x => x !== pend); render(); return; }
  const p = PREDIOS[t.tipo], f = t.ocioso.fase, valor = indenizacao(i), plano = planoAprovado('diretor');
  const fases = {
    abandonado: 'O imóvel está vazio e sem uso, em área com toda a infraestrutura.',
    notificado: `O dono foi notificado em ${nomeMes(t.ocioso.notificado)} e tem prazo para dar uso ao imóvel.`,
    progressivo: `O dono não cumpriu a notificação: paga <b>IPTU progressivo no tempo</b> há ${s.mes - t.ocioso.desdeProg + 1} mês(es) (💰 ${Math.min(30, 6 * (s.mes - t.ocioso.desdeProg + 1))}/mês).`,
  };
  const opcoes = f === 'abandonado'
    ? [['notificar', '📨 Notificar o dono para usar ou construir (parcelamento, edificação ou utilização compulsórios)'],
       ['desapropriar', `💰 Desapropriar já, pagando indenização em dinheiro (💰 ${fmt(valor)})`],
       ['confiscar', '🚜 Tomar o imóvel e demolir sem pagar nada']]
    : f === 'progressivo' && s.mes - t.ocioso.desdeProg >= 4
      ? [['titulos', '📜 Desapropriar com pagamento em títulos da dívida pública (sanção pelo descumprimento)']] : [];
  som('clique');
  abrirModal(`<div class="cab-modal" style="--cor:#6D4C41"><span class="icone-grande">🏚️</span>
      <div><small>Função social da propriedade · ${p.icone} ${p.nome}</small><h2>Imóvel ocioso</h2></div></div>
    <p>${fases[f]}</p>
    <p class="nota">⚖️ A propriedade urbana cumpre sua função social quando atende ao Plano Diretor. Para o imóvel não usado, a Constituição prevê, nesta ordem: parcelamento ou edificação compulsórios, IPTU progressivo no tempo e desapropriação paga com títulos (CF, art. 182, §4º; Estatuto da Cidade, arts. 5º a 8º). ${plano ? '✅ A cidade tem Plano Diretor aprovado.' : '⚠️ Esses instrumentos exigem <b>Plano Diretor</b> e lei específica: a cidade ainda não tem.'}</p>
    ${opcoes.length ? `<div class="opcoes">${opcoes.map(([k, t]) => `<button class="opcao" data-op="${k}">${t}</button>`).join('')}</div>` : '<p class="nota">Por enquanto, é aguardar o prazo correr.</p>'}
    <div id="feedback"></div><div class="botoes" id="m-rodape"><button class="btn" id="m-fechar">Fechar</button></div>`, cx => {
    cx.querySelector('#m-fechar').onclick = fecharModal;
    cx.querySelectorAll('[data-op]').forEach(b => b.onclick = () => {
      const op = b.dataset.op;
      let certo = true, texto;
      if (op === 'notificar') {
        if (!plano) { certo = false; texto = '📋 Sem Plano Diretor, a notificação não vale: primeiro aprove o Plano Diretor no 🏛️ painel de Gestão (CF, art. 182, §4º).'; }
        else { t.ocioso.fase = 'notificado'; t.ocioso.notificado = s.mes; texto = '📨 Dono notificado (Estatuto da Cidade, art. 5º). Se não der uso ao imóvel no prazo, passa a pagar IPTU progressivo.'; }
      } else if (op === 'desapropriar') {
        if (s.dinheiro < valor) { toast(faltaCaixa(valor)); return; }
        s.dinheiro -= valor; delete t.ocioso; t.publico = true; texto = `💰 Imóvel desapropriado com indenização prévia e justa (CF, art. 5º, XXIV). Agora ele é da cidade e volta a ter uso.`;
      } else if (op === 'titulos') {
        delete t.ocioso; t.publico = true; ganharXp(15); texto = '📜 Imóvel desapropriado com títulos da dívida pública, resgatáveis em até 10 anos (Estatuto da Cidade, art. 8º). Ele vai virar moradia popular.';
      } else {
        certo = false; const multa = Math.round(valor * 1.5);
        s.dinheiro -= multa; s.reputacao = Math.max(-30, (s.reputacao || 0) - 4); delete t.ocioso; s.mapa[i] = null;
        texto = `❌ Confisco! O dono foi à Justiça e a cidade teve de pagar 💰 ${fmt(multa)} de indenização, juros e honorários. A propriedade é garantida e só se perde com o devido processo e indenização (CF, art. 5º, XXII e XXIV).`;
      }
      registrarDesempenho('Direito Urbanístico', 'caso', certo);
      if (pend) s.pendentes = s.pendentes.filter(x => x !== pend);
      registrar(`🏚️ ${texto}`); som(certo ? 'certo' : 'erro');
      cx.querySelectorAll('[data-op]').forEach(o => { o.disabled = true; });
      cx.querySelector('#feedback').innerHTML = `<div class="explicacao ${certo ? 'ok' : 'erro'}">${texto}</div>`;
      render();
    });
  });
}
function avancarOciosos() {
  s.mapa.forEach((t, i) => {
    if (!t || !t.ocioso) return;
    const o = t.ocioso, p = PREDIOS[t.tipo];
    if (o.fase === 'notificado' && s.mes - o.notificado >= 2) {
      if (Math.random() < .5) { delete t.ocioso; registrar(`🏗️ Depois da notificação, o dono voltou a usar ${p.icone} ${p.nome}. A função social da propriedade venceu!`); }
      else { o.fase = 'progressivo'; o.desdeProg = s.mes; registrar(`📈 O dono de ${p.icone} ${p.nome} não cumpriu a notificação: começa o IPTU progressivo no tempo (Estatuto da Cidade, art. 7º).`); }
    } else if (o.fase === 'progressivo' && Math.random() < .25) {
      delete t.ocioso; registrar(`🏗️ Com o IPTU progressivo pesando, o dono voltou a usar ${p.icone} ${p.nome}.`);
    }
  });
}

/* ── 12. Conquistas ───────────────────────────────────────────────────────── */
const CONQUISTAS = [
  ['ponte', '🌉', 'Ligando margens', 'Construir uma ponte local.', () => conta(s, 'ponteLocal') > 0],
  ['cem', '👨‍👩‍👧', 'Vila', 'Chegar a 100 moradores.', c => c.pop >= 100],
  ['quinhentos', '🏙️', 'Cidade grande', 'Chegar a 500 moradores.', c => c.pop >= 500],
  ['atendida', '✅', 'Ninguém para trás', 'Ter 60+ moradores e todos os serviços atendendo todo mundo.', c => c.pop >= 60 && !c.faltas.length],
  ['contas', '🧾', 'Contas aprovadas', 'Receber parecer favorável do Tribunal de Contas.', () => (s.contasAnuais || []).some(x => x.ok)],
  ['minimos', '📚', 'Prioridade absoluta', 'Aplicar 25% em educação e 15% em saúde.', c => { const m = minimosConstitucionais(c); return c.pop >= 30 && m.eduOk && m.sauOk; }],
  ['planoDiretor', '🗺️', 'Cidade planejada', 'Aprovar o Plano Diretor.', () => planoAprovado('diretor')],
  ['mobilidade', '🚲', 'Pé, bike e ônibus', 'Aprovar o Plano de Mobilidade Urbana.', () => planoAprovado('mobilidade')],
  ['mata', '🌿', 'Margem verde', 'Plantar 5 matas ciliares.', () => conta(s, 'mataCiliar') >= 5],
  ['appLivre', '🏞️', 'Rio respeitado', 'Ter 60+ moradores e nenhum prédio irregular na margem do rio.', c => c.pop >= 60 && !lotesEmAPP().length],
  ['patrimonio', '🏛️', 'Memória da cidade', 'Tombar um prédio histórico.', () => s.mapa.some(t => t && t.tombado)],
  ['concurso', '📝', 'Mérito', 'Nomear servidores aprovados em concurso público.', () => !!(s.quadro && s.quadro.concursos)],
  ['transparencia', '🔎', 'Transparência', 'Responder corretamente a um pedido pela Lei de Acesso à Informação.', () => !!(s.gestao && s.gestao.lai)],
  ['fichaLimpa', '⚖️', 'Ficha limpa', 'Tomar 5 decisões de gestão dentro da lei, sem nenhuma errada.', () => !!(s.gestao && s.gestao.certos >= 5 && !s.gestao.erros)],
  ['lixoZero', '♻️', 'Lixo no lugar certo', 'Ter 80+ moradores, aterro sanitário e coleta seletiva dando conta de todo o lixo.', c => c.pop >= 80 && conta(s, 'ecoponto') > 0 && residuos(c.pop).semDestino === 0],
  ['concessao', '🤝', 'Parceria pública', 'Conceder um serviço público por licitação.', () => !!(s.concessoes && Object.keys(s.concessoes).length)],
  ['cenario', '🏆', 'Missão cumprida', 'Vencer um cenário-desafio.', () => !!(s.cenario && s.cenario.vencido)],
];
function verificarConquistas(c = calcular()) {
  s.conquistas = s.conquistas || {};
  CONQUISTAS.forEach(([id, ic, nome, , ok]) => {
    if (s.conquistas[id]) return;
    let feito = false; try { feito = ok(c); } catch (e) { feito = false; }
    if (!feito) return;
    s.conquistas[id] = s.mes; ganharXp(15);
    registrar(`${ic} Conquista: <b>${nome}</b>!`);
    setTimeout(() => { toast(`${ic} Conquista: ${nome}!`, true); confete(35); }, 700);
  });
}
const verificarExtrasBase = verificarExtras;
verificarExtras = () => { verificarExtrasBase(); try { verificarConquistas(); } catch (e) { console.warn('conquistas', e); } };

/* ── 13. Cenários-desafio ─────────────────────────────────────────────────── */
const CENARIOS = {
  livre: { nome: 'Cidade livre', icone: '🏙️', texto: 'Comece do zero, no seu ritmo.' },
  endividada: { nome: 'Cidade endividada', icone: '💸', meses: 12, texto: 'A gestão anterior deixou o caixa no vermelho. Meta: em 12 meses, terminar com 💰 500 ou mais.',
    lei: 'Lei de Responsabilidade Fiscal (LC 101/2000): equilíbrio das contas e limites para a dívida.', meta: () => s.dinheiro >= 500 },
  alagado: { nome: 'Bairro alagado', icone: '🌊', meses: 18, texto: 'Famílias moram na margem do rio e o verão é de temporais. Meta: em 18 meses, nenhuma moradia na margem (APP) e 3 matas ciliares.',
    lei: 'Código Florestal, art. 4º; Lei 12.608/2012 (Defesa Civil); Lei 13.465/2017 (REURB e realocação em área de risco).', meta: () => !lotesEmAPP().some(i => RESIDENCIAIS.includes(s.mapa[i].tipo)) && conta(s, 'mataCiliar') >= 3 },
  saneamento: { nome: 'Cidade sem saneamento', icone: '🚱', meses: 12, texto: 'A cidade cresceu sem água tratada nem esgoto. Meta: em 12 meses, água e esgoto atendendo 90% dos moradores.',
    lei: 'Marco do Saneamento (Lei 14.026/2020): 99% com água e 90% com esgoto até 2033.', meta: c => ['agua', 'esgoto'].every(k => c.cobertura[k].total >= 1 && c.cobertura[k].atendidos / c.cobertura[k].total >= .9) },
};
function lotesLivresCentro(filtro) {
  const ac = mapaDeAcesso();
  return s.mapa.map((l, i) => (!l && s.bairros[bairroDe(i).id] && temAcesso(i, ac) && filtro(i) ? i : -1)).filter(i => i >= 0);
}
function aplicarCenario(id) {
  const ce = CENARIOS[id];
  if (!ce || id === 'livre') return;
  s.cenario = { id, ate: s.mes + ce.meses };
  s.licencas.casa = true;
  if (id === 'endividada') {
    lotesLivresCentro(i => !emAPP(i)).slice(0, 8).forEach(i => { s.mapa[i] = { tipo: 'casa' }; });
    s.dinheiro = -300;
  }
  if (id === 'alagado') {
    // as famílias da margem: libera um bairro com rio e ocupa a beira
    BAIRROS.forEach(b => { s.bairros[b.id] = true; });
    const ac = mapaDeAcesso();
    s.mapa.map((l, i) => (!l && emAPP(i) && temAcesso(i, ac) ? i : -1)).filter(i => i >= 0).slice(0, 6).forEach(i => { s.mapa[i] = { tipo: 'casa' }; });
    s.dinheiro = 1400;
  }
  if (id === 'saneamento') {
    lotesLivresCentro(i => !emAPP(i)).slice(0, 14).forEach(i => { s.mapa[i] = { tipo: 'casa' }; });
    s.dinheiro = 1500;
  }
  registrar(`${ce.icone} Cenário <b>${ce.nome}</b>: ${ce.texto} <i>⚖️ ${ce.lei}</i>`);
}
function verificarCenario(c) {
  const ce = s.cenario && CENARIOS[s.cenario.id];
  if (!ce || s.cenario.vencido || s.cenario.perdido) return;
  if (ce.meta(c)) {
    s.cenario.vencido = s.mes; ganharXp(80); s.dinheiro += 300;
    registrar(`🏆 Cenário <b>${ce.nome}</b> vencido! +80 XP e 💰 300 de bônus.`);
    setTimeout(() => { toast(`🏆 Cenário vencido: ${ce.nome}!`, true); confete(90); som('nivel'); }, 800);
  } else if (s.mes > s.cenario.ate) {
    s.cenario.perdido = s.mes;
    registrar(`⏱️ O prazo do cenário <b>${ce.nome}</b> acabou sem a meta. A cidade segue: dá para continuar governando.`);
  }
}

/* ── 14. Índice de gestão legal (entra no painel da cidade e no ranking da turma) ── */
function indiceGestao(c = calcular()) {
  const m = minimosConstitucionais(c), r = residuos(c.pop), app = lotesEmAPP().length;
  const obrig = Object.keys(PLANOS).filter(k => PLANOS[k].obrigatorio(c));
  const g = s.gestao || { certos: 0, erros: 0 }, decisoes = g.certos + g.erros;
  const partes = {
    contas: s.dinheiro >= 0 ? 20 : 5,
    minimos: c.pop < 30 ? 15 : (m.eduOk ? 10 : 10 * Math.min(1, m.edu / .25)) + (m.sauOk ? 10 : 10 * Math.min(1, m.sau / .15)),
    ambiente: Math.max(0, 15 - app * 3),
    residuos: c.pop < 80 ? 15 : Math.round(15 * r.ok),
    planos: obrig.length ? 15 * obrig.filter(planoAprovado).length / obrig.length : 15,
    decisoes: decisoes ? 15 * g.certos / decisoes : 10,
  };
  return Math.max(0, Math.min(100, Math.round(Object.values(partes).reduce((a, b) => a + b, 0))));
}

/* ── 15. Virada do mês ────────────────────────────────────────────────────── */
function migrarGestao() {
  if (!s.quadro) s.quadro = { serv: Math.max(20, servidoresNecessarios()) };
  s.planos = s.planos || {};
}
// c = conta do mês que terminou (proximoMes)
function aoPassarMesGestao(c) {
  migrarGestao();
  const q = s.quadro;
  // concurso: nomeação dos aprovados
  if (q.concurso && s.mes >= q.concurso.fim) {
    q.serv += q.concurso.vagas; q.concursos = (q.concursos || 0) + 1;
    registrar(`🎓 Nomeados ${q.concurso.vagas} servidores aprovados no concurso público. O concurso vale por até 2 anos, prorrogável uma vez (CF, art. 37, III).`);
    delete q.concurso;
  }
  if (q.temp && q.tempAte < s.mes) { registrar(`🧾 Acabou o contrato dos ${q.temp} servidores temporários.`); q.temp = 0; }
  // planos: obrigação, elaboração e votação na Câmara
  s.planos.obrigDesde = s.planos.obrigDesde || {};
  Object.entries(PLANOS).forEach(([k, pl]) => {
    const st = s.planos[k];
    if (pl.obrigatorio(c) && !planoAprovado(k) && !s.planos.obrigDesde[k]) {
      s.planos.obrigDesde[k] = s.mes;
      registrar(`${pl.icone} A cidade agora é obrigada a ter <b>${pl.nome}</b>: ${pl.motivo(c)}. Prazo para aprovar: 6 meses. Abra o 🏛️ painel de Gestão.`);
      setTimeout(() => toast(`${pl.icone} A cidade precisa de ${pl.nome}! Veja o painel 🏛️ Gestão.`, true), 1300);
    }
    if (st && st.fase === 'elaborando' && s.mes - st.mes >= 2) st.fase = 'camara';
    if (st && st.fase === 'camara') {
      if (conta(s, 'camara')) { st.fase = 'aprovado'; st.aprovado = s.mes; ganharXp(25); registrar(`${pl.icone} A Câmara aprovou e você sancionou a lei do <b>${pl.nome}</b>!`); }
      else if (!st.avisado) { st.avisado = true; registrar(`${pl.icone} O ${pl.nome} está pronto, mas precisa virar lei: construa a 🏛️ Câmara Municipal para votá-lo.`); }
    }
  });
  // ordem judicial da creche
  if (s.ordem && s.ordem.tipo === 'creche') {
    if (conta(s, 'creche') > s.ordem.creches) { registrar('🧸 Ordem judicial cumprida: a nova creche garante as vagas.'); s.ordem = null; }
    else if (s.mes > s.ordem.prazo) { s.dinheiro -= 40; registrar('⚖️ Ordem judicial descumprida: a cidade pagou 💰 40 de multa diária acumulada no mês. Construa uma 🧸 creche.'); }
  }
  avancarOciosos();
  // concessões: fiscalização anual das metas (em janeiro)
  const mesIdx = (s.mes - 1) % 12;
  if (mesIdx === 0) {
    if (s.concessoes && s.concessoes.saneamento) {
      const ok = ['agua', 'esgoto'].every(k => c.cobertura[k].total < 1 || c.cobertura[k].atendidos / c.cobertura[k].total >= .9);
      if (ok) registrar('🚰 Fiscalização da concessão de saneamento: metas de água e esgoto cumpridas.');
      else { s.dinheiro += 80; s.concessoes.saneamento.falhas = (s.concessoes.saneamento.falhas || 0) + 1; registrar(`🚰 A concessionária de saneamento não cumpriu as metas: pagou 💰 80 de multa contratual (Lei 8.987/1995, art. 29, II). ${s.concessoes.saneamento.falhas >= 2 ? 'Já dá para declarar a <b>caducidade</b> no painel de Gestão (art. 38).' : ''}`); }
    }
    tribunalDeContas(c);
  }
  verificarCenario(c);
  // eventos do mês
  if (Math.random() < .35) { const p = gerarDilemaGestao(); if (p) setTimeout(() => { som('alerta'); toast('🏛️ Uma decisão de gestão espera você no balão da Prefeitura.'); }, 1700); }
  if (Math.random() < .07) gerarOcioso(c);
  verificarConquistas();
}
function tribunalDeContas(c) {
  const m = minimosConstitucionais(c), motivos = [];
  if (s.dinheiro < 0) motivos.push('caixa no vermelho (LRF, LC 101/2000)');
  if (c.pop >= 30 && !m.eduOk) motivos.push(`só ${Math.round(m.edu * 100)}% em educação (mínimo 25%, CF art. 212)`);
  if (c.pop >= 30 && !m.sauOk) motivos.push(`só ${Math.round(m.sau * 100)}% em saúde (mínimo 15%, LC 141/2012)`);
  if (s.quadro && s.quadro.irregular) motivos.push('contratações sem concurso (CF, art. 37, II)');
  const ok = !motivos.length, ano = anoDe(s.mes) - 1;
  s.contasAnuais = (s.contasAnuais || []).concat([{ ano, ok, motivos }]).slice(-10);
  if (s.quadro) s.quadro.irregular = 0;
  s.reputacao = Math.max(-30, Math.min(30, (s.reputacao || 0) + (ok ? 3 : -4)));
  registrar(`🏛️ <b>Tribunal de Contas</b> — contas do Ano ${ano}: ${ok ? 'parecer <b>favorável</b>. Felicidade +3.' : `parecer <b>contrário</b>: ${motivos.join('; ')}. A Câmara julga as contas com base nesse parecer (CF, art. 31, §§1º e 2º). Felicidade −4.`}`);
}

/* ── 16. Na janela do prédio (abrirPredio) ────────────────────────────────── */
function extraPredio(i) {
  const t = s.mapa[i], p = PREDIOS[t.tipo], partes = [];
  if (ocupaAPP(i)) partes.push(`<p class="nota aviso">🌊 <b>Na margem do rio (APP).</b> Construído antes da regra, fica como área consolidada, mas alaga nos temporais. A 🦺 Defesa Civil e a 🌿 mata ciliar reduzem os estragos. <i>${LEI_APP}</i></p>`);
  if (t.tombado) partes.push(`<p class="nota">🏛️ <b>Patrimônio tombado</b> desde ${nomeMes(t.tombado)} do Ano ${anoDe(t.tombado)}: não pode ser demolido nem ampliado, e atrai 50% mais turistas (Decreto-Lei 25/1937, art. 17).</p>`);
  if (t.ocioso) partes.push(`<p class="nota aviso">🏚️ <b>Imóvel ocioso</b> (${t.ocioso.fase === 'abandonado' ? 'abandonado' : t.ocioso.fase === 'notificado' ? 'dono notificado' : 'IPTU progressivo'}): não tem moradores nem rende.</p>`);
  if (ehPrivado(i) && !t.ocioso) partes.push(`<p class="nota">🔑 Este imóvel já é de moradores ou de uma empresa. Para demolir, a prefeitura precisa <b>desapropriar</b>, pagando indenização de 💰 ${fmt(indenizacao(i))}. <i>${LEI_DESAPROPRIACAO}</i></p>`);
  const concedido = concessaoDe(t.tipo);
  if (concedido) partes.push(`<p class="nota">🤝 Serviço concedido (${CONCESSOES[concedido].nome}): a concessionária paga metade da manutenção.</p>`);
  const botoes = [podeTombar(i) && '<button class="btn" id="m-tombar">🏛️ Tombar como patrimônio</button>', t.ocioso && '<button class="btn" id="m-ocioso">🏚️ Tratar o imóvel ocioso</button>'].filter(Boolean);
  return partes.join('') + (botoes.length ? `<div class="botoes">${botoes.join('')}</div>` : '');
}
function aoAbrirPredio(i, cx) {
  const tb = cx.querySelector('#m-tombar');
  if (tb) tb.onclick = () => abrirModal(`<div class="cab-modal" style="--cor:#8D6E63"><span class="icone-grande">🏛️</span>
      <div><small>Patrimônio histórico e cultural</small><h2>Tombar ${PREDIOS[s.mapa[i].tipo].nome}?</h2></div></div>
    <p>O tombamento protege bens de valor histórico, artístico ou cultural. Depois de tombado, o prédio <b>não pode ser demolido, destruído ou descaracterizado</b>, e reformas dependem de autorização (Decreto-Lei 25/1937, arts. 17 e 18).</p>
    <p class="nota">No jogo: atrai 50% mais turistas e soma felicidade, mas não pode mais ser ampliado nem demolido. O município também pode proteger seu patrimônio (CF, arts. 23, III, 30, IX, e 216, §1º).</p>
    <div class="botoes"><button class="btn" id="m-nao">Cancelar</button><button class="btn primario" id="m-sim">🏛️ Tombar</button></div>`, c2 => {
    c2.querySelector('#m-nao').onclick = () => abrirPredio(i);
    c2.querySelector('#m-sim').onclick = () => { tombar(i); fecharModal(); render(); };
  });
  const oc = cx.querySelector('#m-ocioso');
  if (oc) oc.onclick = () => abrirOcioso(i, s.pendentes.find(x => x.gest === 'ocioso' && x.tile === i));
}
// texto da demolição quando é desapropriação
function textoDesapropriacao(i) {
  return `<p>Este imóvel é de moradores ou de uma empresa. Para demolir, a prefeitura precisa <b>desapropriar</b>: declarar a utilidade pública e pagar <b>antes</b> a indenização justa, em dinheiro: <b>💰 ${fmt(indenizacao(i))}</b>.</p><p class="nota">⚖️ ${LEI_DESAPROPRIACAO}</p>`;
}

/* ── 17. No painel de necessidades e nos balões ───────────────────────────── */
function blocosNecessidadesGestao(c) {
  const r = residuos(c.pop), app = lotesEmAPP(), partes = [];
  const pctR = r.lixo ? 1 - r.semDestino / r.lixo : 1;
  partes.push(`<li>
      <div class="nec-topo"><span>♻️ Resíduos sólidos</span><span>${r.lixo ? `${Math.round(pctR * 100)}% com destino certo` : '—'}</span></div>
      ${barraNecessidade(pctR)}
      <small>${fmt(r.lixo)} de lixo por mês: ${fmt(r.reciclado)} reciclado no ♻️ ecoponto, ${fmt(r.aterrado)} no aterro sanitário${r.semDestino ? `, <b>${fmt(r.semDestino)} jogado em lixão</b>` : ''}.</small>
      ${r.semDestino && c.pop >= 80 ? `<small class="lei">⚖️ Lixão a céu aberto é proibido; o lixo deve ir para reciclagem ou aterro sanitário (Lei 12.305/2010, arts. 9º e 47, II).</small>
      <div class="nec-acoes"><button class="chip" data-construir="${r.capAterro ? 'ecoponto' : 'aterro'}">🏗️ ${PREDIOS[r.capAterro ? 'ecoponto' : 'aterro'].icone} ${PREDIOS[r.capAterro ? 'ecoponto' : 'aterro'].nome}</button></div>` : c.pop < 80 ? '<small>Com mais de 80 moradores o lixo vira problema.</small>' : ''}
    </li>`);
  if (app.length) partes.push(`<li>
      <div class="nec-topo"><span>🌊 Margem do rio ocupada</span><span>${app.length} prédio(s) em APP</span></div>
      ${barraNecessidade(0)}
      <small>Alagam nos temporais. Plante 🌿 mata ciliar, tenha 🦺 Defesa Civil e, aos poucos, tire as moradias da beira (desapropriando).</small>
      <small class="lei">⚖️ ${LEI_APP}</small>
      <div class="nec-acoes"><button class="chip" data-ver-lote="${app[0]}">👁️ Ver no mapa</button><button class="chip" data-construir="mataCiliar" data-lote="${app[0]}">🏗️ 🌿 Mata ciliar</button></div>
    </li>`);
  const need = servidoresNecessarios(), ativos = servidoresAtivos();
  if (s.quadro && need > ativos) partes.push(`<li>
      <div class="nec-topo"><span>👷 Servidores públicos</span><span>${ativos} de ${need}</span></div>
      ${barraNecessidade(ativos / need)}
      <small>Faltam servidores: escolas, postos e outros serviços atendem só ${Math.round(fatorQuadro() * 100)}% da capacidade. Abra um concurso no 🏛️ painel de Gestão.</small>
      <small class="lei">⚖️ A investidura em cargo público depende de aprovação em concurso (CF, art. 37, II).</small>
    </li>`);
  return partes.join('');
}
function falasGestao(c, por, casas) {
  if (c.pop >= 80 && !conta(s, 'aterro') && !(typeof parceriaAtiva === 'function' && parceriaAtiva('consorcioResiduos')))
    por(casas, 1, { tipo: 'lixo', emoji: '🗑️', texto: 'O lixo do bairro vai parar num lixão a céu aberto. Que cheiro!', lei: 'Lixão é proibido: o lixo vai para reciclagem ou aterro sanitário (Lei 12.305/2010, art. 47, II).', solucao: 'aterro' });
  const beira = lotesEmAPP().filter(i => RESIDENCIAIS.includes(s.mapa[i].tipo));
  if (beira.length && s.chuva)
    por(beira, 1, { tipo: 'enchente', emoji: '🌊', texto: 'Toda chuva forte a água entra aqui em casa!', lei: LEI_APP, solucao: 'mataCiliar' });
}

/* ── 18. Visão das margens (APP) no mapa ──────────────────────────────────── */
// para cada lote: 'livre' (APP vazia), 'verde' (vegetação/obra permitida), 'ocupado' (prédio irregular) ou null
function estadoAPP(i) {
  if (!emAPP(i)) return null;
  const t = s.mapa[i];
  if (!t) return 'livre';
  return PERMITIDOS_APP.includes(t.tipo) ? 'verde' : 'ocupado';
}

/* ── 19. Painel 🏛️ Gestão da prefeitura ───────────────────────────────────── */
function abrirGestao(aba) {
  migrarGestao();
  som('clique');
  const c = calcular(), ind = indiceGestao(c), m = minimosConstitucionais(c), q = s.quadro;
  const need = servidoresNecessarios(), ativos = servidoresAtivos(), deficit = Math.max(0, need - ativos);
  const ce = s.cenario && CENARIOS[s.cenario.id];
  const pct = x => `${Math.round(x * 100)}%`;
  const bloco = (titulo, corpo) => `<li><div class="nec-topo"><span>${titulo}</span></div>${corpo}</li>`;
  const cenario = ce ? bloco(`${ce.icone} Cenário: ${ce.nome}`, `<small>${ce.texto}</small><small>${s.cenario.vencido ? '🏆 <b>Vencido!</b>' : s.cenario.perdido ? '⏱️ Prazo encerrado.' : `Faltam <b>${Math.max(0, s.cenario.ate - s.mes + 1)}</b> mês(es).`}</small><small class="lei">⚖️ ${ce.lei}</small>`) : '';
  const planos = Object.entries(PLANOS).map(([k, pl]) => {
    const st = s.planos[k], obrig = pl.obrigatorio(c), desde = s.planos.obrigDesde && s.planos.obrigDesde[k];
    const situacao = planoAprovado(k) ? '✅ Aprovado em lei.' : st && st.fase === 'elaborando' ? '✏️ Em elaboração, com audiências públicas.' : st && st.fase === 'camara' ? '🏛️ Pronto: aguarda a votação na Câmara (construa a Câmara Municipal).'
      : obrig ? `⚠️ <b>Obrigatório</b>: ${pl.motivo(c)}.${desde ? ` Prazo: ${Math.max(0, desde + 6 - s.mes)} mês(es).` : ''}` : 'Ainda não é obrigatório, mas ajuda a cidade.';
    return `<div class="gest-item"><b>${pl.icone} ${pl.nome}</b><small>${situacao}</small>
      ${!st || (!planoAprovado(k) && !['elaborando', 'camara'].includes(st.fase)) ? `<button class="chip" data-plano="${k}">✏️ Elaborar (💰 ${pl.custo})</button>` : ''}</div>`;
  }).join('');
  const conc = Object.entries(CONCESSOES).map(([k, co]) => {
    const st = s.concessoes && s.concessoes[k], tem = co.tipos.some(t => conta(s, t));
    return `<div class="gest-item"><b>${co.icone} ${co.nome}</b><small>${st ? `🤝 Concedido desde ${nomeMes(st.desde)}/${anoDe(st.desde)}: a empresa paga metade da manutenção.${st.falhas ? ` Metas descumpridas: ${st.falhas}.` : ''}` : tem ? 'Prestado pela prefeitura.' : `Construa ${co.tipos.map(t => PREDIOS[t].icone).join(' ou ')} antes.`}</small>
      ${st ? `<button class="chip" data-retomar="${k}">${(st.falhas || 0) >= 2 ? '⚖️ Declarar caducidade (sem custo)' : '↩️ Retomar o serviço (encampação: 💰 300)'}</button>` : tem ? `<button class="chip" data-conceder="${k}">🤝 Conceder por licitação (+💰 ${co.outorga})</button>` : ''}</div>`;
  }).join('');
  const ultima = (s.contasAnuais || []).slice(-1)[0];
  const tombados = s.mapa.map((t, i) => (t && t.tombado ? i : -1)).filter(i => i >= 0), ociosos = s.mapa.map((t, i) => (t && t.ocioso ? i : -1)).filter(i => i >= 0);
  const conquistas = CONQUISTAS.map(([id, ic, nome, desc]) => `<span class="conquista ${s.conquistas && s.conquistas[id] ? 'feita' : ''}" title="${esc(desc)}">${ic}<b>${nome}</b><small>${desc}</small></span>`).join('');
  abrirModal(`<div class="cab-modal" style="--cor:#5E35B1"><span class="icone-grande">🏛️</span>
      <div><small>${esc(s.nome)} · ${nomeMes(s.mes)} do Ano ${anoDe(s.mes)}</small><h2>Gestão da prefeitura</h2></div></div>
    <div class="indice-gestao"><b>${ind}</b><span>/100<br><small>índice de gestão legal</small></span>${barraNecessidade(ind / 100)}</div>
    <p class="nota">Contas em dia, mínimos de educação e saúde, rio respeitado, lixo no lugar certo, planos obrigatórios e decisões dentro da lei. O índice entra no 📊 painel da cidade e no ranking da turma.</p>
    <ul class="nec-lista">
      ${cenario}
      ${typeof htmlPorte === 'function' ? htmlPorte(c) : ''}
      ${typeof htmlBotaoRegiao === 'function' ? bloco('🗺️ Região', `<small>Parcerias com os municípios vizinhos: consórcios, convênios e região metropolitana.</small><div class="nec-acoes">${htmlBotaoRegiao()}</div>`) : ''}
      ${bloco('🧾 Contas e mínimos constitucionais', `
        <small>📚 Educação: <b>${pct(m.edu)}</b> da receita de impostos (mínimo 25%, CF art. 212)</small>${barraNecessidade(Math.min(1, m.edu / .25))}
        <small>🏥 Saúde: <b>${pct(m.sau)}</b> (mínimo 15%, CF art. 198, §2º, III; LC 141/2012)</small>${barraNecessidade(Math.min(1, m.sau / .15))}
        <small>Conta como gasto a manutenção das escolas, creches, bibliotecas, postos e hospitais. O Tribunal de Contas confere tudo em janeiro.</small>
        <small>${ultima ? `Última análise (Ano ${ultima.ano}): ${ultima.ok ? '✅ parecer favorável' : `❌ parecer contrário: ${ultima.motivos.join('; ')}`}.` : 'Ainda não houve análise anual das contas.'}</small>`)}
      ${bloco('🗺️ Planos obrigatórios', planos + `<small class="lei">⚖️ ${PLANOS.diretor.lei}</small>`)}
      ${bloco('👷 Servidores públicos', `
        <small><b>${ativos}</b> servidores para <b>${need}</b> postos nos prédios públicos${deficit ? ` — faltam <b>${deficit}</b>: os serviços atendem só ${pct(fatorQuadro())} da capacidade` : ' ✅'}.${q.temp && q.tempAte >= s.mes ? ` Inclui ${q.temp} temporários até ${nomeMes(q.tempAte)}.` : ''}${q.concurso ? ` 📝 Concurso em andamento: ${q.concurso.vagas} vagas, nomeação em ${nomeMes(q.concurso.fim)}.` : ''}</small>
        <div class="nec-acoes">${!q.concurso ? [10, 20].map(v => `<button class="chip" data-concurso="${v}">📝 Concurso: ${v} vagas (💰 ${10 + v * 4})</button>`).join('') : ''}<button class="chip" data-temp="10">🧾 Contratar 10 temporários</button></div>
        <small class="lei">⚖️ Cargo público exige concurso (CF, art. 37, II). Temporário só para necessidade temporária de excepcional interesse público (art. 37, IX).</small>`)}
      ${bloco('🤝 Concessões de serviço público', conc + `<small class="lei">⚖️ ${CONCESSOES.onibus.lei}</small>`)}
      ${bloco('🏛️ Patrimônio e propriedade', `<small>${tombados.length ? `Tombados: ${tombados.map(i => `${PREDIOS[s.mapa[i].tipo].icone} ${PREDIOS[s.mapa[i].tipo].nome}`).join(', ')}.` : 'Nenhum prédio tombado. Templos, teatros, museus, estações e prédios públicos ampliados podem ser tombados (clique no prédio).'}</small>
        <small>${ociosos.length ? `🏚️ Imóveis ociosos: ${ociosos.map(i => `<button class="link" data-ocioso="${i}">${PREDIOS[s.mapa[i].tipo].icone} ${PREDIOS[s.mapa[i].tipo].nome}</button>`).join(', ')}.` : 'Nenhum imóvel ocioso.'}</small>
        <small class="lei">⚖️ ${LEI_DESAPROPRIACAO} Imóvel ocioso: CF, art. 182, §4º.</small>`)}
    </ul>
    <h3>🏅 Conquistas <small>${Object.keys(s.conquistas || {}).length} de ${CONQUISTAS.length}</small></h3>
    <div class="conquistas">${conquistas}</div>
    <div class="botoes"><button class="btn" id="m-fechar">Fechar</button></div>`, cx => {
    cx.querySelector('#m-fechar').onclick = fecharModal;
    const refazer = () => { render(); abrirGestao(); };
    cx.querySelectorAll('[data-plano]').forEach(b => b.onclick = () => { if (elaborarPlano(b.dataset.plano)) refazer(); });
    cx.querySelectorAll('[data-concurso]').forEach(b => b.onclick = () => { if (abrirConcurso(+b.dataset.concurso)) refazer(); });
    cx.querySelectorAll('[data-temp]').forEach(b => b.onclick = () => { contratarTemporarios(+b.dataset.temp); refazer(); });
    cx.querySelectorAll('[data-conceder]').forEach(b => b.onclick = () => {
      const k = b.dataset.conceder, co = CONCESSOES[k];
      s.concessoes = s.concessoes || {}; s.concessoes[k] = { desde: s.mes }; s.dinheiro += co.outorga;
      registrar(`🤝 ${co.icone} ${co.nome} concedido(a) por licitação na modalidade concorrência: a empresa vencedora pagou 💰 ${co.outorga} de outorga e assume metade da manutenção. <i>⚖️ ${co.lei}</i>`);
      verificarConquistas(); refazer();
    });
    cx.querySelectorAll('[data-retomar]').forEach(b => b.onclick = () => {
      const k = b.dataset.retomar, st = s.concessoes[k], caduca = (st.falhas || 0) >= 2;
      if (!caduca && s.dinheiro < 300) { toast(faltaCaixa(300)); return; }
      if (!caduca) s.dinheiro -= 300;
      delete s.concessoes[k];
      registrar(caduca ? `⚖️ Caducidade declarada: a concessionária descumpriu as metas e o serviço voltou para a prefeitura (Lei 8.987/1995, art. 38).`
        : `↩️ Encampação: a prefeitura retomou o serviço por interesse público, com lei autorizativa e indenização prévia de 💰 300 (Lei 8.987/1995, art. 37).`);
      refazer();
    });
    cx.querySelectorAll('[data-ocioso]').forEach(b => b.onclick = () => abrirOcioso(+b.dataset.ocioso, s.pendentes.find(x => x.gest === 'ocioso' && x.tile === +b.dataset.ocioso)));
  });
}
