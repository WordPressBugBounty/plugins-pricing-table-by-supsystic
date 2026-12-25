/**
 * Pricing Tables by Supsystic — builder engine (stage 2): component model, parser of the existing table markup
 * and serializer back to exactly the same saved format.
 *
 * - Lossless: every element keeps its tag, its attributes in their order and their raw values, and its children
 *   (text, comments). Serializing a model that was not edited gives the markup the old editor saved
 *   (jQuery .html() of .ptsBlockContent), minus the old editor's leftovers listed in JUNK.
 * - Typed components (table parts, plans, cells, switch boxes, objects) sit on top of the generic tree; they add
 *   meaning, never change the markup by themselves.
 * - Parsing runs in an inert document: no script runs, no image loads, the page is not touched.
 * - Twig: the HTML of a never-saved table is Twig source. The only Twig block found in the HTML of the templates is
 *   `{% if (table.params.enb_desc_col.val == 1 or isEditMode) %}` around the description column; it is kept as it
 *   is, so the site shows the table exactly as before the first save.
 *
 * window.PtsEngine = { parse, serialize, roundTrip, Component, TableModel, toggle: { decode, encode }, kindOf }
 */
(function (root) {
  'use strict';

  var VOID = { area: 1, base: 1, basefont: 1, bgsound: 1, br: 1, col: 1, embed: 1, frame: 1, hr: 1, img: 1, input: 1, keygen: 1, link: 1, meta: 1, param: 1, source: 1, track: 1, wbr: 1 };
  var RAWTEXT = { style: 1, script: 1, xmp: 1, iframe: 1, noembed: 1, noframes: 1, plaintext: 1 };
  // Old editor leftovers dropped on save (decision of 2026-12-24, see _work/fix/pricing-table/KNOWLEDGE.md)
  var JUNK_ATTR = /^(contenteditable|spellcheck|data-mce-[\w-]+|data-reset)$/i;
  var JUNK_CLASS = /^(mce-[\w-]+|ui-sortable|ui-sortable-handle)$/;
  var TWIG_DESC_IF = /^\{%\s*if\s*\(\s*table\.params\.enb_desc_col\.val\s*==\s*1\s+or\s+isEditMode\s*\)\s*%\}$/;
  var TWIG_ENDIF = /^\{%\s*endif\s*%\}$/;

  var uid = 0;

  // ---------------------------------------------------------------- serialization helpers (HTML fragment serialization)
  // "{" is written as &#123; everywhere: the table HTML is shown through Twig, typed text must never run as Twig
  // (the server escapes "{{", "{%" and "{#" too, classes/req.php builderHtmlForStorage)
  function escAttr(s) {
    return String(s).replace(/&/g, '&amp;').replace(/\{/g, '&#123;').replace(/\u00a0/g, '&nbsp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  }
  function escText(s) {
    return String(s).replace(/&/g, '&amp;').replace(/\{/g, '&#123;').replace(/\u00a0/g, '&nbsp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  }
  // Chrome stopped escaping < and > in attribute values only in some versions; the serializer follows the browser
  // it runs in, so an untouched table serializes exactly like the old editor's .html() there.
  var ATTR_LTGT = null;
  function browserEscapesLtGtInAttr(doc) {
    if (ATTR_LTGT === null) {
      try {
        var d = doc.createElement('div');
        d.setAttribute('title', '<>');
        var w = doc.createElement('div');
        w.appendChild(d);
        ATTR_LTGT = w.innerHTML.indexOf('&lt;') >= 0;
      } catch (e) {
        ATTR_LTGT = true;
      }
    }
    return ATTR_LTGT;
  }
  function escAttrFor(doc) {
    if (browserEscapesLtGtInAttr(doc)) return escAttr;
    return function (s) {
      return String(s).replace(/&/g, '&amp;').replace(/\{/g, '&#123;').replace(/\u00a0/g, '&nbsp;').replace(/"/g, '&quot;');
    };
  }
  var inert = null;
  function inertDoc() {
    if (!inert) inert = document.implementation.createHTMLDocument('pts-engine');
    return inert;
  }

  // ---------------------------------------------------------------- toggle data (PRO switch): same codec as admin.pro.tables.js
  var toggle = {
    decode: function (raw) {
      if (raw === null || raw === undefined || raw === '') return null;
      try {
        return JSON.parse(decodeURIComponent(escape(atob(raw))));
      } catch (e) {
        /* not base64: the front end also accepts plain JSON */
      }
      try {
        return JSON.parse(raw);
      } catch (e2) {
        return undefined; // unreadable
      }
    },
    encode: function (obj) {
      return btoa(unescape(encodeURIComponent(JSON.stringify(obj))));
    },
  };

  // ---------------------------------------------------------------- nodes
  function TextNode(text) {
    this.nodeType = 3;
    this.text = text;
    this.parent = null;
  }
  TextNode.prototype.toHTML = function (ctx) {
    var p = this.parent;
    if (p && RAWTEXT[p.tag]) return this.text;
    return escText(this.text);
  };
  TextNode.prototype.clone = function () {
    return new TextNode(this.text);
  };
  TextNode.prototype.toDOM = function (doc) {
    return doc.createTextNode(this.text);
  };

  function CommentNode(text) {
    this.nodeType = 8;
    this.text = text;
    this.parent = null;
  }
  CommentNode.prototype.toHTML = function () {
    return '<!--' + this.text + '-->';
  };
  CommentNode.prototype.clone = function () {
    return new CommentNode(this.text);
  };
  CommentNode.prototype.toDOM = function (doc) {
    return doc.createComment(this.text);
  };

  /**
   * Component: one element of the table markup.
   * type: generic | container | switch | cols | column | colContent | badge | part | cell | tog | element
   * props: meaning found by the parser (part name, plan kind, object kind…); never serialized by itself.
   */
  function Component(tag, attrs) {
    this.nodeType = 1;
    this.cid = ++uid;
    this.tag = tag;
    this.attrs = attrs || []; // [[name, value], …] in document order
    this.children = [];
    this.parent = null;
    this.type = 'generic';
    this.props = {};
  }
  Component.prototype.get = function (name) {
    for (var i = 0; i < this.attrs.length; i++) if (this.attrs[i][0] === name) return this.attrs[i][1];
    return null;
  };
  Component.prototype.has = function (name) {
    return this.get(name) !== null;
  };
  Component.prototype.set = function (name, value) {
    for (var i = 0; i < this.attrs.length; i++) {
      if (this.attrs[i][0] === name) {
        this.attrs[i][1] = String(value);
        return this;
      }
    }
    this.attrs.push([name, String(value)]);
    return this;
  };
  Component.prototype.remove = function (name) {
    this.attrs = this.attrs.filter(function (a) {
      return a[0] !== name;
    });
    return this;
  };
  Component.prototype.classes = function () {
    var c = this.get('class');
    return c ? c.split(/\s+/).filter(Boolean) : [];
  };
  Component.prototype.hasClass = function (c) {
    return this.classes().indexOf(c) >= 0;
  };
  Component.prototype.addClass = function (c) {
    if (!this.hasClass(c)) {
      var v = this.get('class');
      this.set('class', v ? v.replace(/\s+$/, '') + ' ' + c : c);
    }
    return this;
  };
  Component.prototype.removeClass = function (c) {
    if (this.hasClass(c)) {
      this.set(
        'class',
        this.classes()
          .filter(function (x) {
            return x !== c;
          })
          .join(' '),
      );
    }
    return this;
  };
  Component.prototype.append = function (child) {
    return this.insert(child, this.children.length);
  };
  Component.prototype.insert = function (child, index) {
    if (child.parent) child.parent.detach(child);
    child.parent = this;
    this.children.splice(Math.max(0, Math.min(index, this.children.length)), 0, child);
    return child;
  };
  Component.prototype.detach = function (child) {
    var i = this.children.indexOf(child);
    if (i >= 0) this.children.splice(i, 1);
    child.parent = null;
    return i;
  };
  Component.prototype.index = function () {
    return this.parent ? this.parent.children.indexOf(this) : -1;
  };
  Component.prototype.elements = function () {
    return this.children.filter(function (c) {
      return c.nodeType === 1;
    });
  };
  Component.prototype.walk = function (fn) {
    if (fn(this) === false) return false;
    for (var i = 0; i < this.children.length; i++) {
      var c = this.children[i];
      if (c.nodeType === 1 && c.walk(fn) === false) return false;
    }
    return true;
  };
  Component.prototype.findAll = function (pred) {
    var out = [];
    this.walk(function (c) {
      if (pred(c)) out.push(c);
    });
    return out;
  };
  Component.prototype.find = function (pred) {
    var hit = null;
    this.walk(function (c) {
      if (pred(c)) {
        hit = c;
        return false;
      }
    });
    return hit;
  };
  Component.prototype.closest = function (pred) {
    var c = this;
    while (c && c.nodeType === 1) {
      if (pred(c)) return c;
      c = c.parent;
    }
    return null;
  };
  Component.prototype.clone = function () {
    var c = new Component(
      this.tag,
      this.attrs.map(function (a) {
        return [a[0], a[1]];
      }),
    );
    c.type = this.type;
    c.props = JSON.parse(JSON.stringify(this.props));
    this.children.forEach(function (ch) {
      c.append(ch.clone());
    });
    return c;
  };
  Component.prototype.text = function () {
    var s = '';
    this.children.forEach(function (ch) {
      if (ch.nodeType === 3) s += ch.text;
      else if (ch.nodeType === 1) s += ch.text();
    });
    return s;
  };
  Component.prototype.toHTML = function (ctx) {
    ctx = ctx || {};
    var ea = ctx.escAttr || escAttr;
    var out = '<' + this.tag;
    for (var i = 0; i < this.attrs.length; i++) out += ' ' + this.attrs[i][0] + '="' + ea(this.attrs[i][1]) + '"';
    out += '>';
    if (VOID[this.tag]) return this.wrapTwig(out, ctx);
    out += this.innerHTML(ctx) + '</' + this.tag + '>';
    return this.wrapTwig(out, ctx);
  };
  Component.prototype.wrapTwig = function (html, ctx) {
    if (ctx.twig !== false && this.props.twigIf) return this.props.twigIf.open + html + this.props.twigIf.close;
    return html;
  };
  Component.prototype.innerHTML = function (ctx) {
    var s = '';
    for (var i = 0; i < this.children.length; i++) s += this.children[i].toHTML(ctx);
    return s;
  };
  Component.prototype.toDOM = function (doc, map) {
    var el = doc.createElement(this.tag);
    for (var i = 0; i < this.attrs.length; i++) {
      try {
        el.setAttribute(this.attrs[i][0], this.attrs[i][1]);
      } catch (e) {
        /* an attribute name the DOM refuses: keep it in the model only */
      }
    }
    var host = this.tag === 'template' ? el.content : el;
    for (var j = 0; j < this.children.length; j++) host.appendChild(this.children[j].toDOM(doc, map));
    if (map) map.set(el, this);
    return el;
  };

  // ---------------------------------------------------------------- object kinds (same rules as the old elements)
  function kindOf(c) {
    var obj = c.get('data-obj');
    if (obj) return obj;
    var t = c.get('data-type') || '',
      e = c.get('data-el') || '';
    if (t === 'btn' || e === 'btn') return 'btn';
    if (t === 'icon' || e === 'table_cell_icon') return 'icon';
    if (t === 'video') return 'video';
    if (t === 'img' || e === 'table_cell_img' || e === 'tabel_cell_img' || e === 'img') return 'img';
    return 'txt';
  }

  var PARTS = { ptsColHeader: 'header', ptsColDesc: 'desc', ptsRows: 'rows', ptsColFooter: 'footer' };
  function classify(c) {
    var cl = c.classes();
    var has = function (x) {
      return cl.indexOf(x) >= 0;
    };
    if (has('ptsSwitchWrapper')) {
      c.type = 'switch';
      c.props.switchType = c.get('data-switch-type') || '';
      return;
    }
    if (has('ptsContainer')) return void (c.type = 'container');
    if (has('ptsColsWrapper')) return void (c.type = 'cols');
    if (has('ptsCol')) {
      c.type = 'column';
      c.props.kind = has('ptsTableDescCol') ? 'desc' : 'plan';
      var n = cl.filter(function (x) {
        return /^ptsCol-\d+$/.test(x);
      })[0];
      c.props.num = n ? parseInt(n.slice(7), 10) : null;
      return;
    }
    if (has('ptsTableElementContent')) return void (c.type = 'colContent');
    if (has('ptsColBadge')) return void (c.type = 'badge');
    for (var k in PARTS) {
      if (has(k)) {
        c.type = 'part';
        c.props.part = PARTS[k];
        c.props.toggle = has('ptsToggle');
        return;
      }
    }
    if (has('ptsCell')) return void (c.type = 'cell');
    if (has('ptsTog')) return void (c.type = 'tog');
    if (has('ptsEl')) {
      c.type = 'element';
      c.props.kind = kindOf(c);
      c.props.el = c.get('data-el') || '';
    }
  }

  // ---------------------------------------------------------------- parser
  function fromDom(n, stats) {
    if (n.nodeType === 3) return new TextNode(n.data);
    if (n.nodeType === 8) return new CommentNode(n.data);
    if (n.nodeType !== 1) return null;
    var tag = n.namespaceURI === 'http://www.w3.org/1999/xhtml' ? n.localName : n.nodeName;
    var attrs = [];
    for (var i = 0; i < n.attributes.length; i++) {
      var a = n.attributes[i],
        name = a.name,
        value = a.value;
      if (JUNK_ATTR.test(name)) {
        count(stats, 'attr ' + name.replace(/^data-mce-[\w-]+$/, 'data-mce-*'));
        continue;
      }
      if (name === 'class') {
        var toks = value.split(/\s+/).filter(Boolean);
        var kept = toks.filter(function (t) {
          if (JUNK_CLASS.test(t)) {
            count(stats, 'class ' + t);
            return false;
          }
          return true;
        });
        if (kept.length !== toks.length) value = kept.join(' ');
      }
      attrs.push([name, value]);
    }
    if (stats.dropHeights) dropSavedHeights(attrs, stats);
    var c = new Component(tag, attrs);
    var kids = tag === 'template' ? n.content.childNodes : n.childNodes;
    for (var j = 0; j < kids.length; j++) {
      var ch = fromDom(kids[j], stats);
      if (ch) c.append(ch);
    }
    classify(c);
    return c;
  }
  // Heights the old editor measured and saved (style="height: 123.4px" on header/price/row/button parts,
  // min-height: auto on plans): the front end measures again on every page. Dropped only with opts.dropSavedHeights.
  function dropSavedHeights(attrs, stats) {
    var cls = '',
      si = -1;
    attrs.forEach(function (a, i) {
      if (a[0] === 'class') cls = ' ' + a[1] + ' ';
      if (a[0] === 'style') si = i;
    });
    if (si < 0) return;
    var part = /\s(ptsColHeader|ptsColDesc|ptsColFooter|ptsCell|ptsRows)\s/.test(cls),
      col = /\sptsCol\s/.test(cls);
    if (!part && !col) return;
    var decl = attrs[si][1].split(';'),
      kept = decl.filter(function (d) {
        var t = d.trim();
        if (part && /^height\s*:\s*(\d+(\.\d+)?px|auto)$/i.test(t)) {
          count(stats, 'saved height');
          return false;
        }
        if (col && /^min-height\s*:\s*auto$/i.test(t)) {
          count(stats, 'saved min-height');
          return false;
        }
        return true;
      });
    if (kept.length === decl.length) return;
    var v = kept.join(';').trim();
    if (v.replace(/;/g, '').trim()) attrs[si][1] = v;
    else attrs.splice(si, 1);
  }
  function count(stats, key) {
    stats.dropped[key] = (stats.dropped[key] || 0) + 1;
  }

  // Twig in the HTML source: find what wraps the description column (the only block the templates use)
  function readTwig(source, stats) {
    var out = { desc: null };
    if (!source || (source.indexOf('{%') < 0 && source.indexOf('{{') < 0)) return out;
    var tags = [];
    var marked = source.replace(/\{%[\s\S]*?%\}/g, function (m) {
      tags.push(m);
      return '<!--PTSTWIG:' + (tags.length - 1) + '-->';
    });
    var vars = source.match(/\{\{[\s\S]*?\}\}/g) || [];
    vars.forEach(function (v) {
      if (!/^\{\{\s*table\.view_id\s*\}\}$/.test(v)) stats.twigOther.push(v);
    });
    var host = inertDoc().createElement('div');
    host.innerHTML = marked;
    var walker = inertDoc().createTreeWalker(host, 128 /* comments */);
    var used = {};
    var node;
    while ((node = walker.nextNode())) {
      var m = /^PTSTWIG:(\d+)$/.exec(node.data);
      if (!m) continue;
      var idx = +m[1],
        tag = tags[idx];
      if (!TWIG_DESC_IF.test(tag)) continue;
      var el = node.nextSibling;
      while (el && el.nodeType === 3 && !el.data.trim()) el = el.nextSibling;
      if (!el || el.nodeType !== 1 || !el.classList.contains('ptsTableDescCol')) continue;
      var after = el.nextSibling;
      while (after && after.nodeType === 3 && !after.data.trim()) after = after.nextSibling;
      var m2 = after && after.nodeType === 8 ? /^PTSTWIG:(\d+)$/.exec(after.data) : null;
      if (!m2 || !TWIG_ENDIF.test(tags[+m2[1]])) continue;
      out.desc = { open: tag, close: tags[+m2[1]] };
      used[idx] = used[+m2[1]] = 1;
    }
    tags.forEach(function (t, i) {
      if (!used[i]) stats.twigOther.push(t);
    });
    return out;
  }

  /**
   * parse(contentHtml, { source, params, css, viewId })
   *  contentHtml: what the editor shows inside .ptsBlockContent (the table rendered in edit mode)
   *  source: the html column as stored (Twig for a never-saved table), to keep the Twig blocks
   */
  function parse(contentHtml, opts) {
    opts = opts || {};
    var stats = { dropped: {}, twigOther: [], types: {}, kinds: {}, toggles: { boxes: 0, values: 0, unreadable: 0, keys: {} }, dropHeights: !!opts.dropSavedHeights };
    var host = inertDoc().createElement('div');
    host.innerHTML = contentHtml || '';
    var rootC = new Component('#fragment', []);
    rootC.type = 'fragment';
    for (var i = 0; i < host.childNodes.length; i++) {
      var ch = fromDom(host.childNodes[i], stats);
      if (ch) rootC.append(ch);
    }
    var model = new TableModel(rootC, opts, stats);
    var tw = readTwig(opts.source || '', stats);
    if (tw.desc) {
      var desc = model.descColumn();
      if (desc) desc.props.twigIf = tw.desc;
      else stats.twigOther.push(tw.desc.open);
    }
    rootC.walk(function (c) {
      if (c === rootC) return;
      stats.types[c.type] = (stats.types[c.type] || 0) + 1;
      if (c.type === 'element') stats.kinds[c.props.kind] = (stats.kinds[c.props.kind] || 0) + 1;
      if (c.type === 'tog') {
        var any = false;
        c.attrs.forEach(function (a) {
          var m = /^data-toggle-(.+)$/.exec(a[0]);
          if (!m) return;
          any = true;
          stats.toggles.values++;
          stats.toggles.keys[m[1]] = (stats.toggles.keys[m[1]] || 0) + 1;
          if (toggle.decode(a[1]) === undefined) stats.toggles.unreadable++;
        });
        if (any) stats.toggles.boxes++;
      }
    });
    return model;
  }

  // ---------------------------------------------------------------- table model
  function TableModel(rootC, opts, stats) {
    this.root = rootC;
    this.params = opts.params || {};
    this.css = opts.css === undefined ? null : opts.css;
    this.viewId = opts.viewId || '';
    this.stats = stats;
  }
  TableModel.prototype.findAll = function (type) {
    return this.root.findAll(function (c) {
      return c.type === type;
    });
  };
  TableModel.prototype.columns = function () {
    var cols = this.root.find(function (c) {
      return c.type === 'cols';
    });
    return cols
      ? cols.elements().filter(function (c) {
          return c.type === 'column';
        })
      : [];
  };
  TableModel.prototype.plans = function () {
    return this.columns().filter(function (c) {
      return c.props.kind === 'plan';
    });
  };
  TableModel.prototype.descColumn = function () {
    return (
      this.columns().filter(function (c) {
        return c.props.kind === 'desc';
      })[0] || null
    );
  };
  TableModel.prototype.switchBox = function () {
    return this.root.find(function (c) {
      return c.type === 'switch';
    });
  };
  TableModel.prototype.options = function () {
    var p = this.params.option_name_input;
    var raw = p && typeof p === 'object' ? p.val : p;
    if (!raw) return null;
    var o = toggle.decode(raw);
    return o && o.options ? o : null;
  };
  TableModel.prototype.serialize = function (opts) {
    return serialize(this, opts);
  };
  /**
   * Switch options as a list [{key, name}] and the default key. Old format (names only, data-toggle-<index>)
   * is read too: the key of an option is then its index, as in the old attributes.
   */
  TableModel.prototype.switchOptions = function () {
    var o = this.options();
    if (!o) return { options: [], selected: null, legacy: false };
    var legacy = o.options.length && typeof o.options[0] !== 'object';
    var list = o.options.map(function (x, i) {
      // save: the "Save X%" badge of the option (stage 6 item 11), only in the new format
      return legacy ? { key: String(i), name: String(x), save: '' } : { key: String(x.key), name: String(x.name), save: x.save ? String(x.save) : '' };
    });
    var sel = o.selected_options;
    if (legacy) {
      var idx = o.options.indexOf(sel);
      sel = idx >= 0 ? String(idx) : list.length ? list[0].key : null;
    }
    if (!list.some(function (x) { return x.key === sel; })) sel = list.length ? list[0].key : null;
    return { options: list, selected: sel, legacy: legacy };
  };
  /** Boxes that change with the switch: every .ptsTog inside a .ptsToggle part. */
  TableModel.prototype.toggleBoxes = function () {
    return this.root.findAll(function (c) {
      return c.type === 'tog' && !!c.closest(function (p) { return p.type === 'part' && p.props.toggle; });
    });
  };

  // ---------------------------------------------------------------- switch states of one box (PRO)
  // The value of an option is stored in data-toggle-<key> = base64(JSON); the main HTML is the default option.
  // stateToElement / elementToState follow the PRO front end (frontend.pro.tables.js replaceToggleHtml) and the
  // PRO editor (admin.pro.tables.js updateToggleHtml) field by field, so old and new tables read the same.
  function boxObject(tog) {
    return (
      tog.elements().filter(function (c) {
        return c.type === 'element';
      })[0] || tog.find(function (c) { return c !== tog && c.type === 'element'; })
    );
  }
  function stateRaw(tog, key) {
    return tog.get('data-toggle-' + key);
  }
  function parseInto(html) {
    var host = inertDoc().createElement('div');
    host.innerHTML = html || '';
    var out = [];
    for (var i = 0; i < host.childNodes.length; i++) {
      var c = fromDom(host.childNodes[i], { dropped: {} });
      if (c) out.push(c);
    }
    return out;
  }
  function setInner(c, html) {
    c.children.slice().forEach(function (ch) {
      c.detach(ch);
    });
    parseInto(html).forEach(function (ch) {
      c.append(ch);
    });
  }
  /** The object of a box as the site shows it for option data `j` (cur = the object in the main HTML). */
  function stateToElement(cur, j) {
    var el = cur.clone();
    if (!j || typeof j !== 'object') return el;
    if (j.type) el.set('data-el', j.type);
    var t = j.d_type === undefined ? j.type : j.d_type;
    if (t === 'btn' || (j.type === 'btn' && j.d_type === 'txt')) {
      el.set('data-type', 'btn');
      el.set('data-bgcolor', j.bgcolor || '#fff');
      el.set('data-bgcolor-to', j.bgcolor_to || 'txt');
      el.set('data-bgcolor-elements', j.bgcolor_elements || '.ptsEditArea');
      el.remove('data-icon');
      var a = el.find(function (c) { return c.tag === 'a'; });
      if (!a) {
        a = new Component('a', [['class', 'ptsEditArea ptsInputShell']]);
        setInner(el, '');
        el.append(a);
      }
      a.set('href', j.href || '#');
      // white only for data without a style (old switches); a button saved by the builder keeps its own look
      a.set('style', j.style !== undefined && j.style !== null ? j.style : 'color: #fff');
      if (a.get('style') === '') a.remove('style');
      setInner(a, j.text || '');
    } else if (t === 'table_cell_icon' || t === 'icon') {
      el.set('data-type', 'icon');
      setInner(el, j.html || '');
      if (j.icon) el.set('data-icon', j.icon);
    } else if (t === 'table_cell_img' || t === 'img') {
      el.set('data-type', 'img');
      el.remove('data-icon');
      var area = '<div class="ptsElArea">';
      var img = '<img src="' + escAttr(j.src || '') + '" style="' + escAttr(j.style || '') + '" alt="">';
      if (j.link) area += '<a href="' + escAttr(j.link.href || '#') + '"' + (j.link.target ? ' target="' + escAttr(j.link.target) + '"' : '') + (j.link.rel ? ' rel="' + escAttr(j.link.rel) + '"' : '') + (j.link.title ? ' title="' + escAttr(j.link.title) + '"' : '') + ' class="ptsLink">' + img + '</a>';
      else area += img;
      setInner(el, area + '</div>');
    } else {
      el.set('data-type', 'txt');
      el.remove('data-icon');
      setInner(el, j.html || '');
    }
    // last rule of the PRO front end: an icon name is kept for every kind but button, text and image
    if (j.icon && t !== 'btn' && t !== 'table_cell_txt' && t !== 'table_cell_img' && t !== 'img') el.set('data-icon', j.icon);
    // a different kind of object in this option: the classes the PRO front end gives it (TinyMCE class left out)
    var before = kindOf(cur),
      after = kindOf(el);
    if (before !== after) {
      el.set('class', { btn: 'ptsEl ptsElInput ptsActBtn', icon: 'ptsIcon ptsEl ptsElInput', img: 'ptsEl ptsElImg ptsElWithArea' }[after] || 'ptsEl');
      if (after !== 'btn') ['data-bgcolor', 'data-bgcolor-to', 'data-bgcolor-elements'].forEach(function (a) { el.remove(a); });
    }
    classify(el);
    return el;
  }
  /** Option data of an object, the fields the PRO editor writes (button text keeps its markup, e.g. an icon). */
  function elementToState(el) {
    var type = el.get('data-el') || 'table_cell_txt',
      o = { type: type },
      kind = kindOf(el);
    if (type === 'btn' || kind === 'btn' || kind === 'pay') {
      var a = el.find(function (c) { return c.tag === 'a'; });
      o.type = 'btn';
      o.text = a ? a.innerHTML({}) : '';
      o.href = a ? a.get('href') : null;
      o.bgcolor = el.get('data-bgcolor');
      o.bgcolor_to = el.get('data-bgcolor-to');
      o.bgcolor_elements = el.get('data-bgcolor-elements');
      // "" for a button without a style: the front ends then leave its look to the table css (no field = white text, as
      // the old switches had it)
      o.style = a ? a.get('style') || '' : null;
    } else if (type === 'table_cell_icon') {
      o.icon = el.get('data-icon');
      o.html = el.innerHTML({});
    } else if (type === 'table_cell_img' || type === 'img' || type === 'tabel_cell_img') {
      var im = el.find(function (c) { return c.tag === 'img'; }),
        ln = el.find(function (c) { return c.tag === 'a'; });
      o.style = im ? im.get('style') : null;
      o.src = im ? im.get('src') : null;
      if (ln) o.link = { href: ln.get('href') || '#', target: ln.get('target') || '', rel: ln.get('rel') || '', title: ln.get('title') || '' };
    } else {
      o.html = el.innerHTML({});
    }
    // shown as another kind than its data-el (the PRO editor writes d_type then, e.g. an icon shown as text)
    var natural = { btn: 'btn', table_cell_icon: 'icon', table_cell_img: 'img', tabel_cell_img: 'img', img: 'img', table_cell_txt: 'txt' }[type];
    var dt = el.get('data-type');
    if (dt && natural && dt !== natural && o.type !== 'btn') o.d_type = dt;
    // JSON.stringify drops undefined only: null fields of a missing attribute are dropped like jQuery's undefined
    Object.keys(o).forEach(function (k) {
      if (o[k] === null) delete o[k];
    });
    return o;
  }
  TableModel.prototype.stateOf = function (tog, key) {
    return toggle.decode(stateRaw(tog, key));
  };
  /** The object of a box for option `key`, as the site shows it (the main HTML when the box has no data for it). */
  TableModel.prototype.objectFor = function (tog, key) {
    var cur = boxObject(tog);
    if (!cur) return null;
    var j = this.stateOf(tog, key);
    return j ? stateToElement(cur, j) : cur.clone();
  };
  /** Write option `key` of a box from an object (after an edit). Raw values of untouched options are kept as they are. */
  TableModel.prototype.setState = function (tog, key, el) {
    tog.set('data-toggle-' + key, toggle.encode(elementToState(el)));
  };

  /**
   * serialize(model, { twig: true, restoreViewId: true }) → the html to save, in the old format.
   */
  function serialize(model, opts) {
    opts = opts || {};
    var ctx = { twig: opts.twig !== false, escAttr: escAttrFor(inertDoc()) };
    var html = model.root.innerHTML(ctx);
    if (opts.restoreViewId !== false && model.viewId) html = html.split(model.viewId).join('{{table.view_id}}');
    return html;
  }

  /** The view the canvas will show: the model as live DOM (component ↔ element map). */
  function render(model, doc, map) {
    doc = doc || inertDoc();
    var frag = doc.createDocumentFragment();
    model.root.children.forEach(function (c) {
      frag.appendChild(c.toDOM(doc, map));
    });
    return frag;
  }

  /**
   * roundTrip(contentHtml, opts): open without edits and save. Also checks that the DOM the canvas would show
   * serializes to the same markup as the model (view and serializer agree).
   */
  function roundTrip(contentHtml, opts) {
    var model = parse(contentHtml, opts);
    var html = serialize(model);
    var host = inertDoc().createElement('div');
    host.appendChild(render(model, inertDoc()));
    var viewHtml = host.innerHTML;
    var modelHtml = serialize(model, { twig: false, restoreViewId: false });
    return {
      html: html,
      stats: model.stats,
      viewMatchesModel: viewHtml === modelHtml,
      viewDiffAt: viewHtml === modelHtml ? -1 : firstDiff(viewHtml, modelHtml),
      plans: model.plans().length,
      desc: !!model.descColumn(),
      twigDesc: !!(model.descColumn() && model.descColumn().props.twigIf),
      switchBox: !!model.switchBox(),
    };
  }
  function firstDiff(a, b) {
    var n = Math.min(a.length, b.length);
    for (var i = 0; i < n; i++) if (a[i] !== b[i]) return i;
    return n;
  }

  root.PtsEngine = {
    version: '0.2.0',
    parse: parse,
    serialize: serialize,
    render: render,
    roundTrip: roundTrip,
    Component: Component,
    TextNode: TextNode,
    TableModel: TableModel,
    toggle: toggle,
    kindOf: kindOf,
    stateToElement: stateToElement,
    elementToState: elementToState,
    parseFragment: parseInto,
    JUNK_ATTR: JUNK_ATTR,
    JUNK_CLASS: JUNK_CLASS,
  };
})(window);
