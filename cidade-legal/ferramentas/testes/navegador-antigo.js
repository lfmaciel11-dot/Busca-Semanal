// Simula navegadores antigos (Safari < 16.4 não entende lookbehind "(?<"; alguns não entendem \p{L})
// e confere que o jogo abre, concede a licença e constrói.
const { abrirJogo, comecar, verificar, rodar } = require('./comum');
const { licencaEConstrucao } = require('./licenca');

const SIMULACOES = {
  'sem lookbehind (Safari antigo)': /\(\?<[=!]/.source,
  'sem \\p{L} (navegador muito antigo)': /\\p\{/.source,
};

rodar('Navegadores antigos', async nav => {
  for (const [nome, proibido] of Object.entries(SIMULACOES)) {
    const { ctx, pag, erros } = await abrirJogo(nav, {
      antesDeCarregar: p => p.addInitScript(fonte => {
        const Original = RegExp, re = new Original(fonte);
        const Falso = function (padrao, flags) {
          const txt = padrao instanceof Original ? padrao.source : String(padrao);
          if (re.test(txt)) throw new SyntaxError('Invalid regular expression (simulado): ' + txt.slice(0, 40));
          return new Original(padrao, flags);
        };
        Falso.prototype = Original.prototype;
        Object.setPrototypeOf(Falso, Original);
        window.RegExp = Falso;
      }, proibido),
    });
    await comecar(pag);
    const r = await licencaEConstrucao(pag);
    verificar(r.construido, `${nome}: licença e construção funcionam`);
    const graves = erros.filter(e => !/simulado/.test(e));
    verificar(graves.length === 0, `${nome}: sem outros erros ${graves.join(' | ')}`);
    await ctx.close();
  }
});
