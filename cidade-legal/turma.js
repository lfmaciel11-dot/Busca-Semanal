/* ══ Turma online, tarefas do professor, questões mais erradas e certificado ══
   Funciona na versão publicada no Claude (banco de dados do Artifact):
   · turmas/<CÓDIGO>     criada pelo professor (quem pode editar a página): nome e tarefa da semana
   · alunos/<id>         progresso de cada aluno; só o próprio aluno e os professores leem
   Fora do Claude (arquivo, GitHub Pages) a turma online fica escondida e o resto segue igual. */

/* ── Erros por questão (para o relatório das mais erradas) ─────────────────── */
const chaveQuestao = r => [r.t, r.k, r.q == null ? '' : r.q].join(':');
if (typeof agendarRevisao === 'function') {
  const agendarOriginal = agendarRevisao;
  agendarRevisao = function (r) { // toda resposta errada passa por aqui
    try { s.erros = s.erros || {}; const k = chaveQuestao(r); s.erros[k] = (s.erros[k] || 0) + 1; } catch (e) { /* segue */ }
    return agendarOriginal(r);
  };
}
function questaoDaChave(k) {
  const [t, a, q] = k.split(':');
  const r = { t, k: /^\d+$/.test(a) ? +a : a, q: q === '' ? undefined : +q };
  try { return typeof perguntaDaRevisao === 'function' ? perguntaDaRevisao(r) : null; } catch (e) { return null; }
}
function htmlMaisErradas(contagem, titulo, limite = 10) {
  const lista = Object.entries(contagem).sort((a, b) => b[1] - a[1]).slice(0, limite)
    .map(([k, n]) => ({ n, q: questaoDaChave(k) })).filter(x => x.q);
  if (!lista.length) return `<p class="nota">${titulo}: ainda não há erros registrados.</p>`;
  return `<h3>${titulo}</h3><ol class="mais-erradas">${lista.map(({ n, q }) =>
    `<li><b>${esc(q.p.length > 160 ? q.p.slice(0, 157) + '…' : q.p)}</b><small>${esc(q.area)} · ${n} erro${n > 1 ? 's' : ''} · resposta: ${esc(q.ops[q.c])}</small></li>`).join('')}</ol>`;
}

/* ── Conexão com o banco do Artifact ──────────────────────────────────────── */
const TurmaOnline = (() => {
  let db = null, usuario = null, uid = null, pronto = null, ultimo = '', ultimaVez = 0, prof = null;
  function iniciar() {
    if (pronto) return pronto;
    pronto = (async () => {
      if (!window.claude || !claude.use) return false;
      try {
        const [d, u] = await Promise.all([claude.use('db'), claude.use('user')]);
        if (!d || !u) return false;
        db = d; usuario = u; uid = await u.id();
        return !!uid;
      } catch (e) { return false; }
    })();
    return pronto;
  }
  async function professor() {
    if (prof !== null) return prof;
    try { prof = !!(await iniciar()) && !!(await usuario.canEdit()); } catch (e) { prof = false; }
    return prof;
  }
  const gerarCodigo = () => Array.from({ length: 6 }, () => 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[Math.floor(Math.random() * 32)]).join('');
  const limparCodigo = c => String(c || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8);

  async function buscarTurma(codigo) {
    if (!(await iniciar())) return null;
    const d = await db.doc('turmas/' + limparCodigo(codigo)).get();
    return d.exists ? { codigo: d.id, ...d.data() } : null;
  }
  async function criarTurma(nome) {
    if (!(await professor())) throw new Error('sem permissão');
    let codigo = gerarCodigo();
    for (let i = 0; i < 4 && (await db.doc('turmas/' + codigo).get()).exists; i++) codigo = gerarCodigo();
    await db.doc('turmas/' + codigo).set({ nome: String(nome).slice(0, 60), dono: uid, criada: new Date().toISOString(), tarefa: null });
    return codigo;
  }
  async function minhasTurmas() {
    if (!(await professor())) return [];
    const q = await db.collection('turmas').where('dono', '==', uid).get();
    return q.docs.map(d => ({ codigo: d.id, ...d.data() }));
  }
  async function salvarTarefa(codigo, tarefa) {
    await db.doc('turmas/' + codigo).update({ tarefa: tarefa ? { ...tarefa, id: Date.now().toString(36) } : null });
  }
  async function alunosDa(codigo) {
    const q = codigo ? db.collection('alunos').where('turma', '==', codigo) : db.collection('alunos').limit(1000);
    return (await q.get()).docs.map(d => ({ id: d.id, ...d.data() }));
  }
  async function enviar(forcar) {
    if (!s.turmaOnline || !(await iniciar())) return false;
    const corpo = resumoAluno();
    const json = JSON.stringify({ ...corpo, atualizado: 0 });
    if (!forcar && (json === ultimo || Date.now() - ultimaVez < 15000)) return false;
    try {
      await db.doc('alunos/' + uid).set(corpo);
      ultimo = json; ultimaVez = Date.now();
      return true;
    } catch (e) { return false; }
  }
  async function sair() {
    try { if (await iniciar()) await db.doc('alunos/' + uid).delete(); } catch (e) { /* segue */ }
  }
  return { iniciar, professor, buscarTurma, criarTurma, minhasTurmas, salvarTarefa, alunosDa, enviar, sair, limparCodigo };
})();

