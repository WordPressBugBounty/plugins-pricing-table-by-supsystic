<?php
class supsystic_promoViewPts extends viewPts
{
  public function showWelcomePage()
  {
    $this->assign('askOptions', [
      1 => ['label' => 'Google'],
      2 => ['label' => 'WordPress.org'],
      3 => ['label' => __('Refer a friend', 'pricing-table-by-supsystic')],
      4 => ['label' => __('Find on the web', 'pricing-table-by-supsystic')],
      5 => ['label' => __('Other way...', 'pricing-table-by-supsystic')],
    ]);
    $this->assign('originalPage', uriPts::getFullUrl());
    parent::display('welcomePage');
  }
  public function getOverviewTabContent()
  {
    framePts::_()->getModule('templates')->loadJqueryUi();
    framePts::_()->getModule('templates')->loadSlimscroll();
    framePts::_()->addScript('admin.overview', $this->getModule()->getModPath() . 'js/admin.overview.js', [], PTS_VERSION . '-ov-16');
    framePts::_()->addStyle('admin.overview', $this->getModule()->getModPath() . 'css/admin.overview.css', [], PTS_VERSION . '-ov-16');
    $this->assign('mainLink', $this->getModule()->getMainLink());
    $this->assign('faqList', $this->getFaqList());
    $this->assign('serverSettings', $this->getServerSettings());
    return parent::getContent('overviewTabContent');
  }
  public function getFaqList()
  {
    return [];
  }
  public function getServerSettings()
  {
    global $wpdb;
    return [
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
    ];
  }
}
