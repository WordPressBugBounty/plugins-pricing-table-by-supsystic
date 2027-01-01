/**
 * Blocks fabric - main object for whole blocks manipulations
 */
function ptsBlockFabric() {
  this._blocks = [];
  this._isSorting = false;
  this._animationSpeed = g_ptsAnimationSpeed;
}
ptsBlockFabric.prototype.addFromHtml = function (blockData, jqueryHtml) {
  var block = this.add(blockData);
  block.setRaw(jqueryHtml);
};
ptsBlockFabric.prototype.add = function (blockData) {
  var blockData = jQuery.extend({}, blockData);
  if (!blockData.original_id) {
    blockData.original_id = blockData.id;
    blockData.id = 0;
  }
  var blockClass = window['ptsBlock_' + blockData.cat_code];
  if (blockClass) {
    var block = new blockClass(blockData);
    var blockIter = this._blocks.push(block);
    block.setIter(blockIter - 1);
    return block;
  } else {
    // console.log('Block Class For ' + blockData.cat_code + ' Not Found!!!');
  }
};
ptsBlockFabric.prototype.getByViewId = function (viewId) {
  if (this._blocks && this._blocks.length) {
    for (var i = 0; i < this._blocks.length; i++) {
      if (this._blocks[i].get('view_id') == viewId) {
        return this._blocks[i];
      }
    }
  }
  return false;
};
/**
 * Base block object - for extending
 * @param {object} blockData all block data from database (block database row)
 */
function ptsBlockBase(blockData) {
  this._data = blockData;
  this._$ = null;
  this._original$ = null;
  this._id = 0;
  this._iter = 0;
  this._elements = [];
  this._animationSpeed = 300;
  this._disableContentChange = false;
  //this._oneTimeElementsInited = false;
}
ptsBlockBase.prototype.get = function (key) {
  return this._data[key];
};
ptsBlockBase.prototype.getParam = function (key) {
  return this._data.params[key] ? this._data.params[key].val : false;
};
ptsBlockBase.prototype.setParam = function (key, value) {
  if (!this._data.params[key]) this._data.params[key] = {};
  this._data.params[key].val = value;
};
ptsBlockBase.prototype.getRaw = function () {
  return this._$;
};
/**
 * Alias for getRaw method
 */
ptsBlockBase.prototype.$ = function () {
  return this.getRaw();
};
ptsBlockBase.prototype.setRaw = function (jqueryHtml) {
  this._$ = jqueryHtml;
  this._resetElements();
  this._initHtml();
  if (this.getParam('font_family')) {
    this._setFont(this.getParam('font_family'));
  }
  // the fonts of a newer template, with their weights (param tpl_fonts); none: nothing is loaded, as before
  if (this.getParam('tpl_fonts')) {
    this._setTplFonts(this.getParam('tpl_fonts'));
  }
};
/**
 * Param tpl_fonts of a template: Google families with weights, "Inter:wght@400;600;700|Fraunces:ital,wght@0,600;1,600"
 * (Google Fonts CSS2 API, display=swap). Anything else in the value is ignored.
 */
ptsBlockBase.prototype._setTplFonts = function (spec) {
  var fam = [],
    first = '';
  String(spec)
    .split('|')
    .slice(0, 4)
    .forEach(function (f) {
      var m = /^([A-Za-z0-9 ]{1,40})(?::((?:ital,)?wght@[0-9;,.]{1,60}))?$/.exec(jQuery.trim(f));
      if (!m) return;
      if (!first) first = m[1];
      fam.push('family=' + encodeURIComponent(m[1]).replace(/%20/g, '+') + (m[2] ? ':' + m[2] : ''));
    });
  if (!fam.length) return;
  var href = 'https://fonts.googleapis.com/css2?' + fam.join('&') + '&display=swap';
  var $link = this._$.find('link.ptsTplFonts');
  if (!$link.length) {
    $link = jQuery('<link class="ptsTplFonts" rel="stylesheet" type="text/css"/>').appendTo(this._$);
  }
  if ($link.attr('href') === href) return;
  var self = this;
  $link.off('load.ptsFont').on('load.ptsFont', function () {
    self._refreshAfterFont(first);
  });
  $link.attr('href', href);
};
ptsBlockBase.prototype._initElements = function () {
  this._initElementsForArea(this._$);
};
ptsBlockBase.prototype._initElementsForArea = function (area) {
  var block = this,
    addedElements = [];
  var initElement = function (htmlEl) {
    var elementCode = jQuery(htmlEl).data('el'),
      elementClass = window['ptsElement_' + elementCode];
    if (elementClass) {
      var newElement = new elementClass(jQuery(htmlEl), block);
      newElement._setCode(elementCode);
      var newIterNum = block._elements.push(newElement);
      addedElements.push(newElement);
      newElement.setIterNum(newIterNum - 1); // newIterNum == new length of _elements array, iterator number for element - is new length - 1
    } else {
      // if (g_ptsEdit)
      // console.log('Undefined Element [' + elementCode + '] !!!');
    }
  };
  jQuery(area)
    .find('.ptsEl')
    .each(function () {
      initElement(this);
    });
  if (jQuery(area).hasClass('ptsEl')) {
    initElement(area);
  }
  this._afterInitElements();
  return addedElements;
};
ptsBlockBase.prototype._afterInitElements = function () {};
ptsBlockBase.prototype._resetElements = function () {
  this._clearElements();
  this._initElements();
};
ptsBlockBase.prototype._clearElements = function () {
  if (this._elements && this._elements.length) {
    for (var i = 0; i < this._elements.length; i++) {
      this._elements[i].destroy();
    }
    this._elements = [];
  }
};
ptsBlockBase.prototype.getElements = function () {
  return this._elements;
};
ptsBlockBase.prototype._initHtml = function () {};
/**
 * ID number in list of canvas elements
 * @param {numeric} iter Iterator - number in all blocks array - for this element
 */
