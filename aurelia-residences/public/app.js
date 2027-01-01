// Small progressive enhancements. Every page still works without this file.
(function () {
  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // Floating home header turns solid once the hero is scrolled past.
  var siteHeader = document.querySelector('.site-header');
  if (document.body.classList.contains('home') && siteHeader) {
    var onScroll = function () { siteHeader.classList.toggle('scrolled', window.scrollY > 80); };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
  }

  // Scroll reveals + restrained hero parallax (skipped for reduced-motion).
  if (!reduce) {
    document.documentElement.classList.add('js');
    var reveals = document.querySelectorAll('.reveal');
    if ('IntersectionObserver' in window && reveals.length) {
      var io = new IntersectionObserver(function (entries) {
        entries.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } });
      }, { rootMargin: '0px 0px -10% 0px' });
      reveals.forEach(function (el) { io.observe(el); });
    } else {
      reveals.forEach(function (el) { el.classList.add('in'); });
    }
    var cover = document.querySelector('[data-parallax] > img.cover');
    if (cover) {
      window.addEventListener('scroll', function () {
        var y = window.scrollY;
        if (y < window.innerHeight) cover.style.transform = 'translate3d(0,' + (y * 0.18) + 'px,0) scale(1.06)';
      }, { passive: true });
    }
  }

  // Mobile navigation
  var header = document.querySelector('.site-header');
  var toggle = document.querySelector('[data-nav-toggle]');
  if (header && toggle) {
    toggle.addEventListener('click', function () {
      var open = header.classList.toggle('open');
      toggle.setAttribute('aria-expanded', String(open));
    });
  }

  // Photo gallery: thumbnails swap the main photo
  document.querySelectorAll('[data-gallery]').forEach(function (gallery) {
    var main = gallery.querySelector('[data-gallery-main]');
    var photos = [];
    try { photos = JSON.parse(gallery.getAttribute('data-photos') || '[]'); } catch (e) {}
    // Track which photo is currently shown so the lightbox opens on it (SH-06),
    // starting from whatever the main image displays.
    var current = 0;
    if (main) { var at = photos.indexOf(main.getAttribute('src')); if (at >= 0) current = at; }
    var thumbs = gallery.querySelectorAll('[data-gallery-thumb]');
    thumbs.forEach(function (thumb) {
      thumb.addEventListener('click', function () {
        var full = thumb.getAttribute('data-full');
        if (main) { main.src = full; main.alt = thumb.getAttribute('data-alt') || ''; }
        var idx = photos.indexOf(full);
        if (idx >= 0) current = idx;
        thumbs.forEach(function (t) { t.removeAttribute('aria-current'); });
        thumb.setAttribute('aria-current', 'true');
      });
    });

    if (!main || photos.length < 1) return;

    // Lightbox dialog: browse every photo full-size, focus-trapped and keyboard-driven.
    var box = document.createElement('div');
    box.className = 'lightbox';
    box.setAttribute('hidden', '');
    box.setAttribute('role', 'dialog');
    box.setAttribute('aria-modal', 'true');
    box.setAttribute('aria-label', 'Photo viewer');
    box.innerHTML = '<div class="lightbox-inner">'
      + '<button type="button" class="lb-close" aria-label="Close">\u00d7</button>'
      + '<button type="button" class="lb-prev" aria-label="Previous photo">\u2039</button>'
      + '<img class="lb-img" alt="">'
      + '<button type="button" class="lb-next" aria-label="Next photo">\u203a</button>'
      + '<div class="lb-count" aria-live="polite"></div></div>';
    document.body.appendChild(box);
    var img = box.querySelector('.lb-img');
    var count = box.querySelector('.lb-count');
    var closeBtn = box.querySelector('.lb-close');
    var btns = box.querySelectorAll('button');
    var i = 0, lastFocus = null;
    function show(n) { i = (n + photos.length) % photos.length; current = i; img.src = photos[i]; count.textContent = (i + 1) + ' / ' + photos.length; }
    function open(n) { lastFocus = document.activeElement; show(n); box.removeAttribute('hidden'); document.body.style.overflow = 'hidden'; closeBtn.focus(); }
    function close() { box.setAttribute('hidden', ''); document.body.style.overflow = ''; if (lastFocus && lastFocus.focus) lastFocus.focus(); }
    // The main image opens the viewer on the photo it is showing, via mouse or keyboard.
    main.style.cursor = 'zoom-in';
    main.setAttribute('role', 'button');
    main.setAttribute('tabindex', '0');
    main.setAttribute('aria-label', 'Open photo viewer');
    main.addEventListener('click', function () { open(current); });
    main.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open(current); } });
    var more = gallery.querySelector('[data-gallery-more]');
    if (more) more.addEventListener('click', function (e) { e.stopPropagation(); open(current); });
    closeBtn.addEventListener('click', close);
    box.querySelector('.lb-prev').addEventListener('click', function () { show(i - 1); });
    box.querySelector('.lb-next').addEventListener('click', function () { show(i + 1); });
    box.addEventListener('click', function (e) { if (e.target === box || e.target.className === 'lightbox-inner') close(); });
    document.addEventListener('keydown', function (e) {
      if (box.hasAttribute('hidden')) return;
      if (e.key === 'Escape') close();
      else if (e.key === 'ArrowLeft') show(i - 1);
      else if (e.key === 'ArrowRight') show(i + 1);
      else if (e.key === 'Tab') {
        var first = btns[0], last = btns[btns.length - 1];
        if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
      }
    });
  });

  // Payment-plan / mortgage calculator
  document.querySelectorAll('[data-calc]').forEach(function (calc) {
    var price = Number(calc.getAttribute('data-price')) || 0;
    var symbol = calc.getAttribute('data-symbol') || '';
    var f = function (name) { return calc.querySelector('[name=' + name + ']'); };
    var out = calc.querySelector('[data-calc-out]');
    var note = calc.querySelector('[data-calc-note]');
    // Validate each field against its own min/max rather than silently clamping,
    // so an impossible entry shows a clear prompt instead of a misleading figure.
    function read(name) {
      var el = f(name);
      if (!el) return { ok: false };
      var raw = (el.value || '').trim();
      var v = Number(raw);
      var min = el.hasAttribute('min') ? Number(el.getAttribute('min')) : -Infinity;
      var max = el.hasAttribute('max') ? Number(el.getAttribute('max')) : Infinity;
      return { ok: raw !== '' && isFinite(v) && v >= min && v <= max, value: v, min: min, max: max };
    }
    function run() {
      var specs = [['deposit', 'deposit'], ['years', 'term'], ['rate', 'rate']];
      var vals = {};
      var bad = [];
      specs.forEach(function (s) {
        var r = read(s[0]);
        vals[s[0]] = r;
        if (!r.ok) bad.push(s[1] + (isFinite(r.min) && isFinite(r.max) ? ' (' + r.min + '\u2013' + r.max + ')' : ''));
      });
      if (bad.length) {
        out.textContent = 'Enter valid figures';
        note.textContent = 'Check ' + bad.join(', ') + '.';
        return;
      }
      var deposit = vals.deposit.value / 100;
      var years = vals.years.value;
      var rate = vals.rate.value / 100 / 12;
      var loan = price * (1 - deposit);
      var n = years * 12;
      var monthly = rate === 0 ? loan / n : (loan * rate) / (1 - Math.pow(1 + rate, -n));
      out.textContent = symbol + Math.round(monthly).toLocaleString('en-US') + ' / month';
      note.textContent = 'Deposit ' + symbol + Math.round(price * deposit).toLocaleString('en-US') + ' · financed ' + symbol + Math.round(loan).toLocaleString('en-US') + ' over ' + years + ' years';
    }
    calc.addEventListener('input', run);
    run();
  });

  // Copy-to-clipboard buttons
  document.querySelectorAll('[data-copy]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      var text = btn.getAttribute('data-copy');
      if (navigator.clipboard) navigator.clipboard.writeText(text);
      var original = btn.textContent;
      btn.textContent = 'Copied';
      setTimeout(function () { btn.textContent = original; }, 1500);
    });
  });

  /* ---- Craft layer: scroll reveals + staggered word reveals (progressive) ---- */
  var _rm = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var _reveals = [].slice.call(document.querySelectorAll('.reveal'));
  if (_reveals.length) {
    if (_rm || !('IntersectionObserver' in window)) {
      _reveals.forEach(function (el) { el.classList.add('show-all'); });
    } else {
      var _io = new IntersectionObserver(function (entries) {
        entries.forEach(function (en) { if (en.isIntersecting) { en.target.classList.add('in'); _io.unobserve(en.target); } });
      }, { threshold: 0.12 });
      _reveals.forEach(function (el) {
        var r = el.getBoundingClientRect();
        if (r.top < (window.innerHeight || 0) * 1.1) { el.classList.add('in'); }
        else _io.observe(el);
      });
      window.setTimeout(function () {
        _reveals.forEach(function (el) { if (!el.classList.contains('in')) el.classList.add('show-all'); });
      }, 1600);
    }
  }
  var _wr = [].slice.call(document.querySelectorAll('[data-word-reveal]'));
  function _splitWords(el) {
    if (el.getAttribute('data-wr') === '1') return;
    var t = el.textContent || '', parts = t.split(/(\s+)/), i = 0;
    el.textContent = ''; el.setAttribute('aria-label', t.trim());
    parts.forEach(function (p) {
      if (!p.trim()) { el.appendChild(document.createTextNode(p)); return; }
      var w = document.createElement('span'); w.className = 'wr-word'; w.setAttribute('aria-hidden', 'true');
      w.style.setProperty('--wi', i); w.textContent = p; el.appendChild(w); i++;
    });
    el.setAttribute('data-wr', '1'); el.classList.add('wr-ready');
  }
  if (_wr.length) {
    if (_rm || !('IntersectionObserver' in window)) { _wr.forEach(function (el) { el.classList.add('wr-ready', 'wr-in'); }); }
    else {
      var _wio = new IntersectionObserver(function (entries) {
        entries.forEach(function (en) { if (en.isIntersecting) { en.target.classList.add('wr-in'); _wio.unobserve(en.target); } });
      }, { threshold: 0.2, rootMargin: '0px 0px -8% 0px' });
      _wr.forEach(function (el) { _splitWords(el); _wio.observe(el); });
      window.setTimeout(function () { _wr.forEach(function (el) { el.classList.add('wr-in'); }); }, 1600);
    }
  }


  /* ---- Cinematic statement parallax (showpiece, CSP-safe CSSOM) ---- */
  var _cine = document.querySelector('[data-cine] > img.cover');
  if (_cine && !_rm) {
    var _cineSec = _cine.parentElement;
    var _onCine = function () {
      var r = _cineSec.getBoundingClientRect();
      var vh = window.innerHeight || 1;
      var prog = (r.top + r.height / 2 - vh / 2) / vh;
      if (prog > 1) prog = 1; else if (prog < -1) prog = -1;
      _cine.style.transform = 'translate3d(0,' + (prog * 6).toFixed(2) + '%,0) scale(1.14)';
    };
    window.addEventListener('scroll', _onCine, { passive: true });
    window.addEventListener('resize', _onCine, { passive: true });
    _onCine();
  }

})();
