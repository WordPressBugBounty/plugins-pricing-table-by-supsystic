<?php
/**
 * Pricing Tables: backups of the tables (Settings › Backup), as Photo Gallery's (spec
 * _work/fix/shared/BACKUP-EXPORT-IMPORT-SPEC.md).
 *
 * - "Before 1.15.0": the copy made once by the update to the new builder (installerPts::update before anything
 *   changes, or PRO 1.9.0 when PRO is updated first): {prefix}pts_tables_backup_115 + option pts_tables_backup. It is
 *   never changed, only read (Download, Restore) or deleted (then never made again).
 * - Manual ("Create backup"), "Before restore" (made by every Restore) and "Uploaded" backups: at most 5 together,
 *   each a copy table {prefix}pts_bak_<token> of pts_tables and, with PRO, {prefix}pts_bak_<token>_s of pts_stats,
 *   listed in the option pts_backups (not autoloaded). Tokens are random; an unknown token is refused.
 * - Download: a POST form that streams .json.gz (no file on disk, no address). Upload never applies anything: it
 *   checks the file and adds it to the list. Restore applies a backup in one atomic RENAME, after a "Before restore"
 *   backup of what is there now; an uploaded backup goes through the cleaning of a normal save in the builder and the
 *   supsystic.com rule of the update.
 * - Everything only for a user who may manage the site, POST only, a nonce of its own for each action
 *   (pts_backup_create|download|upload|restore|delete), admin-post.php only (no nopriv, no REST).
 * - Options in a backup: only plugin_language and disable_autosave of pts_opts_data (no licence, no access roles).
 * - The uninstall removes every backup.
 */
class backupPts
{
  const OPTION = 'pts_tables_backup';
  const LIST_OPTION = 'pts_backups';
  const AUTO_TOKEN = 'pts_backup_auto_token';
  const AUTO_SIZE = 'pts_backup_auto_size';
  /** How the size of a listed backup was counted: 2 = dataSize(); older records are counted again when shown */
  const SIZE_V = 2;
  const VERSION = '1.15.0';
  const FORMAT = 1;
  const SLUG = 'pricing-table-by-supsystic';
  const MAX = 5;
  const MAX_FILE = 67108864; // 64 MB
  const MAX_JSON = 268435456; // 256 MB once unpacked
  /** The plugin's tables in a backup: their columns and checks (nothing of a file is used as a name) */
  const COLUMNS = [
    'pts_tables' => ['id' => 'id', 'unique_id' => 'uid', 'label' => 's128', 'original_id' => 'int', 'params' => 'params', 'html' => 'html', 'css' => 'css', 'img' => 's64n', 'sort_order' => 'int', 'is_base' => 'bit', 'is_pro' => 'bit', 'date_created' => 'datetime'],
    'pts_stats' => ['table_id' => 'int', 'plan' => 'int', 'day' => 'date', 'views' => 'int', 'clicks' => 'int'],
  ];
  /** The settings a backup takes (keys of pts_opts_data) */
  const OPTION_KEYS = ['plugin_language', 'disable_autosave'];

  // ---------------------------------------------------------------- names and lookups
  public static function src()
  {
    global $wpdb;
    return $wpdb->prefix . 'pts_tables';
  }
  public static function dst()
  {
    global $wpdb;
    return $wpdb->prefix . 'pts_tables_backup_115';
  }
  private static function stats()
  {
    global $wpdb;
    return $wpdb->prefix . 'pts_stats';
  }
  private static function exists($table)
  {
    global $wpdb;
    return $wpdb->get_var($wpdb->prepare('SHOW TABLES LIKE %s', $wpdb->esc_like($table))) === $table;
  }
  private static function checksum($table)
  {
    global $wpdb;
    $r = $wpdb->get_row("CHECKSUM TABLE `{$table}`", ARRAY_A);
    return is_array($r) && isset($r['Checksum']) ? (string) $r['Checksum'] : '';
  }
  /**
   * The size of the data of a backup: the bytes of every value in its rows (the known columns), of its statistics and
   * of its settings. The same data gives the same number (the pages the database server keeps for a table do not
   * count: fresh copies showed 32 KB, older ones several MB, for the same tables).
   */
  private static function dataSize($table, $statsTable = '', $options = [])
  {
    global $wpdb;
    $n = 0;
    foreach ([[$table, 'pts_tables'], [$statsTable, 'pts_stats']] as $x) {
      if (!$x[0] || !self::exists($x[0])) {
        continue;
      }
      $has = (array) $wpdb->get_col("SHOW COLUMNS FROM `{$x[0]}`");
      $cols = array_values(array_intersect(array_keys(self::COLUMNS[$x[1]]), $has));
      if (!$cols) {
        continue;
      }
      $sum = implode(' + ', array_map(function ($c) {
        return 'COALESCE(LENGTH(`' . $c . '`), 0)';
      }, $cols));
      $n += (int) $wpdb->get_var("SELECT COALESCE(SUM({$sum}), 0) FROM `{$x[0]}`");
    }
    return $n + ($options ? strlen((string) wp_json_encode($options)) : 0);
  }
  /** The size of the automatic backup: counted once for its copy (option pts_backup_auto_size, not autoloaded) */
  private static function autoSize(array $auto)
  {
    $c = get_option(self::AUTO_SIZE);
    $key = (string) $auto['table'] . '|' . (string) (isset($auto['checksum']) ? $auto['checksum'] : '') . '|' . (int) $auto['rows'];
    if (is_array($c) && isset($c['key'], $c['size']) && $c['key'] === $key) {
      return (int) $c['size'];
    }
    $size = self::dataSize($auto['table']);
    update_option(self::AUTO_SIZE, ['key' => $key, 'size' => $size], false);
    return $size;
  }
  private static function token()
  {
    return strtolower(wp_generate_password(20, false, false));
  }
  private static function copyName($token, $stats = false)
  {
    global $wpdb;
    return $wpdb->prefix . 'pts_bak_' . $token . ($stats ? '_s' : '');
  }
  /** The automatic backup as it is: null (none), ['deleted' => …] or the record of the copy (only when its table is there) */
  public static function info()
  {
    $o = get_option(self::OPTION);
    if (!is_array($o)) {
      return null;
    }
    if (!empty($o['deleted'])) {
      return $o;
    }
    return !empty($o['table']) && self::exists($o['table']) ? $o : null;
  }
  private static function autoToken()
  {
    $t = get_option(self::AUTO_TOKEN);
    if (!is_string($t) || !preg_match('/^[a-z0-9]{20}$/', $t)) {
      $t = self::token();
      update_option(self::AUTO_TOKEN, $t, false);
    }
    return $t;
  }
  private static function listed()
  {
    $l = get_option(self::LIST_OPTION);
    return is_array($l) ? $l : [];
  }
  private static function saveList(array $l)
  {
    update_option(self::LIST_OPTION, $l, false);
  }
  /**
   * Every backup, newest first: token => [kind auto|manual|restore|uploaded, created (GMT), source, size, rows, stats,
   * table, stats_table, options]
   */
  public static function all()
  {
    $out = [];
    $list = self::listed();
    $resized = false;
    foreach ($list as $token => $b) {
      if (is_array($b) && !empty($b['table']) && self::exists($b['table'])) {
        if (!isset($b['sz']) || (int) $b['sz'] !== self::SIZE_V) {
          // a size counted the old way (the pages of the tables): counted again from the data, once
          $b['size'] = self::dataSize($b['table'], isset($b['stats_table']) ? (string) $b['stats_table'] : '', isset($b['options']) ? $b['options'] : []);
          $b['sz'] = self::SIZE_V;
          $list[$token] = $b;
          $resized = true;
        }
        $out[$token] = $b;
      }
    }
    if ($resized) {
      self::saveList($list);
    }
    uasort($out, function ($a, $b) {
      return strcmp((string) $b['created'], (string) $a['created']);
    });
    $auto = self::info();
    if ($auto && empty($auto['deleted'])) {
      $out[self::autoToken()] = ['kind' => 'auto', 'created' => (string) $auto['date'], 'source' => '', 'size' => self::autoSize($auto), 'rows' => (int) $auto['rows'], 'stats' => 0, 'table' => $auto['table'], 'stats_table' => '', 'options' => []];
    }
    return $out;
  }
  private static function get($token)
  {
    if (!is_string($token) || !preg_match('/^[a-z0-9]{20}$/D', $token)) {
      return null;
    }
    $all = self::all();
    return isset($all[$token]) ? $all[$token] : null;
  }
  private static function countManual()
  {
    $n = 0;
    foreach (self::all() as $b) {
      if ($b['kind'] !== 'auto') {
        $n++;
      }
    }
    return $n;
  }

