<?php
class adminmenuPts extends modulePts
{
  protected $_mainSlug = 'tables-supsystic';
  private $_mainCap = 'manage_options';
  public function init()
  {
    parent::init();
    add_action('admin_menu', [$this, 'initMenu'], 9);
    add_action('admin_head', [$this, 'printMenuIconStyle']);
    add_action('admin_menu', [$this, 'markMenuGroup'], 999);
    add_action('admin_menu', [$this, 'hideSubMenu'], 1000);
    $plugName = plugin_basename(PTS_DIR . PTS_MAIN_FILE);
    // add_filter('plugin_action_links_' . $plugName, array(
    //    $this,
    //    'addSettingsLinkForPlug'
    // ));
  }
  // public function addSettingsLinkForPlug($links) {
  //    $mainLink = 'http://supsystic.com/';
  //    $twitterStatus = sprintf(__('Cool WordPress plugins from supsystic.com developers. I tried %s - and this was what I need! #supsystic.com', PTS_LANG_CODE) , PTS_WP_PLUGIN_NAME);
  //    array_unshift($links, '<a href="' . $this->getMainLink() . '">' . __('Settings', PTS_LANG_CODE) . '</a>');
  //    array_push($links, '<a title="' . __('More plugins for your WordPress site here!', PTS_LANG_CODE) . '" href="' . $mainLink . '" target="_blank">supsystic.com</a>');
  //    array_push($links, '<a title="' . __('Spread the word!', PTS_LANG_CODE) . '" href="https://www.facebook.com/sharer/sharer.php?u=' . urlencode($mainLink) . '" target="_blank" class="dashicons-before dashicons-facebook-alt"></a>');
  //    array_push($links, '<a title="' . __('Spread the word!', PTS_LANG_CODE) . '" href="https://twitter.com/home?status=' . urlencode($twitterStatus) . '" target="_blank" class="dashicons-before dashicons-twitter"></a>');
  //    array_push($links, '<a title="' . __('Spread the word!', PTS_LANG_CODE) . '" href="https://plus.google.com/share?url=' . urlencode($mainLink) . '" target="_blank" class="dashicons-before dashicons-googleplus"></a>');
  //    return $links;
  // }
  /**
   * The Supsystic menu icon, monochrome like the WordPress menu icons: the PNG (kept as the fallback <img>) is a mask
   * painted with currentColor, so the admin colour scheme colours it (normal, hover, current).
   */
  public function printMenuIconStyle()
  {
    $slug = esc_attr(sanitize_title(dispatcherPts::applyFilters('adminMenuMainSlug', $this->_mainSlug)));
    $icon = esc_url(PTS_IMG_PATH . 'supsystic-adminbar.png');
    echo '<style id="pts-menu-icon">'
      . '#adminmenu #toplevel_page_' . $slug . ' .wp-menu-image img { display: none; }'
      . '#adminmenu #toplevel_page_' . $slug . ' .wp-menu-image::before { content: ""; display: block; box-sizing: content-box; width: 20px; height: 20px; padding: 7px 0 0; margin: 0 auto; background-color: currentColor;'
      . ' -webkit-mask: url("' . $icon . '") center / 20px 20px no-repeat content-box; mask: url("' . $icon . '") center / 20px 20px no-repeat content-box; transform-origin: 50% calc(100% - 10px); transition: transform .6s cubic-bezier(.4, 0, .2, 1), background-color .2s ease, color .1s ease-in; }'
      // The gear turns once around its own axis on hover and back on leave, like the supsystic.com logo, and turns Supsystic cyan while hovered
      . '#adminmenu #toplevel_page_' . $slug . ':hover .wp-menu-image::before, #adminmenu #toplevel_page_' . $slug . ' > a:focus .wp-menu-image::before { transform: rotate(360deg); background-color: #4ae8ea; }'
      . '@media (prefers-reduced-motion: reduce) { #adminmenu #toplevel_page_' . $slug . ' .wp-menu-image::before { transition: background-color .2s ease, color .1s ease-in; } #adminmenu #toplevel_page_' . $slug . ':hover .wp-menu-image::before, #adminmenu #toplevel_page_' . $slug . ' > a:focus .wp-menu-image::before { transform: none; } }'
      // Space around the group of Supsystic items (the same rules in every Supsystic plugin; adjacency decides)
      . '#adminmenu li:not(.supsystic-menu-group) + li.supsystic-menu-group { margin-top: 8px; }'
      . '#adminmenu li.supsystic-menu-group + li:not(.supsystic-menu-group) { margin-top: 8px; }'
      . '</style>' . "\n";
  }
  /**
   * Only the main item in the WP sidebar, like Data Tables and the maps: the sub-items are links to tabs of the main
   * page (?page=<slug>&tab=…), which stay reachable by their URLs and through the plugin's own tab navigation, so they
   * are just left out of the sidebar. A real sub-page that an add-on may register keeps its item.
   */
  public function hideSubMenu()
  {
    global $submenu;
    $slug = dispatcherPts::applyFilters('adminMenuMainSlug', $this->_mainSlug);
    if (empty($submenu[$slug]) || !is_array($submenu[$slug])) {
      return;
    }
    $tabPrefix = 'admin.php?page=' . $slug . '&';
    foreach ($submenu[$slug] as $key => $item) {
      $itemSlug = isset($item[2]) ? (string) $item[2] : '';
      if ($itemSlug === $slug || $itemSlug === 'admin.php?page=' . $slug || strpos($itemSlug, $tabPrefix) === 0) {
        unset($submenu[$slug][$key]);
      }
    }
    if (!$submenu[$slug]) {
      unset($submenu[$slug]);
    }
  }
  /**
   * Marks this plugin's top-level menu item as one of the Supsystic group (see printMenuIconStyle()).
   */
  public function markMenuGroup()
  {
    global $menu;
    $slug = dispatcherPts::applyFilters('adminMenuMainSlug', $this->_mainSlug);
    foreach ((array) $menu as $key => $item) {
      if (isset($item[2], $item[4]) && $item[2] === $slug && strpos((string) $item[4], 'supsystic-menu-group') === false) {
        $menu[$key][4] = trim($item[4] . ' supsystic-menu-group');
      }
    }
  }
  public function initMenu()
  {
    $mainCap = $this->getMainCap();
    $mainSlug = dispatcherPts::applyFilters('adminMenuMainSlug', $this->_mainSlug);
    $mainMenuPageOptions = [
      'page_title' => PTS_WP_PLUGIN_NAME,
      // Sidebar label without "by Supsystic", right under Dashboard like CES (plugins/.claude/fix/shared/adminbar-new-items.md)
      'menu_title' => __('Pricing Tables', 'pricing-table-by-supsystic'),
      'capability' => $mainCap,
      'menu_slug' => $mainSlug,
      'function' => [framePts::_()->getModule('options'), 'getAdminPage'],
    ];
    $mainMenuPageOptions = dispatcherPts::applyFilters('adminMenuMainOption', $mainMenuPageOptions);
    // The Supsystic icon, the same as CES and the admin bar "+ New" item (sized by printMenuIconStyle())
    add_menu_page($mainMenuPageOptions['page_title'], $mainMenuPageOptions['menu_title'], $mainMenuPageOptions['capability'], $mainMenuPageOptions['menu_slug'], $mainMenuPageOptions['function'], PTS_IMG_PATH . 'supsystic-adminbar.png', '2.7');
    $tabs = framePts::_()->getModule('options')->getTabs();
    $subMenus = [];
    foreach ($tabs as $tKey => $tab) {
      if ((isset($tab['hidden']) && $tab['hidden']) || (isset($tab['hidden_for_main']) && $tab['hidden_for_main']) || (isset($tab['is_main']) && $tab['is_main'])) {
        continue;
      }
      $subMenus[] = [
        'title' => $tab['label'],
        'capability' => $mainCap,
        'menu_slug' => 'admin.php?page=' . $mainSlug . '&tab=' . $tKey,
        'function' => '',
      ];
    }
    $subMenus = dispatcherPts::applyFilters('adminMenuOptions', $subMenus);
    foreach ($subMenus as $opt) {
      add_submenu_page($mainSlug, $opt['title'], $opt['title'], $opt['capability'], $opt['menu_slug'], $opt['function']);
    }
  }
  public function getMainLink()
  {
    return uriPts::_([
      'baseUrl' => admin_url('admin.php'),
      'page' => $this->getMainSlug(),
    ]);
  }
  public function getMainSlug()
  {
    return $this->_mainSlug;
  }
  public function getMainCap()
  {
    return dispatcherPts::applyFilters('adminMenuAccessCap', $this->_mainCap);
  }
}
