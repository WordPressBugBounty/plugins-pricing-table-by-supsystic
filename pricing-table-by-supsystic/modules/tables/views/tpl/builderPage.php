<?php
/**
 * The builder page: a document of its own (full screen). Filled by modules/tables/js/builder/pts-app.js.
 *
 * @var tablesViewPts $this
 */
$t = $this->builderTable;
if (!function_exists('wp_print_media_templates')) {
  require_once ABSPATH . WPINC . '/media-template.php';
}
?><!DOCTYPE html>
<html <?php language_attributes(); ?> data-theme="light">
<head>
<meta charset="<?php echo esc_attr(get_option('blog_charset')); ?>">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title><?php echo esc_html($this->builderTitle); ?></title>
<?php
wp_print_styles();
wp_print_head_scripts();
?>
</head>
<body class="pts-builder-body">
<div class="ed" id="ptsBuilder">
  <header class="top" role="toolbar" aria-label="<?php esc_attr_e('Table editor toolbar', 'pricing-table-by-supsystic'); ?>">
    <a class="tb ic back" href="<?php echo esc_url(framePts::_()->getModule('options')->getTabUrl('tables')); ?>" title="<?php esc_attr_e('Back to all tables', 'pricing-table-by-supsystic'); ?>" data-act="back"><i class="fa fa-arrow-left"></i></a>
    <div class="brand" title="Pricing Tables by Supsystic"><span class="logo"><img src="<?php echo esc_url(PTS_ASSETS_PATH . 'img/supsystic-logo.png'); ?>" alt="Supsystic" width="28" height="28"></span></div>
    <div class="name">
      <span class="name-t" id="ptsName" spellcheck="false"><?php echo esc_html($t['label']); ?></span>
      <button class="tb ic sm" data-act="rename" title="<?php esc_attr_e('Rename table', 'pricing-table-by-supsystic'); ?>"><i class="fa fa-pencil"></i></button>
    </div>
    <div class="status" id="ptsStatus" role="status" aria-live="polite"><span class="dot"></span><span class="st-t"><?php esc_html_e('Saved', 'pricing-table-by-supsystic'); ?></span></div>
    <span class="vsep"></span>
    <div class="grp">
      <button class="tb ic" id="ptsUndo" data-act="undo" title="<?php esc_attr_e('Undo (Ctrl+Z)', 'pricing-table-by-supsystic'); ?>" disabled><i class="fa fa-undo"></i></button>
      <button class="tb ic" id="ptsRedo" data-act="redo" title="<?php esc_attr_e('Redo (Ctrl+Shift+Z)', 'pricing-table-by-supsystic'); ?>" disabled><i class="fa fa-repeat"></i></button>
      <button class="tb ic" data-act="history" title="<?php esc_attr_e('History', 'pricing-table-by-supsystic'); ?>"><i class="fa fa-history"></i></button>
      <button class="tb ic" data-act="code" title="<?php esc_attr_e('Edit HTML / CSS', 'pricing-table-by-supsystic'); ?>"><i class="fa fa-code"></i></button>
      <button class="tb ic" data-act="clone" title="<?php esc_attr_e('Clone to a new table', 'pricing-table-by-supsystic'); ?>"><i class="fa fa-files-o"></i></button>
    </div>
    <span class="vsep"></span>
    <div class="seg" id="ptsDevices" role="group" aria-label="<?php esc_attr_e('Device', 'pricing-table-by-supsystic'); ?>">
      <button data-dev="desktop" class="on" title="<?php esc_attr_e('Desktop', 'pricing-table-by-supsystic'); ?>"><i class="fa fa-desktop"></i></button>
      <button data-dev="tablet" title="<?php esc_attr_e('Tablet · 768 px', 'pricing-table-by-supsystic'); ?>"><i class="fa fa-tablet"></i></button>
      <button data-dev="phone" title="<?php esc_attr_e('Phone · 390 px', 'pricing-table-by-supsystic'); ?>"><i class="fa fa-mobile" style="font-size:18px"></i></button>
    </div>
    <div class="states off" id="ptsStateBar" title="<?php esc_attr_e('Switch option you are editing (PRO)', 'pricing-table-by-supsystic'); ?>">
      <span class="st-lbl"><i class="fa fa-toggle-on"></i></span>
      <div class="seg" id="ptsStates" role="group" aria-label="<?php esc_attr_e('Switch option', 'pricing-table-by-supsystic'); ?>"></div>
    </div>
    <div class="states off" id="ptsStateBar" title="<?php esc_attr_e('Switch option you are editing', 'pricing-table-by-supsystic'); ?>">
      <span class="st-lbl"><i class="fa fa-toggle-on"></i></span>
      <div class="seg" id="ptsStates" role="group" aria-label="<?php esc_attr_e('Switch option', 'pricing-table-by-supsystic'); ?>"></div>
    </div>
    <span class="flex1"></span>
    <div class="sc" title="<?php esc_attr_e('Shortcode', 'pricing-table-by-supsystic'); ?>">
      <code class="sc-full">[<?php echo esc_html(PTS_SHORTCODE); ?> id=<?php echo (int) $t['id']; ?>]</code><code class="sc-short">id=<?php echo (int) $t['id']; ?></code>
      <button class="tb ic sm" data-act="copy" title="<?php esc_attr_e('Copy shortcode', 'pricing-table-by-supsystic'); ?>"><i class="fa fa-clone"></i></button>
    </div>
    <button class="tb ic" data-act="theme" title="<?php esc_attr_e('Light / dark', 'pricing-table-by-supsystic'); ?>"><i class="fa fa-moon-o"></i></button>
    <button class="btn pri clean" id="ptsSave" data-act="save" title="<?php esc_attr_e('Save (Ctrl+S)', 'pricing-table-by-supsystic'); ?>"><i class="fa fa-check"></i><span><?php esc_html_e('Save', 'pricing-table-by-supsystic'); ?></span></button>
  </header>

  <div class="main" id="ptsMain">
    <aside class="left" id="ptsLeft" aria-label="<?php esc_attr_e('Objects, structure and design', 'pricing-table-by-supsystic'); ?>">
      <nav class="ltabs" role="tablist">
        <button role="tab" data-ltab="objects" class="on"><i class="fa fa-th-large"></i><span><?php esc_html_e('Objects', 'pricing-table-by-supsystic'); ?></span></button>
        <button role="tab" data-ltab="structure"><i class="fa fa-sitemap"></i><span><?php esc_html_e('Structure', 'pricing-table-by-supsystic'); ?></span></button>
        <button role="tab" data-ltab="design"><i class="fa fa-paint-brush"></i><span><?php esc_html_e('Design', 'pricing-table-by-supsystic'); ?></span></button>
      </nav>
      <div class="lpane on" data-lpane="objects" id="ptsObjects"></div>
      <div class="lpane" data-lpane="structure" id="ptsTree"></div>
      <div class="lpane" data-lpane="design" id="ptsDesign"></div>
    </aside>

    <section class="center" id="ptsCenter">
      <div class="statebanner" id="ptsStateBanner" aria-live="polite"></div>
      <div class="statebanner" id="ptsBackupBanner" role="alert">
        <i class="fa fa-life-ring"></i>
        <span><?php esc_html_e('This table has changes that were not saved (the tab was closed). Bring them back?', 'pricing-table-by-supsystic'); ?></span>
        <span class="flex1"></span>
        <button class="btn sm" data-bk="discard"><?php esc_html_e('Discard', 'pricing-table-by-supsystic'); ?></button>
        <button class="btn sm pri" data-bk="restore"><?php esc_html_e('Bring back', 'pricing-table-by-supsystic'); ?></button>
      </div>
      <button class="lcollapse" data-act="lcollapse" title="<?php esc_attr_e('Hide the left panel', 'pricing-table-by-supsystic'); ?>"><i class="fa fa-chevron-left"></i></button>
      <div class="planstrip" id="ptsPlanStrip" aria-label="<?php esc_attr_e('Plans', 'pricing-table-by-supsystic'); ?>">
        <span class="ps-hint"><?php esc_html_e('Plans: point at a plan to move, copy or delete it', 'pricing-table-by-supsystic'); ?></span>
        <div class="colbar" id="ptsColBar">
          <button type="button" class="drag" data-col="drag" title="<?php esc_attr_e('Drag to move the plan', 'pricing-table-by-supsystic'); ?>"><i class="fa fa-arrows"></i></button>
          <span class="colbar-t"></span>
          <button type="button" data-col="dup" title="<?php esc_attr_e('Duplicate plan', 'pricing-table-by-supsystic'); ?>"><i class="fa fa-clone"></i></button>
          <button type="button" data-col="settings" title="<?php esc_attr_e('Plan settings', 'pricing-table-by-supsystic'); ?>"><i class="fa fa-sliders"></i></button>
          <button type="button" data-col="del" title="<?php esc_attr_e('Delete plan', 'pricing-table-by-supsystic'); ?>"><i class="fa fa-trash-o"></i></button>
        </div>
      </div>
      <div class="scroll" id="ptsScroll">
        <div class="stage" id="ptsStage">
          <div class="frame" id="ptsFrame"><iframe id="ptsCanvas" title="<?php esc_attr_e('Table canvas', 'pricing-table-by-supsystic'); ?>"></iframe></div>
          <div class="spots" id="ptsSpots" aria-hidden="true">
            <div class="spot hover" id="ptsSpHover"><span class="spot-lbl"></span></div>
            <div class="spot sel" id="ptsSpSel">
              <div class="chip" id="ptsSelChip">
                <span class="chip-t"></span>
                <button type="button" class="drag" data-sel="drag" title="<?php esc_attr_e('Drag to move it anywhere in the table', 'pricing-table-by-supsystic'); ?>"><i class="fa fa-arrows"></i></button>
                <button data-sel="up" title="<?php esc_attr_e('Move up', 'pricing-table-by-supsystic'); ?>"><i class="fa fa-arrow-up"></i></button>
                <button data-sel="down" title="<?php esc_attr_e('Move down', 'pricing-table-by-supsystic'); ?>"><i class="fa fa-arrow-down"></i></button>
                <button data-sel="parent" title="<?php esc_attr_e('Select parent (Esc)', 'pricing-table-by-supsystic'); ?>"><i class="fa fa-level-up"></i></button>
                <button data-sel="dup" title="<?php esc_attr_e('Duplicate (Ctrl+D)', 'pricing-table-by-supsystic'); ?>"><i class="fa fa-clone"></i></button>
                <button data-sel="del" title="<?php esc_attr_e('Delete (Del)', 'pricing-table-by-supsystic'); ?>"><i class="fa fa-trash-o"></i></button>
              </div>
            </div>
            <div class="colrz" id="ptsColRz" title="<?php esc_attr_e('Drag to change the width of the plans', 'pricing-table-by-supsystic'); ?>"><span></span></div>
            <div class="rowbar" id="ptsRowBar">
              <button type="button" class="drag" data-row="drag" title="<?php esc_attr_e('Drag to move the row', 'pricing-table-by-supsystic'); ?>"><i class="fa fa-arrows-v"></i></button>
              <button type="button" data-row="add" title="<?php esc_attr_e('Add a row below (all plans)', 'pricing-table-by-supsystic'); ?>"><i class="fa fa-plus"></i></button>
              <button type="button" data-row="del" title="<?php esc_attr_e('Delete row (all plans)', 'pricing-table-by-supsystic'); ?>"><i class="fa fa-trash-o"></i></button>
            </div>
            <button type="button" class="addcol" id="ptsAddCol" title="<?php esc_attr_e('Add a plan', 'pricing-table-by-supsystic'); ?>"><i class="fa fa-plus"></i><span><?php esc_html_e('Add plan', 'pricing-table-by-supsystic'); ?></span></button>
            <button type="button" class="addrow" id="ptsAddRow" title="<?php esc_attr_e('Add a row to every plan', 'pricing-table-by-supsystic'); ?>"><i class="fa fa-plus"></i></button>
            <div class="dropline" id="ptsDropLine"></div>
            <div class="tipsize" id="ptsTipSize"></div>
            <div class="mini" id="ptsMini" role="toolbar" aria-label="<?php esc_attr_e('Text formatting', 'pricing-table-by-supsystic'); ?>">
              <select data-mini="font" title="<?php esc_attr_e('Font', 'pricing-table-by-supsystic'); ?>"><option value=""><?php esc_html_e('Font', 'pricing-table-by-supsystic'); ?></option></select>
              <select data-mini="size" title="<?php esc_attr_e('Size', 'pricing-table-by-supsystic'); ?>"><option value=""><?php esc_html_e('Size', 'pricing-table-by-supsystic'); ?></option><option>8pt</option><option>10pt</option><option>12pt</option><option>14pt</option><option>16pt</option><option>18pt</option><option>24pt</option><option>36pt</option><option>48pt</option><option>60pt</option><option>72pt</option></select>
              <span class="msep"></span>
              <button data-mini="bold" title="<?php esc_attr_e('Bold (Ctrl+B)', 'pricing-table-by-supsystic'); ?>"><i class="fa fa-bold"></i></button>
              <button data-mini="italic" title="<?php esc_attr_e('Italic (Ctrl+I)', 'pricing-table-by-supsystic'); ?>"><i class="fa fa-italic"></i></button>
              <button data-mini="strikeThrough" title="<?php esc_attr_e('Strikethrough', 'pricing-table-by-supsystic'); ?>"><i class="fa fa-strikethrough"></i></button>
              <label class="mcolor" title="<?php esc_attr_e('Text colour', 'pricing-table-by-supsystic'); ?>"><i class="fa fa-font"></i><input type="color" data-mini="color" value="#000000"><span class="mbar"></span></label>
              <span class="msep"></span>
              <button data-mini="link" title="<?php esc_attr_e('Link', 'pricing-table-by-supsystic'); ?>"><i class="fa fa-link"></i></button>
              <button data-mini="tooltip" title="<?php esc_attr_e('Tooltip', 'pricing-table-by-supsystic'); ?>"><i class="fa fa-comment-o"></i></button>
              <span class="msep"></span>
              <button data-mini="justifyLeft" title="<?php esc_attr_e('Align left', 'pricing-table-by-supsystic'); ?>"><i class="fa fa-align-left"></i></button>
              <button data-mini="justifyCenter" title="<?php esc_attr_e('Align centre', 'pricing-table-by-supsystic'); ?>"><i class="fa fa-align-center"></i></button>
              <button data-mini="justifyRight" title="<?php esc_attr_e('Align right', 'pricing-table-by-supsystic'); ?>"><i class="fa fa-align-right"></i></button>
              <span class="msep"></span>
              <button data-mini="removeFormat" title="<?php esc_attr_e('Clear formatting', 'pricing-table-by-supsystic'); ?>"><i class="fa fa-eraser"></i></button>
              <button data-mini="pin" title="<?php esc_attr_e('Pin the toolbar to the top', 'pricing-table-by-supsystic'); ?>"><i class="fa fa-thumb-tack"></i></button>
              <div class="mpop" id="ptsLinkPop">
                <label><?php esc_html_e('URL', 'pricing-table-by-supsystic'); ?><input id="ptsLpUrl" autocomplete="off" placeholder="<?php esc_attr_e('https://… or type to search the site', 'pricing-table-by-supsystic'); ?>" aria-controls="ptsLpRes"></label>
                <div class="lp-res" id="ptsLpRes" role="listbox" aria-label="<?php esc_attr_e('Posts and pages', 'pricing-table-by-supsystic'); ?>"></div>
                <label class="ck"><input type="checkbox" id="ptsLpNew"> <?php esc_html_e('Open in a new window', 'pricing-table-by-supsystic'); ?></label>
                <label class="ck"><input type="checkbox" id="ptsLpNofollow"> <?php esc_html_e('Add rel="nofollow"', 'pricing-table-by-supsystic'); ?></label>
                <div class="row-r"><button class="btn sm" data-lp="remove"><?php esc_html_e('Remove link', 'pricing-table-by-supsystic'); ?></button><button class="btn sm pri" data-lp="apply"><?php esc_html_e('Apply', 'pricing-table-by-supsystic'); ?></button></div>
              </div>
              <div class="mpop" id="ptsTipPop">
                <label><?php esc_html_e('Tooltip text', 'pricing-table-by-supsystic'); ?><textarea id="ptsTpText" rows="2"></textarea></label>
                <div class="row-r"><button class="btn sm" data-tp="remove"><?php esc_html_e('Remove', 'pricing-table-by-supsystic'); ?></button><button class="btn sm pri" data-tp="apply"><?php esc_html_e('Apply', 'pricing-table-by-supsystic'); ?></button></div>
              </div>
            </div>
          </div>
        </div>
      </div>
      <div class="cfoot">
        <span id="ptsDevInfo"></span>
        <span class="flex1"></span>
        <span class="kbdhint"><kbd><?php esc_html_e('Double-click', 'pricing-table-by-supsystic'); ?></kbd> <?php esc_html_e('text to edit', 'pricing-table-by-supsystic'); ?> · <kbd>Esc</kbd> <?php esc_html_e('select parent', 'pricing-table-by-supsystic'); ?> · <kbd>Ctrl+Z</kbd> <?php esc_html_e('undo', 'pricing-table-by-supsystic'); ?></span>
      </div>
      <div class="drawer" id="ptsCodeDrawer" role="dialog" aria-label="<?php esc_attr_e('HTML and CSS', 'pricing-table-by-supsystic'); ?>">
        <div class="dr-head">
          <div class="seg sm" id="ptsCodeTabs"><button type="button" data-code="html" class="on">HTML</button><button type="button" data-code="css">CSS</button></div>
          <span class="dr-note" id="ptsCodeNote"></span>
          <span class="flex1"></span>
          <button type="button" class="btn sm" data-act="codeReset"><?php esc_html_e('Discard draft', 'pricing-table-by-supsystic'); ?></button>
          <button type="button" class="btn sm pri" data-act="codeApply"><i class="fa fa-check"></i> <?php esc_html_e('Apply to canvas', 'pricing-table-by-supsystic'); ?></button>
          <button type="button" class="tb ic sm" data-act="code" title="<?php esc_attr_e('Close', 'pricing-table-by-supsystic'); ?>"><i class="fa fa-times"></i></button>
        </div>
        <textarea id="ptsCodeArea" spellcheck="false" aria-label="<?php esc_attr_e('Code', 'pricing-table-by-supsystic'); ?>"></textarea>
      </div>
      <div class="history" id="ptsHistoryPop" role="dialog" aria-label="<?php esc_attr_e('History', 'pricing-table-by-supsystic'); ?>">
        <div class="hp-h"><b><?php esc_html_e('History', 'pricing-table-by-supsystic'); ?></b><span class="flex1"></span><button class="tb ic sm" data-act="history"><i class="fa fa-times"></i></button></div>
        <ol id="ptsHistoryList"></ol>
      </div>
    </section>

    <aside class="right" id="ptsInsp" aria-label="<?php esc_attr_e('Inspector', 'pricing-table-by-supsystic'); ?>">
      <div class="crumbs" id="ptsCrumbs"></div>
      <div class="ihead" id="ptsIhead"></div>
      <div class="itabs" id="ptsItabs" role="tablist"></div>
      <div class="isearch"><i class="fa fa-search"></i><input id="ptsSetSearch" placeholder="<?php esc_attr_e('Find a setting', 'pricing-table-by-supsystic'); ?>" autocomplete="off" aria-label="<?php esc_attr_e('Find a setting', 'pricing-table-by-supsystic'); ?>"></div>
      <div class="ibody" id="ptsIbody"></div>
    </aside>
  </div>
  <div class="toast" id="ptsToast" role="status" aria-live="polite"></div>
</div>
<?php
// without PRO: the PRO windows (upsellPts), opened by the PRO fields of the builder
$ptsUpsell = framePts::_()->getModule('upsell');
if ($ptsUpsell && method_exists($ptsUpsell, 'windowsForBuilder')) {
  // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- the template escapes its values.
  echo $ptsUpsell->windowsForBuilder();
}
wp_print_footer_scripts();
if (did_action('wp_enqueue_media') && function_exists('wp_print_media_templates')) {
  wp_print_media_templates();
}
?>
</body>
</html>