  // ---------------------------------------------------------------- the automatic backup (update)
  /**
   * Make the copy (once): before the update from $from (below 1.15.0) changes anything
   * @return bool whether a copy exists now
   */
  public static function make($from = '', $by = '')
  {
    global $wpdb;
    if (get_option(self::OPTION)) {
      return true;
    }
    $src = self::src();
    $dst = self::dst();
    if (!self::exists($src)) {
      return false;
    }
    $rows = (int) $wpdb->get_var("SELECT COUNT(*) FROM `{$src}`");
    if (!self::exists($dst)) {
      $wpdb->query("CREATE TABLE `{$dst}` LIKE `{$src}`");
      $wpdb->query("INSERT INTO `{$dst}` SELECT * FROM `{$src}`");
    }
    $copied = self::exists($dst) ? (int) $wpdb->get_var("SELECT COUNT(*) FROM `{$dst}`") : 0;
    if ($copied < $rows || $copied === 0) {
      return false; // not marked: tried again on the next load
    }
    update_option(self::OPTION, [
      'table' => $dst,
      'rows' => $copied,
      'checksum' => self::checksum($dst),
      'from' => (string) $from,
      'by' => $by !== '' ? $by : 'free ' . (defined('PTS_VERSION') ? PTS_VERSION : ''),
      'date' => gmdate('Y-m-d H:i:s'),
    ], false);
    return true;
  }

  // ---------------------------------------------------------------- the settings a backup takes
  private static function optionsNow()
  {
    $o = get_option((defined('PTS_CODE') ? PTS_CODE : 'pts') . '_opts_data');
    $out = [];
    foreach (self::OPTION_KEYS as $k) {
      if (is_array($o) && isset($o[$k]['value']) && is_scalar($o[$k]['value'])) {
        $out[$k] = (string) $o[$k]['value'];
      }
    }
    return $out;
  }
  private static function cleanOptions($in)
  {
    $out = [];
    if (!is_array($in)) {
      return $out;
    }
    if (isset($in['plugin_language']) && is_string($in['plugin_language']) && ($in['plugin_language'] === '' || preg_match('/^[a-z]{2,3}(?:_[A-Z]{2})?(?:_[a-z0-9]+)?$/', $in['plugin_language']))) {
      $out['plugin_language'] = $in['plugin_language'];
    }
    if (isset($in['disable_autosave']) && in_array((string) $in['disable_autosave'], ['0', '1'], true)) {
      $out['disable_autosave'] = (string) $in['disable_autosave'];
    }
    return $out;
  }
  private static function applyOptions($in)
  {
    $in = self::cleanOptions($in);
    if (!$in) {
      return;
    }
    $name = (defined('PTS_CODE') ? PTS_CODE : 'pts') . '_opts_data';
    $o = get_option($name);
    $o = is_array($o) ? $o : [];
    foreach ($in as $k => $v) {
      $o[$k] = ['value' => $v, 'changed_on' => time()];
    }
    update_option($name, $o);
  }

