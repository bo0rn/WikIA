// ! Controles de fonte e tema disponíveis no portal e no guia de conceitos.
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

  // * Abre e fecha o painel mantendo o estado acessível do botão sincronizado.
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
  document.addEventListener("click", evento => {
    if (!menu.contains(evento.target)) definirMenuAberto(false);
  });
  document.addEventListener("keydown", evento => {
    if (evento.key === "Escape" && !controles.hidden) {
      definirMenuAberto(false);
      botaoMenu.focus();
    }
  });

  // * Recupera as preferências salvas, validando os valores antes de aplicá-los.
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

  // * Aplica as escolhas ao documento e atualiza os controles visíveis.
  function aplicarPreferencias() {
    raiz.dataset.theme = tema;
    raiz.style.fontSize = `${escalaFonte * 100}%`;
    seletorTema.value = tema;
  }

  // * Persiste as escolhas para mantê-las ao navegar entre as duas páginas compatíveis.
  function salvarPreferencias() {
    try {
      localStorage.setItem("wikia-font-scale", String(escalaFonte));
      localStorage.setItem("wikia-theme", tema);
    } catch (erro) {
      console.warn("Não foi possível salvar as preferências de acessibilidade.", erro);
    }
  }

  controles.addEventListener("click", evento => {
    const botao = evento.target.closest("[data-font-adjust]");
    if (!botao) return;

    const ajuste = Number(botao.dataset.fontAdjust) * 0.1;
    escalaFonte = Math.min(escalaMaxima, Math.max(escalaMinima, escalaFonte + ajuste));
    escalaFonte = Number(escalaFonte.toFixed(2));
    aplicarPreferencias();
    salvarPreferencias();
  });

  seletorTema.addEventListener("change", () => {
    if (!temas.includes(seletorTema.value)) return;
    tema = seletorTema.value;
    aplicarPreferencias();
    salvarPreferencias();
  });

  aplicarPreferencias();
})();
