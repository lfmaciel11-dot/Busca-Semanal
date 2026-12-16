/* ══════════════════════════════════════════════════════════════════════════
   CIDADE LEGAL — Crescimento: portes da cidade, requisitos das obras e prédios novos
   • A cidade sobe de porte (Povoado → Vila → Cidade pequena → média → grande → Metrópole regional)
     só quando cumpre as metas de cada porte; sem elas, a população para no limite do porte seguinte.
   • Obras maiores têm requisitos (água, esgoto, ônibus, escolas, porte da cidade...).
   • Prédios novos: UPA, escola técnica, universidade, CREAS, cemitério, subestação, central de
     reciclagem, agroindústria, armazém de grãos, feira do produtor, parque tecnológico,
     conjunto habitacional e edifício residencial.
   Carregado logo depois de dados.js (antes da cena 3D montar as miniaturas).
   ══════════════════════════════════════════════════════════════════════════ */

Object.assign(PREDIOS, {
  upa: {
    nome: 'UPA 24h', icone: '🚑', area: 'Saúde: urgência e emergência', cor: '#D32F2F', cat: 'servicos', servico: 'saude', fatorCap: 2,
    custo: 380, nivel: 2,
    efeito: { renda: 0, manutencao: 14, pop: 0, felicidade: 6 },
    bonus: 'Atende urgências dia e noite: o dobro de pessoas de um posto de saúde.',
    aula: {
      resumo: 'A UPA atende urgências e emergências 24 horas, entre o posto de saúde e o hospital. Ninguém pode ficar sem socorro.',
      pontos: [
        'A saúde é direito de todos e dever do Estado (CF, art. 196); o SUS atende de forma universal, integral e gratuita (Lei 8.080/1990, art. 7º).',
        'A UPA faz parte da Rede de Atenção às Urgências do SUS e funciona 24 horas por dia, todos os dias.',
        'Deixar de socorrer quem está em perigo, podendo fazê-lo sem risco, é crime de omissão de socorro (Código Penal, art. 135).',
        'Exigir cheque-caução, nota promissória ou garantia como condição para atender uma emergência é crime (Código Penal, art. 135-A, incluído pela Lei 12.653/2012).',
      ],
      pratica: 'Um hospital particular exige um cheque-caução antes de atender um paciente em emergência? É crime: o atendimento não pode depender de garantia (CP, art. 135-A).',
    },
    licenca: [
      { p: 'Exigir cheque-caução para atender uma emergência é:', ops: ['Permitido em hospital particular', 'Crime (Código Penal, art. 135-A)', 'Obrigatório', 'Só uma falta administrativa'], c: 1, exp: 'Código Penal, art. 135-A (Lei 12.653/2012).' },
      { p: 'O SUS deve atender:', ops: ['Só quem contribui para o INSS', 'Todos, de forma universal e gratuita', 'Só quem tem carteira assinada', 'Só crianças'], c: 1, exp: 'CF, art. 196; Lei 8.080/1990, art. 7º.' },
      { p: 'Quem vê alguém ferido e, podendo ajudar sem risco, não socorre nem chama socorro comete:', ops: ['Nada', 'Omissão de socorro', 'Furto', 'Infração de trânsito'], c: 1, exp: 'Código Penal, art. 135.' },
    ],
  },
  escolaTecnica: {
    nome: 'Escola técnica', icone: '🛠️', area: 'Educação profissional e aprendizagem', cor: '#00897B', cat: 'servicos', servico: 'educacao', fatorCap: 1.5,
    custo: 420, nivel: 3,
    efeito: { renda: 0, manutencao: 14, pop: 0, felicidade: 6 },
    bonus: 'Forma técnicos para as empresas e atende 50% mais alunos que uma escola comum.',
    aula: {
      resumo: 'A escola técnica une estudo e trabalho: o jovem sai com uma profissão. E o trabalho do adolescente tem regras próprias.',
      pontos: [
        'A educação profissional e tecnológica integra-se aos diferentes níveis de educação e às dimensões do trabalho, da ciência e da tecnologia (LDB, Lei 9.394/1996, art. 39).',
        'O curso técnico de nível médio pode ser feito junto com o ensino médio (integrado ou concomitante) ou depois dele (LDB, art. 36-B).',
        'O aprendiz, de 14 a 24 anos, tem contrato de trabalho especial, com formação técnico-profissional e escola garantida (CLT, art. 428).',
        'É proibido qualquer trabalho a menores de 16 anos, salvo como aprendiz, a partir dos 14 (CF, art. 7º, XXXIII).',
      ],
      pratica: 'Uma empresa quer contratar um menino de 13 anos como aprendiz? Não pode: a aprendizagem só começa aos 14 anos (CF, art. 7º, XXXIII).',
    },
    licenca: [
      { p: 'A partir de que idade o adolescente pode trabalhar como aprendiz?', ops: ['10 anos', '14 anos', '16 anos', '18 anos'], c: 1, exp: 'CF, art. 7º, XXXIII; CLT, art. 428.' },
      { p: 'Até que idade vale o contrato de aprendizagem (para quem não tem deficiência)?', ops: ['18 anos', '21 anos', '24 anos', '30 anos'], c: 2, exp: 'CLT, art. 428.' },
      { p: 'O curso técnico pode ser feito junto com o ensino médio?', ops: ['Não, nunca', 'Sim, de forma integrada ou concomitante', 'Só depois da faculdade', 'Só em escola particular'], c: 1, exp: 'LDB, art. 36-B.' },
    ],
  },
  universidade: {
    nome: 'Universidade', icone: '🎓', area: 'Ensino superior, pesquisa e extensão', cor: '#283593', cat: 'servicos', servico: 'educacao', fatorCap: 3, alcance: 12, unico: true,
    custo: 900, nivel: 4,
    efeito: { renda: 30, manutencao: 24, pop: 0, felicidade: 10 },
    bonus: 'Atende estudantes de longe (12 quadras) e abre caminho para o parque tecnológico.',
    aula: {
      resumo: 'A universidade ensina, pesquisa e leva conhecimento à comunidade. Tem autonomia, e o acesso a ela tem políticas de inclusão.',
      pontos: [
        'As universidades têm autonomia didático-científica, administrativa e de gestão financeira, e obedecem à indissociabilidade entre ensino, pesquisa e extensão (CF, art. 207).',
        'Nas universidades federais, pelo menos metade das vagas é reservada a quem cursou todo o ensino médio em escola pública, com parte para pretos, pardos, indígenas, quilombolas e pessoas com deficiência (Lei 12.711/2012, com a Lei 14.723/2023).',
        'O ProUni dá bolsas em faculdades particulares a estudantes de baixa renda (Lei 11.096/2005).',
        'O ensino é livre à iniciativa privada, com autorização e avaliação de qualidade pelo Poder Público (CF, art. 209).',
      ],
      pratica: 'A universidade quer mudar o currículo de um curso. Precisa da autorização do prefeito? Não: ela tem autonomia didático-científica (CF, art. 207).',
    },
    licenca: [
      { p: 'Ensino, pesquisa e extensão nas universidades são:', ops: ['Opcionais', 'Indissociáveis', 'Só o ensino é obrigatório', 'Definidos pelo prefeito'], c: 1, exp: 'CF, art. 207.' },
      { p: 'Nas universidades federais, quantas vagas são reservadas a quem estudou em escola pública?', ops: ['Nenhuma', '10%', 'Pelo menos 50%', 'Todas'], c: 2, exp: 'Lei 12.711/2012, art. 1º.' },
      { p: 'O ProUni oferece:', ops: ['Bolsas em faculdades particulares para estudantes de baixa renda', 'Empréstimo para comprar carro', 'Vaga em concurso público', 'Merenda escolar'], c: 0, exp: 'Lei 11.096/2005.' },
    ],
  },
  creas: {
    nome: 'CREAS', icone: '🛡️', area: 'Assistência social: proteção especial', cor: '#6A1B9A', cat: 'social',
    custo: 260, nivel: 2,
    efeito: { renda: 0, manutencao: 10, pop: 0, felicidade: 6 },
    bonus: 'Acompanha famílias com direitos violados (violência, abandono, trabalho infantil).',
    aula: {
      resumo: 'O CRAS previne; o CREAS acompanha quem já teve um direito violado. A assistência social é para quem dela precisar.',
      pontos: [
        'A assistência social é prestada a quem dela necessitar, independentemente de contribuição à seguridade social (CF, art. 203).',
        'O CREAS oferece atendimento especializado a famílias e pessoas em situação de risco pessoal ou social, por violação de direitos (Lei 8.742/1993, LOAS, art. 6º-C, §2º).',
        'O CRAS cuida da proteção social básica, que previne situações de risco; o CREAS, da proteção especial (LOAS, art. 6º-C).',
        'Médicos, professores e responsáveis por escolas e creches devem comunicar ao Conselho Tutelar suspeita de maus-tratos contra criança ou adolescente (ECA, arts. 13 e 245).',
      ],
      pratica: 'Uma professora suspeita que um aluno sofre maus-tratos em casa? Deve comunicar o Conselho Tutelar, e a família pode ser acompanhada pelo CREAS (ECA, arts. 13 e 245).',
    },
    licenca: [
      { p: 'Quem acompanha famílias com direitos já violados (violência, abandono)?', ops: ['CRAS', 'CREAS', 'Cartório', 'Banco'], c: 1, exp: 'LOAS, art. 6º-C.' },
      { p: 'A assistência social exige ter contribuído para a previdência?', ops: ['Sim, sempre', 'Não: é para quem dela precisar', 'Só para idosos', 'Só para quem trabalha'], c: 1, exp: 'CF, art. 203.' },
      { p: 'O professor que suspeita de maus-tratos contra um aluno deve:', ops: ['Ignorar', 'Comunicar ao Conselho Tutelar', 'Esperar o fim do ano', 'Avisar só os colegas'], c: 1, exp: 'ECA, arts. 13 e 245.' },
    ],
  },
  cemiterio: {
    nome: 'Cemitério', icone: '🪦', area: 'Serviço funerário e meio ambiente', cor: '#607D8B', cat: 'comunidade',
    custo: 240, nivel: 2,
    efeito: { renda: 6, manutencao: 6, pop: 0, felicidade: 3 },
    bonus: 'Precisa ficar a pelo menos 3 lotes do rio ou da lagoa (lençol freático).',
    aula: {
      resumo: 'O serviço funerário é do município, e o cemitério precisa de licença ambiental para não contaminar a água.',
      pontos: [
        'O serviço funerário é assunto de interesse local, de competência do Município (CF, art. 30, I e V).',
        'Cemitério precisa de licenciamento ambiental, com estudo do solo e do nível do lençol freático, para não contaminar a água (Resolução CONAMA 335/2003).',
        'Violar ou profanar sepultura e vilipendiar cadáver são crimes (Código Penal, arts. 210 e 212).',
      ],
      pratica: 'A prefeitura quer abrir o cemitério num terreno encharcado, à beira do rio? Não pode: o licenciamento exige distância segura do lençol freático (Resolução CONAMA 335/2003).',
    },
    licenca: [
      { p: 'Quem organiza o serviço funerário da cidade?', ops: ['A União', 'O Município', 'O Estado', 'Cada família sozinha'], c: 1, exp: 'CF, art. 30, I e V.' },
      { p: 'Por que o cemitério precisa de licenciamento ambiental?', ops: ['Para cobrar taxa', 'Para não contaminar o solo e o lençol freático', 'Não precisa', 'Por causa do trânsito'], c: 1, exp: 'Resolução CONAMA 335/2003.' },
      { p: 'Violar uma sepultura é:', ops: ['Permitido à noite', 'Crime', 'Só falta de educação', 'Infração de trânsito'], c: 1, exp: 'Código Penal, art. 210.' },
    ],
  },
  subestacao: {
    nome: 'Subestação de energia', icone: '🔌', area: 'Energia elétrica: serviço público', cor: '#F9A825', cat: 'infra', servico: 'energia',
    custo: 300, nivel: 2,
    efeito: { renda: 0, manutencao: 10, pop: 0, felicidade: 0 },
    bonus: 'Leva energia a mais 140 pessoas pela rede.',
    aula: {
      resumo: 'Energia elétrica é serviço público federal, prestado por concessionária, que deve ser adequado e contínuo.',
      pontos: [
        'Explorar os serviços e instalações de energia elétrica é competência da União, diretamente ou por concessão (CF, art. 21, XII, "b").',
        'A ANEEL regula e fiscaliza a produção, a transmissão e a distribuição de energia (Lei 9.427/1996).',
        'Serviço adequado é o que satisfaz as condições de regularidade, continuidade, eficiência, segurança, atualidade, generalidade, cortesia e modicidade das tarifas (Lei 8.987/1995, art. 6º, §1º).',
        'Os órgãos públicos e as concessionárias devem fornecer serviços adequados, eficientes, seguros e, quanto aos essenciais, contínuos (CDC, art. 22).',
      ],
      pratica: 'A luz do bairro cai toda semana? A concessionária responde pelo serviço inadequado, e o consumidor pode reclamar à ANEEL e ao Procon (CDC, art. 22).',
    },
    licenca: [
      { p: 'De quem é a competência sobre os serviços de energia elétrica?', ops: ['Do Município', 'Da União', 'Do bairro', 'Do síndico'], c: 1, exp: 'CF, art. 21, XII, "b".' },
      { p: 'Quem regula e fiscaliza o setor elétrico?', ops: ['ANATEL', 'ANEEL', 'ANVISA', 'ANAC'], c: 1, exp: 'Lei 9.427/1996.' },
      { p: 'Serviço público adequado precisa ser:', ops: ['Caro e lento', 'Regular, contínuo, eficiente e seguro', 'Só de dia', 'Opcional'], c: 1, exp: 'Lei 8.987/1995, art. 6º, §1º.' },
    ],
  },
  reciclagem: {
    nome: 'Central de reciclagem', icone: '♻️', area: 'Resíduos sólidos e catadores', cor: '#2E7D32', cat: 'infra',
    custo: 260, nivel: 2,
    efeito: { renda: 12, manutencao: 8, pop: 0, felicidade: 5 },
    bonus: 'Triagem do lixo reciclável com a cooperativa de catadores: menos lixo no aterro.',
    aula: {
      resumo: 'Antes de aterrar, a lei manda reduzir, reutilizar e reciclar, com os catadores organizados em cooperativas.',
      pontos: [
        'A ordem de prioridade é: não gerar, reduzir, reutilizar, reciclar, tratar e, por último, dispor os rejeitos no aterro (Lei 12.305/2010, art. 9º).',
        'A coleta seletiva deve contar com cooperativas de catadores de materiais recicláveis (Lei 12.305/2010, arts. 8º, IV, e 18, §1º, II).',
        'A prefeitura pode contratar cooperativas de catadores de baixa renda para a coleta seletiva sem licitação (Lei 14.133/2021, art. 75, IV, "j").',
        'Fabricantes e comerciantes de pilhas, pneus, óleo lubrificante e eletrônicos devem receber de volta o produto usado: é a logística reversa (Lei 12.305/2010, art. 33).',
      ],
      pratica: 'A prefeitura pode contratar a cooperativa de catadores do bairro sem licitação? Sim, para coleta seletiva, se forem catadores de baixa renda organizados (Lei 14.133/2021, art. 75, IV, "j").',
    },
    licenca: [
      { p: 'O que vem primeiro na ordem da Política de Resíduos Sólidos?', ops: ['Aterrar', 'Não gerar e reduzir', 'Queimar', 'Mandar para outra cidade'], c: 1, exp: 'Lei 12.305/2010, art. 9º.' },
      { p: 'Pilhas e pneus usados devem:', ops: ['Ir para o lixo comum', 'Voltar ao fabricante pela logística reversa', 'Ser queimados', 'Ficar no quintal'], c: 1, exp: 'Lei 12.305/2010, art. 33.' },
      { p: 'Contratar cooperativa de catadores de baixa renda para a coleta seletiva:', ops: ['Exige sempre licitação', 'Pode ser feito sem licitação', 'É proibido', 'Depende da União'], c: 1, exp: 'Lei 14.133/2021, art. 75, IV, "j".' },
    ],
  },
  agroindustria: {
    nome: 'Agroindústria', icone: '🧀', area: 'Agricultura familiar e inspeção sanitária', cor: '#8D6E63', cat: 'rural',
    custo: 380, nivel: 3,
    efeito: { renda: 45, manutencao: 8, pop: 2, felicidade: 2 },
    bonus: 'Transforma o leite, a carne e as frutas do campo em queijo, linguiça e doces. Precisa de lavouras ou criações.',
    aula: {
      resumo: 'Para vender alimento de origem animal, a agroindústria precisa de inspeção sanitária. A agricultura familiar tem proteção própria.',
      pontos: [
        'Produto de origem animal (carne, leite, queijo, mel, ovos) só pode ser vendido com inspeção sanitária; a inspeção municipal (SIM) vale para a venda dentro do município (Lei 1.283/1950; Lei 7.889/1989, art. 4º).',
        'Agricultor familiar é quem tem área de até 4 módulos fiscais e usa predominantemente a mão de obra da própria família (Lei 11.326/2006, art. 3º).',
        'Vender ou expor à venda mercadoria imprópria ao consumo é crime contra as relações de consumo (Lei 8.137/1990, art. 7º, IX).',
      ],
      pratica: 'Um produtor quer vender queijo artesanal no mercado da cidade? Precisa de registro e inspeção sanitária, no mínimo pelo serviço municipal (SIM).',
    },
    licenca: [
      { p: 'Para vender queijo dentro da própria cidade, qual inspeção é a mínima?', ops: ['Nenhuma', 'A municipal (SIM)', 'Só a internacional', 'A do vizinho'], c: 1, exp: 'Lei 7.889/1989, art. 4º.' },
      { p: 'Agricultor familiar tem área de até:', ops: ['1 hectare', '4 módulos fiscais', '100 módulos fiscais', 'Qualquer tamanho'], c: 1, exp: 'Lei 11.326/2006, art. 3º, I.' },
      { p: 'Vender alimento impróprio ao consumo é:', ops: ['Normal', 'Crime contra as relações de consumo', 'Permitido se for barato', 'Infração de trânsito'], c: 1, exp: 'Lei 8.137/1990, art. 7º, IX.' },
    ],
  },
  silo: {
    nome: 'Armazém de grãos', icone: '📦', area: 'Armazenagem e crédito rural', cor: '#A1887F', cat: 'rural',
    custo: 260, nivel: 2,
    efeito: { renda: 25, manutencao: 5, pop: 0, felicidade: 1 },
    bonus: 'Guarda a safra para vender na melhor hora. Precisa de lavouras.',
    aula: {
      resumo: 'O armazém guarda a safra, responde por ela e emite títulos que o agricultor pode negociar ou dar em garantia.',
      pontos: [
        'Quem armazena produtos agropecuários de terceiros é depositário e responde pela guarda e conservação do que recebeu (Lei 9.973/2000).',
        'O armazém pode emitir o Certificado de Depósito Agropecuário (CDA) e o Warrant Agropecuário (WA), que permitem vender ou dar a safra em garantia sem tirá-la do lugar (Lei 11.076/2004, art. 1º).',
        'O crédito rural financia o custeio, o investimento e a comercialização da produção (Lei 4.829/1965, art. 9º).',
      ],
      pratica: 'O agricultor precisa de dinheiro antes de vender a safra? Pode guardá-la no armazém e usar o Warrant (WA) como garantia num empréstimo (Lei 11.076/2004).',
    },
    licenca: [
      { p: 'Quem guarda a safra de outra pessoa responde por ela?', ops: ['Não', 'Sim, como depositário', 'Só se quiser', 'Só o governo'], c: 1, exp: 'Lei 9.973/2000.' },
      { p: 'O CDA e o WA servem para:', ops: ['Pagar multa', 'Negociar ou dar em garantia o produto armazenado', 'Tirar carteira de motorista', 'Votar'], c: 1, exp: 'Lei 11.076/2004, art. 1º.' },
      { p: 'O crédito rural financia:', ops: ['Viagens de férias', 'Custeio, investimento e comercialização', 'Carro de passeio', 'Nada'], c: 1, exp: 'Lei 4.829/1965, art. 9º.' },
    ],
  },
  feiraProdutor: {
    nome: 'Feira do produtor', icone: '🥕', area: 'Agricultura familiar e merenda escolar', cor: '#EF6C00', cat: 'rural',
    custo: 160, nivel: 1,
    efeito: { renda: 18, manutencao: 3, pop: 0, felicidade: 6 },
    bonus: 'O produtor do campo vende direto para a cidade, e a escola compra para a merenda.',
    aula: {
      resumo: 'A feira aproxima o campo da cidade, e a merenda escolar compra da agricultura familiar.',
      pontos: [
        'Pelo menos 30% do dinheiro federal da merenda escolar (PNAE) deve comprar alimentos da agricultura familiar, de preferência local (Lei 11.947/2009, art. 14).',
        'Essa compra pode ser feita por chamada pública, dispensando a licitação, se os preços forem compatíveis com o mercado (Lei 11.947/2009, art. 14, §1º).',
        'Feira livre e comércio ambulante são assuntos de interesse local, regulados pelo Município (CF, art. 30, I).',
        'O preço deve estar à vista do consumidor, de forma clara (CDC, art. 6º, III; Lei 10.962/2004).',
      ],
      pratica: 'A escola quer comprar alface do produtor da feira para a merenda? Pode, por chamada pública; e pelo menos 30% do dinheiro do PNAE deve ir para a agricultura familiar (Lei 11.947/2009, art. 14).',
    },
    licenca: [
      { p: 'Quanto da verba federal da merenda deve ir para a agricultura familiar?', ops: ['Nada', 'Pelo menos 30%', 'Exatamente 1%', 'Tudo'], c: 1, exp: 'Lei 11.947/2009, art. 14.' },
      { p: 'A compra da agricultura familiar para a merenda pode ser feita por:', ops: ['Chamada pública, dispensando licitação', 'Sorteio', 'Leilão', 'É proibida'], c: 0, exp: 'Lei 11.947/2009, art. 14, §1º.' },
      { p: 'Quem regula a feira livre da cidade?', ops: ['A União', 'O Município', 'O Exército', 'O Estado vizinho'], c: 1, exp: 'CF, art. 30, I.' },
    ],
  },
  poloTecnologico: {
    nome: 'Parque tecnológico', icone: '🔬', area: 'Inovação, startups e patentes', cor: '#0277BD', cat: 'economia',
    custo: 700, nivel: 5,
    efeito: { renda: 90, manutencao: 20, pop: 4, felicidade: 6 },
    bonus: 'Empresas de tecnologia perto da universidade: muita renda e empregos qualificados.',
    aula: {
      resumo: 'O parque tecnológico junta universidade e empresas para inovar. A lei incentiva a pesquisa e protege as invenções.',
      pontos: [
        'O Estado promove e incentiva o desenvolvimento científico, a pesquisa, a capacitação científica e tecnológica e a inovação (CF, art. 218).',
        'A Lei de Inovação permite que instituições públicas de pesquisa compartilhem laboratórios e equipamentos com empresas (Lei 10.973/2004, art. 4º).',
        'O Marco Legal das Startups cria o ambiente regulatório experimental (sandbox), em que um serviço novo é testado com regras especiais e por tempo limitado (Lei Complementar 182/2021, art. 11).',
        'A patente de invenção vale por 20 anos, contados do depósito do pedido (Lei 9.279/1996, art. 40).',
      ],
      pratica: 'Uma startup do parque quer testar um serviço que ainda não tem regra própria? O órgão regulador pode autorizar um sandbox temporário (LC 182/2021, art. 11).',
    },
    licenca: [
      { p: 'Por quanto tempo vale uma patente de invenção?', ops: ['5 anos', '10 anos', '20 anos, contados do depósito', 'Para sempre'], c: 2, exp: 'Lei 9.279/1996, art. 40.' },
      { p: 'Universidade pública e empresa podem dividir um laboratório?', ops: ['Nunca', 'Sim, nos termos da Lei de Inovação', 'Só se a empresa for estrangeira', 'Só nas férias'], c: 1, exp: 'Lei 10.973/2004, art. 4º.' },
      { p: 'O sandbox regulatório é:', ops: ['Um parquinho', 'Um ambiente de teste temporário com regras especiais', 'Um imposto', 'Um tipo de patente'], c: 1, exp: 'Lei Complementar 182/2021, art. 11.' },
    ],
  },
  habitacaoPopular: {
    nome: 'Conjunto habitacional', icone: '🏘️', area: 'Direito à moradia e ZEIS', cor: '#C2185B', cat: 'moradia',
    custo: 280, nivel: 2,
    efeito: { renda: 10, manutencao: 4, pop: 20, felicidade: 2 },
    bonus: 'Muitas famílias de baixa renda num lote só. Combina com a ZEIS.',
    aula: {
      resumo: 'Moradia é direito social. O poder público constrói moradias populares e reserva áreas para elas.',
      pontos: [
        'A moradia é direito social (CF, art. 6º), e promover programas de construção de moradias é competência comum da União, dos Estados e dos Municípios (CF, art. 23, IX).',
        'O Minha Casa, Minha Vida atende famílias de baixa renda, com prioridade para grupos como mulheres chefes de família, pessoas com deficiência e idosos (Lei 14.620/2023).',
        'As Zonas Especiais de Interesse Social (ZEIS) são instrumento do Estatuto da Cidade para garantir moradia popular em áreas com infraestrutura (Lei 10.257/2001, art. 4º, V, "f").',
      ],
      pratica: 'Uma família de baixa renda chefiada por uma mãe solo se inscreve no programa? Ela está entre os grupos com prioridade no atendimento (Lei 14.620/2023).',
    },
    licenca: [
      { p: 'Promover programas de construção de moradias é competência:', ops: ['Só da União', 'Comum da União, dos Estados e dos Municípios', 'Só dos bancos', 'De ninguém'], c: 1, exp: 'CF, art. 23, IX.' },
      { p: 'A moradia, na Constituição, é:', ops: ['Um luxo', 'Um direito social', 'Assunto só privado', 'Proibida em ZEIS'], c: 1, exp: 'CF, art. 6º.' },
      { p: 'ZEIS significa:', ops: ['Zona de Esportes', 'Zona Especial de Interesse Social', 'Zona Industrial Sul', 'Zona Escolar'], c: 1, exp: 'Lei 10.257/2001, art. 4º, V, "f".' },
    ],
  },
  edificio: {
    nome: 'Edifício residencial', icone: '🏢', area: 'Outorga onerosa e vizinhança', cor: '#455A64', cat: 'moradia',
    custo: 520, nivel: 3,
    efeito: { renda: 40, manutencao: 6, pop: 30, felicidade: 0 },
    bonus: 'Prédio alto com muitas famílias. Precisa de água, esgoto, ônibus e de uma cidade de porte médio.',
    aula: {
      resumo: 'Quanto se pode construir em cada terreno é definido pelo Plano Diretor. Quem constrói acima do básico paga a outorga onerosa.',
      pontos: [
        'O Plano Diretor fixa o coeficiente de aproveitamento: a relação entre a área construída e a área do terreno (Estatuto da Cidade, art. 28, §1º).',
        'Construir acima do coeficiente básico, até o máximo permitido, exige pagar ao município a outorga onerosa do direito de construir (Estatuto da Cidade, art. 28).',
        'Empreendimentos de impacto podem exigir Estudo de Impacto de Vizinhança, que avalia adensamento, trânsito, ventilação, iluminação e infraestrutura (Estatuto da Cidade, arts. 36 e 37).',
        'No condomínio, cada morador tem a sua unidade e uma fração das áreas comuns; o síndico administra e presta contas (Código Civil, arts. 1.331 e 1.348).',
      ],
      pratica: 'A construtora quer subir mais andares do que o coeficiente básico permite? Pode, até o limite máximo, pagando a outorga onerosa (Estatuto da Cidade, art. 28).',
    },
    licenca: [
      { p: 'Para construir acima do coeficiente básico, é preciso:', ops: ['Nada', 'Pagar a outorga onerosa ao município', 'Pedir licença ao vizinho', 'Mudar de cidade'], c: 1, exp: 'Estatuto da Cidade, art. 28.' },
      { p: 'O Estudo de Impacto de Vizinhança avalia:', ops: ['Só a cor do prédio', 'Adensamento, trânsito, ventilação, iluminação e infraestrutura', 'O salário do síndico', 'A nota da escola'], c: 1, exp: 'Estatuto da Cidade, art. 37.' },
      { p: 'Quem administra o condomínio e presta contas?', ops: ['O porteiro', 'O síndico', 'O prefeito', 'O construtor, para sempre'], c: 1, exp: 'Código Civil, art. 1.348.' },
    ],
  },
});

