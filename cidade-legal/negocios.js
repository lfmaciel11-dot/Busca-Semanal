/* ══════════════════════════════════════════════════════════════════════════
   CIDADE LEGAL — Negócios, praças e surpresas
   • Lojas crescem sozinhas com o movimento (moradores perto, rua, calçadão e felicidade).
   • Praças evoluem com o uso (nível 1 → 3) e se estragam sem zeladoria.
   • Calçadão: lojas encostadas nele vendem 25% mais.
   • Pedidos dos moradores: gente com nome pede um comércio ou praça perto de casa, com prazo.
   • Empresários propõem abrir uma loja e pedem algo em troca: decidir dentro da lei.
   • Eventos surpresa (show, inauguração, greve, visita do governador, fiscalização, aniversário).
   Os prédios (aula, prova e 3D) ficam em comercio.js.
   ══════════════════════════════════════════════════════════════════════════ */

const COMERCIOS = ['padaria', 'farmacia', 'acougue', 'petshop', 'salao', 'lavanderia', 'lanchonete', 'sorveteria', 'restaurante', 'bar',
  'camelodromo', 'foodTruck', 'bancaJornal', 'roupas', 'eletronicos', 'oficina'];
const PRACAS = ['praca', 'pracaCoreto', 'parquinho', 'pracaAlimentacao', 'calcadao'];
VAREJO.push(...COMERCIOS, 'pracaAlimentacao');
PRIVADOS.push('comercio');
const DE_BAIRRO = ['central', 'residencial', 'mista', 'zeis'], DO_CENTRO = ['central', 'mista'];
Object.assign(USO_PERMITIDO, {
  padaria: DE_BAIRRO, farmacia: DE_BAIRRO, acougue: DE_BAIRRO, petshop: DE_BAIRRO, salao: DE_BAIRRO, lavanderia: DE_BAIRRO,
  lanchonete: DE_BAIRRO, sorveteria: DE_BAIRRO, bancaJornal: DE_BAIRRO, foodTruck: DE_BAIRRO,
  restaurante: DO_CENTRO, bar: DO_CENTRO, roupas: DO_CENTRO, eletronicos: DO_CENTRO, camelodromo: DO_CENTRO,
  oficina: ['mista', 'industrial'],
});
INCOMODO.bar = 1;
FALAS_INCOMODO.bar = ['🍺', 'O som do bar aqui do lado vai até de madrugada: ninguém dorme!'];

const dist8 = (a, b) => Math.max(Math.abs(Math.floor(a / LARGURA) - Math.floor(b / LARGURA)), Math.abs(a % LARGURA - b % LARGURA));
const lotesPerto = (i, r) => { const o = [], r0 = Math.floor(i / LARGURA), c0 = i % LARGURA;
  for (let dr = -r; dr <= r; dr++) for (let dc = -r; dc <= r; dc++) { const rr = r0 + dr, cc = c0 + dc; if ((dr || dc) && rr >= 0 && rr < ALTURA && cc >= 0 && cc < LARGURA) o.push(rr * LARGURA + cc); }
  return o; };
const moradiasPerto = (i, r) => lotesPerto(i, r).filter(j => s.mapa[j] && ehMoradiaTipo(s.mapa[j].tipo) && funciona(j)).length;
const noticia = (t, sub, ic) => { s.noticias = (s.noticias || []).concat({ t, sub, ic }).slice(-4); };
const nomeComBairro = i => { const t = s.mapa[i], p = PREDIOS[t.tipo]; return `${p.icone} ${p.nome} de ${bairroDe(i).nome}`; };

/* ── 1. Calçadão: as lojas encostadas nele vendem mais ───────────────────── */
function bonusCalcadao(i) {
  const t = s.mapa[i];
  if (!t || t.tipo === 'calcadao' || !VAREJO.includes(t.tipo)) return 1;
  return vizinhos4(i).some(j => s.mapa[j] && s.mapa[j].tipo === 'calcadao') ? 1.25 : 1;
}

/* ── 2. Lojas que crescem com o movimento ─────────────────────────────────── */
const MOV_POR_NIVEL = 8;
function movimentoDoMes(i) {
  if (!funciona(i)) return 0;
  const clientes = Math.min(1.5, moradiasPerto(i, 3) / 6);
  return (s.demandaComercio === undefined ? 1 : s.demandaComercio) * clientes * (beiraRua(i) ? 1.2 : 1) * bonusCalcadao(i) * (.5 + (s.felicidade || 50) / 100);
}
function crescerComercio() {
  s.mapa.forEach((t, i) => {
    if (!t || !COMERCIOS.includes(t.tipo) || (t.nivel || 1) >= MAX_NIVEL) return;
    t.mov = (t.mov || 0) + movimentoDoMes(i);
    if (t.mov < MOV_POR_NIVEL * (t.nivel || 1)) return;
    t.mov = 0; t.nivel = (t.nivel || 1) + 1;
    const p = PREDIOS[t.tipo];
    registrar(`📈 ${nomeComBairro(i)} cresceu com o movimento e subiu para o nível ${t.nivel}: mais vendas, mais empregos e mais ISS.`);
    noticia(`${p.nome} de ${bairroDe(i).nome} cresce e amplia a loja`, 'O movimento do bairro fez o negócio prosperar.', p.icone);
  });
}

