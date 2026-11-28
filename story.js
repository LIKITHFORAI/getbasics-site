/* Scroll story for getbasics.app.
   Adds motion to the existing page. It moves and animates the real sections and the real phone
   screens; it never rewrites their content. If this file fails, or Reduce Motion is on, the page
   stays exactly as classic.html. Each scene adds its own html.s-<name> class only after it built. */
(function () {
  'use strict';

  var root = document.documentElement;
  if (!window.IntersectionObserver || !window.CSS || !CSS.supports('position', 'sticky')) return;
  // The animations are the site's default for everyone. A link ending in ?motion=off shows the plain page (same as classic.html).
  var reduce = /[?&]motion=off(?:&|$)/.test(location.search);
  if (reduce) return;

  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var clamp = function (v, a, b) { a = a == null ? 0 : a; b = b == null ? 1 : b; return v < a ? a : v > b ? b : v; };
  var ease = function (k) { return k < .5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2; };
  var mast = $('.masthead');
  var frameFns = [];   // run on every animation frame
  var layoutFns = [];  // run on resize / font load
  var busyFns = [];    // return true while a scene still needs frames (smoothing)

  function headH() { return mast ? mast.getBoundingClientRect().height : 0; }
  function setHead() { root.style.setProperty('--story-head', Math.round(headH()) + 'px'); }
  function el(tag, cls, html) { var e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; }
  function safe(name, fn) { try { fn(); } catch (err) { if (window.console) console.warn('story: ' + name + ' skipped', err); } }
  // How far through a pinned scene we are: 0 when its stage first sticks, 1 when it lets go.
  function pinProg(pin, stage) {
    var r = pin.getBoundingClientRect();
    return clamp((headH() - r.top) / Math.max(1, pin.offsetHeight - stage.offsetHeight));
  }
  function replay(node, cls) { node.classList.remove(cls); void node.offsetWidth; node.classList.add(cls); }
  var ARROW_L = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M19 12H5M11 6l-6 6 6 6"/></svg>';
  var ARROW_R = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg>';

  /* ================= Hero: the real prototype map grows under the headline ================= */
  function buildHero() {
    var hero = $('.hero'), M = window.STORY_MAP;
    if (!hero || !M || !M.svg) return;
    var content = $('.hero-content', hero), h1 = $('.hero-title', hero), grid = $('.hero-grid', hero);
    if (!content || !h1 || !grid) return;

    var pin = el('div', 'story-pin story-hero-pin');
    hero.parentNode.insertBefore(pin, hero); pin.appendChild(hero);
    var after = el('section', 'story-hero-after'), ac = el('div', 'container');
    ac.appendChild(grid); after.appendChild(ac);
    pin.parentNode.insertBefore(after, pin.nextSibling);

    // Headline: the first line gets a mask so it can slide up and out.
    var l1 = el('span', 'story-l1'), l1in = el('span', 'story-l1-in'), br = $('br', h1);
    l1.appendChild(l1in); h1.insertBefore(l1, h1.firstChild);
    while (l1.nextSibling && l1.nextSibling !== br) l1in.appendChild(l1.nextSibling);
    if (br && br.parentNode) br.parentNode.removeChild(br);

    // "Don't visit like a tourist" gets stamped LOCAL (same line as the Promise block below).
    var promise = el('p', 'story-promise', 'Don&rsquo;t visit like a <span class="story-stamp-wrap"><span class="w">tourist</span><span class="story-stamp" aria-hidden="true">LOCAL</span></span>. Arrive like a local.');
    promise.setAttribute('aria-hidden', 'true');
    var actions = $('.hero-actions', hero);
    h1.parentNode.insertBefore(promise, actions || h1.nextSibling);

    // The real map from prototype.html.
    var map = el('div', 'story-map', '<div class="story-map-inner">' + M.svg + '</div>');
    var frame = el('div', 'story-frame');
    var hint = el('div', 'story-hint label', '<i>↓</i> Scroll to land in Portland');
    hero.insertBefore(map, content); hero.insertBefore(frame, content); hero.appendChild(hint);
    var inner = $('.story-map-inner', map), svg = $('svg', map), pinsG = $('#story-pins', map);
    svg.removeAttribute('width'); svg.removeAttribute('height');

    // Where each label sits so neighbours never overlap: [x, y, anchor] in the pin's own coordinates.
    var LAB = { cathedral: [0, 15, 'middle'], mississippi: [17, -17, 'start'], alberta: [17, -17, 'start'], 'forest-park': [-17, -17, 'end'], powells: [-17, -17, 'end'], hawthorne: [0, -40, 'middle'], ladds: [0, 15, 'middle'], 'mt-tabor': [0, -40, 'middle'] };
    var SHORT = { powells: 'Powell’s', 'forest-park': 'Forest Park', 'mt-tabor': 'Mt. Tabor', alberta: 'Alberta', mississippi: 'Mississippi', hawthorne: 'Hawthorne', ladds: 'Ladd’s', cathedral: 'Cathedral Park' };
    var ORDER = ['cathedral', 'mississippi', 'alberta', 'forest-park', 'powells', 'hawthorne', 'ladds', 'mt-tabor'];
    var NS = 'http://www.w3.org/2000/svg', pins = [];
    M.places.slice().sort(function (a, b) { return ORDER.indexOf(a.id) - ORDER.indexOf(b.id); }).forEach(function (p) {
      var c = M.cats[p.cat] || M.cats.neighborhood, g = document.createElementNS(NS, 'g');
      var lp = LAB[p.id] || [0, 15, 'middle'];
      g.setAttribute('class', 'sm-pin'); g.dataset.x = p.x; g.dataset.y = p.y;
      g.innerHTML = '<g class="pin-in"><ellipse cx="0" cy="1" rx="6" ry="2" fill="#0A0806" opacity=".25"/>' +
        '<path d="M0 0 C -3 -7 -12 -13 -12 -22 A 12 12 0 1 1 12 -22 C 12 -13 3 -7 0 0 Z" fill="' + c.color + '" stroke="#0A0806" stroke-width="2"/>' +
        '<circle cx="0" cy="-22" r="8" fill="#FAF3E0" stroke="#0A0806" stroke-width="1.2"/>' +
        '<use href="#sm-i-' + c.icon + '" x="-5.5" y="-27.5" width="11" height="11" style="color:#0A0806"/>' +
        '<text class="sm-label" x="' + lp[0] + '" y="' + lp[1] + '" text-anchor="' + lp[2] + '">' + (SHORT[p.id] || p.name) + '</text></g>';
      pinsG.appendChild(g); pins.push(g);
    });

    var m = { w: 0, h: 0, card: { t: 0, r: 0, b: 0, l: 0 }, s0: 1, dx: 0, dy: 0, full: 0 };
    function layout() {
      var w = hero.clientWidth, h = hero.clientHeight; if (!w || !h) return;
      m.w = w; m.h = h;
      var big = w > 900, card;
      if (big) card = { l: w * .57, r: w * .03, t: h * .09, b: h * .1 };
      else { l1.style.height = ''; var cb = content.offsetTop + content.offsetHeight; card = { l: 16, r: 16, t: Math.min(cb + 18, h * .6), b: 58 }; }
      // Final view: all eight pins sit in the part of the map that stays visible beside / below the text panel.
      var vx = big ? w * .47 : 12, vw = big ? w * .5 : w - 24;                 // visible region, x
      var vy = big ? 20 : Math.min(content.offsetTop + content.offsetHeight + 24, h * .55), vh = big ? h - 40 : h - vy - 12;  // visible region, y
      var ups = Math.min(vw / 372, vh / 290), wb = w / ups, hb = h / ups;
      var cx = vx + vw / 2, cy = vy + vh / 2;
      svg.setAttribute('viewBox', (188 - cx / ups).toFixed(1) + ' ' + (176 - cy / ups).toFixed(1) + ' ' + wb.toFixed(1) + ' ' + hb.toFixed(1));
      // Pins keep a steady size on screen whatever the zoom: about 44px tall on desktop, 30px on phones.
      var ps = (big ? 44 : 30) / (24 * ups), lab = (big ? 15 : 11.5) / (ups * ps);
      pins.forEach(function (g) { g.setAttribute('transform', 'translate(' + g.dataset.x + ' ' + g.dataset.y + ') scale(' + ps.toFixed(3) + ')'); $('.sm-label', g).style.fontSize = lab.toFixed(2) + 'px'; });
      m.card = card;
      var cw = w - card.l - card.r, ch = h - card.t - card.b;
      m.s0 = Math.max(cw / w, ch / h) * 1.04;
      m.dx = card.l + cw / 2 - w / 2; m.dy = card.t + ch / 2 - h / 2;
      m.full = l1in.offsetHeight;
      update(m.last || 0);
    }
    function update(p) {
      m.last = p;
      if (!m.w) return;
      var e = ease(clamp(p / .62)), k = 1 - e, c = m.card, R = 22 * k;
      map.style.clipPath = 'inset(' + (c.t * k).toFixed(1) + 'px ' + (c.r * k).toFixed(1) + 'px ' + (c.b * k).toFixed(1) + 'px ' + (c.l * k).toFixed(1) + 'px round ' + R.toFixed(1) + 'px)';
      var s = m.s0 + (1 - m.s0) * e;
      inner.style.transform = 'translate(' + (m.dx * k).toFixed(1) + 'px,' + (m.dy * k).toFixed(1) + 'px) scale(' + s.toFixed(4) + ')';
      frame.style.top = c.t * k + 'px'; frame.style.right = c.r * k + 'px'; frame.style.bottom = c.b * k + 'px'; frame.style.left = c.l * k + 'px';
      frame.style.opacity = k < .02 ? 0 : 1; frame.style.borderRadius = R + 'px';
      var h1p = clamp((p - .05) / .3), he = ease(h1p);
      l1in.style.transform = 'translateY(' + (-112 * he).toFixed(1) + '%)';
      l1.style.height = h1p > 0 ? (m.full * (1 - he)).toFixed(1) + 'px' : '';
      content.style.setProperty('--panel', clamp((p - .28) / .2).toFixed(2));
      map.style.setProperty('--fade', clamp((p - .3) / .25).toFixed(2));
      pins.forEach(function (g, i) { g.classList.toggle('on', p > .16 + i * .075); });
      promise.classList.toggle('stamped', p > .72);
      hint.style.opacity = 1 - clamp(p / .12);
    }
    frameFns.push(function () { update(pinProg(pin, hero)); });
    layoutFns.push(layout);
    root.classList.add('s-hero');
    layout();
  }

  /* ================= 01 Problem: the four traveler cells become a swipeable deck ================= */
  function buildProblem() {
    var sec = $('.problem-section'), grid = sec && $('.problem-grid', sec);
    if (!grid) return;
    var cells = $$('.problem-cell', grid), n = cells.length;
    if (n < 2) return;
    var wrap = el('div', 'story-deck-wrap');
    wrap.tabIndex = 0; wrap.setAttribute('role', 'region'); wrap.setAttribute('aria-roledescription', 'carousel'); wrap.setAttribute('aria-label', 'The four kinds of traveler');
    var copy = el('div', 'story-deck-copy');
    copy.innerHTML = '<span class="story-kicker">Swipe the deck · meet our user</span><ol class="story-deck-list"></ol>' +
      '<div class="story-deck-foot"><div class="story-odo" aria-label="Card number"><span class="story-reel"><span></span></span><span class="story-reel"><span></span></span><span class="of">/ ' + (n < 10 ? '0' : '') + n + '</span></div>' +
      '<div class="story-deck-btns"><button class="story-btn" type="button" aria-label="Previous traveler">' + ARROW_L + '</button><button class="story-btn dark" type="button" aria-label="Next traveler">' + ARROW_R + '</button></div></div>';
    var list = $('.story-deck-list', copy), btns = $$('.story-btn', copy), reels = $$('.story-reel > span', copy);
    cells.forEach(function (c, i) {
      var tag = $('.problem-cell-tag', c), b = el('button'); b.type = 'button';
      b.innerHTML = '<b>0' + (i + 1) + '</b>' + (tag ? tag.textContent : 'Traveler ' + (i + 1));
      var li = el('li'); li.appendChild(b); list.appendChild(li);
      b.addEventListener('click', function () { goTo(i); });
    });
    reels.forEach(function (r) { for (var d = 0; d < 10; d++) r.appendChild(el('span', '', String(d))); });
    grid.parentNode.insertBefore(wrap, grid); wrap.appendChild(copy); wrap.appendChild(grid); grid.classList.add('story-deck');

    var order = cells.map(function (_, i) { return i; }), busy = false, tilt = [0, 3, -4, 2, -2];
    function layoutDeck() {
      order.forEach(function (id, depth) {
        var c = cells[id]; c.style.zIndex = 20 - depth; c.style.opacity = depth > 2 ? 0 : 1; c.style.pointerEvents = depth === 0 ? 'auto' : 'none';
        c.style.transform = 'translateY(' + (-16 * depth) + 'px) scale(' + (1 - .045 * depth).toFixed(3) + ') rotate(' + (tilt[depth % tilt.length]) + 'deg)';
      });
      var cur = order[0], s = String(cur + 1).padStart(2, '0');
      reels[0].style.transform = 'translateY(' + (-Number(s[0]) * 1.2) + 'em)';
      reels[1].style.transform = 'translateY(' + (-Number(s[1]) * 1.2) + 'em)';
      $$('button', list).forEach(function (b, i) { b.setAttribute('aria-current', String(i === cur)); });
    }
    function fly(dir, done) {
      var top = cells[order[0]];
      top.style.transition = 'transform .45s cubic-bezier(.42,0,1,1)';
      top.style.transform = 'translateX(' + dir * 620 + 'px) rotate(' + dir * 16 + 'deg)';
      setTimeout(function () { top.style.transition = ''; done(); }, 450);
    }
    function next(dir) {
      if (busy) return; busy = true;
      fly(dir || 1, function () { order.push(order.shift()); layoutDeck(); busy = false; });
    }
    function prev() {
      if (busy) return; busy = true;
      order.unshift(order.pop());
      var top = cells[order[0]];
      top.style.transition = 'none'; layoutDeck();
      top.style.transform = 'translateX(-620px) rotate(-16deg)'; void top.offsetWidth;
      top.style.transition = 'transform .65s cubic-bezier(.16,1,.3,1)'; layoutDeck();
      setTimeout(function () { top.style.transition = ''; busy = false; }, 660);
    }
    function goTo(i) { var guard = n; while (order[0] !== i && guard-- > 0) { order.push(order.shift()); } layoutDeck(); }
    btns[0].addEventListener('click', prev); btns[1].addEventListener('click', function () { next(1); });
    wrap.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowRight') { e.preventDefault(); next(1); } else if (e.key === 'ArrowLeft') { e.preventDefault(); prev(); }
    });
    var d = null;
    grid.addEventListener('pointerdown', function (e) { if (busy) return; var top = cells[order[0]]; if (!top.contains(e.target)) return; d = { x: e.clientX, y: e.clientY, t: e.timeStamp, el: top, id: e.pointerId, moved: false, dx: 0 }; });
    grid.addEventListener('pointermove', function (e) {
      if (!d || e.pointerId !== d.id) return;
      var dx = e.clientX - d.x;
      if (!d.moved && Math.abs(dx) > 8 && Math.abs(dx) > Math.abs(e.clientY - d.y)) { d.moved = true; grid.setPointerCapture(e.pointerId); }
      if (!d.moved) return;
      d.dx = dx; d.el.style.transition = 'none';
      d.el.style.transform = 'translateX(' + dx + 'px) rotate(' + (dx / 300 * 14) + 'deg)';
    });
    function end(e) {
      if (!d || e.pointerId !== d.id) return;
      var s = d; d = null; if (!s.moved) return;
      var v = s.dx / Math.max(1, e.timeStamp - s.t) * 1000;
      s.el.style.transition = '';
      if (Math.abs(s.dx) > 110 || (Math.abs(v) > 600 && Math.abs(s.dx) > 40)) { s.el.style.transition = 'none'; next(s.dx > 0 ? 1 : -1); }
      else { s.el.style.transition = 'transform .4s cubic-bezier(.3,1.4,.5,1)'; layoutDeck(); }
    }
    grid.addEventListener('pointerup', end); grid.addEventListener('pointercancel', end);
    layoutDeck();
    root.classList.add('s-problem');
  }

  /* ================= 02 Six layers: the real layer cards pile up as you scroll ================= */
  function buildLayers() {
    var sec = $('.layers-section'), container = sec && $('.container', sec), layers = container && $('.layers', container);
    if (!layers) return;
    var cards = $$('.layer', layers), n = cards.length;
    if (n < 2) return;
    var label = $('.section-label', container), heading = $('.section-heading', container);
    var pin = el('div', 'story-pin story-layers-pin');
    sec.parentNode.insertBefore(pin, sec); pin.appendChild(sec); sec.classList.add('story-host');
    var stage = el('div', 'story-layers-stage'), head = el('div', 'story-layers-head'), box = el('div', 'story-stack-box');
    if (label) head.appendChild(label); if (heading) head.appendChild(heading);
    var count = el('div', 'story-count'); count.setAttribute('aria-hidden', 'true');
    cards.forEach(function () { count.appendChild(el('span')); }); head.appendChild(count);
    container.appendChild(stage); stage.appendChild(head); stage.appendChild(box); box.appendChild(layers);
    layers.classList.add('story-stack');
    var rot = [-1.2, .8, -.6, 1, -.8, .4];
    cards.forEach(function (c, i) { c.style.setProperty('--i', i); c.style.setProperty('--r0', (i % 2 ? 4 : -4) + 'deg'); c.style.setProperty('--r1', rot[i % rot.length] + 'deg'); });

    var shown = -1;
    function setActive(a) {
      if (a === shown) return; shown = a;
      cards.forEach(function (c, i) { c.classList.toggle('in', i <= a); c.classList.toggle('top', i === a); });
      $$('span', count).forEach(function (s, i) { s.classList.toggle('on', i <= a); });
    }
    var natural = 0;
    function layout() {
      layers.style.transform = ''; layers.style.width = ''; layers.style.removeProperty('--stack-h');
      var strip = innerWidth <= 900 ? 50 : 58; layers.style.setProperty('--strip', strip + 'px');
      var maxH = 0; cards.forEach(function (c) { maxH = Math.max(maxH, c.offsetHeight); });
      natural = strip * (n - 1) + maxH + 6;
      layers.style.setProperty('--stack-h', natural + 'px');
      var avail = sec.clientHeight - (innerWidth <= 900 ? head.offsetHeight + 40 : 50), z = clamp(avail / natural, .55, 1);
      if (z < 1) { layers.style.transform = 'scale(' + z.toFixed(3) + ')'; layers.style.width = (100 / z).toFixed(2) + '%'; box.style.height = (natural * z).toFixed(0) + 'px'; }
      else box.style.height = '';
    }
    frameFns.push(function () { setActive(Math.min(n - 1, Math.floor(pinProg(pin, sec) * n * .98))); });
    layoutFns.push(layout);
    root.classList.add('s-layers');
    layout(); setActive(0);
  }

  /* ================= Showcases: the real phone screens, animated ================= */
  // Scripted reveals inside a phone (nothing else on the page is hidden).
  function scriptFor(wrap) {
    var scr = $('.phone-screen', wrap), body = $('.ps-body', wrap);
    if (!scr || !body) return null;
    var kids = Array.prototype.slice.call(body.children), items = [], step = 450;
    if (scr.classList.contains('ps-chat-screen')) { items = kids.slice(2); step = 750; }
    else if (scr.classList.contains('ps-profile-screen')) { items = kids.filter(function (k) { return !k.classList.contains('ps-profile-hero'); }); step = 520; }
    else if (scr.classList.contains('ps-ask-screen')) { items = kids.filter(function (k) { return !k.classList.contains('ps-ask-banner'); }); step = 700; }
    else if (scr.classList.contains('ps-journal-screen')) { items = kids.filter(function (k) { return !k.classList.contains('ps-passport-hero'); }); step = 380; }
    else if (scr.classList.contains('ps-thread-screen')) { items = kids.filter(function (k) { return !k.classList.contains('ps-thread-banner'); }); step = 520; }
    else if (scr.classList.contains('ps-wish-screen')) { items = kids.filter(function (k) { return !k.classList.contains('ps-wish-tabs'); }); step = 420; }
    if (!items.length) return null;
    items.forEach(function (it) { it.classList.add('sq'); });
    var timers = [], played = false;
    function hideAll() { items.forEach(function (it) { it.classList.add('sq-hide'); }); }
    return {
      reset: function () { timers.forEach(clearTimeout); timers = []; played = false; hideAll(); },
      play: function () {
        if (played) return; played = true; timers.forEach(clearTimeout); timers = [];
        items.forEach(function (it, i) { timers.push(setTimeout(function () { it.classList.remove('sq-hide'); }, 250 + i * step)); });
      },
      hideAll: hideAll
    };
  }

  function markIndex(wrap) {
    $$('.ps-body > *', wrap).forEach(function (c, i) { c.style.setProperty('--i', i); });
    $$('.ps-pin', wrap).forEach(function (c, i) { c.style.setProperty('--i', i); });
    $$('.ps-code-progress-dot, .ps-quest-progress-step', wrap).forEach(function (c, i) { c.style.setProperty('--i', i); });
  }

  /* kind: 'strip' (film strip), 'flow' (3D coverflow); both are pinned and driven by scroll. */
  function buildPinnedShowcase(secSel, gridSel, kind, pinCls, hostCls, rootCls) {
    var sec = $(secSel), grid = sec && $(gridSel, sec);
    if (!grid) return;
    var wraps = $$('.screen-wrap', grid), n = wraps.length;
    if (n < 2) return;
    var labelEl = $('.section-label', sec), labelHTML = labelEl ? labelEl.innerHTML : '';
    var pin = el('div', 'story-pin ' + pinCls), stage = el('div', 'story-stage'), scale = el('div', 'story-scale');
    var bar = el('div', 'story-stage-bar', '<span class="tag">' + labelHTML + '</span><span class="dots" aria-hidden="true"></span>');
    var dots = $('.dots', bar); wraps.forEach(function () { dots.appendChild(el('i')); });
    sec.appendChild(pin); pin.appendChild(stage); stage.appendChild(bar); stage.appendChild(scale); scale.appendChild(grid);
    sec.classList.add('story-host');
    grid.classList.add(kind === 'strip' ? 'story-strip' : 'story-flow');
    wraps.forEach(markIndex);
    var scripts = wraps.map(scriptFor); scripts.forEach(function (s) { if (s) s.hideAll(); });
    // inactive tag label: the pin bar shows only the section tag, so strip tag numbers' background
    var W = 280, gap = 32, step = W + gap, zoom = 1, pos = 0, target = 0, active = -1, nat = 0;
    // On phones (and narrow windows) these scenes stop pinning and become sideways swipe carousels instead.
    var mq = window.matchMedia('(max-width: 900px)'), swipe = false;
    var sbar = el('div', 'story-swipe-bar', '<button class="story-btn" type="button" aria-label="Previous screen">' + ARROW_L + '</button><span class="lab" aria-live="polite"></span><button class="story-btn" type="button" aria-label="Next screen">' + ARROW_R + '</button>');
    pin.appendChild(sbar);
    var sbtns = $$('.story-btn', sbar), slab = $('.lab', sbar);
    var shot = wraps.map(function (w) { var l = $('.screen-label', w); return l ? l.textContent : ''; });
    stage.tabIndex = 0; stage.setAttribute('role', 'region'); stage.setAttribute('aria-roledescription', 'carousel'); stage.setAttribute('aria-label', labelEl ? labelEl.textContent.trim() : 'App screens');
    function go(to) { target = clamp(Math.round(to), 0, n - 1); request(); }
    function layout() {
      swipe = mq.matches; pin.classList.toggle('is-swipe', swipe);
      scale.style.height = ''; stage.style.height = ''; var H0 = 0;
      wraps.forEach(function (w) { H0 = Math.max(H0, w.offsetHeight); });
      nat = H0 || 700;
      var availW = stage.clientWidth;
      if (swipe) { zoom = clamp(Math.min(1, (availW - 8) / (W * (kind === 'flow' ? 1.3 : 1.1))), .6, 1); stage.style.height = Math.round(nat * zoom + 78) + 'px'; }
      else { zoom = clamp((stage.clientHeight - 54) / nat, .5, 1); if (kind === 'flow') zoom = Math.min(zoom, availW / (W * 1.35)); }
      scale.style.height = nat + 'px'; scale.style.marginTop = (-nat / 2 + 22) + 'px';
      render();
    }
    function render() {
      var sw = stage.clientWidth;
      if (kind === 'strip') {
        scale.style.width = 'max-content';
        var tx = sw / 2 - zoom * (W / 2 + pos * step);
        scale.style.transformOrigin = '0 50%';
        scale.style.transform = 'translate3d(' + tx.toFixed(1) + 'px,0,0) scale(' + zoom.toFixed(3) + ')';
      } else {
        scale.style.width = '100%'; scale.style.transformOrigin = '50% 50%'; scale.style.transform = 'none';
        var off = (sw < 700 ? .78 : 1.12) * W * zoom;
        wraps.forEach(function (w, i) {
          var d = i - pos, a = Math.abs(d), c = clamp(d, -1.3, 1.3);
          var x = sw / 2 - W / 2 + d * off / 1;
          w.style.transform = 'translate3d(' + (x - 0).toFixed(1) + 'px,0,' + (-a * 140).toFixed(0) + 'px) rotateY(' + (-c * 34).toFixed(1) + 'deg) scale(' + (zoom * (1 - .1 * Math.min(a, 1.4))).toFixed(3) + ')';
          w.style.opacity = (1 - .45 * Math.min(a, 1.2)).toFixed(2);
          w.style.zIndex = String(20 - Math.round(a * 4));
          w.style.pointerEvents = 'none';
        });
      }
      var idx = clamp(Math.round(pos), 0, n - 1);
      if (idx !== active) activate(idx);
    }
    function activate(idx) {
      active = idx;
      wraps.forEach(function (w, i) {
        var on = i === idx; w.classList.toggle('is-active', on); w.classList.toggle('live', on);
      });
      $$('i', dots).forEach(function (d, i) { d.classList.toggle('on', i === idx); });
      slab.textContent = shot[idx] + '  ·  ' + (idx + 1) + ' / ' + n;
      scripts.forEach(function (s, i) { if (!s) return; if (i === idx) s.play(); else if (Math.abs(i - pos) > 1.4) s.reset(); });
    }
    // Swipe / arrows / keys (only used when the scene is in swipe mode)
    sbtns[0].addEventListener('click', function () { go(target - 1); });
    sbtns[1].addEventListener('click', function () { go(target + 1); });
    stage.addEventListener('keydown', function (e) {
      if (!swipe) return;
      if (e.key === 'ArrowRight') { e.preventDefault(); go(target + 1); } else if (e.key === 'ArrowLeft') { e.preventDefault(); go(target - 1); }
    });
    var sd = null;
    stage.addEventListener('pointerdown', function (e) { if (!swipe) return; sd = { x: e.clientX, y: e.clientY, from: pos, id: e.pointerId, moved: false, v: 0, lx: e.clientX, lt: e.timeStamp }; });
    stage.addEventListener('pointermove', function (e) {
      if (!sd || e.pointerId !== sd.id) return;
      var dx = e.clientX - sd.x;
      if (!sd.moved && Math.abs(dx) > 8 && Math.abs(dx) > Math.abs(e.clientY - sd.y)) { sd.moved = true; stage.setPointerCapture(e.pointerId); }
      if (!sd.moved) return;
      var dt = Math.max(1, e.timeStamp - sd.lt); sd.v = sd.v * .6 + (-(e.clientX - sd.lx) / (step * zoom) / (dt / 1000)) * .4; sd.lx = e.clientX; sd.lt = e.timeStamp;
      pos = clamp(sd.from - dx / (step * zoom), -.3, n - .7); target = pos; render();
    });
    function sEnd(e) { if (!sd || e.pointerId !== sd.id) return; var s = sd; sd = null; if (s.moved) go(pos + clamp(s.v * .25, -1.2, 1.2)); }
    stage.addEventListener('pointerup', sEnd); stage.addEventListener('pointercancel', sEnd);
    frameFns.push(function () { if (!swipe) target = pinProg(pin, stage) * (n - 1); if (Math.abs(target - pos) > .0015) { pos += (target - pos) * .16; render(); } else if (pos !== target) { pos = target; render(); } });
    busyFns.push(function () { return Math.abs(target - pos) > .0015; });
    layoutFns.push(layout);
    root.classList.add(rootCls);
    layout(); activate(0);
  }

  /* ================= 05 Passport: the three real phones fan out like a hand of cards ================= */
  function buildPassport() {
    var sec = $('.passport-section'), grid = sec && $('.passport-screens', sec);
    if (!grid) return;
    var wraps = $$('.screen-wrap', grid), n = wraps.length;
    if (n < 2) return;
    var fan = el('div', 'story-fan'), scale = el('div', 'story-scale'), ctr = el('div', 'story-fan-bar');
    fan.tabIndex = 0; fan.setAttribute('role', 'region'); fan.setAttribute('aria-roledescription', 'carousel'); fan.setAttribute('aria-label', 'Passport screens');
    ctr.innerHTML = '<button class="story-btn" type="button" aria-label="Previous screen">' + ARROW_L + '</button><span class="lab" aria-live="polite"></span><button class="story-btn" type="button" aria-label="Next screen">' + ARROW_R + '</button>';
    grid.parentNode.insertBefore(fan, grid); fan.appendChild(scale); scale.appendChild(grid); fan.parentNode.insertBefore(ctr, fan.nextSibling);
    grid.classList.add('story-fan-grid'); sec.classList.add('story-host');
    wraps.forEach(markIndex);
    var scripts = wraps.map(scriptFor); scripts.forEach(function (s) { if (s) s.hideAll(); });
    var W = 280, zoom = 1, pos = 0, target = 0, active = -1, touched = false, tween = 0, labs = wraps.map(function (w) { var l = $('.screen-label', w); return l ? l.textContent : ''; });
    var lab = $('.lab', ctr), btns = $$('.story-btn', ctr);
    function layout() {
      var H0 = 0; wraps.forEach(function (w) { H0 = Math.max(H0, w.offsetHeight); }); H0 = H0 || 700;
      zoom = clamp(Math.min(1, (fan.clientWidth) / (W * 1.55)), .62, 1);
      fan.style.setProperty('--fan-h', Math.round(H0 * zoom + 70) + 'px'); fan.style.height = Math.round(H0 * zoom + 70) + 'px';
      render();
    }
    function render() {
      var sw = fan.clientWidth, off = (sw < 700 ? .82 : 1.15) * W * zoom;
      wraps.forEach(function (w, i) {
        var d = i - pos, a = Math.abs(d), c = clamp(d, -1.4, 1.4);
        var x = sw / 2 - W / 2 + d * off;
        w.style.transformOrigin = '50% 115%';
        w.style.transform = 'translate3d(' + x.toFixed(1) + 'px,' + (28 + a * 22).toFixed(0) + 'px,0) rotate(' + (c * 12).toFixed(2) + 'deg) scale(' + (zoom * (1 - .07 * Math.min(a, 1.4))).toFixed(3) + ')';
        w.style.opacity = (1 - .4 * Math.min(a, 1.2)).toFixed(2); w.style.zIndex = String(20 - Math.round(a * 4)); w.style.pointerEvents = 'none';
      });
      var idx = clamp(Math.round(pos), 0, n - 1); if (idx !== active) activate(idx);
    }
    function activate(idx) {
      active = idx; lab.textContent = labs[idx] + '  ·  ' + (idx + 1) + ' / ' + n;
      wraps.forEach(function (w, i) { w.classList.toggle('is-active', i === idx); w.classList.toggle('live', i === idx); });
      scripts.forEach(function (s, i) { if (!s) return; if (i === idx) s.play(); else if (Math.abs(i - pos) > 1.4) s.reset(); });
    }
    function go(to) {
      to = clamp(Math.round(to), 0, n - 1); target = to;
      cancelAnimationFrame(tween); var from = pos, t0 = performance.now(), dur = 380 + Math.abs(to - from) * 160;
      (function step(t) { var k = clamp((t - t0) / dur); pos = from + (to - from) * ease(k); render(); if (k < 1) tween = requestAnimationFrame(step); })(t0);
    }
    btns[0].addEventListener('click', function () { touched = true; go(target - 1); });
    btns[1].addEventListener('click', function () { touched = true; go(target + 1); });
    fan.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowRight') { e.preventDefault(); touched = true; go(target + 1); } else if (e.key === 'ArrowLeft') { e.preventDefault(); touched = true; go(target - 1); }
    });
    var d = null;
    fan.addEventListener('pointerdown', function (e) { touched = true; cancelAnimationFrame(tween); d = { x: e.clientX, y: e.clientY, from: pos, id: e.pointerId, moved: false, v: 0, lx: e.clientX, lt: e.timeStamp }; });
    fan.addEventListener('pointermove', function (e) {
      if (!d || e.pointerId !== d.id) return;
      var dx = e.clientX - d.x;
      if (!d.moved && Math.abs(dx) > 8 && Math.abs(dx) > Math.abs(e.clientY - d.y)) { d.moved = true; fan.setPointerCapture(e.pointerId); }
      if (!d.moved) return;
      var dt = Math.max(1, e.timeStamp - d.lt); d.v = d.v * .6 + (-(e.clientX - d.lx) / (W * zoom) / (dt / 1000)) * .4; d.lx = e.clientX; d.lt = e.timeStamp;
      pos = clamp(d.from - dx / (W * zoom), -.3, n - .7); render();
    });
    function end(e) { if (!d || e.pointerId !== d.id) return; var s = d; d = null; if (s.moved) go(pos + clamp(s.v * .2, -1.2, 1.2)); else go(target); }
    fan.addEventListener('pointerup', end); fan.addEventListener('pointercancel', end);
    // Deals itself through the cards until someone touches it; pauses off-screen.
    var visible = false; new IntersectionObserver(function (es) { visible = es[0].isIntersecting; }).observe(fan);
    setInterval(function () { if (!touched && visible && !document.hidden) go(target >= n - 1 ? 0 : target + 1); }, 4200);
    layoutFns.push(layout);
    root.classList.add('s-passport');
    layout(); activate(0);
  }

  /* ================= 06 Position: dots pop in, tap a column to compare ================= */
  function buildCompare() {
    var table = $('.compare-table');
    if (!table) return;
    var rows = $$('tbody tr', table), heads = $$('thead th', table);
    if (!rows.length || heads.length < 3) return;
    rows.forEach(function (r) { $$('td', r).forEach(function (td, i) { td.style.setProperty('--k', i); $$('.dot', td).forEach(function (d) { d.style.setProperty('--k', i); }); }); });
    heads.forEach(function (th, i) {
      if (i === 0) return;
      th.setAttribute('data-col', i); th.tabIndex = 0; th.setAttribute('role', 'button'); th.setAttribute('aria-pressed', 'false');
      function toggle() {
        var on = th.getAttribute('aria-pressed') === 'true';
        heads.forEach(function (h) { if (h !== th) h.setAttribute('aria-pressed', 'false'); });
        th.setAttribute('aria-pressed', String(!on));
        table.classList.toggle('focus', !on);
        rows.forEach(function (r) { $$('td', r).forEach(function (td, j) { td.classList.toggle('hot', !on && j === i); }); });
      }
      th.addEventListener('click', toggle);
      th.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggle(); } });
    });
    var wrapEl = $('.compare-wrap');
    if (wrapEl) { var hint = el('p', 'story-kicker story-compare-hint', 'Tap a column to compare'); wrapEl.parentNode.insertBefore(hint, wrapEl); }
    var io = new IntersectionObserver(function (es) { es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }); }, { threshold: .6 });
    rows.forEach(function (r) { io.observe(r); });
    root.classList.add('s-compare');
  }

  /* ================= 07 Now building: the v0.1 numbers slap on like stickers ================= */
  function buildClose() {
    var side = $('.close-side'), items = side && $$('.close-side-item', side);
    if (!items || !items.length) return;
    var colors = ['#D94F2A', '#FAF3E0', '#E8A93C', '#8BA872', '#6B9BB8', '#FAF3E0'], shapes = ['round', 'tag', 'pill', 'tag', 'round', 'pill'], rots = [-8, 4, -5, 7, -3, 6];
    items.forEach(function (it, i) {
      it.style.setProperty('--c', colors[i % colors.length]); it.style.setProperty('--r', rots[i % rots.length] + 'deg'); it.style.setProperty('--k', i);
      it.classList.add(shapes[i % shapes.length]);
      var sx = 0, sy = 0, dx = 0, dy = 0, drag = null;
      it.addEventListener('pointerdown', function (e) { side.classList.remove('go'); drag = { x: e.clientX, y: e.clientY, id: e.pointerId, moved: false, dx: parseFloat(it.style.getPropertyValue('--dx')) || 0, dy: parseFloat(it.style.getPropertyValue('--dy')) || 0 }; });
      it.addEventListener('pointermove', function (e) {
        if (!drag || e.pointerId !== drag.id) return;
        var mx = e.clientX - drag.x, my = e.clientY - drag.y;
        if (!drag.moved && (Math.abs(mx) > 8 || (e.pointerType !== 'touch' && Math.abs(my) > 8)) && (e.pointerType !== 'touch' || Math.abs(mx) > Math.abs(my))) { drag.moved = true; it.setPointerCapture(e.pointerId); it.classList.add('dragging'); }
        if (!drag.moved) return;
        it.style.setProperty('--dx', drag.dx + mx + 'px'); it.style.setProperty('--dy', drag.dy + my + 'px');
      });
      function stop() { drag = null; it.classList.remove('dragging'); }
      it.addEventListener('pointerup', stop); it.addEventListener('pointercancel', stop);
    });
    side.classList.add('armed');
    var hint = el('span', 'story-kicker', ''); // reserved
    new IntersectionObserver(function (es, obs) { if (es[0].isIntersecting) { side.classList.remove('armed'); side.classList.add('go'); obs.disconnect(); } }, { threshold: .3 }).observe(side);
    root.classList.add('s-close');
  }

  /* ================= Route bar under the sticky header ================= */
  function buildRoute() {
    if (!mast) return;
    var defs = [['Start', '.story-hero-pin, .hero'], ['Problem', '.problem-section'], ['Layers', '.story-layers-pin, .layers-section'], ['The app', '.app-section'],
      ['Persona', '.persona-section'], ['Passport', '.passport-section'], ['Position', '.compare-section'], ['Now building', '.close']];
    var stops = [];
    defs.forEach(function (d, i) {
      var t = $(d[1]); if (!t) return;
      if (!t.id) t.id = 'sec-' + i; t.setAttribute('data-stop', ''); stops.push({ name: d[0], el: t });
    });
    if (stops.length < 3) return;
    var nav = el('nav', 'story-route'); nav.setAttribute('aria-label', 'Page sections');
    nav.innerHTML = '<div class="story-route-line"></div><div class="story-route-fill"></div><ol></ol>';
    var ol = $('ol', nav), fill = $('.story-route-fill', nav), lis = [];
    stops.forEach(function (s) {
      var li = el('li', '', '<a href="#' + s.el.id + '"><span class="dot"></span><span class="name">' + s.name + '</span></a>'); ol.appendChild(li); lis.push(li);
    });
    var holder = $('.container', mast) || mast; holder.appendChild(nav);
    frameFns.push(function () {
      var cur = 0, vh = innerHeight;
      stops.forEach(function (s, i) { if (s.el.getBoundingClientRect().top < headH() + vh * .35) cur = i; });
      lis.forEach(function (li, i) { li.classList.toggle('passed', i <= cur); li.classList.toggle('now', i === cur); });
      var total = root.scrollHeight - vh; fill.style.width = 'calc((100% - 12px) * ' + (total > 0 ? clamp(scrollY / total) : 0).toFixed(4) + ')';
    });
  }

  /* ================= Run ================= */
  root.classList.add('story');
  setHead();
  safe('hero', buildHero);
  safe('problem', buildProblem);
  safe('layers', buildLayers);
  safe('app', function () { buildPinnedShowcase('.app-section', '.screens-grid', 'strip', 'story-app-pin', 'story-host', 's-app'); });
  safe('persona', function () { buildPinnedShowcase('.persona-section', '.persona-screens', 'flow', 'story-persona-pin', 'story-host', 's-persona'); });
  safe('passport', buildPassport);
  safe('compare', buildCompare);
  safe('close', buildClose);
  safe('route', buildRoute);
  setHead();

  var ticking = false;
  function tick() {
    ticking = false;
    for (var i = 0; i < frameFns.length; i++) { try { frameFns[i](); } catch (e) { /* one scene failing must not stop the rest */ } }
    for (var j = 0; j < busyFns.length; j++) { if (busyFns[j]()) { request(); break; } }
  }
  function request() { if (!ticking) { ticking = true; requestAnimationFrame(tick); } }
  function relayout() { setHead(); layoutFns.forEach(function (f) { try { f(); } catch (e) { /* ignore */ } }); request(); }
  window.addEventListener('scroll', request, { passive: true });
  window.addEventListener('resize', relayout);
  window.addEventListener('orientationchange', relayout);
  window.addEventListener('load', relayout);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(relayout);
  if (window.ResizeObserver && mast) new ResizeObserver(setHead).observe(mast);
  request();
})();
