/**
 * Pricing Tables builder — the Structure tab: the table as a tree (switch, plans, their parts, rows, objects).
 * A click selects on the canvas and scrolls to it; plans and rows can be duplicated and deleted from here (the same
 * commands as the plan / row panels, one step of the history each); rows and the objects of a cell move up and down
 * with the arrows.
 *   PtsTree.create({ canvas, i18n, el }) → { render() }
 */
(function (root) {
  'use strict';
  function esc(s) {
    return String(s === null || s === undefined ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  var KIND_ICON = { txt: 'fa-font', btn: 'fa-hand-pointer-o', icon: 'fa-star-o', img: 'fa-picture-o', video: 'fa-youtube-play', texticon: 'fa-check-square-o', pay: 'fa-credit-card', list: 'fa-list-ul', price: 'fa-usd', divider: 'fa-minus', spacer: 'fa-arrows-v', html: 'fa-code' };
  var PART_ICON = { header: 'fa-header', desc: 'fa-usd', rows: 'fa-list', footer: 'fa-hand-pointer-o' };

  function Tree(o) {
    this.o = o;
    this.canvas = o.canvas;
    this.T = o.i18n || {};
    this.el = o.el;
    this.open = {}; // node key → true / false (opened or closed by hand)
    this.map = {};
    this._bind();
  }
  Tree.prototype.t = function (k, f) {
    return (this.T.tree && this.T.tree[k]) || this.T[k] || f;
  };
  /** The outermost objects inside a part (an object inside an object belongs to it) */
  Tree.prototype.objectsIn = function (part) {
    var out = [];
    var walk = function (c) {
      c.elements().forEach(function (x) {
        if (x.type === 'element') out.push(x);
        else walk(x);
      });
    };
    walk(part);
    return out;
  };
  Tree.prototype.build = function () {
    var cv = this.canvas,
      m = cv.model,
      self = this,
      n = 0;
    this.map = {};
    var reg = function (node) {
      node.id = 't' + ++n;
      self.map[node.id] = node;
      return node;
    };
    var objNodes = function (part, key) {
      return self.objectsIn(part).map(function (ob, i) {
        var el = cv.elOf.get(ob.cid);
        var txt = (el ? (el.innerText || '').trim().split('\n')[0] : ob.text() || '').replace(/\s+/g, ' ').trim();
        return reg({ key: key + '/o' + i, sel: { type: 'obj', comp: ob }, icon: KIND_ICON[ob.props.kind] || 'fa-square-o', label: cv.kindName(ob.props.kind || 'txt'), sub: txt.slice(0, 26), obj: ob });
      });
    };
    var rootNode = reg({ key: 'table', sel: null, icon: 'fa-table', label: this.t('table', 'Table'), kids: [], fixedOpen: true });
    var sw = m.switchBox();
    if (sw) {
      var so = m.switchOptions();
      rootNode.kids.push(
        reg({
          key: 'switch',
          sel: { type: 'switch', comp: sw },
          icon: 'fa-toggle-on',
          label: this.t('switchName', 'Switch'),
          sub: so.options
            .map(function (x) {
              return x.name || x.key;
            })
            .join(' / '),
        }),
      );
    }
    var plans = m.plans();
    m.columns().forEach(function (col) {
      var isDesc = col.props.kind === 'desc',
        ci = plans.indexOf(col),
        key = isDesc ? 'desc' : 'p' + ci;
      var parts = col
        .findAll(function (c) {
          return c.type === 'part' && c.closest(function (p) { return p.type === 'column'; }) === col;
        })
        .map(function (p) {
          var pk = key + '/' + p.props.part;
          if (p.props.part === 'rows') {
            var rows = cv.rowsOf(col).map(function (cell, ri) {
              return reg({
                key: pk + '/r' + ri,
                sel: { type: 'part', comp: cell },
                icon: 'fa-minus',
                label: (self.T.row || 'Row') + ' ' + (ri + 1),
                kids: objNodes(cell, pk + '/r' + ri),
                row: ri,
              });
            });
            return reg({ key: pk, sel: rows[0] ? rows[0].sel : null, icon: PART_ICON.rows, label: self.t('rows', 'Rows'), sub: String(rows.length), kids: rows, noSelect: true });
          }
          return reg({ key: pk, sel: { type: 'part', comp: p }, icon: PART_ICON[p.props.part] || 'fa-square-o', label: cv.partName(p), kids: objNodes(p, pk) });
        });
      rootNode.kids.push(
        reg({
          key: key,
          sel: { type: 'col', comp: col },
          icon: isDesc ? 'fa-align-left' : 'fa-columns',
          label: cv.planName(col),
          sub: !isDesc && col.get('data-enb-badge') === '1' ? self.t('badge', 'badge') : '',
          kids: parts,
          plan: isDesc ? null : col,
        }),
      );
    });
    return rootNode;
  };
  Tree.prototype.isOpen = function (node, selComp) {
    if (node.fixedOpen) return true;
    if (this.open[node.key] !== undefined) return this.open[node.key];
    // opened by itself: the plan / part that holds the selection
    if (!selComp || !node.sel || !node.kids || !node.kids.length) return false;
    var c = selComp;
    var holder = node.sel.comp;
    if (node.noSelect) holder = node.kids[0] && node.kids[0].sel ? node.kids[0].sel.comp.parent : null;
    while (c) {
      if (c === holder) return true;
      c = c.parent;
    }
    return false;
  };
  Tree.prototype.render = function () {
    if (!this.el || !this.canvas.model) return;
    if (this.el.offsetParent === null) {
      this._stale = true; // hidden tab: drawn when it is shown
      return;
    }
    this._stale = false;
    var self = this,
      cv = this.canvas,
      selComp = cv.sel ? cv.sel.comp : null,
      plans = cv.model.plans(),
      rowsCount = plans[0] ? cv.rowsOf(plans[0]).length : 0;
    var node = function (o) {
      var hasKids = o.kids && o.kids.length,
        open = hasKids && self.isOpen(o, selComp),
        isSel = o.sel ? selComp === o.sel.comp : !selComp && o.key === 'table';
      var acts = '';
      if (o.plan) {
        acts += '<button type="button" data-tact="dupPlan" data-tid="' + o.id + '" title="' + esc(self.t('duplicate', 'Duplicate')) + '"><i class="fa fa-clone"></i></button>';
        if (plans.length > 1) acts += '<button type="button" data-tact="delPlan" data-tid="' + o.id + '" title="' + esc(self.t('delete', 'Delete')) + '"><i class="fa fa-trash-o"></i></button>';
      }
      var mv = o.row !== undefined ? cv.moveInfo({ type: 'part', comp: o.sel.comp }) : o.obj ? cv.moveInfo({ type: 'obj', comp: o.obj }) : null;
      if (o.obj && cv.duplicateInfo({ type: 'obj', comp: o.obj }) === 'obj') acts += '<button type="button" data-tact="dupObj" data-tid="' + o.id + '" title="' + esc(self.t('duplicateObject', 'Duplicate object')) + '"><i class="fa fa-clone"></i></button>';
      if (o.obj && cv.deleteInfo({ type: 'obj', comp: o.obj }) === 'obj') acts += '<button type="button" data-tact="delObj" data-tid="' + o.id + '" title="' + esc(self.t('deleteObject', 'Delete object')) + '"><i class="fa fa-trash-o"></i></button>';
      if (mv) {
        acts += '<button type="button" data-tact="up" data-tid="' + o.id + '" title="' + esc(self.t('moveUp', 'Move up')) + '"' + (mv.up ? '' : ' disabled') + '><i class="fa fa-arrow-up"></i></button>';
        acts += '<button type="button" data-tact="down" data-tid="' + o.id + '" title="' + esc(self.t('moveDown', 'Move down')) + '"' + (mv.down ? '' : ' disabled') + '><i class="fa fa-arrow-down"></i></button>';
      }
      if (o.row !== undefined) {
        acts += '<button type="button" data-tact="dupRow" data-tid="' + o.id + '" title="' + esc(self.t('duplicate', 'Duplicate')) + '"><i class="fa fa-clone"></i></button>';
        if (rowsCount > 1) acts += '<button type="button" data-tact="delRow" data-tid="' + o.id + '" title="' + esc(self.t('delete', 'Delete')) + '"><i class="fa fa-trash-o"></i></button>';
      }
      return (
        '<div class="tn' + (isSel ? ' sel' : '') + '" data-tid="' + o.id + '" role="treeitem" aria-selected="' + isSel + '"' + (hasKids ? ' aria-expanded="' + !!open + '"' : '') + '>' +
        '<span class="tw">' + (hasKids && !o.fixedOpen ? '<i class="fa fa-caret-' + (open ? 'down' : 'right') + '" data-ttog="' + o.id + '"></i>' : '') + '</span>' +
        '<i class="ti fa ' + o.icon + '"></i><span class="tl">' + esc(o.label) + (o.sub ? '<small>' + esc(o.sub) + '</small>' : '') + '</span>' +
        (acts ? '<span class="ta">' + acts + '</span>' : '') +
        '</div>' +
        (open ? '<div class="tkids" role="group">' + o.kids.map(node).join('') + '</div>' : '')
      );
    };
    var top = this.el.scrollTop;
    this.el.innerHTML = '<div class="tree" role="tree" aria-label="' + esc(this.t('structure', 'Table structure')) + '">' + node(this.build()) + '</div>';
    this.el.scrollTop = top;
    var cur = this.el.querySelector('.tn.sel');
    if (cur && cur.scrollIntoView) {
      var r = cur.getBoundingClientRect(),
        p = this.el.getBoundingClientRect();
      if (r.top < p.top || r.bottom > p.bottom) cur.scrollIntoView({ block: 'nearest' });
    }
  };
  Tree.prototype.shown = function () {
    if (this._stale !== false) this.render();
  };
  Tree.prototype._bind = function () {
    var self = this;
    this.el.addEventListener('click', function (e) {
      var cv = self.canvas;
      var tg = e.target.closest('[data-ttog]');
      if (tg) {
        var o = self.map[tg.getAttribute('data-ttog')];
        self.open[o.key] = !self.isOpen(o, cv.sel ? cv.sel.comp : null);
        self.render();
        return;
      }
      var act = e.target.closest('[data-tact]');
      if (act) {
        var a = act.getAttribute('data-tact'),
          n = self.map[act.getAttribute('data-tid')],
          t = self.t.bind(self);
        if (a === 'dupPlan') cv.addPlan(n.plan, t('duplicatePlan', 'Duplicate plan'));
        else if (a === 'delPlan') cv.deletePlan(n.plan, t('deletePlan', 'Delete plan'));
        else if (a === 'dupRow') cv.addRow(n.row, true, t('duplicateRow', 'Duplicate row'));
        else if (a === 'delRow') cv.deleteRow(n.row, t('deleteRow', 'Delete row'));
        else if (a === 'delObj') cv.deleteObject(n.obj, t('deleteObject', 'Delete object'));
        else if (a === 'dupObj') cv.duplicateObject(n.obj, t('duplicateObject', 'Duplicate object'));
        else if ((a === 'up' || a === 'down') && !act.disabled) {
          var d = a === 'up' ? -1 : 1;
          if (n.row !== undefined) cv.moveRowOf(n.sel.comp, d, t('moveRow', 'Move row'));
          else if (n.obj) cv.moveObject(n.obj, d, t('moveObject', 'Move object'));
        }
        return;
      }
      var tn = e.target.closest('.tn');
      if (!tn) return;
      var node = self.map[tn.getAttribute('data-tid')];
      if (node.noSelect) {
        self.open[node.key] = !self.isOpen(node, cv.sel ? cv.sel.comp : null);
        self.render();
        return;
      }
      cv.select(node.sel);
      if (node.sel && cv.scrollTo) cv.scrollTo(node.sel.comp);
    });
  };

  root.PtsTree = {
    create: function (o) {
      return new Tree(o);
    },
  };
})(window);
