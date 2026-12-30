(() => {
  'use strict';
  const textItems = Array.from(document.querySelectorAll('[data-en]'), node => ({
    node,
    pt: node.textContent,
    en: node.getAttribute('data-en')
  }));
  const attributeItems = ['alt', 'aria-label'].flatMap(attribute =>
    Array.from(document.querySelectorAll(`[data-en-${attribute}]`), node => ({
      node,
      attribute,
      pt: node.getAttribute(attribute),
      en: node.getAttribute(`data-en-${attribute}`)
    }))
  );
  const buttons = Array.from(document.querySelectorAll('[data-language]'));
  const titles = {
    pt: 'Álbum Ídolos 2026–27 — organiza a coleção, prepara a troca',
    en: 'Álbum Ídolos 2026–27 — organise your collection, prepare your next swap'
  };
  const descriptions = {
    pt: 'O teu álbum de cartas no telemóvel. Regista o que tens, encontra o que falta e prepara trocas por código QR. Grátis, sem conta e sem anúncios. Projeto não oficial.',
    en: 'Your card album on your phone. Track what you own, find what is missing and prepare swaps with QR codes. Free, with no account or adverts. Unofficial fan project.'
  };
  function setLanguage(language, announce = false) {
    const selected = language === 'en' ? 'en' : 'pt';
    document.documentElement.lang = selected === 'en' ? 'en-GB' : 'pt-PT';
    for (const item of textItems) item.node.textContent = item[selected];
    for (const item of attributeItems) item.node.setAttribute(item.attribute, item[selected]);
    for (const button of buttons) button.setAttribute('aria-pressed', String(button.dataset.language === selected));
    document.title = titles[selected];
    document.querySelector('meta[name="description"]').setAttribute('content', descriptions[selected]);
    if (announce) {
      document.getElementById('language-status').textContent = selected === 'en' ? 'Presentation language changed to English.' : 'Idioma da apresentação alterado para português.';
      try {
        const address = new URL(location.href);
        if (selected === 'en') address.searchParams.set('lang', 'en');
        else address.searchParams.delete('lang');
        history.replaceState(null, '', address);
      } catch (_) { /* Language controls continue to work if URL updates are unavailable. */ }
    }
  }
  for (const button of buttons) button.addEventListener('click', () => setLanguage(button.dataset.language, true));
  setLanguage(new URLSearchParams(location.search).get('lang'));
})();
