// Turma online com um banco de dados falso (o mesmo formato do Artifact):
// professor cria a turma e a tarefa → aluno entra, cumpre a tarefa e erra uma questão → professor vê tudo.
const { abrirJogo, comecar, verificar, rodar } = require('./comum');
const { licencaEConstrucao } = require('./licenca');

function claudeFalso({ uid, editor, banco }) {
  const dados = new Map(Object.entries(banco || {}));
  window.__banco = dados;
  const snap = (p) => ({ id: p.split('/').pop(), exists: dados.has(p), data: () => dados.get(p) });
  const docRef = (p) => ({
    path: p,
    get: async () => snap(p),
    set: async v => { dados.set(p, JSON.parse(JSON.stringify(v))); },
    update: async v => { if (!dados.has(p)) throw { code: 'not_found' }; dados.set(p, { ...dados.get(p), ...JSON.parse(JSON.stringify(v)) }); },
    delete: async () => { dados.delete(p); },
    collection: c => colRef(p + '/' + c),
  });
  const consulta = (p, filtros, lim) => ({
    where: (f, op, v) => consulta(p, [...filtros, [f, v]], lim),
    limit: n => consulta(p, filtros, n),
    get: async () => ({ docs: [...dados.keys()].filter(k => k.startsWith(p + '/') && k.split('/').length === p.split('/').length + 1)
      .filter(k => filtros.every(([f, v]) => dados.get(k)[f] === v)).slice(0, lim || 1000).map(snap) }),
  });
  const colRef = p => ({ ...consulta(p, [], 0), doc: id => docRef(p + '/' + id) });
  const db = { doc: docRef, collection: colRef };
  const user = { id: async () => uid, canEdit: async () => editor, isOwner: async () => editor };
  window.claude = { use: async n => (n === 'db' ? db : n === 'user' ? user : null) };
}

async function abrirComo(nav, uid, editor, banco) {
  const r = await abrirJogo(nav, { antesDeCarregar: p => p.addInitScript(claudeFalso, { uid, editor, banco }) });
  await comecar(r.pag);
  return r;
}
const banco = pag => pag.evaluate(() => Object.fromEntries(window.__banco));
const clicar = (pag, sel) => pag.evaluate(q => document.querySelector(q).click(), sel);

rodar('Turma online, tarefa, questões mais erradas e certificado', async nav => {
  // 1. professor cria a turma e passa uma tarefa
  let { ctx, pag, erros } = await abrirComo(nav, 'prof', true, {});
  await pag.evaluate(() => abrirProfessor());
  await pag.waitForSelector('#t-turmas');
  await clicar(pag, '#t-turmas');
  await pag.waitForSelector('#t-nova');
  await pag.fill('#t-nova', '9º ano B');
  await clicar(pag, '#t-criar');
  await pag.waitForSelector('[data-abrir]');
  const codigo = await pag.$eval('[data-abrir]', b => b.dataset.abrir);
  verificar(/^[A-Z0-9]{6}$/.test(codigo), 'turma criada com código ' + codigo);
  await clicar(pag, '[data-abrir]');
  await pag.waitForSelector('#t-area');
  await pag.selectOption('#t-area', 'Direito Civil — Propriedade');
  await pag.fill('#t-texto', 'Estudem a aula de propriedade.');
  await clicar(pag, '#t-salvar');
  await pag.waitForTimeout(400);
  let b = await banco(pag);
  verificar(b['turmas/' + codigo].tarefa.area === 'Direito Civil — Propriedade', 'tarefa salva na turma');
  verificar(erros.length === 0, 'professor: sem erros ' + erros.join(' | '));
  await ctx.close();

  // 2. aluno entra, erra uma questão e cumpre a tarefa
  ({ ctx, pag, erros } = await abrirComo(nav, 'aluno1', false, b));
  await pag.evaluate(() => abrirProfessor());
  await pag.waitForSelector('#t-codigo');
  verificar(!(await pag.$('#t-turmas')), 'aluno não vê o painel do professor');
  await pag.fill('#t-codigo', codigo.toLowerCase());
  await pag.fill('#t-apelido', 'Bia');
  await clicar(pag, '#t-entrar');
  await pag.waitForTimeout(500);
  await pag.evaluate(() => { agendarRevisao({ t: 'prova', k: 'casa', q: 0 }); agendarRevisao({ t: 'prova', k: 'casa', q: 0 }); });
  verificar(await pag.evaluate(() => /Tarefa da turma/.test(document.getElementById('aba-missoes') ? document.getElementById('aba-missoes').innerHTML : (renderMissoes(), document.body.innerHTML))), 'tarefa aparece na aba Missões');
  await pag.evaluate(() => fecharModal());
  const r = await licencaEConstrucao(pag);
  verificar(r.construido, 'aluno tira a licença e constrói');
  await pag.evaluate(() => TurmaOnline.enviar(true));
  b = await banco(pag);
  const aluno = b['alunos/aluno1'];
  verificar(aluno && aluno.turma === codigo && aluno.apelido === 'Bia', 'progresso do aluno enviado à turma');
  verificar(aluno.tarefa && aluno.tarefa.feita, 'tarefa marcada como feita');
  verificar(aluno.erros['prova:casa:0'] >= 2, 'erros por questão registrados');
  verificar(erros.length === 0, 'aluno: sem erros ' + erros.join(' | '));
  await ctx.close();

  // 3. professor vê o aluno, a tarefa feita e a questão mais errada
  ({ ctx, pag, erros } = await abrirComo(nav, 'prof', true, b));
  await pag.evaluate(c => TurmaOnline.buscarTurma(c).then(abrirPainelOnline), codigo);
  await pag.waitForSelector('.tabela-desempenho');
  const painel = await pag.$eval('#modal-caixa', e => e.textContent);
  verificar(/Bia/.test(painel) && /concluída por 1 de 1/.test(painel), 'painel mostra o aluno e a tarefa concluída');
  verificar(/Questões mais erradas/.test(painel) && /usucapião|propriedade|imóvel/i.test(painel), 'relatório das questões mais erradas');
  await pag.screenshot({ path: require('path').join(__dirname, '..', '..', 'dist', 'painel-turma.png') });

  // 4. certificado
  await pag.evaluate(() => { s.historia = { cap: CAPITULOS.length, feitos: [], ativo: true }; s.aluno = 'Beatriz Souza'; abrirCertificado(); });
  await pag.waitForSelector('.certificado');
  verificar(/Beatriz Souza/.test(await pag.$eval('.certificado', e => e.textContent)), 'certificado com o nome do aluno');
  await pag.screenshot({ path: require('path').join(__dirname, '..', '..', 'dist', 'certificado.png') });
  verificar(erros.length === 0, 'professor: sem erros ' + erros.join(' | '));
  await ctx.close();
});
