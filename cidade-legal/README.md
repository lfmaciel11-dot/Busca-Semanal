# 🏛️ Cidade Legal · um jogo do Educa Direito

<img src="marca/logo-roxo.png" alt="Educa Direito — Democratizando o Direito" width="260">


Jogo educativo de construção de cidade em que o jogador, como prefeito(a), aprende a legislação brasileira de forma simplificada.

**Como jogar:** abra `index.html` no navegador (não precisa de servidor nem instalação; funciona offline).

A cidade é em **3D** (Three.js, em `vendor/`): mapa de 32×24 lotes com duas avenidas, rio e pontes, sombras do sol, carros, nuvens e noite com janelas acesas no tema escuro. Arraste para mover o mapa, botão direito (ou dois dedos) para girar, role para zoom; W A S D também movem e Q E giram. Na aba Bairros, 📍 leva a câmera até cada bairro. Se o navegador não tiver WebGL, o jogo cai automaticamente para a versão isométrica 2.5D.

O tempo passa de verdade: o sol cruza o céu, entardece e anoitece (janelas e postes acendem), e cada "Próximo mês" mostra um dia acelerado. O calendário (Janeiro · Ano 1) define a estação: as árvores e a grama mudam de cor e os ipês florescem (roxos em junho/julho, amarelos em agosto/setembro). Pedestres caminham nas calçadas conforme a população cresce; no cruzamento central esperam na esquina o sinal fechar para os carros e atravessam na faixa, e os veículos param enquanto há alguém atravessando (CTB, art. 70) — também nas faixas de pedestres e ao entrar ou sair das ruas locais.

| Arquivo | Função |
|---|---|
| `dados.js` | Conteúdo jurídico: prédios, aulas, perguntas, casos, missões |
| `jogo.js` | Regras, economia, interface e salvamento |
| `cidade-viva.js` | Indicadores, desafios, Fórum, licitação, ocorrências, turma, minimapa, sons e acessibilidade |
| `cena3d.js` | Cidade em 3D (modelos dos prédios, câmera, trânsito, dia/noite) |
| `salvamento.js`, `guia.js` | Minhas cidades, conta na nuvem e tour do primeiro acesso |
| `revisao.js`, `aprender.js` | Data do conteúdo, mudanças legais, reportar erro; trilhas, glossário e modo campanha |
| `minijogos.js` | Aula rápida, eleição simulada, Tribunal do Júri e sessão da Câmara |
| `turma.js` | Turma online, tarefas do professor, questões mais erradas e certificado |
| `ferramentas/` | Empacotador, versão offline, revisão jurídica e testes automáticos |
| `isometrico.js` | Versão 2.5D em canvas, usada quando não há WebGL |
| `texturas.js` | Texturas PBR (cor + relevo) embutidas, geradas por `ferramentas/gerar_texturas.py` |
| `texturas/` | As mesmas texturas em JPG: grama, asfalto, piso, tijolo, reboco, concreto, telha, madeira, pedra portuguesa, terra e água |
| `marca/` | Logos do Educa Direito: originais (azul, roxo e fundo roxo), versões com fundo transparente, versão para tema escuro e ícone do app |
| `vendor/` | Three.js r147, OrbitControls e pós-processamento — SSAO e Bloom (licença MIT) |

## Guia do primeiro acesso

Na primeira cidade, depois de "Começar mandato", um **tour guiado** (`guia.js`) destaca com um holofote cada parte da tela: a Prefeitura, os números da cidade, o painel de construção, o botão de passar o mês, os balões dos cidadãos, missões, bairros, controles do mapa, celular do prefeito, Minhas cidades e acessibilidade. Dá para usar Voltar, Próximo ou as setas, e pular com Esc. Para rever, clique no ícone do Educa Direito (janela Sobre) ou tecle **?**.

## Salvar o progresso

- **Salva sozinho** a cada ação; o topo mostra "✓ salvo" (neste aparelho) ou "☁️ salvo" (na conta).
- **☁️ Na página publicada no Claude**, o progresso vai para a conta da pessoa, num espaço privado só dela. Ao abrir o jogo em outro aparelho, ele pergunta "Continuar de onde parou?".
- **✏️ Alterar o nome da cidade**: no lápis ao lado do nome, no topo, ou em Minhas cidades. As placas das entradas, o cartão-postal e a lista de cidades acompanham o novo nome.
- **💾 Minhas cidades**: várias cidades guardadas; continuar qualquer uma, começar uma nova (a atual fica guardada) ou excluir.
- **📲 Levar para outro aparelho sem arquivo**: código curto e comprimido (começa com `CL2.`), botão Compartilhar (WhatsApp, e-mail) e, quando o jogo roda num site, link que já abre a cidade. Códigos antigos continuam valendo. O arquivo `.json` ficou em "Opções avançadas".

## Jeitos de aprender

- **Trilhas por público** (`aprender.js`): escolhidas na tela de boas-vindas ou em ♿ → 🧭 Trilha de estudo, e mostradas no 🎓 Modo professor.
  - 🎒 *Ensino Fundamental*: 3 perguntas por prova e o botão 💡 que elimina uma alternativa errada (provas, casos, audiências e campanha).
  - 📘 *Ensino Médio*: o jogo padrão, com 3 perguntas e aprovação com 2 acertos.
  - 🎓 *Graduação*: todas as perguntas da área, podendo errar uma; a licença vale +30 XP.
  - ⚖️ *OAB*: todas as perguntas, sem errar nenhuma; a licença vale +40 XP.
- **Glossário clicável**: 54 termos (licitação, flagrante, usucapião, BPC, cassação…) ficam sublinhados nas aulas, casos e explicações. Um clique abre a definição. A lista completa está na aba 📖 Leis, que também mostra quantos termos já foram consultados.
- **Modo campanha**: 6 capítulos com história, objetivos e recompensa: *O primeiro mandato*, *A cidade cresce*, *A grande enchente* (que traz um temporal no mês seguinte), *Justiça para todos*, *Cidade conectada* e *O povo decide* (a eleição). O capítulo atual aparece num selo sobre o mapa e no topo da aba Missões. A campanha é ativada nas boas-vindas e pode ser pausada ou retomada a qualquer momento.

## Confiabilidade do conteúdo

- **Conteúdo atualizado em**: toda aula e toda explicação de resposta (provas, casos, projetos de lei, audiências e ocorrências) termina com a data da última revisão do conteúdo (`ATUALIZACAO_CONTEUDO` em `revisao.js`).
- **Mudanças recentes nas leis**: no alto da aba 📖 Leis, a lista `MUDANCAS_LEGAIS` explica o que mudou (Reforma Tributária, Lei 14.133, Lei Geral do Esporte, injúria racial, agrotóxicos, Estatuto da Pessoa Idosa).
- **⚠️ Reportar erro**: abre um formulário por cima da janela, sem perder a pergunta. O aviso fica no aparelho e aparece no 🎓 Modo professor → *Erros reportados*, com botão para copiar. Na página publicada no Claude, também vai para a caixa `reportes/<pessoa>` do banco da página, que só o dono lê (quem joga precisa de acesso de *Colaborador* para gravar).
- **Planilha de revisão jurídica**: `revisao/revisao-juridica.xlsx` lista os 1.099 textos jurídicos do jogo (aulas, provas, casos, projetos, audiências, ocorrências, bairros, eleição, minijogos, glossário e mudanças legais), com base legal, prioridade, alerta de lei possivelmente desatualizada e colunas para o revisor marcar status, correção, nome e data. A aba *Resumo* conta o andamento.
- **Ciclo da revisão** (`ferramentas/revisao/`):
  1. `node ferramentas/revisao/extrair.js > dist/textos.json` lê todos os textos do jogo.
  2. `python3 ferramentas/revisao/planilha.py` atualiza a planilha sem apagar o que o revisor já preencheu (cada texto mantém seu ID; se o texto mudou depois de revisado, volta para "A revisar" com aviso).
  3. `python3 ferramentas/revisao/importar.py` lê a planilha revisada, lista as linhas "Corrigir", "Desatualizado" e "Simplificar" em `dist/correcoes.md` e atualiza a data "Conteúdo atualizado em" (ou use `--data "março de 2027"`).

## Cidade viva (desafios, Fórum, licitação, turma e acessibilidade)

Tudo em `cidade-viva.js`:

