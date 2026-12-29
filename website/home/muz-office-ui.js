/* Office Converter screen (2026-12-26). The work is done in muz-office.js. */
(function () {
  var d = document, $ = function (i) { return d.getElementById(i); }, N = { pdf: 'PDF', docx: 'Word', xlsx: 'Excel', pptx: 'PowerPoint', txt: 'Plain text', csv: 'CSV' }, KN = { word: 'Word file', excel: 'Excel file', csv: 'CSV file', ppt: 'PowerPoint file', pdf: 'PDF file', txt: 'Text file' }, chain = Promise.resolve(), urls = [];
  var say = function (t, bad) { var e = $('of-say'); e.textContent = t; e.className = bad ? 'bad' : ''; };
  var add = function (files) {
    var L = $('of-list'), ul = L.querySelector('ul'), n = 0; say('');
    [].forEach.call(files, function (f) {
      var k = MZOFF.kind(f); if (!k || k === 'old') { say(k === 'old' ? f.name + ' is an old file type. Open it and save it as .docx, .xlsx or .pptx first.' : f.name + ' is not supported. Use Word, Excel, PowerPoint, PDF, CSV or text.', true); return; }
      if (f.size > 60 * 1048576) { say(f.name + ' is too big. Please use a file under 60 MB.', true); return; } n++;
      var li = d.createElement('li'), h = d.createElement('div'), b = d.createElement('b'), s = d.createElement('span'), x = d.createElement('button'), g = d.createElement('div'), o = d.createElement('div'); li.dataset.kind = k; b.textContent = f.name; s.textContent = KN[k] + ', ' + (f.size < 1048576 ? Math.max(1, Math.round(f.size / 1024)) + ' KB' : (f.size / 1048576).toFixed(1) + ' MB'); h.className = 'of-h'; h.appendChild(b); h.appendChild(s);
      x.type = 'button'; x.className = 'pe-btn of-x'; x.textContent = 'Remove'; x.setAttribute('aria-label', 'Remove ' + f.name); x.onclick = function () { li.remove(); if (!ul.children.length) L.hidden = true; }; h.appendChild(x);
      g.className = 'of-g'; g.setAttribute('role', 'group'); g.setAttribute('aria-label', 'Turn ' + f.name + ' into'); o.className = 'of-o'; o.setAttribute('role', 'status');
      MZOFF.to[k].forEach(function (t) { var q = d.createElement('button'); q.type = 'button'; q.className = 'of-t of-' + t; q.textContent = N[t]; q.setAttribute('aria-label', 'Turn into ' + N[t]); q.onclick = function () { if (q.disabled) return; q.disabled = true; chain = chain.then(function () { return go(f, t, o, q); }); }; g.appendChild(q); });
      /* 2026-12-29: opened as #word-xlsx from the home page: change the file by itself */
      if (WANT && WANT[1] === k) { var w = g.querySelector('.of-' + WANT[2]); if (w) setTimeout(function () { w.click(); }, 50); }
      li.appendChild(h); li.appendChild(g); li.appendChild(o); ul.appendChild(li);
    });
    if (n) { L.hidden = false; L.scrollIntoView({ behavior: 'smooth', block: 'center' }); }
  };
  var go = async function (f, t, o, q) {
    var p = d.createElement('p'); o.appendChild(p); p.textContent = 'Working...'; q.classList.add('on');
    try {
      var b = await MZOFF.convert(f, t, function (m) { p.textContent = m; }), n = f.name.replace(/\.[^.]+$/, '') + '.' + (b.ext || t), u = URL.createObjectURL(b), a = d.createElement('a'); urls.push(u); a.href = u; a.download = n; a.className = 'pe-go'; a.textContent = 'Download ' + N[t];
      p.textContent = ''; p.appendChild(a); p.appendChild(d.createTextNode(' ' + n + ' is ready.' + (b.note ? ' ' + b.note : ''))); if (t === 'pdf') { var e = d.createElement('a'); e.href = '/pdf-editor'; e.textContent = 'Edit or sign a PDF'; p.appendChild(d.createTextNode(' ')); p.appendChild(e); } a.click();
    } catch (e) { p.className = 'bad'; p.textContent = e && e.message ? e.message : 'That did not work. Please try another file.'; }
    q.disabled = false; q.classList.remove('on');
  };
  var WANT = /^#(word|excel|ppt|pdf)-(pdf|docx|xlsx|pptx)$/.exec(location.hash);
  var wire = function () { if (WANT) { var hh = d.querySelector('h1'); if (hh) hh.textContent = { word: 'Word', excel: 'Excel', ppt: 'PowerPoint', pdf: 'PDF' }[WANT[1]] + ' to ' + N[WANT[2]]; } var i = $('of-file'), z = $('of'); i.addEventListener('change', function () { add(i.files); i.value = ''; }); ['dragover', 'drop'].forEach(function (n) { z.addEventListener(n, function (e) { e.preventDefault(); z.classList.toggle('over', n === 'dragover'); if (n === 'drop') add(e.dataTransfer.files); }); }); z.addEventListener('dragleave', function () { z.classList.remove('over'); }); };
  if (d.readyState === 'loading') d.addEventListener('DOMContentLoaded', wire); else wire();
})();
