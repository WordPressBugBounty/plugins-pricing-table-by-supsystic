<?php
class tablesModelPts extends modelPts
{
  private $_linksReplacement = [];
  public function __construct()
  {
    $this->_setTbl('tables');
  }
  private function _getLinksReplacement()
  {
    if (empty($this->_linksReplacement)) {
      $this->_linksReplacement = [
        'modUrl' => [
          'url' => $this->getModule()->getModPath(),
          'key' => 'PTS_MOD_URL',
        ],
        'siteUrl' => [
          'url' => PTS_SITE_URL,
          'key' => 'PTS_SITE_URL',
        ],
        'assetsUrl' => [
          'url' => $this->getModule()->getAssetsUrl(),
          'key' => 'PTS_ASSETS_URL',
        ],
        'oldAssets' => [
          'url' => $this->getModule()->getOldAssetsUrl(),
          'key' => 'PTS_OLD_ASSETS_URL',
        ],
      ];
    }
    return $this->_linksReplacement;
  }
  public function createFromTpl($d = [])
  {
    $d['label'] = isset($d['label']) ? sanitize_text_field(trim($d['label'])) : '';
    $d['original_id'] = isset($d['original_id']) ? (int) $d['original_id'] : 0;
    // a template of the library by its unique_id: its row (made from its file when it is used for the first time)
    if (!empty($d['tpl_uid']) && is_string($d['tpl_uid']) && preg_match('/^[A-Za-z0-9]{8}$/', $d['tpl_uid']) && class_exists('tplLibraryPts')) {
      $d['original_id'] = tplLibraryPts::ensureRow($d['tpl_uid']);
    }
    if (!empty($d['label'])) {
      if (!empty($d['original_id'])) {
        $original = $this->supGetById($d['original_id']);
        unset($original['id']);
        $original['label'] = $d['label'];
        $original['original_id'] = $d['original_id'];
        $original = $this->withModernLayout($original);
        // a palette of the template picked in the library (its own colours: nothing to add)
        if (!empty($d['tpl_uid']) && !empty($d['tpl_palette']) && is_string($d['tpl_palette'])) {
          $original = $this->withPalette($original, $d['tpl_uid'], $d['tpl_palette']);
        }
        return $this->insertFromOriginal($original);
      } else {
        $this->pushError(__('Please select Table template from list below', 'pricing-table-by-supsystic'));
      }
    } else {
      $this->pushError(__('Please enter Name', 'pricing-table-by-supsystic'), 'label');
    }
    return false;
  }
  /**
   * A new table made from a template gets the modern layout of the builder (stage 6, ДЖАРВИС: on by default for new
   * tables only): params modern_layout / phone_layout / modern_breakpoint and the css block "pts modern layout",
   * written the same way as the builder writes it (pts-inspector.js modernCss), so the builder changes it later.
   * Tables with a description column get the phone layout Labels (the row names stay on phones). Not for
   * horizontal tables, not when the template has the setting already. Existing, copied and imported tables never.
   */
  public function withModernLayout($t)
  {
    if (!is_array($t) || empty($t['params']) || !is_array($t['params'])) {
      return $t;
    }
    $p = $t['params'];
    $val = function ($k) use ($p) {
      return isset($p[$k]) ? (is_array($p[$k]) ? (isset($p[$k]['val']) ? (string) $p[$k]['val'] : '') : (string) $p[$k]) : '';
    };
    if ($val('is_horisontal_row_type') === '1' || $val('modern_layout') !== '') {
      return $t;
    }
    $phone = $val('enb_desc_col') === '1' ? 'labels' : 'stack';
    $t['params']['modern_layout'] = ['val' => '1'];
    $t['params']['phone_layout'] = ['val' => $phone];
    $t['params']['modern_breakpoint'] = ['val' => '640'];
    $V = '#{{table.view_id}}';
    $W = $V . ' .ptsColsWrapper';
    $C = $W . ' > .ptsCol';
    $narrow = [$W . ' > .ptsTableDescCol { display: none !important; }', $W . ' { flex-wrap: wrap; }', $C . ' { flex: 0 0 100%; }'];
    if ($phone === 'labels') {
      $narrow[] = $V . ' .ptsCell[data-pts-label]::before { content: attr(data-pts-label); display: block; font-size: 12px; line-height: 1.3; opacity: 0.75; margin-bottom: 2px; }';
    }
    $block = implode("\n", [
      $V . ' { container-type: inline-size; max-width: 100%; }',
      $W . ' { display: flex; flex-wrap: nowrap; align-items: stretch; float: none; clear: both; width: 100%; box-sizing: border-box; }',
      $C . ' { float: none; flex: 1 1 0; width: auto !important; min-width: 0; }',
      $V . ' .ptsModernTabs { display: none; }',
      '@container (max-width: 640px) { ' . implode(' ', $narrow) . ' }',
    ]);
    $t['css'] = (isset($t['css']) ? (string) $t['css'] : '') . "/*start for pts modern layout*/\n" . $block . "\n/*end for pts modern layout*/";
    return $t;
  }
  /**
   * A palette of the template (tplLibraryPts::palettes): param tpl_palette and the css block "pts palette" that gives
   * the template's CSS variables other values, as the builder writes it (Design tab, Colours). Unknown id or the
   * template's own colours: the table as it is.
   */
  public function withPalette($t, $uid, $id)
  {
    if (!is_array($t) || !class_exists('tplLibraryPts') || !preg_match('/^[a-z0-9-]{1,24}$/', (string) $id)) {
      return $t;
    }
    $block = tplLibraryPts::paletteCss(tplLibraryPts::palettes(tplLibraryPts::entry($uid)), $id);
    if ($block === null) {
      return $t;
    }
    $t['params']['tpl_palette'] = ['val' => $id];
    $t['css'] = (isset($t['css']) ? (string) $t['css'] : '') . "/*start for pts palette*/\n" . $block . "\n/*end for pts palette*/";
    return $t;
  }
  /**
   * Builder, B6 (PRO): the saved table as a template of the user: a row with original_id 0 and is_base 0 (the
   * installer only ever touches is_base 1 rows), listed with the templates. Returns its id or false.
   */
  public function saveAsMyTemplate($id, $label)
  {
    global $wpdb;
    $t = $this->supGetById((int) $id);
    if (!$t || (int) $t['original_id'] === 0) {
      return false;
    }
    $t['label'] = $label;
    // B8: the counting of views and clicks is a setting of one table, not of a design (tables made from the
    // template start without it)
    if (isset($t['params']) && is_array($t['params'])) {
      unset($t['params']['stats_on']);
    }
    $data = $this->_dataSave($t, false);
    $res = $wpdb->insert($wpdb->prefix . 'pts_tables', [
      'unique_id' => '',
      'label' => $data['label'],
      'original_id' => 0,
      'params' => $data['params'],
      'html' => wp_slash((string) $data['html']),
      'css' => addslashes((string) $data['css']),
      'is_base' => 0,
      'is_pro' => 0,
      'sort_order' => 0,
    ]);
    return $res ? (int) $wpdb->insert_id : false;
  }
  /** Builder, B6: delete a template of the user (never a template of the plugin); tables made from it stay */
  public function deleteMyTemplate($id)
  {
    global $wpdb;
    return (bool) $wpdb->delete($wpdb->prefix . 'pts_tables', ['id' => (int) $id, 'original_id' => 0, 'is_base' => 0]);
  }
  public function insertFromOriginal($original)
  {
    global $wpdb;
    $tableName = $wpdb->prefix . 'pts_tables';
    $data = $this->_dataSave($original, false);
    $unique_id = $data['unique_id'];
    $label = $data['label'];
    $original_id = $data['original_id'];
    $params = $data['params'];
    // read unslashed (supGetById): stored slashed again, as every save stores it
    $html = wp_slash((string) $data['html']);
    $css = addslashes((string) $data['css']);
    $res = $wpdb->insert($tableName, [
      'unique_id' => $unique_id,
      'label' => $label,
      'original_id' => $original_id,
      'params' => $params,
      'html' => $html,
      'css' => $css,
    ]);
    if ($res) {
      return $wpdb->insert_id;
    }
    return false;
  }
  public function supInsert($data)
  {
    global $wpdb;
    $tableName = $wpdb->prefix . 'pts_tables';
    $data = $this->_dataSave($data, false);
    $unique_id = $data['unique_id'];
    $label = $data['label'];
    $original_id = $data['original_id'];
    $params = $data['params'];
    $html = $data['html'];
    $css = $data['css'];
    $res = $wpdb->insert($tableName, [
      'unique_id' => $unique_id,
      'label' => $label,
      'original_id' => $original_id,
      'params' => $params,
      'html' => $html,
      'css' => $css,
    ]);
    if ($res) {
      return $wpdb->insert_id;
    }
    return false;
  }
  public function supUpdate($d = [])
  {
    global $wpdb;
    $data = $this->_dataSave($d);
    // The switch data (base64) is not seen by kses on the way in
    $html = !empty($data['html']) ? reqPts::sanitizeToggleAttrs($data['html']) : '';
    $css = !empty($data['css']) ? $data['css'] : '';
    $params = !empty($data['params']) ? $data['params'] : '';
    $id = !empty($d['id']) ? sanitize_text_field($d['id']) : '';
    $tableName = $wpdb->prefix . 'pts_tables';
    $data_update = [
      'html' => $html,
      'css' => $css,
      'params' => $params,
    ];
    $data_where = [
      'id' => $id,
    ];
    $res = $wpdb->update($tableName, $data_update, $data_where);
    if ($res) {
      dispatcherPts::doAction('afterTableUpdate', $d);
    }
    return $res;
  }
  public function remove($id)
  {
    $id = (int) $id;
    if ($id) {
      global $wpdb;
      $tableName = $wpdb->prefix . 'pts_tables';
      $data_where = [
        'id' => $id,
      ];
      $res = $wpdb->delete($tableName, $data_where);
      if ($res) {
        // PRO 1.9.0+ deletes the views and clicks of the table
        dispatcherPts::doAction('afterTablesRemove', [$id]);
        return true;
      } else {
        $this->pushError(__('Database error detected', 'pricing-table-by-supsystic'));
      }
    } else {
      $this->pushError(__('Invalid ID', 'pricing-table-by-supsystic'));
    }
    return false;
  }
  public function getSimpleList($where = [], $params = [])
  {
    if ($where) {
      $this->setWhere($where);
    }
    return $this->setSelectFields('id, label, original_id, img, is_pro')->getFromTbl($params);
  }
  public function clear()
  {
    if (
      framePts::_()
        ->getTable($this->_tbl)
        ->delete([
          'additionalCondition' => 'original_id != 0',
        ])
    ) {
      return true;
    } else {
      $this->pushError(__('Database error detected', 'pricing-table-by-supsystic'));
    }
    return false;
  }
  public function save($d = [])
  {
    global $wpdb;
    $data = $this->_dataSave($d);
    // The switch data (base64) is not seen by kses on the way in
    $html = !empty($data['html']) ? reqPts::sanitizeToggleAttrs($data['html']) : '';
    $css = !empty($data['css']) ? $data['css'] : '';
    $params = !empty($data['params']) ? $data['params'] : '';
    $id = !empty($d['id']) ? sanitize_text_field($d['id']) : '';
    $tableName = $wpdb->prefix . 'pts_tables';
    $data_update = [
      'html' => $html,
      'css' => $css,
      'params' => $params,
    ];
    $data_where = [
      'id' => $id,
    ];
    $res = $wpdb->update($tableName, $data_update, $data_where);
    if ($res) {
      dispatcherPts::doAction('afterTableUpdate', $d);
    }
    return $res;
  }
  /**
   * Save of the new builder: the html column, and the params / css when the builder sends them (already filtered by
   * the controller); what is not sent stays as it is in the DB. Same URL tokens and the same stored formats as
   * save(): params base64(serialize), css slashed as the old save stored it (read back with stripcslashes).
   */
  /** The settings of the look of the switch (PRO, builder Switch tab: pts-inspector.js SWITCH_STYLE) */
  const SWITCH_STYLE = ['switch_position', 'switch_align', 'switch_size', 'switch_radius', 'switch_font', 'switch_font_weight', 'switch_margin_top', 'switch_margin_bottom', 'switch_color_bg', 'switch_color_border', 'switch_border_width', 'switch_color_button', 'switch_color_button_text', 'switch_color_button_text_noactive', 'switch_save_color', 'switch_save_text_color', 'switch_save_place'];
  /**
   * Without PRO the look of the switch is not changed by a save: each of its settings keeps the value the table has,
   * or takes the value of the template the table is changed to (the look of a template is Free), and the css block
   * "pts switch look" stays as the table has it. What is shown on the site stays as it is.
   * @return array [params, css]
   */
  private function _keepSwitchLook(array $cur, $params, $css, $originalId)
  {
    $promo = framePts::_()->getModule('supsystic_promo');
    if ($promo && $promo->isPro()) {
      return [$params, $css];
    }
    if (is_array($params)) {
      $was = isset($cur['params']) && is_array($cur['params']) ? $cur['params'] : [];
      $tplParams = [];
      if ($originalId !== null && (int) $originalId > 0 && (int) $originalId !== (int) $cur['id']) {
        $tpl = $this->supGetById((int) $originalId);
        if ($tpl && (int) $tpl['original_id'] === 0 && isset($tpl['params']) && is_array($tpl['params'])) {
          $tplParams = $tpl['params'];
        }
      }
      $val = function ($list, $k) {
        return isset($list[$k]) && is_array($list[$k]) && isset($list[$k]['val']) ? (string) $list[$k]['val'] : null;
      };
      foreach (self::SWITCH_STYLE as $k) {
        $new = $val($params, $k);
        if ($new === $val($was, $k) || ($new !== null && $new === $val($tplParams, $k))) {
          continue;
        }
        if (isset($was[$k])) {
          $params[$k] = $was[$k];
        } else {
          unset($params[$k]);
        }
      }
    }
    if (is_string($css)) {
      $re = '/\/\*start for pts switch look\*\/[\s\S]+\/\*end for pts switch look\*\//i';
      $keep = isset($cur['css']) && preg_match($re, (string) $cur['css'], $m) ? $m[0] : '';
      $css = preg_replace($re, '', $css) . $keep;
    }
    return [$params, $css];
  }
  public function builderSave($id, $html, $params = null, $css = null, $originalId = null)
  {
    global $wpdb;
    $id = (int) $id;
    $cur = $id ? $this->supGetById($id) : null;
    if (!$cur) {
      $this->pushError(__('Cannot find required Table', 'pricing-table-by-supsystic'));
      return false;
    }
    list($params, $css) = $this->_keepSwitchLook($cur, $params, $css, $originalId);
    // stored slashed, as the old save stores it (read back with stripslashes)
    $update = ['html' => wp_slash(reqPts::sanitizeBuilderHtml((string) $html))];
    if (is_array($params)) {
      $update['params'] = $params;
    }
    if (is_string($css)) {
      $update['css'] = wp_slash($css);
    }
    $data = $this->_dataSave($update);
    $row = ['html' => $data['html']];
    if (isset($data['params'])) {
      $row['params'] = $data['params'];
    }
    if (isset($data['css'])) {
      $row['css'] = $data['css'];
    }
    // the template it was changed to: only a template row (original_id 0), never the table itself
    if ($originalId !== null && (int) $originalId > 0 && (int) $originalId !== $id) {
      $isTpl = (int) $wpdb->get_var($wpdb->prepare("SELECT COUNT(*) FROM {$wpdb->prefix}pts_tables WHERE id = %d AND original_id = 0", (int) $originalId));
      if ($isTpl) {
        $row['original_id'] = (int) $originalId;
      }
    }
    $res = $wpdb->update($wpdb->prefix . 'pts_tables', $row, ['id' => $id]);
    if ($res === false) {
      $this->pushError(__('Database error detected', 'pricing-table-by-supsystic'));
      return false;
    }
    dispatcherPts::doAction('afterTableUpdate', array_merge(['id' => $id], $row));
    return true;
  }
  /**
   * A row of a backup file made by another site (backupPts::restore), as a save in the builder stores it: the html
   * and its switch data through the builder's filters (kses with the tables' tags, rgb() → hex), in the stored form
   * the render reads (the entities of a row stay as they are: what they would turn into is filtered at render); the
   * css as the builder's css save keeps it; the settings as the builder's save filters them; the name as plain text;
   * no link to supsystic.com (the rule of the 1.15.0 update). The params were checked by backupPts (an array, no
   * object). The address tokens of the plugin are kept, so assets load from this site.
   */
  public function rowFromBackupFile(array $r)
  {
    $read = $this->_afterDbReplace([
      'html' => preg_replace('/\\\\+(?=[\'"]|&(?:apos|quot|#0*39|#0*34);)/', '', stripslashes((string) $r['html'])),
      'css' => stripcslashes((string) $r['css']),
    ]);
    $html = str_replace('https://supsystic.com/', '#', (string) $read['html']);
    $html = reqPts::sanitizeToggleAttrs(reqPts::kses(reqPts::builderRgbToHex($html)));
    $params = utilsPts::unserialize(base64_decode((string) $r['params']), true);
    $params = is_array($params) ? reqPts::sanitizeBuilderParams($this->_afterDbReplace($this->_afterDbParams($params))) : [];
    $data = $this->_dataSave(['html' => wp_slash($html), 'css' => wp_slash(reqPts::sanitizeBuilderCss((string) $read['css'])), 'params' => $params]);
    $r['html'] = $data['html'];
    $r['css'] = $data['css'];
    $r['params'] = $data['params'];
    $r['label'] = sanitize_text_field((string) $r['label']);
    return $r;
  }
  /**
   * A template of the library as supGetById gives a table, for the live preview of the library: from its file, with
   * the html as installDataByUid writes it and the css as the database gives it back; no row is written. A template
   * an older PRO keeps as a row only: that row. Null when the user may not take it.
   */
  public function templatePreviewTable($uid)
  {
    if (!class_exists('tplLibraryPts') || !tplLibraryPts::usable($uid)) {
      return null;
    }
    $row = tplLibraryPts::data($uid);
    if ($row === null) {
      $id = tplLibraryPts::rowId($uid);
      return $id ? $this->supGetById($id) : null;
    }
    $row['html'] = str_replace('\\', '', str_replace(["\\n", "\\r", "\\r\\n"], '', $row['html']));
    $row['css'] = stripcslashes($row['css']);
    $row['id'] = 0;
    return $this->_afterGetFromTbl($row);
  }
  public function getTplsList()
  {
    global $wpdb;
    $data = $wpdb->get_results("SELECT id, unique_id, label, original_id, img, is_pro, is_base FROM {$wpdb->prefix}pts_tables as sup_tables WHERE original_id = 0 ", ARRAY_A);
    foreach ($data as $key => $row) {
      $data[$key] = $this->_afterGetFromTbl($row);
    }
    return $data;
  }
  protected function _afterGetFromTbl($row)
  {
    $row['params'] = isset($row['params']) && !empty($row['params']) ? utilsPts::unserialize(base64_decode($row['params']), true) : [];
    $row['params'] = $this->_afterDbReplace($this->_afterDbParams($row['params']));
    // The html is stored slashed, as the editor's save got it from WordPress ($_POST is slashed): the slashes go here,
    // as for the params. Before, they stayed: an apostrophe or a quote in a text showed as \' or \" on the site
    // (French "l\'offre"), and each save of the old editor added more. Templates have no backslashes at all.
    if (isset($row['html']) && is_string($row['html'])) {
      $row['html'] = stripslashes($row['html']);
      // Each save of the old editor added a level (\\\' after three saves): backslashes right before a quote, or
      // before the entity kses made of a quote in an attribute, are always left from that and go
      $row['html'] = preg_replace('/\\\\+(?=[\'"]|&(?:apos|quot|#0*39|#0*34);)/', '', $row['html']);
    }
    $row = $this->_afterDbReplace($row);
    // the picture of a template: its webp of the library (the jpg pictures went with the library); none for the user's
    // tables and templates
    $row['img_url'] = '';
    if (isset($row['original_id'], $row['unique_id']) && (int) $row['original_id'] === 0 && $row['unique_id'] !== '' && class_exists('tplLibraryPts')) {
      $entry = tplLibraryPts::entry((string) $row['unique_id']);
      if ($entry) {
        $row['img_url'] = tplLibraryPts::previewUrl($entry);
      }
    }
    $row['id'] = (int) $row['id'];
    $row['original_id'] = (int) $row['original_id'];
    $row['sort_order'] = isset($row['sort_order']) ? (int) $row['sort_order'] : 0;
    if (!isset($row['session_id'])) {
      $row['session_id'] = mt_rand(1, 999999);
    }
    if (!isset($row['view_id'])) {
      $row['view_id'] = 'ptsBlock_' . $row['session_id'];
    }
    $row['cat_code'] = 'price_table';
    return $row;
  }
  private function _afterDbParams($params)
  {
    if (empty($params)) {
      return $params;
    }
    if (is_array($params)) {
      foreach ($params as $k => $v) {
        $params[$k] = $this->_afterDbParams($v);
      }
      return $params;
    } else {
      return stripslashes($params);
    }
  }
  protected function _beforeDbReplace($data)
  {
    static $replaceFrom, $replaceTo;
    if (is_array($data)) {
      foreach ($data as $k => $v) {
        $data[$k] = $this->_beforeDbReplace($v);
      }
    } else {
      if (!$replaceFrom) {
        $this->_getLinksReplacement();
        foreach ($this->_linksReplacement as $k => $rData) {
          if ($k == 'oldAssets') {
            // Replace old assets urls - to new one
            $replaceFrom[] = $rData['url'];
            $replaceTo[] = '[' . $this->_linksReplacement['assetsUrl']['key'] . ']';
          } else {
            $replaceFrom[] = $rData['url'];
            $replaceTo[] = '[' . $rData['key'] . ']';
          }
        }
      }
      $data = str_replace($replaceFrom, $replaceTo, $data);
    }
    return $data;
  }
  protected function _afterDbReplace($data)
  {
    static $replaceFrom, $replaceTo;
    if (is_array($data)) {
      foreach ($data as $k => $v) {
        $data[$k] = $this->_afterDbReplace($v);
      }
    } else {
      if (!$replaceFrom) {
        $this->_getLinksReplacement();
        $replaceFrom[] = '[' . $this->_linksReplacement['modUrl']['key'] . ']';
        $replaceTo[] = '[' . $this->_linksReplacement['assetsUrl']['key'] . ']';
        $replaceFrom[] = $this->_linksReplacement['oldAssets']['url'];
        $replaceTo[] = $this->_linksReplacement['assetsUrl']['url'];
        foreach ($this->_linksReplacement as $k => $rData) {
          $replaceFrom[] = '[' . $rData['key'] . ']';
          $replaceTo[] = $rData['url'];
        }
      }
      $data = str_replace($replaceFrom, $replaceTo, (string) $data);
      // The countdown of a template of the library ([PTS_CD_END] in data-end, [PTS_CD_TEXT] in its text): a week
      // from today, 23:59 of the site's time, as the builder writes it. The library shows a live countdown; a table
      // made from the template is saved with that date, so its countdown ends then (the builder changes it).
      if (strpos($data, '[PTS_CD_') !== false) {
        $data = str_replace(['[PTS_CD_END]', '[PTS_CD_TEXT]'], self::tplCountdownEnd(), $data);
      }
    }
    return $data;
  }
  /** [data-end, the date as text] of a template's countdown: a week from today at 23:59, the site's time zone */
  public static function tplCountdownEnd()
  {
    static $v = null;
    if ($v === null) {
      $d = new DateTime('now', wp_timezone());
      $d->modify('+7 days')->setTime(23, 59, 0);
      $v = [$d->format('Y-m-d\TH:i:sP'), wp_date('j M Y, H:i', $d->getTimestamp())];
    }
    return $v;
  }
  protected function _dataSave($data, $update = false)
  {
    $data = $this->_beforeDbReplace($data);
    if (isset($data['params'])) {
      if (isset($data['remove_old_html']) && $data['remove_old_html']) {
        unset($data['remove_old_html']);
        if (isset($data['params']['old_html'])) {
          unset($data['params']['old_html']);
        }
      }
      $data['params'] = base64_encode(utilsPts::serialize($data['params']));
    }
    return $data;
  }
  protected function _escTplData($data)
  {
    if (isset($data['label'])) {
      $data['label'] = dbPts::prepareHtmlIn($data['label']);
    }
    if (isset($data['html'])) {
      $data['html'] = dbPts::escape($data['html']);
    }
    if (isset($data['css'])) {
      $data['css'] = dbPts::escape($data['css']);
    }
    return $data;
  }
  public function generateUniqueId()
  {
    $uid = utilsPts::getRandStr(8);
    if (
      framePts::_()
        ->getTable($this->_tbl)
        ->get(
          'COUNT(*) AS total',
          [
            'unique_id' => $uid,
            'original_id' => 0,
          ],
          '',
          'one',
        )
    ) {
      return $this->generateUniqueId();
    }
    return $uid;
  }
  public function updateLabel($d = [])
  {
    $d['id'] = isset($d['id']) ? (int) sanitize_text_field($d['id']) : 0;
    if (!empty($d['id'])) {
      $d['label'] = isset($d['label']) ? strip_tags(trim($d['label'])) : '';
      if (stripos('script', $d['label']) !== false) {
        $d['label'] = 'Pricing table ID ' . $d['id'];
      }
      if (!empty($d['label'])) {
        global $wpdb;
        $label = !empty($d['label']) ? $d['label'] : '';
        $id = !empty($d['id']) ? sanitize_text_field($d['id']) : '';
        $tableName = $wpdb->prefix . 'pts_tables';
        $data_update = [
          'label' => $label,
        ];
        $data_where = [
          'id' => $id,
        ];
        $res = $wpdb->update($tableName, $data_update, $data_where);
        return $res;
      } else {
        $this->pushError(__('Name can not be empty', 'pricing-table-by-supsystic'));
      }
    } else {
      $this->pushError(__('Invalid ID', 'pricing-table-by-supsystic'));
    }
    return false;
  }
  public function changeTpl($d = [])
  {
    global $wpdb;
    $d['id'] = isset($d['id']) ? (int) $d['id'] : 0;
    $d['new_tpl_id'] = isset($d['new_tpl_id']) ? (int) $d['new_tpl_id'] : 0;
    if ($d['id'] && $d['new_tpl_id']) {
      $currentTable = $this->supGetById($d['id']);
      $newTpl = $this->supGetById($d['new_tpl_id']);
      if (!empty($currentTable['params']['option_name_input']['val'])) {
        $newTpl['params']['option_name_input']['val'] = $currentTable['params']['option_name_input']['val'];
      }
      $newTpl['original_id'] = $newTpl['id'];
      $newTpl['id'] = $currentTable['id'];
      $newTpl['label'] = $currentTable['label'];
      // read unslashed: stored slashed, as params and html always were (read back with stripslashes)
      $newTpl['params']['old_html']['val'] = wp_slash($currentTable['html']);
      $newTpl['html'] = wp_slash($newTpl['html']);
      $newTpl = dispatcherPts::applyFilters('tableChangeTpl', $newTpl, $currentTable);
      $data = $this->_dataSave($newTpl, true);
      $tableName = $wpdb->prefix . 'pts_tables';
      $data_update = [
        'original_id' => $data['original_id'],
        'label' => $data['label'],
        'params' => $data['params'],
        'html' => $data['html'],
        'css' => $data['css'],
      ];
      $data_where = [
        'id' => $newTpl['id'],
      ];
      $res = $wpdb->update($tableName, $data_update, $data_where);
      return $res;
    } else {
      $this->pushError(__('Provided data was corrupted', 'pricing-table-by-supsystic'));
    }
    return false;
  }
  public function setSimpleGetFields()
  {
    $this->setSelectFields('id, label, date_created, sort_order, original_id');
    return parent::setSimpleGetFields();
  }
  public function saveAsCopy($d = [])
  {
    $d['copy_label'] = isset($d['copy_label']) ? trim($d['copy_label']) : '';
    $d['id'] = isset($d['id']) ? (int) $d['id'] : 0;
    if (!empty($d['copy_label'])) {
      if (!empty($d['id'])) {
        $original = $this->supGetById($d['id']);
        unset($original['id']);
        $original['label'] = $d['copy_label'];
        return $this->insertFromOriginal($original);
      } else {
        $this->pushError(__('Where is ID?', 'pricing-table-by-supsystic'));
      }
    } else {
      $this->pushError(__('Please enter Name', 'pricing-table-by-supsystic'), 'copy_label');
    }
    return false;
  }
  public function getFullByIdList($list)
  {
    global $wpdb;
    $data = [];
    foreach ($list as $row) {
      $res = $wpdb->get_results($wpdb->prepare("SELECT * FROM {$wpdb->prefix}pts_tables WHERE id = %s", $row), ARRAY_A);
      $data[] = $this->_afterGetFromTbl($res[0]);
    }
    return $data;
  }
  // The search of the list finds a table by its ID or by a part of its name (as the search of Photo Gallery)
  public function getTotalCountBySearch($search)
  {
    global $wpdb;
    if (!empty($search)) {
      $count = (int) $wpdb->get_var("SELECT COUNT(*) AS total FROM {$wpdb->prefix}pts_tables WHERE original_id != 0 AND " . $wpdb->prepare('(id = %s OR label LIKE %s)', $search, '%' . $wpdb->esc_like($search) . '%'));
    } else {
      $count = (int) $wpdb->get_var("SELECT COUNT(*) AS total FROM {$wpdb->prefix}pts_tables WHERE original_id != 0");
    }
    return $count;
  }
  /**
   * A page of the list of tables, sorted by a known column (id, label, date_created; the newest first by default), the
   * id as the second key so tables of the same second keep one order.
   */
  public function getListForTblBySearch($search, $limitStart, $rowsLimit, $sortBy = 'date_created', $sortDir = 'desc')
  {
    global $wpdb;
    $columns = ['id' => 'id', 'label' => 'label', 'date_created' => 'date_created'];
    $col = isset($columns[$sortBy]) ? $columns[$sortBy] : 'date_created';
    $dir = $sortDir === 'asc' ? 'ASC' : 'DESC';
    $order = $col === 'id' ? "id {$dir}" : "{$col} {$dir}, id {$dir}";
    if (!empty($search)) {
      $data = $wpdb->get_results("SELECT id, label, date_created FROM {$wpdb->prefix}pts_tables WHERE original_id != 0 AND " . $wpdb->prepare(' (id = %s OR label LIKE %s)', $search, '%' . $wpdb->esc_like($search) . '%') . " ORDER BY {$order}" . $wpdb->prepare(' LIMIT %d, %d', (int) $limitStart, (int) $rowsLimit), ARRAY_A);
    } else {
      $data = $wpdb->get_results("SELECT id, label, date_created FROM {$wpdb->prefix}pts_tables WHERE original_id != 0 ORDER BY {$order}" . $wpdb->prepare(' LIMIT %d, %d', (int) $limitStart, (int) $rowsLimit), ARRAY_A);
    }
    return $data;
  }
}
