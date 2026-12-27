/**
 * Pricing Tables builder — canvas.
 *
 * - An iframe with the plugin's own front-end files: frontend.pts.base.js lays the table out (widths, responsive
 *   layout, row heights) exactly as on the site. The DOM inside .ptsBlockContent is the view of the engine model
 *   (PtsEngine): built from it, and every change goes model first, then the view of that one component only.
 * - Selection, hover and the text toolbar live in an overlay above the iframe ("spots", pointer-events: none),
 *   so selecting never moves the table.
 * - Rows are aligned again on every change: a ResizeObserver on the content of every part, then the front end's
 *   own _refreshCellsHeight (one synchronous pass, no flicker), and once more when web fonts arrive.
 *
 * window.PtsCanvas.create(opts) → canvas
 *   opts: { iframe, stage, scroll, spots, data, history, i18n, onSelect(sel), onChange(), onReady() }
 */
(function (root) {
  'use strict';
  var E = root.PtsEngine;

  function $(s, r) {
    return (r || document).querySelector(s);
  }
  function $$(s, r) {
    return Array.prototype.slice.call((r || document).querySelectorAll(s));
  }

  var EDITABLE = { txt: 1, btn: 1, pay: 1, texticon: 1, list: 1, price: 1 };
  var LINK_OK = /^(https?:\/\/|\/|#|mailto:|tel:)/i;

  function Canvas(opts) {
    this.o = opts;
    this.i18n = opts.i18n || {};
    this.history = opts.history;
    this.data = opts.data;
    this.sel = null;
    this.hover = null;
    this.editing = null; // { comp: element component, target: component edited (the object or its <a>), el, before }
    this.elOf = new Map(); // cid → element
    this.compOf = new WeakMap(); // element → component
    this.device = 'desktop';
    this.pinned = false;
    this._raf = 0;
  }

  // ---------------------------------------------------------------- start
  Canvas.prototype.start = function () {
    var d = this.data;
    var host = document.implementation.createHTMLDocument('').createElement('div');
    host.innerHTML = d.renderEdit;
    var bc = host.querySelector('.ptsBlockContent');
    var contentHtml = bc ? bc.innerHTML : '';
    this.model = E.parse(contentHtml, { source: d.table.html, params: d.table.params, css: d.table.css, viewId: d.table.view_id });
    this._initParams();
    this.state = this.shownKey();
    var def = this.defaultKey();
    if (def && this.state && this.state !== def) {
      this._applyState(this.model.root, this.state, def);
      this.state = def;
    }
    this.savedHtml = this.serialize();
    this.savedView = E.serialize(this.model, { twig: false, restoreViewId: false });
    return this._load(d.renderEdit);
  };

  /** A fresh document in the iframe with the front-end files, then the table (start, and after a table setting). */
  Canvas.prototype._load = function (frameHtml) {
    var self = this,
      d = this.data;
    return new Promise(function (resolve, reject) {
      var f = self.o.iframe;
      f.addEventListener(
        'load',
        function () {
          self.doc = f.contentDocument;
          self.win = f.contentWindow;
          self._ro = null;
          root.ptsBuilderPreview
            .loadAssets(self.doc, d.canvasAssets)
            .then(function () {
              self._mount(frameHtml);
              resolve(self);
            })
            .catch(reject);
        },
        { once: true },
      );
      f.srcdoc = '<!DOCTYPE html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head><body class="pts-canvas"><div class="ptsTableFrontedShell" id="ptsCanvasRoot"></div></body></html>';
    });
  };

  Canvas.prototype._mount = function (renderEdit) {
    var self = this,
      doc = this.doc;
    var rootEl = doc.getElementById('ptsCanvasRoot');
    rootEl.innerHTML = renderEdit;
    this.blockEl = rootEl.querySelector('.ptsBlock');
    this.blockEl.classList.add('ptsCanvasEdit');
    this.contentEl = this.blockEl.querySelector('.ptsBlockContent');
    this._renderAll();
    root.ptsBuilderPreview.initTable(doc, this._canvasTable());
    var fab = this.win.g_ptsBlockFabric;
    this.block = fab && fab.getByViewId ? fab.getByViewId(this.data.table.view_id) : null;
    this._bind();
    this._observe();
    new this.win.ResizeObserver(function () {
      self._fit();
    }).observe(doc.documentElement);
    if (doc.fonts) {
      doc.fonts.ready.then(function () {
        self.relayout();
      });
    }
    this.relayout();
  };

  // The whole content from the model (start, or after "Edit HTML")
  Canvas.prototype._renderAll = function () {
    var self = this;
    this.elOf = new Map();
    this.compOf = new WeakMap();
    var map = {
      set: function (el, c) {
        self.elOf.set(c.cid, el);
        self.compOf.set(el, c);
      },
    };
    var frag = E.render(this.model, this.doc, map);
    while (this.contentEl.firstChild) this.contentEl.removeChild(this.contentEl.firstChild);
    // The description column inside its Twig condition is left out when the option is off, as on the site: the
    // table CSS may count on it (template 43 Carmen: ".ptsBlockMobile .ptsCol:first-child"). It stays in the model.
    // Saved tables without the condition keep it in the DOM, hidden by the table CSS, as on the site.
    var desc = this.model.descColumn();
    var descEl = desc && desc.props.twigIf ? this.elOf.get(desc.cid) : null;
    if (descEl && !this.descShown() && descEl.parentNode) descEl.parentNode.removeChild(descEl);
    this.contentEl.appendChild(frag);
  };

  /** Twig of the site: table.params.enb_desc_col.val == 1 */
  Canvas.prototype.descShown = function () {
    var v = this.param('enb_desc_col');
    return v !== undefined && v !== null && v !== '' && Number(v) === 1;
  };

  // ---------------------------------------------------------------- table settings (params) and the table css
  // params[key] = { val } as stored (keys and format of the old editor). The table css is Twig: the canvas gets it
  // rendered by the server with the same Twig as the site (tables.builderCss), then loads the table again in a fresh
  // document, as a page load does: the front end reads most settings once, at start.
  Canvas.prototype._initParams = function () {
    this.params = JSON.parse(JSON.stringify(this.data.table.params || {}));
    if (Array.isArray(this.params)) this.params = {};
    this.css = typeof this.data.table.css === 'string' ? this.data.table.css : '';
    this.savedParams = JSON.stringify(this.params);
    this.savedCss = this.css;
    this.renderedCss = null; // null = the css of the first render (renderEdit)
    this._cssCache = {};
  };
  Canvas.prototype.param = function (key) {
    var p = this.params[key];
    return p && typeof p === 'object' ? p.val : undefined;
  };
  Canvas.prototype.paramsDirty = function () {
    return JSON.stringify(this.params) !== this.savedParams;
  };
  Canvas.prototype.cssDirty = function () {
    return this.css !== this.savedCss;
  };
  Canvas.prototype.markParamsSaved = function () {
    this.savedParams = JSON.stringify(this.params);
    this.savedCss = this.css;
  };
  /** The table data for the front end of the canvas: no tooltips and no hover animation while editing. */
  Canvas.prototype._canvasTable = function () {
    var t = {};
    var src = this.data.canvasTable || {};
    Object.keys(src).forEach(function (k) {
      t[k] = src[k];
    });
    var p = JSON.parse(JSON.stringify(this.params));
    var over = this.data.canvasParams || {};
    Object.keys(over).forEach(function (k) {
      p[k] = { val: over[k] };
    });
    t.params = p;
    t.css = this.css;
    return t;
  };
  /**
   * One step of the history over the table settings, the table css and attributes of the model:
   *   o.params = { key: value (string) | null (remove) } → params[key].val
   *   o.attrs  = [{ comp, name, value | null }]: what the old editor changed in the table HTML with a setting (classes
   *              ptsHide / ptsShow of the parts, padding of the plans, data-color of a plan), so the saved HTML stays
   *              what the old editor saved
   *   o.css    = the whole table css (Twig source)
   * mergeKey: a slider or a typed value merges into one step. Returns false when nothing changes.
   */
  Canvas.prototype.change = function (o, label, mergeKey) {
    var self = this,
      before = { params: {}, attrs: [], css: this.css },
      after = { params: {}, attrs: [], css: typeof o.css === 'string' ? o.css : this.css },
      same = after.css === before.css;
    Object.keys(o.params || {}).forEach(function (k) {
      before.params[k] = self.param(k);
      after.params[k] = o.params[k] === null ? undefined : String(o.params[k]);
      if (before.params[k] !== after.params[k]) same = false;
    });
    (o.attrs || []).forEach(function (a) {
      var b = a.comp.get(a.name);
      var v = a.value === null || a.value === undefined ? null : String(a.value);
      var path = self.pathOf(a.comp);
      before.attrs.push({ comp: a.comp, path: path, name: a.name, value: b });
      after.attrs.push({ comp: a.comp, path: path, name: a.name, value: v });
      if (b !== v) same = false;
    });
    if (same) return false;
    var apply = function (st) {
      Object.keys(st.params).forEach(function (k) {
        if (st.params[k] === undefined) delete self.params[k];
        else {
          var cur = self.params[k] && typeof self.params[k] === 'object' ? self.params[k] : {};
          var n = {};
          Object.keys(cur).forEach(function (x) {
            n[x] = cur[x];
          });
          n.val = st.params[k];
          self.params[k] = n;
        }
      });
      st.attrs.forEach(function (a) {
        var c = self.live(a.comp, a.path);
        if (a.value === null) c.remove(a.name);
        else c.set(a.name, a.value);
      });
      self.css = st.css;
      self.scheduleReload();
      if (self.o.onChange) self.o.onChange();
    };
    apply(after);
    this.history.push({
      label: label,
      mergeKey: mergeKey ? 'set:' + mergeKey : null,
      before: before,
      after: after,
      undo: function () {
        apply(this.before);
      },
      redo: function () {
        apply(this.after);
      },
      merge: function (next) {
        var me = this;
        Object.keys(next.after.params).forEach(function (k) {
          if (!(k in me.before.params)) me.before.params[k] = next.before.params[k];
          me.after.params[k] = next.after.params[k];
        });
        next.after.attrs.forEach(function (a, i) {
          var at = -1;
          me.after.attrs.forEach(function (x, j) {
            if ((x.comp === a.comp || (x.path && a.path && x.path.join() === a.path.join())) && x.name === a.name) at = j;
          });
          if (at >= 0) me.after.attrs[at] = a;
          else {
            me.after.attrs.push(a);
            me.before.attrs.push(next.before.attrs[i]);
          }
        });
        me.after.css = next.after.css;
      },
    });
    return true;
  };
  /** Table settings (+ the HTML changes that go with them) as one step: see change() */
  Canvas.prototype.setParams = function (changes, label, mergeKey, attrs) {
    return this.change({ params: changes, attrs: attrs || [] }, label, mergeKey);
  };
  /** Replace the table css (Twig source, as stored) as one step: Edit CSS */
  Canvas.prototype.setCss = function (css, label, mergeKey) {
    return this.change({ css: String(css) }, label, mergeKey);
  };
  /** The block of the table css tagged /*start for TAG*\/ … /*end for TAG*\/ (as the old editor wrote them) */
  Canvas.prototype.taggedCss = function (tag) {
    var m = this._tagRe(tag).exec(this.css);
    return m ? m[0] : null;
  };
  /** The table css with the tagged block replaced (block = null: removed; a new block goes at the end) */
  Canvas.prototype.cssWithTagged = function (tag, block) {
    var re = this._tagRe(tag);
    var full = block === null ? '' : '/*start for ' + tag + '*/\n' + block + '\n/*end for ' + tag + '*/';
    if (re.test(this.css)) return this.css.replace(this._tagRe(tag), full);
    return block === null ? this.css : this.css + full;
  };
  Canvas.prototype._tagRe = function (tag) {
    var t = String(tag).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    // same match as the old editor's removeTaggedStyle (greedy up to the end mark of this tag)
    return new RegExp('\\/\\*start for ' + t + '\\*\\/[\\s\\S]+\\/\\*end for ' + t + '\\*\\/', 'i');
  };
  // ---------------------------------------------------------------- the table css on the canvas without waiting
  // A setting shows at once: the canvas renders the table css itself with PtsTpl (pts-tpl.js, the same language and
  // results as tplPts on the server, shared test vectors), then the server renders it too and, if that differs, only
  // the style text is replaced. What the tables never use is not run here: the canvas waits for the server then.
  /** htmlspecialchars_decode() of PHP: &amp; &lt; &gt; &quot; &#039; and their numeric forms */
  function decodeHsc(s) {
    return String(s).replace(/&(amp|lt|gt|quot|#0*(?:38|60|62|34|39)|#x0*(?:26|3c|3e|22|27));/gi, function (m, e) {
      e = e.toLowerCase();
      if (e === 'amp' || /^#0*38$/.test(e) || /^#x0*26$/.test(e)) return '&';
      if (e === 'lt' || /^#0*60$/.test(e) || /^#x0*3c$/.test(e)) return '<';
      if (e === 'gt' || /^#0*62$/.test(e) || /^#x0*3e$/.test(e)) return '>';
      if (e === 'quot' || /^#0*34$/.test(e) || /^#x0*22$/.test(e)) return '"';
      return "'";
    });
  }
  Canvas.prototype._twigTable = function (viewId) {
    var d = this.data.table;
    return { id: d.id, view_id: viewId || d.view_id, original_id: d.original_id, unique_id: d.unique_id, params: this.params };
  };
  /** A table template rendered here, as the server does (decoded twice like renderTable); null when it cannot be */
  Canvas.prototype._twigLocal = function (src, ctx) {
    var T = root.PtsTpl;
    if (!T) return null;
    var r = T.render(decodeHsc(decodeHsc(src)), ctx, { adjBs: T.adjBs }, { trim: !!this.data.tplTrim });
    return r.blocked ? null : r.out;
  };
  /**
   * Is the canvas' own css render the server's for this table? Checked once at start against the first render. If
   * not, the table waits for the server each time.
   */
  Canvas.prototype._checkLocal = function () {
    var host = document.implementation.createHTMLDocument('').createElement('div');
    host.innerHTML = this.data.renderEdit;
    var st = host.querySelector('style.ptsBlockStyle');
    var local = this.localCss();
    this._localOk = !!st && local !== null && local === st.textContent;
    return this._localOk;
  };
  Canvas.prototype.localCss = function () {
    return this._twigLocal(this.css, { table: this._twigTable(), isEditMode: true });
  };
  Canvas.prototype._localCssIfOk = function () {
    if (this._localOk === undefined) this._checkLocal();
    return this._localOk ? this.localCss() : null;
  };
  /**
   * The css block of a plan colour from params.cell_color_css, as the old editor made it with twig.js
   * (setTaggedStyle): the view id stays {{table.view_id}}. '' when the table has no such template, null on an error.
   */
  Canvas.prototype.colorBlock = function (num, color) {
    var tpl = this.param('cell_color_css');
    if (!tpl || !String(tpl).trim()) return '';
    return this._twigLocal(tpl, { table: this._twigTable('{{table.view_id}}'), el: { num: num, color: color }, isEditMode: true });
  };
  Canvas.prototype._cssKey = function () {
    return this.css + '\u0000' + JSON.stringify(this.params);
  };
  /** The server's render of the current css (a moment after the last change); replaces the style text if it differs */
  Canvas.prototype._confirmCss = function () {
    var self = this;
    root.clearTimeout(this._confirmT);
    this._confirmT = root.setTimeout(function () {
      var key = self._cssKey();
      self._fetchCss().then(function (css) {
        if (css === null || key !== self._cssKey()) return;
        if (css === self.renderedCss) return;
        self.renderedCss = css;
        if (self._reloading) self._reloadAgain = true;
        else self._putStyle(css);
      });
    }, 350);
  };
  Canvas.prototype._putStyle = function (css) {
    var st = this.blockEl ? this.blockEl.querySelector('style.ptsBlockStyle') : null;
    if (!st) return this.reload();
    st.textContent = css;
    this.relayout();
  };

  // ---------------------------------------------------------------- structure: plans and rows
  // One step of the history with a copy of the table before and after (model, params, css): plans and rows added,
  // removed or moved. After the change, as the old editor did: plans numbered ptsCol-1…N in their order, the colour
  // blocks "col color N" of the css follow their plan, cols_num / rows_num set.
  function colNum(c) {
    var m = /(?:^|\s)ptsCol-(\d+)(?:\s|$)/.exec(c.get('class') || '');
    return m ? +m[1] : 0;
  }
  Canvas.prototype.rowsOf = function (col) {
    var rows = col.find(function (c) {
      return c.type === 'part' && c.props.part === 'rows';
    });
    return rows
      ? rows.elements().filter(function (c) {
          return c.type === 'cell';
        })
      : [];
  };
  // ---------------------------------------------------------------- merged cells (A4): data-span on a row cell
  // A merged cell (the old editor's "merge with the next / previous cell": the two contents in one cell, the other cell
  // gone) covers data-span rows of its plan; rows are counted by what they cover ("logical rows"). Without merged
  // cells every operation works as before.
  function spanOf(c) {
    var n = parseInt(c && c.get ? c.get('data-span') : '', 10);
    return n > 1 && n < 50 ? n : 1;
  }
  Canvas.prototype.spanOf = spanOf;
  /** [{cell, start, span}] of a column */
  Canvas.prototype.logicalRows = function (col) {
    var r = 0;
    return this.rowsOf(col).map(function (c) {
      var o = { cell: c, start: r, span: spanOf(c) };
      r += o.span;
      return o;
    });
  };
  Canvas.prototype.coverOf = function (col, r) {
    var L = this.logicalRows(col);
    for (var i = 0; i < L.length; i++) if (r >= L[i].start && r < L[i].start + L[i].span) return L[i];
    return null;
  };
  /** The row a cell starts on, and how many rows the table has (the plan with the most) */
  Canvas.prototype.rowStart = function (cell) {
    var col = cell.closest(function (x) {
      return x.type === 'column';
    });
    if (!col) return -1;
    var hit = this.logicalRows(col).filter(function (o) {
      return o.cell === cell;
    })[0];
    return hit ? hit.start : -1;
  };
  Canvas.prototype.rowCount = function () {
    var self = this,
      n = 0;
    this.model.columns().forEach(function (c) {
      var L = self.logicalRows(c);
      if (L.length) n = Math.max(n, L[L.length - 1].start + L[L.length - 1].span);
    });
    return n;
  };
  Canvas.prototype.hasSpans = function (model) {
    return !!(model || this.model).root.find(function (c) {
      return c.type === 'cell' && spanOf(c) > 1;
    });
  };
  /** The cells that cover row r, one per column (a merged cell once) */
  Canvas.prototype.cellsOfRow = function (r) {
    var self = this;
    return this.model
      .columns()
      .map(function (c) {
        var e = self.coverOf(c, r);
        return e ? e.cell : null;
      })
      .filter(Boolean);
  };
  /** Merge a cell with the next (below) or previous (above) cell of its plan, as the old editor did */
  Canvas.prototype.mergeCell = function (cell, next, label) {
    var self = this;
    return this.structure(label, function (model) {
      var col = cell.closest(function (x) {
        return x.type === 'column';
      });
      if (!col) return false;
      var cells = self.rowsOf(col),
        i = cells.indexOf(cell),
        other = cells[next ? i + 1 : i - 1];
      if (i < 0 || !other) return false;
      var top = next ? cell : other,
        low = next ? other : cell;
      var span = spanOf(top) + spanOf(low);
      low.children.slice().forEach(function (ch) {
        low.detach(ch);
        top.append(ch);
      });
      low.parent.detach(low);
      top.set('data-span', String(span));
    });
  };
  /** Split the last row off a merged cell: an empty cell of the same look after it */
  Canvas.prototype.splitCell = function (cell, label) {
    var self = this;
    return this.structure(label, function (model) {
      var n = spanOf(cell);
      if (n < 2 || !cell.parent) return false;
      var col = cell.closest(function (x) {
        return x.type === 'column';
      });
      var copy = cell.clone();
      copy.remove('data-span');
      copy.__ptsDescCell = !!(col && col.props.kind === 'desc');
      self._emptyCopy(model, copy, 'cell');
      delete copy.__ptsDescCell;
      if (n - 1 > 1) cell.set('data-span', String(n - 1));
      else cell.remove('data-span');
      cell.parent.insert(copy, cell.index() + 1);
    });
  };
  /**
   * A step of the structure: fn(model, oldNums) changes the model (false: nothing done). then(current), optional:
   * runs once the canvas shows the result and may change the model again (measured work, the change of template);
   * current() tells whether this step is still the last one (nothing undone meanwhile). What it changes belongs to
   * the same step. this.pending: its promise.
   */
  Canvas.prototype.structure = function (label, fn, then) {
    var self = this;
    if (this.editing) this.stopEdit();
    var snap = function () {
      return { root: self.model.root.clone(), params: JSON.parse(JSON.stringify(self.params)), css: self.css, originalId: self.originalId, state: self.state };
    };
    var before = snap();
    var oldNums = new Map();
    this.model.plans().forEach(function (p) {
      oldNums.set(p, colNum(p));
    });
    if (fn(this.model, oldNums) === false) return false;
    this._afterStructure(oldNums);
    var after = snap();
    var put = function (st) {
      if (self.editing) self.stopEdit();
      self.model.root = st.root.clone();
      self.params = JSON.parse(JSON.stringify(st.params));
      self.css = st.css;
      self.originalId = st.originalId;
      if (self.state !== st.state) {
        self.state = st.state;
        if (self.o.onState) self.o.onState(st.state);
      }
      self.sel = null;
      self.scheduleReload();
      if (self.o.onSelect) self.o.onSelect(null);
      if (self.o.onChange) self.o.onChange();
    };
    this.sel = null;
    this.scheduleReload();
    if (this.o.onSelect) this.o.onSelect(null);
    if (this.o.onChange) this.o.onChange();
    var rec = {
      label: label,
      undo: function () {
        put(before);
      },
      redo: function () {
        put(after);
      },
    };
    this.history.push(rec);
    if (then) {
      var current = function () {
        return self.history.undoStack[self.history.undoStack.length - 1] === rec && !self.history.redoStack.length;
      };
      this.pending = this.drawn()
        .then(function () {
          return current() ? then(current) : false;
        })
        .then(function (changed) {
          if (changed === false || !current()) return;
          after = snap();
          if (self.o.onChange) self.o.onChange();
        })
        .catch(function (e) {
          if (root.console) root.console.error('pts structure', e);
        });
    }
    return true;
  };
  Canvas.prototype._afterStructure = function (oldNums) {
    var self = this,
      plans = this.model.plans();
    // colour blocks of the css by old number
    var blocks = {};
    var re = /\/\*start for col color (\d+)\*\/[\s\S]+?\/\*end for col color \1\*\//g,
      m;
    while ((m = re.exec(this.css))) blocks[m[1]] = m[0];
    var css = this.css.replace(re, '');
    plans.forEach(function (p, i) {
      var n = i + 1,
        was = oldNums.has(p) ? oldNums.get(p) : colNum(p);
      var cls = p.get('class') || '';
      p.set('class', /(?:^|\s)ptsCol-\d+(?:\s|$)/.test(cls) ? cls.replace(/(^|\s)ptsCol-\d+(?=\s|$)/, '$1ptsCol-' + n) : (cls + ' ptsCol-' + n).trim());
      var b = blocks[String(was)];
      if (b && p.get('data-enb-color') === '1') {
        css += b.replace(new RegExp('col color ' + was + '\\*\\/', 'g'), 'col color ' + n + '*/').replace(new RegExp('\\.ptsCol-' + was + '(?!\\d)', 'g'), '.ptsCol-' + n);
      }
    });
    this.css = css;
    var rows = plans[0] ? this.rowsOf(plans[0]).length : 0;
    var set = function (k, v) {
      var cur = self.params[k] && typeof self.params[k] === 'object' ? self.params[k] : {};
      var n = {};
      Object.keys(cur).forEach(function (x) {
        n[x] = cur[x];
      });
      n.val = String(v);
      self.params[k] = n;
    };
    set('cols_num', plans.length);
    set('rows_num', rows);
  };
  /** A new plan: a copy of the given plan (or of the last one), right after it; `empty`: its texts become short
   * placeholders (the look of the plan stays), row icons and pictures go, badge, "Most popular", schedule and
   * "Shown on" are off */
  Canvas.prototype.addPlan = function (from, label, empty) {
    var self = this;
    return this.structure(label, function (model) {
      var plans = model.plans();
      var src = from || plans[plans.length - 1];
      if (!src || !src.parent) return false;
      var copy = src.clone();
      if (empty) self._emptyCopy(model, copy, 'plan');
      src.parent.insert(copy, src.index() + 1);
    });
  };
  var EMPTY_TXT = { header: 'New plan', desc: '$0', rows: '\u2014', rowsDesc: 'Feature' };
  Canvas.prototype._emptyText = function (k) {
    var tr = this.i18n && this.i18n.add;
    var key = { header: 'emptyPlanName', desc: 'emptyPrice', rows: 'emptyCell', rowsDesc: 'emptyFeature' }[k];
    return tr && tr[key] ? tr[key] : EMPTY_TXT[k];
  };
  /** Turn a copy of a plan (what = 'plan') or of a row cell (what = 'cell') into an empty one, in every option */
  Canvas.prototype._emptyCopy = function (model, copy, what) {
    var self = this;
    var col = what === 'plan' ? copy : null;
    var isDesc = function (c) {
      var k = c.closest(function (x) {
        return x.type === 'column';
      });
      return (k && k.props.kind === 'desc') || (what === 'cell' && copy.__ptsDescCell);
    };
    var setText = function (el, text) {
      var first = null,
        others = [];
      (function walk(n) {
        n.children.slice().forEach(function (ch) {
          if (ch.nodeType === 3) {
            if (!ch.text.trim()) return;
            if (!first) first = ch;
            else others.push(ch);
          } else if (ch.nodeType === 1) walk(ch);
        });
      })(el);
      others.forEach(function (x) {
        x.parent.detach(x);
      });
      if (first) first.text = text;
      else el.append(new E.TextNode(text));
    };
    var partOf = function (c) {
      var pt = c.closest(function (x) {
        return x.type === 'part';
      });
      return pt ? pt.props.part : what === 'cell' ? 'rows' : null;
    };
    copy.findAll(function (c) {
      return c.type === 'element';
    }).forEach(function (el) {
      if (!el.parent) return;
      var part = partOf(el),
        kind = el.props.kind;
      if (part === 'rows' && (kind === 'icon' || kind === 'img' || kind === 'video' || kind === 'stars' || kind === 'countdown' || kind === 'bar' || kind === 'circle')) return el.parent.detach(el);
      if (kind === 'price') {
        el.findAll(function (x) {
          return x.hasClass && (x.hasClass('ptsPriceOld') || x.hasClass('ptsPriceNote'));
        }).forEach(function (x) {
          x.parent.detach(x);
        });
        var amt = el.find(function (x) {
          return x.hasClass && x.hasClass('ptsPriceAmount');
        });
        if (amt) setText(amt, '0');
        return;
      }
      if (kind !== 'txt') return;
      var k = part === 'rows' ? (isDesc(el) ? 'rowsDesc' : 'rows') : part === 'header' || part === 'desc' ? part : null;
      if (k) setText(el, self._emptyText(k));
    });
    copy.walk(function (c) {
      if (c.has && c.has('data-hide-on')) c.remove('data-hide-on');
    });
    if (col) {
      ['data-featured', 'data-featured-label', 'data-enb-schedule', 'data-schedule-from', 'data-schedule-to'].forEach(function (a) {
        if (col.has(a)) col.remove(a);
      });
      if (col.get('data-enb-badge') === '1') {
        col.set('data-enb-badge', '0');
        var b = col.find(function (x) {
          return x !== col && x.hasClass && x.hasClass('ptsColBadge');
        });
        if (b) b.parent.detach(b);
      }
    }
    // the switch: every option of a box shows the same empty object
    var keys = this.switchOpts().options.map(function (o) {
      return o.key;
    });
    copy.findAll(function (c) {
      return c.type === 'tog';
    }).forEach(function (tog) {
      var obj = objOfBox(tog);
      if (!obj) return;
      keys.forEach(function (k) {
        model.setState(tog, k, obj);
      });
    });
  };
  Canvas.prototype.deletePlan = function (plan, label) {
    return this.structure(label, function (model) {
      if (model.plans().length < 2 || !plan.parent) return false;
      plan.parent.detach(plan);
    });
  };
  /** Move a plan one place left (-1) or right (+1) among the plans */
  Canvas.prototype.movePlan = function (plan, delta, label) {
    return this.structure(label, function (model) {
      var plans = model.plans(),
        i = plans.indexOf(plan),
        j = i + delta;
      if (i < 0 || j < 0 || j >= plans.length) return false;
      var other = plans[j],
        parent = plan.parent;
      parent.detach(plan);
      parent.insert(plan, delta > 0 ? other.index() + 1 : other.index());
    });
  };
  /** Move a plan to place `to` among the plans (dragged: it goes before the plan now at `to`, or last) */
  Canvas.prototype.movePlanTo = function (plan, to, label) {
    return this.structure(label, function (model) {
      var plans = model.plans(),
        i = plans.indexOf(plan);
      if (i < 0 || to === i || to === i + 1) return false;
      var parent = plan.parent,
        ref = plans[to],
        last = plans[plans.length - 1];
      parent.detach(plan);
      if (ref) parent.insert(plan, ref.index());
      else parent.insert(plan, last.index() + 1);
    });
  };
  /** Move row `from` to place `to` in every column (dragged) */
  Canvas.prototype.moveRowTo = function (from, to, label) {
    var self = this;
    return this.structure(label, function (model) {
      if (from === to || from < 0 || to < 0 || self.hasSpans(model)) return false;
      var moved = false;
      model.columns().forEach(function (col) {
        var cells = self.rowsOf(col),
          c = cells[from],
          ref = cells[to];
        if (!c || !ref || c === ref) return;
        var parent = c.parent;
        parent.detach(c);
        parent.insert(c, to > from ? ref.index() + 1 : ref.index());
        moved = true;
      });
      return moved;
    });
  };
  /** A new row in every column (the description column too): a copy of row `index` (or the last), after/before it */
  Canvas.prototype.addRow = function (index, after, label, empty) {
    var self = this;
    return this.structure(label, function (model) {
      var cols = model.columns(),
        done = false;
      if (self.hasSpans(model)) {
        // merged cells: the new row goes next to row `index`; a merged cell around that place covers it too
        var total = self.rowCount();
        var r = index === null || index === undefined ? total - 1 : Math.min(index, total - 1);
        cols.forEach(function (col) {
          var e = self.coverOf(col, r);
          if (!e) return;
          var edge = after === false ? r === e.start : r === e.start + e.span - 1;
          if (!edge) {
            e.cell.set('data-span', String(e.span + 1));
            done = true;
            return;
          }
          var copy = e.cell.clone();
          copy.remove('data-span');
          if (empty || e.span > 1) {
            copy.__ptsDescCell = col.props.kind === 'desc';
            self._emptyCopy(model, copy, 'cell');
            delete copy.__ptsDescCell;
          }
          e.cell.parent.insert(copy, e.cell.index() + (after === false ? 0 : 1));
          done = true;
        });
        return done;
      }
      cols.forEach(function (col) {
        var cells = self.rowsOf(col);
        if (!cells.length) return;
        var i = index === null || index === undefined ? cells.length - 1 : Math.min(index, cells.length - 1);
        var src = cells[i],
          copy = src.clone();
        if (empty) {
          copy.__ptsDescCell = col.props.kind === 'desc';
          self._emptyCopy(model, copy, 'cell');
          delete copy.__ptsDescCell;
        }
        src.parent.insert(copy, src.index() + (after === false ? 0 : 1));
        done = true;
      });
      return done;
    });
  };
  Canvas.prototype.deleteRow = function (index, label) {
    var self = this;
    return this.structure(label, function (model) {
      var cols = model.columns();
      if (self.hasSpans(model)) {
        // merged cells: a merged cell over this row covers one row less (its content stays)
        if (self.rowCount() < 2) return false;
        cols.forEach(function (col) {
          var e = self.coverOf(col, index);
          if (!e) return;
          if (e.span > 2) e.cell.set('data-span', String(e.span - 1));
          else if (e.span === 2) e.cell.remove('data-span');
          else e.cell.parent.detach(e.cell);
        });
        return;
      }
      if (!cols.length || self.rowsOf(model.plans()[0] || cols[0]).length < 2) return false;
      cols.forEach(function (col) {
        var c = self.rowsOf(col)[index];
        if (c) c.parent.detach(c);
      });
    });
  };
  Canvas.prototype.moveRow = function (index, delta, label) {
    var self = this;
    return this.structure(label, function (model) {
      var moved = false;
      // rows with merged cells are not moved (split them first)
      if (self.hasSpans(model)) return false;
      model.columns().forEach(function (col) {
        var cells = self.rowsOf(col),
          j = index + delta;
        if (!cells[index] || j < 0 || j >= cells.length) return;
        var c = cells[index],
          other = cells[j],
          parent = c.parent;
        parent.detach(c);
        parent.insert(c, delta > 0 ? other.index() + 1 : other.index());
        moved = true;
      });
      return moved;
    });
  };

  // ---------------------------------------------------------------- arrows: a row, or an object among its neighbours
  /** The row of a selected row cell: its number and the number of rows (null for other selections) */
  Canvas.prototype.rowSlot = function (cell) {
    if (!cell || cell.type !== 'cell') return null;
    var col = cell.closest(function (p) { return p.type === 'column'; });
    if (!col) return null;
    var cells = this.rowsOf(col),
      i = cells.indexOf(cell);
    if (i < 0) return null;
    return { i: i, n: cells.length, spans: this.hasSpans(this.model) };
  };
  /** Move the row of a cell one place up (-1) or down (1) in every plan; the cell stays selected */
  Canvas.prototype.moveRowOf = function (cell, delta, label) {
    var self = this,
      s = this.rowSlot(cell);
    if (!s || s.spans || !this.moveRow(s.i, delta, label)) return false;
    this.drawn().then(function () {
      if (self.attached(cell)) self.select({ type: 'part', comp: cell });
    });
    return true;
  };
  /** Where an object sits among the objects of its cell (or header, price, button area): the piece that moves is
   * the object, or the box around it that holds nothing else (a switch box keeps its data) */
  Canvas.prototype.objectSlot = function (obj) {
    if (!obj || obj.type !== 'element') return null;
    var holder = obj.closest(function (p) { return p.type === 'cell' || p.type === 'part'; });
    if (!holder) return null;
    var unit = obj;
    while (unit.parent && unit.parent !== holder && unit.parent.type !== 'element' && unit.parent.elements().length === 1) unit = unit.parent;
    var box = unit.parent;
    if (!box) return null;
    var hasObj = function (x) {
      return x.type === 'element' || !!x.find(function (c) { return c.type === 'element'; });
    };
    var sibs = box.elements().filter(hasObj);
    var i = sibs.indexOf(unit);
    return i < 0 ? null : { holder: holder, unit: unit, box: box, sibs: sibs, i: i, n: sibs.length };
  };
  /** Move an object before the object above it (-1) or after the one below it (1); one step of the history */
  Canvas.prototype.moveObject = function (obj, delta, label) {
    var s = this.objectSlot(obj);
    if (!s) return false;
    var other = s.sibs[s.i + delta];
    if (!other) return false;
    var ok = this.innerChange(s.holder, label, function () {
      s.box.detach(s.unit);
      s.box.insert(s.unit, delta > 0 ? other.index() + 1 : other.index());
      return null;
    });
    if (ok) this.select({ type: 'obj', comp: obj });
    return ok;
  };
  /**
   * Delete an object: the object, or the box around it that holds nothing else (a switch box goes with its data); one
   * step of the history (undo puts it back exactly, in its place). The cell stays, empty if it was the last object.
   */
  Canvas.prototype.deleteObject = function (obj, label) {
    var s = this.objectSlot(obj);
    if (!s) return false;
    var ok = this.innerChange(s.holder, label, function () {
      s.box.detach(s.unit);
      return null;
    });
    if (ok) this.select({ type: 'part', comp: s.holder });
    return ok;
  };
  /**
   * Duplicate an object: a copy right after it, in the same box of the cell (a switch box is copied with its data, so
   * every option of the copy is the original's); one step of the history. The copy keeps the numbers of its spacing
   * and media rules, as a duplicated plan or row does (the one changed later gets a number of its own).
   */
  Canvas.prototype.duplicateObject = function (obj, label) {
    var s = this.objectSlot(obj);
    if (!s) return false;
    var copy = s.unit.clone();
    var ok = this.innerChange(s.holder, label, function () {
      s.box.insert(copy, s.unit.index() + 1);
      return null;
    });
    if (ok) this.select({ type: 'obj', comp: copy.type === 'element' ? copy : copy.find(function (c) { return c.type === 'element'; }) || copy });
    return ok;
  };
  /** What Duplicate does for a selection: 'obj', 'row', 'plan' or null */
  Canvas.prototype.duplicateInfo = function (sel) {
    if (!sel) return null;
    if (sel.type === 'obj') return this.objectSlot(sel.comp) ? 'obj' : null;
    if (sel.type === 'part' && sel.comp.type === 'cell') return this.rowSlot(sel.comp) ? 'row' : null;
    if (sel.type === 'col' && sel.comp.props.kind === 'plan') return 'plan';
    return null;
  };
  /** Duplicate the selection (chip button, Ctrl+D): an object, the row of a cell, a plan */
  Canvas.prototype.duplicateSel = function (labels) {
    var sel = this.sel,
      what = this.duplicateInfo(sel);
    labels = labels || {};
    if (what === 'obj') return this.duplicateObject(sel.comp, labels.obj || 'Duplicate object');
    if (what === 'row') return this.addRow(this.rowSlot(sel.comp).i, true, labels.row || 'Duplicate row');
    if (what === 'plan') return this.addPlan(sel.comp, labels.plan || 'Duplicate plan');
    return false;
  };
  /** What Delete does for a selection: 'obj', 'row', 'plan' or null (nothing to delete) */
  Canvas.prototype.deleteInfo = function (sel) {
    if (!sel) return null;
    if (sel.type === 'obj') return this.objectSlot(sel.comp) ? 'obj' : null;
    if (sel.type === 'part' && sel.comp.type === 'cell') {
      var r = this.rowSlot(sel.comp);
      return r && r.n > 1 ? 'row' : null;
    }
    if (sel.type === 'col' && sel.comp.props.kind === 'plan') return this.model.plans().length > 1 ? 'plan' : null;
    return null;
  };
  /** Delete the selection (trash button, Delete key): an object, the row of a cell, a plan */
  Canvas.prototype.deleteSel = function (labels) {
    var sel = this.sel,
      what = this.deleteInfo(sel);
    labels = labels || {};
    if (what === 'obj') return this.deleteObject(sel.comp, labels.obj || 'Delete object');
    if (what === 'row') return this.deleteRow(this.rowSlot(sel.comp).i, labels.row || 'Delete row');
    if (what === 'plan') return this.deletePlan(sel.comp, labels.plan || 'Delete plan');
    return false;
  };
  /**
   * Put a new object into a cell (or a header, price, button area) without touching the objects in it: before
   * `ref` (an object or its box) or after it (`after`), or at the end. In a switch part the object gets a box of
   * its own, the same in every option. One step of the history.
   */
  Canvas.prototype.insertObject = function (holder, add, label, ref, after) {
    var self = this,
      m = this.model;
    var slot = ref ? this.objectSlot(ref.type === 'element' ? ref : ref.find(function (c) { return c.type === 'element'; }) || ref) : null;
    var last = null;
    if (!slot) {
      var objs = holder.findAll(function (c) { return c.type === 'element' && c.props && c.props.kind; });
      for (var i = objs.length - 1; i >= 0 && !last; i--) last = this.objectSlot(objs[i]);
      if (last && last.holder !== holder) last = null;
    }
    var toggle = !!holder.closest(function (p) { return p.type === 'part' && p.props.toggle; });
    var keys = this.switchOpts().options.map(function (o) { return o.key; });
    return this.innerChange(holder, label, function () {
      // an empty box of the cell (a cell without objects): the object goes into it
      var empty = holder.findAll(function (c) { return c.type === 'tog'; }).filter(function (t) { return !t.find(function (c) { return c.type === 'element'; }); })[0];
      var unit = add;
      if (!empty && toggle) {
        var model = holder.findAll(function (c) { return c.type === 'tog'; })[0];
        if (model) {
          var box = model.clone();
          box.children.slice().forEach(function (ch) { box.detach(ch); });
          box.attrs = box.attrs.filter(function (x) { return !/^data-toggle-/.test(x[0]); });
          box.append(add);
          keys.forEach(function (k) { m.setState(box, k, add); });
          unit = box;
        }
      }
      if (empty && !slot && !last) {
        empty.append(add);
        keys.forEach(function (k) { if (toggle) m.setState(empty, k, add); });
        return null;
      }
      var at = slot || last;
      if (at) at.box.insert(unit, at.unit.index() + (slot ? (after ? 1 : 0) : 1));
      else holder.append(unit);
      return null;
    });
  };
  /** What the arrows can do for a selection: { up, down, row } or null (no arrows) */
  Canvas.prototype.moveInfo = function (sel) {
    if (!sel) return null;
    if (sel.type === 'part' && sel.comp.type === 'cell') {
      var r = this.rowSlot(sel.comp);
      if (!r || r.n < 2) return null;
      return { up: !r.spans && r.i > 0, down: !r.spans && r.i < r.n - 1, row: true };
    }
    if (sel.type === 'obj') {
      var o = this.objectSlot(sel.comp);
      if (!o || o.n < 2) return null;
      return { up: o.i > 0, down: o.i < o.n - 1, row: false };
    }
    return null;
  };
  /** The arrows of a selection: a row moves in every plan, an object among its neighbours */
  Canvas.prototype.moveSel = function (delta, labels) {
    var sel = this.sel,
      info = this.moveInfo(sel);
    labels = labels || {};
    if (!info || !(delta < 0 ? info.up : info.down)) return false;
    if (info.row) return this.moveRowOf(sel.comp, delta, labels.row || 'Move row');
    return this.moveObject(sel.comp, delta, labels.obj || 'Move object');
  };

  // ---------------------------------------------------------------- drag an object anywhere in the table
  /** A switch part (its boxes keep the data of every option) takes objects only from a switch part, a plain one only
   * from a plain one */
  Canvas.prototype._togPart = function (holder) {
    return !!holder.closest(function (p) { return p.type === 'part' && p.props.toggle; });
  };
  /** The pieces that move (objects, or their boxes) of a cell, header, price or button area, in order; `skip` and what
   * is inside it left out. An object inside an object goes with its parent. */
  Canvas.prototype._unitsIn = function (holder, skip) {
    var self = this,
      units = [];
    holder.findAll(function (c) { return c.type === 'element' && c.props && c.props.kind; }).forEach(function (o) {
      if (o.parent && o.parent.closest(function (p) { return p.type === 'element'; })) return;
      var sl = self.objectSlot(o);
      if (!sl || sl.holder !== holder || units.indexOf(sl.unit) >= 0) return;
      if (skip && sl.unit.closest(function (p) { return p === skip; })) return;
      units.push(sl.unit);
    });
    return units;
  };
  /**
   * Where a dragged object goes for a point of the canvas page (x, y in its own coordinates): the cell, header, price
   * or button area under the point (any plan), and before / after the piece there (side by side pieces: by x, else
   * by y), or the end. { holder, ref, after, line: {x, y, w, h} in stage coordinates } or null.
   */
  Canvas.prototype.objectDropAt = function (obj, x, y) {
    var s = this.objectSlot(obj);
    if (!s || !this.doc) return null;
    var n = this.doc.elementFromPoint(x, y),
      c = n ? this.compAt(n) : null;
    if (!c) return null;
    var holder = c.closest(function (p) { return p.type === 'cell' || (p.type === 'part' && p.props.part !== 'rows'); });
    if (!holder || this._togPart(holder) !== this._togPart(s.holder)) return null;
    var hEl = this.elOf.get(holder.cid);
    if (!hEl) return null;
    var self = this,
      units = this._unitsIn(holder, s.unit),
      rects = units.map(function (u) {
        var el = self.elOf.get(u.cid);
        return el ? el.getBoundingClientRect() : null;
      });
    // side by side: another piece of the cell (the dragged one too) on the same line, or an inline piece
    var sEl = this.elOf.get(s.unit.cid),
      all = rects.concat(s.holder === holder && sEl ? [sEl.getBoundingClientRect()] : []);
    var side = function (i) {
      var a = rects[i],
        el = self.elOf.get(units[i].cid);
      if (!a) return false;
      if (el && /^inline/.test(self.win.getComputedStyle(el).display)) return true;
      return all.some(function (b, j) {
        if (j === i || !b) return false;
        var oy = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
        return oy > Math.min(a.height, b.height) / 2 && (b.right <= a.left + 1 || b.left >= a.right - 1);
      });
    };
    var at = null;
    for (var i = 0; i < units.length && !at; i++) {
      var r = rects[i];
      if (!r) continue;
      var sb = side(i);
      if (y < r.top && !sb) at = { i: i, after: false, v: false };
      else if (y >= r.top && y <= r.bottom) {
        if (sb && x > r.right) continue;
        at = sb ? { i: i, after: x > r.left + r.width / 2, v: true } : { i: i, after: y > r.top + r.height / 2, v: false };
      } else if (y < r.top && sb) at = { i: i, after: false, v: false };
    }
    var hr = this.rectOf(hEl),
      line;
    if (!at && units.length) {
      for (var k = units.length - 1; k >= 0 && !at; k--) if (rects[k]) at = { i: k, after: true, v: false };
    }
    if (at) {
      var ur = this.rectOf(this.elOf.get(units[at.i].cid));
      if (at.v) line = { x: at.after ? ur.r + 1 : ur.x - 3, y: ur.y, w: 3, h: ur.h };
      else line = { x: hr.x + 6, y: at.after ? ur.b + 1 : ur.y - 3, w: Math.max(hr.w - 12, 20), h: 3 };
    } else line = { x: hr.x + 6, y: hr.y + hr.h / 2 - 1, w: Math.max(hr.w - 12, 20), h: 3 };
    return { holder: holder, ref: at ? units[at.i] : null, after: at ? at.after : true, line: line };
  };
  /**
   * Move an object to another place of the table: before / after `ref` (a piece from objectDropAt) or at the end of
   * `holder`, any cell, header, price or button area of any plan. The piece that moves is the object, or its box
   * (a switch box keeps the data of every option). One step of the history.
   */
  Canvas.prototype.moveObjectTo = function (obj, holder, ref, after, label) {
    var self = this,
      s = this.objectSlot(obj);
    if (!s || !holder || this._togPart(holder) !== this._togPart(s.holder)) return false;
    var unit = s.unit;
    if (ref && (ref === unit || ref.closest(function (p) { return p === unit; }))) return false;
    var place = function () {
      s.box.detach(unit);
      if (ref && ref.parent) {
        ref.parent.insert(unit, ref.index() + (after ? 1 : 0));
        return;
      }
      // the end: after the last piece, in its box; else into the place of an empty cell (next to its empty switch box)
      var units = self._unitsIn(holder, unit),
        last = units[units.length - 1];
      if (last && last.parent) return void last.parent.insert(unit, last.index() + 1);
      var empty = holder.findAll(function (c) { return c.type === 'tog'; }).filter(function (t) { return !t.find(function (c) { return c.type === 'element'; }); })[0];
      if (empty && empty.parent) {
        if (unit.type === 'tog') empty.parent.insert(unit, empty.index());
        else empty.append(unit);
        return;
      }
      holder.append(unit);
    };
    var ok;
    if (holder === s.holder) {
      ok = this.innerChange(holder, label, function () {
        place();
        return null;
      });
      if (ok) this.select({ type: 'obj', comp: obj });
      return ok;
    }
    ok = this.structure(label, function () {
      place();
    });
    if (ok)
      this.drawn().then(function () {
        if (self.attached(obj)) self.select({ type: 'obj', comp: obj });
      });
    return ok;
  };
  /**
   * The drag handle of the selected object (its chip): drag it to any cell, header, price or button area of any plan;
   * a line shows where it goes, the part under the pointer is outlined, the canvas scrolls near its edges. Esc stops.
   */
  Canvas.prototype.startObjectDrag = function (ev, label) {
    var self = this,
      obj = this.sel && this.sel.type === 'obj' ? this.sel.comp : null;
    if (!obj || !this.objectSlot(obj) || (ev.button !== undefined && ev.button !== 0)) return;
    ev.preventDefault();
    ev.stopPropagation();
    if (this.editing) this.stopEdit();
    var x0 = ev.clientX,
      y0 = ev.clientY,
      px = x0,
      py = y0,
      started = false,
      drop = null,
      layer = null,
      ghost = null,
      raf = 0,
      frame = this.o.iframe,
      sc = this.o.scroll,
      dl = this.o.spots.querySelector('#ptsDropLine');
    // from the press on, the canvas page must not take the pointer (a fast move lands on it at once)
    frame.style.pointerEvents = 'none';
    var show = function () {
      var f = frame.getBoundingClientRect();
      var inside = px >= f.left && px <= f.right && py >= f.top && py <= f.bottom;
      drop = inside ? self.objectDropAt(obj, px - f.left, py - f.top) : null;
      var hv = drop ? { type: 'part', comp: drop.holder } : null;
      if (!self._same(hv, self.hover)) {
        self.hover = hv;
        self.renderSpots();
      }
      if (!dl) return;
      if (!drop) {
        dl.style.display = 'none';
        return;
      }
      dl.className = 'dropline' + (drop.line.h <= 3 ? ' h' : '');
      dl.style.left = drop.line.x + 'px';
      dl.style.top = drop.line.y + 'px';
      dl.style.width = drop.line.w + 'px';
      dl.style.height = drop.line.h + 'px';
      dl.style.display = 'block';
    };
    // near the top or bottom edge of the canvas it scrolls, and the place is found again
    var tick = function () {
      raf = 0;
      if (!started || !sc) return;
      var r = sc.getBoundingClientRect(),
        d = py < r.top + 48 ? -Math.ceil((r.top + 48 - py) / 4) : py > r.bottom - 48 ? Math.ceil((py - r.bottom + 48) / 4) : 0;
      if (!d) return;
      var before = sc.scrollTop;
      sc.scrollTop += Math.max(-18, Math.min(18, d));
      if (sc.scrollTop !== before) show();
      raf = root.requestAnimationFrame(tick);
    };
    var move = function (e) {
      px = e.clientX;
      py = e.clientY;
      if (!started) {
        if (Math.abs(px - x0) + Math.abs(py - y0) < 5) return;
        started = true;
        layer = document.createElement('div');
        layer.style.cssText = 'position:fixed;inset:0;z-index:90;cursor:grabbing;touch-action:none';
        document.body.appendChild(layer);
        ghost = document.createElement('div');
        ghost.className = 'ghost';
        ghost.innerHTML = '<i class="fa fa-arrows"></i>' + escapeHtml(self.label(self.sel || { type: 'obj', comp: obj }));
        document.body.appendChild(ghost);
      }
      ghost.style.left = px + 'px';
      ghost.style.top = py + 'px';
      show();
      if (!raf) raf = root.requestAnimationFrame(tick);
    };
    var end = function () {
      document.removeEventListener('pointermove', move);
      document.removeEventListener('pointerup', up);
      document.removeEventListener('pointercancel', cancel);
      document.removeEventListener('keydown', key, true);
      if (raf) root.cancelAnimationFrame(raf);
      raf = 0;
      frame.style.pointerEvents = '';
      if (layer && layer.parentNode) layer.parentNode.removeChild(layer);
      if (ghost && ghost.parentNode) ghost.parentNode.removeChild(ghost);
      if (dl) dl.style.display = 'none';
      self.hover = null;
      self.renderSpots();
    };
    var up = function () {
      var d = started ? drop : null;
      end();
      if (d) self.moveObjectTo(obj, d.holder, d.ref, d.after, label || 'Move object');
    };
    var cancel = function () {
      drop = null;
      end();
    };
    var key = function (e) {
      if (e.key !== 'Escape') return;
      e.preventDefault();
      e.stopPropagation();
      cancel();
    };
    document.addEventListener('pointermove', move);
    document.addEventListener('pointerup', up);
    document.addEventListener('pointercancel', cancel);
    document.addEventListener('keydown', key, true);
  };

  /** The css rendered by the server for the current params and css (cached). Resolves null when it cannot. */
  Canvas.prototype._fetchCss = function () {
    var self = this,
      d = this.data;
    var key = this._cssKey();
    if (Object.prototype.hasOwnProperty.call(this._cssCache, key)) return Promise.resolve(this._cssCache[key]);
    var fd = new FormData();
    fd.append('mod', 'tables');
    fd.append('action', 'builderCss');
    fd.append('reqType', 'ajax');
    fd.append('pl', 'pts');
    fd.append('pts_nonce', d.nonce);
    fd.append('id', d.table.id);
    fd.append('view_id', d.table.view_id);
    fd.append('params', JSON.stringify(this.params));
    fd.append('css', this.css);
    return root
      .fetch(d.ajaxUrl, { method: 'POST', body: fd, credentials: 'same-origin' })
      .then(function (r) {
        return r.json();
      })
      .then(function (res) {
        var css = res && !res.error && res.data && typeof res.data.css === 'string' ? res.data.css : null;
        if (css !== null) self._cssCache[key] = css;
        return css;
      })
      .catch(function () {
        return null;
      });
  };
  /** The frame of the table (renderEdit) with the current css and the align class of the params. */
  Canvas.prototype._frameHtml = function () {
    var host = document.implementation.createHTMLDocument('').createElement('div');
    host.innerHTML = this.data.renderEdit;
    var block = host.querySelector('.ptsBlock');
    if (!block) return this.data.renderEdit;
    if (this.renderedCss !== null) {
      var st = block.querySelector('style.ptsBlockStyle');
      if (!st) {
        st = host.ownerDocument.createElement('style');
        st.setAttribute('type', 'text/css');
        st.className = 'ptsBlockStyle';
        block.insertBefore(st, block.firstChild);
      }
      st.textContent = this.renderedCss;
    }
    if (this.originalId) block.setAttribute('data-original-id', String(this.originalId));
    var cls = block.className.replace(/(^|\s)ptsAlign_\S+/g, ' ').replace(/\s+/g, ' ').trim();
    var al = this.param('align');
    block.className = cls + (al ? ' ptsAlign_' + al : '') + ' ptsCanvasEdit';
    return host.innerHTML;
  };
  /** Load the table again after table settings or css changed (debounced; one at a time). */
  Canvas.prototype.scheduleReload = function () {
    var self = this;
    root.clearTimeout(this._reloadT);
    this._reloadT = root.setTimeout(function () {
      self._reloadT = 0;
      self.reload();
    }, 40);
  };
  /** Resolves when the canvas shows the model as it is now (a reload that was asked for has run) */
  Canvas.prototype.drawn = function () {
    var self = this;
    if (this._reloadT) {
      root.clearTimeout(this._reloadT);
      this._reloadT = 0;
      return this.reload().then(function () {
        return self.drawn();
      });
    }
    if (this._reloading) {
      return this._reloading.then(function () {
        return self.drawn();
      });
    }
    return Promise.resolve();
  };
  /** The css for the next load: the server's when it is known for these settings, else the canvas' own render */
  Canvas.prototype._cssForNow = function () {
    var key = this._cssKey();
    if (Object.prototype.hasOwnProperty.call(this._cssCache, key)) return Promise.resolve(this._cssCache[key]);
    var local = this._localCssIfOk();
    if (local === null) return this._fetchCss();
    this._confirmCss();
    return Promise.resolve(local);
  };
  Canvas.prototype.reload = function () {
    var self = this;
    if (this._reloading) {
      this._reloadAgain = true;
      return this._reloading;
    }
    if (this.editing) this.stopEdit();
    var keep = this.sel,
      top = this.o.scroll.scrollTop;
    this._reloading = this._cssForNow()
      .then(function (css) {
        if (css !== null) self.renderedCss = css;
        return self._load(self._frameHtml());
      })
      .then(function () {
        self.sel = keep && keep.comp && self.attached(keep.comp) ? keep : null;
        self.o.scroll.scrollTop = top;
        self.renderSpots();
        if (self.o.onReload) self.o.onReload();
      })
      .catch(function (e) {
        if (root.console) root.console.error('pts canvas reload', e);
      })
      .then(function () {
        self._reloading = null;
        if (self._reloadAgain) {
          self._reloadAgain = false;
          self.reload();
        }
      });
    return this._reloading;
  };

  /** Replace the view of one component (after a change of its attributes or children). */
  Canvas.prototype.rerender = function (comp) {
    var self = this,
      old = this.elOf.get(comp.cid);
    if (!old || !old.parentNode) return null;
    var map = {
      set: function (el, c) {
        self.elOf.set(c.cid, el);
        self.compOf.set(el, c);
      },
    };
    var el = comp.toDOM(this.doc, map);
    old.parentNode.replaceChild(el, old);
    this._observe();
    this.relayout();
    return el;
  };

  Canvas.prototype._observe = function () {
    var self = this;
    if (!this._ro) {
      this._ro = new this.win.ResizeObserver(function () {
        self.relayout();
      });
    }
    this._ro.disconnect();
    $$('.ptsColHeader > *, .ptsColDesc > *, .ptsColFooter > *, .ptsRows > .ptsCell > *', this.contentEl).forEach(function (n) {
      self._ro.observe(n);
    });
    $$('img', this.contentEl).forEach(function (img) {
      if (!img.__ptsLoad) {
        img.__ptsLoad = 1;
        img.addEventListener('load', function () {
          self.relayout();
        });
      }
    });
  };

  /** Row heights and the responsive layout again, with the front end's own code, at the next frame. */
  Canvas.prototype.relayout = function () {
    var self = this;
    if (this._raf) return;
    this._raf = root.requestAnimationFrame(function () {
      self._raf = 0;
      var b = self.block;
      if (b) {
        try {
          if (typeof b._fixResponsive === 'function') b._fixResponsive();
          if (typeof b._refreshCellsHeight === 'function') b._refreshCellsHeight();
        } catch (e) {
          if (root.console) root.console.warn('pts canvas layout', e);
        }
      }
      self._fit();
      self.renderSpots();
    });
  };
  Canvas.prototype._fit = function () {
    var h = Math.ceil(this.doc.documentElement.scrollHeight);
    if (Math.abs(this.o.iframe.offsetHeight - h) > 1) this.o.iframe.style.height = h + 'px';
    this.renderSpots();
  };

  // ---------------------------------------------------------------- what is under the pointer
  // Nodes inside a text that was typed into still point to the components the text had before: skip the ones that
  // are no longer in the model and take the next element up (the text object itself is always mapped).
  /** Where a component sits in the model (indices from the root), to find it again after undo / redo */
  Canvas.prototype.pathOf = function (c) {
    var path = [];
    while (c && c.parent) {
      path.unshift(c.parent.children.indexOf(c));
      c = c.parent;
    }
    return c === this.model.root ? path : null;
  };
  Canvas.prototype.compAtPath = function (path) {
    var c = this.model.root;
    for (var i = 0; path && i < path.length; i++) {
      c = c && c.children ? c.children[path[i]] : null;
    }
    return c && c.nodeType === 1 ? c : null;
  };
  /**
   * The component a history step was made on, in the model as it is now. A step of the structure (plans, rows,
   * Edit HTML) puts copies of the whole tree back on undo / redo, so a step made before it finds its component by
   * its place in the tree (the tree has the same shape again when that step is undone or redone).
   */
  Canvas.prototype.live = function (c, path) {
    if (c && this.attached(c)) return c;
    var x = path ? this.compAtPath(path) : null;
    return x || c;
  };
  Canvas.prototype.attached = function (c) {
    while (c && c.parent) c = c.parent;
    return c === this.model.root;
  };
  Canvas.prototype.compAt = function (node) {
    while (node && node !== this.contentEl && node.nodeType) {
      if (node.nodeType === 1) {
        var c = this.compOf.get(node);
        if (c && this.attached(c)) return c;
      }
      node = node.parentNode;
    }
    return null;
  };
  /** Selection for a component: the object, the part, the plan, the switch, or the table. */
  Canvas.prototype.selectionFor = function (c) {
    if (!c) return null;
    var objOf = function (x) {
      return x.closest(function (p) {
        return p.type === 'element';
      });
    };
    var o = objOf(c);
    if (o) {
      // the outermost object inside a part (an object inside an object counts as its parent)
      while (o.parent && objOf(o.parent) && objOf(o.parent).closest(function (p) { return p.type === 'part' || p.type === 'cell'; })) o = objOf(o.parent);
      if (o.closest(function (p) { return p.type === 'part' || p.type === 'cell'; })) return { type: 'obj', comp: o };
    }
    var sw = c.closest(function (p) {
      return p.type === 'switch';
    });
    if (sw) return { type: 'switch', comp: sw };
    var part = c.closest(function (p) {
      return p.type === 'cell' || (p.type === 'part' && p.props.part !== 'rows');
    });
    if (part) return { type: 'part', comp: part };
    var col = c.closest(function (p) {
      return p.type === 'column';
    });
    if (col) return { type: 'col', comp: col };
    return null;
  };
  Canvas.prototype.kindName = function (k) {
    return (this.i18n.kind && this.i18n.kind[k]) || k;
  };
  Canvas.prototype.planName = function (col) {
    if (!col) return '';
    if (col.props.kind === 'desc') return this.i18n.description || 'Description';
    var h = col.find(function (c) {
      return c.type === 'part' && c.props.part === 'header';
    });
    var t = h ? h.text().replace(/\s+/g, ' ').trim() : '';
    if (t) {
      var el = this.elOf.get(h.cid);
      // not on the page yet (a new plan before the canvas is drawn again): its first piece of text
      var firstText = '';
      if (!el)
        h.walk(function (c) {
          for (var i = 0; i < c.children.length && !firstText; i++) {
            var x = c.children[i];
            if (x.nodeType === 3 && x.text.trim()) firstText = x.text.replace(/\s+/g, ' ').trim();
          }
          return !firstText;
        });
      var first = el ? (el.innerText || '').trim().split('\n')[0] : firstText || t;
      t = first || t;
      return t.charAt(0) + t.slice(1).toLowerCase();
    }
    return (this.i18n.plan || 'Plan') + ' ' + (this.model.plans().indexOf(col) + 1);
  };
  Canvas.prototype.partName = function (p) {
    if (p.type === 'cell') {
      var rows = p.parent ? p.parent.elements().filter(function (x) { return x.type === 'cell'; }) : [];
      return (this.i18n.row || 'Row') + ' ' + (rows.indexOf(p) + 1);
    }
    return { header: this.i18n.header, desc: this.i18n.price, footer: this.i18n.buttonArea }[p.props.part] || p.props.part;
  };
  Canvas.prototype.label = function (s) {
    if (!s) return this.i18n.table || 'Table';
    if (s.type === 'obj') return this.kindName(s.comp.props.kind);
    if (s.type === 'part') return this.partName(s.comp);
    if (s.type === 'col') return this.planName(s.comp);
    if (s.type === 'switch') return this.i18n.switchName || 'Switch';
    return this.i18n.table || 'Table';
  };

  // ---------------------------------------------------------------- events in the canvas
  Canvas.prototype._bind = function () {
    var self = this,
      d = this.doc;
    d.addEventListener('mousemove', function (e) {
      var s = self.selectionFor(self.compAt(e.target));
      if (!self._same(s, self.hover)) {
        self.hover = s;
        self.renderSpots();
      }
    });
    d.addEventListener('mouseleave', function () {
      self.hover = null;
      self.renderSpots();
    });
    d.addEventListener(
      'click',
      function (e) {
        if (e.target.closest && e.target.closest('a')) e.preventDefault();
        if (self.editing && self.editing.el.contains(e.target)) return;
        var swEl = e.target.closest && e.target.closest('.ptsSwitchWrapper');
        if (swEl) {
          e.preventDefault();
          var b = e.target.closest('.ptsSwitchButton[data-key]');
          var r = e.target.closest('input[type=radio]');
          if (b || r) {
            self.showState(b ? b.getAttribute('data-key') : r.value);
            return;
          }
        }
        var s = self.selectionFor(self.compAt(e.target));
        if (s && s.type === 'obj' && self.sel && self.sel.comp === s.comp && EDITABLE[s.comp.props.kind]) {
          self.startEdit(s.comp, e);
          return;
        }
        self.select(s);
      },
      true,
    );
    d.addEventListener('dblclick', function (e) {
      var s = self.selectionFor(self.compAt(e.target));
      if (s && s.type === 'obj' && EDITABLE[s.comp.props.kind]) {
        self.select(s);
        self.startEdit(s.comp, e);
      } else if (s && s.type === 'obj' && s.comp.props.kind === 'img' && self.o.onMediaDbl) {
        // a picture: the crop mode (pts-media.js)
        self.select(s);
        self.o.onMediaDbl(s.comp, e);
      }
    });
    d.addEventListener('change', function (e) {
      if (e.target.closest && e.target.closest('.ptsSwitchWrapper')) {
        e.preventDefault();
        if (e.target.tagName === 'SELECT') self.showState(e.target.value);
      }
    });
    d.addEventListener('submit', function (e) {
      e.preventDefault();
    });
    // toolbar commands (execCommand) fire input too: they record themselves, not as typing
    d.addEventListener('beforeinput', function () {
      if (self.editing && !self._inCommand) self._openTyping();
    });
    d.addEventListener('input', function () {
      if (self.editing && !self._inCommand) self._typed();
    });
    d.addEventListener('selectionchange', function () {
      if (self.editing) self.o.onMini && self.o.onMini();
    });
    d.addEventListener('paste', function (e) {
      if (!self.editing) return;
      e.preventDefault();
      var t = (e.clipboardData || self.win.clipboardData).getData('text/plain');
      d.execCommand('insertText', false, t);
    });
    d.addEventListener('keydown', function (e) {
      if (self.o.onKey) self.o.onKey(e, true);
    });
    this.o.scroll.addEventListener('scroll', function () {
      self.renderSpots();
    });
  };
  Canvas.prototype._same = function (a, b) {
    return (!a && !b) || (a && b && a.type === b.type && a.comp === b.comp);
  };

  Canvas.prototype.select = function (s) {
    if (this.editing && (!s || s.comp !== this.editing.comp)) this.stopEdit();
    this.sel = s || null;
    this.renderSpots();
    if (this.o.onSelect) this.o.onSelect(this.sel);
  };
  /** Scroll the canvas so that a component is in view (structure tree) */
  Canvas.prototype.scrollTo = function (comp) {
    var el = comp && this.elOf.get(comp.cid);
    if (!el || !this.o.scroll) return;
    var sc = this.o.scroll,
      r = el.getBoundingClientRect(),
      f = this.o.iframe.getBoundingClientRect(),
      s = sc.getBoundingClientRect();
    var top = r.top + f.top - s.top;
    if (top < 0 || top + Math.min(r.height, 120) > sc.clientHeight) sc.scrollTo({ top: Math.max(0, sc.scrollTop + top - 80), behavior: 'smooth' });
  };
  Canvas.prototype.selectParent = function () {
    if (this.editing) {
      var c = this.editing.comp;
      this.stopEdit();
      this.select({ type: 'obj', comp: c });
      return;
    }
    if (!this.sel) return;
    var c2 = this.sel.comp;
    if (this.sel.type === 'obj') {
      var part = c2.closest(function (p) { return p.type === 'cell' || (p.type === 'part' && p.props.part !== 'rows'); });
      return this.select(part ? { type: 'part', comp: part } : null);
    }
    if (this.sel.type === 'part') {
      var col = c2.closest(function (p) { return p.type === 'column'; });
      return this.select(col ? { type: 'col', comp: col } : null);
    }
    this.select(null);
  };

  // ---------------------------------------------------------------- overlay ("spots")
  Canvas.prototype.rectOf = function (el) {
    var r = el.getBoundingClientRect(),
      f = this.o.iframe.getBoundingClientRect(),
      st = this.o.stage.getBoundingClientRect();
    return { x: r.left + f.left - st.left, y: r.top + f.top - st.top, w: r.width, h: r.height, r: r.right + f.left - st.left, b: r.bottom + f.top - st.top };
  };
  function place(el, r) {
    el.style.left = r.x + 'px';
    el.style.top = r.y + 'px';
    el.style.width = r.w + 'px';
    el.style.height = r.h + 'px';
    el.style.display = 'block';
  }
  Canvas.prototype.renderSpots = function () {
    if (!this.doc) return;
    var sp = this.o.spots,
      hv = $('#ptsSpHover', sp),
      sl = $('#ptsSpSel', sp),
      mini = $('#ptsMini', sp);
    var hEl = this.hover && this.elOf.get(this.hover.comp.cid);
    if (hEl && hEl.isConnected && (!this.sel || this.hover.comp !== this.sel.comp)) {
      place(hv, this.rectOf(hEl));
      $('.spot-lbl', hv).textContent = this.label(this.hover);
    } else hv.style.display = 'none';
    var sEl = this.sel && this.elOf.get(this.sel.comp.cid);
    if (sEl && sEl.isConnected) {
      var r = this.rectOf(sEl);
      place(sl, r);
      var k = this.sel.type === 'obj' ? this.sel.comp.props.kind : this.sel.type;
      var icon = { obj: 'fa-square-o', part: 'fa-square-o', col: 'fa-columns', switch: 'fa-toggle-on' }[this.sel.type];
      var kindIcon = { txt: 'fa-font', btn: 'fa-hand-pointer-o', icon: 'fa-star-o', img: 'fa-picture-o', video: 'fa-youtube-play', pay: 'fa-credit-card', list: 'fa-list-ul', price: 'fa-usd', texticon: 'fa-check-square-o' }[k];
      $('.chip-t', sl).innerHTML = '<i class="fa ' + (kindIcon || icon) + '"></i>' + escapeHtml(this.label(this.sel));
      $('#ptsSelChip', sl).classList.toggle('below', r.y < 30);
      var mv = this.moveInfo(this.sel);
      var del = sl.querySelector('[data-sel=del]');
      if (del) del.style.display = this.deleteInfo(this.sel) ? '' : 'none';
      var dup = sl.querySelector('[data-sel=dup]');
      if (dup) dup.style.display = this.duplicateInfo(this.sel) ? '' : 'none';
      var drag = sl.querySelector('[data-sel=drag]');
      if (drag) drag.style.display = this.sel.type === 'obj' && this.objectSlot(this.sel.comp) ? '' : 'none';
      Array.prototype.forEach.call(sl.querySelectorAll('[data-sel=up], [data-sel=down]'), function (b) {
        var up = b.getAttribute('data-sel') === 'up';
        b.style.display = mv ? '' : 'none';
        b.disabled = !mv || !(up ? mv.up : mv.down);
      });
      sl.classList.toggle('editing', !!this.editing);
    } else sl.style.display = 'none';
    if (this.editing && this.editing.el.isConnected) {
      mini.classList.add('on');
      var part = this.editing.el.closest('.ptsColHeader, .ptsColDesc, .ptsColFooter, .ptsCell') || this.editing.el;
      var er = this.rectOf(part),
        mw = mini.offsetWidth || 480,
        stageW = this.o.stage.offsetWidth;
      if (this.pinned) {
        mini.style.left = Math.max(8, this.o.scroll.scrollLeft + 8) + 'px';
        mini.style.top = this.o.scroll.scrollTop + 6 + 'px';
      } else {
        mini.style.left = Math.min(Math.max(er.x + er.w / 2 - mw / 2, 4), stageW - mw - 4) + 'px';
        mini.style.top = (er.y - 46 < -10 ? er.b + 10 : er.y - 46) + 'px';
      }
    } else mini.classList.remove('on');
    if (this.o.onSpots) this.o.onSpots();
  };
  function escapeHtml(s) {
    return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  }

  // ---------------------------------------------------------------- text editing in place
  Canvas.prototype.editTargetOf = function (comp) {
    var k = comp.props.kind;
    if (k === 'btn' || k === 'pay') {
      return comp.find(function (c) { return c.tag === 'a'; }) || comp;
    }
    return comp;
  };
  Canvas.prototype.startEdit = function (comp, ev) {
    if (this.editing && this.editing.comp === comp) return;
    if (this.editing) this.stopEdit();
    var target = this.editTargetOf(comp),
      el = this.elOf.get(target.cid);
    if (!el) return;
    el.setAttribute('contenteditable', 'true');
    el.focus();
    if (ev && this.doc.caretRangeFromPoint) {
      var r = this.doc.caretRangeFromPoint(ev.clientX, ev.clientY);
      if (r && el.contains(r.startContainer)) {
        var s = this.win.getSelection();
        s.removeAllRanges();
        s.addRange(r);
      }
    }
    this.editing = { comp: comp, target: target, el: el, group: null };
    this.renderSpots();
    if (this.o.onEdit) this.o.onEdit(true);
  };
  Canvas.prototype.stopEdit = function () {
    if (!this.editing) return;
    var ed = this.editing;
    this._closeTyping();
    ed.el.removeAttribute('contenteditable');
    this.editing = null;
    this.renderSpots();
    if (this.o.onEdit) this.o.onEdit(false);
  };
  /** Model children of a component from its live element (after typing or a toolbar command). */
  Canvas.prototype._syncFromDom = function (target, el) {
    var html = el.innerHTML;
    target.children.slice().forEach(function (ch) {
      target.detach(ch);
    });
    E.parseFragment(html).forEach(function (ch) {
      target.append(ch);
    });
    // The edited element itself stays mapped (selection walks up to it); its inner nodes are mapped again the next
    // time the component is drawn from the model (rerender).
  };
  Canvas.prototype.innerOf = function (comp) {
    return comp.innerHTML({});
  };

  // ---------------------------------------------------------------- switch options of a box (PRO data in the HTML)
  // The PRO front end builds every box from data-toggle-<option> when the page opens, so a change of the object
  // must reach that value too. The canvas shows the option of the main HTML (shownKey). While a box reads the same
  // in every option, the change goes to all of them (no double work); otherwise only to the option shown.
  /** The switch options of the table as the settings have them now */
  Canvas.prototype.switchOpts = function () {
    return E.TableModel.prototype.switchOptions.call({ params: this.params, options: E.TableModel.prototype.options });
  };
  Canvas.prototype.shownKey = function () {
    var so = this.switchOpts();
    if (!so.options.length) return null;
    var sw = this.model.switchBox();
    var k = (sw && (sw.get('data-old-key') || sw.get('data-selected-key'))) || so.selected;
    return so.options.some(function (o) { return o.key === k; }) ? k : so.selected;
  };
  Canvas.prototype.toggleBoxOf = function (comp) {
    var tog = comp.closest(function (c) { return c.type === 'tog'; });
    if (!tog) return null;
    var part = tog.closest(function (c) { return c.type === 'part' && c.props.toggle; });
    if (!part || !this.switchOpts().options.length) return null;
    return tog;
  };
  // The same content written differently (TinyMCE leftovers, style spacing and semicolons, line breaks between tags)
  // gives the same signature: the browser normalizes the inline styles.
  var sigDoc = null;
  function canonHtml(html) {
    if (!sigDoc) sigDoc = document.implementation.createHTMLDocument('pts-sig');
    var t = sigDoc.createElement('template');
    t.innerHTML = html;
    var walk = function (n) {
      Array.prototype.slice.call(n.childNodes).forEach(function (c) {
        if (c.nodeType === 3) {
          if (!c.nodeValue.trim()) c.parentNode.removeChild(c);
          else c.nodeValue = c.nodeValue.replace(/\s+/g, ' ').trim();
          return;
        }
        if (c.nodeType !== 1) {
          c.parentNode.removeChild(c);
          return;
        }
        Array.prototype.slice.call(c.attributes).forEach(function (a) {
          if (/^data-mce-|^contenteditable$|^spellcheck$/.test(a.name)) c.removeAttribute(a.name);
        });
        if (c.hasAttribute('style')) {
          var st = c.style.cssText;
          if (st) c.setAttribute('style', st);
          else c.removeAttribute('style');
        }
        walk(c);
      });
    };
    walk(t.content);
    var d = sigDoc.createElement('div');
    d.appendChild(t.content);
    return d.innerHTML;
  }
  function sig(el) {
    var a = el.find(function (c) { return c.tag === 'a'; });
    return [el.get('data-el'), el.get('data-type') || '', el.get('data-icon') || '', a ? a.get('href') : '', canonHtml(el.innerHTML({}))].join('|');
  }
  /** Before an edit of a box: were all its options the same? (then the edit goes to all of them) */
  Canvas.prototype.markToggle = function (obj) {
    var tog = this.toggleBoxOf(obj);
    if (!tog) return;
    var m = this.model,
      keys = this.switchOpts().options.map(function (o) { return o.key; });
    var present = keys.filter(function (k) { return tog.has('data-toggle-' + k); });
    var shownSig = sig(obj);
    tog.__ptsLinked = present.every(function (k) {
      var a = m.objectFor(tog, k);
      return a && sig(a) === shownSig;
    });
  };
  /** After an edit of a box: write its option data (the shown option, or all while they were the same). */
  Canvas.prototype.syncToggle = function (obj) {
    var tog = this.toggleBoxOf(obj);
    if (!tog) return;
    var m = this.model,
      shown = this.shownKey(),
      keys = this.switchOpts().options.map(function (o) { return o.key; });
    // a box that reads the same in every option is changed in all of them, but only while the default option is
    // shown: an option switched to on purpose is edited alone (the others stay exactly as they were)
    var write = tog.__ptsLinked && shown === this.defaultKey()
      ? keys.filter(function (k) { return tog.has('data-toggle-' + k); })
      : [shown];
    if (write.indexOf(shown) < 0) write.push(shown);
    var self = this,
      el = this.elOf.get(tog.cid);
    write.forEach(function (k) {
      m.setState(tog, k, obj);
      if (el) el.setAttribute('data-toggle-' + k, tog.get('data-toggle-' + k));
    });
  };
  Canvas.prototype.toggleAttrs = function (obj) {
    var tog = this.toggleBoxOf(obj);
    if (!tog) return null;
    var o = {};
    tog.attrs.forEach(function (a) {
      if (/^data-toggle-/.test(a[0])) o[a[0]] = a[1];
    });
    return { tog: tog, path: this.pathOf(tog), attrs: o };
  };
  Canvas.prototype.putToggleAttrs = function (t) {
    if (!t) return;
    var tog = this.live(t.tog, t.path),
      el = this.elOf.get(tog.cid);
    tog.attrs.filter(function (a) { return /^data-toggle-/.test(a[0]); }).forEach(function (a) {
      if (!(a[0] in t.attrs)) {
        tog.remove(a[0]);
        if (el) el.removeAttribute(a[0]);
      }
    });
    Object.keys(t.attrs).forEach(function (k) {
      tog.set(k, t.attrs[k]);
      if (el) el.setAttribute(k, t.attrs[k]);
    });
  };
  /**
   * A change of one object (button, icon, image…) and its parts, made by the inspector: fn(obj) changes attributes of
   * obj and its descendants. One step of the history (the children of its parent before / after), the switch data of
   * its box follows as for text edits (the shown option, or all while they read the same).
   */
  Canvas.prototype.objectChange = function (obj, label, fn, mergeKey) {
    if (this.editing) this.stopEdit();
    var target = obj.parent;
    if (!target) return false;
    var before = this.innerOf(target);
    this.markToggle(obj);
    var togBefore = this.toggleAttrs(obj);
    fn(obj);
    var after = this.innerOf(target);
    if (after === before) return false;
    this.syncToggle(obj);
    this.rerender(target);
    this.history.push(this.contentRecord(label, target, before, after, mergeKey ? 'obj:' + obj.cid + ':' + mergeKey : null, togBefore, this.toggleAttrs(obj)));
    if (this.o.onChange) this.o.onChange();
    return true;
  };
  /** A change inside one component (an object put into an empty cell): its content before / after, one step */
  Canvas.prototype.innerChange = function (target, label, fn) {
    if (this.editing) this.stopEdit();
    var before = this.innerOf(target),
      togBefore = this.toggleAttrs(target);
    var obj = fn(target);
    var after = this.innerOf(target);
    if (after === before) return false;
    if (obj && obj.nodeType === 1) this.syncToggle(obj);
    this.rerender(target);
    this.history.push(this.contentRecord(label, target, before, after, null, togBefore, this.toggleAttrs(target)));
    if (this.o.onChange) this.o.onChange();
    return true;
  };
  /** The components inside obj that a CSS selector picks on the canvas (null selector: obj itself) */
  Canvas.prototype.compsBySelector = function (obj, selector) {
    var el = this.elOf.get(obj.cid),
      self = this;
    if (!el) return [];
    if (!selector) return [obj];
    var out = [];
    try {
      Array.prototype.forEach.call(el.querySelectorAll(selector), function (n) {
        var c = self.compOf.get(n);
        if (c) out.push(c);
      });
    } catch (e) {
      return [obj];
    }
    return out;
  };
  /** A recorded change of the children of one component (text edits, toolbar commands). */
  // tog: switch data of the box before/after ({tog, attrs}), restored as it was, never computed again on undo
  Canvas.prototype.contentRecord = function (label, target, before, after, mergeKey, togBefore, togAfter) {
    var self = this,
      path = this.pathOf(target);
    var put = function (html, tog) {
      var tg = self.live(target, path);
      if (self.editing && self.editing.target === tg) self.stopEdit();
      tg.children.slice().forEach(function (ch) {
        tg.detach(ch);
      });
      E.parseFragment(html).forEach(function (ch) {
        tg.append(ch);
      });
      self.putToggleAttrs(tog);
      self.rerender(tg);
      if (self.o.onChange) self.o.onChange();
    };
    return {
      label: label,
      mergeKey: mergeKey,
      cid: target.cid,
      state: this.toggleBoxOf(target) ? this.state || null : null,
      before: before,
      after: after,
      togBefore: togBefore || null,
      togAfter: togAfter || null,
      undo: function () {
        put(this.before, this.togBefore);
      },
      redo: function () {
        put(this.after, this.togAfter);
      },
      merge: function (n) {
        this.after = n.after;
        this.togAfter = n.togAfter;
      },
    };
  };
  Canvas.prototype._openTyping = function () {
    var ed = this.editing;
    if (!ed || ed.group) return;
    this.markToggle(ed.comp);
    ed.group = { before: this.innerOf(ed.target), tog: this.toggleAttrs(ed.comp) };
  };
  Canvas.prototype._typed = function () {
    var ed = this.editing;
    if (!ed) return;
    if (!ed.group) this._openTyping();
    this._syncFromDom(ed.target, ed.el);
    this.syncToggle(ed.comp);
    var after = this.innerOf(ed.target);
    var label = (this.i18n.typing || 'Typing') + ' · ' + this.kindName(ed.comp.props.kind).toLowerCase();
    this.history.push(this.contentRecord(label, ed.target, ed.group.before, after, 'type:' + ed.target.cid, ed.group.tog, this.toggleAttrs(ed.comp)));
    this.relayout();
    if (this.o.onChange) this.o.onChange();
  };
  Canvas.prototype._closeTyping = function () {
    if (this.editing) this.editing.group = null;
  };

  /** A toolbar command on the text being edited, as one step of the history. */
  Canvas.prototype.command = function (label, fn) {
    var ed = this.editing;
    if (!ed) return;
    this._closeTyping();
    var before = this.innerOf(ed.target);
    this.markToggle(ed.comp);
    var togBefore = this.toggleAttrs(ed.comp);
    ed.el.focus();
    this._inCommand = true;
    try {
      fn(this.doc, this.win, ed.el);
    } finally {
      this._inCommand = false;
    }
    this._syncFromDom(ed.target, ed.el);
    var after = this.innerOf(ed.target);
    if (after !== before) {
      this.syncToggle(ed.comp);
      this.history.push(this.contentRecord(label, ed.target, before, after, null, togBefore, this.toggleAttrs(ed.comp)));
    }
    this.relayout();
    if (this.o.onChange) this.o.onChange();
  };
  Canvas.prototype.exec = function (cmd, value, label) {
    this.command(label || cmd, function (doc) {
      doc.execCommand('styleWithCSS', false, cmd === 'foreColor' || cmd === 'fontName');
      doc.execCommand(cmd, false, value === undefined ? null : value);
    });
  };
  Canvas.prototype.fontSize = function (size, label) {
    this.command(label, function (doc, win, el) {
      doc.execCommand('styleWithCSS', false, false);
      doc.execCommand('fontSize', false, '7');
      $$('font[size="7"]', el).forEach(function (f) {
        var s = doc.createElement('span');
        s.style.fontSize = size;
        while (f.firstChild) s.appendChild(f.firstChild);
        f.parentNode.replaceChild(s, f);
      });
    });
  };
  Canvas.prototype.currentLink = function () {
    var s = this.win.getSelection(),
      n = s && s.anchorNode;
    if (n && n.nodeType === 3) n = n.parentNode;
    return n && n.closest ? n.closest('a') : null;
  };
  Canvas.prototype.setLink = function (url, newWin, nofollow, label) {
    var self = this;
    if (!LINK_OK.test(url)) return false;
    this.command(label, function (doc, win, el) {
      var found = [];
      var a = self.currentLink();
      if (a) found.push(a);
      else {
        // Nothing selected (only the caret): the browser would insert the address as text; the whole text is linked
        var sel = doc.getSelection();
        if (!sel.rangeCount || sel.isCollapsed) {
          var all = doc.createRange();
          all.selectNodeContents(el);
          sel.removeAllRanges();
          sel.addRange(all);
        }
        var had = [].slice.call(el.querySelectorAll('a'));
        doc.execCommand('createLink', false, url);
        // one selection over several runs of text gives several links
        found = [].filter.call(el.querySelectorAll('a'), function (x) {
          return had.indexOf(x) < 0 || x.getAttribute('href') === url;
        });
      }
      found.forEach(function (x) {
        x.setAttribute('href', url);
        if (newWin) x.setAttribute('target', '_blank');
        else x.removeAttribute('target');
        if (nofollow) x.setAttribute('rel', 'nofollow');
        else x.removeAttribute('rel');
      });
    });
    return true;
  };
  Canvas.prototype.unlink = function (label) {
    this.command(label, function (doc) {
      doc.execCommand('unlink');
    });
  };

  /** An attribute of a component (tooltip title of a part, …) as one step of the history. */
  Canvas.prototype.setAttr = function (comp0, name, value, label, mergeKey) {
    var self = this,
      before = comp0.get(name),
      path = this.pathOf(comp0);
    var set = function (v) {
      var comp = self.live(comp0, path);
      if (v === null || v === '') comp.remove(name);
      else comp.set(name, v);
      var el = self.elOf.get(comp.cid);
      if (el) {
        if (v === null || v === '') el.removeAttribute(name);
        else el.setAttribute(name, v);
      }
      self.relayout();
      if (self.o.onChange) self.o.onChange();
    };
    if ((before || '') === (value || '')) return;
    set(value);
    this.history.push({
      label: label,
      mergeKey: mergeKey,
      before: before,
      after: value,
      undo: function () {
        set(this.before);
      },
      redo: function () {
        set(this.after);
      },
      merge: function (n) {
        this.after = n.after;
      },
    });
  };

  // ---------------------------------------------------------------- devices
  Canvas.prototype.setDevice = function (dev) {
    if (this.editing) this.stopEdit();
    this.device = dev;
    var st = this.o.stage,
      avail = this.o.scroll.clientWidth - (root.innerWidth < 1440 ? 48 : 96);
    st.className = 'stage dev-' + dev;
    var w = dev === 'phone' ? 410 : dev === 'tablet' ? 788 : Math.max(480, avail);
    st.style.width = w + 'px';
    var self = this;
    root.setTimeout(function () {
      self.relayout();
    }, 30);
    return w;
  };

  // ---------------------------------------------------------------- switch options on the canvas (PRO)
  // The canvas shows one option at a time (this.state). Every box (.ptsTog of a .ptsToggle part) keeps each option
  // in data-toggle-<key>; an edit writes the option shown (syncToggle). Showing another option puts that option's
  // object into every box, as the PRO front end does when a visitor switches. The table is saved with the default
  // option as its main HTML and as data-selected-key / data-old-key (the old editor saved the option it showed).
  function objOfBox(tog) {
    return (
      tog.elements().filter(function (c) {
        return c.type === 'element';
      })[0] || tog.find(function (c) { return c !== tog && c.type === 'element'; })
    );
  }
  Canvas.prototype.defaultKey = function () {
    return this.switchOpts().selected;
  };
  /** Put option `key` into the boxes of a tree (the model's, or a copy for the save) and mark it on the switch */
  Canvas.prototype._applyState = function (rootC, from, key) {
    var m = this.model,
      boxes = rootC.findAll(function (c) {
        return c.type === 'tog' && !!c.closest(function (p) { return p.type === 'part' && p.props.toggle; });
      });
    boxes.forEach(function (tog) {
      var obj = objOfBox(tog);
      if (!obj || !obj.parent) return;
      // the object shown now is kept as it is, with the option data it was shown for: shown again while that data
      // is the same, so only looking at another option changes nothing in the saved HTML. A box without data for
      // an option shows the same thing in it (the PRO front end leaves it as it is).
      if (from) {
        tog.__ptsView = tog.__ptsView || {};
        tog.__ptsView[from] = { obj: obj.clone(), raw: tog.get('data-toggle-' + from) };
      }
      var v = tog.__ptsView && tog.__ptsView[key],
        raw = tog.get('data-toggle-' + key);
      var next = v && v.raw === raw ? v.obj.clone() : raw !== null ? m.objectFor(tog, key) : null;
      if (!next) return;
      var parent = obj.parent,
        at = parent.children.indexOf(obj);
      parent.detach(obj);
      parent.insert(next, at);
    });
    var sw = rootC.find(function (c) {
      return c.type === 'switch';
    });
    if (sw) this._paintSwitch(sw, key);
  };
  /** The switch markup with option `key` chosen, as the old PRO editor / front end mark it (only what differs) */
  Canvas.prototype._paintSwitch = function (sw, key) {
    var self = this,
      on = this.param('switch_color_button_text'),
      off = this.param('switch_color_button_text_noactive');
    // the parts of the switch as they were for an option are kept, and put back exactly when it is chosen again
    var parts = sw.findAll(function (c) {
      return c !== sw && c.nodeType === 1 && ((c.hasClass && (c.hasClass('ptsSwitchButton') || c.hasClass('ptsSwitchButtonBackground'))) || c.tag === 'option' || (c.tag === 'input' && c.get('type') === 'radio'));
    });
    var cur = sw.get('data-old-key');
    sw.__ptsMarks = sw.__ptsMarks || {};
    if (cur && !sw.__ptsMarks[cur])
      sw.__ptsMarks[cur] = parts.map(function (c) {
        return c.attrs.map(function (x) {
          return [x[0], x[1]];
        });
      });
    var kept = sw.__ptsMarks[key];
    if (kept && kept.length === parts.length) {
      parts.forEach(function (c, i) {
        c.attrs = kept[i].map(function (x) {
          return [x[0], x[1]];
        });
      });
      if (cur !== key) sw.set('data-old-key', key);
      return;
    }
    if (sw.get('data-old-key') !== key) sw.set('data-old-key', key);
    var btns = sw.findAll(function (c) {
      return c.hasClass && c.hasClass('ptsSwitchButton');
    });
    var idx = 0;
    btns.forEach(function (b, i) {
      var sel = b.get('data-key') === key,
        was = b.hasClass('selected');
      if (sel) idx = i;
      if (sel === was) return;
      if (sel) b.addClass('selected');
      else b.removeClass('selected');
      var col = sel ? on : off;
      if (col) b.set('style', self._styleWith(b.get('style'), 'color', col));
    });
    var bg = sw.find(function (c) {
      return c.hasClass && c.hasClass('ptsSwitchButtonBackground');
    });
    if (bg && btns.length) {
      var want = (idx * 100) / btns.length,
        m = /(?:^|;)\s*left\s*:\s*(-?[\d.]+)%/.exec(bg.get('style') || '');
      if (!m || Math.abs(parseFloat(m[1]) - want) > 0.001) bg.set('style', this._styleWith(bg.get('style'), 'left', want + '%'));
    }
    sw.findAll(function (c) {
      return c.tag === 'option';
    }).forEach(function (o) {
      var sel = o.get('value') === key;
      if (sel && !o.has('selected')) o.set('selected', '');
      else if (!sel && o.has('selected')) o.remove('selected');
    });
    sw.findAll(function (c) {
      return c.tag === 'input' && c.get('type') === 'radio';
    }).forEach(function (r) {
      var sel = r.get('value') === key;
      if (sel && !r.has('checked')) r.set('checked', '');
      else if (!sel && r.has('checked')) r.remove('checked');
    });
  };
  Canvas.prototype._styleWith = function (style, prop, val) {
    var decl = String(style || '')
      .split(';')
      .map(function (d) {
        return d.trim();
      })
      .filter(function (d) {
        return d && d.split(':')[0].trim().toLowerCase() !== prop;
      });
    if (val !== null && val !== undefined && val !== '') decl.push(prop + ': ' + val);
    return decl.length ? decl.join('; ') + ';' : '';
  };
  /** The standard fonts a switch can take (no font is loaded for them) */
  Canvas.SWITCH_FONTS = ['Arial', 'Helvetica', 'Georgia', 'Tahoma', 'Verdana', 'Trebuchet MS', 'Times New Roman', 'Courier New'];
  /**
   * The css block "pts switch look" of the table: the shape, size, font and badge place of the switch (PRO, Switch tab),
   * from its settings; null when none is set (then the template's css alone styles it). The colours, border width and
   * spacing are written in the switch markup (_switchHtml).
   */
  Canvas.prototype.switchLookCss = function () {
    var self = this,
      v = function (k) {
        var x = self.param(k);
        return x === undefined || x === null ? '' : String(x);
      };
    var W = '#{{table.view_id}} .ptsSwitchWrapper',
      out = [];
    var r = parseInt(v('switch_radius'), 10);
    if (!isNaN(r) && r >= 0 && r <= 60) {
      out.push(W + ' .ptsSwitchContent, ' + W + ' select { border-radius: ' + r + 'px; }');
      out.push(W + ' .ptsSwitchButton.selected, ' + W + ' .ptsSwitchButtonBackground { border-radius: ' + Math.max(0, r - 3) + 'px; }');
    }
    var size = { s: [42, 14, '6px 12px', 280], m: [54, 16, '10px 10px', 350], l: [64, 18, '12px 18px', 400] }[v('switch_size')];
    if (size) {
      out.push(W + ' .ptsSwitchContent { height: ' + size[0] + 'px; min-width: ' + size[3] + 'px; }');
      out.push(W + ' .ptsSwitchButton { font-size: ' + size[1] + 'px; padding: ' + size[2] + '; }');
      out.push(W + ' select { font-size: ' + size[1] + 'px; padding: ' + size[2] + '; height: auto; }');
      out.push(W + ', ' + W + ' .ptsSwitchHeader { font-size: ' + size[1] + 'px; }');
    }
    var font = v('switch_font');
    if (Canvas.SWITCH_FONTS.indexOf(font) >= 0) out.push(W + ', ' + W + ' .ptsSwitchButton, ' + W + ' select, ' + W + ' .ptsSwitchHeader { font-family: "' + font + '", sans-serif; }');
    var wt = v('switch_font_weight');
    if (wt === 'normal' || wt === 'bold') out.push(W + ' .ptsSwitchButton, ' + W + ' select, ' + W + ' .ptsSwitchHeader { font-weight: ' + wt + '; }');
    if (v('switch_save_place') === 'top') {
      out.push(W + ' .ptsSwitchContent, ' + W + ' .ptsSwitchButton { overflow: visible; }');
      out.push(W + ' .ptsSwitchButton .ptsSwitchSave { position: absolute; top: -10px; right: 6px; margin: 0; box-shadow: 0 2px 6px rgba(0, 0, 0, 0.18); }');
    }
    return out.length ? out.join('\n') : null;
  };
  /**
   * The switch markup as the old PRO editor builds it (admin.pro.tables.js generateToggleHandlerHtml), for option
   * `key` chosen, from the settings: the same strings, so the PRO front end reads it as before.
   */
  // a colour of a newer template: one of its CSS variables (its palettes change them), e.g. var(--pt-acc)
  var PT_VAR = /^var\(--pt-[a-z0-9-]{1,32}\)$/;
  Canvas.prototype._switchHtml = function (key) {
    var so = this.switchOpts();
    if (!so.options.length) return '';
    var self = this,
      v = function (k, def) {
        var x = self.param(k);
        return x === undefined || x === null || String(x) === '' ? def : String(x);
      },
      esc = function (x) {
        return String(x).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
      };
    var type = v('switch_type', 'dropdown'),
      align = v('switch_align', 'center'),
      text = v('switch_text', ''),
      border = v('switch_color_border', 'black'),
      // as the old editor: its colour field started at #b7b7b7 (black under black text made the chosen option unreadable)
      button = v('switch_color_button', '#b7b7b7'),
      btnText = v('switch_color_button_text', 'black'),
      btnOff = v('switch_color_button_text_noactive', 'black');
    // the styling of PRO (Switch tab, Look): written inline like the colours; without them the markup is as before
    var colourOr = function (k) {
        var x = v(k, '');
        return /^#[0-9a-f]{3}([0-9a-f]{3})?$/i.test(x) || /^rgba?\([\d\s.,%]+\)$/i.test(x) || PT_VAR.test(x) ? x : '';
      },
      intIn = function (k, def, min, max) {
        var n = parseInt(v(k, ''), 10);
        return isNaN(n) || n < min || n > max ? def : n;
      };
    var bg = colourOr('switch_color_bg'),
      bw = intIn('switch_border_width', 1, 0, 8),
      mt = intIn('switch_margin_top', 15, 0, 200),
      mb = intIn('switch_margin_bottom', 15, 0, 200),
      margins = 'margin-bottom: ' + mb + 'px; margin-top: ' + mt + 'px;',
      bgDecl = bg ? ' background: ' + esc(bg) + ';' : '';
    var idx = 0;
    so.options.forEach(function (o, i) {
      if (o.key === key) idx = i;
    });
    // the "Save X%" badge of an option: a span inside its button (a click on it is a click on the button)
    var saveColor = v('switch_save_color', '#16a34a');
    if (!/^#[0-9a-f]{3}([0-9a-f]{3})?$/i.test(saveColor) && !PT_VAR.test(saveColor)) saveColor = '#16a34a';
    var saveText = v('switch_save_text_color', '#ffffff');
    if (!/^#[0-9a-f]{3}([0-9a-f]{3})?$/i.test(saveText) && !PT_VAR.test(saveText)) saveText = '#ffffff';
    var save = function (o) {
      return o.save ? ' <span class="ptsSwitchSave" style="background-color: ' + saveColor + '; color: ' + saveText + ';">' + esc(o.save) + '</span>' : '';
    };
    var head = text ? '<div class="ptsSwitchHeader" style="font-size: 18px; margin-bottom: 5px; margin-top: 5px; font-weight: bold; color: black; padding: 0px 15px;">' + esc(text) + '</div>' : '';
    // "Keep the same height when switching options": read by the PRO front end (older PRO ignores it)
    var same = v('switch_same_height', '0') === '1' ? ' data-same-height="1"' : '';
    var wrap = function (style, inner) {
      return '<div class="ptsSwitchWrapper" data-old-key="' + esc(key) + '" data-selected-key="' + esc(so.selected) + '" data-switch-type="' + esc(type) + '"' + same + ' style="' + style + '">' + head + inner + '</div>';
    };
    if (type === 'radiobutton') {
      return wrap(
        'width: 100%; ' + margins + ' color: ' + esc(btnText) + '; text-align: ' + esc(align) + ';',
        so.options
          .map(function (o) {
            return '<input type="radio" autocomplete="off" name="radio_options" style="margin-left: 10px;" value="' + esc(o.key) + '" ' + (o.key === key ? 'checked' : '') + ' > ' + esc(o.name) + save(o);
          })
          .join(''),
      );
    }
    if (type === 'togglebutton') {
      var one = 100 / so.options.length;
      var btns = so.options
        .map(function (o, i) {
          var sel = o.key === key;
          return '<div class="ptsSwitchButton ' + (sel ? 'selected' : '') + '" data-number="' + i + '" data-key="' + esc(o.key) + '" style="text-align: center; color: ' + esc(sel ? btnText : btnOff) + '; width: ' + one + '%;">' + esc(o.name) + save(o) + '</div>';
        })
        .join('');
      btns += '<div class="ptsSwitchButtonBackground" style="width:' + one + '%; left: ' + idx * one + '%; background: ' + esc(button) + ';"></div>';
      return wrap(margins + ' text-align: ' + esc(align) + ';', '<div class="ptsSwitchContent" style="color: ' + esc(btnOff) + '; border: ' + bw + 'px solid ' + esc(border) + ';' + bgDecl + '">' + btns + '</div>');
    }
    return wrap(
      'text-align: ' + esc(align) + '; ' + margins,
      '<select autocomplete="off" style="width: 230px; border: ' + bw + 'px solid ' + esc(border) + '; color: ' + esc(btnText) + ';' + bgDecl + '">' +
        so.options
          .map(function (o) {
            return '<option value="' + esc(o.key) + '" ' + (o.key === key ? 'selected' : '') + ' >' + esc(o.name) + (o.save ? ' (' + esc(o.save) + ')' : '') + '</option>';
          })
          .join('') +
        '</select>',
    );
  };
  /**
   * Change the switch (Toggle tab): settings, then, as the old PRO editor: every box gets data for every option
   * (from what it shows: createDataAttrForToggleData), data of removed options goes, the switch markup is built
   * again at the top or bottom of the table (hidden, markup kept, when the switch is off). One step of the history.
   */
  Canvas.prototype.setSwitch = function (changes, label) {
    var self = this;
    return this.structure(label, function (model) {
      Object.keys(changes).forEach(function (k) {
        var cur = self.params[k] && typeof self.params[k] === 'object' ? self.params[k] : {};
        var n = {};
        Object.keys(cur).forEach(function (x) {
          n[x] = cur[x];
        });
        if (changes[k] === null) delete self.params[k];
        else {
          n.val = String(changes[k]);
          self.params[k] = n;
        }
      });
      self._rebuildSwitch(model);
    });
  };
  /**
   * Inside a step: every box gets data for every option of the settings, data of other options goes, and the switch
   * markup is built again from the settings (setSwitch; a change of template, which keeps the table's options).
   */
  Canvas.prototype._rebuildSwitch = function (model) {
    var self = this;
    var so = self.switchOpts(),
      keys = so.options.map(function (o) {
        return o.key;
      });
    var state = keys.indexOf(self.state) >= 0 ? self.state : so.selected;
    model.toggleBoxes().forEach(function (tog) {
      var obj = objOfBox(tog);
      keys.forEach(function (k) {
        if (obj && !tog.has('data-toggle-' + k)) model.setState(tog, k, obj);
      });
      tog.attrs = tog.attrs.filter(function (a) {
        var m = /^data-toggle-(.+)$/.exec(a[0]);
        return !m || keys.indexOf(m[1]) >= 0;
      });
    });
    var cont = model.root.find(function (c) {
      return c.type === 'container';
    });
    var old = model.switchBox();
    if (!cont || !keys.length) {
      if (old && !keys.length) old.parent.detach(old);
      self.state = null;
      if (self.o.onState) self.o.onState(null);
      return;
    }
    // its css block (shape, size, font, badge place) follows its settings
    var look = self.switchLookCss();
    if (look !== null || self._tagRe('pts switch look').test(self.css || '')) self.css = self.cssWithTagged('pts switch look', look);
    var html = self._switchHtml(state);
    var fresh = E.parseFragment(html).filter(function (c) {
      return c.nodeType === 1;
    })[0];
    if (old) old.parent.detach(old);
    if (self.param('enable_switch_toggle') !== '1') fresh.addClass('ptsHidden');
    else fresh.addClass('ptsShow');
    if (self.param('switch_position') === 'bottom') cont.append(fresh);
    else cont.insert(fresh, 0);
    if (state !== self.state && self.state) self._applyState(model.root, self.state, state);
    self.state = state;
    // the options bar of the toolbar follows (a template without a switch of its own has one again now)
    if (self.o.onState) self.o.onState(state);
  };
  /** Show option `key` on the canvas (a view, not a step of the history) */
  Canvas.prototype.showState = function (key) {
    var so = this.switchOpts();
    if (!key || !so.options.some(function (o) { return o.key === key; })) return false;
    var cur = this.state || this.shownKey();
    if (key === cur) return false;
    if (this.editing) this.stopEdit();
    var selPath = this.sel && this.sel.comp ? { type: this.sel.type, path: this.pathOf(this.sel.comp) } : null;
    this._applyState(this.model.root, cur, key);
    this.state = key;
    if (selPath && selPath.path) {
      var c = this.compAtPath(selPath.path);
      var s = c ? this.selectionFor(c) : null;
      this.sel = s && s.type === selPath.type ? s : null;
    }
    this.scheduleReload();
    if (this.o.onState) this.o.onState(key);
    if (this.o.onSelect) this.o.onSelect(this.sel);
    return true;
  };
  /** The HTML to save (old format), from the model: the default option as the main HTML. */
  Canvas.prototype.serialize = function () {
    if (this.editing) this._syncFromDom(this.editing.target, this.editing.el);
    var def = this.defaultKey();
    var sw = this.model.switchBox();
    if (!def || !sw || (this.state === def && sw.get('data-selected-key') === def && sw.get('data-old-key') === def)) return E.serialize(this.model);
    var copy = Object.create(this.model);
    copy.root = this.model.root.clone();
    // the clone keeps no hidden views of the boxes: give them back for the copy
    var orig = this.model.root.findAll(function (c) { return c.type === 'tog'; }),
      cl = copy.root.findAll(function (c) { return c.type === 'tog'; });
    orig.forEach(function (t, i) {
      if (t.__ptsView && cl[i]) cl[i].__ptsView = t.__ptsView;
    });
    if (this.state !== def) this._applyState(copy.root, this.state, def);
    var csw = copy.root.find(function (c) { return c.type === 'switch'; });
    if (csw && sw.__ptsMarks) csw.__ptsMarks = sw.__ptsMarks;
    if (csw) {
      this._paintSwitch(csw, def);
      if (csw.get('data-selected-key') !== def) csw.set('data-selected-key', def);
    }
    return E.serialize(copy);
  };

  /** The content as the canvas shows it (no Twig blocks, real view id): the session backup. */
  Canvas.prototype.serializeView = function () {
    if (this.editing) this._syncFromDom(this.editing.target, this.editing.el);
    return E.serialize(this.model, { twig: false, restoreViewId: false });
  };

  root.PtsCanvas = {
    create: function (opts) {
      return new Canvas(opts);
    },
    // for the round trip test (roundtrip/rt.js --canvas): the save of the canvas without a page
    proto: Canvas.prototype,
    SWITCH_FONTS: Canvas.SWITCH_FONTS,
  };
})(window);