  // ---------------------------------------------------------------- create, delete
  /**
   * A backup of the tables as they are now
   * @return string|WP_Error the token
   */
  private static function create($kind = 'manual')
  {
    global $wpdb;
    if (self::countManual() >= self::MAX) {
      return new WP_Error('full', sprintf(
        /* translators: %d: the number of backups kept at most */
        __('There are %d backups already: delete one first.', 'pricing-table-by-supsystic'),
        self::MAX,
      ));
    }
    $src = self::src();
    if (!self::exists($src)) {
      return new WP_Error('none', __('There are no tables to back up.', 'pricing-table-by-supsystic'));
    }
    $token = self::token();
    $t = self::copyName($token);
    $wpdb->query("CREATE TABLE `{$t}` LIKE `{$src}`");
    $wpdb->query("INSERT INTO `{$t}` SELECT * FROM `{$src}`");
    $rows = (int) $wpdb->get_var("SELECT COUNT(*) FROM `{$src}`");
    if (!self::exists($t) || (int) $wpdb->get_var("SELECT COUNT(*) FROM `{$t}`") !== $rows) {
      $wpdb->query("DROP TABLE IF EXISTS `{$t}`");
      return new WP_Error('copy', __('The backup could not be made.', 'pricing-table-by-supsystic'));
    }
    $st = '';
    $statsRows = 0;
    if (self::exists(self::stats())) {
      $st = self::copyName($token, true);
      $wpdb->query("CREATE TABLE `{$st}` LIKE `" . self::stats() . '`');
      $wpdb->query("INSERT INTO `{$st}` SELECT * FROM `" . self::stats() . '`');
      $statsRows = (int) $wpdb->get_var("SELECT COUNT(*) FROM `{$st}`");
    }
    $l = self::listed();
    $opts = self::optionsNow();
    $l[$token] = ['kind' => $kind, 'created' => gmdate('Y-m-d H:i:s'), 'source' => '', 'size' => self::dataSize($t, $st, $opts), 'sz' => self::SIZE_V, 'rows' => $rows, 'stats' => $statsRows, 'table' => $t, 'stats_table' => $st, 'options' => $opts, 'checksum' => self::checksum($t)];
    self::saveList($l);
    return $token;
  }
  private static function remove($token)
  {
    global $wpdb;
    $b = self::get($token);
    if (!$b) {
      return false;
    }
    if ($b['kind'] === 'auto') {
      $wpdb->query('DROP TABLE IF EXISTS `' . self::dst() . '`');
      update_option(self::OPTION, ['deleted' => gmdate('Y-m-d H:i:s')], false);
      return true;
    }
    $wpdb->query('DROP TABLE IF EXISTS `' . $b['table'] . '`');
    if (!empty($b['stats_table'])) {
      $wpdb->query('DROP TABLE IF EXISTS `' . $b['stats_table'] . '`');
    }
    $l = self::listed();
    unset($l[$token]);
    self::saveList($l);
    return true;
  }
  /** Delete the automatic backup (kept for the older code paths): its table goes and it is never made again */
  public static function delete()
  {
    global $wpdb;
    $wpdb->query('DROP TABLE IF EXISTS `' . self::dst() . '`');
    update_option(self::OPTION, ['deleted' => gmdate('Y-m-d H:i:s')], false);
  }
  /** The uninstall: every backup and its records go */
  public static function drop()
  {
    global $wpdb;
    foreach (self::listed() as $b) {
      foreach (['table', 'stats_table'] as $k) {
        if (!empty($b[$k]) && strpos((string) $b[$k], $wpdb->prefix . 'pts_bak_') === 0) {
          $wpdb->query('DROP TABLE IF EXISTS `' . $b[$k] . '`');
        }
      }
    }
    $wpdb->query('DROP TABLE IF EXISTS `' . self::dst() . '`');
    delete_option(self::OPTION);
    delete_option(self::LIST_OPTION);
    delete_option(self::AUTO_TOKEN);
    delete_option(self::AUTO_SIZE);
  }

