<?php
class optionsPts extends modulePts
{
  private $_tabs = [];
  private $_options = [];
  private $_optionsToCategoires = [];
  public function init()
  {
    dispatcherPts::addAction('afterModulesInit', [$this, 'initAllOptValues']);
    dispatcherPts::addFilter('mainAdminTabs', [$this, 'addAdminTab']);
  }
  public function initAllOptValues()
  {
    $this->getAll();
  }
  public function get($code)
  {
    return $this->getModel()->get($code);
  }
  public function isEmpty($code)
  {
    return $this->getModel()->isEmpty($code);
  }
  public function getAllowedPublicOptions()
  {
    $allowKeys = ['disable_autosave'];
    $res = [];
    foreach ($allowKeys as $k) {
      $res[$k] = $this->get($k);
    }
    return $res;
  }
  public function getAdminPage()
  {
    if (installerPts::isUsed()) {
      return $this->getView()->getAdminPage();
    } else {
      return framePts::_()->getModule('supsystic_promo')->showWelcomePage();
    }
  }
  public function addAdminTab($tabs)
  {
    $tabs['settings'] = [
      'label' => __('Settings', 'pricing-table-by-supsystic'),
      'callback' => [$this, 'getSettingsTabContent'],
      'fa_icon' => 'fa-gear',
      'sort_order' => 30,
    ];
    return $tabs;
  }
  public function getSettingsTabContent()
  {
    return $this->getView()->getSettingsTabContent();
  }
  public function getTabs()
  {
    if (empty($this->_tabs)) {
      $this->_tabs = dispatcherPts::applyFilters('mainAdminTabs', []);
      foreach ($this->_tabs as $tabKey => $tab) {
        if (!isset($this->_tabs[$tabKey]['url'])) {
          $this->_tabs[$tabKey]['url'] = $this->getTabUrl($tabKey);
        }
      }
      uasort($this->_tabs, [$this, 'sortTabsClb']);
    }
    return $this->_tabs;
  }
  public function sortTabsClb($a, $b)
  {
    if (isset($a['sort_order']) && isset($b['sort_order'])) {
      if ($a['sort_order'] > $b['sort_order']) {
        return 1;
      }
      if ($a['sort_order'] < $b['sort_order']) {
        return -1;
      }
    }
    return 0;
  }
  public function getTab($tabKey)
  {
    $this->getTabs();
    return isset($this->_tabs[$tabKey]) ? $this->_tabs[$tabKey] : false;
  }
  public function getTabContent()
  {
    return $this->getView()->getTabContent();
  }
  public function getActiveTab()
  {
    $reqTab = reqPts::getVar('tab');
    return empty($reqTab) ? 'tables' : esc_attr($reqTab);
  }
  public function getTabUrl($tab = '')
  {
    static $mainUrl;
    if (empty($mainUrl)) {
      $mainUrl = framePts::_()->getModule('adminmenu')->getMainLink();
    }
    return empty($tab) ? $mainUrl : $mainUrl . '&tab=' . $tab;
  }
  public function getRolesList()
  {
    if (!function_exists('get_editable_roles')) {
      require_once ABSPATH . '/wp-admin/includes/user.php';
    }
    return get_editable_roles();
  }
  public function getAvailableUserRolesSelect()
  {
    $rolesList = $this->getRolesList();
    $rolesListForSelect = [];
    foreach ($rolesList as $rKey => $rData) {
      $rolesListForSelect[$rKey] = $rData['name'];
    }
    return $rolesListForSelect;
  }
  public function getAll()
  {
    if (empty($this->_options)) {
      $uploadsDir = wp_upload_dir(null, false);
      $this->_options = dispatcherPts::applyFilters('optionsDefine', [
        'general' => [
          'label' => __('General', 'pricing-table-by-supsystic'),
          'opts' => [
            'access_roles' => [
              'label' => __('User with such role can use plugin', 'pricing-table-by-supsystic'),
              'desc' => __('User with the next roles will have access to the whole plugin from admin area.', 'pricing-table-by-supsystic'),
              'def' => 'administrator',
              'html' => 'selectlist',
              'options' => [$this, 'getAvailableUserRolesSelect'],
              'pro' => '',
            ],
            'disable_autosave' => [
              'label' => __('Disable autosave in Pricing Tables', 'pricing-table-by-supsystic'),
              'desc' => __('By default our plugin will make autosave of all your changes that you do in Pricing Tables edit screen, but you can disable this feature here. Just don\'t forget to save your table each time you make any changes in it.', 'pricing-table-by-supsystic'),
              'def' => '1',
              'html' => 'checkboxHiddenVal',
            ],
            // Settings › Language (classes/i18n.php): '' = Default, en_US or one of the plugin's languages
            'plugin_language' => [
              'label' => __('Plugin language', 'pricing-table-by-supsystic'),
              'desc' => __('Default: the admin in the language of your WordPress profile, the site in the language of the site. A language chosen here is used everywhere: admin, builder and site. The texts you write stay as they are.', 'pricing-table-by-supsystic'),
              'def' => '',
              'html' => 'selectbox',
              'options' => ['i18nPts', 'choices'],
            ],
          ],
        ],
      ]);
      $isPro = framePts::_()->getModule('supsystic_promo')->isPro();
      if (!$isPro) {
        $mainLink = framePts::_()->getModule('supsystic_promo')->getMainLink();
      }
      foreach ($this->_options as $catKey => $cData) {
        foreach ($cData['opts'] as $optKey => $opt) {
          $this->_optionsToCategoires[$optKey] = $catKey;
          if (isset($opt['pro']) && !$isPro) {
            $this->_options[$catKey]['opts'][$optKey]['pro'] = $mainLink . '?utm_source=plugin&utm_medium=' . $optKey . '&utm_campaign=pricing_table';
          }
        }
      }
      $this->getModel()->fillInValues($this->_options);
    }
    return $this->_options;
  }
  public function getFullCat($cat)
  {
    $this->getAll();
    return isset($this->_options[$cat]) ? $this->_options[$cat] : false;
  }
  public function getCatOpts($cat)
  {
    $opts = $this->getFullCat($cat);
    return $opts ? $opts['opts'] : false;
  }
}
