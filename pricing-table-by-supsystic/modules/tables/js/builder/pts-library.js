/**
 * Pricing Tables — the template library (the builder's Design tab and the page of a new table).
 * Search (name, category, style, what it has), categories, styles, features, Free / PRO, sort; a live preview of the
 * template (the real table: desktop / tablet / phone, the switch works), "Use" for a new table, "Apply" in the builder
 * (the change of template keeps the texts). PRO marks only while PRO is not active.
 *
 *   PtsLibrary.create({ items, i18n, isPro, ajaxUrl, nonce, proUrl, mode: 'new' | 'change', current, inline, onUse })
 *     → { open(uid?), close(), setCurrent(id), el }
 *   items: tplLibraryPts::library() (uid, id, name, cat, styles, feats, plans, pro, locked, update, new, img, mine)
 *   onUse(item, name, { palette }) → Promise (resolved: the library closes; rejected with a message: shown); palette =
 *   the id of the colours picked in the preview ('' = the template's own)
 */
(function (root) {
  'use strict';
  var DEV = { d: 1240, t: 820, p: 390 };
  // ---------------------------------------------------------------- palettes (Free: custom design is free)
  // x.pal = the dots of its palettes [{id, name, dot: [c1, c2?]}] (tplLibraryPts::paletteDots); x.palv = the palettes
  // with their variables {…, vars: {'--pt-acc': '#…'}}, given by the preview (tplPreview) or the builder (tplPal). The
  // first one is the template's own colours (its css declares them: no block), the others are the tagged block
  // "pts palette" of the table css, the same text as tplLibraryPts::paletteCss writes
  function paletteCss(pals, id) {
    for (var i = 0; i < (pals || []).length; i++) {
      if (pals[i].id !== id) continue;
      if (i === 0) return null;
      var d = Object.keys(pals[i].vars).map(function (k) { return k + ': ' + pals[i].vars[k] + ';'; });
      return '#{{table.view_id}} { ' + d.join(' ') + ' }';
    }
    return null;
  }
  function dotBg(dot) {
    return dot.length > 1 ? 'linear-gradient(135deg, ' + dot[0] + ' 50%, ' + dot[1] + ' 50%)' : dot[0];
  }
  function dotsHtml(pals, on, t) {
    return pals
      .map(function (p, i) {
        var nm = p.name || (i ? t('colours', 'Colours') + ' ' + (i + 1) : t('ownColours', 'The template’s colours'));
        return '<button type="button" class="ptsLibDot' + (p.id === on ? ' on' : '') + '" data-pal="' + esc(p.id) + '" title="' + esc(nm) + '" aria-label="' + esc(nm) + '" aria-pressed="' + (p.id === on ? 'true' : 'false') + '"><span style="background: ' + esc(dotBg(p.dot)) + '"></span></button>';
      })
      .join('');
  }
  // a phone or a narrow window: the preview starts as Phone, at the real width of the screen, without the phone frame
  function narrow() {
    return !!(root.matchMedia && root.matchMedia('(max-width: 760px)').matches);
  }
  function esc(s) {
    return String(s === null || s === undefined ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function Library(o) {
    this.o = o;
    this.T = o.i18n || {};
    this.items = (o.items || []).filter(function (x) {
      return x && (x.uid || x.mine);
    });
    this.st = { q: '', ed: 'all', cat: null, styles: {}, feats: {}, sort: 'rec', open: null, dev: narrow() ? 'p' : 'd' };
    // The Add New Table page opened from a tile of the Overview: #cat=<category> or #feat=<feature> chooses it
    if (o.inline) {
      try {
        var h = /^#(cat|feat)=(.+)$/.exec(window.location.hash || '');
        if (h) {
          var v = decodeURIComponent(h[2]);
          if (h[1] === 'cat') this.st.cat = v;
          else this.st.feats[v] = 1;
        }
      } catch (e) {}
    }
    this.cache = {};
    this._build();
  }
  Library.prototype.t = function (k, f) {
    return this.T[k] || f;
  };
  Library.prototype.lbl = function (group, v) {
    var m = this.T[group];
    return (m && m[v]) || v;
  };
  Library.prototype.key = function (x) {
    return x.uid || 'mine-' + x.id;
  };
  Library.prototype._build = function () {
    var self = this,
      inline = this.o.inline;
    var wrap = document.createElement('div');
    wrap.className = 'ptsLib ' + (inline ? 'ptsLibInline' : 'ptsLibOverlay');
    if (!inline) wrap.hidden = true;
    wrap.innerHTML =
      '<div class="ptsLibBox" role="dialog" aria-modal="' + (inline ? 'false' : 'true') + '" aria-label="' + esc(this.t('title', 'Templates')) + '">' +
      '<div class="ptsLibTop"><h2 data-l="title"></h2><span class="ptsLibCount" data-l="count"></span>' +
      '<div class="ptsLibSearch"><i class="fa fa-solid fa-magnifying-glass" aria-hidden="true"></i><input type="search" data-l="q" autocomplete="off" placeholder="' + esc(this.t('search', 'Search: gym, dark, comparison…')) + '" aria-label="' + esc(this.t('searchLabel', 'Search the templates')) + '"></div>' +
      (this.o.isPro ? '' : '<div class="ptsLibSeg" data-l="ed"><button type="button" data-v="all" class="on">' + esc(this.t('all', 'All')) + '</button><button type="button" data-v="free">' + esc(this.t('free', 'Free')) + '</button><button type="button" data-v="pro">PRO</button></div>') +
      '<select class="ptsLibSort" data-l="sort" aria-label="' + esc(this.t('sort', 'Sort')) + '"><option value="rec">' + esc(this.t('sortRec', 'Recommended')) + '</option><option value="new">' + esc(this.t('sortNew', 'Newest')) + '</option><option value="az">' + esc(this.t('sortAz', 'A–Z')) + '</option></select>' +
      '<button type="button" class="ptsLibFbtn" data-l="fbtn">' + esc(this.t('filters', 'Filters')) + '</button>' +
      (inline ? '' : '<button type="button" class="ptsLibX" data-l="x" title="' + esc(this.t('close', 'Close')) + '" aria-label="' + esc(this.t('close', 'Close')) + '">×</button>') +
      '</div>' +
      '<div class="ptsLibBody"><aside class="ptsLibSide" data-l="side"><h3>' + esc(this.t('category', 'Category')) + '</h3><div data-l="cats"></div><h3>' + esc(this.t('style', 'Style')) + '</h3><div class="ptsLibChips" data-l="styles"></div><h3>' + esc(this.t('has', 'Has')) + '</h3><div class="ptsLibChips" data-l="feats"></div><button type="button" class="ptsLibDone" data-l="done">' + esc(this.t('show', 'Show templates')) + '</button></aside>' +
      '<div class="ptsLibMain" data-l="main"><div class="ptsLibBar" data-l="bar"></div><div class="ptsLibGrid" data-l="grid"></div></div></div>' +
      '<div class="ptsLibPv" data-l="pv"><div class="ptsLibStage"><div class="ptsLibStbar"><button type="button" class="ptsLibBack" data-l="back">← ' + esc(this.t('back', 'All templates')) + '</button>' +
      '<div class="ptsLibSeg" data-l="dev">' + [['d', 'desktop', 'Desktop'], ['t', 'tablet', 'Tablet'], ['p', 'phone', 'Phone']].map(function (d) { return '<button type="button" data-v="' + d[0] + '"' + (self.st.dev === d[0] ? ' class="on"' : '') + '>' + esc(self.t(d[1], d[2])) + '</button>'; }).join('') + '</div>' +
      '<div class="ptsLibNav"><button type="button" data-l="prev" title="' + esc(this.t('prev', 'Previous')) + '">‹</button><button type="button" data-l="next" title="' + esc(this.t('next', 'Next')) + '">›</button></div></div>' +
      '<div class="ptsLibView" data-l="view"></div><div class="ptsLibLive" data-l="live"></div></div><div class="ptsLibInfo" data-l="info"></div></div>' +
      '</div>';
    this.el = wrap;
    this.$ = function (k) {
      return wrap.querySelector('[data-l="' + k + '"]');
    };
    (inline || document.body).appendChild(wrap);
    wrap.addEventListener('click', function (e) {
      self._click(e);
    });
    this.$('q').addEventListener('input', function () {
      self.st.q = this.value;
      self.draw();
    });
    this.$('sort').addEventListener('change', function () {
      self.st.sort = this.value;
      self.draw();
    });
    this._keys = function (e) {
      if (wrap.hidden) return;
      if (e.key === 'Escape') {
        if (self.st.open) self.closePv();
        else if (!inline) self.close();
      } else if (self.st.open && (e.key === 'ArrowLeft' || e.key === 'ArrowRight') && !/INPUT|SELECT|TEXTAREA/.test((e.target && e.target.tagName) || '')) {
        self.step(e.key === 'ArrowLeft' ? -1 : 1);
      }
    };
    document.addEventListener('keydown', this._keys);
    this._resize = function () {
      if (!self.st.open) return;
      self._inlineFit();
      self._fit();
    };
    root.addEventListener('resize', this._resize);
    this.draw();
  };
  Library.prototype._click = function (e) {
    var t = e.target.closest('button, a, [data-s]');
    if (!t || !this.el.contains(t)) return;
    var st = this.st,
      self = this;
    if (t.hasAttribute('data-c')) {
      if (t.disabled) return;
      st.cat = t.getAttribute('data-c') || null;
      return this.draw();
    }
    if (t.hasAttribute('data-k')) {
      if (t.disabled) return;
      var k = t.getAttribute('data-k'),
        v = t.getAttribute('data-v');
      if (st[k][v]) delete st[k][v];
      else st[k][v] = 1;
      return this.draw();
    }
    if (t.hasAttribute('data-rm')) {
      e.preventDefault();
      var r = t.getAttribute('data-rm');
      if (r === 'all') {
        st.cat = null;
        st.styles = {};
        st.feats = {};
        st.q = '';
        this.$('q').value = '';
      } else if (r === 'cat') st.cat = null;
      else delete st[r][t.getAttribute('data-v')];
      return this.draw();
    }
    var seg = t.parentNode && t.parentNode.getAttribute && t.parentNode.getAttribute('data-l');
    if (seg === 'ed') {
      st.ed = t.getAttribute('data-v');
      this._segOn(t);
      return this.draw();
    }
    if (seg === 'dev') {
      st.dev = t.getAttribute('data-v');
      this._segOn(t);
      return this._stage();
    }
    var l = t.getAttribute('data-l');
    if (l === 'x') return this.close();
    if (l === 'back') return this.closePv();
    if (l === 'prev') return this.step(-1);
    if (l === 'next') return this.step(1);
    if (l === 'fbtn') return this.$('side').classList.add('open');
    if (l === 'done') return this.$('side').classList.remove('open');
    if (l === 'use') return this._use();
    if (t.hasAttribute('data-pal')) {
      this.st.pal = t.getAttribute('data-pal');
      [].forEach.call(this.$('dots').querySelectorAll('.ptsLibDot'), function (b) {
        var on = b.getAttribute('data-pal') === st.pal;
        b.classList.toggle('on', on);
        b.setAttribute('aria-pressed', on ? 'true' : 'false');
      });
      return this._paintPal();
    }
    if (l === 'getpro') {
      if (this.o.proUrl) root.open(this.o.proUrl, '_blank', 'noopener');
      return;
    }
    if (t.hasAttribute('data-s')) {
      var it = this.find(t.getAttribute('data-s'));
      if (!it) return;
      // the hover button "Use" of a tile uses it at once (in the builder: applies); the tile itself opens the preview
      if (e.target.closest('.use') && !it.locked && !it.update && !(this.o.mode === 'new' && this.o.needName)) {
        this.st.open = this.key(it);
        return this._use();
      }
      return this.openPv(this.key(it));
    }
  };
  Library.prototype._segOn = function (b) {
    [].forEach.call(b.parentNode.children, function (x) {
      x.classList.toggle('on', x === b);
    });
  };
  Library.prototype.find = function (key) {
    for (var i = 0; i < this.items.length; i++) if (this.key(this.items[i]) === key) return this.items[i];
    return null;
  };
  // the search: lower case, without accents (hotel finds hôtel, темный finds тёмный); commas between words are fine
  function fold(s) {
    s = String(s).toLowerCase();
    return s.normalize ? s.normalize('NFD').replace(/[\u0300-\u036f]/g, '') : s;
  }
  Library.prototype.words = function (x) {
    var self = this;
    return fold([x.name, x.cat, this.lbl('cats', x.cat), x.mine ? this.t('mine', 'My templates') : '', x.pro ? 'pro' : 'free ' + this.t('free', 'Free')]
      .concat(x.styles, x.feats, (x.styles || []).map(function (s) { return self.lbl('styles', s); }), (x.feats || []).map(function (s) { return self.lbl('feats', s); }))
      .concat(this.T.kw && this.T.kw[x.cat] ? [this.T.kw[x.cat]] : [])
      .join(' '));
  };
  Library.prototype.match = function (x, skip) {
    var st = this.st;
    if (st.ed === 'free' && (x.pro || x.mine)) return false;
    if (st.ed === 'pro' && !x.pro) return false;
    if (skip !== 'cat' && st.cat) {
      if (st.cat === '__mine') {
        if (!x.mine) return false;
      } else if (x.cat !== st.cat) return false;
    }
    var s;
    for (s in st.styles) if (skip !== 'styles' && (x.styles || []).indexOf(s) < 0) return false;
    for (s in st.feats) if (skip !== 'feats' && (x.feats || []).indexOf(s) < 0) return false;
    var q = fold(st.q).replace(/[,;.…、，]+/g, ' ').trim();
    if (q) {
      var w = this.words(x),
        tk = q.split(/\s+/);
      for (var i = 0; i < tk.length; i++) if (w.indexOf(tk[i]) < 0) return false;
    }
    return true;
  };
  Library.prototype.list = function () {
    var self = this,
      L = this.items.filter(function (x) {
        return self.match(x);
      });
    if (this.st.sort === 'az') L.sort(function (a, b) { return a.name.localeCompare(b.name); });
    else if (this.st.sort === 'new') L.sort(function (a, b) { return (b.new ? 1 : 0) - (a.new ? 1 : 0) || a.sort - b.sort; });
    var cur = this.o.current;
    if (this.o.mode === 'change' && cur) {
      var i = L.findIndex(function (x) { return x.id === cur && !x.mine; });
      if (i > 0) L.unshift(L.splice(i, 1)[0]);
    }
    return L;
  };
  Library.prototype.draw = function () {
    var self = this,
      st = this.st,
      T = this.T;
    this.$('title').textContent = this.o.mode === 'change' ? this.t('titleChange', 'Change template') : this.t('titleNew', 'Choose a template');
    var all = this.items.filter(function (x) { return !x.mine; }).length;
    this.$('count').textContent = this.t('count', '%d templates').replace('%d', all);
    // categories (counts = what the other filters leave), styles, features
    var cats = (T.catOrder || []).slice(),
      mine = this.items.some(function (x) { return x.mine; });
    this.items.forEach(function (x) {
      if (x.cat && cats.indexOf(x.cat) < 0) cats.push(x.cat);
    });
    var cnt = function (fn) {
      return self.items.filter(function (x) { return fn(x) && self.match(x, 'cat'); }).length;
    };
    var h = '<button type="button" class="ptsLibCat' + (st.cat ? '' : ' on') + '" data-c=""><span>' + esc(this.t('allCats', 'All categories')) + '</span><span>' + cnt(function () { return true; }) + '</span></button>';
    if (mine) {
      var nm = cnt(function (x) { return x.mine; });
      h += '<button type="button" class="ptsLibCat' + (st.cat === '__mine' ? ' on' : '') + '" data-c="__mine"' + (nm || st.cat === '__mine' ? '' : ' disabled') + '><span>' + esc(this.t('mine', 'My templates')) + '</span><span>' + nm + '</span></button>';
    }
    cats.forEach(function (c) {
      var n = cnt(function (x) { return x.cat === c; });
      if (!n && st.cat !== c && !self.items.some(function (x) { return x.cat === c; })) return;
      h += '<button type="button" class="ptsLibCat' + (st.cat === c ? ' on' : '') + '" data-c="' + esc(c) + '"' + (n || st.cat === c ? '' : ' disabled') + '><span>' + esc(self.lbl('cats', c)) + '</span><span>' + n + '</span></button>';
    });
    this.$('cats').innerHTML = h;
    var chips = function (order, key) {
      var used = {};
      self.items.forEach(function (x) {
        (x[key] || []).forEach(function (s) { used[s] = 1; });
      });
      return order
        .filter(function (s) { return used[s]; })
        .map(function (s) {
          var n = self.items.filter(function (x) { return (x[key] || []).indexOf(s) >= 0 && self.match(x); }).length,
            on = !!st[key][s];
          return '<button type="button" class="ptsLibChip' + (on ? ' on' : '') + '" data-k="' + key + '" data-v="' + esc(s) + '"' + (n || on ? '' : ' disabled') + '>' + esc(self.lbl(key, s)) + '</button>';
        })
        .join('');
    };
    this.$('styles').innerHTML = chips(T.styleOrder || [], 'styles');
    this.$('feats').innerHTML = chips(T.featOrder || [], 'feats');
    var L = this.list();
    var bar = '<span class="ptsLibRes">' + esc(this.t('shown', '%d shown').replace('%d', L.length)) + '</span>';
    if (st.cat) bar += '<span class="ptsLibTag">' + esc(st.cat === '__mine' ? this.t('mine', 'My templates') : this.lbl('cats', st.cat)) + '<button type="button" data-rm="cat" aria-label="' + esc(this.t('remove', 'Remove')) + '">×</button></span>';
    Object.keys(st.styles).forEach(function (s) {
      bar += '<span class="ptsLibTag">' + esc(self.lbl('styles', s)) + '<button type="button" data-rm="styles" data-v="' + esc(s) + '">×</button></span>';
    });
    Object.keys(st.feats).forEach(function (s) {
      bar += '<span class="ptsLibTag">' + esc(self.lbl('feats', s)) + '<button type="button" data-rm="feats" data-v="' + esc(s) + '">×</button></span>';
    });
    if (st.cat || Object.keys(st.styles).length || Object.keys(st.feats).length || st.q) bar += '<button type="button" class="ptsLibClear" data-rm="all">' + esc(this.t('clear', 'Clear all')) + '</button>';
    this.$('bar').innerHTML = bar;
    if (!L.length) {
      this.$('grid').innerHTML = '<div class="ptsLibEmpty"><b>' + esc(this.t('none', 'No template matches')) + '</b>' + esc(this.t('noneHint', 'Try another word or clear the filters.')) + '</div>';
      return;
    }
    var cur = this.o.current;
    this.$('grid').innerHTML = L.map(function (x) {
      var isCur = self.o.mode === 'change' && cur && x.id === cur;
      var pills = (isCur ? '<span class="ptsLibCur">' + esc(self.t('current', 'Current')) + '</span>' : '') + (x.locked ? '<span class="ptsLibPro">PRO</span>' : '') + (x.update ? '<span class="ptsLibUpd">' + esc(self.t('updPro', 'Update PRO')) + '</span>' : '');
      var useTxt = x.locked ? 'Get PRO' : self.o.mode === 'change' ? self.t('apply', 'Apply') : self.t('use', 'Use');
      return (
        '<button type="button" class="ptsLibTile' + (isCur ? ' cur' : '') + '" data-s="' + esc(self.key(x)) + '" aria-label="' + esc(x.name) + '">' +
        '<div class="ptsLibPic">' + (x.img ? '<img loading="lazy" src="' + esc(x.img) + '" alt="">' : '<i class="fa fa-solid ' + (x.mine ? 'fa-paintbrush' : 'fa-table') + '" aria-hidden="true"></i>') + '</div>' +
        '<div class="ptsLibPills">' + pills + '</div>' +
        '<div class="ptsLibHov"><span>' + esc(self.t('preview', 'Preview')) + '</span>' + (x.update ? '' : '<span class="use">' + esc(useTxt) + '</span>') + '</div>' +
        '<div class="ptsLibMeta"><div class="ptsLibNm">' + esc(x.name) + '</div><div class="ptsLibSub">' + esc(x.mine ? self.t('mine', 'My templates') : self.lbl('cats', x.cat) + ' · ' + self.t(x.plans === 1 ? 'onePlan' : 'plans', x.plans === 1 ? '1 plan' : '%d plans').replace('%d', x.plans)) + '</div></div>' +
        '</button>'
      );
    }).join('');
  };
  // ---------------------------------------------------------------- preview
  // On a page: the bottom of what stays over the page while it scrolls (the admin bar, the sticky top bar of the plugin),
  // from the place they stick to, not where they are now (while the page gets shorter a sticky bar may be out of view)
  function pageTop() {
    var top = 0;
    ['#wpadminbar', '#supsystic-breadcrumbs'].forEach(function (sel) {
      var e = document.querySelector(sel);
      if (!e) return;
      var cs = root.getComputedStyle(e);
      if (cs.position !== 'fixed' && cs.position !== 'sticky') return;
      var at = parseFloat(cs.top);
      top = Math.max(top, (isNaN(at) ? 0 : at) + e.offsetHeight);
    });
    return top;
  }
  Library.prototype.openPv = function (key) {
    var x = this.find(key);
    if (!x) return;
    // on a page: where the list was, to come back to it with All templates
    if (this.o.inline && !this.st.open) this._listY = root.pageYOffset || 0;
    this.st.open = key;
    this.st.pal = x.pal && x.pal.length ? x.pal[0].id : '';
    this.$('pv').classList.add('open');
    this.el.classList.add('ptsLibPvOn');
    this._inlineFit();
    this._info(x);
    this._stage();
    // on a page (not over it): the preview starts right under the bars that stay over the page, and fits the window
    if (this.o.inline) {
      var gap = narrow() ? 8 : 12,
        y = (root.pageYOffset || 0) + this.el.getBoundingClientRect().top - pageTop() - gap;
      root.scrollTo(0, Math.max(0, y));
    }
  };
  // On a page, wider than a phone: the open preview is as tall as the window under the bars, the table scrolls inside
  Library.prototype._inlineFit = function () {
    if (!this.o.inline) return;
    var h = narrow() ? '' : Math.max(420, (root.innerHeight || 800) - pageTop() - 24) + 'px';
    this.el.style.setProperty('--pts-lib-fit', h || 'auto');
  };
  Library.prototype.closePv = function () {
    var wasOpen = !!this.st.open;
    this.st.open = null;
    this.$('pv').classList.remove('open');
    this.el.classList.remove('ptsLibPvOn');
    this.$('view').innerHTML = '';
    // All templates on a page: back to the place of the list the template was picked from
    if (this.o.inline && wasOpen && typeof this._listY === 'number') {
      root.scrollTo(0, this._listY);
      this._listY = null;
    }
  };
  Library.prototype.step = function (d) {
    var L = this.list(),
      i = L.findIndex(function (x) { return this.key(x) === this.st.open; }, this);
    if (i < 0) return;
    var n = L[i + d];
    if (n) this.openPv(this.key(n));
  };
  Library.prototype._info = function (x) {
    var self = this,
      modeNew = this.o.mode === 'new',
      t = this.t.bind(this);
    var kv = (x.styles || []).map(function (s) { return self.lbl('styles', s); }).concat((x.feats || []).map(function (s) { return self.lbl('feats', s); }));
    var cta;
    if (x.locked) {
      cta = '<div class="ptsLibLock">' + esc(t('lockNote', 'This is a PRO template. With Pricing Tables PRO you get every PRO template, and new ones with its updates.')) + '</div><button type="button" class="ptsLibGo get" data-l="getpro">Get PRO</button><small>' + esc(t('freeStay', 'Free templates stay free.')) + '</small>';
    } else if (x.update) {
      cta = '<div class="ptsLibLock">' + esc(t('updNote', 'This template comes with a newer Pricing Tables PRO: update PRO on the Plugins page.')) + '</div>';
    } else if (modeNew) {
      cta = (this.o.needName ? '<div class="ptsLibName"><label for="ptsLibNameIn">' + esc(t('tableName', 'Name of the table')) + '</label><input type="text" id="ptsLibNameIn" data-l="name" maxlength="128" value="' + esc(x.name) + '"></div>' : '') + '<button type="button" class="ptsLibGo" data-l="use">' + esc(t('useBtn', 'Use this template')) + '</button><div class="ptsLibMsg" data-l="msg" role="alert"></div>';
    } else {
      cta = '<button type="button" class="ptsLibGo" data-l="use">' + esc(t('applyBtn', 'Apply to my table')) + '</button><small>' + esc(t('applyNote', 'Your texts, prices and switch stay; the look changes. Undo brings the table back.')) + '</small><div class="ptsLibMsg" data-l="msg" role="alert"></div>';
    }
    var sim = this.items
      .filter(function (y) {
        return y !== x && !y.mine && y.img && (y.cat === x.cat || (y.styles || []).some(function (s) { return (x.styles || []).indexOf(s) >= 0; }));
      })
      .slice(0, 3);
    this.$('info').innerHTML =
      '<div><h2>' + esc(x.name) + (x.locked ? ' <span class="ptsLibPro">PRO</span>' : '') + '</h2><div class="ptsLibCat2">' + esc(x.mine ? t('mine', 'My templates') : this.lbl('cats', x.cat) + ' · ' + t(x.plans === 1 ? 'onePlan' : 'plans', x.plans === 1 ? '1 plan' : '%d plans').replace('%d', x.plans)) + '</div></div>' +
      (kv.length ? '<div class="ptsLibKv">' + kv.map(function (s) { return '<span>' + esc(s) + '</span>'; }).join('') + '</div>' : '') +
      (this._palOk(x) ? '<div class="ptsLibPal"><h4>' + esc(t('colours', 'Colours')) + '</h4><div class="ptsLibDots" data-l="dots">' + dotsHtml(x.pal, this.st.pal, t) + '</div></div>' : '') +
      '<div class="ptsLibCta">' + cta + '</div>' +
      (sim.length ? '<div class="ptsLibSim"><h4>' + esc(t('similar', 'Similar')) + '</h4><div class="ptsLibSimRow">' + sim.map(function (y) { return '<button type="button" data-s="' + esc(self.key(y)) + '" aria-label="' + esc(y.name) + '"><img src="' + esc(y.img) + '" alt=""></button>'; }).join('') + '</div></div>' : '');
    this.$('live').textContent = x.locked ? t('liveLocked', 'A picture: the live preview comes with PRO') : t('live', 'The live table: the switch and the phone layout work');
  };
  /** Colours to pick: a template with palettes that shows live (not a picture of a locked PRO one) */
  Library.prototype._palOk = function (x) {
    return !!(x && x.uid && x.pal && x.pal.length > 1 && !x.locked && !x.update && !x.mine);
  };
  /** The picked palette on the live table of the preview: its variables on the table element (the own one: none) */
  Library.prototype._paintPal = function () {
    var x = this.find(this.st.open),
      c = this._f;
    if (!this._palOk(x) || !x.palv || !c || !c.f.isConnected || !c.f.contentDocument) return;
    var el = c.f.contentDocument.querySelector('[id^="ptsBlock_"]');
    if (!el) return;
    var on = this.st.pal;
    x.palv.forEach(function (p) {
      Object.keys(p.vars).forEach(function (k) { el.style.removeProperty(k); });
    });
    x.palv.forEach(function (p, i) {
      if (i && p.id === on) Object.keys(p.vars).forEach(function (k) { el.style.setProperty(k, p.vars[k]); });
    });
  };
  Library.prototype._stage = function () {
    var x = this.find(this.st.open),
      v = this.$('view'),
      self = this;
    if (!x) return;
    v.className = 'ptsLibView' + (this._bezel() ? ' phone' : '');
    // a picture where there is nothing live to show: PRO without PRO, a template that needs a newer PRO, my templates
    if (x.locked || x.update || x.mine || !x.uid) {
      v.innerHTML = x.img ? '<img class="ptsLibStill" src="' + esc(x.img) + '" alt="">' : '<div class="ptsLibNote">' + esc(this.t('noPreview', 'No preview for this template.')) + '</div>';
      return;
    }
    var key = this.st.open;
    var show = function (r) {
      if (self.st.open !== key) return;
      self._frame(r);
    };
    if (this.cache[x.uid]) return show(this.cache[x.uid]);
    v.innerHTML = '<div class="ptsLibSpin"><i class="fa fa-solid fa-circle-notch fa-spin" aria-hidden="true"></i> ' + esc(this.t('loading', 'Loading the preview…')) + '</div>';
    var fd = new FormData();
    fd.append('mod', 'tables');
    fd.append('action', 'tplPreview');
    fd.append('reqType', 'ajax');
    fd.append('pl', 'pts');
    fd.append('pts_nonce', this.o.nonce);
    fd.append('tpl_uid', x.uid);
    fetch(this.o.ajaxUrl, { method: 'POST', body: fd, credentials: 'same-origin' })
      .then(function (r) { return r.json(); })
      .then(function (res) {
        if (!res || res.error || !res.data || !res.data.html) throw new Error('preview');
        self.cache[x.uid] = res.data;
        if (res.data.pal && res.data.pal.length) x.palv = res.data.pal;
        show(res.data);
      })
      .catch(function () {
        if (self.st.open !== key) return;
        v.innerHTML = x.img ? '<img class="ptsLibStill" src="' + esc(x.img) + '" alt="">' : '<div class="ptsLibNote">' + esc(self.t('noPreview', 'No preview for this template.')) + '</div>';
      });
  };
  // the template in an iframe of the chosen width, scaled to the place; its height follows the table
  Library.prototype._frame = function (r) {
    var self = this,
      v = this.$('view'),
      W = this.st.dev === 'p' && narrow() ? Math.max(300, v.clientWidth - 24) : DEV[this.st.dev] || DEV.d;
    v.innerHTML = '<div class="ptsLibFrameBox"><div class="ptsLibFrameWrap"><iframe class="ptsLibFrame" title="' + esc(this.t('previewOf', 'Preview')) + '" width="' + W + '" height="600"></iframe></div></div>';
    var f = v.querySelector('iframe');
    this._f = { f: f, W: W };
    f.srcdoc = '<!DOCTYPE html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>html,body{margin:0;padding:0;background:#fff;font:16px/1.5 Arial,Helvetica,sans-serif;color:#222}#ptsLibW{max-width:1240px;margin:0 auto;padding:24px 16px}</style></head><body><div id="ptsLibW"></div></body></html>';
    f.addEventListener('load', function () {
      var doc = f.contentDocument,
        P = root.ptsBuilderPreview;
      if (!doc || !P) return;
      P.loadAssets(doc, r.assets).then(function () {
        doc.getElementById('ptsLibW').innerHTML = r.html;
        P.initTable(doc, r.table);
        self._paintPal();
        var fit = function () { self._fit(); };
        [80, 400, 1200, 2500].forEach(function (ms) { setTimeout(fit, ms); });
        if (doc.fonts && doc.fonts.ready) doc.fonts.ready.then(fit);
        if (root.ResizeObserver) new root.ResizeObserver(fit).observe(doc.body);
      });
    });
    this._fit();
  };
  Library.prototype._bezel = function () {
    return this.st.dev === 'p' && !narrow();
  };
  Library.prototype._fit = function () {
    var c = this._f;
    if (!c || !c.f.isConnected) return;
    var v = this.$('view'),
      bz = this._bezel() ? 20 : 0,
      avail = Math.max(240, v.clientWidth - (narrow() ? 24 : 48)),
      s = Math.min(1, avail / (c.W + bz));
    // the height of the table itself (the scroll height of the page in the frame is never below the frame: it could only grow)
    var doc = c.f.contentDocument,
      inner = doc && doc.getElementById('ptsLibW'),
      h = inner ? Math.max(200, Math.ceil(inner.getBoundingClientRect().bottom + (doc.defaultView.pageYOffset || 0))) : 600;
    // desktop and tablet: the whole table in the height of the stage too (not below half its size); a phone scrolls
    if (this.st.dev !== 'p' && !narrow() && v.clientHeight > 0) {
      var availH = v.clientHeight - 48;
      if (availH > 120) s = Math.min(s, Math.max(0.5, availH / (h + bz)));
    }
    c.f.height = h;
    var wrap = c.f.parentNode,
      box = wrap.parentNode;
    wrap.style.width = c.W + bz + 'px';
    wrap.style.transform = s < 1 ? 'scale(' + s + ')' : '';
    box.style.width = Math.round((c.W + bz) * s) + 'px';
    box.style.height = Math.round((h + bz) * s) + 'px';
  };
  // ---------------------------------------------------------------- use
  Library.prototype._use = function () {
    var x = this.find(this.st.open),
      self = this;
    if (!x || x.locked || x.update || !this.o.onUse) return;
    var nameIn = this.$('name'),
      go = this.$('use'),
      msg = this.$('msg');
    var name = nameIn ? nameIn.value.trim() : '';
    if (nameIn && !name) {
      nameIn.focus();
      if (msg) msg.textContent = this.t('needName', 'Give the table a name.');
      return;
    }
    if (go) go.disabled = true;
    var pal = this._palOk(x) && this.st.pal !== x.pal[0].id ? this.st.pal : '';
    Promise.resolve(this.o.onUse(x, name, { palette: pal })).then(
      function (keepOpen) {
        if (go) go.disabled = false;
        if (!keepOpen) self.close();
      },
      function (err) {
        if (go) go.disabled = false;
        if (msg) msg.textContent = (err && err.message) || self.t('failed', 'That did not work. Try again.');
      }
    );
  };
  Library.prototype.open = function (key) {
    this.el.hidden = false;
    this.draw();
    if (key && this.find(key)) this.openPv(key);
    else this.closePv();
    if (!this.o.inline) {
      var q = this.$('q');
      setTimeout(function () { q.focus(); }, 30);
    }
  };
  Library.prototype.close = function () {
    if (this.o.inline) return;
    this.closePv();
    this.el.hidden = true;
    if (this.o.onClose) this.o.onClose();
  };
  Library.prototype.destroy = function () {
    document.removeEventListener('keydown', this._keys);
    root.removeEventListener('resize', this._resize);
    if (this.el.parentNode) this.el.parentNode.removeChild(this.el);
  };
  Library.prototype.setCurrent = function (id) {
    this.o.current = id;
    this.draw();
  };
  root.PtsLibrary = {
    create: function (o) {
      return new Library(o);
    },
    paletteCss: paletteCss,
    dotsHtml: dotsHtml,
  };
})(window);