  // ---------------------------------------------------------------- restore
  /** One Restore at a time: a lock of the database server, free again when the request ends, however it ends */
  private static function lock()
  {
    global $wpdb;
    return (string) $wpdb->get_var($wpdb->prepare('SELECT GET_LOCK(%s, 0)', $wpdb->prefix . 'pts_backup_restore')) === '1';
  }
  private static function unlock()
  {
    global $wpdb;
    $wpdb->get_var($wpdb->prepare('SELECT RELEASE_LOCK(%s)', $wpdb->prefix . 'pts_backup_restore'));
  }
  /**
   * Restore a backup: the tables (and PRO's views and clicks when both are there) as in the backup, in one atomic
   * RENAME, after a "Before restore" backup of what is there now
   * @return true|WP_Error
   */
  private static function restore($token)
  {
    global $wpdb;
    $b = self::get($token);
    if (!$b) {
      return new WP_Error('none', __('There is no such backup.', 'pricing-table-by-supsystic'));
    }
    if ($b['kind'] === 'auto') {
      $auto = self::info();
      if ((int) $wpdb->get_var('SELECT COUNT(*) FROM `' . $b['table'] . '`') !== (int) $auto['rows'] || (!empty($auto['checksum']) && self::checksum($b['table']) !== (string) $auto['checksum'])) {
        return new WP_Error('changed', __('The backup is not the one that was made: nothing was changed.', 'pricing-table-by-supsystic'));
      }
    } elseif ((int) $wpdb->get_var('SELECT COUNT(*) FROM `' . $b['table'] . '`') !== (int) $b['rows'] || (!empty($b['checksum']) && self::checksum($b['table']) !== (string) $b['checksum'])) {
      return new WP_Error('changed', __('The backup is not the one that was made: nothing was changed.', 'pricing-table-by-supsystic'));
    }
    if (!self::lock()) {
      return new WP_Error('busy', __('Another restore is running. Try again in a minute.', 'pricing-table-by-supsystic'));
    }
    try {
      // what is there now, so this Restore can be undone
      $before = self::create('restore');
      if (is_wp_error($before)) {
        return $before;
      }
      $src = self::src();
      $tmp = $wpdb->prefix . 'pts_tables_restore';
      $old = $wpdb->prefix . 'pts_tables_replaced';
      $wpdb->query("DROP TABLE IF EXISTS `{$tmp}`");
      $wpdb->query("CREATE TABLE `{$tmp}` LIKE `{$src}`");
      if ($b['kind'] === 'uploaded' && empty($b['signed'])) {
        // a file of another site: row by row, as a save in the builder stores it
        $model = framePts::_()->getModule('tables')->getModel();
        $rows = $wpdb->get_results('SELECT * FROM `' . $b['table'] . '` ORDER BY id', ARRAY_A);
        foreach ((array) $rows as $r) {
          if ($wpdb->insert($tmp, $model->rowFromBackupFile($r)) === false) {
            $wpdb->query("DROP TABLE IF EXISTS `{$tmp}`");
            return new WP_Error('copy', __('The copy of the backup could not be made: nothing was changed.', 'pricing-table-by-supsystic'));
          }
        }
      } else {
        $wpdb->query("INSERT INTO `{$tmp}` SELECT * FROM `" . $b['table'] . '`');
        if ($b['kind'] === 'uploaded') {
          // a file this site made: as it was, without links to supsystic.com (the rule of the update)
          $wpdb->query("UPDATE `{$tmp}` SET html = REPLACE(html, 'https://supsystic.com/', '#') WHERE html LIKE '%https://supsystic.com/%'");
        }
      }
      if ((int) $wpdb->get_var("SELECT COUNT(*) FROM `{$tmp}`") !== (int) $b['rows']) {
        $wpdb->query("DROP TABLE IF EXISTS `{$tmp}`");
        return new WP_Error('copy', __('The copy of the backup could not be made: nothing was changed.', 'pricing-table-by-supsystic'));
      }
      $renames = ["`{$src}` TO `{$old}`", "`{$tmp}` TO `{$src}`"];
      $stats = self::stats();
      $stmp = $wpdb->prefix . 'pts_stats_restore';
      $sold = $wpdb->prefix . 'pts_stats_replaced';
      $withStats = !empty($b['stats_table']) && self::exists($b['stats_table']) && self::exists($stats);
      if ($withStats) {
        $wpdb->query("DROP TABLE IF EXISTS `{$stmp}`");
        $wpdb->query("CREATE TABLE `{$stmp}` LIKE `{$stats}`");
        $wpdb->query("INSERT INTO `{$stmp}` (table_id, plan, day, views, clicks) SELECT table_id, plan, day, views, clicks FROM `" . $b['stats_table'] . '`');
        $renames[] = "`{$stats}` TO `{$sold}`";
        $renames[] = "`{$stmp}` TO `{$stats}`";
      }
      // the numbers given since the backup are not given again
      $status = $wpdb->get_row($wpdb->prepare('SHOW TABLE STATUS LIKE %s', $src), ARRAY_A);
      $next = max(isset($status['Auto_increment']) ? (int) $status['Auto_increment'] : 0, (int) $wpdb->get_var("SELECT MAX(id) FROM `{$src}`") + 1, (int) $wpdb->get_var("SELECT MAX(id) FROM `{$tmp}`") + 1);
      $wpdb->query("DROP TABLE IF EXISTS `{$old}`");
      $wpdb->query("DROP TABLE IF EXISTS `{$sold}`");
      if ($wpdb->query('RENAME TABLE ' . implode(', ', $renames)) === false) {
        $wpdb->query("DROP TABLE IF EXISTS `{$tmp}`");
        $wpdb->query("DROP TABLE IF EXISTS `{$stmp}`");
        return new WP_Error('swap', __('The tables could not be swapped: nothing was changed.', 'pricing-table-by-supsystic'));
      }
      $wpdb->query("ALTER TABLE `{$src}` AUTO_INCREMENT = " . (int) $next);
      $wpdb->query("DROP TABLE IF EXISTS `{$old}`");
      $wpdb->query("DROP TABLE IF EXISTS `{$sold}`");
      self::applyOptions(isset($b['options']) ? $b['options'] : []);
      wp_cache_flush();
      return true;
    } finally {
      self::unlock();
    }
  }
  /** The automatic backup back (kept for the older code paths) */
  public static function restoreAuto()
  {
    $r = self::restore(self::autoToken());
    return $r === true ? true : $r->get_error_message();
  }

  // ---------------------------------------------------------------- download
  private static function rowsOf($table)
  {
    global $wpdb;
    return $table && self::exists($table) ? (array) $wpdb->get_results("SELECT * FROM `{$table}`", ARRAY_A) : [];
  }
  private static function payloadOf(array $b)
  {
    $tables = ['pts_tables' => []];
    foreach (self::rowsOf($b['table']) as $r) {
      $tables['pts_tables'][] = self::onlyColumns($r, 'pts_tables');
    }
    if (!empty($b['stats_table'])) {
      $tables['pts_stats'] = [];
      foreach (self::rowsOf($b['stats_table']) as $r) {
        $tables['pts_stats'][] = self::onlyColumns($r, 'pts_stats');
      }
    }
    return ['tables' => $tables, 'options' => self::cleanOptions(isset($b['options']) ? $b['options'] : [])];
  }
  /** A row with the known columns only, every value a string (or null) */
  public static function onlyColumns($row, $table)
  {
    $out = [];
    foreach (array_keys(self::COLUMNS[$table]) as $c) {
      $out[$c] = isset($row[$c]) ? (string) $row[$c] : null;
    }
    return $out;
  }
  private static function hash(array $payload)
  {
    return hash('sha256', (string) wp_json_encode($payload, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE));
  }
  /** The mark of a file this site made itself (its own salt and address): such a file is restored as it was */
  private static function sign($sha)
  {
    return hash_hmac('sha256', self::SLUG . '|' . home_url() . '|' . $sha, wp_salt('auth'));
  }
  private static function download($token)
  {
    $b = self::get($token);
    if (!$b) {
      return false;
    }
    $payload = self::payloadOf($b);
    $sha = self::hash($payload);
    $host = (string) wp_parse_url(home_url(), PHP_URL_HOST);
    $doc = [
      'plugin' => self::SLUG,
      'format' => self::FORMAT,
      'plugin_version' => defined('PTS_VERSION') ? PTS_VERSION : '',
      'pro_version' => defined('PTS_PRO_VERSION') ? PTS_PRO_VERSION : null,
      'created' => gmdate('Y-m-d\\TH:i:s\\Z', strtotime((string) $b['created'] . ' UTC')),
      'site' => home_url(),
      'counts' => ['tables' => count($payload['tables']['pts_tables']), 'stats' => isset($payload['tables']['pts_stats']) ? count($payload['tables']['pts_stats']) : 0],
      'sha256' => $sha,
      'sig' => self::sign($sha),
      'payload' => $payload,
    ];
    $gz = gzencode((string) wp_json_encode($doc, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE), 6);
    $name = self::SLUG . '-backup-' . preg_replace('/[^a-z0-9.-]/i', '', $host) . '-' . gmdate('Ymd-Hi', strtotime((string) $b['created'] . ' UTC')) . '.json.gz';
    nocache_headers();
    header('Content-Type: application/gzip');
    header('Content-Disposition: attachment; filename="' . $name . '"');
    header('Content-Length: ' . strlen($gz));
    header('Cache-Control: no-store, no-cache, must-revalidate, max-age=0');
    header('X-Content-Type-Options: nosniff');
    echo $gz; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- a file download
    return true;
  }