- **📊 Painel da cidade** (aba Missões): mobilidade, acessibilidade, meio ambiente, segurança e saúde, de 0 a 100, e o índice geral.
- **🏁 Desafios com prazo**: bairro acessível, meta do saneamento, trânsito seguro, cidade verde e mobilidade para todos, cada um com prêmio e um ponto de lei.
- **🥇 Medalhas** por área do Direito (4 acertos ou mais, com 70% de aproveitamento).
- **⚖️ Audiências no Fórum**: o jogador ouve as duas partes e dá a sentença (consumidor, vizinhança, trabalho doméstico, pensão alimentícia e dano ambiental).
- **📑 Licitação** das obras públicas (Lei 14.133/2021): escolher entre a proposta habilitada, a do parente do prefeito e a sem documentos. A escolha certa barateia a obra.
- **🗳️ Orçamento participativo** a cada 6 meses (Estatuto da Cidade, art. 44): a população vota a prioridade e o prefeito assume um compromisso.
- **🏘️ Bairros que crescem**: com a cidade feliz e sem faltar serviços, as moradias sobem de nível sozinhas.
- **🔁 Revisão espaçada**: o que foi errado volta como pergunta semanas depois, até fixar.
- **🚨 Ocorrências**: incêndios e acidentes aparecem no mapa, com fogo e fumaça, carros batidos e triângulo de sinalização. Com Bombeiros, posto de saúde ou delegacia, o socorro chega de sirene ligada, os outros carros abrem a faixa da esquerda (CTB, art. 29, VII) e o veículo de emergência passa no vermelho. Sem eles, há prejuízo. Cada ocorrência traz uma pergunta (Lei Kiss, omissão de socorro, CTB arts. 46, 176, 178, 304 e 305).
- **🚗 Hora do rush** (7h–9h e 17h–19h) com mais carros, e madrugada quase vazia; o comércio fecha à noite; sem 💡 Iluminação Pública, os postes acendem com lâmpadas antigas, alaranjadas e mais fracas; com o serviço, viram LED de luz branca-quente e iluminam mais.
- **🗺️ Minimapa** clicável e **🖼️ cartão-postal** da cidade.
- **🔊 Sons ambientes**: trânsito (mais forte no rush e de perto), chuva, pássaros de dia, sirene nas emergências e o bipe do semáforo sonoro.
- **👩‍🏫 Turma** (Modo professor): o aluno copia um **código de entrega**; o professor cola os códigos no **Painel da turma** (ranking, medalhas e áreas que a turma mais erra). Na **Competição**, todos digitam a mesma semente e começam com a mesma cidade.
- **♿ Acessibilidade do jogo**: 🔊 Ouvir (leitura em voz alta de aulas, casos e ocorrências), letras maiores, alto contraste, menos animação e atalhos de teclado (**?** mostra a lista; **Shift+M** passa o mês).

## Turma online, tarefas e certificado (`turma.js`)

Na página publicada no Claude, com o banco de dados do Artifact:

- **Aluno entra com o código da turma** (🎓 Modo professor → Turma online) e um apelido. O progresso (XP, licenças, acertos por área, capítulo da campanha e questões erradas) é enviado sozinho para o professor.
- **Professor**: quem pode editar a página vê *Minhas turmas*, cria turmas (código de 6 letras), passa a **tarefa da semana** (área da licença, capítulo da campanha, trilha, prazo e recado) e vê quem já concluiu.
- **📊 Questões mais erradas**: por turma e de todas as turmas juntas, com a pergunta, a área e a resposta certa.
- **🎓 Certificado** para imprimir ou salvar em PDF ao concluir a campanha ou a trilha (12 licenças com 70% de acertos), com código de conferência.
- Privacidade: cada aluno grava só o próprio documento (`alunos/<id>`), que só ele e os editores da página leem. Os alunos precisam do acesso "Pode interagir" à página.
- Fora do Claude (arquivo ou site), a turma online some e continua valendo o código de entrega.

## Minijogos (`minijogos.js`)

Ficam na aba 🎯 Missões → 🎲 Minijogos:

- **⚡ Aula rápida (15 min)**: também na tela de boas-vindas. Escolha um tema (consumidor, trânsito, cidadania e justiça, proteção social, meio ambiente, digital, trabalho), leia a aula-relâmpago e responda 10 perguntas contra o relógio. Placar com bônus de rapidez e recorde por tema.
- **🗳️ Eleição simulada**: oferecida em outubro do Ano 1, como treino para a eleição de verdade do Ano 4 (propaganda, compra de votos, outdoor…).
- **⚖️ Tribunal do Júri**: dois casos (homicídio com legítima defesa; feminicídio e a tese da "legítima defesa da honra", ADPF 779), jogados como jurado(a) ou promotor(a): competência do júri, incomunicabilidade, sigilo das votações, soberania dos veredictos, CPP arts. 477 a 479.
- **🏛️ Sessão da Câmara**: como vereador(a), vote quatro projetos (câmeras nas escolas, secretaria criada por vereador, multa de trânsito municipal, fogos com estampido, nome de rua, horário dos bancos) e responda uma questão de ordem (veto, imunidade, Lei Orgânica, sanção tácita).
- Os erros dos minijogos entram na revisão espaçada e no relatório das questões mais erradas.

## Versão offline (PWA) e carregamento

- `python3 ferramentas/empacotar.py --offline` gera `dist/site/` com o jogo, o manifesto, os ícones e um *service worker*: depois da primeira visita, o jogo abre sem internet e pode ser instalado na tela inicial.
- `.github/workflows/pages.yml` publica essa pasta no **GitHub Pages** a cada push na branch principal (ative em *Settings → Pages → Source: GitHub Actions*).
- Carregamento mais leve: texturas menores no arquivo único (2,3 MB), cidades grandes montam os prédios aos poucos, e as miniaturas do menu são geradas quando o navegador está livre.

## Ferramentas e testes (`ferramentas/`)

- `python3 ferramentas/empacotar.py`: gera `../Educa-Direito-Cidade-Legal.html` (arquivo único) e `dist/pagina.html` (para publicar como Artifact).
- `bash ferramentas/testes/todos.sh`: roda todos os testes com Playwright (sem placa de vídeo): regressão no computador e no celular, licença e construção pela interface, **navegadores antigos** (sem lookbehind e sem `\p{L}` nas expressões regulares), turma online com banco simulado, minijogos e versão offline.
- `ferramentas/gerar_texturas.py`: gera as texturas PBR.

## Ciclo do jogo

1. **Estudar** a aula de uma área do Direito (resumo, pontos-chave com artigo de lei e exemplo prático).
2. **Tirar a licença**: quiz de 3 perguntas (precisa acertar 2) para liberar o prédio.
3. **Construir** no mapa — cada prédio gera renda, população ou felicidade. Prédios colados em rua rendem +20%.
4. **Avançar o mês**: arrecadação, manutenção e um cidadão aparece com um balão ❗ sobre um prédio — clique para resolver o caso aplicando a lei.
5. **Expandir a cidade**: só o Centro começa liberado. Bairro Oeste (💰 600), Vila Norte (💰 900), Jardim Sul (💰 1.300), Beira-Rio (💰 2.200), Chácaras do Oeste (💰 3.000), Serra Norte (💰 4.200), Distrito Industrial (💰 5.500) e Vila Esperança (💰 7.000) ficam bloqueados até o caixa juntar o valor — cada compra ensina Direito Urbanístico e Ambiental (Plano Diretor, desapropriação, loteamento, função social e IPTU progressivo, IPTU × ITR, áreas protegidas e mananciais, EIV e licenciamento, Reurb). Jogos salvos no mapa antigo (20×14) são levados para o meio do mapa novo.
6. **Subir de título** (Estudante → Estagiário → Bacharel → Advogado → Juiz → Desembargador → Ministro do STF) e liberar áreas mais avançadas.

## Áreas cobertas

| Prédio | Área do Direito |
|---|---|
| 🏛️ Prefeitura | Constitucional e Administrativo (federação, LIMPE, licitação, concurso) |
| 🏠 Casas | Civil — propriedade, registro, usucapião, vizinhança |
| 🏢 Prédio de Aluguel | Lei do Inquilinato (8.245/91) |
| 🏪 Mercado | Código de Defesa do Consumidor |
| 🏭 Fábrica | Trabalho (CF art. 7º e CLT) |
| 🏫 Escola | Educação e ECA |
| 🏥 Posto de Saúde | SUS (CF art. 196, Lei 8.080/90) |
| 🌳 Parque | Ambiental (CF art. 225, Código Florestal, Lei 9.605/98) |
| 🚓 Delegacia | Penal e Processo Penal |
| ⚖️ Fórum | Acesso à Justiça, Juizados Especiais, Defensoria |
| 🗳️ Câmara Municipal | Processo legislativo municipal |
| 📜 Cartório | Família e registros públicos |
| 💾 Centro de Dados | LGPD |
| 🚌 Terminal de Ônibus | Trânsito (CTB), Estatuto da Pessoa Idosa, LBI |
| 💰 Secretaria da Fazenda | Tributário e Responsabilidade Fiscal |
| 🏦 Banco | Bancário (Súmulas 297 e 479 do STJ, superendividamento) |
| 🧓 Agência do INSS | Previdenciário (EC 103/2019, BPC/LOAS, carência) |
| 🏙️ Condomínio | Condominial (multa de 2%, síndico, condômino antissocial, animais) |
| 🛐 Templo | Liberdade religiosa e Estado laico |
| 🏢 Escritórios | Empresarial (limitada, desconsideração, recuperação judicial) |
| 🚒 Bombeiros | Prevenção e Defesa Civil (Lei Kiss, Lei 12.608/2012, omissão de socorro) |
| ♻️ Ecoponto | Resíduos sólidos (logística reversa, cores da coleta seletiva) |
| 🎭 Centro Cultural | Direitos autorais (70 anos, ECAD, citação, paródia) |

