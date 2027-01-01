<?php
class supsystic_promoPts extends modulePts
{
  /** The version whose What's new strip of the Overview the user closed (user meta) */
  const NEWS_META = 'pts_news_closed';
  /** When each table was saved last (id => time, the 20 latest): "Continue editing" of the Overview */
  const TOUCHED = 'pts_tables_touched';
  /** Set by the first install for a minute: the next admin page is the Overview */
  const FIRST_RUN = 'pts_first_run_overview';
  private $_mainLink = '';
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
    // Overview: the cross of the What's new strip, and the time of every save of a table
    add_action('wp_ajax_pts_ov_news_close', [$this, 'ajaxCloseNews']);
    add_action('admin_enqueue_scripts', [$this, 'enqueueOverviewAssets']);
    // the first install opens the Overview (there is no welcome page and no tour)
    add_action('admin_init', [$this, 'redirectAfterInstall']);
    dispatcherPts::addAction('afterTableUpdate', [$this, 'touchTable']);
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
  /**
   * Right after the first install (installerPts::init sets the mark for a minute), the next admin page is the
   * Overview: only for a user who may manage the tables, not for a bulk activation, AJAX, cron or the network admin.
   */
  public function redirectAfterInstall()
  {
    if (!get_transient(self::FIRST_RUN)) {
      return;
    }
    if (wp_doing_ajax() || wp_doing_cron() || is_network_admin()) {
      return;
    }
    delete_transient(self::FIRST_RUN);
    // phpcs:ignore WordPress.Security.NonceVerification.Recommended -- only read: WordPress's own flag of a bulk activation
    if (isset($_GET['activate-multi'])) {
      return;
    }
    $menu = framePts::_()->getModule('adminmenu');
    $options = framePts::_()->getModule('options');
    if (!$options || !current_user_can($menu ? $menu->getMainCap() : 'manage_options')) {
      return;
    }
    wp_safe_redirect($options->getTabUrl('overview'));
    exit;
  }
  /** The styles of the Overview in the head of its page, so it is never drawn without them */
  public function enqueueOverviewAssets()
  {
    $options = framePts::_()->getModule('options');
    if (!framePts::_()->isAdminPlugOptsPage() || !$options || $options->getActiveTab() !== 'overview') {
      return;
    }
    $this->getView()->enqueueOverviewAssets();
  }
  /**
   * The What's new strip is closed for this version; the next version brings it back. Only for a user who may manage
   * the tables, with the nonce of the Overview.
   */
  public function ajaxCloseNews()
  {
    $menu = framePts::_()->getModule('adminmenu');
    $cap = $menu ? $menu->getMainCap() : 'manage_options';
    if (!current_user_can($cap) || !check_ajax_referer('pts_ov_news', 'nonce', false)) {
      wp_send_json_error(null, 403);
    }
    $version = isset($_POST['version']) ? sanitize_text_field(wp_unslash($_POST['version'])) : '';
    if (!preg_match('/^\d+(?:\.\d+){1,3}$/', $version)) {
      wp_send_json_error(null, 400);
    }
    update_user_meta(get_current_user_id(), self::NEWS_META, $version);
    wp_send_json_success();
  }
  /**
   * A table was saved: remember when, for "Continue editing" (the table has no column for it).
   * @param array $d the saved data, with the id
   */
  public function touchTable($d)
  {
    $id = is_array($d) && !empty($d['id']) ? (int) $d['id'] : 0;
    if (!$id) {
      return;
    }
    $list = get_option(self::TOUCHED, []);
    $list = is_array($list) ? $list : [];
    $list[$id] = time();
    arsort($list);
    update_option(self::TOUCHED, array_slice($list, 0, 20, true), false);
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
