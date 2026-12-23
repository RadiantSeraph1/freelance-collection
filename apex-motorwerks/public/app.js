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

  /* ---- Scroll reveal ---- */
  var reveals = [].slice.call(document.querySelectorAll('.reveal'));
  if (reveals.length) {
    if (reduce || !('IntersectionObserver' in window)) {
      reveals.forEach(function (el) { el.classList.add('in'); });
    } else {
      var io = new IntersectionObserver(function (entries) {
        entries.forEach(function (en) {
          if (en.isIntersecting) { en.target.classList.add('in'); io.unobserve(en.target); }
        });
      }, { rootMargin: '0px 0px -8% 0px', threshold: 0.08 });
      reveals.forEach(function (el) { io.observe(el); });
    }
  }

  /* ---- Subtle hero parallax (transform only; disabled for reduced motion) ---- */
  var heroMedia = document.querySelector('[data-parallax]');
  if (heroMedia && !reduce) {
    var ticking = false;
    window.addEventListener('scroll', function () {
      if (ticking) return;
      ticking = true;
      window.requestAnimationFrame(function () {
        var y = window.scrollY;
        if (y < window.innerHeight) heroMedia.style.transform = 'translate3d(0,' + (y * 0.18) + 'px,0) scale(1.05)';
        ticking = false;
      });
    }, { passive: true });
  }

  /* ---- Gallery lightbox ---- */
  var lb = document.querySelector('[data-lightbox]');
  var triggers = [].slice.call(document.querySelectorAll('[data-lb]'));
  if (lb && triggers.length) {
    var imgEl = lb.querySelector('img');
    var countEl = lb.querySelector('.lb-count');
    var list = triggers.map(function (t) { return t.getAttribute('data-lb'); });
    var i = 0;
    function show(n) {
      i = (n + list.length) % list.length;
      imgEl.src = list[i];
      if (countEl) countEl.textContent = (i + 1) + ' / ' + list.length;
    }
    function open(n) { show(n); lb.classList.add('open'); document.body.style.overflow = 'hidden'; }
    function close() { lb.classList.remove('open'); document.body.style.overflow = ''; }
    triggers.forEach(function (t, n) { t.addEventListener('click', function () { open(n); }); });
    lb.querySelector('.lb-close').addEventListener('click', close);
    lb.querySelector('.lb-next').addEventListener('click', function () { show(i + 1); });
    lb.querySelector('.lb-prev').addEventListener('click', function () { show(i - 1); });
    lb.addEventListener('click', function (e) { if (e.target === lb) close(); });
    document.addEventListener('keydown', function (e) {
      if (!lb.classList.contains('open')) return;
      if (e.key === 'Escape') close();
      if (e.key === 'ArrowRight') show(i + 1);
      if (e.key === 'ArrowLeft') show(i - 1);
    });
  }

  /* ---- Confirm destructive form submits (CSP-safe; no inline handlers) ---- */
  [].slice.call(document.querySelectorAll('form[data-confirm]')).forEach(function (f) {
    f.addEventListener('submit', function (e) { if (!window.confirm(f.getAttribute('data-confirm'))) e.preventDefault(); });
  });

  /* ---- Close the CSS-only mobile filter drawer after choosing (optional nicety) ---- */
  var filterDone = document.querySelector('[data-filter-done]');
  var filterCb = document.getElementById('filter-open');
  if (filterDone && filterCb) filterDone.addEventListener('click', function () { filterCb.checked = false; });
})();