/* ── 3. Praças: evoluem com o uso e pedem zeladoria ───────────────────────── */
const ehPraca = t => !!t && PRACAS.includes(t.tipo);
const USO_POR_NIVEL = 30, CUSTO_ZELADORIA = 3;
const LEI_ZELADORIA = 'Praças são bens públicos de uso comum do povo (Código Civil, art. 99, I), e conservá-las é dever do município. Se um banco ou brinquedo quebrado machuca alguém, o município responde pelo dano, mesmo sem culpa (CF, art. 37, §6º).';
// felicidade da praça: a simples cresce com o nível; qualquer praça largada rende só 30%
function fatorPraca(t) {
  if (!ehPraca(t)) return 1;
  return (t.suja ? .3 : 1) * (t.tipo === 'praca' ? multNivel(t) : 1);
}
const usoDaPraca = i => moradiasPerto(i, 3) + (s.mapa[i].tipo === 'calcadao' ? vizinhos4(i).filter(j => s.mapa[j] && VAREJO.includes(s.mapa[j].tipo)).length * 2 : 0);
const custoLimpeza = t => 12 + 6 * (t.nivel || 1);
const custoZeladoria = () => s.zeladoria ? s.mapa.filter(ehPraca).length * CUSTO_ZELADORIA : 0;
function mesPracas() {
  s.mapa.forEach((t, i) => {
    if (!ehPraca(t)) return;
    const uso = usoDaPraca(i), p = PREDIOS[t.tipo];
    t.cons = s.zeladoria ? 100 : Math.max(0, (t.cons === undefined ? 100 : t.cons) - (8 + Math.min(8, uso / 2)));
    const antes = !!t.suja; t.suja = t.cons < 40;
    if (t.suja && !antes) registrar(`🧹 ${nomeComBairro(i)} está largada: lixo, mato alto e brinquedo quebrado. Mande fazer a zeladoria (clique na praça).`);
    if (t.suja || (t.nivel || 1) >= MAX_NIVEL) return;
    t.uso = (t.uso || 0) + uso;
    if (t.uso < USO_POR_NIVEL * (t.nivel || 1)) return;
    t.uso = 0; t.nivel = (t.nivel || 1) + 1;
    registrar(`🌳 ${nomeComBairro(i)} ficou mais bonita com o uso dos moradores: agora é nível ${t.nivel}, com ${t.nivel === 2 ? 'canteiros floridos e mais postes' : 'mais árvores, bancos e um espaço de convivência'}.`);
    noticia(`${p.nome} de ${bairroDe(i).nome} vira ponto de encontro`, 'Moradores aproveitam a praça cada vez mais.', p.icone);
  });
}
function limparPraca(i) {
  const t = s.mapa[i], custo = custoLimpeza(t);
  if (s.dinheiro < custo) return toast(`💰 A zeladoria custa ${fmt(custo)}.`);
  s.dinheiro -= custo; t.cons = 100; t.suja = false;
  registrar(`🧹 Zeladoria em ${nomeComBairro(i)}: limpeza, poda e conserto dos bancos e brinquedos (💰 ${custo}).`);
  som('construir'); flutuar(i, `−${fmt(custo)} 💰`, 'neg'); render();
}

/* ── 4. Pedidos dos moradores ─────────────────────────────────────────────── */
const NOMES_MORADORES = ['Dona Cida', 'Seu Jorge', 'Ana Clara', 'Pedro', 'Dona Marlene', 'Seu Tião', 'Juliana', 'Kauã', 'Dona Rosa', 'Seu Benedito',
  'Luana', 'Dona Fátima', 'Davi', 'Helena', 'Seu Antônio', 'Larissa', 'Dona Socorro', 'Matheus', 'Yara', 'Seu Raimundo'];
