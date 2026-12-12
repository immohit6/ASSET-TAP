/* Terms of Service and Privacy Policy published in the Asset Tap owner portal (/api/legal/terms and /api/legal/privacy, same-origin).
   The server sends structured blocks, never HTML. They are rebuilt here from text nodes and a fixed set of elements, and links are kept
   only if they are https or mailto. If nothing is published, or a request fails, the page keeps its built-in text. */
(function () {
  'use strict';
  var live = document.getElementById('legal-live'); if (!live) return;
  var TITLE = { terms: 'Terms of Service', privacy: 'Privacy Policy' };
  var HEAD = "font-family:'Bricolage Grotesque',sans-serif;font-weight:800;letter-spacing:-0.04em;margin:0;";
  var BODY = 'margin:0;color:#3C4659;line-height:1.6;font-size:18px;max-width:760px;';

  function okHref(h) {
    return typeof h === 'string' && h.length <= 500 && !/[\s<>"'`\\\u0000-\u001f]/.test(h) &&
      (/^https:\/\/[^/@\s]+([/?#].*)?$/i.test(h) || /^mailto:[^\s@<>,;?]+@[^\s@<>,;?]+\.[^\s@<>,;?]{2,}$/i.test(h));
  }
  function el(tag, css, parent) { var e = document.createElement(tag); if (css) e.style.cssText = css; if (parent) parent.appendChild(e); return e; }
  function inline(parent, parts) {
    if (!Array.isArray(parts)) return;
    parts.slice(0, 400).forEach(function (p) {
      if (!p || typeof p.text !== 'string') return;
      var node = document.createTextNode(p.text.slice(0, 2000));
      var wrap = node;
      if (p.bold) { var b = document.createElement('strong'); b.appendChild(wrap); wrap = b; }
      if (p.italic) { var i = document.createElement('em'); i.appendChild(wrap); wrap = i; }
      if (okHref(p.href)) { var a = document.createElement('a'); a.setAttribute('href', p.href); a.setAttribute('rel', 'noopener noreferrer'); a.style.cssText = 'color:#2447F5;text-decoration:underline'; a.appendChild(wrap); wrap = a; }
      parent.appendChild(wrap);
    });
  }
  function render(root, blocks) {
    if (!Array.isArray(blocks)) return;
    blocks.slice(0, 4000).forEach(function (b) {
      if (!b || typeof b.type !== 'string') return;
      var e;
      switch (b.type) {
        case 'h1': case 'h2': e = el('h3', HEAD + 'font-size:clamp(24px,3vw,34px);line-height:1.1;margin-top:16px', root); inline(e, b.inline); break;
        case 'h3': e = el('h4', HEAD + 'font-size:22px;line-height:1.2;margin-top:8px', root); inline(e, b.inline); break;
        case 'p': e = el('p', BODY, root); inline(e, b.inline); break;
        case 'quote': e = el('p', BODY + 'border-left:4px solid #AEB8CC;padding-left:16px', root); inline(e, b.inline); break;
        case 'ul': case 'ol':
          e = el(b.type, BODY + 'padding-left:28px;display:flex;flex-direction:column;gap:6px', root);
          (Array.isArray(b.items) ? b.items.slice(0, 500) : []).forEach(function (it) { inline(el('li', '', e), it); });
          break;
        case 'hr': el('hr', 'border:0;border-top:1px solid #AEB8CC;width:100%;max-width:760px;margin:8px 0', root); break;
      }
    });
  }
  function date(iso) {
    var d = new Date(iso); if (isNaN(d.getTime())) return '';
    return d.toLocaleDateString('en-AU', { timeZone: 'Australia/Sydney', day: 'numeric', month: 'long', year: 'numeric' });
  }
  function load(doc) {
    var ctl = typeof AbortController !== 'undefined' ? new AbortController() : null;
    var timer = setTimeout(function () { if (ctl) ctl.abort(); }, 8000);
    return fetch('/api/legal/' + doc, { credentials: 'omit', headers: { Accept: 'application/json' }, signal: ctl ? ctl.signal : undefined })
      .then(function (r) { clearTimeout(timer); return r.ok ? r.json() : null; })
      .then(function (d) { return d && d.ok && d.doc === doc && typeof d.version === 'string' && Array.isArray(d.blocks) ? d : null; })
      .catch(function () { clearTimeout(timer); return null; });
  }
  Promise.all([load('terms'), load('privacy')]).then(function (res) {
    var shown = 0;
    ['terms', 'privacy'].forEach(function (doc, i) {
      var d = res[i], box = document.getElementById('legal-' + doc);
      if (!d || !box) return;
      box.textContent = '';
      var h = el('h2', HEAD + 'font-size:clamp(34px,4.4vw,56px);line-height:1;max-width:820px', box); h.textContent = TITLE[doc];
      var v = el('div', "font-family:'JetBrains Mono',monospace;font-size:13px;letter-spacing:0.06em;color:#2447F5", box);
      v.textContent = 'VERSION ' + d.version.slice(0, 40) + (date(d.effective_from) ? ', EFFECTIVE ' + date(d.effective_from).toUpperCase() : '');
      var body = el('div', 'display:flex;flex-direction:column;gap:16px', box);
      // the page already shows the title above, so a leading "# Terms of Service" heading in the owner's text would repeat it
      render(body, d.blocks[0] && d.blocks[0].type === 'h1' ? d.blocks.slice(1) : d.blocks);
      box.style.cssText = 'display:flex;flex-direction:column;gap:24px'; box.hidden = false; shown++;
    });
    if (!shown) return;
    live.hidden = false;
    var s = document.getElementById('legal-static'); if (s) s.hidden = true;
    var t = document.getElementById('legal-title'); if (t) t.textContent = 'Terms and Privacy';
    var n = document.getElementById('legal-intro'); if (n) n.textContent = 'These are the versions in force today.';
  });
})();