| 💧 Estação de Água | Saneamento: Novo Marco (metas de 2033), titularidade municipal, serviço essencial |
| 🚽 Estação de Esgoto | Saneamento: ligação obrigatória à rede, fossas, poluição de rios |
| 🔆 Usina Solar | Energia: competência da União, ANEEL, geração distribuída (Lei 14.300/2022) |
| 💡 Iluminação Pública | Contribuição do art. 149-A e Súmula Vinculante 41 |
| 📡 Torre de Telecom | Marco Civil da Internet: neutralidade, registros de conexão, não suspensão |
| 🌀 Piscinão | Drenagem urbana (Lei 11.445/2007, art. 36) e APP de margens de rios |

A partir de 60 habitantes, a cidade precisa de **água, esgoto e energia** (cada estação atende cerca de 150 pessoas). O mapa tem rio, córrego e lagoa; o jogador pode construir 🌉 pontes sobre a água. Os cruzamentos ganham **semáforos** automáticos e os carros param no vermelho.

Também há **enfeites** sem licença (🌳 árvore, 🌷 canteiro, ⛲ praça com calçadão de pedra portuguesa, 🏞️ lagoa com patos e 🚏 ponto de ônibus; e, na infraestrutura, 🛣️ rua e 🌉 ponte — prédios colados em rua rendem +20%) e um menu de construção por categorias.

### Rede de proteção, justiça e cidadania digital

Nove prédios novos, cada um com aula, prova de licença, casos de cidadãos e modelo 3D com letreiro:

| Prédio | Categoria | O que ensina |
|---|---|---|
| 💜 Delegacia da Mulher | Serviços | Lei Maria da Penha: 5 formas de violência, medidas protetivas em 48 h, mesmo sem BO, Ligue 180 |
| 🧒 Conselho Tutelar | Social | ECA, prioridade absoluta, trabalho infantil, Lei Menino Bernardo, dever de comunicar maus-tratos |
| 🍼 Creche municipal | Social | Vaga em creche como direito exigível (STF, Tema 548), educação obrigatória dos 4 aos 17 |
| 🛡️ Defensoria Pública | Governo | Assistência jurídica gratuita, gratuidade da justiça, ação civil pública |
| 📜 Ministério Público | Governo | Ação penal pública, inquérito civil, independência funcional |
| 🧾 Procon | Social | Vício do produto (30 dias), prazos de reclamação, cobrança em dobro, sanções do CDC |
| 🤝 CRAS | Social | LOAS, BPC, Bolsa Família e CadÚnico |
| 🚑 Hospital e UPA 24h | Serviços | Cheque-caução é crime, classificação de risco, prontuário, acompanhante, carência de 24 h |
| 💻 Delegacia de Crimes Cibernéticos | Serviços | Cyberbullying, golpe do Pix e MED, invasão de dispositivo, foto íntima, LGPD e ECA Digital |

Missões m22 a m24 pedem a rede completa. Os casos novos ficam no fim de `CASOS` para não mudar os índices salvos.

### Direitos de hoje

- **🛵 Central do Trabalhador de Aplicativo**: vínculo de emprego (CLT, arts. 2º e 3º; STF, Tema 1.291 em julgamento), regulamentação municipal sem proibição (Lei 12.587/2012, arts. 11-A e 11-B; Tema 967), decisões automatizadas (LGPD, art. 20) e INSS como MEI.
- **🆘 Defesa Civil e Clima**: dever de reduzir riscos, áreas de risco, alertas e abrigos (Lei 12.608/2012), contratação emergencial (Lei 14.133/2021, art. 75, VIII), Política Nacional sobre Mudança do Clima e APP nas margens dos rios.
- **🗝️ Núcleo de Regularização Fundiária**: moradia como direito social, Reurb-S e Reurb-E com registro gratuito (Lei 13.465/2017), usucapião especial urbana e função social da propriedade (IPTU progressivo).
- **📮 Posto de Encomendas Internacionais**: Imposto de Importação e Remessa Conforme (Lei 14.902/2024), ICMS na importação, direito de arrependimento e produto falsificado.
- **🧠 CAPS — Saúde Mental**: Reforma Psiquiátrica (Lei 10.216/2001), internação só com laudo e comunicação ao MP, RAPS, psicólogos nas escolas (Lei 13.935/2019) e CVV 188.
- Missões *Cidade preparada* e *Direitos de hoje*, 10 casos novos de cidadãos e modelos 3D próprios (motos na porta, torre de alerta, marcos de lote, caixas e van, jardim de convivência).

### Eleição jogável

A cada 4 anos, em agosto, começa a **campanha eleitoral**: um balão na Prefeitura abre 4 decisões sorteadas entre 11 dilemas (outdoor, compra de votos, uso da máquina pública, inauguração e showmício, Ficha Limpa, brindes, deepfake, impulsionamento, doação de empresa, pesquisa sem registro, distribuição de bens no ano eleitoral). Escolhas legais rendem votos; as irregulares geram multa, e compra de votos ou uso da máquina levam à cassação do diploma. Em outubro sai a apuração, que soma felicidade, reputação e campanha. Depois de uma reeleição, o jogador coordena a campanha de um(a) sucessor(a), porque a Constituição só permite um mandato seguido.

### Zona rural, indústria, transporte, porto e aeroporto

| Construção | Área do Direito |
|---|---|
| 🌾 Lavoura | Agrário: função social da terra (CF, art. 186), reforma agrária, pequena propriedade impenhorável, agrotóxicos |
| 🐄 Fazenda de gado | Ambiental rural: Reserva Legal, APP, CAR e maus-tratos a animais |
| 🧺 Cooperativa agrícola | Cooperativas (Lei 5.764/1971), agricultura familiar e merenda escolar (PNAE) |
| 📦 Centro logístico | Transporte de cargas: descanso do motorista (CTB, art. 67-C; CLT), ANTT, excesso de peso |
| ⚙️ Indústria pesada | Responsabilidade ambiental objetiva, crime ambiental da empresa, dano ambiental imprescritível |
| 🗑️ Aterro sanitário | Resíduos sólidos: fim dos lixões, rejeitos, catadores (Lei 12.305/2010) |
| 🚕 Ponto de táxi | Mobilidade urbana, táxis e aplicativos (Lei 12.587/2012; ADPF 449) |
| 🅿️ Estacionamento | Responsabilidade por danos e furtos (Súmula 130 do STJ), vagas reservadas |
| ⛽ Posto de combustível | ANP, combustível adulterado, cartel |
| 🚆 Estação de VLT | Transporte como direito social (EC 90/2015), Plano de Mobilidade |
| ⚓ Porto fluvial | Portos e navegação (CF, art. 21, XII; Lei 12.815/2013; Capitania dos Portos); só na margem da água |
| ✈️ Aeroporto | ANAC, zonas de ruído, direitos do passageiro (Resolução ANAC 400/2016); longe das moradias |

**Zoneamento**: lavoura, gado e cooperativa rendem 30% a mais nas Chácaras do Oeste ou na Serra Norte; centro logístico e indústria, no Distrito Industrial; o porto, na Beira-Rio ou no Distrito Industrial. No trânsito aparecem táxis, ônibus, caminhões, ambulância, caminhão de bombeiros, coleta de lixo e trator, conforme o que a cidade tem. Com porto, um navio de carga sobe o rio; com aeroporto, um avião circula sobre a cidade.

### Avenidas, estacionamento e sinalização

As duas avenidas principais fazem **curvas** ao sair da cidade (Serra Norte, Vila Esperança, Chácaras e Distrito Industrial) e seguem como estradas até o horizonte; os carros acompanham as curvas. Jogos salvos ganham o novo traçado se os lotes estiverem livres; se não, as avenidas continuam retas.

A aba **🚸 Sinalização** reúne o que é instalado sobre as ruas:

