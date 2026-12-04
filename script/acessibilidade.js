// ! Configura os controles de acessibilidade usados nos artigos e no guia.
// * O painel ajusta o tamanho do texto e o tema; as escolhas ficam salvas
//   no navegador para permanecerem ativas ao alternar entre essas páginas.
(() => {
  const raiz = document.documentElement;
  const menu = document.querySelector(".accessibility-menu");
  const botaoMenu = document.querySelector(".accessibility-menu-toggle");
  const controles = document.querySelector(".accessibility-panel");
  if (!menu || !botaoMenu || !controles) return;

  const seletorTema = controles.querySelector("select");
  const escalaMinima = 0.8;
  const escalaMaxima = 1.5;
  const temas = ["padrao", "claro", "alto-contraste"];
  let escalaFonte = 1;
  let tema = "padrao";

  // * Mostra ou oculta o painel e atualiza o rótulo e aria-expanded do botão,
  //   para que a mudança também seja anunciada por tecnologias assistivas.
  function definirMenuAberto(aberto) {
    controles.hidden = !aberto;
    botaoMenu.setAttribute("aria-expanded", String(aberto));
    botaoMenu.setAttribute(
      "aria-label",
      aberto ? "Fechar controles de acessibilidade" : "Abrir controles de acessibilidade"
    );
  }

  botaoMenu.addEventListener("click", () => {
    definirMenuAberto(controles.hidden);
  });

  // * Clique fora fecha o painel; Escape também fecha e devolve o foco ao botão.
  document.addEventListener("click", evento => {
    if (!menu.contains(evento.target)) definirMenuAberto(false);
  });
  document.addEventListener("keydown", evento => {
    if (evento.key === "Escape" && !controles.hidden) {
      definirMenuAberto(false);
      botaoMenu.focus();
    }
  });

  // * Recupera as preferências entre visitas e ignora valores fora dos limites
  //   ou temas que não sejam oferecidos pelo seletor da página.
  try {
    const escalaSalva = Number(localStorage.getItem("wikia-font-scale"));
    const temaSalvo = localStorage.getItem("wikia-theme");

    if (Number.isFinite(escalaSalva) && escalaSalva >= escalaMinima && escalaSalva <= escalaMaxima) {
      escalaFonte = escalaSalva;
    }
    if (temas.includes(temaSalvo)) {
      tema = temaSalvo;
    }
  } catch (erro) {
    console.warn("Não foi possível ler as preferências de acessibilidade salvas.", erro);
  }

  // * Define o tema no elemento raiz, aplica a escala tipográfica e sincroniza
  //   o seletor com a preferência que será mostrada na interface.
  function aplicarPreferencias() {
    raiz.dataset.theme = tema;
    raiz.style.fontSize = `${escalaFonte * 100}%`;
    seletorTema.value = tema;
  }

  // * Salva escala e tema no localStorage para preservar as escolhas ao trocar
  //   de página; falhas de armazenamento são avisadas no console.
  function salvarPreferencias() {
    try {
      localStorage.setItem("wikia-font-scale", String(escalaFonte));
      localStorage.setItem("wikia-theme", tema);
    } catch (erro) {
      console.warn("Não foi possível salvar as preferências de acessibilidade.", erro);
    }
  }

  // * Usa delegação para tratar os dois botões de fonte; cada clique altera
  //   a escala em 10%, limitada ao intervalo de 80% a 150%.
  controles.addEventListener("click", evento => {
    const botao = evento.target.closest("[data-font-adjust]");
    if (!botao) return;

    const ajuste = Number(botao.dataset.fontAdjust) * 0.1;
    escalaFonte = Math.min(escalaMaxima, Math.max(escalaMinima, escalaFonte + ajuste));
    escalaFonte = Number(escalaFonte.toFixed(2));
    aplicarPreferencias();
    salvarPreferencias();
  });

  // * Aceita somente temas disponíveis e aplica e salva a escolha imediatamente.
  seletorTema.addEventListener("change", () => {
    if (!temas.includes(seletorTema.value)) return;
    tema = seletorTema.value;
    aplicarPreferencias();
    salvarPreferencias();
  });

  aplicarPreferencias();
})();