/* ── Portes da cidade ─────────────────────────────────────────────────────── */
// Cada meta devolve true quando cumprida. c = resultado parcial de calcular() (cobertura e população)
const pctAtendido = (c, k) => { const x = c && c.cobertura && c.cobertura[k]; return !x || x.total < 1 ? 1 : x.atendidos / x.total; };
const temAlgum = (...tipos) => tipos.some(t => conta(s, t) > 0);
const PORTES = [
  { id: 'povoado', nome: 'Povoado', icone: '🛖', pop: 0, metas: [] },
  { id: 'vila', nome: 'Vila', icone: '🏘️', pop: 40, metas: [] },
  { id: 'pequena', nome: 'Cidade pequena', icone: '🏙️', pop: 120, metas: [
    ['🏫 Uma escola', () => temAlgum('escola')],
    ['🏥 Um posto de saúde', () => temAlgum('saude', 'upa')],
    ['💧 Estação de água tratada', () => temAlgum('estacaoAgua')],
  ] },
  { id: 'media', nome: 'Cidade média', icone: '🌆', pop: 250, metas: [
    ['🚽 Esgoto tratado para 80% da população', c => temAlgum('esgoto') && pctAtendido(c, 'esgoto') >= .8],
    ['🏫 Escola para 80% da população', c => pctAtendido(c, 'educacao') >= .8],
    ['🚓 Delegacia ou guarda', () => temAlgum('delegacia', 'bombeiros', 'delegaciaMulher')],
    ['🗺️ Plano Diretor aprovado', () => typeof planoAprovado === 'function' && planoAprovado('diretor')],
  ] },
  { id: 'grande', nome: 'Cidade grande', icone: '🏙️', pop: 500, metas: [
    ['🚑 Hospital ou UPA', () => temAlgum('hospital', 'upa')],
    ['🏥 Saúde para 85% da população', c => pctAtendido(c, 'saude') >= .85],
    ['🚲 Plano de Mobilidade aprovado', () => typeof planoAprovado === 'function' && planoAprovado('mobilidade')],
    ['🧾 Contas aprovadas pelo Tribunal de Contas', () => (s.contasAnuais || []).some(x => x.ok)],
  ] },
  { id: 'metropole', nome: 'Metrópole regional', icone: '🌃', pop: 900, metas: [
    ['🎓 Universidade', () => temAlgum('universidade')],
    ['♻️ Central de reciclagem e aterro sanitário (próprio ou do consórcio regional)', () => temAlgum('reciclagem') && (temAlgum('aterro') || (typeof parceriaAtiva === 'function' && parceriaAtiva('consorcioResiduos')))],
    ['🤝 Parceria com município vizinho', () => typeof temParceriaRegional === 'function' && temParceriaRegional()],
  ] },
];
const metasCumpridas = (k, c) => PORTES[k].metas.every(([, ok]) => ok(c));
// até onde as metas foram cumpridas (sem contar a população): a cidade pode crescer até o porte seguinte
function nivelDasMetas(c) { let k = 0; while (k + 1 < PORTES.length && metasCumpridas(k + 1, c)) k++; return k; }
// teto da população: sem as metas do próximo porte, não passa do limite dele
function tetoPorte(c) { const k = nivelDasMetas(c); return k + 1 < PORTES.length ? PORTES[k + 1].pop : Infinity; }
function porteAtual(c, pop = (c && c.pop) || s.pop || 0) {
  const k = nivelDasMetas(c); let p = 0;
  for (let j = 0; j <= k; j++) if (pop >= PORTES[j].pop) p = j;
  return p;
}
// chamada no fim de calcular(): anota quando a cidade sobe de porte
function anotarPorte(c) {
  const p = porteAtual(c);
  if (s.porte === undefined) { s.porte = p; return; }
  if (p > s.porte) {
    s.porte = p; const P = PORTES[p];
    registrar(`${P.icone} <b>${esc(s.nome)} agora é ${P.nome}!</b> Cumpriu as metas do porte e passou de ${fmt(P.pop)} habitantes no jogo. <i>⚖️ Cada porte traz deveres: o Plano Diretor é obrigatório acima de 20 mil habitantes (CF, art. 182, §1º).</i>`);
    if (typeof ganharXp === 'function') ganharXp(20 * p);
    setTimeout(() => { if (typeof toast === 'function') toast(`${P.icone} A cidade virou ${P.nome}!`, true); }, 300);
  }
}
// o que falta para o próximo porte (para o painel e para o aviso de população parada)
function proximoPorte(c) {
  const k = porteAtual(c);
  if (k + 1 >= PORTES.length) return null;
  const P = PORTES[k + 1];
  return { ...P, indice: k + 1, lista: P.metas.map(([txt, ok]) => ({ txt, ok: !!ok(c) })), travada: (c.pop || 0) >= P.pop && !metasCumpridas(k + 1, c) };
}
function htmlPorte(c) {
  const k = porteAtual(c), P = PORTES[k], prox = proximoPorte(c);
  return `<li><div class="nec-topo"><span>${P.icone} Porte da cidade: <b>${P.nome}</b></span></div>
    ${prox ? `<small>Próximo: ${prox.icone} <b>${prox.nome}</b> (a partir de ${fmt(prox.pop)} habitantes no jogo).${prox.travada ? ' <b>⚠️ A população parou de crescer</b> até cumprir as metas:' : ' Metas:'}</small>
    <ul class="metas-porte">${prox.lista.map(m => `<li>${m.ok ? '✅' : '⬜'} ${m.txt}</li>`).join('') || '<li>✅ Só crescer</li>'}</ul>` : '<small>A cidade chegou ao maior porte. 👏</small>'}</li>`;
}

