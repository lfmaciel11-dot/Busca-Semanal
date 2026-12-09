#!/usr/bin/env python3
"""Gera ou atualiza a planilha de revisão jurídica.

Uso (na pasta cidade-legal):
    node ferramentas/revisao/extrair.js > dist/textos.json
    python3 ferramentas/revisao/planilha.py dist/textos.json

O que o revisor já preencheu (Status, Correção, Revisado por, Data) é mantido. Cada
texto conserva seu ID pelo lugar onde aparece no jogo ("Onde no jogo"). Se o texto mudou
depois de revisado, o status volta para "A revisar" e a coluna Atenção avisa.
"""
import datetime
import json
import os
import re
import sys

import openpyxl
from openpyxl.styles import Alignment, Font, PatternFill
from openpyxl.worksheet.datavalidation import DataValidation

RAIZ = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
ARQUIVO = os.path.join(RAIZ, 'revisao', 'revisao-juridica.xlsx')
ROXO = '8245FC'
FONTE = 'Arial'
STATUS = ['A revisar', 'Correto', 'Corrigir', 'Desatualizado', 'Simplificar/esclarecer']
ALTA = {'Pergunta da prova', 'Caso de cidadão', 'Audiência no Fórum', 'Ocorrência', 'Projeto de lei',
        'Dilema eleitoral', 'Mudança legal', 'Júri simulado', 'Sessão da Câmara', 'Aula rápida'}
COLUNAS = [('ID', 8), ('Onde no jogo', 34), ('Área do Direito', 26), ('Tipo', 18), ('Texto / afirmação', 80),
           ('Base legal citada', 30), ('Prioridade', 11), ('Atenção', 40), ('Status', 16),
           ('Correção sugerida', 40), ('Revisado por', 18), ('Data', 12)]
EDITAVEIS = (9, 10, 11, 12)  # colunas preenchidas pelo revisor

# Trechos que pedem atenção redobrada: leis recentes, regras infralegais e teses que mudam.
ATENCAO = [
    (r'ISS|LC 116|IBS|CBS', 'Reforma Tributária (EC 132/2023 e LC 214/2025): o ISS será substituído gradualmente pelo IBS até 2033. Avaliar nota de transição.'),
    (r'14\.026|2033|saneamento', 'Novo Marco do Saneamento: conferir metas e prazos atualizados.'),
    (r'Contran', 'Resolução do Contran: conferir vigência e número atual.'),
    (r'13\.812|ECA, art\. 83', 'ECA, art. 83 (viagem de menores): conferir redação após a Lei 13.812/2019.'),
    (r'12\.244|14\.837', 'Bibliotecas escolares: conferir a lei que atualizou os prazos da Lei 12.244/2010.'),
    (r'14\.597|Lei Geral do Esporte', 'Lei Geral do Esporte (2023): citada sem artigo; conferir dispositivos (cambismo, violência, torcedor-consumidor, doping).'),
    (r'14\.785', 'Nova Lei de Agrotóxicos (2023): conferir dispositivos sobre receituário e embalagens.'),
    (r'Tema 999|Tema 210|ADPF 449|Tema 967|Tema 1\.?291|Tema 1\.?101', 'Tese de tribunal superior: conferir a tese fixada.'),
    (r'ANAC 400|Resolução ANAC', 'Resolução ANAC 400/2016: conferir se houve atualização dos prazos de assistência.'),
    (r'Tema 548', 'STF, Tema 548 (creche): conferir a tese fixada.'),
    (r'14\.601|Bolsa Família', 'Bolsa Família (Lei 14.601/2023): conferir compromissos e regras atuais.'),
    (r'146-A|14\.811', 'Crime de intimidação sistemática (Lei 14.811/2024): conferir penas do caput e do parágrafo único.'),
    (r'MED\b|Devolução do Pix', 'Mecanismo Especial de Devolução do Pix: regra do Banco Central, sujeita a atualização (prazos e alcance).'),
    (r'15\.211|ECA Digital', 'ECA Digital (Lei 15.211/2025): lei recente; conferir número, vigência e regulamentação.'),
    (r'14\.532', 'Injúria racial equiparada ao racismo (Lei 14.532/2023): conferir redação.'),
    (r'Ficha Limpa|LC 64|LC 135', 'Ficha Limpa: conferir alterações recentes na LC 64/1990 sobre contagem dos prazos de inelegibilidade.'),
    (r'23\.610|deepfake', 'Resolução TSE 23.610/2019: alterada a cada eleição; conferir artigos sobre desinformação e IA.'),
    (r'14\.994|121-A|feminicídio', 'Feminicídio como crime autônomo (Lei 14.994/2024): conferir pena e redação.'),
    (r'8\.666', 'Lei 8.666/1993 foi revogada pela Lei 14.133/2021.'),
    (r'Remessa Conforme|15\.?000|taxa das blusinhas|14\.902', 'Compras internacionais: alíquotas e regras do Remessa Conforme mudam com frequência; conferir valores atuais.'),
    (r'14\.297|entregador|motorista de aplicativo|PLP 12', 'Trabalho por aplicativo: tema em disputa (STF e projeto de lei); conferir estado atual.'),
    (r'13\.465|Reurb', 'Regularização fundiária (Lei 13.465/2017): conferir regulamentação e alterações.'),
    (r'14\.750|12\.608|Defesa Civil', 'Proteção e Defesa Civil: conferir alterações recentes da Lei 12.608/2012 (Lei 14.750/2023).'),
    (r'10\.216|14\.819|saúde mental', 'Saúde mental: conferir política nacional e alterações recentes.'),
]