const PEDIDOS = {
  padaria: 'Queria uma padaria aqui perto, para comprar pão quentinho de manhã!',
  farmacia: 'Minha mãe toma remédio todo dia e a farmácia fica longe demais!',
  acougue: 'Para comprar carne tenho de atravessar a cidade. Um açougue aqui ajudaria!',
  petshop: 'Meu cachorro precisa de banho e ração, e não tem pet shop por perto!',
  salao: 'Um salão de beleza no bairro daria trabalho para as vizinhas e um corte de cabelo para mim!',
  lavanderia: 'Não tenho máquina de lavar. Uma lavanderia aqui perto salvaria a minha semana!',
  lanchonete: 'Os jovens daqui não têm onde comer um lanche nem um primeiro emprego!',
  sorveteria: 'Neste calor, uma sorveteria no bairro faria a alegria das crianças!',
  restaurante: 'Falta um restaurante para o almoço de domingo com a família!',
  bancaJornal: 'Sinto falta de uma banca para comprar o jornal e as figurinhas do meu neto!',
  foodTruck: 'Um food truck aqui na rua deixaria a noite do bairro mais animada!',
  roupas: 'Para comprar uma roupa tenho de ir até a cidade vizinha!',
  parquinho: 'As crianças do bairro não têm onde brincar: queremos um parquinho!',
  pracaCoreto: 'Que saudade de uma praça com coreto para a banda tocar no domingo!',
  praca: 'Uma pracinha com banco e árvore aqui perto já faria diferença!',
  mercado: 'O mercado fica longe: carrego as compras a pé por muitas quadras!',
};
const PRAZO_PEDIDO = 6, RAIO_PEDIDO = 4;
const pedidoAtendido = p => lotesPerto(p.casa, RAIO_PEDIDO).some(j => s.mapa[j] && s.mapa[j].tipo === p.tipo && funciona(j));
const recompensaPedido = p => Math.round(PREDIOS[p.tipo].custo * .4);
function novoPedido() {
  s.pedidos = s.pedidos || [];
  if ((s.pop || 0) < 15 || s.pedidos.length >= 3) return null;
  const n = nivelAtual(), casas = s.mapa.map((t, i) => (t && ehMoradiaTipo(t.tipo) && funciona(i) && !s.pedidos.some(p => p.casa === i) ? i : -1)).filter(i => i >= 0);
  for (const casa of embaralhar(casas).slice(0, 12)) {
    const tipos = Object.keys(PEDIDOS).filter(k => PREDIOS[k] && PREDIOS[k].nivel <= n && !s.pedidos.some(p => p.tipo === k)
      && !lotesPerto(casa, RAIO_PEDIDO).some(j => s.mapa[j] && s.mapa[j].tipo === k));
    if (!tipos.length) continue;
    const usados = s.pedidos.map(p => p.nome), nomes = NOMES_MORADORES.filter(x => !usados.includes(x));
    const p = { casa, tipo: tipos[Math.floor(Math.random() * tipos.length)], nome: nomes[Math.floor(Math.random() * nomes.length)], prazo: s.mes + PRAZO_PEDIDO, desde: s.mes };
    s.pedidos.push(p);
    registrar(`💬 ${p.nome}, de ${bairroDe(casa).nome}, pede: “${PEDIDOS[p.tipo]}” (${PREDIOS[p.tipo].icone} até ${RAIO_PEDIDO} quadras da casa, em ${PRAZO_PEDIDO} meses).`);
    return p;
  }
  return null;
}
function verificarPedidos(fimDoMes) {
  if (!s || !s.pedidos || !s.pedidos.length) return;
  s.pedidos = s.pedidos.filter(p => {
    const casa = s.mapa[p.casa];
    if (!casa || !ehMoradiaTipo(casa.tipo)) return false; // a casa não existe mais
    const pr = PREDIOS[p.tipo];
    if (pedidoAtendido(p)) {
      const din = recompensaPedido(p);
      s.dinheiro += din; ganharXp(4); s.reputacao = Math.min(30, (s.reputacao || 0) + 2);
      s.pedidosAtendidos = (s.pedidosAtendidos || 0) + 1;
      registrar(`💌 ${p.nome} agradece: “Agora tenho ${pr.icone} ${pr.nome} perto de casa!” (+💰 ${din}, +4 XP, a confiança na prefeitura subiu).`);
      noticia(`${p.nome} comemora: ${pr.nome} chegou ao bairro`, `Pedido dos moradores de ${bairroDe(p.casa).nome} foi atendido.`, '💌');
      setTimeout(() => { toast(`💌 ${p.nome} agradece ${pr.icone} ${pr.nome} perto de casa! +💰 ${din}`, true); confete(40); som('certo'); }, 300);
      return false;
    }
    if (fimDoMes && s.mes > p.prazo) {
      s.reputacao = Math.max(-30, (s.reputacao || 0) - 2);
      registrar(`😞 ${p.nome} desistiu de esperar ${pr.icone} ${pr.nome} perto de casa. A confiança na prefeitura caiu um pouco.`);
      return false;
    }
    return true;
  });
}
// verificarMissoes roda depois de cada obra: o pedido atendido agradece na hora
const verificarMissoesBase = verificarMissoes;
verificarMissoes = function () { verificarMissoesBase.apply(this, arguments); verificarPedidos(false); };

// Balões: pedidos primeiro (com nome e prazo) e praças largadas
function falasNegocios(por) {
  (s.pedidos || []).forEach(p => {
    const pr = PREDIOS[p.tipo], faltam = p.prazo - s.mes + 1;
    por([p.casa], 1, { tipo: 'pedido', emoji: pr.icone, texto: `${PEDIDOS[p.tipo]} — ${p.nome} (faltam ${faltam} ${faltam === 1 ? 'mês' : 'meses'})`,
      lei: `Pedido: ${pr.icone} ${pr.nome} a até ${RAIO_PEDIDO} quadras desta casa. Atender rende 💰 ${recompensaPedido(p)}, XP e confiança. A política urbana deve aproximar moradia, comércio e serviços: é a função social da cidade (CF, art. 182; Estatuto da Cidade, art. 2º, I).`,
      solucao: p.tipo });
  });
  const largadas = s.mapa.map((t, i) => (t && t.suja && ehPraca(t) ? i : -1)).filter(i => i >= 0);
  largadas.slice(0, 2).forEach(pr => {
    const casas = lotesPerto(pr, 3).filter(j => s.mapa[j] && ehMoradiaTipo(s.mapa[j].tipo));
    por(casas.length ? casas : [pr], 1, { tipo: 'praca', emoji: '🧹', texto: 'A praça aqui perto está largada: lixo, mato alto e brinquedo quebrado!', lei: LEI_ZELADORIA, acao: 'abrir', alvo: pr });
  });
}

