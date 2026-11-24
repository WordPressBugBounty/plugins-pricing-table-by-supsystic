<?php
/**
 * WordPress widget "Classic Pricing Table by Supsystic": one of the plugin's pricing tables in a sidebar or footer,
 * shown by its own shortcode, so it gets exactly the styles and scripts of that table
 * (plugins/.claude/fix/shared/wp-widgets-check.md, 2026-11-20). Renamed from "Pricing Table (Classic) by Supsystic"
 * on 2026-11-21 (id_base unchanged, placed widgets stay). Hidden from the block widget editor's "Legacy Widget": the
 * "Classic Pricing Table" block does the same there (modules/tables/builders.php).
 */
class ptsPricingTableWidget extends WP_Widget
{
  public function __construct()
  {
    parent::__construct('pts_pricing_table', __('Classic Pricing Table by Supsystic', PTS_LANG_CODE), [
      'description' => __('Shows one of your Classic pricing tables.', PTS_LANG_CODE),
    ]);
  }

  /**
   * @return array id => "Label (ID: n)" of the user's tables (templates have original_id 0)
   */
  private function getTableOptions()
  {
    global $wpdb;
    $rows = $wpdb->get_results("SELECT id, label FROM {$wpdb->prefix}pts_tables WHERE original_id != 0 ORDER BY id DESC", ARRAY_A);
    $options = [];
    foreach ((array) $rows as $row) {
      $label = trim(wp_strip_all_tags((string) $row['label']));
      $options[(int) $row['id']] = sprintf('%s (ID: %d)', $label !== '' ? $label : sprintf(__('Table #%d', PTS_LANG_CODE), (int) $row['id']), (int) $row['id']);
    }
    return $options;
  }

  public function widget($args, $instance)
  {
    $tableId = isset($instance['table_id']) ? (int) $instance['table_id'] : 0;
    if ($tableId < 1) {
      return;
    }
    $title = apply_filters('widget_title', isset($instance['title']) ? $instance['title'] : '', $instance, $this->id_base);
    echo wp_kses_post($args['before_widget']);
    if ($title !== '') {
      echo wp_kses_post($args['before_title'] . $title . $args['after_title']);
    }
    // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- the plugin's own shortcode output
    echo do_shortcode('[' . PTS_SHORTCODE . ' id="' . $tableId . '"]');
    echo wp_kses_post($args['after_widget']);
  }

  public function form($instance)
  {
    $title = isset($instance['title']) ? $instance['title'] : '';
    $tableId = isset($instance['table_id']) ? (int) $instance['table_id'] : 0;
    $options = $this->getTableOptions();
    $canManage = current_user_can(framePts::_()->getModule('adminmenu')->getMainCap());
    $createUrl = framePts::_()->getModule('options')->getTabUrl('tables_add_new');
    if (!$options) {
      echo '<p>' . esc_html__('No pricing tables yet.', PTS_LANG_CODE) . ($canManage ? ' <a href="' . esc_url($createUrl) . '" target="_blank">' . esc_html__('Create a table in Classic Pricing Table', PTS_LANG_CODE) . '</a>' : '') . '</p>';
    }
    ?>
    <p>
      <label for="<?php echo esc_attr($this->get_field_id('title')); ?>"><?php esc_html_e('Title:'); ?></label>
      <input class="widefat" id="<?php echo esc_attr($this->get_field_id('title')); ?>" name="<?php echo esc_attr($this->get_field_name('title')); ?>" type="text" value="<?php echo esc_attr($title); ?>">
    </p>
    <p>
      <label for="<?php echo esc_attr($this->get_field_id('table_id')); ?>"><?php esc_html_e('Select table:', PTS_LANG_CODE); ?></label>
      <select class="widefat" id="<?php echo esc_attr($this->get_field_id('table_id')); ?>" name="<?php echo esc_attr($this->get_field_name('table_id')); ?>">
        <option value=""><?php esc_html_e('— Select a table —', PTS_LANG_CODE); ?></option>
        <?php foreach ($options as $id => $label) { ?>
          <option value="<?php echo esc_attr($id); ?>" <?php selected($tableId, $id); ?>><?php echo esc_html($label); ?></option>
        <?php } ?>
      </select>
    </p>
    <?php if ($options && $canManage) { ?>
      <p><a href="<?php echo esc_url($createUrl); ?>" target="_blank"><?php esc_html_e('Create a table in Classic Pricing Table', PTS_LANG_CODE); ?></a></p>
    <?php }
  }

  public function update($new_instance, $old_instance)
  {
    return [
      'title' => isset($new_instance['title']) ? sanitize_text_field($new_instance['title']) : '',
      'table_id' => isset($new_instance['table_id']) ? absint($new_instance['table_id']) : 0,
    ];
  }
}