def atencao(item):
    alvo = f"{item['texto']} {item['base']}"
    msgs = []
    for padrao, msg in ATENCAO:
        if re.search(padrao, alvo, re.I) and msg not in msgs:
            msgs.append(msg)
    return '; '.join(msgs)


def ler_existente():
    if not os.path.exists(ARQUIVO):
        return {}, 0
    ws = openpyxl.load_workbook(ARQUIVO)['Revisão']
    antigos, maior = {}, 0
    for r in range(2, ws.max_row + 1):
        id_ = ws.cell(r, 1).value
        if not id_:
            continue
        maior = max(maior, int(id_[1:]))
        antigos[ws.cell(r, 2).value] = {'id': id_, 'texto': ws.cell(r, 5).value,
                                         'rev': [ws.cell(r, c).value for c in EDITAVEIS]}
    return antigos, maior


def montar(itens):
    antigos, maior = ler_existente()
    linhas, mudou, novos = [], 0, 0
    for it in itens:
        velho = antigos.get(it['onde'])
        aviso = atencao(it)
        if velho:
            id_, rev = velho['id'], velho['rev']
            if velho['texto'] != it['texto'] and rev[0] not in (None, 'A revisar'):
                rev = ['A revisar', rev[1], rev[2], rev[3]]
                aviso = ('Texto mudou desde a última revisão. ' + aviso).strip()
                mudou += 1
        else:
            maior += 1
            novos += 1
            id_, rev = f'R{maior:03d}', ['A revisar', None, None, None]
        prioridade = 'Alta' if it['tipo'] in ALTA else 'Média'
        linhas.append([id_, it['onde'], it['area'], it['tipo'], it['texto'], it['base'] or None,
                       prioridade, aviso or None] + rev)
    removidos = len(set(antigos) - {i['onde'] for i in itens})
    return linhas, novos, mudou, removidos


