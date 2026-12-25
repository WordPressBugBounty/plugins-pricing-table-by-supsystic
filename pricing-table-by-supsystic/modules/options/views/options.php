<?php
class optionsViewPts extends viewPts
{
  private $_news = [];
  public function getNewFeatures()
  {
    $res = [];
    $readmePath = PTS_DIR . 'readme.txt';
    if (file_exists($readmePath)) {
      $readmeContent = @file_get_contents($readmePath);
      if (!empty($readmeContent)) {
        $matchedData = '';
        if (preg_match('/= ' . PTS_VERSION . ' =(.+)=.+=/isU', $readmeContent, $matches)) {
          $matchedData = $matches[1];
        } elseif (preg_match('/= ' . PTS_VERSION . ' =(.+)/is', $readmeContent, $matches)) {
          $matchedData = $matches[1];
        }
        $matchedData = trim($matchedData);
        if (!empty($matchedData)) {
          $res = array_map('trim', explode("\n", $matchedData));
        }
      }
    }
    return $res;
  }
  public function getAdminPage()
  {
    $tabs = $this->getModule()->getTabs();
    $activeTab = $this->getModule()->getActiveTab();
    $content = __('No tab content found - ERROR', 'pricing-table-by-supsystic');
    if (isset($tabs[$activeTab]) && isset($tabs[$activeTab]['callback'])) {
      $content = call_user_func($tabs[$activeTab]['callback']);
    }
    $activeParentTabs = [];
    foreach ($tabs as $tabKey => $tab) {
      if ($tabKey == $activeTab && isset($tab['child_of'])) {
        $activeTab = $tab['child_of'];
        //$activeParentTabs[] = $tab['child_of'];
      }
    }
    framePts::_()->addJSVar('adminOptionsPts', 'ptsActiveTab', $activeTab);
    $this->assign('tabs', $tabs);
    $this->assign('activeTab', $activeTab);
    $this->assign('content', $content);
    $this->assign('mainUrl', $this->getModule()->getTabUrl());
    $this->assign('activeParentTabs', $activeParentTabs);
    $this->assign('breadcrumbs', framePts::_()->getModule('admin_nav')->getView()->getBreadcrumbs());
    $this->assign('mainLink', framePts::_()->getModule('supsystic_promo')->getMainLink());

    parent::display('optionsAdminPage');
  }
  public function sortOptsSet($a, $b)
  {
    if ($a['weight'] > $b['weight']) {
      return -1;
    }
    if ($a['weight'] < $b['weight']) {
      return 1;
    }
    return 0;
  }
  public function getTabContent()
  {
    framePts::_()->addScript('admin.mainoptions', $this->getModule()->getModPath() . 'js/admin.mainoptions.js');
    return parent::getContent('optionsAdminMain');
  }
  public function serverSettings()
  {
    global $wpdb;
    $this->assign('systemInfo', [
      __('Operating System', 'pricing-table-by-supsystic') => ['value' => PHP_OS],
      __('PHP Version', 'pricing-table-by-supsystic') => ['value' => PHP_VERSION],
      __('Server Software', 'pricing-table-by-supsystic') => ['value' => $_SERVER['SERVER_SOFTWARE']],
      'MySQL' => ['value' => $wpdb->db_version()],
      __('PHP Allow URL Fopen', 'pricing-table-by-supsystic') => ['value' => ini_get('allow_url_fopen') ? __('Yes', 'pricing-table-by-supsystic') : __('No', 'pricing-table-by-supsystic')],
      __('PHP Memory Limit', 'pricing-table-by-supsystic') => ['value' => ini_get('memory_limit')],
      __('PHP Max Post Size', 'pricing-table-by-supsystic') => ['value' => ini_get('post_max_size')],
      __('PHP Max Upload Filesize', 'pricing-table-by-supsystic') => ['value' => ini_get('upload_max_filesize')],
      __('PHP Max Script Execute Time', 'pricing-table-by-supsystic') => ['value' => ini_get('max_execution_time')],
      __('PHP EXIF Support', 'pricing-table-by-supsystic') => ['value' => extension_loaded('exif') ? __('Yes', 'pricing-table-by-supsystic') : __('No', 'pricing-table-by-supsystic')],
      __('PHP EXIF Version', 'pricing-table-by-supsystic') => ['value' => phpversion('exif')],
      __('PHP XML Support', 'pricing-table-by-supsystic') => ['value' => extension_loaded('libxml') ? __('Yes', 'pricing-table-by-supsystic') : __('No', 'pricing-table-by-supsystic'), 'error' => !extension_loaded('libxml')],
      __('PHP CURL Support', 'pricing-table-by-supsystic') => ['value' => extension_loaded('curl') ? __('Yes', 'pricing-table-by-supsystic') : __('No', 'pricing-table-by-supsystic'), 'error' => !extension_loaded('curl')],
    ]);
    return parent::display('_serverSettings');
  }
  public function getSettingsTabContent()
  {
    framePts::_()->addScript('admin.settings', $this->getModule()->getModPath() . 'js/admin.settings.js');
    framePts::_()->getModule('templates')->loadJqueryUi();

    $options = framePts::_()->getModule('options')->getAll();
    $this->assign('options', $options);
    return parent::getContent('optionsSettingsTabContent');
  }
}