| Item | Onde pode | O que ensina |
|---|---|---|
| 🚙 Zona Azul | Trecho reto, longe da esquina, fora da ponte; rende tarifa | Estacionamento rotativo (CTB, art. 24, X); esquina, ponte e cruzamento (art. 181, I, XII e XIV) |
| ♿ Vaga para pessoa com deficiência | Como a Zona Azul | 2% das vagas e credencial (Lei 13.146/2015, art. 47); infração gravíssima (CTB, art. 181, XX) |
| 👵 Vaga para idoso | Como a Zona Azul | 5% das vagas (Estatuto da Pessoa Idosa, art. 41) |
| ⛔ Proibido estacionar (R-6a) | Qualquer trecho | Diferença entre parar e estacionar (CTB, Anexo I; art. 181, XVIII) |
| ❌ Proibido parar e estacionar (R-6c) | Qualquer trecho | CTB, art. 181, XIX |
| 🚸 Faixa de pedestres | Trecho reto | Preferência do pedestre (CTB, arts. 70 e 214); os carros param quando alguém atravessa |
| 📸 Radar | Trecho reto | Limites de velocidade (CTB, art. 61) e infração pelo excesso (art. 218); os carros reduzem perto dele |
| 🚦 Semáforo de pedestres | Trecho reto, fora da ponte | Obedecer ao foco de pedestres (CTB, art. 69, III, "a"); quem não terminou a travessia tem preferência (art. 70, parágrafo único); sinal vermelho (art. 208). Os carros param no vermelho e os pedestres atravessam |
| 〰️ Lombada | Ruas locais, trecho reto | Só nos padrões do Contran (CTB, art. 94, parágrafo único; Resolução 600/2016); obra na via depende de permissão (art. 95). Os carros reduzem e sobem a lombada |

### Entrada da cidade e rodoviária

- Nas quatro estradas que chegam à cidade há uma placa **"Bem-vindo(a) a [nome da cidade]"** com o número de habitantes; do lado de dentro, "Obrigado pela visita · volte sempre". O **🏛️ Portal da cidade** troca as placas por pórticos iluminados, com canteiros e bandeiras (aula: símbolos municipais, CF art. 13, §2º; Lei Orgânica, art. 29; criação de municípios, art. 18, §4º).
- A **🚍 Rodoviária** (passa por licitação) recebe ônibus de viagem que chegam pelas estradas, param na plataforma e partem para outras cidades (aula: ANTT, gratuidade de idosos e jovens de baixa renda, passe livre e viagem de criança desacompanhada, ECA art. 83).

### Cultura e esporte

| Construção | O que ensina |
|---|---|
| 🛍️ Shopping center | Preço à vista (Lei 10.962/2004), arrependimento só fora da loja (CDC, art. 49), vício do produto (art. 18), estacionamento (Súmula 130 do STJ), aluguel em shopping (Lei 8.245/1991, art. 54) |
| 🎭 Teatro municipal | Liberdade artística e proibição da censura (CF, arts. 5º, IX, e 220), direitos culturais (art. 215), meia-entrada (Lei 12.933/2013), classificação indicativa (ECA, art. 74) |
| 🏺 Museu da cidade | Patrimônio cultural (CF, art. 216), tombamento (DL 25/1937), Estatuto de Museus, crime contra o patrimônio (Lei 9.605/1998, art. 62) |
| 📚 Biblioteca pública | Direito autoral (Lei 9.610/1998, arts. 29, 41 e 46), bibliotecas escolares (Lei 12.244/2010) |
| 🏟️ Estádio de futebol | Esporte como direito (CF, art. 217), torcedor consumidor, violência e cambismo (Lei Geral do Esporte, Lei 14.597/2023), lugares acessíveis |
| 🏀 Quadra de basquete | Lazer como direito social (CF, arts. 6º e 217, §3º), prioridade de crianças e adolescentes (ECA, arts. 4º e 59) |
| ⚽ Quadra de futsal | Paradesporto (Lei 13.146/2015, arts. 42 e 43), idoso (Estatuto, art. 20), racismo no esporte (Lei 7.716/1989) |
| 🏃 Pista de atletismo | Prioridade ao desporto educacional (CF, art. 217, II), Bolsa Atleta (Lei 10.891/2004), doping |
| 🤸 Academia ao ar livre | Aparelhos de ginástica para todas as idades |

As quadras, o estádio e a pista têm jogadores e corredores em movimento, e o estádio tem torcida e refletores que acendem à noite.

### Motos, bicicletas e patinetes

Motos (com capacete) circulam nas avenidas e ruas; bicicletas e patinetes elétricos andam no bordo da pista (CTB, art. 58), e os carros e ônibus que vêm atrás passam para a faixa da esquerda para ultrapassar com distância (art. 201). Duas construções ensinam as regras: 🛴 **Estação de bikes e patinetes** (Resolução Contran 996/2023, CTB art. 59, Lei 12.587/2012 art. 18, responsabilidade civil) e 🏍️ **Central de motofrete** (capacete, CTB arts. 54, 55 e 244; categoria A; Lei 12.009/2009).

### Demolir e desfazer

- **🧨 Demolir** (botão nos controles do mapa, ou na janela de cada prédio): clique no que quer tirar (prédio, rua, ponte ou itens instalados na rua) e volta para o caixa **metade de tudo o que foi investido** no lote, incluindo ampliações. O lote fica livre para reconstruir. A prefeitura e as avenidas principais não podem ser demolidas, só o que foi instalado nelas.
- **↩️ Desfazer** (ou Ctrl+Z): corrige a última ação do mês. Uma construção desfeita devolve o valor gasto; uma demolição desfeita reconstrói o que estava lá (e devolve o reembolso).

### Pistas, emendas e transporte coletivo acessível

- **Avenidas com duas faixas em cada sentido**: faixa dupla amarela no meio e linha branca tracejada entre as faixas. Ônibus e caminhões andam pela direita; os mais rápidos, pela esquerda (CTB, art. 29, IV). Onde há vagas, a baia de estacionamento funciona como uma terceira faixa, sem tirar espaço de quem circula.
- **Ruas locais de mão dupla**, com faixa amarela tracejada.
- **Emendas**: onde uma rua local chega à avenida, a calçada se abre e a rua ganha placa **PARE** (R-1) e linha de retenção. Os carros param e entram na avenida virando à direita (basta o sentido em que vão entrar estar livre) ou à esquerda (esperam os dois sentidos livres e entram na faixa da esquerda). Para sair por outra rua à esquerda, passam antes para a faixa da esquerda e cedem passagem a quem vem no sentido contrário (CTB, art. 38, II e parágrafo único). Semáforo fica só no cruzamento das avenidas e nos cruzamentos de ruas locais.
- **Ônibus acessíveis**: piso baixo, símbolo de acessibilidade e rampa na porta; param nos pontos e terminais à sua direita e baixam a rampa.

| Item | O que ensina |
|---|---|
| 🚌 Ponto de ônibus acessível (plataforma, piso tátil, abrigo, mapa em braile) | Transporte acessível (Lei 13.146/2015, art. 46; Lei 10.098/2000, art. 16), passe livre (Lei 8.899/1994), gratuidade para idosos |
| 🚍 Faixa exclusiva de ônibus (só em avenida) | Faixas da direita para os lentos (CTB, art. 29, IV), espaço exclusivo (Lei 12.587/2012, art. 23, IV), infração gravíssima (CTB, art. 184, III) |

### Acessibilidade

A aba **♿ Acessibilidade** traz itens que podem ficar no mesmo trecho que a sinalização (por exemplo, rampa junto da faixa de pedestres, ou semáforo sonoro no cruzamento):

| Item | Onde pode | O que ensina |
|---|---|---|
| 🚲 Ciclofaixa | Trecho reto, fora da ponte; não junto de vagas | Bicicleta como veículo (CTB, arts. 58 e 59), 1,5 m na ultrapassagem (art. 201) |
| ♿ Rampa de acessibilidade | Qualquer trecho de rua fora da ponte (o ideal é junto de uma travessia; com faixa de pedestres no trecho, a rampa fica na ponta da faixa; na avenida onde chega uma rua local, fica dos dois lados da boca da rua) | Acessibilidade como direito (Lei 13.146/2015, art. 53; Lei 10.098/2000; Decreto 5.296/2004, art. 15) |
| 🦯 Piso tátil | Trecho reto | Piso direcional e de alerta, rotas acessíveis (Estatuto da Cidade, art. 41, §3º), cão-guia (Lei 11.126/2005) |
| 🔊 Semáforo sonoro | Cruzamento com semáforo | Lei 10.098/2000, art. 9º |

Bicicletas circulam nas ciclofaixas, e há pedestres cadeirantes nas calçadas.

### Ruas, rotatórias e retornos

As ruas locais (🛣️) mudam de forma sozinhas conforme as ruas vizinhas: reta, **curva**, T, cruzamento ou **balão de retorno** na rua sem saída. Carros circulam por elas, fazem as curvas, param no sinal vermelho e dão a volta no balão.

