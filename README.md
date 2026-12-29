# MindTree 1.3

Atualização visual e de experiência do editor de mapas hierárquicos.

## Principais alterações

- Remoção do campo de descrição na edição e dos textos de descrição nos blocos.
- Ao criar um bloco, uma janela solicita seu título antes de abrir as propriedades.
- Blocos compactos com título e etiqueta fixa `IDEIA`.
- Nova identidade visual minimalista, com paleta reduzida, tipografia Inter, bordas discretas e ícones SVG.
- Menos cartões e sombras; hierarquia mais clara entre mapa, ferramentas e propriedades.
- Transições discretas, feedback de salvamento, mensagens de ação e estado vazio orientativo.
- Interface adaptada para telas menores.
- Mantidos mapas locais, hierarquia, arrastar para conectar, recolher/expandir, desfazer/refazer, temas, modelos, zoom e exportação JSON/PNG.

## Arquivos

Substitua os arquivos `index.html`, `style.css` e `app.js` pelos arquivos desta versão. O `README.md` pode ser atualizado também.

## Compatibilidade dos mapas

A versão 1.3 continua utilizando a chave local `mindtree_v11`, portanto os mapas existentes no mesmo navegador continuam disponíveis. A propriedade antiga `note` pode permanecer nos dados armazenados, mas não é mais exibida nem editada. Isso evita apagar definitivamente descrições antigas durante a atualização.

## Publicação no GitHub Pages

1. Abra o repositório `MindTree`.
2. Substitua os três arquivos principais na raiz do projeto.
3. Faça commit das alterações na branch publicada pelo GitHub Pages.
4. Aguarde a publicação da atualização do site.
