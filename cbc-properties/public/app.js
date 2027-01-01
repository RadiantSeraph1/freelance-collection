// Small progressive enhancements. Every page still works without this file.
(function () {
  document.documentElement.classList.add('js');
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
    gallery.querySelectorAll('[data-gallery-thumb]').forEach(function (thumb) {
      thumb.addEventListener('click', function () {
        main.src = thumb.getAttribute('data-full');
        main.alt = thumb.getAttribute('data-alt') || '';
        gallery.querySelectorAll('[data-gallery-thumb]').forEach(function (t) { t.removeAttribute('aria-current'); });
        thumb.setAttribute('aria-current', 'true');
      });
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

  // CBC-07: the reservation's agreed price follows the selected plot's listed price,
  // without clobbering a figure the agent has typed in themselves.
  document.querySelectorAll('form select[name="plot_id"]').forEach(function (sel) {
    var price = sel.form && sel.form.querySelector('[name="agreed_price"]');
    if (!price) return;
    var opt0 = sel.options[sel.selectedIndex];
    var prev = opt0 ? (opt0.getAttribute('data-price') || '') : '';
    sel.addEventListener('change', function () {
      var opt = sel.options[sel.selectedIndex];
      var listed = opt ? (opt.getAttribute('data-price') || '') : '';
      if (price.value === '' || price.value === prev) price.value = listed;
      prev = listed;
    });
  });

  // Confirm destructive actions (progressive enhancement; without JS the form still submits).
  document.addEventListener('submit', (e) => {
    const f = e.target;
    if (f instanceof HTMLFormElement && f.dataset.confirm && !window.confirm(f.dataset.confirm)) {
      e.preventDefault();
    }
  }, true);

})();
