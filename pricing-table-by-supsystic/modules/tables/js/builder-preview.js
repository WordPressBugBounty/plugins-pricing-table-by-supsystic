/**
 * Pricing Tables previews in the page builders (Gutenberg canvas, Elementor preview): window.ptsBuilderPreview.
 *
 * - loadAssets(doc, html): adds the <link>/<style>/<script> tags of the preview REST route to that document, in order,
 *   once. A file already there is skipped; an inline script (localized data) runs when its text is new.
 * - initTable(doc, table): starts a rendered table the way the page does for window.ptsTables (frontend.pts.base.js).
 */
(function (window) {
  'use strict';
  if (window.ptsBuilderPreview) {
    return;
  }

  // Another loader (another plugin's block) may have added jQuery and still be loading it: wait for it
  function whenJQuery(win, done) {
    var tries = 0;
    (function check() {
      if (win.jQuery || tries++ > 200) {
        done();
      } else {
        win.setTimeout(check, 50);
      }
    })();
  }

  function loadAssets(doc, html) {
    var win = doc.defaultView;
    // A page builder's preview, not the page: PRO counts no views or clicks here and waits for initTable() to start
    // the effects of a table (frontend.pro.tables.js)
    win.ptsPreviewMode = true;
    doc.__ptsInline = doc.__ptsInline || {};
    doc.__ptsQueue = (doc.__ptsQueue || Promise.resolve()).then(function () {
      return new Promise(function (resolve) {
        var holder = doc.createElement('template');
        holder.innerHTML = html || '';
        var nodes = Array.prototype.slice.call(holder.content.childNodes);
        var index = 0;
        function next() {
          if (index >= nodes.length) {
            resolve();
            return;
          }
          var node = nodes[index++];
          if (node.nodeType !== 1) {
            next();
            return;
          }
          var id = node.id || '';
          if (node.tagName === 'LINK') {
            if (!(id && doc.getElementById(id)) && !doc.querySelector('link[href="' + node.getAttribute('href') + '"]')) {
              doc.head.appendChild(doc.importNode(node, true));
            }
            next();
            return;
          }
          if (node.tagName === 'STYLE') {
            if (doc.__ptsInline[id || node.textContent] !== node.textContent) {
              doc.__ptsInline[id || node.textContent] = node.textContent;
              doc.head.appendChild(doc.importNode(node, true));
            }
            next();
            return;
          }
          if (node.tagName !== 'SCRIPT') {
            next();
            return;
          }
          var src = node.getAttribute('src');
          if (src) {
            var isJQuery = /^jquery(-core|-migrate)?-js$/.test(id);
            // A second jQuery would drop what other scripts attached to the first
            if ((id && doc.getElementById(id)) || doc.querySelector('script[src="' + src + '"]') || (win.jQuery && isJQuery)) {
              if (isJQuery) {
                whenJQuery(win, next);
              } else {
                next();
              }
              return;
            }
          } else if (doc.__ptsInline[id || node.textContent] === node.textContent) {
            next();
            return;
          }
          var script = doc.createElement('script');
          Array.prototype.forEach.call(node.attributes, function (attribute) {
            if (!(attribute.name === 'id' && doc.getElementById(attribute.value))) {
              script.setAttribute(attribute.name, attribute.value);
            }
          });
          if (src) {
            script.async = false;
            script.onload = next;
            script.onerror = next;
            doc.head.appendChild(script);
          } else {
            doc.__ptsInline[id || node.textContent] = node.textContent;
            script.text = node.textContent;
            doc.head.appendChild(script);
            next();
          }
        }
        next();
      });
    });
    return doc.__ptsQueue;
  }

  // Same as the page's start for each table of window.ptsTables (frontend.pts.base.js, document ready)
  function initTable(doc, table) {
    var win = doc.defaultView;
    var $ = win && win.jQuery;
    if (!$ || !table || !table.view_id) {
      return false;
    }
    // Like window.ptsTables on the page: the PRO "toggle by header" mode looks the table up there when it loads it
    if (!win.ptsTables || typeof win.ptsTables.push !== 'function') {
      win.ptsTables = [];
    }
    if (!win.ptsTables.some(function (item) { return item && item.view_id === table.view_id; })) {
      win.ptsTables.push(table);
    }
    var $block = $(doc.getElementById(table.view_id));
    if (!$block.length || $block.data('ptsBuilderInit')) {
      return false;
    }
    if (!win.g_ptsBlockFabric && typeof win._ptsInitFabric === 'function') {
      win._ptsInitFabric();
    }
    if (!win.g_ptsBlockFabric) {
      return false;
    }
    $block.data('ptsBuilderInit', 1);
    win.g_ptsBlockFabric.addFromHtml(table, $block);
    $('body', doc).trigger('set_default_position');
    if (table.unique_id === '7m6k5X0i') {
      $block.attr('data-unique_id', table.unique_id);
    }
    if (win.g_ptsUniqueIdArray && win.g_ptsUniqueIdArray.indexOf(table.unique_id) !== -1) {
      $block.attr('data-unique_id', table.unique_id);
      var enableHeader = '1';
      if (table.params && typeof table.params.enb_head_row !== 'undefined') {
        enableHeader = typeof table.params.enb_head_row.val !== 'undefined' ? '0' : '1';
      }
      $(doc.body).trigger('overlay_toggle', [table.unique_id, enableHeader]);
    }
    // The PRO switch (Monthly / Yearly, ...) of this table, as the page sets it up after the tables. PRO set up only the
    // tables that were there when it loaded; one without this call leaves the switch of a later table still.
    if (typeof win.ptsProInitToggles === 'function') {
      win.ptsProInitToggles($block[0]);
    }
    // The PRO effects of the builder (entrance animation, sticky headers, groups of rows, usage slider) and the
    // countdowns: PRO starts them for the tables that are there when it loads, the previews add theirs later
    if (typeof win.ptsProInitEffects === 'function') {
      win.ptsProInitEffects($block[0]);
    }
    if (typeof win.ptsProInitCountdowns === 'function') {
      win.ptsProInitCountdowns();
    }
    win.setTimeout(function () {
      $('body', doc).trigger('resize');
      $(win).trigger('resize');
    }, 300);
    return true;
  }

  window.ptsBuilderPreview = { version: 3, loadAssets: loadAssets, initTable: initTable };
})(window);