ptsBlockBase.prototype.setIter = function (iter) {
  this._iter = iter;
};
ptsBlockBase.prototype.showLoader = function (txt) {
  var loaderHtml = jQuery('#ptsBlockLoader');
  txt = txt ? txt : loaderHtml.data('base-txt');
  loaderHtml.find('.ptsBlockLoaderTxt').html(txt);
  loaderHtml
    .css({
      height: this._$.height(),
      top: this._$.offset().top,
    })
    .addClass('active');
};
ptsBlockBase.prototype.hideLoader = function () {
  var loaderHtml = jQuery('#ptsBlockLoader');
  loaderHtml.removeClass('active');
};
ptsBlockBase.prototype._setFont = function (fontFamily) {
  var $fontLink = this._getFontLink();
  // If this is not standard font - it should be Google font, so - load it from Google Fonts server here

  if (toeInArrayPts(fontFamily, ptsBuildConst.standardFonts) === false) {
    // Rows are measured again when the font has arrived: a late Google font left the rows uneven until the next resize
    var self = this;
    $fontLink.off('load.ptsFont').on('load.ptsFont', function () {
      self._refreshAfterFont(fontFamily);
    });
    $fontLink.attr({
      href: 'https://fonts.googleapis.com/css?family=' + encodeURIComponent(fontFamily),
      //,	'data-font-family': fontFamily
    });
  }
  this._$.css({
    'font-family': fontFamily,
  });
  this.setParam('font_family', fontFamily);
};
ptsBlockBase.prototype._refreshAfterFont = function (fontFamily) {
  var self = this,
    run = function () {
      if (!self._$ || !self._$.is(':visible') || typeof self._refreshCellsHeight !== 'function') {
        return;
      }
      if (!_ptsIsEditMode() && typeof self._fixResponsive === 'function') {
        self._fixResponsive();
      }
      self._refreshCellsHeight();
    };
  if (document.fonts && typeof document.fonts.load === 'function') {
    document.fonts.load('1em "' + String(fontFamily).replace(/"/g, '') + '"').then(run, run);
  } else {
    setTimeout(run, 100);
  }
};
ptsBlockBase.prototype._getFontLink = function () {
  var $link = this._$.find('link.ptsFont');
  if (!$link.length) {
    $link = jQuery('<link class="ptsFont" rel="stylesheet" type="text/css"/>').appendTo(this._$);
  }
  return $link;
};
ptsBlockBase.prototype.getElementByIterNum = function (iterNum) {
  return this._elements[iterNum];
};
ptsBlockBase.prototype.removeElementByIterNum = function (iterNum) {
  this._elements.splice(iterNum, 1);
  if (this._elements && this._elements.length) {
    for (var i = 0; i < this._elements.length; i++) {
      this._elements[i].setIterNum(i);
    }
  }
};
// ptsBlockBase.prototype.destroyElementByIterNum = function(iterNum, clb) {
// 	this.getElementByIterNum( iterNum ).destroy( clb );	// It will call removeElementByIterNum() inside element destroy method
// };
ptsBlockBase.prototype.destroyElementByIterNum = function (iterNum, clb) {
  var element = this.getElementByIterNum(iterNum);
  if (element) {
    element.destroy(clb); // Pass the callback to destroy
  } else if (clb && typeof clb === 'function') {
    clb(); // If no element, still call callback
  }
};
/**
 * Price table block base class
 */
function ptsBlock_price_table(blockData) {
  this._increaseHoverFontPerc = 20; // Increase font on hover effect, %
  this._$lastHoveredCol = null;
  this._refreshColsBinded = false;
  this._onloadHandle = false;
  this._isAlreadyShowed = false;
  this._isResponsiveDescInit = false;
  ptsBlock_price_table.superclass.constructor.apply(this, arguments);
}
extendPts(ptsBlock_price_table, ptsBlockBase);
ptsBlock_price_table.prototype._getColsContainer = function () {
  return this._$.find('.ptsColsWrapper:first');
};
ptsBlock_price_table.prototype._getCols = function (includeDescCol) {
  return this._getColsContainer().find('.ptsCol' + (includeDescCol ? '' : ':not(.ptsTableDescCol)'));
};
ptsBlock_price_table.prototype._initTooltipsForCells = function () {
  if (this.getParam('disable_custom_tooltip_style') != '1') {
    var $tooltipstedCells = this._$.find('.ptsCell[title], .ptsColFooter[title], .ptsColHeader[title], .ptsColDesc[title]');
    if ($tooltipstedCells && $tooltipstedCells.length) {
      // TODO: Move this to Options and make this part more flexible
      var tooltipsterSettings = {
        contentAsHTML: true,
        interactive: true,
        speed: 250,
        delay: 0,
        animation: 'swing',
        maxWidth: 450,
        position: 'top',
      };
      // the builder's "Tooltips open on" / "Tooltip look" (A2); without them: hover and the classic look, as before
      if (this.getParam('tooltip_trigger') === 'click') tooltipsterSettings.trigger = 'click';
      var look = this.getParam('tooltip_look');
      if (look === 'light' || look === 'dark') tooltipsterSettings.theme = 'tooltipster-default tooltipster-pts-' + look;
      $tooltipstedCells.tooltipster(tooltipsterSettings);

      $tooltipstedCells.each(function () {
        var el = jQuery(this);
        el.attr('data-title', el.attr('title')).removeAttr('title');
      });
    }
  }
};
ptsBlock_price_table.prototype._afterInitElements = function () {
  ptsBlock_price_table.superclass._afterInitElements.apply(this, arguments);
  if (parseInt(this.getParam('enb_hover_animation')) == 1) {
    this._initHoverEffect();
  }
  if (this.getParam('table_align')) this._$.addClass('ptsTableAlign_' + this.getParam('table_align'));
  if (this.getParam('text_align')) this._$.addClass('ptsAlign_' + this.getParam('text_align'));
  if (this.getParam('ajax')) this._$.addClass('ptsAjax_' + this.getParam('ajax'));
  if (!this._disableContentChange) {
    this._refreshCellsHeight();
  }
  if (!this._refreshColsBinded) {
    this._$.bind(
      'ptsBlockContentChanged',
      jQuery.proxy(function () {
        this._refreshCellsHeight();
      }, this)
    );
    this._refreshColsBinded = true;
  }
  if (!_ptsIsEditMode()) {
    // Not for edit mode unfortunatelly ....
    this._initTooltipsForCells();
    /*var $tooltipstedCells = this._$.find('.ptsCell[title], .ptsColFooter[title], .ptsColHeader[title], .ptsColDesc[title]');

    if(this.getParam('disable_custom_tooltip_style') != '1') {
      if($tooltipstedCells && $tooltipstedCells.length) {
        // TODO: Move this to Options and make this part more flexible
        var tooltipsterSettings = {
          contentAsHTML: true
          ,	interactive: true
          ,	speed: 250
          ,	delay: 0
          ,	animation: 'swing'
          ,	maxWidth: 450
          ,	position: 'top'
        };
        $tooltipstedCells.tooltipster( tooltipsterSettings );
      }
    }*/
    var self = this,
      PTS_VISIBLE_SET_HEIGHT_KEY = 'PTS-VISIBLE-SET-HEIGHT-KEY';

    this._fixResponsive();

    jQuery(window).resize(function () {
      if (!self._$.is(':visible')) {
        self._$.data(PTS_VISIBLE_SET_HEIGHT_KEY, false);
      } else {
        self._fixResponsive();
        self._refreshCellsHeight();
      }
    });
    jQuery('.ptsTableFrontedShell .ptsPreDisplayStyle').remove();
    jQuery('.ptsBlock').css({
      opacity: '1',
      visibility: 'visible',
    });
    jQuery(window).on('toggleChangeCellHeight', function () {
      self._refreshCellsHeight();
    });
    jQuery(function () {
      var isEnableLazyLoad = function () {
          return self._$.find('img[data-lazy-src]:not(.lazyloaded)').length > 0;
        },
        checkedLazyLoadLib = false;

      if (isEnableLazyLoad()) {
        checkedLazyLoadLib = true;
      }

      var observer = new MutationObserver(function (mutationsList) {
        for (var mutation of mutationsList) {
          if (mutation.type === 'childList') {
            jQuery(mutation.addedNodes).each(function () {
              if (this.nodeType === 1 && this.nodeName === 'IMG' && self._$ && self._$.get(0) && jQuery.contains(self._$.get(0), this)) {
                if (checkedLazyLoadLib) {
                  var isLoadedImages = true;

                  self._$.find('img[data-lazy-src]').each(function () {
                    var $this = jQuery(this);

                    if (!$this.hasClass('lazyloaded') && !$this.hasClass('lazyload')) {
                      isLoadedImages = false;
                    }
                  });

                  if (isLoadedImages) {
                    checkedLazyLoadLib = false;

                    self._$.find('img[data-lazy-src]').on('load', function () {
                      self._fixResponsive();
                      self._refreshCellsHeight();
                    });
                  }
                }
              }
            });
          }
        }

        if (self._isAlreadyShowed || !self._$) return;

        if (self._$.visible()) {
          self._isAlreadyShowed = true;
          self._fixResponsive();
          self._refreshCellsHeight();
        }
      });

      observer.observe(document.body, {
        childList: true,
        subtree: true,
      });

      self.setCalcWidth();
    });
  } else {
    this.columnChidrensWidthCalc();
  }

  var self = this;

  if (!this._onloadHandle) {
    this._onloadHandle = true;
    jQuery(window).on('load', function () {
      self._refreshCellsHeight();
    });
  }
  if (!_ptsIsEditMode()) {
    this._initLateAlign();
    this._initA11y();
    this._initPay();
    this._initFreeSwitch();
  }
  this._initModern();
};
// A1 (stage 6): without PRO the free front end switches a switch of two options with buttons itself, the same way
// as the PRO front end (replaceToggleHtml, reserveHeights in frontend.pro.tables.js); with PRO it leaves every switch
// to PRO. Switches with more options, radio buttons or a list stay as they are without PRO.
// Security (2027-01-01): the switch writes what its boxes keep into the page, so
// - only the boxes of the printed table are read: the browser's HTML parser copies an unclosed <a>, <b>, <font>… of a
//   post (with all its attributes) into the table that follows it, so a box that is one of these "formatting
//   elements" is never ours (ours are <div>s);
// - what a box keeps is read as the builder writes it (a fixed set of fields, strings only) and goes into the page as
//   nodes built here: the tags, attributes and link protocols the save of a table lets through (reqPts::getAllowedHtml,
//   the site's own lists in window.ptsHtmlRules), links and form addresses only with an allowed protocol, no event
//   handlers, no scripts.
var ptsTogSafe = (function () {
  var set = function (s, o) {
      o = o || {};
      String(s || '')
        .split(/\s+/)
        .forEach(function (k) {
          if (k) o[k.toLowerCase()] = 1;
        });
      return o;
    },
    // the formatting elements of the HTML parser (the only ones it copies)
    COPIED = set('a b big code em font i nobr s small strike strong tt u'),
    // what the save of a table lets through (reqPts::getAllowedHtml of WordPress 7.1, 2027-01-01), and a few more;
    // the page adds the site's own lists (window.ptsHtmlRules)
    TAGS =
      'a abbr acronym address annotation area article aside audio b bdi bdo big blockquote body br button canvas caption center cite code col colgroup data datalist dd del details dfn dialog div dl dt em fieldset figcaption figure font footer form h1 h2 h3 h4 h5 h6 head header hgroup hr html i iframe img input ins kbd label legend li link main map mark math menclose menu merror meter mfrac mi mmultiscripts mn mo mover mpadded mphantom mprescripts mroot mrow ms mspace msqrt mstyle msub msubsup msup mtable mtd mtext mtr munder munderover nav nobr noscript object ol optgroup option output p picture pre progress q rb rp rt rtc ruby s samp search section select semantics small source span strike strong style sub summary sup svg table tbody td template textarea tfoot th thead time title tr track tt u ul var video wbr',
    ATTRS =
      'abbr accent accentunder accept accept-charset accesskey action align allow allowfullscreen alt async autocapitalize autocomplete autofocus autoplay axis bgcolor border cellpadding cellspacing char charoff charset checked cite class clear closedby color cols colspan columnalign columnlines columnspacing columnspan command commandfor content contenteditable controls coords crossorigin data datetime decoding default defer depth dir dirname disabled display displaystyle download draggable encoding enctype enterkeyhint face fence for form formaction formenctype formmethod formnovalidate formtarget frame frameborder framespacing headers height hidden high href hreflang hspace id inputmode integrity ismap kind label lang largeop linethickness list loading longdesc loop low lspace mathbackground mathcolor mathsize mathvariant max maxlength maxsize media method min minlength minsize movablelimits multiple muted name nohref noshade notation novalidate nowrap open optimum pattern placeholder playsinline popover popovertarget popovertargetaction poster preload readonly referrerpolicy rel required resize rev reversed role rowalign rowlines rows rowspacing rowspan rspace rules sandbox scope scriptlevel selected separator shape size sizes slot span spellcheck src srclang srcset start step stretchy style summary symmetric tabindex target title translate type usemap valign value voffset vspace width wrap xml:lang',
    PROTOCOLS = 'http https ftp ftps mailto news irc irc6 ircs gopher nntp feed telnet mms rtsp sms svn tel fax xmpp webcal urn',
    // never, whatever a list says: left out with what is in them
    DROP = set('script base meta embed applet param frame frameset noframes noembed portal xmp plaintext listing'),
    NO_ATTRS = set('srcdoc http-equiv is'),
    NO_PROTOCOLS = set('javascript vbscript livescript mocha data blob filesystem'),
    // attributes with an address: their protocol is checked
    URLS = set('href src action formaction cite poster data background longdesc codebase ping manifest xlink:href'),
    // simple pictures in svg: shapes and gradients (no links, scripts, animations, foreign content or references)
    SVG = set('svg g path circle ellipse line polyline polygon rect title desc defs lineargradient radialgradient stop clippath mask symbol'),
    SVG_ATTRS = set(
      'viewbox fill stroke stroke-width stroke-linecap stroke-linejoin stroke-miterlimit stroke-dasharray stroke-dashoffset fill-rule clip-rule clip-path mask opacity fill-opacity stroke-opacity d cx cy r rx ry x y x1 y1 x2 y2 points transform offset stop-color stop-opacity gradientunits gradienttransform preserveaspectratio focusable xmlns version'
    ),
    FIELDS = ['type', 'd_type', 'html', 'text', 'href', 'style', 'src', 'icon', 'bgcolor', 'bgcolor_to', 'bgcolor_elements'],
    LINK = ['href', 'target', 'rel', 'title'],
    XHTML = 'http://www.w3.org/1999/xhtml',
    SVG_NS = 'http://www.w3.org/2000/svg',
    MATH_NS = 'http://www.w3.org/1998/Math/MathML',
    rules = null,
    inert = null;
  /** The lists: the ones above and the site's own (the save of a table uses the site's WordPress lists) */
  var R = function () {
    if (rules) return rules;
    var site = typeof window.ptsHtmlRules === 'object' && window.ptsHtmlRules ? window.ptsHtmlRules : {};
    rules = {
      tags: set(site.tags, set(TAGS)),
      attrs: set(site.attrs, set(ATTRS)),
      protocols: set(site.protocols, set(PROTOCOLS)),
    };
    Object.keys(DROP).forEach(function (k) {
      delete rules.tags[k];
    });
    Object.keys(NO_PROTOCOLS).forEach(function (k) {
      delete rules.protocols[k];
    });
    return rules;
  };
  var doc = function () {
    if (inert === null) {
      try {
        inert = document.implementation.createHTMLDocument('');
      } catch (e) {
        inert = false;
      }
    }
    return inert;
  };
  /** A link or picture address, or null when its protocol is not allowed (javascript:, data: outside a picture…) */
  var url = function (v, isImg) {
    var s = String(v == null ? '' : v).trim(),
      // browsers ignore spaces and control characters in a protocol
      m = /^([a-z][a-z0-9+.-]*):/i.exec(s.replace(/[\u0000-\u0020\u007f-\u009f]+/g, ''));
    if (!m) return s;
    var p = m[1].toLowerCase();
    if (R().protocols[p]) return s;
    return isImg && p === 'data' && /^data:image\/(png|gif|jpe?g|webp|avif|bmp|svg\+xml)[;,]/i.test(s.replace(/[\u0000-\u0020]+/g, '')) ? s : null;
  };
  /** Entities of a value decoded, as the HTML parser did when the value went into the page inside an attribute */
  var ent = function (v) {
    var s = String(v == null ? '' : v),
      d = s.indexOf('&') < 0 ? null : doc();
    if (!d) return s;
    var box = d.createElement('div');
    box.innerHTML = '<i title="' + s.replace(/"/g, '&quot;') + '"></i>';
    return box.firstChild ? box.firstChild.getAttribute('title') : s;
  };
  var clean = function (node) {
    var r = R();
    Array.prototype.slice.call(node.childNodes).forEach(function (n) {
      if (n.nodeType === 3) return;
      if (n.nodeType !== 1) {
        node.removeChild(n);
        return;
      }
      var tag = String(n.localName || n.nodeName).toLowerCase(),
        ns = n.namespaceURI,
        svg = ns === SVG_NS;
      // html and MathML by the lists; svg only its shapes; anything else (another namespace, a script…) goes
      if ((ns !== XHTML && ns !== MATH_NS && !svg) || (svg ? !SVG[tag] : DROP[tag] || (ns === MATH_NS && !r.tags[tag]))) {
        node.removeChild(n);
        return;
      }
      // an embedded object only as WordPress allows it in a post: a PDF file (else it keeps no address)
      if (ns === XHTML && tag === 'object' && !(String(n.getAttribute('type')).toLowerCase() === 'application/pdf' && /\.pdf([?#]|$)/i.test(String(n.getAttribute('data'))) && url(n.getAttribute('data')))) {
        ['data', 'type', 'codebase', 'classid', 'archive'].forEach(function (k) {
          n.removeAttribute(k);
        });
      }
      clean(n);
      if (tag === 'template' && n.content) clean(n.content);
      if (ns === XHTML && !r.tags[tag]) {
        while (n.firstChild) node.insertBefore(n.firstChild, n);
        node.removeChild(n);
        return;
      }
      Array.prototype.slice.call(n.attributes).forEach(function (a) {
        var name = a.name.toLowerCase(),
          ok = !/^on/.test(name) && !NO_ATTRS[name] && (r.attrs[name] || (svg && SVG_ATTRS[name]) || /^aria-[a-z-]+$/.test(name) || /^data-[a-z0-9_.:-]+$/.test(name));
        // a picture may be a data: image (an img, an image button, a source of a picture, the poster of a video)
        if (ok && URLS[name]) ok = url(a.value, tag === 'img' || tag === 'input' || tag === 'source' || name === 'poster') !== null;
        if (!ok) n.removeAttribute(a.name);
      });
    });
  };
  /** The HTML of a box as nodes of the page, filtered */
  var html = function (h) {
    var out = document.createDocumentFragment(),
      d = doc();
    h = h == null ? '' : String(h);
    if (h === '') return out;
    if (!d) {
      out.appendChild(document.createTextNode(h));
      return out;
    }
    // an inert document: nothing in it runs or loads
    var box = d.createElement('div');
    box.innerHTML = h;
    clean(box);
    Array.prototype.forEach.call(box.childNodes, function (n) {
      out.appendChild(document.importNode(n, true));
    });
    return out;
  };
  return {
    url: url,
    ent: ent,
    html: html,
    /** One box of the printed table (not a copy the parser made of a post's element) */
    own: function (el) {
      return !!el && el.nodeType === 1 && !COPIED[String(el.localName || el.nodeName).toLowerCase()];
    },
    /** The data of a box: the fields the builder writes, strings only */
    data: function (j) {
      var d = {};
      if (!j || typeof j !== 'object') return d;
      FIELDS.forEach(function (k) {
        if (typeof j[k] === 'string' || typeof j[k] === 'number') d[k] = String(j[k]);
      });
      ['type', 'd_type'].forEach(function (k) {
        if (d[k] !== undefined && !/^[\w-]{0,40}$/.test(d[k])) delete d[k];
      });
      if (j.link && typeof j.link === 'object' && !Array.isArray(j.link)) {
        d.link = {};
        LINK.forEach(function (k) {
          if (typeof j.link[k] === 'string' || typeof j.link[k] === 'number') d.link[k] = String(j.link[k]);
        });
      }
      return d;
    },
    /** Sets the content of every element of a jQuery set */
    fill: function ($els, make) {
      $els.each(function () {
        jQuery(this).empty();
        this.appendChild(make());
      });
    },
  };
})();
function ptsTogDecode(raw) {
  var j = '';
  if (typeof raw !== 'string' || raw === '') return {};
  try {
    j = JSON.parse(decodeURIComponent(escape(atob(raw))));
  } catch (e) {
    j = '';
  }
  // tables saved before 1.13 may keep plain JSON
  if (j === '' && raw.charAt(0) === '{') {
    try {
      j = JSON.parse(raw);
    } catch (e) {
      j = '';
    }
  }
  return ptsTogSafe.data(j);
}
function ptsTogButton(ptsEl, d) {
  ptsEl.attr({
    'data-type': 'btn',
    'data-bgcolor': d.bgcolor || '#fff',
    'data-bgcolor-to': d.bgcolor_to || 'txt',
    'data-bgcolor-elements': d.bgcolor_elements || '.ptsEditArea',
  });
  ptsEl.removeAttr('data-icon');
  ptsEl.attr('class', 'ptsEl ptsElInput ptsActBtn');
  ptsTogSafe.fill(ptsEl, function () {
    var a = document.createElement('a');
    a.setAttribute('href', ptsTogSafe.url(ptsTogSafe.ent(d.href)) || '#');
    a.className = 'ptsEditArea ptsInputShell';
    a.setAttribute('style', ptsTogSafe.ent(d.style !== undefined ? d.style : 'color: #fff'));
    a.setAttribute('contenteditable', 'false');
    a.appendChild(ptsTogSafe.html(d.text || ''));
    return a;
  });
}
function ptsTogImage(ptsEl, d) {
  ptsTogSafe.fill(ptsEl, function () {
    var area = document.createElement('div'),
      img = document.createElement('img'),
      top = img,
      l = d.link;
    area.className = 'ptsElArea';
    img.setAttribute('src', ptsTogSafe.url(ptsTogSafe.ent(d.src), true) || '');
    img.setAttribute('style', ptsTogSafe.ent(d.style || ''));
    img.setAttribute('alt', '');
    if (l) {
      top = document.createElement('a');
      top.setAttribute('href', ptsTogSafe.url(ptsTogSafe.ent(l.href)) || '#');
      if (l.target) top.setAttribute('target', ptsTogSafe.ent(l.target));
      if (l.rel) top.setAttribute('rel', ptsTogSafe.ent(l.rel));
      if (l.title) top.setAttribute('title', ptsTogSafe.ent(l.title));
      top.className = 'ptsLink';
      top.appendChild(img);
    }
    area.appendChild(top);
    return area;
  });
}
function ptsTogApply(table, key) {
  table.find('.ptsToggle .ptsTog').each(function () {
    if (!ptsTogSafe.own(this)) return;
    var ptsTog = jQuery(this),
      d = ptsTogDecode(ptsTog.attr('data-toggle-' + key));
    var ptsEl = ptsTog.find('.ptsEl');
    ptsEl.attr('data-el', d.type || ptsEl.attr('data-el'));
    var t = typeof d.d_type == 'undefined' ? d.type : d.d_type;
    switch (t) {
      case 'btn':
        ptsTogButton(ptsEl, d);
        break;
      case 'icon':
      case 'table_cell_icon':
        ptsEl.attr('data-type', 'icon');
        ptsEl.attr('class', 'ptsIcon ptsEl ptsElInput');
        ptsTogSafe.fill(ptsEl, function () {
          return ptsTogSafe.html(d.html);
        });
        if (d.icon) ptsEl.attr('data-icon', d.icon);
        break;
      case 'table_cell_img':
      case 'img':
        ptsEl.attr('data-type', 'img');
        ptsEl.removeAttr('data-icon');
        ptsEl.attr('class', 'ptsEl ptsElImg ptsElWithArea');
        ptsTogImage(ptsEl, d);
        ptsEl.removeAttr('contenteditable');
        break;
      default:
        ptsEl.attr('data-type', 'txt');
        ptsEl.removeAttr('data-icon');
        ptsEl.attr({ class: 'ptsEl mce-content-body', contenteditable: 'false', spellcheck: 'false' });
        ptsTogSafe.fill(ptsEl, function () {
          return ptsTogSafe.html(d.html);
        });
        break;
    }
    if (d.type == 'btn' && d.d_type == 'txt') {
      ptsTogButton(ptsEl, d);
      ptsEl.removeAttr('contenteditable');
    }
    if (d.icon && t !== 'btn' && t !== 'table_cell_txt' && t !== 'table_cell_img' && t !== 'img') ptsEl.attr('data-icon', d.icon);
  });
}
/** "Keep the same height when switching options" (data-same-height="1"): the tallest option of every part */
function ptsTogReserve(table, keys) {
  if (!table.find('.ptsSwitchWrapper').filter('[data-same-height="1"]').length || keys.length < 2 || !table.is(':visible')) return;
  var parts = '.ptsColHeader, .ptsColDesc, .ptsColFooter, .ptsRows > .ptsCell';
  var slots = function ($t) {
    var out = [];
    $t.find('.ptsCol').each(function () {
      var row = 0;
      jQuery(this)
        .find(parts)
        .each(function () {
          var cell = jQuery(this).is('.ptsCell');
          // a row cell by the row it starts on (merged cells, data-span, cover several)
          out.push({ el: this, slot: (cell ? 'cell' : this.className.split(' ')[0]) + ':' + (cell ? row : 0) });
          if (cell) {
            var n = parseInt(this.getAttribute('data-span'), 10);
            row += n > 1 && n < 50 ? n : 1;
          }
        });
    });
    return out;
  };
  table.find(parts).css('min-height', '');
  var probe = table.clone(false);
  probe.find('.ptsSwitchWrapper').attr('data-same-height', '0');
  probe.css({ position: 'absolute', left: '-10000px', top: '0', width: table.outerWidth() + 'px', visibility: 'hidden' });
  probe.insertAfter(table);
  var max = {};
  keys.forEach(function (k) {
    ptsTogApply(probe, k);
    probe.find(parts).css('height', 'auto');
    slots(probe).forEach(function (x) {
      var h = jQuery(x.el).outerHeight();
      if (!max[x.slot] || max[x.slot] < h) max[x.slot] = h;
    });
  });
  probe.remove();
  slots(table).forEach(function (x) {
    if (max[x.slot]) jQuery(x.el).css('min-height', max[x.slot] + 'px');
  });
}
ptsBlock_price_table.prototype._initFreeSwitch = function () {
  if (typeof ptsEnv === 'undefined' || !ptsEnv || ptsEnv.pro || !this._$ || this._$.data('ptsToggleInit')) return;
  var table = this._$.find('.ptsContainer').first();
  var sw = table.find('.ptsSwitchWrapper').first();
  if (!sw.length || sw.attr('data-switch-type') !== 'togglebutton') return;
  var btns = sw.find('.ptsSwitchButton[data-key]');
  if (btns.length !== 2) return;
  this._$.data('ptsToggleInit', 'free');
  var self = this,
    keys = btns
      .map(function () {
        return this.getAttribute('data-key');
      })
      .get();
  var reserve = function () {
    ptsTogReserve(table, keys);
    self._refreshCellsHeight();
  };
  sw.on('click', '.ptsSwitchButton[data-key]', function () {
    var el = jQuery(this),
      key = el.attr('data-key');
    if (!key || el.hasClass('selected')) return;
    var all = sw.find('.ptsSwitchButton[data-key]'),
      one = 100 / all.length,
      cur = all.filter('.selected'),
      onColor = cur.length ? cur[0].style.color : '',
      offColor = el[0].style.color;
    cur.removeClass('selected').css('color', offColor);
    el.addClass('selected').css('color', onColor);
    sw.find('.ptsSwitchButtonBackground').css({ left: all.index(el) * one + '%', width: one + '%' });
    sw.attr('data-old-key', key);
    ptsTogApply(table, key);
    reserve();
    jQuery(window).trigger('toggleChangeCellHeight');
  });
  if (sw.attr('data-same-height') === '1') {
    reserve();
    jQuery(window).on('load', reserve);
    var t = null;
    jQuery(window).on('resize', function () {
      clearTimeout(t);
      t = setTimeout(reserve, 250);
    });
  }
};
/** The first line of the text of an element: up to the first <br> or the end of the first block with text */
function ptsFirstLine(el) {
  var out = '',
    done = false;
  (function walk(n) {
    for (var c = n ? n.firstChild : null; c && !done; c = c.nextSibling) {
      if (c.nodeType === 3) out += c.nodeValue;
      else if (c.nodeType === 1) {
        if (c.tagName === 'BR') {
          if (jQuery.trim(out)) done = true;
          continue;
        }
        var block = /^(P|DIV|H[1-6]|LI|UL|OL|TABLE|TR)$/.test(c.tagName);
        if (block && jQuery.trim(out)) {
          done = true;
          break;
        }
        walk(c);
        if (block && jQuery.trim(out)) done = true;
      }
    }
  })(el);
  return jQuery.trim(out.replace(/\s+/g, ' '));
}
// Modern layout, phone layouts Labels and Tabs (stage 6 items 6, 7; A8): Labels copies the row names of the
// description column into data-pts-label of every row cell (shown by the table css where the place is narrow); Tabs
// puts a tab for every plan before the plans (shown there too), the "Most popular" plan first open.
ptsBlock_price_table.prototype._initModern = function () {
  if (!this._isModern() || !this._$) return;
  var self = this,
    mode = this.getParam('phone_layout');
  var $plans = this._$.find('.ptsColsWrapper > .ptsCol:not(.ptsTableDescCol)');
  if (mode === 'labels') {
    var names = [];
    this._$.find('.ptsColsWrapper > .ptsTableDescCol').first().find('.ptsRows .ptsCell').each(function () {
      names.push(jQuery.trim(jQuery(this).text()).replace(/\s+/g, ' ').slice(0, 80));
    });
    $plans.each(function () {
      jQuery(this).find('.ptsRows .ptsCell').each(function (i) {
        if (names[i]) this.setAttribute('data-pts-label', names[i]);
        else this.removeAttribute('data-pts-label');
      });
    });
    return;
  }
  if (mode !== 'tabs' || !$plans.length) return;
  var $wrap = this._$.find('.ptsColsWrapper').first();
  $wrap.prev('.ptsModernTabs').remove();
  var bar = jQuery('<div class="ptsModernTabs" role="tablist"></div>');
  var open = $plans.filter('[data-featured="1"]').first();
  if (!open.length) open = $plans.first();
  var show = function ($p) {
    $plans.removeClass('ptsModernOn');
    $p.addClass('ptsModernOn');
    bar.children().each(function (i) {
      var on = $plans.get(i) === $p.get(0);
      jQuery(this).toggleClass('ptsModernTabOn', on).attr({ 'aria-selected': on ? 'true' : 'false', tabindex: on ? '0' : '-1' });
    });
  };
  $plans.each(function (i) {
    var $p = jQuery(this),
      name = ptsFirstLine($p.find('.ptsColHeader').get(0)).slice(0, 40) || String(i + 1);
    jQuery('<button type="button" class="ptsModernTab" role="tab"></button>')
      .text(name)
      .on('click', function () {
        show($p);
        self._refreshCellsHeight();
      })
      .on('keydown', function (e) {
        var d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
        if (!d) return;
        e.preventDefault();
        var n = (i + d + $plans.length) % $plans.length;
        bar.children().eq(n).trigger('click').focus();
      })
      .appendTo(bar);
  });
  bar.insertBefore($wrap);
  show(open);
};
// Payment buttons (stage 6 item 15): a WooCommerce button (data-pay="woo") while WooCommerce is off opens its fallback
// link, or is hidden when it has none; again after the switch changes the option (its link comes back then)
ptsBlock_price_table.prototype._initPay = function () {
  if (this._payInited || !this._$ || typeof ptsEnv === 'undefined' || !ptsEnv || ptsEnv.woo) return;
  this._payInited = true;
  var self = this;
  var run = function () {
    var n = 0;
    self._$.find('.ptsActBtn[data-pay="woo"]').each(function () {
      var fb = this.getAttribute('data-pay-fallback') || '',
        a = this.tagName === 'A' ? this : this.querySelector('a');
      if (fb && /^(https?:\/\/|\/|#)/i.test(fb)) {
        if (a) a.setAttribute('href', fb);
      } else if (this.style.display !== 'none') {
        this.style.display = 'none';
        n++;
      }
    });
    if (n) self._refreshCellsHeight();
  };
  run();
  // the PRO switch draws the button again from its option (also right after it starts): run again then, and a click
  // always goes to the fallback link
  setTimeout(run, 0);
  jQuery(window).on('load', run);
  jQuery(window).on('toggleChangeCellHeight', function () {
    setTimeout(run, 0);
  });
  this._$.on('click', '.ptsActBtn[data-pay="woo"] a', function (e) {
    var b = jQuery(this).closest('.ptsActBtn').get(0),
      fb = b ? b.getAttribute('data-pay-fallback') || '' : '';
    if (fb && /^(https?:\/\/|\/|#)/i.test(fb)) this.setAttribute('href', fb);
    else e.preventDefault();
  });
};
// Accessibility on the site (stage 6 item 13 / A3), added while the page runs so the saved tables and their look stay
// as they are, with any PRO version: check and cross icons are read as "Included" / "Not included", other icons are
// skipped; the toggle-button switch is a radio group that works with the keyboard (Enter, Space, arrows), the
// dropdown and the radio buttons get names. The click still goes to the PRO front end.
ptsBlock_price_table.prototype._initA11y = function () {
  if (this._a11yInited || !this._$ || !this._$.get(0)) return;
  this._a11yInited = true;
  var self = this,
    T = typeof ptsA11y !== 'undefined' && ptsA11y ? ptsA11y : {};
  // Font Awesome 4.7 and 6 names
  var YES = /(^|\s)fa-(check|check-circle|check-circle-o|check-square|check-square-o|circle-check|square-check|check-double)(\s|$)/,
    NO = /(^|\s)fa-(times|close|remove|times-circle|times-circle-o|ban|minus-circle|xmark|circle-xmark|square-xmark|rectangle-xmark|circle-minus)(\s|$)/;
  var icons = function () {
    self._$.find('.ptsIcon, .ptsStars i').each(function () {
      if (this.tagName === 'I') return void this.setAttribute('aria-hidden', 'true');
      if ((this.textContent || '').trim() !== '') return;
      var i = this.querySelector('[class*="fa-"]'),
        name = ' ' + (this.getAttribute('data-icon') || '') + ' ' + (i ? i.className : '') + ' ';
      if (YES.test(name) || NO.test(name)) {
        this.setAttribute('role', 'img');
        this.setAttribute('aria-label', YES.test(name) ? T.yes || 'Included' : T.no || 'Not included');
        this.removeAttribute('aria-hidden');
      } else {
        this.setAttribute('aria-hidden', 'true');
        this.removeAttribute('role');
        this.removeAttribute('aria-label');
      }
    });
  };
  // star ratings of the builder (A5): "Rated 4.5 out of 5"
  var stars = function () {
    self._$.find('.ptsStars[data-rating]').each(function () {
      var r = this.getAttribute('data-rating'),
        of = this.getAttribute('data-of') || '5';
      this.setAttribute('role', 'img');
      this.setAttribute('aria-label', (T.rated || 'Rated %1$s out of %2$s').replace('%1$s', r).replace('%2$s', of));
    });
  };
  icons();
  stars();
  // the PRO switch draws the boxes of the option again when it starts: once more after it
  setTimeout(function () {
    icons();
    stars();
  }, 0);
  jQuery(window).on('load', function () {
    icons();
    stars();
  });
  jQuery(window).on('toggleChangeCellHeight', function () {
    setTimeout(function () {
      icons();
      stars();
    }, 0);
  });
  var sw = this._$.find('.ptsSwitchWrapper').add(this._$.closest('.ptsContainer').find('.ptsSwitchWrapper')).first();
  if (!sw.length) return;
  var head = sw.find('.ptsSwitchHeader').first(),
    name = (head.text() || '').trim() || T.switchName || 'Billing period';
  sw.find('select').attr('aria-label', name);
  sw.find('input[type=radio]').each(function () {
    var n = this.nextSibling,
      txt = n && n.nodeType === 3 ? n.nodeValue.trim() : '';
    if (txt) this.setAttribute('aria-label', txt);
  });
  var box = sw.find('.ptsSwitchContent');
  if (!box.length) return;
  box.attr({ role: 'radiogroup', 'aria-label': name });
  var mark = function () {
    var btns = box.find('.ptsSwitchButton[data-key]'),
      any = btns.filter('.selected').length > 0;
    btns.each(function (i) {
      var on = jQuery(this).hasClass('selected');
      this.setAttribute('role', 'radio');
      this.setAttribute('aria-checked', on ? 'true' : 'false');
      this.setAttribute('tabindex', on || (!any && i === 0) ? '0' : '-1');
    });
  };
  mark();
  box.on('click', '.ptsSwitchButton', function () {
    setTimeout(mark, 0);
  });
  box.on('keydown', '.ptsSwitchButton[data-key]', function (e) {
    var btns = box.find('.ptsSwitchButton[data-key]'),
      i = btns.index(this),
      k = e.key,
      to = -1;
    if (k === 'Enter' || k === ' ' || k === 'Spacebar') {
      e.preventDefault();
      jQuery(this).trigger('click');
      return;
    }
    if (k === 'ArrowRight' || k === 'ArrowDown') to = (i + 1) % btns.length;
    else if (k === 'ArrowLeft' || k === 'ArrowUp') to = (i - 1 + btns.length) % btns.length;
    else if (k === 'Home') to = 0;
    else if (k === 'End') to = btns.length - 1;
    if (to < 0) return;
    e.preventDefault();
    btns.eq(to).trigger('click');
    setTimeout(function () {
      mark();
      btns.get(to).focus();
    }, 0);
  });
};
// Rows stay aligned when the layout changes after the first paint: web fonts that arrive late, images that load late
// (lazy ones too), a container that changes width without a window resize (tabs, sidebars). Heights only; while the
// table is hidden nothing is measured.
ptsBlock_price_table.prototype._initLateAlign = function () {
  if (this._lateAlignInited || !this._$ || !this._$.get(0)) return;
  this._lateAlignInited = true;
  var self = this,
    el = this._$.get(0),
    timer = null;
  var run = function () {
    clearTimeout(timer);
    timer = setTimeout(function () {
      if (self._$ && self._$.is(':visible')) self._refreshCellsHeight();
    }, 60);
  };
  if (document.fonts && document.fonts.ready && typeof document.fonts.ready.then === 'function') {
    document.fonts.ready.then(run, function () {});
    if (typeof document.fonts.addEventListener === 'function') document.fonts.addEventListener('loadingdone', run);
  }
  el.addEventListener(
    'load',
    function (e) {
      if (e.target && (e.target.tagName === 'IMG' || e.target.tagName === 'IFRAME')) run();
    },
    true
  );
  // a video file knows its size once its first data arrives
  el.addEventListener(
    'loadedmetadata',
    function (e) {
      if (e.target && e.target.tagName === 'VIDEO') run();
    },
    true
  );
  if (typeof window.ResizeObserver === 'function') {
    var lastW = null;
    new ResizeObserver(function (entries) {
      var w = Math.round(entries[0].contentRect.width);
      if (lastW !== null && w !== lastW && w > 0) run();
      lastW = w;
    }).observe(el);
  }
};
ptsBlock_price_table.prototype._initHoverEffect = function () {
  // if(_ptsIsEditMode()) {
  // 	this.setParam('enb_hover_animation', 1);
  // 	return;
  // }

  if (parseInt(this.getParam('enb_hover_animation')) == 1) {
    var $cols = this._getCols(),
      self = this;
    $cols
      .mouseenter((e) => {
        self._increaseHoverFont(jQuery(e.currentTarget));
      })
      .mouseleave((e) => {
        self._backHoverFont(jQuery(e.currentTarget));
      })
      .mouseover((e) => {
        self._increaseHoverFont(jQuery(e.currentTarget));
      })
      .mouseout((e) => {
        self._backHoverFont(jQuery(e.currentTarget));
      });
  }
};
ptsBlock_price_table.prototype._increaseHoverFont = function ($col) {
  var self = this;
  if (_ptsIsEditMode()) return; // Not for edit mode unfortunatelly ....
  var $descCell = $col.find('.ptsColDesc');
  $col.height($col.height()); // Reset height on frontend.tables.js (listeners: window resize)
  $descCell.find('span').each(function () {
    var newFontSize = jQuery(this).data('new-font-size');
    if (!newFontSize) {
      var prevFontSize = jQuery(this).css('font-size'),
        fontUnits = prevFontSize.replace(/\d+/, ''),
        fontSize = parseInt(str_replace(prevFontSize, fontUnits, ''));
      if (fontSize && fontUnits) {
        newFontSize = Math.ceil(fontSize + (self._increaseHoverFontPerc * fontSize) / 100);
        jQuery(this).data('prev-font-size', prevFontSize).data('font-units', fontUnits).data('new-font-size', newFontSize);
      }
    }
    if (newFontSize) {
      jQuery(this).css('font-size', newFontSize + jQuery(this).data('font-units'));
    }
  });

  if (this.getParam('is_horisontal_row_type') != '1') {
    if (!$descCell.attr('data-prev-height')) {
      var descHeight = $descCell.outerHeight();
      $descCell.attr('data-prev-height', descHeight);
    } else {
      descHeight = $descCell.attr('data-prev-height');
    }
    $descCell.css({
      'min-height': descHeight,
      height: 'auto',
    });
  }

  $col.addClass('hover');
  if (_ptsIsEditMode()) {
    setTimeout(function () {
      var colElement = self.getElementByIterNum($col.data('iter-num'));
      if (colElement) {
        colElement.repositeMenu();
      }
    }, g_ptsHoverAnim); // 300 - standard animation speed
  }
};
ptsBlock_price_table.prototype._backHoverFont = function ($col) {
  if (_ptsIsEditMode()) return; // Not for edit mode unfortunatelly ....
  $col.removeClass('hover');
  var $descCell = $col.find('.ptsColDesc');
  $descCell.find('span').each(function () {
    var prevFontSize = jQuery(this).data('prev-font-size');
    if (prevFontSize) {
      jQuery(this).css('font-size', prevFontSize);
    }
  });
  setTimeout(function () {
    $descCell.outerHeight($descCell.data('prev-height'));
  }, 300); // time is set in css styles, but it always is something around 300ms
};
ptsBlock_price_table.prototype._disableHoverEffect = function ($cols) {
  if (_ptsIsEditMode()) return; // Not for edit mode unfortunatelly ....
  $cols = $cols ? $cols : this._getCols();
  //$cols.unbind('hover.animation');
};
ptsBlock_price_table.prototype.getColSelectors = function () {
  return {
    header: { sel: '.ptsColHeader' },
    desc: { sel: '.ptsColDesc' },
    rows: { sel: '.ptsRows' },
    cells: { sel: '.ptsCell' },
    footer: { sel: '.ptsColFooter' },
  };
};
ptsBlock_price_table.prototype.getMaxColsSizes = function (widthDesc) {
  var $cols = this._getCols(widthDesc),
    sizes = this.getColSelectors();

  $cols.each(function () {
    //fix effects from bug with large min-height in frontend #266
    jQuery(this).css({ 'min-height': 'auto' });
    for (var key in sizes) {
      if (key == 'rows') continue;
      var $entity = jQuery(this).find(sizes[key].sel);
      if ($entity && $entity.length) {
        if (key == 'cells') {
          if (!sizes[key].height) sizes[key].height = [];
          var cellNum = 0;
          $entity.each(function () {
            var prevHeight = jQuery(this).outerHeight();

            jQuery(this).css('height', 'auto');
            var height = jQuery(this).outerHeight();

            if (!sizes[key].height[cellNum] || sizes[key].height[cellNum] < height) {
              sizes[key].height[cellNum] = height;
            }
            //jQuery(this).outerHeight( prevHeight );
            cellNum++;
          });
        } else {
          var prevHeight = $entity.outerHeight();

          $entity.css('height', 'auto');
          var height = $entity.outerHeight();

          if (!sizes[key].height || sizes[key].height < height) {
            sizes[key].height = height;
          }
          $entity.outerHeight(prevHeight);
        }
      }
    }
  });
  return sizes;
};
ptsBlock_price_table.prototype.getColumnWithInfo = function (strWidthAttr) {
  var trimAttr = strWidthAttr.trim();
  var number = trimAttr.match('\\d+');
  var isPerc = trimAttr.match('%');
  var isPx = trimAttr.match('\\d+');
  if (number === null || (isPerc === null && isPx === null)) {
    return null;
  }
  return new Object({
    num: number.length && number.length > 0 && !isNaN(parseInt(number[0])) ? parseInt(number[0]) : null,
    isPerc: isPerc === null ? false : true,
  });
};
ptsBlock_price_table.prototype.setColsWidth = function (width, perc) {
  var thatObj = this;
  if (thatObj.getParam('is_horisontal_row_type') != '1') {
    if (this.getParam('dsbl_responsive') === '1') {
      var tableWidth = this._$.width(),
        fixedValueTableWidth = this._$.width(),
        $cols = this._getCols(true),
        notSettedColumnWidthArr = new Array();
      $cols.each(function () {
        var col1 = jQuery(this);
        if (col1.length > 0 && col1[0].style && col1[0].style.width) {
          var colWidthObj = thatObj.getColumnWithInfo(col1[0].style.width);
          if (colWidthObj && 'num' in colWidthObj && 'isPerc' in colWidthObj) {
            var calcColWidth = 0;
            if (colWidthObj.isPerc) {
              calcColWidth = (fixedValueTableWidth * colWidthObj.num) / 100;
            } else {
              calcColWidth = colWidthObj.num;
            }
            var colPdL = parseFloat(col1.css('padding-left')),
              colPdR = parseFloat(col1.css('padding-right')),
              colMgL = parseFloat(col1.css('margin-left')),
              colMgR = parseFloat(col1.css('margin-right')),
              colSumMarginPadding = 0;
            if (!isNaN(colPdL)) {
              colSumMarginPadding += colPdL;
            }
            if (!isNaN(colPdR)) {
              colSumMarginPadding += colPdR;
            }
            if (!isNaN(colMgL)) {
              colSumMarginPadding += colMgL;
            }
            if (!isNaN(colMgR)) {
              colSumMarginPadding += colMgR;
            }
            tableWidth -= calcColWidth;
            calcColWidth = Math.floor(calcColWidth - colSumMarginPadding);
            if (calcColWidth < 0) {
              calcColWidth = 0;
            }
            col1.width(calcColWidth);
          } else {
            notSettedColumnWidthArr[notSettedColumnWidthArr.length] = col1;
          }
        } else {
          notSettedColumnWidthArr[notSettedColumnWidthArr.length] = col1;
        }
      });
      if (tableWidth > 0 && notSettedColumnWidthArr.length > 0) {
        var calcWidthForNsCol = Math.round(tableWidth / notSettedColumnWidthArr.length);
        for (var oneNsColumn in notSettedColumnWidthArr) {
          // set width for Other columns
          notSettedColumnWidthArr[oneNsColumn].width(calcWidthForNsCol);
        }
      }
    } else {
      width = parseFloat(width);
      if (width) {
        if (!perc) {
          this.setParam('col_width', width);
        }
        var $cols = this._getCols(true);
        if (perc) {
          width += '%';
        } else {
          width += 'px';
        }
        $cols.css({
          width: width,
        });
      }
    }
  } else {
    this.columnChidrensWidthCalc();
  }
};
ptsBlock_price_table.prototype.columnChidrensWidthCalc = function () {
  if (this.getParam('is_horisontal_row_type') != '1') {
    return;
  }
  // only for HORIZONTAL ROW
  var $cols = this._getCols(true);
  $cols.each(function (ind, oneCol) {
    var currColumn = jQuery(oneCol),
      emptyChilds = currColumn.find('.ptsTableElementContent').children(':not(:has(">div")):not(".ptsColBadge")'),
      level1Childs = currColumn.find('.ptsTableElementContent').children(':has(">div"):not(".ptsColBadge")'),
      level1ChildRows = currColumn.find('.ptsTableElementContent').children('.ptsRows'),
      level2ChildRows = level1ChildRows.children(),
      allChildCount = level1Childs.length,
      level2ChildCount = 1;

    if (level1ChildRows.length > 0 && level2ChildRows.length > 0) {
      allChildCount += level2ChildRows.length - 1;
      level2ChildCount = level2ChildRows.length;
    }
    //
    emptyChilds.css({
      width: '0%',
      margin: '0',
      padding: '0',
    });
    var oneChildWidth = Math.floor(95 / allChildCount);

    level1Childs.css('width', oneChildWidth + '%');
    var widthInPixel = level1Childs.css('width');
    level1ChildRows.css('width', level2ChildCount * oneChildWidth + 2 + '%');
    level2ChildRows.css('width', widthInPixel);
  });
};
ptsBlock_price_table.prototype.checkColWidthPerc = function () {
  if (this.getParam('calc_width') === 'table') {
    this.setColWidthPerc();
  }
};
ptsBlock_price_table.prototype.setColWidthPerc = function () {
  var $cols = this._getCols(parseInt(this.getParam('enb_desc_col')));
  // a plan hidden on this width ("Shown on" of the builder: data-hide-on) leaves its width to the others; other
  // plans count as before
  var $shown = $cols.filter(function () {
    return !(this.hasAttribute('data-hide-on') && jQuery(this).css('display') === 'none');
  });
  this.setColsWidth(100 / ($shown.length || $cols.length), true);
};
ptsBlock_price_table.prototype.setTableWidth = function (width, measure) {
  if (width && parseInt(width)) {
    width = parseInt(width);
    this.setParam('table_width', width);
  } else {
    width = this.getParam('table_width');
  }
  if (measure) {
    this.setParam('table_width_measure', measure);
  } else {
    measure = this.getParam('table_width_measure');
  }
  this._$.width(width + measure);
};
ptsBlock_price_table.prototype.setTableVertPadding = function (padding, measure) {
  if (padding && parseInt(padding)) {
    padding = parseInt(padding);
    this.setParam('vert_padding', padding);
  } else {
    padding = this.getParam('vert_padding');
  }
  if (measure) {
    this.setParam('vert_padding_measure', measure);
  } else {
    measure = this.getParam('vert_padding_measure');
  }
  this._$.find('.ptsCol').css('paddingBottom', padding + 'px');
};
ptsBlock_price_table.prototype.setCalcWidth = function (type) {
  if (type) {
    this.setParam('calc_width', type);
  } else {
    type = this.getParam('calc_width');
  }
  switch (type) {
    case 'table':
      this.setTableWidth();
      this.setColWidthPerc();
      break;
    case 'col':
      var enb_desc_col = this.getParam('enb_desc_col') != 0 ? true : false;
      this._$.width(this._getCols(enb_desc_col).length * this.getParam('col_width'));
      this.setColsWidth(this.getParam('col_width'));
      break;
  }
};
/** No two shown columns side by side (the modern layout's phone layouts other than Swipe) */
ptsBlock_price_table.prototype._colsStacked = function ($cols) {
  var tops = [];
  $cols.each(function () {
    if (this.offsetWidth && this.offsetHeight) tops.push(Math.round(this.getBoundingClientRect().top));
  });
  for (var i = 0; i < tops.length; i++) {
    for (var j = i + 1; j < tops.length; j++) {
      if (Math.abs(tops[i] - tops[j]) < 2) return false;
    }
  }
  return true;
};
ptsBlock_price_table.prototype._isModern = function () {
  return this.getParam('modern_layout') == '1' && this.getParam('is_horisontal_row_type') != '1';
};
ptsBlock_price_table.prototype._fixResponsive = function () {
  // modern layout (builder, stage 6): the css of the table lays the plans out; nothing is counted or cloned here
  if (this._isModern()) {
    this._$.removeClass('ptsBlockMobile');
    return;
  }
  if (this.getParam('is_horisontal_row_type') == '1') {
    var $parent = this._$.parents('.ptsTableFrontedShell:first').parent(),
      parentWidth = $parent.width();

    if (jQuery(window).width() < 600) {
      $parent.addClass('ptsResponcive');
    } else {
      $parent.removeClass('ptsResponcive');
    }
    // The row widths are set in px from the width at start: after a resize (window, phone turned) they were kept,
    // so the rows no longer fitted (the last one went to a new line). Set again for the new width, as on a fresh load.
    this.columnChidrensWidthCalc();
    return;
  }
  var $parent = this._$.parents('.ptsTableFrontedShell:first').parent(),
    parentWidth = $parent.width(),
    widthMeasure = this.getParam('table_width_measure'),
    calcWidth = this.getParam('calc_width'),
    includeDesc = parseInt(this.getParam('enb_desc_col')),
    $cols = this._getCols(includeDesc),
    actualTblWidth = this._$.width(),
    criticalColWidth = isNaN(parseInt(this.getParam('resp_min_col_width'))) ? 150 : parseInt(this.getParam('resp_min_col_width')),
    dsblResponsive = parseInt(this.getParam('dsbl_responsive'));
  this._$.removeClass('ptsBlockMobile');
  switch (calcWidth) {
    case 'table':
      switch (widthMeasure) {
        case '%':
          var self = this,
            removeOtherDescCol = function () {
              if (!dsblResponsive && !_ptsIsEditMode() && self._$.find('.ptsTableDescCol').length > 1 && includeDesc) {
                var $descCols = self._$.find('.ptsTableDescCol'),
                  firstCol = false;

                $descCols.each(function () {
                  var $this = jQuery(this);
                  if (!firstCol) {
                    firstCol = true;
                    return;
                  }
                  $this.remove();
                });
              }
            };

          //removeOtherDescCol();

          $cols = this._getCols(includeDesc);
          // There can be several desc cols - exclude those invalid numbers
          var descColNum = $cols.filter('.ptsTableDescCol').length;

          var colsNum = $cols.length - (descColNum > 1 ? descColNum - 1 : 0),
            currWidth = actualTblWidth / colsNum;

          if (currWidth <= criticalColWidth && !dsblResponsive) {
            $cols.css('width', '100%');

            if (!_ptsIsEditMode() && includeDesc) {
              var $descColumn = this._$.find('.ptsTableDescCol').first(),
                $columns = this._$.find('.ptsCol:not(.ptsTableDescCol)'),
                firstCol = false;
              removeOtherDescCol();

              var i = 0;
              $columns.each(function () {
                var $this = jQuery(this);

                if (!firstCol) {
                  firstCol = true;
                  return;
                }

                i++;
                var $descClone = $descColumn.clone();
                $descClone
                  .find('.tooltipstered[data-title]')
                  .removeClass('tooltipstered')
                  .each(function () {
                    var el = jQuery(this);
                    el.attr('title', el.attr('data-title')).removeAttr('data-title');
                  });
                $descClone.insertBefore($this);
              });
              this._initTooltipsForCells();

              this._isResponsiveDescInit = true;
              this._$.find('.ptsCol').css('width', '50%');
            }

            this._$.addClass('ptsBlockMobile');
            this.setParam('went_to_responsive', 1);
          } else {
            removeOtherDescCol();
            if (this.getParam('went_to_responsive')) {
              this.setColWidthPerc();
              this.setParam('went_to_responsive', 0);
            }
          }
          break;
        case 'px':
          if (actualTblWidth > parentWidth) {
            this.setParam('went_to_responsive', this.getParam('table_width'));
            this.setTableWidth(100, '%'); // make it 100% in this case
            this._fixResponsive(); // Repeat - to check case '%':
          } else if (this.getParam('went_to_responsive')) {
            this.setTableWidth(this.getParam('went_to_responsive'), 'px'); // Back to px width
            this.setParam('went_to_responsive', 0);
          }
          break;
      }
      break;
    case 'col':
      var colsNum = $cols.length,
        currWidth = parseFloat(this.getParam('col_width'));
      if (currWidth * colsNum >= parentWidth) {
        this.setParam('went_to_responsive', currWidth);
        this.setParam('table_width', 100); // Set table width to 100%
        this.setParam('table_width_measure', '%');
        this.setCalcWidth('table');
        this._fixResponsive(); // Repeat - to check case '%':
      } else if (this.getParam('went_to_responsive')) {
        this.setCalcWidth('col');
        this.setParam('col_width', this.getParam('went_to_responsive')); // Back to px width
        this.setParam('went_to_responsive', 0);
      }
      break;
  }
};
ptsBlock_price_table.prototype._refreshCellsHeight = function () {
  // Really important  - keep all this functionality as light as possible, as it can slow down whole builder work
  var $cols = this._getCols(true),
    self = this,
    sizes = this.getMaxColsSizes(true);
  // merged cells (data-span, builder A4): the row cells are aligned by the rows they cover; tables without them as before
  var spans = this.getParam('is_horisontal_row_type') != '1' && this._$ && this._$.find('.ptsRows > .ptsCell[data-span]').length > 0;
  // modern layout (builder): where the plans stand one under another (phone layouts Stack, Labels, Tabs) every plan
  // keeps its own heights; rows aligned with plans that are not beside it only left empty space
  if (this._isModern() && this._colsStacked($cols)) {
    $cols.each(function () {
      for (var k in sizes) jQuery(this).find(sizes[k].sel).css('height', 'auto');
    });
    this._switchRoom();
    return;
  }

  $cols.each(function () {
    for (var key in sizes) {
      var $entity = jQuery(this).find(sizes[key].sel);
      if (self.getParam('is_horisontal_row_type') == '1') {
        $entity.css({ height: 'auto' });
      } else {
        if (key == 'rows') {
          $entity.css({ height: 'auto' });
          continue;
        }
        if (key == 'cells' && spans) continue;
        if ($entity && $entity.length) {
          if (key == 'cells') {
            var cellNum = 0;
            $entity.each(function () {
              jQuery(this).css('height', sizes[key].height[cellNum]);
              cellNum++;
            });
          } else {
            $entity.outerHeight(sizes[key].height);

            if ($entity.outerHeight() != sizes[key].height) {
              $entity.css('height', sizes[key].height);
            }
          }
        }
      }
    }
  });
  if (spans) this._alignSpanCells($cols);
  this._switchRoom();
};
/**
 * The switch above the plans gets room for what rises above them: the headers of Carmen and Danskin
 * (.ptcHeaderWrapper, top: -55px) or a badge over the top covered the switch. Measured after every layout (the
 * height of the headers changes with the width); only the space under the switch changes, and only on tables where
 * something rises into it.
 */
ptsBlock_price_table.prototype._switchRoom = function () {
  if (!this._$ || !window.getComputedStyle) return;
  var cw = this._$.find('.ptsColsWrapper')[0];
  var sw = this._$.find('.ptsSwitchWrapper').add(this._$.closest('.ptsContainer').find('.ptsSwitchWrapper')).first()[0];
  if (!cw || !sw) return;
  if (sw.__ptsMb === undefined) sw.__ptsMb = sw.style.marginBottom || '';
  sw.style.marginBottom = sw.__ptsMb;
  var sr = sw.getBoundingClientRect(),
    top = cw.getBoundingClientRect().top;
  // the top of the plans themselves: floated plans leave their wrapper without height, at the top of the switch
  var colTop = null;
  jQuery(cw)
    .children('.ptsCol:not(.hover)')
    .each(function () {
      var r = this.getBoundingClientRect();
      if (r.height && (colTop === null || r.top < colTop)) colTop = r.top;
    });
  if (colTop !== null) top = colTop;
  if (!sr.height || sr.bottom > top + 1) return; // not above the plans
  var highest = top;
  jQuery(cw)
    .find('.ptsCol:not(.hover) > *, .ptsCol:not(.hover) > * > *')
    .each(function () {
      var r = this.getBoundingClientRect();
      if (!r.width || !r.height || r.top >= highest) return;
      var cs = window.getComputedStyle(this);
      if (cs.visibility === 'hidden' || parseFloat(cs.opacity) === 0) return;
      var t = r.top;
      // a box that cuts off what is outside it
      for (var p = this.parentElement; p && p !== cw; p = p.parentElement) {
        if (window.getComputedStyle(p).overflowY !== 'visible') t = Math.max(t, p.getBoundingClientRect().top);
      }
      if (t < highest) highest = t;
    });
  var need = Math.ceil(sr.bottom + 10 - highest);
  if (highest < top - 1 && need > 0) sw.style.marginBottom = (parseFloat(window.getComputedStyle(sw).marginBottom) || 0) + need + 'px';
};
/** Row cells with merged cells: a cell of data-span="n" covers n rows; every row gets the height of its tallest single
 * cell, a merged cell that needs more makes the last row it covers taller; each cell gets the height of its rows */
ptsBlock_price_table.prototype._alignSpanCells = function ($cols) {
  var cols = [],
    rowH = [];
  $cols.each(function () {
    var r = 0,
      list = [];
    jQuery(this)
      .find('.ptsRows > .ptsCell')
      .each(function () {
        var n = parseInt(this.getAttribute('data-span'), 10);
        n = n > 1 && n < 50 ? n : 1;
        this.style.height = 'auto';
        list.push({ el: this, start: r, span: n, h: jQuery(this).outerHeight() });
        r += n;
      });
    cols.push(list);
  });
  var sum = function (c) {
    var t = 0;
    for (var k = 0; k < c.span; k++) t += rowH[c.start + k] || 0;
    return t;
  };
  cols.forEach(function (list) {
    list.forEach(function (c) {
      if (c.span === 1 && (!rowH[c.start] || rowH[c.start] < c.h)) rowH[c.start] = c.h;
    });
  });
  cols.forEach(function (list) {
    list.forEach(function (c) {
      var t = sum(c);
      if (c.span > 1 && t < c.h) rowH[c.start + c.span - 1] = (rowH[c.start + c.span - 1] || 0) + (c.h - t);
    });
  });
  cols.forEach(function (list) {
    list.forEach(function (c) {
      jQuery(c.el).css('height', sum(c));
    });
  });
};

// ELEMENTS BASE JS

function ptsElementBase(jqueryHtml, block) {
  this._iterNum = 0;
  this._id = 'el_' + mtRand(1, 999999);
  this._animationSpeed = g_ptsAnimationSpeed;
  this._$ = jqueryHtml;
  this._block = block;
  if (typeof this._menuOriginalId === 'undefined') {
    this._menuOriginalId = '';
  }
  this._innerImgsCount = 0;
  this._innerImgsLoaded = 0;
  //this._$menu = null;
  this._menu = null;
  this._menuClbs = {};
  if (typeof this._menuClass === 'undefined') {
    this._menuClass = 'ptsElementMenu';
  }
  this._menuOnBottom = false;
  this._code = 'base';

  this._initedComplete = false;
  this._editArea = null;
  if (typeof this._isMovable === 'undefined') {
    this._isMovable = false;
  }
  this._moveHandler = null;
  this._sortInProgress = false;
  if (typeof this._showMenuEvent === 'undefined') {
    this._showMenuEvent = 'click';
  }
  if (typeof this._changeable === 'undefined') {
    this._changeable = false;
  }
  if (g_ptsEdit) {
    this._init();
    this._initMenuClbs();
    this._initMenu();

    var images = this._$.find('img');
    if (images && (this._innerImgsCount = images.length)) {
      this._innerImgsLoaded = 0;
      var self = this;
      images.load(function () {
        self._innerImgsLoaded++;
        if (self._$.find('img').length == self._innerImgsLoaded) {
          self._afterFullContentLoad();
        }
      });
    }
  }
  this._onlyFirstHtmlInit();
  this._initedComplete = true;
}
ptsElementBase.prototype.getId = function () {
  return this._id;
};
ptsElementBase.prototype.getBlock = function () {
  return this._block;
};
ptsElementBase.prototype._onlyFirstHtmlInit = function () {
  if (this._$ && !this._$.data('first-inited')) {
    this._$.data('first-inited', 1);
    return true;
  }
  return false;
};
ptsElementBase.prototype.setIterNum = function (num) {
  this._iterNum = num;
  this._$.data('iter-num', num);
};
ptsElementBase.prototype.getIterNum = function () {
  return this._iterNum;
};
ptsElementBase.prototype.$ = function () {
  return this._$;
};
ptsElementBase.prototype.getCode = function () {
  return this._code;
};
ptsElementBase.prototype._setCode = function (code) {
  this._code = code;
};
ptsElementBase.prototype._init = function () {
  this._beforeInit();
};
ptsElementBase.prototype._beforeInit = function () {};
ptsElementBase.prototype.destroy = function () {};
ptsElementBase.prototype.get = function (opt) {
  var value = this._$.attr('data-' + opt);
  if (value === undefined) {
    return '';
  }
  // A document of its own decodes the value: nothing in it loads or runs
  return /[<&]/.test(value) ? new DOMParser().parseFromString('<!doctype html><body>' + value, 'text/html').body.textContent : value; // not .data() - as it should be saved even after page reload, .data() will not create element attribute
};
ptsElementBase.prototype.set = function (opt, val) {
  this._$.attr('data-' + opt, jQuery('<div/>').text(val).html()); // not .data() - as it should be saved even after page reload, .data() will not create element attribute
};
ptsElementBase.prototype._getEditArea = function () {
  if (!this._editArea || this._$.attr('data-reset') == '1') {
    this._editArea = this._$.children('.ptsElArea');
    if (!this._editArea.length) {
      this._editArea = this._$.find('.ptsInputShell');
      this._$.removeAttr('data-reset');
    }
  }
  return this._editArea;
};
ptsElementBase.prototype._getOverlay = function () {
  return this._$.find('.ptsElOverlay');
};
/**
 * Standart button item
 */
function ptsElement_btn(jqueryHtml, block) {
  if (typeof this._menuOriginalId === 'undefined') {
    this._menuOriginalId = 'ptsElMenuBtnExl';
  }
  this._menuClass = 'ptsElementMenu_btn';
  this._haveAdditionBgEl = null;
  this._changeable = true;
  this.includePostLinks = true;
  ptsElement_btn.superclass.constructor.apply(this, arguments);
}
extendPts(ptsElement_btn, ptsElementBase);
ptsElement_btn.prototype._onlyFirstHtmlInit = function () {
  if (ptsElement_btn.superclass._onlyFirstHtmlInit.apply(this, arguments)) {
    if (this.get('customhover-clb')) {
      var clbName = this.get('customhover-clb');
      if (typeof this[clbName] === 'function') {
        var self = this;
        this._getEditArea().hover(
          function () {
            self[clbName](true, this);
          },
          function () {
            self[clbName](false, this);
          }
        );
      }
    }
  }
};
ptsElement_btn.prototype._hoverChangeFontColor = function (hover, element) {
  if (hover) {
    jQuery(element).data('original-color', this._getEditArea().css('color')).css('color', jQuery(element).parents('.ptsEl:first').attr('data-bgcolor')); // Ugly, but only one way to get this value in dynamic way for now
  } else {
    jQuery(element).css('color', jQuery(element).data('original-color'));
  }
};
ptsElement_btn.prototype._hoverChangeBgColor = function (hover, element) {
  var parentElement = jQuery(element).parents('.ptsEl:first'); // Actual element html
  if (hover) {
    parentElement.data('original-color', parentElement.css('background-color')).css('background-color', parentElement.attr('data-bgcolor')); // Ugly, but only one way to get this value in dynamic way for now
  } else {
    parentElement.css('background-color', parentElement.data('original-color'));
  }
};
ptsElement_btn.prototype._hoverBorderColor = function (hover, element) {
  //var parentElement = jQuery(element).parents('.ptsEl:first');	// Actual element html
  if (hover) {
    jQuery(element).data('original-color', jQuery(element).css('border-color')).css('border-color', jQuery(element).parents('.ptsEl:first').attr('data-bgcolor')); // Ugly, but only one way to get this value in dynamic way for now
  } else {
    jQuery(element).css('border-color', jQuery(element).data('original-color'));
  }
};
/**
 * Table column element
 */
function ptsElement_table_col(jqueryHtml, block) {
  if (typeof this._menuOriginalId === 'undefined') {
    this._menuOriginalId = 'ptsElMenuTableColExl';
  }
  if (typeof this._menuClass === 'undefined') {
    this._menuClass = 'ptsElementMenu_table_col';
  }
  if (typeof this._isMovable === 'undefined') {
    this._isMovable = true;
  }
  this._showMenuEvent = 'click';
  this._colNum = 0;
  ptsElement_table_col.superclass.constructor.apply(this, arguments);
  /*if(parseInt(this.get('enb-schedule'))) {
    console.log(this.getIterNum());
  }*/
}
extendPts(ptsElement_table_col, ptsElementBase);
ptsElement_table_col.prototype.setIterNum = function () {
  ptsElement_table_col.superclass.setIterNum.apply(this, arguments);
  if (!g_ptsEdit && typeof ptsScheduleCheck !== 'undefined') {
    ptsScheduleCheck(this);
  }
};
/**
 * Table description column element
 */
function ptsElement_table_col_desc(jqueryHtml, block) {
  this._isMovable = false;
  ptsElement_table_col_desc.superclass.constructor.apply(this, arguments);
  //this.refreshHeight();
  //var self = this;
  /*this.getBlock().$().bind('ptsBlockContentChanged', function(){
    self.refreshHeight();
  });*/
}
extendPts(ptsElement_table_col_desc, ptsElement_table_col);
/*ptsElement_table_col_desc.prototype.refreshHeight = function() {
  var sizes = this.getBlock().getMaxColsSizes();
  for(var key in sizes) {
    var $entity = this._$.find(sizes[ key ].sel);
    if($entity && $entity.length) {
      if(key == 'cells' &&  sizes[ key ].height) {
        var cellNum = 0;
        $entity.each(function(){
          if(typeof(sizes[ key ].height[ cellNum ]) !== 'undefined') {
            jQuery(this).css('height', sizes[ key ].height[ cellNum ]);
          }
          cellNum++;
        });
      } else {
        $entity.css('height', sizes[ key ].height);
      }
    }
  }
};*/

/**
 * Text element
 */
function ptsElement_table_cell_txt(jqueryHtml, block) {
  if (block.getParam('responsive_text')) {
    jqueryHtml.find('span, p').responsiveText({ minFontSize: 14 });
  }
  this.includePostLinks = true;
  ptsElement_table_cell_txt.superclass.constructor.apply(this, arguments);
}
extendPts(ptsElement_table_cell_txt, ptsElementBase);

// RESPONSIVE TEXT

(function ($) {
  $.fn.responsiveText = function (options) {
    // Setup options
    var settings = $.extend(
      {
        minFontSize: Number.NEGATIVE_INFINITY,
        maxFontSize: Number.POSITIVE_INFINITY,
      },
      options
    );

    return this.each(function () {
      // Store the object
      var $this = $(this),
        text = $this.get(0);

      if (!text) return;

      $this.data('original-font-size', parseFloat(window.getComputedStyle(text).fontSize), 10);

      // Resizer() resizes items based on the object width divided by the compressor * 10
      var resizer = function () {
        var ratio = null,
          originalWidth = window.screen.availWidth,
          currentWidth = window.innerWidth,
          size = $this.data('original-font-size');

        if (originalWidth == currentWidth || !size) return;

        if (currentWidth != originalWidth) ratio = originalWidth / currentWidth;

        if (currentWidth > originalWidth) size *= ratio;
        else size /= ratio;

        size = Math.max(Math.min(size, settings.maxFontSize), settings.minFontSize);

        $this.css('font-size', size + 'px');
      };

      resizer();

      // Call on resize. Opera debounces their resize by default.
      $(window).on('resize.responsiveText orientationchange.responsiveText', resizer);
    });
  };
})(jQuery);
// TABLES BASE
var g_ptsEdit = false,
  g_ptsBlockFabric = null,
  g_ptsHoverAnim = 300, // Table hover animation lenght, ms - hardcoded for now
  g_ptsHoverMargin = 20; // Table hover margin displace, px - hardcoded for now

//array with unique_id template that without enabled options header row
//overlap toggle elements
var g_ptsUniqueIdArray = ['wnOq3v2K', 'sa0DHT4h', 'B1gpCofW', 'ptmJ4YnA', 'r0OL4vCy'];

jQuery(document).ready(function () {
  _ptsInitFabric();
  if (typeof ptsTables !== 'undefined' && ptsTables && ptsTables.length) {
    for (var i = 0; i < ptsTables.length; i++) {
      g_ptsBlockFabric.addFromHtml(ptsTables[i], jQuery('#' + ptsTables[i].view_id));

      jQuery('body').trigger('set_default_position');
      //for fix horizontal element size bugs frontend.pro.tables.js
      if (ptsTables[i].unique_id === '7m6k5X0i') {
        jQuery('#' + ptsTables[i].view_id).attr('data-unique_id', ptsTables[i].unique_id);
      }

      // fix overlap toggle elements
      if (g_ptsUniqueIdArray.indexOf(ptsTables[i].unique_id) != -1) {
        jQuery('#' + ptsTables[i].view_id).attr('data-unique_id', ptsTables[i].unique_id);
        //if undefined that means options is enabled by default.

        var enableHeader = '1';
        if (typeof ptsTables[i].params.enb_head_row !== 'undefined') {
          enableHeader = typeof ptsTables[i].params.enb_head_row.val !== 'undefined' ? '0' : '1';
        }
        jQuery(document.body).trigger('overlay_toggle', [ptsTables[i].unique_id, enableHeader]);
      }
      //jQuery(".ptsTableFrontedShell .tooltipstered").removeAttr("title");
    }
    jQuery(window).bind('load', function () {
      if (typeof g_ptsAllowAddUndo !== 'undefined') {
        setTimeout(function () {
          g_ptsAllowAddUndo = true;
          _ptsAddUndoBuffer();
        }, 200);
      }
    });
  }
});
jQuery(window).on('load', function () {
  setTimeout(function () {
    jQuery('body').trigger('resize');
  }, 500);
});
//in case images are loading dynamically
jQuery('.ptsEl.ptsCol[data-el="table_col"] img').on('load', function () {
  jQuery('body').trigger('resize');
});
function _ptsInitFabric() {
  g_ptsBlockFabric = new ptsBlockFabric();
}
function ptsGetFabric() {
  return g_ptsBlockFabric;
}
function _ptsIsEditMode() {
  return typeof g_ptsEditMode !== 'undefined' && g_ptsEditMode;
}
//TABLES BASE END
//MODAL
(function ($) {
  'use strict';

  $.fn.sModal = function (options) {
    var self = this,
      settings = $.extend(
        {
          width: 640,
          height: 480,
          buttons: [],
        },
        options
      ),
      $modalOverlay,
      $modalContainer,
      $closeModalButton,
      $modalContent,
      $modalButtons,
      modalOverlayStyle = {
        position: 'fixed',
        top: 0,
        left: 0,
        background: 'rgba(0,0,0,.75)',
        width: '100%',
        height: '100%',
        'z-index': '100000',
        display: 'none',
        'overflow-y': 'auto',
      },
      modalContainerStyle = {
        width: settings.width,
        position: 'absolute',
        top: '50%',
        left: '50%',
        'max-width': 'calc(100% - 1.5em)',
        'margin-right': '-50%',
        'margin-bottom': '20px',
        transform: 'translate(-50%, -50%)',
        background: '#fff',
        padding: '1em',
      },
      modalContentStyle = {
        height: 'calc(100% - 3.6em)',
        'overflow-y': 'auto',
        'overflow-x': 'hidden',
        padding: '1em',
      },
      closeButtonStyle = {
        position: 'absolute',
        right: '10px',
        top: '10px',
        'font-size': '35px',
        color: '#fff',
        cursor: 'pointer',
      },
      modalButtonsStyle = {
        position: 'relative',
        width: '100%',
        'text-align': 'right',
        'margin-top': '1em',
      };

    function closeModal() {
      self.trigger('close.before');
      if (jQuery('.sModal:visible').length < 2) {
        jQuery('body').css('overflow', 'auto');
      }
      $modalOverlay.fadeOut();
      self.trigger('close.after');
    }

    function openModal() {
      jQuery('body').css('overflow', 'hidden');
      $modalOverlay.show(0, function () {
        resizeModal();
        $modalOverlay.hide().fadeIn();
      });

      if (parseInt(jQuery('.sc-modal-container').css('top')) > jQuery(window).height()) {
        var offset = jQuery(window).height() / 2 + 40;
        jQuery('.sc-modal-container').css('top', offset);
      }
    }

    function resizeModal() {
      var offset = '50%';
      if ($modalContainer.height() > jQuery(window).height()) {
        offset = $modalContainer.height() / 2 + 40;
      }
      $modalContainer.css('top', offset);
    }

    function createInstance($modalTemplate) {
      $modalOverlay = jQuery('<div class="sc-modal-overlay" tabindex="0">').css(modalOverlayStyle);

      $modalContainer = jQuery('<div class="sc-modal-container">').css(modalContainerStyle);

      $closeModalButton = jQuery('<div class="sc-modal-close-button">&times;</div>').css(closeButtonStyle);
      $closeModalButton.appendTo($modalOverlay);

      $modalContent = jQuery('<div class="sc-modal-content">').css(modalContentStyle);
      $modalContent.appendTo($modalContainer);

      $modalTemplate.appendTo($modalContent).show();

      $modalContainer.appendTo($modalOverlay);

      $modalOverlay.appendTo('body');
      $modalOverlay.add($closeModalButton).on('click', function (event) {
        if (jQuery(this).is(jQuery(event.target))) {
          closeModal();
        }
      });

      jQuery(document).on('keyup', function (event) {
        if (event.which == 27 && $modalOverlay.is(':visible')) {
          closeModal();
        }
      });

      var resizeTimer;

      jQuery(window).on('resize', function (event) {
        clearTimeout(resizeTimer);
        resizeTimer = setTimeout(function () {
          resizeModal();
        }, 250);
      });

      if (settings.buttons.length > 0) {
        $modalButtons = jQuery('<div class="sc-modal-action-buttons">').css(modalButtonsStyle);

        for (var i = 0; i < settings.buttons.length; i++) {
          jQuery('<button>')
            .attr('class', settings.buttons[i].class || null)
            .html(settings.buttons[i].content || null)
            .on('click', $.proxy(settings.buttons[i].event, $modalTemplate))
            .appendTo($modalButtons);
        }

        self.$buttons = $modalButtons;

        $modalButtons.appendTo($modalContainer);
      }
    }

    createInstance(this);

    $.extend(this, {
      open: function () {
        this.trigger('open.before');
        openModal();
        this.trigger('open.after');
        return this;
      },
      close: function () {
        this.trigger('close.before');
        closeModal();
        this.trigger('close.after');
        return this;
      },
    });

    return this;
  };
})(jQuery);
//MODAL
