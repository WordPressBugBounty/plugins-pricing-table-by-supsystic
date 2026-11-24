<?php
/**
 * Classic Pricing Table in the page builders (2026-11-21): the Gutenberg block and the Elementor widget, both
 * "Classic Pricing Table" in the shared "Supsystic" category with the Supsystic icon
 * (plugins/.claude/fix/shared/gutenberg-supsystic-category.md, builder-blocks-branding.md).
 *
 * - The published page always gets the table from the plugin's own shortcode, so it looks and works exactly like the
 *   shortcode, the WP widget and the classic editor button.
 * - The builders show the table as on the page. The plugin's front-end files are loaded only where a table is shown:
 *   into the Gutenberg canvas when a block has a table, into the Elementor preview when the first widget appears
 *   (both through the preview REST route), never on other admin screens.
 * - The WP widget is hidden from the block widget editor's "Legacy Widget", where the block does the same job.
 */
class ptsBuilders
{
  const BLOCK_NAME = 'pricing-table-by-supsystic/pricing-table';
  const BLOCK_SCRIPT = 'pts-classic-pricing-block';
  const PREVIEW_SCRIPT = 'pts-builder-preview';
  const ELEMENTOR_SCRIPT = 'pts-elementor-preview';
  const ELEMENTOR_WIDGET = 'supsystic_classic_pricing_table';
  const WP_WIDGET = 'pts_pricing_table';
  const REST_NAMESPACE = 'pricing-table-by-supsystic/v1';
  const ASSETS_VERSION = '-builders-3';

  /** @var tablesPts */
  private $module;
  private $elementorWidgetRegistered = false;

  public function __construct($module)
  {
    $this->module = $module;
  }

  public function init()
  {
    // Gutenberg
    add_action('init', [$this, 'registerBlock'], 20);
    if (function_exists('get_default_block_categories')) { // WP 5.8+
      add_filter('block_categories_all', [$this, 'addSupsysticBlockCategory'], 5);
    } else {
      add_filter('block_categories', [$this, 'addSupsysticBlockCategory'], 5);
    }
    add_action('enqueue_block_editor_assets', [$this, 'addBlockEditorData']);
    add_action('rest_api_init', [$this, 'registerRestRoutes']);
    add_filter('widget_types_to_hide_from_legacy_widget_block', [$this, 'hideWidgetFromLegacyWidgetBlock']);
    // Elementor
    add_action('elementor/elements/categories_registered', [$this, 'addSupsysticElementorCategory'], 5);
    if (defined('ELEMENTOR_VERSION') && version_compare(ELEMENTOR_VERSION, '3.5.0', '<')) {
      add_action('elementor/widgets/widgets_registered', [$this, 'registerElementorWidget']);
    } else {
      add_action('elementor/widgets/register', [$this, 'registerElementorWidget']);
    }
    add_action('elementor/editor/after_enqueue_styles', [$this, 'addElementorEditorStyle']);
    add_action('elementor/editor/after_enqueue_scripts', [$this, 'addElementorEditorScript']);
    add_action('elementor/preview/enqueue_scripts', [$this, 'enqueueElementorPreviewScript']);
  }

  /**
   * The user's tables (templates have original_id 0), newest first.
   *
   * @return array id => "Label (ID: n)"
   */
  public static function getTableOptions()
  {
    global $wpdb;
    $rows = $wpdb->get_results("SELECT id, label FROM {$wpdb->prefix}pts_tables WHERE original_id != 0 ORDER BY id DESC", ARRAY_A);
    $options = [];
    foreach ((array) $rows as $row) {
      $label = trim(wp_strip_all_tags(html_entity_decode((string) $row['label'], ENT_QUOTES, 'UTF-8')));
      $options[(int) $row['id']] = sprintf('%s (ID: %d)', $label !== '' ? $label : sprintf(__('Table #%d', PTS_LANG_CODE), (int) $row['id']), (int) $row['id']);
    }
    return $options;
  }

  public static function canManage()
  {
    $adminMenu = framePts::_()->getModule('adminmenu');
    return $adminMenu ? current_user_can($adminMenu->getMainCap()) : current_user_can('manage_options');
  }

