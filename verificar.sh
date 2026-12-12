#!/usr/bin/env bash
DIR="$HOME/slides-teste"
mkdir -p "$DIR/shots"
rm -f "$DIR/shots/*.png"

sucesso=0

for i in {1..9}; do
    firefox --headless --no-remote --profile "$(mktemp -d)" --window-size=390,844 --screenshot "$DIR/shots/slide-$i.png" "file://$DIR/index.html?shot=1#$i" >/dev/null 2>&1

    if [ -f "$DIR/shots/slide-$i.png" ]; then
        tamanho=$(stat -c%s "$DIR/shots/slide-$i.png" 2>/dev/null || stat -f%z "$DIR/shots/slide-$i.png" 2>/dev/null)
        if [ "$tamanho" -gt 5000 ]; then
            sucesso=$((sucesso + 1))
        else
            echo "FALHOU slide $i"
        fi
    else
        echo "FALHOU slide $i"
    fi
done

echo "Total que deram certo: $sucesso de 9"
