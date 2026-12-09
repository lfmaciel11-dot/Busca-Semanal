// Extrai todos os textos jurídicos do jogo para revisão.
// Uso (na pasta cidade-legal): node ferramentas/revisao/extrair.js > dist/textos.json
// Abre o jogo num navegador sem tela (Playwright) e lê os dados já carregados.
const path = require('path');
const { chromium } = require('playwright');

(async () => {
  const raiz = path.resolve(__dirname, '..', '..');
  const nav = await chromium.launch();
  const pag = await nav.newPage();
  await pag.goto('file://' + path.join(raiz, 'index.html'));
  await pag.waitForFunction(() => typeof MUDANCAS_LEGAIS !== 'undefined');
  const itens = await pag.evaluate(() => {
    const out = [];
    const add = (onde, area, tipo, texto, base) => out.push({ onde, area, tipo, texto, base: base || '' });
    const baseDoFim = t => { const m = /\(([^()]*\d[^()]*)\)\.?\s*$/.exec(t); return m ? m[1] : ''; };
    const resp = (ops, c, exp) => ` → Resposta: ${ops[c]}. ${exp || ''}`.trimEnd();
    for (const [id, p] of Object.entries(PREDIOS)) {
      if (p.aula) {
        add(`${p.nome} › Aula`, p.area, 'Resumo da aula', p.aula.resumo);
        (p.aula.pontos || []).forEach((t, i) => add(`${p.nome} › Aula, ponto ${i + 1}`, p.area, 'Ponto da aula', t, baseDoFim(t)));
        if (p.aula.pratica) add(`${p.nome} › Aula, na prática`, p.area, 'Exemplo prático', p.aula.pratica);
      }
      if (p.bonus) add(`${p.nome} › Descrição`, p.area, 'Descrição', p.bonus);
      (p.licenca || []).forEach((q, i) => add(`${p.nome} › Prova, pergunta ${i + 1}`, p.area, 'Pergunta da prova', q.p + resp(q.ops, q.c, q.exp), q.exp));
    }
    CASOS.forEach((k, i) => add(`Caso ${i + 1}: ${k.titulo}`, (PREDIOS[k.predio] || {}).area || '', 'Caso de cidadão', k.texto + resp(k.ops, k.c, k.exp), k.base));
    AUDIENCIAS.forEach((a, i) => add(`Audiência ${i + 1}: ${a.titulo}`, a.area, 'Audiência no Fórum', `${a.autor[1]} / ${a.reu[1]}` + resp(a.ops, a.c, a.exp).replace('Resposta:', 'Decisão:'), a.base));
    for (const [tipo, lista] of Object.entries(OCORRENCIAS))
      lista.forEach((o, i) => add(`Ocorrência (${tipo}) ${i + 1}: ${o.titulo}`, 'Defesa Civil e Direito Penal', 'Ocorrência', o.texto + resp(o.ops, o.c, o.exp), o.base));
    BAIRROS.filter(b => b.lei).forEach(b => b.lei.pontos.forEach((t, i) => add(`Bairro ${b.nome} › ${b.lei.titulo}, ponto ${i + 1}`, 'Direito Urbanístico', 'Lei do bairro', t, b.lei.base)));
    PROJETOS_LEI.forEach(p => add(`Projeto de lei: ${p.titulo}`, 'Processo legislativo', 'Projeto de lei', `${p.texto} → ${p.constitucional ? 'Constitucional' : 'Inconstitucional'}. ${p.exp}`, p.base));
    for (const e of Object.values(EVENTOS)) if (e.dica) add(`Evento: ${e.titulo}`, 'Eventos', 'Dica de lei do evento', `${e.texto} ${e.dica}`);
    DILEMAS_ELEICAO.forEach((d, i) => add(`Eleição ${i + 1}: ${d.titulo}`, 'Direito Eleitoral', 'Dilema eleitoral', d.texto + resp(d.ops, d.c, d.exp), d.base));
    const extras = typeof CONTEUDO_EXTRA_REVISAO === 'function' ? CONTEUDO_EXTRA_REVISAO() : [];
    extras.forEach(x => add(x.onde, x.area, x.tipo, x.texto, x.base));
    for (const [t, d] of Object.entries(GLOSSARIO)) add(`Glossário: ${t}`, 'Glossário', 'Termo do glossário', d, baseDoFim(d));
    MUDANCAS_LEGAIS.forEach(m => add(`Mudanças nas leis: ${m.titulo}`, 'Atualização legislativa', 'Mudança legal', m.texto));
    return out;
  });
  await nav.close();
  process.stdout.write(JSON.stringify(itens, null, 1));
})();
