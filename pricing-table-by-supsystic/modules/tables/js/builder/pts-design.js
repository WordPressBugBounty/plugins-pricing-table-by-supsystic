/**
 * Pricing Tables builder — the Design tab: change the template of the table.
 * The texts, prices, buttons and switch options of the table go into the new template, as the old editor did
 * after a change of template (_ptsCheckOldTemplateHtml): the same number of plans and rows, then the content of
 * every header, price, button area and row cell of the old table in the same place of the new one. The look
 * (classes, styles, css, settings, text sizes measured on the canvas) is the template's; the switch of the table
 * stays (its options and settings, the template's colours), and so does its modern layout. Texts that do not fit the template's boxes get smaller (see change()).
 * One step of the history (undo brings the old table back); the site changes only when the table is saved.
 *   PtsDesign.create({ canvas, i18n, data, el, toast }) → { render() }
 */
(function (root) {
  'use strict';
  var E = root.PtsEngine;
  function esc(s) {
    return String(s === null || s === undefined ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function Design(o) {
    this.o = o;
    this.canvas = o.canvas;
    this.T = o.i18n || {};
    this.el = o.el;
    this.busy = false;
    this._bind();
  }
  Design.prototype.t = function (k, f) {
    return (this.T.design && this.T.design[k]) || f;
  };
  /** A text of the library (T.design.lib) */
  Design.prototype.lt = function (k, f) {
    return (this.T.design && this.T.design.lib && this.T.design.lib[k]) || f;
  };
  /** The palettes (with their variables) of the template of the table (a library template with two or more) or null */
  Design.prototype._pals = function (cur) {
    if (!cur || !cur.uid || cur.mine || !cur.pal || cur.pal.length < 2 || !root.PtsLibrary) return null;
    var D = this.o.data || {};
    if (!cur.palv && D.tplPal && D.tplPal.uid === cur.uid) cur.palv = D.tplPal.pal;
    return cur.palv && cur.palv.length > 1 ? cur.palv : null;
  };
  /** The palette the table has now: its param tpl_palette, else the template's own colours */
  Design.prototype._palNow = function (cur) {
    var v = this.canvas.params.tpl_palette && this.canvas.params.tpl_palette.val;
    return v && cur.pal.some(function (p) { return p.id === v; }) ? v : cur.pal[0].id;
  };
  /** Colours of the template for the table (Free): one step of the history; the own colours drop the block */
  Design.prototype.palette = function (id) {
    var cur = this.current(),
      cv = this.canvas;
    if (this.busy || !this._pals(cur) || this._palNow(cur) === id) return;
    var block = root.PtsLibrary.paletteCss(this._pals(cur), id);
    cv.change({ params: { tpl_palette: block ? id : null }, css: cv.cssWithTagged('pts palette', block) }, this.lt('colours', 'Colours'));
    // a change does not draw the Design tab again (undo / redo do): the picked dot shows at once
    this.render();
  };
  /** The library item (or my template) the table is made from: the one whose row is canvas.originalId */
  Design.prototype.current = function () {
    var cur = this.canvas.originalId,
      D = this.o.data || {};
    if (!cur) return null;
    var it = (D.library || []).filter(function (x) {
      return x.id === cur && !x.mine;
    })[0];
    if (it) return it;
    var m = (D.templates || []).filter(function (x) {
      return x.id === cur && x.mine;
    })[0];
    return m ? { id: m.id, name: m.label, mine: true, img: '' } : null;
  };
  /** The library (PtsLibrary), made once: all templates, my templates (PRO) too; Apply = change(item) */
  Design.prototype.lib = function () {
    var self = this,
      D = this.o.data || {};
    if (!this._lib && root.PtsLibrary) {
      var mine = (D.templates || [])
        .filter(function (x) {
          return x.mine;
        })
        .map(function (x) {
          return { uid: '', id: x.id, name: x.label, mine: true, cat: '', styles: [], feats: [], plans: 0, img: '' };
        });
      this._lib = root.PtsLibrary.create({
        items: (D.library || []).concat(mine),
        i18n: (this.T && this.T.design && this.T.design.lib) || {},
        isPro: !!D.isPro,
        ajaxUrl: D.ajaxUrl,
        nonce: D.nonce,
        proUrl: D.proUrl || '',
        mode: 'change',
        current: this.canvas.originalId,
        onUse: function (item, name, opts) {
          return self.change(item, opts);
        },
      });
    }
    return this._lib;
  };
  Design.prototype.render = function () {
    var self = this,
      D = this.o.data || {},
      pro = !!D.isPro,
      cur = this.current(),
      lib = D.library || [];
    // a few of the same kind, for a quick look (they open in the library)
    var sim = cur
      ? lib
          .filter(function (x) {
            return x !== cur && !x.mine && x.img && (x.cat === cur.cat || (x.styles || []).some(function (s) { return (cur.styles || []).indexOf(s) >= 0; }));
          })
          .slice(0, 6)
      : lib.filter(function (x) { return x.img; }).slice(0, 6);
    var mine = (D.templates || []).filter(function (x) {
      return x.mine;
    });
    this.el.innerHTML =
      '<div class="dsec"><h4>' + esc(this.t('template', 'Template')) + '</h4>' +
      (this.busyId
        ? '<p class="hint busy" role="status"><i class="fa fa-solid fa-circle-notch fa-spin"></i> ' + esc(this.t('applying', 'Putting your table into %s…').replace('%s', this.busyLabel || '')) + '</p>'
        : '<p class="hint" style="margin-top:-4px">' + esc(this.t('keeps', 'Changing the template keeps your texts, prices and buttons.')) + '</p>') +
      (cur
        ? '<div class="tplcur">' + (cur.img ? '<img src="' + esc(cur.img) + '" alt="" loading="lazy">' : '<i class="tpl-mine fa fa-solid fa-paintbrush"></i>') + '<span><b>' + esc(cur.name) + '</b><small>' + esc(this.t('current', 'Current')) + '</small></span></div>'
        : '') +
      (this._pals(cur)
        ? '<div class="tplpalbox"><h5 class="tplsimh">' + esc(this.lt('colours', 'Colours')) + '</h5><div class="ptsLibDots tplpal">' + root.PtsLibrary.dotsHtml(this._pals(cur), this._palNow(cur), this.lt.bind(this)) + '</div></div>'
        : '') +
      '<button type="button" class="btn pri tpllib" id="ptsLibOpen"' + (this.busy ? ' disabled' : '') + '><i class="fa fa-solid fa-table-cells-large"></i> ' + esc(this.t('allTpl', 'All templates')) + ' <small>' + esc(String(lib.length)) + '</small></button>' +
      (sim.length
        ? '<h5 class="tplsimh">' + esc(this.t(cur ? 'similar' : 'popular', cur ? 'Similar' : 'Popular')) + '</h5><div class="tpls">' +
          sim
            .map(function (t) {
              return '<button type="button" class="tpl' + (t.locked ? ' locked' : '') + '" data-tplk="' + esc(t.uid) + '" title="' + esc(t.name) + '"' + (self.busy ? ' disabled' : '') + '><img src="' + esc(t.img) + '" alt="" loading="lazy"><span>' + esc(t.name) + (t.locked ? ' <span class="tag-pro">PRO</span>' : '') + '</span></button>';
            })
            .join('') +
          '</div>'
        : '') +
      '</div>' +
      // B6 (PRO): the table as a template of the user
      '<div class="dsec"><h4>' + esc(this.t('myTpl', 'My templates')) + (pro ? '' : ' <span class="tag-pro">PRO</span>') + '</h4>' +
      '<p class="hint">' + esc(pro ? this.t('myTplNotePro', 'Your own design for other tables: they keep their texts and prices when they take it.') : this.t('myTplNote', 'Your own design for other tables: they keep their texts and prices when they take it. PRO.')) + '</p>' +
      (mine.length
        ? '<div class="tpls">' +
          mine
            .map(function (t) {
              return '<button type="button" class="tpl' + (t.id === self.canvas.originalId ? ' cur' : '') + '" data-tpl="' + t.id + '" title="' + esc(t.label) + '"' + (self.busy ? ' disabled' : '') + '><i class="tpl-mine fa fa-solid fa-paintbrush"></i><span>' + esc(t.label) + ' <span class="tag-mine">' + esc(self.t('mine', 'Mine')) + '</span></span>' + (pro ? '<span class="tpl-del" role="button" data-deltpl="' + t.id + '" title="' + esc(self.t('myTplDel', 'Delete this template')) + '"><i class="fa fa-solid fa-xmark"></i></span>' : '') + '</button>';
            })
            .join('') +
          '</div>'
        : '') +
      '<div class="mytpl"><input type="text" id="ptsMyTplName" maxlength="120" placeholder="' + esc(this.t('myTplName', 'Name of the template')) + '"' + (pro ? '' : ' disabled') + '>' +
      '<button type="button" class="btn sm" id="ptsMyTplSave"' + (pro && !this.busy ? '' : ' disabled') + '><i class="fa fa-solid fa-floppy-disk"></i> ' + esc(this.t('myTplSave', 'Save this table as a template')) + '</button></div></div>';
  };
  // ---------------------------------------------------------------- change of template
  // 1. The template is drawn with as many plans and rows as the table, with its own content: the canvas then shows
  //    the sizes of its design (they come from its css, which depends on the markup: Alcor's price spans are 32px,
  //    its "per hour" is a <small> in a fixed circle).
  // 2. What the canvas shows is measured: the font size of every paragraph of every object, the box of objects that
  //    sit outside the flow (the circle).
  // 3. The content of the table goes in, part by part and cell by cell, as the old editor did (texts keep their
  //    words, links and bold; switch options keep their data). Each paragraph gets the font size of the template's
  //    paragraph in that place, a smaller word in it stays smaller by as much as it was on the canvas before; the
  //    fonts, colours, weights, line heights and alignment of the old design go. Buttons and icons get the look of
  //    the template's ones.
  // 4. Drawn again: a text that breaks a word over two lines, or makes its box bigger than in the template, or leaves
  //    its cell, gets smaller until it fits.
  // One step of the history: undo brings the old table back exactly.
  var TYPO = { 'font-size': 1, 'font-family': 1, 'line-height': 1, 'letter-spacing': 1, 'font-weight': 1, 'text-align': 1, 'text-transform': 1, color: 1 };
  var BLOCK = { p: 1, div: 1, h1: 1, h2: 1, h3: 1, h4: 1, h5: 1, h6: 1, li: 1, blockquote: 1 };
  function styleList(s) {
    return String(s || '')
      .split(';')
      .map(function (d) {
        var i = d.indexOf(':');
        return i < 0 ? null : [d.slice(0, i).trim().toLowerCase(), d.slice(i + 1).trim()];
      })
      .filter(function (x) {
        return x && x[0] && x[1];
      });
  }
  function setStyle(c, list) {
    if (list.length)
      c.set(
        'style',
        list
          .map(function (x) {
            return x[0] + ': ' + x[1];
          })
          .join('; '),
      );
    else c.remove('style');
  }
  function plainText(c) {
    return c.type === 'element' && c.props.kind === 'txt' && !c.get('data-obj');
  }
  /** The outermost objects inside a part, in order */
  function objectsIn(part) {
    var out = [];
    var walk = function (c) {
      c.elements().forEach(function (x) {
        if (x.type === 'element') out.push(x);
        else walk(x);
      });
    };
    walk(part);
    return out;
  }
  /** Paragraphs of a text object: its block children (or the object itself) */
  function parasOf(obj) {
    var ps = obj.elements().filter(function (x) {
      return BLOCK[x.tag];
    });
    return ps.length ? ps : [obj];
  }
  /** Elements that hold text themselves, in order (the paragraph included) */
  function textHolders(c) {
    var out = [];
    c.walk(function (x) {
      if (
        x.children.some(function (ch) {
          return ch.nodeType === 3 && ch.text.replace(/\u00a0/g, ' ').trim();
        })
      )
        out.push(x);
    });
    return out;
  }
  function pathIn(root, c) {
    var p = [];
    while (c && c !== root) {
      p.unshift(c.parent ? c.parent.children.indexOf(c) : -1);
      c = c.parent;
    }
    return p.join('.');
  }
  function at(root, path) {
    var c = root;
    (path ? path.split('.') : []).forEach(function (i) {
      c = c && c.children ? c.children[+i] : null;
    });
    return c && c.nodeType === 1 ? c : null;
  }
  function px(n) {
    return Math.round(n * 2) / 2 + 'px';
  }
  /** The live element of a model component under a live element of one of its ancestors (same child order) */
  function liveAt(rootEl, rootComp, comp) {
    var path = pathIn(rootComp, comp);
    var n = rootEl;
    (path ? path.split('.') : []).forEach(function (i) {
      n = n && n.childNodes ? n.childNodes[+i] : null;
    });
    return n && n.nodeType === 1 ? n : null;
  }
  /** The live element of an object: the one the canvas mapped, or the same place under its part */
  Design.prototype.liveObj = function (part, obj) {
    var cv = this.canvas,
      el = cv.elOf.get(obj.cid);
    if (el && el.isConnected) return el;
    var pe = cv.elOf.get(part.cid);
    el = pe && pe.isConnected ? liveAt(pe, part, obj) : null;
    return el && el.isConnected ? el : null;
  };

  /** Every part (header, price, button area, per place) and row cell of a model, by its place */
  Design.prototype.slots = function (model) {
    var cv = this.canvas,
      out = [],
      plan = 0;
    // the place of a column: 0 = the description column, 1, 2… = the plans in order, so a table and a template meet
    // plan to plan whether or not each of them has a description column
    model.columns().forEach(function (col) {
      var i = col.props.kind === 'desc' ? 0 : ++plan;
      ['header', 'desc', 'footer'].forEach(function (kind) {
        col
          .findAll(function (x) {
            return x.type === 'part' && x.props.part === kind && x.closest(function (p) { return p.type === 'column'; }) === col;
          })
          .forEach(function (p, j) {
            out.push({ key: i + '/' + kind + j, comp: p });
          });
      });
      cv.rowsOf(col).forEach(function (cell, j) {
        out.push({ key: i + '/r' + j, comp: cell });
      });
    });
    return out;
  };
  /** The template model with as many plans and rows as the table */
  Design.prototype.shape = function (oldModel, nm) {
    var cv = this.canvas;
    var oldPlans = oldModel.plans(),
      plans = nm.plans();
    if (!plans.length) return false;
    // the table's description column (the names of its rows) stays when the template has none: it comes along
    var oldDesc = oldModel.descColumn ? oldModel.descColumn() : null;
    if (oldDesc && nm.descColumn && !nm.descColumn()) {
      plans[0].parent.insert(oldDesc.clone(), plans[0].index());
      plans = nm.plans();
    }
    while (plans.length < oldPlans.length) {
      var last = plans[plans.length - 1];
      last.parent.insert(last.clone(), last.index() + 1);
      plans = nm.plans();
    }
    while (plans.length > oldPlans.length && plans.length > 1) {
      var lp = plans[plans.length - 1];
      lp.parent.detach(lp);
      plans = nm.plans();
    }
    var want = oldPlans[0] ? cv.rowsOf(oldPlans[0]).length : 0;
    nm.columns().forEach(function (col) {
      var cells = cv.rowsOf(col);
      if (!cells.length) return;
      while (cells.length < want) {
        var c = cells[cells.length - 1];
        c.parent.insert(c.clone(), c.index() + 1);
        cells = cv.rowsOf(col);
      }
      while (cells.length > want && cells.length > 1) {
        var lc = cells[cells.length - 1];
        lc.parent.detach(lc);
        cells = cv.rowsOf(col);
      }
    });
    return true;
  };
  /** What the canvas shows of the objects of every slot: font sizes per paragraph and text holder, the box */
  Design.prototype.measure = function (model) {
    var self = this,
      cv = this.canvas,
      win = cv.win,
      out = {};
    if (!win) return out;
    this.slots(model).forEach(function (s) {
      out[s.key] = objectsIn(s.comp).map(function (obj) {
        var el = self.liveObj(s.comp, obj),
          info = { kind: obj.props.kind, comp: obj.clone(), plain: plainText(obj), paras: [], sizes: {}, paraCls: [] };
        if (!el) return info;
        var r = el.getBoundingClientRect(),
          cs = win.getComputedStyle(el);
        info.w = r.width;
        info.h = r.height;
        info.out = cs.position === 'absolute' || cs.position === 'fixed';
        if (info.plain) {
          parasOf(obj).forEach(function (p) {
            info.paraCls.push(p === obj ? undefined : p.get('class'));
            var max = 0;
            textHolders(p).forEach(function (t) {
              var te = liveAt(el, obj, t);
              if (!te) return;
              var fs = parseFloat(win.getComputedStyle(te).fontSize) || 0;
              info.sizes[pathIn(obj, t)] = fs;
              if (fs > max) max = fs;
            });
            info.paras.push(max);
          });
        }
        return info;
      });
    });
    return out;
  };
  /** A text object in the look of the template: sizes from its paragraph in that place (d: measured donor), the old
   * design's fonts, colours, weights, line heights and alignment gone. was: sizes the canvas showed before, by path */
  Design.prototype.typo = function (obj, d, was) {
    var keepColor = d && d.comp ? this.inkOf(d.comp) : null;
    var mine = parasOf(obj);
    // the template's paragraphs the texts go into, in order. Its extras (class ptsExtra: a "Save 58%" pill over the
    // name) give way first when the text has fewer paragraphs, so the name still gets the name's look
    var at = [];
    if (d && d.paras.length) {
      var skip = {},
        drop = d.paras.length - mine.length;
      d.paraCls.forEach(function (c, i) {
        if (drop > 0 && /(^|\s)ptsExtra(\s|$)/.test(c || '')) {
          skip[i] = 1;
          drop--;
        }
      });
      d.paras.forEach(function (x, i) {
        if (!skip[i]) at.push(i);
      });
    }
    mine.forEach(function (p, k) {
      var holders = textHolders(p);
      var di = at.length ? at[Math.min(k, at.length - 1)] : -1;
      var D = di >= 0 ? d.paras[di] : 0;
      var old = holders.map(function (t) {
        return (was && was[pathIn(obj, t)]) || 0;
      });
      var om = Math.max.apply(null, [0].concat(old));
      // the template's css may style its paragraphs by class (Alcor: p.ptsPriceTitle / p.ptsPriceSubTitle)
      if (p !== obj && d && d.paraCls.length && di >= 0) {
        var pc = d.paraCls[di];
        if (pc === undefined) {
          /* the template's text has no paragraphs */
        } else if (pc === null) p.remove('class');
        else p.set('class', pc);
      }
      // the old design's typography, in the paragraph and everything in it
      p.walk(function (x) {
        var list = styleList(x.get('style'));
        if (!list.length) return;
        var kept = list.filter(function (y) {
          return !TYPO[y[0]];
        });
        if (kept.length !== list.length) setStyle(x, kept);
      });
      if (!D) return; // no paragraph of the template there: its css decides
      holders.forEach(function (t, i) {
        var size = om && old[i] ? (D * old[i]) / om : D;
        var list = styleList(t.get('style'));
        list.push(['font-size', px(size)]);
        if (keepColor) list.push(['color', keepColor]);
        setStyle(t, list);
      });
    });
  };
  /** The colour a template's text sets itself (inline), if any */
  Design.prototype.inkOf = function (comp) {
    var c = null;
    comp.walk(function (x) {
      if (c) return false;
      styleList(x.get('style')).forEach(function (y) {
        if (y[0] === 'color' && !c) c = y[1];
      });
    });
    return c;
  };
  /** A button in the look of the template's button: its classes, style and colour data; text and link stay */
  Design.prototype.lookBtn = function (obj, d) {
    if (!d) return;
    ['class', 'style', 'data-bgcolor', 'data-bgcolor-to', 'data-bgcolor-elements'].forEach(function (a) {
      var v = d.get(a);
      if (v === null) obj.remove(a);
      else obj.set(a, v);
    });
    var a = obj.find(function (x) { return x.tag === 'a'; }),
      da = d.find(function (x) { return x.tag === 'a'; });
    if (a && da) {
      ['class', 'style'].forEach(function (n) {
        var v = da.get(n);
        if (v === null) a.remove(n);
        else a.set(n, v);
      });
    }
  };
  // what an icon means, for its colour: a check, a cross, or something else
  function iconSense(name) {
    name = String(name || '');
    // Font Awesome 4.7 and 6 names (data-icon holds the name only)
    if (/^fa-(check|ok|thumbs-o-up|thumbs-up|circle-check|square-check)/.test(name)) return 'yes';
    if (/^fa-(times|close|remove|ban|minus|thumbs-o-down|thumbs-down|xmark|circle-xmark|square-xmark|rectangle-xmark|circle-minus)/.test(name)) return 'no';
    return 'other';
  }
  /** The template's icons by meaning (the first of each), for icons with no icon of the template in their place */
  Design.prototype.iconsByMeaning = function (donors) {
    var out = {};
    Object.keys(donors).forEach(function (k) {
      donors[k].forEach(function (d) {
        if (d.kind !== 'icon') return;
        var m = iconSense(d.comp.get('data-icon'));
        if (!out[m]) out[m] = d.comp;
      });
    });
    return out;
  };
  /** An icon in the look of the template's icon: its colour and size; the icon itself stays. A template's icon
   * that means something else (a cross where the table has a check) gives its size only: the colour comes from
   * the template's icon that means the same, or from the css when it has none */
  Design.prototype.lookIcon = function (obj, d) {
    var sense = iconSense(obj.get('data-icon')),
      bySense = (this._icons && this._icons[sense]) || null;
    if (!d) d = bySense;
    if (!d) {
      // no icon in the template: the css colours it (the old design's colour could vanish on the new background)
      obj.remove('data-color');
      var ii = obj.find(function (x) { return x.tag === 'i'; });
      if (ii) setStyle(ii, styleList(ii.get('style')).filter(function (y) { return y[0] !== 'color'; }));
      return;
    }
    if (iconSense(d.get('data-icon')) !== sense) {
      var same = bySense;
      if (!same) {
        obj.remove('data-color');
        var i2 = obj.find(function (x) { return x.tag === 'i'; });
        if (i2) setStyle(i2, styleList(i2.get('style')).filter(function (y) { return y[0] !== 'color'; }));
        return;
      }
      d = same;
    }
    var v = d.get('data-color');
    if (v === null) obj.remove('data-color');
    else obj.set('data-color', v);
    var i = obj.find(function (x) { return x.tag === 'i'; }),
      di = d.find(function (x) { return x.tag === 'i'; });
    if (!i || !di) return;
    var st = di.get('style');
    if (st === null) i.remove('style');
    else i.set('style', st);
    // the size classes of the template's icon, the icon of the table
    var mine = (i.get('class') || '').split(/\s+/).filter(function (x) {
      return /^fa-/.test(x) && !/^fa-(\d+x|lg|fw)$/.test(x);
    });
    var theirs = (di.get('class') || '').split(/\s+/).filter(function (x) {
      return x && !(/^fa-/.test(x) && !/^fa-(\d+x|lg|fw)$/.test(x));
    });
    if (mine.length) i.set('class', theirs.concat(mine).join(' '));
  };
  /** The look of the template for one object and, in a switch box, for every option of it */
  Design.prototype.restyle = function (nm, obj, d, was) {
    var self = this;
    var one = function (o, w) {
      if (plainText(o)) self.typo(o, d && d.plain ? d : null, w);
      else if (o.props.kind === 'btn' && d && d.kind === 'btn') self.lookBtn(o, d.comp);
      else if (o.props.kind === 'icon') self.lookIcon(o, d && d.kind === 'icon' ? d.comp : null);
    };
    one(obj, was);
    var tog = obj.parent && obj.parent.type === 'tog' ? obj.parent : null;
    if (!tog) return;
    var keys = tog.attrs
      .map(function (a) {
        var m = /^data-toggle-(.+)$/.exec(a[0]);
        return m ? m[1] : null;
      })
      .filter(Boolean);
    keys.forEach(function (k) {
      var j = nm.stateOf(tog, k);
      if (!j || typeof j !== 'object') return;
      var el = nm.objectFor(tog, k);
      if (!el) return;
      el.props.kind = E.kindOf(el);
      // an option written like the object shown gets the sizes it had on the canvas, else those of its own markup
      var same = was && sameShape(el, obj);
      one(el, same ? was : null);
      nm.setState(tog, k, el);
    });
  };
  function sameShape(a, b) {
    var sa = [],
      sb = [];
    a.walk(function (x) {
      sa.push(x.tag);
    });
    b.walk(function (x) {
      sb.push(x.tag);
    });
    return sa.join() === sb.join();
  }
  /** The content of the old table into the template on the canvas (step 3) */
  Design.prototype.fill = function (oldModel, nm, donors, before) {
    var self = this,
      olds = {};
    this._icons = this.iconsByMeaning(donors);
    // slots(): place 0 is the description column
    var descCols = { 0: true };
    this.slots(oldModel).forEach(function (s) {
      olds[s.key] = s.comp;
    });
    this.slots(nm).forEach(function (s) {
      var from = olds[s.key];
      if (!from) return;
      var part = s.comp;
      part.children.slice().forEach(function (ch) {
        part.detach(ch);
      });
      from.children.forEach(function (ch) {
        part.append(ch.clone());
      });
      var ds = donors[s.key] || [],
        bs = before[s.key] || [],
        seen = {};
      objectsIn(part).forEach(function (obj, n) {
        var kind = obj.props.kind,
          plain = plainText(obj);
        var i = seen[kind] || 0;
        seen[kind] = i + 1;
        var pick = function (list) {
          var same = (list || []).filter(function (x) {
            return x.kind === kind && (kind !== 'txt' || x.plain === plain);
          });
          return same.length ? same[Math.min(i, same.length - 1)] : null;
        };
        var d = pick(ds);
        // a text with more paragraphs than the template's text in its place ("$29 / per hour" against "Free"):
        // the template's text in the same place of the nearest plan that has as many
        var np = plain ? parasOf(obj).length : 0;
        if (plain && (!d || d.paras.length < np) && !descCols[+s.key.split('/')[0]]) {
          var at = s.key.split('/'),
            ci = +at[0];
          var near = Object.keys(donors)
            .filter(function (k) {
              var b = k.split('/');
              return b[1] === at[1] && +b[0] !== ci && !descCols[+b[0]];
            })
            .sort(function (x, y) {
              return Math.abs(+x.split('/')[0] - ci) - Math.abs(+y.split('/')[0] - ci);
            });
          for (var q = 0; q < near.length; q++) {
            var dd = pick(donors[near[q]]);
            if (dd && dd.paras.length >= np) {
              d = dd;
              break;
            }
          }
        }
        obj.__ptsDonor = d;
        self.restyle(nm, obj, d, bs[n] && bs[n].plain ? bs[n].sizes : null);
      });
    });
  };
  /** A word over two lines on the canvas */
  function brokenWord(el) {
    var doc = el.ownerDocument,
      chars = [],
      walker = doc.createTreeWalker(el, 1 | 4, null),
      n;
    while ((n = walker.nextNode())) {
      if (n.nodeType === 1) {
        // a line break, a paragraph or a box of its own: what comes after it is another word
        if (n.tagName === 'BR' || BLOCK[n.tagName.toLowerCase()] || !/^inline/.test(n.ownerDocument.defaultView.getComputedStyle(n).display)) chars.push(null);
        continue;
      }
      var s = n.nodeValue;
      for (var i = 0; i < s.length; i++) {
        if (/\s/.test(s[i])) {
          chars.push(null);
          continue;
        }
        var r = doc.createRange();
        r.setStart(n, i);
        r.setEnd(n, i + 1);
        var b = r.getBoundingClientRect();
        if (b.width || b.height) chars.push(b);
      }
    }
    var box = el.getBoundingClientRect();
    for (var k = 0; k < chars.length; k++) {
      var a = chars[k - 1],
        b2 = chars[k];
      if (a && b2 && b2.top > a.top + Math.max(3, a.height * 0.5)) return true;
      // a letter outside the object: the text overflows its box
      if (b2 && (b2.left < box.left - 1 || b2.right > box.right + 1)) return true;
    }
    return false;
  }
  /** Step 4: texts that break a word, grow their box past the template's or leave their cell get smaller */
  Design.prototype.fit = function (nm) {
    var self = this,
      cv = this.canvas,
      win = cv.win,
      changed = false;
    if (!win) return false;
    // no transitions while measuring: a template that animates font sizes (Alcor: transition: all 0.3s on spans)
    // would show the old size to every measure of the loop
    var still = cv.doc.createElement('style');
    still.textContent = '*{transition:none!important;animation:none!important}';
    cv.doc.head.appendChild(still);
    try {
      changed = this._fit(nm);
    } finally {
      still.parentNode.removeChild(still);
    }
    return changed;
  };
  Design.prototype._fit = function (nm) {
    var self = this,
      cv = this.canvas,
      win = cv.win,
      changed = false;
    this.slots(nm).forEach(function (s) {
      objectsIn(s.comp).forEach(function (obj) {
        if (!plainText(obj)) return;
        var el = self.liveObj(s.comp, obj);
        if (!el) return;
        var part = el.closest('.ptsColHeader, .ptsColDesc, .ptsColFooter, .ptsCell');
        var d = obj.__ptsDonor;
        var bad = function () {
          if (brokenWord(el)) return true;
          var r = el.getBoundingClientRect();
          if (d && d.out && d.h && (r.height > d.h * 1.08 + 2 || r.width > d.w * 1.08 + 2)) return true;
          if (part) {
            var p = part.getBoundingClientRect();
            if (r.left < p.left - 2 || r.right > p.right + 2) return true;
          }
          return false;
        };
        if (!bad()) return;
        var holders = textHolders(obj)
          .map(function (t) {
            var te = liveAt(el, obj, t);
            return te ? { c: t, el: te, fs: parseFloat(win.getComputedStyle(te).fontSize) || 0 } : null;
          })
          .filter(Boolean);
        if (!holders.length) return;
        var top = Math.max.apply(
          null,
          holders.map(function (h) {
            return h.fs;
          }),
        );
        var f = 1;
        for (var step = 0; step < 24 && bad() && top * f > 9; step++) {
          f *= 0.92;
          holders.forEach(function (h) {
            h.el.style.fontSize = px(Math.max(8, h.fs * f));
          });
        }
        holders.forEach(function (h) {
          var list = styleList(h.c.get('style')).filter(function (y) {
            return y[0] !== 'font-size';
          });
          list.push(['font-size', px(Math.max(8, h.fs * f))]);
          setStyle(h.c, list);
        });
        // the other options of a switch box: their sizes by as much
        var tog = obj.parent && obj.parent.type === 'tog' ? obj.parent : null;
        if (tog) {
          tog.attrs.forEach(function (a) {
            var m = /^data-toggle-(.+)$/.exec(a[0]);
            if (!m) return;
            var j = nm.stateOf(tog, m[1]);
            if (!j || typeof j !== 'object') return;
            var oe = nm.objectFor(tog, m[1]);
            if (!oe) return;
            oe.walk(function (x) {
              var list = styleList(x.get('style')),
                hit = false;
              list.forEach(function (y) {
                var v = /^([\d.]+)px$/.exec(y[1]);
                if (y[0] === 'font-size' && v) {
                  y[1] = px(Math.max(8, parseFloat(v[1]) * f));
                  hit = true;
                }
              });
              if (hit) setStyle(x, list);
            });
            nm.setState(tog, m[1], oe);
          });
        }
        changed = true;
      });
    });
    return changed;
  };
  function frames(win, n) {
    return new Promise(function (res) {
      var go = function () {
        if (--n < 0) return res();
        win.requestAnimationFrame(go);
      };
      go();
    });
  }
  /**
   * item: a template of the library ({ uid, id, name … }) or the id of my template (a row). Returns a promise: resolved
   * when the table is in the new template (or nothing was to do), rejected when it could not be used.
   */
  Design.prototype.change = function (item, opts) {
    var self = this,
      cv = this.canvas,
      D = this.o.data,
      t = this.t.bind(this);
    // colours picked in the library's preview (a palette of the template): its css block goes in with the template
    var palId = opts && opts.palette ? String(opts.palette) : '',
      palBlock = palId && item && item.palv && root.PtsLibrary ? root.PtsLibrary.paletteCss(item.palv, palId) : null;
    var uid = item && typeof item === 'object' && item.uid ? String(item.uid) : '';
    var info = uid
      ? { id: item.id || 0, label: item.name, locked: !!item.locked }
      : (D.templates || []).filter(function (x) {
          return x.id === (typeof item === 'object' && item ? item.id : item);
        })[0];
    if (!info || this.busy) return Promise.resolve(true);
    if (info.locked) {
      if (D.proUrl) root.open(D.proUrl, '_blank', 'noopener');
      else this.o.toast(t('proOnly', 'This template is in PRO.'));
      return Promise.resolve(true);
    }
    var tplId = info.id;
    if (tplId && tplId === cv.originalId) return Promise.resolve(false);
    this.busy = true;
    this.busyId = tplId || uid;
    this.busyLabel = info.label;
    this.render();
    var stage = cv.o.stage,
      done = function () {
        self.busy = false;
        self.busyId = null;
        if (stage) stage.classList.remove('pts-applying');
        self.render();
      };
    var fd = new FormData();
    fd.append('mod', 'tables');
    fd.append('action', 'builderTpl');
    fd.append('reqType', 'ajax');
    fd.append('pl', 'pts');
    fd.append('pts_nonce', D.nonce);
    if (uid) fd.append('tpl_uid', uid);
    else fd.append('tpl_id', String(tplId));
    fd.append('view_id', String(D.table.view_id || ''));
    return fetch(D.ajaxUrl, { method: 'POST', body: fd, credentials: 'same-origin' })
      .then(function (r) {
        return r.json();
      })
      .then(function (res) {
        if (!res || res.error || !res.data || !res.data.table) throw new Error((res && res.errors && res.errors.join(' ')) || 'template');
        var tpl = res.data.table;
        // the row of the template (made from its file on first use): the table points to it once saved
        tplId = +tpl.id || tplId;
        if (uid) {
          (D.library || []).forEach(function (x) {
            if (x.uid === uid) x.id = tplId;
          });
        }
        var params = JSON.parse(JSON.stringify(tpl.params || {}));
        // the switch of the table stays: its options (as with the old change of template), whether it is on, its type,
        // place and heading; its colours are the template's when the template has them. The markup of the switch is
        // built again from that after the content is in (a template with a switch of its own brought its options).
        var mine = !!(cv.params.option_name_input && cv.params.option_name_input.val);
        if (mine) {
          var isSw = function (k) {
            return k === 'enable_switch_toggle' || k === 'option_name_input' || k.indexOf('switch_') === 0;
          };
          var isClr = function (k) {
            return /^switch_(color_|save_color$|save_text_color$)/.test(k);
          };
          Object.keys(params).forEach(function (k) {
            if (isSw(k) && !isClr(k) && !(k in cv.params)) delete params[k];
          });
          Object.keys(cv.params).forEach(function (k) {
            if (!isSw(k)) return;
            if (isClr(k) && params[k] && String(params[k].val || '') !== '') return;
            params[k] = JSON.parse(JSON.stringify(cv.params[k]));
          });
        }
        // a table with a description column keeps it shown (shape() brings it into a template without one)
        if (cv.model.descColumn && cv.model.descColumn() && cv.params.enb_desc_col) params.enb_desc_col = JSON.parse(JSON.stringify(cv.params.enb_desc_col));
        delete params.old_html;
        delete params.tpl_palette;
        if (palBlock) params.tpl_palette = { val: palId };
        // the modern layout of the table stays (how its plans line up on phones is not a look of a template): its
        // settings and its css block
        var modernBlock = null;
        if (cv.params.modern_layout && cv.params.modern_layout.val === '1') {
          ['modern_layout', 'phone_layout', 'modern_breakpoint'].forEach(function (k) {
            if (cv.params[k]) params[k] = JSON.parse(JSON.stringify(cv.params[k]));
          });
          var mb = cv._tagRe('pts modern layout').exec(cv.css || '');
          if (mb) modernBlock = mb[0];
        }
        // what the builder parses on open: the content of the table drawn in edit mode, with its stored html as source
        var host = document.implementation.createHTMLDocument('').createElement('div');
        host.innerHTML = res.data.renderEdit || '';
        var bc = host.querySelector('.ptsBlockContent');
        if (!bc) throw new Error('template');
        var nm = E.parse(bc.innerHTML, { source: tpl.html, params: params, css: tpl.css, viewId: D.table.view_id });
        // the sizes the canvas shows now (step 3 keeps a smaller word smaller by as much)
        var oldModel = new E.TableModel(cv.model.root, { params: cv.params, css: cv.css, viewId: D.table.view_id });
        var before = self.measure(oldModel);
        if (stage) stage.classList.add('pts-applying');
        var ok = cv.structure(
          t('changeTemplate', 'Change template') + ': ' + info.label,
          function (model) {
            if (!self.shape(model, nm)) return false;
            oldModel = new E.TableModel(model.root, { params: cv.params, css: cv.css, viewId: D.table.view_id });
            model.root = nm.root;
            cv.params = params;
            cv.css = String(tpl.css || '');
            if (modernBlock) {
              var re = cv._tagRe('pts modern layout');
              cv.css = re.test(cv.css)
                ? cv.css.replace(re, function () {
                    return modernBlock;
                  })
                : cv.css + modernBlock;
            }
            if (palBlock) cv.css += '/*start for pts palette*/\n' + palBlock + '\n/*end for pts palette*/';
            cv.originalId = tplId;
          },
          // after the template is drawn: measure it, put the content in, draw, fit (current(): this step is still the
          // last one, nothing was undone meanwhile)
          function (current) {
            if (!current()) return false;
            var donors = self.measure(cv.model);
            self.fill(oldModel, cv.model, donors, before);
            if (mine) cv._rebuildSwitch(cv.model);
            cv.scheduleReload();
            return cv
              .drawn()
              .then(function () {
                return (cv.doc && cv.doc.fonts ? cv.doc.fonts.ready : Promise.resolve()).then(function () {
                  return frames(cv.win, 3);
                });
              })
              .then(function () {
                if (current() && self.fit(cv.model)) cv.scheduleReload();
                return true;
              });
          },
        );
        if (!ok) throw new Error('template');
        return Promise.resolve(cv.pending).then(function () {
          return cv.drawn();
        });
      })
      .then(
        function () {
          done();
          if (self._lib) self._lib.setCurrent(cv.originalId);
        },
        function () {
          done();
          self.o.toast(t('failed', 'The template could not be used.'));
          throw new Error(t('failed', 'The template could not be used.'));
        },
      );
  };
  Design.prototype._bind = function () {
    var self = this;
    this.el.addEventListener('click', function (e) {
      var del = e.target.closest('[data-deltpl]');
      if (del) {
        e.stopPropagation();
        return self.deleteMine(+del.getAttribute('data-deltpl'));
      }
      if (e.target.closest('#ptsMyTplSave')) return self.saveMine();
      var pal = e.target.closest('[data-pal]');
      if (pal) return self.palette(pal.getAttribute('data-pal'));
      if (e.target.closest('#ptsLibOpen')) return self.lib() && self.lib().open();
      var k = e.target.closest('[data-tplk]');
      if (k) return self.lib() && self.lib().open(k.getAttribute('data-tplk'));
      var b = e.target.closest('[data-tpl]');
      if (b) self.change(+b.getAttribute('data-tpl')).catch(function () {});
    });
  };

  // ---------------------------------------------------------------- templates of the user (B6, PRO)
  Design.prototype._post = function (action, fields) {
    var D = this.o.data || {};
    var fd = new FormData();
    fd.append('mod', 'tables');
    fd.append('action', action);
    fd.append('reqType', 'ajax');
    fd.append('pl', 'pts');
    fd.append('pts_nonce', D.nonce);
    Object.keys(fields).forEach(function (k) {
      fd.append(k, fields[k]);
    });
    return fetch(D.ajaxUrl, { method: 'POST', body: fd, credentials: 'same-origin' }).then(function (r) {
      return r.json();
    });
  };
  /** The library is made again on its next opening (my templates changed) */
  Design.prototype._dropLib = function () {
    if (this._lib) {
      this._lib.destroy();
      this._lib = null;
    }
  };
  Design.prototype._toast = function (msg, bad) {
    if (this.o.toast) this.o.toast(msg, bad ? 'bad' : '');
    else if (bad) window.alert(msg);
  };
  Design.prototype.saveMine = function () {
    var self = this,
      D = this.o.data || {},
      inp = this.el.querySelector('#ptsMyTplName'),
      label = inp ? inp.value.trim() : '';
    if (!label) {
      if (inp) inp.focus();
      return;
    }
    // the table is saved first: the template is the table as it is stored
    var save = root.ptsBuilder && root.ptsBuilder.save ? root.ptsBuilder.save() : Promise.resolve();
    Promise.resolve(save)
      .then(function () {
        return self._post('builderSaveTpl', { id: self.canvas.data.table.id, label: label });
      })
      .then(function (res) {
        if (!res || res.error || !res.data || !res.data.template) return self._toast((res && res.errors && res.errors[0]) || self.t('error', 'Something went wrong. Please try again.'), true);
        (D.templates = D.templates || []).push(res.data.template);
        self._dropLib();
        self.render();
        self._toast(self.t('myTplSaved', 'Saved as a template'));
      }, function (err) {
        self._toast(String(err && err.message ? err.message : err), true);
      });
  };
  Design.prototype.deleteMine = function (id) {
    var self = this,
      D = this.o.data || {},
      t = (D.templates || []).filter(function (x) {
        return x.id === id && x.mine;
      })[0];
    if (!t || !window.confirm(this.t('myTplDelAsk', 'Delete the template "%s"? Tables made from it stay as they are.').replace('%s', t.label))) return;
    this._post('builderDeleteTpl', { tpl_id: id }).then(function (res) {
      if (!res || res.error) return self._toast((res && res.errors && res.errors[0]) || self.t('error', 'Something went wrong. Please try again.'), true);
      D.templates = D.templates.filter(function (x) {
        return x.id !== id;
      });
      self._dropLib();
      self.render();
    });
  };

  root.PtsDesign = {
    create: function (o) {
      return new Design(o);
    },
  };
})(window);
