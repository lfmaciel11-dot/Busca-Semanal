/* ══════════════════════════════════════════════════════════════════════════
   CIDADE LEGAL — Zoneamento, saneamento e zona rural
   • Saneamento sempre tem distância mínima: aterro longe das casas e da água; estação de esgoto
     longe das casas; captação de água longe do esgoto e do lixo.
   • Usos incômodos (fábrica, galpão, porto, curral) perto de casas geram reclamação e tiram felicidade
     (Estatuto da Cidade, art. 2º, VI, "b": evitar a proximidade de usos incompatíveis).
   • Com o Plano Diretor aprovado, o zoneamento vira lei: cada uso só pode ser construído nas zonas
     permitidas. O que já existia continua (uso desconforme tolerado), mas não pode ser feito de novo.
   • Na Macrozona Rural não há loteamento urbano (Lei 6.766/1979, art. 3º).
   ══════════════════════════════════════════════════════════════════════════ */

// Zonas onde cada uso pode ser construído depois do Plano Diretor (os outros usos valem em qualquer zona)
const USO_PERMITIDO = {
  industria: ['industrial'], galpao: ['industrial'], porto: ['industrial', 'mista'],
  fabrica: ['central', 'mista', 'industrial'],
  lavoura: ['rural', 'mista'], pecuaria: ['rural'], cooperativa: ['rural', 'industrial'],
  aterro: ['rural', 'industrial'], aeroporto: ['rural', 'industrial'],
  casa: ['central', 'residencial', 'mista', 'rural', 'zeis'], reurb: ['central', 'residencial', 'mista', 'zeis'],
  aluguel: ['central', 'residencial', 'mista', 'zeis'], condominio: ['central', 'residencial', 'mista', 'zeis'],
  edificio: ['central', 'mista'], habitacaoPopular: ['zeis', 'residencial', 'mista', 'central'],
  agroindustria: ['rural', 'industrial'], silo: ['rural', 'industrial'], poloTecnologico: ['industrial', 'mista', 'central'],
};
const LOTEAMENTO_URBANO = ['aluguel', 'condominio', 'reurb', 'edificio', 'habitacaoPopular']; // na zona rural, nem antes do Plano Diretor
// Usos que incomodam as moradias por perto (raio em lotes, contando a diagonal)
const INCOMODO = { industria: 2, galpao: 2, aterro: 2, porto: 1, pecuaria: 1, fabrica: 1, esgoto: 1 };
const MORADIAS = () => RESIDENCIAIS.concat(['reurb', 'edificio', 'habitacaoPopular']);
const ehMoradiaTipo = tipo => MORADIAS().includes(tipo);
const tipoEm = j => s.mapa[j] && s.mapa[j].tipo;
const temPerto = (i, raio, teste) => vizinhos(i, raio).some(j => teste(tipoEm(j), j));
const ehAguaOuLagoa = j => ['agua', 'lagoa'].includes(tipoEm(j));
const LEI_USOS = 'O Plano Diretor deve evitar a proximidade de usos incompatíveis ou inconvenientes (Estatuto da Cidade, Lei 10.257/2001, art. 2º, VI, "b"), e cabe ao município ordenar o uso do solo (CF, art. 30, VIII).';
const zonasPorExtenso = lista => lista.map(z => ZONAS[z].sigla).join(', ');

// Saneamento: regras que valem sempre (a obra seria um risco à saúde, com ou sem Plano Diretor)
function motivoSaneamento(i, tipo) {
  if (tipo === 'aterro') {
    if (temPerto(i, 2, t => ehMoradiaTipo(t))) return '🗑️ Aterro sanitário precisa ficar a pelo menos 3 lotes das moradias, por causa do cheiro, dos bichos e do chorume (Lei 12.305/2010, art. 3º, VIII; norma ABNT NBR 13896).';
    if (temPerto(i, 2, (t, j) => ehAguaOuLagoa(j))) return '🗑️ Aterro sanitário precisa ficar a pelo menos 3 lotes do rio ou da lagoa: o chorume contaminaria a água (Lei 12.305/2010, art. 3º, VIII; norma ABNT NBR 13896).';
    if (temPerto(i, 2, t => t === 'estacaoAgua')) return '💧 Perto demais da estação de água: lixo e captação de água potável não podem ser vizinhos (Lei 11.445/2007, art. 3º, I, "a").';
  }
  if (tipo === 'cemiterio' && temPerto(i, 2, (t, j) => ehAguaOuLagoa(j)))
    return '🪦 O cemitério precisa ficar a pelo menos 3 lotes do rio ou da lagoa, para não contaminar o lençol freático (Resolução CONAMA 335/2003).';
  if (tipo === 'esgoto' && temPerto(i, 1, t => ehMoradiaTipo(t)))
    return '🚽 A estação de tratamento de esgoto precisa de pelo menos 1 lote livre entre ela e as moradias, por causa do cheiro. ' + LEI_USOS;
  if (tipo === 'estacaoAgua' && temPerto(i, 2, t => ['esgoto', 'aterro'].includes(t)))
    return '💧 A captação de água não pode ficar a menos de 3 lotes do esgoto ou do aterro: a água tem de chegar potável (Lei 11.445/2007, art. 3º, I, "a"; Portaria GM/MS 888/2021).';
  if (ehMoradiaTipo(tipo)) {
    if (temPerto(i, 2, t => t === 'aterro')) return '🗑️ Perto demais do aterro sanitário: moradia precisa ficar a pelo menos 3 lotes dele (Lei 12.305/2010; norma ABNT NBR 13896).';
    if (temPerto(i, 1, t => t === 'esgoto')) return '🚽 Colado na estação de esgoto: deixe pelo menos 1 lote livre entre ela e as moradias. ' + LEI_USOS;
  }
  return '';
}

