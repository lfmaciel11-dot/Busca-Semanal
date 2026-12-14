// Vida urbana: festas na cena, balões dos moradores, jornal do mês, turismo e bairros completos.
const path = require('path');
const { abrirJogo, comecar, verificar, rodar, RAIZ } = require('./comum');

rodar('Vida urbana', async nav => {
  const { pag, erros } = await abrirJogo(nav);
  await comecar(pag);
  await pag.waitForTimeout(1200);
  // cidade pequena sem serviços: os moradores reclamam nos balões
  await pag.evaluate(() => {
    const L = s.mapa.map((l, i) => (!l && s.bairros[bairroDe(i).id] && beiraRua(i)) ? i : -1).filter(i => i >= 0);
    ['casa', 'casa', 'casa', 'casa', 'casa', 'casa', 'casa', 'mercado', 'museu', 'casa'].forEach((t, k) => { s.mapa[L[k * 2 + 3]] = { tipo: t, nivel: 1 }; });
    s.xp = 5000; render();
  });
  await pag.waitForFunction(() => Mapa.falasNaCena() > 0, null, { timeout: 20000 }).catch(() => {});
  const falas = await pag.evaluate(() => ({ n: Mapa.falasNaCena(), lista: falasDosMoradores().map(f => f.emoji) }));
  verificar(falas.n > 0, `balões dos moradores no mapa: ${falas.n} (${falas.lista.join(' ')})`);
  // clicar no balão abre a fala com a lei e a solução
  const pos = await pag.evaluate(() => Mapa.posTelaFala(0));
  await pag.mouse.click(pos.x, pos.y);
  await pag.waitForTimeout(400);
  const modal = await pag.evaluate(() => { const m = document.querySelector('.modal:not(.oculto)'); return m ? m.innerText : ''; });
  verificar(/Voz do bairro/.test(modal) && /CF|Lei|LC/.test(modal), 'clicar no balão abre a fala do morador com a lei');
  const botao = await pag.evaluate(() => { const b = document.getElementById('m-fala-acao'); if (!b) return ''; const t = b.textContent; b.click(); return t; });
  const sel = await pag.evaluate(() => s.selecionado || (document.querySelector('.modal:not(.oculto)') ? 'modal' : ''));
  verificar(botao && sel, `o balão leva à solução: "${botao.trim()}" → ${sel}`);
  await pag.evaluate(() => { s.selecionado = null; document.querySelectorAll('.modal').forEach(m => m.classList.add('oculto')); render(); });

  // festas: carnaval, junina, natal e feira de domingo aparecem na cena
  await pag.evaluate(() => { s.eventosMes = ['carnaval', 'junina', 'natal']; s.dias = 7; render(); });
  await pag.waitForFunction(() => /feira/.test(Mapa.festasNaCena()), null, { timeout: 20000 }).catch(() => {});
  const festa = await pag.evaluate(() => Mapa.festasNaCena());
  verificar(['carnaval', 'junina', 'natal', 'feira'].every(f => festa.includes(f)), 'festas montadas na cidade: ' + festa);
  verificar(/\|\d+,\d+,\d+/.test(festa), 'junina, feira e árvore de Natal ganharam lotes livres');
  await pag.evaluate(() => { s.eventosMes = ['anoNovo']; Mapa.definirHora(21); });
  await pag.waitForFunction(() => Mapa.ultimoFogo() > 0, null, { timeout: 20000 }).catch(() => {});
  verificar(await pag.evaluate(() => Mapa.ultimoFogo() > 0), 'fogos de Ano Novo estouram à noite');

  // turismo: atrações trazem visitantes e ISS
  const tur = await pag.evaluate(() => { const c = calcular(); return { t: c.turismo.turistas, r: c.turismo.receita, ok: c.receita === c.renda + c.repasses.fpm + c.repasses.sus + c.repasses.fundeb + c.turismo.receita }; });
  verificar(tur.t > 0 && tur.r > 0, `museu atrai turistas: ${tur.t} visitantes, ISS de ${tur.r}`);
  verificar(tur.ok, 'receita do turismo entra na receita do mês');

  // jornal: sai no fim do mês com manchetes
  await pag.evaluate(() => { s.eventosMes = ['carnaval']; s.obrasMes = [s.mapa.findIndex(t => t && t.tipo === 'museu')]; proximoMes(); document.querySelectorAll('.modal').forEach(m => m.classList.add('oculto')); });
  const badge = await pag.evaluate(() => !document.getElementById('badge-jornal').classList.contains('oculto'));
  verificar(badge, 'o 📰 avisa que saiu jornal novo');
  await pag.evaluate(() => document.getElementById('btn-jornal').click());
  await pag.waitForTimeout(500);
  const jornal = await pag.evaluate(() => { const j = document.querySelector('.jornal'); return j ? j.innerText : ''; });
  verificar(/Jornal de/.test(jornal) && /Museu/.test(jornal) && /Carnaval/i.test(jornal) && /Você sabia/.test(jornal), 'jornal traz a obra do mês, a festa e o "Você sabia?"');
  await pag.screenshot({ path: path.join(RAIZ, 'dist', 'jornal.png') });
  await pag.evaluate(() => document.querySelectorAll('.modal').forEach(m => m.classList.add('oculto')));

  // bairro completo: moradias e os quatro serviços básicos
  const bairro = await pag.evaluate(() => {
    const L = s.mapa.map((l, i) => (!l && bairroDe(i).id === 'centro' && beiraRua(i)) ? i : -1).filter(i => i >= 0);
    ['escola', 'saude', 'delegacia', 'parque'].forEach((t, k) => { s.mapa[L[k]] = { tipo: t, nivel: 1 }; });
    render();
    return { completo: !!(s.bairrosCompletos && s.bairrosCompletos.centro), html: document.getElementById('aba-bairros').innerHTML };
  });
  verificar(bairro.completo && /Bairro completo/.test(bairro.html), 'Centro completo ganha selo ⭐');
  // trânsito: no cruzamento central nenhum carro passa por cima de quem está atravessando na faixa
  await pag.evaluate(() => { s.pop = 300; Mapa.definirHora(10); render(); });
  let atravessando = 0, perto = 0;
  for (let k = 0; k < 160 && atravessando < 15; k++) { // amostra até ver gente atravessando (com poucos quadros por segundo demora)
    const t = await pag.evaluate(() => { s.pop = 300; return Mapa.transito(); });
    t.pessoas.forEach(p => {
      if (Math.abs(p.h ? p.x - t.cx : p.z - t.cz) >= .5) return;
      atravessando++;
      if (t.carros.some(c => c.h !== p.h && Math.hypot(c.x - p.x, c.z - p.z) < .2)) perto++; // carros da pista que a pessoa cruza
    });
    await pag.waitForTimeout(500);
  }
  verificar(atravessando > 0 && perto === 0, `carros param para quem atravessa no cruzamento: ${atravessando} amostras de travessia, ${perto} com carro em cima`);
  verificar(!erros.length, 'sem erros no console: ' + erros.join(' | '));
});