/* ── O que o aluno envia ──────────────────────────────────────────────────── */
function resumoAluno() {
  const ls = linhasDesempenho(), total = ls.reduce((n, l) => n + l.total, 0), ok = ls.reduce((n, l) => n + l.ok, 0);
  const erros = Object.fromEntries(Object.entries(s.erros || {}).sort((a, b) => b[1] - a[1]).slice(0, 40));
  const t = s.turmaOnline || {};
  return {
    turma: t.codigo, apelido: (t.apelido || s.aluno || 'Aluno(a)').slice(0, 40), cidade: (s.nome || '').slice(0, 40),
    xp: Math.round(s.xp || 0), titulo: NIVEIS[nivelAtual()].titulo, licencas: Object.keys(s.licencas || {}).length,
    respostas: total, aproveitamento: total ? Math.round(ok / total * 100) : 0,
    areas: ls.slice(0, 30).map(l => ({ area: l.area, pct: l.pct, total: l.total })), erros,
    trilha: typeof trilhaAtual === 'function' ? trilhaAtual() : '', cap: s.historia ? s.historia.cap : 0,
    campanha: campanhaConcluida(), tarefa: t.tarefa ? { id: t.tarefa.id, feita: tarefaFeita(t.tarefa) } : null,
    aulaRapida: s.aulaRapida ? s.aulaRapida.melhor || null : null,
    mes: s.mes, atualizado: new Date().toISOString(),
  };
}
const campanhaConcluida = () => !!(s.historia && typeof CAPITULOS !== 'undefined' && s.historia.cap >= CAPITULOS.length);

/* ── Tarefas ──────────────────────────────────────────────────────────────── */
function tarefaFeita(t) {
  if (!t) return false;
  if (t.trilha && typeof trilhaAtual === 'function' && trilhaAtual() !== t.trilha) return false;
  if (t.area && !Object.keys(PREDIOS).some(k => PREDIOS[k].area === t.area && s.licencas[k])) return false;
  if (t.cap && !(s.historia && s.historia.cap >= t.cap)) return false;
  return true;
}
function textoTarefa(t) {
  const partes = [];
  if (t.area) partes.push(`tirar a licença de <b>${esc(t.area)}</b>`);
  if (t.cap && typeof CAPITULOS !== 'undefined') partes.push(`concluir até o capítulo <b>${t.cap}: ${esc(CAPITULOS[t.cap - 1].titulo)}</b> da campanha`);
  if (t.trilha && typeof TRILHAS === 'object' && TRILHAS[t.trilha]) partes.push(`jogar na trilha <b>${TRILHAS[t.trilha].icone} ${TRILHAS[t.trilha].nome}</b>`);
  return partes.join(', ');
}
function htmlTarefaTurma() {
  const t = s.turmaOnline && s.turmaOnline.tarefa;
  if (!t) return '';
  const feita = tarefaFeita(t);
  return `<div class="cartao-historia tarefa-turma ${feita ? 'feita' : 'ativo'}"><b>${feita ? '✅' : '📌'} Tarefa da turma ${esc(s.turmaOnline.nome || '')}</b>
    <p>${textoTarefa(t) ? 'Objetivo: ' + textoTarefa(t) + '.' : ''} ${t.texto ? esc(t.texto) : ''}</p>
    ${t.prazo ? `<small>Prazo: ${esc(t.prazo)}</small>` : ''}</div>`;
}
async function atualizarTarefaDaTurma() { // o aluno busca a tarefa atual quando abre o jogo
  if (!s.turmaOnline) return;
  try {
    const turma = await TurmaOnline.buscarTurma(s.turmaOnline.codigo);
    if (!turma) return;
    const antes = JSON.stringify(s.turmaOnline.tarefa || null);
    s.turmaOnline.nome = turma.nome; s.turmaOnline.tarefa = turma.tarefa || null;
    if (antes !== JSON.stringify(s.turmaOnline.tarefa) && turma.tarefa) toast(`📌 Nova tarefa da turma ${turma.nome}! Veja na aba Missões.`, true);
    render(); TurmaOnline.enviar(true);
  } catch (e) { /* segue */ }
}

