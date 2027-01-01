<?php
class tablesPts extends modulePts
{
  private $_assetsUrl = '';
  private $_oldAssetsUrl = 'https://supsystic.com/_assets/tables/';
  public function init()
  {
    dispatcherPts::addFilter('mainAdminTabs', [$this, 'addAdminTab']);
    add_filter('wp_footer', [$this, 'assignRenderedTables']);
    add_shortcode(PTS_SHORTCODE, [$this, 'showPriceTable']);
    // Payment button (stage 6 item 15): the coupon of a WooCommerce "add to cart" link of a table
    if (isset($_GET['pts_coupon'], $_GET['add-to-cart'])) {
      add_action('wp_loaded', [$this, 'payCouponHook'], 1);
    }
    // The live picture of a table in "Show All Tables" (1.16.0): ?pts_thumb=ID&pts_tn=nonce prints that table alone
    // phpcs:ignore WordPress.Security.NonceVerification.Recommended -- the nonce is checked in renderThumbPage()
    if (isset($_GET['pts_thumb'])) {
      add_action('template_redirect', [$this, 'renderThumbPage'], 0);
    }
    add_action('admin_bar_menu', [$this, 'addAdminBarNewItem'], 300);
    add_action('wp_ajax_wpseo_filter_shortcodes', [$this, 'do_filter']);
    // "Pricing Tables" in the page builders: Gutenberg block and Elementor widget (modules/tables/builders.php)
    require_once dirname(__FILE__) . DIRECTORY_SEPARATOR . 'builders.php';
    $builders = new ptsBuilders($this);
    $builders->init();
    // The new table builder (full screen page), modules/tables/builder-editor.php
    require_once dirname(__FILE__) . DIRECTORY_SEPARATOR . 'builder-editor.php';
    $builderEditor = new ptsBuilderEditor($this);
    $builderEditor->init();
    // Classic editor (wp_editor / TinyMCE: Gutenberg Classic block, Elementor Text Editor) toolbar button "Insert a
    // Pricing Tables", one of the shared Supsystic group (plugins/.claude/fix/shared/classic-editor-buttons.md).
    // Admin only, for users who can edit posts; the TinyMCE filters run only where an editor is built.
    if (is_admin() && current_user_can('edit_posts')) {
      // Priority 20: the Elementor editor removes every priority-10 mce_external_plugins / mce_buttons filter
      add_filter('mce_external_plugins', [$this, 'addEditorButtonScript'], 20);
      add_filter('mce_buttons', [$this, 'addEditorButton'], 20);
      add_filter('tiny_mce_before_init', [$this, 'addEditorButtonData']);
    }
  }
  public function addEditorButtonScript($plugins)
  {
    if (!is_array($plugins)) {
      return $plugins;
    }
    $plugins['supsysticClassicPricing'] = add_query_arg('ver', PTS_VERSION . '-mce-1', $this->getModPath() . 'js/editor-button.js');
    return $plugins;
  }
  /**
   * With the other Supsystic buttons, before the toolbar toggle (wp_adv), after a separator when it is the first one.
   */
  public function addEditorButton($buttons)
  {
    if (!is_array($buttons) || in_array('supsysticClassicPricing', $buttons, true)) {
      return $buttons;
    }
    $mine = ['supsysticClassicPricing'];
    $hasGroup = false;
    foreach ($buttons as $button) {
      if (is_string($button) && strpos($button, 'supsystic') === 0) {
        $hasGroup = true;
        break;
      }
    }
    if (!$hasGroup) {
      array_unshift($mine, '|');
    }
    $position = array_search('wp_adv', $buttons, true);
    if ($position === false) {
      return array_merge($buttons, $mine);
    }
    array_splice($buttons, $position, 0, $mine);
    return $buttons;
  }
  /**
   * The user's Classic pricing tables (newest first; templates have original_id 0), the shortcode, the Create link and
   * the texts of the button and its dialog, in the TinyMCE settings.
   */
  public function addEditorButtonData($init)
  {
    static $json = null;
    if (!is_array($init)) {
      return $init;
    }
    if ($json === null) {
      global $wpdb;
      $items = [];
      $rows = $wpdb->get_results("SELECT id, label FROM {$wpdb->prefix}pts_tables WHERE original_id != 0 ORDER BY id DESC", ARRAY_A);
      foreach ((array) $rows as $row) {
        $title = trim(wp_strip_all_tags(html_entity_decode((string) $row['label'], ENT_QUOTES, 'UTF-8')));
        $items[] = ['id' => (int) $row['id'], 'title' => $title !== '' ? $title : sprintf(__('Table #%d', 'pricing-table-by-supsystic'), (int) $row['id'])];
      }
      $canManage = current_user_can(framePts::_()->getModule('adminmenu')->getMainCap());
      $json = (string) wp_json_encode([
        'items' => $items,
        'shortcode' => PTS_SHORTCODE,
        'createUrl' => $canManage ? framePts::_()->getModule('options')->getTabUrl($this->getCode() . '_add_new') : '',
        'i18n' => [
          'title' => __('Insert a table from Pricing Tables', 'pricing-table-by-supsystic'),
          'label' => __('Pricing table', 'pricing-table-by-supsystic'),
          'search' => __('Search tables', 'pricing-table-by-supsystic'),
          'empty' => __('No pricing tables yet.', 'pricing-table-by-supsystic'),
          'create' => __('Create a table in Pricing Tables', 'pricing-table-by-supsystic'),
          'insert' => __('Insert', 'pricing-table-by-supsystic'),
          'cancel' => __('Cancel', 'pricing-table-by-supsystic'),
          'close' => __('Close', 'pricing-table-by-supsystic'),
        ],
      ], JSON_HEX_TAG | JSON_HEX_AMP | JSON_HEX_APOS | JSON_HEX_QUOT);
    }
    if ($json !== '') {
      $init['supsystic_classic_pricing'] = $json;
    }
    return $init;
  }
  public function addAdminTab($tabs)
  {
    $tabs[$this->getCode() . '_add_new'] = [
      // the short names of the rail of Photo Gallery
      'label' => __('Add new', 'pricing-table-by-supsystic'),
      'callback' => [$this, 'getAddNewTabContent'],
      'fa_icon' => 'fa-plus-circle',
      'sort_order' => 10,
      'add_bread' => $this->getCode(),
    ];
    $tabs[$this->getCode() . '_edit'] = [
      'label' => __('Edit', 'pricing-table-by-supsystic'),
      'callback' => [$this, 'getEditTabContent'],
      'sort_order' => 20,
      'child_of' => $this->getCode(),
      'hidden' => 1,
      'add_bread' => $this->getCode(),
    ];
    $tabs[$this->getCode()] = [
      'label' => __('Tables', 'pricing-table-by-supsystic'),
      'callback' => [$this, 'getTabContent'],
      'fa_icon' => 'fa-list',
      'sort_order' => 20,
    ];
    $tabs[$this->getCode() . '_import_export'] = [
      'label' => __('Import / Export', 'pricing-table-by-supsystic'),
      'callback' => [$this, 'getImportExportTab'],
      'fa_icon' => 'fa-upload',
      // before Settings, as the sections of Photo Gallery come before its Advanced Settings
      'sort_order' => 25,
    ];
    return $tabs;
  }
  public function getImportExportTab()
  {
    return $this->getView()->getImportExportTab();
  }
  public function getTabContent()
  {
    return $this->getView()->getTabContent();
  }
  public function getAddNewTabContent()
  {
    return $this->getView()->getAddNewTabContent();
  }
  public function getEditTabContent()
  {
    $id = (int) reqPts::getVar('id', 'get');
    return $this->getView()->getEditTabContent($id);
  }
  public function getEditLink($id)
  {
    $link = framePts::_()
      ->getModule('options')
      ->getTabUrl($this->getCode() . '_edit');
    $link .= '&id=' . $id;
    return $link;
  }
  public function getAssetsUrl()
  {
    if (empty($this->_assetsUrl)) {
      $this->_assetsUrl = PTS_ASSETS_PATH . '_assets/tables/';
    }
    return $this->_assetsUrl;
  }
  public function getOldAssetsUrl()
  {
    return $this->_oldAssetsUrl;
  }
  /**
   * A table's WooCommerce button link is WooCommerce's own ?add-to-cart=<id>; with &pts_coupon=<code> the coupon is
   * applied to the cart right after that product is added. WooCommerce checks the coupon and shows its own notices.
   */
  public function payCouponHook()
  {
    if (!function_exists('WC') || !function_exists('wc_format_coupon_code')) {
      return;
    }
    $raw = isset($_GET['pts_coupon']) && is_string($_GET['pts_coupon']) ? wp_unslash($_GET['pts_coupon']) : '';
    $code = wc_format_coupon_code(substr(sanitize_text_field($raw), 0, 50));
    if ($code === '') {
      return;
    }
    add_action(
      'woocommerce_add_to_cart',
      function () use ($code) {
        static $done = false;
        if ($done || !WC()->cart) {
          return;
        }
        $done = true;
        if (!WC()->cart->has_discount($code)) {
          WC()->cart->apply_coupon($code);
        }
      },
      20,
    );
  }
  public function assignRenderedTables()
  {
    $tables = $this->getView()->getRenderedTables();
    if (!empty($tables)) {
      framePts::_()->addJSVar('frontend.pts.base', 'ptsTables', $tables);
      // what screen readers say for the check / cross icons and the switch (frontend.pts.base.js _initA11y)
      framePts::_()->addJSVar('frontend.pts.base', 'ptsA11y', [
        'yes' => __('Included', 'pricing-table-by-supsystic'),
        'no' => __('Not included', 'pricing-table-by-supsystic'),
        'switchName' => __('Billing period', 'pricing-table-by-supsystic'),
        /* translators: 1: rating, 2: number of stars */
        'rated' => __('Rated %1$s out of %2$s', 'pricing-table-by-supsystic'),
      ]);
      // woo: WooCommerce buttons of the tables use their fallback link or are hidden without it; pro: without PRO the
      // free front end switches a switch of two options with buttons itself (frontend.pts.base.js _initFreeSwitch)
      framePts::_()->addJSVar('frontend.pts.base', 'ptsEnv', [
        'woo' => class_exists('WooCommerce'),
        'pro' => (bool) framePts::_()->getModule('supsystic_promo')->isPro(),
      ]);
      // a table with a switch: the switch puts its options into the page through the lists of the save
      foreach ($tables as $t) {
        if (is_array($t) && isset($t['html']) && is_string($t['html']) && strpos($t['html'], 'data-toggle-') !== false) {
          framePts::_()->addJSVar('frontend.pts.base', 'ptsHtmlRules', reqPts::frontHtmlRules());
          break;
        }
      }
    }
  }
  public function showPriceTable($params)
  {
    return do_shortcode($this->getView()->showTable($params));
  }
  /** The address of the live picture of a table (the list of tables shows it scaled down in an iframe) */
  public static function thumbUrl()
  {
    return add_query_arg(['pts_thumb' => '__ID__', 'pts_tn' => wp_create_nonce('pts_thumb')], home_url('/'));
  }
  /**
   * The live picture of a table: a site page (not the admin) that prints the table alone, as on the site, for a user
   * who may manage the tables and with the nonce of the list; anybody else gets the site as usual. Nothing is saved.
   */
  public function renderThumbPage()
  {
    // phpcs:disable WordPress.Security.NonceVerification.Recommended -- checked right below
    if (is_admin() || empty($_GET['pts_thumb'])) {
      return;
    }
    $id = absint(wp_unslash($_GET['pts_thumb']));
    $nonce = isset($_GET['pts_tn']) ? sanitize_text_field(wp_unslash($_GET['pts_tn'])) : '';
    // phpcs:enable
    $menu = framePts::_()->getModule('adminmenu');
    $cap = $menu ? $menu->getMainCap() : 'manage_options';
    if (!$id || !is_user_logged_in() || !current_user_can($cap) || !wp_verify_nonce($nonce, 'pts_thumb')) {
      return;
    }
    show_admin_bar(false);
    nocache_headers();
    if (!headers_sent()) {
      header('X-Robots-Tag: noindex, nofollow', true);
      header('X-Frame-Options: SAMEORIGIN', true);
    }
    // the whole table even when it opens from its header on the site (render = 1)
    $html = $this->showPriceTable(['id' => $id, 'render' => 1]);
    ?><!DOCTYPE html>
<html <?php language_attributes(); ?>>
<head>
<meta charset="<?php echo esc_attr(get_bloginfo('charset')); ?>">
<meta name="robots" content="noindex, nofollow">
<?php wp_head(); ?>
<style>html,body{margin:0!important;padding:0!important;background:#fff!important;min-height:0!important}body>*:not(.ptsThumbBox):not(script):not(style):not(link){display:none!important}.ptsThumbBox{box-sizing:border-box;width:100%;padding:24px}</style>
</head>
<body class="ptsThumbPage">
<div class="ptsThumbBox"><?php echo $html; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- the table's own markup, as the shortcode prints it on the site ?></div>
<?php wp_footer(); ?>
</body>
</html>
<?php
    exit;
  }
  public function addAdminBarNewItem($wp_admin_bar)
  {
    $mainCap = framePts::_()->getModule('adminmenu')->getMainCap();
    if (!current_user_can($mainCap) || !$wp_admin_bar || !is_object($wp_admin_bar)) {
      return;
    }
    $wp_admin_bar->add_menu([
      'parent' => 'new-content',
      'id' => PTS_CODE . '-admin-bar-new-item',
      // The Supsystic icon like every Supsystic plugin; "Classic" sets it apart from Data Tables' own pricing tables
      'title' => '<img src="' . esc_url(PTS_IMG_PATH . 'supsystic-adminbar.png') . '" alt="" width="16" height="16" style="width:16px;height:16px;vertical-align:middle;margin:-3px 6px 0 0;display:inline-block;">' . esc_html__('Pricing Tables', 'pricing-table-by-supsystic'),
      'href' => framePts::_()
        ->getModule('options')
        ->getTabUrl($this->getCode() . '_add_new'),
    ]);
  }
  public function do_filter()
  {
    check_ajax_referer('wpseo-filter-shortcodes', 'nonce');
    $shortcodes = filter_input(INPUT_POST, 'data', FILTER_DEFAULT, FILTER_REQUIRE_ARRAY);
    $parsed_shortcodes = [];
    foreach ($shortcodes as $shortcode) {
      if (!strpos($shortcode, PTS_SHORTCODE) !== false) {
        $parsed_shortcodes[] = [
          'shortcode' => $shortcode,
          'output' => do_shortcode($shortcode),
        ];
      }
    }
    wp_die(wp_json_encode($parsed_shortcodes));
  }
}