/* ── 5. Na janela do prédio ───────────────────────────────────────────────── */
function extraNegocios(i) {
  const t = s.mapa[i], partes = [];
  if (COMERCIOS.includes(t.tipo)) {
    const nivel = t.nivel || 1;
    if (nivel < MAX_NIVEL) {
      const pct = Math.min(1, (t.mov || 0) / (MOV_POR_NIVEL * nivel)), m = movimentoDoMes(i);
      partes.push(`<div class="nota">📈 <b>Movimento da loja</b>: ${Math.round(pct * 100)}% para crescer sozinha ao nível ${nivel + 1}.${barraNecessidade(pct)}
        <small>${m < .4 ? 'Pouco movimento: faltam moradias perto (até 3 quadras), rua na frente ou clientes felizes.' : m < 1 ? 'Movimento médio. Mais casas por perto ou um 🚶 calçadão ao lado ajudam.' : 'Movimento bom: a loja vai crescer logo!'}</small></div>`);
    }
    if (bonusCalcadao(i) > 1) partes.push('<p class="nota">🚶 Encostada no calçadão: vende 25% mais.</p>');
  }
  if (ehPraca(t)) {
    const nivel = t.nivel || 1, cons = t.cons === undefined ? 100 : t.cons;
    partes.push(`<div class="nota">🌳 <b>Praça nível ${nivel}</b>${nivel < MAX_NIVEL ? ` — uso dos moradores: ${Math.round(Math.min(1, (t.uso || 0) / (USO_POR_NIVEL * nivel)) * 100)}% para evoluir` : ' (máximo)'}.
      ${nivel < MAX_NIVEL ? barraNecessidade(Math.min(1, (t.uso || 0) / (USO_POR_NIVEL * nivel))) : ''}
      <small>Quanto mais moradias perto (até 3 quadras), mais gente usa e mais rápido ela ganha canteiros, postes e árvores.</small></div>
      <div class="nota ${t.suja ? 'aviso' : ''}">🧹 <b>Conservação: ${Math.round(cons)}%</b>${barraNecessidade(cons / 100)}
      <small>${t.suja ? 'Largada: rende só 30% da felicidade e não evolui. ' : ''}${s.zeladoria ? 'Zeladoria contratada: a prefeitura cuida de todas as praças.' : 'Sem zeladoria, a praça se desgasta todo mês (mais rápido quanto mais usada).'}</small>
      <small class="lei">⚖️ ${LEI_ZELADORIA}</small></div>
      <div class="botoes"><button class="btn" id="m-limpar" ${cons >= 100 ? 'disabled' : ''}>🧹 Fazer a zeladoria (💰 ${fmt(custoLimpeza(t))})</button>
      <button class="btn" id="m-zeladoria">${s.zeladoria ? '✋ Encerrar o contrato de zeladoria' : `📝 Contratar zeladoria para todas (💰 ${CUSTO_ZELADORIA}/praça/mês)`}</button></div>`);
  }
  return partes.join('');
}
function aoAbrirNegocios(i, cx) {
  const l = cx.querySelector('#m-limpar');
  if (l) l.onclick = () => { limparPraca(i); abrirPredio(i); };
  const z = cx.querySelector('#m-zeladoria');
  if (z) z.onclick = () => {
    s.zeladoria = !s.zeladoria;
    if (s.zeladoria) { s.mapa.forEach(t => { if (ehPraca(t)) { t.cons = 100; t.suja = false; } }); registrar(`📝 A prefeitura contratou a zeladoria das praças (💰 ${CUSTO_ZELADORIA} por praça ao mês). Contratar serviço contínuo exige licitação (Lei 14.133/2021).`); }
    else registrar('✋ O contrato de zeladoria das praças foi encerrado: agora cada praça precisa de limpeza avulsa.');
    som('clique'); render(); abrirPredio(i);
  };
}

