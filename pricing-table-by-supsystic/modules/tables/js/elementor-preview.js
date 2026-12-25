/**
 * Elementor preview: starts each "Pricing Tables" widget's table like the page does. The widget prints its
 * table data next to the table in the editor (script.pts-builder-table). The plugin's front-end files come with the
 * widgets, from the preview REST route, once per table (a table may need more than the others, e.g. the nonce of the
 * PRO "toggle by header" mode; files already on the page are skipped), so a preview without a Classic pricing table
 * loads none of them.
 */
(function (window, document) {
  'use strict';
  var config = window.ptsElementorPreviewData || {};
  // The Elementor preview is not the page: PRO counts no views or clicks here (frontend.pro.tables.js)
  window.ptsPreviewMode = true;
  var loaded = {};

  function ensureAssets(tableId) {
    var key = String(tableId);
    if (!loaded[key]) {
      loaded[key] = window
        .fetch(config.previewUrl + encodeURIComponent(key), { credentials: 'same-origin', headers: { 'X-WP-Nonce': config.nonce } })
        .then(function (response) {
          if (!response.ok) {
            throw new Error('preview ' + response.status);
          }
          return response.json();
        })
        .then(function (response) {
          return window.ptsBuilderPreview.loadAssets(document, response.assets || '');
        })
        .catch(function (error) {
          delete loaded[key];
          throw error;
        });
    }
    return loaded[key];
  }

  function onReady($scope) {
    var scope = $scope && $scope[0];
    var holder = scope && scope.querySelector('script.pts-builder-table');
    if (!holder || !window.ptsBuilderPreview) {
      return;
    }
    var table;
    try {
      table = JSON.parse(holder.textContent);
    } catch (e) {
      return;
    }
    ensureAssets(table.id).then(
      function () {
        window.ptsBuilderPreview.initTable(document, table);
      },
      function () {}
    );
  }

  window.jQuery(window).on('elementor/frontend/init', function () {
    if (window.elementorFrontend && window.elementorFrontend.hooks) {
      window.elementorFrontend.hooks.addAction('frontend/element_ready/' + (config.widget || 'supsystic_classic_pricing_table') + '.default', onReady);
    }
  });
})(window, document);
