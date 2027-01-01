# Nodus 1.4

Atualização funcional do editor de mapas mentais, construída sobre a versão 1.3.

## Novidades da versão 1.4

- **Mini mapa interativo:** visão geral do mapa e navegação rápida por clique ou arraste.
- **Atalhos de teclado:** pesquisa, foco, zoom, desfazer/refazer, novo mapa e criação de blocos.
- **Modo foco:** isola um bloco e suas ramificações; `Esc` retorna ao mapa completo.
- **Pesquisa de tópicos:** localiza blocos pelo título ou pelo tipo e leva diretamente ao resultado.
- **Tipos de bloco:** ideia, conceito, pergunta, exemplo, tarefa e referência.
- **Compatibilidade:** blocos antigos recebem o tipo `ideia` automaticamente. A estrutura e as chaves antigas de armazenamento (`mindtree_v11` e `mindtree_theme`) foram preservadas para manter os mapas e preferências já salvos no navegador.

## Atalhos

| Atalho | Ação |
|---|---|
| `Ctrl/⌘ + K` | Pesquisar tópicos |
| `Ctrl/⌘ + Shift + F` | Ativar/desativar modo foco |
| `Ctrl/⌘ + Z` | Desfazer |
| `Ctrl/⌘ + Shift + Z` ou `Ctrl/⌘ + Y` | Refazer |
| `Ctrl/⌘ + N` | Criar mapa |
| `Ctrl/⌘ + +` / `-` | Aproximar / afastar |
| `Tab` | Criar filho do bloco selecionado |
| `Enter` | Criar irmão do bloco selecionado |
| `Delete` | Excluir bloco e descendentes |
| `Espaço` | Recolher/expandir ramificações |
| `F2` | Editar título |
| `Esc` | Sair do modo foco |

## Atualização

Substitua `index.html`, `style.css` e `app.js` pelos arquivos desta versão. Atualize também o `README.md`, se desejar. Não limpe o armazenamento do navegador: a versão 1.4 usa a mesma chave local da 1.3 para preservar os mapas existentes.

## Observação

Os mapas continuam armazenados localmente no dispositivo/navegador. Esta versão não adiciona sincronização em nuvem nem colaboração entre dispositivos.