/* ── Painel do aluno (dentro do Modo professor) ───────────────────────────── */
function htmlTurmaOnline() {
  if (!window.claude) return `<div class="cartao-turma"><b>🌐 Turma online</b><p class="nota">Na versão publicada no Claude, o aluno entra com o código da turma e o progresso chega sozinho ao professor. Aqui, use o código de entrega.</p></div>`;
  const t = s.turmaOnline;
  return `<div class="cartao-turma" id="cartao-turma"><b>🌐 Turma online</b>
    ${t ? `<p>Você está na turma <b>${esc(t.nome || t.codigo)}</b> (código ${esc(t.codigo)}) como <b>${esc(t.apelido)}</b>. Seu progresso é enviado automaticamente para o professor.</p>
      <div class="botoes-linha"><button class="btn pequeno" id="t-enviar">🔄 Enviar agora</button><button class="btn pequeno" id="t-sair">Sair da turma</button></div>`
    : `<p class="nota">Entre com o código que o professor passou. Ele verá seu apelido, sua pontuação e as questões que você errou (nada mais).</p>
      <div class="campos-aluno"><label class="campo">Código da turma<input id="t-codigo" maxlength="8" placeholder="ex.: K7P2QX" autocapitalize="characters"></label>
      <label class="campo">Apelido (primeiro nome)<input id="t-apelido" maxlength="30" value="${esc((s.aluno || '').split(' ')[0])}"></label></div>
      <div class="botoes-linha"><button class="btn primario pequeno" id="t-entrar">Entrar na turma</button></div>`}
    <div id="t-prof"></div></div>`;
}
function ligarTurmaOnline(cx) {
  const el = cx.querySelector('#cartao-turma');
  if (!el) return;
  const msg = (t) => toast(t, true);
  const entrar = el.querySelector('#t-entrar');
  if (entrar) entrar.onclick = async () => {
    const codigo = TurmaOnline.limparCodigo(el.querySelector('#t-codigo').value), apelido = el.querySelector('#t-apelido').value.trim();
    if (!codigo || !apelido) return msg('Preencha o código da turma e o apelido.');
    entrar.disabled = true;
    const turma = await TurmaOnline.buscarTurma(codigo).catch(() => null);
    if (!turma) { entrar.disabled = false; return msg('Turma não encontrada. Confira o código com o professor.'); }
    s.turmaOnline = { codigo, apelido, nome: turma.nome, tarefa: turma.tarefa || null };
    salvar(); render();
    const ok = await TurmaOnline.enviar(true);
    msg(ok ? `🎉 Você entrou na turma ${turma.nome}!` : 'Entrou na turma, mas não consegui enviar o progresso: peça ao professor acesso de "Pode interagir" à página.');
    abrirProfessor();
  };
  const enviar = el.querySelector('#t-enviar');
  if (enviar) enviar.onclick = async () => msg((await TurmaOnline.enviar(true)) ? 'Progresso enviado ao professor.' : 'Não consegui enviar agora. Tente mais tarde.');
  const sair = el.querySelector('#t-sair');
  if (sair) sair.onclick = async () => { await TurmaOnline.sair(); s.turmaOnline = null; salvar(); render(); abrirProfessor(); };
  TurmaOnline.professor().then(p => {
    if (!p) return;
    const alvo = el.querySelector('#t-prof');
    alvo.innerHTML = `<hr><b>👩‍🏫 Você é professor(a) desta página</b>
      <div class="botoes-linha"><button class="btn pequeno primario" id="t-turmas">Minhas turmas</button><button class="btn pequeno" id="t-erradas">📊 Questões mais erradas (todas as turmas)</button></div>`;
    alvo.querySelector('#t-turmas').onclick = abrirMinhasTurmas;
    alvo.querySelector('#t-erradas').onclick = () => abrirRelatorioErros(null, 'Todas as turmas');
  });
}