/* ── 6. Empresários e eventos surpresa (balão ❗ no mapa) ─────────────────── */
const PROPOSTAS = [
  { id: 'farmaciaIptu', tipo: 'farmacia', quem: '💊 Rede FarmaBem', titulo: 'Farmácia pede isenção de IPTU',
    texto: 'Abrimos uma farmácia na cidade amanhã mesmo. Só pedimos que o prefeito assine um decreto isentando a loja de IPTU por 10 anos.',
    ops: ['Assinar o decreto: emprego vale mais que imposto', 'Isenção só por lei aprovada na Câmara, com o impacto no orçamento estimado. Sem decreto.', 'Exigir uma "ajuda" para a campanha em troca'], c: 1,
    exp: 'Isenção de imposto só pode ser dada por lei específica do município, não por decreto (CF, art. 150, §6º), e a renúncia de receita precisa da estimativa de impacto no orçamento (LRF, art. 14). Pedir vantagem em troca é corrupção passiva (Código Penal, art. 317).',
    base: 'CF, art. 150, §6º; LC 101/2000, art. 14' },
  { id: 'mesasCalcada', tipo: 'restaurante', quem: '🍽️ Cantina Bella Nonna', titulo: 'Mesas na calçada inteira',
    texto: 'Queremos abrir um restaurante, com mesas ocupando a calçada toda, de parede a parede. O pedestre que ande na rua.',
    ops: ['Liberar: a calçada fica mais bonita com mesas', 'Permitir mesas só com permissão de uso e deixando uma faixa livre e acessível para os pedestres', 'Proibir qualquer mesa na calçada, para sempre'], c: 1,
    exp: 'A calçada é do pedestre (CTB, art. 68) e deve ter rota acessível (Lei 10.098/2000, art. 3º). O município pode permitir mesas, por permissão de uso, desde que sobre uma faixa livre para quem anda a pé e para cadeirantes.',
    base: 'CTB, art. 68; Lei 10.098/2000, art. 3º; Código Civil, art. 103' },
  { id: 'semCarteira', tipo: 'eletronicos', quem: '📱 MegaTech', titulo: 'Contratar sem carteira assinada',
    texto: 'Abrimos uma loja de eletrônicos com 15 vagas. Mas, nos primeiros 6 meses, todo mundo trabalha sem carteira assinada, "em teste".',
    ops: ['Tudo bem: emprego sem carteira é melhor que nada', 'Não: o contrato de experiência é com carteira assinada e dura no máximo 90 dias', 'Aceitar se metade das vagas for para indicados da prefeitura'], c: 1,
    exp: 'O empregador deve anotar a carteira de trabalho do empregado (CLT, art. 29). O contrato de experiência é um contrato de trabalho, com carteira assinada, e não pode passar de 90 dias (CLT, art. 445, parágrafo único). Vagas para "indicados" ferem a impessoalidade (CF, art. 37).',
    base: 'CLT, arts. 29 e 445, parágrafo único' },
  { id: 'barMadrugada', tipo: 'bar', quem: '🍺 Boteco do Zé', titulo: 'Som ao vivo até as 5h',
    texto: 'Quero abrir um bar com música ao vivo até as 5 da manhã, numa rua de casas. O alvará é com a prefeitura, né?',
    ops: ['Liberar: o dono escolhe o horário', 'Seguir a lei municipal de horário e de barulho: perto de casas, nada de som alto de madrugada', 'Fechar todos os bares da cidade às 18h'], c: 1,
    exp: 'Quem fixa o horário do comércio é o município (Súmula Vinculante 38 do STF), e perturbar o sossego dos vizinhos com som alto é contravenção penal (Decreto-Lei 3.688/1941, art. 42). Proibir tudo, sem razão, fere a livre iniciativa (CF, art. 170).',
    base: 'Súmula Vinculante 38 do STF; Decreto-Lei 3.688/1941, art. 42' },
  { id: 'oleoUsado', tipo: 'oficina', quem: '🔧 Auto Center Turbo', titulo: 'Onde jogar o óleo usado?',
    texto: 'Vamos abrir uma oficina grande. O óleo usado dos carros a gente pode jogar no bueiro, que vai para o rio, certo?',
    ops: ['Pode, o rio leva embora', 'Não: o óleo usado deve ser guardado e entregue para coleta e rerrefino', 'Pode, se for de madrugada'], c: 1,
    exp: 'Óleo lubrificante usado deve ser recolhido e destinado ao rerrefino (Resolução CONAMA 362/2005). Jogá-lo no bueiro ou no rio é crime de poluição (Lei 9.605/1998, art. 54).',
    base: 'Resolução CONAMA 362/2005; Lei 9.605/1998, art. 54' },
  { id: 'menorForno', tipo: 'padaria', quem: '🥖 Panificadora Trigo de Ouro', titulo: 'Menino de 15 anos no forno da madrugada',
    texto: 'Abrimos uma padaria nova. Para economizar, queremos contratar um menino de 15 anos para o forno, das 2h às 7h da manhã.',
    ops: ['Pode, se os pais assinarem', 'Não: aos 15 anos só como aprendiz, e nenhum menor de 18 pode trabalhar à noite nem em serviço perigoso', 'Pode, pagando adicional noturno'], c: 1,
    exp: 'Antes dos 16 anos só se trabalha como aprendiz (a partir dos 14), e o menor de 18 nunca pode fazer trabalho noturno, perigoso ou insalubre (CF, art. 7º, XXXIII; ECA, art. 67, I).',
    base: 'CF, art. 7º, XXXIII; ECA, art. 67, I' },
];
const EVENTOS_SURPRESA = [
  { id: 'show', quem: '🎸 Banda Os Legais', titulo: 'Show na praça!', onde: () => achar(t => ehPraca(t)),
    texto: 'Somos uma banda conhecida e queremos fazer um show gratuito na praça no sábado. A prefeitura topa ajudar com o palco?',
    ops: ['Topar e pagar os direitos autorais das músicas ao ECAD (💰 60)', 'Topar, mas sem pagar direitos: show de graça não paga nada', 'Proibir: show na praça atrapalha'], c: 0,
    exp: 'Tocar música em público, mesmo de graça, depende de autorização dos autores, e o ECAD arrecada esses direitos (Lei 9.610/1998, arts. 68 e 99). Proibir um show sem motivo fere a liberdade de expressão artística (CF, art. 5º, IX).',
    base: 'Lei 9.610/1998, arts. 68 e 99; CF, art. 5º, IX', custo: 60, premio: 'O show lotou a praça: turistas, comércio cheio e felicidade em alta.' },
  { id: 'placa', quem: '📣 Assessoria de imprensa', titulo: 'A placa da inauguração', onde: () => prefeituraLote(),
    texto: 'Para a próxima inauguração, sugerimos uma placa enorme com a foto do prefeito e a frase "Obra do Prefeito". O povo precisa lembrar quem fez!',
    ops: ['Fazer a placa com foto e nome do prefeito', 'Placa só com informação: a obra, o valor e a data, sem nome nem imagem do prefeito', 'Colocar o nome do prefeito, mas sem foto'], c: 1,
    exp: 'A publicidade dos atos e obras públicas deve ser educativa e informativa, sem nomes, símbolos ou imagens que promovam autoridades (CF, art. 37, §1º). Usar a obra para se promover pode ser improbidade (Lei 8.429/1992, art. 11, XII).',
    base: 'CF, art. 37, §1º; Lei 8.429/1992, art. 11, XII' },
  { id: 'greve', quem: '🚌 Sindicato dos motoristas', titulo: 'Greve dos ônibus', onde: () => achar(t => ['terminal', 'pontoOnibus'].includes(t.tipo)), requer: () => temAlgum('terminal', 'pontoOnibus'),
    texto: 'Os motoristas de ônibus avisam: em 72 horas, começa a greve por reajuste salarial. O que a prefeitura faz?',
    ops: ['Mandar a polícia acabar com a greve', 'Negociar e garantir uma frota mínima rodando durante a greve', 'Demitir todos os grevistas'], c: 1,
    exp: 'A greve é direito dos trabalhadores (CF, art. 9º). Como o transporte coletivo é serviço essencial, a greve precisa de aviso prévio de 72 horas e de um mínimo de funcionamento para atender a população (Lei 7.783/1989, arts. 10, V, 11 e 13).',
    base: 'CF, art. 9º; Lei 7.783/1989, arts. 10, 11 e 13', custo: 40, premio: 'Com a frota mínima, ninguém ficou sem ônibus, e o acordo saiu em três dias.' },
  { id: 'governador', quem: '🏛️ Governador do Estado', titulo: 'Visita do governador', onde: () => prefeituraLote(), requer: () => (s.pop || 0) >= 40,
    texto: 'O governador visita a cidade e oferece um convênio de 💰 300 para uma obra. Como a prefeitura vai usar o dinheiro?',
    ops: ['Na obra combinada no convênio, prestando contas', 'Para pagar o salário dos servidores, que está apertado', 'Para a festa de aniversário da cidade'], c: 0,
    exp: 'O dinheiro de transferência voluntária só pode ser usado na finalidade combinada, e não pode pagar despesa com pessoal; para receber, a cidade precisa estar em dia com as contas (LC 101/2000, art. 25, §1º, III e IV, e §2º).',
    base: 'LC 101/2000 (LRF), art. 25', ganho: 300, premio: 'O convênio foi assinado e a obra vai sair do papel.' },
  { id: 'vigilancia', quem: '🔬 Vigilância Sanitária', titulo: 'Carne vencida no balcão', onde: () => achar(t => ['acougue', 'restaurante', 'lanchonete', 'padaria', 'mercado'].includes(t.tipo)),
    requer: () => temAlgum('acougue', 'restaurante', 'lanchonete', 'padaria', 'mercado'),
    texto: 'A fiscalização encontrou alimentos vencidos e sem refrigeração numa loja. O dono é amigo de um vereador e pediu para "deixar passar".',
    ops: ['Deixar passar: é amigo de vereador', 'Apreender os produtos, autuar e interditar até regularizar, com direito de defesa', 'Fechar a loja para sempre, sem ouvir o dono'], c: 1,
    exp: 'A vigilância sanitária tem poder de polícia: pode apreender, autuar e interditar (Lei 6.437/1977, arts. 2º e 10). Mas toda punição respeita o contraditório e a ampla defesa (CF, art. 5º, LV). Favorecer amigos fere a impessoalidade (CF, art. 37).',
    base: 'Lei 6.437/1977; CF, art. 5º, LV, e art. 37' },
  { id: 'aniversario', quem: '🎂 Comissão da festa', titulo: 'Aniversário da cidade', onde: () => achar(t => ehPraca(t)) >= 0 ? achar(t => ehPraca(t)) : prefeituraLote(), requer: () => (s.pop || 0) >= 25,
    texto: 'É aniversário da cidade! Vamos fazer uma festa na praça. Como contratar o palco, o som e a banda?',
    ops: ['Contratar a banda do primo do prefeito, sem processo nenhum', 'Contratar por licitação (ou contratação direta justificada nos casos da lei), com preço de mercado', 'Pedir para os comerciantes pagarem tudo em troca de "facilidades" na prefeitura'], c: 1,
    exp: 'Contratações públicas seguem a Lei de Licitações (Lei 14.133/2021): licitação, ou contratação direta só nos casos que a lei prevê, sempre justificada e com preço de mercado. Favorecer parente fere a impessoalidade e a moralidade (CF, art. 37).',
    base: 'Lei 14.133/2021; CF, art. 37', custo: 80, premio: 'A festa encheu a praça e trouxe turistas para a cidade.' },
];
function achar(f) { const l = s.mapa.map((t, i) => (t && f(t) ? i : -1)).filter(i => i >= 0); return l.length ? l[Math.floor(Math.random() * l.length)] : -1; }
function novaSurpresa(forcar) {
  if (!forcar && (s.pendentes.length >= MAX_PENDENTES || s.pendentes.some(p => p.neg) || Math.random() > .35)) return null;
  const ocupados = new Set(s.pendentes.map(p => p.tile));
  const tipo = forcar || (s.ultimaSurpresa === 'proposta' ? 'evento' : 'proposta');
  let pend = null;
  if (tipo === 'proposta') {
    const n = nivelAtual(), lista = PROPOSTAS.filter(x => PREDIOS[x.tipo].nivel <= n + 1 && !(s.propostasVistas || []).includes(x.id));
    const pr = (lista.length ? lista : PROPOSTAS)[Math.floor(Math.random() * (lista.length || PROPOSTAS.length))];
    const tile = [achar(t => COMERCIOS.includes(t.tipo) || t.tipo === 'mercado'), prefeituraLote()].find(i => i >= 0 && !ocupados.has(i));
    if (tile === undefined) return null;
    s.propostasVistas = (s.propostasVistas || []).concat(pr.id).slice(-PROPOSTAS.length + 1);
    pend = { neg: 'proposta', id: pr.id, tile, expira: s.mes + 2 };
  } else {
    const lista = EVENTOS_SURPRESA.filter(e => (!e.requer || e.requer()) && e.onde() >= 0 && e.id !== s.ultimoEvento);
    if (!lista.length) return null;
    const ev = lista[Math.floor(Math.random() * lista.length)], tile = ev.onde();
    if (tile < 0 || ocupados.has(tile)) return null;
    s.ultimoEvento = ev.id;
    pend = { neg: 'evento', id: ev.id, tile, expira: s.mes + 2 };
  }
  s.ultimaSurpresa = tipo;
  s.pendentes.push(pend);
  return pend;
}
// terreno vazio, com acesso e zona certa, perto das casas, para a empresa construir
function loteParaEmpresa(tipo) {
  let melhor = -1, nota = -1;
  s.mapa.forEach((t, i) => {
    if (t || !liberado(i) || motivoBloqueio(i, tipo, false)) return;
    const z = USO_PERMITIDO[tipo]; if (z && !z.includes(zonaDe(i))) return;
    const n = moradiasPerto(i, 3) + (beiraRua(i) ? 2 : 0);
    if (n > nota) { nota = n; melhor = i; }
  });
  return melhor;
}
function abrirNegocio(pend) {
  const proposta = pend.neg === 'proposta', d = (proposta ? PROPOSTAS : EVENTOS_SURPRESA).find(x => x.id === pend.id);
  if (!d) { s.pendentes = s.pendentes.filter(x => x !== pend); render(); return; }
  const ordem = embaralhar(d.ops.map((t, i) => ({ t, i }))), p = proposta && PREDIOS[d.tipo];
  som('clique');
  abrirModal(`<div class="cab-modal" style="--cor:${proposta ? '#00897B' : '#F57C00'}"><span class="icone-grande">${proposta ? '💼' : '⚡'}</span>
      <div><small>${proposta ? `Proposta de empresa · ${p.icone} ${p.nome}` : 'Surpresa na cidade'}</small><h2>${d.titulo}</h2></div></div>
    <blockquote class="fala"><b>${d.quem}</b>${d.texto}</blockquote>
    <p class="pergunta">O que você decide?</p>${htmlOpcoes(ordem, 'k', d.c)}<div id="feedback"></div>`, cx => {
    cx.querySelectorAll('.opcao').forEach(b => b.onclick = () => {
      const certo = +b.dataset.k === d.c;
      registrarDesempenho(proposta ? 'Direito Empresarial e do Consumidor' : 'Direito Administrativo', 'caso', certo);
      cx.querySelectorAll('.opcao').forEach(o => { o.disabled = true; if (+o.dataset.k === d.c) o.classList.add('certa'); });
      if (!certo) b.classList.add('errada');
      som(certo ? 'certo' : 'erro');
      s.pendentes = s.pendentes.filter(x => x !== pend);
      const titulo = proposta ? efeitoProposta(d, certo) : efeitoEvento(d, certo);
      registrar(`${proposta ? '💼' : '⚡'} ${d.titulo}: ${titulo} <i>⚖️ ${d.base}</i>`);
      cx.querySelector('#feedback').innerHTML = `<div class="explicacao ${certo ? 'ok' : 'erro'}"><b>${titulo}</b> ${d.exp}<small class="base">📌 ${d.base}</small></div>
        <div class="botoes"><button class="btn primario" id="m-ok">Voltar à cidade</button></div>`;
      cx.querySelector('#m-ok').onclick = () => { fecharModal(); verificarMissoes(); render(); };
      cx.querySelector('#m-ok').focus();
    });
  });
}
function efeitoProposta(d, certo) {
  const p = PREDIOS[d.tipo];
  if (!certo) {
    s.reputacao = Math.max(-30, (s.reputacao || 0) - 4);
    return `❌ Decisão fora da lei: o Ministério Público questionou e a ${d.quem.replace(/^\S+\s/, '')} desistiu da cidade. A confiança caiu.`;
  }
  ganharXp(12); s.reputacao = Math.min(30, (s.reputacao || 0) + 2);
  const lote = loteParaEmpresa(d.tipo), iss = Math.round(p.custo * .5);
  s.dinheiro += iss;
  if (lote < 0) return `✅ Decisão dentro da lei! A empresa pagou 💰 ${iss} de taxas e ISS adiantado e vai abrir quando houver terreno com rua no bairro certo. +12 XP.`;
  s.mapa[lote] = { tipo: d.tipo, desde: s.mes };
  if (typeof anotarObraDoMes === 'function') anotarObraDoMes(lote);
  noticia(`${d.quem.replace(/^\S+\s/, '')} abre ${p.nome} em ${bairroDe(lote).nome}`, 'Empresa investe na cidade dentro das regras.', p.icone);
  if (Mapa.focar) setTimeout(() => Mapa.focar(lote, true), 400);
  return `✅ Decisão dentro da lei! A empresa construiu ${p.icone} ${p.nome} em ${bairroDe(lote).nome} por conta própria e pagou 💰 ${iss} de taxas e ISS adiantado. +12 XP.`;
}
function efeitoEvento(d, certo) {
  if (!certo) {
    s.reputacao = Math.max(-30, (s.reputacao || 0) - 4);
    if (d.id === 'show') s.dinheiro -= 120;
    return `❌ Decisão fora da lei. ${d.id === 'show' ? 'O ECAD cobrou os direitos com multa (💰 120). ' : ''}A confiança na prefeitura caiu.`;
  }
  ganharXp(10); s.reputacao = Math.min(30, (s.reputacao || 0) + 3);
  if (d.custo) s.dinheiro -= d.custo;
  if (d.ganho) {
    if (s.dinheiro < 0 || s.mesesVermelho) return '⚠️ Decisão certa, mas a cidade está com as contas no vermelho: sem estar em dia, o convênio não pode ser assinado (LRF, art. 25, §1º, IV). +10 XP.';
    s.dinheiro += d.ganho;
  }
  noticia(d.titulo, d.premio || 'A prefeitura agiu dentro da lei.', d.quem.split(' ')[0]);
  return `✅ Decisão dentro da lei! ${d.premio || ''}${d.custo ? ` (💰 ${d.custo})` : ''}${d.ganho ? ` (+💰 ${d.ganho})` : ''} +10 XP.`;
}
function expirouNegocio(p) {
  s.reputacao = Math.max(-30, (s.reputacao || 0) - 2);
  registrar(p.neg === 'proposta' ? '💼 A empresa esperou resposta da prefeitura e desistiu de investir na cidade.' : '⚡ A prefeitura não decidiu nada e a situação se resolveu sozinha, mal. A população reclamou.');
}

