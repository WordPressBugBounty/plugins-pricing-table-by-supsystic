<?php
class supsystic_promoPts extends modulePts
{
  private $_mainLink = '';
  private $_specSymbols = [
    'from' => ['?', '&'],
    'to' => ['%', '^'],
  ];
  public function __construct($d)
  {
    parent::__construct($d);
    $this->getMainLink();
  }
  public function init()
  {
    parent::init();
    $this->registerDeactivationDialog();
    dispatcherPts::addFilter('mainAdminTabs', [$this, 'addAdminTab']);
    dispatcherPts::addFilter('showTplsList', [$this, 'checkProTpls']);
    // Pricing Tables is sold on its own (2026-12-25): no offer of Data Tables anywhere; the popup "Your Pricing Tables has
    // a bigger brother" of 1.12 and the banner of 1.13–1.14.2 are gone
  }
  public function addAdminTab($tabs)
  {
    $tabs['overview'] = [
      'label' => __('Overview', 'pricing-table-by-supsystic'),
      'callback' => [$this, 'getOverviewTabContent'],
      'fa_icon' => 'fa-info',
      'sort_order' => 5,
    ];
    return $tabs;
  }
  public function getOverviewTabContent()
  {
    return $this->getView()->getOverviewTabContent();
  }
  private function _encodeSlug($slug)
  {
    return str_replace($this->_specSymbols['from'], $this->_specSymbols['to'], $slug);
  }
  private function _decodeSlug($slug)
  {
    return str_replace($this->_specSymbols['to'], $this->_specSymbols['from'], $slug);
  }
  public function decodeSlug($slug)
  {
    return $this->_decodeSlug($slug);
  }
  public function modifyMainAdminSlug($mainSlug)
  {
    $firstTimeLookedToPlugin = !installerPts::isUsed();
    if ($firstTimeLookedToPlugin) {
      $mainSlug = $this->_getNewAdminMenuSlug($mainSlug);
    }
    return $mainSlug;
  }
  private function _getWelcomMessageMenuData($option, $modifySlug = true)
  {
    return array_merge($option, [
      'page_title' => __('Welcome to Supsystic', 'pricing-table-by-supsystic'),
      'menu_slug' => $modifySlug ? $this->_getNewAdminMenuSlug($option['menu_slug']) : $option['menu_slug'],
      'function' => [$this, 'showWelcomePage'],
    ]);
  }
  public function addWelcomePageToMenus($options)
  {
    $firstTimeLookedToPlugin = !installerPts::isUsed();
    if ($firstTimeLookedToPlugin) {
      foreach ($options as $i => $opt) {
        $options[$i] = $this->_getWelcomMessageMenuData($options[$i]);
      }
    }
    return $options;
  }
  private function _getNewAdminMenuSlug($menuSlug)
  {
    $newSlug = $this->_encodeSlug(str_replace('admin.php?page=', '', $menuSlug));
    return 'welcome-to-' . framePts::_()->getModule('adminmenu')->getMainSlug() . '|return=' . $newSlug;
  }
  public function addWelcomePageToMainMenu($option)
  {
    $firstTimeLookedToPlugin = !installerPts::isUsed();
    if ($firstTimeLookedToPlugin) {
      $option = $this->_getWelcomMessageMenuData($option, false);
    }
    return $option;
  }
  public function showWelcomePage()
  {
    $this->getView()->showWelcomePage();
  }
  private function _preparePromoLink($link, $ref = '')
  {
    if (empty($ref)) {
      $ref = 'user';
    }
    return $link;
  }
  public function preparePromoLink($link, $ref = '')
  {
    return $this->_preparePromoLink($link, $ref);
  }
  public function getMainLink()
  {
    if (empty($this->_mainLink)) {
      $this->_mainLink = 'https://supsystic.com/plugins/pricing-table/';
    }
    return $this->_mainLink;
  }
  public function isPro()
  {
    return framePts::_()->getModule('tablepro') ? true : false;
  }
  public function generateMainLink($params = '')
  {
    $mainLink = $this->getMainLink();
    if (!empty($params)) {
      return $mainLink . (strpos($mainLink, '?') ? '&' : '?') . $params;
    }
    return $mainLink;
  }
  /**
   * Without PRO the template rows of PRO (installed while it was active) are not offered. The PRO tiles of the
   * library come from its index (classes/tplLibrary.php), with their webp pictures; the old list of PRO names with
   * jpg pictures is gone.
   */
  public function checkProTpls($list)
  {
    if (!$this->isPro()) {
      foreach ($list as $i => $t) {
        if (isset($t['is_pro']) && (int) $t['is_pro']) {
          unset($list[$i]);
        }
      }
    }
    return $list;
  }

  /**
   * Why the plugin is deactivated: the short dialog shared by the Supsystic plugins (deactivation-v1/deactivation.php
   * in this folder says what is sent and when). Nothing is sent unless the user sends the answer.
   */
  public function registerDeactivationDialog()
  {
    if (!is_admin()) {
      return;
    }
    require_once __DIR__ . '/deactivation-v1/deactivation.php';
    Supsystic_Deactivation_V1::register([
      'slug' => 'pricing-table-by-supsystic',
      'name' => 'Pricing Tables',
      'file' => dirname(__DIR__, 2) . '/pts.php',
      'tables' => ['pts_modules', 'pts_tables'],
      'pro' => [
        'slug' => 'price-table-supsystic-pro',
        'name' => 'Pricing Tables PRO',
        'email' => function () {
          $license = class_exists('framePts') ? framePts::_()->getModule('license') : null;
          return $license ? (string) $license->getModel()->getEmail() : '';
        },
      ],
    ]);
  }
}
