#!/usr/bin/env bash
# Roda todos os testes do jogo. Uso (na pasta cidade-legal): bash ferramentas/testes/todos.sh
cd "$(dirname "$0")/../.." || exit 1
python3 ferramentas/empacotar.py --offline > /dev/null || exit 1
falhas=0
for t in ferramentas/testes/*.js; do
  case "$t" in *comum.js) continue ;; esac
  node "$t" || falhas=$((falhas + 1))
done
[ "$falhas" -eq 0 ] && echo "Todos os testes passaram." || { echo "$falhas arquivo(s) de teste falharam."; exit 1; }