A rua local também pode chegar no lado de fora de uma curva da avenida: a curva vira um cruzamento (asfalto no lote todo, faixas de pedestre, calçada só nos lados fechados, pintura da curva por cima), com placa PARE. Quem sai da rua local escolhe um dos dois lados da avenida e entra na faixa certa: à direita na faixa da direita; atravessando, na da esquerda. Nas curvas, a distância entre os carros é medida no chão (a faixa de dentro da curva é mais curta), para nenhum carro encavalar no da frente.

Ninguém pisca na tela: quando começa ou acaba a hora do rush, anoitece ou a população muda, os veículos que já estão na avenida continuam nela. Os que sobram seguem até o fim da estrada, fora da cidade, e só então somem; os novos chegam pela estrada e crescem aos poucos. Carros das ruas locais e pedestres encolhem ao sair e crescem ao chegar, cada um no seu tempo. No fim da calçada o pedestre dá meia-volta, sem teleporte. O teste `ferramentas/testes/continuidade.js` confere isso quadro a quadro.

A avenida não trava: quem espera para virar à esquerda e não consegue (o outro sentido não abre) desiste em até 4 s e segue em frente; bicicleta e patinete, que andam no bordo direito, só viram à direita; e quem começou a trocar de faixa termina a manobra, em vez de parar entre as duas faixas. O mesmo teste simula 4 minutos de rush numa cidade cheia (`Mapa.simular`) e confere que nenhum veículo fica 30 s parado no mesmo ponto.

Nas curvas, o passo dos carros é medido no chão (quem vai pela faixa de fora não "acelera") e todos reduzem nas curvas fechadas. O carro aponta sempre para a direção da pista, que muda aos poucos ao longo da curva, com uma leve guinada ao trocar de faixa. As manobras entre rua local e avenida são curvas que já terminam alinhadas com a faixa, e a conversão à direita começa um pouco antes da esquina. No PARE, o carro espera com a frente antes da linha de retenção, fora da calçada e da faixa de pedestres da avenida. O teste confere, quadro a quadro, que nenhum veículo sai da rua, dá salto ou gira de repente.

| Dispositivo | Onde pode | O que ensina |
|---|---|---|
| 🔄 Rotatória | Cruzamento de 3 ou 4 ruas (substitui o semáforo) | Preferência de quem já circula na rotatória (CTB, art. 29, III, "b"); seta antes de sair (art. 35) |
| ↩️ Retorno permitido | Trecho reto de rua | Retorno só em local sinalizado e seguro (CTB, art. 39) |
| 🚫 Placa "Proibido retornar" | Qualquer trecho de rua | Placa R-5a |

O jogo recusa o retorno onde o CTB proíbe e explica o motivo: em ponte ou viaduto e em curva (art. 206, II), e em cruzamento, entrando na contramão (art. 206, IV). Na rotatória, os carros contornam a ilha central e esperam quem já está circulando; no retorno, alguns fazem a meia-volta quando a outra faixa está livre.

### Trânsito e ruas duplicadas (`transito.js`)

Cada prédio gera viagens na hora do rush (quem mora e quem trabalha nele). Elas seguem pelas ruas locais, pelo caminho mais curto, até a avenida, e se somam em cada trecho. Por isso o trecho que chega na avenida é o mais carregado.

- **Capacidade:** rua simples 80 viagens; **rua duplicada** 190. Vagas na pista tiram 15% (o carro parado ocupa a faixa); lombada e ponte, 10%.
- **Transporte coletivo e bicicleta** tiram até 35% das viagens de carro: terminal, estação de trem, pontos de ônibus, patinete e ciclofaixa.
- **Congestionamento** custa até −4 de felicidade. Os moradores perto do trecho parado reclamam, e o painel 📋 Necessidades mostra o pior trecho.
- **Duplicar a rua:** clique num trecho de rua local e use ↔️ **Duplicar a rua** (💰 70; demolir devolve metade, desfazer funciona).
  - A rua ganha duas faixas por sentido e canteiro central, e os carros usam as duas faixas.
  - A confirmação ensina a **demanda induzida**: a rua duplicada atrai +12% de carros.
  - Ensina também a prioridade do coletivo e do não motorizado (Lei 12.587/2012, art. 6º, II), o Plano de Mobilidade obrigatório acima de 20 mil habitantes (art. 24, §1º) e o EIV, que analisa a geração de tráfego (Estatuto da Cidade, arts. 36 e 37, V).
- **Visão 🚗 Trânsito:** pinta cada trecho de verde, amarelo, laranja ou vermelho. A rua duplicada ganha contorno azul.
- **Ponte duplicada:** a ponte local também pode ser duplicada (💰 160, mais que a rua): ganha duas faixas por sentido e mureta no meio. A confirmação explica que é obra na margem do rio, Área de Preservação Permanente (Lei 12.651/2012, art. 3º, VIII, "b", e art. 8º). As avenidas principais já têm duas faixas em cada sentido.
- **Ponte em cruzamento ou curva:** quando pontes locais se cruzam, formam T ou fazem curva sobre a água, a junção vira uma plataforma em pilares, com asfalto contínuo e parapeito só nos lados sem saída. Os trechos retos seguem a direção da rua que chega neles.
- **Mapa maior e região (regiao.js):** o mapa cresceu de 32×24 para 40×30 lotes. As áreas novas ficam a leste e ao sul: Polo Logístico, Novo Horizonte, Várzea do Sul e Distrito de Santa Luzia. Cada uma só pode ser comprada quando a cidade chega ao porte pedido. Jogos salvos no mapa antigo abrem com os lotes no mesmo lugar.
- **Municípios vizinhos:** Serra Alta (norte, rio acima), Porto Novo (leste), Ribeirão do Sul (sul, rio abaixo) e Campo Belo (oeste) aparecem além da linha tracejada da divisa, com placa na saída de cada avenida.
- **Parcerias regionais:** no painel 🗺️ Região a cidade pode assinar consórcio de saúde e de resíduos (Lei 11.107/2005), comitê de bacia (Lei 9.433/1997), linha intermunicipal de ônibus (CF, arts. 25 e 241), termo de colaboração com OSC (Lei 13.019/2014) e região metropolitana (CF, art. 25, §3º; Lei 13.089/2015). Cada uma tem requisitos, custos e efeitos, e para assinar o jogador responde uma pergunta sobre a lei.
- **Disputas com os vizinhos:** esgoto sem tratamento faz Ribeirão do Sul reclamar (Lei 9.605/1998, art. 54). A guerra fiscal do ISS abaixo de 2% é barrada (LC 116/2003, art. 8º-A). Pedir terras do vizinho mostra por que a divisa não muda sem lei estadual e plebiscito (CF, art. 18, §4º).
- **Portes da cidade (crescimento.js):** Povoado → Vila → Cidade pequena (120) → média (250) → grande (500) → Metrópole regional (900 habitantes no jogo). Cada porte tem metas: escola, posto e água; esgoto e escola para 80% e Plano Diretor; hospital ou UPA, saúde para 85%, Plano de Mobilidade e contas aprovadas; universidade, reciclagem com aterro e parceria regional. Sem as metas do próximo porte, a população para no limite dele. O porte aparece no cabeçalho, e as metas no painel Gestão.
- **Requisitos das obras:** prédio de aluguel e condomínio pedem água (e esgoto); edifício pede água, esgoto, ônibus e cidade média; hospital pede dois postos ou UPA; shopping pede 150 habitantes e ônibus; indústria pede água e energia; universidade pede escola técnica e biblioteca; e assim por diante. O cartão do prédio mostra o que falta.
- **Prédios novos:** UPA 24h, escola técnica, universidade, CREAS, cemitério, subestação, central de reciclagem, agroindústria, armazém de grãos, feira do produtor, parque tecnológico, conjunto habitacional e edifício residencial, cada um com modelo 3D, aula e prova de licença.
- **Zoneamento (zoneamento.js):** cada bairro fica numa zona (ZC, ZR, ZM, ZI, Macrozona Rural e ZEIS), que aparece na visão 🗺️ Zoneamento. Antes do Plano Diretor dá para construir fora da zona (com aviso), mas fábrica, galpão, porto, curral, aterro e esgoto perto de casas geram reclamação e tiram felicidade (Estatuto da Cidade, art. 2º, VI, "b"). Com o Plano Diretor aprovado, o zoneamento vira lei e o uso fora da zona é proibido; o que já existia continua como uso desconforme. Saneamento tem distância mínima sempre: aterro a 3 lotes de casas e da água, esgoto com 1 lote livre das casas, captação de água a 3 lotes do esgoto e do aterro. Na zona rural não há prédio de apartamentos (Lei 6.766/1979, art. 3º), e o chão fica com cor de pasto e roça.
- **Comércio de rua (comercio.js e negocios.js):** aba 🛍️ Comércio com padaria, farmácia, açougue, pet shop, salão, lavanderia, lanchonete, sorveteria, restaurante, bar, camelódromo, food truck, banca de jornal, loja de roupas, loja de eletrônicos e oficina, cada um com modelo 3D, aula e prova. As lojas crescem sozinhas até o nível 3 com o movimento (moradias a até 3 quadras, rua na frente, calçadão ao lado e felicidade). O bar só cabe nas zonas central e mista e incomoda as casas vizinhas (lei do sossego); a oficina fica na zona mista ou industrial.
- **Praças:** aba ⛲ Praças com praça do coreto, praça com parquinho, praça de alimentação e calçadão. Todas as praças (inclusive a simples) evoluem com o uso dos moradores (canteiros e postes no nível 2, árvores e pergolado no 3) e se desgastam sem zeladoria: largadas, mostram lixo e mato, rendem 30% da felicidade e geram reclamação. Dá para fazer a zeladoria avulsa ou contratar para todas. As lojas encostadas no calçadão vendem 25% mais.
- **Pedidos dos moradores:** moradores com nome pedem um comércio ou praça a até 4 quadras de casa, com prazo de 6 meses. O pedido aparece no balão da casa e no painel de necessidades; atendido, rende dinheiro, XP e confiança, e sai no jornal.
- **Empresários e eventos surpresa:** de vez em quando surge um balão ❗ com uma empresa que quer abrir loja (e pede algo em troca) ou um evento (show na praça, placa da inauguração, greve dos ônibus, visita do governador, fiscalização sanitária, aniversário da cidade). A decisão dentro da lei traz a loja construída pela empresa, dinheiro ou festa; a decisão fora da lei derruba a confiança.
- **Pedestres nas pontes:** moradores andam nas calçadas das pontes locais (simples, duplicadas e cruzamentos sobre a água). No cruzamento atravessam pela faixa pintada, esperam os carros passarem antes de pôr o pé nela, e o carro para para quem já está atravessando (CTB, art. 70). A ponte reta que chega a um cruzamento tem linha de retenção antes da faixa, na metade de quem chega. À noite metade vai para casa.
- **Na animação:** os carros andam mais devagar nos trechos congestionados, e as ruas com mais viagens ganham mais carros.
- **Distância entre veículos:**
  - nas avenidas, o passo nunca passa do espaço livre à frente;
  - a troca de faixa só acontece com espaço ao lado;
  - o carro novo surge num lugar vago;
  - quem entra vindo de uma rua local reserva o lugar onde vai chegar;
  - nas ruas locais, quem está mais adiante no trajeto passa primeiro nos cruzamentos e no balão.

