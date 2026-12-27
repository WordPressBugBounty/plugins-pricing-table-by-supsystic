/**
 * Pricing Tables builder — inspector (right panel).
 *
 * Nothing selected: the table settings (params[key].val, the keys and values of the old editor, INVENTORY §5),
 * Main and Design. A change is one step of the history (canvas.setParams); what the old editor also changed in the
 * table HTML with a setting goes into the same step (classes ptsHide / ptsShow of the parts, padding of the plans),
 * so the saved table is what the old editor saved. "Find a setting" finds a field by its label or its params key.
 *
 * window.PtsInspector.create({ canvas, data, i18n, el: { head, tabs, search, body }, other(sel) → html }) → inspector
 */
(function (root) {
  'use strict';

  function $$(s, r) {
    return Array.prototype.slice.call((r || document).querySelectorAll(s));
  }
  function esc(s) {
    return String(s === null || s === undefined ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function hex6(v) {
    v = String(v || '').trim();
    if (/^#[0-9a-f]{6}$/i.test(v)) return v.toLowerCase();
    if (/^#[0-9a-f]{3}$/i.test(v)) return ('#' + v[1] + v[1] + v[2] + v[2] + v[3] + v[3]).toLowerCase();
    var m = /^rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/i.exec(v);
    if (m) {
      return (
        '#' +
        [m[1], m[2], m[3]]
          .map(function (n) {
            return ('0' + Math.max(0, Math.min(255, +n)).toString(16)).slice(-2);
          })
          .join('')
      );
    }
    // a colour name ("black", as the old editor wrote them): its value, through the browser
    if (/^[a-z]+$/i.test(v) && root.document) {
      var cx = hex6.cx || (hex6.cx = root.document.createElement('canvas').getContext('2d'));
      if (cx) {
        cx.fillStyle = '#010203';
        cx.fillStyle = v;
        var f = String(cx.fillStyle).toLowerCase();
        if (/^#[0-9a-f]{6}$/.test(f) && f !== '#010203') return f;
      }
    }
    return '#ffffff';
  }
  /** style attribute with one property set (null removes it), written the way the browser writes element.style */
  function styleWith(style, prop, val) {
    var decl = String(style || '')
      .split(';')
      .map(function (d) {
        return d.trim();
      })
      .filter(function (d) {
        return d && d.split(':')[0].trim().toLowerCase() !== prop;
      });
    if (val !== null && val !== undefined) decl.push(prop + ': ' + val);
    return decl.length ? decl.join('; ') + ';' : null;
  }

  function Inspector(o) {
    this.o = o;
    this.canvas = o.canvas;
    this.T = o.i18n || {};
    this.L = this.T.insp || {};
    this.tab = {};
    this.H = {};
    this.hid = 0;
    this._bind();
  }
  Inspector.prototype.t = function (k, fallback) {
    return this.L[k] || fallback || k;
  };

  // ---------------------------------------------------------------- field builders
  Inspector.prototype.h = function (fn) {
    var id = 'h' + ++this.hid;
    this.H[id] = fn;
    return id;
  };
  Inspector.prototype.F = function (label, ctl, o) {
    o = o || {};
    var words = (label + ' ' + (o.key || '') + ' ' + (o.words || '')).toLowerCase();
    return (
      '<div class="fld' +
      (o.full ? ' full' : '') +
      '" data-lbl="' +
      esc(words) +
      '"' +
      '><label>' +
      (o.html ? label : esc(label)) +
      // the PRO mark only while PRO is not active: it says what it is and opens the PRO window of the feature
      (o.pro && !this.o.data.isPro ? ' ' + this.proTag(upsellOf(o.key, o)) : '') +
      '</label><div class="ctl">' +
      ctl +
      '</div>' +
      (o.note ? '<p class="note">' + esc(o.note) + '</p>' : '') +
      '</div>'
    );
  };
  /** The PRO window of a field (modules/upsell: toggle, schedule, ajax, access, templates); '' = the PRO page */
  function upsellOf(key, o) {
    if (o && o.upsell) return o.upsell;
    key = String(key || '');
    if (/^switch_|^toggle/.test(key)) return 'toggle';
    if (/schedule/.test(key)) return 'schedule';
    if (/^ajax/.test(key)) return 'ajax';
    if (/^access|role/.test(key)) return 'access';
    return '';
  }
  /** The PRO mark of a locked field: a hint on hover; a click opens the PRO window of the feature, else the PRO page */
  Inspector.prototype.proTag = function (feature) {
    var url = String(this.o.data.proUrl || 'https://supsystic.com/plugins/pricing-table/').replace('utm_medium=templates', 'utm_medium=builder_' + (feature || 'pro'));
    return '<a class="tag-pro" href="' + esc(url) + '" target="_blank" rel="noopener"' + (feature ? ' data-pts-upsell="' + esc(feature) + '"' : '') + ' title="' + esc(this.t('proTagTip', 'Available in PRO. Click to see what PRO gives.')) + '">PRO</a>';
  };
  Inspector.prototype.S = function (title, body, tab) {
    return '<div class="sec" data-tab="' + esc(tab) + '"><h5>' + esc(title) + '</h5>' + body + '</div>';
  };
  Inspector.prototype.cSwitch = function (on, fn, disabled) {
    return '<span class="sw"><input type="checkbox" data-h="' + this.h(fn) + '"' + (on ? ' checked' : '') + (disabled ? ' disabled' : '') + '><span></span></span>';
  };
  Inspector.prototype.cSel = function (val, opts, fn, disabled) {
    return (
      '<select data-h="' +
      this.h(fn) +
      '"' +
      (disabled ? ' disabled' : '') +
      '>' +
      opts
        .map(function (op) {
          var v = Array.isArray(op) ? op[0] : op,
            l = Array.isArray(op) ? op[1] : op;
          return '<option value="' + esc(v) + '"' + (String(v) === String(val) ? ' selected' : '') + '>' + esc(l) + '</option>';
        })
        .join('') +
      '</select>'
    );
  };
  Inspector.prototype.cSeg = function (val, opts, fn) {
    var id = this.h(fn);
    return (
      '<div class="segf">' +
      opts
        .map(function (op) {
          return '<button type="button" data-hseg="' + id + '" data-v="' + esc(op[0]) + '" class="' + (String(op[0]) === String(val) ? 'on' : '') + '"' + (op[2] ? ' title="' + esc(op[2]) + '" aria-label="' + esc(op[2]) + '"' : '') + (op[3] ? ' data-pts-upsell="' + esc(op[3]) + '"' : '') + '>' + op[1] + '</button>';
        })
        .join('') +
      '</div>'
    );
  };
  Inspector.prototype.cNum = function (val, unit, fn, min, max) {
    var id = this.h(fn);
    var v = esc(val);
    return (
      '<input type="range" min="' + (min || 0) + '" max="' + (max || 100) + '" value="' + v + '" data-h="' + id + '" data-pair="1">' +
      '<input type="number" min="' + (min || 0) + '" max="' + (max || 100) + '" value="' + v + '" data-h="' + id + '" data-pair="1"><span class="unit">' + esc(unit) + '</span>'
    );
  };
  /** A colour field: the swatch shows the colour in use (the placeholder's when the field is empty) */
  Inspector.prototype.cClr = function (val, fn, placeholder) {
    var id = this.h(fn);
    return '<span class="clr"><input type="color" value="' + hex6(val || placeholder) + '" data-h="' + id + '"><input type="text" value="' + esc(val || '') + '" placeholder="' + esc(placeholder || '') + '" data-h="' + id + '"></span>';
  };

  /** Copy or Empty for a new plan / row (the menu of pts-bars.js; without it: a copy, as before) */
  Inspector.prototype.addChoice = function (anchor, pick) {
    if (root.PtsAddChoice && anchor && anchor.getBoundingClientRect) root.PtsAddChoice(anchor, this.T.add, pick);
    else pick(false);
  };
  Inspector.prototype.btn = function (label, fn, cls, title) {
    return '<button type="button" class="btn sm ' + (cls || '') + '" data-hc="' + this.h(fn) + '"' + (title ? ' title="' + esc(title) + '"' : '') + '>' + label + '</button>';
  };

  // ---------------------------------------------------------------- table settings
  Inspector.prototype.p = function (key, def) {
    var v = this.canvas.param(key);
    return v === undefined || v === null || v === '' ? (def === undefined ? '' : def) : String(v);
  };
  /** One table setting: params[key] (+ more keys, + the HTML changes of the old editor), one step of the history */
  Inspector.prototype.set = function (key, value, label, opts) {
    opts = opts || {};
    var changes = {};
    changes[key] = value;
    if (opts.more) {
      Object.keys(opts.more).forEach(function (k) {
        changes[k] = opts.more[k];
      });
    }
    this.canvas.setParams(changes, label, opts.merge ? key : null, opts.attrs ? opts.attrs(value) : null);
    if (opts.rerender) this.render();
  };
  Inspector.prototype.P = function (key, label, type, o) {
    o = o || {};
    var self = this;
    var cur = this.p(key, o.def);
    if (o.inv) cur = cur === '1' ? '0' : '1';
    var put = function (v) {
      if (o.inv) v = v === '1' ? '0' : '1';
      self.set(key, v, label, { more: o.more ? o.more(v) : null, attrs: o.attrs, merge: type === 'num' || type === 'color' || type === 'text', rerender: type === 'seg' || type === 'switch' || type === 'select' });
    };
    var ctl;
    var off = o.pro && !this.o.data.isPro;
    if (type === 'switch')
      ctl = this.cSwitch(
        cur === '1',
        function (t) {
          put(t.checked ? '1' : '0');
        },
        off,
      );
    else if (type === 'select')
      ctl = this.cSel(
        cur,
        o.opts,
        function (t) {
          put(t.value);
        },
        off,
      );
    else if (type === 'seg')
      ctl = this.cSeg(cur, o.opts, function (t) {
        put(t.getAttribute('data-v'));
      });
    else if (type === 'color')
      ctl = this.cClr(
        cur,
        function (t) {
          var v = t.value.trim();
          if (v === '' || /^#[0-9a-f]{3}([0-9a-f]{3})?$/i.test(v) || /^rgba?\([\d\s.,%]+\)$/i.test(v) || /^[a-z]+$/i.test(v)) put(v);
        },
        this.t('default', 'Default'),
      );
    else if (type === 'text')
      ctl = this.cTxtF(cur, function (t) {
        put(t.value.slice(0, 80));
      }, o.placeholder);
    else if (type === 'num')
      ctl = this.cNum(
        cur || '0',
        o.unit === undefined ? 'px' : o.unit,
        function (t) {
          var n = parseInt(t.value, 10);
          if (!isNaN(n)) put(String(Math.max(o.min || 0, Math.min(o.max || 100000, n))));
        },
        o.min,
        o.max,
      );
    return this.F(label, ctl, { key: key, words: o.words, pro: o.pro, note: o.note });
  };

  /** Parts of every column (the description column too, as the old editor did): kind header | desc | footer */
  Inspector.prototype.partsOf = function (kind) {
    var out = [];
    this.canvas.model.columns().forEach(function (col) {
      col
        .findAll(function (c) {
          return c.type === 'part' && c.props.part === kind;
        })
        .forEach(function (p) {
          out.push(p);
        });
    });
    return out;
  };
  function showHide(comp, show) {
    var cl = comp.classes().filter(function (x) {
      return x !== 'ptsHide' && x !== 'ptsShow';
    });
    cl.push(show ? 'ptsShow' : 'ptsHide');
    return { comp: comp, name: 'class', value: cl.join(' ') };
  }

  Inspector.prototype.tableBody = function () {
    var self = this,
      t = this.t.bind(this),
      cv = this.canvas,
      horizontal = this.p('is_horisontal_row_type') === '1';
    var byTable = this.p('calc_width', 'col') === 'table';
    var measure = this.p('table_width_measure', '%');
    var plans = cv.model.plans();
    var rows = 0;
    if (plans[0]) {
      rows = plans[0].findAll(function (c) {
        return c.type === 'cell';
      }).length;
    }
    var hideAttrs = function (kind) {
      return function (v) {
        return self.partsOf(kind).map(function (p) {
          return showHide(p, v !== '1');
        });
      };
    };
    var main =
      this.S(
        t('size', 'Size'),
        this.P('calc_width', t('widthBy', 'Set width by'), 'seg', { opts: [['table', esc(t('byTable', 'Table'))], ['col', esc(t('byPlan', 'Plan'))]], def: 'col', words: 'calc_width' }) +
          (byTable
            ? this.P('table_width', t('tableWidth', 'Table width'), 'num', { unit: measure, min: 0, max: measure === 'px' ? 3000 : 100 }) +
              this.P('table_width_measure', t('measure', 'Measure'), 'seg', {
                opts: [
                  ['%', '%'],
                  ['px', 'px'],
                ],
                def: '%',
              })
            : this.P('col_width', t('planWidth', 'Plan width'), 'num', { unit: 'px', min: 40, max: 800, def: '186' })) +
          this.P('text_align', t('textAlign', 'Text align'), 'seg', {
            opts: [
              ['left', '<i class="fa fa-align-left"></i>', t('left', 'Left')],
              ['center', '<i class="fa fa-align-center"></i>', t('centre', 'Centre')],
              ['right', '<i class="fa fa-align-right"></i>', t('right', 'Right')],
            ],
            def: 'center',
          }) +
          this.F(
            t('plans', 'Plans'),
            '<span class="ro" title="' + esc(plans.length + ' ' + t('plansLc', 'plans') + ' · ' + rows + ' ' + t('rows', 'rows')) + '">' + plans.length + ' × ' + rows + '</span>' +
              this.btn('<i class="fa fa-plus"></i> ' + esc(t('planBtn', 'Plan')), function (b) {
                self.addChoice(b, function (empty) {
                  cv.addPlan(null, t('addPlan', 'Add plan'), empty);
                });
              }) +
              this.btn('<i class="fa fa-plus"></i> ' + esc(t('rowBtn', 'Row')), function (b) {
                self.addChoice(b, function (empty) {
                  cv.addRow(null, true, t('addRow', 'Add row'), empty);
                });
              }),
            { key: 'cols_num', words: 'rows_num columns count add plan row', full: true },
          ),
        'main',
      ) +
      this.usageSec() +
      this.S(
        t('responsive', 'Responsive'),
        this.modernSec() ||
          this.P('dsbl_responsive', t('responsive', 'Responsive'), 'switch', { inv: true, def: '0', words: 'enb_responsive mobile phone' }) + this.P('resp_min_col_width', t('minPlanWidth', 'Min plan width'), 'num', { unit: 'px', min: 40, max: 600, def: '150', words: 'responsive' }),
        'main',
      ) +
      this.S(
        t('loading', 'Loading'),
        this.P('ajax', t('loadOnClick', 'Load on click'), 'select', {
          opts: [
            ['disable', t('off', 'Off')],
            ['toggle_by_header', t('headerFirst', 'Header first, table on click')],
          ],
          def: 'disable',
          pro: true,
          words: 'ajax toggle_by_header',
          note: t('siteOnly', 'Shown on the site, not in the editor.'),
        }),
        'main',
      ) +
      (this.p('ajax', 'disable') === 'toggle_by_header' ? this.ajaxHeadSec() : '') +
      // Google rich results: a JSON-LD block of the plans and their prices on the site (views/tables.php schemaData)
      this.S(
        t('schemaTitle', 'Google rich results'),
        this.P('schema_on', t('schemaOn', 'Schema.org for Google'), 'switch', {
          def: '0',
          words: 'schema seo google rich results json-ld structured data product offer price',
          note: t('schemaNote', 'Tells Google the plans and the prices of this table (JSON-LD, on the site only). Leave it off when Rank Math, Yoast or WooCommerce already mark this page as a product.'),
        }) +
          (this.p('schema_on', '0') === '1'
            ? this.P('schema_type', t('schemaType', 'Each plan is'), 'seg', { def: 'Product', opts: [['Product', esc(t('schemaProduct', 'A product'))], ['Service', esc(t('schemaService', 'A service'))]], words: 'schema product service' }) +
              this.P('schema_currency', t('schemaCurrency', 'Currency code'), 'text', { def: '', placeholder: 'USD', words: 'schema currency iso code', note: t('schemaCurrencyNote', 'Three letters (USD, EUR, GBP…). Empty: read from the sign of every price ($ = USD). Plans without a price are left out.') })
            : ''),
        'main',
      ) +
      this.statsSec();
    var design =
      this.S(
        t('rowsParts', 'Rows and parts'),
        this.P('enb_desc_col', t('descCol', 'Description column'), 'switch', {
          def: '0',
          words: 'labels column',
          attrs: function (v) {
            var d = cv.model.descColumn();
            return d ? [showHide(d, v === '1')] : [];
          },
        }) +
          this.P('hide_head_row', t('hideHeaders', 'Hide headers'), 'switch', {
            def: '0',
            words: 'enb_head_row header',
            more: function (v) {
              return { enb_head_row: v === '1' ? '0' : '1' };
            },
            attrs: hideAttrs('header'),
          }) +
          (horizontal ? '' : this.P('hide_desc_row', t('hidePrices', 'Hide prices'), 'switch', { def: '0', words: 'price desc', attrs: hideAttrs('desc') })) +
          this.P('hide_foot_row', t('hideButtons', 'Hide buttons'), 'switch', { def: '0', words: 'footer button', attrs: hideAttrs('footer') }) +
          this.P('vert_padding', t('spaceBelow', 'Space below plans'), 'num', {
            unit: 'px',
            min: 0,
            max: 200,
            def: '0',
            words: 'vertical padding',
            attrs: function (v) {
              return cv.model.columns().map(function (c) {
                return { comp: c, name: 'style', value: styleWith(c.get('style'), 'padding-bottom', parseInt(v, 10) + 'px') };
              });
            },
          }),
        'design',
      ) +
      this.S(
        t('look', 'Look'),
        this.P('font_family', t('font', 'Font'), 'select', { opts: [['', t('default', 'Default')]].concat((this.o.data.fonts || []).map(function (f) { return [f, f]; })), def: '', words: 'font_family google' }) +
          // the table's own background (its frame: .ptsContainer) and the plans' background; both work in every template
          // (the kit's frame css reads them), user 12-27
          this.P('container_bg', t('tableBg', 'Table background'), 'color', { words: 'container_bg wrapper container table background colour color' }) +
          this.P('bg_color', t('planBg', 'Plan background'), 'color', { words: 'bg_color background colour color' }) +
          this.P('text_color_header', t('headerText', 'Header text'), 'color', { words: 'colour color' }) +
          this.P('text_color_desc', t('priceText', 'Price text'), 'color', { words: 'colour color desc' }) +
          this.P('text_color', t('rowsText', 'Rows text'), 'color', { words: 'colour color' }),
        'design',
      ) +
      this.planLookSec() +
      this.typoSec() +
      this.effectsSec() +
      this.S(
        t('placement', 'Placement and effects'),
        this.P('table_align', t('tableAlign', 'Table align'), 'seg', {
          opts: [
            ['none', esc(t('none', 'None'))],
            ['left', '<i class="fa fa-align-left"></i>', t('left', 'Left')],
            ['center', '<i class="fa fa-align-center"></i>', t('centre', 'Centre')],
            ['right', '<i class="fa fa-align-right"></i>', t('right', 'Right')],
          ],
          def: 'none',
        }) +
          this.P('enb_hover_animation', t('hoverAnim', 'Hover animation'), 'switch', { def: '0', words: 'lift shadow', note: t('siteOnly', 'Shown on the site, not in the editor.') }) +
          this.P('disable_custom_tooltip_style', t('plainTips', 'Plain tooltips'), 'switch', { def: '0', words: 'tooltip style', note: t('siteOnly', 'Shown on the site, not in the editor.') }) +
          // A2 (stage 6): when the tooltip opens and how it looks; no setting = hover and the classic look, as before
          (this.p('disable_custom_tooltip_style', '0') === '1'
            ? ''
            : this.P('tooltip_trigger', t('tipOpen', 'Tooltips open on'), 'seg', { def: 'hover', opts: [['hover', esc(t('tipHover', 'Hover'))], ['click', esc(t('tipClick', 'Click'))]], words: 'tooltip trigger click hover tap' }) +
              this.P('tooltip_look', t('tipLook', 'Tooltip look'), 'seg', { def: 'classic', opts: [['classic', esc(t('tipClassic', 'Classic'))], ['light', esc(t('tipLight', 'Light'))], ['dark', esc(t('tipDark', 'Dark'))]], words: 'tooltip look theme light dark', note: t('tipNote', 'Tooltips are set on a row cell: Row → Tooltip.') })),
        'design',
      );
    return {
      head: '<div class="hi"><i class="fa fa-table"></i></div><div class="ht"><b>' + esc(t('tableSettings', 'Table settings')) + '</b><span>' + esc(t('nothingSelected', 'Nothing selected · click any part of the table')) + '</span></div>',
      tabs: [
        ['main', t('main', 'Main')],
        ['design', t('design', 'Design')],
        ['toggle', t('toggle', 'Switch')],
      ],
      body: main + design + this.toggleBody(),
    };
  };

  // ---------------------------------------------------------------- the switch (PRO): Toggle tab of the old editor
  function newKey() {
    return Math.random().toString(36).substring(2, 11);
  }
  /** The settings of the switch's look (PRO); the server keeps them as they are when PRO is not active */
  var SWITCH_STYLE = ['switch_position', 'switch_align', 'switch_size', 'switch_radius', 'switch_font', 'switch_font_weight', 'switch_margin_top', 'switch_margin_bottom', 'switch_color_bg', 'switch_color_border', 'switch_border_width', 'switch_color_button', 'switch_color_button_text', 'switch_color_button_text_noactive', 'switch_save_color', 'switch_save_text_color', 'switch_save_place'];
  /**
   * The colours of a first switch, from the table on the canvas: the chosen option in the colour of its most coloured
   * button (else the old editor's #b7b7b7), its text white or dark by contrast, the other options dark.
   */
  function switchLook(doc) {
    var hex = function (c) {
      var m = /^rgba?\(\s*(\d+)[\s,]+(\d+)[\s,]+(\d+)(?:[\s,/]+([\d.]+%?))?/.exec(c || '');
      if (!m || (m[4] !== undefined && parseFloat(m[4]) < (/%$/.test(m[4]) ? 90 : 0.9))) return null;
      return [+m[1], +m[2], +m[3]];
    };
    var best = null,
      score = -1;
    if (doc && doc.defaultView) {
      [].slice.call(doc.querySelectorAll('.ptsCol a, .ptsCol button')).forEach(function (a) {
        for (var e = a, i = 0; e && i < 3; e = e.parentElement, i++) {
          var rgb = hex(doc.defaultView.getComputedStyle(e).backgroundColor);
          if (!rgb) continue;
          var mx = Math.max.apply(null, rgb) / 255,
            mn = Math.min.apply(null, rgb) / 255,
            sc = (mx - mn) * 2 + (1 - mx);
          if (sc > score) {
            score = sc;
            best = rgb;
          }
          break;
        }
      });
    }
    if (!best || score < 0.25) return { switch_color_button: '#b7b7b7', switch_color_border: '#b7b7b7', switch_color_button_text: '#111827', switch_color_button_text_noactive: '#334155' };
    var h = '#' + best.map(function (v) {
      return ('0' + v.toString(16)).slice(-2);
    }).join('');
    var lum = (0.2126 * best[0] + 0.7152 * best[1] + 0.0722 * best[2]) / 255;
    return { switch_color_button: h, switch_color_border: h, switch_color_button_text: lum < 0.6 ? '#ffffff' : '#111827', switch_color_button_text_noactive: '#334155' };
  }
  Inspector.prototype.toggleBody = function () {
    var self = this,
      t = this.t.bind(this),
      cv = this.canvas,
      pro = !!this.o.data.isPro;
    var so = cv.switchOpts();
    var on = this.p('enable_switch_toggle', '0') === '1';
    // A1 (stage 6): a switch of two options with buttons is Free; more options, radio buttons and a list are PRO.
    // Without PRO a switch that has those is left as it is (it works again with PRO).
    var swType = this.p('switch_type', 'dropdown');
    var editable = pro || !on || (swType === 'togglebutton' && so.options.length <= 2);
    var freeOk = function (changes) {
      if (pro) return true;
      // the styling of the switch is PRO: Free keeps the look of the template
      if (SWITCH_STYLE.some(function (k) {
        return Object.prototype.hasOwnProperty.call(changes, k);
      }))
        return false;
      if (changes.switch_type && changes.switch_type !== 'togglebutton') return false;
      if (changes.option_name_input) {
        var d = root.PtsEngine.toggle.decode(changes.option_name_input);
        if (!d || !d.options || d.options.length > 2) return false;
      }
      return editable || changes.enable_switch_toggle === '0';
    };
    var put = function (changes, label) {
      if (!freeOk(changes)) return;
      cv.setSwitch(changes, label);
      self.render();
    };
    var optsParam = function (list, selected) {
      var o = {
        options: list.map(function (x) {
          var r = { name: x.name, key: x.key };
          if (x.save) r.save = x.save;
          return r;
        }),
      };
      if (selected) o.selected_options = selected;
      return root.PtsEngine.toggle.encode(o);
    };
    var head = this.F(
      t('switchOn', 'Switch'),
      this.cSwitch(
        on,
        function (x) {
          var ch = { enable_switch_toggle: x.checked ? '1' : '0' };
          // a first switch: two options, as the old editor offered them, keeping the same height (new switches only)
          if (x.checked && !so.options.length) {
            var a = newKey(),
              b = newKey();
            ch.option_name_input = optsParam([{ name: t('optMonthly', 'Monthly'), key: a }, { name: t('optYearly', 'Yearly'), key: b }], a);
            ch.switch_same_height = '1';
            // buttons: the switch Free has (and the one most tables use)
            ch.switch_type = 'togglebutton';
          }
          // PRO: a switch turned on without colours of its own gets the colours of the table, written in its settings
          // (the fields show them); a switch with any colour set keeps its colours. Free: the template's look
          if (x.checked && pro) {
            var look = switchLook(cv.doc),
              none = Object.keys(look).every(function (k) {
                return self.p(k, '') === '';
              });
            if (none)
              Object.keys(look).forEach(function (k) {
                ch[k] = look[k];
              });
          }
          put(ch, t('switchOn', 'Switch'));
        },
        !editable,
      ),
      { key: 'enable_switch_toggle', words: 'toggle switch enable', note: pro ? '' : editable ? t('switchFree', 'Two options with buttons in Free. More options, radio buttons and a list: PRO.') : t('switchProOnly', 'This switch has PRO features (more than two options, radio buttons or a list). It works with PRO and stays in the table.') },
    );
    if (!on) return this.S(t('switch', 'Switch'), head, 'toggle');
    // the height of the tallest option for every part (PRO front end); tables saved without it keep the old way
    var same = this.p('switch_same_height', '0') === '1';
    head += this.F(
      t('sameHeight', 'Keep the same height when switching options'),
      this.cSwitch(
        same,
        function (x) {
          if (!editable) return;
          var sw = cv.model.switchBox();
          var v = x.checked ? '1' : '0';
          cv.change({ params: { switch_same_height: v }, attrs: sw ? [{ comp: sw, name: 'data-same-height', value: x.checked ? '1' : null }] : [] }, t('sameHeight', 'Keep the same height when switching options'));
          self.render();
        },
        !editable,
      ),
      { key: 'switch_same_height', words: 'height jump same reserve', note: t('sameHeightNote', 'Prices, buttons and rows take the height of their tallest option, so the table does not jump when visitors switch. Shown on the site.') },
    );
    // options
    var rows = so.options
      .map(function (o, i) {
        return (
          '<div class="optrow">' +
          '<label class="optdef" title="' + esc(t('optDefault', 'Visitors see this option first')) + '"><input type="radio" name="ptsOptDef" ' + (o.key === so.selected ? 'checked' : '') + ' data-h="' + self.h(function () {
            put({ option_name_input: optsParam(so.options, o.key) }, t('optDefaultUndo', 'Default option'));
          }) + '"' + (editable ? '' : ' disabled') + '></label>' +
          self.cTxtC(o.name, function (x) {
            var v = x.value.trim();
            if (!v) {
              x.value = o.name;
              return;
            }
            var list = so.options.map(function (y) {
              return { name: y.key === o.key ? v : y.name, key: y.key, save: y.save };
            });
            put({ option_name_input: optsParam(list, so.selected) }, t('optRename', 'Rename option'));
          }, '', !editable) +
          '<span class="optsave">' +
          self.cTxtC(o.save, function (x) {
            var v = x.value.trim().slice(0, 30);
            if (v === o.save) return;
            var list = so.options.map(function (y) {
              return { name: y.name, key: y.key, save: y.key === o.key ? v : y.save };
            });
            put({ option_name_input: optsParam(list, so.selected) }, t('optSave', 'Save badge'));
          }, t('optSavePh', 'Save 20%'), !editable) +
          '</span>' +
          self.btn('<i class="fa fa-arrow-up"></i>', function () {
            if (i === 0) return;
            var list = so.options.slice();
            list.splice(i - 1, 0, list.splice(i, 1)[0]);
            put({ option_name_input: optsParam(list, so.selected) }, t('optMove', 'Move option'));
          }, i === 0 || !editable ? 'off' : '', t('moveUp', 'Move up')) +
          (so.options.length > 1
            ? self.btn('<i class="fa fa-trash-o"></i>', function () {
                var list = so.options.filter(function (y) {
                  return y.key !== o.key;
                });
                put({ option_name_input: optsParam(list, o.key === so.selected ? list[0].key : so.selected) }, t('optDelete', 'Delete option'));
              }, editable ? 'danger' : 'off', t('delete', 'Delete'))
            : '') +
          '</div>'
        );
      })
      .join('');
    var addLocked = !pro && so.options.length >= 2;
    var optsSec = this.S(
      t('options', 'Options'),
      '<div class="optlist">' + rows + '</div>' +
        // a third option without PRO: the button with its PRO mark opens the PRO window
        '<div class="acts"' + (addLocked ? ' data-pts-upsell="toggle"' : '') + '>' +
        this.btn('<i class="fa fa-plus"></i> ' + esc(t('optAdd', 'Add option')) + (addLocked ? ' <span class="tag-pro">PRO</span>' : ''), function () {
          var list = so.options.concat([{ name: t('optNew', 'Option') + ' ' + (so.options.length + 1), key: newKey() }]);
          put({ option_name_input: optsParam(list, so.selected) }, t('optAdd', 'Add option'));
        }, editable ? '' : 'off', addLocked ? t('optMorePro', 'More than two options: PRO') : '') +
        '</div>' +
        '<p class="note">' + esc(t('optNote', 'A new option starts as a copy of what each box shows now. The dot marks the option visitors see first.')) + '</p>' +
        '<p class="note">' + esc(t('optSaveNote', 'The small field after a name is its badge, such as "Save 20%". Empty: no badge.')) + '</p>',
      'toggle',
    );
    var segPut = function (key, label) {
      return function (b) {
        var ch = {};
        ch[key] = b.getAttribute('data-v');
        put(ch, label);
      };
    };
    var clr = function (key, label, def, words) {
      return self.F(
        label,
        self.cClr(self.p(key, ''), function (x) {
          var v = x.value.trim();
          if (v === '' || /^#[0-9a-f]{3}([0-9a-f]{3})?$/i.test(v) || /^rgba?\([\d\s.,%]+\)$/i.test(v)) {
            clearTimeout(self._swT);
            self._swT = setTimeout(function () {
              var ch = {};
              ch[key] = v;
              put(ch, label);
            }, 350);
          }
        }, def),
        { key: key, pro: true, words: words || '' },
      );
    };
    // PRO: the styling of the switch. Without PRO the fields show the switch as it is, marked PRO, and a click on
    // them opens the PRO window (data-pts-upsell, upsell.js); nothing in them can be changed (inert)
    var lock = function (html) {
      if (pro) return html;
      return '<div class="prolock" data-pts-upsell="toggle" title="' + esc(t('switchStylePro', 'Styling the switch: PRO')) + '">' + html.replace(/<div class="ctl">/g, '<div class="ctl" inert>') + '</div>';
    };
    var pf = function (label, ctl, key, words) {
      return lock(self.F(label, ctl, { key: key, pro: true, words: words || '' }));
    };
    var pxPut = function (key, label, max) {
      return function (x) {
        var v = String(x.value === undefined || x.value === null ? '' : x.value).trim();
        if (v !== '') {
          var n = parseInt(v, 10);
          if (isNaN(n)) return;
          v = String(Math.max(0, Math.min(max, n)));
        }
        var ch = {};
        ch[key] = v;
        put(ch, label);
      };
    };
    var clrP = function (key, label, def, words) {
      return lock(clr(key, label, def, words));
    };
    var fonts = [['', t('switchFontTable', 'Table font')]].concat(
      (root.PtsCanvas && root.PtsCanvas.SWITCH_FONTS ? root.PtsCanvas.SWITCH_FONTS : []).map(function (f) {
        return [f, f];
      }),
    );
    var look = this.S(
      t('switchLook', 'Look'),
      (pro ? '' : '<p class="note">' + esc(t('switchStyleNote', 'Free shows the switch in the look of the template. Its colours, shape, size, font, spacing and place are PRO.')) + '</p>') +
        this.F(t('switchText', 'Heading'), this.cTxtC(this.p('switch_text', ''), function (x) {
          put({ switch_text: x.value }, t('switchText', 'Heading'));
        }, t('switchTextPh', 'Choose your billing'), !editable), { key: 'switch_text' }) +
        this.F(t('switchType', 'Type'), this.cSeg(this.p('switch_type', 'dropdown'), [['togglebutton', esc(t('typeButtons', 'Buttons'))], ['radiobutton', esc(t('typeRadio', 'Radio')) + (pro ? '' : ' <span class="tag-pro">PRO</span>'), '', pro ? '' : 'toggle'], ['dropdown', esc(t('typeList', 'List')) + (pro ? '' : ' <span class="tag-pro">PRO</span>'), '', pro ? '' : 'toggle']], segPut('switch_type', t('switchType', 'Switch type'))), { key: 'switch_type' }) +
        pf(t('switchPos', 'Position'), this.cSeg(this.p('switch_position', 'top'), [['top', esc(t('top', 'Top'))], ['bottom', esc(t('bottom', 'Bottom'))]], segPut('switch_position', t('switchPos', 'Switch position'))), 'switch_position', 'place above below') +
        pf(t('switchAlign', 'Align'), this.cSeg(this.p('switch_align', 'center'), [['left', '<i class="fa fa-align-left"></i>', t('left', 'Left')], ['center', '<i class="fa fa-align-center"></i>', t('centre', 'Centre')], ['right', '<i class="fa fa-align-right"></i>', t('right', 'Right')]], segPut('switch_align', t('switchAlign', 'Switch align'))), 'switch_align', 'left centre center right') +
        pf(t('switchSize', 'Size'), this.cSeg(this.p('switch_size', ''), [['', esc(t('switchTpl', 'Template'))], ['s', 'S'], ['m', 'M'], ['l', 'L']], segPut('switch_size', t('switchSize', 'Switch size'))), 'switch_size', 'small medium large height') +
        pf(t('switchRadius', 'Rounding'), this.cPx(this.p('switch_radius', ''), pxPut('switch_radius', t('switchRadius', 'Rounding'), 60), '—', 60), 'switch_radius', 'shape corners radius round pill') +
        pf(t('switchFont', 'Font'), this.cSel(this.p('switch_font', ''), fonts, function (x) {
          put({ switch_font: x.value }, t('switchFont', 'Font'));
        }), 'switch_font', 'font family typeface') +
        pf(t('switchWeight', 'Weight'), this.cSeg(this.p('switch_font_weight', ''), [['', esc(t('switchTpl', 'Template'))], ['normal', esc(t('switchNormal', 'Normal'))], ['bold', esc(t('switchBold', 'Bold'))]], segPut('switch_font_weight', t('switchWeight', 'Weight'))), 'switch_font_weight', 'bold normal font') +
        pf(t('switchSpaceTop', 'Space above'), this.cPx(this.p('switch_margin_top', ''), pxPut('switch_margin_top', t('switchSpaceTop', 'Space above'), 200), '15', 200), 'switch_margin_top', 'margin spacing gap') +
        pf(t('switchSpaceBottom', 'Space below'), this.cPx(this.p('switch_margin_bottom', ''), pxPut('switch_margin_bottom', t('switchSpaceBottom', 'Space below'), 200), '15', 200), 'switch_margin_bottom', 'margin spacing gap') +
        clrP('switch_color_bg', t('clrBg', 'Background'), t('default', 'Default'), 'track') +
        clrP('switch_color_border', t('clrBorder', 'Border'), 'black') +
        pf(t('switchBorderW', 'Border width'), this.cPx(this.p('switch_border_width', ''), pxPut('switch_border_width', t('switchBorderW', 'Border width'), 8), '1', 8), 'switch_border_width', 'outline line') +
        clrP('switch_color_button', t('clrButton', 'Chosen option'), '#b7b7b7') +
        clrP('switch_color_button_text', t('clrText', 'Chosen text'), 'black') +
        clrP('switch_color_button_text_noactive', t('clrTextOff', 'Other text'), 'black') +
        clrP('switch_save_color', t('clrSave', 'Save badge'), '#16a34a', 'discount') +
        clrP('switch_save_text_color', t('clrSaveText', 'Save badge text'), '#ffffff', 'discount') +
        pf(t('switchSavePlace', 'Save badge place'), this.cSeg(this.p('switch_save_place', ''), [['', esc(t('switchSaveInline', 'Beside the name'))], ['top', esc(t('switchSaveTop', 'Above the option'))]], segPut('switch_save_place', t('switchSavePlace', 'Save badge place'))), 'switch_save_place', 'discount corner'),
      'toggle',
    );
    return this.S(t('switch', 'Switch'), head, 'toggle') + optsSec + look;
  };

  // ---------------------------------------------------------------- a plan (column)
  function colNum(col) {
    var m = /(?:^|\s)ptsCol-(\d+)(?:\s|$)/.exec(col.get('class') || '');
    return m ? +m[1] : 0;
  }
  /**
   * Fill colour of a plan, as the old editor did it (ptsElement_table_col._setColor): data-enb-color / data-color on
   * the plan, and the css block "col color N" from params.cell_color_css; a table without that template colours the
   * [data-bg-to] parts inline and keeps their first colour in data-first-bg-color.
   */
  Inspector.prototype.setFill = function (col, on, color, label) {
    var self = this,
      cv = this.canvas,
      num = colNum(col);
    var attrs = [
      { comp: col, name: 'data-enb-color', value: on ? '1' : '0' },
      { comp: col, name: 'data-color', value: color },
    ];
    var tpl = cv.param('cell_color_css');
    var done = function (block) {
      var o = { attrs: attrs };
      if (tpl && String(tpl).trim() !== '') o.css = cv.cssWithTagged('col color ' + num, on && block ? block : null);
      else {
        var first = col.get('data-first-bg-color');
        col
          .findAll(function (c) {
            return c.has && c.has('data-bg-to');
          })
          .forEach(function (c) {
            if (!first && on) {
              // the colour it has now, as the old editor kept it ($bgColorTo.css('background-color'))
              var el = cv.elOf.get(c.cid);
              first = el && cv.win ? hex6(cv.win.getComputedStyle(el).backgroundColor) : '';
              attrs.push({ comp: col, name: 'data-first-bg-color', value: first });
            }
            attrs.push({ comp: c, name: 'style', value: styleWith(c.get('style'), 'background-color', on ? color : first || null) });
          });
      }
      cv.change(o, label, 'fill' + col.cid);
      self.render();
    };
    if (on && num && tpl && String(tpl).trim() !== '') {
      var block = cv.colorBlock(num, color);
      if (block !== null) done(block);
    } else done(null);
  };
  // ---------------------------------------------------------------- plan badge
  // As the old editor (ptsElement_table_col._setBadge, ptsUtils.updateBadgePrevLib): the settings in
  // data-badge-badge_name / _bg_color / _txt_color / _pos and data-enb-badge of the plan; the badge
  // div.ptsColBadge.ptsColBadge-<pos> > div.ptsColBadgeContent at the end of the plan's content, its geometry measured
  // once on the page and written inline (the front end only shows it). Off: hidden, its settings kept.
  var BADGE_POS = ['left', 'left-top', 'top', 'right-top', 'right'];
  // badge types (stage 6 item 14a): rect = the badge of the old editor (no attribute, geometry inline); corner,
  // corner_cut and circle: data-badge-badge_type + class ptsColBadgeType-<type>, the look in frontend.tables.css,
  // only at the top: left-top, top or right-top
  var BADGE_TYPES = ['rect', 'corner', 'corner_cut', 'circle'];
  function badgeTypePos(type, pos) {
    if (type === 'rect') return pos;
    return pos === 'left' ? 'left-top' : pos === 'right' ? 'right-top' : pos;
  }
  function badgeAttr(v) {
    // the old editor wrote the value through jQuery .text().html() and read it back decoded
    return /[<&]/.test(v || '') ? new DOMParser().parseFromString('<!doctype html><body>' + v, 'text/html').body.textContent : v || '';
  }
  function badgeAttrOut(v) {
    return String(v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  }
  Inspector.prototype.badgeArea = function (col) {
    return (
      col.elements().filter(function (c) {
        return c.hasClass('ptsElArea') || c.hasClass('ptsTableElementContent');
      })[0] || null
    );
  };
  Inspector.prototype.badgeOf = function (col) {
    return col.find(function (c) {
      return c !== col && c.hasClass && c.hasClass('ptsColBadge');
    });
  };
  Inspector.prototype.badgeData = function (col) {
    var pos = col.get('data-badge-badge_pos'),
      type = col.get('data-badge-badge_type');
    type = BADGE_TYPES.indexOf(type) >= 0 ? type : 'rect';
    return {
      badge_type: type,
      badge_name: col.has('data-badge-badge_name') ? badgeAttr(col.get('data-badge-badge_name')) : this.t('badgeDefault', 'SALE!'),
      badge_bg_color: col.get('data-badge-badge_bg_color') || '#444444',
      badge_txt_color: col.get('data-badge-badge_txt_color') || '#ffffff',
      badge_pos: badgeTypePos(type, BADGE_POS.indexOf(pos) >= 0 ? pos : 'left'),
    };
  };
  Inspector.prototype.badgeOn = function (col) {
    var b = this.badgeOf(col);
    return col.get('data-enb-badge') === '1' && !!b && !/(^|;)\s*display\s*:\s*none/i.test(b.get('style') || '');
  };
  /** ptsUtils.updateBadgePrevLib on a real element of the canvas: the style attributes of the badge and its content */
  function badgeGeometry(host, data) {
    var doc = host.ownerDocument,
      win = doc.defaultView;
    var b = doc.createElement('div'),
      c = doc.createElement('div');
    b.className = 'ptsColBadge ptsColBadge-' + data.badge_pos;
    c.className = 'ptsColBadgeContent';
    c.textContent = data.badge_name;
    b.appendChild(c);
    host.appendChild(b);
    c.style.width = 'auto';
    c.style.display = 'inline-block';
    var cs = win.getComputedStyle(c);
    var n = function (v) {
      return parseFloat(v) || 0;
    };
    var bb = cs.boxSizing === 'border-box';
    var padX = n(cs.paddingLeft) + n(cs.paddingRight) + n(cs.borderLeftWidth) + n(cs.borderRightWidth),
      padY = n(cs.paddingTop) + n(cs.paddingBottom) + n(cs.borderTopWidth) + n(cs.borderBottomWidth);
    var w = n(cs.width) || c.offsetWidth,
      h = n(cs.height) || c.offsetHeight;
    var contW = bb ? w : w + padX, // jQuery outerWidth()
      contH = bb ? h : h + padY;
    var fontSize = cs.fontSize,
      lineHeight = cs.lineHeight;
    var after = [],
      cont = [['display', 'block'], ['font-size', fontSize], ['line-height', lineHeight]];
    var pos = data.badge_pos;
    if (pos === 'top') {
      cont.push(['width', contW + 'px']);
      // not in the old editor: without it the badge took its place after the last part of the plan, so on a plan
      // laid out in a row (horizontal tables) it was off the plan; the corners always had left/right 0
      after.push(['left', '0px']);
    }
    else if (pos === 'left' || pos === 'right') {
      after.push([pos, '0px'], ['top', '0px'], ['width', contH + 'px'], ['height', contW + 'px']);
      cont.push(['width', 'auto'], ['position', 'absolute'], ['top', contW + 'px'], [pos, '0px']);
    } else {
      var k = pos === 'left-top' ? 'left' : 'right';
      after.push([k, '0px'], ['top', '0px']);
      cont.push(['position', 'absolute']);
      var nw = contW + 50, // coefOfDisplacement
        d = 5,
        hip = nw / 2,
        cat = Math.sqrt((hip * hip) / 2);
      cont.push(['top', cat - Math.sqrt((contH * contH) / 2) - d + 'px'], [k, -1 * (hip - cat) - d + 'px']);
      // jQuery .width(nw): the content box gets nw (with border-box the padding is added)
      cont.push(['width', (bb ? nw + padX : nw) + 'px']);
      after.push(['width', nw + 'px'], ['height', nw + 'px']);
    }
    cont.forEach(function (x) {
      c.style.setProperty(x[0], x[1]);
    });
    b.removeAttribute('style');
    after.forEach(function (x) {
      b.style.setProperty(x[0], x[1]);
    });
    var out = {
      badge: b.getAttribute('style') || '',
      content: (c.getAttribute('style') || '') + 'color:' + data.badge_txt_color + ';background-color:' + data.badge_bg_color + ';',
    };
    host.removeChild(b);
    return out;
  }
  /** Turn the badge of a plan on with these settings (or off), as one step of the history */
  Inspector.prototype.setBadge = function (col, data, on, label, mk) {
    var self = this,
      cv = this.canvas;
    var area = this.badgeArea(col);
    if (!area) return;
    var geo = null;
    if (on) {
      var host = cv.elOf.get(area.cid);
      if (!host) return;
      data.badge_pos = badgeTypePos(data.badge_type || 'rect', data.badge_pos);
      geo = data.badge_type && data.badge_type !== 'rect' ? { badge: '', content: 'color:' + data.badge_txt_color + ';background-color:' + data.badge_bg_color + ';' } : badgeGeometry(host, data);
    }
    cv.objectChange(
      col,
      label,
      function (o) {
        var a = self.badgeArea(o),
          b = self.badgeOf(o);
        if (!on) {
          if (b) b.set('style', styleWith(b.get('style'), 'display', 'none'));
          o.set('data-enb-badge', '0');
          return;
        }
        Object.keys(data).forEach(function (k) {
          if (k === 'badge_type') {
            if (data[k] === 'rect') o.remove('data-badge-badge_type');
            else o.set('data-badge-badge_type', data[k]);
            return;
          }
          o.set('data-badge-' + k, badgeAttrOut(data[k]));
        });
        o.set('data-enb-badge', '1');
        if (!b) {
          b = new root.PtsEngine.Component('div', [['class', 'ptsColBadge']]);
          b.type = 'badge';
          a.append(b);
        }
        var c = b.elements().filter(function (x) {
          return x.hasClass('ptsColBadgeContent');
        })[0];
        if (!c) {
          c = new root.PtsEngine.Component('div', [['class', 'ptsColBadgeContent']]);
          b.insert(c, 0);
        }
        b.set('class', 'ptsColBadge ptsColBadge-' + data.badge_pos + (data.badge_type && data.badge_type !== 'rect' ? ' ptsColBadgeType-' + data.badge_type : ''));
        if (geo.badge) b.set('style', geo.badge);
        else b.set('style', '');
        c.set('style', geo.content);
        c.children.slice().forEach(function (x) {
          c.detach(x);
        });
        c.append(new root.PtsEngine.TextNode(data.badge_name));
      },
      mk,
    );
  };
  Inspector.prototype.badgeSec = function (col) {
    var self = this,
      t = this.t.bind(this);
    var on = this.badgeOn(col),
      data = this.badgeData(col);
    var put = function (k, v, label, mk) {
      var d = self.badgeData(col);
      d[k] = v;
      self.setBadge(col, d, true, label, mk);
    };
    var POS_LBL = {
      left: t('badgeLeft', 'Left side'),
      'left-top': t('badgeLeftTop', 'Top left corner'),
      top: t('badgeTop', 'Top'),
      'right-top': t('badgeRightTop', 'Top right corner'),
      right: t('badgeRight', 'Right side'),
    };
    var POS_ICON = { left: '&#9615;', 'left-top': '&#9700;', top: '&#9620;', 'right-top': '&#9701;', right: '&#9621;' };
    var body = this.F(
      t('badge', 'Badge'),
      this.cSwitch(on, function (x) {
        self.setBadge(col, self.badgeData(col), x.checked, t('badge', 'Badge'));
        self.render();
      }),
      { words: 'badge enb_badge_col data-enb-badge ribbon sale label' },
    );
    var TYPE_LBL = { rect: t('badgeRect', 'Rectangle'), corner: t('badgeCorner', 'Corner'), corner_cut: t('badgeCornerCut', 'Corner cut'), circle: t('badgeCircle', 'Circle') };
    if (on)
      body +=
        this.F(
          t('badgeType', 'Type'),
          this.cSeg(
            data.badge_type,
            BADGE_TYPES.map(function (x) {
              return [x, esc(TYPE_LBL[x])];
            }),
            function (b) {
              put('badge_type', b.getAttribute('data-v'), t('badge', 'Badge') + ': ' + t('badgeType', 'Type'));
              self.render();
            },
          ),
          { words: 'badge_type badge type corner cut circle rectangle ribbon sticker' },
        ) +
        this.F(
          t('badgeText', 'Text'),
          this.cTxtF(data.badge_name, function (x) {
            if (x.value.trim() === '') return x.classList.add('bad');
            x.classList.remove('bad');
            put('badge_name', x.value, t('badge', 'Badge') + ': ' + t('badgeText', 'Text'), 'badge-name');
          }),
          { words: 'badge_name badge text label' },
        ) +
        this.F(
          t('badgePos', 'Position'),
          this.cSeg(
            data.badge_pos,
            BADGE_POS.filter(function (p) {
              return data.badge_type === 'rect' || (p !== 'left' && p !== 'right');
            }).map(function (p) {
              return [p, POS_ICON[p], POS_LBL[p]];
            }),
            function (b) {
              put('badge_pos', b.getAttribute('data-v'), t('badge', 'Badge') + ': ' + t('badgePos', 'Position'));
            },
          ),
          { words: 'badge_pos badge position corner side top' },
        ) +
        this.F(
          t('badgeBg', 'Background'),
          this.cClr(data.badge_bg_color, function (x) {
            var v = x.value.trim();
            if (/^#[0-9a-f]{3}([0-9a-f]{3})?$/i.test(v) || /^rgba?\([\d\s.,%]+\)$/i.test(v)) put('badge_bg_color', v, t('badge', 'Badge') + ': ' + t('badgeBg', 'Background'), 'badge-bg');
          }),
          { words: 'badge_bg_color badge background colour color' },
        ) +
        this.F(
          t('badgeTxt', 'Text colour'),
          this.cClr(data.badge_txt_color, function (x) {
            var v = x.value.trim();
            if (/^#[0-9a-f]{3}([0-9a-f]{3})?$/i.test(v) || /^rgba?\([\d\s.,%]+\)$/i.test(v)) put('badge_txt_color', v, t('badge', 'Badge') + ': ' + t('badgeTxt', 'Text colour'), 'badge-txt');
          }),
          { words: 'badge_txt_color badge text colour color' },
        );
    return this.S(t('badge', 'Badge'), body, 'content');
  };
  // ---------------------------------------------------------------- the price object (stage 6 item 4)
  // A text element (data-el="table_cell_txt", data-obj="price") whose markup holds the price: old price (struck),
  // currency before or after the amount, period, small text below. The values are read from the markup itself, so
  // with the switch every option keeps its own price; the old front end and PRO show it as text.
  function escT(x) {
    return String(x === null || x === undefined ? '' : x).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  }
  Inspector.priceHtml = function (v) {
    var cur = v.currency === undefined ? '$' : v.currency,
      after = v.curPos === 'after';
    var curEl = cur !== '' ? '<span class="ptsPriceCur" style="font-size: 0.5em; vertical-align: top;">' + escT(cur) + '</span>' : '';
    var line =
      (v.old ? '<span class="ptsPriceOld" style="text-decoration: line-through; opacity: 0.6; font-size: 0.5em; margin-right: 6px;">' + escT(v.old) + '</span>' : '') +
      (after ? '' : curEl) +
      '<span class="ptsPriceAmount" style="font-size: 48px; font-weight: 700;">' + escT(v.amount === undefined ? '19' : v.amount) + '</span>' +
      (after ? curEl : '') +
      (v.period ? '<span class="ptsPricePeriod" style="font-size: 14px; opacity: 0.8;">' + escT(v.period) + '</span>' : '');
    return '<p class="ptsPriceLine" style="margin: 0; line-height: 1.1;">' + line + '</p>' + (v.note ? '<p class="ptsPriceNote" style="margin: 4px 0 0; font-size: 13px; opacity: 0.75;">' + escT(v.note) + '</p>' : '');
  };
  Inspector.prototype.priceValues = function (obj) {
    var get = function (cls) {
      var c = obj.find(function (x) {
        return x.hasClass && x.hasClass(cls);
      });
      return c ? c.text() : '';
    };
    var cur = obj.find(function (x) {
        return x.hasClass && x.hasClass('ptsPriceCur');
      }),
      amt = obj.find(function (x) {
        return x.hasClass && x.hasClass('ptsPriceAmount');
      });
    var after = !!(cur && amt && cur.parent === amt.parent && cur.parent.children.indexOf(cur) > amt.parent.children.indexOf(amt));
    return { amount: get('ptsPriceAmount'), currency: cur ? cur.text() : '', curPos: after ? 'after' : 'before', period: get('ptsPricePeriod'), old: get('ptsPriceOld'), note: get('ptsPriceNote') };
  };
  Inspector.prototype.priceBody = function (obj) {
    var self = this,
      t = this.t.bind(this),
      cv = this.canvas;
    var v = this.priceValues(obj);
    var put = function (k, val, label) {
      var n = self.priceValues(obj);
      n[k] = val;
      cv.objectChange(
        obj,
        label,
        function (o) {
          o.children.slice().forEach(function (ch) {
            o.detach(ch);
          });
          root.PtsEngine.parseFragment(Inspector.priceHtml(n)).forEach(function (ch) {
            o.append(ch);
          });
        },
        'price-' + k,
      );
    };
    var txt = function (k, label, ph, words) {
      return self.F(
        label,
        self.cTxtF(v[k], function (x) {
          put(k, x.value, label);
        }, ph),
        { words: 'price ' + (words || k) },
      );
    };
    var content = this.S(
      t('price', 'Price'),
      txt('amount', t('priceAmount', 'Amount'), '19') +
        txt('currency', t('priceCurrency', 'Currency'), '$') +
        this.F(
          t('priceCurPos', 'Currency'),
          this.cSeg(v.curPos, [['before', esc(t('before', 'Before'))], ['after', esc(t('after', 'After'))]], function (b) {
            put('curPos', b.getAttribute('data-v'), t('priceCurPos', 'Currency'));
          }),
          { words: 'price currency position before after' },
        ) +
        txt('period', t('pricePeriod', 'Period'), ' / month', 'period month year') +
        txt('old', t('priceOld', 'Old price'), '$29', 'old struck crossed discount') +
        txt('note', t('priceNote', 'Small text'), t('priceNotePh', 'billed yearly'), 'note small text'),
      'content',
    );
    return this.withAdvanced(obj, { tabs: [['content', t('content', 'Content')]], body: content });
  };
  // ---------------------------------------------------------------- typography (stage 6 item 5)
  // params typo_<part>_size / _weight / _lh / _size_ph for header, price, rows, button; a tagged block
  // "pts typography" of the table css, only while one is set. The texts of the old editor carry their own sizes
  // (TinyMCE spans), so the rules reach the text inside with !important; phone sizes in @media (up to 767 px).
  var TYPO_PARTS = {
    header: '.ptsColHeader .ptsEl',
    price: '.ptsColDesc .ptsEl',
    rows: '.ptsRows .ptsCell .ptsEl',
    button: '.ptsColFooter .ptsActBtn .ptsEditArea',
  };
  Inspector.prototype.typoCss = function (pv) {
    var v = '#{{table.view_id}} ',
      out = [],
      ph = [];
    Object.keys(TYPO_PARTS).forEach(function (part) {
      // the text, not the icons (an icon object, or an icon inside a text)
      var base = v + TYPO_PARTS[part] + (part === 'button' ? '' : ':not(.ptsIcon)');
      var sel = base + ', ' + base + ' *:not(.fa)';
      var d = [];
      var size = parseInt(pv['typo_' + part + '_size'], 10),
        lh = parseFloat(pv['typo_' + part + '_lh']),
        w = pv['typo_' + part + '_weight'],
        sp = parseInt(pv['typo_' + part + '_size_ph'], 10);
      if (size > 0) d.push('font-size: ' + size + 'px !important;');
      if (w === 'bold' || w === 'normal') d.push('font-weight: ' + (w === 'bold' ? '700' : '400') + ' !important;');
      if (lh > 0) d.push('line-height: ' + lh + ' !important;');
      if (d.length) out.push(sel + ' { ' + d.join(' ') + ' }');
      if (sp > 0) ph.push(sel + ' { font-size: ' + sp + 'px !important; }');
    });
    if (ph.length) out.push('@media (max-width: 767px) { ' + ph.join(' ') + ' }');
    return out.length ? out.join('\n') : null;
  };
  Inspector.prototype.typoSec = function () {
    var self = this,
      t = this.t.bind(this),
      cv = this.canvas;
    var part = this._typoPart || 'header';
    var keys = [];
    Object.keys(TYPO_PARTS).forEach(function (pt) {
      ['size', 'weight', 'lh', 'size_ph'].forEach(function (x) {
        keys.push('typo_' + pt + '_' + x);
      });
    });
    var cur = {};
    keys.forEach(function (k) {
      cur[k] = self.p(k, '');
    });
    var put = function (k, v, label, merge) {
      var ch = {};
      ch[k] = v === '' ? null : v;
      cur[k] = v;
      cv.change({ params: ch, css: cv.cssWithTagged('pts typography', self.typoCss(cur)) }, label, merge ? 'typo' + k : null);
    };
    var k = function (x) {
      return 'typo_' + part + '_' + x;
    };
    var num = function (x, label, unit, min, max, step) {
      return self.F(
        label,
        self.cNum(cur[k(x)] || '0', unit, function (inp) {
          var n = step ? parseFloat(inp.value) : parseInt(inp.value, 10);
          if (!isNaN(n)) put(k(x), n > 0 ? String(Math.min(max, n)) : '', label, true);
        }, min, max),
        { key: k(x), words: 'typography font ' + part + ' ' + x },
      );
    };
    var body =
      this.F(
        t('typoPart', 'Text of'),
        this.cSeg(part, [['header', esc(t('header', 'Header'))], ['price', esc(t('price', 'Price'))], ['rows', esc(t('typoRows', 'Rows'))], ['button', esc(t('button', 'Button'))]], function (b) {
          self._typoPart = b.getAttribute('data-v');
          self.render();
        }),
        { words: 'typography header price rows button' },
      ) +
      num('size', t('typoSize', 'Size'), 'px', 0, 120) +
      this.F(
        t('typoWeight', 'Weight'),
        this.cSeg(cur[k('weight')] || 'auto', [['auto', esc(t('asIs', 'As is'))], ['normal', esc(t('normal', 'Normal'))], ['bold', esc(t('bold', 'Bold'))]], function (b) {
          var v = b.getAttribute('data-v');
          put(k('weight'), v === 'auto' ? '' : v, t('typoWeight', 'Weight'));
        }),
        { key: k('weight'), words: 'typography weight bold ' + part },
      ) +
      this.F(
        t('typoLh', 'Line height'),
        '<input type="number" min="0" max="4" step="0.1" value="' + esc(cur[k('lh')] || '') + '" placeholder="' + esc(t('asIs', 'As is')) + '" data-h="' + this.h(function (inp) {
          var n = parseFloat(inp.value);
          put(k('lh'), !isNaN(n) && n > 0 ? String(Math.min(4, n)) : '', t('typoLh', 'Line height'), true);
        }) + '">',
        { key: k('lh'), words: 'typography line height ' + part },
      ) +
      num('size_ph', t('typoSizePh', 'Size on phone'), 'px', 0, 120) +
      '<p class="note">' + esc(t('typoNote', 'For every plan; 0 or empty: as the template has it.')) + '</p>';
    return this.S(t('typo', 'Text'), body, 'design');
  };
  // ---------------------------------------------------------------- modern layout + phone layouts (stage 6 items 6, 7; A8)
  // Params modern_layout ('1'), phone_layout (stack / swipe / labels / tabs), modern_breakpoint (px) and the tagged
  // block "pts modern layout" of the table css: the plans share the width of the table's place in one row (flex, no
  // widths counted in JS); where the place is narrower than the breakpoint (a container query: the place, not the
  // screen) they take the phone layout. Tables without modern_layout keep the old layout (JS widths, min plan width).
  var PHONE_LAYOUTS = ['stack', 'swipe', 'labels', 'tabs'];
  Inspector.prototype.modernCss = function (pv) {
    if (pv.modern_layout !== '1') return null;
    var V = '#{{table.view_id}}',
      W = V + ' .ptsColsWrapper',
      C = W + ' > .ptsCol';
    var bp = parseInt(pv.modern_breakpoint, 10);
    bp = bp >= 280 && bp <= 1600 ? bp : 640;
    var mode = PHONE_LAYOUTS.indexOf(pv.phone_layout) >= 0 ? pv.phone_layout : 'stack';
    var out = [
      V + ' { container-type: inline-size; max-width: 100%; }',
      W + ' { display: flex; flex-wrap: nowrap; align-items: stretch; float: none; clear: both; width: 100%; box-sizing: border-box; }',
      C + ' { float: none; flex: 1 1 0; width: auto !important; min-width: 0; }',
      V + ' .ptsModernTabs { display: none; }',
    ];
    var narrow = [W + ' > .ptsTableDescCol { display: none !important; }'];
    if (mode === 'swipe') {
      narrow.push(W + ' { overflow-x: auto; scroll-snap-type: x mandatory; -webkit-overflow-scrolling: touch; padding-bottom: 6px; }');
      narrow.push(C + ' { flex: 0 0 82%; scroll-snap-align: center; }');
    } else {
      narrow.push(W + ' { flex-wrap: wrap; }');
      narrow.push(C + ' { flex: 0 0 100%; }');
    }
    if (mode === 'labels') narrow.push(V + ' .ptsCell[data-pts-label]::before { content: attr(data-pts-label); display: block; font-size: 12px; line-height: 1.3; opacity: 0.75; margin-bottom: 2px; }');
    if (mode === 'tabs') {
      narrow.push(V + ' .ptsModernTabs { display: flex; flex-wrap: wrap; justify-content: center; gap: 6px; clear: both; width: 100%; margin: 0 0 12px; }');
      narrow.push(C + ':not(.ptsModernOn) { display: none !important; }');
    }
    out.push('@container (max-width: ' + bp + 'px) { ' + narrow.join(' ') + ' }');
    return out.join('\n');
  };
  Inspector.prototype.modernSec = function () {
    var self = this,
      t = this.t.bind(this),
      cv = this.canvas;
    if (this.p('is_horisontal_row_type') === '1') return '';
    var cur = { modern_layout: this.p('modern_layout', ''), phone_layout: this.p('phone_layout', 'stack'), modern_breakpoint: this.p('modern_breakpoint', '640') };
    var put = function (k, v, label, merge) {
      var next = { modern_layout: cur.modern_layout, phone_layout: cur.phone_layout, modern_breakpoint: cur.modern_breakpoint };
      next[k] = v;
      var ch = {};
      ch[k] = v === '' ? null : v;
      cv.change({ params: ch, css: cv.cssWithTagged('pts modern layout', self.modernCss(next)) }, label, merge ? 'modern' + k : null);
      cur[k] = v;
    };
    var on = cur.modern_layout === '1';
    var html = this.F(
      t('modernLayout', 'Modern layout'),
      this.cSwitch(on, function (x) {
        put('modern_layout', x.checked ? '1' : '', t('modernLayout', 'Modern layout'));
        self.render();
      }),
      { key: 'modern_layout', words: 'modern layout flex responsive container phone mobile', note: on ? '' : t('modernNote', 'The plans share the width of the place the table is in, and take a phone layout where it is narrow. Off: the layout as before.') },
    );
    if (!on) return html;
    var LBL = { stack: t('plStack', 'Stack'), swipe: t('plSwipe', 'Swipe'), labels: t('plLabels', 'Labels'), tabs: t('plTabs', 'Tabs') };
    var NOTE = {
      stack: t('plStackNote', 'Plans one under another.'),
      swipe: t('plSwipeNote', 'Plans side by side; visitors swipe between them.'),
      labels: t('plLabelsNote', 'Plans one under another; every row shows its name from the description column.'),
      tabs: t('plTabsNote', 'A tab for every plan; one plan at a time ("Most popular" first).'),
    };
    return (
      html +
      this.F(
        t('phoneLayout', 'Phone layout'),
        this.cSeg(cur.phone_layout, PHONE_LAYOUTS.map(function (m) {
          return [m, esc(LBL[m])];
        }), function (b) {
          put('phone_layout', b.getAttribute('data-v'), t('phoneLayout', 'Phone layout'));
          self.render();
        }),
        { key: 'phone_layout', words: 'phone layout stack swipe labels tabs mobile', note: NOTE[cur.phone_layout] || NOTE.stack },
      ) +
      this.F(
        t('modernBp', 'Phone layout below'),
        this.cNum(cur.modern_breakpoint, 'px', function (x) {
          var n = parseInt(x.value, 10);
          if (n >= 280 && n <= 1600) put('modern_breakpoint', String(n), t('modernBp', 'Phone layout below'), true);
        }, 280, 1600),
        { key: 'modern_breakpoint', words: 'breakpoint width phone layout', note: t('modernBpNote', 'The width of the place the table is in, not of the screen.') },
      )
    );
  };
  // ---------------------------------------------------------------- WooCommerce product data (B4, PRO)
  // A text element (data-obj="woo"): a box (.ptsWooBox) with the picture, the name and the price of a product, any of
  // them (data-woo-show, always in that order), each marked data-woo-product / data-woo-field: with PRO and
  // WooCommerce the server puts the live values in on every page (the switch options too); a product that is gone
  // leaves them empty. Every part has its own look (inline styles; the settings in data-woo-st); the ratio of the
  // picture and the lines of the name are data-woo-ratio / data-woo-lines with their rules in frontend.tables.css.
  // An old one-part object (a span or an img in p.ptsWooP, no box) stays as it is until it is changed here.
  var WOO_PARTS = ['image', 'name', 'price'];
  var WOO_ST = {
    gap: 6, // px between the parts
    nFont: '',
    nSize: 15,
    nWeight: '600',
    nColor: '',
    nAlign: 'center',
    nLines: '',
    pSize: 18,
    pWeight: '700',
    pColor: '',
    pSale: '',
    pOld: '1',
    oColor: '',
    oSize: 13,
    iW: 120,
    iU: 'px',
    iRadius: 0,
    iBorderW: 0,
    iBorderC: '#e5e7eb',
    iShadow: '',
    iAlign: 'center',
    iRatio: '',
  };
  function wooSt(raw) {
    var st = {};
    Object.keys(WOO_ST).forEach(function (k) {
      st[k] = WOO_ST[k];
    });
    String(raw || '')
      .split(';')
      .forEach(function (kv) {
        var i = kv.indexOf('=');
        if (i < 1) return;
        var k = kv.slice(0, i).trim(),
          val = kv.slice(i + 1).trim();
        if (!(k in WOO_ST)) return;
        st[k] = val;
      });
    var num = function (k, lo, hi) {
      var n = parseInt(st[k], 10);
      st[k] = isNaN(n) ? (st[k] === '' ? '' : WOO_ST[k]) : Math.max(lo, Math.min(hi, n));
    };
    num('gap', 0, 80);
    num('nSize', 8, 72);
    num('pSize', 8, 96);
    num('oSize', 8, 72);
    num('iW', 10, 1000);
    num('iRadius', 0, 200);
    num('iBorderW', 0, 20);
    ['nColor', 'pColor', 'pSale', 'oColor', 'iBorderC'].forEach(function (k) {
      if (st[k] && !/^#[0-9a-f]{3}([0-9a-f]{3})?$/i.test(st[k])) st[k] = WOO_ST[k];
    });
    if (['', '400', '600', '700', '800'].indexOf(String(st.nWeight)) < 0) st.nWeight = WOO_ST.nWeight;
    if (['', '400', '600', '700', '800'].indexOf(String(st.pWeight)) < 0) st.pWeight = WOO_ST.pWeight;
    if (['', 'left', 'center', 'right'].indexOf(st.nAlign) < 0) st.nAlign = WOO_ST.nAlign;
    if (['left', 'center', 'right'].indexOf(st.iAlign) < 0) st.iAlign = WOO_ST.iAlign;
    if (['', '1', '2'].indexOf(String(st.nLines)) < 0) st.nLines = '';
    if (['', '1-1', '4-3'].indexOf(st.iRatio) < 0) st.iRatio = '';
    if (['', 'soft', 'strong'].indexOf(st.iShadow) < 0) st.iShadow = '';
    if (st.iU !== '%') st.iU = 'px';
    if (st.iU === '%') st.iW = Math.min(100, st.iW || 100);
    st.pOld = st.pOld === '0' ? '0' : '1';
    st.nFont = String(st.nFont || '').replace(/["'<>;{}]/g, '').slice(0, 60);
    return st;
  }
  function wooStString(st) {
    return Object.keys(WOO_ST)
      .filter(function (k) {
        return String(st[k]) !== String(WOO_ST[k]);
      })
      .map(function (k) {
        return k + '=' + st[k];
      })
      .join(';');
  }
  Inspector.wooHtml = function (v) {
    var id = parseInt(v.product, 10) || '';
    if (!v.box) {
      // the first one-part markup (objects made before the box): kept as it was
      var field = v.field === 'name' || v.field === 'image' ? v.field : 'price';
      if (field === 'image')
        return '<p class="ptsWooP" style="margin: 0;"><img class="ptsWoo" data-woo-product="' + id + '" data-woo-field="image" src="' + escA(v.src || '') + '" alt="' + escA(v.name || '') + '" style="width: 120px; max-width: 100%; height: auto;"></p>';
      return '<p class="ptsWooP" style="margin: 0;"><span class="ptsWoo" data-woo-product="' + id + '" data-woo-field="' + field + '">' + escA(field === 'name' ? v.name || '' : v.price || '') + '</span></p>';
    }
    var st = wooSt(v.st);
    var show = WOO_PARTS.filter(function (p) {
      return (v.show || []).indexOf(p) >= 0;
    });
    if (!show.length) show = ['name'];
    var box = 'padding: 6px 8px;' + (st.nAlign ? ' text-align: ' + st.nAlign + ';' : '');
    var out = '',
      gap = st.gap === '' ? 6 : st.gap;
    show.forEach(function (part, at) {
      var top = at ? ' margin-top: ' + gap + 'px;' : '';
      if (part === 'image') {
        var img =
          'width: ' + (st.iW === '' ? 120 : st.iW) + st.iU + '; max-width: 100%; height: auto;' +
          (st.iRadius ? ' border-radius: ' + st.iRadius + 'px;' : '') +
          (st.iBorderW ? ' border: ' + st.iBorderW + 'px solid ' + (st.iBorderC || '#e5e7eb') + ';' : '');
        // the shape and the shadow by data-woo-ratio / data-woo-shadow (rules in frontend.tables.css)
        out +=
          '<span class="ptsWooPic" style="display: block; text-align: ' + st.iAlign + ';' + top + '">' +
          '<img class="ptsWoo ptsWooImg" data-woo-product="' + id + '" data-woo-field="image"' + (st.iRatio ? ' data-woo-ratio="' + st.iRatio + '"' : '') + (st.iShadow ? ' data-woo-shadow="' + st.iShadow + '"' : '') + ' src="' + escA(v.src || '') + '" alt="' + escA(v.name || '') + '" style="' + img + '">' +
          '</span>';
      } else if (part === 'name') {
        var ns =
          'display: block;' +
          top +
          (st.nSize !== '' ? ' font-size: ' + st.nSize + 'px;' : '') +
          (st.nWeight ? ' font-weight: ' + st.nWeight + ';' : '') +
          (st.nColor ? ' color: ' + st.nColor + ';' : '') +
          (st.nFont ? " font-family: '" + st.nFont + "';" : '');
        out += '<span class="ptsWoo ptsWooName" data-woo-product="' + id + '" data-woo-field="name"' + (st.nLines ? ' data-woo-lines="' + st.nLines + '"' : '') + ' style="' + ns + '">' + escA(v.name || '') + '</span>';
      } else {
        var sale = !!(v.old && v.old !== v.price);
        var nowColor = sale && st.pSale ? st.pSale : st.pColor;
        var ps = 'display: block;' + top + (st.pSize !== '' ? ' font-size: ' + st.pSize + 'px;' : '') + (st.pWeight ? ' font-weight: ' + st.pWeight + ';' : '');
        // the old price is kept empty while the product is not on sale (the server fills it on the site)
        var oldPart = st.pOld === '1' ? '<del class="ptsWooOld" style="font-size: ' + (st.oSize === '' ? 13 : st.oSize) + 'px;' + (st.oColor ? ' color: ' + st.oColor + ';' : '') + '">' + (sale ? escA(v.old) : '') + '</del>' : '';
        out +=
          '<span class="ptsWoo ptsWooPrice" data-woo-product="' + id + '" data-woo-field="price" data-woo-old="' + st.pOld + '"' + (st.pSale ? ' data-woo-sale="' + st.pSale + '"' : '') + (st.pColor ? ' data-woo-color="' + st.pColor + '"' : '') + ' style="' + ps + '">' +
          oldPart +
          '<b class="ptsWooNow"' + (nowColor ? ' style="color: ' + nowColor + ';"' : '') + '>' + escA(v.price || '') + '</b>' +
          '</span>';
      }
    });
    return '<div class="ptsWooBox" data-woo-product="' + id + '" data-woo-show="' + show.join(',') + '"' + (wooStString(st) ? ' data-woo-st="' + escA(wooStString(st)) + '"' : '') + ' style="' + box + '">' + out + '</div>';
  };
  function storePrice(pr, key) {
    var p = pr && pr.prices;
    if (!p || p[key || 'price'] === undefined || p[key || 'price'] === '') return '';
    var n = parseInt(p[key || 'price'], 10) / Math.pow(10, p.currency_minor_unit || 0);
    var num = n.toFixed(p.currency_minor_unit || 0).replace('.', p.currency_decimal_separator || '.');
    return (p.currency_prefix || '') + num + (p.currency_suffix || '');
  }
  Inspector.prototype.wooValues = function (obj) {
    var box = obj.find(function (x) {
      return x.hasClass && x.hasClass('ptsWooBox');
    });
    if (box) {
      var part = function (f) {
        return box.find(function (x) {
          return x.get && x.get('data-woo-field') === f;
        });
      };
      var img = part('image'),
        name = part('name'),
        price = part('price');
      var now = price ? price.find(function (x) { return x.hasClass && x.hasClass('ptsWooNow'); }) : null,
        old = price ? price.find(function (x) { return x.hasClass && x.hasClass('ptsWooOld'); }) : null;
      return {
        box: true,
        product: box.get('data-woo-product') || '',
        show: String(box.get('data-woo-show') || 'name').split(','),
        st: box.get('data-woo-st') || '',
        name: name ? name.text() : img ? img.get('alt') || '' : '',
        src: img ? img.get('src') || '' : '',
        price: now ? now.text() : price ? price.text() : '',
        old: old ? old.text() : price ? price.get('data-woo-oldtext') || '' : '',
      };
    }
    var el = obj.find(function (x) {
      return x.hasClass && x.hasClass('ptsWoo');
    });
    if (!el) return { box: false, product: '', field: 'price', show: ['price'], st: '' };
    var v = { box: false, product: el.get('data-woo-product') || '', field: el.get('data-woo-field') || 'price' };
    if (v.field === 'image') {
      v.src = el.get('src') || '';
      v.name = el.get('alt') || '';
    } else if (v.field === 'name') v.name = el.text();
    else v.price = el.text();
    v.show = [v.field];
    v.st = '';
    return v;
  };
  Inspector.prototype.wooBody = function (obj) {
    var self = this,
      t = this.t.bind(this),
      cv = this.canvas,
      w = (this.o.data && this.o.data.woo) || {};
    var v = this.wooValues(obj);
    var st = wooSt(v.st);
    var rebuild = function (n, label, merge) {
      n.box = true;
      cv.objectChange(
        obj,
        label,
        function (o) {
          o.children.slice().forEach(function (ch) {
            o.detach(ch);
          });
          root.PtsEngine.parseFragment(Inspector.wooHtml(n)).forEach(function (ch) {
            o.append(ch);
          });
        },
        merge || null,
      );
      // a colour being typed keeps its field (the inspector is drawn again for the other changes)
      if (!merge) self.render();
    };
    // the snapshot of a product: from the shop's public Store API (the old price only while it is on sale)
    var take = function (id, label) {
      var cur = self.wooValues(obj);
      self.storeGet('/' + parseInt(id, 10)).then(function (pr) {
        var img = pr.images && pr.images[0] ? pr.images[0].thumbnail || pr.images[0].src : '';
        var sale = !!(pr.on_sale && pr.prices && pr.prices.regular_price && pr.prices.regular_price !== pr.prices.price);
        rebuild({ product: id, show: cur.show, st: cur.st, name: (pr.name || '') + (pr.variation ? ' \u2014 ' + pr.variation : ''), price: storePrice(pr), old: sale ? storePrice(pr, 'regular_price') : '', src: img }, label);
      }, function () {
        rebuild({ product: id, show: cur.show, st: cur.st, name: '#' + id, price: '', old: '', src: '' }, label);
      });
    };
    var setSt = function (k, val, label, merge) {
      var cur = self.wooValues(obj),
        s = wooSt(cur.st);
      s[k] = val;
      cur.st = wooStString(s);
      rebuild(cur, label, merge ? 'woo-' + k : null);
    };
    // Show: Picture / Name / Price, any of them (at least one), and All
    var showBox = function () {
      var has = function (p) {
        return v.show.indexOf(p) >= 0;
      };
      var all = WOO_PARTS.every(has);
      var item = function (p, label) {
        return '<label class="chk"><input type="checkbox" data-woo-part="' + p + '"' + (has(p) ? ' checked' : '') + ' data-h="' + self.h(function (x) {
          var cur = self.wooValues(obj);
          var next = WOO_PARTS.filter(function (q) {
            return q === p ? x.checked : cur.show.indexOf(q) >= 0;
          });
          if (!next.length) {
            x.checked = true;
            return;
          }
          cur.show = next;
          if (cur.product && w.active) {
            // fill what was not there before (a picture or a price of a product chosen with only its name)
            rebuild(cur, t('wooShow', 'Show'));
            take(cur.product, t('wooShow', 'Show'));
          } else rebuild(cur, t('wooShow', 'Show'));
        }) + '"> ' + esc(label) + '</label>';
      };
      var allBox = '<label class="chk"><input type="checkbox"' + (all ? ' checked' : '') + ' data-h="' + self.h(function (x) {
        var cur = self.wooValues(obj);
        cur.show = x.checked ? WOO_PARTS.slice() : ['name'];
        if (cur.product && w.active) take(cur.product, t('wooShow', 'Show'));
        else rebuild(cur, t('wooShow', 'Show'));
      }) + '"> ' + esc(t('wooAll', 'All')) + '</label>';
      return '<div class="chks">' + allBox + item('image', t('wooImage', 'Picture')) + item('name', t('wooName', 'Name')) + item('price', t('wooPrice', 'Price')) + '</div>';
    };
    var body =
      (w.active ? '' : '<p class="note warn">' + esc(t('wooOff', 'WooCommerce is needed. Without it the saved text shows.')) + '</p>') +
      this.F(t('wooShow', 'Show'), showBox(), { full: true, pro: true, words: 'woocommerce product name price picture image live all', note: t('wooOrder', 'Shown as picture, name, price.') }) +
      this.F(
        t('payProduct', 'Product'),
        // the picker in a box of its own: the current product, the search and the results one under another
        '<div class="ptsPayBox"><div class="ptsPayCur">' + (v.product ? '#' + esc(v.product) : esc(t('payNoProduct', 'None yet'))) + '</div>' +
          (w.active
            ? '<input type="search" class="ptsPayQ" placeholder="' + esc(t('payFind', 'Find a product')) + '" data-h="' + this.h(function (inp) {
                clearTimeout(self._wooT);
                var q = inp.value.trim(),
                  list = inp.parentNode.querySelector('.ptsPayList');
                if (q.length < 2) return void (list.innerHTML = '');
                self._wooT = setTimeout(function () {
                  self.storeGet('?per_page=10&search=' + encodeURIComponent(q)).then(function (items) {
                    var rows = [];
                    (items || []).forEach(function (pr) {
                      rows.push([pr.id, pr.name]);
                      if (pr.type === 'variable')
                        (pr.variations || []).forEach(function (va) {
                          rows.push([va.id, pr.name + ' \u2014 ' + (va.attributes || []).map(function (x) { return x.value || '*'; }).join(', ')]);
                        });
                    });
                    list.innerHTML = rows.length
                      ? rows.map(function (r) {
                          return '<button type="button" class="ptsPayPick" data-pid="' + r[0] + '">' + esc(r[1]) + ' <small>#' + r[0] + '</small></button>';
                        }).join('')
                      : '<p class="note">' + esc(t('payNone2', 'Nothing found')) + '</p>';
                  }, function () {
                    list.innerHTML = '<p class="note">' + esc(t('payStoreErr', 'The shop cannot be searched now.')) + '</p>';
                  });
                }, 250);
              }) + '"><div class="ptsPayList" data-hc="' + this.h(function (box, e) {
                var b = e.target.closest('.ptsPayPick');
                if (b) take(b.getAttribute('data-pid'), t('payProduct', 'Product'));
              }) + '"></div>'
            : '') +
          '</div>',
        { full: true, pro: true, words: 'product woocommerce search', note: this.o.data.isPro ? t('wooNotePro', 'The editor shows the value of now; the site always shows the shop\u2019s current one.') : t('wooNote', 'The editor shows the value of now; with PRO the site always shows the shop\u2019s current one.') },
      );
    if (v.product && w.active)
      setTimeout(function () {
        self.storeGet('/' + parseInt(v.product, 10)).then(function (pr) {
          var cur = document.querySelector('#ptsIbody .ptsPayCur');
          if (cur && pr && pr.name) cur.textContent = pr.name + (pr.variation ? ' \u2014 ' + pr.variation : '') + ' (#' + v.product + ')';
        }, function () {});
      }, 0);
    // the look of every part (the first one-part objects get the box when one is changed)
    var weights = [['', t('default', 'Default')], ['400', t('wRegular', 'Regular')], ['600', t('wSemi', 'Semi-bold')], ['700', t('wBold', 'Bold')], ['800', t('wHeavy', 'Extra bold')]];
    var aligns = [['left', '<i class="fa fa-align-left"></i>', t('alignLeft', 'Left')], ['center', '<i class="fa fa-align-center"></i>', t('alignCenter', 'Center')], ['right', '<i class="fa fa-align-right"></i>', t('alignRight', 'Right')]];
    var px = function (k, label, ph, max) {
      return self.F(label, self.cPx(st[k], function (x) {
        setSt(k, x.value === '' ? WOO_ST[k] : x.value, label);
      }, ph, max), { words: 'woocommerce shop product ' + k });
    };
    var clr = function (k, label, ph) {
      return self.F(label, self.cClr(st[k], function (x) {
        var c = x.value.trim();
        if (c === '' || /^#[0-9a-f]{3}([0-9a-f]{3})?$/i.test(c)) setSt(k, c, label, true);
      }, ph || t('default', 'Default')), { words: 'woocommerce colour color ' + k });
    };
    var has = function (p) {
      return v.show.indexOf(p) >= 0;
    };
    var style =
      (has('name')
        ? this.S(
            t('wooName', 'Name'),
            this.F(t('font', 'Font'), this.cSel(st.nFont, [['', t('default', 'Default')]].concat((this.o.data.fonts || []).map(function (f) { return [f, f]; })), function (x) {
              setSt('nFont', x.value, t('font', 'Font'));
            }), { words: 'woocommerce name font family' }) +
              px('nSize', t('starsSize', 'Size'), '15', 72) +
              this.F(t('weight', 'Weight'), this.cSel(st.nWeight, weights, function (x) {
                setSt('nWeight', x.value, t('weight', 'Weight'));
              }), { words: 'woocommerce name weight bold' }) +
              clr('nColor', t('colour', 'Colour')) +
              this.F(t('align', 'Align'), this.cSeg(st.nAlign, aligns, function (b) {
                setSt('nAlign', b.getAttribute('data-v'), t('align', 'Align'));
              }), { words: 'woocommerce name align' }) +
              this.F(t('wooLines', 'Lines'), this.cSeg(st.nLines, [['', esc(t('wooLinesAll', 'All'))], ['1', '1'], ['2', '2']], function (b) {
                setSt('nLines', b.getAttribute('data-v'), t('wooLines', 'Lines'));
              }), { words: 'woocommerce name lines clamp', note: t('wooLinesNote', 'A long name breaks into lines; 1 or 2 cut it with "…".') }),
            'style',
          )
        : '') +
      (has('price')
        ? this.S(
            t('wooPrice', 'Price'),
            px('pSize', t('starsSize', 'Size'), '18', 96) +
              this.F(t('weight', 'Weight'), this.cSel(st.pWeight, weights, function (x) {
                setSt('pWeight', x.value, t('weight', 'Weight'));
              }), { words: 'woocommerce price weight bold' }) +
              clr('pColor', t('colour', 'Colour')) +
              clr('pSale', t('wooSaleColour', 'Sale price colour')) +
              this.F(t('wooOld', 'Old price'), this.cSwitch(st.pOld === '1', function (x) {
                setSt('pOld', x.checked ? '1' : '0', t('wooOld', 'Old price'));
              }), { words: 'woocommerce old regular price sale struck', note: t('wooOldNote', 'Shown struck through while the product is on sale.') }) +
              (st.pOld === '1' ? clr('oColor', t('wooOldColour', 'Old price colour')) + px('oSize', t('wooOldSize', 'Old price size'), '13', 72) : ''),
            'style',
          )
        : '') +
      (has('image')
        ? this.S(
            t('wooImage', 'Picture'),
            this.F(t('width', 'Width'), '<span class="pxf"><input type="number" min="10" max="' + (st.iU === '%' ? 100 : 1000) + '" data-change="1" value="' + esc(st.iW) + '" data-h="' + this.h(function (x) {
              setSt('iW', x.value === '' ? WOO_ST.iW : x.value, t('width', 'Width'));
            }) + '"></span>' + this.cSeg(st.iU, [['px', 'px'], ['%', '%']], function (b) {
              var u = b.getAttribute('data-v');
              var cur = self.wooValues(obj),
                s = wooSt(cur.st);
              s.iU = u;
              s.iW = u === '%' ? 100 : 120;
              cur.st = wooStString(s);
              rebuild(cur, t('width', 'Width'));
            }), { words: 'woocommerce picture image width' }) +
              px('iRadius', t('radius', 'Corner radius'), '0', 200) +
              px('iBorderW', t('border', 'Border'), '0', 20) +
              (st.iBorderW ? clr('iBorderC', t('borderColour', 'Border colour'), '#e5e7eb') : '') +
              this.F(t('shadow', 'Shadow'), this.cSeg(st.iShadow, [['', esc(t('none', 'None'))], ['soft', esc(t('soft', 'Soft'))], ['strong', esc(t('strong', 'Strong'))]], function (b) {
                setSt('iShadow', b.getAttribute('data-v'), t('shadow', 'Shadow'));
              }), { words: 'woocommerce picture shadow' }) +
              this.F(t('align', 'Align'), this.cSeg(st.iAlign, aligns, function (b) {
                setSt('iAlign', b.getAttribute('data-v'), t('align', 'Align'));
              }), { words: 'woocommerce picture align' }) +
              this.F(t('wooRatio', 'Shape'), this.cSeg(st.iRatio, [['', esc(t('wooRatioShop', 'As in the shop'))], ['1-1', '1:1'], ['4-3', '4:3']], function (b) {
                setSt('iRatio', b.getAttribute('data-v'), t('wooRatio', 'Shape'));
              }), { words: 'woocommerce picture ratio aspect square', note: t('wooRatioNote', '1:1 and 4:3 fill the shape without stretching the picture.') }),
            'style',
          )
        : '') +
      this.S(t('wooLayout', 'Parts'), px('gap', t('wooGap', 'Space between parts'), '6', 80), 'style');
    return this.withAdvanced(obj, { tabs: [['content', t('content', 'Content')], ['style', t('style', 'Style')]], body: this.S(t('woo', 'Shop product'), body, 'content') + style });
  };
  // ---------------------------------------------------------------- progress bar and circle (B7, PRO)
  // Text elements (data-obj="bar" / "circle") with plain markup: a bar (.ptsBar: label and value above a track) or a
  // ring (.ptsCircle: conic-gradient, the value inside); data-value on them. Shown as they are by every front end.
  function hexOk(c, d) {
    return /^#[0-9a-f]{3}([0-9a-f]{3})?$/i.test(c || '') ? c : d;
  }
  function escA(x) {
    return String(x === null || x === undefined ? '' : x).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }
  Inspector.meterHtml = function (k, v) {
    var val = Math.max(0, Math.min(100, Math.round(parseFloat(v.value) || 0))),
      color = hexOk(v.color, '#22c55e'),
      show = v.show !== false;
    if (k === 'circle') {
      var size = Math.max(40, Math.min(160, parseInt(v.size, 10) || 72)),
        hole = hexOk(v.hole, '#ffffff');
      return (
        '<div class="ptsCircle" data-value="' + val + '" style="width: ' + size + 'px; height: ' + size + 'px; margin: 0 auto; border-radius: 50%; display: flex; align-items: center; justify-content: center; font-weight: 700; font-size: ' + Math.round(size * 0.22) + 'px; color: #111827; background: radial-gradient(closest-side, ' + hole + ' 78%, transparent 79% 100%), conic-gradient(' + color + ' ' + val + '%, rgba(0, 0, 0, 0.12) 0);">' +
        (show ? val + '%' : '') +
        '</div>'
      );
    }
    var h = Math.max(4, Math.min(24, parseInt(v.size, 10) || 8)),
      w = Math.max(60, Math.min(600, parseInt(v.width, 10) || 180));
    // its own width: the objects of the templates' cells are only as wide as their content
    return (
      '<div class="ptsBar" data-value="' + val + '" style="display: inline-block; width: ' + w + 'px; max-width: 100%; margin: 4px 0; text-align: left; vertical-align: middle;">' +
      (v.label || show ? '<p class="ptsBarLabel" style="margin: 0 0 4px; font-size: 13px; line-height: 1.3;">' + escA(v.label || '') + (show ? '<span class="ptsBarNum" style="float: right;">' + val + '%</span>' : '') + '</p>' : '') +
      '<div class="ptsBarTrack" style="height: ' + h + 'px; border-radius: 999px; background: rgba(0, 0, 0, 0.12); overflow: hidden;"><div class="ptsBarFill" style="width: ' + val + '%; height: 100%; border-radius: 999px; background: ' + color + ';"></div></div>' +
      '</div>'
    );
  };
  Inspector.prototype.meterValues = function (obj, k) {
    var box = obj.find(function (x) {
      return x.hasClass && x.hasClass(k === 'circle' ? 'ptsCircle' : 'ptsBar');
    });
    var v = { value: box ? parseInt(box.get('data-value'), 10) || 0 : 72, show: true };
    if (k === 'circle') {
      var st = (box && box.get('style')) || '';
      var sz = /width\s*:\s*(\d+)px/i.exec(st),
        cg = /conic-gradient\(\s*(#[0-9a-f]{3,6})/i.exec(st),
        hl = /closest-side,\s*(#[0-9a-f]{3,6})/i.exec(st);
      v.size = sz ? +sz[1] : 72;
      v.color = cg ? cg[1] : '#22c55e';
      v.hole = hl ? hl[1] : '#ffffff';
      v.show = !!(box && box.text().trim() !== '');
    } else {
      var fill = box && box.find(function (x) {
          return x.hasClass && x.hasClass('ptsBarFill');
        }),
        track = box && box.find(function (x) {
          return x.hasClass && x.hasClass('ptsBarTrack');
        }),
        lab = box && box.find(function (x) {
          return x.hasClass && x.hasClass('ptsBarLabel');
        });
      var fc = /background\s*:\s*(#[0-9a-f]{3,6})/i.exec((fill && fill.get('style')) || ''),
        th = /height\s*:\s*(\d+)px/i.exec((track && track.get('style')) || '');
      var bw = /(?:^|;)\s*width\s*:\s*(\d+)px/i.exec((box && box.get('style')) || '');
      v.color = fc ? fc[1] : '#22c55e';
      v.size = th ? +th[1] : 8;
      v.width = bw ? +bw[1] : 180;
      v.show = !!(box && box.find(function (x) {
        return x.hasClass && x.hasClass('ptsBarNum');
      }));
      v.label = '';
      if (lab)
        lab.children.forEach(function (ch) {
          if (ch.nodeType === 3) v.label += ch.text;
        });
    }
    return v;
  };
  Inspector.prototype.meterBody = function (obj) {
    var self = this,
      t = this.t.bind(this),
      cv = this.canvas,
      k = obj.props.kind;
    var v = this.meterValues(obj, k);
    var put = function (key, val, label, merge) {
      var n = self.meterValues(obj, k);
      n[key] = val;
      cv.objectChange(
        obj,
        label,
        function (o) {
          o.children.slice().forEach(function (ch) {
            o.detach(ch);
          });
          root.PtsEngine.parseFragment(Inspector.meterHtml(k, n)).forEach(function (ch) {
            o.append(ch);
          });
        },
        merge ? 'meter-' + key : null,
      );
    };
    var content = this.S(
      k === 'circle' ? t('circle', 'Circle') : t('bar', 'Progress bar'),
      this.F(
        t('meterValue', 'Value'),
        this.cNum(String(v.value), '%', function (x) {
          var n = parseInt(x.value, 10);
          if (!isNaN(n)) put('value', n, t('meterValue', 'Value'), true);
        }, 0, 100),
        { pro: true, words: 'progress value percent bar circle' },
      ) +
        (k === 'bar'
          ? this.F(
              t('meterLabel', 'Label'),
              this.cTxtF(v.label, function (x) {
                put('label', x.value.slice(0, 60), t('meterLabel', 'Label'), true);
              }, t('barLabel', 'Storage')),
              { words: 'progress label text' },
            )
          : '') +
        this.F(
          t('meterShow', 'Show the value'),
          this.cSwitch(v.show, function (x) {
            put('show', x.checked, t('meterShow', 'Show the value'));
          }),
          { words: 'progress percent number' },
        ),
      'content',
    );
    var style = this.S(
      t('look', 'Look'),
      this.F(
        t('colour', 'Colour'),
        this.cClr(v.color, function (x) {
          var c = x.value.trim();
          if (/^#[0-9a-f]{3}([0-9a-f]{3})?$/i.test(c)) put('color', c, t('colour', 'Colour'), true);
        }),
        { words: 'progress colour color' },
      ) +
        (k === 'circle'
          ? this.F(
              t('meterHole', 'Inside'),
              this.cClr(v.hole, function (x) {
                var c = x.value.trim();
                if (/^#[0-9a-f]{3}([0-9a-f]{3})?$/i.test(c)) put('hole', c, t('meterHole', 'Inside'), true);
              }),
              { words: 'circle inside colour color' },
            )
          : '') +
        (k === 'bar'
          ? this.F(
              t('meterWidth', 'Width'),
              this.cNum(String(v.width), 'px', function (x) {
                var n = parseInt(x.value, 10);
                if (n >= 60 && n <= 600) put('width', n, t('meterWidth', 'Width'), true);
              }, 60, 600),
              { words: 'progress bar width' },
            )
          : '') +
        this.F(
          k === 'circle' ? t('starsSize', 'Size') : t('meterHeight', 'Height'),
          this.cNum(String(v.size), 'px', function (x) {
            var n = parseInt(x.value, 10);
            if (!isNaN(n)) put('size', n, t('starsSize', 'Size'), true);
          }, k === 'circle' ? 40 : 4, k === 'circle' ? 160 : 24),
          { words: 'progress size height' },
        ),
      'style',
    );
    return this.withAdvanced(obj, { tabs: [['content', t('content', 'Content')], ['style', t('style', 'Style')]], body: content + style });
  };
  // ---------------------------------------------------------------- countdown (B10, PRO)
  // A text element (data-obj="countdown") with p.ptsCountdown data-end, data-prefix, data-done: the PRO front end
  // counts down every second in the browser (a page kept by a cache plugin still counts); without PRO the text shows
  // the end date. data-end is the time of the site with its offset (2026-12-31T23:59:00+01:00): the same moment for
  // every visitor. Without a known time zone of the site: the time without offset, the visitor's local time.
  function p2(n) {
    return (n < 10 ? '0' : '') + n;
  }
  Inspector.tzOffset = function (local, tz) {
    var m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(local || '');
    tz = String(tz || '');
    if (!m || !tz) return '';
    var fmt = function (min) {
      var a = Math.abs(min);
      return (min < 0 ? '-' : '+') + p2(Math.floor(a / 60)) + ':' + p2(a % 60);
    };
    var fixed = /^([+-])(\d{1,2}):?(\d{2})$/.exec(tz);
    if (fixed) return fmt((fixed[1] === '-' ? -1 : 1) * (+fixed[2] * 60 + +fixed[3]));
    if (/^(UTC|GMT|Z)$/i.test(tz)) return '+00:00';
    try {
      var f = new Intl.DateTimeFormat('en-US', { timeZone: tz, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' });
      var offAt = function (ms) {
        var o = {};
        f.formatToParts(new Date(ms)).forEach(function (x) {
          o[x.type] = x.value;
        });
        return Math.round((Date.UTC(+o.year, o.month - 1, +o.day, +o.hour % 24, +o.minute) - ms) / 60000);
      };
      var wall = Date.UTC(+m[1], m[2] - 1, +m[3], +m[4], +m[5]);
      return fmt(offAt(wall - offAt(wall) * 60000));
    } catch (e) {
      return '';
    }
  };
  function cdDateText(end) {
    var d = new Date(end);
    if (isNaN(d.getTime())) return '';
    // in the language of the editor (the html lang of the builder page); the time is the time of the site as typed
    try {
      var lang = (root.document && root.document.documentElement.getAttribute('lang')) || undefined;
      return new Intl.DateTimeFormat(lang, { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false }).format(d);
    } catch (e) {}
    var M = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    return d.getDate() + ' ' + M[d.getMonth()] + ' ' + d.getFullYear() + ', ' + p2(d.getHours()) + ':' + p2(d.getMinutes());
  }
  // Looks: "text" (one line: Ends in 2d 23:59:33, the first look), "tiles" (a tile in the colour for days, hours,
  // minutes and seconds, the digits in white or black, whichever reads better on it) and "outline" (tiles with a
  // border in the colour). Tiles: data-look on the p; the PRO front end puts the numbers into b.ptsCdN and shows the
  // tiles (ptsCdOn); without PRO the site shows the end date (span.ptsCdText). The canvas shows the tiles with the
  // time left when the countdown was last changed. Every part has its own colour: table css that colours spans
  // (".ptsCell p span") does not change it.
  var CD_LOOKS = { text: 1, tiles: 1, outline: 1 };
  function cdLight(hex) {
    var h = String(hex || '').replace('#', '');
    if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
    var n = parseInt(h, 16);
    if (isNaN(n)) return false;
    var r = (n >> 16) & 255,
      g = (n >> 8) & 255,
      b = n & 255;
    return 0.299 * r + 0.587 * g + 0.114 * b > 170;
  }
  function cdLeft(dataEnd) {
    var t = new Date(dataEnd).getTime(),
      s = isNaN(t) ? 0 : Math.max(0, Math.floor((t - Date.now()) / 1000));
    return [Math.floor(s / 86400), Math.floor((s % 86400) / 3600), Math.floor((s % 3600) / 60), s % 60];
  }
  // The look of the tiles may be set (empty = as before): the gap between the tiles (data-cd-gap), their padding
  // (data-cd-pady / -padx), the space under "Ends in" (data-cd-pregap) and the size of "Ends in" and of the labels
  // (data-cd-presize / -labsize). They are written on the parts as inline styles and kept on the p to be read again.
  var CD_EXTRA = ['gap', 'pady', 'padx', 'pregap', 'presize', 'labsize'];
  function cdNum(x, max) {
    var n = parseInt(x, 10);
    return x === '' || x === null || x === undefined || isNaN(n) ? '' : String(Math.max(0, Math.min(max || 200, n)));
  }
  Inspector.countdownHtml = function (v) {
    var color = /^#[0-9a-f]{3}([0-9a-f]{3})?$/i.test(v.color || '') ? v.color : '#e11d48',
      size = Math.max(10, Math.min(48, parseInt(v.size, 10) || 15));
    var end = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(v.end || '') ? v.end : '';
    var tz = v.tz !== undefined ? v.tz : root.ptsBuilderData && root.ptsBuilderData.tz;
    var a = function (x) {
      return String(x || '').replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    };
    var dataEnd = end ? end + ':00' + Inspector.tzOffset(end, tz) : '',
      until = a((v.until || 'Until') + ' ' + (cdDateText(end) || '\u2026')),
      look = CD_LOOKS[v.look] ? v.look : 'text';
    if (look === 'text') {
      return (
        '<p class="ptsCountdown" data-end="' + a(dataEnd) + '" data-prefix="' + a(v.prefix) + '" data-done="' + a(v.done) + '" style="margin: 0; font-weight: 700; color: ' + color + '; font-size: ' + size + 'px;">' +
        until +
        '</p>'
      );
    }
    var x = {};
    CD_EXTRA.forEach(function (k) {
      x[k] = cdNum(v[k], k === 'presize' || k === 'labsize' ? 48 : 120);
    });
    var L = v.labels && v.labels.length === 4 ? v.labels : ['Days', 'Hours', 'Mins', 'Secs'],
      left = cdLeft(dataEnd),
      ink = look === 'tiles' ? (cdLight(color) ? '#111827' : '#ffffff') : color,
      tile = look === 'tiles' ? 'background-color: ' + color + '; color: ' + ink + ';' : 'border: 2px solid ' + color + '; color: ' + ink + ';',
      num = Math.round(size * 1.7),
      lab = x.labsize !== '' ? Math.max(6, +x.labsize) : Math.max(9, Math.round(size * 0.7));
    if (x.pady !== '' || x.padx !== '') tile += ' padding: ' + (x.pady !== '' ? x.pady : '9') + 'px ' + (x.padx !== '' ? x.padx : '2') + 'px;';
    var data = CD_EXTRA.map(function (k) {
      return x[k] !== '' ? ' data-cd-' + k + '="' + x[k] + '"' : '';
    }).join('');
    var units = ['d', 'h', 'm', 's']
      .map(function (k, i) {
        return (
          '<span class="ptsCdU" data-u="' + k + '" style="' + tile + '">' +
          '<b class="ptsCdN" style="font-size: ' + num + 'px; color: ' + ink + '; white-space: nowrap;">' + (i ? p2(left[i]) : String(left[i])) + '</b>' +
          '<span class="ptsCdL" style="font-size: ' + lab + 'px; color: ' + ink + '; white-space: nowrap;">' + a(L[i]) + '</span>' +
          '</span>'
        );
      })
      .join('');
    var pre = 'color: ' + color + ';' + (x.presize !== '' ? ' font-size: ' + x.presize + 'px;' : '') + (x.pregap !== '' ? ' margin-bottom: ' + x.pregap + 'px;' : '');
    return (
      '<p class="ptsCountdown ptsCdTiles" data-look="' + look + '" data-end="' + a(dataEnd) + '" data-prefix="' + a(v.prefix) + '" data-done="' + a(v.done) + '"' + data + ' style="margin: 0; color: ' + color + '; font-size: ' + size + 'px;">' +
      (v.prefix ? '<span class="ptsCdPre" style="' + pre + '">' + a(v.prefix) + '</span>' : '') +
      '<span class="ptsCdGrid"' + (x.gap !== '' ? ' style="gap: ' + x.gap + 'px;"' : '') + '>' + units + '</span>' +
      '<span class="ptsCdText" style="color: ' + color + ';">' + until + '</span>' +
      '</p>'
    );
  };
  Inspector.prototype.countdownValues = function (obj) {
    var p = obj.find(function (x) {
      return x.hasClass && x.hasClass('ptsCountdown');
    });
    var st = (p && p.get('style')) || '';
    var c = /(?:^|;)\s*color\s*:\s*(#[0-9a-f]{3,6})/i.exec(st),
      z = /font-size\s*:\s*(\d+)px/i.exec(st);
    var dec = function (x) {
      return String(x || '').replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
    };
    var labels = [];
    if (p) {
      p.findAll(function (x) {
        return x.hasClass && x.hasClass('ptsCdL');
      }).forEach(function (x) {
        labels.push(dec(x.text()));
      });
    }
    var look = p ? p.get('data-look') : '';
    var r = {
      end: p ? (p.get('data-end') || '').slice(0, 16) : '',
      prefix: p ? dec(p.get('data-prefix')) : '',
      done: p ? dec(p.get('data-done')) : '',
      color: c ? c[1] : '#e11d48',
      size: z ? parseInt(z[1], 10) : 15,
      until: this.t('cdUntil', 'Until'),
      look: CD_LOOKS[look] ? look : 'text',
      labels: labels.length === 4 ? labels : [this.t('cdDays', 'Days'), this.t('cdHours', 'Hours'), this.t('cdMinutes', 'Mins'), this.t('cdSeconds', 'Secs')],
    };
    CD_EXTRA.forEach(function (k) {
      r[k] = p ? cdNum(p.get('data-cd-' + k), k === 'presize' || k === 'labsize' ? 48 : 120) : '';
    });
    return r;
  };
  Inspector.prototype.countdownBody = function (obj) {
    var self = this,
      t = this.t.bind(this),
      cv = this.canvas,
      pro = !!this.o.data.isPro;
    var v = this.countdownValues(obj);
    var put = function (k, val, label, merge) {
      var n = self.countdownValues(obj);
      n[k] = val;
      cv.objectChange(
        obj,
        label,
        function (o) {
          o.children.slice().forEach(function (ch) {
            o.detach(ch);
          });
          root.PtsEngine.parseFragment(Inspector.countdownHtml(n)).forEach(function (ch) {
            o.append(ch);
          });
        },
        merge ? 'cd-' + k : null,
      );
    };
    var content = this.S(
      t('countdown', 'Countdown'),
      this.F(
        t('cdEnd', 'Ends'),
        '<input type="datetime-local" value="' + esc(v.end) + '" data-change="1" data-h="' + this.h(function (x) {
          if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(x.value)) put('end', x.value, t('cdEnd', 'Ends'));
        }) + '">',
        { full: true, pro: true, words: 'countdown timer end date offer deadline', note: pro ? (this.o.data.tz ? t('cdNote', 'Time of the site (%s): the offer ends at the same moment for every visitor.').replace('%s', this.o.data.tz) : t('cdNoteLocal', 'The visitor\u2019s local time.')) : t('cdPro', 'Counts down with PRO. Without PRO the text shows the end date.') },
      ) +
        this.F(
          t('cdPrefix', 'Text before'),
          this.cTxtF(v.prefix, function (x) {
            put('prefix', x.value.slice(0, 40), t('cdPrefix', 'Text before'), true);
          }, t('cdPrefixPh', 'Ends in')),
          { words: 'countdown text before prefix' },
        ) +
        this.F(
          t('cdDone', 'Text when it ends'),
          this.cTxtF(v.done, function (x) {
            put('done', x.value.slice(0, 60), t('cdDone', 'Text when it ends'), true);
          }, t('cdDonePh', 'The offer has ended')),
          { words: 'countdown ended text' },
        ) +
        (v.look === 'text'
          ? ''
          : this.F(
              t('cdLabels', 'Labels'),
              this.cTxtF(v.labels.join(', '), function (x) {
                var w = x.value.split(',').map(function (s) {
                  return s.trim().slice(0, 20);
                });
                if (w.length === 4 && w.every(Boolean)) put('labels', w, t('cdLabels', 'Labels'), true);
              }, 'Days, Hours, Mins, Secs'),
              { full: true, words: 'countdown labels days hours minutes seconds', note: t('cdLabelsNote', 'Four words, separated by commas: days, hours, minutes, seconds.') },
            )),
      'content',
    );
    var style = this.S(
      t('look', 'Look'),
      this.F(
        t('cdLook', 'Style'),
        this.cSeg(v.look, [['text', esc(t('cdText', 'Text'))], ['tiles', esc(t('cdTiles', 'Tiles'))], ['outline', esc(t('cdOutline', 'Outline'))]], function (b) {
          put('look', b.getAttribute('data-v'), t('cdLook', 'Style'));
          self.render();
        }),
        { words: 'countdown style look tiles boxes outline text' },
      ) +
      this.F(
        t('colour', 'Colour'),
        this.cClr(v.color, function (x) {
          var c = x.value.trim();
          if (/^#[0-9a-f]{3}([0-9a-f]{3})?$/i.test(c)) put('color', c, t('colour', 'Colour'), true);
        }),
        { words: 'countdown colour color' },
      ) +
        this.F(
          t('starsSize', 'Size'),
          this.cNum(String(v.size), 'px', function (x) {
            var n = parseInt(x.value, 10);
            if (n >= 10 && n <= 48) put('size', n, t('starsSize', 'Size'), true);
          }, 10, 48),
          { words: 'countdown size' },
        ) +
        (v.look === 'text'
          ? ''
          : (function () {
              // the spacing of the tiles: empty = as the look has it
              var px = function (k, label, ph, max, words) {
                return self.F(label, self.cPx(v[k], function (x) {
                  put(k, x.value === '' ? '' : x.value, label);
                  self.render();
                }, ph, max), { words: 'countdown spacing ' + words });
              };
              return (
                px('gap', t('cdGap', 'Space between tiles'), '6', 120, 'gap tiles between') +
                px('pady', t('cdPadY', 'Tile padding, top and bottom'), '9', 120, 'tile padding inner vertical height') +
                px('padx', t('cdPadX', 'Tile padding, sides'), '2', 120, 'tile padding inner horizontal width') +
                (v.prefix ? px('pregap', t('cdPreGap', 'Space under the text before'), '6', 120, 'ends in prefix gap below') + px('presize', t('cdPreSize', 'Size of the text before'), String(Math.round((v.size || 15) * 0.9)), 48, 'ends in prefix text size font') : '') +
                px('labsize', t('cdLabSize', 'Size of the labels'), String(Math.max(9, Math.round((v.size || 15) * 0.7))), 48, 'labels days hours text size font')
              );
            })()),
      'style',
    );
    // the space around the timer, here with its look (Advanced has no Spacing for it)
    return this.withAdvanced(obj, { tabs: [['content', t('content', 'Content')], ['style', t('style', 'Style')]], body: content + style + this.spacingSec(obj, 'style') });
  };
  // ---------------------------------------------------------------- star rating (A5)
  // A text element (data-el="table_cell_txt", data-obj="stars") with Font Awesome stars in its markup: the old front
  // end and PRO show it as text, every switch option keeps its own rating. data-rating / data-of on .ptsStars.
  Inspector.starsHtml = function (v) {
    var of = v.of === 10 ? 10 : 5,
      r = Math.max(0, Math.min(of, Math.round((parseFloat(v.rating) || 0) * 2) / 2));
    var full = Math.floor(r),
      half = r - full >= 0.5 ? 1 : 0;
    var color = /^#[0-9a-f]{3}([0-9a-f]{3})?$/i.test(v.color || '') ? v.color : '#f5b301',
      size = Math.max(10, Math.min(48, parseInt(v.size, 10) || 18));
    // the colour on every star too: templates colour the icons of their rows
    var icons = '';
    // Font Awesome 6 (stars made before keep fa-star-half-o / fa-star-o: the v4 names of the css draw them)
    for (var i = 0; i < of; i++) icons += '<i class="fa ' + (i < full ? 'fa-solid fa-star' : i === full && half ? 'fa-solid fa-star-half-stroke' : 'fa-regular fa-star') + '" style="color: ' + color + ';"></i>';
    return (
      '<p class="ptsStars" data-rating="' + r + '" data-of="' + of + '" style="margin: 0; line-height: 1; letter-spacing: 2px; color: ' + color + '; font-size: ' + size + 'px;">' +
      icons +
      (v.num ? '<span class="ptsStarsNum" style="margin-left: 6px; font-size: 0.75em; letter-spacing: 0; color: inherit;">' + r + '</span>' : '') +
      '</p>'
    );
  };
  Inspector.prototype.starsValues = function (obj) {
    var p = obj.find(function (x) {
      return x.hasClass && x.hasClass('ptsStars');
    });
    var st = (p && p.get('style')) || '';
    var c = /(?:^|;)\s*color\s*:\s*(#[0-9a-f]{3,6})/i.exec(st),
      z = /font-size\s*:\s*(\d+)px/i.exec(st);
    return {
      rating: p ? parseFloat(p.get('data-rating')) || 0 : 5,
      of: p && p.get('data-of') === '10' ? 10 : 5,
      color: c ? c[1] : '#f5b301',
      size: z ? parseInt(z[1], 10) : 18,
      num: !!(p && p.find(function (x) { return x.hasClass && x.hasClass('ptsStarsNum'); })),
    };
  };
  Inspector.prototype.starsBody = function (obj) {
    var self = this,
      t = this.t.bind(this),
      cv = this.canvas;
    var v = this.starsValues(obj);
    var put = function (k, val, label, merge) {
      var n = self.starsValues(obj);
      n[k] = val;
      cv.objectChange(
        obj,
        label,
        function (o) {
          o.children.slice().forEach(function (ch) {
            o.detach(ch);
          });
          root.PtsEngine.parseFragment(Inspector.starsHtml(n)).forEach(function (ch) {
            o.append(ch);
          });
        },
        merge ? 'stars-' + k : null,
      );
    };
    var content = this.S(
      t('stars', 'Rating'),
      this.F(
        t('starsValue', 'Rating'),
        '<input type="number" min="0" max="' + v.of + '" step="0.5" value="' + esc(String(v.rating)) + '" data-h="' + this.h(function (x) {
          var n = parseFloat(x.value);
          if (!isNaN(n)) put('rating', n, t('starsValue', 'Rating'), true);
        }) + '"><span class="unit">/ ' + v.of + '</span>',
        { words: 'rating stars score value' },
      ) +
        this.F(
          t('starsOf', 'Stars'),
          this.cSeg(String(v.of), [['5', '5'], ['10', '10']], function (b) {
            put('of', parseInt(b.getAttribute('data-v'), 10), t('starsOf', 'Stars'));
            self.render();
          }),
          { words: 'stars out of five ten' },
        ) +
        this.F(
          t('starsNum', 'Show the number'),
          this.cSwitch(v.num, function (x) {
            put('num', x.checked, t('starsNum', 'Show the number'));
          }),
          { words: 'rating number score' },
        ),
      'content',
    );
    var style = this.S(
      t('look', 'Look'),
      this.F(
        t('colour', 'Colour'),
        this.cClr(v.color, function (x) {
          var c = x.value.trim();
          if (/^#[0-9a-f]{3}([0-9a-f]{3})?$/i.test(c)) put('color', c, t('colour', 'Colour'), true);
        }),
        { words: 'stars colour color' },
      ) +
        this.F(
          t('starsSize', 'Size'),
          this.cNum(String(v.size), 'px', function (x) {
            var n = parseInt(x.value, 10);
            if (n >= 10 && n <= 48) put('size', n, t('starsSize', 'Size'), true);
          }, 10, 48),
          { words: 'stars size' },
        ),
      'style',
    );
    return this.withAdvanced(obj, { tabs: [['content', t('content', 'Content')], ['style', t('style', 'Style')]], body: content + style });
  };
  // ---------------------------------------------------------------- effects (stage 6, PRO: B1 sticky headers, B3 entrance)
  Inspector.prototype.effectsSec = function () {
    var t = this.t.bind(this);
    var sticky = this.p('sticky_header', '0') === '1';
    return this.S(
      t('effects', 'Effects'),
      this.P('entrance_anim', t('entrance', 'Plans come in'), 'seg', {
        def: 'none',
        pro: true,
        opts: [['none', esc(t('none', 'None'))], ['fade', esc(t('animFade', 'Fade'))], ['rise', esc(t('animRise', 'Rise'))], ['zoom', esc(t('animZoom', 'Zoom'))]],
        words: 'entrance animation scroll fade rise zoom appear',
        note: t('entranceNote', 'One after another, when the table scrolls into view (not for visitors who turned motion off). Shown on the site.'),
      }) +
        this.P('groups_closed', t('groupsClosed', 'Groups start closed'), 'switch', { def: '0', pro: true, words: 'group collapse closed rows', note: t('groupsClosedNote', 'For rows marked "Group heading" (Row panel). Shown on the site.') }) +
        this.P('sticky_header', t('stickyHead', 'Sticky plan headers'), 'switch', { def: '0', pro: true, words: 'sticky header fixed top scroll', note: t('stickyNote', 'Plan names stay at the top of the window while a long table scrolls. Shown on the site.') }) +
        (sticky ? this.P('sticky_offset', t('stickyOffset', 'Space above'), 'num', { def: '0', unit: 'px', min: 0, max: 300, pro: true, words: 'sticky offset header menu', note: t('stickyOffsetNote', 'For a fixed menu of the theme; the WordPress toolbar is counted already.') }) : ''),
      'design',
    );
  };
  // ---------------------------------------------------------------- the look of the plans (stage 6 item 3)
  // params col_gap, col_radius, col_shadow, col_border_width, col_border_color; a tagged block "pts plan look" of the
  // table css, only while one of them is set (no setting = the css of the template, as before). On the inner box of
  // the plan (.ptsTableElementContent), so the widths the front end gives the plans stay as they are.
  var SHADOWS = { soft: '0 4px 14px rgba(17, 24, 39, 0.10)', medium: '0 10px 28px rgba(17, 24, 39, 0.16)', strong: '0 18px 44px rgba(17, 24, 39, 0.24)' };
  Inspector.prototype.planLookCss = function (pv) {
    var v = '#{{table.view_id}} .ptsCol > .ptsTableElementContent',
      d = [];
    var gap = parseInt(pv.col_gap, 10),
      rad = parseInt(pv.col_radius, 10),
      bw = parseInt(pv.col_border_width, 10);
    if (gap > 0) d.push('margin-left: ' + gap / 2 + 'px; margin-right: ' + gap / 2 + 'px;');
    // overflow clip (hidden where clip is not known): the corners cut the content, sticky headers still stick
    if (rad > 0) d.push('border-radius: ' + rad + 'px; overflow: hidden; overflow: clip;');
    if (SHADOWS[pv.col_shadow]) d.push('box-shadow: ' + SHADOWS[pv.col_shadow] + ';');
    if (bw > 0) d.push('border: ' + bw + 'px solid ' + (/^#[0-9a-f]{3}([0-9a-f]{3})?$/i.test(pv.col_border_color || '') ? pv.col_border_color : '#e5e7eb') + ';');
    return d.length ? v + ' { ' + d.join(' ') + ' }' : null;
  };
  Inspector.prototype.planLookSec = function () {
    var self = this,
      t = this.t.bind(this),
      cv = this.canvas;
    var keys = ['col_gap', 'col_radius', 'col_shadow', 'col_border_width', 'col_border_color'];
    var cur = {};
    keys.forEach(function (k) {
      cur[k] = self.p(k, '');
    });
    var put = function (k, v, label, merge) {
      var next = {};
      keys.forEach(function (x) {
        next[x] = x === k ? v : cur[x];
      });
      var ch = {};
      ch[k] = v === '' ? null : v;
      cv.change({ params: ch, css: cv.cssWithTagged('pts plan look', self.planLookCss(next)) }, label, merge ? 'look' + k : null);
      cur[k] = v;
    };
    var num = function (k, label, max) {
      return self.F(
        label,
        self.cNum(cur[k] || '0', 'px', function (x) {
          var n = parseInt(x.value, 10);
          if (!isNaN(n)) put(k, n > 0 ? String(Math.min(max, n)) : '', label, true);
        }, 0, max),
        { key: k, words: 'plan look ' + k },
      );
    };
    return this.S(
      t('planLook', 'Plans'),
      num('col_gap', t('colGap', 'Gap between plans'), 60) +
        num('col_radius', t('colRadius', 'Corner radius'), 40) +
        this.F(
          t('colShadow', 'Shadow'),
          this.cSeg(cur.col_shadow || 'none', [['none', esc(t('none', 'None'))], ['soft', esc(t('soft', 'Soft'))], ['medium', esc(t('medium', 'Medium'))], ['strong', esc(t('strong', 'Strong'))]], function (b) {
            var v = b.getAttribute('data-v');
            put('col_shadow', v === 'none' ? '' : v, t('colShadow', 'Shadow'));
          }),
          { key: 'col_shadow', words: 'plan shadow' },
        ) +
        num('col_border_width', t('colBorder', 'Border'), 10) +
        this.F(
          t('colBorderColor', 'Border colour'),
          this.cClr(cur.col_border_color || '', function (x) {
            var v = x.value.trim();
            if (v === '' || /^#[0-9a-f]{3}([0-9a-f]{3})?$/i.test(v)) put('col_border_color', v, t('colBorderColor', 'Border colour'), true);
          }, '#e5e7eb'),
          { key: 'col_border_color', words: 'plan border colour color' },
        ) +
        '<p class="note">' + esc(t('planLookNote', 'For every plan of the table. Nothing set: the look of the template.')) + '</p>',
      'design',
    );
  };
  // ---------------------------------------------------------------- shown on devices (stage 6 item 2 / A6)
  // data-hide-on="phone tablet desktop" (the devices it is hidden on) on a plan, on every cell of a row, or on an
  // object; a tagged block "pts hide on" of the table css hides them on those widths (phone up to 767 px, tablet up
  // to 1023 px). The block is there only while something is hidden: tables without it are not touched.
  var DEVICES = ['desktop', 'tablet', 'phone'];
  Inspector.prototype.hideOnCss = function () {
    var v = '#{{table.view_id}}:not(.ptsCanvasEdit)';
    return (
      '@media (max-width: 767px) { ' + v + ' [data-hide-on~="phone"] { display: none !important; } }\n' +
      '@media (min-width: 768px) and (max-width: 1023px) { ' + v + ' [data-hide-on~="tablet"] { display: none !important; } }\n' +
      '@media (min-width: 1024px) { ' + v + ' [data-hide-on~="desktop"] { display: none !important; } }'
    );
  };
  /** Shown on: one switch per device for these components (a plan, the cells of a row, an object) */
  Inspector.prototype.hideOnSec = function (comps, tab) {
    var self = this,
      t = this.t.bind(this),
      cv = this.canvas;
    var hidden = String(comps[0].get('data-hide-on') || '')
      .split(/\s+/)
      .filter(Boolean);
    var put = function (dev, show) {
      var list = DEVICES.filter(function (d) {
        return d === dev ? !show : hidden.indexOf(d) >= 0;
      });
      var value = list.length ? list.join(' ') : null;
      var attrs = comps.map(function (c) {
        return { comp: c, name: 'data-hide-on', value: value };
      });
      // the css block stays while anything of the table is hidden somewhere
      var others = cv.model.root
        .findAll(function (c) {
          return c.has && c.has('data-hide-on') && comps.indexOf(c) < 0;
        }).length > 0;
      cv.change({ attrs: attrs, css: cv.cssWithTagged('pts hide on', value || others ? self.hideOnCss() : null) }, t('shownOn', 'Shown on') + ': ' + t('dev_' + dev, dev));
      self.render();
    };
    var body = DEVICES.map(function (d) {
      return self.F(
        '<i class="fa fa-' + (d === 'phone' ? 'mobile' : d) + '"></i> ' + esc(t('dev_' + d, d)),
        self.cSwitch(hidden.indexOf(d) < 0, function (x) {
          put(d, x.checked);
        }),
        { words: 'hide show device data-hide-on ' + d, html: true },
      );
    }).join('');
    return this.S(t('shownOn', 'Shown on'), body + '<p class="note">' + esc(t('shownOnNote', 'Hidden parts are faded on the canvas and left out on the site.')) + '</p>', tab || 'content');
  };
  // ---------------------------------------------------------------- featured plan ("Most popular", stage 6 item 1)
  // data-featured="1" and data-featured-label on the plan, the look in a tagged block of the table css (a ring, a
  // shadow and the label above the plan; nothing moves, so the rows stay on the same lines as in the other plans).
  // Tables without it are not touched: the block is there only while a plan is featured.
  Inspector.prototype.featuredCss = function (color) {
    var v = '#{{table.view_id}}',
      c = color || '#ff7a00';
    return (
      v + ' .ptsColsWrapper { padding-top: 18px; }\n' +
      v + ' .ptsCol[data-featured="1"] { position: relative; z-index: 2; }\n' +
      v + ' .ptsCol[data-featured="1"] > .ptsTableElementContent { box-shadow: 0 0 0 3px ' + c + ', 0 18px 40px rgba(17, 24, 39, 0.22); }\n' +
      v + ' .ptsCol[data-featured="1"]::before { content: attr(data-featured-label); position: absolute; left: 50%; top: 0; transform: translate(-50%, -60%); z-index: 3; background: ' + c + '; color: #fff; font-size: 12px; line-height: 1.2; font-weight: 700; letter-spacing: 0.05em; text-transform: uppercase; padding: 5px 12px; border-radius: 999px; white-space: nowrap; box-shadow: 0 4px 12px rgba(0, 0, 0, 0.18); pointer-events: none; }\n' +
      v + ' .ptsCol[data-featured="1"][data-featured-label=""]::before { display: none; }'
    );
  };
  Inspector.prototype.setFeatured = function (col, on, label, color, title) {
    var cv = this.canvas;
    var others = cv.model.plans().some(function (p) {
      return p !== col && p.get('data-featured') === '1';
    });
    var attrs = [{ comp: col, name: 'data-featured', value: on ? '1' : null }];
    if (on) attrs.push({ comp: col, name: 'data-featured-label', value: label });
    var o = { attrs: attrs, css: cv.cssWithTagged('pts featured', on || others ? this.featuredCss(color) : null) };
    if (color !== undefined) o.params = { featured_color: color };
    cv.change(o, title, 'featured' + col.cid);
  };
  Inspector.prototype.featuredSec = function (col) {
    var self = this,
      t = this.t.bind(this);
    var on = col.get('data-featured') === '1',
      label = col.get('data-featured-label') || t('featuredDefault', 'Most popular'),
      color = this.p('featured_color', '#ff7a00');
    var body = this.F(
      t('featured', 'Most popular'),
      this.cSwitch(on, function (x) {
        self.setFeatured(col, x.checked, label, undefined, t('featured', 'Most popular'));
        self.render();
      }),
      { words: 'featured highlight popular recommended data-featured', note: t('featuredNote', 'A ring, a shadow and a label above the plan.') },
    );
    if (on)
      body +=
        this.F(
          t('featuredLabel', 'Label'),
          this.cTxtF(label, function (x) {
            self.setFeatured(col, true, x.value, undefined, t('featuredLabel', 'Label'));
          }),
          { words: 'featured label data-featured-label' },
        ) +
        this.F(
          t('colour', 'Colour'),
          this.cClr(color, function (x) {
            var v = x.value.trim();
            if (/^#[0-9a-f]{3}([0-9a-f]{3})?$/i.test(v)) self.setFeatured(col, true, col.get('data-featured-label') || label, v, t('colour', 'Colour'));
          }),
          { words: 'featured colour color featured_color', note: t('featuredColourNote', 'The same for every featured plan of the table.') },
        );
    return this.S(t('featured', 'Most popular'), body, 'content');
  };
  // ---------------------------------------------------------------- plan schedule (PRO)
  // As the old PRO editor (ptsMenuColSchedule): data-enb-schedule, data-schedule-from / -to on the plan, the dates
  // as its date picker wrote them (mm/dd/yyyy); the PRO front end hides the plan before "from" and after "to".
  function toPicker(iso) {
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso || '');
    return m ? m[2] + '/' + m[3] + '/' + m[1] : '';
  }
  function fromPicker(v) {
    var m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(String(v || '').trim());
    if (m) return m[3] + '-' + ('0' + m[1]).slice(-2) + '-' + ('0' + m[2]).slice(-2);
    var d = v ? new Date(v) : null;
    return d && !isNaN(d.getTime()) ? d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2) : '';
  }
  Inspector.prototype.scheduleSec = function (col) {
    var self = this,
      t = this.t.bind(this),
      cv = this.canvas,
      pro = !!this.o.data.isPro;
    var on = col.get('data-enb-schedule') === '1';
    var set = function (name, value, label, mk) {
      if (!pro) return;
      cv.change({ attrs: [{ comp: col, name: name, value: value }] }, label, mk ? mk + col.cid : null);
    };
    var body = this.F(
      t('schedule', 'Show on dates'),
      this.cSwitch(
        on,
        function (x) {
          set('data-enb-schedule', x.checked ? '1' : '0', t('schedule', 'Show on dates'));
          self.render();
        },
        !pro,
      ),
      { pro: true, words: 'enb_schedule_col schedule date from to', note: pro ? t('scheduleNote', 'The plan is shown only between these dates (the visitor\u2019s date). The editor always shows it.') : t('schedulePro', 'Works with PRO. Without PRO the plan is always shown.') },
    );
    if (on) {
      var dateCtl = function (attr, label) {
        var raw = col.get(attr) || '';
        return self.F(
          label,
          '<input type="date" value="' + esc(fromPicker(raw)) + '" data-change="1" data-h="' + self.h(function (x) {
            set(attr, x.value ? toPicker(x.value) : null, label, attr);
          }) + '"' + (pro ? '' : ' disabled') + '>' +
            (raw && !fromPicker(raw) ? '<span class="note">' + esc(raw) + '</span>' : ''),
          { pro: true, words: 'schedule_date ' + attr },
        );
      };
      body += dateCtl('data-schedule-from', t('scheduleFrom', 'From')) + dateCtl('data-schedule-to', t('scheduleTo', 'Until'));
    }
    return this.S(t('schedule', 'Show on dates'), body, 'content');
  };
  // ---------------------------------------------------------------- views and clicks (B8, PRO 1.9.0+)
  // Param stats_on: the PRO front end sends one view per table and page load and one click per plan and page load;
  // the PRO module keeps daily totals per plan only (no data about visitors). Here the totals of the last days, from
  // the PRO module (mod tablepro, statsGet / statsReset), loaded once per period while the builder is open.
  var STAT_DAYS = [7, 30, 90];
  Inspector.prototype.statsSec = function () {
    var self = this,
      t = this.t.bind(this),
      D = this.o.data || {};
    var on = this.p('stats_on', '0') === '1';
    var note = D.isPro && !D.stats ? t('statsOld', 'Needs Pricing Tables PRO 1.9.0 or later.') : t('statsNote', 'Views of each plan and clicks on its buttons, per day. Nothing about visitors is kept: no IP address, no cookie. Your own visits and bots are not counted. Counts start when the table is saved.');
    var body = this.P('stats_on', t('statsOn', 'Count views and clicks'), 'switch', { def: '0', pro: true, words: 'statistics analytics views clicks ctr conversion count', note: note });
    if (on && D.stats) {
      var days = this._statDays || 30;
      body +=
        this.F(
          t('statsPeriod', 'Period'),
          this.cSeg(
            days,
            STAT_DAYS.map(function (d) {
              return [d, esc(t('statsDays', '%d days').replace('%d', d))];
            }),
            function (b) {
              self._statDays = +b.getAttribute('data-v');
              self.render();
            },
          ),
          { words: 'statistics period days' },
        ) +
        '<div class="ptsStats">' + this.statsTable(days) + '</div>' +
        this.F(
          '',
          this.btn('<i class="fa fa-refresh"></i> ' + esc(t('statsRefresh', 'Refresh')), function () {
            self._stats = null;
            self.render();
          }) +
            this.btn('<i class="fa fa-trash-o"></i> ' + esc(t('statsReset', 'Reset')), function () {
              if (!root.confirm(t('statsResetAsk', 'Delete the views and clicks counted for this table? This cannot be undone.'))) return;
              self.statsPost('statsReset', {}).then(
                function (r) {
                  if (r && r.error) return self.statsToast((r.errors && r.errors[0]) || t('statsFail', 'The statistics could not be loaded.'), true);
                  self._stats = null;
                  self.render();
                },
                function () {
                  self.statsToast(t('statsFail', 'The statistics could not be loaded.'), true);
                },
              );
            }),
          { words: 'statistics reset refresh', full: true },
        );
      if (!this._stats || this._stats.days !== days) this.statsLoad(days);
    }
    return this.S(t('stats', 'Statistics'), body, 'main');
  };
  Inspector.prototype.statsToast = function (msg, bad) {
    if (this.o.toast) this.o.toast(msg, bad ? 'bad' : '');
    else if (bad) root.alert(msg);
  };
  Inspector.prototype.statsPost = function (action, fields) {
    var D = this.o.data || {},
      fd = new FormData();
    fd.append('mod', 'tablepro');
    fd.append('action', action);
    fd.append('reqType', 'ajax');
    fd.append('pl', 'pts');
    fd.append('pts_nonce', D.nonce);
    fd.append('id', this.canvas.data.table.id);
    Object.keys(fields).forEach(function (k) {
      fd.append(k, fields[k]);
    });
    return fetch(D.ajaxUrl, { method: 'POST', body: fd, credentials: 'same-origin' }).then(function (r) {
      return r.json();
    });
  };
  Inspector.prototype.statsLoad = function (days) {
    var self = this;
    if (this._statsBusy === days) return;
    this._statsBusy = days;
    var done = function (st) {
      self._statsBusy = 0;
      self._stats = st;
      var box = self.o.el.body.querySelector('.ptsStats');
      if (box && (self._statDays || 30) === days) box.innerHTML = self.statsTable(days);
    };
    this.statsPost('statsGet', { days: days }).then(
      function (r) {
        var st = r && !r.error && r.data && r.data.stats;
        done(st && st.plans ? { days: days, since: st.since || '', plans: st.plans } : { days: days, error: (r && r.errors && r.errors[0]) || self.t('statsFail', 'The statistics could not be loaded.') });
      },
      function () {
        done({ days: days, error: self.t('statsFail', 'The statistics could not be loaded.') });
      },
    );
  };
  Inspector.prototype.statsTable = function (days) {
    var t = this.t.bind(this),
      cv = this.canvas,
      st = this._stats;
    if (!st || st.days !== days) return '<p class="note">' + esc(t('statsLoading', 'Loading\u2026')) + '</p>';
    if (st.error) return '<p class="note bad">' + esc(st.error) + '</p>';
    var by = {},
      names = {};
    st.plans.forEach(function (r) {
      by[r[0]] = r;
    });
    cv.model.plans().forEach(function (p, i) {
      var m = /(?:^|\s)ptsCol-(\d+)(?:\s|$)/.exec(p.get('class') || '');
      names[m && +m[1] > 0 ? +m[1] : i + 1] = cv.planName(p);
    });
    if (!st.plans.length) return '<p class="note">' + esc(t('statsNone', 'Nothing counted in these days yet.')) + '</p>';
    var nums = Object.keys(names)
      .concat(Object.keys(by))
      .map(Number)
      .filter(function (n, i, a) {
        return n > 0 && a.indexOf(n) === i;
      })
      .sort(function (a, b) {
        return a - b;
      });
    var rate = function (c, v) {
      return v ? Math.round((c / v) * 1000) / 10 + '%' : '\u2013';
    };
    return (
      '<table class="ptsStatsTbl"><thead><tr><th>' + esc(t('plan', 'Plan')) + '</th><th>' + esc(t('statsViews', 'Views')) + '</th><th>' + esc(t('statsClicks', 'Clicks')) + '</th><th>' + esc(t('statsRate', 'Click rate')) + '</th></tr></thead><tbody>' +
      nums
        .map(function (n) {
          var r = by[n] || [n, 0, 0];
          return '<tr><td>' + esc(names[n] || t('plan', 'Plan') + ' ' + n) + '</td><td>' + r[1] + '</td><td>' + r[2] + '</td><td>' + rate(r[2], r[1]) + '</td></tr>';
        })
        .join('') +
      '</tbody></table>' +
      (st.since ? '<p class="note">' + esc(t('statsSince', 'Counted since %s.').replace('%s', st.since)) + '</p>' : '')
    );
  };
  // ---------------------------------------------------------------- usage slider (B9, PRO)
  // Params usage_on / usage_label / usage_min / usage_max / usage_step / usage_value; on a plan data-usage-base and
  // data-usage-per: with PRO the site shows a slider above the plans, and the amount of the Price object of every
  // plan that has them is base + per × the value. Without PRO, or without a Price object, the prices stay as typed.
  Inspector.prototype.usageSec = function () {
    var t = this.t.bind(this);
    var on = this.p('usage_on', '0') === '1';
    var body = this.P('usage_on', t('usageOn', 'Usage slider'), 'switch', { def: '0', pro: true, words: 'usage slider seats users volume calculator price', note: t('usageNote', 'Visitors choose how many (users, seats, GB); the price of every plan follows. Set the price per unit in each plan. Shown on the site.') });
    if (on)
      body +=
        this.P('usage_label', t('usageLabel', 'Label'), 'text', { def: '', pro: true, words: 'usage label', placeholder: t('usageLabelPh', 'Users') }) +
        this.P('usage_min', t('usageMin', 'From'), 'num', { def: '1', unit: '', min: 0, max: 100000, pro: true, words: 'usage min' }) +
        this.P('usage_max', t('usageMax', 'To'), 'num', { def: '100', unit: '', min: 1, max: 100000, pro: true, words: 'usage max' }) +
        this.P('usage_step', t('usageStep', 'Step'), 'num', { def: '1', unit: '', min: 1, max: 10000, pro: true, words: 'usage step' }) +
        this.P('usage_value', t('usageValue', 'At first'), 'num', { def: '10', unit: '', min: 0, max: 100000, pro: true, words: 'usage start value' });
    return this.S(t('usage', 'Usage pricing'), body, 'main');
  };
  Inspector.prototype.usagePlanSec = function (col) {
    var t = this.t.bind(this),
      cv = this.canvas,
      pro = !!this.o.data.isPro;
    if (this.p('usage_on', '0') !== '1') return '';
    var num = function (attr, label) {
      return t &&
        '<input type="number" step="any" min="0" value="' + esc(col.get(attr) || '') + '" data-change="1" data-h="' + this.h(function (x) {
          if (!pro) return;
          var v = x.value.trim();
          if (v !== '' && !/^\d+(\.\d+)?$/.test(v)) return x.classList.add('bad');
          x.classList.remove('bad');
          cv.change({ attrs: [{ comp: col, name: attr, value: v === '' ? null : v }] }, label, attr + col.cid);
        }) + '"' + (pro ? '' : ' disabled') + '>';
    }.bind(this);
    var hasPrice = !!col.find(function (x) {
      return x.hasClass && x.hasClass('ptsPriceAmount');
    });
    return this.S(
      t('usagePlan', 'Price by usage'),
      this.F(t('usageBase', 'Base price'), num('data-usage-base', t('usageBase', 'Base price')), { pro: true, words: 'usage base price' }) +
        this.F(t('usagePer', 'Per unit'), num('data-usage-per', t('usagePer', 'Per unit')), { pro: true, words: 'usage per unit price', note: hasPrice ? t('usagePlanNote', 'Price = base + per unit × the value of the slider.') : t('usageNoPrice', 'Needs a Price object in this plan (Objects → Price).') }),
      'content',
    );
  };
  // ---------------------------------------------------------------- conditional display (B5, PRO)
  // data-show-if="logged-in|logged-out" and data-show-param="name" or "name=value" on the plan; the server leaves a
  // plan that does not match out of the page (with PRO only; without PRO every plan is shown). The editor shows it.
  Inspector.prototype.showIfSec = function (col) {
    var t = this.t.bind(this),
      cv = this.canvas,
      pro = !!this.o.data.isPro;
    var who = col.get('data-show-if') || '';
    who = who === 'logged-in' || who === 'logged-out' ? who : 'all';
    var set = function (name, value, label, mk) {
      if (!pro) return;
      cv.change({ attrs: [{ comp: col, name: name, value: value }] }, label, mk ? mk + col.cid : null);
    };
    var body =
      this.F(
        t('showTo', 'Show to'),
        this.cSeg(who, [['all', esc(t('showAll', 'Everyone'))], ['logged-in', esc(t('showIn', 'Logged in'))], ['logged-out', esc(t('showOut', 'Not logged in'))]], function (b) {
          var v = b.getAttribute('data-v');
          set('data-show-if', v === 'all' ? null : v, t('showTo', 'Show to'));
        }),
        { pro: true, words: 'conditional display show logged in visitors members guests', note: pro ? '' : t('showPro', 'Works with PRO. Without PRO the plan is always shown.') },
      ) +
      this.F(
        t('showParam', 'Only with URL parameter'),
        this.cTxtC(col.get('data-show-param') || '', function (x) {
          var v = x.value.trim();
          if (v !== '' && !/^[A-Za-z0-9_\-\[\]]{1,40}(=[^&#\s"'<>]{0,80})?$/.test(v)) return x.classList.add('bad');
          x.classList.remove('bad');
          set('data-show-param', v || null, t('showParam', 'Only with URL parameter'));
        }, 'utm_campaign=black-friday', !pro),
        { pro: true, words: 'conditional url parameter query utm campaign', note: t('showParamNote', 'For example a plan only for a campaign link. With a page cache plugin, addresses with this parameter must be cached apart (see its settings).') },
      );
    return this.S(t('showIf', 'Who sees it'), body, 'content');
  };
  Inspector.prototype.planBody = function (col) {
    var self = this,
      t = this.t.bind(this);
    var on = col.get('data-enb-color') === '1';
    var color = col.get('data-color') || '';
    var fill =
      this.F(
        t('fillOn', 'Fill colour'),
        this.cSwitch(on, function (x) {
          self.setFill(col, x.checked, color || '#3399ff', t('fillOn', 'Fill colour'));
        }),
        { words: 'data-color data-enb-color fill colour color' },
      ) +
      (on
        ? this.F(
            t('colour', 'Colour'),
            this.cClr(color, function (x) {
              var v = x.value.trim();
              if (/^#[0-9a-f]{3}([0-9a-f]{3})?$/i.test(v) || /^rgba?\([\d\s.,%]+\)$/i.test(v)) self.setFill(col, true, v, t('colour', 'Colour'));
            }),
            { words: 'data-color fill' },
          )
        : '');
    var cv = this.canvas,
      plans = cv.model.plans(),
      at = plans.indexOf(col);
    var actions =
      '<div class="acts">' +
      this.btn('<i class="fa fa-clone"></i> ' + esc(t('duplicate', 'Duplicate')), function () {
        cv.addPlan(col, t('duplicatePlan', 'Duplicate plan'));
      }) +
      this.btn('<i class="fa fa-arrow-left"></i>', function () {
        cv.movePlan(col, -1, t('movePlan', 'Move plan'));
      }, at <= 0 ? 'off' : '', t('moveLeft', 'Move left')) +
      this.btn('<i class="fa fa-arrow-right"></i>', function () {
        cv.movePlan(col, 1, t('movePlan', 'Move plan'));
      }, at >= plans.length - 1 ? 'off' : '', t('moveRight', 'Move right')) +
      (plans.length > 1
        ? this.btn('<i class="fa fa-trash-o"></i> ' + esc(t('delete', 'Delete')), function () {
            cv.deletePlan(col, t('deletePlan', 'Delete plan'));
          }, 'danger')
        : '') +
      '</div>';
    return {
      head: '<div class="hi"><i class="fa fa-columns"></i></div><div class="ht"><b>' + esc(this.canvas.planName(col)) + '</b><span>' + esc(t('plan', 'Plan')) + ' ' + (at + 1) + ' / ' + plans.length + '</span></div>',
      tabs: [['content', t('content', 'Content')], ['style', t('style', 'Style')]],
      body: this.S(t('plan', 'Plan'), this.F(t('actions', 'Actions'), actions, { full: true, words: 'add duplicate delete move plan column' }), 'content') + this.featuredSec(col) + this.badgeSec(col) + this.scheduleSec(col) + this.showIfSec(col) + this.usagePlanSec(col) + this.hideOnSec([col]) + this.S(t('fill', 'Fill'), fill, 'style'),
    };
  };
  /** A row (a cell of the rows part): rows are added, moved and removed in every column at once */
  Inspector.prototype.rowBody = function (cell) {
    var self = this,
      t = this.t.bind(this),
      cv = this.canvas;
    var col = cell.closest(function (c) {
      return c.type === 'column';
    });
    var cells = col ? cv.rowsOf(col) : [];
    var ci = cells.indexOf(cell);
    if (ci < 0) return null;
    // the row this cell starts on and the rows of the table (merged cells cover several)
    var i = cv.rowStart(cell),
      total = cv.rowCount(),
      spans = cv.hasSpans(),
      span = cv.spanOf(cell);
    var actions =
      '<div class="acts">' +
      this.btn('<i class="fa fa-plus"></i> ' + esc(t('above', 'Above')), function (b) {
        self.addChoice(b, function (empty) {
          cv.addRow(i, false, t('addRow', 'Add row'), empty);
        });
      }) +
      this.btn('<i class="fa fa-plus"></i> ' + esc(t('below', 'Below')), function (b) {
        self.addChoice(b, function (empty) {
          cv.addRow(i, true, t('addRow', 'Add row'), empty);
        });
      }) +
      // the cell stays selected after the move (its panel stays open)
      this.btn('<i class="fa fa-arrow-up"></i>', function () {
        cv.moveRowOf(cell, -1, t('moveRow', 'Move row'));
      }, i <= 0 || spans ? 'off' : '', t('moveUp', 'Move up')) +
      this.btn('<i class="fa fa-arrow-down"></i>', function () {
        cv.moveRowOf(cell, 1, t('moveRow', 'Move row'));
      }, i >= total - 1 || spans ? 'off' : '', t('moveDown', 'Move down')) +
      (total > 1
        ? this.btn('<i class="fa fa-trash-o"></i> ' + esc(t('delete', 'Delete')), function () {
            cv.deleteRow(i, t('deleteRow', 'Delete row'));
          }, 'danger')
        : '') +
      '</div>';
    // This cell: alignment (ptsCellAlign*, as the old editor's cell buttons) and its tooltip (title)
    var align = '';
    cell.classes().forEach(function (c) {
      var m = /^ptsCellAlign(Left|Center|Right)$/.exec(c);
      if (m) align = m[1].toLowerCase();
    });
    var layout =
      this.F(
        t('cellAlign', 'Align this cell'),
        this.cSeg(
          align,
          [
            ['left', '<i class="fa fa-align-left"></i>', t('left', 'Left')],
            ['center', '<i class="fa fa-align-center"></i>', t('centre', 'Centre')],
            ['right', '<i class="fa fa-align-right"></i>', t('right', 'Right')],
          ],
          function (b) {
            var v = b.getAttribute('data-v');
            cv.objectChange(cell, t('cellAlign', 'Align this cell'), function (c) {
              c.classes()
                .filter(function (x) {
                  return /^ptsCellAlign/.test(x);
                })
                .forEach(function (x) {
                  c.removeClass(x);
                });
              c.addClass('ptsCellAlign' + v.charAt(0).toUpperCase() + v.substr(1));
            });
          },
        ),
        { words: 'ptsCellAlign cell align' },
      ) +
      this.F(
        t('tooltip', 'Tooltip'),
        this.cTxtF(cell.get('title') || '', function (x) {
          cv.setAttr(cell, 'title', x.value, t('tooltip', 'Tooltip'), 'tip' + cell.cid);
        }),
        { words: 'tooltip title' },
      ) +
      // B2 (PRO): this row heads a group of the rows below it (data-group="1" on its cells in every plan); visitors
      // open and close the group with the PRO front end
      this.F(
        t('groupHead', 'Group heading'),
        this.cSwitch(cell.get('data-group') === '1', function (x) {
          var on = x.checked;
          cv.change(
            {
              attrs: cv.cellsOfRow(i).map(function (c) {
                return { comp: c, name: 'data-group', value: on ? '1' : null };
              }),
            },
            t('groupHead', 'Group heading'),
          );
        }),
        { pro: true, words: 'group heading collapse expand section accordion', note: this.o.data.isPro ? t('groupNotePro', 'Visitors open and close the rows below it, down to the next heading.') : t('groupNote', 'Visitors open and close the rows below it, down to the next heading (PRO).') },
      ) +
      // A4: merge with the cell above or below in this plan (the old editor's format, plus data-span), split again
      this.F(
        t('mergeCell', 'Merge this cell'),
        '<div class="acts">' +
          this.btn('<i class="fa fa-level-up"></i> ' + esc(t('mergeUp', 'With the cell above')), function () {
            cv.mergeCell(cell, false, t('mergeCell', 'Merge cells'));
          }, ci === 0 ? 'off' : '') +
          this.btn('<i class="fa fa-level-down"></i> ' + esc(t('mergeDown', 'With the cell below')), function () {
            cv.mergeCell(cell, true, t('mergeCell', 'Merge cells'));
          }, ci >= cells.length - 1 ? 'off' : '') +
          (span > 1
            ? this.btn('<i class="fa fa-columns"></i> ' + esc(t('splitCell', 'Split')), function () {
                cv.splitCell(cell, t('splitCell', 'Split cell'));
              })
            : '') +
          '</div>',
        { full: true, words: 'merge combine join span split cell rows', note: span > 1 ? t('mergedNote', 'This cell covers %d rows of its plan. Rows of a table with merged cells are not moved; split them first.').replace('%d', span) : '' },
      );
    return {
      head: '<div class="hi"><i class="fa fa-bars"></i></div><div class="ht"><b>' + esc(t('row', 'Row')) + ' ' + (i + 1) + (span > 1 ? '\u2013' + (i + span) : '') + ' / ' + total + '</b><span>' + esc(t('allColumns', 'In every plan')) + '</span></div>',
      tabs: [['content', t('content', 'Content')]],
      body:
        this.S(
          t('row', 'Row'),
          this.F(t('actions', 'Actions'), actions, { full: true, words: 'add move delete row' }) +
            // the content of every cell of the row at the top (as before), middle or bottom of the row's height
            this.F(
              t('rowVAlign', 'Vertical align'),
              this.cSeg(
                cell.get('data-va') === 'middle' || cell.get('data-va') === 'bottom' ? cell.get('data-va') : 'top',
                [
                  ['top', esc(t('vaTop', 'Top'))],
                  ['middle', esc(t('vaMiddle', 'Middle'))],
                  ['bottom', esc(t('vaBottom', 'Bottom'))],
                ],
                function (b) {
                  var v = b.getAttribute('data-v');
                  cv.change(
                    {
                      attrs: cv.cellsOfRow(i).map(function (c) {
                        return { comp: c, name: 'data-va', value: v === 'top' ? null : v };
                      }),
                    },
                    t('rowVAlign', 'Vertical align'),
                  );
                  self.render();
                },
              ),
              { words: 'vertical align middle center bottom top row valign', note: t('rowVAlignNote', 'Where the content of the row sits when another plan makes the row taller.') },
            ),
          'content',
        ) +
        this.hideOnSec(
          cv.cellsOfRow(i),
        ) +
        this.S(t('thisCell', 'This cell'), layout, 'content'),
    };
  };

  // ---------------------------------------------------------------- objects: button
  var LINK_OK = /^(https?:\/\/|\/|#|mailto:|tel:)/i;
  Inspector.prototype.linkOf = function (obj) {
    return obj.tag === 'a'
      ? obj
      : obj.find(function (c) {
          return c.tag === 'a';
        });
  };
  /** Button colour as the old editor set it (ptsElement_btn._setColor): data-bgcolor, then inline css on its parts */
  Inspector.prototype.setButtonColour = function (obj, color, label) {
    var cv = this.canvas;
    var to = obj.get('data-bgcolor-to') || 'bg';
    var prop = to === 'border' ? 'border-color' : to === 'txt' ? 'color' : 'background-color';
    var targets = cv.compsBySelector(obj, obj.get('data-bgcolor-elements'));
    var extra = cv.compsBySelector(obj, '.ptsAddBgEl');
    cv.objectChange(
      obj,
      label,
      function (o) {
        o.set('data-bgcolor', color);
        targets.forEach(function (c) {
          var st = styleWith(c.get('style'), prop, color);
          if (st === null) c.remove('style');
          else c.set('style', st);
        });
        extra.forEach(function (c) {
          var st = styleWith(c.get('style'), 'background-color', color);
          if (st === null) c.remove('style');
          else c.set('style', st);
        });
      },
      'colour',
    );
  };
  // ---------------------------------------------------------------- button: Template style / Custom style (user 12-25)
  // Custom: the button gets data-bs-id (a number of its own in the table) and data-bs, its colours: text and background,
  // at rest and on hover ("on:d,a;br:d;c:#fff;b:#123;hc:;hb:#000"); the rules go into the table css, block
  // "pts buttons", with !important over the template's rules and the inline colours of the old editor. "on" names the
  // parts that show the background of the button (d: the button box, a: its link, g: .ptsAddBgEl parts), "br" the
  // parts with a border (it takes the background colour), both measured on the canvas when Custom is chosen.
  // Template style: no data-bs, the button is as the template draws it (with the Colour of the old editor).
  var BS_COLOURS = ['c', 'b', 'hc', 'hb'],
    BS_PARTS = ['d', 'a', 'g'];
  function bsOk(v) {
    return /^#[0-9a-f]{3}([0-9a-f]{3})?([0-9a-f]{2})?$/i.test(v) || /^rgba?\([\d\s.,%]+\)$/i.test(v);
  }
  function bsParse(s) {
    var o = { on: [], br: [], c: '', b: '', hc: '', hb: '' };
    String(s || '')
      .split(';')
      .forEach(function (part) {
        var i = part.indexOf(':');
        if (i < 0) return;
        var k = part.slice(0, i).trim(),
          v = part.slice(i + 1).trim();
        if (k === 'on' || k === 'br') {
          o[k] = v.split(',').filter(function (x) {
            return BS_PARTS.indexOf(x) >= 0;
          });
        } else if (BS_COLOURS.indexOf(k) >= 0 && bsOk(v)) {
          o[k] = v;
        }
      });
    if (!o.on.length) o.on = ['a'];
    return o;
  }
  function bsString(o) {
    var out = ['on:' + (o.on && o.on.length ? o.on : ['a']).join(',')];
    if (o.br && o.br.length) out.push('br:' + o.br.join(','));
    BS_COLOURS.forEach(function (k) {
      if (o[k] && bsOk(o[k])) out.push(k + ':' + o[k]);
    });
    return out.join(';');
  }
  Inspector.bsParse = bsParse;
  /** The parts of a button that show its background / its border now (on the canvas) */
  Inspector.prototype.buttonParts = function (obj) {
    var el = this.canvas.elOf.get(obj.cid),
      on = [],
      br = [];
    var win = el && el.ownerDocument && el.ownerDocument.defaultView;
    if (win) {
      var check = function (key, node) {
        if (!node) return;
        var cs = win.getComputedStyle(node);
        var bg = rgbOf(cs.backgroundColor);
        if (bg && bg[3] >= 0.5 && on.indexOf(key) < 0) on.push(key);
        var bc = rgbOf(cs.borderTopColor);
        if ((parseFloat(cs.borderTopWidth) || 0) > 0 && cs.borderTopStyle !== 'none' && bc && bc[3] >= 0.5 && br.indexOf(key) < 0) br.push(key);
      };
      check('d', el);
      check('a', el.querySelector('a'));
      Array.prototype.forEach.call(el.querySelectorAll('.ptsAddBgEl'), function (n) {
        check('g', n);
      });
    }
    return { on: on.length ? on : ['a'], br: br };
  };
  /** The "pts buttons" block of the table css from every button with Custom style (one may be given new values) */
  Inspector.prototype.buttonCss = function (over) {
    var v = '#{{table.view_id}}',
      out = [],
      seen = {};
    var part = function (sel, k, hover) {
      var h = hover ? ':hover' : '';
      return k === 'd' ? sel + h : k === 'a' ? sel + h + ' a' : sel + h + ' .ptsAddBgEl';
    };
    this.canvas.model.root.walk(function (c) {
      if (c.type !== 'element') return;
      var id = c.get('data-bs-id'),
        bs = c.get('data-bs');
      if (over && c === over.comp) {
        id = over.id;
        bs = over.bs;
      }
      if (!id || !bs || seen[id]) return;
      seen[id] = 1;
      var o = bsParse(bs),
        sel = v + ' [data-bs-id="' + id + '"]';
      [
        ['c', 'b', false],
        ['hc', 'hb', true],
      ].forEach(function (st) {
        var h = st[2] ? ':hover' : '';
        if (o[st[0]]) out.push(sel + h + ', ' + sel + h + ' a, ' + sel + h + ' a * { color: ' + o[st[0]] + ' !important; }');
        if (o[st[1]]) {
          out.push(
            o.on
              .map(function (k) {
                return part(sel, k, st[2]);
              })
              .join(', ') +
              ' { background-color: ' +
              o[st[1]] +
              ' !important; background-image: none !important; }',
          );
          if (o.br.length)
            out.push(
              o.br
                .map(function (k) {
                  return part(sel, k, st[2]);
                })
                .join(', ') +
                ' { border-color: ' +
                o[st[1]] +
                ' !important; }',
            );
        }
      });
    });
    return out.length ? out.join('\n') : null;
  };
  /** Write the style of a button (o = null: Template style): its attributes and the css block, one step of the history */
  Inspector.prototype.setButtonStyle = function (obj, o, label, merge) {
    var cv = this.canvas,
      bs = o ? bsString(o) : '',
      id = obj.get('data-bs-id');
    if (bs) {
      // a copy of a button (plan or object duplicated) has the same number: the one changed gets a number of its own
      var used = false,
        max = 0;
      cv.model.root.walk(function (c) {
        var n = parseInt(c.get('data-bs-id'), 10);
        if (n > max) max = n;
        if (c !== obj && id && c.get('data-bs-id') === id) used = true;
      });
      if (!id || used) id = String(max + 1);
    }
    var attrs = [
      { comp: obj, name: 'data-bs', value: bs || null },
      { comp: obj, name: 'data-bs-id', value: bs ? id : null },
    ];
    return cv.change({ attrs: attrs, css: cv.cssWithTagged('pts buttons', this.buttonCss({ comp: obj, bs: bs, id: bs ? id : null })) }, label, merge);
  };
  // ---------------------------------------------------------------- text contrast of a button (stage 6 item 14)
  // Measured on the canvas: the colour of the link text against the first background behind it that is not
  // transparent (white if none). Gradients and pictures are not seen: the figure is a guide.
  function rgbOf(v) {
    var m = /rgba?\(\s*([\d.]+)[\s,]+([\d.]+)[\s,]+([\d.]+)(?:[\s,/]+([\d.]+%?))?\s*\)/i.exec(v || '');
    if (!m) return null;
    var a = m[4] === undefined ? 1 : /%$/.test(m[4]) ? parseFloat(m[4]) / 100 : parseFloat(m[4]);
    return [+m[1], +m[2], +m[3], a];
  }
  function lum(c) {
    var f = function (x) {
      x /= 255;
      return x <= 0.03928 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4);
    };
    return 0.2126 * f(c[0]) + 0.7152 * f(c[1]) + 0.0722 * f(c[2]);
  }
  Inspector.prototype.contrastOf = function (obj) {
    var el = this.canvas.elOf.get(obj.cid);
    if (!el || !el.ownerDocument || !el.ownerDocument.defaultView) return null;
    var win = el.ownerDocument.defaultView,
      a = el.querySelector('a') || el;
    var fg = rgbOf(win.getComputedStyle(a).color);
    if (!fg) return null;
    var bg = null;
    for (var e = a; e && e.nodeType === 1; e = e.parentElement) {
      var c = rgbOf(win.getComputedStyle(e).backgroundColor);
      if (c && c[3] >= 0.5) {
        bg = c;
        break;
      }
    }
    bg = bg || [255, 255, 255, 1];
    var l1 = lum(fg),
      l2 = lum(bg);
    return Math.round(((Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05)) * 10) / 10;
  };
  Inspector.prototype.contrastHtml = function (obj) {
    var t = this.t.bind(this);
    var r = this.contrastOf(obj);
    if (r === null) return '';
    var lvl = r >= 4.5 ? ['ok', t('contrastAA', 'AA')] : r >= 3 ? ['mid', t('contrastLarge', 'AA for large text')] : ['low', t('contrastLow', 'Low')];
    return '<span class="ptsContrast ptsContrast-' + lvl[0] + '">' + esc(r.toFixed(1)) + ' : 1 · ' + esc(lvl[1]) + '</span>';
  };
  Inspector.prototype.refreshContrast = function (obj) {
    var self = this;
    setTimeout(function () {
      var box = document.querySelector('#ptsIbody .ptsContrastBox');
      if (box) box.innerHTML = self.contrastHtml(obj);
    }, 80);
  };
  // ---------------------------------------------------------------- payment button (stage 6 item 15, TZ §5.1)
  // A button whose link pays: data-pay on the button says how; everything else is in the link itself, so every switch
  // option has its own product or link (the link is per option already) and old front ends just follow a link.
  // woo: WooCommerce's own add-to-cart link: <cart|checkout|this page>?add-to-cart=<product or variation>, a coupon in
  //      pts_coupon (applied on the server after the product is added); data-pay-fallback: the link when WooCommerce
  //      is off (none: the button is hidden). PRO: the public payment link of the system (no keys, no scripts).
  // Paddle: a hosted checkout of Paddle Billing (pay.paddle.io / sandbox-pay.paddle.io, hsc_…) or a Classic checkout
  // link (buy.paddle.com / pay.paddle.com). Lemon Squeezy is gone (2026-12-25: the service closes, it never shipped):
  // a button that still has data-pay="lemon" is shown as a plain link.
  var PAY_TYPES = ['', 'woo', 'paypal', 'stripe', 'paddle', 'gumroad', 'mollie'];
  var PAY_HOSTS = {
    paypal: /^(www\.)?(paypal\.com|paypal\.me)$/i,
    stripe: /^(buy|checkout)\.stripe\.com$/i,
    paddle: /(^|\.)paddle\.(io|com)$/i,
    gumroad: /^((\w[\w-]*\.)?gumroad\.com|gum\.co)$/i,
    mollie: /(^|\.)mollie\.com$/i,
  };
  function payHostOk(type, url) {
    var m = /^https:\/\/([^\/?#:]+)/i.exec(url || '');
    return !!(m && PAY_HOSTS[type] && PAY_HOSTS[type].test(m[1]));
  }
  Inspector.prototype.wooLink = function (v) {
    var w = (this.o.data && this.o.data.woo) || {};
    var baseUrl = v.after === 'checkout' ? w.checkout || '' : v.after === 'stay' ? '' : w.cart || '';
    var q = 'add-to-cart=' + parseInt(v.product, 10) + (v.coupon ? '&pts_coupon=' + encodeURIComponent(v.coupon) : '');
    return baseUrl + (baseUrl.indexOf('?') >= 0 ? '&' : '?') + q;
  };
  Inspector.prototype.wooOf = function (href) {
    var w = (this.o.data && this.o.data.woo) || {};
    href = href || '';
    var id = /[?&]add-to-cart=(\d+)/.exec(href),
      cp = /[?&]pts_coupon=([^&#]*)/.exec(href);
    var after = /^\?/.test(href) ? 'stay' : w.checkout && href.indexOf(w.checkout) === 0 ? 'checkout' : 'cart';
    var coupon = '';
    try {
      coupon = cp ? decodeURIComponent(cp[1].replace(/\+/g, ' ')) : '';
    } catch (e) {
      coupon = cp ? cp[1] : '';
    }
    return { product: id ? id[1] : '', after: after, coupon: coupon };
  };
  Inspector.prototype.storeGet = function (q) {
    var w = (this.o.data && this.o.data.woo) || {};
    if (!w.store) return Promise.reject(new Error('no store'));
    return fetch(w.store + q, { credentials: 'same-origin' }).then(function (r) {
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return r.json();
    });
  };
  Inspector.prototype.paySec = function (obj, a) {
    var self = this,
      t = this.t.bind(this),
      cv = this.canvas,
      pro = !!this.o.data.isPro,
      w = (this.o.data && this.o.data.woo) || {};
    var type = PAY_TYPES.indexOf(obj.get('data-pay') || '') > 0 ? obj.get('data-pay') : '';
    var href = a ? a.get('href') || '' : '';
    var NAMES = { '': t('payNone', 'Link'), woo: t('payWoo', 'WooCommerce product'), paypal: 'PayPal', stripe: 'Stripe (Link)', paddle: 'Paddle', gumroad: 'Gumroad', mollie: 'Mollie' };
    var setHref = function (v, label, mk) {
      if (!a) return;
      cv.objectChange(obj, label, function () {
        self.linkOf(obj).set('href', v);
      }, mk);
    };
    var opts = PAY_TYPES.map(function (x) {
      var off = x !== '' && x !== 'woo' && !pro;
      return '<option value="' + x + '"' + (x === type ? ' selected' : '') + (off ? ' disabled' : '') + '>' + esc(NAMES[x] + (off ? ' (PRO)' : '')) + '</option>';
    }).join('');
    var body = this.F(
      t('payType', 'Payment'),
      '<select data-h="' + this.h(function (sel) {
        var v = sel.value;
        cv.objectChange(obj, t('payType', 'Payment'), function (o) {
          if (v) o.set('data-pay', v);
          else o.remove('data-pay');
          if (v !== 'woo' && o.has('data-pay-fallback')) o.remove('data-pay-fallback');
          var l = self.linkOf(o);
          if (l && v === 'woo' && l.get('target') === '_blank') l.remove('target');
        });
        self.render();
      }) + '">' + opts + '</select>',
      { words: 'payment pay woocommerce cart checkout paypal stripe paddle gumroad mollie buy', note: type === '' && !pro ? t('payProNote', 'PayPal, Stripe (Link), Paddle, Gumroad and Mollie links work with PRO.') : '' },
    );
    if (type === 'woo') {
      var v = this.wooOf(href);
      if (!w.active) body += '<p class="note warn">' + esc(t('payWooOff', 'WooCommerce is needed. Without it the button opens the fallback link, or is hidden on the site.')) + '</p>';
      body +=
        this.F(
          t('payProduct', 'Product'),
          '<div class="ptsPayBox"><div class="ptsPayCur" data-pid="' + esc(v.product) + '">' + (v.product ? '#' + esc(v.product) : esc(t('payNoProduct', 'None yet'))) + '</div>' +
            (w.active
              ? '<input type="search" class="ptsPayQ" placeholder="' + esc(t('payFind', 'Find a product')) + '" data-h="' + this.h(function (inp) {
                  clearTimeout(self._payT);
                  var q = inp.value.trim(),
                    list = inp.parentNode.querySelector('.ptsPayList');
                  if (q.length < 2) {
                    list.innerHTML = '';
                    return;
                  }
                  self._payT = setTimeout(function () {
                    self.storeGet('?per_page=10&search=' + encodeURIComponent(q)).then(function (items) {
                      var rows = [];
                      (items || []).forEach(function (pr) {
                        if (pr.type === 'variable') {
                          (pr.variations || []).forEach(function (va) {
                            var attrs = (va.attributes || []).map(function (x) {
                              return x.value;
                            });
                            // only variations with every option set: a link cannot choose the others
                            if (attrs.some(function (x) { return x === null || x === ''; })) return;
                            rows.push([va.id, pr.name + ' — ' + attrs.join(', ')]);
                          });
                        } else if (pr.type === 'simple' || pr.type === 'subscription') rows.push([pr.id, pr.name]);
                      });
                      list.innerHTML = rows.length
                        ? rows.map(function (r) {
                            return '<button type="button" class="ptsPayPick" data-pid="' + r[0] + '">' + esc(r[1]) + ' <small>#' + r[0] + '</small></button>';
                          }).join('')
                        : '<p class="note">' + esc(t('payNone2', 'Nothing found')) + '</p>';
                    }, function () {
                      list.innerHTML = '<p class="note">' + esc(t('payStoreErr', 'The shop cannot be searched now.')) + '</p>';
                    });
                  }, 250);
                }) + '"><div class="ptsPayList" data-hc="' + this.h(function (box, e) {
                  var b = e.target.closest('.ptsPayPick');
                  if (!b) return;
                  var n = self.wooOf(self.linkOf(obj) ? self.linkOf(obj).get('href') : '');
                  n.product = b.getAttribute('data-pid');
                  setHref(self.wooLink(n), t('payProduct', 'Product'));
                  self.render();
                }) + '"></div>'
              : '') +
            '</div>',
          { full: true, words: 'product woocommerce add to cart variation' },
        ) +
        this.F(
          t('payAfter', 'After adding'),
          this.cSeg(v.after, [['cart', esc(t('payCart', 'Cart'))], ['checkout', esc(t('payCheckout', 'Checkout'))], ['stay', esc(t('payStay', 'Stay'))]], function (b) {
            var n = self.wooOf(self.linkOf(obj).get('href'));
            n.after = b.getAttribute('data-v');
            if (n.product) setHref(self.wooLink(n), t('payAfter', 'After adding'));
            self.render();
          }),
          { words: 'after adding cart checkout stay redirect', note: v.after === 'stay' ? t('payStayNote', 'WooCommerce shows "added to your cart" on the same page.') : '' },
        ) +
        this.F(
          t('payCoupon', 'Coupon'),
          this.cTxtC(v.coupon, function (x) {
            var c = x.value.trim().replace(/[^\w.\-%@ ]/g, '').slice(0, 50);
            var n = self.wooOf(self.linkOf(obj).get('href'));
            n.coupon = c;
            if (n.product) setHref(self.wooLink(n), t('payCoupon', 'Coupon'));
          }, t('payCouponPh', 'Optional')),
          { words: 'coupon discount code', note: t('payCouponNote', 'Applied after the product is added, if WooCommerce accepts it.') },
        ) +
        this.F(
          t('payFallback', 'Fallback link'),
          this.cTxtC(obj.get('data-pay-fallback') || '', function (x) {
            var u = x.value.trim();
            if (u !== '' && !LINK_OK.test(u)) return x.classList.add('bad');
            x.classList.remove('bad');
            cv.objectChange(obj, t('payFallback', 'Fallback link'), function (o) {
              if (u) o.set('data-pay-fallback', u);
              else o.remove('data-pay-fallback');
            });
          }, 'https://'),
          { words: 'fallback link woocommerce off', note: t('payFallbackNote', 'Opened when WooCommerce is off. Empty: the button is hidden then.') },
        );
      if (v.product && w.active) {
        // the name of the chosen product (the link holds only its number)
        setTimeout(function () {
          self.storeGet('/' + parseInt(v.product, 10)).then(function (pr) {
            var cur = document.querySelector('#ptsIbody .ptsPayCur[data-pid="' + v.product + '"]');
            if (cur && pr && pr.name) cur.textContent = pr.name + (pr.variation ? ' — ' + pr.variation : '') + ' (#' + v.product + ')';
          }, function () {});
        }, 0);
      }
    } else if (type) {
      body += this.F(
        t('payLink', 'Payment link'),
        this.cTxtC(/^https:/i.test(href) ? href : '', function (x) {
          var u = x.value.trim();
          if (!payHostOk(type, u)) return x.classList.add('bad');
          x.classList.remove('bad');
          setHref(u, t('payLink', 'Payment link'));
        }, 'https://', !pro),
        { full: true, pro: true, words: 'payment link url ' + type, note: type === 'paddle' ? t('payPaddleNote', 'In Paddle: Checkout → Hosted checkouts, copy the link of the checkout (https://pay.paddle.io/hsc_…). Only this public link is stored: no keys.') : type === 'stripe' ? t('payStripeNote', 'A Stripe Payment Link (https://buy.stripe.com/…): buyers pay by card or in one click with Link. It also works for shops that moved from Lemon Squeezy. Only this public link is stored: no keys.') : t('payLinkNote', 'The payment link from your %s account. Only this public link is stored: no keys.').replace('%s', NAMES[type]) },
      );
    }
    return this.S(t('payType', 'Payment'), body, 'content');
  };
  Inspector.prototype.buttonBody = function (obj) {
    var self = this,
      t = this.t.bind(this),
      cv = this.canvas;
    var a = this.linkOf(obj);
    var href = a ? a.get('href') || '' : '';
    var blank = a ? a.get('target') === '_blank' : false;
    var nofollow = a ? /(^|\s)nofollow(\s|$)/.test(a.get('rel') || '') : false;
    var title = a ? a.get('title') || '' : '';
    var setA = function (label, mk, fn) {
      if (!a) return;
      cv.objectChange(obj, label, function () {
        fn(self.linkOf(obj));
      }, mk);
    };
    var payType = obj.get('data-pay') || '';
    var content =
      this.paySec(obj, a) +
      this.S(
        t('link', 'Link'),
        (payType ? '' : this.F(
          t('url', 'URL'),
          this.cTxtF(href, function (x) {
            var v = x.value.trim();
            if (v === '' || LINK_OK.test(v)) {
              x.classList.remove('bad');
              setA(t('link', 'Link'), 'href', function (l) {
                l.set('href', v === '' ? '#' : v);
              });
            } else x.classList.add('bad');
          }, 'https://'),
          { words: 'btn_item_link href url' },
        )) +
          this.F(
            t('newWindow', 'Open in a new window'),
            this.cSwitch(blank, function (x) {
              setA(t('newWindow', 'Open in a new window'), null, function (l) {
                if (x.checked) l.set('target', '_blank');
                else l.remove('target');
              });
            }),
            { words: 'btn_item_link_new_wnd target blank' },
          ) +
          this.F(
            'nofollow',
            this.cSwitch(nofollow, function (x) {
              setA('nofollow', null, function (l) {
                var rel = (l.get('rel') || '').split(/\s+/).filter(function (r) {
                  return r && r !== 'nofollow';
                });
                if (x.checked) rel.push('nofollow');
                if (rel.length) l.set('rel', rel.join(' '));
                else l.remove('rel');
              });
            }),
            { words: 'btn_item_link_rel_nofollow rel' },
          ) +
          this.F(
            t('linkTitle', 'Link title'),
            this.cTxtF(title, function (x) {
              var v = x.value;
              setA(t('linkTitle', 'Link title'), 'title', function (l) {
                if (v) l.set('title', v);
                else l.remove('title');
              });
            }),
            { words: 'btn_item_title title' },
          ),
        'content',
      ) +
      this.S(t('text', 'Text'), '<p class="note">' + esc(t('editOnCanvas', 'Double-click the button on the canvas to change its text.')) + '</p>', 'content');
    var bsNow = obj.get('data-bs') || '',
      bso = bsParse(bsNow);
    var styleLabel = t('btnStyle', 'Button style');
    var mode = this.F(
      styleLabel,
      this.cSeg(bsNow ? 'custom' : '', [['', esc(t('btnStyleTpl', 'Template style'))], ['custom', esc(t('btnStyleCustom', 'Custom style'))]], function (b) {
        var v = b.getAttribute('data-v');
        if (v === 'custom' && !obj.get('data-bs')) {
          // the colours the button has now are the start: nothing changes until a colour is picked
          var parts = self.buttonParts(obj);
          self.setButtonStyle(obj, { on: parts.on, br: parts.br }, styleLabel);
        } else if (v !== 'custom' && obj.get('data-bs')) {
          self.setButtonStyle(obj, null, styleLabel);
        }
        self.render();
      }),
      { key: 'data-bs', full: true, words: 'template custom style button colours colors text background hover', note: t('btnStyleNote', 'Custom style: your own colours for the text and the button, and for the hover.') },
    );
    var bsClr = function (k, label, words) {
      return self.F(
        label,
        self.cClr(bso[k], function (x) {
          var v = x.value.trim();
          if (v !== '' && !bsOk(v)) return;
          var o = bsParse(obj.get('data-bs'));
          o[k] = v;
          self.setButtonStyle(obj, o, label, true);
          self.refreshContrast(obj);
        }),
        { key: 'data-bs', words: 'button colour color text background ' + (words || '') },
      );
    };
    var contrast = this.F(t('contrast', 'Text contrast'), '<span class="ptsContrastBox">' + this.contrastHtml(obj) + '</span>', { words: 'contrast accessibility wcag aa readable', note: t('contrastNote', 'WCAG: 4.5 : 1 for text, 3 : 1 for large text. Pictures and gradients behind the text are not counted.') });
    var style = this.S(
      t('look', 'Look'),
      mode +
        (bsNow
          ? bsClr('c', t('btnTextColour', 'Text colour'), 'default') + bsClr('b', t('btnColour', 'Button colour'), 'default')
          : this.F(
              t('colour', 'Colour'),
              this.cClr(obj.get('data-bgcolor') || '', function (x) {
                var v = x.value.trim();
                if (/^#[0-9a-f]{3}([0-9a-f]{3})?$/i.test(v) || /^rgba?\([\d\s.,%]+\)$/i.test(v)) {
                  self.setButtonColour(obj, v, t('colour', 'Colour'));
                  self.refreshContrast(obj);
                }
              }),
              { words: 'data-bgcolor background button colour color' },
            )) +
        contrast,
      'style',
    );
    if (bsNow) style += this.S(t('btnHover', 'Hover'), bsClr('hc', t('btnTextColour', 'Text colour'), 'hover') + bsClr('hb', t('btnColour', 'Button colour'), 'hover'), 'style');
    return this.withAdvanced(obj, { tabs: [['content', t('content', 'Content')], ['style', t('style', 'Style')]], body: content + style });
  };
  /** A text field that reports every keystroke (merged into one step of the history) */
  Inspector.prototype.cTxtF = function (val, fn, placeholder) {
    return '<input type="text" value="' + esc(val) + '" placeholder="' + esc(placeholder || '') + '" data-h="' + this.h(fn) + '">';
  };
  /** A text field that reports when it is left (Enter / Tab / click elsewhere): settings that rebuild markup */
  Inspector.prototype.cTxtC = function (val, fn, placeholder, disabled) {
    return '<input type="text" data-change="1" value="' + esc(val) + '" placeholder="' + esc(placeholder || '') + '" data-h="' + this.h(fn) + '"' + (disabled ? ' disabled' : '') + '>';
  };
  /** A text area that reports every keystroke */
  Inspector.prototype.cArea = function (val, fn, placeholder) {
    return '<textarea rows="3" spellcheck="false" placeholder="' + esc(placeholder || '') + '" data-h="' + this.h(fn) + '">' + esc(val) + '</textarea>';
  };

  // ---------------------------------------------------------------- spacing of an object (Advanced; the countdown has it in Style)
  // The object gets data-sp-id (a number of its own in the table) and data-sp (the values); the rules go into the table
  // css, block "pts spacing": padding / margin per side, for every screen (d), tablets (t: 768–1023 px) and phones
  // (p: up to 767 px), with !important so the template's own rules for its objects give way. An object without data-sp
  // and a table without the block are as before. data-sp: "d:p8,12,8,12;p:m0,,10," (empty = not set).
  var SP_DEV = ['d', 't', 'p'],
    SP_SIDES = ['top', 'right', 'bottom', 'left'];
  function spParse(s) {
    var o = {};
    String(s || '')
      .split(';')
      .forEach(function (part) {
        var m = /^([dtp]):([pm])([\d,]*)$/.exec(part.trim());
        if (!m) return;
        var vals = m[3].split(',').map(function (x) {
          return x === '' ? '' : String(Math.max(0, Math.min(400, parseInt(x, 10) || 0)));
        });
        while (vals.length < 4) vals.push('');
        o[m[1] + m[2]] = vals.slice(0, 4);
      });
    return o;
  }
  function spString(o) {
    var out = [];
    SP_DEV.forEach(function (d) {
      ['p', 'm'].forEach(function (k) {
        var v = o[d + k];
        if (
          v &&
          v.some(function (x) {
            return x !== '';
          })
        )
          out.push(d + ':' + k + v.join(','));
      });
    });
    return out.join(';');
  }
  Inspector.spParse = spParse;
  /** The "pts spacing" block of the table css from every object with spacing (one object may be given new values) */
  Inspector.prototype.spacingCss = function (over) {
    var v = '#{{table.view_id}}',
      rules = { d: [], t: [], p: [] },
      seen = {};
    this.canvas.model.root.walk(function (c) {
      if (c.type !== 'element') return;
      var id = c.get('data-sp-id'),
        sp = c.get('data-sp');
      if (over && c === over.comp) {
        id = over.id;
        sp = over.sp;
      }
      if (!id || !sp || seen[id]) return;
      seen[id] = 1;
      var o = spParse(sp);
      SP_DEV.forEach(function (d) {
        var decl = [];
        ['p', 'm'].forEach(function (k) {
          (o[d + k] || []).forEach(function (x, i) {
            if (x !== '') decl.push((k === 'p' ? 'padding-' : 'margin-') + SP_SIDES[i] + ': ' + x + 'px !important;');
          });
        });
        if (decl.length) rules[d].push(v + ' [data-sp-id="' + id + '"] { ' + decl.join(' ') + ' }');
      });
    });
    var out = rules.d.slice();
    if (rules.t.length) out.push('@media (min-width: 768px) and (max-width: 1023px) { ' + rules.t.join(' ') + ' }');
    if (rules.p.length) out.push('@media (max-width: 767px) { ' + rules.p.join(' ') + ' }');
    return out.length ? out.join('\n') : null;
  };
  /** Write the spacing of an object: its attributes and the css block, one step of the history */
  Inspector.prototype.setSpacing = function (obj, o, label, merge) {
    var cv = this.canvas,
      sp = spString(o),
      id = obj.get('data-sp-id');
    if (sp) {
      // a copy of an object (plan or row duplicated) has the same number: the one changed gets a number of its own
      var used = false,
        max = 0;
      cv.model.root.walk(function (c) {
        var n = parseInt(c.get('data-sp-id'), 10);
        if (n > max) max = n;
        if (c !== obj && id && c.get('data-sp-id') === id) used = true;
      });
      if (!id || used) id = String(max + 1);
    }
    var attrs = [
      { comp: obj, name: 'data-sp', value: sp || null },
      { comp: obj, name: 'data-sp-id', value: sp ? id : null },
    ];
    return cv.change({ attrs: attrs, css: cv.cssWithTagged('pts spacing', this.spacingCss({ comp: obj, sp: sp, id: sp ? id : null })) }, label, merge);
  };
  /** A number of px that may be empty (= as the design has it), with a reset button */
  Inspector.prototype.cPx = function (val, fn, placeholder, max) {
    var id = this.h(fn),
      rid = this.h(function () {
        fn({ value: '' });
      });
    return (
      '<span class="pxf"><input type="number" min="0" max="' + (max || 400) + '" step="1" data-change="1" value="' + esc(val === undefined || val === null ? '' : val) + '" placeholder="' + esc(placeholder || '') + '" data-h="' + id + '">' +
      '<span class="unit">px</span><button type="button" class="pxr" data-hc="' + rid + '" title="' + esc(this.t('reset', 'Reset')) + '" aria-label="' + esc(this.t('reset', 'Reset')) + '"><i class="fa fa-undo"></i></button></span>'
    );
  };
  /** Spacing section: padding and margin, four sides or all at once, per screen */
  Inspector.prototype.spacingSec = function (obj, tab) {
    var self = this,
      t = this.t.bind(this),
      cv = this.canvas;
    var dev = this._spDev || (cv.device === 'phone' ? 'p' : cv.device === 'tablet' ? 't' : 'd');
    var o = spParse(obj.get('data-sp'));
    var link = this._spLink || {};
    var put = function (k, i, raw, merge) {
      var n = spParse(obj.get('data-sp'));
      var cur = (n[dev + k] || ['', '', '', '']).slice();
      var x = raw === '' || raw === null || raw === undefined ? '' : String(Math.max(0, Math.min(400, parseInt(raw, 10) || 0)));
      if (i === 'all') cur = [x, x, x, x];
      else cur[i] = x;
      n[dev + k] = cur;
      self.setSpacing(obj, n, t('spacing', 'Spacing'), merge ? 'sp' + dev + k + i : null);
      self.render();
    };
    var row = function (k, label) {
      var vals = o[dev + k] || ['', '', '', ''];
      var same = vals[0] === vals[1] && vals[1] === vals[2] && vals[2] === vals[3];
      var linked = link[k] !== undefined ? link[k] : same;
      var html = linked
        ? self.cPx(vals[0], function (x) {
            put(k, 'all', x.value);
          }, t('spAuto', 'Auto'))
        : '<span class="sps">' +
          SP_SIDES.map(function (side, i) {
            return '<span class="spside"><b>' + esc(t('sp_' + side, side.charAt(0).toUpperCase() + side.slice(1))) + '</b><input type="number" min="0" max="400" step="1" data-change="1" value="' + esc(vals[i]) + '" aria-label="' + esc(label + ': ' + t('sp_' + side, side)) + '" data-h="' + self.h(function (x) {
              put(k, i, x.value);
            }) + '"></span>';
          }).join('') +
          '</span>';
      var lk = self.h(function () {
        self._spLink = self._spLink || {};
        self._spLink[k] = !linked;
        self.render();
      });
      return self.F(
        label,
        '<div class="spbox' + (linked ? ' linked' : '') + '">' + html + '<button type="button" class="btn sm splink' + (linked ? ' on' : '') + '" data-hc="' + lk + '" title="' + esc(linked ? t('spSides', 'Set each side') : t('spAll', 'Same on all sides')) + '"><i class="fa fa-' + (linked ? 'link' : 'chain-broken') + '"></i></button></div>',
        { full: true, words: 'spacing padding margin space gap inner outer ' + k },
      );
    };
    var devSeg = this.cSeg(dev, [['d', '<i class="fa fa-desktop"></i>', t('spAllScreens', 'All screens')], ['t', '<i class="fa fa-tablet"></i>', t('dev_tablet', 'Tablet')], ['p', '<i class="fa fa-mobile"></i>', t('dev_phone', 'Phone')]], function (b) {
      self._spDev = b.getAttribute('data-v');
      self.render();
    });
    var any = !!obj.get('data-sp');
    var reset = any
      ? this.btn('<i class="fa fa-undo"></i> ' + esc(t('spResetAll', 'Reset spacing')), function () {
          self.setSpacing(obj, {}, t('spacing', 'Spacing'));
          self.render();
        })
      : '';
    return this.S(
      t('spacing', 'Spacing'),
      this.F(t('spScreen', 'Screen'), devSeg, { words: 'spacing device phone tablet desktop', note: dev === 'd' ? t('spNoteAll', 'Empty: as the design has it. Tablet and phone values change only that screen.') : t('spNoteDev', 'Empty: the value of all screens.') }) +
        row('p', t('spPadding', 'Inside (padding)')) +
        row('m', t('spMargin', 'Outside (margin)')) +
        (reset ? this.F('', reset, { full: true, words: 'spacing reset' }) : ''),
      tab || 'adv',
    );
  };

  // ---------------------------------------------------------------- "Header first, table on click": the look of the header
  // Params ajax_head_* (none set: the header of the site stays the old markup); the site's css is built by
  // views/tables.php ajaxHeadCss, the preview here by the same rules (ajaxHeadCss below).
  var AH_KEYS = ['title', 'text', 'bg', 'bg_hover', 'color', 'size', 'weight', 'text_color', 'text_size', 'border_color', 'border_width', 'radius', 'pad', 'align', 'icon', 'icon_pos', 'open'];
  function ahClr(x) {
    x = String(x || '').trim();
    return /^#[0-9a-f]{3,8}$/i.test(x) || /^rgba?\(\s*[\d.]+%?\s*,\s*[\d.]+%?\s*,\s*[\d.]+%?\s*(,\s*[\d.]+\s*)?\)$/i.test(x) ? x : '';
  }
  function ahPx(x, max) {
    x = String(x === undefined || x === null ? '' : x).trim();
    return x !== '' && !isNaN(+x) ? String(Math.max(0, Math.min(max, Math.round(+x)))) : '';
  }
  function ahOne(x, list, def) {
    return list.indexOf(x) >= 0 ? x : def;
  }
  Inspector.ajaxHeadLook = function (get) {
    return {
      title: String(get('title') || '').trim(),
      text: String(get('text') || '').trim(),
      bg: ahClr(get('bg')),
      bg_hover: ahClr(get('bg_hover')),
      color: ahClr(get('color')),
      size: ahPx(get('size'), 72),
      weight: ahOne(get('weight'), ['400', '500', '600', '700', '800'], ''),
      text_color: ahClr(get('text_color')),
      text_size: ahPx(get('text_size'), 48),
      border_color: ahClr(get('border_color')),
      border_width: ahPx(get('border_width'), 20),
      radius: ahPx(get('radius'), 100),
      pad: ahPx(get('pad'), 80),
      align: ahOne(get('align'), ['left', 'center', 'right'], 'left'),
      icon: ahOne(get('icon'), ['plus', 'arrow', 'none'], 'plus'),
      icon_pos: ahOne(get('icon_pos'), ['left', 'right'], 'left'),
      open: ahOne(get('open'), ['minus', 'rotate'], 'minus'),
    };
  };
  Inspector.ajaxHeadCss = function (l, s) {
    var h = s + ' .ptsToggleAjaxHeader',
      just = { left: 'flex-start', center: 'center', right: 'flex-end' }[l.align];
    var d = ['display: flex', 'align-items: center', 'gap: 10px', 'justify-content: ' + just, 'text-align: ' + l.align, 'box-sizing: border-box', 'transition: background-color 0.2s ease'];
    if (l.bg) d.push('background: ' + l.bg);
    if (l.pad !== '') d.push('padding: ' + l.pad + 'px ' + Math.round(l.pad * 1.4) + 'px');
    if (l.border_width !== '' || l.border_color) d.push('border: ' + (l.border_width !== '' ? l.border_width : '1') + 'px solid ' + (l.border_color || 'currentColor'));
    if (l.radius !== '') d.push('border-radius: ' + l.radius + 'px');
    var css = h + ' { ' + d.join('; ') + '; }';
    if (l.bg_hover) css += ' ' + h + ':hover, ' + h + ':focus-visible { background: ' + l.bg_hover + '; }';
    css += ' ' + h + ':focus-visible { outline: 2px solid ' + (l.color || 'currentColor') + '; outline-offset: 2px; }';
    var lab = [];
    if (l.color) lab.push('color: ' + l.color);
    if (l.size !== '') lab.push('font-size: ' + l.size + 'px');
    if (l.weight) lab.push('font-weight: ' + l.weight);
    css += ' ' + h + ' .ptsToggleHeaderText { display: block; min-width: 0; }';
    if (lab.length) css += ' ' + h + ' .ptsToggleHeaderLabel, ' + h + ' .ptsToggleHeaderIcon { ' + lab.join('; ') + '; }';
    var sub = ['display: block', 'margin-top: 2px', 'font-weight: 400', 'line-height: 1.4', l.text_color ? 'color: ' + l.text_color : 'opacity: 0.75', 'font-size: ' + (l.text_size !== '' ? l.text_size + 'px' : '0.8em')];
    css += ' ' + h + ' .ptsToggleHeaderSub { ' + sub.join('; ') + '; }';
    var ic = ['flex: 0 0 auto', 'line-height: 1', 'transition: transform 0.2s ease'];
    if (l.icon_pos === 'right') {
      ic.push('order: 2');
      if (l.align !== 'center') ic.push('margin-left: auto');
    }
    css += ' ' + h + ' .ptsToggleHeaderIcon { ' + ic.join('; ') + '; }';
    if (l.icon === 'arrow' || l.open === 'rotate') css += ' ' + h + '.ptsTahOpen .ptsToggleHeaderIcon { transform: rotate(' + (l.icon === 'arrow' ? '180' : '45') + 'deg); }';
    return css;
  };
  /** The preview of the header in the inspector: closed and opened, as the site shows them */
  Inspector.prototype.ajaxHeadPreview = function () {
    var self = this,
      t = this.t.bind(this);
    var l = Inspector.ajaxHeadLook(function (k) {
      return self.p('ajax_head_' + k, '');
    });
    var name = esc(l.title || (this.o.data && this.o.data.table && this.o.data.table.label) || t('ahTitlePh', 'Table name'));
    var one = function (open) {
      var icon = l.icon === 'none' ? '' : '<span class="ptsToggleHeaderIcon"><i class="fa ' + (l.icon === 'arrow' ? 'fa-chevron-down' : open && l.open !== 'rotate' ? 'fa-minus' : 'fa-plus') + '"></i></span>';
      return '<div class="ptsToggleAjaxHeader' + (open ? ' ptsTahOpen' : '') + '">' + icon + '<span class="ptsToggleHeaderText"><span class="ptsToggleHeaderLabel">' + name + '</span>' + (l.text ? '<span class="ptsToggleHeaderSub">' + esc(l.text) + '</span>' : '') + '</span></div>';
    };
    return '<style>.ptsTahPrev .ptsToggleAjaxHeader { display: block; position: relative; width: 100%; font-size: 18px; padding: 5px 10px; cursor: default; font-weight: bold; border: 1px solid black; border-radius: 4px; margin-bottom: 8px; color: #111827; background: #fff; } ' + Inspector.ajaxHeadCss(l, '.ptsTahPrev') + '</style>' +
      '<div class="ptsTahPrev"><small>' + esc(t('ahClosed', 'Closed')) + '</small>' + one(false) + '<small>' + esc(t('ahOpened', 'Opened')) + '</small>' + one(true) + '</div>';
  };
  Inspector.prototype.ajaxHeadSec = function () {
    var self = this,
      t = this.t.bind(this);
    var P = function (k) {
      return self.p('ajax_head_' + k, '');
    };
    var refresh = function () {
      var box = document.querySelector('#ptsIbody .ptsTahPrevBox');
      if (box) box.innerHTML = self.ajaxHeadPreview();
    };
    var put = function (k, v, label, rerender) {
      self.set('ajax_head_' + k, v === '' ? null : v, label, { merge: !rerender, rerender: !!rerender });
      if (!rerender) refresh();
    };
    var clr = function (k, label) {
      return self.F(label, self.cClr(P(k), function (x) {
        var c = x.value.trim();
        if (c === '' || ahClr(c)) put(k, c, label);
      }, t('default', 'Default')), { words: 'ajax header colour color ' + k });
    };
    var px = function (k, label, ph, max) {
      return self.F(label, self.cPx(P(k), function (x) {
        put(k, x.value === '' ? '' : ahPx(x.value, max), label);
      }, ph, max), { words: 'ajax header size ' + k });
    };
    var seg = function (k, label, opts, def) {
      return self.F(label, self.cSeg(P(k) || def, opts, function (b) {
        put(k, b.getAttribute('data-v'), label, true);
      }), { full: true, words: 'ajax header ' + k });
    };
    var icon = P('icon') || 'plus';
    var any = AH_KEYS.some(function (k) {
      return P(k) !== '';
    });
    var body =
      '<div class="ptsTahPrevBox">' + this.ajaxHeadPreview() + '</div>' +
      this.F(t('ahTitle', 'Title'), this.cTxtF(P('title'), function (x) {
        put('title', x.value.slice(0, 150), t('ahTitle', 'Title'));
      }, (this.o.data && this.o.data.table && this.o.data.table.label) || t('ahTitlePh', 'Table name')), { words: 'ajax header title name' }) +
      this.F(t('ahText', 'Text under it'), this.cTxtF(P('text'), function (x) {
        put('text', x.value.slice(0, 300), t('ahText', 'Text under it'));
      }, t('ahTextPh', 'Optional')), { words: 'ajax header text subtitle' }) +
      seg('icon', t('ahIcon', 'Icon'), [['plus', '<i class="fa fa-plus"></i>', t('ahPlus', 'Plus')], ['arrow', '<i class="fa fa-chevron-down"></i>', t('ahArrow', 'Arrow')], ['none', esc(t('none', 'None'))]], 'plus') +
      (icon !== 'none' ? seg('icon_pos', t('ahIconSide', 'Icon side'), [['left', esc(t('alignLeft', 'Left'))], ['right', esc(t('alignRight', 'Right'))]], 'left') : '') +
      (icon === 'plus' ? seg('open', t('ahOpen', 'When opened'), [['minus', esc(t('ahMinus', 'Turns into a minus'))], ['rotate', esc(t('ahRotate', 'Turns into a cross'))]], 'minus') : '') +
      seg('align', t('align', 'Align'), [['left', '<i class="fa fa-align-left"></i>', t('alignLeft', 'Left')], ['center', '<i class="fa fa-align-center"></i>', t('alignCenter', 'Center')], ['right', '<i class="fa fa-align-right"></i>', t('alignRight', 'Right')]], 'left') +
      clr('bg', t('background', 'Background')) +
      clr('bg_hover', t('ahHover', 'Background on hover')) +
      clr('color', t('ahTitleColour', 'Title colour')) +
      px('size', t('ahTitleSize', 'Title size'), '18', 72) +
      this.F(t('weight', 'Weight'), this.cSel(P('weight'), [['', t('default', 'Default')], ['400', t('wRegular', 'Regular')], ['600', t('wSemi', 'Semi-bold')], ['700', t('wBold', 'Bold')], ['800', t('wHeavy', 'Extra bold')]], function (x) {
        put('weight', x.value, t('weight', 'Weight'), true);
      }), { words: 'ajax header weight bold' }) +
      clr('text_color', t('ahTextColour', 'Text colour')) +
      px('text_size', t('ahTextSize', 'Text size'), '14', 48) +
      clr('border_color', t('borderColour', 'Border colour')) +
      px('border_width', t('border', 'Border'), '1', 20) +
      px('radius', t('radius', 'Corner radius'), '4', 100) +
      px('pad', t('ahPad', 'Padding'), '5', 80) +
      (any
        ? this.F('', this.btn('<i class="fa fa-undo"></i> ' + esc(t('ahReset', 'Back to the plain header')), function () {
            var ch = {};
            AH_KEYS.forEach(function (k) {
              ch['ajax_head_' + k] = null;
            });
            self.canvas.setParams(ch, t('ahReset', 'Back to the plain header'));
            self.render();
          }), { full: true, words: 'ajax header reset' })
        : '');
    return this.S(t('ahSec', 'Header of the table'), body, 'main');
  };

  // ---------------------------------------------------------------- Advanced: attributes of an object
  // The old editor's "Attributes" menu: id, style and class of the element (.ptsEl). Here the plugin's own classes
  // (pts…, and mce-… left by the old editor) are kept and not shown, so a typo cannot break the element.
  var ATTR_ID_OK = /^[A-Za-z][\w:.-]*$/;
  var ATTR_CLASS_OK = /^-?[_A-Za-z][\w-]*$/;
  function sysClass(c) {
    return /^pts/.test(c) || /^mce-/.test(c);
  }
  Inspector.prototype.attrsSec = function (obj) {
    var t = this.t.bind(this),
      cv = this.canvas;
    var extra = obj
      .classes()
      .filter(function (c) {
        return !sysClass(c);
      })
      .join(' ');
    return this.S(
      t('attributes', 'Attributes'),
      this.F(
        'ID',
        this.cTxtF(
          obj.get('id') || '',
          function (x) {
            var v = x.value.trim();
            if (v !== '' && !ATTR_ID_OK.test(v)) {
              x.classList.add('bad');
              return;
            }
            x.classList.remove('bad');
            cv.objectChange(
              obj,
              'ID',
              function (o) {
                if (v) o.set('id', v);
                else o.remove('id');
              },
              'attr-id',
            );
          },
          'plan-price',
        ),
        { words: 'id attribute anchor' },
      ) +
        this.F(
          t('cssClasses', 'CSS classes'),
          this.cTxtF(
            extra,
            function (x) {
              var list = x.value.trim().split(/\s+/).filter(Boolean);
              if (
                list.some(function (c) {
                  return !ATTR_CLASS_OK.test(c) || sysClass(c);
                })
              ) {
                x.classList.add('bad');
                return;
              }
              x.classList.remove('bad');
              cv.objectChange(
                obj,
                t('cssClasses', 'CSS classes'),
                function (o) {
                  o.classes()
                    .filter(function (c) {
                      return !sysClass(c);
                    })
                    .forEach(function (c) {
                      o.removeClass(c);
                    });
                  list.forEach(function (c) {
                    o.addClass(c);
                  });
                },
                'attr-class',
              );
            },
            'my-class other-class',
          ),
          { words: 'class classes attribute', note: t('cssClassesNote', 'Separate classes with spaces. The classes of the plugin itself are kept and not shown here.') },
        ) +
        this.F(
          t('inlineStyle', 'Inline style'),
          this.cArea(
            obj.get('style') || '',
            function (x) {
              var v = x.value.trim();
              cv.objectChange(
                obj,
                t('inlineStyle', 'Inline style'),
                function (o) {
                  if (v) o.set('style', v);
                  else o.remove('style');
                },
                'attr-style',
              );
            },
            'color: #333; margin-top: 4px',
          ),
          { words: 'style css inline attribute', full: true },
        ),
      'adv',
    );
  };
  /** The Advanced tab added to the tabs of an object panel */
  Inspector.prototype.withAdvanced = function (obj, r) {
    r.tabs = (r.tabs || []).concat([['adv', this.t('advanced', 'Advanced')]]);
    r.body = (r.body || '') + this.displaySec(obj) + (obj.get('data-obj') === 'countdown' ? '' : this.spacingSec(obj, 'adv')) + this.attrsSec(obj) + this.hideOnSec([obj], 'adv');
    return r;
  };
  /**
   * Advanced › Layout: an object on a line of its own (block) or in a line with the other objects of its cell
   * (inline), or as the template places it. data-disp on the object; the rules are in frontend.tables.css (site and
   * canvas), its switch box follows.
   */
  Inspector.prototype.displaySec = function (obj) {
    var self = this,
      t = this.t.bind(this),
      cur = obj.get('data-disp') || '';
    var seg = this.cSeg(cur === 'inline' || cur === 'block' ? cur : '', [['', esc(t('dispTpl', 'Template'))], ['inline', esc(t('dispInline', 'Inline'))], ['block', esc(t('dispBlock', 'Block'))]], function (b) {
      var v = b.getAttribute('data-v');
      self.canvas.change({ attrs: [{ comp: obj, name: 'data-disp', value: v || null }] }, t('disp', 'Place in the line'));
      self.render();
    });
    return this.S(t('dispTitle', 'Layout'), this.F(t('disp', 'Place in the line'), seg, { key: 'data-disp', words: 'display inline block line own row next to side by side', note: t('dispNote', 'Inline: next to the other objects of the cell, side by side. Block: on a line of its own.') }), 'adv');
  };

  // ---------------------------------------------------------------- objects: icon
  var ICON_SIZES = [
    ['fa-lg', 'S', '1.33333333em'],
    ['fa-2x', 'M', '2em'],
    ['fa-3x', 'L', '3em'],
    ['fa-4x', 'XL', '4em'],
    ['fa-5x', 'XXL', '5em'],
  ];
  /** The icon itself (the edit area of the old editor: .ptsElArea, else .ptsInputShell) */
  Inspector.prototype.iconShell = function (obj) {
    return (
      obj.elements().filter(function (c) {
        return c.hasClass('ptsElArea');
      })[0] ||
      obj.find(function (c) {
        return c !== obj && c.hasClass && c.hasClass('ptsInputShell');
      })
    );
  };
  Inspector.prototype.iconLink = function (obj) {
    return obj.find(function (c) {
      return c.tag === 'a' && c.hasClass('ptsLink');
    });
  };
  // the name class of an icon: Font Awesome 4.7 ("fa fa-check", tables made before) or 6 ("fa fa-solid fa-check"); the
  // style, size and motion classes are not names
  var FA_NOT_NAME = /^fa-(lg|xs|sm|xl|2xs|2xl|[1-9]0?x|fw|spin|spin-pulse|spin-reverse|pulse|beat|beat-fade|bounce|fade|flip|shake|border|inverse|stack.*|rotate-.*|flip-.*|swap-opacity|li|ul|solid|regular|brands|classic|sharp|light|thin|duotone)$/;
  var FA_STYLES = ['fa-solid', 'fa-regular', 'fa-brands', 'fas', 'far', 'fab'];
  Inspector.prototype.iconName = function (shell) {
    var names = (shell ? shell.classes() : []).filter(function (c) {
      return /^fa-/.test(c) && !FA_NOT_NAME.test(c);
    });
    return names[0] || '';
  };
  /** "solid" | "regular" | "brands" of an icon of Font Awesome 6; '' for an icon of Font Awesome 4.7 */
  Inspector.prototype.iconStyle = function (shell) {
    var c = shell ? shell.classes() : [];
    return c.indexOf('fa-brands') >= 0 || c.indexOf('fab') >= 0 ? 'brands' : c.indexOf('fa-regular') >= 0 || c.indexOf('far') >= 0 ? 'regular' : c.indexOf('fa-solid') >= 0 || c.indexOf('fas') >= 0 ? 'solid' : '';
  };
  /** Link of an icon as the old editor made it: the icon goes into a.ptsLink, and out again without an address */
  Inspector.prototype.setIconLink = function (obj, attr, val, label, mk) {
    var self = this;
    this.canvas.objectChange(
      obj,
      label,
      function (o) {
        var link = self.iconLink(o),
          shell = self.iconShell(o);
        if (attr === 'href' && !val) {
          if (link && shell) {
            o.insert(shell, link.index());
            link.parent.detach(link);
          }
          return;
        }
        if (!link) {
          if (!shell) return;
          link = new root.PtsEngine.Component('a', [['class', 'ptsLink']]);
          o.append(link);
          link.append(shell);
        }
        if (attr === 'target') {
          if (val) link.set('target', '_blank');
          else link.remove('target');
        } else if (attr === 'rel') {
          if (val) link.set('rel', 'nofollow');
          else link.remove('rel');
        } else if (val) link.set(attr, val);
        else link.remove(attr);
      },
      mk,
    );
  };
  Inspector.prototype.iconBody = function (obj) {
    var self = this,
      t = this.t.bind(this),
      cv = this.canvas;
    var shell = this.iconShell(obj),
      cur = this.iconName(shell),
      curStyle = this.iconStyle(shell) || 'solid',
      link = this.iconLink(obj);
    // Font Awesome 6.5.2: [style, name, other names]; the other names (the 4.7 ones among them) find an icon too
    var icons = root.PtsFaIcons || [];
    var grid = function (q) {
      q = (q || '').trim().toLowerCase();
      var list = icons.filter(function (o) {
        var w = o[1] + ' ' + o[2] + ' ' + o[0];
        return !q || q.split(/\s+/).every(function (k) {
          return w.indexOf(k) >= 0;
        });
      });
      return (
        list
          .slice(0, 120)
          .map(function (o) {
            var on = cur === 'fa-' + o[1] && curStyle === o[0];
            // "fa" too, as the icon gets it: the tile shows what the table will show
            return '<button type="button" class="ic-it' + (on ? ' on' : '') + '" data-icon="fa-' + esc(o[0]) + ' fa-' + esc(o[1]) + '" title="' + esc(o[1].replace(/-/g, ' ')) + '"><i class="fa fa-' + esc(o[0]) + ' fa-' + esc(o[1]) + '"></i></button>';
          })
          .join('') + (list.length > 120 ? '<span class="note">' + esc(t('moreIcons', 'Type to find more icons')) + '</span>' : list.length ? '' : '<span class="note">' + esc(t('noIcons', 'No icon found')) + '</span>')
      );
    };
    // "fa-solid fa-mug-hot": the icon keeps "fa" (the css of the templates styles ".ptsIcon .fa"), gets the style and
    // the name; data-icon = the name (as before)
    var pick = function (value) {
      var parts = String(value).split(' '),
        style = parts[0],
        name = parts[1];
      if (!name) return;
      cv.objectChange(obj, t('icon', 'Icon'), function (o) {
        var sh = self.iconShell(o),
          prev = self.iconName(sh);
        if (!sh) return;
        if (prev) sh.removeClass(prev);
        FA_STYLES.forEach(function (c) {
          if (sh.hasClass(c)) sh.removeClass(c);
        });
        if (!sh.hasClass('fa')) sh.addClass('fa');
        sh.addClass(style);
        sh.addClass(name);
        o.set('data-icon', name);
      });
      self.render();
    };
    var search = this.h(function (x) {
      var g = x.closest('.icpick').querySelector('.ic-grid');
      g.innerHTML = grid(x.value);
    });
    var gridId = this.h(function (b, e) {
      var it = e.target.closest('[data-icon]');
      if (it) pick(it.getAttribute('data-icon'));
    });
    var content =
      this.S(
        t('icon', 'Icon'),
        '<div class="icpick"><input type="text" class="ic-q" placeholder="' + esc(t('findIcon', 'Find an icon')) + '" data-h="' + search + '"><div class="ic-grid" data-hc="' + gridId + '">' + grid('') + '</div></div>',
        'content',
      ) +
      this.S(
        t('link', 'Link'),
        this.F(
          t('url', 'URL'),
          this.cTxtF(link ? link.get('href') || '' : '', function (x) {
            var v = x.value.trim();
            if (v === '' || LINK_OK.test(v)) {
              x.classList.remove('bad');
              self.setIconLink(obj, 'href', v, t('link', 'Link'), 'href');
            } else x.classList.add('bad');
          }, 'https://'),
          { words: 'icon_item_link href url' },
        ) +
          (link
            ? this.F(
                t('newWindow', 'Open in a new window'),
                this.cSwitch(link.get('target') === '_blank', function (x) {
                  self.setIconLink(obj, 'target', x.checked, t('newWindow', 'Open in a new window'));
                }),
                { words: 'icon_item_link_new_wnd' },
              ) +
              this.F(
                'nofollow',
                this.cSwitch(/(^|\s)nofollow(\s|$)/.test(link.get('rel') || ''), function (x) {
                  self.setIconLink(obj, 'rel', x.checked, 'nofollow');
                }),
                { words: 'icon_item_link_rel_nofollow' },
              ) +
              this.F(
                t('linkTitle', 'Link title'),
                this.cTxtF(link.get('title') || '', function (x) {
                  self.setIconLink(obj, 'title', x.value, t('linkTitle', 'Link title'), 'title');
                }),
                { words: 'icon_item_title' },
              )
            : ''),
        'content',
      );
    var size = '';
    (shell ? shell.classes() : []).forEach(function (c) {
      if (/^fa-(lg|[2-5]x)$/.test(c)) size = c;
    });
    var style = this.S(
      t('look', 'Look'),
      this.F(
        t('size', 'Size'),
        this.cSeg(
          size,
          ICON_SIZES.map(function (z) {
            return [z[0], z[1]];
          }),
          function (b) {
            var v = b.getAttribute('data-v'),
              em = '';
            ICON_SIZES.forEach(function (z) {
              if (z[0] === v) em = z[2];
            });
            cv.objectChange(obj, t('iconSize', 'Icon size'), function (o) {
              var sh = self.iconShell(o);
              if (!sh) return;
              ICON_SIZES.forEach(function (z) {
                sh.removeClass(z[0]);
              });
              sh.addClass(v);
              var st = styleWith(sh.get('style'), 'font-size', em);
              if (st === null) sh.remove('style');
              else sh.set('style', st);
            });
          },
        ),
        { words: 'fa-lg fa-2x fa-3x fa-4x fa-5x icon size' },
      ) +
        this.F(
          t('colour', 'Colour'),
          this.cClr(obj.get('data-color') || '', function (x) {
            var v = x.value.trim();
            if (!/^#[0-9a-f]{3}([0-9a-f]{3})?$/i.test(v) && !/^rgba?\([\d\s.,%]+\)$/i.test(v)) return;
            cv.objectChange(
              obj,
              t('colour', 'Colour'),
              function (o) {
                var sh = self.iconShell(o);
                o.set('data-color', v);
                if (sh) sh.set('style', styleWith(sh.get('style'), 'color', v));
              },
              'colour',
            );
          }),
          { words: 'icon colour color data-color' },
        ),
      'style',
    );
    return this.withAdvanced(obj, { tabs: [['content', t('content', 'Content')], ['style', t('style', 'Style')]], body: content + style });
  };

  // ---------------------------------------------------------------- objects: image and video
  /** YouTube / Vimeo address → embed address, as the old editor did (ptsUtils.urlToVideoSrc) */
  function videoSrc(url) {
    var src;
    if ((src = url.replace(/.*www\.youtube\.com\/watch\?v=(.+)/gi, '$1')) !== url) return 'https://www.youtube.com/embed/' + src;
    if ((src = url.replace(/.*youtu\.be\/([\w-]+).*/gi, '$1')) !== url) return 'https://www.youtube.com/embed/' + src;
    if ((src = url.replace(/.*vimeo\.com.*?(\d+).*/gi, '$1')) !== url) return 'https://player.vimeo.com/video/' + src + '?badge=0';
    return url;
  }
  // ---------------------------------------------------------------- size, shape, crop and alignment of images and videos
  // The object gets data-md-id (a number of the table) and data-md (the settings, "k=v;…"); the rules go into the
  // table css, block "pts media" (scoped by #{{table.view_id}}, !important over the template's rules). An object
  // without data-md and a table without the block are as before, byte for byte.
  //   w / wu, h, r: width (px or %), height (px), shape (orig, 1:1 … or W:H) for all screens; t… / p… the same for
  //   tablets (768–1023 px) and phones (up to 767 px), empty = the value of all screens;
  //   fit, px / py (object-position in %), z (zoom of a cropped picture, %), ah / av (place in the cell), ta (text-align).
  // With a height or a shape the area of the object (.ptsElArea) is the frame (aspect-ratio, overflow hidden) and the
  // picture or the video fills it (object-fit / object-position; zoom = scale around the same point). An iframe is
  // always a frame (its height cannot follow its width otherwise): its shape is the chosen one, else its width / height.
  var MD_KEYS = ['w', 'wu', 'h', 'r', 'tw', 'twu', 'th', 'tr', 'pw', 'pwu', 'ph', 'pr', 'fit', 'px', 'py', 'z', 'ah', 'av', 'ta', 'fd', 'fh', 'ft'];
  // Filters of a picture: fd = at rest, fh = on hover, "<effect>:<amount>" (fh=none: the picture as it is on hover).
  // ft = the time of the change between them, ms (0–3000, default 500). Off by default: no key, no rule.
  var MD_FLT = {
    grayscale: { min: 0, max: 100, def: 100, unit: '%', f: 'grayscale', u: '%' },
    sepia: { min: 0, max: 100, def: 100, unit: '%', f: 'sepia', u: '%' },
    blur: { min: 0, max: 20, def: 3, unit: 'px', f: 'blur', u: 'px' },
    brightness: { min: 0, max: 200, def: 130, unit: '%', f: 'brightness', u: '%' },
    contrast: { min: 0, max: 200, def: 150, unit: '%', f: 'contrast', u: '%' },
    saturate: { min: 0, max: 300, def: 200, unit: '%', f: 'saturate', u: '%' },
    hue: { min: 0, max: 360, def: 90, unit: '°', f: 'hue-rotate', u: 'deg' },
    invert: { min: 0, max: 100, def: 100, unit: '%', f: 'invert', u: '%' },
    opacity: { min: 0, max: 100, def: 60, unit: '%', f: 'opacity', u: '%' },
  };
  var MD_FLT_ORDER = ['grayscale', 'sepia', 'blur', 'brightness', 'contrast', 'saturate', 'hue', 'invert', 'opacity'];
  /** "grayscale:80" → { e: 'grayscale', a: 80 }; "none" → { e: 'none' }; else null */
  function fltParse(v) {
    if (v === 'none') return { e: 'none', a: 0 };
    var m = /^([a-z]+):(\d{1,3})$/.exec(String(v || ''));
    if (!m || !MD_FLT[m[1]]) return null;
    var d = MD_FLT[m[1]];
    return { e: m[1], a: Math.max(d.min, Math.min(d.max, +m[2])) };
  }
  /** The css filter of a value ('' when none) */
  function fltCss(v) {
    var p = fltParse(v);
    if (!p || p.e === 'none') return p ? 'none' : '';
    var d = MD_FLT[p.e];
    return d.f + '(' + p.a + d.u + ')';
  }
  var MD_FITS = ['cover', 'contain', 'fill', 'none', 'scale-down'];
  var MD_RATIOS = ['orig', '1:1', '4:3', '3:2', '16:9', '3:4', '2:3', '9:16'];
  function mdParse(s) {
    var o = {};
    String(s || '')
      .split(';')
      .forEach(function (kv) {
        var i = kv.indexOf('=');
        if (i < 1) return;
        var k = kv.slice(0, i).trim(),
          v = kv.slice(i + 1).trim();
        if (MD_KEYS.indexOf(k) < 0 || v === '') return;
        if (/^[tp]?w$/.test(k) || /^[tp]?h$/.test(k)) {
          var n = parseFloat(v);
          if (isNaN(n) || n <= 0) return;
          v = String(Math.min(k.slice(-1) === 'h' ? 3000 : 3000, Math.round(n * 10) / 10));
        } else if (/^[tp]?wu$/.test(k)) {
          if (v !== '%' && v !== 'px') return;
        } else if (/^[tp]?r$/.test(k)) {
          if (v !== 'orig' && !/^\d{1,4}:\d{1,4}$/.test(v)) return;
          if (v !== 'orig' && /(^0+:)|(:0+$)/.test(v)) return;
        } else if (k === 'fit') {
          if (MD_FITS.indexOf(v) < 0) return;
        } else if (k === 'px' || k === 'py') {
          v = String(Math.max(0, Math.min(100, Math.round(parseFloat(v) || 0))));
        } else if (k === 'z') {
          v = String(Math.max(100, Math.min(400, Math.round(parseFloat(v) || 100))));
        } else if (k === 'ah') {
          if (['left', 'center', 'right'].indexOf(v) < 0) return;
        } else if (k === 'av') {
          if (['top', 'middle', 'bottom'].indexOf(v) < 0) return;
        } else if (k === 'ta') {
          if (['left', 'center', 'right'].indexOf(v) < 0) return;
        } else if (k === 'fd' || k === 'fh') {
          var fp = fltParse(v);
          if (!fp || (k === 'fd' && fp.e === 'none')) return;
          v = fp.e === 'none' ? 'none' : fp.e + ':' + fp.a;
        } else if (k === 'ft') {
          var ms = parseInt(v, 10);
          if (isNaN(ms)) return;
          v = String(Math.max(0, Math.min(3000, ms)));
        }
        o[k] = v;
      });
    if (o.wu === '%' && o.w) o.w = String(Math.min(100, +o.w));
    if (o.twu === '%' && o.tw) o.tw = String(Math.min(100, +o.tw));
    if (o.pwu === '%' && o.pw) o.pw = String(Math.min(100, +o.pw));
    return o;
  }
  function mdString(o) {
    return MD_KEYS.filter(function (k) {
      return o[k] !== undefined && o[k] !== null && o[k] !== '';
    })
      .map(function (k) {
        return k + '=' + o[k];
      })
      .join(';');
  }
  Inspector.mdParse = mdParse;
  /** The media of an object: { el: the component, kind: img | video | iframe } (the shown one) */
  Inspector.prototype.mediaOf = function (obj) {
    var area = this.imgArea(obj);
    var v = area.find(function (c) {
      return (c.tag === 'iframe' || c.tag === 'video') && !/display\s*:\s*none/i.test(c.get('style') || '');
    });
    if (v) return { el: v, kind: v.tag };
    var i = area.find(function (c) {
      return c.tag === 'img' && !/display\s*:\s*none/i.test(c.get('style') || '');
    });
    return i ? { el: i, kind: 'img' } : null;
  };
  /** Values of one screen ('', 't', 'p'): its own, else the ones of all screens */
  function mdEff(o, dev) {
    var g = function (k) {
      return dev && o[dev + k] !== undefined ? o[dev + k] : o[k];
    };
    return { w: g('w'), wu: g('wu') || (g('w') ? 'px' : ''), h: g('h'), r: g('r') };
  }
  /** The css rules of one object on one screen */
  function mdRules(o, eff, info) {
    var O = info.sel,
      F = info.area ? O + ' .ptsElArea' : O,
      M = [F + ' img', F + ' video', F + ' iframe'].join(', '),
      out = [];
    var ratio = eff.r && eff.r !== 'orig' ? eff.r : '';
    if (info.kind === 'iframe' && !ratio && !eff.h) ratio = info.ratio || '16:9';
    var frame = !!(eff.h || ratio);
    // a width in % is the share of the cell (on the object); in px it is the picture's own (on its frame, so the
    // padding of the template's object does not take from it); a frame without a width takes the whole cell
    var pct = eff.w && eff.wu === '%' ? eff.w + '%' : frame && !eff.w && !eff.h ? '100%' : '',
      px = eff.w && eff.wu !== '%' ? eff.w + 'px' : '',
      W = pct || px;
    // the object: a width in % keeps it inline in the cell (its text-align places it); otherwise it is a block of the
    // cell's width and the frame inside it is inline (no width of its own can push the cell wider)
    var od = [];
    if (o.ah) {
      od.push('display: block !important; width: ' + (pct || '-moz-fit-content') + ' !important;' + (pct ? '' : ' width: fit-content !important;'));
      od.push('margin-left: ' + (o.ah === 'left' ? '0' : 'auto') + ' !important; margin-right: ' + (o.ah === 'right' ? '0' : 'auto') + ' !important;');
    } else if (pct) od.push('width: ' + pct + ' !important;');
    else if (px || frame) od.push('display: block !important; width: auto !important;');
    od.push('max-width: 100% !important; box-sizing: border-box;');
    if (o.ta) od.push('text-align: ' + o.ta + ' !important;');
    out.push(O + ' { ' + od.join(' ') + ' }');
    // min(px, 100%): a width larger than the cell never makes the cell wider (the % counts as auto there)
    var fw = px ? 'width: ' + px + ' !important; width: min(' + px + ', 100%) !important;' : 'width: 100% !important;';
    if (frame) {
      var ab = ratio ? ratio.split(':') : null;
      out.push(
        F + ' { display: inline-block !important; vertical-align: top; position: relative; overflow: hidden !important; ' + fw + ' max-width: 100% !important; box-sizing: border-box; ' +
          (eff.h ? 'height: ' + eff.h + 'px !important; aspect-ratio: auto !important;' : 'height: auto !important; aspect-ratio: ' + ab[0] + ' / ' + ab[1] + ' !important;') +
          ' }',
      );
      out.push(F + ' > a { display: block !important; width: 100% !important; height: 100% !important; }');
      var md = ['width: 100% !important;', 'height: 100% !important;', 'max-width: none !important;', 'vertical-align: top;'];
      if (info.kind !== 'iframe') {
        var x = (o.px !== undefined ? o.px : 50) + '%',
          y = (o.py !== undefined ? o.py : 50) + '%';
        md.push('object-fit: ' + (o.fit || (info.kind === 'video' ? 'contain' : 'cover')) + ' !important;');
        md.push('object-position: ' + x + ' ' + y + ' !important;');
        if (info.kind === 'img' && o.z && +o.z > 100) md.push('transform: scale(' + +o.z / 100 + '); transform-origin: ' + x + ' ' + y + ';');
        else md.push('transform: none;');
      }
      out.push(M + ' { ' + md.join(' ') + ' }');
      if (!eff.h && ab) {
        // browsers without aspect-ratio (before 2021): the box keeps its shape by its padding
        out.push(
          '@supports not (aspect-ratio: 1 / 1) { ' + F + ' { height: 0 !important; padding-top: ' + Math.round((ab[1] / ab[0]) * 100000) / 1000 + '% !important; } ' +
            M + ', ' + F + ' > a { position: absolute !important; top: 0; left: 0; } }',
        );
      }
    } else {
      if (W) out.push(F + ' { display: inline-block !important; vertical-align: top; ' + fw + ' max-width: 100% !important; height: auto !important; aspect-ratio: auto !important; overflow: visible !important; padding-top: 0 !important; box-sizing: border-box; }');
      out.push(M + ' { max-width: 100% !important;' + (W ? ' width: 100% !important; height: auto !important;' : '') + ' object-fit: fill; transform: none; }');
    }
    return out;
  }
  /** The "pts media" block of the table css (one object may be given new values) */
  Inspector.prototype.mediaCss = function (over) {
    var self = this,
      v = '#{{table.view_id}}',
      base = [],
      tab = [],
      ph = [],
      seen = {};
    this.canvas.model.root.walk(function (c) {
      if (c.type !== 'element') return;
      var id = c.get('data-md-id'),
        md = c.get('data-md');
      if (over && c === over.comp) {
        id = over.id;
        md = over.md;
      }
      if (!id || !md || seen[id]) return;
      seen[id] = 1;
      var o = mdParse(md),
        m = self.mediaOf(c),
        area = self.imgArea(c) !== c;
      // .ptsEl too: the template's own rules for its objects (#id .ptsColHeader .ptsEl …) do not win over these
      var info = { sel: v + ' [data-md-id="' + id + '"].ptsEl', area: area, kind: m ? m.kind : 'img', ratio: '' };
      if (m && m.kind === 'iframe') {
        var aw = parseInt(m.el.get('width'), 10),
          ah = parseInt(m.el.get('height'), 10);
        if (aw > 0 && ah > 0) info.ratio = aw + ':' + ah;
      }
      // size and crop: only when the object has them (a filter alone keeps the picture as the template draws it)
      if (MD_KEYS.some(function (k) { return k !== 'fd' && k !== 'fh' && k !== 'ft' && o[k] !== undefined; })) base = base.concat(mdRules(o, mdEff(o, ''), info));
      if ((o.fd || o.fh) && info.kind === 'img') {
        var I = (area ? info.sel + ' .ptsElArea' : info.sel) + ' img';
        var tt = (o.ft !== undefined ? +o.ft : 500) / 1000 + 's';
        base.push(I + ' { ' + (o.fd ? 'filter: ' + fltCss(o.fd) + ' !important; ' : '') + 'transition: filter ' + tt + ' ease, transform ' + tt + ' ease, opacity ' + tt + ' ease !important; }');
        if (o.fh) base.push(info.sel + ':hover img, ' + info.sel + ':focus-within img { filter: ' + fltCss(o.fh) + ' !important; }');
      }
      if (['tw', 'twu', 'th', 'tr'].some(function (k) { return o[k] !== undefined; })) tab = tab.concat(mdRules(o, mdEff(o, 't'), info));
      if (['pw', 'pwu', 'ph', 'pr'].some(function (k) { return o[k] !== undefined; })) ph = ph.concat(mdRules(o, mdEff(o, 'p'), info));
      // the place in the cell, top to bottom (the cell lays its objects out in a column then)
      if (o.av) {
        var j = { top: 'flex-start', middle: 'center', bottom: 'flex-end' }[o.av];
        base.push(v + ' :is(.ptsCell, .ptsColHeader, .ptsColDesc, .ptsColFooter):has([data-md-id="' + id + '"]) { display: flex !important; flex-direction: column; justify-content: ' + j + '; }');
      }
    });
    var out = base.slice();
    if (tab.length) out.push('@media (min-width: 768px) and (max-width: 1023px) { ' + tab.join(' ') + ' }');
    if (ph.length) out.push('@media (max-width: 767px) { ' + ph.join(' ') + ' }');
    return out.length ? out.join('\n') : null;
  };
  /** Write the media settings of an object (attributes + css block) as one step */
  Inspector.prototype.setMedia = function (obj, o, label, merge) {
    var cv = this.canvas,
      md = mdString(o),
      id = obj.get('data-md-id');
    if (md) {
      var used = false,
        max = 0;
      cv.model.root.walk(function (c) {
        var n = parseInt(c.get('data-md-id'), 10);
        if (n > max) max = n;
        if (c !== obj && id && c.get('data-md-id') === id) used = true;
      });
      if (!id || used) id = String(max + 1);
    }
    var attrs = [
      { comp: obj, name: 'data-md', value: md || null },
      { comp: obj, name: 'data-md-id', value: md ? id : null },
    ];
    return cv.change({ attrs: attrs, css: cv.cssWithTagged('pts media', this.mediaCss({ comp: obj, md: md, id: md ? id : null })) }, label, merge);
  };
  Inspector.prototype.mdGet = function (obj) {
    return mdParse(obj.get('data-md'));
  };
  /** Media section of the Style tab: size and shape per screen, fit, focus, zoom (crop), place in the cell */
  Inspector.prototype.mediaSec = function (obj) {
    var self = this,
      t = this.t.bind(this),
      cv = this.canvas;
    var m = this.mediaOf(obj),
      kind = m ? m.kind : 'img',
      o = this.mdGet(obj);
    var dev = this._mdDev || (cv.device === 'phone' ? 'p' : cv.device === 'tablet' ? 't' : '');
    var put = function (ch, label, merge, keepUi) {
      var n = self.mdGet(obj);
      Object.keys(ch).forEach(function (k) {
        if (ch[k] === '' || ch[k] === null || ch[k] === undefined) delete n[k];
        else n[k] = String(ch[k]);
      });
      self.setMedia(obj, n, label, merge);
      if (!keepUi) self.render();
    };
    var K = function (k) {
      return dev + k;
    };
    var cur = function (k) {
      return o[K(k)] !== undefined ? o[K(k)] : '';
    };
    var inh = function (k) {
      return dev && o[k] !== undefined ? o[k] : '';
    };
    var devSeg = this.cSeg(dev, [['', '<i class="fa fa-desktop"></i>', t('spAllScreens', 'All screens')], ['t', '<i class="fa fa-tablet"></i>', t('dev_tablet', 'Tablet')], ['p', '<i class="fa fa-mobile"></i>', t('dev_phone', 'Phone')]], function (b) {
      self._mdDev = b.getAttribute('data-v');
      self.render();
    });
    var wu = cur('wu') || (dev ? inh('wu') : '') || 'px';
    var width =
      '<span class="pxf"><input type="number" min="1" max="' + (wu === '%' ? 100 : 3000) + '" step="1" data-change="1" value="' + esc(cur('w')) + '" placeholder="' + esc(dev ? inh('w') || t('spAuto', 'Auto') : t('spAuto', 'Auto')) + '" data-h="' + this.h(function (x) {
        var ch = {};
        ch[K('w')] = x.value === '' ? '' : x.value;
        ch[K('wu')] = x.value === '' ? '' : wu;
        put(ch, t('width', 'Width'));
      }) + '"><button type="button" class="pxr" data-hc="' + this.h(function () {
        var ch = {};
        ch[K('w')] = '';
        ch[K('wu')] = '';
        put(ch, t('width', 'Width'));
      }) + '" title="' + esc(t('reset', 'Reset')) + '" aria-label="' + esc(t('reset', 'Reset')) + '"><i class="fa fa-undo"></i></button></span>' +
      this.cSeg(wu, [['px', 'px'], ['%', '%']], function (b) {
        var u = b.getAttribute('data-v'),
          ch = {};
        ch[K('wu')] = u;
        var w = parseFloat(cur('w'));
        if (w) ch[K('w')] = u === '%' ? Math.min(100, w) : w;
        put(ch, t('width', 'Width'));
      });
    var height = this.cPx(cur('h'), function (x) {
      var ch = {};
      ch[K('h')] = x.value === '' ? '' : x.value;
      if (x.value !== '') ch[K('r')] = '';
      put(ch, t('height', 'Height'));
    }, dev ? inh('h') || t('spAuto', 'Auto') : t('spAuto', 'Auto'), 3000);
    var r = cur('r'),
      custom = r && MD_RATIOS.indexOf(r) < 0;
    var ratios = [['orig', esc(t('mdOriginal', 'Original'))]].concat(
      MD_RATIOS.slice(1).map(function (x) {
        return [x, x];
      }),
    );
    ratios.push(['custom', esc(t('mdCustom', 'W:H'))]);
    var shape =
      this.cSeg(custom || this._mdCustom ? 'custom' : r || (dev ? '' : 'orig'), ratios, function (b) {
        var v = b.getAttribute('data-v'),
          ch = {};
        if (v === 'custom') {
          self._mdCustom = true;
          self.render();
          return;
        }
        self._mdCustom = false;
        ch[K('r')] = v;
        ch[K('h')] = '';
        put(ch, t('mdShape', 'Shape'));
      }) +
      (custom || this._mdCustom
        ? '<span class="mdwh">' +
          this.cTxtC(custom ? r : '', function (x) {
            var v = x.value.replace(/\s/g, '').replace('/', ':');
            if (!/^\d{1,4}:\d{1,4}$/.test(v) || /(^0+:)|(:0+$)/.test(v)) return x.classList.add('bad');
            x.classList.remove('bad');
            var ch = {};
            ch[K('r')] = v;
            ch[K('h')] = '';
            put(ch, t('mdShape', 'Shape'));
          }, '5:4') +
          '</span>'
        : '');
    var sizeSec = this.S(
      t('size', 'Size'),
      this.F(t('spScreen', 'Screen'), devSeg, { words: 'size device phone tablet desktop', note: dev ? t('spNoteDev', 'Empty: the value of all screens.') : t('mdNote', 'Empty: as the picture is. Drag the handles on the canvas too: a corner keeps the shape, Shift is free.') }) +
        this.F(t('width', 'Width'), width, { words: 'image video size width resize px percent' }) +
        this.F(t('height', 'Height'), height, { words: 'image video size height resize' }) +
        this.F(t('mdShape', 'Shape'), shape, { full: true, words: 'image video aspect ratio shape square 16:9 4:3 crop frame', note: kind === 'iframe' ? t('mdIframeNote', 'The video takes the width of the cell (or the width above) and its height follows the shape.') : '' }),
      'style',
    );
    // fit, focus and zoom: pictures and video files in a frame
    var frame = !!(o.h || (o.r && o.r !== 'orig') || o.th || o.ph || (o.tr && o.tr !== 'orig') || (o.pr && o.pr !== 'orig'));
    var cropSec = '';
    if (kind !== 'iframe') {
      var fits = MD_FITS.map(function (f) {
        return [f, esc(t('fit_' + f, f))];
      });
      var px = o.px !== undefined ? +o.px : 50,
        py = o.py !== undefined ? +o.py : 50;
      var dots = '';
      [0, 50, 100].forEach(function (yy) {
        [0, 50, 100].forEach(function (xx) {
          dots += '<button type="button" class="mdpt' + (px === xx && py === yy ? ' on' : '') + '" data-hc="' + self.h(function () {
            put({ px: xx, py: yy }, t('mdFocus', 'Focus point'));
          }) + '" title="' + xx + '% ' + yy + '%" aria-label="' + xx + '% ' + yy + '%"><span></span></button>';
        });
      });
      cropSec = this.S(
        kind === 'img' ? t('mdCrop', 'Crop') : t('mdFitTitle', 'Fit'),
        (frame ? '' : '<p class="note">' + esc(t('mdFrameNote', 'Choose a shape or a height first: the picture then fills that frame.')) + '</p>') +
          (kind === 'img'
            ? this.F('', this.btn('<i class="fa fa-crop"></i> ' + esc(t('mdCropBtn', 'Crop on the canvas')), function () {
                if (self.onCrop) self.onCrop(obj);
              }), { full: true, words: 'crop frame drag zoom', note: t('mdCropNote', 'Or double-click the picture. Drag it inside the frame, zoom with the slider, then Done or Esc. The file is not changed.') })
            : '') +
          this.F(t('mdFit', 'Fit'), this.cSeg(o.fit || (kind === 'video' ? 'contain' : 'cover'), fits, function (b) {
            put({ fit: b.getAttribute('data-v') }, t('mdFit', 'Fit'));
          }), { full: true, words: 'object-fit cover contain fill none scale-down' }) +
          this.F(t('mdFocus', 'Focus point'), '<span class="mdpts">' + dots + '</span>' +
            '<span class="mdxy"><b>X</b>' + this.cPx(o.px !== undefined ? o.px : '', function (x) {
              put({ px: x.value === '' ? '' : Math.max(0, Math.min(100, +x.value)) }, t('mdFocus', 'Focus point'));
            }, '50', 100).replace(/<span class="unit">px<\/span>/, '<span class="unit">%</span>') +
            '<b>Y</b>' + this.cPx(o.py !== undefined ? o.py : '', function (x) {
              put({ py: x.value === '' ? '' : Math.max(0, Math.min(100, +x.value)) }, t('mdFocus', 'Focus point'));
            }, '50', 100).replace(/<span class="unit">px<\/span>/, '<span class="unit">%</span>') + '</span>', { full: true, words: 'object-position focus point position' }) +
          (kind === 'img'
            ? this.F(t('mdZoom', 'Zoom'), this.cNum(String(o.z || 100), '%', function (x) {
                var n = parseInt(x.value, 10);
                if (n >= 100 && n <= 400) put({ z: n === 100 ? '' : n }, t('mdZoom', 'Zoom'), 'mdz', true);
              }, 100, 400), { words: 'zoom scale crop' })
            : ''),
        'style',
      );
    }
    var al = function (k, opts, label, words) {
      return self.F(label, self.cSeg(o[k] || '', [['', esc(t('default', 'Default'))]].concat(opts), function (b) {
        var ch = {};
        ch[k] = b.getAttribute('data-v');
        put(ch, label);
      }), { full: true, words: words });
    };
    var alignSec = this.S(
      t('mdPlace', 'Place in the cell'),
      al('ah', [['left', '<i class="fa fa-align-left"></i>', t('alignLeft', 'Left')], ['center', '<i class="fa fa-align-center"></i>', t('alignCenter', 'Center')], ['right', '<i class="fa fa-align-right"></i>', t('alignRight', 'Right')]], t('mdAlignH', 'Across'), 'align horizontal left center right') +
        al('av', [['top', '<i class="fa fa-long-arrow-up"></i>', t('mdTop', 'Top')], ['middle', '<i class="fa fa-arrows-v"></i>', t('mdMiddle', 'Middle')], ['bottom', '<i class="fa fa-long-arrow-down"></i>', t('mdBottom', 'Bottom')]], t('mdAlignV', 'Up and down'), 'align vertical top middle bottom') +
        al('ta', [['left', '<i class="fa fa-align-left"></i>', t('alignLeft', 'Left')], ['center', '<i class="fa fa-align-center"></i>', t('alignCenter', 'Center')], ['right', '<i class="fa fa-align-right"></i>', t('alignRight', 'Right')]], t('mdTextAlign', 'Text align'), 'text-align') +
        (MD_KEYS.some(function (k) { return k !== 'fd' && k !== 'fh' && k !== 'ft' && o[k] !== undefined; })
          ? this.F('', this.btn('<i class="fa fa-undo"></i> ' + esc(t('mdReset', 'Reset size and crop')), function () {
              // the filters stay
              var keep = {};
              if (o.fd) keep.fd = o.fd;
              if (o.fh) keep.fh = o.fh;
              if (o.ft) keep.ft = o.ft;
              self.setMedia(obj, keep, t('mdReset', 'Reset size and crop'));
              self.render();
            }), { full: true, words: 'reset size crop' })
          : ''),
      'style',
    );
    return sizeSec + cropSec + (kind === 'img' ? this.filterSec(obj, m, o, put) : '') + alignSec;
  };
  /**
   * Filter section of a picture: at rest (Default) and on hover. Small squares show every effect on this same picture;
   * a click picks it and shows its strength. Off by default (no rule at all).
   */
  Inspector.prototype.filterSec = function (obj, m, o, put) {
    var self = this,
      t = this.t.bind(this);
    var st = this._fltState === 'h' ? 'h' : 'd',
      key = 'f' + st,
      p = fltParse(o[key]),
      label = t('mdFilter', 'Filter');
    var src = m && m.el ? m.el.get('src') || '' : '';
    var dot = function (k) {
      return o[k] ? ' <i class="fa fa-circle mdfdot"></i>' : '';
    };
    var seg = this.cSeg(st, [['d', esc(t('default', 'Default')) + dot('fd')], ['h', esc(t('fltHover', 'On hover')) + dot('fh')]], function (b) {
      self._fltState = b.getAttribute('data-v');
      self.render();
    });
    var tiles = [['', t('off', 'Off')]];
    if (st === 'h') tiles.push(['none', t('mdOriginal', 'Original')]);
    MD_FLT_ORDER.forEach(function (e) {
      tiles.push([e, t('flt_' + e, e)]);
    });
    var sel = p ? p.e : '';
    var grid =
      '<div class="mdflts">' +
      tiles
        .map(function (x) {
          var e = x[0],
            css;
          if (e === '') css = st === 'h' ? fltCss(o.fd) || 'none' : 'none';
          else if (e === 'none') css = 'none';
          else css = fltCss(e + ':' + (p && p.e === e ? p.a : MD_FLT[e].def));
          var pic = src ? '<img src="' + esc(src) + '" alt="" loading="lazy" draggable="false" style="filter: ' + esc(css) + '">' : '<span class="ph" style="filter: ' + esc(css) + '"></span>';
          return (
            '<button type="button" class="mdflt' + (sel === e ? ' on' : '') + '" title="' + esc(x[1]) + '" aria-pressed="' + (sel === e ? 'true' : 'false') + '" data-hc="' + self.h(function () {
              var ch = {};
              ch[key] = e === '' ? '' : e === 'none' ? 'none' : e + ':' + (p && p.e === e ? p.a : MD_FLT[e].def);
              put(ch, label);
            }) + '">' + pic + '<em>' + esc(x[1]) + '</em></button>'
          );
        })
        .join('') +
      '</div>';
    var amount = '';
    if (p && MD_FLT[p.e]) {
      var d = MD_FLT[p.e];
      amount = this.F(t('flt_' + p.e, p.e), this.cNum(String(p.a), d.unit, function (x) {
        var n = parseInt(x.value, 10);
        if (isNaN(n)) return;
        var ch = {};
        ch[key] = p.e + ':' + Math.max(d.min, Math.min(d.max, n));
        put(ch, label, 'mdf' + st, true);
      }, d.min, d.max), { words: 'filter strength amount intensity' });
    }
    // the time of the change at rest ↔ on hover (both ways), while a hover filter is set
    var speed = '';
    if (st === 'h' && o.fh) {
      speed = this.F(t('fltSpeed', 'Transition'), this.cNum(String(o.ft !== undefined ? o.ft : 500), 'ms', function (x) {
        var n = parseInt(x.value, 10);
        if (isNaN(n)) return;
        put({ ft: Math.max(0, Math.min(3000, n)) }, label, 'mdft', true);
      }, 0, 3000), { words: 'filter transition speed duration time smooth animation', note: t('fltSpeedNote', 'How long the picture takes to change, to the hover look and back. 0: at once.') });
    }
    return this.S(
      label,
      this.F(t('fltState', 'State'), seg, { full: true, words: 'filter hover default state' }) +
        this.F('', grid, {
          full: true,
          words: 'filter effect grayscale black white sepia blur brightness contrast saturate saturation hue invert opacity transparent',
          note: st === 'h' ? t('fltNoteH', 'When the pointer is over the picture, on the site and on the canvas. Off: as at rest. Original: the picture without a filter.') : t('fltNoteD', 'Off by default. Pick an effect: the squares show it on this picture.'),
        }) +
        amount +
        speed,
      'style',
    );
  };
  Inspector.prototype.imgArea = function (obj) {
    return (
      obj.elements().filter(function (c) {
        return c.hasClass('ptsElArea');
      })[0] || obj
    );
  };
  Inspector.prototype.imgOf = function (obj) {
    return this.imgArea(obj).find(function (c) {
      return c.tag === 'img';
    });
  };
  Inspector.prototype.videoOf = function (obj) {
    return this.imgArea(obj).find(function (c) {
      return (c.tag === 'iframe' && c.hasClass('ptsVideo')) || (c.tag === 'video' && c.hasClass('ptsVideoFile'));
    });
  };
  Inspector.prototype.imgLink = function (obj) {
    return this.imgArea(obj).find(function (c) {
      return c.tag === 'a' && c.hasClass('ptsLink');
    });
  };
  function setStyle(c, prop, val) {
    var st = styleWith(c.get('style'), prop, val);
    if (st === null) c.remove('style');
    else c.set('style', st);
  }
  /** Link of an image as the old editor made it: the image goes into a.ptsLink inside its area */
  Inspector.prototype.setImgLink = function (obj, attr, val, label, mk) {
    var self = this;
    this.canvas.objectChange(
      obj,
      label,
      function (o) {
        var area = self.imgArea(o),
          link = self.imgLink(o),
          img = self.imgOf(o);
        if (attr === 'href' && !val) {
          if (link && img) {
            area.insert(img, link.index());
            link.parent.detach(link);
          }
          return;
        }
        if (!link) {
          if (!img) return;
          link = new root.PtsEngine.Component('a', [['class', 'ptsLink']]);
          area.append(link);
          link.append(img);
        }
        if (attr === 'target') {
          if (val) link.set('target', '_blank');
          else link.remove('target');
        } else if (attr === 'rel') {
          if (val) link.set('rel', 'nofollow');
          else link.remove('rel');
        } else if (val) link.set(attr, val);
        else link.remove(attr);
      },
      mk,
    );
  };
  Inspector.prototype.chooseImage = function (obj) {
    var self = this,
      t = this.t.bind(this),
      wp = root.wp;
    if (!wp || !wp.media) return;
    var frame = wp.media({ title: t('chooseImage', 'Choose an image'), library: { type: 'image' }, multiple: false, button: { text: t('useImage', 'Use this image') } });
    frame.on('select', function () {
      var at = frame.state().get('selection').first();
      at = at ? at.toJSON() : null;
      if (!at || !at.url) return;
      self.canvas.objectChange(obj, t('image', 'Image'), function (o) {
        var img = self.imgOf(o),
          vid = self.videoOf(o);
        if (!img) return;
        img.set('src', at.url);
        img.remove('srcset');
        img.remove('sizes');
        if (at.alt && !img.get('alt')) img.set('alt', at.alt);
        setStyle(img, 'display', null);
        if (vid) vid.parent.detach(vid);
        o.set('data-type', 'img');
      });
      self.render();
    });
    frame.open();
  };
  /** A video file (mp4, webm, ogg, mov) is played by the browser itself; anything else is an embed (iframe) */
  var VIDEO_FILE = /\.(mp4|m4v|webm|ogg|ogv|mov)(\?|#|$)/i;
  Inspector.prototype.setVideo = function (obj, url) {
    var self = this,
      t = this.t.bind(this),
      cv = this.canvas;
    var imgEl = this.imgOf(obj) ? cv.elOf.get(this.imgOf(obj).cid) : null;
    var w = imgEl ? Math.round(imgEl.getBoundingClientRect().width) : 0,
      h = imgEl ? Math.round(imgEl.getBoundingClientRect().height) : 0;
    var file = !!url && VIDEO_FILE.test(url),
      fresh = !!url && !this.videoOf(obj) && !obj.get('data-md');
    cv.history.group(t('video', 'Video'), function () {
      cv.objectChange(
        obj,
        t('video', 'Video'),
        function (o) {
          var img = self.imgOf(o),
            vid = self.videoOf(o),
            area = self.imgArea(o);
          if (!url) {
            if (vid) vid.parent.detach(vid);
            if (img) setStyle(img, 'display', null);
            o.set('data-type', 'img');
            return;
          }
          if (vid && (vid.tag === 'video') !== file) {
            vid.parent.detach(vid);
            vid = null;
          }
          if (!vid) {
            vid = file
              ? new root.PtsEngine.Component('video', [
                  ['class', 'ptsVideoFile'],
                  ['controls', ''],
                  ['playsinline', ''],
                  ['preload', 'metadata'],
                ])
              : new root.PtsEngine.Component('iframe', [
                  ['class', 'ptsVideo'],
                  ['frameborder', '0'],
                  ['webkitallowfullscreen', ''],
                  ['mozallowfullscreen', ''],
                  ['allowfullscreen', ''],
                ]);
            area.append(vid);
          }
          vid.set('src', file ? url : videoSrc(url));
          if (!file) {
            if (w && !vid.get('width')) vid.set('width', String(w));
            if (h && !vid.get('height')) vid.set('height', String(h));
          }
          if (img) setStyle(img, 'display', 'none');
          o.set('data-type', 'video');
        },
        'video',
      );
      // a new video takes the width of the cell at 16:9 (no overflow, the height follows)
      if (fresh) self.setMedia(obj, { r: '16:9' }, t('video', 'Video'));
    });
  };
  Inspector.prototype.imageBody = function (obj) {
    var self = this,
      t = this.t.bind(this),
      cv = this.canvas;
    var img = this.imgOf(obj),
      vid = this.videoOf(obj),
      link = this.imgLink(obj);
    var hasMedia = !!(root.wp && root.wp.media);
    var content =
      this.S(
        t('image', 'Image'),
        (img && img.get('src') ? '<div class="imgprev"><img src="' + esc(img.get('src')) + '" alt=""></div>' : '') +
          this.F(
            '',
            hasMedia
              ? this.btn('<i class="fa fa-picture-o"></i> ' + esc(t('chooseImage', 'Choose an image')), function () {
                  self.chooseImage(obj);
                })
              : '<span class="note">' + esc(t('noMedia', 'The media library is not available for your account.')) + '</span>',
            { full: true, words: 'image media library src' },
          ) +
          this.F(
            t('alt', 'Alt text'),
            this.cTxtF(img ? img.get('alt') || '' : '', function (x) {
              var v = x.value;
              cv.objectChange(obj, t('alt', 'Alt text'), function (o) {
                var i = self.imgOf(o);
                if (i) i.set('alt', v);
              }, 'alt');
            }),
            { words: 'alt image_item_title' },
          ),
        'content',
      ) +
      this.S(
        t('video', 'Video'),
        this.F(
          t('videoUrl', 'YouTube / Vimeo'),
          this.cTxtF(vid ? vid.get('src') || '' : '', function (x) {
            var v = x.value.trim();
            if (v === '' || /^https?:\/\//i.test(v)) {
              x.classList.remove('bad');
              self.setVideo(obj, v);
            } else x.classList.add('bad');
          }, 'https://www.youtube.com/watch?v=…'),
          { words: 'video_link youtube vimeo mp4 file embed iframe', note: t('videoNote', 'A YouTube or Vimeo link, a link to a video file (mp4, webm) or any embed link.') },
        ),
        'content',
      ) +
      this.S(
        t('link', 'Link'),
        this.F(
          t('url', 'URL'),
          this.cTxtF(link ? link.get('href') || '' : '', function (x) {
            var v = x.value.trim();
            if (v === '' || LINK_OK.test(v)) {
              x.classList.remove('bad');
              self.setImgLink(obj, 'href', v, t('link', 'Link'), 'href');
            } else x.classList.add('bad');
          }, 'https://'),
          { words: 'image_item_link href url' },
        ) +
          (link
            ? this.F(
                t('newWindow', 'Open in a new window'),
                this.cSwitch(link.get('target') === '_blank', function (x) {
                  self.setImgLink(obj, 'target', x.checked, t('newWindow', 'Open in a new window'));
                }),
                { words: 'image_item_link_new_wnd' },
              ) +
              this.F(
                'nofollow',
                this.cSwitch(/(^|\s)nofollow(\s|$)/.test(link.get('rel') || ''), function (x) {
                  self.setImgLink(obj, 'rel', x.checked, 'nofollow');
                }),
                { words: 'image_item_link_rel_nofollow' },
              ) +
              this.F(
                t('linkTitle', 'Link title'),
                this.cTxtF(link.get('title') || '', function (x) {
                  self.setImgLink(obj, 'title', x.value, t('linkTitle', 'Link title'), 'title');
                }),
                { words: 'image_item_title' },
              )
            : ''),
        'content',
      );
    var style = this.mediaSec(obj);
    return this.withAdvanced(obj, { tabs: [['content', t('content', 'Content')], ['style', t('style', 'Style')]], body: content + style });
  };

  // ---------------------------------------------------------------- render
  Inspector.prototype.render = function () {
    var sel = this.canvas.sel,
      el = this.o.el;
    this.H = {};
    this.hid = 0;
    var r = sel ? (this.o.other ? this.o.other(sel) : null) : this.tableBody();
    if (!r) r = { head: '', tabs: [], body: '' };
    var key = sel ? sel.type + ':' + (sel.comp && sel.comp.props ? sel.comp.props.kind || '' : '') : 'table';
    var tabs = r.tabs || [];
    var tab = this.tab[key] && tabs.some(function (x) { return x[0] === this.tab[key]; }, this) ? this.tab[key] : tabs[0] ? tabs[0][0] : '';
    this.tab[key] = tab;
    this.key = key;
    var top = el.body.scrollTop;
    var same = this._lastKey === key;
    this._lastKey = key;
    el.head.innerHTML = r.head || '';
    el.tabs.innerHTML = tabs
      .map(function (x) {
        return '<button type="button" role="tab" data-itab="' + esc(x[0]) + '" class="' + (x[0] === tab ? 'on' : '') + '" aria-selected="' + (x[0] === tab) + '">' + esc(x[1]) + '</button>';
      })
      .join('');
    el.tabs.style.display = tabs.length ? '' : 'none';
    el.search.parentNode.style.display = tabs.length ? '' : 'none';
    if (!same) el.search.value = '';
    el.body.innerHTML = r.body || '';
    this.filter();
    if (same) el.body.scrollTop = top;
  };
  Inspector.prototype.filter = function () {
    var el = this.o.el,
      q = (el.search.value || '').trim().toLowerCase(),
      tab = this.tab[this.key];
    $$('.sec', el.body).forEach(function (sec) {
      if (!q) {
        sec.classList.toggle('dim', !!tab && !!sec.getAttribute('data-tab') && sec.getAttribute('data-tab') !== tab);
        $$('.fld', sec).forEach(function (f) {
          f.classList.remove('dim');
        });
        return;
      }
      var any = false;
      $$('.fld', sec).forEach(function (f) {
        var m = (f.getAttribute('data-lbl') || '').indexOf(q) >= 0;
        f.classList.toggle('dim', !m);
        any = any || m;
      });
      sec.classList.toggle('dim', !any);
    });
    el.tabs.style.opacity = q ? '.45' : '';
  };
  Inspector.prototype._bind = function () {
    var self = this,
      el = this.o.el;
    el.search.addEventListener('input', function () {
      self.filter();
    });
    el.tabs.addEventListener('click', function (e) {
      var b = e.target.closest('[data-itab]');
      if (!b) return;
      self.tab[self.key] = b.getAttribute('data-itab');
      $$('[data-itab]', el.tabs).forEach(function (x) {
        x.classList.toggle('on', x === b);
        x.setAttribute('aria-selected', String(x === b));
      });
      el.search.value = '';
      self.filter();
      el.body.scrollTop = 0;
    });
    el.body.addEventListener('input', function (e) {
      var id = e.target.getAttribute('data-h');
      if (!id || !self.H[id]) return;
      if (e.target.getAttribute('data-pair')) {
        $$('[data-h="' + id + '"]', e.target.closest('.ctl')).forEach(function (x) {
          if (x !== e.target) x.value = e.target.value;
        });
      }
      if (e.target.closest('.clr')) {
        $$('[data-h="' + id + '"]', e.target.closest('.clr')).forEach(function (x) {
          if (x === e.target) return;
          if (x.type === 'color') {
            if (/^#[0-9a-f]{3}([0-9a-f]{3})?$/i.test(e.target.value)) x.value = hex6(e.target.value);
          } else x.value = e.target.value;
        });
      }
      if (e.target.type !== 'checkbox' && e.target.tagName !== 'SELECT' && !e.target.hasAttribute('data-change')) self.H[id](e.target);
    });
    el.body.addEventListener('change', function (e) {
      var id = e.target.getAttribute('data-h');
      if (id && self.H[id] && (e.target.type === 'checkbox' || e.target.tagName === 'SELECT' || e.target.hasAttribute('data-change'))) self.H[id](e.target);
    });
    el.body.addEventListener('click', function (e) {
      var b = e.target.closest('[data-hseg]');
      if (b) {
        var id = b.getAttribute('data-hseg');
        $$('[data-hseg="' + id + '"]', el.body).forEach(function (x) {
          x.classList.toggle('on', x === b);
        });
        if (self.H[id]) self.H[id](b);
        return;
      }
      var c = e.target.closest('[data-hc]');
      if (c && self.H[c.getAttribute('data-hc')]) self.H[c.getAttribute('data-hc')](c, e);
    });
  };

  root.PtsInspector = {
    create: function (o) {
      return new Inspector(o);
    },
    styleWith: styleWith,
    hex6: hex6,
    priceHtml: function (v) {
      return Inspector.priceHtml(v);
    },
    starsHtml: function (v) {
      return Inspector.starsHtml(v);
    },
    countdownHtml: function (v) {
      return Inspector.countdownHtml(v);
    },
    meterHtml: function (k, v) {
      return Inspector.meterHtml(k, v);
    },
    wooHtml: function (v) {
      return Inspector.wooHtml(v);
    },
  };
})(window);
