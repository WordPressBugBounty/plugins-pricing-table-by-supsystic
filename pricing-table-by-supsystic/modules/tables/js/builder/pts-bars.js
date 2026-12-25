/**
 * Pricing Tables builder — tools around the plans and rows on the canvas (the approved mockup):
 * - the plans strip above the canvas: a tab for every plan, the full bar (drag, name, duplicate, settings, delete)
 *   for the plan under the pointer or selected; it never covers the table;
 * - the row bar in the left margin (drag, add below, delete), "+" under the last row, "Add plan" after the last plan;
 * - dragging a plan or a row to another place (a line shows where it goes);
 * - the width by mouse at the right edge of a plan: the plugin gives every plan the same width (its front end sets
 *   them), so the handle changes the setting behind it — "Plan width" (col_width) or, with the width set by the
 *   table, the table width in the same proportion.
 *   PtsBars.create({ canvas, i18n, el: { strip, colBar, spots } }) → { render() }
 */
(function (root) {
  'use strict';
  function esc(s) {
    return String(s === null || s === undefined ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function $(s, r) {
    return (r || document).querySelector(s);
  }

  function Bars(o) {
    this.o = o;
    this.cv = o.canvas;
    this.T = o.i18n || {};
    this.col = null; // plan the bar is for
    this.cell = null; // row cell the row bar is for
    this.over = false; // pointer over the table
    this.drag = null;
    this._bind();
  }
  Bars.prototype.t = function (k, f) {
    return (this.T.bars && this.T.bars[k]) || f;
  };
  Bars.prototype.planOf = function (s) {
    if (!s || !s.comp) return null;
    var c = s.comp.closest(function (x) {
      return x.type === 'column';
    });
    return c && c.props.kind === 'plan' ? c : null;
  };
  Bars.prototype.cellOf = function (s) {
    if (!s || !s.comp) return null;
    var c = s.comp.closest(function (x) {
      return x.type === 'cell';
    });
    if (!c || !c.parent || c.parent.type !== 'part' || c.parent.props.part !== 'rows') return null;
    return c;
  };
  Bars.prototype.rowIndex = function (cell) {
    var col = cell.closest(function (x) {
      return x.type === 'column';
    });
    // the row the cell starts on (the same as its place unless the table has merged cells)
    return col ? this.cv.rowStart(cell) : -1;
  };
  /** Plans laid out one under another (phone, horizontal tables): no tabs, no width handle */
  Bars.prototype.stacked = function () {
    var cv = this.cv,
      ps = cv.model.plans()
        .map(function (p) {
          return cv.elOf.get(p.cid);
        })
        .filter(function (e) {
          return e && e.offsetWidth;
        });
    if (ps.length < 2) return false;
    return Math.abs(ps[0].getBoundingClientRect().left - ps[1].getBoundingClientRect().left) < 2;
  };
  /** From the canvas hover / selection (kept a moment when the pointer goes to the bars, which are outside the page) */
  Bars.prototype.track = function () {
    var cv = this.cv,
      self = this;
    var hc = this.planOf(cv.hover),
      hr = this.cellOf(cv.hover);
    if (cv.hover) {
      clearTimeout(this._leaveT);
      this.col = hc || this.col;
      this.cell = hr;
      this.over = true;
      if (!hc && cv.hover.type === 'switch') this.col = null;
    } else if (!this._onBars && !this._leaveT) {
      this._leaveT = setTimeout(function () {
        self._leaveT = null;
        if (self._onBars || self.drag) return;
        self.col = null;
        self.cell = null;
        self.over = false;
        self.render();
      }, 450);
    }
    if (this.col && !cv.attached(this.col)) this.col = null;
    if (this.cell && !cv.attached(this.cell)) this.cell = null;
  };
  Bars.prototype.render = function () {
    var cv = this.cv,
      el = this.o.el,
      sp = el.spots;
    if (!cv.doc || !cv.model) return;
    this.track();
    var selPlan = cv.sel && cv.sel.type === 'col' && cv.sel.comp.props.kind === 'plan' && cv.attached(cv.sel.comp) ? cv.sel.comp : null;
    var bar = this.drag || cv.editing ? null : this.col || selPlan;
    this._bar = bar;
    var stacked = this.stacked();
    // plans strip
    var strip = el.strip,
      cb = el.colBar,
      sr = strip.getBoundingClientRect(),
      f = cv.o.iframe.getBoundingClientRect();
    var plans = cv.model.plans();
    var pos = function (p) {
      var e = cv.elOf.get(p.cid);
      if (!e) return null;
      var r = e.getBoundingClientRect();
      return { x: f.left + r.left - sr.left, w: r.width };
    };
    var html = '';
    if (!stacked && !this.drag)
      plans.forEach(function (p, i) {
        if (p === bar) return;
        var q = pos(p);
        if (!q || q.w < 20) return;
        var w = Math.min(q.w - 10, 150);
        html += '<button type="button" class="ptab" data-ptab="' + i + '" style="left:' + (q.x + q.w / 2 - w / 2) + 'px;width:' + w + 'px">' + esc(cv.planName(p)) + '</button>';
      });
    Array.prototype.slice.call(strip.querySelectorAll('.ptab')).forEach(function (n) {
      n.parentNode.removeChild(n);
    });
    strip.insertAdjacentHTML('beforeend', html);
    $('.ps-hint', strip).style.display = bar || (!stacked && plans.length) ? 'none' : '';
    if (bar && pos(bar)) {
      var q = pos(bar);
      cb.style.display = 'flex';
      $('.colbar-t', cb).textContent = cv.planName(bar);
      $('[data-col=del]', cb).style.display = plans.length > 1 ? '' : 'none';
      var w = cb.offsetWidth;
      cb.style.left = Math.max(4, Math.min(sr.width - w - 4, q.x + q.w / 2 - w / 2)) + 'px';
    } else cb.style.display = 'none';
    // width handle
    var rz = $('#ptsColRz', sp);
    var be = bar ? cv.elOf.get(bar.cid) : null;
    if (be && !stacked) {
      var cr = cv.rectOf(be);
      rz.style.display = 'block';
      rz.style.left = cr.r - 6 + 'px';
      rz.style.top = cr.y + 'px';
      rz.style.height = cr.h + 'px';
    } else if (!this._resizing) rz.style.display = 'none';
    // row bar, add row, add plan
    var rb = $('#ptsRowBar', sp),
      ac = $('#ptsAddCol', sp),
      ar = $('#ptsAddRow', sp);
    var first = cv.model.columns()[0],
      fe = first ? cv.elOf.get(first.cid) : null;
    var ce = this.cell && !this.drag && !cv.editing ? cv.elOf.get(this.cell.cid) : null;
    if (ce && fe) {
      var fr = cv.rectOf(fe),
        rr = cv.rectOf(ce);
      rb.style.display = 'flex';
      rb.style.left = fr.x - 32 + 'px';
      rb.style.top = rr.y + rr.h / 2 - 33 + 'px';
      var rows = plans[0] ? cv.rowsOf(plans[0]).length : 0;
      $('[data-row=del]', rb).style.display = rows > 1 ? '' : 'none';
    } else rb.style.display = 'none';
    var last = plans[plans.length - 1],
      le = last ? cv.elOf.get(last.cid) : null;
    if (this.over && le && !this.drag && !cv.editing) {
      var lr = cv.rectOf(le);
      ac.style.display = 'flex';
      if (stacked) {
        ac.classList.add('below');
        ac.style.left = lr.x + 'px';
        ac.style.top = lr.b + 6 + 'px';
        ac.style.width = Math.min(lr.w, 260) + 'px';
        ac.style.height = '';
      } else {
        ac.classList.remove('below');
        ac.style.left = lr.r + 6 + 'px';
        ac.style.top = lr.y + 'px';
        ac.style.height = Math.min(lr.h, 260) + 'px';
        ac.style.width = '';
      }
      var lc = cv.rowsOf(this.cell ? this.cell.closest(function (x) { return x.type === 'column'; }) : last);
      var onLast = this.cell && lc.indexOf(this.cell) === lc.length - 1;
      if (onLast && fe && ce) {
        var lcr = cv.rectOf(ce),
          fr2 = cv.rectOf(fe);
        ar.style.display = 'block';
        ar.style.left = fr2.x - 30 + 'px';
        ar.style.top = lcr.y + lcr.h / 2 + 40 + 'px';
      } else ar.style.display = 'none';
    } else {
      ac.style.display = 'none';
      ar.style.display = 'none';
    }
  };
  // ---------------------------------------------------------------- drag a plan or a row
  Bars.prototype.startDrag = function (kind, ev) {
    var self = this,
      cv = this.cv,
      sp = this.o.el.spots;
    var item = kind === 'col' ? this._bar : this.cell;
    if (!item) return;
    ev.preventDefault();
    this.drag = { kind: kind, item: item };
    var layer = document.createElement('div');
    layer.style.cssText = 'position:fixed;inset:0;z-index:90;cursor:grabbing';
    document.body.appendChild(layer);
    var dl = $('#ptsDropLine', sp),
      target = null;
    var stacked = this.stacked();
    this.render();
    var move = function (e) {
      var f = cv.o.iframe.getBoundingClientRect(),
        x = e.clientX - f.left,
        y = e.clientY - f.top;
      dl.style.display = 'none';
      target = null;
      if (kind === 'col') {
        var ps = cv.model.plans(),
          to = ps.length;
        for (var i = 0; i < ps.length; i++) {
          var r = cv.elOf.get(ps[i].cid).getBoundingClientRect();
          if (stacked ? y < r.top + r.height / 2 : x < r.left + r.width / 2) {
            to = i;
            break;
          }
        }
        target = to;
        var ref = cv.rectOf(cv.elOf.get((ps[to] || ps[ps.length - 1]).cid));
        dl.style.display = 'block';
        if (stacked) {
          dl.className = 'dropline h';
          dl.style.left = ref.x + 'px';
          dl.style.width = ref.w + 'px';
          dl.style.top = (ps[to] ? ref.y - 3 : ref.b + 1) + 'px';
          dl.style.height = '3px';
        } else {
          dl.className = 'dropline';
          dl.style.left = (ps[to] ? ref.x - 3 : ref.r + 1) + 'px';
          dl.style.top = ref.y + 'px';
          dl.style.height = ref.h + 'px';
          dl.style.width = '';
        }
      } else {
        var col = item.closest(function (c) { return c.type === 'column'; }),
          cells = cv.rowsOf(col),
          to2 = cells.length - 1;
        for (var j = 0; j < cells.length; j++) {
          var cr = cv.elOf.get(cells[j].cid).getBoundingClientRect();
          if (y < cr.top + cr.height / 2) {
            to2 = j;
            break;
          }
        }
        target = to2;
        var from = cells.indexOf(item);
        var rr = cv.rectOf(cv.elOf.get(cells[to2].cid)),
          wrapEl = cv.doc.querySelector('.ptsColsWrapper'),
          wr = wrapEl ? cv.rectOf(wrapEl) : rr;
        dl.className = 'dropline h';
        dl.style.display = 'block';
        dl.style.left = wr.x + 'px';
        dl.style.width = wr.w + 'px';
        dl.style.top = (to2 > from ? rr.b : rr.y - 2) + 'px';
        dl.style.height = '3px';
      }
    };
    var up = function () {
      document.removeEventListener('pointermove', move);
      document.removeEventListener('pointerup', up);
      layer.parentNode.removeChild(layer);
      dl.style.display = 'none';
      self.drag = null;
      if (target !== null) {
        if (kind === 'col') cv.movePlanTo(item, target, self.t('movePlan', 'Move plan'));
        else cv.moveRowTo(self.rowIndex(item), target, self.t('moveRow', 'Move row'));
      }
      self.render();
    };
    document.addEventListener('pointermove', move);
    document.addEventListener('pointerup', up);
  };
  // ---------------------------------------------------------------- width by mouse
  Bars.prototype.startResize = function (ev) {
    var self = this,
      cv = this.cv,
      sp = this.o.el.spots,
      col = this._bar;
    if (!col) return;
    var ce = cv.elOf.get(col.cid);
    if (!ce) return;
    ev.preventDefault();
    var byTable = (cv.param('calc_width') || 'col') === 'table';
    var x0 = ev.clientX,
      w0 = ce.getBoundingClientRect().width,
      cols = cv.model.columns().map(function (c) {
        return cv.elOf.get(c.cid);
      }).filter(Boolean),
      befores = cols.map(function (e) {
        return e.style.width;
      });
    var tip = $('#ptsTipSize', sp),
      rz = $('#ptsColRz', sp);
    var layer = document.createElement('div');
    layer.style.cssText = 'position:fixed;inset:0;z-index:90;cursor:col-resize';
    document.body.appendChild(layer);
    this._resizing = true;
    rz.classList.add('on');
    var w = w0;
    var move = function (e) {
      w = Math.max(60, Math.min(1600, w0 + e.clientX - x0));
      // a preview on the canvas: every plan gets the width, as the front end gives it
      cols.forEach(function (c) {
        c.style.width = w + 'px';
      });
      var r = cv.rectOf(ce);
      tip.style.display = 'block';
      tip.textContent = Math.round(w) + ' px · ' + self.t('allPlans', 'all plans');
      tip.style.left = r.r + 10 + 'px';
      tip.style.top = r.y + 40 + 'px';
      rz.style.left = r.r - 6 + 'px';
    };
    var up = function () {
      document.removeEventListener('pointermove', move);
      document.removeEventListener('pointerup', up);
      layer.parentNode.removeChild(layer);
      tip.style.display = 'none';
      rz.classList.remove('on');
      self._resizing = false;
      cols.forEach(function (c, i) {
        c.style.width = befores[i];
      });
      if (Math.abs(w - w0) < 1) return self.render();
      var params = {};
      if (byTable) {
        var tw = parseFloat(cv.param('table_width')) || 100,
          measure = cv.param('table_width_measure') || '%';
        var nw = (tw * w) / w0;
        params.table_width = String(measure === '%' ? Math.min(100, Math.round(nw)) : Math.round(nw));
      } else params.col_width = String(Math.round(w));
      cv.change({ params: params }, self.t('planWidth', 'Plan width'));
      if (self.o.onParams) self.o.onParams();
      self.render();
    };
    document.addEventListener('pointermove', move);
    document.addEventListener('pointerup', up);
  };
  Bars.prototype._bind = function () {
    var self = this,
      cv = this.cv,
      el = this.o.el;
    var keep = function (n) {
      n.addEventListener('mouseenter', function () {
        self._onBars = true;
        clearTimeout(self._leaveT);
        self._leaveT = null;
      });
      n.addEventListener('mouseleave', function () {
        self._onBars = false;
        self.track();
      });
    };
    [el.colBar, $('#ptsRowBar', el.spots), $('#ptsAddCol', el.spots), $('#ptsAddRow', el.spots), $('#ptsColRz', el.spots)].forEach(keep);
    el.colBar.addEventListener('pointerdown', function (e) {
      if (e.target.closest('[data-col=drag]')) self.startDrag('col', e);
    });
    el.colBar.addEventListener('click', function (e) {
      var b = e.target.closest('[data-col]'),
        col = self._bar;
      if (!b || !col) return;
      var a = b.getAttribute('data-col');
      if (a === 'dup') cv.addPlan(col, self.t('duplicatePlan', 'Duplicate plan'));
      else if (a === 'del') cv.deletePlan(col, self.t('deletePlan', 'Delete plan'));
      else if (a === 'settings') cv.select({ type: 'col', comp: col });
    });
    el.strip.addEventListener('click', function (e) {
      var b = e.target.closest('[data-ptab]');
      if (!b) return;
      var p = cv.model.plans()[+b.getAttribute('data-ptab')];
      if (p) {
        cv.select({ type: 'col', comp: p });
        if (cv.scrollTo) cv.scrollTo(p);
      }
    });
    var rb = $('#ptsRowBar', el.spots);
    rb.addEventListener('pointerdown', function (e) {
      if (e.target.closest('[data-row=drag]')) self.startDrag('row', e);
    });
    rb.addEventListener('click', function (e) {
      var b = e.target.closest('[data-row]');
      if (!b || !self.cell) return;
      var a = b.getAttribute('data-row'),
        i = self.rowIndex(self.cell);
      if (a === 'add')
        root.PtsAddChoice(b, self.T.add, function (empty) {
          cv.addRow(i, true, self.t('addRow', 'Add row'), empty);
        });
      else if (a === 'del') cv.deleteRow(i, self.t('deleteRow', 'Delete row'));
    });
    $('#ptsAddCol', el.spots).addEventListener('click', function (e) {
      root.PtsAddChoice(e.currentTarget, self.T.add, function (empty) {
        cv.addPlan(null, self.t('addPlan', 'Add plan'), empty);
      });
    });
    $('#ptsAddRow', el.spots).addEventListener('click', function (e) {
      root.PtsAddChoice(e.currentTarget, self.T.add, function (empty) {
        cv.addRow(null, true, self.t('addRow', 'Add row'), empty);
      });
    });
    $('#ptsColRz', el.spots).addEventListener('pointerdown', function (e) {
      self.startResize(e);
    });
  };

  root.PtsBars = {
    create: function (o) {
      return new Bars(o);
    },
  };
  /** "+" for a plan or a row: a small menu, Copy (the default, Enter) or Empty (stage 6). pick(empty) */
  root.PtsAddChoice = function (anchor, texts, pick) {
    var old = document.querySelector('.ptsAddChoice');
    if (old) old.__close();
    var t = function (k, d) {
      return (texts && texts[k]) || d;
    };
    var m = document.createElement('div');
    m.className = 'ptsAddChoice';
    m.setAttribute('role', 'menu');
    var item = function (empty, icon, label, sub) {
      var b = document.createElement('button');
      b.type = 'button';
      b.setAttribute('role', 'menuitem');
      b.innerHTML = '<i class="fa ' + icon + '"></i><span><b></b><small></small></span>';
      b.querySelector('b').textContent = label;
      b.querySelector('small').textContent = sub;
      b.addEventListener('click', function (e) {
        e.stopPropagation();
        close();
        pick(empty);
      });
      return b;
    };
    m.appendChild(item(false, 'fa-clone', t('addCopy', 'Copy'), t('addCopySub', 'Same texts and look')));
    m.appendChild(item(true, 'fa-file-o', t('addEmpty', 'Empty'), t('addEmptySub', 'Same look, short placeholder texts')));
    document.body.appendChild(m);
    var r = anchor.getBoundingClientRect();
    var x = Math.min(r.left, window.innerWidth - m.offsetWidth - 8),
      y = r.bottom + 4;
    if (y + m.offsetHeight > window.innerHeight - 8) y = Math.max(8, r.top - m.offsetHeight - 4);
    m.style.left = Math.max(8, x) + 'px';
    m.style.top = y + 'px';
    m.querySelector('button').focus();
    var onDoc = function (e) {
      if (!m.contains(e.target)) close();
    };
    var onKey = function (e) {
      if (e.key === 'Escape') close();
    };
    function close() {
      document.removeEventListener('pointerdown', onDoc, true);
      document.removeEventListener('keydown', onKey, true);
      if (m.parentNode) m.parentNode.removeChild(m);
    }
    m.__close = close;
    setTimeout(function () {
      document.addEventListener('pointerdown', onDoc, true);
      document.addEventListener('keydown', onKey, true);
    }, 0);
  };
})(window);
