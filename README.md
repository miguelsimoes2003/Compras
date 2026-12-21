# Compras

Lista de compras para telemóvel que soma o que já está no carrinho. HTML, CSS e JavaScript simples, sem build nem servidor. Os dados ficam no telemóvel (localStorage).

## Publicar uma versão nova

1. Altera os ficheiros.
2. Em `sw.js`, muda `VERSION` (por exemplo, `1.0.0` para `1.0.1`). Sem isto, os telemóveis ficam na versão antiga.
3. Se criaste ficheiros novos, junta-os à lista `FILES` no mesmo ficheiro.
4. Faz commit para `main`.

Quem tiver a app aberta com rede vê o aviso "Há uma versão nova da app".

## Experimentar no computador

`python3 -m http.server` nesta pasta e abrir http://localhost:8000.

Letra: Barlow, licença SIL OFL (`fonts/OFL.txt`).
