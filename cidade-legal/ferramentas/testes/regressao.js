// Abre o jogo no computador e no celular: miniaturas 3D prontas, sem rolagem lateral e sem erros.
const { abrirJogo, comecar, verificar, rodar } = require('./comum');

rodar('Regressão (computador e celular)', async nav => {
  for (const celular of [false, true]) {
    const { ctx, pag, erros } = await abrirJogo(nav, { celular });
    await comecar(pag);
    await pag.waitForFunction(() => document.querySelectorAll('img.miniatura').length > 50, null, { timeout: 60000 });
    const n = await pag.$$eval('img.miniatura', l => l.length);
    const hscroll = await pag.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1);
    const nome = celular ? 'celular' : 'computador';
    verificar(n >= 87, `${nome}: ${n} miniaturas`);
    verificar(!hscroll, `${nome}: sem rolagem lateral`);
    verificar(erros.length === 0, `${nome}: sem erros ${erros.join(' | ')}`);
    await ctx.close();
  }
});
