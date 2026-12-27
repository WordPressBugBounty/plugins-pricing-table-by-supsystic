<?php
// The page of a new table: the template library (js/builder/pts-library.js). "Use" asks the name, makes the table
// from the template (createFromTpl: tpl_uid, or original_id of my template) and opens the builder.
if (!defined('ABSPATH')) {
  exit();
}
?>
<section class="ptsNewLib">
	<div id="ptsLibNew"></div>
	<noscript><p><?php esc_html_e('The templates need JavaScript.', 'pricing-table-by-supsystic'); ?></p></noscript>
</section>
<script>
(function () {
  function start() {
    var D = window.ptsLibNew, el = document.getElementById('ptsLibNew');
    if (!D || !el || !window.PtsLibrary) return;
    window.PtsLibrary.create({
      items: D.items,
      i18n: D.i18n,
      isPro: D.isPro,
      ajaxUrl: D.ajaxUrl,
      nonce: D.nonce,
      proUrl: D.proUrl,
      mode: 'new',
      needName: true,
      inline: el,
      onUse: function (item, name, opts) {
        var fd = new FormData();
        fd.append('mod', 'tables');
        fd.append('action', 'createFromTpl');
        fd.append('reqType', 'ajax');
        fd.append('pl', 'pts');
        fd.append('pts_nonce', D.nonce);
        fd.append('label', name);
        if (item.uid) fd.append('tpl_uid', item.uid);
        else fd.append('original_id', String(item.id));
        // the colours picked in the preview (a palette of the template; none = its own)
        if (item.uid && opts && opts.palette) fd.append('tpl_palette', opts.palette);
        return fetch(D.ajaxUrl, { method: 'POST', body: fd, credentials: 'same-origin' })
          .then(function (r) { return r.json(); })
          .then(function (res) {
            if (!res || res.error || !res.data || !res.data.edit_link) {
              throw new Error((res && res.errors && (Array.isArray(res.errors) ? res.errors.join(' ') : String(res.errors))) || '');
            }
            window.location.href = res.data.edit_link;
            return true;
          });
      },
    }).open();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();
})();
</script>