  public static function getCreateUrl()
  {
    return framePts::_()->getModule('options')->getTabUrl('tables_add_new');
  }

  /**
   * The edit screen of a table, without the id (appended by the builders' scripts).
   */
  public static function getEditUrlBase()
  {
    return framePts::_()->getModule('options')->getTabUrl('tables_edit') . '&id=';
  }

  public static function getIconUrl()
  {
    return PTS_IMG_PATH . 'supsystic-adminbar.png';
  }

  /**
   * The table as the shortcode shows it on the page.
   */
  public static function renderTable($tableId)
  {
    $tableId = (int) $tableId;
    return $tableId > 0 ? (string) do_shortcode('[' . PTS_SHORTCODE . ' id="' . $tableId . '"]') : '';
  }

  /**
   * What the page gives the plugin's front-end script for the table rendered last (window.ptsTables on the page),
   * without its source html/css: the builders' previews start the table from it. Null when the table rendered last
   * is not this one (not found).
   *
   * @return array|null
   */
  public static function getLastRenderedTableData($tableId)
  {
    $tables = framePts::_()->getModule('tables');
    $rendered = $tables ? $tables->getView()->getRenderedTables() : [];
    $table = $rendered ? end($rendered) : null;
    if (!is_array($table) || empty($table['view_id']) || !isset($table['id']) || (int) $table['id'] !== (int) $tableId) {
      return null;
    }
    unset($table['html'], $table['css']);
    return $table;
  }

  public function registerPreviewScript()
  {
    if (!wp_script_is(self::PREVIEW_SCRIPT, 'registered')) {
      wp_register_script(self::PREVIEW_SCRIPT, $this->module->getModPath() . 'js/builder-preview.js', [], PTS_VERSION . self::ASSETS_VERSION, true);
    }
  }

  // ---------------------------------------------------------------- Gutenberg

  public function registerBlock()
  {
    if (!function_exists('register_block_type')) {
      return;
    }
    $this->registerPreviewScript();
    wp_register_script(
      self::BLOCK_SCRIPT,
      $this->module->getModPath() . 'js/block.js',
      ['wp-blocks', 'wp-element', 'wp-components', 'wp-block-editor', 'wp-api-fetch', self::PREVIEW_SCRIPT],
      PTS_VERSION . self::ASSETS_VERSION,
      true
    );
    register_block_type(self::BLOCK_NAME, [
      'api_version' => 3,
      'title' => __('Classic Pricing Table', PTS_LANG_CODE),
      'description' => __('Insert one of your Classic pricing tables, shown here as on the page.', PTS_LANG_CODE),
      'category' => 'supsystic',
      'keywords' => [__('pricing table', PTS_LANG_CODE), __('pricing', PTS_LANG_CODE), __('classic', PTS_LANG_CODE), 'supsystic'],
      'attributes' => [
        'tableId' => ['type' => 'string', 'default' => ''],
      ],
      'supports' => ['html' => false],
      'editor_script' => self::BLOCK_SCRIPT,
      'render_callback' => [$this, 'renderBlock'],
    ]);
  }

  /**
   * Adds the "Supsystic" category first, once: any other Supsystic plugin may have added it already.
   */
  public function addSupsysticBlockCategory($categories)
  {
    if (!is_array($categories)) {
      return $categories;
    }
    foreach ($categories as $category) {
      if (isset($category['slug']) && $category['slug'] === 'supsystic') {
        return $categories;
      }
    }
    array_unshift($categories, ['slug' => 'supsystic', 'title' => 'Supsystic', 'icon' => null]);
    return $categories;
  }

