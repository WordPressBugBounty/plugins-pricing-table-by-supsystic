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
    add_action('admin_bar_menu', [$this, 'addAdminBarNewItem'], 300);
    add_action('wp_ajax_wpseo_filter_shortcodes', [$this, 'do_filter']);
    // "Classic Pricing Table" in the page builders: Gutenberg block and Elementor widget (modules/tables/builders.php)
    require_once dirname(__FILE__) . DIRECTORY_SEPARATOR . 'builders.php';
    $builders = new ptsBuilders($this);
    $builders->init();
    // Classic editor (wp_editor / TinyMCE: Gutenberg Classic block, Elementor Text Editor) toolbar button "Insert a
    // Classic Pricing Table", one of the shared Supsystic group (plugins/.claude/fix/shared/classic-editor-buttons.md).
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
        $items[] = ['id' => (int) $row['id'], 'title' => $title !== '' ? $title : sprintf(__('Table #%d', PTS_LANG_CODE), (int) $row['id'])];
      }
      $canManage = current_user_can(framePts::_()->getModule('adminmenu')->getMainCap());
      $json = (string) wp_json_encode([
        'items' => $items,
        'shortcode' => PTS_SHORTCODE,
        'createUrl' => $canManage ? framePts::_()->getModule('options')->getTabUrl($this->getCode() . '_add_new') : '',
        'i18n' => [
          'title' => __('Insert a Classic Pricing Table', PTS_LANG_CODE),
          'label' => __('Pricing table', PTS_LANG_CODE),
          'search' => __('Search tables', PTS_LANG_CODE),
          'empty' => __('No pricing tables yet.', PTS_LANG_CODE),
          'create' => __('Create a table in Classic Pricing Table', PTS_LANG_CODE),
          'insert' => __('Insert', PTS_LANG_CODE),
          'cancel' => __('Cancel', PTS_LANG_CODE),
          'close' => __('Close', PTS_LANG_CODE),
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
      'label' => __('Add New Table', PTS_LANG_CODE),
      'callback' => [$this, 'getAddNewTabContent'],
      'fa_icon' => 'fa-plus-circle',
      'sort_order' => 10,
      'add_bread' => $this->getCode(),
    ];
    $tabs[$this->getCode() . '_edit'] = [
      'label' => __('Edit', PTS_LANG_CODE),
      'callback' => [$this, 'getEditTabContent'],
      'sort_order' => 20,
      'child_of' => $this->getCode(),
      'hidden' => 1,
      'add_bread' => $this->getCode(),
    ];
    $tabs[$this->getCode()] = [
      'label' => __('Show All Tables', PTS_LANG_CODE),
      'callback' => [$this, 'getTabContent'],
      'fa_icon' => 'fa-list',
      'sort_order' => 20,
    ];
    $tabs[$this->getCode() . '_import_export'] = [
      'label' => __('Tables Import / Export', PTS_LANG_CODE),
      'callback' => [$this, 'getImportExportTab'],
      'fa_icon' => 'fa-upload',
      'sort_order' => 30,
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
  public function assignRenderedTables()
  {
    $tables = $this->getView()->getRenderedTables();
    if (!empty($tables)) {
      framePts::_()->addJSVar('frontend.pts.base', 'ptsTables', $tables);
    }
  }
  public function showPriceTable($params)
  {
    return do_shortcode($this->getView()->showTable($params));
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
      // The Supsystic icon like every Supsystic plugin; "Classic" sets it apart from Data Tables' own Pricing Table
      'title' => '<img src="' . esc_url(PTS_IMG_PATH . 'supsystic-adminbar.png') . '" alt="" width="16" height="16" style="width:16px;height:16px;vertical-align:middle;margin:-3px 6px 0 0;display:inline-block;">' . esc_html__('Classic Pricing Table', PTS_LANG_CODE),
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
