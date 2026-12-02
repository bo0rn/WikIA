// ! 1. CONFIGURAÇÕES E DADOS DAS NOTÍCIAS

// * Monta o endereço da imagem externa usada nos cards e artigos.
const img = id =>
  `https://images.unsplash.com/${id}?auto=format&fit=crop&w=1200&q=70`;

// * Guarda as notícias carregadas para uso nas páginas e na busca.
let NEWS = [];

// * Categorias que aparecem no menu e nos filtros do portal.
const CATS = [
  "Tecnologia",
  "Educação",
  "Regulamentação",
  "Outros",
];

// * Atalho para selecionar elementos do HTML pelo seletor CSS.
const $ = seletor => document.querySelector(seletor);

// ! Busca, valida e normaliza um arquivo JSON de notícia.
async function carregarNoticia(numero) {
  // * Cancela uma requisição que demore mais de 10 segundos.
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 10000);

  try {
    // * Resolve o caminho a partir do endereço da página, respeitando a pasta de publicação.
    const url = new URL(`noticias/noticia-${numero}.json`, document.baseURI);
    const resposta = await fetch(url, { signal: controller.signal });
    if (!resposta.ok) {
      throw new Error(`HTTP ${resposta.status}`);
    }

    // * Confere os campos essenciais antes de preparar os dados para renderização.
    const dados = await resposta.json();
    if (
      !dados ||
      typeof dados.cat !== "string" ||
      typeof dados.t !== "string" ||
      typeof dados.r !== "string"
    ) {
      throw new Error("Formato de notícia inválido");
    }

    // * Ignora parágrafos inválidos para que um campo malformado não interrompa a notícia.
    const paragrafos = Array.isArray(dados.paragrafos)
      ? dados.paragrafos.filter(paragrafo => typeof paragrafo === "string")
      : [];
    const subtitulos = dados.subt
      ? (Array.isArray(dados.subt) ? dados.subt : [dados.subt])
          .flatMap(subtitulo => {
            if (!subtitulo || typeof subtitulo.t !== "string") return [];

            const titulo = subtitulo.t.trim();
            const textos = Array.isArray(subtitulo.paragrafos)
              ? subtitulo.paragrafos.filter(paragrafo => typeof paragrafo === "string")
              : [];

            if (!titulo || textos.length === 0) return [];
            return [{ t: titulo, paragrafos: textos }];
          })
      : [];
    const fontesRecebidas = Array.isArray(dados.fontes) ? dados.fontes : [];
    let fontesInvalidas = 0;
    const fontes = fontesRecebidas.flatMap(fonte => {
      if (!fonte || typeof fonte.titulo !== "string" || typeof fonte.url !== "string") {
        fontesInvalidas++;
        return [];
      }

      const titulo = fonte.titulo.trim();
      const endereco = fonte.url.trim();
      if (!titulo && !endereco) return [];
      if (!titulo || !endereco) {
        fontesInvalidas++;
        return [];
      }

      try {
        const url = new URL(endereco);
        if (url.protocol === "https:" || url.protocol === "http:") {
          return [{ titulo, url: url.href }];
        }
      } catch {
        fontesInvalidas++;
        return [];
      }

      fontesInvalidas++;
      return [];
    });

    if (fontesInvalidas > 0) {
      console.warn(`Algumas fontes da notícia ${numero} foram ignoradas por estarem inválidas.`);
    }

    let imagem = dados.img;
    if (typeof imagem === "string" && imagem.trim()) {
      imagem = imagem.trim();
      if (!/^https?:\/\//i.test(imagem) && !imagem.startsWith("/")) {
        imagem = new URL(imagem, url).href;
      }
    } else {
      imagem = img(dados.imgId);
    }

    // * Padroniza os nomes dos campos usados pelos componentes do site.
    return {
      id: dados.id || numero,
      cat: dados.cat,
      t: dados.t,
      r: dados.r,
      img: imagem,
      d: dados.d,
      h: dados.h,
      conteudoHtml:
        paragrafos.map(paragrafo => `<p>${paragrafo}</p>`).join("") +
        subtitulos.map(subtitulo =>
          `<h2>${subtitulo.t}</h2>` +
          subtitulo.paragrafos.map(paragrafo => `<p>${paragrafo}</p>`).join("")
        ).join(""),
      fontes
    };
  } finally {
    // * Libera o temporizador mesmo se a requisição ou a leitura do JSON falhar.
    clearTimeout(timeout);
  }
}