/* ── 7. O mês dos negócios (chamado por proximoMes) ───────────────────────── */
function mesNegocios() {
  crescerComercio();
  mesPracas();
  verificarPedidos(true);
  if (Math.random() < .6) novoPedido();
}
function surpresaDoMes() {
  const p = novaSurpresa();
  if (p) setTimeout(() => { som('alerta'); toast(p.neg === 'proposta' ? '💼 Uma empresa quer investir na cidade: clique no balão ❗' : '⚡ Surpresa na cidade: clique no balão ❗'); }, 900);
}

/* ── 8. No painel de necessidades: pedidos dos moradores e praças ─────────── */
function blocosNecessidadesNegocios() {
  const ped = s.pedidos || [], largadas = s.mapa.filter(t => t && t.suja && ehPraca(t)).length;
  if (!ped.length && !largadas) return '';
  const itens = ped.map(p => { const pr = PREDIOS[p.tipo], faltam = p.prazo - s.mes + 1;
    return `<small>💬 <b>${esc(p.nome)}</b> (${esc(bairroDe(p.casa).nome)}) quer ${pr.icone} ${pr.nome} a até ${RAIO_PEDIDO} quadras — faltam ${faltam} ${faltam === 1 ? 'mês' : 'meses'}, recompensa 💰 ${recompensaPedido(p)}</small>
      <div class="nec-acoes"><button class="chip" data-ver-lote="${p.casa}">👁️ Ver a casa</button><button class="chip" data-construir="${p.tipo}" data-lote="${p.casa}">🏗️ ${pr.icone} ${pr.nome}</button></div>`; }).join('');
  return `<li>
      <div class="nec-topo"><span>💬 Pedidos dos moradores</span><span>${ped.length} em aberto</span></div>
      ${barraNecessidade(ped.length ? 0 : 1)}${itens}
      ${largadas ? `<small>🧹 ${largadas} praça(s) largada(s), sem zeladoria: rendem só 30% da felicidade.</small>` : ''}
    </li>`;
}
// turistas também gostam de comer bem, de calçadão e de praça bonita
Object.assign(ATRACAO, { restaurante: 1.5, sorveteria: .6, bar: .8, pracaCoreto: 1, pracaAlimentacao: 1.2, calcadao: 1, parquinho: .5, roupas: .8, foodTruck: .5 });
