# Compras

Lista de compras para telemóvel que soma o que já está no carrinho e mostra quanto falta para um valor objetivo. Um toque marca o produto e junta-o ao total.

**Abrir a app:** https://miguelsimoes2003.github.io/Compras/

<img src="docs/screenshot.png" width="300" alt="Ecrã de uma lista, com o total no topo e os produtos por baixo">

## O que faz

- Várias listas, cada uma com o seu valor objetivo
- Produtos à unidade ou a peso, com o preço opcional até chegar à loja
- Nomes completados às primeiras letras, com mais de mil produtos de supermercado e os que a pessoa já comprou
- Sugestão do último preço de cada produto
- Partilha de listas por link e cópia de segurança em JSON
- Ajuda com imagens, no botão **?**
- Em português, com um botão **PT/EN** para mudar para inglês
- Funciona sem rede e instala-se no ecrã principal

Não há registo nem servidor: os dados ficam no telemóvel de cada pessoa (localStorage).

## Instalar

- **Android (Chrome):** abrir o link, ⋮ → Adicionar ao ecrã principal → Instalar
- **iPhone (Safari):** abrir o link, Partilhar → Adicionar ao ecrã principal

## Ficheiros

```
index.html             estrutura da página
css/style.css          aspeto
js/i18n.js             textos em português e inglês
js/products.js         produtos sugeridos ao escrever, em cada língua
js/app.js              lógica, dados e cálculos (em cêntimos inteiros)
sw.js                  funcionamento sem rede e número da versão
manifest.webmanifest   dados de instalação
icons/                 ícones da app
help/pt/, help/en/     imagens do guia, em cada língua
fonts/                 letra Barlow (licença SIL OFL em OFL.txt)
docs/                  imagem deste README
```

`index.html`, `sw.js` e `manifest.webmanifest` têm de ficar na raiz.

## Publicar uma versão nova

1. Alterar os ficheiros.
2. Em `sw.js`, mudar `VERSION` (por exemplo, `1.3.0` para `1.3.1`). Sem isto, os telemóveis ficam na versão antiga.
3. Se houver ficheiros novos, juntá-los a `FILES` ou `EXTRA`, em `sw.js`.
4. Fazer commit para `main`. O GitHub Pages publica sozinho.

Quem abrir a app com rede vê o aviso "Há uma versão nova da app".

## Textos e línguas

O código está em inglês. Os textos da app estão todos em `js/i18n.js`, um bloco por língua, e os produtos sugeridos em `js/products.js`. Para juntar outra língua, copiar o bloco `en` dos dois ficheiros, traduzi-lo, criar `help/<língua>/` com as imagens, juntar as alturas a `HELP_HEIGHTS` em `js/app.js` e a língua à lista `EXTRA` em `sw.js`.

## Experimentar no computador

Correr `python3 -m http.server` nesta pasta e abrir http://localhost:8000.