/* ── Painel do professor ──────────────────────────────────────────────────── */
async function abrirMinhasTurmas() {
  abrirModal('<div class="cab-modal" style="--cor:#7B40E8"><span class="icone-grande">👩‍🏫</span><div><small>Turma online</small><h2>Minhas turmas</h2></div></div><p class="nota">Carregando…</p>');
  let turmas = [];
  try { turmas = await TurmaOnline.minhasTurmas(); } catch (e) { /* mostra vazio */ }
  abrirModal(`<div class="cab-modal" style="--cor:#7B40E8"><span class="icone-grande">👩‍🏫</span><div><small>Turma online</small><h2>Minhas turmas</h2></div></div>
    ${turmas.length ? `<ul class="lista-turmas">${turmas.map(t => `<li><div><b>${esc(t.nome)}</b><small>Código para os alunos: <b class="codigo-turma">${esc(t.codigo)}</b></small></div>
      <button class="btn pequeno primario" data-abrir="${esc(t.codigo)}">Abrir</button></li>`).join('')}</ul>` : '<p class="nota">Você ainda não criou nenhuma turma.</p>'}
    <div class="campos-aluno"><label class="campo">Nome da nova turma<input id="t-nova" maxlength="60" placeholder="ex.: 9º ano B — 2027"></label></div>
    <p class="nota">Os alunos precisam ter acesso "Pode interagir" à página para enviar o progresso.</p>
    <div class="botoes"><button class="btn" id="m-voltar">Voltar</button><button class="btn primario" id="t-criar">➕ Criar turma</button></div>`, cx => {
    cx.querySelector('#m-voltar').onclick = abrirProfessor;
    cx.querySelectorAll('[data-abrir]').forEach(b => b.onclick = () => abrirPainelOnline(turmas.find(t => t.codigo === b.dataset.abrir)));
    cx.querySelector('#t-criar').onclick = async () => {
      const nome = cx.querySelector('#t-nova').value.trim();
      if (!nome) return toast('Dê um nome para a turma.');
      try { const codigo = await TurmaOnline.criarTurma(nome); toast(`Turma criada! Código: ${codigo}`, true); abrirMinhasTurmas(); }
      catch (e) { toast('Não consegui criar a turma agora.', true); }
    };
  });
}

