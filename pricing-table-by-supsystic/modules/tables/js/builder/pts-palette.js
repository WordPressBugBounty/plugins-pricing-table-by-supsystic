/**
 * Pricing Tables builder — the Objects tab: tiles of the objects a cell can hold, and of the plan.
 * - click: the selected object (or the object of the selected cell) becomes that kind — the old editor's
 *   "cell type" menu (replaceElement): the markup comes from what this object was before as that kind (this
 *   session), else for a button from a button of the table, else from the table's own snippet params
 *   (txt_item_html, img_item_html, icon_item_html) when they are whole, else from the plugin's default;
 * - drag a tile into a cell: the same for the object of that cell (an empty cell gets the object);
 * - Plan: a copy of the selected plan (or the last) after it; Badge: the badge of the selected plan on.
 *   PtsPalette.create({ canvas, i18n, data, el, toast, onBadge(col) }) → { render() }
 */
(function (root) {
  'use strict';
  var E = root.PtsEngine;
  function esc(s) {
    return String(s === null || s === undefined ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  var TILES = [
    { k: 'txt', i: 'fa-font', g: 'obj' },
    { k: 'img', i: 'fa-picture-o', g: 'obj' },
    { k: 'video', i: 'fa-youtube-play', g: 'obj' },
    { k: 'icon', i: 'fa-star-o', g: 'obj' },
    { k: 'btn', i: 'fa-hand-pointer-o', g: 'obj' },
    { k: 'price', i: 'fa-usd', g: 'obj' },
    { k: 'pay', i: 'fa-shopping-cart', g: 'obj' },
    { k: 'stars', i: 'fa-star-half-o', g: 'obj' },
    { k: 'countdown', i: 'fa-clock-o', g: 'obj', pro: true },
    { k: 'bar', i: 'fa-tasks', g: 'obj', pro: true },
    { k: 'circle', i: 'fa-circle-o-notch', g: 'obj', pro: true },
    { k: 'woo', i: 'fa-shopping-bag', g: 'obj', pro: true },
    { k: 'plan', i: 'fa-columns', g: 'plan' },
    { k: 'badge', i: 'fa-certificate', g: 'plan' },
  ];
  var PARAM = { txt: 'txt_item_html', img: 'img_item_html', video: 'img_item_html', icon: 'icon_item_html' };

  function Palette(o) {
    this.o = o;
    this.canvas = o.canvas;
    this.T = o.i18n || {};
    this.el = o.el;
    this._bind();
  }
  Palette.prototype.t = function (k, f) {
    return (this.T.palette && this.T.palette[k]) || f;
  };
  Palette.prototype.name = function (k) {
    if (k === 'plan') return this.t('plan', 'Plan');
    if (k === 'badge') return this.t('badge', 'Badge');
    return this.canvas.kindName(k);
  };
  /** The built-in markup of a kind, as the old editor's templates have it */
  Palette.prototype.defaultHtml = function (k) {
    var img = (this.o.data && this.o.data.exampleImg) || '';
    if (k === 'txt') return '<div class="ptsEl" data-el="table_cell_txt" data-type="txt"><p><span style="font-size: 12pt;">' + esc(this.t('yourText', 'Your Text')) + '</span></p></div>';
    if (k === 'img' || k === 'video') return '<div class="ptsEl ptsElImg ptsElWithArea" data-el="table_cell_img" data-type="img"><div class="ptsElArea"><img src="' + esc(img) + '" alt="" style="max-width: 100%; height: auto;"></div></div>';
    if (k === 'icon') return '<div data-icon="fa-check" data-type="icon" data-el="table_cell_icon" class="ptsIcon ptsEl ptsElInput"><i class="fa fa-solid fa-2x ptsInputShell fa-check"></i></div>';
    if (k === 'btn') return '<div class="ptsActBtn ptsEl ptsElInput" data-el="btn"><a target="_blank" href="#" class="ptsEditArea ptsInputShell">' + esc(this.t('buttonText', 'Sign up')) + '</a></div>';
    // the price object: a text element the old front end shows as text (stage 6 item 4)
    if (k === 'price' && root.PtsInspector && root.PtsInspector.priceHtml)
      return '<div class="ptsEl" data-el="table_cell_txt" data-type="txt" data-obj="price">' + root.PtsInspector.priceHtml({ amount: '19', currency: '$', curPos: 'before', period: this.t('pricePeriod', ' / month') }) + '</div>';
    // the countdown (B10, PRO): a text element; a week from now, to the minute
    if (k === 'countdown' && root.PtsInspector && root.PtsInspector.countdownHtml) {
      var d = new Date(Date.now() + 7 * 864e5),
        p2 = function (n) {
          return (n < 10 ? '0' : '') + n;
        };
      var end = d.getFullYear() + '-' + p2(d.getMonth() + 1) + '-' + p2(d.getDate()) + 'T23:59';
      return '<div class="ptsEl" data-el="table_cell_txt" data-type="txt" data-obj="countdown">' + root.PtsInspector.countdownHtml({ end: end, prefix: this.t('cdPrefix', 'Ends in'), done: this.t('cdDone', 'The offer has ended'), until: this.t('cdUntil', 'Until'), look: 'tiles', labels: [this.t('cdDays', 'Days'), this.t('cdHours', 'Hours'), this.t('cdMinutes', 'Mins'), this.t('cdSeconds', 'Secs')] }) + '</div>';
    }
    // a shop product's name / price / picture (B4, PRO): a text element; the product is chosen in its panel
    if (k === 'woo' && root.PtsInspector && root.PtsInspector.wooHtml)
      return '<div class="ptsEl" data-el="table_cell_txt" data-type="txt" data-obj="woo">' + root.PtsInspector.wooHtml({ box: true, product: '', show: ['image', 'name', 'price'], name: this.t('wooPick', 'Choose a product'), price: '' }) + '</div>';
    // progress bar and circle (B7, PRO): text elements with plain markup (no script needed on the site)
    if ((k === 'bar' || k === 'circle') && root.PtsInspector && root.PtsInspector.meterHtml)
      return '<div class="ptsEl" data-el="table_cell_txt" data-type="txt" data-obj="' + k + '">' + root.PtsInspector.meterHtml(k, { value: 72, label: this.t('barLabel', 'Storage') }) + '</div>';
    // the star rating (A5): a text element too
    if (k === 'stars' && root.PtsInspector && root.PtsInspector.starsHtml)
      return '<div class="ptsEl" data-el="table_cell_txt" data-type="txt" data-obj="stars">' + root.PtsInspector.starsHtml({ rating: 4.5, of: 5 }) + '</div>';
    return '';
  };
  /** A snippet param of the table, only when it is whole (some were broken by an old save: class="&quot;ptsEl&quot;") */
  Palette.prototype.paramHtml = function (k) {
    var key = PARAM[k];
    if (!key) return '';
    var v = this.canvas.param(key);
    if (!v || typeof v !== 'string') return '';
    var els = E.parseFragment(v).filter(function (c) {
      return c.nodeType === 1;
    });
    if (els.length !== 1) return '';
    var c = els[0],
      bad = false;
    c.walk(function (x) {
      x.attrs.forEach(function (a) {
        if (/&quot;|"/.test(a[1]) && a[0] !== 'style') bad = true;
      });
    });
    if (bad || !c.hasClass('ptsEl')) return '';
    var kind = E.kindOf(c);
    if (k === 'video' ? kind !== 'img' : kind !== k) return '';
    return c.toHTML({});
  };
  // What a button looks like, written into its own style when the copy leaves the button area: the templates style
  // buttons only there (".ptsColFooter .ptsActBtn a"), so a copy in a row or the header had no look at all.
  var LOOK = ['font-size', 'font-weight', 'font-family', 'font-style', 'letter-spacing', 'text-transform', 'line-height', 'color', 'background-color'];
  Palette.prototype.frozenLook = function (src) {
    var cv = this.canvas,
      el = cv.elOf && cv.elOf.get(src.cid),
      win = cv.win;
    if (!el || !win || !el.isConnected) return '';
    var a = el.tagName === 'A' ? el : el.querySelector('a');
    if (!a) return '';
    var cs = win.getComputedStyle(a),
      v = function (p) {
        return cs.getPropertyValue(p);
      };
    var out = ['display: inline-block', 'text-decoration: none', 'padding: ' + [v('padding-top'), v('padding-right'), v('padding-bottom'), v('padding-left')].join(' ')];
    LOOK.forEach(function (p) {
      var x = v(p);
      if (x && !(x === 'normal' || x === 'none')) out.push(p + ': ' + x);
    });
    if (v('background-image') && v('background-image') !== 'none') out.push('background-image: ' + v('background-image'));
    ['top', 'right', 'bottom', 'left'].forEach(function (side) {
      var st = v('border-' + side + '-style');
      if (st && st !== 'none' && parseFloat(v('border-' + side + '-width')) > 0) out.push('border-' + side + ': ' + v('border-' + side + '-width') + ' ' + st + ' ' + v('border-' + side + '-color'));
    });
    var r = [v('border-top-left-radius'), v('border-top-right-radius'), v('border-bottom-right-radius'), v('border-bottom-left-radius')];
    if (r.some(function (x) { return parseFloat(x) > 0; })) out.push('border-radius: ' + r.join(' '));
    if (v('box-shadow') && v('box-shadow') !== 'none') out.push('box-shadow: ' + v('box-shadow'));
    // single quotes: the save keeps them, a quote written as &quot; would not survive it (font names)
    return out.join('; ').replace(/"/g, "'");
  };
  /** The markup of a new object of kind k (in place of obj, or into the cell `dest`) */
  Palette.prototype.htmlFor = function (k, obj, dest) {
    var prev = obj && obj.__ptsPrev && obj.__ptsPrev[k];
    if (prev) return prev;
    if (k === 'btn' || k === 'pay') {
      var at = obj || dest,
        inFooter = function (c) {
          return !!(c && c.closest(function (p) { return p.type === 'part' && p.props.part === 'footer'; }));
        };
      var planOf = function (c) {
        return c ? c.closest(function (p) { return p.type === 'column'; }) : null;
      };
      var col = planOf(at);
      // a button of the same plan first (its colours), one of the button area before others
      var btns = this.canvas.model.root.findAll(function (c) {
        return c.type === 'element' && c.props.kind === 'btn' && c !== obj;
      });
      var rank = function (c) {
        return (planOf(c) === col ? 0 : 2) + (inFooter(c) ? 0 : 1);
      };
      var b = btns.sort(function (x, y) {
        return rank(x) - rank(y);
      })[0];
      var bh = b ? b.toHTML({}) : this.defaultHtml('btn');
      if (b && at && inFooter(b) && !inFooter(at)) {
        var look = this.frozenLook(b);
        var bc = look
          ? E.parseFragment(bh).filter(function (x) {
              return x.nodeType === 1;
            })[0]
          : null;
        var ba = bc && (bc.tag === 'a' ? bc : bc.find(function (x) { return x.tag === 'a'; }));
        if (ba) {
          ba.set('style', look);
          bh = bc.toHTML({});
        }
      }
      if (k === 'btn') return bh;
      // a payment button: a button of the table that adds a WooCommerce product (or a plain one, to choose a system)
      var pc = E.parseFragment(bh).filter(function (x) {
        return x.nodeType === 1;
      })[0];
      if (!pc) return '';
      pc.remove('data-pay-fallback');
      if (this.o.data && this.o.data.woo && this.o.data.woo.active) pc.set('data-pay', 'woo');
      else pc.remove('data-pay');
      var la = pc.tag === 'a' ? pc : pc.find(function (x) { return x.tag === 'a'; });
      if (la) {
        la.remove('target');
        la.set('href', '#');
        var tn = [];
        la.walk(function (x) {
          x.children.forEach(function (ch) {
            if (ch.nodeType === 3 && ch.text.trim()) tn.push(ch);
          });
        });
        tn.forEach(function (x, i) {
          if (i === 0) x.text = this.t('buyNow', 'Buy now');
          else x.parent.detach(x);
        }, this);
      }
      return pc.toHTML({});
    }
    var h = this.paramHtml(k) || this.defaultHtml(k);
    if (k === 'video' && h) {
      var c = E.parseFragment(h).filter(function (x) {
        return x.nodeType === 1;
      })[0];
      c.set('data-type', 'video');
      h = c.toHTML({});
    }
    return h;
  };
  Palette.prototype.apply = function (k, s) {
    var cv = this.canvas;
    var col = s ? s.comp.closest(function (c) { return c.type === 'column'; }) : null;
    if (k === 'plan') return cv.addPlan(col && col.props.kind === 'plan' ? col : null, this.t('addPlan', 'Add plan'));
    if (k === 'badge') {
      if (!col || col.props.kind !== 'plan') return this.o.toast(this.t('selectPlan', 'Select a plan first, or drag the tile onto a plan.'));
      if (!cv.sel || cv.sel.comp !== col) cv.select({ type: 'col', comp: col });
      return this.o.onBadge && this.o.onBadge(col);
    }
    // a click on a tile: a selected object changes to it; a selected cell (or header, price, button area) gets it at
    // its end; nothing selected (or a plan, the switch): the last cell worked in, else a hint. A drop: at its place.
    if (s && s.type === 'obj' && !s.at) {
      var obj = s.comp;
      if (obj.props.kind === k) return;
      return this.replace(obj, k, this.t('changeTo', 'Change to') + ' ' + this.name(k));
    }
    var holder = s && s.type === 'part' ? s.comp : null;
    if (!holder && this._lastHolder && cv.attached(this._lastHolder)) holder = this._lastHolder;
    if (!holder) return this.o.toast(this.t('selectCell', 'Select a cell or drag the tile into a cell.'));
    var add = E.parseFragment(this.htmlFor(k, null, holder)).filter(function (c) {
      return c.nodeType === 1;
    })[0];
    if (!add) return;
    var at = s && s.at ? s.at : null;
    if (cv.insertObject(holder, add, this.t('add', 'Add') + ' ' + this.name(k), at ? at.ref : null, at ? at.after : false)) cv.select({ type: 'obj', comp: add });
  };
  /**
   * Change an object to another kind: the new object as it is made from scratch (its own size, shape and markup:
   * nothing of the old one's width, height, inline sizes or display); only the place in the cell (alignment) and
   * the spacing the user gave it go along. The old object is remembered, so changing back brings it back exactly.
   */
  Palette.prototype.replace = function (obj, k, label) {
    var cv = this.canvas;
    var html = this.htmlFor(k, obj, null);
    var fresh = E.parseFragment(html).filter(function (c) {
      return c.nodeType === 1;
    })[0];
    if (!fresh) return;
    var prev = {};
    Object.keys(obj.__ptsPrev || {}).forEach(function (x) {
      prev[x] = obj.__ptsPrev[x];
    });
    prev[obj.props.kind] = obj.toHTML({});
    var back = obj.__ptsPrev && obj.__ptsPrev[k];
    // what the user set on the object: its alignment in the cell and its spacing (Spacing section: data-sp-id /
    // data-sp, whose rules are in the table css) — not when the new one is the remembered one
    var keep = back ? [] : keptStyle(obj.get('style'));
    var keepAttrs = back ? [] : ['data-sp-id', 'data-sp'].filter(function (n) { return obj.has(n); }).map(function (n) { return [n, obj.get(n)]; });
    var done = cv.objectChange(obj, label, function (o) {
      o.tag = fresh.tag;
      o.attrs = fresh.attrs.map(function (a) {
        return [a[0], a[1]];
      });
      if (keep.length) o.set('style', mergeStyle(o.get('style'), keep));
      keepAttrs.forEach(function (x) {
        o.set(x[0], x[1]);
      });
      o.children.slice().forEach(function (ch) {
        o.detach(ch);
      });
      fresh.children.slice().forEach(function (ch) {
        o.append(ch);
      });
      o.props = { kind: E.kindOf(o), el: o.get('data-el') || '' };
      o.__ptsPrev = prev;
    });
    if (done) cv.select({ type: 'obj', comp: obj });
  };
  // The part of an object's own style that is the user's place in the cell (the toolbar's align), not its size or layout
  var KEEP = /^text-align$/;
  function keptStyle(style) {
    return String(style || '')
      .split(';')
      .map(function (d) {
        var i = d.indexOf(':');
        return i < 0 ? null : [d.slice(0, i).trim().toLowerCase(), d.slice(i + 1).trim()];
      })
      .filter(function (d) {
        return d && d[1] !== '' && KEEP.test(d[0]);
      });
  }
  function mergeStyle(style, add) {
    var list = String(style || '')
      .split(';')
      .map(function (d) {
        return d.trim();
      })
      .filter(function (d) {
        if (!d) return false;
        var n = d.split(':')[0].trim().toLowerCase();
        return !add.some(function (a) {
          return a[0] === n;
        });
      });
    add.forEach(function (a) {
      list.push(a[0] + ': ' + a[1]);
    });
    return list.join('; ') + (list.length ? ';' : '');
  }
  Palette.prototype.render = function () {
    var cv = this.canvas,
      self = this,
      q = this._q || '';
    if (cv.sel && (cv.sel.type === 'part' || cv.sel.type === 'obj')) {
      var lh = cv.sel.type === 'part' ? cv.sel.comp : cv.sel.comp.closest(function (c) { return c.type === 'cell' || (c.type === 'part' && c.props.part !== 'rows'); });
      if (lh) this._lastHolder = lh;
    }
    // the tile of the selected object is marked (a selected cell only gets new objects)
    var curKind = cv.sel && cv.sel.type === 'obj' ? cv.sel.comp.props.kind : null;
    var groups = [
      ['obj', this.t('objects', 'Objects')],
      ['plan', this.t('planGroup', 'Plan')],
    ];
    var hint = cv.sel && cv.sel.type === 'obj'
      ? this.t('hintObj2', 'Click a tile to change the selected object to it. Drag a tile into any cell to add it there.')
      : cv.sel && cv.sel.type === 'part'
        ? this.t('hintCell', 'Click a tile to add it at the end of the selected cell, or drag it to the place you want.')
        : this.t('hint2', 'Drag a tile into a cell, or select a cell and click a tile to add it. Select an object to change it to another one.');
    var html =
      '<div class="search"><i class="fa fa-search"></i><input id="ptsObjSearch" placeholder="' + esc(this.t('search', 'Search objects')) + '" autocomplete="off" value="' + esc(q) + '"></div>' +
      '<p class="hint">' + esc(hint) + '</p>' +
      groups
        .map(function (g) {
          var tiles = TILES.filter(function (x) {
            return x.g === g[0] && (!q || self.name(x.k).toLowerCase().indexOf(q.toLowerCase()) >= 0);
          });
          if (!tiles.length) return '';
          return (
            '<div class="ogroup"><h4>' + esc(g[1]) + '</h4><div class="otiles">' +
            tiles
              .map(function (x) {
                // PRO objects without PRO: marked, not added
                var off = x.pro && !(self.o.data && self.o.data.isPro);
                return '<button type="button" class="otile' + (x.k === curKind ? ' cur' : '') + (off ? ' off' : '') + '" data-tile="' + x.k + '"' + (off ? ' data-off="1"' : '') + ' title="' + esc(self.name(x.k) + (off ? ' (PRO)' : '')) + '"><i class="fa ' + x.i + '"></i><span>' + esc(self.name(x.k)) + '</span>' + (off ? '<span class="tag-pro">PRO</span>' : '') + '</button>';
              })
              .join('') +
            '</div></div>'
          );
        })
        .join('');
    var focus = document.activeElement && document.activeElement.id === 'ptsObjSearch';
    this.el.innerHTML = html;
    if (focus) {
      var inp = this.el.querySelector('#ptsObjSearch');
      inp.focus();
      inp.setSelectionRange(inp.value.length, inp.value.length);
    }
  };
  // ---------------------------------------------------------------- click and drag
  Palette.prototype._bind = function () {
    var self = this;
    this.el.addEventListener('input', function (e) {
      if (e.target.id !== 'ptsObjSearch') return;
      self._q = e.target.value;
      self.render();
    });
    this.el.addEventListener('pointerdown', function (e) {
      var tile = e.target.closest('.otile');
      if (tile && tile.getAttribute('data-off') === '1') return;
      if (!tile || e.button !== 0) return;
      e.preventDefault();
      var k = tile.getAttribute('data-tile'),
        x0 = e.clientX,
        y0 = e.clientY,
        started = false,
        frame = self.canvas.o.iframe;
      // from the press on, the canvas page must not take the pointer (a fast move lands on it at once)
      frame.style.pointerEvents = 'none';
      var move = function (ev) {
        if (!started && Math.abs(ev.clientX - x0) + Math.abs(ev.clientY - y0) > 6) {
          started = true;
          self._dragStart(k);
        }
        if (started) self._dragMove(ev);
      };
      var up = function (ev) {
        document.removeEventListener('pointermove', move);
        document.removeEventListener('pointerup', up);
        document.removeEventListener('keydown', esc_);
        frame.style.pointerEvents = '';
        if (started) self._dragEnd(ev, k);
        else self.apply(k, self.canvas.sel);
      };
      var esc_ = function (ev) {
        if (ev.key === 'Escape') {
          started = false;
          self._dragStop();
          frame.style.pointerEvents = '';
          document.removeEventListener('pointermove', move);
          document.removeEventListener('pointerup', up);
          document.removeEventListener('keydown', esc_);
        }
      };
      document.addEventListener('pointermove', move);
      document.addEventListener('pointerup', up);
      document.addEventListener('keydown', esc_);
    });
  };
  Palette.prototype._dragStart = function (k) {
    var cv = this.canvas;
    this._dragKind = k;
    // the canvas page would take the pointer: while dragging, the builder page gets every move
    cv.o.iframe.style.pointerEvents = 'none';
    var g = document.createElement('div');
    g.className = 'ghost';
    g.innerHTML = '<i class="fa ' + TILES.filter(function (x) { return x.k === k; })[0].i + '"></i>' + esc(this.name(k));
    document.body.appendChild(g);
    this._ghost = g;
    this._drop = null;
  };
  Palette.prototype._dropAt = function (ev, k) {
    var cv = this.canvas,
      f = cv.o.iframe.getBoundingClientRect();
    if (ev.clientX < f.left || ev.clientX > f.right || ev.clientY < f.top || ev.clientY > f.bottom) return null;
    var n = cv.doc.elementFromPoint(ev.clientX - f.left, ev.clientY - f.top);
    var c = n ? cv.compAt(n) : null;
    var s = c ? cv.selectionFor(c) : null;
    if (!s) return null;
    if (k === 'plan' || k === 'badge') {
      var col = s.comp.closest(function (x) { return x.type === 'column'; });
      return col && col.props.kind === 'plan' ? { type: 'col', comp: col } : null;
    }
    var part = s.type === 'part' ? s.comp : s.type === 'obj' ? s.comp.closest(function (x) { return x.type === 'cell' || (x.type === 'part' && x.props.part !== 'rows'); }) : null;
    if (!part) return null;
    return { type: 'part', comp: part, at: this._placeIn(part, ev.clientX - f.left, ev.clientY - f.top) };
  };
  /** Where a drop goes among the objects of a cell: before or after the object under the pointer, else the end */
  Palette.prototype._placeIn = function (part, x, y) {
    var cv = this.canvas,
      units = [];
    part.findAll(function (c) { return c.type === 'element' && c.props && c.props.kind; }).forEach(function (o) {
      var sl = cv.objectSlot(o);
      if (sl && sl.holder === part && units.indexOf(sl.unit) < 0) units.push(sl.unit);
    });
    for (var i = 0; i < units.length; i++) {
      var el = cv.elOf.get(units[i].cid);
      if (!el) continue;
      var r = el.getBoundingClientRect();
      if (y < r.top) return { ref: units[i], after: false };
      if (y <= r.bottom) {
        var wide = r.width > (cv.doc.documentElement.clientWidth || 1000) * 0.6;
        return { ref: units[i], after: wide ? y > r.top + r.height / 2 : x > r.left + r.width / 2 };
      }
    }
    return units.length ? { ref: units[units.length - 1], after: true } : null;
  };
  Palette.prototype._dragMove = function (ev) {
    if (this._ghost) {
      this._ghost.style.left = ev.clientX + 'px';
      this._ghost.style.top = ev.clientY + 'px';
    }
    var cv = this.canvas;
    var d = this._dropAt(ev, this._dragKind);
    if (!cv._same(d, cv.hover)) {
      cv.hover = d;
      cv.renderSpots();
    }
    this._drop = d;
  };
  Palette.prototype._dragStop = function () {
    var cv = this.canvas;
    cv.o.iframe.style.pointerEvents = '';
    if (this._ghost && this._ghost.parentNode) this._ghost.parentNode.removeChild(this._ghost);
    this._ghost = null;
    cv.hover = null;
    cv.renderSpots();
  };
  Palette.prototype._dragEnd = function (ev, k) {
    var d = this._dropAt(ev, k);
    this._dragStop();
    if (d) this.apply(k, d);
  };

  root.PtsPalette = {
    create: function (o) {
      return new Palette(o);
    },
  };
})(window);