def escrever(linhas):
    wb = openpyxl.Workbook()
    hoje = datetime.date.today().strftime('%d/%m/%Y')
    tipos = list(dict.fromkeys(l[3] for l in linhas))
    titulo = Font(name=FONTE, bold=True, size=14, color=ROXO)
    normal = Font(name=FONTE, size=10)
    negrito = Font(name=FONTE, size=10, bold=True)

    leia = wb.active
    leia.title = 'Leia-me'
    leia.column_dimensions['A'].width = 120
    textos = [
        ('Revisão jurídica do jogo Cidade Legal (Educa Direito)', titulo),
        (f'Conteúdo extraído do jogo em {hoje}: {len(linhas)} afirmações (aulas, perguntas, casos, audiências, '
         'ocorrências, bairros, projetos de lei, eventos, eleição, minijogos, glossário e mudanças legais).', normal),
        (None, normal), ('Como revisar', negrito),
        ('1. Na aba "Revisão", leia o texto e a base legal citada.', normal),
        ('2. Preencha apenas as colunas com fundo amarelo: Status, Correção sugerida, Revisado por e Data.', normal),
        ('3. Status: "Correto", "Corrigir" (há erro), "Desatualizado" (a lei mudou) ou "Simplificar/esclarecer". '
         'Deixe "A revisar" enquanto não olhar.', normal),
        ('4. Comece pelas linhas com Prioridade "Alta" (definem a resposta certa do jogo) e pelas marcadas na coluna "Atenção".', normal),
        ('5. A aba "Resumo" atualiza sozinha o andamento da revisão.', normal),
        (None, normal), ('Exemplo de preenchimento', negrito),
        ('Status: Corrigir · Correção sugerida: "O prazo é de 30 dias, não 15 (CDC, art. 18, §1º)" · '
         'Revisado por: Dra. Ana Lima · Data: 05/11/2026', normal),
        (None, normal),
        ('Depois da revisão, rode "python3 ferramentas/revisao/importar.py" (ou envie a planilha ao Claude) '
         'para listar as correções e atualizar a data do conteúdo no jogo.', normal),
        ('Conteúdo educativo e simplificado: não substitui orientação jurídica profissional.', normal),
    ]
    for i, (t, f) in enumerate(textos, 1):
        c = leia.cell(i, 1, t)
        c.font = f
        c.alignment = Alignment(wrap_text=True)

    ws = wb.create_sheet('Revisão')
    cab_fill = PatternFill('solid', fgColor='FF' + ROXO)
    amarelo = PatternFill('solid', fgColor='FFFFF6CC')
    for c, (nome, larg) in enumerate(COLUNAS, 1):
        cel = ws.cell(1, c, nome)
        cel.font = Font(name=FONTE, bold=True, color='FFFFFF')
        cel.fill = cab_fill
        cel.alignment = Alignment(vertical='center', wrap_text=True)
        ws.column_dimensions[cel.column_letter].width = larg
    for r, linha in enumerate(linhas, 2):
        for c, v in enumerate(linha, 1):
            cel = ws.cell(r, c, v)
            cel.font = normal
            cel.alignment = Alignment(vertical='top', wrap_text=c in (2, 3, 5, 6, 8, 10))
            if c in EDITAVEIS:
                cel.fill = amarelo
    ult = len(linhas) + 1
    ws.freeze_panes = 'E2'
    ws.auto_filter.ref = f'A1:L{ult}'
    dv = DataValidation(type='list', formula1='"' + ','.join(STATUS) + '"', allow_blank=False)
    ws.add_data_validation(dv)
    dv.add(f'I2:I{ult}')

    rs = wb.create_sheet('Resumo')
    rs.column_dimensions['A'].width = 44
    for col in 'BCDEFGH':
        rs.column_dimensions[col].width = 16
    rs.cell(1, 1, 'Andamento da revisão').font = titulo
    for c, v in enumerate(['Tipo'] + STATUS + ['Total', '% revisado'], 1):
        cel = rs.cell(3, c, v)
        cel.font = Font(name=FONTE, bold=True, color='FFFFFF')
        cel.fill = cab_fill
    D, I = f'Revisão!$D$2:$D${ult}', f'Revisão!$I$2:$I${ult}'
    for k, tipo in enumerate(tipos):
        r = 4 + k
        rs.cell(r, 1, tipo)
        for j in range(len(STATUS)):
            col = 'BCDEF'[j]
            rs.cell(r, 2 + j, f'=COUNTIFS({D},$A{r},{I},{col}$3)')
        rs.cell(r, 7, f'=COUNTIF({D},$A{r})')
        rs.cell(r, 8, f'=IF(G{r}=0,0,1-B{r}/G{r})').number_format = '0%'
    tot = 4 + len(tipos)
    rs.cell(tot, 1, 'Total').font = negrito
    for j, col in enumerate('BCDEFG'):
        rs.cell(tot, 2 + j, f'=SUM({col}4:{col}{tot - 1})').font = negrito
    rs.cell(tot, 8, f'=IF(G{tot}=0,0,1-B{tot}/G{tot})').number_format = '0%'
    rs.cell(tot + 2, 1, 'Itens com prioridade Alta ainda a revisar')
    rs.cell(tot + 2, 2, f'=COUNTIFS(Revisão!$G$2:$G${ult},"Alta",{I},"A revisar")')
    rs.cell(tot + 3, 1, 'Itens marcados em "Atenção" ainda a revisar')
    rs.cell(tot + 3, 2, f'=COUNTIFS(Revisão!$H$2:$H${ult},"?*",{I},"A revisar")')
    for row in rs.iter_rows(min_row=4, max_row=tot + 3):
        for cel in row:
            if cel.font.name != FONTE:
                cel.font = normal
    wb.save(ARQUIVO)


def main():
    origem = sys.argv[1] if len(sys.argv) > 1 else os.path.join(RAIZ, 'dist', 'textos.json')
    with open(origem, encoding='utf-8') as f:
        itens = json.load(f)
    linhas, novos, mudou, removidos = montar(itens)
    escrever(linhas)
    print(f'{len(linhas)} textos · {novos} novos · {mudou} mudaram depois de revisados · {removidos} saíram do jogo')


if __name__ == '__main__':
    main()
