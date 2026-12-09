#!/usr/bin/env python3
"""Lê a planilha revisada e lista o que precisa mudar no jogo.

Uso (na pasta cidade-legal):
    python3 ferramentas/revisao/importar.py [planilha.xlsx] [--data "dezembro de 2026"]

- Lista as linhas marcadas "Corrigir", "Desatualizado" ou "Simplificar/esclarecer", com a
  correção sugerida, em dist/correcoes.md (para aplicar no código com calma).
- Mostra o andamento (quantas linhas foram revisadas).
- Com --data, atualiza ATUALIZACAO_CONTEUDO em revisao.js (a data que aparece no fim das aulas).
  Sem --data, usa o mês da revisão mais recente da planilha.
"""
import datetime
import os
import re
import sys

import openpyxl

RAIZ = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto',
         'setembro', 'outubro', 'novembro', 'dezembro']
ACAO = ('Corrigir', 'Desatualizado', 'Simplificar/esclarecer')


def data_de(v):
    if isinstance(v, datetime.datetime):
        return v.date()
    if isinstance(v, datetime.date):
        return v
    m = re.match(r'(\d{1,2})/(\d{1,2})/(\d{4})', str(v or ''))
    return datetime.date(int(m[3]), int(m[2]), int(m[1])) if m else None


def main():
    args = sys.argv[1:]
    nova_data = None
    if '--data' in args:
        i = args.index('--data')
        nova_data = args[i + 1]
        del args[i:i + 2]
    arquivo = args[0] if args else os.path.join(RAIZ, 'revisao', 'revisao-juridica.xlsx')
    ws = openpyxl.load_workbook(arquivo, data_only=True)['Revisão']
    contagem, pendentes, ultima = {}, [], None
    for r in range(2, ws.max_row + 1):
        v = [ws.cell(r, c).value for c in range(1, 13)]
        if not v[0]:
            continue
        st = v[8] or 'A revisar'
        contagem[st] = contagem.get(st, 0) + 1
        d = data_de(v[11])
        if d and st != 'A revisar' and (not ultima or d > ultima):
            ultima = d
        if st in ACAO:
            pendentes.append(v)

    total = sum(contagem.values())
    feitos = total - contagem.get('A revisar', 0)
    print(f'{feitos} de {total} textos revisados ({feitos * 100 // max(total, 1)}%).')
    for st, n in sorted(contagem.items(), key=lambda x: -x[1]):
        print(f'  {st}: {n}')

    os.makedirs(os.path.join(RAIZ, 'dist'), exist_ok=True)
    saida = os.path.join(RAIZ, 'dist', 'correcoes.md')
    with open(saida, 'w', encoding='utf-8') as f:
        f.write(f'# Correções pedidas na revisão jurídica ({len(pendentes)})\n\n')
        for v in sorted(pendentes, key=lambda x: (x[6] != 'Alta', x[0])):
            f.write(f'## {v[0]} · {v[8]} · {v[1]}\n')
            f.write(f'- **Texto atual:** {v[4]}\n')
            if v[5]:
                f.write(f'- **Base citada:** {v[5]}\n')
            f.write(f'- **Correção sugerida:** {v[9] or "(sem sugestão)"}\n')
            f.write(f'- **Revisor:** {v[10] or "?"} · {data_de(v[11]).strftime("%d/%m/%Y") if data_de(v[11]) else ""}\n\n')
    print(f'{len(pendentes)} correções listadas em {os.path.relpath(saida, RAIZ)}')

    if not nova_data and ultima:
        nova_data = f'{MESES[ultima.month - 1]} de {ultima.year}'
    if nova_data:
        js = os.path.join(RAIZ, 'revisao.js')
        with open(js, encoding='utf-8') as f:
            txt = f.read()
        novo, n = re.subn(r"(const ATUALIZACAO_CONTEUDO = ')[^']*(')", lambda m: m[1] + nova_data + m[2], txt)
        if n:
            with open(js, 'w', encoding='utf-8') as f:
                f.write(novo)
            print(f'Data do conteúdo atualizada para "{nova_data}" em revisao.js')


if __name__ == '__main__':
    main()