Teste: `ferramentas/testes/transito.js`.

### Economia e caixa

- **Receitas**: IPTU (moradias), ISS (comércio e serviços) e repasses — FPM (20 + 0,5 por morador), SUS (metade da manutenção de saúde) e Fundeb (metade da manutenção de escolas e creches).
- **Comércio depende de clientes**: lojas, mercados e shoppings faturam conforme a população (60 + 2,5 clientes por morador). Cidade só de lojas fatura ~30%.
- **Curva de Laffer**: aumentar imposto acima do padrão arrecada mais até certo ponto; alíquotas altas demais arrecadam menos (sonegação e fuga de empresas).
- **Serviços com penalidade gradual**: a felicidade cai na proporção de moradores sem atendimento, em vez de cair de uma vez ao passar de 30 ou 60 moradores.
- **Operação de crédito**: no Orçamento, a cidade pode pedir empréstimo (até 3 meses de receita, 12 parcelas, juros de 12%) — LRF, art. 32.
- **Saldo negativo**: juros de mora de 2% ao mês; após 3 meses no vermelho o Tribunal de Contas emite parecer contrário (reputação −6).
- **Começo mais leve**: a cidade começa com 💰 1.000, e os primeiros serviços de cada área custam menos — escola 170, biblioteca 160, posto de saúde 180, delegacia 210, Defensoria 210, praça 110, estação de água 210, esgoto 220 e usina 250. Os prédios maiores (hospital, fórum, teatro…) mantêm o preço.
- **Arrecadação ao longo do dia**: a cada hora do relógio da cidade (~28 s de dia, ~11 s à noite; o dia todo dura ~8 min) entra no caixa metade do saldo previsto para o mês — no mínimo 💰 120 enquanto as contas estão no azul —, além do balanço mensal. Um dia (≈ 8 min) rende cerca de doze meses de saldo, e uma casa (💰 120) sai na hora seguinte do relógio (uns 10 a 30 segundos) mesmo com o caixa zerado. Quando falta dinheiro, o aviso diz quanto falta e em quantos segundos dá para construir, e o prédio continua escolhido para clicar de novo. Se as despesas superam a receita, nada entra. O valor aparece no painel Construir (☀️ +X/h) e no Orçamento.
- **Painel de saldo**: o Orçamento mostra cada receita, a manutenção, a parcela do empréstimo e a previsão do próximo mês.

### Necessidades da cidade

A cidade analisa as necessidades pelo **lugar** de cada construção, não só pela contagem:

- **Acesso por rua**: toda construção (menos enfeites e dispositivos de via) precisa estar a até 2 lotes, andando por terra, de uma rua ligada às avenidas — de frente para a rua ou logo atrás. O rio só se cruza por ponte. Longe disso a construção é bloqueada; um prédio que já esteja isolado (por exemplo, de um jogo salvo antigo) não tem moradores nem renda, não abre vagas, não presta serviço e não recebe água, esgoto e energia, mas a manutenção continua. O morador pede uma 🛣️ rua e o painel mostra o item "🚧 Acesso por rua" (Lei 6.766/1979, art. 2º, §5º, e art. 4º, IV).
- **Alcance e capacidade dos serviços**: escola, posto de saúde e parque atendem as moradias a até 5 quadras **andando por terra** (segurança, 6), contornando o rio pela ponte; +1 quadra por nível; cada unidade atende ~60 pessoas (mais nos níveis maiores). Água, esgoto e energia chegam pela rede a toda a cidade (~150/140 pessoas por unidade) e a justiça atende a comarca inteira; nesses o limite é só a capacidade. Quem mora mais perto é atendido primeiro; quem fica longe, ou perto de um prédio lotado, fica sem atendimento.
- **População real**: a necessidade conta os moradores de fato (as moradias ocupadas, que dependem da felicidade), não a capacidade máxima das casas.
- **Trabalho**: comércio, empresas, campo e serviços públicos abrem vagas; cerca de 4 em cada 10 moradores trabalham. Desemprego acima de 10% reduz a felicidade (CF, arts. 6º e 170, VIII); vagas sobrando demais fazem empresas, indústria e campo produzirem até 25% menos — construa moradias perto do trabalho (CF, art. 182).
- **Painel 📋 Necessidades** (botão na barra do mapa, link na dica e nas visões): barra de cobertura de cada serviço, quantos moram longe e quantos estão perto de prédio lotado, a lei de cada um, "Ver no mapa" (liga a visão e leva a câmera à casa mais carente) e "Construir"; também trabalho, clientes do comércio, ônibus e moradias ocupadas.
- **Visões de cobertura** usam a mesma conta: verde atendido, laranja perto mas sem vaga, vermelho moradia sem atendimento, cinza fora do alcance. Nas de rede (água, esgoto, energia e justiça), que chegam à cidade toda, só as moradias, os prédios que atendem (azul) e os prédios sem rua (cinza) são pintados; os terrenos vazios ficam sem cor.
- Os balões "falta escola/saúde…" saem das moradias que estão de fato sem aquele atendimento; há balões de quem procura emprego e de empresa que não acha trabalhador.

### Gestão legal da cidade (`gestao.js`)

Botão **🏛️ Gestão** na barra do topo: índice de gestão legal (0–100), contas e mínimos constitucionais, planos obrigatórios, servidores, concessões, patrimônio e conquistas.

