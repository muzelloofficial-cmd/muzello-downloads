/* Muzello home page: search box, AI chat, voice, files, log in state, dark mode (2026-12-28) */
(function () {
  var d = document, $ = function (i) { return d.getElementById(i); }, T = function (s) { return window.muzT ? window.muzT(s) : s; };
  var csrf = '', signed = false, left = null, thread = [], busy = false, file = null, base = '/ai';
  // who is here: a guest or a signed-in customer (also brings the safety key the chat needs)
  var ready = null;
  function hello() {
    if (!ready) ready = fetch(base + '/login', {credentials: 'same-origin'}).then(function (r) { signed = !/\/login/.test(r.url); return r.text(); }).then(function (h) {
      var m = h.match(/name="csrf-token" content="([^"]+)"/) || h.match(/name="_token" value="([^"]+)"/); csrf = m ? m[1] : '';
      if (csrf && !d.querySelector('meta[name=csrf-token]')) { var e = d.createElement('meta'); e.name = 'csrf-token'; e.content = csrf; d.head.appendChild(e); }
      if (signed) d.querySelectorAll('[data-login]').forEach(function (a) { a.href = '/ai/chat'; a.textContent = 'Open workspace'; });
    }).catch(function () { ready = null; });
    return ready;
  }
  setTimeout(hello, 1800);
  // safe text to page: everything is escaped first
  function md(s) {
    var esc = function (x) { return x.replace(/[&<>"]/g, function (c) { return {'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'}[c]; }); };
    var inl = function (x) { return x.replace(/`([^`]+)`/g, '<code>$1</code>').replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>').replace(/(^|\W)\*([^*\s][^*]*)\*/g, '$1<i>$2</i>').replace(/\[([^\]]+)\]\((https?:[^)\s]+)\)/g, '<a href="$2" target="_blank" rel="noopener nofollow">$1</a>'); };
    return esc(String(s)).split(/```/).map(function (b, i) {
      if (i % 2) return '<pre>' + b.replace(/^\w*\n/, '') + '</pre>';
      var out = '', list = '', L = b.split('\n');
      var end = function () { if (list) { out += '</' + list + '>'; list = ''; } };
      for (var k = 0; k < L.length; k++) {
        var l = L[k], m;
        if (/^\s*\|.*\|\s*$/.test(l) && /^\s*\|[\s:|-]+\|\s*$/.test(L[k + 1] || '')) {
          end(); var cells = function (x) { return x.trim().replace(/^\||\|$/g, '').split('|'); };
          out += '<div class="tb"><table><tr>' + cells(l).map(function (c) { return '<th>' + inl(c.trim()) + '</th>'; }).join('') + '</tr>'; k += 2;
          while (k < L.length && /^\s*\|/.test(L[k])) { out += '<tr>' + cells(L[k]).map(function (c) { return '<td>' + inl(c.trim()) + '</td>'; }).join('') + '</tr>'; k++; } k--; out += '</table></div>'; continue;
        }
        if ((m = l.match(/^#{1,6}\s+(.*)/))) { end(); out += '<h3>' + inl(m[1]) + '</h3>'; }
        else if ((m = l.match(/^\s*[-*•]\s+(.*)/))) { if (list != 'ul') { end(); out += '<ul>'; list = 'ul'; } out += '<li>' + inl(m[1]) + '</li>'; }
        else if ((m = l.match(/^\s*(\d+)[.)]\s+(.*)/))) { if (list != 'ol') { end(); out += '<ol start="' + m[1] + '">'; list = 'ol'; } out += '<li>' + inl(m[2]) + '</li>'; }
        else if (l.trim()) { end(); out += '<p>' + inl(l) + '</p>'; }
      } end(); return out;
    }).join('');
  }
  var box = $('chat'), body = $('cb'), inp = $('ci'), opener = null;
  function open() { if (box.hidden) { opener = d.activeElement; box.hidden = false; d.documentElement.classList.add('lock'); } setTimeout(function () { inp.focus({preventScroll: true}); }, 60); }
  function close() { hush(); box.hidden = true; d.documentElement.classList.remove('lock'); if (opener) opener.focus({preventScroll: true}); }
  function draw() {
    body.innerHTML = '';
    if (!thread.length) { var e = d.createElement('p'); e.className = 'em'; e.textContent = T('What can I do for you today?'); body.appendChild(e); }
    thread.forEach(function (t, i) {
      var q = d.createElement('div'); q.className = 'q'; q.setAttribute('data-no-translate', ''); q.textContent = t.q; body.appendChild(q);
      var a = d.createElement('div'); a.className = 'a'; a.setAttribute('data-no-translate', '');
      if (t.a) { a.innerHTML = md(t.a); var r = d.createElement('div'); r.className = 'r'; [['Read aloud', function () { speak(t.a, this); }], ['Copy', function () { var b = this; navigator.clipboard && navigator.clipboard.writeText(t.a).then(function () { b.textContent = T('Copied'); }, function () {}); }]].forEach(function (x) { var b = d.createElement('button'); b.type = 'button'; b.textContent = T(x[0]); b.onclick = x[1]; r.appendChild(b); }); a.appendChild(r); }
      else a.innerHTML = '<span class="dots" role="status" aria-label="Muzello AI is thinking"><i></i><i></i><i></i></span>';
      body.appendChild(a); if (i == thread.length - 1) q.scrollIntoView({block: 'start'});
    });
    $('cl').textContent = left == null ? '' : T('Free credits left today:') + ' ' + left;
  }
  function note(s) { $('cn').textContent = s ? T(s) : ''; $('cn').hidden = !s; }
  function ask(text) {
    text = (text || '').trim(); if (busy || (!text && !file)) { open(); draw(); return; }
    var q = file ? (text || 'Summarize this text file.') + '\n\nAttached text: ' + file.name + '\n' + file.content : text;
    if (q.length > 2500) { open(); note('Please make your message or file shorter.'); return; }
    var t = {q: text + (file ? (text ? '\n\n' : '') + file.name : ''), a: ''}, was = file; thread.push(t); busy = true; open(); draw(); note('');
    Promise.resolve(hello()).then(function () {
      if (signed && !was) { location.href = '/ai/chat?prompt=' + encodeURIComponent(q); return new Promise(function () {}); }
      return fetch(base + '/trial-chat', {method: 'POST', credentials: 'same-origin', headers: {'Content-Type': 'application/json', Accept: 'application/json', 'X-CSRF-TOKEN': csrf}, body: JSON.stringify({prompt: q})});
    }).then(function (r) { if (r.status == 419) { ready = null; throw 0; } return r.json().then(function (j) { return [r, j]; }); }).then(function (x) {
      var j = x[1]; t.a = j.answer || ''; if (j.credits_left != null) left = j.credits_left;
      if (x[0].ok && t.a) pick(null);
      if (j.requires_signup || x[0].status == 402 || (left != null && +left <= 0)) { $('cs').hidden = false; if (!t.a) t.a = T('Your free guest messages are used up. Create a free account for 300 credits every day.'); }
      if (!t.a) throw 0;
    }).catch(function () { t.a = T('Could not reach the AI right now. Please try again in a moment.'); }).then(function () { busy = false; draw(); if (window.mzTalk) { window.mzTalk = 0; speak(t.a); } });
  }
  // read aloud
  var say = null; function hush() { if (window.speechSynthesis) speechSynthesis.cancel(); if (say) { say.textContent = T('Read aloud'); say = null; } }
  function speak(s, b) {
    var same = say && say == b; hush(); if (same) return; if (!window.speechSynthesis) return note('Read aloud does not work in this browser.');
    var x = d.createElement('div'); x.innerHTML = md(s); var u = new SpeechSynthesisUtterance(x.textContent.slice(0, 1800)), l = d.documentElement.lang || 'en'; u.lang = l;
    var v = speechSynthesis.getVoices().filter(function (v) { return v.lang.slice(0, 2).toLowerCase() == l.slice(0, 2); })[0]; if (v) u.voice = v;
    if (b) { say = b; b.textContent = T('Stop'); u.onend = u.onerror = function () { if (say == b) hush(); }; } speechSynthesis.speak(u);
  }
  // file: text, CSV, Markdown or JSON, the same as before
  function pick(f) { file = f; d.querySelectorAll('.fl').forEach(function (e) { e.hidden = !f; e.firstChild.textContent = f ? f.name : ''; }); }
  function read(f, tell) {
    if (!f) return; if (!/\.(txt|csv|md|json)$/i.test(f.name) || f.size > 12000) return tell('Choose a text, CSV, Markdown or JSON file under 12 KB. For PDF and pictures, log in first.');
    f.text().then(function (c) { if (!c.trim()) return tell('This file is empty.'); if (c.length > 1800) return tell('This file is too long for a guest. Log in for bigger files.'); pick({name: f.name, content: c}); tell(''); }).catch(function () { tell('This file could not be read.'); });
  }
  var rec = null; function listen(btn, field, tell, done) {
    if (rec) { rec.stop(); return; } var R = window.SpeechRecognition || window.webkitSpeechRecognition; if (!R) return tell('Voice does not work in this browser. Please type.');
    try { rec = new R(); } catch (e) { rec = null; return tell('Voice does not work in this browser. Please type.'); }
    var got = '', bad = 0; rec.lang = d.documentElement.lang || navigator.language || 'en-US'; rec.interimResults = true; btn.classList.add('on'); tell('Listening. Speak now.');
    rec.onresult = function (e) { got = [].map.call(e.results, function (r) { return r[0].transcript; }).join(''); field.dataset.m = 1; field.value = got; field.dispatchEvent(new Event('input')); };
    rec.onerror = function (e) { bad = 1; tell(e.error == 'not-allowed' ? 'Please allow the microphone, then try again.' : 'I did not hear you. Please try again.'); };
    rec.onend = function () { rec = null; btn.classList.remove('on'); if (!bad) tell(got ? '' : 'I did not hear you. Please try again.'); if (got && done) done(got); };
    try { rec.start(); } catch (e) { rec = null; btn.classList.remove('on'); }
  }
  function wire(form, field, tell, send) {
    var ic = form.querySelectorAll('.ic'), fi = form.querySelector('[type=file]');
    ic[0].onclick = function () { fi.click(); }; fi.onchange = function () { var f = fi.files[0]; read(f, tell); fi.value = ''; };
    ic[1].onclick = function () { listen(ic[1], field, tell); };
    ic[2].onclick = function () { listen(ic[2], field, tell, function (s) { window.mzTalk = 1; field.value = ''; send(s); }); };
    form.addEventListener('submit', function (e) { e.preventDefault(); var v = field.value; field.value = ''; delete field.dataset.m; field.blur(); send(v); });
  }
  [['af', 'q1'], ['af2', 'q2']].forEach(function (p) { var f = $(p[0]), n = f.querySelector('.nt'); wire(f, $(p[1]), function (s) { n.textContent = s ? T(s) : ''; n.hidden = !s; }, ask); });
  wire($('cf'), inp, note, ask);
  $('af3').addEventListener('submit', function (e) { e.preventDefault(); var b = $('q3'), v = b.value.trim(); if (!v) { b.focus(); return; } b.value = ''; b.blur(); if (window.mzMode) location.href = '/ai/chat?prompt=' + encodeURIComponent(v); else ask(v); });
  inp.addEventListener('keydown', function (e) { if (e.key == 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); $('cf').requestSubmit(); } });
  d.querySelectorAll('.fl button').forEach(function (b) { b.onclick = function () { pick(null); }; });
  $('cx').onclick = close; $('cw').onclick = function () { if (busy) return; hush(); thread = []; pick(null); $('cs').hidden = true; note(''); draw(); inp.focus(); };
  addEventListener('keydown', function (e) { if (e.key == 'Escape' && !box.hidden) close(); });
  box.addEventListener('wheel', function (e) { e.stopPropagation(); }, {passive: true});
  d.querySelectorAll('[data-chat]').forEach(function (a) { a.addEventListener('click', function (e) { if (a.getAttribute('data-chat') != 'free') return; e.preventDefault(); open(); draw(); }); });
  addEventListener('mz-ask', function (e) { ask(e.detail); });
  // other pages open a question here: /?ask=...
  var a = new URLSearchParams(location.search).get('ask'); if (a) { history.replaceState(null, '', location.pathname); ask(a.slice(0, 2000)); }
  // old section addresses still work
  if (/^#(features|ai-os|build-and-secure|industries|secure|compare|faq|shop-[a-z]+|mzs-[a-z]+)$/.test(location.hash)) location.replace('/ai/?tour=1' + location.hash);
  if (location.hash == '#plans') location.hash = '#prices';
  // dark or light, shared with all other pages
  function theme(x) { d.documentElement.classList.toggle('dark', x == 'dark'); $('th').setAttribute('aria-pressed', x == 'dark'); }
  try { theme(localStorage.getItem('mz_theme')); } catch (e) {}
  $('th').onclick = function () { var x = d.documentElement.classList.contains('dark') ? 'light' : 'dark'; theme(x); try { localStorage.setItem('mz_theme', x); } catch (e) {} };
  // page counter and partner links, the same as other pages
  try { navigator.sendBeacon('/api/track.php', new Blob([JSON.stringify({p: '/', r: d.referrer})], {type: 'application/json'})); } catch (e) {}
  try { var m = location.search.match(/[?&]ref=([a-z0-9-]{1,40})/i); if (m && !/(^|; )muz_ref=/.test(d.cookie)) { d.cookie = 'muz_ref=' + m[1].toLowerCase() + '; max-age=7776000; path=/; SameSite=Lax; Secure'; fetch('/partners-api.php?a=click', {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify({ref: m[1].toLowerCase()}), keepalive: true}); } } catch (e) {}
  // very old device without 3D: the same page, without the ball
  var flat = function () { d.documentElement.classList.add('flat'); }; window.mzFlat = flat;
  try { var c = d.createElement('canvas'); if (!(c.getContext('webgl2'))) flat(); } catch (e) { flat(); }
  setTimeout(function () { if (!window.__p) flat(); }, 25000);
})();
