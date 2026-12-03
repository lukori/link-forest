#!/bin/zsh
cd "${0:A:h}"
if ! curl -s -o /dev/null http://localhost:8801/api/items; then python3 serve.py 8801 & fi
for i in {1..20}; do curl -s -o /dev/null http://localhost:8801/api/items && break; sleep .2; done
open http://localhost:8801/
wait
