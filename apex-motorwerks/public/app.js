/* Apex Motorwerks — progressive enhancement only. The site is fully usable with
   this file absent or blocked. Everything here degrades gracefully. */
(function () {
  'use strict';
  var root = document.documentElement;
  root.classList.add('js');
  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---- Mobile navigation drawer ---- */
  var body = document.body;
  var toggle = document.querySelector('[data-nav-toggle]');
  var closeBtn = document.querySelector('[data-nav-close]');
  var scrim = document.querySelector('[data-nav-scrim]');
  function setNav(open) {
    body.classList.toggle('nav-open', open);
    if (toggle) toggle.setAttribute('aria-expanded', open ? 'true' : 'false');
  }
  if (toggle) toggle.addEventListener('click', function () { setNav(!body.classList.contains('nav-open')); });
  if (closeBtn) closeBtn.addEventListener('click', function () { setNav(false); });
  if (scrim) scrim.addEventListener('click', function () { setNav(false); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') setNav(false); });

  /* ---- Header: solid after scrolling past the hero (home only) ---- */
  var header = document.querySelector('.site-header[data-sticky]');
  if (header) {
    var onScroll = function () { header.classList.toggle('solid', window.scrollY > 40); };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
  }

  /* ---- Scroll reveal (enhancement; never leaves content hidden) ----
     Animations only decorate the arrival of content that is already in the DOM.
     A safety net reveals everything after a short delay, and anything already in
     (or near) the viewport reveals at once — so fast scrolling and full-page
     captures never show empty blocks. */
  var reveals = [].slice.call(document.querySelectorAll('.reveal'));
  var countUps = [];
  function revealEl(el) {
    if (el.classList.contains('in')) return;
    el.classList.add('in');
    if (el.hasAttribute('data-countup')) countUps.push(el);
    runCountUps();
  }
  if (reveals.length) {
    if (reduce || !('IntersectionObserver' in window)) {
      reveals.forEach(function (el) { el.classList.add('show-all'); });
    } else {
      var io = new IntersectionObserver(function (entries) {
        entries.forEach(function (en) { if (en.isIntersecting) { revealEl(en.target); io.unobserve(en.target); } });
      }, { rootMargin: '0px 0px 12% 0px', threshold: 0.05 });
      reveals.forEach(function (el) {
        var r = el.getBoundingClientRect();
        if (r.top < (window.innerHeight || 0) * 1.1) { revealEl(el); io.unobserve(el); }
        else io.observe(el);
      });
      // Safety net: if anything is still hidden shortly after load, just show it.
      window.setTimeout(function () {
        reveals.forEach(function (el) { if (!el.classList.contains('in')) el.classList.add('show-all'); });
      }, 1600);
    }
  }

  /* ---- Staggered word reveal on editorial headlines (enhancement only) ----
     Splits plain-text headings into word spans that rise in one by one. Fully
     legible with JS absent (no html.js → no hidden state). Reduced motion and a
     safety net guarantee words never stay invisible. */
  var wordReveals = [].slice.call(document.querySelectorAll('[data-word-reveal]'));
  function splitWords(el) {
    if (el.getAttribute('data-wr-ready') === 'true') return;
    var text = el.textContent || '';
    var parts = text.split(/(\s+)/);
    var idx = 0;
    el.textContent = '';
    el.setAttribute('aria-label', text.trim());
    parts.forEach(function (part) {
      if (!part.trim()) { el.appendChild(document.createTextNode(part)); return; }
      var w = document.createElement('span');
      w.className = 'word-reveal__word';
      w.setAttribute('aria-hidden', 'true');
      w.style.setProperty('--word-index', idx);
      w.textContent = part;
      el.appendChild(w);
      idx += 1;
    });
    el.setAttribute('data-wr-ready', 'true');
    el.classList.add('is-ready');
  }
  if (wordReveals.length) {
    if (reduce || !('IntersectionObserver' in window)) {
      wordReveals.forEach(function (el) { el.classList.add('is-ready', 'is-visible'); });
    } else {
      var wio = new IntersectionObserver(function (entries) {
        entries.forEach(function (en) {
          if (en.isIntersecting) { en.target.classList.add('is-visible'); wio.unobserve(en.target); }
        });
      }, { threshold: 0.2, rootMargin: '0px 0px -10% 0px' });
      wordReveals.forEach(function (el) { splitWords(el); wio.observe(el); });
      // Safety net: never leave words hidden (blocked observer, full-page capture).
      window.setTimeout(function () {
        wordReveals.forEach(function (el) { el.classList.add('is-visible'); });
      }, 1600);
    }
  }

  /* ---- Signature scene: performance numbers count up as they arrive ---- */
  function runCountUps() {
    if (reduce) return;
    countUps.splice(0).forEach(function (el) {
      var nums = [].slice.call(el.querySelectorAll('[data-n]'));
      nums.forEach(function (node) {
        var target = parseFloat(node.getAttribute('data-n'));
        if (!isFinite(target)) return;
        var dur = 900, t0 = 0;
        function step(ts) {
          if (!t0) t0 = ts;
          var p = Math.min(1, (ts - t0) / dur);
          var eased = 1 - Math.pow(1 - p, 3);
          node.textContent = Math.round(target * eased).toLocaleString('en-US');
          if (p < 1) window.requestAnimationFrame(step);
        }
        window.requestAnimationFrame(step);
      });
    });
  }

  /* ---- Signature scene: layered hero parallax (transform only) ----
     The car and the oversized identifier move at different rates for depth.
     Nothing is hidden by this; it only nudges elements already on screen. */
  var heroImg = document.querySelector('.hero-media[data-parallax] img');
  var heroCar = document.querySelector('.hero-car[data-parallax]');
  if ((heroImg || heroCar) && !reduce) {
    var ticking = false;
    var onPScroll = function () {
      if (ticking) return;
      ticking = true;
      window.requestAnimationFrame(function () {
        var y = window.scrollY;
        if (y < window.innerHeight * 1.3) {
          // full-bleed photo drifts down slower than the page (depth, nothing hidden)
          if (heroImg) heroImg.style.transform = 'translate3d(0,' + (y * 0.12) + 'px,0) scale(1.06)';
          // cut-out car settles gently as you scroll — no scale, so edges/shadow stay clean
          if (heroCar) heroCar.style.transform = 'translate3d(0,' + (y * 0.06) + 'px,0)';
        }
        ticking = false;
      });
    };
    if (heroImg) heroImg.style.transform = 'scale(1.06)';
    onPScroll();
    window.addEventListener('scroll', onPScroll, { passive: true });
  }

  /* ---- Gallery lightbox ---- */
  var lb = document.querySelector('[data-lightbox]');
  var triggers = [].slice.call(document.querySelectorAll('[data-lb]'));
  if (lb && triggers.length) {
    var imgEl = lb.querySelector('img');
    var countEl = lb.querySelector('.lb-count');
    var list = triggers.map(function (t) { return t.getAttribute('data-lb'); });
    var closeBtn = lb.querySelector('.lb-close');
    var lbBtns = [].slice.call(lb.querySelectorAll('button'));
    var i = 0, lastFocus = null;
    // Dialog semantics for assistive tech (SH-06).
    lb.setAttribute('role', 'dialog');
    lb.setAttribute('aria-modal', 'true');
    lb.setAttribute('aria-label', 'Photo viewer');
    if (countEl) countEl.setAttribute('aria-live', 'polite');
    function show(n) {
      i = (n + list.length) % list.length;
      imgEl.src = list[i];
      if (countEl) countEl.textContent = (i + 1) + ' / ' + list.length;
    }
    function open(n) { lastFocus = document.activeElement; show(n); lb.classList.add('open'); document.body.style.overflow = 'hidden'; if (closeBtn) closeBtn.focus(); }
    function close() { lb.classList.remove('open'); document.body.style.overflow = ''; if (lastFocus && lastFocus.focus) lastFocus.focus(); }
    triggers.forEach(function (t, n) { t.addEventListener('click', function () { open(n); }); });
    closeBtn.addEventListener('click', close);
    lb.querySelector('.lb-next').addEventListener('click', function () { show(i + 1); });
    lb.querySelector('.lb-prev').addEventListener('click', function () { show(i - 1); });
    lb.addEventListener('click', function (e) { if (e.target === lb) close(); });
    document.addEventListener('keydown', function (e) {
      if (!lb.classList.contains('open')) return;
      if (e.key === 'Escape') close();
      else if (e.key === 'ArrowRight') show(i + 1);
      else if (e.key === 'ArrowLeft') show(i - 1);
      else if (e.key === 'Tab' && lbBtns.length) {
        var first = lbBtns[0], last = lbBtns[lbBtns.length - 1];
        if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
      }
    });
  }

  /* ---- Confirm destructive form submits (CSP-safe; no inline handlers) ---- */
  [].slice.call(document.querySelectorAll('form[data-confirm]')).forEach(function (f) {
    f.addEventListener('submit', function (e) { if (!window.confirm(f.getAttribute('data-confirm'))) e.preventDefault(); });
  });

  /* ---- Inventory search typeahead (progressive enhancement) ----
     Suggests matching cars from an embedded index as the user types. Plain
     search still works with this disabled; nothing here is required to search. */
  var sInput = document.querySelector('[data-search-input]');
  var sList = document.querySelector('[data-search-suggest]');
  var sData = document.getElementById('search-index');
  if (sInput && sList && sData) {
    var index = [];
    try { index = JSON.parse(sData.textContent) || []; } catch (e) { index = []; }
    var active = -1;      // index of highlighted option
    var items = [];       // current suggestion strings

    function norm(s) { return (s || '').toLowerCase().trim(); }

    function match(q) {
      var toks = norm(q).split(/\s+/).filter(Boolean);
      if (!toks.length) return [];
      var scored = [];
      index.forEach(function (term) {
        var lt = term.toLowerCase();
        if (toks.every(function (t) { return lt.indexOf(t) !== -1; })) {
          // rank: whole-string prefix match first, then shorter terms
          var rank = lt.indexOf(toks[0]) === 0 ? 0 : 1;
          scored.push([rank, term.length, term]);
        }
      });
      scored.sort(function (a, b) { return a[0] - b[0] || a[1] - b[1] || (a[2] < b[2] ? -1 : 1); });
      return scored.slice(0, 6).map(function (x) { return x[2]; });
    }

    function close() {
      sList.hidden = true;
      sList.textContent = '';
      sInput.setAttribute('aria-expanded', 'false');
      sInput.removeAttribute('aria-activedescendant');
      active = -1; items = [];
    }

    function render(q) {
      items = match(q);
      sList.textContent = '';
      active = -1;
      if (!items.length) { close(); return; }
      items.forEach(function (term, i) {
        var li = document.createElement('li');
        li.className = 'suggest-opt';
        li.id = 'suggest-opt-' + i;
        li.setAttribute('role', 'option');
        li.textContent = term;
        li.addEventListener('mousedown', function (e) { e.preventDefault(); choose(term); });
        sList.appendChild(li);
      });
      sList.hidden = false;
      sInput.setAttribute('aria-expanded', 'true');
    }

    function highlight() {
      [].slice.call(sList.children).forEach(function (li, i) {
        if (i === active) { li.classList.add('is-active'); sInput.setAttribute('aria-activedescendant', li.id); }
        else li.classList.remove('is-active');
      });
    }

    function choose(term) {
      sInput.value = term;
      close();
      if (sInput.form) sInput.form.submit();
    }

    sInput.addEventListener('input', function () { render(sInput.value); });
    sInput.addEventListener('focus', function () { if (sInput.value.trim()) render(sInput.value); });
    sInput.addEventListener('keydown', function (e) {
      if (sList.hidden) return;
      if (e.key === 'ArrowDown') { e.preventDefault(); active = (active + 1) % items.length; highlight(); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); active = (active - 1 + items.length) % items.length; highlight(); }
      else if (e.key === 'Enter') { if (active >= 0) { e.preventDefault(); choose(items[active]); } }
      else if (e.key === 'Escape') { close(); }
    });
    sInput.addEventListener('blur', function () { window.setTimeout(close, 120); });
  }
})();