// Chamado por motivoBloqueio (gestao.js) depois do acesso e da APP
function motivoZoneamento(i, tipo) {
  const san = motivoSaneamento(i, tipo);
  if (san) return san;
  const z = zonaDe(i);
  if (z === 'rural' && LOTEAMENTO_URBANO.includes(tipo))
    return `🌾 ${ZONAS.rural.nome}: aqui não se faz loteamento urbano nem prédio de moradias, só casa de sítio, lavoura, criação e cooperativa (Lei 6.766/1979, art. 3º).`;
  const permitido = USO_PERMITIDO[tipo];
  if (permitido && !permitido.includes(z) && typeof planoAprovado === 'function' && planoAprovado('diretor'))
    return `🗺️ O Plano Diretor aprovado põe este lote na ${ZONAS[z].nome}. Zonas permitidas para ${PREDIOS[tipo].icone} ${PREDIOS[tipo].nome}: ${zonasPorExtenso(permitido)}. ${LEI_USOS}`;
  return '';
}

// Antes do Plano Diretor: construir fora da zona é permitido, mas avisa (e os vizinhos reclamam se for incômodo)
function avisoZoneamento(i, tipo) {
  const permitido = USO_PERMITIDO[tipo], z = zonaDe(i);
  if (!permitido || permitido.includes(z) || (typeof planoAprovado === 'function' && planoAprovado('diretor'))) return '';
  return `${PREDIOS[tipo].icone} ${PREDIOS[tipo].nome} fica fora da zona indicada (${zonasPorExtenso(permitido)}). Sem Plano Diretor ainda pode, mas os vizinhos podem reclamar.`;
}

// Moradias incomodadas por um uso vizinho: cada par (moradia, fonte) conta uma vez por moradia
function conflitosDeUso() {
  const lista = [];
  s.mapa.forEach((t, i) => {
    if (!t || !ehMoradiaTipo(t.tipo)) return;
    let pior = null;
    vizinhos(i, 2).forEach(j => {
      const k = tipoEm(j), r = INCOMODO[k];
      if (!r) return;
      const dr = Math.abs(Math.floor(i / LARGURA) - Math.floor(j / LARGURA)), dc = Math.abs(i % LARGURA - j % LARGURA);
      if (Math.max(dr, dc) <= r && (!pior || r > INCOMODO[pior.tipo])) pior = { tipo: k, fonte: j };
    });
    if (pior) lista.push({ casa: i, ...pior });
  });
  return lista;
}
// felicidade perdida pelos conflitos de uso (até −6)
const penalConflitos = (n = conflitosDeUso().length) => Math.min(6, n * .75);

const FALAS_INCOMODO = {
  industria: ['🏭', 'A indústria aqui do lado faz barulho e fumaça o dia inteiro!'],
  galpao: ['🏭', 'Os caminhões do galpão passam na porta de casa a noite toda!'],
  fabrica: ['🏭', 'A fábrica do lado não deixa ninguém dormir!'],
  porto: ['⚓', 'O movimento do porto passa na frente de casa toda hora!'],
  pecuaria: ['🐄', 'O cheiro do curral chega na nossa janela!'],
  aterro: ['🗑️', 'O lixão aqui perto traz mau cheiro, ratos e mosquitos!'],
  esgoto: ['🚽', 'O cheiro da estação de esgoto entra em casa!'],
};
// Balão do morador incomodado (vida-urbana.js chama com o mesmo "por" das outras falas)
function falasZoneamento(por) {
  const c = conflitosDeUso();
  if (!c.length) return;
  const plano = typeof planoAprovado === 'function' && planoAprovado('diretor');
  const porCasa = {}; c.forEach(x => { porCasa[x.casa] = x; });
  por(c.map(x => x.casa), 1, i => {
    const x = porCasa[i], [emoji, texto] = FALAS_INCOMODO[x.tipo] || ['😠', 'Tem um uso incômodo aqui do lado!'];
    return { tipo: 'zoneamento', emoji, texto, fonte: x.fonte,
      lei: LEI_USOS + (plano ? ' Com o Plano Diretor aprovado, o que já existia continua como uso desconforme, mas não se constrói mais assim. Dá para demolir o incômodo e reconstruir na zona certa.'
        : ' Aprove o 🗺️ Plano Diretor (painel Gestão) para que o zoneamento vire lei e separe moradias de indústrias, currais e aterros.'),
      acao: plano ? undefined : 'gestao' };
  });
}

// Visão "Zoneamento": cor da zona de cada lote liberado, e vermelho onde há uso fora da zona ou incomodando
function lotesDaVisaoZonas() {
  const conflito = new Set(conflitosDeUso().flatMap(x => [x.casa, x.fonte])), av = lotesAvenida();
  return s.mapa.map((t, i) => {
    if (!s.bairros[bairroDe(i).id] || av.has(i) || ehRua(i) || (t && ['agua', 'lagoa', 'rotatoria', 'retorno'].includes(t.tipo))) return null;
    const z = zonaDe(i), permitido = t && USO_PERMITIDO[t.tipo];
    const fora = !!(permitido && !permitido.includes(z)) || (t && z === 'rural' && LOTEAMENTO_URBANO.includes(t.tipo));
    return { i, cor: conflito.has(i) || fora ? '#E74C3C' : ZONAS[z].cor, problema: conflito.has(i) || fora };
  }).filter(Boolean);
}
