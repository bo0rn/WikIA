// ! Busca o ID da input da barra de pesquisa no index.html
const searchInput = document.getElementById('searchInput');
const searchContainer = searchInput.closest('.input-container');
const searchToggle = searchContainer.querySelector('.input-icon');
const mobileSearch = window.matchMedia('(max-width: 768px)');

function setMobileSearchOpen(open, focusInput = false) {
    const isMobile = mobileSearch.matches;
    searchContainer.classList.toggle('expanded', isMobile && open);
    searchToggle.setAttribute('aria-expanded', String(!isMobile || open));
    searchToggle.setAttribute(
        'aria-label',
        isMobile ? (open ? 'Fechar pesquisa' : 'Abrir pesquisa') : 'Pesquisar'
    );

    if (focusInput) searchInput.focus();
}

setMobileSearchOpen(false);

searchToggle.addEventListener('click', () => {
    if (!mobileSearch.matches) {
        searchInput.focus();
        return;
    }

    const open = !searchContainer.classList.contains('expanded');
    setMobileSearchOpen(open, open);
});

document.addEventListener('click', event => {
    if (mobileSearch.matches && !searchContainer.contains(event.target)) {
        setMobileSearchOpen(false);
    }
});

document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && searchContainer.classList.contains('expanded')) {
        setMobileSearchOpen(false);
        searchToggle.focus();
    }
});

mobileSearch.addEventListener('change', () => setMobileSearchOpen(false));

// * Função para normalizar o texto, removendo acentos e convertendo para minúsculas
const normalizar = texto =>
    texto
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .toLowerCase();

// ! Adiciona um evento para capturar o valor digitado e tranformar ele em letras minusculas
searchInput.addEventListener('input', function() {
    const pesquisa = normalizar(searchInput.value.trim());
    const titulo = document.getElementById("cat-title");
    const grade = document.getElementById("cat-grid");

    // * Se a barra de pesquisa estiver vazia, redireciona para a página inicial ou exibe a página inicial
    if (pesquisa === "") {
        if (window.location.hash) {
            window.location.hash = "#/";
        } else {
            window.WikIAMotion?.showPage(document.getElementById("p-home"));
        }
        return;
    }

    // * Função para realizar busca completa sobre titulo, resumo, categoria e conteúdo da notícia
    const resultados = NEWS.filter(noticia => {
        const textoDaNoticia = `
            ${noticia.t}
            ${noticia.r}
            ${noticia.cat}
            ${noticia.conteudoHtml}
        `;

        // * Filtra as notícias com base na pesquisa, puxando apenas as que correspondem ao valor digitado na barra de pesquisa
        return normalizar(textoDaNoticia).includes(pesquisa);
    });

    // * Seleciona a div "cat-grid", onde os resultados da pesquisa serão exibidos
    grade.innerHTML = resultados.length
        ? resultados.map(noticia => card(noticia)).join("")
        : "<p>Nenhuma notícia encontrada.</p>";

    if (window.WikIAMotion) {
        window.WikIAMotion.showPage(document.getElementById("p-cat"));
    } else {
        document.querySelectorAll(".page").forEach(page => {
            page.classList.remove("active");
        });

        document.getElementById("p-cat").classList.add("active");
    }

    // * Atualiza o título da categoria para exibir os resultados da pesquisa
    titulo.textContent = `Resultados para: ${searchInput.value}`;
});