- **APP na margem do rio** (Código Florestal, art. 4º): lote vizinho da água só aceita rua, ponte, porto, saneamento, parque, árvore e a nova **🌿 mata ciliar**. Prédios antigos na margem ficam (área consolidada), mas **alagam** nos temporais: o estrago cai com 🦺 Defesa Civil e mata ciliar (Lei 12.608/2012). Visão **🌿 Margens (APP)** no menu de visões.
- **Licenciamento ambiental**: aterro, porto, aeroporto, indústria, estação de trem e estação de esgoto pedem LP → LI → LO (Res. CONAMA 237/1997; EIA/RIMA, CF art. 225). Construir sem licença é crime (Lei 9.605/1998, art. 60): embargo e multa.
- **Resíduos sólidos**: cada morador gera lixo; ecoponto recicla, aterro recebe o resto, o que sobra vai para lixão (proibido, Lei 12.305/2010) e tira felicidade. Aparece no painel de Necessidades e nos balões.
- **Desapropriação**: moradias e empresas de meses anteriores são de particulares; demolir custa a indenização prévia e justa (CF, art. 5º, XXIV; DL 3.365/1941). Obra do mês ainda se desfaz devolvendo metade.
- **Imóvel ocioso**: às vezes um dono abandona o imóvel (sem moradores nem renda). Com Plano Diretor, a prefeitura notifica, cobra **IPTU progressivo** e pode desapropriar com títulos (CF, art. 182, §4º; Estatuto da Cidade, arts. 5º a 8º). Confiscar sem indenizar dá prejuízo na Justiça.
- **Tombamento**: templo, teatro, museu, estação, biblioteca, prédios públicos ampliados… tombados não podem ser demolidos nem ampliados e atraem 50% mais turistas (DL 25/1937).
- **Planos obrigatórios**: Plano Diretor e Plano de Mobilidade a partir de 250 moradores (o "20 mil habitantes" do jogo), cidade turística ou área de risco. Elaboração com audiências (2 meses) e votação na Câmara; 6 meses de atraso tiram felicidade.
- **Servidores e concurso**: cada prédio público precisa de 2 servidores por nível; faltando gente, o serviço atende menos (até a metade). Concurso leva 2 meses (CF, art. 37, II); temporários só com concurso em andamento ou emergência (art. 37, IX), senão o Tribunal de Contas aponta.
- **Dilemas de gestão** no balão da Prefeitura: LAI (Lei 12.527/2011), nepotismo (SV 13), propina e improbidade (Lei 8.429/1992), fracionamento de compras (Lei 14.133/2021), creche (STF Tema 548, com ordem judicial se errar), Procon, Fundeb, doação de terreno, LGPD, servidor estável, tarifa da concessionária. Erros entram na revisão espaçada.
- **Concessões**: transporte coletivo e saneamento podem ser concedidos por licitação (outorga e metade da manutenção); metas fiscalizadas em janeiro, encampação ou caducidade (Lei 8.987/1995; Marco do Saneamento).
- **Tribunal de Contas anual** (janeiro): caixa, 25% em educação (CF, art. 212), 15% em saúde (LC 141/2012) e contratações sem concurso.
- **Cenários-desafio** na tela inicial: cidade endividada, bairro alagado e cidade sem saneamento, com meta e prazo.
- **Conquistas** (17) e o indicador **⚖️ Gestão legal** no painel da cidade, que entra no índice geral, no código de entrega e no ranking da turma.

### Vida urbana (festas, moradores, jornal, turismo e bairros)

Código em `vida-urbana.js` (regras e textos) e na seção "Vida urbana" de `cena3d.js` (o que aparece no 3D).

- **Festas na cidade**: o Carnaval (fevereiro) traz bandeirolas na avenida e um bloco pulando com estandarte e confete; a Festa Junina (junho) monta um arraial num lote livre, com fogueira acesa, mastro de São João, bandeirinhas, barracas e quadrilha dançando em roda à noite; no Natal (dezembro) há árvore enfeitada com presentes e varais de luzinhas que piscam; no Ano Novo (janeiro) há fogos de artifício à noite. Aos domingos (a cada 7 amanheceres) monta a **feira livre**, com barracas de frutas. Cada festa traz uma lei no Diário (13º salário, fogos com estampido — STF, ADPF 567 —, competência municipal para feiras).
- **Balões dos moradores**: sobre as casas aparecem balões com o que falta (🏫 🏥 🚓 🌳 ⚖️ 💧 🚽 ⚡ 🚌), reclamações de imposto ou dívida e elogios (😊 🌳 📸). Clicar abre a fala do morador, a lei por trás dela e um botão para construir a solução (ou tirar a licença, ou abrir o Orçamento).
- **Jornal da cidade**: ao virar o mês sai uma edição (botão 📰, com aviso) com a obra inaugurada, as festas, leis sancionadas ou vetadas, reclamações, turistas, população e contas, além de números do mês e um "Você sabia?" de Direito Municipal.
- **Turismo**: museus, teatro, estádio, centro cultural, shopping, parques, Portal, rodoviária e aeroporto atraem visitantes; festas e segurança aumentam o movimento. Os turistas pagam ISS de hotéis, bares e passeios (LC 116/2003), que entra na receita. Na rua aparecem turistas de chapéu, mochila e câmera, e um ônibus de excursão quando o movimento é grande.
- **Mais vida nas ruas**: crianças de mochila indo e voltando da escola nos horários de aula, gari de colete varrendo de manhã, caminhão de lixo só à noite, fila do posto de saúde que cresce quando falta atendimento, cachorros passeando com os donos em praças e parques e, no som ambiente, grilos à noite, batucada no Carnaval, forró na Festa Junina e estouro dos fogos.
- **Bairros com identidade**: Beira-Rio tem casas coloridas, varal e coqueiros; Serra Norte, casas de madeira com chaminé e araucária; Chácaras, cerca de madeira e pomar; Distrito Industrial, vila operária de tijolo; Jardim Sul, canteiros floridos; Vila Esperança, blocos aparentes e telha de fibrocimento, que viram reboco colorido quando a cidade constrói o Núcleo de Regularização Fundiária (Reurb). Um bairro com 4 moradias, escola, saúde, segurança e lazer fica **completo**: ganha selo ⭐ na aba Bairros, XP, felicidade e uma placa com o nome na entrada.

## Mais jeitos de jogar

- **Ampliar prédios** (nível 1 a 3): cada nível soma 50% aos efeitos e deixa o prédio mais alto.
- **Projetos de lei**: com a Câmara Municipal construída, chegam projetos para sancionar ou vetar (horário do comércio, fila no banco, aplicativos de transporte, IPTU Verde, Lei do Silêncio...). Lei inconstitucional sancionada acaba derrubada no STF.
- **Voz da cidade**: os moradores comentam o que falta, o que melhorou e postam um "Você sabia?" com um ponto de lei.
- **Barcos no rio e pássaros** cruzando o céu.
- **📊 Orçamento e impostos**: ajuste o IPTU (0,5% a 3%) e o ISS (2% a 5%, como na LC 116/2003). Imposto alto arrecada mais e irrita a população. A mudança precisa de lei da Câmara; aumento só vale no ano seguinte e após 90 dias (anterioridade), redução vale no mês seguinte.
- **👥 Moradores com nome e história**: clique numa pessoa andando na cidade (ou no número de habitantes) para ver a ficha — idade, profissão, onde mora, humor, o que pede à prefeitura e um direito ligado à fase da vida. Quem traz um caso entra no cadastro com o histórico do atendimento, e os moradores assinam os posts da Voz da cidade.
- **🎓 Modo professor**: aproveitamento por área do Direito (provas de licença, casos e projetos de lei), áreas para revisar, nome do aluno e turma, relatório para copiar e planilha CSV.
- **💾 Salvar e carregar**: baixe a cidade em arquivo `.json` ou copie um código de texto, e carregue em outro aparelho.

## Visual

O estilo mistura **maquete realista** (texturas PBR, sombras, reflexos) com **miniatura estilizada**: desfoque de "tilt-shift" nas bordas, cores mais vivas e vinheta, como se a cidade fosse uma maquete fotografada de perto.

