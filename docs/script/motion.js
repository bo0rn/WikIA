/**
 * WikIA - transições com JavaScript nativo (Web Animations API).
 * Sem bibliotecas externas. Respeita "reduzir movimento" do sistema.
 */
(() => {
  'use strict';

  // ! Configura a preferência de movimento e os valores usados nas animações.
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const timing = 'cubic-bezier(0.22, 1, 0.36, 1)';
  // * Identifica a navegação mais recente para ignorar animações antigas.
  let navigationId = 0;
  // * Mantém a animação de saída atual para poder cancelá-la em navegações rápidas.
  let leaving = null;

  // ! Anima a entrada de uma página e dos principais elementos de conteúdo.
  function animateEntry(page) {
    // * Respeita a preferência de movimento reduzido e navegadores sem Web Animations API.
    if (reducedMotion.matches || !page.animate) return;

    page.animate([
      { opacity: 0, transform: 'translateY(14px)' },
      { opacity: 1, transform: 'translateY(0)' }
    ], { duration: 340, easing: timing });

    // * Aplica um atraso progressivo aos elementos para criar uma entrada em sequência.
    const pieces = page.querySelectorAll(
      '.hero-grid, .section-title, .grid > .card, .article, .about'
    );
    pieces.forEach((element, index) => {
      element.animate([
        { opacity: 0, transform: 'translateY(12px)' },
        { opacity: 1, transform: 'translateY(0)' }
      ], {
        duration: 460,
        delay: Math.min(index, 9) * 42,
        easing: timing,
        fill: 'backwards'
      });
    });
  }

  // ! Ativa uma página sem animação de saída.
  function activate(target) {
    document.querySelectorAll('.page').forEach(page => {
      page.classList.toggle('active', page === target);
    });
    window.scrollTo(0, 0);
    animateEntry(target);
  }

  // ! Faz a transição da página atual para o destino solicitado.
  function showPage(target) {
    if (!target) return;
    const requestId = ++navigationId;

    // * Cliques rápidos não deixam animações antigas mudarem a página.
    if (leaving) {
      leaving.cancel();
      leaving = null;
    }

    // * Ativa diretamente quando não há página anterior ou animação disponível.
    const previous = document.querySelector('.page.active');
    if (!previous || previous === target || reducedMotion.matches || !previous.animate) {
      activate(target);
      return;
    }

    leaving = previous.animate([
      { opacity: 1, transform: 'translateY(0)' },
      { opacity: 0, transform: 'translateY(-7px)' }
    ], { duration: 130, easing: 'ease-in', fill: 'forwards' });

    leaving.finished.then(() => {
      // * Só conclui a troca se esta ainda for a navegação mais recente.
      if (requestId !== navigationId) return;
      leaving.cancel();
      leaving = null;
      activate(target);
    }).catch(() => {}); // * Uma animação cancelada rejeita finished; o cancelamento é esperado.
  }

  // ! Mantém os estados visuais e acessíveis do menu para celular sincronizados.
  function setMobileMenu(open) {
    const nav = document.getElementById('nav');
    const button = document.querySelector('.menu-toggle');
    if (!nav || !button) return;
    nav.classList.toggle('open', open);
    button.setAttribute('aria-expanded', String(open));
    button.setAttribute('aria-label', open ? 'Fechar menu' : 'Abrir menu');
  }

  // ! Registra os controles de abrir, fechar e dispensar o menu móvel.
  function initializeMenu() {
    const nav = document.getElementById('nav');
    const button = document.querySelector('.menu-toggle');
    if (!nav || !button) return;
    button.addEventListener('click', () => {
      // * Alterna o menu de acordo com o estado visual atual.
      setMobileMenu(!nav.classList.contains('open'));
    });
    nav.addEventListener('click', event => {
      // * Fecha o menu depois que um link de navegação for selecionado.
      if (event.target.closest('a')) setMobileMenu(false);
    });
    document.addEventListener('keydown', event => {
      // * Escape fecha o menu e devolve o foco ao botão que o abriu.
      if (event.key === 'Escape' && nav.classList.contains('open')) {
        setMobileMenu(false);
        button.focus();
      }
    });
    document.addEventListener('click', event => {
      // * Clique fora do menu também o fecha.
      if (!nav.contains(event.target) && !button.contains(event.target)) {
        setMobileMenu(false);
      }
    });
  }

  // * Expõe as funções usadas pelo script principal e configura o menu ao iniciar.
  window.WikIAMotion = { showPage, setMobileMenu };
  initializeMenu();
})();
