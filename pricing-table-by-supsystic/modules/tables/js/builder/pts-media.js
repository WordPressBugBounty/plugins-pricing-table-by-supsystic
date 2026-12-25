/**
 * Pictures and videos on the canvas (Pricing Tables builder): handles on the frame of a selected image or video
 * (a corner keeps the shape, a side changes one axis, Shift is free), the crop mode (drag the picture inside its
 * frame, zoom with the slider; Done / Esc; the file is not changed) and the quick buttons of the selection chip
 * (place in the cell). Every change is one step of the history, written by the inspector (Inspector.setMedia:
 * data-md on the object + css block "pts media"); while dragging only the live elements change (inline styles,
 * removed again), so nothing is re-rendered and nothing jumps.
 */
(function (root) {
  'use strict';
  var DIRS = ['n', 'ne', 'e', 'se', 's', 'sw', 'w', 'nw'];

  function Media(o) {
    this.o = o;
    this.canvas = o.canvas;
    this.insp = o.inspector;
    this.T = (o.i18n && o.i18n.insp) || {};
    this.crop = null;
    this._build();
  }
  Media.prototype.t = function (k, f) {
    return this.T[k] || f;
  };
  Media.prototype.isMedia = function (sel) {
    return !!(sel && sel.type === 'obj' && sel.comp && sel.comp.props && (sel.comp.props.kind === 'img' || sel.comp.props.kind === 'video'));
  };
  Media.prototype._build = function () {
    var self = this,
      sl = this.o.spots.querySelector('#ptsSpSel'),
      chip = sl.querySelector('#ptsSelChip');
    this.sl = sl;
    // the handles sit on the picture's own frame (the object may be as wide as the cell)
    var mbox = document.createElement('span');
    mbox.className = 'mdbox';
    sl.appendChild(mbox);
    this.mbox = mbox;
    DIRS.forEach(function (d) {
      var h = document.createElement('span');
      h.className = 'mdh mdh-' + d;
      h.setAttribute('data-mdh', d);
      mbox.appendChild(h);
      h.addEventListener('pointerdown', function (e) {
        self._dragStart(e, d, h);
      });
    });
    var q = document.createElement('span');
    q.className = 'mdq';
    var B = function (k, v, icon, title) {
      return '<button type="button" data-mdq="' + k + ':' + v + '" title="' + title + '" aria-label="' + title + '"><i class="fa ' + icon + '"></i></button>';
    };
    q.innerHTML =
      B('ah', 'left', 'fa-align-left', this.t('alignLeft', 'Left')) +
      B('ah', 'center', 'fa-align-center', this.t('alignCenter', 'Center')) +
      B('ah', 'right', 'fa-align-right', this.t('alignRight', 'Right')) +
      B('av', 'top', 'fa-long-arrow-up', this.t('mdTop', 'Top')) +
      B('av', 'middle', 'fa-arrows-v', this.t('mdMiddle', 'Middle')) +
      B('av', 'bottom', 'fa-long-arrow-down', this.t('mdBottom', 'Bottom')) +
      '<button type="button" data-mdq="crop" title="' + this.t('mdCrop', 'Crop') + '" aria-label="' + this.t('mdCrop', 'Crop') + '"><i class="fa fa-crop"></i></button>';
    chip.appendChild(q);
    q.addEventListener('click', function (e) {
      var b = e.target.closest('[data-mdq]');
      if (!b || !self.isMedia(self.canvas.sel)) return;
      e.stopPropagation();
      var obj = self.canvas.sel.comp,
        v = b.getAttribute('data-mdq');
      if (v === 'crop') return self.startCrop(obj);
      var kv = v.split(':'),
        n = self.insp.mdGet(obj);
      if (n[kv[0]] === kv[1]) delete n[kv[0]];
      else n[kv[0]] = kv[1];
      self.insp.setMedia(obj, n, kv[0] === 'ah' ? self.t('mdAlignH', 'Across') : self.t('mdAlignV', 'Up and down'));
      self.insp.render();
    });
    // the crop box and its bar
    var box = document.createElement('div');
    box.className = 'mdcrop';
    box.innerHTML = '<div class="mdcrop-bar"><i class="fa fa-search-minus"></i><input type="range" min="100" max="400" step="1" value="100" aria-label="' + this.t('mdZoom', 'Zoom') + '"><i class="fa fa-search-plus"></i><button type="button" class="btn sm primary" data-crop="done">' + this.t('mdDone', 'Done') + '</button><button type="button" class="btn sm" data-crop="cancel">' + this.t('cancel', 'Cancel') + '</button></div>';
    this.o.spots.appendChild(box);
    this.box = box;
    box.addEventListener('pointerdown', function (e) {
      if (e.target.closest('.mdcrop-bar')) return;
      self._panStart(e);
    });
    box.querySelector('input').addEventListener('input', function (e) {
      if (!self.crop) return;
      self.crop.z = +e.target.value;
      self._cropShow();
    });
    box.addEventListener('click', function (e) {
      var b = e.target.closest('[data-crop]');
      if (!b) return;
      if (b.getAttribute('data-crop') === 'done') self.endCrop(true);
      else self.endCrop(false);
    });
    this._key = function (e) {
      if (!self.crop) return;
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        self.endCrop(false);
      } else if (e.key === 'Enter') {
        e.preventDefault();
        e.stopPropagation();
        self.endCrop(true);
      }
    };
    root.addEventListener('keydown', this._key, true);
  };
  /** After every drawing of the spots: handles and quick buttons only for an image or a video */
  Media.prototype.render = function () {
    var on = this.isMedia(this.canvas.sel) && !this.canvas.editing;
    this.sl.classList.toggle('media', on);
    if (on) {
      var L = this._live(this.canvas.sel.comp),
        fe = L.m && L.m.getBoundingClientRect().width ? (L.f !== L.o ? L.f : L.m) : null;
      if (fe && L.o) {
        var a = fe.getBoundingClientRect(),
          b = L.o.getBoundingClientRect();
        this.mbox.style.left = a.left - b.left + 'px';
        this.mbox.style.top = a.top - b.top + 'px';
        this.mbox.style.width = a.width + 'px';
        this.mbox.style.height = a.height + 'px';
        this.mbox.style.display = 'block';
      } else this.mbox.style.display = 'none';
      var o = this.insp.mdGet(this.canvas.sel.comp),
        kind = this.insp.mediaOf(this.canvas.sel.comp);
      Array.prototype.forEach.call(this.sl.querySelectorAll('[data-mdq]'), function (b) {
        var kv = b.getAttribute('data-mdq').split(':');
        b.classList.toggle('on', kv.length === 2 && o[kv[0]] === kv[1]);
        if (kv[0] === 'crop') b.style.display = kind && kind.kind === 'img' ? '' : 'none';
      });
    }
    if (this.crop) {
      // another selection ends the crop without a change
      if (!this.canvas.sel || this.canvas.sel.comp !== this.crop.obj) this.endCrop(false);
      else this._cropPlace();
    }
  };
  /** Live elements of a media object: the object, its frame (area) and the picture / video */
  Media.prototype._live = function (obj) {
    var cv = this.canvas,
      m = this.insp.mediaOf(obj),
      area = this.insp.imgArea(obj);
    var oEl = cv.elOf.get(obj.cid),
      fEl = area !== obj ? cv.elOf.get(area.cid) : oEl,
      mEl = m ? cv.elOf.get(m.el.cid) : null;
    return { o: oEl, f: fEl, m: mEl, kind: m ? m.kind : 'img' };
  };
  /** The screen the values are for: the one picked in the inspector, else the canvas device */
  Media.prototype._dev = function () {
    var d = this.insp._mdDev;
    if (d !== undefined && d !== null) return d;
    return this.canvas.device === 'phone' ? 'p' : this.canvas.device === 'tablet' ? 't' : '';
  };
  function saveStyle(el) {
    return el ? { el: el, st: el.getAttribute('style') } : null;
  }
  function restore(s) {
    if (!s || !s.el) return;
    if (s.st === null) s.el.removeAttribute('style');
    else s.el.setAttribute('style', s.st);
  }
  // ---------------------------------------------------------------- handles
  Media.prototype._dragStart = function (e, dir, h) {
    var sel = this.canvas.sel;
    if (!this.isMedia(sel) || this.crop) return;
    e.preventDefault();
    e.stopPropagation();
    var L = this._live(sel.comp);
    if (!L.o || !L.f) return;
    var fr = (L.m || L.f).getBoundingClientRect(),
      cell = L.o.parentElement,
      cs = cell ? this.canvas.win.getComputedStyle(cell) : null,
      cellW = cell ? cell.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight) : fr.width;
    var o = this.insp.mdGet(sel.comp),
      dev = this._dev(),
      hasH = !!(o[dev + 'h'] || (dev && o.h && o[dev + 'r'] === undefined));
    this.drag = {
      dir: dir,
      x: e.clientX,
      y: e.clientY,
      w0: fr.width,
      h0: fr.height,
      cellW: Math.max(1, cellW),
      obj: sel.comp,
      L: L,
      saved: [saveStyle(L.o), saveStyle(L.f), saveStyle(L.m)],
      hasH: hasH,
      w: fr.width,
      h: fr.height,
      moved: false,
    };
    try {
      h.setPointerCapture(e.pointerId);
    } catch (x) {}
    var self = this;
    var move = function (ev) {
      self._dragMove(ev);
    };
    var up = function (ev) {
      h.removeEventListener('pointermove', move);
      h.removeEventListener('pointerup', up);
      h.removeEventListener('pointercancel', up);
      self._dragEnd(ev);
    };
    h.addEventListener('pointermove', move);
    h.addEventListener('pointerup', up);
    h.addEventListener('pointercancel', up);
  };
  Media.prototype._dragMove = function (e) {
    var d = this.drag;
    if (!d) return;
    var dx = e.clientX - d.x,
      dy = e.clientY - d.y,
      dir = d.dir;
    if (Math.abs(dx) + Math.abs(dy) > 2) d.moved = true;
    var w = d.w0,
      h = d.h0;
    if (dir.indexOf('e') >= 0) w = d.w0 + dx;
    if (dir.indexOf('w') >= 0) w = d.w0 - dx;
    if (dir.indexOf('s') >= 0) h = d.h0 + dy;
    if (dir.indexOf('n') >= 0) h = d.h0 - dy;
    var corner = dir.length === 2;
    if (corner && !e.shiftKey) {
      // keep the shape: the larger change wins
      var k = Math.abs(w / d.w0 - 1) >= Math.abs(h / d.h0 - 1) ? w / d.w0 : h / d.h0;
      w = d.w0 * k;
      h = d.h0 * k;
    }
    w = Math.max(16, Math.min(d.cellW, Math.round(w)));
    h = Math.max(16, Math.min(3000, Math.round(h)));
    if (corner && !e.shiftKey) h = Math.round((d.h0 * w) / d.w0);
    d.w = w;
    d.h = h;
    d.free = !corner || e.shiftKey;
    var L = d.L;
    L.o.style.setProperty('width', w + 'px', 'important');
    L.o.style.setProperty('max-width', '100%', 'important');
    if (d.free || d.hasH) {
      L.f.style.setProperty('display', 'block', 'important');
      L.f.style.setProperty('width', '100%', 'important');
      L.f.style.setProperty('height', h + 'px', 'important');
      L.f.style.setProperty('aspect-ratio', 'auto', 'important');
      L.f.style.setProperty('overflow', 'hidden', 'important');
      if (L.m) {
        L.m.style.setProperty('width', '100%', 'important');
        L.m.style.setProperty('height', '100%', 'important');
        L.m.style.setProperty('max-width', 'none', 'important');
        if (L.kind !== 'iframe' && !L.m.style.objectFit) L.m.style.setProperty('object-fit', L.kind === 'video' ? 'contain' : 'cover', 'important');
      }
    } else if (L.m && L.kind !== 'iframe') {
      L.m.style.setProperty('width', '100%', 'important');
      L.m.style.setProperty('height', 'auto', 'important');
    }
    this.canvas.renderSpots();
    var tip = this.o.spots.querySelector('#ptsTipSize');
    if (tip) {
      tip.textContent = w + ' × ' + h;
      var r = this.canvas.rectOf(L.o);
      tip.style.left = r.x + r.w + 8 + 'px';
      tip.style.top = r.y + r.h + 8 + 'px';
      tip.style.display = 'block';
    }
  };
  Media.prototype._dragEnd = function () {
    var d = this.drag;
    this.drag = null;
    if (!d) return;
    var tip = this.o.spots.querySelector('#ptsTipSize');
    if (tip) tip.style.display = 'none';
    d.saved.forEach(restore);
    if (!d.moved) return this.canvas.renderSpots();
    var dev = this._dev(),
      n = this.insp.mdGet(d.obj),
      unit = n[dev + 'wu'] || (dev ? n.wu : '') || 'px';
    n[dev + 'w'] = unit === '%' ? String(Math.max(1, Math.min(100, Math.round((d.w / d.cellW) * 100)))) : String(d.w);
    n[dev + 'wu'] = unit;
    if (d.free || d.hasH) {
      n[dev + 'h'] = String(d.h);
      delete n[dev + 'r'];
    }
    this.insp.setMedia(d.obj, n, this.t('size', 'Size'));
    this.insp.render();
  };
  // ---------------------------------------------------------------- crop
  Media.prototype.startCrop = function (obj) {
    var self = this,
      cv = this.canvas;
    if (this.crop) return;
    var m = this.insp.mediaOf(obj);
    if (!m || m.kind !== 'img') return;
    var o = this.insp.mdGet(obj),
      dev = this._dev();
    var frame = !!(o[dev + 'h'] || (o[dev + 'r'] && o[dev + 'r'] !== 'orig') || (dev && o[dev + 'r'] === undefined && o[dev + 'h'] === undefined && (o.h || (o.r && o.r !== 'orig'))));
    var go = function () {
      cv.select({ type: 'obj', comp: obj });
      var L = self._live(obj);
      if (!L.m) return;
      var n = self.insp.mdGet(obj);
      self.crop = { obj: obj, L: L, saved: saveStyle(L.m), px: n.px !== undefined ? +n.px : 50, py: n.py !== undefined ? +n.py : 50, z: n.z ? +n.z : 100 };
      self.box.querySelector('input').value = self.crop.z;
      self.box.classList.add('on');
      // keys typed while the canvas has the focus
      self._doc = cv.doc;
      if (self._doc) self._doc.addEventListener('keydown', self._key, true);
      self._cropShow();
      self._cropPlace();
    };
    if (!frame) {
      // the frame of the crop: the size the picture has now
      var L0 = this._live(obj),
        r = L0.m ? L0.m.getBoundingClientRect() : null;
      if (!r || !r.width || !r.height) return;
      o[dev + 'r'] = Math.round(r.width) + ':' + Math.round(r.height);
      if (!o[dev + 'w']) {
        o[dev + 'w'] = String(Math.round(r.width));
        o[dev + 'wu'] = 'px';
      }
      this.insp.setMedia(obj, o, this.t('mdCrop', 'Crop'));
      cv.drawn().then(go);
      return;
    }
    go();
  };
  Media.prototype._cropShow = function () {
    var c = this.crop;
    if (!c || !c.L.m) return;
    var p = c.px + '% ' + c.py + '%';
    c.L.m.style.setProperty('object-position', p, 'important');
    c.L.m.style.setProperty('transform', 'scale(' + c.z / 100 + ')', 'important');
    c.L.m.style.setProperty('transform-origin', p, 'important');
  };
  Media.prototype._cropPlace = function () {
    var c = this.crop;
    if (!c) return;
    var el = c.L.f && c.L.f.isConnected ? c.L.f : c.L.m;
    if (!el || !el.isConnected) return this.endCrop(false);
    var r = this.canvas.rectOf(el);
    this.box.style.left = r.x + 'px';
    this.box.style.top = r.y + 'px';
    this.box.style.width = r.w + 'px';
    this.box.style.height = r.h + 'px';
  };
  Media.prototype._panStart = function (e) {
    var c = this.crop;
    if (!c) return;
    e.preventDefault();
    var self = this,
      box = this.box,
      m = c.L.m,
      fr = (c.L.f || m).getBoundingClientRect();
    // how far the picture reaches past its frame (cover, then the zoom): a drag of that many px = 100%
    var nw = m.naturalWidth || fr.width,
      nh = m.naturalHeight || fr.height,
      s = Math.max(fr.width / nw, fr.height / nh) * (c.z / 100);
    var ox = Math.max(1, nw * s - fr.width),
      oy = Math.max(1, nh * s - fr.height);
    var st = { x: e.clientX, y: e.clientY, px: c.px, py: c.py };
    try {
      box.setPointerCapture(e.pointerId);
    } catch (x) {}
    box.classList.add('moving');
    var move = function (ev) {
      c.px = Math.max(0, Math.min(100, Math.round(st.px - ((ev.clientX - st.x) / ox) * 100)));
      c.py = Math.max(0, Math.min(100, Math.round(st.py - ((ev.clientY - st.y) / oy) * 100)));
      self._cropShow();
    };
    var up = function () {
      box.classList.remove('moving');
      box.removeEventListener('pointermove', move);
      box.removeEventListener('pointerup', up);
      box.removeEventListener('pointercancel', up);
    };
    box.addEventListener('pointermove', move);
    box.addEventListener('pointerup', up);
    box.addEventListener('pointercancel', up);
  };
  Media.prototype.endCrop = function (keep) {
    var c = this.crop;
    if (!c) return;
    this.crop = null;
    this.box.classList.remove('on');
    if (this._doc) this._doc.removeEventListener('keydown', this._key, true);
    this._doc = null;
    restore(c.saved);
    if (!keep) return this.canvas.renderSpots();
    var n = this.insp.mdGet(c.obj);
    n.px = String(c.px);
    n.py = String(c.py);
    if (c.z > 100) n.z = String(c.z);
    else delete n.z;
    this.insp.setMedia(c.obj, n, this.t('mdCrop', 'Crop'));
    this.insp.render();
  };

  root.PtsMedia = {
    create: function (o) {
      return new Media(o);
    },
  };
})(window);