function opcoesAreas(sel) {
  const areas = [...new Set(Object.values(PREDIOS).filter(p => p.aula).map(p => p.area))].sort((a, b) => a.localeCompare(b, 'pt'));
  return '<option value="">— qualquer —</option>' + areas.map(a => `<option ${a === sel ? 'selected' : ''}>${esc(a)}</option>`).join('');
}
async function abrirPainelOnline(turma) {
  let alunos = [];
  try { alunos = await TurmaOnline.alunosDa(turma.codigo); } catch (e) { /* vazio */ }
  const t = turma.tarefa || {};
  const fezTarefa = a => t.id && a.tarefa && a.tarefa.id === t.id && a.tarefa.feita;
  alunos.sort((a, b) => (b.xp || 0) - (a.xp || 0));
  const erros = {};
  alunos.forEach(a => Object.entries(a.erros || {}).forEach(([k, n]) => { erros[k] = (erros[k] || 0) + n; }));
  const quando = iso => { try { return new Date(iso).toLocaleDateString('pt-BR'); } catch (e) { return ''; } };
  abrirModal(`<div class="cab-modal" style="--cor:#7B40E8"><span class="icone-grande">🏫</span><div><small>Turma online · código ${esc(turma.codigo)}</small><h2>${esc(turma.nome)}</h2></div></div>
    <h3>📌 Tarefa da semana</h3>
    <div class="campos-aluno">
      <label class="campo">Área (licença)<select id="t-area">${opcoesAreas(t.area)}</select></label>
      <label class="campo">Capítulo da campanha<select id="t-cap"><option value="">—</option>${typeof CAPITULOS !== 'undefined' ? CAPITULOS.map((c, i) => `<option value="${i + 1}" ${+t.cap === i + 1 ? 'selected' : ''}>${i + 1}. ${esc(c.titulo)}</option>`).join('') : ''}</select></label>
      <label class="campo">Trilha<select id="t-trilha"><option value="">— qualquer —</option>${typeof TRILHAS === 'object' ? Object.entries(TRILHAS).map(([k, v]) => `<option value="${k}" ${t.trilha === k ? 'selected' : ''}>${v.icone} ${esc(v.nome)}</option>`).join('') : ''}</select></label>
      <label class="campo">Prazo<input id="t-prazo" maxlength="30" value="${esc(t.prazo || '')}" placeholder="ex.: sexta, 12/3"></label>
    </div>
    <label class="campo">Recado para a turma<input id="t-texto" maxlength="200" value="${esc(t.texto || '')}"></label>
    <div class="botoes-linha"><button class="btn primario pequeno" id="t-salvar">Salvar tarefa</button><button class="btn pequeno" id="t-limpar">Remover tarefa</button></div>
    <h3>👥 Alunos (${alunos.length})</h3>
    ${alunos.length ? `<div class="tabela-rolagem"><table class="tabela-desempenho"><thead><tr><th>Aluno</th><th>XP</th><th>Licenças</th><th>Acertos</th><th>Campanha</th><th>Tarefa</th><th>Atualizado</th></tr></thead><tbody>
      ${alunos.map(a => `<tr><td>${esc(a.apelido || '?')}<small> ${esc(a.titulo || '')}</small></td><td>${a.xp || 0}</td><td>${a.licencas || 0}</td>
        <td><span class="barra-pct ${a.aproveitamento >= 80 ? 'bom' : a.aproveitamento >= 60 ? 'medio' : 'fraco'}"><i style="width:${a.aproveitamento || 0}%"></i></span> ${a.aproveitamento || 0}%</td>
        <td>${a.campanha ? '🏆' : `cap. ${(a.cap || 0) + 1}`}</td><td>${t.id ? (fezTarefa(a) ? '✅' : '⏳') : '—'}</td><td>${quando(a.atualizado)}</td></tr>`).join('')}
    </tbody></table></div>
    ${t.id ? `<p class="nota">Tarefa concluída por ${alunos.filter(fezTarefa).length} de ${alunos.length}.</p>` : ''}`
    : `<p class="nota">Nenhum aluno entrou ainda. Passe o código <b class="codigo-turma">${esc(turma.codigo)}</b>: no jogo, 🎓 Modo professor → Turma online.</p>`}
    ${htmlMaisErradas(erros, '📊 Questões mais erradas da turma')}
    <div class="botoes"><button class="btn" id="m-voltar">Voltar</button><button class="btn" id="t-atualizar">🔄 Atualizar</button><button class="btn primario" id="m-fechar">Fechar</button></div>`, cx => {
    cx.querySelector('#m-voltar').onclick = abrirMinhasTurmas;
    cx.querySelector('#m-fechar').onclick = fecharModal;
    cx.querySelector('#t-atualizar').onclick = async () => abrirPainelOnline((await TurmaOnline.buscarTurma(turma.codigo)) || turma);
    cx.querySelector('#t-salvar').onclick = async () => {
      const nova = { area: cx.querySelector('#t-area').value, cap: +cx.querySelector('#t-cap').value || 0, trilha: cx.querySelector('#t-trilha').value,
        prazo: cx.querySelector('#t-prazo').value.trim(), texto: cx.querySelector('#t-texto').value.trim() };
      if (!nova.area && !nova.cap && !nova.trilha && !nova.texto) return toast('Escolha uma área, um capítulo, uma trilha ou escreva um recado.');
      try { await TurmaOnline.salvarTarefa(turma.codigo, nova); toast('Tarefa enviada para a turma!', true); abrirPainelOnline(await TurmaOnline.buscarTurma(turma.codigo)); }
      catch (e) { toast('Não consegui salvar a tarefa.', true); }
    };
    cx.querySelector('#t-limpar').onclick = async () => { await TurmaOnline.salvarTarefa(turma.codigo, null).catch(() => {}); abrirPainelOnline({ ...turma, tarefa: null }); };
  });
}
async function abrirRelatorioErros(codigo, nome) {
  let alunos = [];
  try { alunos = await TurmaOnline.alunosDa(codigo); } catch (e) { /* vazio */ }
  const erros = {};
  alunos.forEach(a => Object.entries(a.erros || {}).forEach(([k, n]) => { erros[k] = (erros[k] || 0) + n; }));
  abrirModal(`<div class="cab-modal" style="--cor:#7B40E8"><span class="icone-grande">📊</span><div><small>${esc(nome)} · ${alunos.length} aluno(s)</small><h2>Questões mais erradas</h2></div></div>
    <p class="nota">Use para escolher o que retomar em aula. Cada linha mostra a pergunta, a área e a resposta certa.</p>
    ${htmlMaisErradas(erros, 'Top 15', 15)}
    <div class="botoes"><button class="btn" id="m-voltar">Voltar</button><button class="btn primario" id="m-fechar">Fechar</button></div>`, cx => {
    cx.querySelector('#m-voltar').onclick = abrirProfessor;
    cx.querySelector('#m-fechar').onclick = fecharModal;
  });
}

