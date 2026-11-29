# WikIA

WikIA é um portal estático, em português, sobre notícias e temas relacionados à inteligência artificial. O projeto é desenvolvido como Trabalho de Conclusão de Curso (TCC) do curso integrado de Desenvolvimento de Sistemas.

## O que o site oferece

- Página inicial com notícias organizadas por categoria.
- Páginas de categoria e leitura individual de matérias, cujos dados são carregados de arquivos JSON.
- Busca de notícias e navegação por hash, sem framework ou servidor de aplicação.
- Página educativa sobre conceitos de inteligência artificial.
- Controles de acessibilidade nas páginas de notícia e de conceitos: ajuste do tamanho da fonte e temas padrão, claro ou escuro de alto contraste.
- Widget VLibras.
- Layout responsivo para celular, tablet e desktop.

As notícias de exemplo são conteúdo demonstrativo. Antes de publicar matérias jornalísticas, substitua os textos genéricos por conteúdo apurado e inclua fontes verificáveis.

## Executar localmente

Como o navegador carrega notícias com `fetch()`, abra o site por HTTP, não diretamente pelo endereço `file://`.

1. Abra a pasta `docs/` no VS Code.
2. Inicie um servidor estático, por exemplo com a extensão Live Server.
3. Acesse o endereço HTTP indicado pelo servidor, normalmente `http://127.0.0.1:5500/`.

Também é possível acessar através do link do Github Pages. [Visite o site oficial do WikIA](https://bo0rn.github.io/WikIA/index.html)


## Estrutura

```text
docs/
  index.html                 Página principal e navegação do portal
  conceitosIA.html           Guia de conceitos de inteligência artificial
  css/style.css              Estilos, temas e regras responsivas
  script/
    script.js                Carregamento das notícias, renderização e rotas
    barraPesquisa.js         Busca de notícias
    motion.js                Menu móvel e transições de página
    acessibilidade.js        Controles de fonte e tema
  noticias/
    noticia-N.json           Dados de cada matéria
    INSTRUCOES.txt           Guia de edição de matérias e referências
```

## Adicionar ou editar uma notícia

Consulte [`docs/noticias/INSTRUCOES.txt`](docs/noticias/INSTRUCOES.txt) antes de editar os arquivos JSON. O guia descreve o formato aceito, como cadastrar fontes e como manter o índice de notícias sincronizado.

## Licença

Projeto de finalidade educacional. Todos os direitos do projeto são reservados.
