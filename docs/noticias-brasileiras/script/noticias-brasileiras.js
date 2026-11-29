(() => {
  'use strict';

  const NEWS_DATA_URL = './data/noticias.json';
  const SOURCE_DOMAINS = {
    'Agência Brasil / EBC': 'agenciabrasil.ebc.com.br',
    G1: 'g1.globo.com',
    UOL: 'uol.com.br',
    'Folha de S.Paulo': 'folha.uol.com.br'
  };
  const MAX_RESULTS = 12;
  const AI_TERMS = [
    'inteligencia artificial',
    'ia generativa',
    'machine learning',
    'aprendizado de maquina',
    'deep learning',
    'rede neural',
    'redes neurais',
    'chatgpt',
    'gemini',
    'modelo de linguagem'
  ];

  const list = document.getElementById('external-news-list');
  const status = document.getElementById('external-news-status');
  const filter = document.getElementById('external-news-filter');
  const period = document.getElementById('external-news-period');
  const refresh = document.getElementById('refresh-external-news');
  let news = [];
  let failedFeedCount = 0;
  let updatedAtLabel = '';

  function normalize(value) {
    return String(value || '')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLocaleLowerCase('pt-BR');
  }

  function safeArticleUrl(value, source) {
    try {
      let url = new URL(value);
      if (source === 'Folha de S.Paulo' && url.hostname === 'redir.folha.com.br') {
        const target = url.pathname.slice(url.pathname.lastIndexOf('*') + 1);
        url = new URL(target);
      }

      const allowedDomain = SOURCE_DOMAINS[source];
      const isAllowedHost = allowedDomain && (
        url.hostname === allowedDomain ||
        url.hostname.endsWith(`.${allowedDomain}`)
      );
      const isUolSyndicatedFolhaLink = source === 'UOL' && (
        url.hostname === 'folha.uol.com.br' ||
        url.hostname.endsWith('.folha.uol.com.br')
      );
      if (isUolSyndicatedFolhaLink) return '';
      if (url.protocol !== 'https:' || !isAllowedHost) {
        console.warn(`Link ignorado: domínio não permitido para ${source}.`, value);
        return '';
      }
      return url.href;
    } catch (error) {
      console.warn(`Link ignorado: endereço inválido para ${source}.`, error);
      return '';
    }
  }

  function getPublicationDate(value) {
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return null;
    return {
      timestamp: date.getTime(),
      label: new Intl.DateTimeFormat('pt-BR', { dateStyle: 'medium' }).format(date)
    };
  }

  function parseNewsData(data) {
    if (!data || !Array.isArray(data.items)) {
      throw new Error('O arquivo de notícias está vazio ou inválido.');
    }

    const now = Date.now();
    const updatedAt = new Date(data.updatedAt);
    updatedAtLabel = Number.isNaN(updatedAt.getTime())
      ? ''
      : new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'short' }).format(updatedAt);
    failedFeedCount = Array.isArray(data.failedFeeds) ? data.failedFeeds.length : 0;

    return data.items
      .map(item => {
        const title = typeof item.title === 'string' ? item.title.trim() : '';
        const source = typeof item.source === 'string' ? item.source : '';
        const url = safeArticleUrl(item.url, source);
        const published = getPublicationDate(Number(item.publishedAt));
        const normalizedTitle = normalize(title);

        return {
          title,
          url,
          publishedAt: published?.timestamp || 0,
          date: published?.label || '',
          source,
          normalizedTitle,
          isAIRelated: AI_TERMS.some(term => normalizedTitle.includes(term)) ||
            /(^|[^a-z0-9])ia([^a-z0-9]|$)/.test(normalizedTitle)
        };
      })
      .filter(item =>
        item.title &&
        item.url &&
        item.publishedAt > 0 &&
        item.publishedAt <= now &&
        item.isAIRelated
      );
  }

  function createNewsCard(item) {
    const card = document.createElement('article');
    card.className = 'external-news-card';

    const heading = document.createElement('h3');
    const titleLink = document.createElement('a');
    titleLink.href = item.url;
    titleLink.target = '_blank';
    titleLink.rel = 'noopener noreferrer';
    titleLink.textContent = item.title;
    heading.append(titleLink);

    const meta = document.createElement('p');
    meta.className = 'external-news-meta';
    meta.textContent = `${item.source} · ${item.date}`;

    const readLink = document.createElement('a');
    readLink.className = 'external-news-read';
    readLink.href = item.url;
    readLink.target = '_blank';
    readLink.rel = 'noopener noreferrer';
    readLink.textContent = 'Ler no site da fonte →';

    card.append(heading, meta, readLink);
    return card;
  }

  function getStatusSuffix() {
    const details = [];
    if (failedFeedCount) {
      details.push(`${failedFeedCount} feed(s) não puderam ser atualizados.`);
    }
    if (updatedAtLabel) {
      details.push(`Dados atualizados em ${updatedAtLabel}.`);
    }
    return details.length ? ` ${details.join(' ')}` : '';
  }

  function renderNews() {
    const query = normalize(filter.value.trim());
    const now = Date.now();
    const cutoff = now - Number(period.value) * 60 * 60 * 1000;
    const periodLabel = period.options[period.selectedIndex].textContent.toLocaleLowerCase('pt-BR');
    const periodMatches = news.filter(item =>
      item.publishedAt >= cutoff &&
      item.publishedAt <= now
    );
    const matches = periodMatches.filter(item =>
      item.normalizedTitle.includes(query)
    );
    const visibleMatches = matches.slice(0, MAX_RESULTS);

    list.replaceChildren(...visibleMatches.map(createNewsCard));

    if (periodMatches.length === 0) {
      status.textContent = `Não foram encontradas notícias relacionadas à IA no período: ${periodLabel}.${getStatusSuffix()}`;
      return;
    }

    if (matches.length === 0) {
      status.textContent = `Nenhuma notícia no período ${periodLabel} corresponde à palavra-chave informada.${getStatusSuffix()}`;
      return;
    }

    const resultCount = matches.length > MAX_RESULTS
      ? `Exibindo ${visibleMatches.length} de ${matches.length} notícia${matches.length === 1 ? '' : 's'}`
      : `${matches.length} notícia${matches.length === 1 ? '' : 's'}`;
    status.textContent = `${resultCount} relacionada${matches.length === 1 ? '' : 's'} à IA no período: ${periodLabel}.${getStatusSuffix()}`;
  }

  async function loadNews() {
    refresh.disabled = true;
    status.classList.remove('external-news-error');
    status.textContent = 'Carregando os destaques…';

    const controller = new AbortController();
    const timeout = window.setTimeout(() => controller.abort(), 12000);

    try {
      const response = await fetch(NEWS_DATA_URL, {
        cache: 'no-store',
        signal: controller.signal
      });
      if (!response.ok) {
        throw new Error(`O arquivo de notícias respondeu com o status ${response.status}.`);
      }

      const data = await response.json();
      const uniqueArticles = new Map();
      parseNewsData(data).forEach(article => {
        const current = uniqueArticles.get(article.url);
        if (!current || article.publishedAt > current.publishedAt) {
          uniqueArticles.set(article.url, article);
        }
      });

      news = Array.from(uniqueArticles.values())
        .sort((a, b) => b.publishedAt - a.publishedAt);
      renderNews();
    } catch (error) {
      console.error('Não foi possível carregar o arquivo estático de notícias.', error);
      status.classList.add('external-news-error');
      status.textContent = 'Não foi possível carregar os destaques. Tente novamente mais tarde.';
      list.replaceChildren();
    } finally {
      window.clearTimeout(timeout);
      refresh.disabled = false;
    }
  }

  filter.addEventListener('input', renderNews);
  period.addEventListener('change', renderNews);
  refresh.addEventListener('click', loadNews);
  loadNews();
})();
