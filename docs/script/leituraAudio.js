// ! Inicializa a leitura em voz alta para notícias e para o guia de conceitos.
// * Usa a Web Speech API do navegador; o mesmo botão funciona nas duas páginas,
//   mas lê o texto da notícia ou o conteúdo principal do guia conforme o caso.
(() => {
  const botao = document.getElementById("article-speech-toggle");
  const status = document.getElementById("article-speech-status");
  const artigo = document.getElementById("art");
  const guia = document.querySelector(".concepts");

  if (!botao || !status || (!artigo && !guia)) return;

  const sintese = window.speechSynthesis;
  const tipoConteudo = artigo ? "notícia" : "guia";

  if (!sintese || typeof window.SpeechSynthesisUtterance !== "function") {
    botao.disabled = true;
    botao.title = "Leitura em voz alta indisponível neste navegador";
    botao.setAttribute("aria-label", botao.title);
    status.textContent = botao.title;
    return;
  }

  // * Mantém a fala ativa e a posição atual para permitir avançar ou interromper.
  let falaAtual = null;
  let leituraAtiva = false;
  let trechos = [];
  let indiceAtual = 0;

  // * Atualiza o estado do botão para leitores de tela e para o controle visual.
  function atualizarEstado(ativo) {
    botao.setAttribute("aria-pressed", String(ativo));
    botao.setAttribute(
      "aria-label",
      ativo ? "Parar leitura em voz alta" : `Ler ${tipoConteudo} em voz alta`
    );
    botao.title = ativo
      ? "Parar leitura em voz alta"
      : `Ler ${tipoConteudo} em voz alta`;
  }

  // * Cancela o trecho atual e limpa o estado antes de informar a interrupção.
  function pararLeitura(mensagem) {
    if (!leituraAtiva) return;
    leituraAtiva = false;
    falaAtual = null;
    sintese.cancel();
    atualizarEstado(false);
    status.textContent = mensagem;
  }

  // * Escolhe o texto da página atual e remove botões de navegação do guia,
  //   evitando que a síntese leia instruções de interface junto com o conteúdo.
  function obterTexto() {
    const origem = artigo
      ? artigo.querySelector(".article-content")
      : guia;
    if (!origem) return "";

    const conteudo = origem.cloneNode(true);
    conteudo.querySelectorAll(".back, .concepts-hero .btn").forEach(elemento => {
      elemento.remove();
    });
    return conteudo.innerText.trim();
  }

  // * Agrupa frases em trechos menores para evitar falhas de síntese em textos
  //   longos; quando uma frase excede o limite, separa-a entre as palavras.
  function dividirTexto(texto) {
    const limite = 320;
    const frases = texto.match(/[^.!?]+[.!?]+|[^.!?]+$/g) || [texto];
    const partes = [];
    let atual = "";

    frases.forEach(frase => {
      const limpa = frase.trim();
      if (!limpa) return;

      if (limpa.length > limite) {
        if (atual) partes.push(atual);
        atual = "";
        limpa.split(/\s+/).forEach(palavra => {
          if (atual && `${atual} ${palavra}`.length > limite) {
            partes.push(atual);
            atual = palavra;
          } else {
            atual = atual ? `${atual} ${palavra}` : palavra;
          }
        });
        return;
      }

      if (atual && `${atual} ${limpa}`.length > limite) {
        partes.push(atual);
        atual = limpa;
      } else {
        atual = atual ? `${atual} ${limpa}` : limpa;
      }
    });

    if (atual) partes.push(atual);
    return partes;
  }

  // * Fala um trecho por vez e inicia o próximo no evento onend, mantendo
  //   a leitura contínua sem enfileirar uma única fala muito extensa.
  function falarProximoTrecho() {
    if (!leituraAtiva) return;
    if (indiceAtual >= trechos.length) {
      leituraAtiva = false;
      falaAtual = null;
      atualizarEstado(false);
      status.textContent = "Leitura concluída.";
      return;
    }

    const fala = new window.SpeechSynthesisUtterance(trechos[indiceAtual]);
    fala.lang = "pt-BR";
    fala.rate = 1;
    const vozes = sintese.getVoices();
    const vozPortugues = vozes.find(voz =>
      voz.lang.toLowerCase().startsWith("pt-br")
    ) || vozes.find(voz =>
      voz.lang.toLowerCase().startsWith("pt")
    );
    if (vozPortugues) fala.voice = vozPortugues;

    fala.onend = () => {
      if (falaAtual !== fala) return;
      falaAtual = null;
      indiceAtual += 1;
      falarProximoTrecho();
    };
    fala.onerror = evento => {
      if (falaAtual !== fala) return;
      leituraAtiva = false;
      falaAtual = null;
      atualizarEstado(false);
      status.textContent = "Não foi possível concluir a leitura em voz alta.";
      // * Registra o erro técnico para facilitar a identificação da causa.
      console.error("Erro na leitura em voz alta:", evento.error);
    };

    falaAtual = fala;
    sintese.speak(fala);
  }

  // ! Inicia ou interrompe a leitura e anuncia cada estado na região acessível.
  botao.addEventListener("click", () => {
    if (leituraAtiva) {
      pararLeitura("Leitura interrompida.");
      return;
    }

    const texto = obterTexto();
    trechos = texto ? dividirTexto(texto) : [];
    if (!trechos.length) {
      status.textContent = `O texto do ${tipoConteudo} ainda não está disponível para leitura.`;
      return;
    }

    sintese.cancel();
    indiceAtual = 0;
    leituraAtiva = true;
    atualizarEstado(true);
    status.textContent = `Lendo o ${tipoConteudo} em voz alta.`;
    falarProximoTrecho();
  });

  // * Cancela a síntese na navegação por hash para não continuar lendo a notícia
  //   depois que o usuário já mudou para outra tela do portal.
  window.addEventListener("hashchange", () => {
    pararLeitura("Leitura interrompida porque a página mudou.");
  });
})();