// ! Carrega as notícias em paralelo e inicializa o portal com os resultados disponíveis.
async function carregarNoticias() {
  const totalNoticias = 40; // * Ajuste conforme o número de arquivos JSON disponíveis.
  const cats = $("#cats");
  // * Informa ao usuário que os dados da página inicial ainda estão sendo buscados.
  if (cats) cats.innerHTML = '<p role="status">Carregando notícias…</p>';

  // * allSettled permite aproveitar notícias válidas mesmo quando algumas requisições falham.
  const resultados = await Promise.allSettled(
    Array.from({ length: totalNoticias }, (_, indice) => carregarNoticia(indice + 1))
  );

  NEWS = resultados.flatMap((resultado, indice) => {
    if (resultado.status === "fulfilled") return [resultado.value];

    // * Registra qual arquivo falhou sem impedir o carregamento dos demais.
    console.error(`Erro ao carregar a notícia ${indice + 1}:`, resultado.reason);
    return [];
  });

  // * Renderiza a página depois que todas as requisições forem concluídas ou expirarem.
  inicializarSite();

  // * Diferencia uma falha total de uma falha parcial no conteúdo da home.
  if (cats && NEWS.length === 0) {
    cats.innerHTML = '<p role="alert">Não foi possível carregar as notícias. Verifique sua conexão e tente recarregar a página.</p>';
  } else if (cats && NEWS.length < totalNoticias) {
    cats.insertAdjacentHTML(
      "afterbegin",
      '<p role="status">Algumas notícias não puderam ser carregadas. As demais estão disponíveis.</p>'
    );
  }
}

// ! 2. CRIAÇÃO DOS CARDS DE NOTÍCIAS

// * Gera o link e o conteúdo visual de um card a partir de uma notícia.
const card = n => `
  <a class="card" href="#/noticia/${n.id}">
    <img src="${n.img}" alt="${n.t}" loading="lazy">
    <div class="body">
      <span class="tag ${n.cat === "Ética" ? "blue" : ""}">${n.cat}</span>
      <h3>${n.t}</h3>
      <p>${n.r}</p>
      <span class="meta">${n.d} · ${n.h}</span>
    </div>
  </a>
`;

// ! 3. PÁGINA INICIAL

// * Renderiza os três primeiros cards de cada categoria na página inicial.
function renderHome() {
  if (NEWS.length === 0) return;

  const cats = $("#cats");
  if (cats) {
    cats.innerHTML = CATS.map(c => `
      <div class="section-title">
        <h2>${c}</h2>
        <a href="#/categoria/${encodeURIComponent(c)}">Ver tudo →</a>
      </div>
      <div class="grid">
        ${NEWS.filter(n => n.cat === c).slice(0, 3).map(card).join("")}
      </div>
    `).join("");
  }
}

// ! 4. PÁGINA DE CATEGORIAS

// * Atualiza o título, os filtros e os cards da categoria escolhida.
function renderCat(c) {
  const titulo = $("#cat-title");
  const filtros = $("#filters");
  const grade = $("#cat-grid");

  if (titulo) titulo.textContent = c === "Todas" ? "Todas as notícias" : c;

  if (filtros) {
    filtros.innerHTML = ["Todas", ...CATS].map(x => `
      <a class="chip ${x === c ? "active" : ""}" href="#/categoria/${encodeURIComponent(x)}">${x}</a>
    `).join("");
  }

  if (grade) {
    grade.innerHTML = NEWS.length === 0
      ? '<p role="alert">Não foi possível carregar as notícias. Verifique sua conexão e tente recarregar a página.</p>'
      : NEWS
          .filter(n => c === "Todas" || n.cat === c)
          .map(card)
          .join("");
  }
}

// ! 5. PÁGINA DE LEITURA DA NOTÍCIA

