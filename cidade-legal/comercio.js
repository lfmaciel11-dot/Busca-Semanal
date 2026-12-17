/* ══════════════════════════════════════════════════════════════════════════
   CIDADE LEGAL — Comércio de rua e praças
   • Comércio de bairro: padaria, farmácia, açougue, pet shop, salão e lavanderia.
   • Alimentação e lazer: lanchonete, sorveteria, restaurante e bar.
   • Feira e ambulantes: camelódromo, food truck e banca de jornal.
   • Serviços e varejo: loja de roupas, eletrônicos e oficina mecânica.
   • Praças: do coreto, com parquinho, de alimentação e o calçadão comercial.
   Cada um tem modelo 3D, aula e prova. As regras (lojas que crescem, praças que evoluem,
   pedidos dos moradores, empresários e eventos surpresa) ficam em negocios.js.
   Carregado logo depois de crescimento.js (antes da cena 3D montar as miniaturas).
   ══════════════════════════════════════════════════════════════════════════ */

CATEGORIAS.splice(CATEGORIAS.findIndex(c => c.id === 'economia') + 1, 0, { id: 'comercio', nome: 'Comércio', icone: '🛍️' }, { id: 'pracas', nome: 'Praças', icone: '⛲' });

Object.assign(PREDIOS, {
  /* ── Comércio de bairro ── */
  padaria: {
    nome: 'Padaria', icone: '🥖', area: 'Consumidor: peso, rótulo e validade', cor: '#C68A3E', cat: 'comercio',
    custo: 110, nivel: 0,
    efeito: { renda: 15, manutencao: 0, pop: 0, felicidade: 2 },
    bonus: 'Pão quentinho perto de casa: os moradores do bairro adoram.',
    aula: {
      resumo: 'Na padaria, o consumidor tem direito de saber quanto leva, o que está comendo e se o produto está dentro da validade.',
      pontos: [
        'O pão francês é vendido por peso, com o preço do quilo à vista do cliente (Portaria Inmetro nº 146/2006).',
        'A balança precisa ser aprovada e verificada pelo Inmetro e ficar à vista de quem compra (Lei 9.933/1999).',
        'Todo alimento industrializado deve informar se "contém glúten" ou "não contém glúten" (Lei 10.674/2003, art. 1º).',
        'Produto com o prazo de validade vencido é impróprio para o consumo e não pode ser vendido (CDC, art. 18, §6º, I).',
      ],
      pratica: 'O pão parece mais leve do que o peso cobrado? O consumidor pode reclamar no Procon, e o Inmetro (ou o Ipem do estado) fiscaliza as balanças.',
    },
    licenca: [
      { p: 'Como deve ser vendido o pão francês?', ops: ['Por unidade, no preço que a padaria quiser', 'Por peso, com o preço do quilo à vista', 'Só em pacotes fechados', 'Por dúzia'], c: 1, exp: 'Portaria Inmetro nº 146/2006.' },
      { p: 'O rótulo do biscoito precisa dizer se tem glúten?', ops: ['Não, é opcional', 'Sim: "contém glúten" ou "não contém glúten"', 'Só se for importado', 'Só em padaria grande'], c: 1, exp: 'Lei 10.674/2003, art. 1º.' },
      { p: 'A padaria pode vender um bolo com a validade vencida, com desconto?', ops: ['Pode, se avisar', 'Não: produto vencido é impróprio para o consumo', 'Pode, se for só um dia', 'Pode, no fim do dia'], c: 1, exp: 'CDC, art. 18, §6º, I.' },
    ],
  },
  farmacia: {
    nome: 'Farmácia', icone: '💊', area: 'Saúde: farmácia e medicamentos', cor: '#2E7D32', cat: 'comercio',
    custo: 160, nivel: 1,
    efeito: { renda: 20, manutencao: 0, pop: 0, felicidade: 3 },
    bonus: 'Remédio perto de casa, com farmacêutico para orientar.',
    aula: {
      resumo: 'Farmácia não é um comércio qualquer: é um estabelecimento de saúde, com farmacêutico responsável e regras para vender remédios.',
      pontos: [
        'A farmácia é uma unidade de prestação de serviços de assistência farmacêutica e de saúde (Lei 13.021/2014, art. 3º).',
        'É obrigatória a presença de farmacêutico durante todo o horário de funcionamento (Lei 13.021/2014, art. 6º, I).',
        'Antibióticos só são vendidos com receita, que fica retida na farmácia (RDC Anvisa nº 20/2011).',
        'O medicamento genérico tem o mesmo princípio ativo do remédio de referência e pode substituí-lo (Lei 9.787/1999).',
      ],
      pratica: 'Quer comprar um antibiótico sem receita "porque já tomou antes"? A farmácia não pode vender: a receita é obrigatória e fica retida.',
    },
    licenca: [
      { p: 'Quando o farmacêutico precisa estar na farmácia?', ops: ['Só de manhã', 'Durante todo o horário de funcionamento', 'Uma vez por semana', 'Só quando há fiscalização'], c: 1, exp: 'Lei 13.021/2014, art. 6º, I.' },
      { p: 'Para comprar antibiótico é preciso:', ops: ['Nada', 'Receita, que fica retida na farmácia', 'Só documento de identidade', 'Ser maior de 60 anos'], c: 1, exp: 'RDC Anvisa nº 20/2011.' },
      { p: 'O remédio genérico:', ops: ['É mais fraco que o de marca', 'Tem o mesmo princípio ativo e pode substituir o de referência', 'Só pode ser vendido no SUS', 'Não precisa de registro'], c: 1, exp: 'Lei 9.787/1999.' },
    ],
  },
  acougue: {
    nome: 'Açougue', icone: '🥩', area: 'Inspeção sanitária dos alimentos', cor: '#B71C1C', cat: 'comercio',
    custo: 130, nivel: 1,
    efeito: { renda: 17, manutencao: 0, pop: 0, felicidade: 1 },
    bonus: 'Carne com selo de inspeção: segurança para quem compra.',
    aula: {
      resumo: 'Carne só pode chegar ao balcão depois de inspecionada. O selo de inspeção e a vigilância sanitária protegem a saúde de quem come.',
      pontos: [
        'Produtos de origem animal precisam de inspeção sanitária: selo do SIF (federal), SIE (estadual) ou SIM (municipal) (Lei 1.283/1950; Lei 7.889/1989).',
        'Vender alimento em condições impróprias para o consumo é crime contra as relações de consumo (Lei 8.137/1990, art. 7º, IX).',
        'O preço por quilo deve estar à vista do consumidor (Lei 10.962/2004).',
        'A vigilância sanitária é ação do SUS, executada pelo município, que pode fiscalizar e interditar o estabelecimento (Lei 8.080/1990, art. 18, IV, "b").',
      ],
      pratica: 'Uma carne sem selo nenhum, vinda de abate clandestino, está mais barata? Além do risco à saúde, vendê-la imprópria para o consumo é crime.',
    },
    licenca: [
      { p: 'O carimbo do SIF, SIE ou SIM na carne mostra que:', ops: ['A carne é importada', 'O produto passou por inspeção sanitária', 'A carne está em promoção', 'O boi era de raça'], c: 1, exp: 'Lei 1.283/1950; Lei 7.889/1989.' },
      { p: 'Vender carne estragada, imprópria para o consumo, é:', ops: ['Só falta de educação', 'Crime contra as relações de consumo', 'Permitido com desconto', 'Infração de trânsito'], c: 1, exp: 'Lei 8.137/1990, art. 7º, IX.' },
      { p: 'Quem executa a vigilância sanitária no comércio da cidade?', ops: ['O Exército', 'O município, como parte do SUS', 'O dono do açougue', 'O sindicato'], c: 1, exp: 'Lei 8.080/1990, art. 18, IV, "b".' },
    ],
  },
  petshop: {
    nome: 'Pet shop', icone: '🐶', area: 'Proteção dos animais', cor: '#8E24AA', cat: 'comercio',
    custo: 120, nivel: 1,
    efeito: { renda: 15, manutencao: 0, pop: 0, felicidade: 2 },
    bonus: 'Banho, tosa e ração: os bichos de estimação também moram na cidade.',
    aula: {
      resumo: 'Os animais são protegidos pela Constituição e pela lei penal. Quem cuida deles por profissão responde pelo que acontece com eles.',
      pontos: [
        'A Constituição proíbe as práticas que submetam os animais à crueldade (CF, art. 225, §1º, VII).',
        'Maltratar, ferir ou mutilar animais é crime (Lei 9.605/1998, art. 32).',
        'Quando a vítima é cão ou gato, a pena é de reclusão de 2 a 5 anos, multa e proibição da guarda (art. 32, §1º-A, incluído pela Lei 14.064/2020).',
        'Banho e tosa é prestação de serviço: se o animal se machuca por falha do pet shop, ele responde mesmo sem culpa (CDC, art. 14).',
      ],
      pratica: 'O cachorro voltou do banho com um corte feito pela máquina de tosa? O pet shop responde pelo dano, como qualquer prestador de serviço.',
    },
    licenca: [
      { p: 'Qual a pena para quem maltrata um cão ou um gato?', ops: ['Só uma advertência', 'Reclusão de 2 a 5 anos, multa e proibição da guarda', 'Nenhuma', 'Pagar uma cesta básica'], c: 1, exp: 'Lei 9.605/1998, art. 32, §1º-A.' },
      { p: 'O gato se machucou no banho por descuido do pet shop. Quem responde?', ops: ['Ninguém, foi acidente', 'O pet shop, mesmo sem culpa', 'O dono do gato', 'A prefeitura'], c: 1, exp: 'CDC, art. 14.' },
      { p: 'A Constituição, sobre os animais:', ops: ['Não fala nada', 'Proíbe práticas que os submetam à crueldade', 'Só protege animais silvestres', 'Só protege animais de raça'], c: 1, exp: 'CF, art. 225, §1º, VII.' },
    ],
  },
  salao: {
    nome: 'Salão de beleza', icone: '💇', area: 'Profissões e salão-parceiro', cor: '#D81B60', cat: 'comercio',
    custo: 110, nivel: 1,
    efeito: { renda: 15, manutencao: 0, pop: 0, felicidade: 2 },
    bonus: 'Cabeleireiro, barbeiro e manicure: trabalho e autoestima no bairro.',
    aula: {
      resumo: 'Cabeleireiro, barbeiro, manicure e esteticista são profissões reconhecidas por lei, com regras de higiene e uma forma própria de trabalhar com o salão.',
      pontos: [
        'Cabeleireiro, barbeiro, esteticista, manicure, pedicure, depilador e maquiador são profissionais reconhecidos por lei (Lei 12.592/2012, art. 1º).',
        'O salão pode fazer contrato de parceria, por escrito, com esses profissionais, dividindo o valor dos serviços (Lei 12.592/2012, art. 1º-A, incluído pela Lei 13.352/2016 — a "Lei do Salão-Parceiro").',
        'Os profissionais devem seguir as normas sanitárias e esterilizar os materiais e utensílios usados nos clientes (Lei 12.592/2012, art. 4º).',
        'Se um alisamento queima o couro cabeludo, o salão responde pelo dano, como prestador de serviço (CDC, art. 14).',
      ],
      pratica: 'O alicate da manicure não foi esterilizado e a cliente pegou uma infecção? Além de violar a norma sanitária, o salão responde pelo dano.',
    },
    licenca: [
      { p: 'O contrato de parceria entre o salão e o cabeleireiro deve ser:', ops: ['Só verbal', 'Por escrito', 'Proibido', 'Registrado na polícia'], c: 1, exp: 'Lei 12.592/2012, art. 1º-A (Lei 13.352/2016).' },
      { p: 'Os alicates e materiais da manicure devem ser:', ops: ['Trocados uma vez por ano', 'Esterilizados, seguindo as normas sanitárias', 'Lavados só com água', 'Emprestados aos clientes'], c: 1, exp: 'Lei 12.592/2012, art. 4º.' },
      { p: 'O alisamento queimou o cabelo da cliente. O salão:', ops: ['Não responde, ela assinou', 'Responde pelo dano, como prestador de serviço', 'Só devolve metade', 'Responde só se ela provar a culpa'], c: 1, exp: 'CDC, art. 14.' },
    ],
  },
  lavanderia: {
    nome: 'Lavanderia', icone: '🧺', area: 'Serviços e cláusulas abusivas', cor: '#0288D1', cat: 'comercio',
    custo: 100, nivel: 1,
    efeito: { renda: 13, manutencao: 0, pop: 0, felicidade: 1 },
    bonus: 'Roupa limpa sem ter máquina em casa.',
    aula: {
      resumo: 'Quem presta um serviço responde pelo que estraga. E a plaquinha "não nos responsabilizamos" não vale nada perante o CDC.',
      pontos: [
        'O prestador de serviço responde pelos danos causados por defeito do serviço, mesmo sem culpa (CDC, art. 14).',
        'É nula a cláusula ou o aviso que tenta afastar a responsabilidade do fornecedor (CDC, arts. 25 e 51, I).',
        'Serviço mal feito: o consumidor escolhe entre refazer o serviço, receber o dinheiro de volta ou pedir abatimento no preço (CDC, art. 20).',
        'Prazo para reclamar de defeito aparente: 30 dias para serviços não duráveis e 90 dias para duráveis (CDC, art. 26).',
      ],
      pratica: 'A lavanderia encolheu o terno e aponta para a placa "não nos responsabilizamos por peças danificadas"? A placa é nula: ela deve indenizar.',
    },
    licenca: [
      { p: 'A placa "não nos responsabilizamos por danos às peças" é válida?', ops: ['Sim, se estiver bem visível', 'Não: a cláusula que afasta a responsabilidade é nula', 'Só para roupas caras', 'Sim, se o cliente assinou'], c: 1, exp: 'CDC, arts. 25 e 51, I.' },
      { p: 'O serviço da lavanderia ficou mal feito. O cliente pode pedir:', ops: ['Nada', 'Refazer o serviço, o dinheiro de volta ou abatimento no preço', 'Só um pedido de desculpas', 'Só um vale-desconto'], c: 1, exp: 'CDC, art. 20.' },
      { p: 'A lavanderia responde pelo estrago na roupa:', ops: ['Só se o cliente provar a culpa', 'Mesmo sem culpa, por ser prestadora de serviço', 'Nunca', 'Só aos sábados'], c: 1, exp: 'CDC, art. 14.' },
    ],
  },

  /* ── Alimentação e lazer ── */
  lanchonete: {
    nome: 'Lanchonete', icone: '🍔', area: 'Consumo e trabalho do adolescente', cor: '#F57C00', cat: 'comercio',
    custo: 100, nivel: 0,
    efeito: { renda: 14, manutencao: 0, pop: 0, felicidade: 2 },
    bonus: 'Lanche rápido e primeiro emprego para muitos jovens.',
    aula: {
      resumo: 'Na lanchonete valem as regras de consumo, como a proibição da venda casada, e as regras do trabalho do adolescente, que não pode ser à noite.',
      pontos: [
        'Obrigar o cliente a comprar um produto para levar outro (venda casada) é prática abusiva (CDC, art. 39, I).',
        'O consumidor tem direito à informação clara sobre o produto e o preço (CDC, art. 6º, III).',
        'O adolescente pode trabalhar a partir dos 16 anos (ou como aprendiz, a partir dos 14), mas nunca à noite, nem em trabalho perigoso ou insalubre (CF, art. 7º, XXXIII).',
        'Na cidade, trabalho noturno é o feito entre 22h e 5h, com adicional de pelo menos 20% na hora (CLT, art. 73).',
      ],
      pratica: 'A lanchonete só vende o refrigerante se o cliente levar o combo inteiro? É venda casada, proibida pelo CDC.',
    },
    licenca: [
      { p: 'A lanchonete só vende o suco junto com o sanduíche. Isso é:', ops: ['Estratégia de venda permitida', 'Venda casada, prática abusiva', 'Obrigatório por lei', 'Só uma promoção'], c: 1, exp: 'CDC, art. 39, I.' },
      { p: 'Um adolescente de 17 anos pode trabalhar no turno da madrugada?', ops: ['Pode, se os pais deixarem', 'Não: menores de 18 anos não podem fazer trabalho noturno', 'Pode, se ganhar mais', 'Só nos fins de semana'], c: 1, exp: 'CF, art. 7º, XXXIII.' },
      { p: 'Na cidade, o trabalho noturno vai das:', ops: ['18h às 6h', '22h às 5h', '20h às 4h', '0h às 8h'], c: 1, exp: 'CLT, art. 73, §2º.' },
    ],
  },
  sorveteria: {
    nome: 'Sorveteria', icone: '🍦', area: 'Consumidor: preço e pagamento', cor: '#EC407A', cat: 'comercio',
    custo: 90, nivel: 1,
    efeito: { renda: 12, manutencao: 0, pop: 0, felicidade: 3 },
    bonus: 'Sorvete no calor: as crianças e os turistas agradecem.',
    aula: {
      resumo: 'Toda loja deve ter o Código de Defesa do Consumidor à mão, informar os preços com clareza e cobrar só pelo produto, não pelo pote.',
      pontos: [
        'Todo estabelecimento comercial deve manter um exemplar do Código de Defesa do Consumidor à disposição dos clientes (Lei 12.291/2010).',
        'A loja pode cobrar preços diferentes conforme a forma de pagamento (dinheiro, Pix ou cartão), desde que informe isso de forma clara (Lei 13.455/2017).',
        'No sorvete a quilo, a balança deve ser verificada pelo Inmetro e descontar o peso do pote: só se paga o produto (Lei 9.933/1999).',
        'Os preços devem estar à vista do consumidor (Lei 10.962/2004).',
      ],
      pratica: 'Pediu para ver o Código de Defesa do Consumidor e a sorveteria não tinha? A loja descumpriu a Lei 12.291/2010 e pode ser multada.',
    },
    licenca: [
      { p: 'Toda loja deve ter à disposição dos clientes:', ops: ['Um exemplar do Código de Defesa do Consumidor', 'A Constituição inteira', 'O Código Penal', 'Nada'], c: 0, exp: 'Lei 12.291/2010.' },
      { p: 'A sorveteria pode cobrar mais caro no cartão do que no Pix?', ops: ['Nunca', 'Pode, se informar de forma clara', 'Só aos domingos', 'Só para turistas'], c: 1, exp: 'Lei 13.455/2017.' },
      { p: 'No sorvete a quilo, o peso do pote:', ops: ['É cobrado junto', 'Deve ser descontado: só se paga o produto', 'É cobrado em dobro', 'Depende do vendedor'], c: 1, exp: 'Lei 9.933/1999 (metrologia do Inmetro).' },
    ],
  },
  restaurante: {
    nome: 'Restaurante', icone: '🍽️', area: 'Consumidor: gorjeta e consumação', cor: '#6D4C41', cat: 'comercio',
    custo: 220, nivel: 2,
    efeito: { renda: 30, manutencao: 0, pop: 0, felicidade: 3 },
    bonus: 'Almoço de domingo, empregos e turistas felizes.',
    aula: {
      resumo: 'No restaurante, a gorjeta é opcional, a consumação mínima é proibida e a cozinha segue as boas práticas de higiene da Anvisa.',
      pontos: [
        'A taxa de serviço (os 10%) não é obrigatória para o cliente. Quando cobrada, deve ser distribuída aos empregados (Lei 13.419/2017).',
        'Exigir consumação mínima é prática abusiva, porque condiciona o serviço a um consumo (CDC, art. 39, I).',
        'Multa por perda da comanda é abusiva: controlar o que foi consumido é obrigação do restaurante (CDC, art. 51, IV).',
        'Serviços de alimentação seguem as Boas Práticas da Anvisa para higiene, armazenamento e preparo (RDC Anvisa nº 216/2004).',
      ],
      pratica: 'A conta veio com 10% e o atendimento foi ruim? O cliente pode pedir para tirar a taxa de serviço: ela é opcional.',
    },
    licenca: [
      { p: 'Os 10% de taxa de serviço são:', ops: ['Obrigatórios por lei', 'Opcionais para o cliente', 'Imposto da prefeitura', 'Proibidos'], c: 1, exp: 'Lei 13.419/2017; CDC, art. 39, I.' },
      { p: 'O restaurante cobra multa de R$ 100 de quem perde a comanda. Isso é:', ops: ['Permitido', 'Abusivo: o controle do consumo é obrigação do restaurante', 'Obrigatório', 'Só vale à noite'], c: 1, exp: 'CDC, art. 51, IV.' },
      { p: 'Que norma traz as Boas Práticas para serviços de alimentação?', ops: ['O Código de Trânsito', 'A RDC Anvisa nº 216/2004', 'A Lei do Inquilinato', 'O Estatuto do Idoso'], c: 1, exp: 'RDC Anvisa nº 216/2004.' },
    ],
  },
  bar: {
    nome: 'Bar', icone: '🍺', area: 'Bebida, sossego e horário', cor: '#FFA000', cat: 'comercio',
    custo: 150, nivel: 2,
    efeito: { renda: 22, manutencao: 0, pop: 0, felicidade: 1 },
    bonus: 'Ponto de encontro dos amigos. Barulho à noite incomoda quem mora do lado.',
    aula: {
      resumo: 'O bar tem regras sobre quem pode beber, até que horas funciona e quanto barulho pode fazer. E quem bebeu não dirige.',
      pontos: [
        'Vender, servir ou entregar bebida alcoólica a menor de 18 anos é crime (ECA, art. 243, pena de 2 a 4 anos de detenção).',
        'O município é quem fixa o horário de funcionamento do comércio (Súmula Vinculante 38 do STF).',
        'Perturbar o trabalho ou o sossego alheio com gritaria, algazarra ou som alto é contravenção penal (Decreto-Lei 3.688/1941, art. 42).',
        'Dirigir sob influência de álcool é infração gravíssima (CTB, art. 165) e, com a capacidade alterada, crime (CTB, art. 306).',
      ],
      pratica: 'O bar vendeu cerveja para um rapaz de 16 anos? O dono responde por crime do ECA, mesmo que o rapaz parecesse mais velho.',
    },
    licenca: [
      { p: 'Servir bebida alcoólica a um adolescente de 16 anos é:', ops: ['Permitido com os pais', 'Crime (ECA, art. 243)', 'Só infração administrativa', 'Permitido em festas'], c: 1, exp: 'ECA, art. 243.' },
      { p: 'Quem fixa o horário de funcionamento dos bares?', ops: ['O Presidente da República', 'O município', 'O dono do bar, livremente', 'A polícia'], c: 1, exp: 'Súmula Vinculante 38 do STF.' },
      { p: 'Som alto na madrugada, tirando o sossego dos vizinhos, é:', ops: ['Direito do bar', 'Contravenção penal (perturbação do sossego)', 'Permitido aos sábados', 'Crime hediondo'], c: 1, exp: 'Decreto-Lei 3.688/1941, art. 42.' },
    ],
  },

  /* ── Feira e ambulantes ── */
  camelodromo: {
    nome: 'Camelódromo', icone: '⛺', area: 'Comércio ambulante e MEI', cor: '#F9A825', cat: 'comercio',
    custo: 140, nivel: 2,
    efeito: { renda: 18, manutencao: 2, pop: 0, felicidade: 1 },
    bonus: 'Tira os ambulantes da calçada e dá a eles um lugar fixo e regular.',
    aula: {
      resumo: 'O camelódromo organiza o comércio ambulante num lugar próprio. O ambulante precisa de autorização do município e pode se formalizar como MEI.',
      pontos: [
        'O comércio ambulante em ruas e praças depende de autorização (permissão de uso) do município, que é precária e pode ser revogada (CF, art. 30, I e VIII).',
        'O uso de bens públicos de uso comum pode ser gratuito ou cobrado, conforme a lei do município (Código Civil, art. 103).',
        'O ambulante pode se formalizar como Microempreendedor Individual (MEI), com CNPJ, INSS e impostos simplificados (Lei Complementar 123/2006, art. 18-A).',
        'Vender cópia pirata de filme, música ou programa, com intuito de lucro, é crime de violação de direito autoral (Código Penal, art. 184, §2º).',
      ],
      pratica: 'Um ambulante quer vender na calçada da praça? Precisa da permissão da prefeitura, e pode virar MEI para ter CNPJ e aposentadoria pelo INSS.',
    },
    licenca: [
      { p: 'Quem autoriza o ambulante a vender na rua?', ops: ['Ninguém, a rua é livre', 'O município', 'O dono da loja em frente', 'O governo federal'], c: 1, exp: 'CF, art. 30, I e VIII.' },
      { p: 'A lei que criou o MEI (Microempreendedor Individual) é:', ops: ['O Código Penal', 'A Lei Complementar 123/2006', 'A Lei Maria da Penha', 'O Código de Trânsito'], c: 1, exp: 'Lei Complementar 123/2006, art. 18-A.' },
      { p: 'Vender DVD pirata para ganhar dinheiro é:', ops: ['Permitido em camelódromo', 'Crime de violação de direito autoral', 'Só falta de educação', 'Permitido se for barato'], c: 1, exp: 'Código Penal, art. 184, §2º.' },
    ],
  },
  foodTruck: {
    nome: 'Food truck', icone: '🚚', area: 'Comida de rua e espaço público', cor: '#00ACC1', cat: 'comercio',
    custo: 90, nivel: 1,
    efeito: { renda: 12, manutencao: 0, pop: 0, felicidade: 2 },
    bonus: 'Comida boa sobre rodas, com mesinhas e luzinhas à noite.',
    aula: {
      resumo: 'Rua e praça são de todos. Para vender comida nelas, o food truck precisa de licença do município e segue as regras sanitárias e de consumo.',
      pontos: [
        'Ruas e praças são bens públicos de uso comum do povo (Código Civil, art. 99, I).',
        'O uso desses bens pode ser gratuito ou cobrado, conforme a lei do município (Código Civil, art. 103); o food truck precisa de licença para ocupar o espaço.',
        'A comida de rua também passa pela vigilância sanitária, ação do SUS executada pelo município (Lei 8.080/1990, art. 18, IV, "b").',
        'O cliente do food truck tem os mesmos direitos de qualquer consumidor, como a informação clara do preço (CDC, art. 6º, III).',
      ],
      pratica: 'O food truck estacionou na praça sem licença e bloqueou a passagem? A prefeitura pode retirá-lo: o espaço é de uso comum do povo.',
    },
    licenca: [
      { p: 'Ruas e praças são:', ops: ['Do dono do food truck', 'Bens públicos de uso comum do povo', 'Bens particulares', 'Terra de ninguém'], c: 1, exp: 'Código Civil, art. 99, I.' },
      { p: 'O município pode cobrar pelo uso do espaço público pelo food truck?', ops: ['Não, nunca', 'Pode, conforme a lei local', 'Só o Estado pode', 'Só se o food truck lucrar'], c: 1, exp: 'Código Civil, art. 103.' },
      { p: 'Quem fiscaliza a higiene da comida de rua?', ops: ['Ninguém', 'A vigilância sanitária', 'O Detran', 'O Corpo de Bombeiros'], c: 1, exp: 'Lei 8.080/1990, art. 18, IV, "b".' },
    ],
  },
  bancaJornal: {
    nome: 'Banca de jornal', icone: '🗞️', area: 'Liberdade de imprensa', cor: '#388E3C', cat: 'comercio',
    custo: 60, nivel: 0,
    efeito: { renda: 8, manutencao: 0, pop: 0, felicidade: 2 },
    bonus: 'Jornais, revistas e figurinhas na esquina.',
    aula: {
      resumo: 'A banca vende jornais e revistas, que a Constituição protege: não há censura, não é preciso licença para publicar e o papel não paga imposto.',
      pontos: [
        'A manifestação do pensamento, a criação, a expressão e a informação não sofrem restrição, e é vedada toda censura (CF, art. 220, caput e §2º).',
        'A publicação de jornais e revistas não depende de licença de autoridade (CF, art. 220, §6º).',
        'Livros, jornais, periódicos e o papel destinado a imprimi-los são imunes a impostos (CF, art. 150, VI, "d").',
        'A banca na calçada ocupa um bem público e depende de permissão do município (Código Civil, art. 103).',
      ],
      pratica: 'O prefeito não gostou de uma reportagem e quer proibir a venda do jornal na cidade? Seria censura, vedada pela Constituição.',
    },
    licenca: [
      { p: 'O prefeito pode proibir a venda de um jornal que o critica?', ops: ['Pode', 'Não: a Constituição veda a censura', 'Pode, se a Câmara deixar', 'Só em ano de eleição'], c: 1, exp: 'CF, art. 220, §2º.' },
      { p: 'Para publicar um jornal é preciso:', ops: ['Licença do prefeito', 'Nenhuma licença de autoridade', 'Autorização do governador', 'Pagar uma taxa de censura'], c: 1, exp: 'CF, art. 220, §6º.' },
      { p: 'Jornais, livros e o papel para imprimi-los:', ops: ['Pagam imposto em dobro', 'São imunes a impostos', 'Só pagam ICMS', 'Pagam IPTU'], c: 1, exp: 'CF, art. 150, VI, "d".' },
    ],
  },

  /* ── Serviços e varejo ── */
  roupas: {
    nome: 'Loja de roupas', icone: '👗', area: 'Igualdade e boa-fé no atendimento', cor: '#7B1FA2', cat: 'comercio',
    custo: 200, nivel: 2,
    efeito: { renda: 26, manutencao: 0, pop: 0, felicidade: 2 },
    bonus: 'Vitrines com manequins: moda e empregos no centro.',
    aula: {
      resumo: 'A loja deve atender todos com respeito, cumprir o que promete e responder por defeitos. Discriminar cliente é crime.',
      pontos: [
        'Recusar ou impedir o atendimento em estabelecimento comercial por motivo de raça ou cor é crime (Lei 7.716/1989, art. 5º).',
        'Toda informação ou publicidade suficientemente precisa obriga a loja: se prometeu troca, tem de trocar (CDC, art. 30).',
        'Roupa é produto durável: o prazo para reclamar de defeito aparente é de 90 dias (CDC, art. 26, II).',
        'Acusar o cliente de furto sem motivo ou fazer revista vexatória gera indenização por dano moral (CDC, art. 6º, VI; CF, art. 5º, X).',
      ],
      pratica: 'A etiqueta dizia "troca em 30 dias", mas a loja se recusa a trocar a blusa sem defeito? Tem de trocar: o que foi prometido obriga (CDC, art. 30).',
    },
    licenca: [
      { p: 'Recusar atender um cliente por causa da cor da pele é:', ops: ['Direito da loja', 'Crime (Lei 7.716/1989)', 'Só falta de educação', 'Permitido em loja pequena'], c: 1, exp: 'Lei 7.716/1989, art. 5º.' },
      { p: 'A loja anunciou "troca em 30 dias" e depois recusou a troca. Ela:', ops: ['Pode recusar, roupa sem defeito', 'Deve cumprir o que prometeu', 'Só troca por outra mais cara', 'Pode cobrar uma taxa'], c: 1, exp: 'CDC, art. 30.' },
      { p: 'Revista vexatória num cliente acusado de furto sem motivo gera:', ops: ['Nada', 'Indenização por dano moral', 'Desconto na próxima compra', 'Multa para o cliente'], c: 1, exp: 'CDC, art. 6º, VI; CF, art. 5º, X.' },
    ],
  },
  eletronicos: {
    nome: 'Loja de eletrônicos', icone: '📱', area: 'Garantia e lixo eletrônico', cor: '#1565C0', cat: 'comercio',
    custo: 300, nivel: 3,
    efeito: { renda: 40, manutencao: 0, pop: 0, felicidade: 2 },
    bonus: 'Celulares, TVs e computadores, com garantia e coleta dos aparelhos velhos.',
    aula: {
      resumo: 'Eletrônicos têm garantia legal e garantia do fabricante, que se somam. E quem vende também precisa receber de volta os aparelhos velhos.',
      pontos: [
        'A garantia legal (90 dias para produtos duráveis) vale sempre e não pode ser afastada por contrato (CDC, arts. 24 e 26, II).',
        'A garantia do fabricante é complementar à legal: os prazos se somam (CDC, art. 50).',
        'Comprou pela internet ou por telefone? Pode desistir em 7 dias e receber de volta o que pagou (CDC, art. 49).',
        'Fabricantes, importadores, distribuidores e comerciantes de eletroeletrônicos devem receber de volta os produtos usados (logística reversa — Lei 12.305/2010, art. 33, VI).',
      ],
      pratica: 'O celular tinha 1 ano de garantia do fabricante e quebrou no 13º mês? A garantia legal de 90 dias soma-se à do fabricante: ainda dá para reclamar.',
    },
    licenca: [
      { p: 'A garantia do fabricante e a garantia legal:', ops: ['A do fabricante substitui a legal', 'Se somam (a do fabricante é complementar)', 'Só vale a maior', 'Só vale a legal'], c: 1, exp: 'CDC, art. 50.' },
      { p: 'Comprou um fone pelo site da loja e se arrependeu. Pode desistir em:', ops: ['24 horas', '7 dias', '30 dias', 'Não pode'], c: 1, exp: 'CDC, art. 49.' },
      { p: 'O que fazer com o celular velho?', ops: ['Jogar no lixo comum', 'Devolver ao comércio ou fabricante, pela logística reversa', 'Jogar no rio', 'Queimar'], c: 1, exp: 'Lei 12.305/2010, art. 33, VI.' },
    ],
  },
  oficina: {
    nome: 'Oficina mecânica', icone: '🔧', area: 'Orçamento, peças e garantia', cor: '#546E7A', cat: 'comercio',
    custo: 170, nivel: 2,
    efeito: { renda: 22, manutencao: 0, pop: 0, felicidade: 1 },
    bonus: 'Conserta carros e motos da cidade. Fica melhor longe das casas.',
    aula: {
      resumo: 'Antes de mexer no carro, a oficina dá orçamento. Só pode cobrar o que o cliente aprovou e deve usar peças novas e originais.',
      pontos: [
        'O prestador de serviço deve entregar orçamento prévio com mão de obra, materiais, condições de pagamento e prazos; ele vale por 10 dias (CDC, art. 40).',
        'Serviço feito sem autorização do cliente equipara-se a amostra grátis: não há obrigação de pagar (CDC, art. 39, III e parágrafo único).',
        'No conserto, a oficina deve usar peças novas e originais, salvo autorização em contrário do cliente (CDC, art. 21).',
        'O conserto tem garantia legal de 90 dias (CDC, art. 26, II).',
      ],
      pratica: 'Levou o carro para trocar o óleo e a oficina trocou também os freios, sem perguntar? O cliente não precisa pagar pelo serviço que não autorizou.',
    },
    licenca: [
      { p: 'Por quanto tempo vale o orçamento da oficina?', ops: ['1 dia', '10 dias', '1 ano', 'Para sempre'], c: 1, exp: 'CDC, art. 40, §1º.' },
      { p: 'A oficina fez um serviço que o cliente não autorizou. O cliente:', ops: ['Tem de pagar', 'Não precisa pagar: equivale a amostra grátis', 'Paga a metade', 'Paga com juros'], c: 1, exp: 'CDC, art. 39, III e parágrafo único.' },
      { p: 'A oficina pode colocar peça usada sem avisar?', ops: ['Pode, se for mais barata', 'Não: deve usar peças novas e originais, salvo autorização do cliente', 'Pode, se funcionar', 'Só em carro velho'], c: 1, exp: 'CDC, art. 21.' },
    ],
  },

  /* ── Praças ── */
  pracaCoreto: {
    nome: 'Praça do coreto', icone: '🎺', area: 'Liberdade de reunião e cultura', cor: '#8D6E63', cat: 'pracas', servico: 'lazer', fatorCap: .6,
    custo: 160, nivel: 1,
    efeito: { renda: 0, manutencao: 3, pop: 0, felicidade: 4 },
    bonus: 'Retreta da banda aos domingos. Cresce com o uso e precisa de zeladoria.',
    aula: {
      resumo: 'A praça é de todos: é lugar de encontro, de música e também de manifestação. A Constituição garante o direito de reunião.',
      pontos: [
        'Todos podem se reunir pacificamente, sem armas, em locais abertos ao público, sem precisar de autorização, bastando aviso prévio à autoridade (CF, art. 5º, XVI).',
        'Praças são bens públicos de uso comum do povo (Código Civil, art. 99, I) e não podem ser adquiridas por usucapião (CF, art. 183, §3º).',
        'O Estado garante a todos o exercício dos direitos culturais e o acesso às fontes da cultura nacional (CF, art. 215).',
        'Se a praça fica sem conservação e alguém se machuca, o município responde pelo dano (CF, art. 37, §6º).',
      ],
      pratica: 'Os moradores querem fazer um ato pacífico no coreto. Precisam pedir licença ao prefeito? Não: basta avisar antes a autoridade (CF, art. 5º, XVI).',
    },
    licenca: [
      { p: 'Para fazer uma reunião pacífica na praça é preciso:', ops: ['Autorização do prefeito', 'Só aviso prévio à autoridade', 'Pagar uma taxa', 'Autorização judicial'], c: 1, exp: 'CF, art. 5º, XVI.' },
      { p: 'A praça pública pode ser adquirida por usucapião?', ops: ['Sim, após 10 anos', 'Não: bens públicos não são usucapidos', 'Sim, se ninguém usar', 'Só pela igreja'], c: 1, exp: 'CF, art. 183, §3º; Código Civil, art. 102.' },
      { p: 'Um banco quebrado da praça machucou um morador. Quem responde?', ops: ['Ninguém', 'O município', 'O morador', 'O fabricante do banco, só ele'], c: 1, exp: 'CF, art. 37, §6º.' },
    ],
  },
  parquinho: {
    nome: 'Praça com parquinho', icone: '🎠', area: 'Direito de brincar (ECA)', cor: '#FBC02D', cat: 'pracas', servico: 'lazer', fatorCap: .5,
    custo: 140, nivel: 0,
    efeito: { renda: 0, manutencao: 3, pop: 0, felicidade: 4 },
    bonus: 'Escorregador, balanço e gangorra. Cresce com o uso e precisa de zeladoria.',
    aula: {
      resumo: 'Brincar é um direito da criança. O parquinho público deve ser seguro, bem cuidado e ter brinquedos para crianças com deficiência.',
      pontos: [
        'A criança tem direito de brincar, praticar esportes e divertir-se (ECA, art. 16, IV).',
        'O lazer da criança é dever da família, da sociedade e do poder público, com absoluta prioridade (CF, art. 227; ECA, art. 4º).',
        'Pelo menos 5% dos brinquedos dos parques de diversões públicos devem ser adaptados para crianças com deficiência (Lei 10.098/2000, art. 4º, parágrafo único, incluído pela Lei 13.443/2017).',
        'Se um brinquedo quebrado machuca uma criança, a prefeitura responde pelo dano, mesmo sem culpa (CF, art. 37, §6º).',
      ],
      pratica: 'O balanço da praça está com a corrente solta há meses e uma criança caiu? O município responde pelo dano: conservar o brinquedo é obrigação dele.',
    },
    licenca: [
      { p: 'O direito de brincar está no:', ops: ['Código de Trânsito', 'Estatuto da Criança e do Adolescente (art. 16, IV)', 'Código Penal', 'Código Florestal'], c: 1, exp: 'ECA, art. 16, IV.' },
      { p: 'Que parte dos brinquedos do parquinho público deve ser adaptada para crianças com deficiência?', ops: ['Nenhuma', 'Pelo menos 5%', '100%', 'Só se alguém pedir'], c: 1, exp: 'Lei 10.098/2000, art. 4º, parágrafo único (Lei 13.443/2017).' },
      { p: 'O lazer das crianças é dever de quem?', ops: ['Só dos pais', 'Da família, da sociedade e do poder público', 'Só da escola', 'De ninguém'], c: 1, exp: 'CF, art. 227; ECA, art. 4º.' },
    ],
  },
  pracaAlimentacao: {
    nome: 'Praça de alimentação', icone: '🌮', area: 'Quiosques em espaço público', cor: '#E64A19', cat: 'pracas',
    custo: 180, nivel: 1,
    efeito: { renda: 12, manutencao: 2, pop: 0, felicidade: 3 },
    bonus: 'Quiosques em volta de mesinhas: a prefeitura cobra pela permissão de uso.',
    aula: {
      resumo: 'Os quiosques da praça ocupam um bem público. Quem fica com cada um deve ser escolhido de forma impessoal, e a prefeitura pode cobrar pelo uso.',
      pontos: [
        'O quiosque em praça usa bem público e depende de permissão ou concessão de uso do município (Código Civil, arts. 99, I, e 103).',
        'O uso pode ser cobrado, conforme a lei do município (Código Civil, art. 103).',
        'A escolha de quem vai explorar cada quiosque deve respeitar a impessoalidade, com seleção pública (CF, art. 37, caput).',
        'Cada quiosque segue as regras sanitárias e do Código de Defesa do Consumidor.',
      ],
      pratica: 'O prefeito quer dar o melhor quiosque ao cunhado, sem seleção? Fere a impessoalidade (CF, art. 37): a escolha deve ser pública e igual para todos.',
    },
    licenca: [
      { p: 'Para abrir um quiosque na praça é preciso:', ops: ['Nada, é só chegar', 'Permissão ou concessão de uso do município', 'Autorização do vizinho', 'Escritura do terreno'], c: 1, exp: 'Código Civil, arts. 99, I, e 103.' },
      { p: 'O prefeito dá um quiosque ao primo, sem seleção. Isso fere:', ops: ['Nada', 'A impessoalidade (CF, art. 37)', 'Só o Código de Trânsito', 'O direito de greve'], c: 1, exp: 'CF, art. 37, caput.' },
      { p: 'A prefeitura pode cobrar pelo uso do quiosque?', ops: ['Não', 'Pode, conforme a lei local', 'Só o governo federal pode', 'Só em dezembro'], c: 1, exp: 'Código Civil, art. 103.' },
    ],
  },
  calcadao: {
    nome: 'Calçadão', icone: '🚶', area: 'Mobilidade: pedestre em primeiro lugar', cor: '#A1887F', cat: 'pracas',
    custo: 120, nivel: 1,
    efeito: { renda: 0, manutencao: 2, pop: 0, felicidade: 3 },
    bonus: 'Só para pedestres, com bancos e floreiras: as lojas encostadas nele vendem 25% mais.',
    aula: {
      resumo: 'O calçadão tira os carros e dá a rua às pessoas. A lei de mobilidade manda priorizar quem anda a pé e de bicicleta.',
      pontos: [
        'A Política Nacional de Mobilidade Urbana dá prioridade aos modos de transporte não motorizados sobre os motorizados (Lei 12.587/2012, art. 6º, II).',
        'Ao pedestre é assegurado o uso dos passeios e das passagens a ele destinadas (CTB, art. 68).',
        'Vias e espaços públicos devem ser acessíveis às pessoas com deficiência ou mobilidade reduzida (Lei 10.098/2000, art. 3º).',
        'Ruas de pedestres com comércio movimentado aumentam as vendas e a segurança: mais gente na rua, mais "olhos" sobre ela.',
      ],
      pratica: 'Um motorista quer estacionar no calçadão para "só pegar uma encomenda"? Não pode: o espaço é dos pedestres (CTB, art. 68).',
    },
    licenca: [
      { p: 'A lei de mobilidade urbana dá prioridade a:', ops: ['Carros particulares', 'Modos não motorizados, como a pé e de bicicleta', 'Caminhões', 'Motos'], c: 1, exp: 'Lei 12.587/2012, art. 6º, II.' },
      { p: 'Ao pedestre é assegurado o uso:', ops: ['Da faixa da esquerda', 'Dos passeios e passagens a ele destinadas', 'Do acostamento da rodovia', 'De nada'], c: 1, exp: 'CTB, art. 68.' },
      { p: 'O calçadão deve ser acessível a:', ops: ['Só a quem anda rápido', 'Pessoas com deficiência ou mobilidade reduzida, como todos os demais', 'Só a carros oficiais', 'Só aos lojistas'], c: 1, exp: 'Lei 10.098/2000, art. 3º.' },
    ],
  },
});

// a praça simples também passa a evoluir com o uso e precisar de zeladoria
PREDIOS.praca.bonus = 'Cresce com o uso dos moradores e precisa de zeladoria.';
