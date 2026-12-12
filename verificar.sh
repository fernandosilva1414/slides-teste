#!/usr/bin/env bash
mkdir -p /data/data/com.termux/files/home/slides-teste/shots

echo "Iniciando a captura de screenshots com Firefox Headless..."

for i in {1..9}; do
    echo "Capturando slide $i de 9..."
    firefox --headless --screenshot "/data/data/com.termux/files/home/slides-teste/shots/slide-$i.png" --window-size 390,844 "file:///data/data/com.termux/files/home/slides-teste/index.html#$i" >/dev/null 2>&1
    sleep 2
done

echo "Concluído! Todos os screenshots foram salvos em ~/slides-teste/shots/"
