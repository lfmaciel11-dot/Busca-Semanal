// Abre o jogo no computador e no celular: miniaturas 3D prontas, sem rolagem lateral e sem erros.
const { abrirJogo, comecar, verificar, rodar } = require('./comum');

rodar('Regressão (computador e celular)', async nav => {
  for (const celular of [false, true]) {
    const { ctx, pag, erros } = await abrirJogo(nav, { celular });
    await comecar(pag);
    // o painel se atualiza a cada hora do relógio: espera todas as miniaturas, não só as primeiras
    await pag.waitForFunction(() => document.querySelectorAll('img.miniatura').length >= 87, null, { timeout: 90000 }).catch(() => {});
    const n = await pag.$$eval('img.miniatura', l => l.length);
    const hscroll = await pag.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1);
    const nome = celular ? 'celular' : 'computador';
    verificar(n >= 87, `${nome}: ${n} miniaturas`);
    verificar(!hscroll, `${nome}: sem rolagem lateral`);
    verificar(erros.length === 0, `${nome}: sem erros ${erros.join(' | ')}`);
    if (!celular) {
      const problemas = await pag.evaluate(() => {
        const p = [];
        const ok = q => q && Array.isArray(q.ops) && q.c >= 0 && q.c < q.ops.length;
        for (const [k, pr] of Object.entries(PREDIOS)) {
          if (pr.aula && k !== 'prefeitura' && !(pr.licenca && pr.licenca.length >= 3 && pr.licenca.every(ok))) p.push('licença de ' + k);
        }
        CASOS.forEach((c, i) => { if (!PREDIOS[c.predio] || !ok(c)) p.push('caso ' + i); });
        return p;
      });
      verificar(problemas.length === 0, 'conteúdo consistente (perguntas, respostas e casos) ' + problemas.join(', '));
    }
    await ctx.close();
  }
});