// Bairros das áreas novas só podem ser incorporados quando a cidade chega ao porte pedido
function bairroTravado(b) {
  if (!b.porte || s.bairros[b.id]) return null;
  const k = PORTES.findIndex(p => p.id === b.porte);
  return porteAtual(ULTIMO_CALCULO || {}) >= k ? null : PORTES[k];
}

/* ── Requisitos das obras ─────────────────────────────────────────────────── */
const porteMinimo = id => () => porteAtual(ULTIMO_CALCULO || {}) >= PORTES.findIndex(p => p.id === id);
let ULTIMO_CALCULO = null; // guardado no fim de calcular(), para não recalcular a cada cartão do painel
const REQUISITOS = {
  aluguel: [['💧 Estação de água na cidade', () => temAlgum('estacaoAgua')]],
  condominio: [['💧 Estação de água na cidade', () => temAlgum('estacaoAgua')], ['🚽 Estação de esgoto na cidade', () => temAlgum('esgoto')]],
  habitacaoPopular: [['💧 Estação de água', () => temAlgum('estacaoAgua')], ['🚽 Estação de esgoto', () => temAlgum('esgoto')]],
  edificio: [['💧 Estação de água', () => temAlgum('estacaoAgua')], ['🚽 Estação de esgoto', () => temAlgum('esgoto')],
    ['🚌 Ponto de ônibus ou terminal', () => temAlgum('pontoOnibus', 'terminal')], ['🌆 Cidade de porte médio', porteMinimo('media')]],
  upa: [['🏥 Um posto de saúde', () => temAlgum('saude')]],
  hospital: [['🏥 Dois postos de saúde ou uma UPA', () => conta(s, 'saude') >= 2 || temAlgum('upa')]],
  shopping: [['👥 150 habitantes no jogo', () => (s.pop || 0) >= 150], ['🚌 Ponto de ônibus ou terminal', () => temAlgum('pontoOnibus', 'terminal')]],
  industria: [['💧 Estação de água', () => temAlgum('estacaoAgua')], ['⚡ Usina ou subestação de energia', () => temAlgum('usina', 'subestacao')]],
  escolaTecnica: [['🏫 Uma escola ampliada (nível 2)', () => s.mapa.some(l => l && l.tipo === 'escola' && (l.nivel || 1) >= 2)]],
  universidade: [['🛠️ Escola técnica', () => temAlgum('escolaTecnica')], ['📚 Biblioteca', () => temAlgum('biblioteca')]],
  poloTecnologico: [['🎓 Universidade', () => temAlgum('universidade')]],
  agroindustria: [['🌾 Duas lavouras ou criações', () => conta(s, 'lavoura') + conta(s, 'pecuaria') >= 2]],
  silo: [['🌾 Duas lavouras', () => conta(s, 'lavoura') >= 2]],
  aeroporto: [['🚍 Rodoviária', () => temAlgum('rodoviaria')]],
  estadio: [['🌆 Cidade de porte médio', porteMinimo('media')]],
  estacaoTrem: [['🌆 Cidade de porte médio', porteMinimo('media')]],
};
const requisitosFaltando = tipo => (REQUISITOS[tipo] || []).filter(([, ok]) => !ok()).map(([txt]) => txt);
