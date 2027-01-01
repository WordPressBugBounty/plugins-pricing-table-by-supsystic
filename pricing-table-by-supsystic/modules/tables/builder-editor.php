<?php
/**
 * The new table builder (full screen): the editor page, the data its scripts start from, the canvas assets.
 *
 * Opened at admin.php?page=<main slug>&tab=tables_edit&id=N&builder=1 while it is being built; the old editor stays
 * the default until the builder is complete. The page is a document of its own (no admin menu, no admin bar):
 * it is printed on admin_init and the request ends there, after the same capability check as the plugin's pages.
 *
 * The canvas is an iframe with the plugin's own front-end files (frontend.tables.css, Font Awesome, the front-end
 * script for widths, responsive layout and row heights), so the table looks there as on the site. The PRO switch
 * script is not loaded in the canvas: the builder shows the switch options itself.
 */
class ptsBuilderEditor
{
  const FLAG = 'builder';
  const ASSETS_VERSION = '1.0.71';
  private $module;

  public function __construct($module)
  {
    $this->module = $module;
  }

  public function init()
  {
    if (is_admin()) {
      add_action('admin_init', [$this, 'maybeRender'], 1);
    }
  }

  public static function isBuilderRequest()
  {
    // the builder is the editor of the tables: every edit link opens it (old links had no flag)
    if (empty($_GET['page']) || empty($_GET['tab']) || empty($_GET['id'])) {
      return false;
    }
    $slug = dispatcherPts::applyFilters('adminMenuMainSlug', 'tables-supsystic');
    return $_GET['page'] === $slug && $_GET['tab'] === 'tables_edit';
  }

  public static function getUrl($id)
  {
    return framePts::_()->getModule('options')->getTabUrl('tables_edit') . '&id=' . (int) $id . '&' . self::FLAG . '=1';
  }

  public function maybeRender()
  {
    if (wp_doing_ajax() || !self::isBuilderRequest()) {
      return;
    }
    $cap = framePts::_()->getModule('adminmenu')->getMainCap();
    if (!current_user_can($cap)) {
      wp_die(esc_html__('Sorry, you are not allowed to access this page.', 'pricing-table-by-supsystic'), 403);
    }
    $table = $this->module->getModel()->supGetById((int) $_GET['id']);
    if (empty($table)) {
      wp_die(esc_html__('Cannot find required Table', 'pricing-table-by-supsystic'), 404);
    }
    $this->render($table);
    exit();
  }

  /** Tags of the front-end files the canvas needs, printed from a separate queue (nothing else of the admin). */
  private function canvasAssets()
  {
    global $wp_styles, $wp_scripts;
    $currentStyles = wp_styles();
    $currentScripts = wp_scripts();
    $wp_styles = new WP_Styles();
    $wp_scripts = new WP_Scripts();
    $wp_styles->registered = $currentStyles->registered;
    $wp_scripts->registered = $currentScripts->registered;
    $mod = $this->module->getModPath();
    $tpl = framePts::_()->getModule('templates')->getModPath();
    $ver = PTS_VERSION;
    try {
      wp_enqueue_style('pts-canvas-animate', $mod . 'css/animate.css', [], $ver);
      wp_enqueue_style('pts-canvas-frontend', $mod . 'css/frontend.tables.css', [], $ver . '-' . self::ASSETS_VERSION);
      wp_enqueue_style('pts-canvas-fa', $tpl . 'css/font-awesome.min.css', [], $ver);
      wp_enqueue_style('pts-canvas-tooltipster', $tpl . 'lib/tooltipster/tooltipster.css', [], $ver);
      wp_enqueue_style('pts-canvas-editor', $mod . 'css/builder-canvas.css', [], $ver . '-' . self::ASSETS_VERSION);
      wp_enqueue_script('jquery');
      wp_enqueue_script('pts-canvas-common', PTS_JS_PATH . 'common.js', ['jquery'], $ver);
      wp_enqueue_script('pts-canvas-core', PTS_JS_PATH . 'core.js', ['jquery', 'pts-canvas-common'], $ver);
      wp_localize_script('pts-canvas-core', 'PTS_DATA', [
        'siteUrl' => PTS_SITE_URL,
        'imgPath' => PTS_IMG_PATH,
        'cssPath' => PTS_CSS_PATH,
        'ajaxurl' => admin_url('admin-ajax.php'),
        'PTS_CODE' => PTS_CODE,
      ]);
      wp_enqueue_script('pts-canvas-tooltipster', $tpl . 'lib/tooltipster/jquery.tooltipster.min.js', ['jquery'], $ver);
      wp_enqueue_script('pts-canvas-base', $mod . 'js/frontend.pts.base.js', ['jquery', 'pts-canvas-common', 'pts-canvas-core'], $ver . '-' . self::ASSETS_VERSION);
      wp_localize_script('pts-canvas-base', 'ptsBuildConst', ['standardFonts' => utilsPts::getStandardFontsList()]);
      ob_start();
      $wp_styles->do_items();
      $wp_scripts->do_items();
      $html = (string) ob_get_clean();
    } catch (\Throwable $e) {
      $html = '';
    }
    $wp_styles = $currentStyles;
    $wp_scripts = $currentScripts;
    return $html;
  }

