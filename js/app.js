/* ============================================================
   GlobalCommunity — Telegram Mini App
   Логика: табы, аккордеоны, галерея, язык (RU/BY), тема Telegram, haptic
   ============================================================ */
(function () {
  'use strict';

  var I18N = window.GC_I18N || {};
  var SH = window.GC_SHARED || {};
  var lang = 'ru';
  var T = I18N.ru || {};

  var tg = window.Telegram && window.Telegram.WebApp ? window.Telegram.WebApp : null;
  var inTG = !!(tg && typeof tg.ready === 'function');

  /* ---------- Утилиты ---------- */

  function $(sel, root) { return (root || document).querySelector(sel); }
  function $all(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }

  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  function pad2(n) { return (n < 10 ? '0' : '') + n; }

  function hexToRgba(hex, alpha) {
    if (!hex) return null;
    var m = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
    if (!m) return null;
    return 'rgba(' + parseInt(m[1], 16) + ',' + parseInt(m[2], 16) + ',' + parseInt(m[3], 16) + ',' + alpha + ')';
  }

  // Достать значение по пути "season.title" из словаря
  function t(path) {
    var parts = String(path).split('.');
    var cur = T;
    for (var i = 0; i < parts.length; i++) {
      if (cur == null) return '';
      cur = cur[parts[i]];
    }
    return cur == null ? '' : cur;
  }

  /* ---------- Иконки ---------- */

  var STROKE_ICONS = {
    box: '<path d="M21 8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"/><polyline points="3.27 6.96 12 12.01 20.73 6.96"/><line x1="12" y1="22.08" x2="12" y2="12"/>',
    users: '<path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>',
    shield: '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>',
    lock: '<rect x="3" y="11" width="18" height="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>',
    bulb: '<path d="M9 18h6"/><path d="M10 22h4"/><path d="M15.09 14c.18-.98.65-1.74 1.41-2.5A4.65 4.65 0 0 0 18 8 6 6 0 0 0 6 8c0 1 .23 2.23 1.5 3.5A4.61 4.61 0 0 1 8.91 14"/>',
    trending: '<polyline points="23 6 13.5 15.5 8.5 10.5 1 18"/><polyline points="17 6 23 6 23 12"/>',
    chevron: '<polyline points="6 9 12 15 18 9"/>',
    arrowRight: '<polyline points="9 18 15 12 9 6"/>',
    check: '<polyline points="20 6 9 17 4 12"/>',
    gift: '<polyline points="20 12 20 22 4 22 4 12"/><rect x="2" y="7" width="20" height="5"/><line x1="12" y1="22" x2="12" y2="7"/><path d="M12 7H7.5a2.5 2.5 0 0 1 0-5C11 2 12 7 12 7z"/><path d="M12 7h4.5a2.5 2.5 0 0 0 0-5C13 2 12 7 12 7z"/>',
    sparkles: '<path d="M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9L12 3z"/><path d="M19 15l.9 2.1L22 18l-2.1.9L19 21l-.9-2.1L16 18l2.1-.9L19 15z"/><path d="M5 2l.7 1.6L7.3 4.3 5.7 5 5 6.6 4.3 5 2.7 4.3 4.3 3.6 5 2z"/>',
    mail: '<rect x="2" y="4" width="20" height="16" rx="2"/><path d="m22 7-10 6L2 7"/>',
    logout: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/>',
    send: '<line x1="22" y1="2" x2="11" y2="13"/><polygon points="22 2 15 22 11 13 2 9 22 2"/>',
    refresh: '<polyline points="23 4 23 10 17 10"/><polyline points="1 20 1 14 7 14"/><path d="M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15"/>',
    close: '<line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>'
  };

  var BRAND_ICONS = {
    discord: '<path d="M20.317 4.37a19.79 19.79 0 0 0-4.885-1.515.074.074 0 0 0-.079.037c-.21.375-.444.864-.608 1.25a18.27 18.27 0 0 0-5.487 0 12.64 12.64 0 0 0-.617-1.25.077.077 0 0 0-.079-.037A19.736 19.736 0 0 0 3.677 4.37a.07.07 0 0 0-.032.027C.533 9.046-.32 13.58.099 18.057a.082.082 0 0 0 .031.057 19.9 19.9 0 0 0 5.993 3.03.078.078 0 0 0 .084-.028c.462-.63.874-1.295 1.226-1.994a.076.076 0 0 0-.041-.106 13.107 13.107 0 0 1-1.872-.892.077.077 0 0 1-.008-.128c.126-.094.252-.192.372-.291a.074.074 0 0 1 .077-.01c3.928 1.793 8.18 1.793 12.062 0a.074.074 0 0 1 .078.01c.12.098.246.198.373.292a.077.077 0 0 1-.006.127 12.299 12.299 0 0 1-1.873.892.077.077 0 0 0-.041.107c.36.698.772 1.362 1.225 1.993a.076.076 0 0 0 .084.028 19.839 19.839 0 0 0 6.002-3.03.077.077 0 0 0 .032-.054c.5-5.177-.838-9.674-3.549-13.66a.061.061 0 0 0-.031-.03zM8.02 15.33c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.956-2.419 2.157-2.419 1.21 0 2.176 1.096 2.157 2.42 0 1.333-.956 2.418-2.157 2.418zm7.975 0c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.955-2.419 2.157-2.419 1.21 0 2.176 1.096 2.157 2.42 0 1.333-.946 2.418-2.157 2.418z"/>',
    telegram: '<path d="M11.944 0A12 12 0 0 0 0 12a12 12 0 0 0 12 12 12 12 0 0 0 12-12A12 12 0 0 0 12 0a12 12 0 0 0-.056 0zm4.962 7.224c.1-.002.321.023.465.14a.506.506 0 0 1 .171.325c.016.093.036.306.02.472-.18 1.898-.962 6.502-1.36 8.627-.168.9-.499 1.201-.82 1.23-.696.065-1.225-.46-1.9-.902-1.056-.693-1.653-1.124-2.678-1.8-1.185-.78-.417-1.21.258-1.91.177-.184 3.247-2.977 3.307-3.23.007-.032.014-.15-.056-.212s-.174-.041-.249-.024c-.106.024-1.793 1.14-5.061 3.345-.48.33-.913.49-1.302.48-.428-.008-1.252-.241-1.865-.44-.752-.245-1.349-.374-1.297-.789.027-.216.325-.437.893-.663 3.498-1.524 5.83-2.529 6.998-3.014 3.332-1.386 4.025-1.627 4.476-1.635z"/>',
    youtube: '<path d="M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814zM9.545 15.568V8.432L15.818 12l-6.273 3.568z"/>',
    tiktok: '<path d="M12.525.02c1.31-.02 2.61-.01 3.91-.02.08 1.53.63 3.09 1.75 4.17 1.12 1.11 2.7 1.62 4.24 1.79v4.03c-1.44-.05-2.89-.35-4.2-.97-.57-.26-1.1-.59-1.62-.93-.01 2.92.01 5.84-.02 8.75-.08 1.4-.54 2.79-1.35 3.94-1.31 1.92-3.58 3.17-5.91 3.21-1.43.08-2.86-.31-4.08-1.03-2.02-1.19-3.44-3.37-3.65-5.71-.02-.5-.03-1-.01-1.49.18-1.9 1.12-3.72 2.58-4.96 1.66-1.44 3.98-2.13 6.15-1.72.02 1.48-.04 2.96-.04 4.44-.99-.32-2.15-.23-3.02.37-.63.41-1.11 1.04-1.36 1.75-.21.51-.15 1.07-.14 1.61.24 1.64 1.82 3.02 3.5 2.87 1.12-.01 2.19-.66 2.77-1.61.19-.33.4-.67.41-1.06.1-1.79.06-3.57.07-5.36.01-4.03-.01-8.05.02-12.07z"/>',
    twitch: '<path d="M11.571 4.714h1.715v5.143H11.57zm4.715 0H18v5.143h-1.714zM6 0L1.714 4.286v15.428h5.143V24l4.286-4.286h3.428L22.286 12V0zm14.571 11.143l-3.428 3.428h-3.429l-3 3v-3H6.857V1.714h13.714Z"/>'
  };

  function strokeSvg(name, size) {
    return '<svg viewBox="0 0 24 24" width="' + size + '" height="' + size + '" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (STROKE_ICONS[name] || '') + '</svg>';
  }

  function brandSvg(name, size) {
    return '<svg viewBox="0 0 24 24" width="' + size + '" height="' + size + '" fill="currentColor" aria-hidden="true">' + (BRAND_ICONS[name] || '') + '</svg>';
  }

  /* ---------- Флаги ---------- */

  function flagSvg(code) {
    if (code === 'by') {
      // Беларусь: красная верхняя 2/3, зелёная нижняя 1/3, орнамент слева
      return '<svg viewBox="0 0 20 14" width="20" height="14" aria-hidden="true">' +
        '<rect width="20" height="9.33" fill="#ce1720"/>' +
        '<rect y="9.33" width="20" height="4.67" fill="#4aa657"/>' +
        '<rect width="3" height="14" fill="#fff"/>' +
        '<path d="M1.5 0.7l1 1.6-1 1.6-1-1.6zM1.5 4.9l1 1.6-1 1.6-1-1.6zM1.5 9.1l1 1.6-1 1.6-1-1.6z" fill="#ce1720"/>' +
        '</svg>';
    }
    // Россия: белый / синий / красный
    return '<svg viewBox="0 0 20 14" width="20" height="14" aria-hidden="true">' +
      '<rect width="20" height="4.67" fill="#fff"/>' +
      '<rect y="4.67" width="20" height="4.67" fill="#0039a6"/>' +
      '<rect y="9.34" width="20" height="4.66" fill="#d52b1e"/>' +
      '</svg>';
  }

  /* ---------- Haptic ---------- */

  function hapticImpact(style) {
    if (inTG && tg.HapticFeedback) {
      try { tg.HapticFeedback.impactOccurred(style || 'light'); } catch (e) { /* noop */ }
    }
  }

  function hapticNotify(type) {
    if (inTG && tg.HapticFeedback) {
      try { tg.HapticFeedback.notificationOccurred(type); } catch (e) { /* noop */ }
    }
  }

  /* ---------- Toast ---------- */

  function getToastStack() {
    var stack = $('#toast-stack');
    if (stack) return stack;
    stack = document.createElement('div');
    stack.id = 'toast-stack';
    stack.className = 'toast-stack';
    stack.setAttribute('aria-live', 'polite');
    stack.setAttribute('aria-atomic', 'false');
    document.body.appendChild(stack);
    return stack;
  }

  function closeToast(toastEl) {
    if (!toastEl || toastEl.classList.contains('toast--hiding')) return;
    toastEl.classList.add('toast--hiding');
    window.setTimeout(function () {
      if (toastEl.parentNode) toastEl.parentNode.removeChild(toastEl);
    }, 180);
  }

  function showToast(options) {
    var opts = options || {};
    var stack = getToastStack();
    var toastEl = document.createElement('div');
    toastEl.className = 'toast' + (opts.className ? ' ' + opts.className : '');
    toastEl.setAttribute('role', opts.role || 'status');

    var iconHtml = opts.icon
      ? '<span class="toast__icon" aria-hidden="true">' + strokeSvg(opts.icon, 18) + '</span>'
      : '<span class="toast__icon" aria-hidden="true"></span>';
    var closeHtml = opts.closable
      ? '<button class="toast__close" type="button" data-toast-close aria-label="' + esc(t('toast.close')) + '">' + strokeSvg('close', 16) + '</button>'
      : '';

    toastEl.innerHTML =
      iconHtml +
      '<span class="toast__body">' +
        '<b class="toast__title">' + esc(opts.title || '') + '</b>' +
        (opts.text ? '<span class="toast__text">' + esc(opts.text) + '</span>' : '') +
      '</span>' +
      closeHtml;

    stack.appendChild(toastEl);

    if (opts.closable) {
      toastEl.addEventListener('click', function (e) {
        var btn = e.target && e.target.closest ? e.target.closest('[data-toast-close]') : null;
        if (!btn) return;
        hapticImpact('light');
        closeToast(toastEl);
      });
    }

    if (opts.duration) {
      window.setTimeout(function () { closeToast(toastEl); }, opts.duration);
    }

    return toastEl;
  }

  function showNewYearToast() {
    showToast({
      title: t('toast.newYearTitle'),
      text: t('toast.newYearText'),
      icon: 'sparkles',
      closable: true,
      duration: 9000
    });
  }

  /* ---------- Открытие ссылок ---------- */

  function openLink(url) {
    if (!url) return;
    if (inTG) {
      try { tg.openLink(url, { try_instant_view: false }); return; } catch (e) { /* fallback */ }
    }
    window.open(url, '_blank', 'noopener');
  }

  document.addEventListener('click', function (e) {
    var el = e.target && e.target.closest ? e.target.closest('[data-link]') : null;
    if (el) {
      e.preventDefault();
      hapticImpact('light');
      openLink(el.getAttribute('data-link'));
      return;
    }
    var artBtn = e.target && e.target.closest ? e.target.closest('[data-article]') : null;
    if (artBtn) {
      e.preventDefault();
      hapticImpact('light');
      var activeScreen = document.querySelector('.screen--active');
      var from = activeScreen && activeScreen.getAttribute('data-screen') === 'home' ? 'home' : 'season';
      openArticle(artBtn.getAttribute('data-article'), from);
      return;
    }
    var thumb = e.target && e.target.closest ? e.target.closest('.article__thumb') : null;
    if (thumb) {
      e.preventDefault();
      hapticImpact('light');
      var galleryEl = thumb.closest('.article__gallery');
      var imgs = galleryEl ? Array.prototype.map.call(galleryEl.querySelectorAll('img'), function (im) {
        return im.getAttribute('src');
      }) : [];
      var idx = parseInt(thumb.getAttribute('data-article-image'), 10) || 0;
      openViewer(idx, imgs);
    }
  });

  /* ---------- Тема Telegram ---------- */

  function applyTheme() {
    if (!inTG) return;
    var tp = tg.themeParams || {};
    var scheme = tg.colorScheme === 'light' ? 'light' : 'dark';
    var root = document.documentElement;
    var style = root.style;

    root.setAttribute('data-scheme', scheme);

    function setVar(name, value) { if (value) style.setProperty(name, value); }

    setVar('--bg', tp.bg_color);
    setVar('--text', tp.text_color);
    setVar('--muted', tp.hint_color || tp.subtitle_text_color);
    setVar('--card', tp.secondary_bg_color);

    var bg = tp.bg_color || (scheme === 'light' ? '#ffffff' : '#09090b');
    setVar('--topbar-bg', hexToRgba(bg, 0.85));
    setVar('--tabbar-bg', hexToRgba(bg, 0.88));

    if (scheme === 'light') {
      setVar('--accent-2', '#2563eb');
      setVar('--accent-soft', 'rgba(37, 99, 235, 0.10)');
    }

    try {
      tg.setHeaderColor('secondary_bg_color');
      tg.setBackgroundColor('bg_color');
    } catch (e) { /* noop */ }
  }

  /* ---------- Применение языка к статическим текстам ---------- */

  function applyStaticTexts() {
    document.documentElement.lang = T.htmlLang || 'ru';
    if (T.docTitle) document.title = T.docTitle;

    $all('[data-i18n]').forEach(function (el) {
      var v = t(el.getAttribute('data-i18n'));
      if (v !== '') el.textContent = v;
    });

    $all('[data-i18n-html]').forEach(function (el) {
      var v = t(el.getAttribute('data-i18n-html'));
      if (v !== '') el.innerHTML = v;
    });

    $all('[data-i18n-aria]').forEach(function (el) {
      var v = t(el.getAttribute('data-i18n-aria'));
      if (v !== '') el.setAttribute('aria-label', v);
    });

    $all('[data-link-key]').forEach(function (el) {
      var key = el.getAttribute('data-link-key');
      if (key === 'lobby') {
        el.removeAttribute('data-link');
        el.setAttribute('data-article', 'lobby');
        return;
      }
      var url = T.links && T.links[key];
      if (url) el.setAttribute('data-link', url);
    });
  }

  /* ---------- Рендер контента ---------- */

  function renderPrinciples() {
    var box = $('#principles');
    if (!box || !T.about || !T.about.principles) return;
    box.innerHTML = T.about.principles.map(function (p) {
      return '<div class="principle">' +
        '<div class="principle__icon">' + strokeSvg(p.icon, 20) + '</div>' +
        '<div><div class="principle__title">' + esc(p.title) + '</div>' +
        '<div class="principle__text">' + esc(p.text) + '</div></div>' +
        '</div>';
    }).join('');
  }

  /* ---------- Прошлые сезоны и статьи ---------- */

  var currentSeason = -1;
  var currentArticleKey = null;
  var articleFrom = 'season';

  function renderSeasons() {
    var box = $('#seasons-list');
    if (!box || !T.season || !T.season.seasons) return;
    box.innerHTML = T.season.seasons.map(function (s, i) {
      return '<button class="season-row" type="button" data-season="' + i + '">' +
        '<span class="season-row__num">' + esc(s.number) + '</span>' +
        '<span class="season-row__body">' +
        '<span class="season-row__title">' + esc(s.title) + '</span>' +
        '<span class="season-row__name">' + esc(s.name || '') + '</span>' +
        '<span class="season-row__text">' + esc(s.text) + '</span>' +
        '</span>' +
        '<span class="season-row__arrow">' + strokeSvg('arrowRight', 18) + '</span>' +
        '</button>';
    }).join('');

    // onclick (не addEventListener) — чтобы перерисовка при смене языка не плодила обработчики
    box.onclick = function (e) {
      var row = e.target && e.target.closest ? e.target.closest('.season-row') : null;
      if (!row) return;
      hapticImpact('light');
      openSeasonArticle(parseInt(row.getAttribute('data-season'), 10) || 0);
    };
  }

  function getArticleData(key) {
    var all = window.GC_ARTICLES;
    if (!all || !key) return null;
    var pack = all[lang] || all.ru;
    return (pack && pack[key]) || null;
  }

  function articleBlockHtml(b, A) {
    if (!b) return '';
    if (b.t === 'p') {
      if (b.style === 'code') return '<p class="article__p article__p--code"><code>' + esc(b.text) + '</code></p>';
      if (b.style === 'em') return '<p class="article__p article__p--em"><em>' + esc(b.text) + '</em></p>';
      return '<p class="article__p">' + esc(b.text) + '</p>';
    }
    if (b.t === 'h') return '<h3 class="article__h">' + esc(b.text) + '</h3>';
    if (b.t === 'img') {
      return '<figure class="article__figure"><img src="' + esc(b.src) + '" alt="' + esc(b.alt || '') + '" loading="lazy"></figure>';
    }
    if (b.t === 'list') {
      return '<ul class="article__list">' + (b.items || []).map(function (x) {
        return '<li>' + esc(x) + '</li>';
      }).join('') + '</ul>';
    }
    if (b.t === 'quote') return '<blockquote class="article__quote">' + esc(b.text) + '</blockquote>';
    if (b.t === 'links') {
      return '<p class="article__p">' + (b.parts || []).map(function (part) {
        if (part && part.url) {
          return '<button class="article__link" type="button" data-link="' + esc(part.url) + '">' + esc(part.text) + '</button>';
        }
        return esc((part && part.text) || '');
      }).join('') + '</p>';
    }
    if (b.t === 'gallery') {
      var imgs = b.images || [];
      if (!imgs.length) return '';
      return '<div class="article__gallery">' + imgs.map(function (src, i) {
        var alt = (b.alt || '') + ' ' + (i + 1);
        return '<button class="article__thumb" type="button" data-article-image="' + i + '" aria-label="' + esc(alt) + '">' +
          '<img src="' + esc(src) + '" alt="' + esc(b.alt || '') + '" loading="lazy">' +
          '</button>';
      }).join('') + '</div>';
    }
    if (b.t === 'meta') {
      var html = '<div class="article__meta">' +
        '<div class="article__meta-head">' +
        '<span class="article__meta-label">' + esc(A.seasonLasted || '') + '</span>' +
        '<b class="article__meta-days">' + esc(b.days || '') + '</b>' +
        '</div>' +
        '<div class="article__meta-dates">' +
        '<div><span>' + esc(A.opened || '') + '</span><b>' + esc(b.open || '') + '</b></div>' +
        '<div><span>' + esc(A.closed || '') + '</span><b>' + esc(b.close || '') + '</b></div>' +
        '</div>' +
        '<div class="article__meta-foot">' +
        '<div><span>' + esc(A.version || '') + '</span><b>' + esc(b.version || '') + '</b></div>';
      if (b.download) {
        html += '<button class="btn btn--ghost btn--small article__download" type="button" data-link="' + esc(b.download) + '">' +
          '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 15V3"/><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="m7 10 5 5 5-5"/></svg>' +
          '<span>' + esc(A.download || '') + '</span></button>';
      } else if (b.lost) {
        html += '<span class="article__lost">' + esc(b.lost) + '</span>';
      }
      html += '</div></div>';
      return html;
    }
    return '';
  }

  function renderArticle() {
    if (!currentArticleKey) return;
    var body = $('#article-body');
    if (!body) return;
    var A = (T.season && T.season.article) || {};
    var art = getArticleData(currentArticleKey);

    if (!art) {
      var seasons = (T.season && T.season.seasons) || [];
      var s = seasons[currentSeason];
      if (!s) { body.innerHTML = ''; return; }
      $('#article-kicker').textContent = (A.kicker || '') + ' ' + s.number;
      $('#article-title').textContent = s.title;
      body.innerHTML =
        '<p class="article-empty__name">' + esc(s.name || '') + '</p>' +
        '<p class="article-empty__summary">' + esc(s.text || '') + '</p>' +
        '<div class="article-empty__note">' +
        '<b>' + esc(A.emptyTitle || '') + '</b>' +
        '<p>' + esc(A.emptyDesc || '') + '</p>' +
        '</div>';
      return;
    }

    $('#article-kicker').textContent = art.kicker || '';
    $('#article-title').textContent = art.title || '';

    var html = (art.blocks || []).map(function (b) { return articleBlockHtml(b, A); }).join('');
    if (art.date) html += '<p class="article__date">' + esc(art.date) + '</p>';
    body.innerHTML = html;
  }

  function renderSeasonArticle() {
    renderArticle();
  }

  function onArticleBack() {
    var from = articleFrom || 'season';
    currentSeason = -1;
    currentArticleKey = null;
    articleFrom = 'season';
    if (inTG && tg.BackButton) {
      try { tg.BackButton.hide(); tg.BackButton.offClick(onArticleBack); } catch (e) { /* noop */ }
    }
    switchTab(from);
  }

  function openArticle(key, from) {
    if (!getArticleData(key)) return;
    currentArticleKey = key;
    currentSeason = key.indexOf('season-') === 0 ? (parseInt(key.slice(7), 10) - 1) : -1;
    articleFrom = from || 'season';
    renderArticle();
    switchTab('article');
    if (inTG && tg.BackButton) {
      try { tg.BackButton.show(); tg.BackButton.onClick(onArticleBack); } catch (e) { /* noop */ }
    }
  }

  function openSeasonArticle(i) {
    var seasons = (T.season && T.season.seasons) || [];
    if (!seasons[i]) return;
    openArticle('season-' + (i + 1), 'season');
  }

  /* ---------- Дед Мороз ---------- */

  function renderSanta() {
    var S = T.santa;
    if (!S) return;
    var G = S.guidance || {};

    var steps = $('#santa-steps-list');
    if (steps) {
      steps.innerHTML = (S.steps || []).map(function (st, i) {
        return '<div class="santa-step">' +
          '<div class="santa-step__media"><img src="' + esc(st.img) + '" alt="" loading="lazy"></div>' +
          '<div class="santa-step__body">' +
          '<span class="santa-step__num">' + (i + 1) + '</span>' +
          '<b>' + esc(st.title) + '</b>' +
          '<p>' + esc(st.text) + '</p>' +
          '</div>' +
          '</div>';
      }).join('');
    }

    function setText(sel, value) {
      var el = $(sel);
      if (el) el.textContent = value || '';
    }

    setText('#santa-ask-title', G.canAskTitle);
    setText('#santa-ask-desc', G.canAskDesc);

    var ideas = $('#santa-ideas');
    if (ideas) {
      ideas.innerHTML =
        '<div class="santa-idea santa-idea--item">' +
        '<div class="santa-idea__head">' +
        '<span class="santa-idea__icon santa-idea__icon--item">' + strokeSvg('gift', 18) + '</span>' +
        '<div><b>' + esc(G.itemTitle || '') + '</b><span>' + esc(G.itemDesc || '') + '</span></div>' +
        '</div>' +
        '<ul>' + (G.itemIdeas || []).map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul>' +
        '</div>' +
        '<div class="santa-idea santa-idea--season">' +
        '<div class="santa-idea__head">' +
        '<span class="santa-idea__icon santa-idea__icon--season">' + strokeSvg('sparkles', 18) + '</span>' +
        '<div><b>' + esc(G.seasonTitle || '') + '</b><span>' + esc(G.seasonDesc || '') + '</span></div>' +
        '</div>' +
        '<ul>' + (G.seasonIdeas || []).map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul>' +
        '</div>';
    }

    setText('#santa-rules-title', G.rulesTitle);
    setText('#santa-rules-desc', G.rulesDesc);

    var rules = $('#santa-rules');
    if (rules) {
      rules.innerHTML = (G.rules || []).map(function (r, i) {
        return '<div class="santa-rule">' +
          '<span class="santa-rule__num">' + (i + 1) + '</span>' +
          '<div><b>' + esc(r.title) + '</b><p>' + esc(r.desc) + '</p></div>' +
          '</div>';
      }).join('');
    }

    setText('#santa-ex-title', G.examplesTitle);
    setText('#santa-ex-desc', G.examplesDesc);

    function exampleBlock(title, list, kind) {
      return '<div class="santa-ex santa-ex--' + kind + '">' +
        '<h3 class="santa-ex__title">' +
        '<span class="santa-ex__dot"></span>' + esc(title || '') +
        '</h3>' +
        (list || []).map(function (ex) {
          return '<div class="santa-ex__item">' +
            '<span class="santa-ex__label">' + esc(ex.label) + '</span>' +
            '<p class="santa-ex__text">' + esc(ex.text) + '</p>' +
            '<p class="santa-ex__reason">' + esc(ex.reason) + '</p>' +
            '</div>';
        }).join('') +
        '</div>';
    }

    var examples = $('#santa-examples');
    if (examples) {
      examples.innerHTML =
        exampleBlock(G.goodTitle, G.goodExamples, 'good') +
        exampleBlock(G.badTitle, G.badExamples, 'bad');
    }

    setText('#santa-choose-title', G.chooseTitle);
    setText('#santa-choose-desc', G.chooseDesc);
  }

  /* ---------- Дед Мороз: Discord-вход, форма письма и упаковка ---------- */

  var SUPABASE_URL = 'https://karuasrzaesimcffljcu.supabase.co';
  var SUPABASE_KEY = 'sb_publishable_v--ZDB4VjP618CKkVGcDLw_AEnGmJ-S';
  var SANTA_FIELDS = 'id,user_id,minecraft_nick,wish_type,message,review_status,admin_note,decided_by,decided_at,created_at,gift_box_id,gift_box_name';
  var SANTA_FIELDS_BASIC = 'id,user_id,minecraft_nick,wish_type,message,review_status,admin_note,decided_by,decided_at,created_at';

  var sbClient = null;
  var santa = {
    inited: false,
    session: null,
    user: null,
    letter: null,
    boxes: [],
    boxesLoaded: false,
    selectedBoxId: null,
    wishType: 'item',
    nickname: '',
    message: '',
    loading: true,
    error: '',
    notice: '',
    nicknameError: false,
    messageError: false,
    signingIn: false,
    signingOut: false,
    refreshing: false,
    submitting: false,
    pickerOpen: false,
    pickerSize: 'small',
    confirmOpen: false
  };

  function getSantaClient() {
    if (sbClient) return sbClient;
    if (!window.supabase || typeof window.supabase.createClient !== 'function') return null;
    sbClient = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
        flowType: 'pkce'
      }
    });
    return sbClient;
  }

  function discordNameOf(user) {
    if (!user) return '';
    var m = user.user_metadata || {};
    return m.global_name || m.full_name || m.name || m.user_name || user.email || (lang === 'by' ? 'Гулец' : 'Игрок');
  }

  function normalizeBox(b) {
    return {
      id: b.id,
      slug: b.slug || '',
      name: b.name || '',
      size_label: b.size_label || 'small',
      scale: Number(b.scale) || 1,
      accent: b.accent || '#5865F2',
      ribbon: b.ribbon || '#ffffff',
      model_url: b.model_url || '',
      sort_order: b.sort_order
    };
  }

  function getSelectedBox() {
    if (!santa.boxes.length) return null;
    for (var i = 0; i < santa.boxes.length; i++) {
      if (santa.boxes[i].id === santa.selectedBoxId) return santa.boxes[i];
    }
    return santa.boxes[0];
  }

  function santaSizeLabel(code) {
    var map = (T.santa && T.santa.sizes) || {};
    return map[code] || code || '';
  }

  function formatSantaDate(value) {
    try {
      return new Intl.DateTimeFormat(lang === 'by' ? 'be-BY' : 'ru-RU', {
        day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit'
      }).format(new Date(value));
    } catch (e) {
      return String(value || '');
    }
  }

  function initSanta() {
    if (santa.inited) return;
    santa.inited = true;
    var client = getSantaClient();
    if (!client) {
      santa.loading = false;
      santa.error = t('santa.auth.sessionError');
      renderSantaLetter();
      return;
    }
    santa.loading = true;
    renderSantaLetter();

    client.auth.getSession().then(function (res) {
      if (res && res.error) {
        santa.loading = false;
        santa.error = t('santa.auth.sessionError');
        renderSantaLetter();
        return;
      }
      applySantaSession(res && res.data ? res.data.session : null);
    }).catch(function () {
      santa.loading = false;
      santa.error = t('santa.auth.sessionError');
      renderSantaLetter();
    });

    try {
      client.auth.onAuthStateChange(function (event, session) {
        // Supabase не рекомендует вызывать async-запросы прямо в колбэке
        setTimeout(function () { applySantaSession(session); }, 0);
      });
    } catch (e) { /* noop */ }
  }

  function applySantaSession(session) {
    var user = session && session.user ? session.user : null;
    var prevId = santa.user ? santa.user.id : null;
    santa.session = session || null;
    santa.user = user;

    if (!user) {
      santa.loading = false;
      santa.letter = null;
      santa.boxes = [];
      santa.boxesLoaded = false;
      santa.selectedBoxId = null;
      santa.error = '';
      santa.notice = '';
      santa.pickerOpen = false;
      santa.confirmOpen = false;
      closeBoxPicker();
      closeConfirm();
      renderSantaLetter();
      return;
    }

    santa.loading = true;
    santa.error = '';
    santa.notice = '';
    if (prevId !== user.id) {
      santa.letter = null;
      santa.nickname = '';
      santa.message = '';
      santa.wishType = 'item';
      santa.selectedBoxId = null;
      santa.boxes = [];
      santa.boxesLoaded = false;
    }
    renderSantaLetter();
    loadSantaBoxes();
    loadSantaLetter();
  }

  function loadSantaBoxes() {
    var client = getSantaClient();
    if (!client || !santa.user) return;
    client.from('santa_gift_boxes')
      .select('id,slug,name,size_label,scale,accent,ribbon,model_url,byte_size,sort_order,is_active')
      .eq('is_active', true)
      .order('sort_order', { ascending: true })
      .then(function (res) {
        santa.boxesLoaded = true;
        santa.boxes = (!res.error && res.data) ? res.data.map(normalizeBox) : [];
        var hasSelected = false;
        for (var i = 0; i < santa.boxes.length; i++) {
          if (santa.boxes[i].id === santa.selectedBoxId) hasSelected = true;
        }
        if (!hasSelected) {
          if (santa.letter && santa.letter.gift_box_id) {
            santa.selectedBoxId = santa.letter.gift_box_id;
          } else {
            santa.selectedBoxId = santa.boxes.length ? santa.boxes[0].id : null;
          }
        }
        var sel = getSelectedBox();
        if (sel) santa.pickerSize = sel.size_label || 'small';
        renderSantaLetter();
        if (santa.pickerOpen) renderBoxPicker();
      }).catch(function () {
        santa.boxesLoaded = true;
        santa.boxes = [];
        renderSantaLetter();
      });
  }

  function loadSantaLetter(opts) {
    var client = getSantaClient();
    if (!client || !santa.user) return;
    var uid = santa.user.id;
    var silent = !!(opts && opts.silent);
    if (!silent) {
      santa.loading = true;
      renderSantaLetter();
    }

    function query(fields) {
      return client.from('santa_letters').select(fields).eq('user_id', uid).maybeSingle();
    }

    query(SANTA_FIELDS).then(function (res) {
      if (res.error && res.error.code === '42703') return query(SANTA_FIELDS_BASIC);
      return res;
    }).then(function (res) {
      if (!santa.user || santa.user.id !== uid) return;
      santa.loading = false;
      if (res.error) {
        santa.error = t('santa.auth.loadLetterError');
        santa.letter = null;
      } else {
        santa.letter = res.data || null;
        if (santa.letter) {
          santa.nickname = santa.letter.minecraft_nick || '';
          santa.message = santa.letter.message || '';
          santa.wishType = santa.letter.wish_type || 'item';
          if (santa.letter.gift_box_id) santa.selectedBoxId = santa.letter.gift_box_id;
        }
      }
      renderSantaLetter();
      if (santa.pickerOpen) renderBoxPicker();
    }).catch(function () {
      santa.loading = false;
      santa.error = t('santa.auth.loadLetterError');
      renderSantaLetter();
    });
  }

  function refreshSantaLetter() {
    if (santa.refreshing) return;
    var client = getSantaClient();
    if (!client || !santa.user) return;
    var uid = santa.user.id;
    santa.refreshing = true;
    santa.error = '';
    renderSantaLetter();

    function query(fields) {
      return client.from('santa_letters').select(fields).eq('user_id', uid).maybeSingle();
    }

    query(SANTA_FIELDS).then(function (res) {
      if (res.error && res.error.code === '42703') return query(SANTA_FIELDS_BASIC);
      return res;
    }).then(function (res) {
      if (!santa.user || santa.user.id !== uid) return;
      santa.refreshing = false;
      if (res.error) santa.error = t('santa.auth.refreshError');
      else if (res.data) santa.letter = res.data;
      renderSantaLetter();
    }).catch(function () {
      santa.refreshing = false;
      santa.error = t('santa.auth.refreshError');
      renderSantaLetter();
    });
  }

  function renderSantaLetter() {
    var box = $('#santa-letter-body');
    if (!box) return;
    var S = T.santa || {};
    var A = S.auth || {};
    var html = '';

    if (!santa.user) {
      if (santa.loading) {
        html = '<div class="santa-state"><span class="spinner"></span><p>' + esc(A.checking || '') + '</p></div>';
      } else {
        html = '<div class="santa-login">' +
          '<div class="santa-login__icon" aria-hidden="true">' + brandSvg('discord', 30) + '</div>' +
          '<b>' + esc(S.loginTitle || '') + '</b>' +
          '<p>' + esc(S.loginDesc || '') + '</p>' +
          (santa.error ? '<p class="santa-alert santa-alert--error">' + esc(santa.error) + '</p>' : '') +
          '<button class="btn btn--primary btn--wide" type="button" data-santa-action="login"' + (santa.signingIn ? ' disabled' : '') + '>' +
            esc(santa.signingIn ? (A.opening || '') : (S.login || '')) +
          '</button>' +
          '<p class="santa-login__note">' + esc(S.loginNote || '') + '</p>' +
          '</div>';
      }
    } else if (santa.loading) {
      html = '<div class="santa-state"><span class="spinner"></span><p>' + esc(A.loading || '') + '</p></div>';
    } else if (santa.letter) {
      html = renderSantaSealed();
    } else {
      html = renderSantaForm();
    }

    box.innerHTML = html;

    if (santa.user && !santa.loading && !santa.letter) {
      var msg = $('#santa-message');
      if (msg) msg.value = santa.message;
      var nick = $('#santa-nick');
      if (nick) nick.value = santa.nickname;
      updateSantaCount();
    }
  }

  function updateSantaCount() {
    var el = $('#santa-count');
    var msg = $('#santa-message');
    if (el && msg) el.textContent = msg.value.length + '/1500';
  }

  function renderSantaForm() {
    var S = T.santa || {};
    var F = S.form || {};
    var choices = F.wishChoices || [];
    var wishIcons = { item: 'gift', mechanic: 'bulb', surprise: 'mail' };
    var box = getSelectedBox();
    var boxHtml = '';

    if (box) {
      boxHtml = '<div class="santa-packaging">' +
        '<button class="santa-packaging__swatch" type="button" data-santa-action="open-picker" aria-label="' + esc(F.change || '') + '" style="background: linear-gradient(135deg, ' + esc(box.accent) + ' 0 50%, ' + esc(box.ribbon) + ' 50% 100%);">' +
          strokeSvg('gift', 18) +
        '</button>' +
        '<div class="santa-packaging__info">' +
          '<span>' + esc(F.packaging || '') + '</span>' +
          '<b>' + esc(box.name) + ' · ' + esc(santaSizeLabel(box.size_label).toLowerCase()) + '</b>' +
        '</div>' +
        '<button class="santa-link-btn" type="button" data-santa-action="open-picker">' + esc(F.change || '') + '</button>' +
      '</div>';
    } else if (!santa.boxesLoaded) {
      boxHtml = '<div class="santa-packaging santa-packaging--empty"><span class="spinner spinner--sm"></span><span>' + esc(F.packagingLoading || '') + '</span></div>';
    } else {
      boxHtml = '<div class="santa-packaging santa-packaging--empty"><span>' + esc(F.packagingEmpty || '') + '</span></div>';
    }

    return '<div class="santa-form">' +
      '<div class="santa-account">' +
        '<span class="santa-account__icon" aria-hidden="true">' + brandSvg('discord', 18) + '</span>' +
        '<div class="santa-account__info">' +
          '<span>Discord</span>' +
          '<b>' + esc(discordNameOf(santa.user)) + '</b>' +
        '</div>' +
        '<button class="santa-link-btn santa-link-btn--muted" type="button" data-santa-action="logout">' +
          strokeSvg('logout', 14) + '<span>' + esc(F.logout || '') + '</span>' +
        '</button>' +
      '</div>' +
      (santa.notice ? '<p class="santa-alert santa-alert--ok">' + esc(santa.notice) + '</p>' : '') +
      (santa.error ? '<p class="santa-alert santa-alert--error">' + esc(santa.error) + '</p>' : '') +
      '<label class="santa-field">' +
        '<span class="santa-field__label">' + esc(F.nicknameLabel || '') + '</span>' +
        '<input class="santa-input' + (santa.nicknameError ? ' santa-input--error' : '') + '" id="santa-nick" type="text" autocomplete="off" spellcheck="false" maxlength="16" placeholder="' + esc(F.nicknamePlaceholder || '') + '" value="' + esc(santa.nickname) + '">' +
        (santa.nicknameError ? '<span class="santa-field__error">' + esc((S.auth && S.auth.nicknameError) || '') + '</span>' : '') +
      '</label>' +
      '<fieldset class="santa-wish">' +
        '<legend class="santa-field__label">' + esc(F.letterTopic || '') + '</legend>' +
        '<div class="santa-wish__grid">' +
        choices.map(function (c) {
          var active = santa.wishType === c.value;
          return '<button class="santa-wish__card' + (active ? ' santa-wish__card--active' : '') + '" type="button" data-wish="' + esc(c.value) + '" aria-pressed="' + (active ? 'true' : 'false') + '">' +
            '<span class="santa-wish__top">' +
              '<span class="santa-wish__icon">' + strokeSvg(wishIcons[c.value] || 'gift', 16) + '</span>' +
              '<span class="santa-wish__check">' + (active ? strokeSvg('check', 12) : '') + '</span>' +
            '</span>' +
            '<b>' + esc(c.title) + '</b>' +
            '<span class="santa-wish__desc">' + esc(c.description) + '</span>' +
            '</button>';
        }).join('') +
        '</div>' +
      '</fieldset>' +
      '<label class="santa-field">' +
        '<span class="santa-field__row"><span class="santa-field__label">' + esc(F.messageLabel || '') + '</span><span class="santa-count" id="santa-count">' + santa.message.length + '/1500</span></span>' +
        '<textarea class="santa-textarea' + (santa.messageError ? ' santa-input--error' : '') + '" id="santa-message" maxlength="1500" rows="6"></textarea>' +
        '<span class="santa-field__hint">' + esc(F.messageHint || '') + '</span>' +
        (santa.messageError ? '<span class="santa-field__error">' + esc((S.auth && S.auth.messageError) || '') + '</span>' : '') +
      '</label>' +
      boxHtml +
      '<button class="btn btn--primary btn--wide santa-submit" type="button" data-santa-action="submit"' + (santa.submitting ? ' disabled' : '') + '>' +
        strokeSvg('send', 16) + '<span>' + esc(santa.submitting ? (F.submitting || '') : (F.submit || '')) + '</span>' +
      '</button>' +
    '</div>';
  }

  function renderSantaSealed() {
    var S = T.santa || {};
    var L = santa.letter || {};
    var Z = S.sealed || {};
    var status = L.review_status || 'pending';
    var statusMap = {
      pending: { title: Z.statusPendingTitle, desc: Z.statusPendingDescription },
      gift: { title: Z.statusGiftTitle, desc: Z.statusGiftDescription },
      coal: { title: Z.statusCoalTitle, desc: Z.statusCoalDescription },
      idea_approved: { title: Z.statusIdeaTitle, desc: Z.statusIdeaDescription }
    };
    var st = statusMap[status] || statusMap.pending;
    var desc = st.desc;
    if (status === 'pending' && L.wish_type === 'mechanic') desc = Z.mechanicPending || desc;

    var box = null;
    if (L.gift_box_id) {
      for (var i = 0; i < santa.boxes.length; i++) {
        if (santa.boxes[i].id === L.gift_box_id) box = santa.boxes[i];
      }
    }
    var boxName = box ? box.name : (L.gift_box_name || '');
    var boxText = boxName ? (boxName + (box ? ' · ' + santaSizeLabel(box.size_label).toLowerCase() : '')) : (Z.notChosen || '');

    return '<div class="santa-sealed">' +
      '<div class="santa-account">' +
        '<span class="santa-account__icon" aria-hidden="true">' + brandSvg('discord', 18) + '</span>' +
        '<div class="santa-account__info">' +
          '<span>' + esc(Z.sentFromDiscord || '') + '</span>' +
          '<b>' + esc(discordNameOf(santa.user)) + '</b>' +
        '</div>' +
        '<button class="santa-link-btn santa-link-btn--muted" type="button" data-santa-action="logout">' +
          strokeSvg('logout', 14) + '<span>' + esc(Z.logout || '') + '</span>' +
        '</button>' +
      '</div>' +
      (santa.notice ? '<p class="santa-alert santa-alert--ok">' + esc(santa.notice) + '</p>' : '') +
      (santa.error ? '<p class="santa-alert santa-alert--error">' + esc(santa.error) + '</p>' : '') +
      '<div class="santa-status santa-status--' + esc(status) + '">' +
        '<span class="santa-status__badge">' + esc((S.reviewStatuses && S.reviewStatuses[status]) || '') + '</span>' +
        '<b>' + esc(st.title || '') + '</b>' +
        '<p>' + esc(desc || '') + '</p>' +
      '</div>' +
      '<div class="santa-letter-card">' +
        '<span class="santa-letter-card__kicker">' + esc(Z.letter || '') + '</span>' +
        '<b class="santa-letter-card__nick">' + esc(L.minecraft_nick || '') + '</b>' +
        '<span class="santa-letter-card__meta">' + esc(formatSantaDate(L.created_at)) + ' · ' + esc((S.wishTypes && S.wishTypes[L.wish_type]) || L.wish_type || '') + '</span>' +
        '<p class="santa-letter-card__text">' + esc(L.message || '') + '</p>' +
        '<p class="santa-letter-card__pack">' + esc(Z.packaging || '') + ' ' + esc(boxText) + '</p>' +
        (L.admin_note ? '<div class="santa-letter-card__note"><b>' + esc(Z.adminNote || '') + '</b><p>' + esc(L.admin_note) + '</p></div>' : '') +
        (L.decided_at ? '<p class="santa-letter-card__decided">' + esc(String(Z.decidedAt || '').replace('{date}', formatSantaDate(L.decided_at))) + '</p>' : '') +
      '</div>' +
      '<button class="btn btn--ghost btn--wide santa-refresh" type="button" data-santa-action="refresh"' + (santa.refreshing ? ' disabled' : '') + '>' +
        strokeSvg('refresh', 16) + '<span>' + esc(Z.refresh || '') + '</span>' +
      '</button>' +
    '</div>';
  }

  function renderBoxPicker() {
    var S = T.santa || {};
    var P = S.packagingPanel || {};
    var K = S.picker || {};
    var title = $('#box-modal-title');
    var body = $('#box-modal-body');
    if (!title || !body) return;

    title.textContent = P.changeTitle || '';
    destroyBoxViewer();
    var box = getSelectedBox();
    var sizes = K.sizes || [];
    var currentSize = santa.pickerSize || (box ? box.size_label : 'small');
    var list = santa.boxes.filter(function (b) { return b.size_label === currentSize; });
    if (box && box.size_label !== currentSize && list.length) box = list[0];
    var html = '';

    if (box) {
      html += '<div class="box-preview">' +
        '<div class="box-preview__visual" id="box-preview-3d" data-accent="' + esc(box.accent) + '" data-ribbon="' + esc(box.ribbon) + '" style="background: linear-gradient(135deg, ' + esc(box.accent) + ' 0 50%, ' + esc(box.ribbon) + ' 50% 100%);">' +
          '<span class="box-preview__gift">' + strokeSvg('gift', 54) + '</span>' +
        '</div>' +
        '<b>' + esc(box.name) + '</b>' +
        '<span>' + esc(String(K.sizeCaption || '{size}').replace('{size}', santaSizeLabel(box.size_label).toLowerCase())) + '</span>' +
      '</div>';
    }

    html += '<div class="box-sizes">' + sizes.map(function (s) {
      var active = s.value === currentSize;
      return '<button class="box-sizes__btn' + (active ? ' box-sizes__btn--active' : '') + '" type="button" data-picker-size="' + esc(s.value) + '">' + esc(s.label) + '</button>';
    }).join('') + '</div>';

    if (!santa.boxesLoaded) {
      html += '<div class="santa-state santa-state--sm"><span class="spinner"></span><p>' + esc((S.form && S.form.packagingLoading) || '') + '</p></div>';
    } else if (!list.length) {
      html += '<p class="box-empty">' + esc(K.empty || '') + '</p>';
    } else {
      html += '<div class="box-grid">' + list.map(function (b) {
        var active = b.id === santa.selectedBoxId;
        return '<button class="box-card' + (active ? ' box-card--active' : '') + '" type="button" data-box-id="' + esc(b.id) + '">' +
          '<span class="box-card__swatch" style="background: linear-gradient(135deg, ' + esc(b.accent) + ' 0 50%, ' + esc(b.ribbon) + ' 50% 100%);"></span>' +
          '<span class="box-card__name">' + esc(b.name) + '</span>' +
          (active ? '<span class="box-card__check">' + strokeSvg('check', 14) + '</span>' : '') +
          '</button>';
      }).join('') + '</div>';
    }

    body.innerHTML = html;
    var modal = $('#box-modal');
    if (modal) {
      modal.classList.add('modal--open');
      modal.setAttribute('aria-hidden', 'false');
    }
    document.body.style.overflow = 'hidden';
    if (box) mountBoxViewer(box);
  }

  function closeBoxPicker() {
    santa.pickerOpen = false;
    destroyBoxViewer();
    var modal = $('#box-modal');
    if (modal) {
      modal.classList.remove('modal--open');
      modal.setAttribute('aria-hidden', 'true');
    }
    if (!santa.confirmOpen) document.body.style.overflow = '';
  }

  /* ---------- 3D-превью коробки (three.js, как на сайте) ---------- */

  var boxViewer = null;
  var threePromise = null;

  function loadScriptOnce(src, done) {
    var existing = document.querySelector('script[data-src="' + src + '"]');
    if (existing) {
      if (existing.getAttribute('data-loaded') === '1') done();
      else existing.addEventListener('load', function () { done(); });
      return;
    }
    var s = document.createElement('script');
    s.src = src;
    s.async = true;
    s.setAttribute('data-src', src);
    s.addEventListener('load', function () { s.setAttribute('data-loaded', '1'); done(); });
    s.addEventListener('error', function () { done(); });
    document.head.appendChild(s);
  }

  function ensureThree(done) {
    if (window.THREE && window.THREE.GLTFLoader) { done(true); return; }
    if (threePromise) { threePromise.push(done); return; }
    threePromise = [done];
    loadScriptOnce('js/vendor/three.min.js', function () {
      if (!window.THREE) {
        var q = threePromise; threePromise = null;
        q.forEach(function (cb) { cb(false); });
        return;
      }
      loadScriptOnce('js/vendor/GLTFLoader.js', function () {
        var q = threePromise; threePromise = null;
        var ok = !!(window.THREE && window.THREE.GLTFLoader);
        q.forEach(function (cb) { cb(ok); });
      });
    });
  }

  function boxModelUrl(box) {
    var url = box && box.model_url ? String(box.model_url) : '';
    if (!url) return '';
    var name = url.split('?')[0].split('/').pop();
    if (/^[A-Za-z0-9_-]+\.glb$/.test(name)) return 'assets/santa/boxes/' + name;
    return url;
  }

  function destroyBoxViewer() {
    if (!boxViewer) return;
    var v = boxViewer;
    boxViewer = null;
    if (v.raf) cancelAnimationFrame(v.raf);
    try { v.renderer.dispose(); } catch (e) { /* noop */ }
    try { if (v.canvas && v.canvas.parentNode) v.canvas.parentNode.removeChild(v.canvas); } catch (e) { /* noop */ }
  }

  function mountBoxViewer(box) {
    var host = $('#box-preview-3d');
    if (!host || !box) return;
    var url = boxModelUrl(box);
    if (!url) return;
    ensureThree(function (ok) {
      if (!ok) return;
      var el = $('#box-preview-3d');
      if (!el || el !== host || !santa.pickerOpen) return;
      startBoxViewer(el, url, box);
    });
  }

  function startBoxViewer(host, url, box) {
    var THREE = window.THREE;
    if (!THREE || !THREE.GLTFLoader) return;
    var w = host.clientWidth || 220;
    var h = host.clientHeight || Math.round(w * 0.82);
    var renderer;
    try {
      renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, powerPreference: 'high-performance' });
    } catch (e) {
      return;
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.6));
    renderer.setSize(w, h, false);
    if (THREE.sRGBEncoding) renderer.outputEncoding = THREE.sRGBEncoding;
    var canvas = renderer.domElement;
    canvas.style.width = '100%';
    canvas.style.height = '100%';
    canvas.style.display = 'block';
    canvas.style.touchAction = 'pan-y';
    canvas.style.cursor = 'grab';
    canvas.style.position = 'relative';
    canvas.style.zIndex = '1';

    var scene = new THREE.Scene();
    var camera = new THREE.PerspectiveCamera(27, w / h, 0.1, 40);
    camera.position.set(3.15, 2.45, 4.75);
    camera.lookAt(0, 0.64, 0);
    camera.updateProjectionMatrix();

    scene.add(new THREE.HemisphereLight(0xfff7ea, 0x1a2233, 1.25));
    var d1 = new THREE.DirectionalLight(0xfff4e2, 2.2); d1.position.set(4, 6, 4); scene.add(d1);
    var d2 = new THREE.DirectionalLight(0xcfd8ff, 0.9); d2.position.set(-4, 3, -2); scene.add(d2);
    var p1 = new THREE.PointLight(0xffd9b0, 2.4, 12); p1.position.set(-3, 1.8, 3); scene.add(p1);

    var group = new THREE.Group();
    scene.add(group);

    var state = {
      renderer: renderer,
      canvas: canvas,
      raf: 0,
      targetRot: 0,
      pausedUntil: 0,
      drag: null,
      disposed: false
    };
    boxViewer = state;

    var clock = new THREE.Clock();
    function tick() {
      if (boxViewer !== state) return;
      var dt = Math.min(clock.getDelta(), 0.05);
      if (performance.now() > state.pausedUntil) state.targetRot += 0.26 * dt;
      if (THREE.MathUtils && THREE.MathUtils.damp) {
        group.rotation.y = THREE.MathUtils.damp(group.rotation.y, state.targetRot, 7, dt);
      } else {
        group.rotation.y += (state.targetRot - group.rotation.y) * Math.min(1, dt * 7);
      }
      renderer.render(scene, camera);
      state.raf = requestAnimationFrame(tick);
    }

    canvas.addEventListener('pointerdown', function (e) {
      if (e.button !== undefined && e.button !== 0) return;
      state.drag = { x: e.clientX };
      state.pausedUntil = performance.now() + 6000;
      try { canvas.setPointerCapture(e.pointerId); } catch (err) { /* noop */ }
      canvas.style.cursor = 'grabbing';
    });
    canvas.addEventListener('pointermove', function (e) {
      if (!state.drag) return;
      state.targetRot += (e.clientX - state.drag.x) * 0.012;
      state.drag.x = e.clientX;
    });
    function endDrag() {
      if (!state.drag) return;
      state.drag = null;
      state.pausedUntil = performance.now() + 2400;
      canvas.style.cursor = 'grab';
    }
    canvas.addEventListener('pointerup', endDrag);
    canvas.addEventListener('pointercancel', endDrag);
    canvas.addEventListener('pointerleave', endDrag);
    canvas.addEventListener('wheel', function (e) {
      state.targetRot += (e.deltaY || 0) * 0.002;
      state.pausedUntil = performance.now() + 1200;
    }, { passive: true });

    host.innerHTML = '';
    host.style.position = 'relative';
    host.appendChild(canvas);

    var loader = new THREE.GLTFLoader();
    loader.load(url, function (gltf) {
      if (boxViewer !== state) return;
      var root = gltf.scene || (gltf.scenes && gltf.scenes[0]);
      if (!root) return;
      root.traverse(function (o) {
        if (!o.isMesh) return;
        var mats = Array.isArray(o.material) ? o.material : [o.material];
        for (var i = 0; i < mats.length; i++) {
          var m = mats[i];
          if (!m) continue;
          if (m.map) {
            if (THREE.sRGBEncoding) m.map.encoding = THREE.sRGBEncoding;
            m.map.anisotropy = 4;
            m.map.needsUpdate = true;
          }
          m.needsUpdate = true;
        }
      });
      var bounds = new THREE.Box3().setFromObject(root);
      var size = new THREE.Vector3();
      var center = new THREE.Vector3();
      bounds.getSize(size);
      bounds.getCenter(center);
      var maxDim = Math.max(size.x, size.y, size.z) || 1;
      var scale = (1.5 / maxDim) * (Number(box.scale) || 1);
      root.scale.setScalar(scale);
      root.position.set(-center.x * scale, -bounds.min.y * scale, -center.z * scale);
      group.add(root);
      host.style.background = 'none';
      host.style.boxShadow = 'inset 0 0 0 1px rgba(255, 255, 255, 0.06)';
      tick();
    }, undefined, function () {
      // модель не загрузилась — остаётся градиентная заглушка
      if (boxViewer === state) {
        try { if (canvas.parentNode) canvas.parentNode.removeChild(canvas); } catch (e) { /* noop */ }
        boxViewer = null;
      }
    });
  }

  function openConfirm() {
    var F = (T.santa && T.santa.form) || {};
    var modal = $('#confirm-modal');
    if (!modal) return;
    var title = $('#confirm-title');
    var text = $('#confirm-text');
    var no = $('#confirm-no');
    var yes = $('#confirm-yes');
    if (title) title.textContent = F.confirmTitle || '';
    if (text) text.textContent = F.confirmText || '';
    if (no) no.textContent = F.confirmNo || '';
    if (yes) yes.textContent = F.confirmYes || '';
    santa.confirmOpen = true;
    modal.classList.add('modal--open');
    modal.setAttribute('aria-hidden', 'false');
    document.body.style.overflow = 'hidden';
  }

  function closeConfirm() {
    santa.confirmOpen = false;
    var modal = $('#confirm-modal');
    if (modal) {
      modal.classList.remove('modal--open');
      modal.setAttribute('aria-hidden', 'true');
    }
    if (!santa.pickerOpen) document.body.style.overflow = '';
  }

  function startSantaLogin() {
    if (santa.signingIn) return;
    var client = getSantaClient();
    if (!client) {
      santa.error = t('santa.auth.discordOpenError');
      renderSantaLetter();
      return;
    }
    santa.signingIn = true;
    santa.error = '';
    renderSantaLetter();

    var redirect = window.location.origin + window.location.pathname;
    client.auth.signInWithOAuth({ provider: 'discord', options: { redirectTo: redirect } }).then(function (res) {
      if (res && res.error) {
        santa.signingIn = false;
        santa.error = t('santa.auth.discordOpenError');
        renderSantaLetter();
      }
    }).catch(function () {
      santa.signingIn = false;
      santa.error = t('santa.auth.discordOpenError');
      renderSantaLetter();
    });
  }

  function startSantaLogout() {
    if (santa.signingOut) return;
    var client = getSantaClient();
    if (!client) return;
    santa.signingOut = true;
    santa.error = '';
    client.auth.signOut().then(function (res) {
      santa.signingOut = false;
      if (res && res.error) {
        santa.error = t('santa.auth.signOutError');
        renderSantaLetter();
      } else {
        applySantaSession(null);
      }
    }).catch(function () {
      santa.signingOut = false;
      santa.error = t('santa.auth.signOutError');
      renderSantaLetter();
    });
  }

  function submitSanta() {
    if (!santa.user) {
      santa.error = t('santa.auth.loginFirst');
      renderSantaLetter();
      return;
    }
    var nick = String(santa.nickname || '').trim();
    var msg = String(santa.message || '').trim();
    santa.nicknameError = !/^[A-Za-z0-9_]{3,16}$/.test(nick);
    santa.messageError = msg.length < 20 || msg.length > 1500;
    santa.error = '';
    santa.notice = '';
    if (santa.nicknameError || santa.messageError) {
      renderSantaLetter();
      return;
    }
    santa.nickname = nick;
    santa.message = msg;
    openConfirm();
  }

  function confirmSantaSend() {
    if (santa.submitting) return;
    var client = getSantaClient();
    if (!client || !santa.user) return;
    var uid = santa.user.id;
    closeConfirm();
    santa.submitting = true;
    santa.error = '';
    santa.notice = '';
    renderSantaLetter();

    var box = getSelectedBox();
    var payload = {
      user_id: uid,
      minecraft_nick: santa.nickname.trim(),
      wish_type: santa.wishType,
      message: santa.message.trim()
    };
    if (box) {
      payload.gift_box_name = box.name;
      payload.gift_box_id = box.id;
    }

    // Как на сайте: сначала пробуем расширенный набор полей (с коробкой),
    // при отсутствии колонок — базовый insert без gift_box_*.
    function insert(fields, withBox) {
      var p = {};
      for (var k in payload) {
        if (Object.prototype.hasOwnProperty.call(payload, k)) p[k] = payload[k];
      }
      if (!withBox) {
        delete p.gift_box_id;
        delete p.gift_box_name;
      }
      return client.from('santa_letters').insert(p).select(fields).single();
    }

    insert(SANTA_FIELDS, true).then(function (res) {
      if (res.error && res.error.code === '42703') return insert(SANTA_FIELDS_BASIC, false);
      return res;
    }).then(function (res) {
      if (!santa.user || santa.user.id !== uid) return;
      santa.submitting = false;
      if (res.error) {
        if (res.error.code === '23505') {
          santa.notice = t('santa.auth.duplicateNotice');
          loadSantaLetter({ silent: true });
        } else {
          console.warn('[santa] letter insert failed', JSON.stringify({ code: res.error.code, message: res.error.message, details: res.error.details, hint: res.error.hint }));
          santa.error = t('santa.auth.submitError');
          renderSantaLetter();
        }
        return;
      }
      santa.letter = res.data || null;
      santa.notice = t('santa.auth.savedNotice');
      renderSantaLetter();
    }).catch(function (err) {
      console.warn('[santa] letter insert threw', err);
      santa.submitting = false;
      santa.error = t('santa.auth.submitError');
      renderSantaLetter();
    });
  }

  function bindSanta() {
    document.addEventListener('click', function (e) {
      var target = e.target && e.target.closest ? e.target.closest('[data-santa-action]') : null;
      if (target) {
        var action = target.getAttribute('data-santa-action');
        if (action === 'login') { hapticImpact('light'); startSantaLogin(); }
        else if (action === 'logout') { hapticImpact('light'); startSantaLogout(); }
        else if (action === 'submit') { hapticImpact('light'); submitSanta(); }
        else if (action === 'confirm-send') { hapticImpact('medium'); confirmSantaSend(); }
        else if (action === 'open-picker') { hapticImpact('light'); santa.pickerOpen = true; renderBoxPicker(); }
        else if (action === 'close-picker') { hapticImpact('light'); closeBoxPicker(); }
        else if (action === 'close-confirm') { hapticImpact('light'); closeConfirm(); }
        else if (action === 'refresh') { hapticImpact('light'); refreshSantaLetter(); }
        return;
      }

      var wish = e.target && e.target.closest ? e.target.closest('[data-wish]') : null;
      if (wish) {
        santa.wishType = wish.getAttribute('data-wish');
        hapticImpact('light');
        renderSantaLetter();
        return;
      }

      var sizeBtn = e.target && e.target.closest ? e.target.closest('[data-picker-size]') : null;
      if (sizeBtn) {
        santa.pickerSize = sizeBtn.getAttribute('data-picker-size');
        hapticImpact('light');
        renderBoxPicker();
        return;
      }

      var boxCard = e.target && e.target.closest ? e.target.closest('[data-box-id]') : null;
      if (boxCard) {
        santa.selectedBoxId = boxCard.getAttribute('data-box-id');
        var sel = getSelectedBox();
        if (sel) santa.pickerSize = sel.size_label || santa.pickerSize;
        hapticImpact('light');
        closeBoxPicker();
        renderSantaLetter();
      }
    });

    document.addEventListener('input', function (e) {
      var tgt = e.target;
      if (!tgt) return;
      if (tgt.id === 'santa-nick') {
        santa.nickname = tgt.value;
        if (santa.nicknameError) santa.nicknameError = false;
      } else if (tgt.id === 'santa-message') {
        santa.message = tgt.value;
        if (santa.messageError) santa.messageError = false;
        updateSantaCount();
      }
    });

    document.addEventListener('keydown', function (e) {
      if (e.key !== 'Escape') return;
      if (santa.confirmOpen) closeConfirm();
      else if (santa.pickerOpen) closeBoxPicker();
    });
  }

  function renderSocials() {
    var box = $('#socials-list');
    if (!box || !SH.socials) return;
    var descMap = (T.community && T.community.socialDesc) || {};
    box.innerHTML = SH.socials.map(function (s) {
      return '<button class="social-row" type="button" data-link="' + esc(s.url) + '">' +
        '<span class="social-row__icon social-row__icon--' + esc(s.icon) + '">' + brandSvg(s.icon, 21) + '</span>' +
        '<span class="social-row__body">' +
        '<span class="social-row__name">' + esc(s.name) + '</span>' +
        '<span class="social-row__desc">' + esc(descMap[s.icon] || '') + '</span>' +
        '<span class="social-row__handle">' + esc(s.handle) + '</span>' +
        '</span>' +
        '<span class="social-row__arrow">' + strokeSvg('arrowRight', 18) + '</span>' +
        '</button>';
    }).join('');
  }

  function galleryAlt(i) {
    var tpl = (T.gallery && T.gallery.alt) || '{n}';
    return tpl.replace('{n}', pad2(i + 1));
  }

  function renderGallery() {
    var box = $('#gallery-grid');
    if (!box || !SH.gallery) return;
    box.innerHTML = SH.gallery.map(function (src, i) {
      var alt = galleryAlt(i);
      return '<button class="gallery__item" type="button" data-index="' + i + '" aria-label="' + esc(alt) + '">' +
        '<img src="' + esc(src) + '" alt="' + esc(alt) + '" loading="lazy">' +
        '</button>';
    }).join('');
  }

  function bindGallery() {
    var box = $('#gallery-grid');
    if (!box) return;
    box.onclick = function (e) {
      var item = e.target && e.target.closest ? e.target.closest('.gallery__item') : null;
      if (!item) return;
      hapticImpact('light');
      openViewer(parseInt(item.getAttribute('data-index'), 10) || 0);
    };
  }

  /* ---------- Аккордеоны ---------- */

  function buildAccordion(container, items) {
    if (!container) return;
    container.innerHTML = (items || []).map(function (item, i) {
      return '<div class="acc-item" data-i="' + i + '">' +
        '<button class="acc-item__trigger" type="button" aria-expanded="false">' +
        '<span>' + esc(item.question) + '</span>' +
        '<span class="acc-item__chevron">' + strokeSvg('chevron', 18) + '</span>' +
        '</button>' +
        '<div class="acc-item__panel"><div class="acc-item__panel-inner">' + esc(item.answer) + '</div></div>' +
        '</div>';
    }).join('');

    // onclick (не addEventListener) — чтобы перерисовка при смене языка не плодила обработчики
    container.onclick = function (e) {
      var trigger = e.target && e.target.closest ? e.target.closest('.acc-item__trigger') : null;
      if (!trigger) return;

      var itemEl = trigger.parentElement;
      var panel = itemEl.querySelector('.acc-item__panel');
      var isOpen = itemEl.classList.contains('acc-item--open');

      $all('.acc-item--open', container).forEach(function (other) {
        if (other === itemEl) return;
        other.classList.remove('acc-item--open');
        other.querySelector('.acc-item__trigger').setAttribute('aria-expanded', 'false');
        other.querySelector('.acc-item__panel').style.maxHeight = '0px';
      });

      if (isOpen) {
        itemEl.classList.remove('acc-item--open');
        trigger.setAttribute('aria-expanded', 'false');
        panel.style.maxHeight = '0px';
      } else {
        itemEl.classList.add('acc-item--open');
        trigger.setAttribute('aria-expanded', 'true');
        panel.style.maxHeight = panel.scrollHeight + 'px';
        hapticImpact('light');
      }
    };
  }

  /* ---------- Просмотрщик галереи ---------- */

  var viewer = { open: false, index: 0, list: null };
  var viewerEl, viewerImg, viewerCounter;
  var touchStartX = 0;

  function viewerItems() {
    return (viewer.list && viewer.list.length) ? viewer.list : (SH.gallery || []);
  }

  function renderViewer() {
    var list = viewerItems();
    if (!list[viewer.index]) return;
    viewerImg.src = list[viewer.index];
    viewerImg.alt = viewer.list ? ((T.gallery && T.gallery.title) || 'GlobalCommunity') : galleryAlt(viewer.index);
    viewerCounter.textContent = (viewer.index + 1) + ' / ' + list.length;
  }

  function openViewer(index, list) {
    var custom = (list && list.length) ? list : null;
    var items = custom || SH.gallery;
    if (!items || !items.length) return;
    viewer.list = custom;
    viewer.index = Math.max(0, Math.min(index, items.length - 1));
    viewer.open = true;
    renderViewer();
    viewerEl.classList.add('viewer--open');
    viewerEl.setAttribute('aria-hidden', 'false');
    document.body.style.overflow = 'hidden';
    if (inTG && tg.BackButton) {
      try {
        tg.BackButton.show();
        tg.BackButton.onClick(closeViewer);
      } catch (e) { /* noop */ }
    }
  }

  function closeViewer() {
    viewer.open = false;
    viewer.list = null;
    viewerEl.classList.remove('viewer--open');
    viewerEl.setAttribute('aria-hidden', 'true');
    document.body.style.overflow = '';
    if (inTG && tg.BackButton) {
      try { tg.BackButton.hide(); tg.BackButton.offClick(closeViewer); } catch (e) { /* noop */ }
    }
  }

  function viewerNav(dir) {
    if (!viewer.open) return;
    var list = viewerItems();
    if (!list.length) return;
    viewer.index = (viewer.index + dir + list.length) % list.length;
    renderViewer();
    hapticImpact('selection');
  }

  function bindViewer() {
    viewerEl = $('#viewer');
    viewerImg = $('#viewer-img');
    viewerCounter = $('#viewer-counter');
    if (!viewerEl) return;

    $('#viewer-close').addEventListener('click', function () {
      hapticImpact('light');
      closeViewer();
    });
    $('#viewer-prev').addEventListener('click', function () { viewerNav(-1); });
    $('#viewer-next').addEventListener('click', function () { viewerNav(1); });

    viewerEl.addEventListener('touchstart', function (e) {
      touchStartX = e.changedTouches && e.changedTouches.length ? e.changedTouches[0].clientX : 0;
    }, { passive: true });

    viewerEl.addEventListener('touchend', function (e) {
      var endX = e.changedTouches && e.changedTouches.length ? e.changedTouches[0].clientX : 0;
      var dx = endX - touchStartX;
      if (Math.abs(dx) > 50) viewerNav(dx < 0 ? 1 : -1);
    }, { passive: true });

    document.addEventListener('keydown', function (e) {
      if (!viewer.open) return;
      if (e.key === 'Escape') closeViewer();
      if (e.key === 'ArrowLeft') viewerNav(-1);
      if (e.key === 'ArrowRight') viewerNav(1);
    });
  }

  /* ---------- Переключатель языка ---------- */

  var langBtn, langMenu, langFlag, langCode;

  function renderLang() {
    if (!langBtn) return;
    var order = ['ru', 'by'];
    langFlag.innerHTML = flagSvg(lang);
    langCode.textContent = (I18N[lang] && I18N[lang].langCode) || lang.toUpperCase();

    langMenu.innerHTML = order.map(function (code) {
      var item = I18N[code];
      if (!item) return '';
      var active = code === lang;
      return '<button class="lang__opt' + (active ? ' lang__opt--active' : '') + '" type="button" role="menuitemradio" aria-checked="' + active + '" data-lang="' + code + '">' +
        '<span class="lang__opt-flag">' + flagSvg(code) + '</span>' +
        '<span class="lang__opt-name">' + esc(item.langName) + '</span>' +
        (active ? '<span class="lang__opt-check">' + strokeSvg('check', 16) + '</span>' : '') +
        '</button>';
    }).join('');
  }

  function setLangMenuOpen(open) {
    if (!langBtn || !langMenu) return;
    langMenu.hidden = !open;
    langBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
    var wrap = $('#lang');
    if (wrap) wrap.classList.toggle('lang--open', !!open);
  }

  function setLang(code, opts) {
    if (!I18N[code]) code = 'ru';
    lang = code;
    T = I18N[code];

    applyStaticTexts();
    renderPrinciples();
    renderSeasons();
    renderSocials();
    renderGallery();
    buildAccordion($('#season4-faq'), T.season && T.season.startQuestions);
    buildAccordion($('#faq-list'), T.faq && T.faq.items);
    renderSanta();
    renderSantaLetter();
    if (currentArticleKey) renderArticle();
    renderLang();
    if (viewer.open) renderViewer();
    setLangMenuOpen(false);

    try { localStorage.setItem('gc_lang', code); } catch (e) { /* noop */ }
    if (opts && opts.haptic) hapticImpact('light');
  }

  function detectLang() {
    var saved = null;
    try { saved = localStorage.getItem('gc_lang'); } catch (e) { /* noop */ }
    if (saved && I18N[saved]) return saved;

    // Язык пользователя Telegram (be / be-BY → by)
    if (inTG && tg.initDataUnsafe && tg.initDataUnsafe.user && tg.initDataUnsafe.user.language_code) {
      if (/^be/i.test(tg.initDataUnsafe.user.language_code)) return 'by';
      return 'ru';
    }
    try {
      if (/^be/i.test(navigator.language || '')) return 'by';
    } catch (e) { /* noop */ }
    return 'ru';
  }

  function bindLang() {
    langBtn = $('#lang-btn');
    langMenu = $('#lang-menu');
    langFlag = $('#lang-flag');
    langCode = $('#lang-code');
    if (!langBtn || !langMenu) return;

    langBtn.addEventListener('click', function (e) {
      e.stopPropagation();
      hapticImpact('light');
      setLangMenuOpen(langMenu.hidden);
    });

    langMenu.addEventListener('click', function (e) {
      var opt = e.target && e.target.closest ? e.target.closest('[data-lang]') : null;
      if (!opt) return;
      var code = opt.getAttribute('data-lang');
      if (code === lang) { setLangMenuOpen(false); return; }
      setLang(code, { haptic: true });
    });

    document.addEventListener('click', function (e) {
      if (langMenu.hidden) return;
      var wrap = $('#lang');
      if (wrap && !wrap.contains(e.target)) setLangMenuOpen(false);
    });

    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && !langMenu.hidden) setLangMenuOpen(false);
    });
  }

  /* ---------- Табы ---------- */

  var TAB_SCREENS = ['home', 'season', 'gallery', 'community', 'santa'];
  var ALL_SCREENS = ['home', 'season', 'article', 'gallery', 'community', 'santa'];

  function switchTab(name) {
    if (ALL_SCREENS.indexOf(name) === -1) name = 'home';

    // статья сезона — подэкран вкладки «Сезоны»
    if (name !== 'article' && (currentSeason >= 0 || currentArticleKey)) {
      currentSeason = -1;
      currentArticleKey = null;
      if (inTG && tg.BackButton) {
        try { tg.BackButton.hide(); tg.BackButton.offClick(onArticleBack); } catch (e) { /* noop */ }
      }
    }

    $all('.screen').forEach(function (s) {
      s.classList.toggle('screen--active', s.getAttribute('data-screen') === name);
    });
    var tabName = name === 'article' ? 'season' : name;
    $all('.tabbar__item').forEach(function (b) {
      b.classList.toggle('tabbar__item--active', b.getAttribute('data-tab') === tabName);
    });

    if (TAB_SCREENS.indexOf(name) !== -1) {
      try { localStorage.setItem('gc_tab', name); } catch (e) { /* noop */ }
    }
    window.scrollTo(0, 0);
  }

  function bindTabs() {
    $all('.tabbar__item').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var tab = btn.getAttribute('data-tab');
        if (!tab) return;
        hapticImpact('light');
        switchTab(tab);
      });
    });

    var articleBack = $('#article-back');
    if (articleBack) {
      articleBack.addEventListener('click', function () {
        hapticImpact('light');
        onArticleBack();
      });
    }

    var santaWrite = $('#santa-write');
    if (santaWrite) {
      santaWrite.addEventListener('click', function () {
        hapticImpact('light');
        var block = $('#santa-letter');
        if (block) block.scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
    }

    var santaHow = $('#santa-how');
    if (santaHow) {
      santaHow.addEventListener('click', function () {
        hapticImpact('light');
        var block = $('#santa-steps');
        if (block) block.scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
    }

    var aboutBtn = $('#btn-about');
    if (aboutBtn) {
      aboutBtn.addEventListener('click', function () {
        hapticImpact('light');
        var block = $('#about-block');
        if (block) block.scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
    }

    var applyBtn = $('#btn-apply');
    if (applyBtn) {
      applyBtn.addEventListener('click', function () {
        hapticNotify('success');
        openLink(SH.discord);
      });
    }
  }

  /* ---------- Снег (как на сайте) ---------- */

  var SNOW_KEY = 'gc_snow';

  function snowEnabled() {
    var saved = null;
    try { saved = localStorage.getItem(SNOW_KEY); } catch (e) { /* noop */ }
    if (saved === '0') return false;
    if (saved === '1') return true;
    // по умолчанию включён, кроме случая «уменьшить движение»
    if (inTG && tg.reducedMotion === 'reduce') return false;
    try { return !window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { /* noop */ }
    return true;
  }

  function applySnowBtn(on) {
    var btn = $('#snow-toggle');
    if (!btn) return;
    btn.setAttribute('aria-pressed', on ? 'true' : 'false');
    btn.classList.toggle('topbar__snow--off', !on);
  }

  function setSnow(on, persist) {
    applySnowBtn(on);
    if (!window.GCSnow) return;
    if (on) window.GCSnow.start(); else window.GCSnow.stop();
    if (persist) {
      try { localStorage.setItem(SNOW_KEY, on ? '1' : '0'); } catch (e) { /* noop */ }
    }
  }

  function bindSnow() {
    var btn = $('#snow-toggle');
    if (!btn) return;
    btn.addEventListener('click', function () {
      var on = !(window.GCSnow && window.GCSnow.isRunning());
      hapticImpact('light');
      setSnow(on, true);
    });
    setSnow(snowEnabled(), false);
  }

  /* ---------- Инициализация ---------- */

  function init() {
    bindLang();
    bindGallery();
    bindViewer();
    bindTabs();
    bindSanta();
    bindSnow();

    setLang(detectLang());
    initSanta();
    showNewYearToast();

    var savedTab = null;
    try { savedTab = localStorage.getItem('gc_tab'); } catch (e) { /* noop */ }
    if (savedTab === 'santa') savedTab = 'home';
    switchTab(savedTab || 'home');
  }

  // SDK подключается динамически: если CDN недоступен (например, локальный
  // тест в браузере), мини-апп всё равно запустится без Telegram-функций.
  function loadTelegramSdk(done) {
    if (window.Telegram && window.Telegram.WebApp) { done(); return; }
    var finished = false;
    function finish() { if (finished) return; finished = true; done(); }

    var script = document.createElement('script');
    script.src = 'https://telegram.org/js/telegram-web-app.js';
    script.async = true;
    script.onload = finish;
    script.onerror = finish;
    document.head.appendChild(script);

    // страховка: не ждём SDK дольше 1.5 секунд
    setTimeout(finish, 1500);
  }

  // Инициализируем сразу без ожидания SDK — UI показывается мгновенно.
  // Telegram SDK подхватится асинхронно и применит тему/haptic когда загрузится.
  function start() {
    init();
    loadTelegramSdk(function () {
      tg = window.Telegram && window.Telegram.WebApp ? window.Telegram.WebApp : null;
      inTG = !!(tg && typeof tg.ready === 'function');
      if (inTG) {
        try { tg.ready(); tg.expand(); } catch (e) { /* noop */ }
        applyTheme();
        try { tg.onEvent('themeChanged', applyTheme); } catch (e) { /* noop */ }
      }
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', start);
  } else {
    start();
  }
})();