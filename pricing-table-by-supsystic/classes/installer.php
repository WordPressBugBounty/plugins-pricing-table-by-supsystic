<?php
#[\AllowDynamicProperties]
class installerPts
{
  public static $update_to_version_method = '';
  private static $_firstTimeActivated = false;
  public static function init()
  {
    global $wpdb;
    $wpPrefix = $wpdb->prefix; /* add to 0.0.3 Versiom */
    require_once ABSPATH . 'wp-admin/includes/upgrade.php';
    $current_version = get_option($wpPrefix . PTS_DB_PREF . 'db_version', 0);
    if (!$current_version) {
      self::$_firstTimeActivated = true;
    }
    if (!dbPts::exist('pts_modules')) {
      $charset_collate = $wpdb->get_charset_collate();
      $table_name = $wpdb->prefix . 'pts_modules';
      $sql = "CREATE TABLE $table_name (
				`id` smallint(3) NOT NULL AUTO_INCREMENT,
				`code` varchar(32) NOT NULL,
				`active` tinyint(1) NOT NULL DEFAULT '0',
				`type_id` tinyint(1) NOT NULL DEFAULT '0',
				`label` varchar(64) DEFAULT NULL,
				`ex_plug_dir` varchar(255) DEFAULT NULL,
				PRIMARY KEY (`id`),
				UNIQUE INDEX `code` (`code`)
			) $charset_collate";
      require_once ABSPATH . 'wp-admin/includes/upgrade.php';
      dbDelta($sql);
      $tableName = $wpdb->prefix . 'pts_modules';
      $wpdb->insert($tableName, [
        'code' => 'adminmenu',
        'active' => 1,
        'type_id' => 1,
        'label' => 'Admin Menu',
      ]);
      $wpdb->insert($tableName, [
        'code' => 'options',
        'active' => 1,
        'type_id' => 1,
        'label' => 'Options',
      ]);
      $wpdb->insert($tableName, [
        'code' => 'user',
        'active' => 1,
        'type_id' => 1,
        'label' => 'Users',
      ]);
      $wpdb->insert($tableName, [
        'code' => 'pages',
        'active' => 1,
        'type_id' => 1,
        'label' => 'Pages',
      ]);
      $wpdb->insert($tableName, [
        'code' => 'templates',
        'active' => 1,
        'type_id' => 1,
        'label' => 'templates',
      ]);
      $wpdb->insert($tableName, [
        'code' => 'supsystic_promo',
        'active' => 1,
        'type_id' => 1,
        'label' => 'supsystic_promo',
      ]);
      $wpdb->insert($tableName, [
        'code' => 'admin_nav',
        'active' => 1,
        'type_id' => 1,
        'label' => 'admin_nav',
      ]);
      $wpdb->insert($tableName, [
        'code' => 'mail',
        'active' => 1,
        'type_id' => 1,
        'label' => 'mail',
      ]);
      $wpdb->insert($tableName, [
        'code' => 'tables',
        'active' => 1,
        'type_id' => 1,
        'label' => 'tables',
      ]);
    }
    // Ensure every core module row exists and is active, regardless of the table's
    // prior state. The block above only seeds rows the very first time the
    // `pts_modules` table is created; on any site where the table already existed
    // (older install, partial/failed install, manual DB edit, etc.) a core module
    // row could end up missing or stuck with active = 0, e.g. the admin menu not
    // being registered. Insert-if-missing / reactivate-if-present on every run
    // instead, so this is self-healing on every activation and version update.
    $tableName = $wpdb->prefix . 'pts_modules';
    $coreModules = [
      ['code' => 'adminmenu', 'type_id' => 1, 'label' => 'Admin Menu'],
      ['code' => 'options', 'type_id' => 1, 'label' => 'Options'],
      ['code' => 'user', 'type_id' => 1, 'label' => 'Users'],
      ['code' => 'pages', 'type_id' => 1, 'label' => 'Pages'],
      ['code' => 'templates', 'type_id' => 1, 'label' => 'templates'],
      ['code' => 'supsystic_promo', 'type_id' => 1, 'label' => 'supsystic_promo'],
      ['code' => 'admin_nav', 'type_id' => 1, 'label' => 'admin_nav'],
      ['code' => 'mail', 'type_id' => 1, 'label' => 'mail'],
      ['code' => 'tables', 'type_id' => 1, 'label' => 'tables'],
      // Since 1.13.0: one look of the admin pages, PRO feature windows and the review request
      ['code' => 'design', 'type_id' => 1, 'label' => 'design'],
      ['code' => 'upsell', 'type_id' => 1, 'label' => 'upsell'],
      ['code' => 'review', 'type_id' => 1, 'label' => 'review'],
    ];
    foreach ($coreModules as $coreModule) {
      $existingId = $wpdb->get_var($wpdb->prepare("SELECT id FROM `{$tableName}` WHERE code = %s", $coreModule['code']));
      if (empty($existingId)) {
        $wpdb->insert($tableName, [
          'code' => $coreModule['code'],
          'active' => 1,
          'type_id' => $coreModule['type_id'],
          'label' => $coreModule['label'],
        ]);
      } else {
        $wpdb->update($tableName, ['active' => 1], ['code' => $coreModule['code']]);
      }
    }
    if (!dbPts::exist('pts_modules_type')) {
      dbDelta(
        dbPts::prepareQuery("CREATE TABLE IF NOT EXISTS `@__modules_type` (
			  `id` smallint(3) NOT NULL AUTO_INCREMENT,
			  `label` varchar(32) NOT NULL,
			  PRIMARY KEY (`id`)
			) AUTO_INCREMENT=4 DEFAULT CHARSET=utf8;"),
      );

      $tableName = $wpdb->prefix . 'pts_modules_type';
      $wpdb->insert($tableName, [
        'id' => 1,
        'label' => 'system',
      ]);
      $wpdb->insert($tableName, [
        'id' => 6,
        'label' => 'addons',
      ]);
    }
    if (!dbPts::exist('pts_tables')) {
      dbDelta(
        dbPts::prepareQuery("CREATE TABLE IF NOT EXISTS `@__tables` (
				`id` INT(11) NOT NULL AUTO_INCREMENT,
				`unique_id` varchar(8) NOT NULL,
				`label` varchar(128) NOT NULL,
				`original_id` INT(11) NOT NULL DEFAULT '0',
				`params` MEDIUMTEXT NOT NULL,
				`html` MEDIUMTEXT NOT NULL,
				`css` TEXT NOT NULL,
				`img` varchar(64) DEFAULT NULL,
				`sort_order` MEDIUMINT(5) NOT NULL DEFAULT '0',
				`is_base` TINYINT(1) NOT NULL DEFAULT '1',
				`is_pro`  TINYINT(1) NOT NULL DEFAULT '0',
				`date_created` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
				PRIMARY KEY (`id`)
			) DEFAULT CHARSET=utf8;"),
      );
    }
    if (version_compare($current_version, '1.2.5') != 1) {
      $wpdb->query("ALTER TABLE {$wpdb->prefix}pts_tables MODIFY html MEDIUMTEXT");
    }
    self::initBaseTables();
    installerDbUpdaterPts::runUpdate();
    if ($current_version && !self::$_firstTimeActivated) {
      self::setUsed();
    }
    update_option($wpPrefix . PTS_DB_PREF . 'db_version', PTS_VERSION);
    add_option($wpPrefix . PTS_DB_PREF . 'db_installed', 1);
  }
  public static function setUsed()
  {
    update_option(PTS_DB_PREF . 'plug_was_used', 1);
  }
  public static function isUsed()
  {
    // No welcome page for now
    return true;
    return (int) get_option(PTS_DB_PREF . 'plug_was_used');
  }
  public static function delete()
  {
    global $wpdb;
    $wpdb->query("DROP TABLE IF EXISTS {$wpdb->prefix}pts_modules");
    $wpdb->query("DROP TABLE IF EXISTS {$wpdb->prefix}pts_modules_type");
    $wpdb->query("DROP TABLE IF EXISTS {$wpdb->prefix}pts_usage_stat");
    delete_option("{$wpdb->prefix}pts_db_version");
    delete_option("{$wpdb->prefix}pts_db_installed");
    // the copy of the tables made before the new builder goes with the plugin
    if (class_exists('backupPts')) {
      backupPts::drop();
    }
  }
  public static function deactivate()
  {
  }
  /** The copy of every table before the update to the new builder (classes/backup.php) */
  public static function backupTables($from = '')
  {
    return class_exists('backupPts') ? backupPts::make($from) : false;
  }
  public static function update()
  {
    global $wpdb;
    $wpPrefix = $wpdb->prefix; /* add to 0.0.3 Versiom */
    $currentVersion = get_option($wpPrefix . PTS_DB_PREF . 'db_version', 0);
    if (!$currentVersion || version_compare(PTS_VERSION, $currentVersion, '>')) {
      // an update from a version before the new builder: the copy of every table first
      if ($currentVersion && version_compare($currentVersion, '1.15.0', '<')) {
        self::backupTables($currentVersion);
      }
      self::init();
      // As 1.14.2: no links to supsystic.com in the tables of a site (the user, 11-15: no backlinks); the copy made
      // above (backupTables) keeps the tables as they were
      $wpdb->query("UPDATE {$wpdb->prefix}pts_tables set html = replace(html, 'https://supsystic.com/', '#')");
      update_option($wpPrefix . PTS_DB_PREF . 'db_version', PTS_VERSION);
    }
  }
  public static function initBaseTables()
  {
    // TODO: Remove this after some time will pass
    global $wpdb;
    $wpdb->query("DELETE FROM {$wpdb->prefix}pts_tables WHERE original_id = 0 AND is_base = 1 and (unique_id = '' OR unique_id IS NULL)");

    // The 7 Free templates of before the template library, written as before (by unique_id: updated, never
    // doubled); their rows now come from templates/data/ (classes/tplLibrary.php), byte for byte the old ones. The
    // other templates get their row when they are used (tplLibraryPts::ensureRow).
    $data = class_exists('tplLibraryPts') ? tplLibraryPts::legacyRows('free') : [];
    foreach ($data as $uid => $d) {
      self::installDataByUid('@__tables', $uid, $d);
    }
  }
  public static function installDataByUid($tbl, $uid, $data)
  {
    global $wpdb;
    $id = (int) $wpdb->get_var($wpdb->prepare("SELECT id FROM {$wpdb->prefix}pts_tables WHERE unique_id = %s AND original_id = 0 AND is_base = 1", $uid));
    $data['html'] = str_replace(["\\n", "\\r", "\\r\\n"], '', $data['html']);
    $data['html'] = str_replace('\\', '', $data['html']);
    $action = $id ? 'UPDATE' : 'INSERT INTO';
    if ($action == 'UPDATE') {
      $tableName = $wpdb->prefix . 'pts_tables';
      $data_update = [
        'unique_id' => $data['unique_id'],
        'label' => $data['label'],
        'original_id' => $data['original_id'],
        'params' => $data['params'],
        'html' => $data['html'],
        'css' => $data['css'],
        'img' => $data['img'],
        'sort_order' => $data['sort_order'],
        'is_base' => $data['is_base'],
        'is_pro' => $data['is_pro'],
        'date_created' => $data['date_created'],
      ];
      $data_where = ['unique_id' => $uid, 'original_id' => 0, 'is_base' => 1];
      $res = $wpdb->update($tableName, $data_update, $data_where);
    } else {
      $tableName = $wpdb->prefix . 'pts_tables';
      $res = $wpdb->insert($tableName, [
        'unique_id' => $data['unique_id'],
        'label' => $data['label'],
        'original_id' => $data['original_id'],
        'params' => $data['params'],
        'html' => $data['html'],
        'css' => $data['css'],
        'img' => $data['img'],
        'sort_order' => $data['sort_order'],
        'is_base' => $data['is_base'],
        'is_pro' => $data['is_pro'],
        'date_created' => $data['date_created'],
      ]);
    }
    // $wpdb->update()/insert() return 0/false-ish int (row count) on success, not just a plain
    // truthy value - 0 rows changed (data already matched) is common on repeat installs/updates
    // and must not be treated as failure. Only `false` is a real error.
    if ($res !== false) {
      $dataId = $action == 'UPDATE' ? $id : dbPts::insertID();
      $wrongId = (int) $wpdb->get_var($wpdb->prepare("SELECT id FROM {$wpdb->prefix}pts_tables WHERE unique_id != %s AND original_id = 0 AND is_base = 1 AND label = %s", $uid, $data['label']));
      if ($wrongId) {
        $tableName = $wpdb->prefix . 'pts_tables';
        $data_where = ['id' => $wrongId];
        $wpdb->delete($tableName, $data_where);
        $data_update = [
          'original_id' => $dataId,
        ];
        $data_where = ['original_id' => $wrongId];
        $res = $wpdb->update($tableName, $data_update, $data_where);
      }
      return $dataId;
    }
    return false;
  }
}
