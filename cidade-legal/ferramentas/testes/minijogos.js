// Minijogos: aula rápida (pela tela de boas-vindas), Júri, sessão da Câmara e eleição simulada do Ano 1.
const path = require('path');
const { abrirJogo, verificar, rodar, RAIZ } = require('./comum');
const clicar = (pag, sel) => pag.evaluate(q => document.querySelector(q).click(), sel);
const foto = (pag, nome) => pag.screenshot({ path: path.join(RAIZ, 'dist', nome + '.png') });

// responde todas as perguntas do quiz aberto (escolhe sempre a primeira opção) e devolve o título do resultado
async function responderTudo(pag, fotoNome) {
  for (let k = 0; k < 20; k++) {
    await pag.waitForSelector('#modal-caixa .opcao, #modal-caixa .resultado');
    if (await pag.$('#modal-caixa .resultado')) break;
    await clicar(pag, '#modal-caixa .opcao');
    if (k === 0 && fotoNome) await foto(pag, fotoNome);
    await clicar(pag, '#m-prox');
  }
  return pag.$eval('#modal-caixa .resultado h2', e => e.textContent);
}

rodar('Minijogos', async nav => {
  const { pag, erros } = await abrirJogo(nav);
  await pag.waitForSelector('#m-rapida');
  await clicar(pag, '#m-rapida');
  await pag.waitForSelector('[data-tema]', { timeout: 15000 });
  verificar(await pag.$$eval('[data-tema]', l => l.length) >= 6, 'aula rápida: temas aparecem logo depois das boas-vindas');
  await foto(pag, 'aula-rapida-temas');
  await clicar(pag, '[data-tema="consumidor"]');
  await clicar(pag, '#m-desafio');
  await pag.waitForSelector('#quiz-relogio');
  verificar(/1[45]:\d\d/.test(await pag.$eval('#quiz-relogio', e => e.textContent)), 'relógio de 15 minutos');
  const t1 = await responderTudo(pag, 'aula-rapida-pergunta');
  verificar(!!t1 && await pag.evaluate(() => s.aulaRapida.partidas === 1 && s.aulaRapida.melhor.total === 10), 'aula rápida terminou com 10 perguntas e placar: ' + t1);

  await pag.evaluate(() => abrirJuri());
  await clicar(pag, '[data-juri="1:jurado"]');
  const t2 = await responderTudo(pag, 'juri');
  verificar(!!t2, 'Tribunal do Júri (jurado): ' + t2);
  await pag.evaluate(() => abrirJuri());
  await clicar(pag, '[data-juri="0:promotor"]');
  verificar(!!(await responderTudo(pag)), 'Tribunal do Júri (promotor)');

  await pag.evaluate(() => abrirSessaoCamara());
  await clicar(pag, '#m-sessao');
  const t3 = await responderTudo(pag, 'camara');
  verificar(!!t3 && await pag.evaluate(() => s.minijogos.camara === 1), 'sessão da Câmara: ' + t3);

  await pag.evaluate(() => { fecharModal(); s.mes = 10; s.eleicaoSimulada = null; s.revisar = []; aoPassarMes(); });
  await pag.waitForSelector('#m-simular', { timeout: 15000 });
  verificar(true, 'eleição simulada oferecida em outubro do Ano 1');
  await clicar(pag, '#m-simular');
  const t4 = await responderTudo(pag, 'eleicao-simulada');
  verificar(await pag.evaluate(() => s.eleicaoSimulada.feita === true), 'eleição simulada concluída: ' + t4);

  await pag.evaluate(() => { fecharModal(); document.querySelector('[data-aba="missoes"]') && document.querySelector('[data-aba="missoes"]').click(); renderMissoes(); });
  verificar(await pag.evaluate(() => !!document.querySelector('#aba-missoes [data-minijogo="juri"]')), 'menu de minijogos na aba Missões');
  verificar(await pag.evaluate(() => perguntaDaRevisao({ t: 'juri', k: 0 }) && perguntaDaRevisao({ t: 'camara', k: 7 }) && true), 'erros dos minijogos voltam na revisão espaçada');
  verificar(erros.length === 0, 'sem erros ' + erros.join(' | '));
});