  // ---------------------------------------------------------------- upload (checks only, applies nothing)
  /** Settings of a table from a file: base64 of a serialized array without any object, else null */
  private static function decodeParams($v)
  {
    if ($v === '') {
      return [];
    }
    $raw = base64_decode($v, true);
    if ($raw === false) {
      return null;
    }
    $data = @unserialize($raw, ['allowed_classes' => false]);
    if ($data === false && $raw !== 'b:0;') {
      return null;
    }
    if (!is_array($data) || self::hasObject($data)) {
      return null;
    }
    return $data;
  }
  private static function hasObject($v)
  {
    if (is_object($v)) {
      return true;
    }
    if (is_array($v)) {
      foreach ($v as $x) {
        if (self::hasObject($x)) {
          return true;
        }
      }
    }
    return false;
  }
  private static function valueOk($type, $v)
  {
    if ($type === 's64n' && $v === null) {
      return true;
    }
    if (!is_string($v)) {
      return false;
    }
    switch ($type) {
      case 'id':
        return ctype_digit($v) && strlen($v) <= 10 && (int) $v >= 1 && (int) $v <= 2147483647;
      case 'int':
        return preg_match('/^\\d{1,10}$/', $v) && (int) $v <= 4294967295;
      case 'bit':
        return $v === '0' || $v === '1';
      case 'uid':
        return preg_match('/^[A-Za-z0-9_-]{0,8}$/', $v) === 1;
      case 's128':
        return strlen($v) <= 512 && mb_strlen($v) <= 128;
      case 's64n':
        return preg_match('/^[\\w.-]{0,64}$/', $v) === 1;
      case 'params':
        return strlen($v) <= 16777215 && self::decodeParams($v) !== null;
      case 'html':
        return strlen($v) <= 16777215;
      case 'css':
        return strlen($v) <= 65535;
      case 'datetime':
        return preg_match('/^\\d{4}-\\d{2}-\\d{2} \\d{2}:\\d{2}:\\d{2}$/', $v) === 1;
      case 'date':
        return preg_match('/^\\d{4}-\\d{2}-\\d{2}$/', $v) === 1;
    }
    return false;
  }
  /** How much text a file may unpack to here: 256 MB, or less when the memory of PHP is less */
  private static function maxText()
  {
    $max = self::MAX_JSON;
    $limit = function_exists('wp_convert_hr_to_bytes') ? wp_convert_hr_to_bytes((string) ini_get('memory_limit')) : -1;
    if ($limit > 0) {
      // the text, the array json_decode makes of it and the rows written from it
      $max = min($max, (int) (($limit - memory_get_usage()) / 5));
    }
    return max(0, $max);
  }
  /** The text of an uploaded file: .json, or .json.gz unpacked in small steps up to maxText() */
  private static function readUpload(array $f)
  {
    if (!isset($f['error'], $f['tmp_name'], $f['size']) || (int) $f['error'] !== UPLOAD_ERR_OK || !is_uploaded_file($f['tmp_name'])) {
      $big = isset($f['error']) && in_array((int) $f['error'], [UPLOAD_ERR_INI_SIZE, UPLOAD_ERR_FORM_SIZE], true);
      return $big ? new WP_Error('size', __('The file is too big.', 'pricing-table-by-supsystic')) : new WP_Error('file', __('The file did not arrive. Try again.', 'pricing-table-by-supsystic'));
    }
    $size = (int) filesize($f['tmp_name']);
    if ($size > min(self::MAX_FILE, (int) wp_max_upload_size())) {
      return new WP_Error('size', __('The file is too big.', 'pricing-table-by-supsystic'));
    }
    $max = self::maxText();
    $fh = fopen($f['tmp_name'], 'rb');
    if (!$fh || $size === 0) {
      return new WP_Error('file', __('The file is empty.', 'pricing-table-by-supsystic'));
    }
    $head = (string) fread($fh, 2);
    $out = $head;
    if ($head === "\x1f\x8b") {
      if (!function_exists('inflate_init')) {
        fclose($fh);
        return new WP_Error('gz', __('This server cannot unpack .gz files: upload the .json file.', 'pricing-table-by-supsystic'));
      }
      $ctx = inflate_init(ZLIB_ENCODING_GZIP);
      $out = @inflate_add($ctx, $head, ZLIB_SYNC_FLUSH);
      // 4 KB at a time: one step unpacks to 4 MB at most (deflate packs 1032 to 1 at best)
      while ($out !== false && !feof($fh)) {
        $part = @inflate_add($ctx, (string) fread($fh, 4096), ZLIB_SYNC_FLUSH);
        if ($part === false) {
          $out = false;
          break;
        }
        $out .= $part;
        if (strlen($out) > $max) {
          fclose($fh);
          return new WP_Error('size', __('The file is too big.', 'pricing-table-by-supsystic'));
        }
      }
      fclose($fh);
      if ($out === false) {
        return new WP_Error('bad', __('This is not a backup of Pricing Tables, or it is damaged: nothing was added.', 'pricing-table-by-supsystic'));
      }
      return $out;
    }
    if ($size > $max) {
      fclose($fh);
      return new WP_Error('size', __('The file is too big.', 'pricing-table-by-supsystic'));
    }
    $out .= (string) stream_get_contents($fh);
    fclose($fh);
    return $out;
  }
  /**
   * Check a file and add it to the list as "Uploaded"; nothing of the tables changes
   * @return string|WP_Error the token
   */
  private static function upload(array $f)
  {
    global $wpdb;
    if (self::countManual() >= self::MAX) {
      return new WP_Error('full', sprintf(
        /* translators: %d: the number of backups kept at most */
        __('There are %d backups already: delete one first.', 'pricing-table-by-supsystic'),
        self::MAX,
      ));
    }
    $text = self::readUpload($f);
    if (is_wp_error($text)) {
      return $text;
    }
    $bad = new WP_Error('bad', __('This is not a backup of Pricing Tables, or it is damaged: nothing was added.', 'pricing-table-by-supsystic'));
    try {
      $doc = json_decode($text, true, 512, JSON_THROW_ON_ERROR);
    } catch (Exception $e) {
      return $bad;
    }
    unset($text);
    if (!is_array($doc) || !isset($doc['plugin'], $doc['format'], $doc['sha256'], $doc['payload']) || $doc['plugin'] !== self::SLUG || !is_int($doc['format']) || !is_string($doc['sha256']) || !is_array($doc['payload'])) {
      return $bad;
    }
    if ($doc['format'] > self::FORMAT) {
      return new WP_Error('newer', __('This backup was made by a newer version of the plugin: update the plugin first.', 'pricing-table-by-supsystic'));
    }
    if ($doc['format'] !== self::FORMAT) {
      return $bad;
    }
    $p = $doc['payload'];
    if (!isset($p['tables']) || !is_array($p['tables']) || !isset($p['tables']['pts_tables']) || !is_array($p['tables']['pts_tables']) || !hash_equals(self::hash($p), $doc['sha256'])) {
      return $bad;
    }
    foreach (array_keys($p) as $k) {
      if (!in_array($k, ['tables', 'options'], true)) {
        return $bad;
      }
    }
    // the known tables and columns only; every value checked
    foreach ($p['tables'] as $name => $rows) {
      if (!is_string($name) || !isset(self::COLUMNS[$name]) || !is_array($rows) || count($rows) > ($name === 'pts_tables' ? 20000 : 2000000)) {
        return $bad;
      }
      $cols = self::COLUMNS[$name];
      $ids = [];
      foreach ($rows as $r) {
        if (!is_array($r) || array_diff(array_keys($r), array_keys($cols)) || array_diff(array_keys($cols), array_keys($r))) {
          return $bad;
        }
        foreach ($cols as $c => $type) {
          if (!self::valueOk($type, $r[$c])) {
            return $bad;
          }
        }
        if ($name === 'pts_tables') {
          if (isset($ids[$r['id']])) {
            return $bad;
          }
          $ids[$r['id']] = 1;
        }
      }
    }
    if (!count($p['tables']['pts_tables'])) {
      return $bad;
    }
    // into copy tables; table and column names are ours, the values go through prepared inserts
    $token = self::token();
    $t = self::copyName($token);
    $wpdb->query("CREATE TABLE `{$t}` LIKE `" . self::src() . '`');
    $st = '';
    if (!empty($p['tables']['pts_stats'])) {
      $st = self::copyName($token, true);
      $wpdb->query("CREATE TABLE `{$st}` (table_id int(11) unsigned NOT NULL, plan smallint(5) unsigned NOT NULL, day date NOT NULL, views int(11) unsigned NOT NULL DEFAULT 0, clicks int(11) unsigned NOT NULL DEFAULT 0, PRIMARY KEY (table_id,day,plan)) " . $wpdb->get_charset_collate());
    }
    $fail = false;
    foreach ($p['tables']['pts_tables'] as $r) {
      $row = self::onlyColumns($r, 'pts_tables');
      if ($wpdb->insert($t, $row, ['%d', '%s', '%s', '%d', '%s', '%s', '%s', '%s', '%d', '%d', '%d', '%s']) === false) {
        $fail = true;
        break;
      }
    }
    if (!$fail && $st) {
      foreach ($p['tables']['pts_stats'] as $r) {
        if ($wpdb->insert($st, self::onlyColumns($r, 'pts_stats'), ['%d', '%d', '%s', '%d', '%d']) === false) {
          $fail = true;
          break;
        }
      }
    }
    $rows = (int) $wpdb->get_var("SELECT COUNT(*) FROM `{$t}`");
    if ($fail || $rows !== count($p['tables']['pts_tables'])) {
      $wpdb->query("DROP TABLE IF EXISTS `{$t}`");
      if ($st) {
        $wpdb->query("DROP TABLE IF EXISTS `{$st}`");
      }
      return new WP_Error('copy', __('The backup could not be added.', 'pricing-table-by-supsystic'));
    }
    $site = isset($doc['site']) && is_string($doc['site']) ? (string) wp_parse_url($doc['site'], PHP_URL_HOST) : '';
    $l = self::listed();
    $signed = isset($doc['sig']) && is_string($doc['sig']) && hash_equals(self::sign($doc['sha256']), $doc['sig']);
    $opts = self::cleanOptions(isset($p['options']) ? $p['options'] : []);
    $l[$token] = ['kind' => 'uploaded', 'signed' => $signed, 'created' => gmdate('Y-m-d H:i:s'), 'source' => preg_replace('/[^a-z0-9.-]/i', '', $site), 'size' => self::dataSize($t, $st, $opts), 'sz' => self::SIZE_V, 'rows' => $rows, 'stats' => $st ? (int) $wpdb->get_var("SELECT COUNT(*) FROM `{$st}`") : 0, 'table' => $t, 'stats_table' => $st, 'options' => $opts, 'checksum' => self::checksum($t)];
    self::saveList($l);
    return $token;
  }

