/*!
 * WCAG 2.2 quick checker by Tabstop Kit
 * Automated hints, not a conformance result.
 * No dependencies. No network requests. No data is collected or sent.
 * Everything runs in this browser tab and is discarded when you close the panel.
 * Optional: set window.tabstopKitWcag22Scope to an element to limit the scan to it.
 */
(function () {
  'use strict';
  var HOST_ID = 'tabstopkit-wcag22-checker';
  var FOOTER_URL = 'https://tabstopkit.github.io/#editions';
  var MAX_LIST = 100;
  var MAX_SCAN = 1000;
  var OUTLINE = '3px solid #ff0080';

  // ---- Re-run: remove the previous panel and its outlines. ----
  var old = document.getElementById(HOST_ID);
  if (old && old.__tkClose) { old.__tkClose(true); }
  else if (old) { old.remove(); }

  var scope = (window.tabstopKitWcag22Scope && window.tabstopKitWcag22Scope.nodeType === 1)
    ? window.tabstopKitWcag22Scope : document.documentElement;
  var previousFocus = document.activeElement;
  var outlined = []; // {el, outline, offset}

  // ---- Helpers ----
  function inScope(el) { return scope === el || scope.contains(el); }
  function visible(el) {
    var r = el.getBoundingClientRect();
    if (r.width <= 0 || r.height <= 0) { return false; }
    if (el.checkVisibility) {
      try { return el.checkVisibility({ checkVisibilityCSS: true }); } catch (e) { /* fall through */ }
    }
    var cs = getComputedStyle(el);
    return cs.visibility !== 'hidden' && cs.display !== 'none';
  }
  function q(sel) {
    var out = [], list = scope.querySelectorAll(sel), i;
    if (scope.matches && scope.matches(sel)) { out.push(scope); }
    for (i = 0; i < list.length; i++) { out.push(list[i]); }
    return out;
  }
  function unique(arr) {
    var seen = new Set(), out = [];
    arr.forEach(function (e) { if (!seen.has(e)) { seen.add(e); out.push(e); } });
    return out;
  }
  function round(n) { return Math.round(n * 10) / 10; }
  function describe(el) {
    var s = el.tagName.toLowerCase();
    if (el.getAttribute('type')) { s += '[type=' + el.getAttribute('type') + ']'; }
    if (el.id) { s += '#' + el.id; }
    var cls = typeof el.className === 'string' ? el.className.trim().split(/\s+/).slice(0, 2) : [];
    if (cls[0]) { s += '.' + cls.join('.'); }
    var label = el.getAttribute('aria-label') || el.getAttribute('title') ||
      (el.innerText || el.value || '').replace(/\s+/g, ' ').trim();
    if (label) { s += ' "' + label.slice(0, 40) + (label.length > 40 ? '...' : '') + '"'; }
    return s;
  }
  function sizeText(el) {
    var r = el.getBoundingClientRect();
    return round(r.width) + 'x' + round(r.height) + ' px';
  }
  function outline(el) {
    outlined.push({ el: el, outline: el.style.getPropertyValue('outline'),
      op: el.style.getPropertyPriority('outline'),
      offset: el.style.getPropertyValue('outline-offset'),
      oop: el.style.getPropertyPriority('outline-offset') });
    el.style.setProperty('outline', OUTLINE, 'important');
    el.style.setProperty('outline-offset', '2px', 'important');
  }
  function clearOutlines() {
    outlined.forEach(function (o) {
      o.el.style.removeProperty('outline');
      o.el.style.removeProperty('outline-offset');
      if (o.outline) { o.el.style.setProperty('outline', o.outline, o.op); }
      if (o.offset) { o.el.style.setProperty('outline-offset', o.offset, o.oop); }
    });
    outlined = [];
  }

  // ---- 2.5.8 Target size (minimum) ----
  var TARGET_SEL = 'a[href], button, input:not([type=hidden]), select, textarea, [role=button], [role=link], [tabindex]';
  function checkTargets() {
    var all = unique(q(TARGET_SEL)).filter(function (el) {
      return !el.disabled && !(el.tagName === 'INPUT' && el.type === 'hidden') && visible(el);
    });
    var rects = all.map(function (el) { return el.getBoundingClientRect(); });
    var small = [];
    all.forEach(function (el, i) {
      if (rects[i].width < 24 || rects[i].height < 24) { small.push(i); }
    });
    var res = { total: all.length, fail: [], spaced: [], inline: [] };
    small.forEach(function (i) {
      var el = all[i], r = rects[i];
      var inlineParent = el.tagName === 'A' ? el.closest('p, li, td, dd, blockquote') : null;
      if (inlineParent && inlineParent !== el) {
        var par = el.parentNode, hasText = false, n;
        for (n = 0; par && n < par.childNodes.length; n++) {
          var c = par.childNodes[n];
          if (c.nodeType === 3 && c.nodeValue.trim()) { hasText = true; break; }
        }
        if (hasText) { res.inline.push({ el: el, note: 'inline: likely exempt' }); return; }
      }
      var cx = r.left + r.width / 2, cy = r.top + r.height / 2, hit = false;
      all.forEach(function (o, j) {
        if (hit || j === i || o.contains(el) || el.contains(o)) { return; }
        var or = rects[j];
        var nx = Math.max(or.left, Math.min(cx, or.right));
        var ny = Math.max(or.top, Math.min(cy, or.bottom));
        if ((nx - cx) * (nx - cx) + (ny - cy) * (ny - cy) < 144) { hit = true; return; }
        if (small.indexOf(j) !== -1) {
          var ox = or.left + or.width / 2, oy = or.top + or.height / 2;
          if ((ox - cx) * (ox - cx) + (oy - cy) * (oy - cy) < 576) { hit = true; }
        }
      });
      if (hit) { res.fail.push({ el: el, note: sizeText(el) + ', neighbour inside 24 px circle' }); }
      else { res.spaced.push({ el: el, note: sizeText(el) + ', spacing exception likely met' }); }
    });
    res.fail.forEach(function (f) { outline(f.el); });
    return res;
  }

  // ---- 2.4.11 Focus not obscured (minimum) ----
  function fixedAncestor(el) {
    var n = el;
    while (n && n.nodeType === 1) {
      var p = getComputedStyle(n).position;
      if (p === 'fixed' || p === 'sticky') { return n; }
      n = n.parentElement;
    }
    return null;
  }
  function listFixed() {
    var out = [];
    var els = scope.querySelectorAll('*'), i;
    for (i = 0; i < els.length; i++) {
      var p = getComputedStyle(els[i]).position;
      if ((p === 'fixed' || p === 'sticky') && visible(els[i])) { out.push({ el: els[i], pos: p }); }
    }
    var set = out.map(function (o) { return o.el; });
    out = out.filter(function (o) {
      return !set.some(function (e) { return e !== o.el && e.contains(o.el); });
    });
    return out.map(function (o) {
      var hint = /cookie|consent|gdpr|banner|notice/i.test(o.el.id + ' ' + o.el.className) ? 'likely cookie banner' :
        /header|nav|top|masthead/i.test(o.el.tagName + ' ' + o.el.id + ' ' + o.el.className) ? 'likely header' : 'check what it covers';
      return { el: o.el, note: 'position:' + o.pos + ', ' + sizeText(o.el) + ', ' + hint };
    });
  }
  var FOCUSABLE = 'a[href], button, input:not([type=hidden]), select, textarea, summary, [tabindex], [contenteditable=true], [contenteditable=""]';
  function nextFrame() { return new Promise(function (r) { requestAnimationFrame(function () { r(); }); }); }
  async function tabScan(host) {
    var focusables = unique(q(FOCUSABLE)).filter(function (el) {
      return !el.disabled && el.getAttribute('tabindex') !== '-1' && visible(el);
    });
    var capped = focusables.length > MAX_SCAN;
    focusables = focusables.slice(0, MAX_SCAN);
    var scrollX = window.scrollX, scrollY = window.scrollY;
    var found = [], partial = [], skipped = 0;
    host.style.display = 'none'; // so the panel never covers a point being tested
    for (var i = 0; i < focusables.length; i++) {
      var el = focusables[i];
      try { el.focus(); } catch (e) { continue; }
      await nextFrame();
      var r = el.getBoundingClientRect();
      var vw = window.innerWidth, vh = window.innerHeight;
      var xs = [0.1, 0.5, 0.9], ys = [0.1, 0.5, 0.9], tested = 0, covered = 0, px, py;
      for (px = 0; px < xs.length; px++) {
        for (py = 0; py < ys.length; py++) {
          var x = r.left + r.width * xs[px], y = r.top + r.height * ys[py];
          if (x < 0 || y < 0 || x >= vw || y >= vh) { continue; }
          tested++;
          var top = document.elementFromPoint(x, y);
          if (!top || top === el || el.contains(top) || top.contains(el)) { continue; }
          var fx = fixedAncestor(top);
          if (fx && !fx.contains(el) && !el.contains(fx)) { covered++; }
        }
      }
      if (!tested) { skipped++; }
      else if (covered === tested) { found.push({ el: el, note: 'entirely covered when focused (' + tested + ' points tested)' }); }
      else if (covered > 0) { partial.push({ el: el, note: 'partly covered (' + covered + ' of ' + tested + ' points); not a 2.4.11 failure, but check 2.4.12' }); }
    }
    window.scrollTo(scrollX, scrollY);
    host.style.display = '';
    return { scanned: focusables.length, found: found, partial: partial, skipped: skipped, capped: capped };
  }

  // ---- 3.3.8 Accessible authentication (minimum) ----
  function checkAuth() {
    var items = [];
    q('input[type=password]').forEach(function (el) {
      if (!visible(el)) { return; }
      var reasons = [];
      var ac = (el.getAttribute('autocomplete') || '').toLowerCase();
      if (ac === 'off') { reasons.push('autocomplete="off" can stop password managers'); }
      if (el.hasAttribute('onpaste') || typeof el.onpaste === 'function') { reasons.push('onpaste handler present'); }
      try {
        var dt = new DataTransfer();
        dt.setData('text/plain', 'tabstopkit');
        var ev = new ClipboardEvent('paste', { bubbles: true, cancelable: true, clipboardData: dt });
        el.dispatchEvent(ev);
        if (ev.defaultPrevented && reasons.indexOf('paste blocked (synthetic paste event was cancelled)') === -1) {
          reasons.push('paste blocked (synthetic paste event was cancelled)');
        }
      } catch (e) { /* ClipboardEvent not constructible here */ }
      if (reasons.length) { items.push({ el: el, note: reasons.join('; ') }); }
    });
    var captchas = unique(q('iframe[src*="recaptcha" i], iframe[src*="hcaptcha" i], iframe[src*="turnstile" i], iframe[src*="challenges.cloudflare.com" i], .g-recaptcha, .h-captcha, .cf-turnstile'))
      .map(function (el) { return { el: el, note: 'CAPTCHA-like: check for an alternative' }; });
    return { items: items, captchas: captchas, passwords: q('input[type=password]').length };
  }

  // ---- 2.5.7 Dragging movements ----
  function checkDragging() {
    var base = unique(q('[draggable="true"], input[type=range]'));
    var cls = unique(q('[class*="slider" i], [class*="sortable" i], [class*="draggable" i], [class*="drag-handle" i], [class*="noUi" i], [class*="dnd" i]'))
      .filter(function (el) { return visible(el); });
    cls = cls.filter(function (el) {
      return !cls.some(function (o) { return o !== el && o.contains(el); });
    });
    return unique(base.concat(cls)).filter(visible).map(function (el) {
      var why = el.getAttribute('draggable') === 'true' ? 'draggable="true"' :
        el.tagName === 'INPUT' ? 'range input' : 'slider/sortable class name';
      return { el: el, note: why + ': check for a single-pointer alternative' };
    });
  }

  // ---- Run checks ----
  var R = {
    target: checkTargets(),
    fixed: listFixed(),
    scan: null,
    auth: checkAuth(),
    drag: checkDragging()
  };

  // ---- Panel ----
  var host = document.createElement('div');
  host.id = HOST_ID;
  host.style.cssText = 'all:initial;position:fixed;right:8px;bottom:8px;z-index:2147483647;';
  var root = host.attachShadow({ mode: 'open' });
  var CSS = [
    ':host{all:initial}',
    '*{box-sizing:border-box}',
    '.panel{font:14px/1.45 system-ui,-apple-system,Segoe UI,Roboto,sans-serif;color:#111;background:#fff;border:3px solid #0b3d91;border-radius:8px;',
    'width:min(34rem,calc(100vw - 16px));max-height:calc(100vh - 16px);overflow:auto;padding:12px 14px;box-shadow:0 4px 24px rgba(0,0,0,.4)}',
    '.panel:focus{outline:3px solid #ff0080;outline-offset:2px}',
    'h2{font-size:18px;margin:0 0 6px}h3{font-size:15px;margin:14px 0 4px}',
    'p{margin:4px 0}ul{margin:4px 0;padding-left:0;list-style:none}li{margin:3px 0}',
    '.top{display:flex;gap:8px;align-items:flex-start;justify-content:space-between}',
    'button{font:inherit;cursor:pointer;min-height:32px;padding:4px 10px;color:#0b3d91;background:#fff;border:2px solid #0b3d91;border-radius:4px}',
    'button.item{display:block;width:100%;text-align:left;border:1px solid #767676;color:#111;background:#f6f7f9;overflow-wrap:anywhere}',
    'button.item span{display:block;color:#444;font-size:13px}',
    'button.primary{background:#0b3d91;color:#fff}',
    'button:hover{background:#e7eefb}button.primary:hover{background:#082c69}',
    'button:focus-visible,a:focus-visible{outline:3px solid #ff0080;outline-offset:2px}',
    '.summary{display:grid;grid-template-columns:1fr auto;gap:2px 12px;margin:6px 0}.summary dt,.summary dd{margin:0}.summary dd{font-weight:700;text-align:right}',
    '.tag{font-size:12px;font-weight:700;color:#7a3b00}',
    '.note{color:#333;font-size:13px}',
    '.actions{display:flex;gap:8px;flex-wrap:wrap;margin:8px 0}',
    'footer{margin-top:12px;padding-top:8px;border-top:1px solid #767676;font-size:13px;color:#333}',
    'a{color:#0b3d91}',
    '@media (forced-colors:active){.panel{border-color:CanvasText}}'
  ].join('');
  var style = document.createElement('style');
  style.textContent = CSS;
  root.appendChild(style);

  function el(tag, attrs, text) {
    var e = document.createElement(tag), k;
    for (k in attrs || {}) { e.setAttribute(k, attrs[k]); }
    if (text) { e.textContent = text; }
    return e;
  }
  var panel = el('div', { role: 'dialog', 'aria-label': 'WCAG 2.2 quick checker results', tabindex: '-1', class: 'panel' });
  var top = el('div', { class: 'top' });
  top.appendChild(el('h2', {}, 'WCAG 2.2 quick checker'));
  var closeBtn = el('button', { type: 'button' }, 'Close');
  top.appendChild(closeBtn);
  panel.appendChild(top);
  panel.appendChild(el('p', { class: 'note' }, 'Every item is a possible issue, check manually. Press Escape to close.'));
  var summary = el('dl', { class: 'summary', 'aria-label': 'Counts per criterion' });
  panel.appendChild(summary);
  var actions = el('div', { class: 'actions' });
  var copyBtn = el('button', { type: 'button', class: 'primary' }, 'Copy results');
  actions.appendChild(copyBtn);
  panel.appendChild(actions);
  var status = el('p', { role: 'status', class: 'note' });
  panel.appendChild(status);
  var body = el('div');
  panel.appendChild(body);
  var footer = el('footer');
  footer.appendChild(document.createTextNode('WCAG 2.2 quick checker by Tabstop Kit — automated hints, not a conformance result. Full audit workbook: '));
  var fl = el('a', { href: FOOTER_URL, target: '_blank', rel: 'noopener noreferrer' }, FOOTER_URL);
  footer.appendChild(fl);
  panel.appendChild(footer);
  root.appendChild(panel);

  function goTo(target) {
    try { target.scrollIntoView({ block: 'center', inline: 'center' }); } catch (e) { /* ignore */ }
    try { target.focus({ preventScroll: true }); } catch (e) { /* ignore */ }
    var prev = target.style.getPropertyValue('outline');
    target.style.setProperty('outline', '4px solid #ff0080', 'important');
    setTimeout(function () {
      if (outlined.some(function (o) { return o.el === target; })) { target.style.setProperty('outline', OUTLINE, 'important'); }
      else if (prev) { target.style.setProperty('outline', prev); } else { target.style.removeProperty('outline'); }
    }, 1500);
  }
  function listItems(items) {
    var ul = el('ul');
    items.slice(0, MAX_LIST).forEach(function (it) {
      var li = el('li');
      var b = el('button', { type: 'button', class: 'item' });
      b.appendChild(document.createTextNode(describe(it.el)));
      b.appendChild(el('span', {}, it.note));
      b.addEventListener('click', function () { goTo(it.el); });
      li.appendChild(b);
      ul.appendChild(li);
    });
    if (items.length > MAX_LIST) { ul.appendChild(el('li', { class: 'note' }, 'and ' + (items.length - MAX_LIST) + ' more (all are in Copy results)')); }
    return ul;
  }
  function section(title, id, intro) {
    var s = el('section', { 'aria-labelledby': id });
    s.appendChild(el('h3', { id: id }, title));
    if (intro) { s.appendChild(el('p', { class: 'note' }, intro)); }
    return s;
  }
  function sub(s, label, items) {
    s.appendChild(el('p', { class: 'tag' }, label + ': ' + items.length));
    if (items.length) { s.appendChild(listItems(items)); }
  }

  var scanBtn, obscuredBox;
  function renderObscured() {
    obscuredBox.textContent = '';
    if (!R.scan) { return; }
    var s = R.scan;
    obscuredBox.appendChild(el('p', { class: 'note' }, 'Tab-scan checked ' + s.scanned + ' focusable element(s)' +
      (s.capped ? ' (stopped at ' + MAX_SCAN + ')' : '') + (s.skipped ? '; ' + s.skipped + ' could not be tested (off screen)' : '') + '.'));
    sub(obscuredBox, 'Entirely covered by a fixed or sticky element (possible issue, check manually)', s.found);
    sub(obscuredBox, 'Partly covered (information only)', s.partial);
  }
  function renderSummary() {
    summary.textContent = '';
    function row(k, v) { summary.appendChild(el('dt', {}, k)); summary.appendChild(el('dd', {}, String(v))); }
    row('2.5.8 Small targets, possible issues', R.target.fail.length);
    row('2.5.8 Small but spaced or inline (likely OK)', R.target.spaced.length + R.target.inline.length);
    row('2.4.11 Fixed or sticky elements', R.fixed.length);
    row('2.4.11 Covered when focused (after Tab-scan)', R.scan ? R.scan.found.length : 'not run');
    row('3.3.8 Password or CAPTCHA flags', R.auth.items.length + R.auth.captchas.length);
    row('2.5.7 Dragging, check for alternative', R.drag.length);
  }
  function build() {
    body.textContent = '';
    var t = section('2.5.8 Target size (minimum)', 'h-258', R.target.total + ' interactive element(s) checked. Under 24 by 24 CSS px, outlined on the page in pink.');
    sub(t, 'Possible issues, check manually', R.target.fail);
    sub(t, 'Inline: likely exempt', R.target.inline);
    sub(t, 'Small, spacing exception likely met', R.target.spaced);
    body.appendChild(t);

    var f = section('2.4.11 Focus not obscured (minimum)', 'h-2411', 'Fixed and sticky elements can hide the focused element. Run the Tab-scan to test every focusable element.');
    sub(f, 'Fixed or sticky elements', R.fixed);
    scanBtn = el('button', { type: 'button' }, 'Tab-scan');
    scanBtn.addEventListener('click', function () {
      scanBtn.disabled = true;
      status.textContent = 'Tab-scan running. The panel is hidden until it finishes.';
      tabScan(host).then(function (s) {
        R.scan = s;
        renderObscured(); renderSummary();
        scanBtn.disabled = false;
        status.textContent = 'Tab-scan finished: ' + s.found.length + ' entirely covered, ' + s.partial.length + ' partly covered.';
        scanBtn.focus();
      }, function () {
        host.style.display = '';
        scanBtn.disabled = false;
        status.textContent = 'Tab-scan failed.';
      });
    });
    var sw = el('div', { class: 'actions' });
    sw.appendChild(scanBtn);
    f.appendChild(sw);
    obscuredBox = el('div');
    f.appendChild(obscuredBox);
    body.appendChild(f);
    renderObscured();

    var a = section('3.3.8 Accessible authentication (minimum)', 'h-338', R.auth.passwords + ' password field(s) found.');
    sub(a, 'Password fields that may block paste or password managers', R.auth.items);
    sub(a, 'CAPTCHA-like elements: check for an alternative', R.auth.captchas);
    body.appendChild(a);

    var d = section('2.5.7 Dragging movements', 'h-257', 'Check that each has a single-pointer alternative (click, tap or buttons).');
    sub(d, 'Possible dragging interactions, check for a single-pointer alternative', R.drag);
    body.appendChild(d);
    renderSummary();
  }

  function plain() {
    var L = [];
    function block(title, items) {
      L.push(title + ': ' + items.length);
      items.forEach(function (it) { L.push('  - ' + describe(it.el) + ' [' + it.note + ']'); });
    }
    L.push('WCAG 2.2 quick checker results');
    L.push('Page: ' + location.href.split('#')[0].split('?')[0]);
    L.push('All items are possible issues, check manually.');
    L.push('');
    L.push('2.5.8 Target size (minimum), ' + R.target.total + ' targets checked');
    block(' Possible issues', R.target.fail);
    block(' Inline: likely exempt', R.target.inline);
    block(' Small, spacing exception likely met', R.target.spaced);
    L.push('');
    L.push('2.4.11 Focus not obscured (minimum)');
    block(' Fixed or sticky elements', R.fixed);
    if (R.scan) {
      block(' Entirely covered when focused', R.scan.found);
      block(' Partly covered', R.scan.partial);
    } else { L.push(' Tab-scan: not run'); }
    L.push('');
    L.push('3.3.8 Accessible authentication (minimum)');
    block(' Password fields', R.auth.items);
    block(' CAPTCHA-like, check for an alternative', R.auth.captchas);
    L.push('');
    L.push('2.5.7 Dragging movements');
    block(' Check for a single-pointer alternative', R.drag);
    L.push('');
    L.push('WCAG 2.2 quick checker by Tabstop Kit — automated hints, not a conformance result. Full audit workbook: ' + FOOTER_URL);
    return L.join('\n');
  }
  copyBtn.addEventListener('click', function () {
    var text = plain();
    function ok() { status.textContent = 'Results copied to the clipboard.'; }
    function fallback() {
      var ta = el('textarea', { 'aria-label': 'Results text', readonly: '' });
      ta.value = text;
      ta.style.cssText = 'position:absolute;left:-9999px';
      root.appendChild(ta); ta.select();
      var done = false;
      try { done = document.execCommand('copy'); } catch (e) { done = false; }
      ta.remove();
      if (done) { ok(); } else { status.textContent = 'Copy was blocked by the browser or the page.'; }
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(ok, fallback);
    } else { fallback(); }
  });

  function onKey(e) {
    if (e.key === 'Escape') { e.stopPropagation(); close(); }
  }
  function close(silent) {
    document.removeEventListener('keydown', onKey, true);
    clearOutlines();
    host.remove();
    if (!silent && previousFocus && previousFocus.focus && document.contains(previousFocus)) {
      try { previousFocus.focus(); } catch (e) { /* ignore */ }
    }
  }
  host.__tkClose = close;
  closeBtn.addEventListener('click', function () { close(); });
  document.addEventListener('keydown', onKey, true);

  build();
  document.documentElement.appendChild(host);
  panel.focus();
})();
