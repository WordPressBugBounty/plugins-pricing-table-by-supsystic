<?php
class supsystic_promoViewPts extends viewPts
{
  public function showWelcomePage()
  {
    $this->assign('askOptions', [
      1 => ['label' => 'Google'],
      2 => ['label' => 'Worptsess.org'],
      3 => ['label' => 'Refer a friend'],
      4 => ['label' => 'Find on the web'],
      5 => ['label' => 'Other way...'],
    ]);
    $this->assign('originalPage', uriPts::getFullUrl());
    parent::display('welcomePage');
  }
  public function getOverviewTabContent()
  {
    framePts::_()->getModule('templates')->loadJqueryUi();
    framePts::_()->getModule('templates')->loadSlimscroll();
    framePts::_()->addScript('admin.overview', $this->getModule()->getModPath() . 'js/admin.overview.js', [], PTS_VERSION . '-ov-9');
    framePts::_()->addStyle('admin.overview', $this->getModule()->getModPath() . 'css/admin.overview.css', [], PTS_VERSION . '-ov-9');
    // The price matrix of supsystic.com: licence switch, 1 Year and Lifetime with renewal, the Bundle under them
    framePts::_()->addStyle('pts-sup-pricing', $this->getModule()->getModPath() . 'pricing-component/sup-pricing.css', [], '2026.12.02-2');
    framePts::_()->addScript('pts-sup-pricing', $this->getModule()->getModPath() . 'pricing-component/sup-pricing.js', [], '2026.12.02', true);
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
      'Operating System' => ['value' => PHP_OS],
      'PHP Version' => ['value' => PHP_VERSION],
      'Server Software' => ['value' => $_SERVER['SERVER_SOFTWARE']],
      'MySQL' => ['value' => $wpdb->db_version()],
      'PHP Allow URL Fopen' => ['value' => ini_get('allow_url_fopen') ? __('Yes', PTS_LANG_CODE) : __('No', PTS_LANG_CODE)],
      'PHP Memory Limit' => ['value' => ini_get('memory_limit')],
      'PHP Max Post Size' => ['value' => ini_get('post_max_size')],
      'PHP Max Upload Filesize' => ['value' => ini_get('upload_max_filesize')],
      'PHP Max Script Execute Time' => ['value' => ini_get('max_execution_time')],
      'PHP EXIF Support' => ['value' => extension_loaded('exif') ? __('Yes', PTS_LANG_CODE) : __('No', PTS_LANG_CODE)],
      'PHP EXIF Version' => ['value' => phpversion('exif')],
      'PHP XML Support' => ['value' => extension_loaded('libxml') ? __('Yes', PTS_LANG_CODE) : __('No', PTS_LANG_CODE), 'error' => !extension_loaded('libxml')],
      'PHP CURL Support' => ['value' => extension_loaded('curl') ? __('Yes', PTS_LANG_CODE) : __('No', PTS_LANG_CODE), 'error' => !extension_loaded('curl')],
    ];
  }
}