  /**
   * Block editors only: the tables, the links and the texts of the block.
   */
  public function addBlockEditorData()
  {
    if (!wp_script_is(self::BLOCK_SCRIPT, 'registered')) {
      return;
    }
    $tables = [];
    foreach (self::getTableOptions() as $id => $label) {
      $tables[] = ['label' => $label, 'value' => (string) $id];
    }
    $canManage = self::canManage();
    wp_add_inline_script(self::BLOCK_SCRIPT, 'window.ptsClassicPricingBlockData = ' . wp_json_encode([
      'tables' => $tables,
      'previewPath' => '/' . self::REST_NAMESPACE . '/preview/',
      'icon' => self::getIconUrl(),
      'editUrl' => $canManage ? self::getEditUrlBase() : '',
      'createUrl' => $canManage ? self::getCreateUrl() : '',
      'i18n' => [
        'title' => __('Classic Pricing Table', PTS_LANG_CODE),
        'description' => __('Insert one of your Classic pricing tables, shown here as on the page.', PTS_LANG_CODE),
        'panel' => __('Pricing table', PTS_LANG_CODE),
        'select' => __('Select table', PTS_LANG_CODE),
        'choose' => __('— Select a table —', PTS_LANG_CODE),
        'none' => __('No pricing tables yet', PTS_LANG_CODE),
        'pick' => __('Pick a pricing table to show it here as on the page.', PTS_LANG_CODE),
        'empty' => __('No pricing tables yet. Create one in Classic Pricing Table, then pick it here.', PTS_LANG_CODE),
        /* translators: %s: the table picked in the block */
        'selected' => __('Selected: %s. It appears on the published page.', PTS_LANG_CODE),
        'error' => __('The preview of this table could not be loaded. It still appears on the published page.', PTS_LANG_CODE),
        'edit' => __('Edit this table in Classic Pricing Table', PTS_LANG_CODE),
        'create' => __('Create a table in Classic Pricing Table', PTS_LANG_CODE),
      ],
    ]) . ';', 'before');
  }

  /**
   * The published page: the plugin's own shortcode, as typed in the content.
   */
  public function renderBlock($attributes)
  {
    return self::renderTable(isset($attributes['tableId']) ? $attributes['tableId'] : 0);
  }

  public function hideWidgetFromLegacyWidgetBlock($types)
  {
    if (!is_array($types)) {
      return $types;
    }
    if (!in_array(self::WP_WIDGET, $types, true)) {
      $types[] = self::WP_WIDGET;
    }
    return $types;
  }

  public function registerRestRoutes()
  {
    register_rest_route(self::REST_NAMESPACE, '/preview/(?P<id>\d+)', [
      'methods' => 'GET',
      'callback' => [$this, 'restPreview'],
      'permission_callback' => function () {
        return current_user_can('edit_posts');
      },
      'args' => [
        'id' => [
          'validate_callback' => function ($value) {
            return is_numeric($value) && (int) $value > 0;
          },
        ],
      ],
    ]);
  }

  /**
   * For the builders' previews: the table as on the page, the tags of the plugin's CSS/JS it needs (rendered on a
   * separate queue, so nothing else of the site is included) and the data its script starts it from.
   *
   * @param WP_REST_Request $request
   * @return WP_REST_Response|WP_Error
   */
  public function restPreview($request)
  {
    global $wp_styles, $wp_scripts;
    $tableId = (int) $request['id'];
    $currentStyles = wp_styles();
    $currentScripts = wp_scripts();
    $wp_styles = new WP_Styles();
    $wp_scripts = new WP_Scripts();
    $wp_styles->registered = $currentStyles->registered;
    $wp_scripts->registered = $currentScripts->registered;
    $level = ob_get_level();
    try {
      wp_enqueue_script('jquery');
      $html = self::renderTable($tableId);
      $table = self::getLastRenderedTableData($tableId);
      ob_start();
      $wp_styles->do_items();
      $wp_scripts->do_items();
      $assets = (string) ob_get_clean();
    } catch (\Throwable $e) {
      while (ob_get_level() > $level) {
        ob_end_clean();
      }
      $wp_styles = $currentStyles;
      $wp_scripts = $currentScripts;
      return new WP_Error('pts_preview', 'The table could not be rendered.', ['status' => 500]);
    }
    $wp_styles = $currentStyles;
    $wp_scripts = $currentScripts;
    if (!$table) {
      return new WP_Error('pts_preview_not_found', 'The table was not found.', ['status' => 404]);
    }
    return rest_ensure_response(['html' => $html, 'assets' => $assets, 'table' => $table]);
  }

  // ---------------------------------------------------------------- Elementor