  // ---------------------------------------------------------------- the requests (admin-post.php, POST, nonce, manage_options)
  /** Every action: only POST, only a user who may manage the site, its own nonce */
  private static function guard($action)
  {
    wp_raise_memory_limit('admin');
    if (!isset($_SERVER['REQUEST_METHOD']) || strtoupper((string) $_SERVER['REQUEST_METHOD']) !== 'POST' || !current_user_can('manage_options')) {
      wp_die(esc_html__('Sorry, you are not allowed to do this.', 'pricing-table-by-supsystic'), 403);
    }
    if (!isset($_POST['_wpnonce']) || !wp_verify_nonce(sanitize_text_field(wp_unslash($_POST['_wpnonce'])), 'pts_backup_' . $action)) {
      wp_die(esc_html__('Sorry, you are not allowed to do this.', 'pricing-table-by-supsystic'), 403);
    }
  }
  private static function postedToken()
  {
    // exactly a token of the list: nothing is made of anything else (no lowering, no trimming)
    $t = isset($_POST['pts_backup']) && is_string($_POST['pts_backup']) ? wp_unslash($_POST['pts_backup']) : '';
    if (!preg_match('/^[a-z0-9]{20}$/D', $t) || !self::get($t)) {
      wp_die(esc_html__('Sorry, you are not allowed to do this.', 'pricing-table-by-supsystic'), 403);
    }
    return $t;
  }
  private static function back($code, $error = '')
  {
    if ($error !== '') {
      set_transient('pts_backup_error_' . get_current_user_id(), $error, 120);
    }
    wp_safe_redirect(add_query_arg('pts_backup', $code, framePts::_()->getModule('options')->getTabUrl('settings')));
    exit;
  }
  public static function onCreate()
  {
    self::guard('create');
    $r = self::create('manual');
    is_wp_error($r) ? self::back('failed', $r->get_error_message()) : self::back('created');
  }
  public static function onDownload()
  {
    self::guard('download');
    self::download(self::postedToken());
    exit;
  }
  public static function onUpload()
  {
    // a file over post_max_size reaches PHP as an empty request (no nonce either): say so, do nothing
    if (empty($_POST) && empty($_FILES) && isset($_SERVER['CONTENT_LENGTH']) && (int) $_SERVER['CONTENT_LENGTH'] > 0 && isset($_SERVER['REQUEST_METHOD']) && strtoupper((string) $_SERVER['REQUEST_METHOD']) === 'POST' && current_user_can('manage_options')) {
      self::back('failed', __('The file is too big.', 'pricing-table-by-supsystic'));
    }
    self::guard('upload');
    $r = self::upload(isset($_FILES['pts_backup_file']) && is_array($_FILES['pts_backup_file']) ? $_FILES['pts_backup_file'] : []);
    is_wp_error($r) ? self::back('failed', $r->get_error_message()) : self::back('uploaded');
  }
  public static function onRestore()
  {
    self::guard('restore');
    $r = self::restore(self::postedToken());
    is_wp_error($r) ? self::back('failed', $r->get_error_message()) : self::back('restored');
  }
  public static function onDelete()
  {
    self::guard('delete');
    self::remove(self::postedToken());
    self::back('deleted');
  }

