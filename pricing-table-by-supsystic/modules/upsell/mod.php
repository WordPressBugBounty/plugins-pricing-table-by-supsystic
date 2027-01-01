<?php
/**
 * PRO feature windows of the free version, made like those of Photo Gallery: a window for each PRO feature with a
 * small picture of it, what it gives and where it helps, links to the other PRO features and a Get PRO button. Any
 * element with data-pts-upsell="<feature>" opens the window of that feature; the windows are <template> elements
 * printed in the footer of the plugin pages and one <dialog> shows them.
 *
 * With PRO (an active license) nothing is printed: no windows, no PRO notes, no PRO labels.
 */
class upsellPts extends modulePts
{
  const ASSETS_VERSION = 'up-11';
  // Pricing Tables is sold on its own again (the user, 2026-12-25): nothing in the plugin leads to Data Tables any
  // more (the banner, its fold, the move and the code of 1.13–1.14.2 are gone). The user meta pts_dt_banner_folded
  // of those versions stays as it is.
  public function init()
  {
    parent::init();
    if (is_admin()) {
      add_action('admin_enqueue_scripts', [$this, 'enqueueAssets']);
      add_action('admin_footer', [$this, 'printWindows']);
    }
  }
  /**
   * The windows are needed while PRO is not there (or its license is not active)
   * @return bool
   */
  public function isLocked()
  {
    $promo = framePts::_()->getModule('supsystic_promo');
    return !($promo && $promo->isPro());
  }
  private function _onPluginPage()
  {
    return framePts::_()->isAdminPlugOptsPage();
  }
  public function enqueueAssets()
  {
    if (!$this->_onPluginPage() || !$this->isLocked()) {
      return;
    }
    $version = PTS_VERSION . '-' . self::ASSETS_VERSION;
    wp_enqueue_style('pts-upsell', $this->getModPath() . 'css/upsell.css', [], $version);
    wp_enqueue_script('pts-upsell', $this->getModPath() . 'js/upsell.js', [], $version, true);
  }
  /**
   * The builder (a page of its own, without the admin footer): the same windows for its PRO fields
   * @return bool Whether PRO is locked (the windows are there)
   */
  public function enqueueForBuilder()
  {
    if (!$this->isLocked()) {
      return false;
    }
    $version = PTS_VERSION . '-' . self::ASSETS_VERSION;
    wp_enqueue_style('pts-upsell', $this->getModPath() . 'css/upsell.css', [], $version);
    wp_enqueue_script('pts-upsell', $this->getModPath() . 'js/upsell.js', [], $version, true);
    return true;
  }
  /** The windows for the builder page ('' with PRO) */
  public function windowsForBuilder()
  {
    return $this->isLocked() ? $this->getView()->getWindows() : '';
  }
  public function printWindows()
  {
    if (!$this->_onPluginPage() || !$this->isLocked()) {
      return;
    }
    // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- the template escapes its values.
    echo $this->getView()->getWindows();
  }
  /**
   * The plugin page on supsystic.com with the utm marks of a feature (the PRO link of the plugin: Get PRO buttons)
   * @param string $medium
   * @return string
   */
  public function getProUrl($medium = '')
  {
    $promo = framePts::_()->getModule('supsystic_promo');
    $url = $promo ? $promo->getMainLink() : 'https://supsystic.com/plugins/pricing-table/';
    return $url . '?utm_source=plugin&utm_medium=' . rawurlencode($medium ? $medium : 'upsell') . '&utm_campaign=pricing_table';
  }
  /**
   * The PRO note of a locked feature: a dark callout with a diamond, a PRO tag, the text and Read more, which opens the
   * window of the feature (its href leads to the plugin page if the script does not run). Empty with PRO.
   * @param string $feature Key of the window (see views/upsell.php)
   * @param string $text Plain text
   * @param string $class Extra classes
   * @return string
   */
  public function getProNote($feature, $text, $class = '')
  {
    if (!$this->isLocked()) {
      return '';
    }
    return '<div class="pts-pro-note' . ($class ? ' ' . esc_attr($class) : '') . '">' .
      '<span class="pts-pro-note-icon"><i class="fa fa-diamond" aria-hidden="true"></i></span>' .
      '<span class="pts-pro-note-text"><b class="pts-pro-note-tag">PRO</b>' . esc_html($text) . '</span>' .
      '<a class="pts-pro-note-more" href="' . esc_url($this->getProUrl('upsell_' . $feature)) . '" target="_blank" rel="noopener" data-pts-upsell="' . esc_attr($feature) . '">' .
      esc_html__('Read more', 'pricing-table-by-supsystic') . '<i class="fa fa-arrow-right" aria-hidden="true"></i></a>' .
      '</div>';
  }
  /**
   * A small PRO tag for a locked control (empty with PRO)
   * @param string $feature
   * @return string
   */
  public function getProTag($feature)
  {
    if (!$this->isLocked()) {
      return '';
    }
    return '<a class="pts-pro-tag" href="' . esc_url($this->getProUrl('upsell_' . $feature)) . '" target="_blank" rel="noopener" data-pts-upsell="' . esc_attr($feature) . '"><i class="fa fa-diamond" aria-hidden="true"></i>PRO</a>';
  }
}