/* ── Certificado ──────────────────────────────────────────────────────────── */
const META_TRILHA = { licencas: 12, aproveitamento: 70, respostas: 20 };
function estatisticasAluno() {
  const ls = linhasDesempenho(), total = ls.reduce((n, l) => n + l.total, 0), ok = ls.reduce((n, l) => n + l.ok, 0);
  return { total, pct: total ? Math.round(ok / total * 100) : 0, licencas: Object.keys(s.licencas || {}).length, areas: ls.filter(l => l.total >= 2 && l.pct >= 70).map(l => l.area) };
}
function trilhaConcluida() {
  const e = estatisticasAluno();
  return e.licencas >= META_TRILHA.licencas && e.pct >= META_TRILHA.aproveitamento && e.total >= META_TRILHA.respostas;
}
function certificadosDisponiveis() {
  const c = [];
  if (campanhaConcluida()) c.push('campanha');
  if (trilhaConcluida()) c.push('trilha');
  return c;
}
function htmlCertificados() {
  const disp = certificadosDisponiveis(), e = estatisticasAluno();
  if (disp.length) return `<div class="cartao-historia certificado-pronto"><b>🎓 Certificado disponível!</b>
    <p>${disp.includes('campanha') ? 'Você concluiu a campanha.' : ''} ${disp.includes('trilha') ? 'Você concluiu a trilha de estudo.' : ''}</p>
    <button class="btn primario pequeno" id="btn-certificado">Ver e imprimir o certificado</button></div>`;
  return `<p class="nota">🎓 Certificado: conclua a campanha ou chegue a ${META_TRILHA.licencas} licenças com ${META_TRILHA.aproveitamento}% de acertos (agora: ${e.licencas} licenças, ${e.pct}%).</p>`;
}
function codigoVerificacao(texto) { // pequeno resumo do conteúdo do certificado, para conferência
  let h = 2166136261;
  for (const ch of texto) { h ^= ch.codePointAt(0); h = Math.imul(h, 16777619) >>> 0; }
  return h.toString(36).toUpperCase().padStart(7, '0');
}
function htmlCertificado(nome) {
  const disp = certificadosDisponiveis(), e = estatisticasAluno();
  const trilha = typeof TRILHAS === 'object' ? TRILHAS[trilhaAtual()] : null;
  const data = new Date().toLocaleDateString('pt-BR', { day: 'numeric', month: 'long', year: 'numeric' });
  const feito = [disp.includes('campanha') ? `concluiu os ${CAPITULOS.length} capítulos do modo campanha` : '', disp.includes('trilha') && trilha ? `concluiu a trilha ${trilha.nome}` : ''].filter(Boolean).join(' e ');
  const cod = codigoVerificacao([nome, s.nome, feito, e.licencas, e.pct, data].join('|'));
  return `<div class="certificado">
    <img class="cert-logo" src="marca/logo-roxo.png" alt="Educa Direito">
    <p class="cert-sobre">Certificado de conclusão</p>
    <p>Certificamos que</p>
    <h2 class="cert-nome">${esc(nome)}</h2>
    <p>${feito} no jogo educativo <b>Cidade Legal</b>, administrando a cidade de <b>${esc(s.nome || 'Cidade Legal')}</b>,
      com <b>${e.licencas} licença${e.licencas === 1 ? '' : 's'}</b> conquistada${e.licencas === 1 ? '' : 's'}${e.total ? ` e <b>${e.pct}% de acertos</b> em ${e.total} questões de Direito` : ''}.</p>
    ${e.areas.length ? `<p class="cert-areas">Áreas com bom domínio: ${e.areas.slice(0, 8).map(esc).join(' · ')}</p>` : ''}
    <div class="cert-rodape"><span>${data}</span><span>Título: ${esc(NIVEIS[nivelAtual()].titulo)}</span><span>Código ${cod}</span></div>
    <small class="cert-aviso">Atividade educativa do Educa Direito. Não substitui curso ou certificação oficial.</small>
  </div>`;
}
function abrirCertificado() {
  if (!certificadosDisponiveis().length) return toast('O certificado aparece quando você concluir a campanha ou a trilha.');
  const nome = (s.aluno || (s.turmaOnline && s.turmaOnline.apelido) || '').trim();
  abrirModal(`<div class="cab-modal" style="--cor:#7B40E8"><span class="icone-grande">🎓</span><div><small>Parabéns!</small><h2>Seu certificado</h2></div></div>
    <label class="campo">Nome no certificado<input id="c-nome" maxlength="60" value="${esc(nome)}" placeholder="Seu nome completo"></label>
    <div id="c-previa">${htmlCertificado(nome || 'Seu nome')}</div>
    <div class="botoes"><button class="btn" id="m-fechar">Fechar</button><button class="btn primario" id="c-imprimir">🖨️ Imprimir ou salvar em PDF</button></div>`, cx => {
    const campo = cx.querySelector('#c-nome');
    campo.oninput = () => { s.aluno = campo.value.trim(); cx.querySelector('#c-previa').innerHTML = htmlCertificado(campo.value.trim() || 'Seu nome'); salvar(); };
    cx.querySelector('#m-fechar').onclick = fecharModal;
    cx.querySelector('#c-imprimir').onclick = () => {
      if (!campo.value.trim()) { campo.focus(); return toast('Escreva seu nome para imprimir.'); }
      const folha = document.createElement('div');
      folha.id = 'folha-impressao';
      folha.innerHTML = htmlCertificado(campo.value.trim());
      document.body.appendChild(folha);
      document.body.classList.add('imprimindo');
      const limpar = () => { document.body.classList.remove('imprimindo'); folha.remove(); window.removeEventListener('afterprint', limpar); };
      window.addEventListener('afterprint', limpar);
      setTimeout(() => { try { window.print(); } catch (e) { toast('Use o menu do navegador para imprimir.'); } setTimeout(limpar, 1500); }, 300);
    };
  });
}

/* ── Ligações com o resto do jogo ─────────────────────────────────────────── */
if (typeof aoSalvar === 'function') {
  const aoSalvarOriginal = aoSalvar;
  aoSalvar = function () { const r = aoSalvarOriginal.apply(this, arguments); if (s && s.turmaOnline) TurmaOnline.enviar(false); return r; };
}
document.addEventListener('click', e => {
  if (e.target && e.target.id === 'btn-certificado') abrirCertificado();
});
setTimeout(atualizarTarefaDaTurma, 2500);