  // ---------------------------------------------------------------- Settings card
  private static function kindLabel(array $b)
  {
    switch ($b['kind']) {
      case 'auto':
        /* translators: %s: version */
        return sprintf(__('Before %s', 'pricing-table-by-supsystic'), self::VERSION);
      case 'restore':
        return __('Before restore', 'pricing-table-by-supsystic');
      case 'uploaded':
        /* translators: %s: the address of the site the backup comes from */
        return $b['source'] !== '' ? sprintf(__('Uploaded from %s', 'pricing-table-by-supsystic'), $b['source']) : __('Uploaded', 'pricing-table-by-supsystic');
    }
    return __('Manual', 'pricing-table-by-supsystic');
  }
  /** What a backup never takes: the PRO licence key (pts_opts_data license_*; the plugins keep no other key or password) */
  private static function keysNote()
  {
    return __('Backups don\'t include your licence key. After a restore on another site, enter it again.', 'pricing-table-by-supsystic');
  }
  /** The card of the Settings page ('' for a user who may not manage the site) */
  public static function card()
  {
    if (!current_user_can('manage_options')) {
      return '';
    }
    $all = self::all();
    $fmt = get_option('date_format') . ' ' . get_option('time_format');
    $note = '';
    $done = isset($_GET['pts_backup']) ? sanitize_key(wp_unslash($_GET['pts_backup'])) : '';
    $msgs = [
      'created' => __('The backup is made.', 'pricing-table-by-supsystic'),
      'uploaded' => __('The backup is added to the list. Nothing is changed until you restore it.', 'pricing-table-by-supsystic'),
      'restored' => __('The tables are back as they were in the backup.', 'pricing-table-by-supsystic'),
      'deleted' => __('The backup is deleted.', 'pricing-table-by-supsystic'),
    ];
    if (isset($msgs[$done])) {
      $note = '<p class="pts-backup-note is-ok">' . esc_html($msgs[$done]) . '</p>';
    } elseif ($done === 'failed') {
      $err = get_transient('pts_backup_error_' . get_current_user_id());
      $note = '<p class="pts-backup-note is-bad">' . esc_html($err ? $err : __('That did not work. Nothing was changed.', 'pricing-table-by-supsystic')) . '</p>';
    }
    $rows = '';
    foreach ($all as $token => $b) {
      $when = $b['created'] ? get_date_from_gmt($b['created'], $fmt) : '';
      $count = sprintf(
        /* translators: %d: number of tables */
        _n('%d table', '%d tables', (int) $b['rows'], 'pricing-table-by-supsystic'),
        (int) $b['rows'],
      );
      $rows .= '<li class="pts-backup-item">' .
        '<div class="pts-backup-what"><b>' . esc_html(self::kindLabel($b)) . '</b><span>' . esc_html($when . ' · ' . size_format((int) $b['size']) . ' · ' . $count) . '</span></div>' .
        '<div class="pts-backup-acts">' .
        '<button type="submit" form="pts-backup-download-' . esc_attr($token) . '" class="button">' . esc_html__('Download', 'pricing-table-by-supsystic') . '</button>' .
        '<button type="submit" form="pts-backup-restore-' . esc_attr($token) . '" class="button">' . esc_html__('Restore', 'pricing-table-by-supsystic') . '</button>' .
        '<button type="submit" form="pts-backup-delete-' . esc_attr($token) . '" class="button pts-backup-del">' . esc_html__('Delete', 'pricing-table-by-supsystic') . '</button>' .
        '</div></li>';
    }
    $full = self::countManual() >= self::MAX;
    return '<div class="pts-set-card pts-backup-card" data-pts-set-card="backup">' .
      '<div class="pts-set-card-head"><span class="pts-set-card-icon"><i class="fa fa-history" aria-hidden="true"></i></span><div>' .
      '<h3>' . esc_html__('Backup', 'pricing-table-by-supsystic') . '</h3>' .
      '<p>' . esc_html__('Copies of all your tables. Download one to move your tables to another site, then upload and restore it there.', 'pricing-table-by-supsystic') . '</p></div></div>' .
      '<p class="pts-backup-keys">' . esc_html(self::keysNote()) . '</p>' .
      $note .
      '<div class="pts-backup-top">' .
      '<button type="submit" form="pts-backup-create" class="button button-primary"' . ($full ? ' disabled title="' . esc_attr(sprintf(
        /* translators: %d: the number of backups kept at most */
        __('There are %d backups already: delete one first.', 'pricing-table-by-supsystic'),
        self::MAX,
      )) . '"' : '') . '>' . esc_html__('Create backup', 'pricing-table-by-supsystic') . '</button>' .
      // the file of Upload: a button of the plugin's look (the browser's own field speaks the browser's language)
      '<label class="button pts-backup-pick"><input type="file" class="pts-backup-input" name="pts_backup_file" form="pts-backup-upload" accept=".gz,.json,application/gzip,application/json" required' .
      ' data-none="' . esc_attr__('No file chosen', 'pricing-table-by-supsystic') . '" onchange="var n=this.closest(\'.pts-backup-top\').querySelector(\'.pts-backup-fname\');n.textContent=this.files.length?this.files[0].name:this.getAttribute(\'data-none\');">' .
      '<i class="fa fa-folder-open-o" aria-hidden="true"></i>' . esc_html__('Choose file', 'pricing-table-by-supsystic') . '</label>' .
      '<span class="pts-backup-fname">' . esc_html__('No file chosen', 'pricing-table-by-supsystic') . '</span>' .
      '<button type="submit" form="pts-backup-upload" class="button"' . ($full ? ' disabled' : '') . '>' . esc_html__('Upload backup', 'pricing-table-by-supsystic') . '</button>' .
      '</div>' .
      ($rows !== '' ? '<ul class="pts-backup-list">' . $rows . '</ul>' : '<p class="pts-backup-line">' . esc_html__('No backups yet.', 'pricing-table-by-supsystic') . '</p>') .
      '<p class="pts-backup-hint">' . esc_html(sprintf(
        /* translators: %d: the number of backups kept */
        __('Up to %d backups besides the one made before the update. Restore first makes a backup of the tables as they are, so you can go back.', 'pricing-table-by-supsystic'),
        self::MAX,
      )) . '</p>' .
      '</div>';
  }
  /** The forms of the card's buttons (after the settings form: no form inside a form); Restore and Delete ask first */
  public static function forms()
  {
    if (!current_user_can('manage_options')) {
      return '';
    }
    $f = function ($id, $action, $token, $confirm, $multipart = false) {
      // the action also in the address: a file over post_max_size comes without the fields, and is told so (onUpload)
      return '<form id="' . esc_attr($id) . '" method="post" action="' . esc_url(admin_url('admin-post.php' . ($multipart ? '?action=pts_backup_' . $action : ''))) . '"' . ($multipart ? ' enctype="multipart/form-data"' : '') .
        ($confirm !== '' ? ' onsubmit="return window.confirm(' . esc_attr(wp_json_encode($confirm)) . ');"' : '') . '>' .
        '<input type="hidden" name="action" value="pts_backup_' . esc_attr($action) . '">' .
        ($token !== '' ? '<input type="hidden" name="pts_backup" value="' . esc_attr($token) . '">' : '') .
        '<input type="hidden" name="_wpnonce" value="' . esc_attr(wp_create_nonce('pts_backup_' . $action)) . '">' .
        '</form>';
    };
    $out = $f('pts-backup-create', 'create', '', '') . $f('pts-backup-upload', 'upload', '', '', true);
    foreach (self::all() as $token => $b) {
      $out .= $f('pts-backup-download-' . $token, 'download', $token, '');
      $ask = __('Bring back all tables as they are in this backup? A backup of the tables as they are now is made first, so you can go back.', 'pricing-table-by-supsystic');
      $out .= $f('pts-backup-restore-' . $token, 'restore', $token, $b['kind'] === 'uploaded' ? $ask . "\n\n" . self::keysNote() : $ask);
      $out .= $f('pts-backup-delete-' . $token, 'delete', $token, __('Delete this backup? It cannot be brought back.', 'pricing-table-by-supsystic'));
    }
    return $out;
  }
}

foreach (['create' => 'onCreate', 'download' => 'onDownload', 'upload' => 'onUpload', 'restore' => 'onRestore', 'delete' => 'onDelete'] as $pts_backup_action => $pts_backup_method) {
  add_action('admin_post_pts_backup_' . $pts_backup_action, ['backupPts', $pts_backup_method]);
}