- **Arredores**: a cidade não flutua no céu. Em volta do mapa há campo com morros, plantações, matas, os rios seguindo o curso e as avenidas virando estradas, até sumirem na névoa do horizonte.
- **Tela cheia**: o mapa ocupa a tela toda e a interface flutua por cima em painéis de vidro, com ícones próprios em SVG. No celular, o menu de construção vira uma gaveta que sobe de baixo.
- **📱 Celular do prefeito**: a Voz da cidade e o Diário Oficial ficam numa gaveta lateral, com um contador de mensagens não lidas.
- **Cartões de construção com miniatura 3D** de cada prédio, geradas na hora.
- **Prédios mais ricos**: casas em três estilos (telhado de duas águas com chaminé, telhado de quatro águas, moderna com laje e caixa-d'água). No nível 2 ganham garagem e no nível 3 piscina e cerca. Há letreiros nas fachadas, aparelhos de ar-condicionado, toldos de cores variadas e vapor saindo da estação de esgoto.
- **Árvores, pessoas e carros** com formas arredondadas: copas em tufos, pinheiros em camadas, pessoas com chapéu ou bolsa e carros com rodas, faróis e lanternas. As viaturas da polícia têm faixa e sirene.
- **Vida na cidade**: cada prédio novo passa por um canteiro de obras (tapume, andaime e guindaste girando). No outono caem folhas, na chuva as ruas ficam molhadas e refletem as luzes, e a câmera voa até o prédio do caso ou até a primeira construção de cada tipo.
- **Placas inteligentes**: a placa aparece só no prédio sob o mouse, e o prédio ganha um contorno amarelo. O botão 🏷️ alterna para mostrar todas as placas.
- **Visões de cobertura** (botão de camadas): água, esgoto, energia, educação, saúde, segurança, lazer e justiça. O mapa pinta de verde as moradias atendidas, de laranja as que estão perto de um prédio lotado, de vermelho as que estão sem atendimento e de cinza o que fica fora do alcance (ver *Necessidades da cidade*).

## Texturas

No mapa, ✨ liga os **gráficos realistas**: sombras de contato nos cantos (SSAO) e brilho das luzes à noite (bloom), com tons de cinema; em aparelho lento eles se desligam sozinhos. As fachadas têm desgaste (sujeira junto ao chão e escorridos sob as janelas).

As texturas são geradas por computador (`python3 ferramentas/gerar_texturas.py`), em 1024 px, emendam sem costura e têm mapa de relevo. Para usar **fotos reais** (por exemplo, do Poly Haven ou ambientCG, ambos CC0), substitua os arquivos em `texturas/` mantendo os nomes (`<nome>_cor.jpg` e `<nome>_relevo.jpg`, normal map no padrão OpenGL) e rode `python3 ferramentas/gerar_texturas.py --so-empacotar`.

## Clima e eventos

Cada mês pode ser chuvoso (mais no verão, menos no inverno), com chuva visível na cidade. Eventos trazem uma dica de lei no Diário Oficial: Carnaval (fevereiro), Festa Junina (junho), eleições municipais (outubro, a cada 4 anos — reeleição se a aprovação for boa), temporais (os Bombeiros reduzem os estragos) e auditorias do Tribunal de Contas. No mapa, 🎥 liga o modo passeio (a câmera desce para a calçada e acompanha um morador ou um carro; Esc ou ✖ volta) e 📸 salva uma foto da cidade.

## Como adicionar conteúdo

Todo o conteúdo jurídico está em `dados.js`:

- **Perguntas de licença** → `PREDIOS.<prédio>.licenca`: `{ p, ops, c, exp }` (`c` = índice da alternativa correta).
- **Bairros** → `BAIRROS`: `{ id, nome, icone, preco, r0, r1, c0, c1, lei: { titulo, pontos, base } }`.
- **Projetos de lei** → `PROJETOS_LEI`: `{ id, titulo, autor, texto, constitucional, efeito, exp, base }`.
- **Eventos** → `EVENTOS` (`dados.js`), sorteados em `sortearClimaEEventos` (`jogo.js`).
- **Casos mensais** → `CASOS`: `{ predio, titulo, quem, texto, ops, c, exp, base }`.
- **Novo prédio** → nova chave em `PREDIOS` com `custo`, `nivel` (título mínimo), `efeito`, `aula` e `licenca`, mais um modelo em `MODELOS` (`cena3d.js`) e em `PREDIOS_ISO` (`isometrico.js`).

O progresso fica salvo no navegador (localStorage).

> Conteúdo educativo e simplificado — não substitui orientação jurídica profissional.

## Visual da cidade (3D)

- **Rios:** margens de areia e seixos, espuma animada na beira, pedras e juncos; água em tom mais natural.
- **Cachoeira:** ao norte, onde o rio entra na cidade — morro com poço no alto, queda d'água animada, paredão de pedras, espuma e névoa.
- **Lagoas:** contorno orgânico, praia, taboas, vitórias-régias com flores e patos.
- **Ruas:** meio-fio com volume, bocas de lobo, tampas de bueiro, trilhas de pneu, manchas de óleo, rachaduras e remendos.
- **Iluminação:** postes com braço e luminária LED a cada dois lotes nas avenidas (alternando as calçadas) e também nas ruas locais retas; postes coloniais nas praças; à noite, halo em volta das lâmpadas, poças de luz no chão e quatro luzes reais que acompanham a câmera (acendem e apagam devagar, sem piscar) e iluminam fachadas, pessoas e carros perto dos postes.
- **Semáforos:** braço sobre a faixa, placa de contraste, palas e brilho da luz acesa.
- **Carros:** para-choques, placas, lanternas que acendem e luz dos faróis no asfalto à noite.
- **Pessoas e árvores:** sapatos, saias, penteados variados; copas mais cheias com galhos, pinheiros em quatro camadas e palmeiras.
- **Pessoas (2ª rodada):** pescoço, ombros, cintura, mãos, nariz, orelhas e olhos; calça, bermuda, saia ou vestido; manga curta ou longa; chapéu, bolsa, mochila; idosos de cabelo grisalho. Cada pessoa tem 5 peças (antes eram ~12).
- **Carros:** três modelos (sedã, hatch e SUV) com caixas de roda, cabine de vidro, teto e colunas pintados, rodas, grade, placas e retrovisores; ônibus de viagem com frente arredondada e pintura da empresa.
- **Árvores:** copas irregulares com sombra interna, galhos e raiz; ipê largo, palmeira e araucária; as matas de fora usam as mesmas copas.
- **Grama e campo:** manchas mais verdes e mais secas; margens molhadas no rio e pedra no morro da cachoeira.
- **Pontes:** nas avenidas, ponte em arco de aço com pendurais e pilares; nas ruas, ponte de tijolos em arco com balaústres e lampiões.
- **Porto:** cais virado para a água, contêineres empilhados, portêiner que move a carga, navio atracado e torre de luz.
- **Rodoviária:** terminal com abóbada, marquise, plataforma coberta, vagas inclinadas com três ônibus e relógio.
- **Aeroporto:** pista com balizas que acendem à noite, terminal envidraçado, ponte de embarque, avião de linha, torre de controle e biruta.

### Casas, lojas e prédios
- **Fachada para a rua:** casas, lojas, prédios e serviços viram a frente para a rua vizinha, de preferência a avenida. Sem rua ao lado, as casas continuam viradas para lados diferentes.
- **Casas:** quintal gramado, caminho até a porta, mureta com portão e caixa de correio, arbustos, rodapé e floreiras nas janelas. São três estilos:
  - colonial de duas águas, com beiral largo, chaminé e alpendre com colunas;
  - quatro águas, com varanda de madeira e pergolado;
  - moderna, de laje, com ripado de madeira, brise e placa solar.
- **Sobrado e casa com piscina:** o sobrado (nível 2) ganha sacada com gradil e garagem com portão basculante. No nível 3 a casa ganha piscina com deque, guarda-sol e espreguiçadeiras.
- **Portas:** todas as portas da cidade têm batente, almofadas, maçaneta e degrau.
- **Lojas (mercado):** vitrines com caixilho, mercadorias e luz interna que acende à noite, porta dupla de vidro, platibanda com o letreiro, toldo listrado com babado e caixotes de frutas na calçada. No nível 2 a loja ganha uma sobreloja com sacada.
- **Prédios de aluguel e condomínio:** térreo de vidro com marquise, sacadas com guarda-corpo de vidro, faixas entre os andares, pilares de canto e coroamento com casa de máquinas, caixa d'água e antena. Ao subir de nível, o prédio ganha andares em vez de esticar. O condomínio tem muro com gradil, guarita, jardim e piscina.

### Prédios de serviço (acabamento automático)
Escola, posto de saúde, hospital, banco, fórum, câmara, delegacias, CRAS, CAPS, teatro, museu, indústrias e os demais prédios com fachada recebem um acabamento automático (`acabamento()` em `cena3d.js`). Ele lê os volumes do modelo e acrescenta:
- rodapé, pilastras de canto, faixas entre os andares e cornija;
- peitoris 3D sob cada janela ou, na pele de vidro, montantes;
- laje com platibanda na cor do prédio, manta cinza, junta e ralos;
- ar-condicionado, casa de máquinas e caixa d'água no telhado;
- no lote, canteiros, banco, lixeira, bicicletário e arbustos.

Cada peça só entra onde não esbarra em nada que o modelo já tem. O caminhão do quartel dos Bombeiros passou a ser o mesmo modelo de caminhão de bombeiros das ruas.

### Modo passeio
O botão 🎥 coloca a câmera na altura da rua, atrás de um morador que anda pela calçada da avenida. Arrastar gira o olhar e a roda (ou o pinça) aproxima. Quando o jogador solta, a câmera volta sozinha para trás de quem está sendo seguido. A barra do passeio troca de pessoa (👤), passa a seguir um carro no trânsito (🚗), liga a volta aérea antiga, com a câmera girando devagar sobre a cidade (🎥), ou sai (✖ ou Esc). Ao sair, a câmera volta exatamente para onde estava. Construir algo ou recentralizar também encerra o passeio. Na rua, o efeito maquete e as marcas dos bairros à venda ficam desligados. À noite, a pessoa seguida continua na rua. Teste: `ferramentas/testes/passeio.js`.
