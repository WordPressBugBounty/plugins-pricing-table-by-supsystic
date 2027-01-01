/**
 * Pricing Tables builder — the page: top bar, keyboard, text toolbar, inspector header, save.
 * Data: window.ptsBuilderData (modules/tables/builder-editor.php).
 */
(function (root) {
  'use strict';
  var D = root.ptsBuilderData;
  if (!D) return;
  var T = D.i18n || {};
  var $ = function (s, r) {
    return (r || document).querySelector(s);
  };
  var $$ = function (s, r) {
    return Array.prototype.slice.call((r || document).querySelectorAll(s));
  };
  var esc = function (s) {
    return String(s === null || s === undefined ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  };
  var FONTS = ['Arial', 'Georgia', 'Tahoma', 'Verdana', 'Trebuchet MS', 'Times New Roman', 'Courier New', 'Open Sans', 'Roboto', 'Roboto Condensed', 'Montserrat', 'Lato', 'Oswald', 'Raleway', 'Poppins', 'Source Sans Pro'];
  var BACKUP = 'ptsBuilderBackup-' + D.table.id;

  // undo / redo may rebuild the selected part (text, an object): it is selected again where it was
  var selPath = null;
  var history = root.PtsHistory({
    limit: 300,
    hooks: {
      beforeApply: function (cmd) {
        // a change made in a switch option is undone / redone in that option: it is shown first
        if (cmd && cmd.state && canvas.state && cmd.state !== canvas.state) canvas.showState(cmd.state);
        selPath = canvas.sel && canvas.sel.comp ? { type: canvas.sel.type, path: canvas.pathOf(canvas.sel.comp) } : null;
      },
      afterApply: function () {
        if (!selPath || !selPath.path || !canvas.sel || canvas.attached(canvas.sel.comp)) return;
        var c = canvas.compAtPath(selPath.path);
        var s = c ? canvas.selectionFor(c) : null;
        canvas.sel = s && s.type === selPath.type ? s : null;
        canvas.renderSpots();
      },
    },
  });
  var canvas = root.PtsCanvas.create({
    iframe: $('#ptsCanvas'),
    stage: $('#ptsStage'),
    scroll: $('#ptsScroll'),
    spots: $('#ptsSpots'),
    data: D,
    history: history,
    i18n: T,
    onSelect: function () {
      renderInspector();
    },
    onChange: function () {
      backup();
      if (tree) tree.render();
    },
    onEdit: function () {
      syncMini();
      renderInspector();
    },
    onMini: function () {
      syncMini();
    },
    onReload: function () {
      if (tree) tree.render();
    },
    onSpots: function () {
      if (bars) bars.render();
      if (media) media.render();
    },
    onState: function () {
      renderStates();
    },
    onKey: function (e) {
      keyHandler(e);
    },
  });

  // ---------------------------------------------------------------- status, history
  function renderStatus() {
    var st = $('#ptsStatus'),
      dirty = history.dirty();
    st.classList.toggle('dirty', dirty);
    $('.st-t', st).textContent = dirty ? T.unsaved : T.saved;
    $('#ptsUndo').disabled = !history.canUndo();
    $('#ptsRedo').disabled = !history.canRedo();
    var u = history.undoStack[history.undoStack.length - 1],
      r = history.redoStack[history.redoStack.length - 1];
    $('#ptsUndo').title = u ? T.undo + ': ' + u.label + ' (Ctrl+Z)' : T.nothingUndo;
    $('#ptsRedo').title = r ? T.redo + ': ' + r.label + ' (Ctrl+Shift+Z)' : T.nothingRedo;
    $('#ptsSave').classList.toggle('clean', !dirty);
    renderHistory();
  }
  function renderHistory() {
    var list = history.list();
    $('#ptsHistoryList').innerHTML =
      '<li data-h="0" class="' + (history.undoStack.length ? '' : 'cur') + '"><span>' + esc(T.historyStart || 'Opened the table') + '</span></li>' +
      list
        .map(function (x) {
          return '<li data-h="' + x.index + '" class="' + (x.done ? (x.index === history.undoStack.length ? 'cur' : '') : 'fut') + '"><span>' + esc(x.label) + '</span>' + (x.saved ? '<span class="hs ok">' + esc(T.saved) + '</span>' : '') + '</li>';
        })
        .join('');
  }
  history.on(function (what) {
    renderStatus();
    // undo / redo / a jump in the history may change table settings: the inspector shows them again
    if (what === 'undo' || what === 'redo' || what === 'goto') {
      if (canvas.sel && canvas.sel.comp && !canvas.attached(canvas.sel.comp)) canvas.select(null);
      renderInspector();
    }
  });
  $('#ptsHistoryList').addEventListener('click', function (e) {
    var li = e.target.closest('li');
    if (!li) return;
    canvas.stopEdit();
    history.goTo(+li.getAttribute('data-h'));
  });
  var toastT;
  function toast(t) {
    var el = $('#ptsToast');
    el.textContent = t;
    el.classList.add('on');
    clearTimeout(toastT);
    toastT = setTimeout(function () {
      el.classList.remove('on');
    }, 2600);
  }
  function undo() {
    canvas.stopEdit();
    var c = history.undo();
    if (c) toast(T.undo + ': ' + c.label);
  }
  function redo() {
    canvas.stopEdit();
    var c = history.redo();
    if (c) toast(T.redo + ': ' + c.label);
  }

  // ---------------------------------------------------------------- clone (the old editor's "Clone to New Table")
  function cloneTable() {
    var name = root.prompt(T.cloneName || 'Name of the new table', (D.table.label || '') + ' ' + (T.cloneSuffix || 'copy'));
    if (name === null) return;
    name = String(name).trim();
    if (!name) return;
    // the copy is made from the saved table: unsaved changes are saved first
    (history.dirty() ? save() : Promise.resolve(true))
      .then(function (ok) {
        if (ok === false) throw new Error('save');
        var fd = new FormData();
        fd.append('mod', 'tables');
        fd.append('action', 'saveAsCopy');
        fd.append('reqType', 'ajax');
        fd.append('pl', 'pts');
        fd.append('pts_nonce', D.nonce);
        fd.append('id', D.table.id);
        fd.append('copy_label', name);
        return fetch(D.ajaxUrl, { method: 'POST', body: fd, credentials: 'same-origin' }).then(function (r) {
          return r.json();
        });
      })
      .then(function (res) {
        if (!res || res.error || !res.data || !res.data.edit_link) throw new Error('clone');
        toast(T.cloned || 'Copy made, opening it…');
        root.location.href = res.data.edit_link;
      })
      .catch(function () {
        toast(T.cloneFailed || 'The table could not be copied.');
      });
  }

  // ---------------------------------------------------------------- save, backup
  var saving = false;
  function save() {
    if (saving) return Promise.resolve(false);
    var html = canvas.serialize();
    var st = $('#ptsStatus');
    st.classList.add('saving');
    $('.st-t', st).textContent = T.saving;
    saving = true;
    var fd = new FormData();
    fd.append('mod', 'tables');
    fd.append('action', 'builderSave');
    fd.append('reqType', 'ajax');
    fd.append('pl', 'pts');
    fd.append('pts_nonce', D.nonce);
    fd.append('id', D.table.id);
    fd.append('html', html);
    // settings and css only when they changed since the last save (the stored ones stay as they are otherwise)
    var sentParams = JSON.stringify(canvas.params),
      sentCss = canvas.css;
    if (canvas.paramsDirty()) fd.append('params', sentParams);
    if (canvas.cssDirty()) fd.append('css', sentCss);
    // the template the table was changed to (Design tab)
    var sentTpl = canvas.originalId;
    if (sentTpl !== canvas.savedOriginalId) fd.append('original_id', String(sentTpl));
    var mark = history.undoStack.length;
    return fetch(D.ajaxUrl, { method: 'POST', body: fd, credentials: 'same-origin' })
      .then(function (r) {
        return r.json();
      })
      .then(function (res) {
        saving = false;
        st.classList.remove('saving');
        if (!res || res.error) throw new Error((res && res.errors && res.errors.join(' ')) || 'save');
        if (history.undoStack.length === mark) history.markSaved();
        else history.savedAt = mark;
        canvas.savedHtml = html;
        canvas.savedView = canvas.serializeView();
        canvas.savedParams = sentParams;
        canvas.savedCss = sentCss;
        canvas.savedOriginalId = sentTpl;
        try {
          sessionStorage.removeItem(BACKUP);
        } catch (e) {}
        renderStatus();
        toast(T.savedToast);
        return true;
      })
      .catch(function () {
        saving = false;
        st.classList.remove('saving');
        renderStatus();
        toast(T.saveFailed);
        return false;
      });
  }
  var backupT;
  function backup() {
    clearTimeout(backupT);
    backupT = setTimeout(function () {
      try {
        if (history.dirty()) sessionStorage.setItem(BACKUP, JSON.stringify({ t: Date.now(), html: canvas.serializeView(), params: canvas.params, css: canvas.css }));
        else sessionStorage.removeItem(BACKUP);
      } catch (e) {}
    }, 400);
  }
  function offerBackup() {
    var b = null;
    try {
      b = JSON.parse(sessionStorage.getItem(BACKUP) || 'null');
    } catch (e) {}
    if (!b || !b.html || (b.html === canvas.savedView && (!b.params || JSON.stringify(b.params) === canvas.savedParams) && (typeof b.css !== 'string' || b.css === canvas.savedCss))) return;
    // A banner over the canvas, not a blocking browser dialog: the table can be looked at before choosing
    var banner = $('#ptsBackupBanner');
    banner.classList.add('on');
    banner.addEventListener('click', function onPick(e) {
      var k = e.target.closest('[data-bk]');
      if (!k) return;
      banner.removeEventListener('click', onPick);
      banner.classList.remove('on');
      if (k.getAttribute('data-bk') === 'restore') bringBack(b);
      else {
        try {
          sessionStorage.removeItem(BACKUP);
        } catch (e2) {}
      }
    });
  }
  function bringBack(b) {
    var before = { html: canvas.serializeView(), params: JSON.parse(JSON.stringify(canvas.params)), css: canvas.css },
      after = { html: b.html, params: b.params && typeof b.params === 'object' ? b.params : before.params, css: typeof b.css === 'string' ? b.css : before.css };
    var put = function (st) {
      canvas.stopEdit();
      canvas.select(null);
      canvas.model = root.PtsEngine.parse(st.html, { params: D.table.params, css: D.table.css, viewId: D.table.view_id, source: D.table.html });
      canvas.params = JSON.parse(JSON.stringify(st.params));
      canvas.css = st.css;
      canvas.reload();
      renderInspector();
    };
    put(after);
    history.push({ label: T.restored || 'Unsaved changes brought back', undo: function () { put(before); }, redo: function () { put(after); } });
  }
  root.addEventListener('beforeunload', function (e) {
    if (history.dirty()) {
      e.preventDefault();
      e.returnValue = '';
    }
  });

  // ---------------------------------------------------------------- top bar
  document.addEventListener('click', function (e) {
    var t = e.target.closest('[data-act]');
    if (!t) return;
    var a = t.getAttribute('data-act');
    if (a === 'undo') undo();
    else if (a === 'redo') redo();
    else if (a === 'save') save();
    else if (a === 'history') $('#ptsHistoryPop').classList.toggle('on');
    else if (a === 'code') toggleCode();
    else if (a === 'codeApply') applyCode();
    else if (a === 'codeReset') {
      code.draft[code.tab] = null;
      showCode();
    }
    else if (a === 'theme') setTheme(document.documentElement.getAttribute('data-theme') === 'dark' ? 'light' : 'dark');
    else if (a === 'copy') {
      if (navigator.clipboard) navigator.clipboard.writeText(D.shortcode).catch(function () {});
      toast(T.copied);
    } else if (a === 'rename') rename();
    else if (a === 'clone') cloneTable();
    else if (a === 'lcollapse') {
      var mn = $('#ptsMain');
      mn.classList.toggle('lcol');
      t.querySelector('i').className = 'fa fa-chevron-' + (mn.classList.contains('lcol') ? 'right' : 'left');
      try {
        localStorage.setItem('ptsBuilderLeftClosed', mn.classList.contains('lcol') ? '1' : '0');
      } catch (er) {}
      setTimeout(function () {
        setDevice(canvas.device);
      }, 20);
    }
  });
  $('#ptsDevices').addEventListener('click', function (e) {
    var b = e.target.closest('button');
    if (b) setDevice(b.getAttribute('data-dev'));
  });
  function setDevice(dev) {
    $$('#ptsDevices button').forEach(function (b) {
      b.classList.toggle('on', b.getAttribute('data-dev') === dev);
    });
    var w = canvas.setDevice(dev);
    $('#ptsDevInfo').textContent = dev === 'desktop' ? T.desktop + ' · ' + Math.round(w) + ' px (' + T.fluid + ')' : dev === 'tablet' ? T.tablet + ' · 768 px' : T.phone + ' · 390 px';
  }
  function setTheme(t) {
    document.documentElement.setAttribute('data-theme', t);
    try {
      localStorage.setItem('ptsBuilderTheme', t);
    } catch (e) {}
    var i = $('[data-act=theme] i');
    if (i) i.className = 'fa ' + (t === 'dark' ? 'fa-sun-o' : 'fa-moon-o');
  }
  try {
    if (localStorage.getItem('ptsBuilderTheme') === 'dark') setTheme('dark');
  } catch (e) {}
  // one choice with the plugin pages: the light / dark switch of their top bar in another tab changes it here too
  window.addEventListener('storage', function (e) {
    if (e.key === 'ptsBuilderTheme') setTheme(e.newValue === 'dark' ? 'dark' : 'light');
  });
  function postAction(action, fields) {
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
  }
  function rename() {
    var n = $('#ptsName'),
      before = n.textContent;
    n.contentEditable = 'true';
    n.focus();
    var r = document.createRange();
    r.selectNodeContents(n);
    var s = getSelection();
    s.removeAllRanges();
    s.addRange(r);
    var done = function (ok) {
      n.contentEditable = 'false';
      n.removeEventListener('keydown', kd);
      n.removeEventListener('blur', bl);
      var v = n.textContent.trim() || before;
      if (!ok || v === before) {
        n.textContent = before;
        return;
      }
      var set = function (label) {
        n.textContent = label;
        document.title = document.title.replace(/^.*? — /, label + ' — ');
        postAction('updateLabel', { id: D.table.id, label: label });
      };
      set(v);
      history.push({ label: T.renamed, before: before, after: v, undo: function () { set(this.before); }, redo: function () { set(this.after); } });
      // the name is saved at once (as before), so this step does not make the table "unsaved"
      if (history.savedAt === history.undoStack.length - 1) history.savedAt = history.undoStack.length;
      renderStatus();
    };
    var kd = function (e) {
      if (e.key === 'Enter') {
        e.preventDefault();
        done(true);
      }
      if (e.key === 'Escape') {
        e.preventDefault();
        done(false);
      }
    };
    var bl = function () {
      done(true);
    };
    n.addEventListener('keydown', kd);
    n.addEventListener('blur', bl);
  }

  // ---------------------------------------------------------------- keyboard (page and canvas)
  function keyHandler(e) {
    var k = (e.key || '').toLowerCase(),
      mod = e.ctrlKey || e.metaKey;
    var inField = !canvas.editing && e.target && /INPUT|TEXTAREA|SELECT/.test(e.target.tagName) && e.target.ownerDocument === document;
    if (mod && k === 's') {
      e.preventDefault();
      save();
      return;
    }
    if (inField || (e.target && e.target.id === 'ptsName')) return;
    if (mod && k === 'z' && !e.shiftKey) {
      e.preventDefault();
      undo();
      return;
    }
    if (mod && (k === 'y' || (k === 'z' && e.shiftKey))) {
      e.preventDefault();
      redo();
      return;
    }
    if (canvas.editing) {
      if (k === 'escape') {
        e.preventDefault();
        canvas.selectParent();
      }
      if (mod && k === 'b') {
        e.preventDefault();
        canvas.exec('bold', null, T.bold);
      }
      if (mod && k === 'i') {
        e.preventDefault();
        canvas.exec('italic', null, T.italic);
      }
      return;
    }
    if (k === 'escape') {
      e.preventDefault();
      canvas.selectParent();
    }
    if (k === 'enter' && canvas.sel && canvas.sel.type === 'obj') {
      e.preventDefault();
      canvas.startEdit(canvas.sel.comp);
    }
    // Ctrl+D: a copy of the selected object, row or plan right after it
    if (mod && k === 'd' && canvas.sel && canvas.duplicateInfo(canvas.sel)) {
      e.preventDefault();
      canvas.duplicateSel(dupLabels());
      return;
    }
    // Delete / Backspace: the selected object, row or plan (Undo brings it back)
    if ((k === 'delete' || k === 'backspace') && !mod && canvas.sel && canvas.deleteInfo(canvas.sel)) {
      e.preventDefault();
      canvas.deleteSel(delLabels());
    }
  }
  function dupLabels() {
    var tr = T.tree || {};
    return { obj: tr.duplicateObject || 'Duplicate object', row: tr.duplicateRow || 'Duplicate row', plan: tr.duplicatePlan || 'Duplicate plan' };
  }
  function delLabels() {
    var tr = T.tree || {};
    return { obj: tr.deleteObject || 'Delete object', row: tr.deleteRow || 'Delete row', plan: tr.deletePlan || 'Delete plan' };
  }
  document.addEventListener('keydown', keyHandler);

  // ---------------------------------------------------------------- text toolbar
  var mini = $('#ptsMini');
  var fontSel = $('[data-mini=font]', mini);
  FONTS.forEach(function (f) {
    var o = document.createElement('option');
    o.textContent = f;
    o.value = f;
    fontSel.appendChild(o);
  });
  mini.addEventListener('mousedown', function (e) {
    if (!e.target.closest('input, select, textarea')) e.preventDefault();
  });
  mini.addEventListener('click', function (e) {
    var b = e.target.closest('button[data-mini]');
    if (!b || !canvas.editing) return;
    var c = b.getAttribute('data-mini');
    if (c === 'link') {
      togglePop('ptsLinkPop');
      var a = canvas.currentLink();
      $('#ptsLpUrl').value = a ? a.getAttribute('href') : '';
      linkResults(null);
      $('#ptsLpNew').checked = !!(a && a.getAttribute('target') === '_blank');
      $('#ptsLpNofollow').checked = !!(a && /nofollow/.test(a.getAttribute('rel') || ''));
      return;
    }
    if (c === 'tooltip') {
      togglePop('ptsTipPop');
      var p = tooltipPart();
      $('#ptsTpText').value = p ? p.get('title') || '' : '';
      return;
    }
    if (c === 'pin') {
      canvas.pinned = !canvas.pinned;
      b.classList.toggle('on', canvas.pinned);
      canvas.renderSpots();
      return;
    }
    var labels = { bold: T.bold, italic: T.italic, strikeThrough: T.strike, justifyLeft: T.alignLeft, justifyCenter: T.alignCenter, justifyRight: T.alignRight, removeFormat: T.clearFormat };
    canvas.exec(c, null, labels[c] || c);
    syncMini();
  });
  mini.addEventListener('change', function (e) {
    var t = e.target,
      c = t.getAttribute('data-mini');
    if (!c || !canvas.editing) return;
    if (c === 'font' && t.value) canvas.exec('fontName', t.value, T.font);
    if (c === 'size' && t.value) canvas.fontSize(t.value, T.fontSize + ' ' + t.value);
    t.blur();
  });
  $('[data-mini=color]', mini).addEventListener('change', function (e) {
    if (!canvas.editing) return;
    canvas.exec('foreColor', e.target.value, T.textColour);
    $('.mbar', mini).style.background = e.target.value;
  });
  function togglePop(id) {
    $$('.mpop', mini).forEach(function (p) {
      if (p.id !== id) p.classList.remove('on');
    });
    $('#' + id).classList.toggle('on');
  }
  function tooltipPart() {
    if (!canvas.editing) return null;
    return canvas.editing.comp.closest(function (p) {
      return p.type === 'cell' || (p.type === 'part' && p.props.part !== 'rows');
    });
  }
  $('#ptsLinkPop').addEventListener('click', function (e) {
    var b = e.target.closest('button[data-lp]');
    if (!b || !canvas.editing) return;
    if (b.getAttribute('data-lp') === 'apply') {
      if (!canvas.setLink($('#ptsLpUrl').value.trim(), $('#ptsLpNew').checked, $('#ptsLpNofollow').checked, T.link)) {
        toast(T.badLink);
        return;
      }
    } else canvas.unlink(T.removeLink);
    $('#ptsLinkPop').classList.remove('on');
  });
  // Link window: a text that is not a link searches the site's posts and pages (core REST search)
  var lpTimer = 0,
    lpSeq = 0;
  function looksLikeUrl(v) {
    return /^(https?:\/\/|\/|#|mailto:|tel:|www\.)/i.test(v) || /^[\w-]+(\.[\w-]+)+(\/|$)/.test(v);
  }
  function linkResults(items, note) {
    var box = $('#ptsLpRes');
    box.textContent = '';
    if (!items && !note) {
      box.classList.remove('on');
      return;
    }
    if (note) {
      var n = document.createElement('span');
      n.className = 'lp-note';
      n.textContent = note;
      box.appendChild(n);
    }
    (items || []).forEach(function (it) {
      var b = document.createElement('button');
      b.type = 'button';
      b.setAttribute('role', 'option');
      b.setAttribute('data-url', it.url);
      var t = document.createElement('b');
      var dec = document.createElement('textarea');
      dec.innerHTML = it.title || it.url;
      t.textContent = dec.value;
      var k = document.createElement('small');
      k.textContent = it.subtype || it.type || '';
      b.appendChild(t);
      b.appendChild(k);
      box.appendChild(b);
    });
    box.classList.add('on');
  }
  $('#ptsLpUrl').addEventListener('input', function (e) {
    var q = e.target.value.trim();
    root.clearTimeout(lpTimer);
    if (q.length < 2 || looksLikeUrl(q) || !D.restSearch) {
      linkResults(null);
      return;
    }
    var seq = ++lpSeq;
    lpTimer = root.setTimeout(function () {
      linkResults([], T.searching);
      var u = D.restSearch + (D.restSearch.indexOf('?') >= 0 ? '&' : '?') + 'search=' + encodeURIComponent(q) + '&per_page=8&_fields=id,title,url,type,subtype';
      root
        .fetch(u, { credentials: 'same-origin', headers: { 'X-WP-Nonce': D.restNonce } })
        .then(function (r) {
          return r.ok ? r.json() : [];
        })
        .then(function (list) {
          if (seq !== lpSeq) return;
          list = Array.isArray(list) ? list.filter(function (it) { return it && typeof it.url === 'string' && /^https?:\/\//.test(it.url); }) : [];
          linkResults(list, list.length ? '' : T.noResults);
        })
        .catch(function () {
          if (seq === lpSeq) linkResults([], T.noResults);
        });
    }, 250);
  });
  $('#ptsLpUrl').addEventListener('keydown', function (e) {
    if (e.key === 'Enter') {
      e.preventDefault();
      $('#ptsLinkPop [data-lp=apply]').click();
      return;
    }
    if (e.key === 'ArrowDown') {
      var first = $('#ptsLpRes button');
      if (first) {
        e.preventDefault();
        first.focus();
      }
    }
  });
  $('#ptsLpRes').addEventListener('keydown', function (e) {
    var b = e.target.closest('button');
    if (!b) return;
    if (e.key === 'ArrowDown' && b.nextElementSibling) {
      e.preventDefault();
      b.nextElementSibling.focus();
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      (b.previousElementSibling && b.previousElementSibling.tagName === 'BUTTON' ? b.previousElementSibling : $('#ptsLpUrl')).focus();
    }
  });
  $('#ptsLpRes').addEventListener('mousedown', function (e) {
    e.preventDefault();
  });
  $('#ptsLpRes').addEventListener('click', function (e) {
    var b = e.target.closest('button[data-url]');
    if (!b) return;
    $('#ptsLpUrl').value = b.getAttribute('data-url');
    linkResults(null);
    $('#ptsLpUrl').focus();
  });
  $('#ptsTipPop').addEventListener('click', function (e) {
    var b = e.target.closest('button[data-tp]');
    if (!b) return;
    var p = tooltipPart();
    if (p) {
      var v = b.getAttribute('data-tp') === 'apply' ? $('#ptsTpText').value.trim() : '';
      canvas.setAttr(p, 'title', v, v ? T.tooltip : T.removeTooltip);
    }
    $('#ptsTipPop').classList.remove('on');
  });
  function syncMini() {
    if (!canvas.editing) {
      $$('.mpop', mini).forEach(function (p) {
        p.classList.remove('on');
      });
      return;
    }
    var doc = canvas.doc;
    ['bold', 'italic', 'strikeThrough', 'justifyLeft', 'justifyCenter', 'justifyRight'].forEach(function (c) {
      var b = $('[data-mini=' + c + ']', mini);
      try {
        b.classList.toggle('on', doc.queryCommandState(c));
      } catch (e) {}
    });
    var s = canvas.win.getSelection(),
      n = s && s.anchorNode;
    if (n && n.nodeType === 3) n = n.parentNode;
    if (n && n.nodeType === 1) {
      var cs = canvas.win.getComputedStyle(n);
      var pt = Math.round(parseFloat(cs.fontSize) * 0.75) + 'pt';
      var sel = $('[data-mini=size]', mini);
      sel.value = Array.prototype.some.call(sel.options, function (o) {
        return o.value === pt;
      })
        ? pt
        : '';
      $('.mbar', mini).style.background = cs.color;
    }
  }

  // ---------------------------------------------------------------- inspector (header and path; settings come with the inspector stage)
  function crumbs(sel) {
    var out = [['table', T.table]];
    if (sel) {
      var c = sel.comp;
      var col = c.closest(function (p) { return p.type === 'column'; });
      var part = c.closest(function (p) { return p.type === 'cell' || (p.type === 'part' && p.props.part !== 'rows'); });
      if (sel.type === 'switch') out.push(['switch', T.switchName]);
      if (col) out.push(['col', canvas.planName(col)]);
      if (part && sel.type !== 'col') out.push(['part', canvas.partName(part)]);
      if (sel.type === 'obj') out.push(['obj', canvas.kindName(c.props.kind)]);
    }
    return out
      .map(function (x, i) {
        return (i ? '<i class="fa fa-chevron-right sep"></i>' : '') + '<button data-crumb="' + x[0] + '">' + esc(x[1]) + '</button>';
      })
      .join('');
  }
  // ---------------------------------------------------------------- Edit HTML / CSS (expert)
  // The code reaches the canvas only with Apply; the draft of each tab is kept until Apply or Discard (also when the
  // drawer is closed). HTML: the content as the canvas shows it; CSS: the table css as stored (Twig source).
  var code = { tab: 'html', draft: { html: null, css: null } };
  // HTML shown one tag a line, indented: only the spaces that are already between two tags become a line break and
  // the indent (the browser shows a run of spaces and a line break the same way), none is added where the tags touch,
  // and nothing inside pre, textarea, script and style changes. So Apply after a small edit gives the same table.
  var RAW_TAGS = { pre: 1, textarea: 1, script: 1, style: 1 };
  var VOID_TAGS = { area: 1, base: 1, br: 1, col: 1, embed: 1, hr: 1, img: 1, input: 1, link: 1, meta: 1, param: 1, source: 1, track: 1, wbr: 1 };
  function prettyHtml(s) {
    var re = /<!--[\s\S]*?-->|<\/?([a-zA-Z][\w:-]*)(?:"[^"]*"|'[^']*'|[^'">])*>|[^<]+|</g,
      toks = [],
      m;
    while ((m = re.exec(s))) toks.push({ t: m[0], name: m[1] ? m[1].toLowerCase() : '', close: m[0].charAt(1) === '/', tag: !!m[1] || m[0].slice(0, 4) === '<!--' });
    var out = '',
      depth = 0,
      raw = 0;
    for (var i = 0; i < toks.length; i++) {
      var k = toks[i];
      if (k.tag && k.name && RAW_TAGS[k.name]) {
        if (k.close) raw = Math.max(0, raw - 1);
        else if (!/\/>$/.test(k.t)) raw++;
      }
      if (!k.tag && !raw && /^[ \t\r\n\f]+$/.test(k.t) && i > 0 && toks[i - 1].tag && toks[i + 1] && toks[i + 1].tag) {
        var d = depth - (toks[i + 1].close ? 1 : 0);
        out += '\n' + new Array(Math.max(0, d) + 1).join('  ');
        continue;
      }
      out += k.t;
      if (k.tag && k.name) {
        if (k.close) depth = Math.max(0, depth - 1);
        else if (!VOID_TAGS[k.name] && !/\/>$/.test(k.t)) depth++;
      }
    }
    return out;
  }
  function codeSource(tab) {
    return tab === 'html' ? prettyHtml(canvas.serializeView()) : canvas.css;
  }
  function showCode() {
    var area = $('#ptsCodeArea'),
      d = code.draft[code.tab];
    area.value = d === null ? codeSource(code.tab) : d;
    // HTML: long lines (switch data, inline styles) wrap at the width of the drawer
    area.classList.toggle('wrap', code.tab === 'html');
    $$('#ptsCodeTabs [data-code]').forEach(function (b) {
      b.classList.toggle('on', b.getAttribute('data-code') === code.tab);
    });
    noteCode();
  }
  function noteCode() {
    var n = $('#ptsCodeNote'),
      d = code.draft[code.tab];
    var draft = d !== null && d !== codeSource(code.tab);
    n.classList.toggle('draft', draft);
    n.textContent = draft ? T.codeDraft || 'Draft: not on the canvas yet. Apply it, or discard it.' : T.codeNote || 'Changes reach the canvas only when you click Apply. Your draft is kept when you switch tabs.';
  }
  function toggleCode() {
    var dr = $('#ptsCodeDrawer');
    if (dr.classList.contains('on')) {
      dr.classList.remove('on');
      return;
    }
    canvas.stopEdit();
    showCode();
    dr.classList.add('on');
    $('#ptsCodeArea').focus();
  }
  $('#ptsCodeTabs').addEventListener('click', function (e) {
    var b = e.target.closest('[data-code]');
    if (!b) return;
    code.tab = b.getAttribute('data-code');
    showCode();
  });
  $('#ptsCodeArea').addEventListener('input', function (e) {
    code.draft[code.tab] = e.target.value;
    noteCode();
  });
  $('#ptsCodeArea').addEventListener('keydown', function (e) {
    if (e.key === 'Tab' && !e.shiftKey && !e.ctrlKey && !e.altKey) {
      e.preventDefault();
      var a = e.target,
        st = a.selectionStart;
      a.setRangeText('  ', st, a.selectionEnd, 'end');
      code.draft[code.tab] = a.value;
      noteCode();
    }
  });
  /** HTML typed or pasted by hand: no scripts, no handlers, no javascript: links on the canvas (the save filters it again) */
  var BAD_URL = /^\s*(javascript|vbscript|data):/i;
  function cleanHtml(html) {
    var t = document.createElement('template');
    t.innerHTML = html;
    $$('script, style, object, embed', t.content).forEach(function (n) {
      n.parentNode.removeChild(n);
    });
    $$('*', t.content).forEach(function (n) {
      Array.prototype.slice.call(n.attributes).forEach(function (at) {
        var url = /^(href|src|action|formaction|xlink:href)$/i.test(at.name);
        if (/^on/i.test(at.name) || (url && BAD_URL.test(at.value) && !/^\s*data:image\//i.test(at.value))) n.removeAttribute(at.name);
      });
    });
    return t.innerHTML;
  }
  function applyCode() {
    var tab = code.tab,
      v = $('#ptsCodeArea').value;
    if (v === codeSource(tab)) {
      code.draft[tab] = null;
      noteCode();
      return;
    }
    if (tab === 'css') canvas.setCss(v, T.editCss || 'Edit CSS');
    else {
      var html = cleanHtml(v);
      canvas.structure(T.editHtml || 'Edit HTML', function (model) {
        var desc = model.descColumn(),
          twigIf = desc && desc.props.twigIf ? desc.props.twigIf : null;
        var m = root.PtsEngine.parse(html, { source: D.table.html, params: D.table.params, css: D.table.css, viewId: D.table.view_id });
        if (twigIf) {
          var nd = m.descColumn();
          if (nd && !nd.props.twigIf) nd.props.twigIf = twigIf;
        }
        model.root = m.root;
      });
    }
    code.draft[tab] = null;
    showCode();
  }

  // Inspector: nothing selected → table settings (pts-inspector.js); a part of the table → its header and help
  var insp = root.PtsInspector.create({
    canvas: canvas,
    data: D,
    i18n: T,
    el: { head: $('#ptsIhead'), tabs: $('#ptsItabs'), search: $('#ptsSetSearch'), body: $('#ptsIbody') },
    other: function (sel) {
      if (sel.type === 'col' && sel.comp.props.kind === 'plan') return insp.planBody(sel.comp);
      if (sel.type === 'part' && sel.comp.type === 'cell') {
        var rb = insp.rowBody(sel.comp);
        if (rb) return rb;
      }
      var title = canvas.label(sel);
      var KIND_ICON = { txt: 'fa-font', btn: 'fa-hand-pointer-o', icon: 'fa-star-o', img: 'fa-picture-o', video: 'fa-youtube-play', texticon: 'fa-check-square-o', pay: 'fa-credit-card', list: 'fa-list-ul', price: 'fa-usd' };
      var icon = sel.type === 'col' ? 'fa-columns' : sel.type === 'switch' ? 'fa-toggle-on' : sel.type === 'part' ? 'fa-square-o' : KIND_ICON[sel.comp.props.kind] || 'fa-font';
      var col = sel.comp.closest(function (p) {
        return p.type === 'column';
      });
      var head = '<div class="hi"><i class="fa ' + icon + '"></i></div><div class="ht"><b>' + esc(title) + '</b><span>' + esc(col ? canvas.planName(col) : '') + '</span></div>';
      if (sel.type === 'obj' && sel.comp.props.kind === 'btn') {
        var bb = insp.buttonBody(sel.comp);
        bb.head = head;
        return bb;
      }
      if (sel.type === 'obj' && sel.comp.props.kind === 'icon') {
        var ib = insp.iconBody(sel.comp);
        ib.head = head;
        return ib;
      }
      if (sel.type === 'obj' && sel.comp.props.kind === 'woo') {
        var wb = insp.wooBody(sel.comp);
        wb.head = head;
        return wb;
      }
      if (sel.type === 'obj' && (sel.comp.props.kind === 'bar' || sel.comp.props.kind === 'circle')) {
        var mb = insp.meterBody(sel.comp);
        mb.head = head;
        return mb;
      }
      if (sel.type === 'obj' && sel.comp.props.kind === 'countdown') {
        var cb = insp.countdownBody(sel.comp);
        cb.head = head;
        return cb;
      }
      if (sel.type === 'obj' && sel.comp.props.kind === 'stars') {
        var sb = insp.starsBody(sel.comp);
        sb.head = head;
        return sb;
      }
      if (sel.type === 'obj' && sel.comp.props.kind === 'price') {
        var pb = insp.priceBody(sel.comp);
        pb.head = head;
        return pb;
      }
      if (sel.type === 'obj' && (sel.comp.props.kind === 'img' || sel.comp.props.kind === 'video')) {
        var mb = insp.imageBody(sel.comp);
        mb.head = head;
        return mb;
      }
      // the switch picked on the canvas: its own settings (the Switch tab of the table settings), not an empty panel
      if (sel.type === 'switch' && insp.toggleBody) {
        return { head: head, tabs: [['toggle', insp.t('toggle', 'Switch')]], body: insp.toggleBody() };
      }
      var body = '';
      if (sel.type === 'obj' && { txt: 1, btn: 1, pay: 1, texticon: 1, list: 1, price: 1 }[sel.comp.props.kind]) {
        body = '<p class="note">' + esc(T.editHint || 'Double-click the text on the canvas to edit it. The toolbar above it has font, size, bold, colour, link, tooltip and align.') + '</p><button class="btn sm" data-ib="edit"><i class="fa fa-i-cursor"></i> ' + esc(T.editText || 'Edit text') + '</button>';
      }
      if (sel.type === 'obj') {
        // every object: Content (how to edit it) and Advanced (id / class / style, as the old Attributes menu)
        var ob = insp.withAdvanced(sel.comp, { tabs: [['content', (T.insp && T.insp.content) || 'Content']], body: body ? '<div class="sec" data-tab="content">' + body + '</div>' : '' });
        ob.head = head;
        return ob;
      }
      return { head: head, tabs: [], body: body };
    },
  });
  // Left panel: Objects / Structure / Design
  var tree = root.PtsTree ? root.PtsTree.create({ canvas: canvas, i18n: T, el: $('#ptsTree') }) : null;
  $('#ptsLeft .ltabs').addEventListener('click', function (e) {
    var b = e.target.closest('[data-ltab]');
    if (!b) return;
    var t = b.getAttribute('data-ltab');
    $$('#ptsLeft .ltabs [data-ltab]').forEach(function (x) {
      x.classList.toggle('on', x === b);
      x.setAttribute('aria-selected', String(x === b));
    });
    $$('#ptsLeft .lpane').forEach(function (p) {
      p.classList.toggle('on', p.getAttribute('data-lpane') === t);
    });
    if (t === 'structure' && tree) tree.shown();
    if (t === 'design' && design) design.render();
  });
  var palette = root.PtsPalette
    ? root.PtsPalette.create({
        canvas: canvas,
        i18n: T,
        data: D,
        el: $('#ptsObjects'),
        toast: function (t) {
          toast(t);
        },
        onBadge: function (col) {
          insp.setBadge(col, insp.badgeData(col), true, (T.insp && T.insp.badge) || 'Badge');
          renderInspector();
        },
      })
    : null;
  canvas.originalId = canvas.savedOriginalId = +D.table.original_id || 0;
  // Pictures and videos on the canvas: handles, crop, quick buttons (pts-media.js)
  var media = root.PtsMedia ? root.PtsMedia.create({ canvas: canvas, inspector: insp, i18n: T, spots: $('#ptsSpots') }) : null;
  if (media) {
    insp.onCrop = function (obj) {
      media.startCrop(obj);
    };
    canvas.o.onMediaDbl = function (obj) {
      media.startCrop(obj);
    };
  }
  var bars = root.PtsBars
    ? root.PtsBars.create({
        canvas: canvas,
        i18n: T,
        el: { strip: $('#ptsPlanStrip'), colBar: $('#ptsColBar'), spots: $('#ptsSpots') },
        onParams: function () {
          renderInspector();
        },
      })
    : null;
  var design = root.PtsDesign
    ? root.PtsDesign.create({
        canvas: canvas,
        i18n: T,
        data: D,
        el: $('#ptsDesign'),
        toast: function (t) {
          toast(t);
        },
      })
    : null;
  // Switch options (PRO): the option the canvas shows, chosen in the top bar or on the switch itself
  function renderStates() {
    var bar = $('#ptsStateBar'),
      so = canvas.model ? canvas.switchOpts() : { options: [] },
      on = !!canvas.model && !!canvas.model.switchBox() && so.options.length > 1;
    bar.classList.toggle('off', !on);
    var name = function (k) {
      var o = so.options.filter(function (x) {
        return x.key === k;
      })[0];
      return o ? o.name : k;
    };
    $('#ptsStates').innerHTML = on
      ? so.options
          .map(function (o) {
            var def = o.key === so.selected;
            return '<button type="button" data-state="' + esc(o.key) + '" class="' + (o.key === canvas.state ? 'on' : '') + '" title="' + esc(def ? T.stateDefault || 'Visitors see this option first' : T.stateEdit || 'Edit this option') + '">' + esc(o.name) + (def ? ' <span class="def">●</span>' : '') + '</button>';
          })
          .join('')
      : '';
    var b = $('#ptsStateBanner');
    if (on && canvas.state && canvas.state !== so.selected) {
      b.innerHTML = '<i class="fa fa-toggle-on"></i><span>' + (T.stateBanner || 'You are editing option <b>%1$s</b>. Texts, prices and buttons you change now belong to this option; the others stay as they are. Visitors see <b>%2$s</b> first.').replace('%1$s', esc(name(canvas.state))).replace('%2$s', esc(name(so.selected))) + '</span>';
      b.classList.add('on');
    } else b.classList.remove('on');
  }
  $('#ptsStates').addEventListener('click', function (e) {
    var b = e.target.closest('[data-state]');
    if (b) canvas.showState(b.getAttribute('data-state'));
  });
  function renderInspector() {
    $('#ptsCrumbs').innerHTML = crumbs(canvas.sel);
    renderStates();
    insp.render();
    if (tree) tree.render();
    if (palette) palette.render();
    if (design && $('#ptsDesign').classList.contains('on')) design.render();
  }
  $('#ptsIbody').addEventListener('click', function (e) {
    var b = e.target.closest('[data-ib]');
    if (b && b.getAttribute('data-ib') === 'edit' && canvas.sel) canvas.startEdit(canvas.sel.comp);
  });
  $('#ptsCrumbs').addEventListener('click', function (e) {
    var b = e.target.closest('[data-crumb]');
    if (!b || !canvas.sel) return;
    var c = b.getAttribute('data-crumb'),
      comp = canvas.sel.comp;
    if (c === 'table') canvas.select(null);
    else if (c === 'col') canvas.select({ type: 'col', comp: comp.closest(function (p) { return p.type === 'column'; }) });
    else if (c === 'part') canvas.select({ type: 'part', comp: comp.closest(function (p) { return p.type === 'cell' || (p.type === 'part' && p.props.part !== 'rows'); }) });
  });
  // the handle of the chip: the selected object is dragged to any place of the table
  $('#ptsSelChip').addEventListener('pointerdown', function (e) {
    if (e.target.closest('[data-sel=drag]')) canvas.startObjectDrag(e, (T.tree && T.tree.moveObject) || 'Move object');
  });
  $('#ptsSelChip').addEventListener('click', function (e) {
    if (e.target.closest('[data-sel=parent]')) canvas.selectParent();
    var mv = e.target.closest('[data-sel=up], [data-sel=down]');
    if (mv && !mv.disabled) canvas.moveSel(mv.getAttribute('data-sel') === 'up' ? -1 : 1, { row: (T.insp && T.insp.moveRow) || 'Move row', obj: (T.tree && T.tree.moveObject) || 'Move object' });
    if (e.target.closest('[data-sel=del]')) canvas.deleteSel(delLabels());
    if (e.target.closest('[data-sel=dup]')) canvas.duplicateSel(dupLabels());
  });

  // ---------------------------------------------------------------- start
  canvas
    .start()
    .then(function () {
      // the left panel as it was left (closed: the canvas gets its width)
      try {
        if (localStorage.getItem('ptsBuilderLeftClosed') === '1') {
          $('#ptsMain').classList.add('lcol');
          var lc = $('[data-act=lcollapse] i');
          if (lc) lc.className = 'fa fa-chevron-right';
        }
      } catch (er) {}
      setDevice('desktop');
      renderStatus();
      renderInspector();
      offerBackup();
      root.addEventListener('resize', function () {
        setDevice(canvas.device);
      });
      // the canvas follows the width of its area (the left panel opened or closed, with its transition)
      if (root.ResizeObserver) {
        var lastW = 0,
          rt = null;
        new root.ResizeObserver(function () {
          var w = $('#ptsScroll').clientWidth;
          if (Math.abs(w - lastW) < 2) return;
          lastW = w;
          clearTimeout(rt);
          rt = setTimeout(function () {
            setDevice(canvas.device);
          }, 60);
        }).observe($('#ptsScroll'));
      }
      root.ptsBuilder = { canvas: canvas, history: history, save: save, data: D, inspector: insp, media: media, palette: palette };
    })
    .catch(function (e) {
      if (root.console) root.console.error(e);
      toast(T.canvasError);
    });
})(window);