// * Localiza a notícia pelo ID e preenche a página do artigo.
function renderArt(id) {
  const n = NEWS.find(item => String(item.id) === String(id));
  const artigo = $("#art");
  if (!artigo) return;

  if (!n) {
    artigo.innerHTML = NEWS.length === 0
      ? "<h2>Não foi possível carregar as notícias. Verifique sua conexão e tente recarregar a página.</h2>"
      : "<h2>Notícia não encontrada.</h2>";
    return;
  }

  document.title = `${n.t} — WikIA`;
  artigo.innerHTML = `
    <div class="article-layout">
    <img class="article-image" src="${n.img}" alt="${n.t}">
    <div class="article-content">
      <span class="tag">${n.cat}</span>
      <h1>${n.t}</h1>
      <p class="meta">Por Redação WikIA · ${n.d}, ${n.h}</p>
      <p class="article-summary"><strong>${n.r}</strong></p>
      <div class="article-text">
        ${n.conteudoHtml}
      </div>
    </div>
  </div>
  <section class="article-sources" aria-labelledby="article-sources-title">
    <h2 id="article-sources-title">Fontes e referências</h2>
    <div id="article-sources-list"></div>
  </section>
  `;

  const listaFontes = $("#article-sources-list");
  if (!listaFontes) return;

  if (n.fontes.length === 0) {
    const aviso = document.createElement("p");
    aviso.textContent = "Nenhuma fonte cadastrada para esta matéria.";
    listaFontes.appendChild(aviso);
    return;
  }

  // * Cria os links como elementos DOM para que títulos de fontes não sejam interpretados como HTML.
  const lista = document.createElement("ul");
  n.fontes.forEach(fonte => {
    const item = document.createElement("li");
    const link = document.createElement("a");
    link.href = fonte.url;
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    link.textContent = fonte.titulo;
    item.appendChild(link);
    lista.appendChild(item);
  });
  listaFontes.appendChild(lista);
}

// ! 6. NAVEGAÇÃO ENTRE AS PÁGINAS

// * Interpreta a rota no hash, atualiza o menu e exibe a seção correspondente.
function route() {
  // * Decodifica categorias com acentos e separa os trechos da rota.
  const caminho = decodeURIComponent(location.hash.replace(/^#\/?/, ""));
  const p = caminho.split("/");

  // * Marca como ativa a categoria atual ou o link de início.
  document.querySelectorAll("nav a").forEach(link => {
    const rota = link.dataset.r || "";
    const categoriaAtual = p[0] === "categoria" ? p[1] : "";
    link.classList.toggle("active",
      (rota === categoriaAtual && p[0] === "categoria") ||
      (rota === "" && !["categoria", "noticia", "sobre"].includes(p[0]))
    );
  });

  // * Fecha o menu móvel e restaura o título padrão antes de escolher a nova página.
  window.WikIAMotion?.setMobileMenu(false);
  document.title = "WikIA — Notícias sobre Inteligência Artificial";

  // * Seleciona o conteúdo de acordo com o tipo de rota.
  let page;
  if (p[0] === "categoria") {
    renderCat(p[1] || "Todas");
    page = $("#p-cat");
  } else if (p[0] === "noticia") {
    renderArt(p[1]);
    page = $("#p-art");
  } else if (p[0] === "sobre") {
    page = $("#p-sobre");
  } else {
    page = $("#p-home");
  }

  // * Usa as transições quando disponíveis e mantém uma navegação sem animação como fallback.
  if (window.WikIAMotion) {
    window.WikIAMotion.showPage(page);
  } else {
    document.querySelectorAll(".page").forEach(item => {
      item.classList.toggle("active", item === page);
    });
    window.scrollTo(0, 0);
  }
}

// ! 7. INICIALIZAÇÃO DO SITE

// * Monta a home, registra mudanças no hash e mostra a rota inicial.
function inicializarSite() {
  renderHome();
  window.addEventListener("hashchange", route);
  route();
}

// * Aguarda o carregamento dos dados para renderizar as notícias.
carregarNoticias();

// ! 8. INICIALIZAÇÃO DO VLIBRAS

// * Inicia o widget de Libras somente depois que a página e seus recursos terminarem de carregar.
window.addEventListener("load", function() {
  if (window.VLibras && window.VLibras.Widget) {
    new window.VLibras.Widget("https://vlibras.gov.br/app");
  }
});
