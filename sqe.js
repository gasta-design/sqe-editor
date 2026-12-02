/*!
 * SQE — innholdsredigering for Squarespace-kodeblokker
 * v0.4.0 · MIT
 *
 * Lastes inn via Code Injection. Kjører bare i Squarespace-redigeringsverktøyet
 * (nettstedet åpnet i /config-rammen); på den offentlige siden avslutter det umiddelbart.
 * Redigerer bare elementer merket med data-sqe-*-attributter (se KONVENSJON.md).
 */
(function () {
  'use strict';
  if (window.__SQE__) return;
  var VERSION = '0.4.0';
  window.__SQE__ = { version: VERSION };

  var store = (function () { try { return window.localStorage; } catch (e) { return null; } })();
  function sget(k) { try { return store && store.getItem(k); } catch (e) { return null; } }
  function sset(k, v) { try { store && store.setItem(k, v); } catch (e) {} }
  var DEBUG = sget('sqe-debug') === '1';
  function log() { if (DEBUG && window.console) console.log.apply(console, ['[SQE]'].concat([].slice.call(arguments))); }

  // ---------- Når verktøyet aktiveres ----------
  function isEditorContext() {
    if (window.SQE_FORCE) return true;
    // Squarespace viser kodeblokker i en sandkasse-ramme (about:srcdoc) i redigeringsmodus – ikke kjør der
    try { if (location.protocol === 'about:') return false; } catch (e) {}
    try { if (/[?&]sqe(=|&|$)/.test(location.search)) return true; } catch (e) {}
    if (sget('sqe-force') === '1') return true;
    if (window.top === window.self) return false;
    // Same domain as the editor (site.squarespace.com/config or custom domain/config)
    try { if (/^\/config/.test(window.top.location.pathname)) return true; } catch (e) {}
    // Editor opened from another domain (e.g. account.squarespace.com): the site frame is then cross-origin
    try {
      var ctx = window.Static && window.Static.SQUARESPACE_CONTEXT;
      if (ctx && ctx.authenticatedAccount) return true;
    } catch (e) {}
    try {
      var b = document.body || document.documentElement;
      if (b && /\bsqs-edit-mode\b/.test(b.className)) return true;
    } catch (e) {}
    try {
      var ao = location.ancestorOrigins;
      if (ao) for (var i = 0; i < ao.length; i++) if (/\.squarespace\.com$/.test(ao[i])) return true;
    } catch (e) {}
    return false;
  }
  if (!isEditorContext()) return;

  // ---------- Konvensjon ----------
  var A = {
    block: 'data-sqe-block', title: 'data-sqe-title', colors: 'data-sqe-colors',
    text: 'data-sqe-text', html: 'data-sqe-html', link: 'data-sqe-link', linkText: 'data-sqe-link-text',
    image: 'data-sqe-image', list: 'data-sqe-list', item: 'data-sqe-item'
  };
  var FIELD_SEL = '[' + A.text + '],[' + A.link + '],[' + A.image + ']';

  function visible(el) { return !!(el && el.isConnected && el.getClientRects().length); }
  function cssEsc(s) { return window.CSS && CSS.escape ? CSS.escape(s) : String(s).replace(/["\\]/g, '\\$&'); }
  function arr(x) { return [].slice.call(x || []); }

  // ---------- Finne koderedigereren ----------
  function sameOriginDocs() {
    var out = [], seen = [];
    function add(w) {
      try {
        var d = w.document;
        if (!d || seen.indexOf(d) !== -1) return;
        seen.push(d); out.push({ win: w, doc: d });
        for (var i = 0; i < w.frames.length; i++) add(w.frames[i]);
      } catch (e) { /* annet domene */ }
    }
    add(window.top); add(window);
    return out;
  }

  function setNativeValue(el, v) {
    var desc = Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el), 'value');
    if (desc && desc.set) desc.set.call(el, v); else el.value = v;
    el.dispatchEvent(new Event('input', { bubbles: true }));
    el.dispatchEvent(new Event('change', { bubbles: true }));
  }

  function findCodeEditors() {
    var found = [];
    sameOriginDocs().forEach(function (ctx) {
      var d = ctx.doc, w = ctx.win;
      arr(d.querySelectorAll('.CodeMirror')).forEach(function (el) {
        var cm = el.CodeMirror;
        if (cm && visible(el)) found.push({ kind: 'CodeMirror 5', el: el, get: function () { return cm.getValue(); }, set: function (v) { cm.setValue(v); } });
      });
      arr(d.querySelectorAll('.cm-editor')).forEach(function (el) {
        var c = el.querySelector('.cm-content');
        var view = c && ((c.cmTile && c.cmTile.view) || (c.cmView && (c.cmView.view || (c.cmView.rootView && c.cmView.rootView.view))));
        if (view && visible(el)) found.push({
          kind: 'CodeMirror 6', el: el,
          get: function () { return view.state.doc.toString(); },
          set: function (v) { view.dispatch({ changes: { from: 0, to: view.state.doc.length, insert: v } }); }
        });
      });
      arr(d.querySelectorAll('.ace_editor')).forEach(function (el) {
        var ed = el.env && el.env.editor;
        if (ed && visible(el)) found.push({ kind: 'Ace', el: el, get: function () { return ed.getValue(); }, set: function (v) { ed.setValue(v, -1); } });
      });
      try {
        if (w.monaco && w.monaco.editor && w.monaco.editor.getEditors) {
          w.monaco.editor.getEditors().forEach(function (ed) {
            var el = ed.getDomNode();
            if (el && visible(el)) found.push({ kind: 'Monaco', el: el, get: function () { return ed.getValue(); }, set: function (v) { ed.setValue(v); } });
          });
        }
      } catch (e) {}
      arr(d.querySelectorAll('textarea')).forEach(function (el) {
        if (!visible(el) || el.closest('.CodeMirror,.cm-editor,.ace_editor,.monaco-editor')) return;
        found.push({ kind: 'textarea', el: el, get: function () { return el.value; }, set: function (v) { setNativeValue(el, v); } });
      });
    });
    var hits = found.filter(function (e) { try { return e.get().indexOf(A.block) !== -1; } catch (x) { return false; } });
    log('redigerere:', found.map(function (e) { return e.kind; }), 'med data-sqe-block:', hits.length);
    return hits;
  }

  // ---------- Kildemodell ----------
  function parseSource(html) { var t = document.createElement('template'); t.innerHTML = html; return t; }
  function serialize(t) { return t.innerHTML; }

  function srcBlocks() { return arr(state.tpl.content.querySelectorAll('[' + A.block + ']')); }
  function renderedRoot(id) { return document.querySelector('[' + A.block + '="' + cssEsc(id) + '"]'); }
  // I redigeringsmodus vises kodeblokken i en sandkasse-ramme (srcdoc) som ikke kan nås direkte, og
  // Squarespace tilbakestiller den hvis den endres. Forhåndsvisningen vises derfor i en egen ramme oppå.
  function sqsSandboxes() {
    return arr(document.querySelectorAll('iframe[srcdoc]')).filter(function (f) { return !f.classList.contains('sqe-preview'); });
  }
  function sandboxFor(id) {
    var needle = A.block + '="' + id + '"';
    return sqsSandboxes().filter(function (f) { return (f.getAttribute('srcdoc') || '').indexOf(needle) !== -1; })[0] || null;
  }
  function sandboxIds() {
    var ids = [];
    sqsSandboxes().forEach(function (f) {
      var re = /data-sqe-block="([^"]+)"/g, m, t = f.getAttribute('srcdoc') || '';
      while ((m = re.exec(t))) if (ids.indexOf(m[1]) === -1) ids.push(m[1]);
    });
    return ids;
  }
  var sbTimer = null;
  function scheduleSandboxSync() { clearTimeout(sbTimer); sbTimer = setTimeout(syncSandboxes, 300); }
  function previewFor(f) {
    var ov = f.nextElementSibling;
    if (ov && ov.classList.contains('sqe-preview')) return ov;
    ov = f.ownerDocument.createElement('iframe');
    ov.className = 'sqe-preview';
    ov.setAttribute('sandbox', 'allow-scripts');
    ov.setAttribute('aria-hidden', 'true');
    ov.tabIndex = -1;
    var par = f.parentElement;
    if (getComputedStyle(par).position === 'static') par.style.position = 'relative';
    f.insertAdjacentElement('afterend', ov);
    return ov;
  }
  function placePreview(f, ov) {
    ov.style.cssText = 'position:absolute;border:0;margin:0;padding:0;pointer-events:none;background:transparent;z-index:1;' +
      'left:' + f.offsetLeft + 'px;top:' + f.offsetTop + 'px;width:' + f.offsetWidth + 'px;height:' + f.offsetHeight + 'px';
    f.style.visibility = 'hidden';
  }
  function clearPreviews() {
    arr(document.querySelectorAll('iframe.sqe-preview')).forEach(function (ov) {
      var f = ov.previousElementSibling; if (f && f.tagName === 'IFRAME') f.style.visibility = '';
      ov.remove();
    });
  }
  function syncSandboxes() {
    if (!state.tpl) return;
    if (serialize(state.tpl) === state.base) { clearPreviews(); return; }
    srcBlocks().forEach(function (s) {
      var id = s.getAttribute(A.block);
      if (renderedRoot(id)) return;
      var f = sandboxFor(id); if (!f) return;
      try {
        var d = new DOMParser().parseFromString(f.getAttribute('srcdoc'), 'text/html');
        var el = d.querySelector('[' + A.block + '="' + cssEsc(id) + '"]'); if (!el) return;
        el.outerHTML = s.outerHTML;
        var html = '<!doctype html>' + d.documentElement.outerHTML;
        var ov = previewFor(f);
        placePreview(f, ov);
        if (ov.getAttribute('srcdoc') !== html) ov.setAttribute('srcdoc', html);
      } catch (e) { log('forhåndsvisning', e); }
    });
  }
  // Motparten på siden slås opp på nytt hver gang, fordi Squarespace tegner blokken på nytt.
  function renderedField(id, idx, srcCount) {
    var r = renderedRoot(id); if (!r) return null;
    var list = r.querySelectorAll(FIELD_SEL);
    return list.length === srcCount ? list[idx] : null;
  }
  function syncRendered() {
    srcBlocks().forEach(function (s) {
      var r = renderedRoot(s.getAttribute(A.block)); if (!r) return;
      var st = s.getAttribute('style'); if (st == null) r.removeAttribute('style'); else r.setAttribute('style', st);
      r.innerHTML = s.innerHTML;
    });
  }

  // ---------- Tekst ----------
  function readText(el) {
    var out = '';
    el.childNodes.forEach(function (n) { out += n.nodeName === 'BR' ? '\n' : n.textContent.replace(/\s+/g, ' '); });
    return out.split('\n').map(function (s) { return s.trim(); }).join('\n').trim();
  }
  function writeText(el, v) {
    var d = el.ownerDocument; el.textContent = '';
    v.split('\n').forEach(function (line, i) { if (i) el.appendChild(d.createElement('br')); el.appendChild(d.createTextNode(line)); });
  }
  var ALLOWED = /^(B|STRONG|I|EM|U|BR|SPAN|A|SMALL|SUP|SUB)$/;
  function sanitize(html) {
    var t = document.createElement('template'); t.innerHTML = html;
    arr(t.content.querySelectorAll('*')).forEach(function (el) {
      if (!ALLOWED.test(el.tagName)) {
        if (/^(SCRIPT|STYLE|IFRAME|OBJECT|EMBED)$/.test(el.tagName)) { el.remove(); return; }
        el.replaceWith.apply(el, arr(el.childNodes)); return;
      }
      arr(el.attributes).forEach(function (a) {
        if (/^on/i.test(a.name) || (a.name === 'href' && /^\s*javascript:/i.test(a.value))) el.removeAttribute(a.name);
      });
    });
    return t.innerHTML;
  }

  // ---------- Farger ----------
  function parseColors(s) {
    if (!s) return [];
    return s.split(';').map(function (p) {
      var i = p.indexOf(':'); if (i < 0) return null;
      var v = p.slice(0, i).trim(), l = p.slice(i + 1).trim();
      return /^--[\w-]+$/.test(v) ? { v: v, l: l || v } : null;
    }).filter(Boolean);
  }
  function toHex(v) {
    v = (v || '').trim();
    var m = /^#([0-9a-f]{3})$/i.exec(v);
    if (m) return '#' + m[1].split('').map(function (c) { return c + c; }).join('').toLowerCase();
    if (/^#[0-9a-f]{6}$/i.test(v)) return v.toLowerCase();
    if (/^#[0-9a-f]{8}$/i.test(v)) return v.slice(0, 7).toLowerCase();
    m = /^rgba?\(\s*(\d+)[\s,]+(\d+)[\s,]+(\d+)/i.exec(v);
    if (m) return '#' + [m[1], m[2], m[3]].map(function (n) { return ('0' + (+n).toString(16)).slice(-2); }).join('');
    return null;
  }
  function validColor(v) { return !!(window.CSS && CSS.supports && CSS.supports('color', v)); }

  // ---------- Tilstand ----------
  var state = {
    editor: null, tpl: null, base: null, dirty: false,
    history: [], future: [], lastKey: null, lastTime: 0, open: false, mode: null, timer: null
  };

  function change(key, label, fn) {
    var now = Date.now();
    if (!(state.lastKey === key && now - state.lastTime < 1200)) {
      state.history.push({ html: serialize(state.tpl), label: label });
      if (state.history.length > 100) state.history.shift();
    }
    state.lastKey = key; state.lastTime = now; state.future = [];
    fn();
    scheduleSandboxSync();
    setDirty(true);
  }
  function restore(html) {
    state.tpl = parseSource(html); state.lastKey = null;
    syncRendered(); scheduleSandboxSync(); render(); setDirty(html !== state.base);
  }
  function undo() {
    var prev = state.history.pop(); if (!prev) return;
    state.future.push({ html: serialize(state.tpl), label: prev.label });
    restore(prev.html); setStatus('Angret: ' + prev.label);
  }
  function redo() {
    var next = state.future.pop(); if (!next) return;
    state.history.push({ html: serialize(state.tpl), label: next.label });
    restore(next.html); setStatus('Gjentatt: ' + next.label);
  }
  function setDirty(d) {
    state.dirty = d;
    ui.undo.disabled = !state.history.length;
    ui.redo.disabled = !state.future.length;
    ui.apply.disabled = !(d && state.editor);
    ui.copy.disabled = !state.tpl;
    if (d && state.editor) setStatus('Det finnes endringer som ikke er overført til kodeblokken ennå.');
  }

  // ---------- UI-hjelpere ----------
  var host, root, ui = {};
  function h(tag, attrs, children) {
    var el = document.createElement(tag);
    if (attrs) Object.keys(attrs).forEach(function (k) {
      var v = attrs[k]; if (v == null || v === false) return;
      if (k === 'class') el.className = v;
      else if (k === 'text') el.textContent = v;
      else if (k.slice(0, 2) === 'on') el.addEventListener(k.slice(2), v);
      else el.setAttribute(k, v === true ? '' : v);
    });
    (children || []).forEach(function (c) { if (c != null) el.appendChild(typeof c === 'string' ? document.createTextNode(c) : c); });
    return el;
  }
  var uid = 0;
  function fieldWrap(label, control, note) {
    var id = 'sqe-f' + (++uid);
    var target = control.matches('input,textarea') ? control : control.querySelector('input,textarea');
    if (target) target.id = id;
    return h('div', { class: 'field' }, [h('label', { for: id, text: label }), control, note ? h('p', { class: 'note', text: note }) : null]);
  }
  function setStatus(msg, kind) { ui.status.textContent = msg; ui.status.className = 'status' + (kind ? ' ' + kind : ''); }

  var reduceMotion = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  var hlTimer;
  function highlight(el) {
    if (!el) return;
    el.scrollIntoView({ block: 'center', behavior: reduceMotion ? 'auto' : 'smooth' });
    var prev = el.style.outline, prevOff = el.style.outlineOffset;
    el.style.outline = '2px dashed #2f6fb0'; el.style.outlineOffset = '3px';
    clearTimeout(hlTimer);
    hlTimer = setTimeout(function () { el.style.outline = prev; el.style.outlineOffset = prevOff; }, 1400);
  }

  // ---------- Felter ----------
  function makeCtx(srcRoot) {
    var id = srcRoot.getAttribute(A.block);
    var fields = arr(srcRoot.querySelectorAll(FIELD_SEL));
    return {
      id: id, fields: fields,
      r: function (el) { return renderedField(id, fields.indexOf(el), fields.length); },
      key: function (el, part) { return id + ':' + fields.indexOf(el) + ':' + part; }
    };
  }

  function textField(el, ctx) {
    var label = el.getAttribute(A.text) || 'Tekst';
    var isHtml = el.hasAttribute(A.html);
    var val = isHtml ? el.innerHTML.trim() : readText(el);
    var multi = isHtml || /\n/.test(val) || val.length > 50;
    var input = multi ? h('textarea', { rows: String(Math.min(8, Math.max(2, Math.ceil(val.length / 40)))) }) : h('input', { type: 'text' });
    input.value = val;
    input.addEventListener('focus', function () { highlight(ctx.r(el)); });
    input.addEventListener('input', function () {
      change(ctx.key(el, 't'), label, function () {
        var r = ctx.r(el);
        if (isHtml) { var s = sanitize(input.value); el.innerHTML = s; if (r) r.innerHTML = s; }
        else { writeText(el, input.value); if (r) writeText(r, input.value); }
      });
    });
    return fieldWrap(label, input, isHtml ? 'Du kan bruke enkel formatering: <strong>, <em>, <br>.' : null);
  }

  function linkField(el, ctx) {
    var label = el.getAttribute(A.link) || 'Lenke';
    var tEl = el.querySelector('[' + A.linkText + ']') || el;
    var textEditable = tEl !== el || !el.querySelector('*:not(br)');
    var group = h('fieldset', { class: 'group' }, [h('legend', { text: label })]);

    if (textEditable) {
      var t = h('input', { type: 'text' }); t.value = readText(tEl);
      t.addEventListener('focus', function () { highlight(ctx.r(el)); });
      t.addEventListener('input', function () {
        change(ctx.key(el, 't'), label + ': tekst', function () {
          writeText(tEl, t.value);
          var r = ctx.r(el); if (r) writeText(r.querySelector('[' + A.linkText + ']') || r, t.value);
        });
      });
      group.appendChild(fieldWrap('Tekst', t));
    }

    var href = h('input', { type: 'text', list: 'sqe-pages', spellcheck: 'false', placeholder: '/side eller https://…' });
    href.value = el.getAttribute('href') || '';
    href.addEventListener('focus', function () { highlight(ctx.r(el)); });
    href.addEventListener('change', function () {
      var v = href.value.trim();
      if (/^\s*javascript:/i.test(v)) { href.setAttribute('aria-invalid', 'true'); setStatus('Denne typen lenke er ikke tillatt.', 'err'); return; }
      href.removeAttribute('aria-invalid');
      change(ctx.key(el, 'h'), label + ': adresse', function () {
        el.setAttribute('href', v); var r = ctx.r(el); if (r) r.setAttribute('href', v);
      });
    });
    group.appendChild(fieldWrap('Adresse', href));

    var nt = h('input', { type: 'checkbox' }); nt.checked = el.getAttribute('target') === '_blank';
    nt.addEventListener('change', function () {
      change(ctx.key(el, 'n'), label + ': ny fane', function () {
        [el, ctx.r(el)].forEach(function (a) {
          if (!a) return;
          if (nt.checked) { a.setAttribute('target', '_blank'); a.setAttribute('rel', 'noopener'); }
          else { a.removeAttribute('target'); if (a.getAttribute('rel') === 'noopener') a.removeAttribute('rel'); }
        });
      });
    });
    group.appendChild(h('label', { class: 'check' }, [nt, 'Åpne i ny fane']));
    return group;
  }

  function imageField(el, ctx) {
    var label = el.getAttribute(A.image) || 'Bilde';
    var group = h('fieldset', { class: 'group' }, [h('legend', { text: label })]);
    var thumb = h('img', { class: 'thumb', alt: '', src: el.getAttribute('src') || '' });
    group.appendChild(thumb);
    var src = h('input', { type: 'text', spellcheck: 'false', placeholder: 'https://images.squarespace-cdn.com/…' });
    src.value = el.getAttribute('src') || '';
    src.addEventListener('focus', function () { highlight(ctx.r(el)); });
    src.addEventListener('change', function () {
      var v = src.value.trim();
      change(ctx.key(el, 's'), label + ': adresse', function () {
        [el, ctx.r(el)].forEach(function (img) {
          if (!img) return;
          img.setAttribute('src', v); img.removeAttribute('srcset'); img.removeAttribute('sizes');
        });
        thumb.src = v;
      });
    });
    group.appendChild(fieldWrap('Bildeadresse', src, 'Last opp bildet til Squarespace og lim inn adressen her.'));
    var alt = h('input', { type: 'text' }); alt.value = el.getAttribute('alt') || '';
    alt.addEventListener('input', function () {
      change(ctx.key(el, 'a'), label + ': beskrivelse', function () {
        el.setAttribute('alt', alt.value); var r = ctx.r(el); if (r) r.setAttribute('alt', alt.value);
      });
    });
    group.appendChild(fieldWrap('Beskrivelse (alt)', alt));
    return group;
  }

  function colorField(srcRoot, c) {
    var id = srcRoot.getAttribute(A.block);
    var val = srcRoot.style.getPropertyValue(c.v).trim();
    var text = h('input', { type: 'text', spellcheck: 'false', 'aria-label': c.l + ' (verdi)' }); text.value = val;
    var pick = h('input', { type: 'color', 'aria-label': c.l });
    var hx = toHex(val); if (hx) pick.value = hx;
    function apply(v) {
      change(id + ':' + c.v, 'Farge: ' + c.l, function () {
        srcRoot.style.setProperty(c.v, v);
        var r = renderedRoot(id); if (r) r.style.setProperty(c.v, v);
      });
    }
    pick.addEventListener('focus', function () { highlight(renderedRoot(id)); });
    pick.addEventListener('input', function () { text.value = pick.value; text.removeAttribute('aria-invalid'); apply(pick.value); });
    text.addEventListener('change', function () {
      var v = text.value.trim();
      if (!validColor(v)) { text.setAttribute('aria-invalid', 'true'); setStatus('«' + v + '» er ikke en farge. F.eks.: #1f6f5c', 'err'); return; }
      text.removeAttribute('aria-invalid');
      var x = toHex(v); if (x) pick.value = x;
      apply(v);
    });
    return fieldWrap(c.l, h('div', { class: 'color' }, [pick, text]), val ? null : 'Variabelen er ikke satt i blokkens style-attributt.');
  }

  // ---------- Gjentatte elementer ----------
  function listOp(label, fn) {
    change('list:' + Math.random(), label, fn);
    syncRendered(); render();
  }
  function itemTitle(item, n) {
    var f = item.querySelector('[' + A.text + ']');
    var t = f ? readText(f).split('\n')[0] : '';
    return n + '. ' + (t.length > 40 ? t.slice(0, 40) + '…' : t || 'Element');
  }
  function buildList(listEl, ctx) {
    var label = listEl.getAttribute(A.list) || 'Liste';
    var box = h('div', { class: 'list' }, [h('h3', { text: label })]);
    var items = function () { return arr(listEl.children).filter(function (c) { return c.hasAttribute(A.item); }); };
    var all = items();
    all.forEach(function (item, i) {
      var head = h('div', { class: 'item-head' }, [
        h('strong', { text: itemTitle(item, i + 1) }),
        h('button', { type: 'button', class: 'mini', 'aria-label': 'Flytt opp', disabled: i === 0, onclick: function () {
          listOp(label + ': flyttet', function () { item.previousElementSibling && listEl.insertBefore(item, item.previousElementSibling); });
        } }, ['↑']),
        h('button', { type: 'button', class: 'mini', 'aria-label': 'Flytt ned', disabled: i === all.length - 1, onclick: function () {
          listOp(label + ': flyttet', function () { var nx = item.nextElementSibling; if (nx) listEl.insertBefore(nx, item); });
        } }, ['↓']),
        h('button', { type: 'button', class: 'mini', onclick: function () {
          listOp(label + ': duplisert', function () { item.after(item.cloneNode(true)); });
        } }, ['Dupliser']),
        h('button', { type: 'button', class: 'mini danger', disabled: all.length <= 1, onclick: function () {
          listOp(label + ': fjernet', function () { item.remove(); });
        } }, ['Fjern'])
      ]);
      var body = h('div', { class: 'item' }, [head]);
      walk(item, body, ctx);
      box.appendChild(body);
    });
    box.appendChild(h('button', { type: 'button', class: 'ghost add', onclick: function () {
      var last = items().pop(); if (!last) return;
      listOp(label + ': lagt til', function () { last.after(last.cloneNode(true)); });
    } }, ['Legg til element']));
    return box;
  }

  function walk(node, container, ctx) {
    arr(node.children).forEach(function (el) {
      if (el.hasAttribute(A.list)) { container.appendChild(buildList(el, ctx)); return; }
      if (el.hasAttribute(A.text)) { container.appendChild(textField(el, ctx)); return; }
      if (el.hasAttribute(A.link)) container.appendChild(linkField(el, ctx));
      else if (el.hasAttribute(A.image)) container.appendChild(imageField(el, ctx));
      if (el.tagName !== 'STYLE' && el.tagName !== 'SCRIPT') walk(el, container, ctx);
    });
  }

  // ---------- Visning ----------
  function buildBlock(srcRoot) {
    var ctx = makeCtx(srcRoot);
    var rRoot = renderedRoot(ctx.id);
    var sec = h('section', { class: 'block' }, [h('h2', { text: srcRoot.getAttribute(A.title) || ctx.id })]);
    if (!sandboxFor(ctx.id) && (!rRoot || rRoot.querySelectorAll(FIELD_SEL).length !== ctx.fields.length)) {
      sec.appendChild(h('p', { class: 'note', text: 'Direkte forhåndsvisning fungerer ikke for denne blokken. Endringene vises når de er overført til kodeblokken.' }));
    }
    var colors = parseColors(srcRoot.getAttribute(A.colors));
    if (colors.length) {
      var cg = h('fieldset', { class: 'group' }, [h('legend', { text: 'Farger' })]);
      colors.forEach(function (c) { cg.appendChild(colorField(srcRoot, c)); });
      sec.appendChild(cg);
    }
    walk(srcRoot, sec, ctx);
    return sec;
  }

  function render() {
    var top = ui.body.scrollTop;
    ui.body.textContent = '';
    var blocks = srcBlocks();
    if (!blocks.length) {
      ui.body.appendChild(h('div', { class: 'empty' }, [h('p', { text: 'Denne kodeblokken har ingen elementer med data-sqe-block-attributtet.' })]));
      return;
    }
    blocks.forEach(function (b) { ui.body.appendChild(buildBlock(b)); });
    ui.body.scrollTop = top;
  }

  function renderEmpty() {
    ui.body.textContent = '';
    var onPage = arr(document.querySelectorAll('[' + A.block + ']')).map(function (b) { return { id: b.getAttribute(A.block), title: b.getAttribute(A.title), el: b }; });
    sandboxIds().forEach(function (id) { if (!onPage.some(function (o) { return o.id === id; })) onPage.push({ id: id, title: null, el: sandboxFor(id) }); });
    var box = h('div', { class: 'empty' }, [
      h('p', { text: 'Velg kodeblokken på siden og trykk «Edit custom code» i blokkens verktøylinje, så vises feltene her.' })
    ]);
    if (onPage.length) {
      box.appendChild(h('p', { class: 'note', text: 'Redigerbare blokker på denne siden:' }));
      var ul = h('ul', { class: 'blocks' });
      onPage.forEach(function (b) {
        ul.appendChild(h('li', null, [h('button', { type: 'button', class: 'link', onclick: function () { highlight(b.el); } },
          [b.title || b.id])]));
      });
      box.appendChild(ul);
    } else {
      box.appendChild(h('p', { class: 'note', text: 'Fant ingen redigerbare blokker på denne siden.' }));
    }
    ui.body.appendChild(box);
  }

  function collectPages() {
    var dl = root.getElementById('sqe-pages'); dl.textContent = '';
    var seen = {};
    arr(document.querySelectorAll('a[href^="/"]')).forEach(function (a) {
      var href = a.getAttribute('href').split('?')[0];
      if (seen[href] || /^\/(config|s\/|api\/)/.test(href)) return;
      seen[href] = 1;
      dl.appendChild(h('option', { value: href, label: (a.textContent || '').trim().slice(0, 60) }));
    });
  }

  // ---------- Kobling til koderedigereren ----------
  function bind(ed) {
    var src = ed.get();
    if (state.dirty && state.tpl && src === state.base) {
      state.editor = ed; state.mode = 'bound';
      setStatus('Koderedigereren er åpnet igjen. Endringer som ikke var overført, er beholdt.');
      setDirty(true); return;
    }
    state.editor = ed; state.mode = 'bound';
    state.tpl = parseSource(src); state.base = src;
    state.history = []; state.future = []; state.lastKey = null;
    render(); setDirty(false);
    setStatus('Koblet til kodeblokken (' + ed.kind + ').', 'ok');
  }
  function unbind() {
    state.editor = null;
    if (state.dirty) {
      state.mode = 'closed-dirty';
      setStatus('Koderedigereren er lukket, og endringene er ikke overført. Åpne blokken på nytt eller kopier HTML.', 'err');
      setDirty(true);
    } else {
      state.tpl = null; state.mode = null; clearPreviews();
    }
  }
  function tick() {
    if (state.editor && !visible(state.editor.el)) unbind();
    if (!state.editor) {
      var eds = findCodeEditors();
      if (eds.length) bind(eds[0]);
      else if (state.mode === null) { state.mode = 'empty'; renderEmpty(); setStatus('Venter på en åpen kodeblokk.'); setDirty(false); }
    }
  }

  function applyToEditor() {
    if (!state.editor) return;
    var html = serialize(state.tpl);
    try {
      var current = state.editor.get();
      if (current !== state.base && !window.confirm('Koden i blokken er endret etter at du åpnet den. Vil du overskrive den med disse endringene?')) return;
      state.editor.set(html);
      if (state.editor.get() !== html) throw new Error('redigereren godtok ikke verdien');
      state.base = html; setDirty(false);
      setTimeout(clearPreviews, 1200);
      setStatus('Overført. Lagre nå blokken og siden i Squarespace.', 'ok');
      setTimeout(render, 400);
    } catch (e) {
      setStatus('Kunne ikke skrive til kodeblokken (' + e.message + '). Bruk «Kopier HTML».', 'err');
    }
  }
  function copyText(text, okMsg) {
    function fallback() {
      var ta = document.createElement('textarea'); ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0';
      document.body.appendChild(ta); ta.select();
      try { document.execCommand('copy'); setStatus(okMsg, 'ok'); } catch (e) { setStatus('Kopiering mislyktes.', 'err'); }
      ta.remove();
    }
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(function () { setStatus(okMsg, 'ok'); }, fallback);
    else fallback();
  }
  function copyHtml() { if (state.tpl) copyText(serialize(state.tpl), 'HTML er kopiert. Lim det inn i kodeblokken i stedet for den gamle koden.'); }
  function diagnostics() {
    var lines = ['SQE ' + VERSION, 'URL: ' + location.href, 'I ramme: ' + (window.top !== window.self)];
    sameOriginDocs().forEach(function (ctx, i) {
      var d = ctx.doc;
      lines.push('--- dokument ' + i + ': ' + (d.location ? d.location.pathname : '?'));
      ['.CodeMirror', '.cm-editor', '.ace_editor', '.monaco-editor', 'textarea', '[contenteditable="true"]', '.sqs-block-code', '[' + A.block + ']'].forEach(function (s) {
        var n = d.querySelectorAll(s);
        if (n.length) lines.push(s + ': ' + n.length + ' (synlige: ' + arr(n).filter(visible).length + ')');
      });
      arr(d.querySelectorAll('textarea,[contenteditable="true"]')).filter(visible).forEach(function (el) {
        var p = el.parentElement;
        lines.push('  ' + el.tagName + ' .' + String(el.className || '').slice(0, 80) + ' | forelder: ' + (p ? p.tagName + ' .' + String(p.className || '').slice(0, 80) : '-'));
      });
    });
    lines.push('Koderedigerere med data-sqe-block: ' + (findCodeEditors().map(function (e) { return e.kind; }).join(', ') || 'ingen'));
    copyText(lines.join('\n'), 'Diagnostikk er kopiert. Send den til utvikleren.');
  }

  // ---------- Panel ----------
  var CSS_TEXT = [
    ':host{all:initial}',
    '*{box-sizing:border-box}',
    '.toggle,.panel{font:14px/1.45 system-ui,-apple-system,"Segoe UI",Roboto,Helvetica,Arial,sans-serif;color:#1f2328}',
    '.toggle{position:fixed;left:0;top:50%;transform:translateY(-50%);z-index:2147483000;background:#16324f;color:#fff;border:0;border-radius:0 10px 10px 0;padding:16px 9px;font-weight:600;letter-spacing:.02em;cursor:pointer;writing-mode:vertical-rl;box-shadow:2px 0 12px rgba(22,50,79,.35)}',
    '.panel{position:fixed;top:0;left:0;bottom:0;z-index:2147483000;width:min(380px,100vw);background:#fff;border-right:1px solid #d6dbe1;display:flex;flex-direction:column;box-shadow:4px 0 24px rgba(20,30,40,.12)}',
    '.panel.right{left:auto;right:0;border-right:0;border-left:1px solid #d6dbe1;box-shadow:-4px 0 24px rgba(20,30,40,.12)}',
    '.toggle.docked{display:none!important}',
    '.toggle.right{left:auto;right:0;border-radius:10px 0 0 10px;box-shadow:-2px 0 12px rgba(22,50,79,.35)}',
    '[hidden]{display:none!important}',
    '.head{display:flex;align-items:center;gap:4px;padding:12px 12px 12px 16px;border-bottom:1px solid #e6e9ed}',
    '.head strong{flex:1;font-size:15px}',
    '.ver{color:#6a737d;font-size:12px;font-weight:400;margin-left:6px}',
    '.status{margin:0;padding:10px 16px;font-size:13px;color:#3d4650;background:#f4f6f8;border-bottom:1px solid #e6e9ed}',
    '.status.err{background:#fdecec;color:#8a1c1c}',
    '.status.ok{background:#e9f5ee;color:#1d5e36}',
    '.toolbar{display:flex;gap:6px;padding:8px 16px;border-bottom:1px solid #e6e9ed}',
    '.body{flex:1;overflow:auto;padding:4px 16px 24px}',
    '.block h2{font-size:15px;margin:18px 0 10px}',
    '.field{margin:0 0 12px}',
    '.field>label{display:block;font-size:12px;font-weight:600;color:#3d4650;margin-bottom:4px}',
    'input[type=text],textarea{width:100%;font:inherit;padding:7px 9px;border:1px solid #c9cfd6;border-radius:6px;background:#fff;color:inherit}',
    'textarea{resize:vertical;min-height:60px}',
    'input:focus-visible,textarea:focus-visible,button:focus-visible{outline:2px solid #2f6fb0;outline-offset:1px}',
    '[aria-invalid=true]{border-color:#c0392b!important}',
    '.group{border:0;padding:0;margin:0 0 14px}',
    '.group>legend{font-size:13px;font-weight:600;padding:0;margin-bottom:8px}',
    '.color{display:flex;gap:8px;align-items:center}',
    '.color input[type=color]{flex:none;width:42px;height:34px;padding:2px;border:1px solid #c9cfd6;border-radius:6px;background:#fff;cursor:pointer}',
    '.list{border:1px solid #e1e5ea;border-radius:8px;padding:10px 12px;margin:0 0 14px}',
    '.list>h3{font-size:13px;margin:0 0 4px}',
    '.item{border-top:1px solid #eef0f3;padding-top:10px;margin-top:10px}',
    '.item-head{display:flex;align-items:center;gap:4px;margin-bottom:8px}',
    '.item-head strong{flex:1;min-width:0;font-size:12px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
    'button{font:inherit;cursor:pointer}',
    'button:disabled{opacity:.45;cursor:default}',
    '.ghost{background:#fff;border:1px solid #c9cfd6;border-radius:6px;padding:5px 10px;font-size:13px;color:#1f2328}',
    '.mini{background:#fff;border:1px solid #d6dbe1;border-radius:5px;padding:2px 7px;font-size:12px;color:#1f2328}',
    '.mini.danger{color:#8a1c1c}',
    '.primary{background:#16324f;color:#fff;border:0;border-radius:6px;padding:9px 14px;font-weight:600}',
    '.icon{background:none;border:0;font-size:18px;line-height:1;padding:4px 8px;color:#3d4650;border-radius:5px}',
    '.foot{display:flex;justify-content:space-between;align-items:center;gap:8px;padding:12px 16px;border-top:1px solid #e6e9ed}',
    '.link{background:none;border:0;padding:0;color:#2f6fb0;text-decoration:underline;font-size:13px;text-align:left}',
    '.note{font-size:12px;color:#6a737d;margin:4px 0 10px}',
    '.check{display:flex;gap:6px;align-items:center;font-size:13px}',
    '.thumb{display:block;max-width:100%;max-height:120px;border-radius:6px;margin-bottom:8px;background:#f4f6f8}',
    '.thumb[src=""]{display:none}',
    '.empty p{margin:16px 0 6px}',
    '.blocks{margin:0;padding-left:18px}',
    '.add{margin-top:10px}'
  ].join('\n');

  function togglePanel() {
    state.open = !state.open;
    ui.panel.hidden = !state.open;
    ui.toggle.hidden = state.open;
    ui.toggle.setAttribute('aria-expanded', String(state.open));
    syncTopButton();
    if (state.open) {
      collectPages(); state.mode = state.mode === 'bound' || state.mode === 'closed-dirty' ? state.mode : null;
      tick(); state.timer = setInterval(tick, 1000);
      ui.panel.querySelector('.icon[data-close]').focus();
    } else {
      clearInterval(state.timer);
      if (topBtn && topBtn.isConnected) topBtn.focus(); else ui.toggle.focus();
    }
  }

  // ---------- Knapp i blokkens verktøylinje ----------
  // «Edit custom code» settes inn ved siden av Squarespace-knappen «Edit Code» i verktøylinjen som vises
  // når en kodeblokk er valgt. Fungerer når redigeringsverktøyet og nettstedet har samme domene;
  // ellers brukes fanen på venstre kant.
  var topHost = null, topBtn = null;
  var TOP_CSS = [
    ':host{all:initial;visibility:inherit;display:inline-flex;align-items:center;margin:0 6px;flex:none}',
    'button{all:unset;box-sizing:border-box;display:inline-flex;align-items:center;justify-content:center;height:30px;padding:0 12px;border:1px solid #0e0e0e;border-radius:3px;background:#0e0e0e;color:#fff;font:500 12px/12px Clarkson,"Proxima Nova","Open Sans","Helvetica Neue",Helvetica,Arial,sans-serif;letter-spacing:.5px;white-space:nowrap;cursor:pointer}',
    'button:hover{background:#2b2b2b;border-color:#2b2b2b}',
    'button[aria-expanded=true]{background:#fff;color:#0e0e0e;border-color:#0e0e0e}',
    'button:focus-visible{outline:2px solid #2f6fb0;outline-offset:2px}'
  ].join('');
  function topDoc() { try { return window.top !== window.self && window.top.document; } catch (e) { return null; } }
  function syncTopButton() { if (topBtn) topBtn.setAttribute('aria-expanded', String(!!state.open)); }
  function findEditCodeButton(d) {
    return arr(d.querySelectorAll('button[aria-label]')).filter(function (b) {
      return /^(edit code|rediger kode|redaguoti kodą)$/i.test(b.getAttribute('aria-label').trim()) && b.getClientRects().length;
    })[0] || null;
  }
  function onTopButton() {
    var d = topDoc(), anchor = d && findEditCodeButton(d);
    // Åpne Squarespace-koderedigereren for den valgte blokken hvis den ikke allerede er åpen
    if (anchor && !findCodeEditors().length) anchor.click();
    if (!state.open) togglePanel();
    else if (state.editor) togglePanel();
  }
  function placeTopButton() {
    var d = topDoc();
    if (!d) return false;
    var anchor = findEditCodeButton(d);
    if (!anchor) { if (topHost) topHost.remove(); return true; }
    // Den direkte forelderen i verktøylinjen (knappen ligger i en egen innpakning)
    var wrap = anchor;
    while (wrap.parentElement && wrap.parentElement.children.length < 4 && wrap.parentElement !== d.body) wrap = wrap.parentElement;
    var old = d.getElementById('sqe-top-host');
    if (old && old !== topHost) old.remove();
    if (!topHost) {
      topHost = d.createElement('span');
      topHost.id = 'sqe-top-host';
      var sr = topHost.attachShadow({ mode: 'open' });
      var st = d.createElement('style'); st.textContent = TOP_CSS; sr.appendChild(st);
      topBtn = d.createElement('button');
      topBtn.type = 'button';
      topBtn.textContent = 'Edit custom code';
      topBtn.setAttribute('aria-expanded', 'false');
      topBtn.addEventListener('click', onTopButton);
      sr.appendChild(topBtn);
      shield(topHost);
    }
    if (topHost.previousSibling !== wrap || !topHost.isConnected) wrap.insertAdjacentElement('afterend', topHost);
    syncTopButton();
    return true;
  }
  function watchToolbar() {
    function run() { ui.toggle.classList.toggle('docked', placeTopButton()); }
    run();
    var iv = setInterval(run, 600);
    window.addEventListener('pagehide', function () { clearInterval(iv); if (topHost) topHost.remove(); });
  }

  // ---------- Skjerming mot Squarespace ----------
  // Squarespace lukker koderedigereren ved klikk utenfor den. Hendelser fra panelet og knappen stoppes
  // derfor i vinduets fangstfase, før Squarespace ser dem. Standardhandlinger (fokus, skriving) skjer likevel.
  var shielded = [];
  var SHIELD_EVENTS = ['pointerdown', 'pointerup', 'mousedown', 'mouseup', 'touchstart', 'touchend', 'focusin', 'focusout',
    'keydown', 'keyup', 'keypress', 'copy', 'cut', 'paste'];
  function shield(el) { shielded.push(el); }
  function installShield(win) {
    function stopper(e) {
      var path = e.composedPath ? e.composedPath() : [];
      for (var i = 0; i < shielded.length; i++) {
        if (path.indexOf(shielded[i]) !== -1) {
          e.stopPropagation();
          if (e.type === 'keydown' && e.key === 'Escape' && state.open && shielded[i] === host) togglePanel();
          return;
        }
      }
    }
    SHIELD_EVENTS.forEach(function (t) { win.addEventListener(t, stopper, true); });
    window.addEventListener('pagehide', function () { SHIELD_EVENTS.forEach(function (t) { win.removeEventListener(t, stopper, true); }); });
  }

  function toggleSide() {
    var right = !ui.panel.classList.contains('right');
    ui.panel.classList.toggle('right', right); ui.toggle.classList.toggle('right', right);
    sset('sqe-side', right ? 'right' : 'left');
  }

  function mount() {
    // Panelet legges i redigeringsverktøyets vindu når det er mulig, så klikk i det ikke lukker koderedigereren
    var td0 = topDoc();
    var mdoc = td0 && td0.body ? td0 : document;
    var stale = mdoc.getElementById('sqe-host'); if (stale) stale.remove();
    host = mdoc.createElement('div');
    host.id = 'sqe-host';
    mdoc.body.appendChild(host);
    shield(host);
    installShield(mdoc.defaultView);
    if (mdoc !== document) window.addEventListener('pagehide', function () { host.remove(); });
    root = host.attachShadow({ mode: 'open' });
    root.appendChild(h('style', { text: CSS_TEXT }));
    root.appendChild(h('datalist', { id: 'sqe-pages' }));

    ui.toggle = h('button', { type: 'button', class: 'toggle', 'aria-expanded': 'false', onclick: togglePanel }, ['Innhold']);
    ui.status = h('p', { class: 'status', role: 'status' });
    ui.undo = h('button', { type: 'button', class: 'ghost', onclick: undo, disabled: true }, ['Angre']);
    ui.redo = h('button', { type: 'button', class: 'ghost', onclick: redo, disabled: true }, ['Gjør om']);
    ui.copy = h('button', { type: 'button', class: 'ghost', onclick: copyHtml, disabled: true }, ['Kopier HTML']);
    ui.apply = h('button', { type: 'button', class: 'primary', onclick: applyToEditor, disabled: true }, ['Overfør til kodeblokken']);
    ui.body = h('div', { class: 'body' });
    ui.panel = h('aside', { class: 'panel', hidden: true, 'aria-label': 'Innholdsredigering' }, [
      h('div', { class: 'head' }, [
        h('strong', null, ['Innholdsredigering', h('span', { class: 'ver', text: 'v' + VERSION })]),
        h('button', { type: 'button', class: 'icon', 'aria-label': 'Flytt panelet til den andre siden', title: 'Andre siden', onclick: toggleSide }, ['⇆']),
        h('button', { type: 'button', class: 'icon', 'data-close': '', 'aria-label': 'Lukk', onclick: togglePanel }, ['×'])
      ]),
      ui.status,
      h('div', { class: 'toolbar' }, [ui.undo, ui.redo, ui.copy]),
      ui.body,
      h('div', { class: 'foot' }, [ui.apply, h('button', { type: 'button', class: 'link', onclick: diagnostics }, ['Diagnostikk'])])
    ]);
    root.appendChild(ui.panel);
    root.appendChild(ui.toggle);
    if (sget('sqe-side') === 'right') { ui.panel.classList.add('right'); ui.toggle.classList.add('right'); }
    // Snarvei: Alt + Shift + I åpner og lukker panelet (i sideramme og i redigeringsverktøyet)
    var td = topDoc();
    function onKey(e) {
      if (!host.isConnected) { if (td) td.removeEventListener('keydown', onKey, true); return; }
      if (e.composedPath && e.composedPath().indexOf(host) !== -1) return;
      if (e.altKey && e.shiftKey && (e.code === 'KeyI' || /^i$/i.test(e.key))) { e.preventDefault(); togglePanel(); }
    }
    document.addEventListener('keydown', onKey, true);
    if (td) {
      td.addEventListener('keydown', onKey, true);
      window.addEventListener('pagehide', function () { td.removeEventListener('keydown', onKey, true); });
    }
    watchToolbar();
    log('lastet', VERSION);
  }

  if (document.body) mount(); else document.addEventListener('DOMContentLoaded', mount);
})();
