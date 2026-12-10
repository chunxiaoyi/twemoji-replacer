/* Twemoji Replacer — content script
 *
 * How it works
 * - Finds emoji in text nodes with Twemoji's own regex and inserts <img> pieces
 *   (bundled SVGs) BEFORE the original text node, then empties that node.
 *   The original node stays in the DOM as an anchor, so frameworks
 *   (React / Vue / Preact) that hold a reference to it can still update or
 *   remove it without crashing. When they do, the old pieces are cleaned up and
 *   the new text is re-processed.
 * - A MutationObserver handles content added later (infinite scroll, SPA
 *   navigation, chat messages). Work is batched into idle time slices.
 * - Editable areas (contenteditable, input, textarea) and script/style/svg are
 *   never touched, so typing in editors is not affected.
 * - Open shadow roots found while walking are processed and observed too.
 */
(() => {
  'use strict';
  if (window.__twemojiReplacerLoaded) return;
  window.__twemojiReplacerLoaded = true;
  if (typeof twemoji === 'undefined') return;

  const BASE = chrome.runtime.getURL('assets/svg/');
  const CLS = 'twemoji-replacer';
  const SKIP_TAGS = new Set([
    'SCRIPT', 'STYLE', 'NOSCRIPT', 'TEXTAREA', 'INPUT', 'SELECT', 'OPTION',
    'TEMPLATE', 'TITLE', 'IFRAME', 'OBJECT', 'EMBED', 'CANVAS', 'VIDEO', 'AUDIO',
  ]);
  const SKIP_SEL = 'script,style,noscript,textarea,input,select,option,template,title,svg,math,[data-twemoji-skip]';
  const HTML_NS = 'http://www.w3.org/1999/xhtml';
  // Cheap pre-filter: any char in the ranges emoji live in. Twemoji's regex confirms.
  const MAYBE = /[©®‼-㊙\ud83c-\ud83e]/;
  const ZWJ = '‍';
  const VS16 = /️/g;

  const owned = new WeakSet();   // nodes we created (imgs and text pieces)
  const pieces = new WeakMap();  // original text node -> [our nodes]
  const orig = new WeakMap();    // original text node -> text it held before we emptied it
  const observedRoots = new WeakSet();

  const queue = new Set();
  let scheduled = false;
  let observer = null;

  // ---------- helpers ----------

  function topHost() {
    try {
      const a = location.ancestorOrigins;
      if (a && a.length) return new URL(a[a.length - 1]).hostname;
    } catch { /* ignore */ }
    return location.hostname;
  }

  function elementSkipped(el) {
    if (!el || el.nodeType !== 1) return false;
    if (el.isContentEditable) return true;
    try { return el.closest(SKIP_SEL) !== null; } catch { return false; }
  }

  function iconId(raw) {
    return twemoji.convert.toCodePoint(raw.indexOf(ZWJ) < 0 ? raw.replace(VS16, '') : raw);
  }

  function styleImg(img) {
    const s = img.style;
    const set = (k, v) => s.setProperty(k, v, 'important');
    set('display', 'inline');
    set('width', '1.15em');
    set('height', '1.15em');
    set('min-width', '0');
    set('min-height', '0');
    set('max-width', 'none');
    set('max-height', 'none');
    set('margin', '0 0.05em 0 0.1em');
    set('padding', '0');
    set('border', '0');
    set('border-radius', '0');
    set('box-shadow', 'none');
    set('background', 'none');
    set('float', 'none');
    set('position', 'static');
    set('vertical-align', '-0.2em');
    set('object-fit', 'contain');
  }

  function makeImg(raw, made) {
    const img = document.createElement('img');
    owned.add(img);
    img.className = CLS;
    img.alt = raw;            // copy/paste keeps the original emoji
    img.draggable = false;
    img.decoding = 'async';
    img.setAttribute('aria-label', raw);
    styleImg(img);
    img.addEventListener('error', () => {
      // No asset for this sequence: fall back to the original character.
      const t = document.createTextNode(raw);
      owned.add(t);
      const i = made.indexOf(img);
      if (i >= 0) made[i] = t;
      if (img.parentNode) img.parentNode.replaceChild(t, img);
    }, { once: true });
    img.src = BASE + iconId(raw) + '.svg';
    return img;
  }

  function clearPieces(node) {
    const arr = pieces.get(node);
    if (!arr) return;
    for (const p of arr) if (p.parentNode) p.parentNode.removeChild(p);
    pieces.delete(node);
  }

  // ---------- core ----------

  function processText(node) {
    if (owned.has(node)) return;
    const parent = node.parentNode;
    if (!parent) return;

    let text = node.nodeValue;
    if (text === '' && orig.has(node)) text = orig.get(node); // moved, not changed
    clearPieces(node);
    if (!text || !MAYBE.test(text) || !twemoji.test(text)) {
      if (node.nodeValue === '' && orig.has(node)) node.nodeValue = text || '';
      orig.delete(node);
      return;
    }
    if (parent.nodeType === 1 && elementSkipped(parent)) {
      if (node.nodeValue === '') node.nodeValue = text;
      orig.delete(node);
      return;
    }

    const frag = document.createDocumentFragment();
    const made = [];
    let last = 0;
    twemoji.replace(text, function () {
      const raw = arguments[0];
      const off = arguments[arguments.length - 2];
      if (off > last) {
        const t = document.createTextNode(text.slice(last, off));
        owned.add(t); made.push(t); frag.appendChild(t);
      }
      const img = makeImg(raw, made);
      made.push(img); frag.appendChild(img);
      last = off + raw.length;
      return raw;
    });
    if (!made.length) return;
    if (last < text.length) {
      const t = document.createTextNode(text.slice(last));
      owned.add(t); made.push(t); frag.appendChild(t);
    }

    parent.insertBefore(frag, node);
    pieces.set(node, made);
    orig.set(node, text);
    node.nodeValue = '';
  }

  function observe(root) {
    if (!observer || observedRoots.has(root)) return;
    observedRoots.add(root);
    observer.observe(root, { childList: true, subtree: true, characterData: true });
  }

  function walk(root, out) {
    if (root.nodeType === 3) { out.push(root); return; }
    if (root.nodeType === 1) {
      if (root.namespaceURI !== HTML_NS && root.namespaceURI !== null) return;
      if (elementSkipped(root)) return;
      if (root.shadowRoot) { observe(root.shadowRoot); walk(root.shadowRoot, out); }
    }
    const tw = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT, {
      acceptNode(n) {
        if (n.nodeType === 3) {
          if (owned.has(n)) return NodeFilter.FILTER_REJECT;
          const v = n.nodeValue;
          return (v && MAYBE.test(v)) || orig.has(n) ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT;
        }
        if (owned.has(n) || SKIP_TAGS.has(n.tagName) || n.isContentEditable ||
            (n.namespaceURI !== HTML_NS) || n.hasAttribute('data-twemoji-skip')) {
          return NodeFilter.FILTER_REJECT;
        }
        if (n.shadowRoot) { observe(n.shadowRoot); out.push(n.shadowRoot); }
        return NodeFilter.FILTER_SKIP;
      },
    });
    let n;
    while ((n = tw.nextNode())) out.push(n);
  }

  function enqueue(n) {
    if (!n || owned.has(n)) return;
    queue.add(n);
    schedule();
  }

  function schedule() {
    if (scheduled) return;
    scheduled = true;
    const run = (deadline) => {
      scheduled = false;
      const start = performance.now();
      const budget = () => (deadline && deadline.timeRemaining ? deadline.timeRemaining() > 1 : performance.now() - start < 12);
      const roots = [...queue];
      queue.clear();
      const texts = [];
      for (const r of roots) {
        if (!r.isConnected) continue;
        if (r.nodeType === 11) { walk(r, texts); continue; } // shadow root
        if (r.nodeType === 3) { texts.push(r); continue; }
        walk(r, texts);
      }
      let i = 0;
      for (; i < texts.length; i++) {
        const t = texts[i];
        if (t.nodeType === 11) { walk(t, texts); continue; }
        if (t.isConnected) processText(t);
        if ((i & 63) === 63 && !budget()) { i++; break; }
      }
      // Leftovers go back in the queue for the next slice.
      for (; i < texts.length; i++) queue.add(texts[i]);
      if (queue.size) schedule();
    };
    if ('requestIdleCallback' in window) requestIdleCallback(run, { timeout: 300 });
    else setTimeout(run, 16);
  }

  function onMutations(muts) {
    for (const m of muts) {
      if (m.type === 'characterData') {
        const n = m.target;
        if (owned.has(n)) continue;
        if (pieces.has(n) && n.nodeValue === '') continue; // our own emptying
        if (pieces.has(n)) { clearPieces(n); orig.delete(n); }
        enqueue(n);
        continue;
      }
      for (const n of m.removedNodes) {
        if (n.nodeType === 3 && pieces.has(n) && !n.isConnected) clearPieces(n);
      }
      for (const n of m.addedNodes) if (!owned.has(n)) enqueue(n);
    }
  }

  function start() {
    observer = new MutationObserver(onMutations);
    observe(document.documentElement || document);
    enqueue(document.body || document.documentElement);
  }

  // ---------- boot ----------

  const isTop = window === window.top;
  const report = (on) => {
    if (!isTop) return;
    try { chrome.runtime.sendMessage({ type: 'twemoji-state', on }); } catch { /* ignore */ }
  };

  try {
    chrome.storage.sync.get('disabledHosts', ({ disabledHosts = [] } = {}) => {
      const off = disabledHosts.includes(topHost());
      report(!off);
      if (!off) start();
    });
  } catch {
    start();
  }
})();
