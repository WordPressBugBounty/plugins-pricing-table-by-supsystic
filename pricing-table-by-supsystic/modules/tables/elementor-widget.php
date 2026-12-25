<?php
/**
 * Elementor widget "Pricing Tables" (2026-11-21): one of the user's Classic pricing tables, picked in the panel,
 * shown by the plugin's own shortcode. In the editor the table starts like on the page (js/elementor-preview.js).
 * Registered by ptsBuilders.
 */
class ptsElementorClassicPricingWidget extends \Elementor\Widget_Base
{
  public function get_name()
  {
    return ptsBuilders::ELEMENTOR_WIDGET;
  }

  public function get_title()
  {
    // In the shared "Supsystic" panel category, so no "by Supsystic" (plugins/.claude/fix/shared/gutenberg-supsystic-category.md)
    return __('Pricing Tables', 'pricing-table-by-supsystic');
  }

  public function get_icon()
  {
    // The Supsystic icon, drawn by the CSS ptsBuilders prints in the Elementor editor
    return 'supsystic-el-icon';
  }

  public function get_categories()
  {
    return ['supsystic'];
  }

  public function get_keywords()
  {
    return ['pricing table', 'pricing tables', 'price table', 'pricing', 'price', 'supsystic'];
  }

  protected function register_controls()
  {
    $this->start_controls_section('section_pts_table', [
      'label' => __('Pricing table', 'pricing-table-by-supsystic'),
    ]);
    $tables = ptsBuilders::getTableOptions();
    $options = ['' => $tables ? __('— Select a table —', 'pricing-table-by-supsystic') : __('No pricing tables yet', 'pricing-table-by-supsystic')];
    foreach ($tables as $id => $label) {
      $options[(string) $id] = $label;
    }
    $this->add_control('table_id', [
      'label' => __('Select table', 'pricing-table-by-supsystic'),
      'type' => \Elementor\Controls_Manager::SELECT,
      'options' => $options,
      'default' => '',
    ]);
    // Edit / Create links like the other Supsystic widgets (plugins/.claude/fix/shared/builder-blocks-branding.md); the
    // Edit link takes the table picked above when it is clicked (script added by ptsBuilders to the Elementor editor)
    if (ptsBuilders::canManage()) {
      $this->add_control('pts_edit_link', [
        'type' => \Elementor\Controls_Manager::RAW_HTML,
        'raw' => '<a class="pts-el-edit" href="' . esc_url(ptsBuilders::getCreateUrl()) . '" data-base="' . esc_url(ptsBuilders::getEditUrlBase()) . '" target="_blank" rel="noopener">' . esc_html__('Edit this table in Pricing Tables', 'pricing-table-by-supsystic') . '</a>',
        'content_classes' => 'elementor-descriptor',
        'condition' => ['table_id!' => ''],
      ]);
      $this->add_control('pts_create_link', [
        'type' => \Elementor\Controls_Manager::RAW_HTML,
        'raw' => '<a href="' . esc_url(ptsBuilders::getCreateUrl()) . '" target="_blank" rel="noopener">' . esc_html__('Create a table in Pricing Tables', 'pricing-table-by-supsystic') . '</a>',
        'content_classes' => 'elementor-descriptor',
      ]);
    }
    $this->end_controls_section();
  }

  protected function render()
  {
    $settings = $this->get_settings_for_display();
    $tableId = !empty($settings['table_id']) ? (int) $settings['table_id'] : 0;
    $elementor = \Elementor\Plugin::$instance;
    $inEditor = ($elementor->editor && $elementor->editor->is_edit_mode()) || ($elementor->preview && $elementor->preview->is_preview_mode());
    if (!$tableId) {
      if ($inEditor) {
        echo '<div class="elementor-alert elementor-alert-info">' . esc_html__('Select a pricing table to show it here.', 'pricing-table-by-supsystic') . '</div>';
      }
      return;
    }
    // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- the plugin's own shortcode output
    echo ptsBuilders::renderTable($tableId);
    if ($inEditor) {
      // The data the page gives the table's script (window.ptsTables), for js/elementor-preview.js. Not run by jQuery
      // when Elementor inserts the widget (JSON type); "<" and "&" are escaped, so it cannot close the tag.
      $table = ptsBuilders::getLastRenderedTableData($tableId);
      if ($table) {
        echo '<script type="application/json" class="pts-builder-table">' . wp_json_encode($table, JSON_HEX_TAG | JSON_HEX_AMP) . '</script>';
      }
    }
  }
}
