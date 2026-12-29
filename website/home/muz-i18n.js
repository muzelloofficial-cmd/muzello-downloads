/* Muzello language (2026-12-21): shows every customer page in the visitor's own language automatically
   (by country from the IP address, then browser language), with a manual Language + Currency picker.
   Translations are natural (written by AI like a local copywriter), cached on our server and in the browser. */
(function () {
  if (window.MUZ_I18N) return; window.MUZ_I18N = true;
  var API = '/ai/api/i18n', LKEY = 'muz_lang', RTL = {ar: 1, ur: 1};
  var LANGS = {en: 'English', id: 'Bahasa Indonesia', ms: 'Bahasa Melayu', th: 'ไทย', vi: 'Tiếng Việt', tl: 'Filipino', zh: '中文 (简体)', ja: '日本語', ko: '한국어', hi: 'हिन्दी', bn: 'বাংলা', ta: 'தமிழ்', ur: 'اردو', ar: 'العربية', tr: 'Türkçe', ru: 'Русский', es: 'Español', pt: 'Português', fr: 'Français', de: 'Deutsch', it: 'Italiano', nl: 'Nederlands', pl: 'Polski'};
  var SKIP = 'script,style,noscript,code,pre,textarea,svg,[data-no-translate],.mzlang,#muzcurw,#ws td,#ws .card b,#ws .card small,.mzpos-v td,[contenteditable],.mzc-msg,.mzw-doc,.mzc-msg *';
  var ANY = !!window.MUZ_ANY, lang = 'en', dict = {}, orig = new WeakMap(), pending = {}, queued = false, sent = 0;
  function saved() { try { return localStorage.getItem(LKEY); } catch (e) { return null; } }
  function loadDict(l) { try { return JSON.parse(localStorage.getItem('muz_tr3_' + l) || '{}'); } catch (e) { return {}; } }
  function saveDict() { try { var k = Object.keys(dict); if (k.length > 4000) { var d2 = {}; k.slice(-3000).forEach(function (x) { d2[x] = dict[x]; }); dict = d2; } localStorage.setItem('muz_tr3_' + lang, JSON.stringify(dict)); } catch (e) {} }
  function wanted(t) { t = t.trim(); return t.length > 1 && t.length <= 600 && (ANY ? /\p{L}{2,}/u : /[A-Za-z]{2,}/).test(t) && !/^(https?:|www\.|[\w.+-]+@[\w-]+\.)/.test(t) && !/^[\d\s$€£¥.,:%+\-–\/()#|·•]+$/.test(t) && !/^(MUZELLO|Muzello|Muzello AI|WhatsApp|OK)$/.test(t); }
  function translateNode(n) {
    var raw = n.nodeValue, t = raw.trim(); if (!wanted(t)) return;
    if (!orig.has(n)) orig.set(n, raw);
    var src = (orig.get(n) || raw).trim();
    if (dict[src]) { var lead = raw.match(/^\s*/)[0], tail = raw.match(/\s*$/)[0]; if (n.nodeValue.trim() !== dict[src]) n.nodeValue = lead + dict[src] + tail; }
    else pending[src] = 1;
  }
  function translateAttr(el, a) {
    var v = el.getAttribute(a); if (!v || !wanted(v)) return;
    var key = 'data-mzo-' + a, src = el.getAttribute(key) || v; if (!el.hasAttribute(key)) el.setAttribute(key, v);
    if (dict[src]) { if (v !== dict[src]) el.setAttribute(a, dict[src]); } else pending[src] = 1;
  }
  function walk(root) {
    if ((lang === 'en' && !ANY) || !root) return;
    var w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {acceptNode: function (n) { var p = n.parentElement; if (!p || p.closest(SKIP)) return NodeFilter.FILTER_REJECT; return NodeFilter.FILTER_ACCEPT; }});
    var n; while ((n = w.nextNode())) translateNode(n);
    (root.querySelectorAll ? root : document).querySelectorAll('[placeholder],[title],[aria-label],input[type=submit],input[type=button]').forEach(function (el) { if (el.closest(SKIP)) return; ['placeholder', 'title', 'aria-label'].forEach(function (a) { translateAttr(el, a); }); if (el.type === 'submit' || el.type === 'button') translateAttr(el, 'value'); });
    if (document.title && wanted(document.title)) { var dt = document.documentElement.getAttribute('data-mzo-title') || document.title; document.documentElement.setAttribute('data-mzo-title', dt); if (dict[dt]) document.title = dict[dt]; else pending[dt] = 1; }
    flush();
  }
  /* 2026-12-27: saved translations are fetched first and shown at once; only new texts wait for the AI, 30 at a time */
  var asked = {}, todo = [], ai = 0, tries = {};
  function apply(j) { var got = 0; if (j && j.t) Object.keys(j.t).forEach(function (k) { dict[k] = j.t[k]; got++; }); if (got) { saveDict(); walk(document.body); } }
  function ask(texts, cached) { return fetch(API + '/translate', {method: 'POST', headers: {'Content-Type': 'application/json', Accept: 'application/json'}, body: JSON.stringify({lang: lang, texts: texts, cached: cached ? 1 : 0, any: ANY ? 1 : 0})}).then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; }); }
  function flush() {
    if (queued) return; Object.keys(pending).forEach(function (k) { if (asked[k]) delete pending[k]; });
    if (!Object.keys(pending).length) return; queued = true;
    setTimeout(function () {
      var batch = Object.keys(pending).slice(0, 150); batch.forEach(function (k) { delete pending[k]; asked[k] = 1; });
      ask(batch, true).then(function (j) { queued = false; apply(j); batch.forEach(function (k) { if (!dict[k]) todo.push(k); }); flush(); learn(); });
    }, 60);
  }
  function learn() {
    if (queued || ai > 1 || !todo.length || sent > 24) return;
    var batch = todo.splice(0, 30); ai++; sent++;
    ask(batch, false).then(function (j) { ai--; apply(j); batch.forEach(function (k) { if (!dict[k] && !tries[k]) { tries[k] = 1; todo.push(k); } }); setTimeout(learn, j ? 200 : 4000); });
    learn();
  }
  /* for texts that a script types letter by letter, such as the example questions in the chat box */
  window.muzT = function (s) { if ((lang === 'en' && !ANY) || dict[s]) return dict[s] || s; if (!asked[s]) { pending[s] = 1; flush(); } return s; };
  function setLang(l) {
    lang = LANGS[l] ? l : 'en';
    document.documentElement.lang = lang; document.documentElement.dir = RTL[lang] ? 'rtl' : 'ltr';
    if (lang === 'en' && !ANY) return;
    dict = loadDict(lang); walk(document.body);
    var box = [], mo = new MutationObserver(function (ms0) { box.push.apply(box, ms0); clearTimeout(window.__mzlt); window.__mzlt = setTimeout(function () { var ms = box; box = []; ms.forEach(function (m) { m.addedNodes && m.addedNodes.forEach(function (x) { if (x.nodeType === 1) walk(x); else if (x.nodeType === 3 && x.parentElement && !x.parentElement.closest(SKIP)) translateNode(x); }); if (m.type === 'characterData' && m.target.parentElement && !m.target.parentElement.closest(SKIP)) { var o0 = (orig.get(m.target) || '').trim(); if (o0 && dict[o0] === m.target.nodeValue.trim()) return; orig.delete(m.target); translateNode(m.target); } }); flush(); }, 250); });
    mo.observe(document.body, {childList: true, subtree: true, characterData: true});
  }
  function picker(geo) {
    if (document.querySelector('.mzlang')) return;
    var st = document.createElement('style');
    st.textContent = '.mzlang{position:fixed;left:14px;bottom:62px;z-index:9991;font:600 13px Inter,system-ui,sans-serif}.mzlang>button,.mzlang-slot{display:inline-flex;align-items:center;gap:6px;background:#fff;border:1px solid #e2e8f0;border-radius:999px;padding:7px 12px;box-shadow:0 6px 18px rgba(15,23,42,.12);cursor:pointer;color:#111;font:600 13px Inter,system-ui,sans-serif}.mzlang-slot{box-shadow:none;padding:6px 10px;font-size:12px;white-space:nowrap}.mzp{position:fixed;z-index:9999;background:#fff;color:#111;border:1px solid #e2e8f0;border-radius:16px;box-shadow:0 12px 30px rgba(15,23,42,.22);padding:14px;width:260px;display:none;font:500 13px Inter,system-ui,sans-serif}.mzp.open{display:block}.mzp b{display:block;font-size:14px;margin-bottom:4px}.mzp label{display:block;font-size:12px;color:#64748b;margin:8px 0 4px}.mzp select{width:100%;border:1px solid #e2e8f0;border-radius:10px;padding:8px;font:inherit;background:#fff;color:#111}@media (max-width:640px){.mzlang-slot span{display:none}}.mzp .auto{font-size:12px;color:#F26B3A;margin-top:10px;background:none;border:0;cursor:pointer;padding:0}';
    document.head.appendChild(st);
    var curSel = document.getElementById('muzcur'), CURS = ['USD','IDR','EUR','GBP','SGD','MYR','THB','VND','PHP','INR','AUD','NZD','JPY','KRW','CNY','HKD','AED','SAR','QAR','TRY','CAD','MXN','BRL','ZAR','CHF','SEK','PKR','BDT','LKR','EGP','NGN','KES'];
    var curNow = curSel ? curSel.value : ((function () { try { return localStorage.getItem('muz_currency'); } catch (e) { return null; } })() || (geo && geo.currency) || 'USD');
    var one = !!window.MUZ_NOCUR, label = function () { return one ? LANGS[lang] : lang.toUpperCase() + ' · ' + curNow; };
    var p = document.createElement('div'); p.className = 'mzp'; p.setAttribute('role', 'dialog'); p.setAttribute('aria-label', 'Language and currency'); p.setAttribute('data-no-translate', '');
    p.innerHTML = '<b>Language &amp; currency</b><label>Language</label><select class="mzl">' + Object.keys(LANGS).map(function (k) { return '<option value="' + k + '"' + (k === lang ? ' selected' : '') + '>' + LANGS[k] + '</option>'; }).join('') + '</select>' +
      '<label>Currency</label><select class="mzc">' + (curSel ? [].slice.call(curSel.options).map(function (o) { return o.value; }) : CURS).map(function (c) { return '<option' + (c === curNow ? ' selected' : '') + '>' + c + '</option>'; }).join('') + '</select>' +
      '<button type="button" class="auto">Use automatic (by my location)</button>';
    document.body.appendChild(p); if (one) { p.querySelector('.mzc').style.display = 'none'; p.querySelectorAll('label')[1].style.display = 'none'; p.querySelector('b').textContent = 'Language'; p.querySelector('label').style.display = 'none'; }
    var w = document.createElement('div'); w.className = 'mzlang'; w.setAttribute('data-no-translate', '');
    w.innerHTML = '<button type="button" aria-label="Language and currency">' + GLOBE + '<span>' + lang.toUpperCase() + ' · ' + curNow + '</span></button>';
    document.body.appendChild(w);
    if (curSel) { var cw = document.getElementById('muzcurw'); if (cw) cw.style.display = 'none'; }
    function openAt(btn) { var r = btn.getBoundingClientRect(); p.classList.add('open'); var top = r.bottom + 8, left = Math.min(r.left, window.innerWidth - 276); if (top + 240 > window.innerHeight) top = Math.max(8, r.top - 248); p.style.top = top + 'px'; p.style.left = Math.max(8, left) + 'px'; }
    function toggle(btn) { if (p.classList.contains('open')) p.classList.remove('open'); else openAt(btn); }
    w.querySelector('button').onclick = function (e) { e.stopPropagation(); toggle(this); };
    // Visible buttons in page menus: any element with data-mz-lang-slot gets a "Language · Currency" button.
    function slots() { document.querySelectorAll('[data-mz-lang-slot]:not([data-mz-done])').forEach(function (s) { s.setAttribute('data-mz-done', '1'); var b = document.createElement('button'); b.type = 'button'; b.className = 'mzlang-slot'; b.setAttribute('data-no-translate', ''); b.setAttribute('aria-label', 'Language and currency'); b.innerHTML = GLOBE + '<span>' + label() + '</span>'; b.onclick = function (e) { e.stopPropagation(); toggle(b); }; s.appendChild(b); }); if (document.querySelector('[data-mz-lang-slot] .mzlang-slot')) w.style.display = 'none'; }
    window.muzSlots = slots; slots(); setTimeout(slots, 800); setTimeout(slots, 2500);
    p.querySelector('.mzl').onchange = function (e) { try { localStorage.setItem(LKEY, e.target.value); } catch (x) {} Promise.race([remember({lang: e.target.value}), new Promise(function (r) { setTimeout(r, 2500); })]).then(function () { location.reload(); }); };
    p.querySelector('.mzc').onchange = function (e) { var c = e.target.value; try { localStorage.setItem('muz_currency', c); } catch (x) {} if (curSel) { curSel.value = c; curSel.dispatchEvent(new Event('change')); } Promise.race([remember({currency: c}), new Promise(function (r) { setTimeout(r, 2500); })]).then(function () { location.reload(); }); };
    p.querySelector('.auto').onclick = function () { try { localStorage.removeItem(LKEY); localStorage.removeItem('muz_currency'); } catch (x) {} Promise.race([remember({lang: (geo && geo.lang) || 'en', currency: (geo && geo.currency) || 'USD'}), new Promise(function (r) { setTimeout(r, 2500); })]).then(function () { location.reload(); }); };
    convertPrices(curNow);
    document.addEventListener('click', function (e) { if (!p.contains(e.target)) p.classList.remove('open'); });
    window.MUZLANG = {open: function (btn) { openAt(btn || w.querySelector('button')); }};
  }
  var GLOBE = '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="12" cy="12" r="10"/><path d="M2 12h20M12 2a15 15 0 0 1 0 20M12 2a15 15 0 0 0 0 20"/></svg>';
  function remember(d) { var t = document.querySelector('meta[name=csrf-token]'); if (!t) return Promise.resolve(); return fetch('/ai/i18n/remember', {method: 'POST', headers: {'Content-Type': 'application/json', 'X-CSRF-TOKEN': t.content}, body: JSON.stringify(d)}).catch(function () {}); }
  function convertPrices(cur) {
    if (window.MUZCUR || !document.querySelector('[data-usd]')) return;
    var run = function (rates) {
      var c = rates && rates[cur] ? cur : 'USD', r = (rates && rates[c]) || 1;
      document.querySelectorAll('[data-usd]').forEach(function (el) {
        var v = (+el.getAttribute('data-usd') || 0) * r, txt;
        try { txt = new Intl.NumberFormat('en', {style: 'currency', currency: c, maximumFractionDigits: (v >= 1000 || v === 0) ? 0 : 2}).format(v); } catch (e) { txt = c + ' ' + v.toFixed(2); }
        el.textContent = txt + (el.getAttribute('data-suffix') || '');
      });
    };
    var g; try { g = JSON.parse(sessionStorage.getItem('muz_geo')); } catch (e) {}
    if (g && g.rates) return run(g.rates);
    fetch('/api/geo.php').then(function (x) { return x.json(); }).then(function (d) { try { sessionStorage.setItem('muz_geo', JSON.stringify(d)); } catch (e) {} run(d.rates); }).catch(function () {});
  }
  function start(geo) {
    var s = saved(), nav = ((navigator.languages && navigator.languages[0]) || navigator.language || 'en').slice(0, 2).toLowerCase();
    var l = s || (geo && geo.lang) || (LANGS[nav] ? nav : 'en');
    setLang(l);
    var tryPicker = function (n) { if (document.getElementById('muzcur') || n > 20) picker(geo); else setTimeout(function () { tryPicker(n + 1); }, 150); };
    tryPicker(0);
  }
  function boot() {
    var g; try { g = JSON.parse(sessionStorage.getItem('muz_geo_l')); } catch (e) {}
    if (g) return start(g);
    fetch(API + '/geo', {cache: 'no-store'}).then(function (r) { return r.json(); }).then(function (d) { try { sessionStorage.setItem('muz_geo_l', JSON.stringify(d)); } catch (e) {} start(d); }).catch(function () { start(null); });
  }
  if (/^\/ai\/admin/.test(location.pathname)) return; // the super admin area stays in English
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();

/* 2026-12-29: a clear way back on every page (not on the home page, the chat or the admin area) */
(function () {
  var p = location.pathname; if (p === '/' || /^\/(start|ai\/(admin|chat|work))/.test(p) || window.MUZ_BACK) return; window.MUZ_BACK = true;
  function add() {
    if (document.querySelector('.mzbk')) return;
    var h = document.getElementById('nav'), L = document.querySelectorAll('body > header, body > div > header');
    for (var i = 0; !h && i < L.length; i++) if (L[i].getBoundingClientRect().height > 30) h = L[i];
    if (!h) return;
    var d = document.createElement('div'), b = document.createElement('button'), a = document.createElement('a'), s = document.createElement('style');
    s.textContent = '.mzbk{display:flex;gap:8px;padding:12px clamp(16px,3vw,40px) 4px;position:relative;z-index:5}.mzbk>*{all:unset;box-sizing:border-box;cursor:pointer;display:inline-flex;align-items:center;gap:7px;min-height:44px;padding:0 18px;border-radius:99px;background:#fff!important;color:#14183a!important;border:2px solid #14183a!important;font:600 16px/1 "Inter Tight",Inter,system-ui,sans-serif!important}.mzbk>*:hover{background:#14183a!important;color:#fff!important}.mzbk>*:focus-visible{outline:3px solid #ff9a5c;outline-offset:2px}@media print{.mzbk{display:none}}';
    d.className = 'mzbk'; b.type = 'button'; b.innerHTML = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M19 12H5M11 6l-6 6 6 6"/></svg><span>Back</span>'; a.href = '/'; a.textContent = 'Home';
    b.onclick = function () { var u = location.href; if (document.referrer.indexOf(location.origin + '/') === 0 && history.length > 1) { history.back(); setTimeout(function () { if (location.href === u) location.href = '/'; }, 900); } else location.href = '/'; };
    d.appendChild(b); d.appendChild(a); document.head.appendChild(s); h.insertAdjacentElement('afterend', d);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', add); else add();
  addEventListener('load', add); setTimeout(add, 1500);
})();