  private function i18n()
  {
    return [
      'saved' => __('Saved', 'pricing-table-by-supsystic'),
      'unsaved' => __('Unsaved changes', 'pricing-table-by-supsystic'),
      'saving' => __('Saving…', 'pricing-table-by-supsystic'),
      'saveFailed' => __('The table was not saved. Your changes are still here: try again.', 'pricing-table-by-supsystic'),
      'savedToast' => __('Saved. You can still undo.', 'pricing-table-by-supsystic'),
      'leave' => __('You have unsaved changes. Leave the editor?', 'pricing-table-by-supsystic'),
      'undo' => __('Undo', 'pricing-table-by-supsystic'),
      'redo' => __('Redo', 'pricing-table-by-supsystic'),
      'nothingUndo' => __('Nothing to undo', 'pricing-table-by-supsystic'),
      'nothingRedo' => __('Nothing to redo', 'pricing-table-by-supsystic'),
      'typing' => __('Typing', 'pricing-table-by-supsystic'),
      'table' => __('Table', 'pricing-table-by-supsystic'),
      'switchName' => __('Switch', 'pricing-table-by-supsystic'),
      'description' => __('Description', 'pricing-table-by-supsystic'),
      'plan' => __('Plan', 'pricing-table-by-supsystic'),
      'header' => __('Header', 'pricing-table-by-supsystic'),
      'price' => __('Price', 'pricing-table-by-supsystic'),
      'row' => __('Row', 'pricing-table-by-supsystic'),
      'buttonArea' => __('Button area', 'pricing-table-by-supsystic'),
      'kind' => [
        'txt' => __('Text', 'pricing-table-by-supsystic'),
        'btn' => __('Button', 'pricing-table-by-supsystic'),
        'icon' => __('Icon', 'pricing-table-by-supsystic'),
        'img' => __('Image', 'pricing-table-by-supsystic'),
        'video' => __('Video', 'pricing-table-by-supsystic'),
        'texticon' => __('Text + icon', 'pricing-table-by-supsystic'),
        'pay' => __('Payment button', 'pricing-table-by-supsystic'),
        'stars' => __('Rating', 'pricing-table-by-supsystic'),
        'countdown' => __('Countdown', 'pricing-table-by-supsystic'),
        'bar' => __('Progress bar', 'pricing-table-by-supsystic'),
        'circle' => __('Circle', 'pricing-table-by-supsystic'),
        'woo' => __('Shop product', 'pricing-table-by-supsystic'),
        'list' => __('List', 'pricing-table-by-supsystic'),
        'price' => __('Price', 'pricing-table-by-supsystic'),
        'divider' => __('Divider', 'pricing-table-by-supsystic'),
        'spacer' => __('Spacer', 'pricing-table-by-supsystic'),
        'html' => __('HTML / shortcode', 'pricing-table-by-supsystic'),
      ],
      'bold' => __('Bold', 'pricing-table-by-supsystic'),
      'italic' => __('Italic', 'pricing-table-by-supsystic'),
      'strike' => __('Strikethrough', 'pricing-table-by-supsystic'),
      'textColour' => __('Text colour', 'pricing-table-by-supsystic'),
      'font' => __('Font', 'pricing-table-by-supsystic'),
      'size' => __('Size', 'pricing-table-by-supsystic'),
      'fontSize' => __('Font size', 'pricing-table-by-supsystic'),
      'link' => __('Link', 'pricing-table-by-supsystic'),
      'removeLink' => __('Remove link', 'pricing-table-by-supsystic'),
      'tooltip' => __('Tooltip', 'pricing-table-by-supsystic'),
      'removeTooltip' => __('Remove tooltip', 'pricing-table-by-supsystic'),
      'alignLeft' => __('Align left', 'pricing-table-by-supsystic'),
      'alignCenter' => __('Align centre', 'pricing-table-by-supsystic'),
      'alignRight' => __('Align right', 'pricing-table-by-supsystic'),
      'clearFormat' => __('Clear formatting', 'pricing-table-by-supsystic'),
      'badLink' => __('Links can start with https://, http://, /, #, mailto: or tel:', 'pricing-table-by-supsystic'),
      'searching' => __('Searching…', 'pricing-table-by-supsystic'),
      'noResults' => __('Nothing found on this site', 'pricing-table-by-supsystic'),
      'copied' => __('Shortcode copied', 'pricing-table-by-supsystic'),
      'canvasError' => __('The canvas could not start. Reload the page; your table is not changed.', 'pricing-table-by-supsystic'),
      'renamed' => __('Rename table', 'pricing-table-by-supsystic'),
      'desktop' => __('Desktop', 'pricing-table-by-supsystic'),
      'tablet' => __('Tablet', 'pricing-table-by-supsystic'),
      'phone' => __('Phone', 'pricing-table-by-supsystic'),
      'fluid' => __('fluid', 'pricing-table-by-supsystic'),
      'codeNote' => __('Changes reach the canvas only when you click Apply. Your draft is kept when you switch tabs.', 'pricing-table-by-supsystic'),
      'codeDraft' => __('Draft: not on the canvas yet. Apply it, or discard it.', 'pricing-table-by-supsystic'),
      'editCss' => __('Edit CSS', 'pricing-table-by-supsystic'),
      'editHtml' => __('Edit HTML', 'pricing-table-by-supsystic'),
      'cloneName' => __('Name of the new table', 'pricing-table-by-supsystic'),
      'cloneSuffix' => __('copy', 'pricing-table-by-supsystic'),
      'cloned' => __('Copy made, opening it…', 'pricing-table-by-supsystic'),
      'historyStart' => __('Opened the table', 'pricing-table-by-supsystic'),
      'restored' => __('Unsaved changes brought back', 'pricing-table-by-supsystic'),
      'editHint' => __('Double-click the text on the canvas to edit it. The toolbar above it has font, size, bold, colour, link, tooltip and align.', 'pricing-table-by-supsystic'),
      'editText' => __('Edit text', 'pricing-table-by-supsystic'),
      'cloneFailed' => __('The table could not be copied.', 'pricing-table-by-supsystic'),
      // Switch options shown on the canvas (PRO)
      'stateDefault' => __('Visitors see this option first', 'pricing-table-by-supsystic'),
      'stateEdit' => __('Edit this option', 'pricing-table-by-supsystic'),
      /* translators: 1: the switch option being edited, 2: the option visitors see first */
      'stateBanner' => __('You are editing option <b>%1$s</b>. Texts, prices and buttons you change now belong to this option; the others stay as they are. Visitors see <b>%2$s</b> first.', 'pricing-table-by-supsystic'),
      // "+" for a plan or a row: Copy or Empty (pts-bars.js PtsAddChoice, pts-canvas.js _emptyCopy)
      'add' => [
        'addCopy' => __('Copy', 'pricing-table-by-supsystic'),
        'addCopySub' => __('Same texts and look', 'pricing-table-by-supsystic'),
        'addEmpty' => __('Empty', 'pricing-table-by-supsystic'),
        'addEmptySub' => __('Same look, short placeholder texts', 'pricing-table-by-supsystic'),
        'emptyPlanName' => __('New plan', 'pricing-table-by-supsystic'),
        'emptyPrice' => __('$0', 'pricing-table-by-supsystic'),
        'emptyCell' => __('—', 'pricing-table-by-supsystic'),
        'emptyFeature' => __('Feature', 'pricing-table-by-supsystic'),
      ],
      // Plans strip, row bar, width handle (pts-bars.js)
      'bars' => [
        'movePlan' => __('Move plan', 'pricing-table-by-supsystic'),
        'moveRow' => __('Move row', 'pricing-table-by-supsystic'),
        'duplicatePlan' => __('Duplicate plan', 'pricing-table-by-supsystic'),
        'deletePlan' => __('Delete plan', 'pricing-table-by-supsystic'),
        'addPlan' => __('Add plan', 'pricing-table-by-supsystic'),
        'addRow' => __('Add row', 'pricing-table-by-supsystic'),
        'deleteRow' => __('Delete row', 'pricing-table-by-supsystic'),
        'planWidth' => __('Plan width', 'pricing-table-by-supsystic'),
        'allPlans' => __('all plans', 'pricing-table-by-supsystic'),
      ],
      // Design tab (pts-design.js)
      'design' => [
        'allTpl' => __('All templates', 'pricing-table-by-supsystic'),
        'similar' => __('Similar', 'pricing-table-by-supsystic'),
        'popular' => __('Popular', 'pricing-table-by-supsystic'),
        'current' => __('Current', 'pricing-table-by-supsystic'),
        'lib' => self::libraryI18n(),
        'mine' => __('Mine', 'pricing-table-by-supsystic'),
        'myTpl' => __('My templates', 'pricing-table-by-supsystic'),
        'myTplName' => __('Name of the template', 'pricing-table-by-supsystic'),
        'myTplSave' => __('Save this table as a template', 'pricing-table-by-supsystic'),
        'myTplNote' => __('Your own design for other tables: they keep their texts and prices when they take it. PRO.', 'pricing-table-by-supsystic'),
        'myTplNotePro' => __('Your own design for other tables: they keep their texts and prices when they take it.', 'pricing-table-by-supsystic'),
        'myTplSaved' => __('Saved as a template', 'pricing-table-by-supsystic'),
        'myTplDel' => __('Delete this template', 'pricing-table-by-supsystic'),
        /* translators: %s: template name */
        'myTplDelAsk' => __('Delete the template "%s"? Tables made from it stay as they are.', 'pricing-table-by-supsystic'),
        'template' => __('Template', 'pricing-table-by-supsystic'),
        'keeps' => __('Changing the template keeps your texts, prices and buttons.', 'pricing-table-by-supsystic'),
        'changeTemplate' => __('Change template', 'pricing-table-by-supsystic'),
        /* translators: %s: the name of a template */
        'applying' => __('Putting your table into %s…', 'pricing-table-by-supsystic'),
        'proOnly' => __('This template is in PRO.', 'pricing-table-by-supsystic'),
        'failed' => __('The template could not be used.', 'pricing-table-by-supsystic'),
        'error' => __('Something went wrong. Please try again.', 'pricing-table-by-supsystic'),
      ],
      // Objects tab (pts-palette.js)
      'palette' => [
        'buyNow' => __('Buy now', 'pricing-table-by-supsystic'),
        'barLabel' => __('Storage', 'pricing-table-by-supsystic'),
        'wooPick' => __('Choose a product', 'pricing-table-by-supsystic'),
        'cdPrefix' => __('Ends in', 'pricing-table-by-supsystic'),
        'cdDone' => __('The offer has ended', 'pricing-table-by-supsystic'),
        'cdUntil' => __('Until', 'pricing-table-by-supsystic'),
        'cdDays' => __('Days', 'pricing-table-by-supsystic'),
        'cdHours' => __('Hours', 'pricing-table-by-supsystic'),
        'cdMinutes' => __('Mins', 'pricing-table-by-supsystic'),
        'cdSeconds' => __('Secs', 'pricing-table-by-supsystic'),
        'objects' => __('Objects', 'pricing-table-by-supsystic'),
        'planGroup' => __('Plan', 'pricing-table-by-supsystic'),
        'plan' => __('Plan', 'pricing-table-by-supsystic'),
        'badge' => __('Badge', 'pricing-table-by-supsystic'),
        'search' => __('Search objects', 'pricing-table-by-supsystic'),
        'hint2' => __('Drag a tile into a cell, or select a cell and click a tile to add it. Select an object to change it to another one.', 'pricing-table-by-supsystic'),
        'hintObj2' => __('Click a tile to change the selected object to it. Drag a tile into any cell to add it there.', 'pricing-table-by-supsystic'),
        'hintCell' => __('Click a tile to add it at the end of the selected cell, or drag it to the place you want.', 'pricing-table-by-supsystic'),
        'selectCell' => __('Select a cell or drag the tile into a cell.', 'pricing-table-by-supsystic'),
        'add' => __('Add', 'pricing-table-by-supsystic'),
        'selectPlan' => __('Select a plan first, or drag the tile onto a plan.', 'pricing-table-by-supsystic'),
        'changeTo' => __('Change to', 'pricing-table-by-supsystic'),
        'addPlan' => __('Add plan', 'pricing-table-by-supsystic'),
        'yourText' => __('Your Text', 'pricing-table-by-supsystic'),
        'buttonText' => __('Sign up', 'pricing-table-by-supsystic'),
        'pricePeriod' => __(' / month', 'pricing-table-by-supsystic'),
      ],
      // Structure tree (pts-tree.js)
      'tree' => [
        'structure' => __('Table structure', 'pricing-table-by-supsystic'),
        'rows' => __('Rows', 'pricing-table-by-supsystic'),
        'badge' => __('badge', 'pricing-table-by-supsystic'),
        'duplicate' => __('Duplicate', 'pricing-table-by-supsystic'),
        'delete' => __('Delete', 'pricing-table-by-supsystic'),
        'duplicatePlan' => __('Duplicate plan', 'pricing-table-by-supsystic'),
        'deletePlan' => __('Delete plan', 'pricing-table-by-supsystic'),
        'duplicateRow' => __('Duplicate row', 'pricing-table-by-supsystic'),
        'deleteRow' => __('Delete row', 'pricing-table-by-supsystic'),
        'moveUp' => __('Move up', 'pricing-table-by-supsystic'),
        'moveDown' => __('Move down', 'pricing-table-by-supsystic'),
        'moveRow' => __('Move row', 'pricing-table-by-supsystic'),
        'moveObject' => __('Move object', 'pricing-table-by-supsystic'),
        'deleteObject' => __('Delete object', 'pricing-table-by-supsystic'),
        'duplicateObject' => __('Duplicate object', 'pricing-table-by-supsystic'),
      ],
      // Inspector (pts-inspector.js)
      'insp' => [
        'tableSettings' => __('Table settings', 'pricing-table-by-supsystic'),
        'nothingSelected' => __('Nothing selected · click any part of the table', 'pricing-table-by-supsystic'),
        'main' => __('Main', 'pricing-table-by-supsystic'),
        'design' => __('Design', 'pricing-table-by-supsystic'),
        'size' => __('Size', 'pricing-table-by-supsystic'),
        'widthBy' => __('Set width by', 'pricing-table-by-supsystic'),
        'byTable' => __('Table', 'pricing-table-by-supsystic'),
        'byPlan' => __('Plan', 'pricing-table-by-supsystic'),
        'tableWidth' => __('Table width', 'pricing-table-by-supsystic'),
        'measure' => __('Measure', 'pricing-table-by-supsystic'),
        'planWidth' => __('Plan width', 'pricing-table-by-supsystic'),
        'textAlign' => __('Text align', 'pricing-table-by-supsystic'),
        'left' => __('Left', 'pricing-table-by-supsystic'),
        'centre' => __('Centre', 'pricing-table-by-supsystic'),
        'right' => __('Right', 'pricing-table-by-supsystic'),
        'none' => __('None', 'pricing-table-by-supsystic'),
        'plans' => __('Plans', 'pricing-table-by-supsystic'),
        'rows' => __('rows', 'pricing-table-by-supsystic'),
        'responsive' => __('Responsive', 'pricing-table-by-supsystic'),
        'minPlanWidth' => __('Min plan width', 'pricing-table-by-supsystic'),
        'loading' => __('Loading', 'pricing-table-by-supsystic'),
        'loadOnClick' => __('Load on click', 'pricing-table-by-supsystic'),
        'off' => __('Off', 'pricing-table-by-supsystic'),
        'headerFirst' => __('Header first, table on click', 'pricing-table-by-supsystic'),
        'siteOnly' => __('Shown on the site, not in the editor.', 'pricing-table-by-supsystic'),
        'rowsParts' => __('Rows and parts', 'pricing-table-by-supsystic'),
        'descCol' => __('Description column', 'pricing-table-by-supsystic'),
        'hideHeaders' => __('Hide headers', 'pricing-table-by-supsystic'),
        'hidePrices' => __('Hide prices', 'pricing-table-by-supsystic'),
        'hideButtons' => __('Hide buttons', 'pricing-table-by-supsystic'),
        'spaceBelow' => __('Space below plans', 'pricing-table-by-supsystic'),
        'look' => __('Look', 'pricing-table-by-supsystic'),
        'font' => __('Font', 'pricing-table-by-supsystic'),
        'default' => __('Default', 'pricing-table-by-supsystic'),
        'background' => __('Background', 'pricing-table-by-supsystic'),
        'tableBg' => __('Table background', 'pricing-table-by-supsystic'),
        'planBg' => __('Plan background', 'pricing-table-by-supsystic'),
        'headerText' => __('Header text', 'pricing-table-by-supsystic'),
        'priceText' => __('Price text', 'pricing-table-by-supsystic'),
        'rowsText' => __('Rows text', 'pricing-table-by-supsystic'),
        'placement' => __('Placement and effects', 'pricing-table-by-supsystic'),
        'tableAlign' => __('Table align', 'pricing-table-by-supsystic'),
        'hoverAnim' => __('Hover animation', 'pricing-table-by-supsystic'),
        'plainTips' => __('Plain tooltips', 'pricing-table-by-supsystic'),
        'plan' => __('Plan', 'pricing-table-by-supsystic'),
        'style' => __('Style', 'pricing-table-by-supsystic'),
        'fill' => __('Fill', 'pricing-table-by-supsystic'),
        'fillOn' => __('Fill colour', 'pricing-table-by-supsystic'),
        'colour' => __('Colour', 'pricing-table-by-supsystic'),
        'content' => __('Content', 'pricing-table-by-supsystic'),
        'actions' => __('Actions', 'pricing-table-by-supsystic'),
        'planBtn' => __('Plan', 'pricing-table-by-supsystic'),
        'rowBtn' => __('Row', 'pricing-table-by-supsystic'),
        'addPlan' => __('Add plan', 'pricing-table-by-supsystic'),
        'addRow' => __('Add row', 'pricing-table-by-supsystic'),
        'duplicate' => __('Duplicate', 'pricing-table-by-supsystic'),
        'duplicatePlan' => __('Duplicate plan', 'pricing-table-by-supsystic'),
        'movePlan' => __('Move plan', 'pricing-table-by-supsystic'),
        'moveLeft' => __('Move left', 'pricing-table-by-supsystic'),
        'moveRight' => __('Move right', 'pricing-table-by-supsystic'),
        'delete' => __('Delete', 'pricing-table-by-supsystic'),
        'deletePlan' => __('Delete plan', 'pricing-table-by-supsystic'),
        'row' => __('Row', 'pricing-table-by-supsystic'),
        'allColumns' => __('In every plan', 'pricing-table-by-supsystic'),
        'above' => __('Above', 'pricing-table-by-supsystic'),
        'below' => __('Below', 'pricing-table-by-supsystic'),
        'moveRow' => __('Move row', 'pricing-table-by-supsystic'),
        'moveUp' => __('Move up', 'pricing-table-by-supsystic'),
        'moveDown' => __('Move down', 'pricing-table-by-supsystic'),
        'deleteRow' => __('Delete row', 'pricing-table-by-supsystic'),
        'link' => __('Link', 'pricing-table-by-supsystic'),
        'url' => __('URL', 'pricing-table-by-supsystic'),
        'newWindow' => __('Open in a new window', 'pricing-table-by-supsystic'),
        'linkTitle' => __('Link title', 'pricing-table-by-supsystic'),
        'text' => __('Text', 'pricing-table-by-supsystic'),
        'editOnCanvas' => __('Double-click the button on the canvas to change its text.', 'pricing-table-by-supsystic'),
        'advanced' => __('Advanced', 'pricing-table-by-supsystic'),
        'plansLc' => __('plans', 'pricing-table-by-supsystic'),
        'toggle' => __('Switch', 'pricing-table-by-supsystic'),
        'price' => __('Price', 'pricing-table-by-supsystic'),
        'priceAmount' => __('Amount', 'pricing-table-by-supsystic'),
        'priceCurrency' => __('Currency', 'pricing-table-by-supsystic'),
        'priceCurPos' => __('Currency place', 'pricing-table-by-supsystic'),
        'before' => __('Before', 'pricing-table-by-supsystic'),
        'after' => __('After', 'pricing-table-by-supsystic'),
        'pricePeriod' => __('Period', 'pricing-table-by-supsystic'),
        'priceOld' => __('Old price', 'pricing-table-by-supsystic'),
        'priceNote' => __('Small text', 'pricing-table-by-supsystic'),
        'priceNotePh' => __('billed yearly', 'pricing-table-by-supsystic'),
        'typo' => __('Text', 'pricing-table-by-supsystic'),
        'typoPart' => __('Text of', 'pricing-table-by-supsystic'),
        'typoRows' => __('Rows', 'pricing-table-by-supsystic'),
        'typoSize' => __('Size', 'pricing-table-by-supsystic'),
        'typoWeight' => __('Weight', 'pricing-table-by-supsystic'),
        'typoLh' => __('Line height', 'pricing-table-by-supsystic'),
        'typoSizePh' => __('Size on phone', 'pricing-table-by-supsystic'),
        'typoNote' => __('For every plan; 0 or empty: as the template has it.', 'pricing-table-by-supsystic'),
        'asIs' => __('As is', 'pricing-table-by-supsystic'),
        'normal' => __('Normal', 'pricing-table-by-supsystic'),
        'bold' => __('Bold', 'pricing-table-by-supsystic'),
        'button' => __('Button', 'pricing-table-by-supsystic'),
        'badgeType' => __('Type', 'pricing-table-by-supsystic'),
        'badgeRect' => __('Rectangle', 'pricing-table-by-supsystic'),
        'badgeCorner' => __('Corner', 'pricing-table-by-supsystic'),
        'badgeCornerCut' => __('Corner cut', 'pricing-table-by-supsystic'),
        'badgeCircle' => __('Circle', 'pricing-table-by-supsystic'),
        'contrast' => __('Text contrast', 'pricing-table-by-supsystic'),
        'contrastAA' => __('AA', 'pricing-table-by-supsystic'),
        'contrastLarge' => __('AA for large text', 'pricing-table-by-supsystic'),
        'contrastLow' => __('Low', 'pricing-table-by-supsystic'),
        'contrastNote' => __('WCAG: 4.5 : 1 for text, 3 : 1 for large text. Pictures and gradients behind the text are not counted.', 'pricing-table-by-supsystic'),
        'btnStyle' => __('Button style', 'pricing-table-by-supsystic'),
        'btnStyleTpl' => __('Template style', 'pricing-table-by-supsystic'),
        'btnStyleCustom' => __('Custom style', 'pricing-table-by-supsystic'),
        'btnStyleNote' => __('Custom style: your own colours for the text and the button, and for the hover.', 'pricing-table-by-supsystic'),
        'btnTextColour' => __('Text colour', 'pricing-table-by-supsystic'),
        'btnColour' => __('Button colour', 'pricing-table-by-supsystic'),
        'btnHover' => __('Hover', 'pricing-table-by-supsystic'),
        'optSave' => __('Save badge', 'pricing-table-by-supsystic'),
        'optSavePh' => __('Save 20%', 'pricing-table-by-supsystic'),
        'optSaveNote' => __('The small field after a name is its badge, such as "Save 20%". Empty: no badge.', 'pricing-table-by-supsystic'),
        'clrSave' => __('Save badge', 'pricing-table-by-supsystic'),
        'payType' => __('Payment', 'pricing-table-by-supsystic'),
        'payNone' => __('Link', 'pricing-table-by-supsystic'),
        'payWoo' => __('WooCommerce product', 'pricing-table-by-supsystic'),
        'payProNote' => __('PayPal, Stripe (Link), Paddle, Gumroad and Mollie links work with PRO.', 'pricing-table-by-supsystic'),
        'payWooOff' => __('WooCommerce is needed. Without it the button opens the fallback link, or is hidden on the site.', 'pricing-table-by-supsystic'),
        'payProduct' => __('Product', 'pricing-table-by-supsystic'),
        'payNoProduct' => __('None yet', 'pricing-table-by-supsystic'),
        'payFind' => __('Find a product', 'pricing-table-by-supsystic'),
        'payNone2' => __('Nothing found', 'pricing-table-by-supsystic'),
        'payStoreErr' => __('The shop cannot be searched now.', 'pricing-table-by-supsystic'),
        'payAfter' => __('After adding', 'pricing-table-by-supsystic'),
        'payCart' => __('Cart', 'pricing-table-by-supsystic'),
        'payCheckout' => __('Checkout', 'pricing-table-by-supsystic'),
        'payStay' => __('Stay', 'pricing-table-by-supsystic'),
        'payStayNote' => __('WooCommerce shows "added to your cart" on the same page.', 'pricing-table-by-supsystic'),
        'payCoupon' => __('Coupon', 'pricing-table-by-supsystic'),
        'payCouponPh' => __('Optional', 'pricing-table-by-supsystic'),
        'payCouponNote' => __('Applied after the product is added, if WooCommerce accepts it.', 'pricing-table-by-supsystic'),
        'payFallback' => __('Fallback link', 'pricing-table-by-supsystic'),
        'payFallbackNote' => __('Opened when WooCommerce is off. Empty: the button is hidden then.', 'pricing-table-by-supsystic'),
        'payLink' => __('Payment link', 'pricing-table-by-supsystic'),
        /* translators: %s: PayPal, Gumroad or Mollie */
        'payLinkNote' => __('The payment link from your %s account. Only this public link is stored: no keys.', 'pricing-table-by-supsystic'),
        'payStripeNote' => __('A Stripe Payment Link (https://buy.stripe.com/…): buyers pay by card or in one click with Link. It also works for shops that moved from Lemon Squeezy. Only this public link is stored: no keys.', 'pricing-table-by-supsystic'),
        'payPaddleNote' => __('In Paddle: Checkout → Hosted checkouts, copy the link of the checkout (https://pay.paddle.io/hsc_…). Only this public link is stored: no keys.', 'pricing-table-by-supsystic'),
        'modernLayout' => __('Modern layout', 'pricing-table-by-supsystic'),
        'modernNote' => __('The plans share the width of the place the table is in, and take a phone layout where it is narrow. Off: the layout as before.', 'pricing-table-by-supsystic'),
        'phoneLayout' => __('Phone layout', 'pricing-table-by-supsystic'),
        'plStack' => __('Stack', 'pricing-table-by-supsystic'),
        'plSwipe' => __('Swipe', 'pricing-table-by-supsystic'),
        'plLabels' => __('Labels', 'pricing-table-by-supsystic'),
        'plTabs' => __('Tabs', 'pricing-table-by-supsystic'),
        'plStackNote' => __('Plans one under another.', 'pricing-table-by-supsystic'),
        'plSwipeNote' => __('Plans side by side; visitors swipe between them.', 'pricing-table-by-supsystic'),
        'plLabelsNote' => __('Plans one under another; every row shows its name from the description column.', 'pricing-table-by-supsystic'),
        'plTabsNote' => __('A tab for every plan; one plan at a time ("Most popular" first).', 'pricing-table-by-supsystic'),
        'modernBp' => __('Phone layout below', 'pricing-table-by-supsystic'),
        'modernBpNote' => __('The width of the place the table is in, not of the screen.', 'pricing-table-by-supsystic'),
        'switchFree' => __('Two options with buttons in Free. More options, radio buttons and a list: PRO.', 'pricing-table-by-supsystic'),
        'switchProOnly' => __('This switch has PRO features (more than two options, radio buttons or a list). It works with PRO and stays in the table.', 'pricing-table-by-supsystic'),
        'optMorePro' => __('More than two options: PRO', 'pricing-table-by-supsystic'),
        'tipOpen' => __('Tooltips open on', 'pricing-table-by-supsystic'),
        'tipHover' => __('Hover', 'pricing-table-by-supsystic'),
        'tipClick' => __('Click', 'pricing-table-by-supsystic'),
        'tipLook' => __('Tooltip look', 'pricing-table-by-supsystic'),
        'tipClassic' => __('Classic', 'pricing-table-by-supsystic'),
        'tipLight' => __('Light', 'pricing-table-by-supsystic'),
        'tipDark' => __('Dark', 'pricing-table-by-supsystic'),
        'tipNote' => __('Tooltips are set on a row cell: Row → Tooltip.', 'pricing-table-by-supsystic'),
        'mergeCell' => __('Merge this cell', 'pricing-table-by-supsystic'),
        'mergeUp' => __('With the cell above', 'pricing-table-by-supsystic'),
        'mergeDown' => __('With the cell below', 'pricing-table-by-supsystic'),
        'splitCell' => __('Split', 'pricing-table-by-supsystic'),
        /* translators: %d: number of rows */
        'mergedNote' => __('This cell covers %d rows of its plan. Rows of a table with merged cells are not moved; split them first.', 'pricing-table-by-supsystic'),
        'stars' => __('Rating', 'pricing-table-by-supsystic'),
        'countdown' => __('Countdown', 'pricing-table-by-supsystic'),
        'bar' => __('Progress bar', 'pricing-table-by-supsystic'),
        'circle' => __('Circle', 'pricing-table-by-supsystic'),
        'woo' => __('Shop product', 'pricing-table-by-supsystic'),
        'wooOff' => __('WooCommerce is needed. Without it the saved text shows.', 'pricing-table-by-supsystic'),
        'wooShow' => __('Show', 'pricing-table-by-supsystic'),
        'wooName' => __('Name', 'pricing-table-by-supsystic'),
        'wooPrice' => __('Price', 'pricing-table-by-supsystic'),
        'wooImage' => __('Picture', 'pricing-table-by-supsystic'),
        'wooNote' => __('The editor shows the value of now; with PRO the site always shows the shop’s current one.', 'pricing-table-by-supsystic'),
        'wooNotePro' => __('The editor shows the value of now; the site always shows the shop’s current one.', 'pricing-table-by-supsystic'),
        'meterValue' => __('Value', 'pricing-table-by-supsystic'),
        'meterLabel' => __('Label', 'pricing-table-by-supsystic'),
        'meterShow' => __('Show the value', 'pricing-table-by-supsystic'),
        'meterHole' => __('Inside', 'pricing-table-by-supsystic'),
        'meterHeight' => __('Height', 'pricing-table-by-supsystic'),
        'meterWidth' => __('Width', 'pricing-table-by-supsystic'),
        'barLabel' => __('Storage', 'pricing-table-by-supsystic'),
        'cdEnd' => __('Ends', 'pricing-table-by-supsystic'),
        /* translators: %s: the time zone of the site, as Europe/Berlin or +01:00 */
        'cdNote' => __('Time of the site (%s): the offer ends at the same moment for every visitor.', 'pricing-table-by-supsystic'),
        'cdNoteLocal' => __('The visitor’s local time.', 'pricing-table-by-supsystic'),
        'cdPro' => __('Counts down with PRO. Without PRO the text shows the end date.', 'pricing-table-by-supsystic'),
        'cdPrefix' => __('Text before', 'pricing-table-by-supsystic'),
        'cdPrefixPh' => __('Ends in', 'pricing-table-by-supsystic'),
        'cdDone' => __('Text when it ends', 'pricing-table-by-supsystic'),
        'cdDonePh' => __('The offer has ended', 'pricing-table-by-supsystic'),
        'cdUntil' => __('Until', 'pricing-table-by-supsystic'),
        'cdDays' => __('Days', 'pricing-table-by-supsystic'),
        'cdHours' => __('Hours', 'pricing-table-by-supsystic'),
        'cdMinutes' => __('Mins', 'pricing-table-by-supsystic'),
        'cdSeconds' => __('Secs', 'pricing-table-by-supsystic'),
        'cdLook' => __('Style', 'pricing-table-by-supsystic'),
        'cdText' => __('Text', 'pricing-table-by-supsystic'),
        'cdTiles' => __('Tiles', 'pricing-table-by-supsystic'),
        'cdOutline' => __('Outline', 'pricing-table-by-supsystic'),
        'cdLabels' => __('Labels', 'pricing-table-by-supsystic'),
        'cdLabelsNote' => __('Four words, separated by commas: days, hours, minutes, seconds.', 'pricing-table-by-supsystic'),
        'starsValue' => __('Rating', 'pricing-table-by-supsystic'),
        'starsOf' => __('Stars', 'pricing-table-by-supsystic'),
        'starsNum' => __('Show the number', 'pricing-table-by-supsystic'),
        'starsSize' => __('Size', 'pricing-table-by-supsystic'),
        'effects' => __('Effects', 'pricing-table-by-supsystic'),
        'stats' => __('Statistics', 'pricing-table-by-supsystic'),
        'statsOn' => __('Count views and clicks', 'pricing-table-by-supsystic'),
        'statsNote' => __('Views of each plan and clicks on its buttons, per day. Nothing about visitors is kept: no IP address, no cookie. Your own visits and bots are not counted. Counts start when the table is saved.', 'pricing-table-by-supsystic'),
        'statsOld' => __('Needs Pricing Tables PRO 1.9.0 or later.', 'pricing-table-by-supsystic'),
        'statsPeriod' => __('Period', 'pricing-table-by-supsystic'),
        /* translators: %d: a number of days */
        'statsDays' => __('%d days', 'pricing-table-by-supsystic'),
        'statsRefresh' => __('Refresh', 'pricing-table-by-supsystic'),
        'statsReset' => __('Reset', 'pricing-table-by-supsystic'),
        'statsResetAsk' => __('Delete the views and clicks counted for this table? This cannot be undone.', 'pricing-table-by-supsystic'),
        'statsFail' => __('The statistics could not be loaded.', 'pricing-table-by-supsystic'),
        'statsLoading' => __('Loading…', 'pricing-table-by-supsystic'),
        'statsNone' => __('Nothing counted in these days yet.', 'pricing-table-by-supsystic'),
        'statsViews' => __('Views', 'pricing-table-by-supsystic'),
        'statsClicks' => __('Clicks', 'pricing-table-by-supsystic'),
        'statsRate' => __('Click rate', 'pricing-table-by-supsystic'),
        /* translators: %s: a date */
        'statsSince' => __('Counted since %s.', 'pricing-table-by-supsystic'),
        'usage' => __('Usage pricing', 'pricing-table-by-supsystic'),
        'usageOn' => __('Usage slider', 'pricing-table-by-supsystic'),
        'usageNote' => __('Visitors choose how many (users, seats, GB); the price of every plan follows. Set the price per unit in each plan. Shown on the site.', 'pricing-table-by-supsystic'),
        'usageLabel' => __('Label', 'pricing-table-by-supsystic'),
        'usageLabelPh' => __('Users', 'pricing-table-by-supsystic'),
        'usageMin' => __('From', 'pricing-table-by-supsystic'),
        'usageMax' => __('To', 'pricing-table-by-supsystic'),
        'usageStep' => __('Step', 'pricing-table-by-supsystic'),
        'usageValue' => __('At first', 'pricing-table-by-supsystic'),
        'usagePlan' => __('Price by usage', 'pricing-table-by-supsystic'),
        'usageBase' => __('Base price', 'pricing-table-by-supsystic'),
        'usagePer' => __('Per unit', 'pricing-table-by-supsystic'),
        'usagePlanNote' => __('Price = base + per unit × the value of the slider.', 'pricing-table-by-supsystic'),
        'usageNoPrice' => __('Needs a Price object in this plan (Objects → Price).', 'pricing-table-by-supsystic'),
        'showIf' => __('Who sees it', 'pricing-table-by-supsystic'),
        'showTo' => __('Show to', 'pricing-table-by-supsystic'),
        'showAll' => __('Everyone', 'pricing-table-by-supsystic'),
        'showIn' => __('Logged in', 'pricing-table-by-supsystic'),
        'showOut' => __('Not logged in', 'pricing-table-by-supsystic'),
        'showPro' => __('Works with PRO. Without PRO the plan is always shown.', 'pricing-table-by-supsystic'),
        'showParam' => __('Only with URL parameter', 'pricing-table-by-supsystic'),
        'showParamNote' => __('For example a plan only for a campaign link. With a page cache plugin, addresses with this parameter must be cached apart (see its settings).', 'pricing-table-by-supsystic'),
        'groupHead' => __('Group heading', 'pricing-table-by-supsystic'),
        'groupNote' => __('Visitors open and close the rows below it, down to the next heading (PRO).', 'pricing-table-by-supsystic'),
        'groupNotePro' => __('Visitors open and close the rows below it, down to the next heading.', 'pricing-table-by-supsystic'),
        'groupsClosed' => __('Groups start closed', 'pricing-table-by-supsystic'),
        'groupsClosedNote' => __('For rows marked "Group heading" (Row panel). Shown on the site.', 'pricing-table-by-supsystic'),
        'entrance' => __('Plans come in', 'pricing-table-by-supsystic'),
        'animFade' => __('Fade', 'pricing-table-by-supsystic'),
        'animRise' => __('Rise', 'pricing-table-by-supsystic'),
        'animZoom' => __('Zoom', 'pricing-table-by-supsystic'),
        'entranceNote' => __('One after another, when the table scrolls into view (not for visitors who turned motion off). Shown on the site.', 'pricing-table-by-supsystic'),
        'stickyHead' => __('Sticky plan headers', 'pricing-table-by-supsystic'),
        'stickyNote' => __('Plan names stay at the top of the window while a long table scrolls. Shown on the site.', 'pricing-table-by-supsystic'),
        'stickyOffset' => __('Space above', 'pricing-table-by-supsystic'),
        'stickyOffsetNote' => __('For a fixed menu of the theme; the WordPress toolbar is counted already.', 'pricing-table-by-supsystic'),
        'planLook' => __('Plans', 'pricing-table-by-supsystic'),
        'colGap' => __('Gap between plans', 'pricing-table-by-supsystic'),
        'colRadius' => __('Corner radius', 'pricing-table-by-supsystic'),
        'colShadow' => __('Shadow', 'pricing-table-by-supsystic'),
        'soft' => __('Soft', 'pricing-table-by-supsystic'),
        'medium' => __('Medium', 'pricing-table-by-supsystic'),
        'strong' => __('Strong', 'pricing-table-by-supsystic'),
        'colBorder' => __('Border', 'pricing-table-by-supsystic'),
        'colBorderColor' => __('Border colour', 'pricing-table-by-supsystic'),
        'planLookNote' => __('For every plan of the table. Nothing set: the look of the template.', 'pricing-table-by-supsystic'),
        'shownOn' => __('Shown on', 'pricing-table-by-supsystic'),
        'shownOnNote' => __('Hidden parts are faded on the canvas and left out on the site.', 'pricing-table-by-supsystic'),
        'dev_desktop' => __('Desktop', 'pricing-table-by-supsystic'),
        'dev_tablet' => __('Tablet', 'pricing-table-by-supsystic'),
        'dev_phone' => __('Phone', 'pricing-table-by-supsystic'),
        'featured' => __('Most popular', 'pricing-table-by-supsystic'),
        'featuredDefault' => __('Most popular', 'pricing-table-by-supsystic'),
        'featuredNote' => __('A ring, a shadow and a label above the plan.', 'pricing-table-by-supsystic'),
        'featuredLabel' => __('Label', 'pricing-table-by-supsystic'),
        'featuredColourNote' => __('The same for every featured plan of the table.', 'pricing-table-by-supsystic'),
        'sameHeight' => __('Keep the same height when switching options', 'pricing-table-by-supsystic'),
        'sameHeightNote' => __('Prices, buttons and rows take the height of their tallest option, so the table does not jump when visitors switch. Shown on the site.', 'pricing-table-by-supsystic'),
        'schedule' => __('Show on dates', 'pricing-table-by-supsystic'),
        'scheduleNote' => __('The plan is shown only between these dates (the visitor’s date). The editor always shows it.', 'pricing-table-by-supsystic'),
        'schedulePro' => __('Works with PRO. Without PRO the plan is always shown.', 'pricing-table-by-supsystic'),
        'scheduleFrom' => __('From', 'pricing-table-by-supsystic'),
        'scheduleTo' => __('Until', 'pricing-table-by-supsystic'),
        'switch' => __('Switch', 'pricing-table-by-supsystic'),
        'switchOn' => __('Switch', 'pricing-table-by-supsystic'),
        'switchPro' => __('The switch works with PRO. A switch made with PRO stays in the table.', 'pricing-table-by-supsystic'),
        'optMonthly' => __('Monthly', 'pricing-table-by-supsystic'),
        'optYearly' => __('Yearly', 'pricing-table-by-supsystic'),
        'options' => __('Options', 'pricing-table-by-supsystic'),
        'optDefault' => __('Visitors see this option first', 'pricing-table-by-supsystic'),
        'optDefaultUndo' => __('Default option', 'pricing-table-by-supsystic'),
        'optRename' => __('Rename option', 'pricing-table-by-supsystic'),
        'optMove' => __('Move option', 'pricing-table-by-supsystic'),
        'optDelete' => __('Delete option', 'pricing-table-by-supsystic'),
        'optAdd' => __('Add option', 'pricing-table-by-supsystic'),
        'optNew' => __('Option', 'pricing-table-by-supsystic'),
        'optNote' => __('A new option starts as a copy of what each box shows now. The dot marks the option visitors see first.', 'pricing-table-by-supsystic'),
        'switchLook' => __('Look', 'pricing-table-by-supsystic'),
        'switchText' => __('Heading', 'pricing-table-by-supsystic'),
        'switchTextPh' => __('Choose your billing', 'pricing-table-by-supsystic'),
        'switchType' => __('Type', 'pricing-table-by-supsystic'),
        'typeButtons' => __('Buttons', 'pricing-table-by-supsystic'),
        'typeRadio' => __('Radio', 'pricing-table-by-supsystic'),
        'typeList' => __('List', 'pricing-table-by-supsystic'),
        'switchPos' => __('Position', 'pricing-table-by-supsystic'),
        'bottom' => __('Bottom', 'pricing-table-by-supsystic'),
        'switchAlign' => __('Align', 'pricing-table-by-supsystic'),
        'clrBorder' => __('Border', 'pricing-table-by-supsystic'),
        'clrButton' => __('Chosen option', 'pricing-table-by-supsystic'),
        'clrText' => __('Chosen text', 'pricing-table-by-supsystic'),
        'clrTextOff' => __('Other text', 'pricing-table-by-supsystic'),
        'rowVAlign' => __('Vertical align', 'pricing-table-by-supsystic'),
        'vaTop' => __('Top', 'pricing-table-by-supsystic'),
        'vaMiddle' => __('Middle', 'pricing-table-by-supsystic'),
        'vaBottom' => __('Bottom', 'pricing-table-by-supsystic'),
        'rowVAlignNote' => __('Where the content of the row sits when another plan makes the row taller.', 'pricing-table-by-supsystic'),
        'dispTitle' => __('Layout', 'pricing-table-by-supsystic'),
        'disp' => __('Place in the line', 'pricing-table-by-supsystic'),
        'dispTpl' => __('Template', 'pricing-table-by-supsystic'),
        'dispInline' => __('Inline', 'pricing-table-by-supsystic'),
        'dispBlock' => __('Block', 'pricing-table-by-supsystic'),
        'dispNote' => __('Inline: next to the other objects of the cell, side by side. Block: on a line of its own.', 'pricing-table-by-supsystic'),
        'switchStylePro' => __('Styling the switch: PRO', 'pricing-table-by-supsystic'),
        'switchStyleNote' => __('Free shows the switch in the look of the template. Its colours, shape, size, font, spacing and place are PRO.', 'pricing-table-by-supsystic'),
        'switchFontTable' => __('Table font', 'pricing-table-by-supsystic'),
        'switchSize' => __('Size', 'pricing-table-by-supsystic'),
        'switchTpl' => __('Template', 'pricing-table-by-supsystic'),
        'switchRadius' => __('Rounding', 'pricing-table-by-supsystic'),
        'switchFont' => __('Font', 'pricing-table-by-supsystic'),
        'switchWeight' => __('Weight', 'pricing-table-by-supsystic'),
        'switchNormal' => __('Normal', 'pricing-table-by-supsystic'),
        'switchBold' => __('Bold', 'pricing-table-by-supsystic'),
        'switchSpaceTop' => __('Space above', 'pricing-table-by-supsystic'),
        'switchSpaceBottom' => __('Space below', 'pricing-table-by-supsystic'),
        'clrBg' => __('Background', 'pricing-table-by-supsystic'),
        'switchBorderW' => __('Border width', 'pricing-table-by-supsystic'),
        'clrSaveText' => __('Save badge text', 'pricing-table-by-supsystic'),
        'switchSavePlace' => __('Save badge place', 'pricing-table-by-supsystic'),
        'switchSaveInline' => __('Beside the name', 'pricing-table-by-supsystic'),
        'switchSaveTop' => __('Above the option', 'pricing-table-by-supsystic'),
        'badge' => __('Badge', 'pricing-table-by-supsystic'),
        'badgeDefault' => __('SALE!', 'pricing-table-by-supsystic'),
        'badgeText' => __('Text', 'pricing-table-by-supsystic'),
        'badgePos' => __('Position', 'pricing-table-by-supsystic'),
        'badgeLeft' => __('Left side', 'pricing-table-by-supsystic'),
        'badgeLeftTop' => __('Top left corner', 'pricing-table-by-supsystic'),
        'badgeTop' => __('Top', 'pricing-table-by-supsystic'),
        'badgeRightTop' => __('Top right corner', 'pricing-table-by-supsystic'),
        'badgeRight' => __('Right side', 'pricing-table-by-supsystic'),
        'badgeBg' => __('Background', 'pricing-table-by-supsystic'),
        'badgeTxt' => __('Text colour', 'pricing-table-by-supsystic'),
        'attributes' => __('Attributes', 'pricing-table-by-supsystic'),
        'cssClasses' => __('CSS classes', 'pricing-table-by-supsystic'),
        'cssClassesNote' => __('Separate classes with spaces. The classes of the plugin itself are kept and not shown here.', 'pricing-table-by-supsystic'),
        'inlineStyle' => __('Inline style', 'pricing-table-by-supsystic'),
        'icon' => __('Icon', 'pricing-table-by-supsystic'),
        'findIcon' => __('Find an icon', 'pricing-table-by-supsystic'),
        'moreIcons' => __('Type to find more icons', 'pricing-table-by-supsystic'),
        'noIcons' => __('No icon found', 'pricing-table-by-supsystic'),
        'iconSize' => __('Icon size', 'pricing-table-by-supsystic'),
        'image' => __('Image', 'pricing-table-by-supsystic'),
        'chooseImage' => __('Choose an image', 'pricing-table-by-supsystic'),
        'useImage' => __('Use this image', 'pricing-table-by-supsystic'),
        'noMedia' => __('The media library is not available for your account.', 'pricing-table-by-supsystic'),
        'alt' => __('Alt text', 'pricing-table-by-supsystic'),
        'video' => __('Video', 'pricing-table-by-supsystic'),
        'videoUrl' => __('YouTube / Vimeo', 'pricing-table-by-supsystic'),
        'width' => __('Width', 'pricing-table-by-supsystic'),
        'cellAlign' => __('Align this cell', 'pricing-table-by-supsystic'),
        'tooltip' => __('Tooltip', 'pricing-table-by-supsystic'),
        'thisCell' => __('This cell', 'pricing-table-by-supsystic'),
        'spacing' => __('Spacing', 'pricing-table-by-supsystic'),
        'spAuto' => __('Auto', 'pricing-table-by-supsystic'),
        'sp_top' => __('Top', 'pricing-table-by-supsystic'),
        'sp_right' => __('Right', 'pricing-table-by-supsystic'),
        'sp_bottom' => __('Bottom', 'pricing-table-by-supsystic'),
        'sp_left' => __('Left', 'pricing-table-by-supsystic'),
        'spSides' => __('Set each side', 'pricing-table-by-supsystic'),
        'spAll' => __('Same on all sides', 'pricing-table-by-supsystic'),
        'spAllScreens' => __('All screens', 'pricing-table-by-supsystic'),
        'spResetAll' => __('Reset spacing', 'pricing-table-by-supsystic'),
        'spScreen' => __('Screen', 'pricing-table-by-supsystic'),
        'spNoteAll' => __('Empty: as the design has it. Tablet and phone values change only that screen.', 'pricing-table-by-supsystic'),
        'spNoteDev' => __('Empty: the value of all screens.', 'pricing-table-by-supsystic'),
        'spPadding' => __('Inside (padding)', 'pricing-table-by-supsystic'),
        'spMargin' => __('Outside (margin)', 'pricing-table-by-supsystic'),
        'reset' => __('Reset', 'pricing-table-by-supsystic'),
        'cdGap' => __('Space between tiles', 'pricing-table-by-supsystic'),
        'cdPadY' => __('Tile padding, top and bottom', 'pricing-table-by-supsystic'),
        'cdPadX' => __('Tile padding, sides', 'pricing-table-by-supsystic'),
        'cdPreGap' => __('Space under the text before', 'pricing-table-by-supsystic'),
        'cdPreSize' => __('Size of the text before', 'pricing-table-by-supsystic'),
        'cdLabSize' => __('Size of the labels', 'pricing-table-by-supsystic'),
        'wooAll' => __('All', 'pricing-table-by-supsystic'),
        'wooOrder' => __('Shown as picture, name, price.', 'pricing-table-by-supsystic'),
        'wooLines' => __('Lines', 'pricing-table-by-supsystic'),
        'wooLinesAll' => __('All', 'pricing-table-by-supsystic'),
        'wooLinesNote' => __('A long name breaks into lines; 1 or 2 cut it with "…".', 'pricing-table-by-supsystic'),
        'wooSaleColour' => __('Sale price colour', 'pricing-table-by-supsystic'),
        'wooOld' => __('Old price', 'pricing-table-by-supsystic'),
        'wooOldNote' => __('Shown struck through while the product is on sale.', 'pricing-table-by-supsystic'),
        'wooOldColour' => __('Old price colour', 'pricing-table-by-supsystic'),
        'wooOldSize' => __('Old price size', 'pricing-table-by-supsystic'),
        'wooRatio' => __('Shape', 'pricing-table-by-supsystic'),
        'wooRatioShop' => __('As in the shop', 'pricing-table-by-supsystic'),
        'wooRatioNote' => __('1:1 and 4:3 fill the shape without stretching the picture.', 'pricing-table-by-supsystic'),
        'wooLayout' => __('Parts', 'pricing-table-by-supsystic'),
        'wooGap' => __('Space between parts', 'pricing-table-by-supsystic'),
        'weight' => __('Weight', 'pricing-table-by-supsystic'),
        'wRegular' => __('Regular', 'pricing-table-by-supsystic'),
        'wSemi' => __('Semi-bold', 'pricing-table-by-supsystic'),
        'wBold' => __('Bold', 'pricing-table-by-supsystic'),
        'wHeavy' => __('Extra bold', 'pricing-table-by-supsystic'),
        'align' => __('Align', 'pricing-table-by-supsystic'),
        'alignLeft' => __('Left', 'pricing-table-by-supsystic'),
        'alignCenter' => __('Center', 'pricing-table-by-supsystic'),
        'alignRight' => __('Right', 'pricing-table-by-supsystic'),
        'radius' => __('Corner radius', 'pricing-table-by-supsystic'),
        'border' => __('Border', 'pricing-table-by-supsystic'),
        'borderColour' => __('Border colour', 'pricing-table-by-supsystic'),
        'shadow' => __('Shadow', 'pricing-table-by-supsystic'),
        'height' => __('Height', 'pricing-table-by-supsystic'),
        'cancel' => __('Cancel', 'pricing-table-by-supsystic'),
        'mdDone' => __('Done', 'pricing-table-by-supsystic'),
        'mdOriginal' => __('Original', 'pricing-table-by-supsystic'),
        'mdCustom' => __('W:H', 'pricing-table-by-supsystic'),
        'mdShape' => __('Shape', 'pricing-table-by-supsystic'),
        'mdNote' => __('Empty: as the picture is. Drag the handles on the canvas too: a corner keeps the shape, Shift is free.', 'pricing-table-by-supsystic'),
        'mdIframeNote' => __('The video takes the width of the cell (or the width above) and its height follows the shape.', 'pricing-table-by-supsystic'),
        'mdFrameNote' => __('Choose a shape or a height first: the picture then fills that frame.', 'pricing-table-by-supsystic'),
        'mdCrop' => __('Crop', 'pricing-table-by-supsystic'),
        'mdCropBtn' => __('Crop on the canvas', 'pricing-table-by-supsystic'),
        'mdCropNote' => __('Or double-click the picture. Drag it inside the frame, zoom with the slider, then Done or Esc. The file is not changed.', 'pricing-table-by-supsystic'),
        'mdFitTitle' => __('Fit', 'pricing-table-by-supsystic'),
        'mdFit' => __('Fit', 'pricing-table-by-supsystic'),
        'fit_cover' => __('Cover', 'pricing-table-by-supsystic'),
        'fit_contain' => __('Contain', 'pricing-table-by-supsystic'),
        'fit_fill' => __('Fill', 'pricing-table-by-supsystic'),
        'fit_none' => __('None', 'pricing-table-by-supsystic'),
        'fit_scale-down' => __('Scale down', 'pricing-table-by-supsystic'),
        'mdFocus' => __('Focus point', 'pricing-table-by-supsystic'),
        'mdZoom' => __('Zoom', 'pricing-table-by-supsystic'),
        'mdPlace' => __('Place in the cell', 'pricing-table-by-supsystic'),
        'mdAlignH' => __('Across', 'pricing-table-by-supsystic'),
        'mdAlignV' => __('Up and down', 'pricing-table-by-supsystic'),
        'mdTop' => __('Top', 'pricing-table-by-supsystic'),
        'mdMiddle' => __('Middle', 'pricing-table-by-supsystic'),
        'mdBottom' => __('Bottom', 'pricing-table-by-supsystic'),
        'mdTextAlign' => __('Text align', 'pricing-table-by-supsystic'),
        'mdReset' => __('Reset size and crop', 'pricing-table-by-supsystic'),
        'proTagTip' => __('Available in PRO. Click to see what PRO gives.', 'pricing-table-by-supsystic'),
        'mdFilter' => __('Filter', 'pricing-table-by-supsystic'),
        'fltState' => __('State', 'pricing-table-by-supsystic'),
        'fltHover' => __('On hover', 'pricing-table-by-supsystic'),
        'fltSpeed' => __('Transition', 'pricing-table-by-supsystic'),
        'fltSpeedNote' => __('How long the picture takes to change, to the hover look and back. 0: at once.', 'pricing-table-by-supsystic'),
        'fltNoteD' => __('Off by default. Pick an effect: the squares show it on this picture.', 'pricing-table-by-supsystic'),
        'fltNoteH' => __('When the pointer is over the picture, on the site and on the canvas. Off: as at rest. Original: the picture without a filter.', 'pricing-table-by-supsystic'),
        'flt_grayscale' => __('Grayscale', 'pricing-table-by-supsystic'),
        'flt_sepia' => __('Sepia', 'pricing-table-by-supsystic'),
        'flt_blur' => __('Blur', 'pricing-table-by-supsystic'),
        'flt_brightness' => __('Brightness', 'pricing-table-by-supsystic'),
        'flt_contrast' => __('Contrast', 'pricing-table-by-supsystic'),
        'flt_saturate' => __('Saturation', 'pricing-table-by-supsystic'),
        'flt_hue' => __('Hue', 'pricing-table-by-supsystic'),
        'flt_invert' => __('Invert', 'pricing-table-by-supsystic'),
        'flt_opacity' => __('Opacity', 'pricing-table-by-supsystic'),
        'videoNote' => __('A YouTube or Vimeo link, a link to a video file (mp4, webm) or any embed link.', 'pricing-table-by-supsystic'),
        'schemaTitle' => __('Google rich results', 'pricing-table-by-supsystic'),
        'schemaOn' => __('Schema.org for Google', 'pricing-table-by-supsystic'),
        'schemaNote' => __('Tells Google the plans and the prices of this table (JSON-LD, on the site only). Leave it off when Rank Math, Yoast or WooCommerce already mark this page as a product.', 'pricing-table-by-supsystic'),
        'schemaType' => __('Each plan is', 'pricing-table-by-supsystic'),
        'schemaProduct' => __('A product', 'pricing-table-by-supsystic'),
        'schemaService' => __('A service', 'pricing-table-by-supsystic'),
        'schemaCurrency' => __('Currency code', 'pricing-table-by-supsystic'),
        'schemaCurrencyNote' => __('Three letters (USD, EUR, GBP…). Empty: read from the sign of every price ($ = USD). Plans without a price are left out.', 'pricing-table-by-supsystic'),
        'ahSec' => __('Header of the table', 'pricing-table-by-supsystic'),
        'ahTitle' => __('Title', 'pricing-table-by-supsystic'),
        'ahTitlePh' => __('Table name', 'pricing-table-by-supsystic'),
        'ahText' => __('Text under it', 'pricing-table-by-supsystic'),
        'ahTextPh' => __('Optional', 'pricing-table-by-supsystic'),
        'ahIcon' => __('Icon', 'pricing-table-by-supsystic'),
        'ahPlus' => __('Plus', 'pricing-table-by-supsystic'),
        'ahArrow' => __('Arrow', 'pricing-table-by-supsystic'),
        'ahIconSide' => __('Icon side', 'pricing-table-by-supsystic'),
        'ahOpen' => __('When opened', 'pricing-table-by-supsystic'),
        'ahMinus' => __('Turns into a minus', 'pricing-table-by-supsystic'),
        'ahRotate' => __('Turns into a cross', 'pricing-table-by-supsystic'),
        'ahHover' => __('Background on hover', 'pricing-table-by-supsystic'),
        'ahTitleColour' => __('Title colour', 'pricing-table-by-supsystic'),
        'ahTitleSize' => __('Title size', 'pricing-table-by-supsystic'),
        'ahTextColour' => __('Text colour', 'pricing-table-by-supsystic'),
        'ahTextSize' => __('Text size', 'pricing-table-by-supsystic'),
        'ahPad' => __('Padding', 'pricing-table-by-supsystic'),
        'ahReset' => __('Back to the plain header', 'pricing-table-by-supsystic'),
        'ahClosed' => __('Closed', 'pricing-table-by-supsystic'),
        'ahOpened' => __('Opened', 'pricing-table-by-supsystic'),
      ],
    ];
  }

