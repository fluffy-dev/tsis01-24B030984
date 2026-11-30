// Language switching, list rendering, mobile menu and contact form. No dependencies.
// All text comes from /content/<lang>.json and is inserted with textContent only.
(() => {
  'use strict';

  const LANGS = ['kk', 'ru', 'en'];
  const FIELDS = { name: [2, 80], topic: [3, 120], message: [10, 2000] };
  const cache = {};
  let dict = null;
  let lang = 'en';
  let request = 0;

  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));
  const get = (key) => key.split('.').reduce((o, k) => (o == null ? undefined : o[k]), dict);

  document.documentElement.classList.add('js');

  // ---------- language ----------

  function readSaved() {
    try { return localStorage.getItem('lang'); } catch { return null; }
  }

  function save(l) {
    try { localStorage.setItem('lang', l); } catch { /* storage blocked: choice lives in the URL only */ }
  }

  function pickLang() {
    const fromUrl = new URLSearchParams(location.search).get('lang');
    if (LANGS.includes(fromUrl)) return fromUrl;
    const saved = readSaved();
    if (LANGS.includes(saved)) return saved;
    for (const l of navigator.languages || [navigator.language]) {
      const base = String(l).toLowerCase().split('-')[0];
      if (LANGS.includes(base)) return base;
    }
    return 'en';
  }

  async function load(l) {
    if (!cache[l]) {
      const res = await fetch(`/content/${l}.json`);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      cache[l] = await res.json();
    }
    return cache[l];
  }

  // remember=false for a language guessed from the browser: a guess must not stick
  async function setLang(l, remember = true) {
    const id = ++request;
    let data;
    try {
      data = await load(l);
    } catch {
      if (id !== request) return; // an older failed click must not hide a newer success
      showStatus($('#status'), 'ui.loadError', 'Could not load the language file.');
      return;
    }
    if (id !== request) return; // a newer click won
    dict = data;
    lang = l;
    apply();
    if (!remember) return;
    save(l);
    const url = new URL(location.href);
    url.searchParams.set('lang', l);
    history.replaceState(null, '', url);
  }

  function apply() {
    document.documentElement.lang = lang;
    const meta = dict.meta[document.body.dataset.page] || dict.meta.index;
    document.title = meta.title;
    $('meta[name="description"]').setAttribute('content', meta.description);

    for (const el of $$('[data-i18n]')) {
      const v = get(el.dataset.i18n);
      if (typeof v === 'string') el.textContent = v;
    }
    for (const el of $$('[data-i18n-aria]')) {
      const v = get(el.dataset.i18nAria);
      if (typeof v === 'string') el.setAttribute('aria-label', v);
    }
    for (const el of $$('[data-i18n-alt]')) {
      const v = get(el.dataset.i18nAlt);
      if (typeof v === 'string') el.alt = v;
    }
    for (const b of $$('[data-lang]')) b.setAttribute('aria-pressed', String(b.dataset.lang === lang));

    for (const list of $$('[data-list]')) {
      const items = get(list.dataset.list);
      const render = renderers[list.dataset.render];
      if (Array.isArray(items) && render) list.replaceChildren(...items.map(render));
    }

    const email = $('#contact-email');
    if (email) email.href = `mailto:${get('contact.email')}`;
    $('#status').hidden = true;
  }

  // ---------- list rendering ----------

  function el(tag, className, text) {
    const e = document.createElement(tag);
    if (className) e.className = className;
    if (text != null) e.textContent = text;
    return e;
  }

  function externalLink(href, text) {
    const a = el('a', null, text);
    if (/^https:\/\//.test(href)) a.href = href;
    a.target = '_blank';
    a.rel = 'noopener noreferrer';
    a.append(' ', el('span', 'visually-hidden', get('ui.newTab')));
    return a;
  }

  const renderers = {
    timeline(item) {
      const li = el('li');
      li.append(el('p', 'period', item.period), el('h3', null, item.name), el('p', null, item.detail));
      return li;
    },
    subject(item) {
      const li = el('li');
      li.append(el('h3', null, item.name), el('p', null, item.desc));
      return li;
    },
    group(group) {
      const li = el('li');
      const ul = el('ul');
      ul.append(...group.items.map((t) => el('li', null, t)));
      li.append(el('h3', null, group.title), ul);
      return li;
    },
    project(item) {
      const li = el('li', 'card');
      const h3 = el('h3');
      h3.append(externalLink(item.url, item.name));
      li.append(h3, el('p', 'stack', item.stack), el('p', null, item.desc));
      return li;
    },
    text(t) {
      return el('li', null, t);
    },
  };

  // Text that must follow language changes gets a data-i18n key, so apply() re-translates it.
  function showStatus(node, key, fallback) {
    if (!node) return;
    node.dataset.i18n = key;
    node.textContent = (dict && get(key)) || fallback || '';
    node.hidden = false;
  }

  // ---------- mobile menu ----------

  function initMenu() {
    const button = $('[data-testid="menu"]');
    if (!button) return;
    const nav = document.getElementById(button.getAttribute('aria-controls'));
    const isOpen = () => button.getAttribute('aria-expanded') === 'true';
    const setOpen = (open) => {
      button.setAttribute('aria-expanded', String(open));
      nav.classList.toggle('open', open);
    };
    button.addEventListener('click', () => setOpen(!isOpen()));
    nav.addEventListener('click', (e) => { if (e.target.closest('a')) setOpen(false); });
    // close when keyboard focus leaves header (open menu would cover the next focused element)
    nav.closest('header').addEventListener('focusout', (e) => {
      if (isOpen() && !e.currentTarget.contains(e.relatedTarget)) setOpen(false);
    });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && isOpen()) { setOpen(false); button.focus(); }
    });
  }

  // ---------- sticky header offset ----------
  // Anchor jumps must stop below the sticky header (html scroll-padding-top in style.css).
  // Its height depends on width and language (long nav labels wrap), which CSS cannot know,
  // so it is measured into --header-h. While the mobile menu is open the value is kept:
  // a nav click closes the menu before the jump, so the jump needs the closed height.
  function initHeaderOffset() {
    const header = $('.site-header');
    const menu = $('[data-testid="menu"]');
    if (!header || !('ResizeObserver' in window)) return;
    const menuOpen = () => menu && menu.offsetWidth > 0 && menu.getAttribute('aria-expanded') === 'true';
    new ResizeObserver(() => {
      if (menuOpen()) return;
      document.documentElement.style.setProperty('--header-h', `${header.offsetHeight}px`);
    }).observe(header);
  }

  // ---------- contact form ----------

  function initForm() {
    const form = $('#contact-form');
    if (!form) return;
    const value = (name) => form.elements[name].value.trim();

    const check = (name) => {
      const [min, max] = FIELDS[name];
      const input = form.elements[name];
      const error = document.getElementById(input.getAttribute('aria-describedby'));
      const len = value(name).length;
      const ok = len >= min && len <= max;
      if (ok) {
        input.removeAttribute('aria-invalid');
        delete error.dataset.i18n;
        error.textContent = '';
        error.hidden = true;
      } else {
        input.setAttribute('aria-invalid', 'true');
        showStatus(error, `contact.errors.${name}`);
      }
      return ok;
    };

    form.addEventListener('input', (e) => {
      const name = e.target.name;
      if (name in FIELDS && e.target.getAttribute('aria-invalid') === 'true') check(name);
    });

    form.addEventListener('submit', (e) => {
      e.preventDefault();
      // no language file loaded: no error texts and no address, so do not build a broken mailto
      if (!dict) { showStatus($('#contact-status'), 'ui.loadError', 'Could not load the language file.'); return; }
      const invalid = Object.keys(FIELDS).filter((name) => !check(name));
      if (invalid.length) {
        form.elements[invalid[0]].focus();
        return;
      }
      // RFC 6068: line breaks in a mailto body are CRLF
      const body = `${get('contact.mailFrom')}: ${value('name')}\r\n\r\n${value('message').replace(/\r?\n/g, '\r\n')}`;
      const href = `mailto:${get('contact.email')}`
        + `?subject=${encodeURIComponent(value('topic'))}&body=${encodeURIComponent(body)}`;
      showStatus($('#contact-status'), 'contact.opened');
      location.href = href;
    });
  }

  // ---------- start ----------

  for (const b of $$('[data-lang]')) b.addEventListener('click', () => setLang(b.dataset.lang));
  initMenu();
  initHeaderOffset();
  initForm();
  setLang(pickLang(), LANGS.includes(new URLSearchParams(location.search).get('lang')));
})();
