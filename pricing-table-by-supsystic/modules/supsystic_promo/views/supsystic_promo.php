<?php
class supsystic_promoViewPts extends viewPts
{
  /**
   * The files of the Overview, in the head of the page (admin_enqueue_scripts): printed later, the page showed for a
   * moment without its styles (the line icons as big black shapes).
   */
  public function enqueueOverviewAssets()
  {
    $isPro = $this->getModule()->isPro();
    $dir = $this->getModule()->getModPath();
    $ver = PTS_VERSION . '-ov-20';
    wp_enqueue_style('pts-admin-overview', $dir . 'css/admin.overview.css', [], $ver);
    wp_enqueue_script('pts-admin-overview', $dir . 'js/admin.overview.js', [], $ver, true);
    if (!$isPro) {
      // Free vs PRO and the licences of supsystic.com (the shared Supsystic pricing component), only without PRO
      wp_enqueue_style('pts-admin-pro-offer', $dir . 'css/pro-offer.css', [], $ver);
      wp_enqueue_style('pts-sup-pricing', $dir . 'pricing/sup-pricing.css', [], $ver);
      wp_enqueue_script('pts-admin-pro-offer', $dir . 'js/pro-offer.js', [], $ver, true);
      wp_enqueue_script('pts-sup-pricing', $dir . 'pricing/sup-pricing.js', [], $ver, true);
    }
  }
  public function getOverviewTabContent()
  {
    $isPro = $this->getModule()->isPro();
    $pricing = '';
    if (!$isPro) {
      $file = PTS_MODULES_DIR . 'supsystic_promo' . DS . 'pricing' . DS . 'sup-pricing.php';
      if (is_file($file)) {
        require_once $file;
        if (function_exists('sup_pr_render_file')) {
          $pricing = sup_pr_render_file(dirname($file) . DS . 'configs' . DS . 'pt.json', ['tier' => 1]);
        }
      }
    }
    $server = $this->getServerSettings();
    $issues = count(array_filter($server, function ($row) {
      return !empty($row['error']);
    }));
    $changelog = $this->getChangelog();
    $this->assign('isPro', $isPro);
    $this->assign('serverSettings', $server);
    $this->assign('serverIssues', $issues);
    /* translators: %d: how many server settings need a look */
    $this->assign('serverText', $issues ? sprintf(_n('Server check: %d thing to look at', 'Server check: %d things to look at', $issues, 'pricing-table-by-supsystic'), $issues) : __('Server check: all good', 'pricing-table-by-supsystic'));
    $this->assign('changelog', $changelog);
    $this->assign('newsClosed', $changelog && (string) get_user_meta(get_current_user_id(), supsystic_promoPts::NEWS_META, true) === $changelog[0]['version']);
    $this->assign('newsNonce', wp_create_nonce('pts_ov_news'));
    $this->assign('counts', $this->getCounts());
    $this->assign('recent', $this->getRecent(4));
    $this->assign('license', $isPro ? $this->getLicense() : null);
    $this->assign('pricing', $pricing);
    return parent::getContent('overviewTabContent');
  }
  /**
   * What's new: the Changelog of readme.txt, newest first. "= 1.16.0 — December 27, 2026 =", a line about the
   * version, then "* New: ..." items (also "* New (PRO): ..."); the year lines ("= 2026 =") are left out.
   * @return array version, date, summary, items (tag, key, pro, text)
   */
  public function getChangelog()
  {
    $file = PTS_DIR . 'readme.txt';
    $text = is_readable($file) ? (string) file_get_contents($file) : '';
    $start = strpos($text, '== Changelog ==');
    if ($start === false) {
      return [];
    }
    $text = substr($text, $start + 15);
    $end = strpos($text, "\n== ");
    $text = $end === false ? $text : substr($text, 0, $end);
    $tags = [
      'New' => __('New', 'pricing-table-by-supsystic'),
      'Improved' => __('Improved', 'pricing-table-by-supsystic'),
      'Fixed' => __('Fixed', 'pricing-table-by-supsystic'),
      'Now free' => __('Now free', 'pricing-table-by-supsystic'),
      'Security' => __('Security', 'pricing-table-by-supsystic'),
    ];
    $out = [];
    foreach (preg_split('/\r?\n/', $text) as $line) {
      $line = trim($line);
      if ($line === '') {
        continue;
      }
      if (preg_match('/^=\s*(\d+(?:\.\d+)+)\s*(?:[—–-]\s*(.+?))?\s*=$/u', $line, $m)) {
        $out[] = ['version' => $m[1], 'date' => isset($m[2]) ? $m[2] : '', 'summary' => '', 'items' => []];
        continue;
      }
      if (!$out || preg_match('/^=.*=$/', $line)) {
        continue;
      }
      $last = count($out) - 1;
      if (strpos($line, '* ') === 0) {
        $item = trim(substr($line, 2));
        $tag = '';
        $pro = false;
        if (preg_match('/^([A-Za-z ]{2,12}?)( \(PRO\))?:\s+(.+)$/', $item, $m) && isset($tags[$m[1]])) {
          $tag = $m[1];
          $pro = !empty($m[2]);
          $item = $m[3];
        }
        // the items of readme.txt go on after "New:" in lower case; in the list they start a line
        $item = function_exists('mb_substr') ? mb_strtoupper(mb_substr($item, 0, 1, 'UTF-8'), 'UTF-8') . mb_substr($item, 1, null, 'UTF-8') : ucfirst($item);
        $out[$last]['items'][] = ['tag' => $tag ? $tags[$tag] : '', 'key' => strtolower(str_replace(' ', '-', $tag)), 'pro' => $pro, 'text' => $item];
      } elseif ($out[$last]['summary'] === '' && !$out[$last]['items']) {
        $out[$last]['summary'] = $line;
      }
    }
    return $out;
  }
  /**
   * The state of the PRO licence for the top of the page: active with the days left, or ending.
   * @return array|null state, text, url
   */
  public function getLicense()
  {
    $module = framePts::_()->getModule('license');
    if (!$module || !method_exists($module, 'getModel') || !method_exists($module->getModel(), 'getLicenseInfo')) {
      return null;
    }
    $info = (array) $module->getModel()->getLicenseInfo();
    $state = isset($info['state']) ? (string) $info['state'] : '';
    $end = !empty($info['date_end']) ? strtotime((string) $info['date_end']) : 0;
    $days = $end ? max(0, (int) round(($end - strtotime(date('Y-m-d'))) / DAY_IN_SECONDS)) : null;
    return [
      'state' => $state,
      /* translators: %d: days to the end of the PRO license */
      'text' => $days !== null ? sprintf(_n('PRO active · %d day left', 'PRO active · %d days left', $days, 'pricing-table-by-supsystic'), $days) : __('PRO active', 'pricing-table-by-supsystic'),
      'url' => framePts::_()->getModule('options')->getTabUrl('license'),
    ];
  }
  /**
   * How many tables the site has (the user's tables, not the templates).
   * @return array
   */
  public function getCounts()
  {
    global $wpdb;
    return ['tables' => (int) $wpdb->get_var("SELECT COUNT(*) FROM {$wpdb->prefix}pts_tables WHERE original_id != 0")];
  }
  /**
   * The tables saved last (supsystic_promoPts::TOUCHED, written on every save), then the newest ones: name, when, the
   * builder and the address of its live picture.
   * @param int $limit
   * @return array
   */
  public function getRecent($limit)
  {
    global $wpdb;
    $touched = get_option(supsystic_promoPts::TOUCHED, []);
    $touched = is_array($touched) ? $touched : [];
    arsort($touched);
    $ids = array_slice(array_map('intval', array_keys($touched)), 0, 20);
    $rows = [];
    if ($ids) {
      $in = implode(',', $ids);
      foreach ((array) $wpdb->get_results("SELECT id, label, date_created FROM {$wpdb->prefix}pts_tables WHERE original_id != 0 AND id IN ({$in})", ARRAY_A) as $r) {
        $rows[(int) $r['id']] = $r;
      }
    }
    $out = [];
    foreach ($ids as $id) {
      if (isset($rows[$id]) && count($out) < $limit) {
        $out[$id] = $rows[$id] + ['time' => (int) $touched[$id]];
      }
    }
    if (count($out) < $limit) {
      $more = (array) $wpdb->get_results($wpdb->prepare("SELECT id, label, date_created FROM {$wpdb->prefix}pts_tables WHERE original_id != 0 ORDER BY id DESC LIMIT %d", $limit + count($out)), ARRAY_A);
      foreach ($more as $r) {
        if (!isset($out[(int) $r['id']]) && count($out) < $limit) {
          $out[(int) $r['id']] = $r + ['time' => (int) strtotime((string) $r['date_created'])];
        }
      }
    }
    $options = framePts::_()->getModule('options');
    $thumb = class_exists('tablesPts') && method_exists('tablesPts', 'thumbUrl') ? tablesPts::thumbUrl() : '';
    $res = [];
    foreach ($out as $id => $r) {
      $res[] = [
        'id' => $id,
        'title' => html_entity_decode((string) $r['label'], ENT_QUOTES, 'UTF-8'),
        /* translators: %s: how long ago, e.g. 2 hours */
        'when' => $r['time'] > 0 ? sprintf(__('%s ago', 'pricing-table-by-supsystic'), human_time_diff($r['time'], time())) : '',
        'edit' => $options->getTabUrl('tables_edit') . '&id=' . $id,
        'thumb' => $thumb ? str_replace('__ID__', (string) $id, $thumb) : '',
      ];
    }
    return $res;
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