  /**
   * Texts of the template library (pts-library.js): the interface, and the names of the categories, styles and
   * features (the index keeps them in English; the names of the templates are not translated). Also used by the
   * page of a new table.
   */
  public static function libraryI18n()
  {
    $cats = [
      /* translators: categories, styles and features below are filters of the template library (pricing table templates) */
      'SaaS & Apps' => __('SaaS & Apps', 'pricing-table-by-supsystic'), 'Hosting & Cloud' => __('Hosting & Cloud', 'pricing-table-by-supsystic'), 'Telecom & Internet' => __('Telecom & Internet', 'pricing-table-by-supsystic'), 'Agency & Freelance' => __('Agency & Freelance', 'pricing-table-by-supsystic'),
      'Comparison' => __('Comparison', 'pricing-table-by-supsystic'), 'Shop & Digital' => __('Shop & Digital', 'pricing-table-by-supsystic'), 'Restaurants & Food' => __('Restaurants & Food', 'pricing-table-by-supsystic'),
      'Fitness & Sport' => __('Fitness & Sport', 'pricing-table-by-supsystic'), 'Beauty & Wellness' => __('Beauty & Wellness', 'pricing-table-by-supsystic'), 'Education & Courses' => __('Education & Courses', 'pricing-table-by-supsystic'), 'Kids & Family' => __('Kids & Family', 'pricing-table-by-supsystic'),
      'Events & Tickets' => __('Events & Tickets', 'pricing-table-by-supsystic'), 'Travel & Hotels' => __('Travel & Hotels', 'pricing-table-by-supsystic'), 'Real Estate' => __('Real Estate', 'pricing-table-by-supsystic'),
      'Medical & Dental' => __('Medical & Dental', 'pricing-table-by-supsystic'), 'Legal & Finance' => __('Legal & Finance', 'pricing-table-by-supsystic'), 'Insurance' => __('Insurance', 'pricing-table-by-supsystic'), 'Photo & Creative' => __('Photo & Creative', 'pricing-table-by-supsystic'), 'Music & Audio' => __('Music & Audio', 'pricing-table-by-supsystic'),
      'Weddings' => __('Weddings', 'pricing-table-by-supsystic'), 'Memberships & Clubs' => __('Memberships & Clubs', 'pricing-table-by-supsystic'), 'Nonprofit & Donations' => __('Nonprofit & Donations', 'pricing-table-by-supsystic'),
      'Games & Streaming' => __('Games & Streaming', 'pricing-table-by-supsystic'), 'Crypto & Fintech' => __('Crypto & Fintech', 'pricing-table-by-supsystic'), 'Coworking' => __('Coworking', 'pricing-table-by-supsystic'),
      'Home Services' => __('Home Services', 'pricing-table-by-supsystic'), 'Pets & Vets' => __('Pets & Vets', 'pricing-table-by-supsystic'), 'Auto & Transport' => __('Auto & Transport', 'pricing-table-by-supsystic'), 'Sales & Holidays' => __('Sales & Holidays', 'pricing-table-by-supsystic'),
      'Universal' => __('Universal', 'pricing-table-by-supsystic'),
    ];
    $styles = [
      'Minimal' => __('Minimal', 'pricing-table-by-supsystic'), 'Classic' => __('Classic', 'pricing-table-by-supsystic'), 'Flat' => __('Flat', 'pricing-table-by-supsystic'), 'Gradient' => __('Gradient', 'pricing-table-by-supsystic'), 'Dark' => __('Dark', 'pricing-table-by-supsystic'),
      'Glass' => __('Glass', 'pricing-table-by-supsystic'), 'Neon' => __('Neon', 'pricing-table-by-supsystic'), 'Bold' => __('Bold', 'pricing-table-by-supsystic'), 'Editorial' => __('Editorial', 'pricing-table-by-supsystic'), 'Luxury' => __('Luxury', 'pricing-table-by-supsystic'),
      'Playful' => __('Playful', 'pricing-table-by-supsystic'), 'Pastel' => __('Pastel', 'pricing-table-by-supsystic'), 'Retro' => __('Retro', 'pricing-table-by-supsystic'), 'Corporate' => __('Corporate', 'pricing-table-by-supsystic'), 'Photo' => __('Photo', 'pricing-table-by-supsystic'),
      'Illustrated' => __('Illustrated', 'pricing-table-by-supsystic'), 'Outline' => __('Outline', 'pricing-table-by-supsystic'), 'Bento' => __('Bento', 'pricing-table-by-supsystic'), 'Mono' => __('Mono', 'pricing-table-by-supsystic'),
    ];
    $feats = [
      'Billing switch' => __('Billing switch', 'pricing-table-by-supsystic'), '3+ options switch' => __('3+ options switch', 'pricing-table-by-supsystic'), 'Currency switch' => __('Currency switch', 'pricing-table-by-supsystic'),
      'Comparison' => __('Comparison', 'pricing-table-by-supsystic'), 'Horizontal' => __('Horizontal', 'pricing-table-by-supsystic'), 'Single offer' => __('Single offer', 'pricing-table-by-supsystic'), 'Two plans' => __('Two plans', 'pricing-table-by-supsystic'),
      '4+ plans' => __('4+ plans', 'pricing-table-by-supsystic'), 'Enterprise card' => __('Enterprise card', 'pricing-table-by-supsystic'), 'Usage slider' => __('Usage slider', 'pricing-table-by-supsystic'), 'Countdown' => __('Countdown', 'pricing-table-by-supsystic'),
      'Sale price' => __('Sale price', 'pricing-table-by-supsystic'), 'Images' => __('Images', 'pricing-table-by-supsystic'), 'Icons' => __('Icons', 'pricing-table-by-supsystic'), 'Ribbon' => __('Ribbon', 'pricing-table-by-supsystic'), 'Phone tabs' => __('Phone tabs', 'pricing-table-by-supsystic'),
      'Ratings' => __('Ratings', 'pricing-table-by-supsystic'), 'Team' => __('Team', 'pricing-table-by-supsystic'), 'Menu list' => __('Menu list', 'pricing-table-by-supsystic'),
    ];
    // words a search finds a category by (English and the language of the admin)
    $kw = [
      /* translators: words the template search finds the category "SaaS & Apps" by: lowercase, separated by spaces; more words people would type are welcome */
      'SaaS & Apps' => 'software app saas startup subscription tool ai ' . __('software subscription', 'pricing-table-by-supsystic'),
      /* translators: words the template search finds the category "Hosting & Cloud" by: lowercase, separated by spaces; more words people would type are welcome */
      'Hosting & Cloud' => 'hosting server vps cloud domain wordpress cdn ' . __('hosting server', 'pricing-table-by-supsystic'),
      /* translators: words the template search finds the category "Agency & Freelance" by: lowercase, separated by spaces; more words people would type are welcome */
      'Agency & Freelance' => 'agency freelancer design marketing studio packages ' . __('agency design', 'pricing-table-by-supsystic'),
      /* translators: words the template search finds the category "Comparison" by: lowercase, separated by spaces; more words people would type are welcome */
      'Comparison' => 'compare comparison features versus matrix ' . __('compare features', 'pricing-table-by-supsystic'),
      /* translators: words the template search finds the category "Shop & Digital" by: lowercase, separated by spaces; more words people would type are welcome */
      'Shop & Digital' => 'shop store product woocommerce license plugin bundle ' . __('shop product', 'pricing-table-by-supsystic'),
      /* translators: words the template search finds the category "Restaurants & Food" by: lowercase, separated by spaces; more words people would type are welcome */
      'Restaurants & Food' => 'restaurant food menu cafe catering pizza meal ' . __('restaurant menu', 'pricing-table-by-supsystic'),
      /* translators: words the template search finds the category "Fitness & Sport" by: lowercase, separated by spaces; more words people would type are welcome */
      'Fitness & Sport' => 'gym fitness yoga workout sport club trainer ' . __('gym fitness', 'pricing-table-by-supsystic'),
      /* translators: words the template search finds the category "Beauty & Wellness" by: lowercase, separated by spaces; more words people would type are welcome */
      'Beauty & Wellness' => 'salon spa beauty nails barber massage skin ' . __('salon spa', 'pricing-table-by-supsystic'),
      /* translators: words the template search finds the category "Education & Courses" by: lowercase, separated by spaces; more words people would type are welcome */
      'Education & Courses' => 'course school lesson class tutor learning ' . __('course school', 'pricing-table-by-supsystic'),
      /* translators: words the template search finds the category "Events & Tickets" by: lowercase, separated by spaces; more words people would type are welcome */
      'Events & Tickets' => 'event ticket conference festival concert ' . __('event ticket', 'pricing-table-by-supsystic'),
      /* translators: words the template search finds the category "Travel & Hotels" by: lowercase, separated by spaces; more words people would type are welcome */
      'Travel & Hotels' => 'travel tour hotel room resort booking ' . __('travel hotel', 'pricing-table-by-supsystic'),
      /* translators: words the template search finds the category "Real Estate" by: lowercase, separated by spaces; more words people would type are welcome */
      'Real Estate' => 'real estate property agent rent apartment ' . __('property rent', 'pricing-table-by-supsystic'),
      /* translators: words the template search finds the category "Medical & Dental" by: lowercase, separated by spaces; more words people would type are welcome */
      'Medical & Dental' => 'medical clinic dental doctor health vet ' . __('clinic doctor', 'pricing-table-by-supsystic'),
      /* translators: words the template search finds the category "Legal & Finance" by: lowercase, separated by spaces; more words people would type are welcome */
      'Legal & Finance' => 'law lawyer legal accounting insurance finance tax ' . __('lawyer insurance', 'pricing-table-by-supsystic'),
      /* translators: words the template search finds the category "Photo & Creative" by: lowercase, separated by spaces; more words people would type are welcome */
      'Photo & Creative' => 'photo photographer video music studio art ' . __('photographer studio', 'pricing-table-by-supsystic'),
      /* translators: words the template search finds the category "Weddings" by: lowercase, separated by spaces; more words people would type are welcome */
      'Weddings' => 'wedding bride venue planner ' . __('wedding', 'pricing-table-by-supsystic'),
      /* translators: words the template search finds the category "Memberships & Clubs" by: lowercase, separated by spaces; more words people would type are welcome */
      'Memberships & Clubs' => 'membership club family vip ' . __('membership club', 'pricing-table-by-supsystic'),
      /* translators: words the template search finds the category "Nonprofit & Donations" by: lowercase, separated by spaces; more words people would type are welcome */
      'Nonprofit & Donations' => 'donation charity nonprofit sponsor fundraising ' . __('donation charity', 'pricing-table-by-supsystic'),
      /* translators: words the template search finds the category "Games & Streaming" by: lowercase, separated by spaces; more words people would type are welcome */
      'Games & Streaming' => 'game gaming server streaming tv ' . __('game streaming', 'pricing-table-by-supsystic'),
      /* translators: words the template search finds the category "Crypto & Fintech" by: lowercase, separated by spaces; more words people would type are welcome */
      'Crypto & Fintech' => 'crypto fintech bank vpn security fees trading ' . __('bank fees', 'pricing-table-by-supsystic'),
      /* translators: words the template search finds the category "Coworking" by: lowercase, separated by spaces; more words people would type are welcome */
      'Coworking' => 'coworking office desk meeting room ' . __('office desk', 'pricing-table-by-supsystic'),
      /* translators: words the template search finds the category "Home Services" by: lowercase, separated by spaces; more words people would type are welcome */
      'Home Services' => 'cleaning repair handyman moving pet home ' . __('cleaning repair', 'pricing-table-by-supsystic'),
      /* translators: words the template search finds the category "Auto & Transport" by: lowercase, separated by spaces; more words people would type are welcome */
      'Auto & Transport' => 'car wash rental taxi auto service ' . __('car taxi', 'pricing-table-by-supsystic'),
      /* translators: words the template search finds the category "Sales & Holidays" by: lowercase, separated by spaces; more words people would type are welcome */
      'Sales & Holidays' => 'sale black friday christmas new year discount offer ' . __('sale discount', 'pricing-table-by-supsystic'),
      /* translators: words the template search finds the category "Telecom & Internet" by: lowercase, separated by spaces; more words people would type are welcome */
      'Telecom & Internet' => 'mobile phone sim esim internet broadband fiber wifi tv data ' . __('mobile internet', 'pricing-table-by-supsystic'),
      /* translators: words the template search finds the category "Insurance" by: lowercase, separated by spaces; more words people would type are welcome */
      'Insurance' => 'insurance cover car health home travel life policy ' . __('insurance cover', 'pricing-table-by-supsystic'),
      /* translators: words the template search finds the category "Pets & Vets" by: lowercase, separated by spaces; more words people would type are welcome */
      'Pets & Vets' => 'pet dog cat grooming daycare kennel vet puppy horse ' . __('pet dog', 'pricing-table-by-supsystic'),
      /* translators: words the template search finds the category "Kids & Family" by: lowercase, separated by spaces; more words people would type are welcome */
      'Kids & Family' => 'kids children family nursery camp party babysitter toddler ' . __('kids family', 'pricing-table-by-supsystic'),
      /* translators: words the template search finds the category "Music & Audio" by: lowercase, separated by spaces; more words people would type are welcome */
      'Music & Audio' => 'music audio beats mixing mastering lessons dj band rehearsal ' . __('music lessons', 'pricing-table-by-supsystic'),
      /* translators: words the template search finds the category "Universal" by: lowercase, separated by spaces; more words people would type are welcome */
      'Universal' => 'any business classic modern ' . __('any business', 'pricing-table-by-supsystic'),
    ];
    return [
      'title' => __('Templates', 'pricing-table-by-supsystic'),
      'titleNew' => __('Choose a template', 'pricing-table-by-supsystic'),
      'titleChange' => __('Change template', 'pricing-table-by-supsystic'),
      /* translators: %d: number of templates */
      'count' => __('%d templates', 'pricing-table-by-supsystic'),
      'search' => __('Search: gym, dark, comparison…', 'pricing-table-by-supsystic'),
      'searchLabel' => __('Search the templates', 'pricing-table-by-supsystic'),
      'all' => __('All', 'pricing-table-by-supsystic'),
      'free' => __('Free', 'pricing-table-by-supsystic'),
      'sort' => __('Sort', 'pricing-table-by-supsystic'),
      'sortRec' => __('Recommended', 'pricing-table-by-supsystic'),
      'sortNew' => __('Newest', 'pricing-table-by-supsystic'),
      'sortAz' => __('A–Z', 'pricing-table-by-supsystic'),
      'filters' => __('Filters', 'pricing-table-by-supsystic'),
      'close' => __('Close', 'pricing-table-by-supsystic'),
      'category' => __('Category', 'pricing-table-by-supsystic'),
      'style' => __('Style', 'pricing-table-by-supsystic'),
      'has' => __('Has', 'pricing-table-by-supsystic'),
      'show' => __('Show templates', 'pricing-table-by-supsystic'),
      'allCats' => __('All categories', 'pricing-table-by-supsystic'),
      'mine' => __('My templates', 'pricing-table-by-supsystic'),
      /* translators: %d: number of templates shown */
      'shown' => __('%d shown', 'pricing-table-by-supsystic'),
      'remove' => __('Remove', 'pricing-table-by-supsystic'),
      'clear' => __('Clear all', 'pricing-table-by-supsystic'),
      'none' => __('No template matches', 'pricing-table-by-supsystic'),
      'noneHint' => __('Try another word or clear the filters.', 'pricing-table-by-supsystic'),
      'current' => __('Current', 'pricing-table-by-supsystic'),
      /* translators: the colour sets of a template (dots in the preview and in the Design tab) */
      'colours' => __('Colours', 'pricing-table-by-supsystic'),
      'ownColours' => __('The template’s colours', 'pricing-table-by-supsystic'),
      'new' => __('NEW', 'pricing-table-by-supsystic'),
      'updPro' => __('Update PRO', 'pricing-table-by-supsystic'),
      'apply' => __('Apply', 'pricing-table-by-supsystic'),
      'use' => __('Use', 'pricing-table-by-supsystic'),
      'preview' => __('Preview', 'pricing-table-by-supsystic'),
      'onePlan' => __('1 plan', 'pricing-table-by-supsystic'),
      /* translators: %d: number of plans */
      'plans' => __('%d plans', 'pricing-table-by-supsystic'),
      'back' => __('All templates', 'pricing-table-by-supsystic'),
      'desktop' => __('Desktop', 'pricing-table-by-supsystic'),
      'tablet' => __('Tablet', 'pricing-table-by-supsystic'),
      'phone' => __('Phone', 'pricing-table-by-supsystic'),
      'prev' => __('Previous', 'pricing-table-by-supsystic'),
      'next' => __('Next', 'pricing-table-by-supsystic'),
      'lockNote' => __('This is a PRO template. With Pricing Tables PRO you get every PRO template, and new ones with its updates.', 'pricing-table-by-supsystic'),
      'freeStay' => __('Free templates stay free.', 'pricing-table-by-supsystic'),
      'updNote' => __('This template comes with a newer Pricing Tables PRO: update PRO on the Plugins page.', 'pricing-table-by-supsystic'),
      'tableName' => __('Name of the table', 'pricing-table-by-supsystic'),
      'useBtn' => __('Use this template', 'pricing-table-by-supsystic'),
      'applyBtn' => __('Apply to my table', 'pricing-table-by-supsystic'),
      'applyNote' => __('Your texts, prices and switch stay; the look changes. Undo brings the table back.', 'pricing-table-by-supsystic'),
      'similar' => __('Similar', 'pricing-table-by-supsystic'),
      'liveLocked' => __('A picture: the live preview comes with PRO', 'pricing-table-by-supsystic'),
      'live' => __('The live table: the switch and the phone layout work', 'pricing-table-by-supsystic'),
      'noPreview' => __('No preview for this template.', 'pricing-table-by-supsystic'),
      'loading' => __('Loading the preview…', 'pricing-table-by-supsystic'),
      'previewOf' => __('Preview', 'pricing-table-by-supsystic'),
      'needName' => __('Give the table a name.', 'pricing-table-by-supsystic'),
      'failed' => __('That did not work. Try again.', 'pricing-table-by-supsystic'),
      'cats' => $cats,
      'styles' => $styles,
      'feats' => $feats,
      'catOrder' => array_keys($cats),
      'styleOrder' => array_keys($styles),
      'featOrder' => array_keys($feats),
      'kw' => $kw,
    ];
  }
  private function templates()
  {
    $out = [];
    foreach (dispatcherPts::applyFilters('showTplsList', $this->module->getModel()->getTplsList()) as $t) {
      // PRO templates not in Free are promo tiles without a row (no id): a negative id, opened as a link
      $out[] = [
        'id' => isset($t['id']) ? (int) $t['id'] : -(count($out) + 1),
        'label' => isset($t['label']) ? (string) $t['label'] : '',
        'img' => isset($t['img_url']) ? (string) $t['img_url'] : '',
        'pro' => !empty($t['is_pro']),
        'locked' => !empty($t['promo']),
        'link' => isset($t['promo_link']) ? (string) $t['promo_link'] : '',
        // a template of the user (B6)
        'mine' => isset($t['is_base']) && (int) $t['is_base'] === 0,
      ];
    }
    return $out;
  }
  private function render($table)
  {
    importClassPts('tplPts');
    // the colours of Design > Look work in every table (tplLibraryPts::withLookCss); saved with the table's css
    if (class_exists('tplLibraryPts')) {
      $table['css'] = tplLibraryPts::withLookCss(isset($table['css']) ? $table['css'] : '');
    }
    $view = $this->module->getView();
    $isPro = framePts::_()->getModule('supsystic_promo')->isPro();
    $renderEdit = $view->renderTable($table, true);
    // The canvas copy of the table data: no tooltips and no hover animation while editing (shown on the site)
    $canvasTable = $table;
    $canvasTable['params']['disable_custom_tooltip_style'] = ['val' => '1'];
    $canvasTable['params']['enb_hover_animation'] = ['val' => '0'];
    $mod = $this->module->getModPath();
    $tpl = framePts::_()->getModule('templates')->getModPath();
    $ver = PTS_VERSION . '-' . self::ASSETS_VERSION;
    $data = [
      'table' => [
        'id' => (int) $table['id'],
        'label' => $table['label'],
        'unique_id' => isset($table['unique_id']) ? $table['unique_id'] : '',
        'original_id' => (int) $table['original_id'],
        'view_id' => $table['view_id'],
        'html' => $table['html'],
        'css' => $table['css'],
        'params' => $table['params'],
      ],
      'canvasTable' => $canvasTable,
      // Design tab: the templates (PRO ones marked when PRO is not active, as the old template list)
      'templates' => $this->templates(),
      // the template library (classes/tplLibrary.php): every template of Free and PRO, my templates are in templates
      'library' => class_exists('tplLibraryPts') ? tplLibraryPts::library() : [],
      // the palettes (with their variables) of the template the table is made from: the Colours of the Design tab
      'tplPal' => class_exists('tplLibraryPts') ? tplLibraryPts::palettesOfRow((int) $table['original_id'], isset($table['css']) ? (string) $table['css'] : '') : null,
      'proUrl' => framePts::_()->getModule('supsystic_promo')->generateMainLink('utm_source=plugin&utm_medium=templates&utm_campaign=pricing_table'),
      // the image of a new image object, as in the templates
      'exampleImg' => framePts::_()->getModule('tables')->getAssetsUrl() . 'img/example.jpg',
      // The same overrides as in canvasTable, for each reload of the canvas after a table setting
      'canvasParams' => ['disable_custom_tooltip_style' => '1', 'enb_hover_animation' => '0'],
      // How the table templates cut the text before a tag on this PHP (tplPts), for the canvas render
      'tplTrim' => tplPts::trimsBeforeEveryTag(),
      // Font of the table: standard and Google fonts, as the old editor listed them
      'fonts' => array_values(array_unique(array_merge(utilsPts::getStandardFontsList(), utilsPts::getFontsList()))),
      'renderEdit' => $renderEdit,
      'canvasAssets' => $this->canvasAssets(),
      'isPro' => (bool) $isPro,
      // B8: PRO 1.9.0+ counts views and clicks of the plans (an older PRO has no statistics)
      'stats' => $isPro && framePts::_()->getModule('tablepro') && method_exists(framePts::_()->getModule('tablepro'), 'statsRead'),
      // B10: countdowns end at a time of the site (Europe/Berlin, +01:00 or UTC)
      'tz' => function_exists('wp_timezone_string') ? wp_timezone_string() : '',
      // Payment button: WooCommerce links (cart / checkout) and its public Store API for the product search
      'woo' => class_exists('WooCommerce') && function_exists('wc_get_cart_url')
        ? ['active' => true, 'cart' => wc_get_cart_url(), 'checkout' => wc_get_checkout_url(), 'store' => esc_url_raw(rest_url('wc/store/v1/products'))]
        : ['active' => false],
      'ajaxUrl' => admin_url('admin-ajax.php'),
      'nonce' => wp_create_nonce('pts_nonce'),
      // Link window: search of the site's posts and pages (core REST search, published content the user can read)
      'restSearch' => esc_url_raw(rest_url('wp/v2/search')),
      'restNonce' => wp_create_nonce('wp_rest'),
      'listUrl' => framePts::_()->getModule('options')->getTabUrl('tables'),
      'shortcode' => '[' . PTS_SHORTCODE . ' id=' . (int) $table['id'] . ']',
      'i18n' => $this->i18n(),
    ];
    wp_enqueue_style('pts-builder-fa', $tpl . 'css/font-awesome.min.css', [], PTS_VERSION . '-fa' . templatesPts::FONT_AWESOME_VERSION);
    wp_enqueue_style('pts-builder', $mod . 'css/builder.css', ['pts-builder-fa'], $ver);
    wp_enqueue_script('pts-builder-preview', $mod . 'js/builder-preview.js', [], PTS_VERSION, true);
    wp_enqueue_script('pts-engine', $mod . 'js/builder/pts-engine.js', [], $ver, true);
    wp_enqueue_script('pts-history', $mod . 'js/builder/pts-history.js', [], $ver, true);
    // PtsTpl: the canvas renders the table css itself at once (the language of tplPts), the server confirms it
    wp_enqueue_script('pts-tpl', $mod . 'js/builder/pts-tpl.js', [], $ver, true);
    wp_enqueue_script('pts-canvas', $mod . 'js/builder/pts-canvas.js', ['pts-engine', 'pts-history', 'pts-builder-preview', 'pts-tpl'], $ver, true);
    // The media library for images (as the old editor), for users who may upload
    if (current_user_can('upload_files')) {
      wp_enqueue_media();
    }
    wp_enqueue_script('pts-icons', $mod . 'js/builder/pts-icons.js', [], $ver, true);
    wp_enqueue_script('pts-inspector', $mod . 'js/builder/pts-inspector.js', ['pts-canvas', 'pts-icons'], $ver, true);
    wp_enqueue_script('pts-tree', $mod . 'js/builder/pts-tree.js', ['pts-canvas'], $ver, true);
    wp_enqueue_script('pts-palette', $mod . 'js/builder/pts-palette.js', ['pts-canvas'], $ver, true);
    wp_enqueue_style('pts-library', $mod . 'css/pts-library.css', ['pts-builder'], $ver);
    wp_enqueue_script(ptsBuilders::PREVIEW_SCRIPT, $mod . 'js/builder-preview.js', [], PTS_VERSION . ptsBuilders::ASSETS_VERSION, true);
    wp_enqueue_script('pts-library', $mod . 'js/builder/pts-library.js', [ptsBuilders::PREVIEW_SCRIPT], $ver, true);
    wp_enqueue_script('pts-design', $mod . 'js/builder/pts-design.js', ['pts-canvas', 'pts-library'], $ver, true);
    wp_enqueue_script('pts-bars', $mod . 'js/builder/pts-bars.js', ['pts-canvas'], $ver, true);
    wp_enqueue_script('pts-media', $mod . 'js/builder/pts-media.js', ['pts-canvas', 'pts-inspector'], $ver, true);
    wp_enqueue_script('pts-builder-app', $mod . 'js/builder/pts-app.js', ['pts-canvas', 'pts-inspector', 'pts-tree', 'pts-palette', 'pts-design', 'pts-bars', 'pts-media'], $ver, true);
    wp_add_inline_script('pts-builder-app', 'window.ptsBuilderData = ' . wp_json_encode($data) . ';', 'before');
    // without PRO: the PRO windows of the plugin pages for the PRO fields of the builder (data-pts-upsell)
    $upsell = framePts::_()->getModule('upsell');
    if ($upsell && method_exists($upsell, 'enqueueForBuilder')) {
      $upsell->enqueueForBuilder();
    }
    dispatcherPts::doAction('builderEnqueue', $table);
    $title = sprintf(
      /* translators: %s: the name of the table */
      __('%s — Pricing Tables by Supsystic', 'pricing-table-by-supsystic'),
      $table['label'],
    );
    nocache_headers();
    header('Content-Type: text/html; charset=' . get_option('blog_charset'));
    $this->module->getView()->assign('builderTitle', $title);
    $this->module->getView()->assign('builderTable', $table);
    $this->module->getView()->assign('builderIsPro', $isPro);
    $this->module->getView()->display('builderPage');
  }
}