  /**
   * Adds the "Supsystic" panel category once (another Supsystic plugin may have added it) and moves it to the top.
   * Elementor has no public API for the order: reflection, guarded; if anything differs, the category stays where
   * add_category() put it.
   */
  public function addSupsysticElementorCategory($elementsManager)
  {
    if (!is_object($elementsManager) || !method_exists($elementsManager, 'add_category')) {
      return;
    }
    $categories = method_exists($elementsManager, 'get_categories') ? $elementsManager->get_categories() : [];
    if (isset($categories['supsystic'])) {
      return;
    }
    $elementsManager->add_category('supsystic', ['title' => 'Supsystic', 'icon' => 'supsystic-el-icon']);
    try {
      $property = new \ReflectionProperty($elementsManager, 'categories');
      if (PHP_VERSION_ID < 80100) {
        $property->setAccessible(true);
      }
      $all = $property->getValue($elementsManager);
      if (is_array($all) && isset($all['supsystic'])) {
        $property->setValue($elementsManager, ['supsystic' => $all['supsystic']] + $all);
      }
    } catch (\Throwable $e) {
    }
  }

  public function registerElementorWidget($widgetsManager = null)
  {
    if ($this->elementorWidgetRegistered || !class_exists('\Elementor\Widget_Base')) {
      return;
    }
    if (!class_exists('ptsElementorClassicPricingWidget')) {
      require_once dirname(__FILE__) . DIRECTORY_SEPARATOR . 'elementor-widget.php';
    }
    $widget = new ptsElementorClassicPricingWidget();
    $this->elementorWidgetRegistered = true;
    if ($widgetsManager && method_exists($widgetsManager, 'register')) {
      $widgetsManager->register($widget);
    } elseif ($widgetsManager && method_exists($widgetsManager, 'register_widget_type')) {
      $widgetsManager->register_widget_type($widget);
    }
  }

  /**
   * Elementor panel icons are font glyphs: the Supsystic PNG as a mask in the colour of the other widget icons.
   */
  public function addElementorEditorStyle()
  {
    $icon = esc_url(self::getIconUrl());
    $css = '.elementor-element .icon .supsystic-el-icon::before, .supsystic-el-icon::before { content: ""; display: inline-block; width: 1em; height: 1em; vertical-align: middle; background-color: currentColor;'
      . ' -webkit-mask: url("' . $icon . '") center / contain no-repeat; mask: url("' . $icon . '") center / contain no-repeat; }';
    if (wp_style_is('elementor-editor', 'enqueued') || wp_style_is('elementor-editor', 'registered')) {
      wp_add_inline_style('elementor-editor', $css);
    }
  }

  /**
   * "Edit this table in Classic Pricing Table" in the widget panel opens the table picked in that panel.
   */
  public function addElementorEditorScript()
  {
    $js = "jQuery(document).on('click', '.pts-el-edit', function (event) {"
      . " var id = jQuery(this).closest('#elementor-panel, .elementor-panel').find('.elementor-control-table_id select').val();"
      . " if (!id) { event.preventDefault(); return; }"
      . " this.href = this.getAttribute('data-base') + encodeURIComponent(id); });";
    if (wp_script_is('elementor-editor', 'enqueued') || wp_script_is('elementor-editor', 'registered')) {
      wp_add_inline_script('elementor-editor', $js);
    }
  }

  /**
   * Elementor preview only: a small script that starts each widget's table; the plugin's front-end files come with
   * the first widget (preview REST route), so a preview without a Classic pricing table gets none of them.
   */
  public function enqueueElementorPreviewScript()
  {
    $this->registerPreviewScript();
    wp_enqueue_script(self::ELEMENTOR_SCRIPT, $this->module->getModPath() . 'js/elementor-preview.js', ['jquery', self::PREVIEW_SCRIPT], PTS_VERSION . self::ASSETS_VERSION, true);
    wp_add_inline_script(self::ELEMENTOR_SCRIPT, 'window.ptsElementorPreviewData = ' . wp_json_encode([
      'previewUrl' => esc_url_raw(rest_url(self::REST_NAMESPACE . '/preview/')),
      'nonce' => wp_create_nonce('wp_rest'),
      'widget' => self::ELEMENTOR_WIDGET,
    ]) . ';', 'before');
  }
}
