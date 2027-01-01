<?php
class templatesPts extends modulePts
{
  protected $_styles = [];
  public function __construct($d)
  {
    parent::__construct($d);
  }
  public function init()
  {
    if (is_admin()) {
      if ($isAdminPlugOptsPage = framePts::_()->isAdminPlugOptsPage()) {
        $this->loadCoreJs();
        $this->loadAdminCoreJs();
        $this->loadCoreCss();
        $this->loadChosenSelects();
        // acPromoStyle.css also carries shared admin layout styles (breadcrumbs, footer,
        // panel, overview-section*, plugin-title, half-page*) despite its name - keep the
        // stylesheet even though the AC subscribe-popup script it used to pair with is gone.
        framePts::_()->addStyle('ptsAcPromoStyle', PTS_CSS_PATH . 'acPromoStyle.css');
        framePts::_()->addScript('adminOptionsPts', PTS_JS_PATH . 'admin.options.js', [], false, true);
        add_action('admin_enqueue_scripts', [$this, 'loadMediaScripts']);
      }
      framePts::_()->addStyle('supsystic-for-all-admin-' . PTS_CODE, PTS_CSS_PATH . 'supsystic-for-all-admin.css');
    }
    parent::init();
  }
  public function loadMediaScripts()
  {
    if (function_exists('wp_enqueue_media')) {
      wp_enqueue_media();
    }
  }
  public function loadTooltipster()
  {
    framePts::_()->addScript('tooltipster', framePts::_()->getModule('templates')->getModPath() . 'lib/tooltipster/jquery.tooltipster.min.js');
    framePts::_()->addStyle('tooltipster', framePts::_()->getModule('templates')->getModPath() . 'lib/tooltipster/tooltipster.css');
  }
  public function loadSlimscroll()
  {
    framePts::_()->addScript('jquery.slimscroll', framePts::_()->getModule('templates')->getModPath() . 'js/jquery.slimscroll.js');
  }
  public function loadCodemirror()
  {
    framePts::_()->addStyle('ptsCodemirror', framePts::_()->getModule('templates')->getModPath() . 'lib/codemirror/codemirror.css');
    framePts::_()->addStyle('codemirror-addon-hint', framePts::_()->getModule('templates')->getModPath() . 'lib/codemirror/addon/hint/show-hint.css');
    framePts::_()->addScript('ptsCodemirror', framePts::_()->getModule('templates')->getModPath() . 'lib/codemirror/codemirror.js');
    framePts::_()->addScript('codemirror-addon-show-hint', framePts::_()->getModule('templates')->getModPath() . 'lib/codemirror/addon/hint/show-hint.js');
    framePts::_()->addScript('codemirror-addon-xml-hint', framePts::_()->getModule('templates')->getModPath() . 'lib/codemirror/addon/hint/xml-hint.js');
    framePts::_()->addScript('codemirror-addon-html-hint', framePts::_()->getModule('templates')->getModPath() . 'lib/codemirror/addon/hint/html-hint.js');
    framePts::_()->addScript('codemirror-mode-xml', framePts::_()->getModule('templates')->getModPath() . 'lib/codemirror/mode/xml/xml.js');
    framePts::_()->addScript('codemirror-mode-javascript', framePts::_()->getModule('templates')->getModPath() . 'lib/codemirror/mode/javascript/javascript.js');
    framePts::_()->addScript('codemirror-mode-css', framePts::_()->getModule('templates')->getModPath() . 'lib/codemirror/mode/css/css.js');
    framePts::_()->addScript('codemirror-mode-htmlmixed', framePts::_()->getModule('templates')->getModPath() . 'lib/codemirror/mode/htmlmixed/htmlmixed.js');
  }
  public function loadJqGrid()
  {
    static $loaded = false;
    if (!$loaded) {
      $this->loadJqueryUi();
      framePts::_()->addScript('jq-grid', framePts::_()->getModule('templates')->getModPath() . 'lib/jqgrid/jquery.jqGrid.min.js');
      framePts::_()->addStyle('jq-grid', framePts::_()->getModule('templates')->getModPath() . 'lib/jqgrid/ui.jqgrid.css');
      $langToLoad = utilsPts::getLangCode2Letter();
      $availableLocales = ['ar', 'bg', 'bg1251', 'cat', 'cn', 'cs', 'da', 'de', 'dk', 'el', 'en', 'es', 'fa', 'fi', 'fr', 'gl', 'he', 'hr', 'hr1250', 'hu', 'id', 'is', 'it', 'ja', 'kr', 'lt', 'mne', 'nl', 'no', 'pl', 'pt', 'pt', 'ro', 'ru', 'sk', 'sr', 'sr', 'sv', 'th', 'tr', 'tw', 'ua', 'vi'];
      if (!in_array($langToLoad, $availableLocales)) {
        $langToLoad = 'en';
      }
      framePts::_()->addScript('jq-grid-lang', framePts::_()->getModule('templates')->getModPath() . 'lib/jqgrid/i18n/grid.locale-' . $langToLoad . '.js');
      $loaded = true;
    }
  }
  /** Font Awesome Free 6.5.2 with the 4.7 names of older tables (css/font-awesome.min.css, fonts in css/webfonts/) */
  const FONT_AWESOME_VERSION = '6.5.2-pts1';
  public function loadFontAwesome()
  {
    framePts::_()->addStyle('font-awesomePts', framePts::_()->getModule('templates')->getModPath() . 'css/font-awesome.min.css', [], PTS_VERSION . '-fa' . self::FONT_AWESOME_VERSION);
  }
  public function loadChosenSelects()
  {
    framePts::_()->addStyle('jquery.chosen', framePts::_()->getModule('templates')->getModPath() . 'lib/chosen/chosen.min.css');
    framePts::_()->addScript('jquery.chosen', framePts::_()->getModule('templates')->getModPath() . 'lib/chosen/chosen.jquery.min.js');
  }
  public function loadJqplot()
  {
    static $loaded = false;
    if (!$loaded) {
      $jqplotDir = framePts::_()->getModule('templates')->getModPath() . 'lib/jqplot/';
      framePts::_()->addStyle('jquery.jqplot', $jqplotDir . 'jquery.jqplot.min.css');
      framePts::_()->addScript('jplot', $jqplotDir . 'jquery.jqplot.min.js');
      framePts::_()->addScript('jqplot.canvasAxisLabelRenderer', $jqplotDir . 'jqplot.canvasAxisLabelRenderer.min.js');
      framePts::_()->addScript('jqplot.canvasTextRenderer', $jqplotDir . 'jqplot.canvasTextRenderer.min.js');
      framePts::_()->addScript('jqplot.dateAxisRenderer', $jqplotDir . 'jqplot.dateAxisRenderer.min.js');
      framePts::_()->addScript('jqplot.canvasAxisTickRenderer', $jqplotDir . 'jqplot.canvasAxisTickRenderer.min.js');
      framePts::_()->addScript('jqplot.highlighter', $jqplotDir . 'jqplot.highlighter.min.js');
      framePts::_()->addScript('jqplot.cursor', $jqplotDir . 'jqplot.cursor.min.js');
      framePts::_()->addScript('jqplot.barRenderer', $jqplotDir . 'jqplot.barRenderer.min.js');
      framePts::_()->addScript('jqplot.categoryAxisRenderer', $jqplotDir . 'jqplot.categoryAxisRenderer.min.js');
      framePts::_()->addScript('jqplot.pointLabels', $jqplotDir . 'jqplot.pointLabels.min.js');
      framePts::_()->addScript('jqplot.pieRenderer', $jqplotDir . 'jqplot.pieRenderer.min.js');
      $loaded = true;
    }
  }
  public function loadMagicAnims()
  {
    static $loaded = false;
    if (!$loaded) {
      framePts::_()->addStyle('jquery.jqplot', framePts::_()->getModule('templates')->getModPath() . 'css/magic.min.css');
      $loaded = true;
    }
  }
  public function loadAdminCoreJs()
  {
    framePts::_()->addScript('jquery-ui-dialog');
    framePts::_()->addScript('jquery-ui-slider');
    framePts::_()->addScript('wp-color-picker');
    $this->loadTooltipster();
  }
  public function loadCoreJs()
  {
    framePts::_()->addScript('jquery');
    framePts::_()->addScript('commonPts', PTS_JS_PATH . 'common.js');
    framePts::_()->addScript('corePts', PTS_JS_PATH . 'core.js');
    $ajaxurl = admin_url('admin-ajax.php');
    $jsData = [
      'siteUrl' => PTS_SITE_URL,
      'imgPath' => PTS_IMG_PATH,
      'cssPath' => PTS_CSS_PATH,
      'loader' => PTS_LOADER_IMG,
      'close' => PTS_IMG_PATH . 'cross.gif',
      'ajaxurl' => $ajaxurl,
      'options' => framePts::_()->getModule('options')->getAllowedPublicOptions(),
      'PTS_CODE' => PTS_CODE,
    ];
    if (is_admin()) {
      $jsData['isPro'] = framePts::_()->getModule('supsystic_promo')->isPro();
      // The texts of the admin scripts, read by toeLangPts('English text') (js/core.js)
      $jsData['siteLang'] = [
        'ID' => __('ID', 'pricing-table-by-supsystic'),
        'Label' => __('Label', 'pricing-table-by-supsystic'),
        'Date Created' => __('Date Created', 'pricing-table-by-supsystic'),
        'Shortcode' => __('Shortcode', 'pricing-table-by-supsystic'),
        'Actions' => __('Actions', 'pricing-table-by-supsystic'),
        'Preview' => __('Preview', 'pricing-table-by-supsystic'),
        'Current Table' => __('Current Table', 'pricing-table-by-supsystic'),
        'You have no Tables for now.' => __('You have no Tables for now.', 'pricing-table-by-supsystic'),
        'Edit' => __('Edit', 'pricing-table-by-supsystic'),
        'Copy shortcode' => __('Copy shortcode', 'pricing-table-by-supsystic'),
        'Shortcode / PHP' => __('Shortcode / PHP', 'pricing-table-by-supsystic'),
        'Copy PHP code' => __('Copy PHP code', 'pricing-table-by-supsystic'),
        'Delete' => __('Delete', 'pricing-table-by-supsystic'),
        /* translators: %s: the name of the table */
        'Delete the table "%s"? This cannot be undone.' => __('Delete the table "%s"? This cannot be undone.', 'pricing-table-by-supsystic'),
        /* translators: %d: how many tables (always more than one) */
        'Delete %d tables? This cannot be undone.' => __('Delete %d tables? This cannot be undone.', 'pricing-table-by-supsystic'),
        'This is same template that was used for Table before' => __('This is same template that was used for Table before', 'pricing-table-by-supsystic'),
        'Some changes were not-saved. Are you sure you want to leave?' => __('Some changes were not-saved. Are you sure you want to leave?', 'pricing-table-by-supsystic'),
        'Really small warning :)' => __('Error', 'pricing-table-by-supsystic'),
      ];
    }
    $jsData = dispatcherPts::applyFilters('jsInitVariables', $jsData);
    framePts::_()->addJSVar('corePts', 'PTS_DATA', $jsData);
  }
  public function loadCoreCss()
  {
    $this->_styles = dispatcherPts::applyFilters('coreCssList', [
      'stylePts' => [
        'path' => PTS_CSS_PATH . 'style.css',
        'for' => 'admin',
      ],
      'supsystic-uiPts' => [
        'path' => PTS_CSS_PATH . 'supsystic-ui.css',
        'for' => 'admin',
      ],
      'dashicons' => [
        'for' => 'admin',
      ],
      'wp-color-picker' => [
        'for' => 'admin',
      ],
    ]);
    foreach ($this->_styles as $s => $sInfo) {
      if (!empty($sInfo['path'])) {
        framePts::_()->addStyle($s, $sInfo['path']);
      } else {
        framePts::_()->addStyle($s);
      }
    }
    $this->loadFontAwesome();
  }
  public function loadJqueryUi()
  {
    static $loaded = false;
    if (!$loaded) {
      framePts::_()->addStyle('jquery-ui', PTS_CSS_PATH . 'jquery-ui.min.css');
      framePts::_()->addStyle('jquery-ui.structure', PTS_CSS_PATH . 'jquery-ui.structure.min.css');
      framePts::_()->addStyle('jquery-ui.theme', PTS_CSS_PATH . 'jquery-ui.theme.min.css');
      framePts::_()->addStyle('jquery-slider', PTS_CSS_PATH . 'jquery-slider.css');
      $loaded = true;
    }
  }
  public function loadDatePicker()
  {
    framePts::_()->addScript('jquery-ui-datepicker');
  }
  public function loadSupTablesUi()
  {
    static $loaded = false;
    if (!$loaded) {
      framePts::_()->addStyle('supTablesUi', framePts::_()->getModule('templates')->getModPath() . 'css/suptablesui.min.css');
      $loaded = true;
    }
  }
  /** @deprecated 1.15.0 TinyMCE went with the old editor */
  public function loadTinyMce()
  {
  }
  public function loadCustomColorpicker()
  {
    static $loaded = false;
    if (!$loaded) {
      framePts::_()->addScript('pts.colorpicker.script', PTS_JS_PATH . 'color_picker/jquery.colorpicker.js');
      framePts::_()->addStyle('pts.colorpicker.style', PTS_JS_PATH . 'color_picker/jquery.colorpicker.css');
      framePts::_()->addScript('jquery.colorpicker.tinycolor', PTS_JS_PATH . 'jquery.colorpicker/tinycolor.js');
      $loaded = true;
    }
  }
  public function loadGoogleFont($font)
  {
    static $loaded = [];
    if (!isset($loaded[$font])) {
      framePts::_()->addStyle('google.font.' . str_replace([' '], '-', $font), 'https://fonts.googleapis.com/css?family=' . urlencode($font));
      $loaded[$font] = 1;
    }
  }
}
