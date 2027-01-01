<?php
class tablesViewPts extends viewPts
{
  private $_renderedTables = [];
  public function addPtsNonce()
  {
    $pts_nonce = wp_create_nonce('pts_nonce');
    $jsData = [
      'pts_nonce' => $pts_nonce,
    ];
    framePts::_()->addScript('noncePts', PTS_JS_PATH . 'nonce.js');
    $jsData = dispatcherPts::applyFilters('jsInitVariables', $jsData);
    framePts::_()->addJSVar('noncePts', 'PTS_NONCE', $jsData);
  }
  public function getImportExportTab()
  {
    $this->addPtsNonce();
    framePts::_()->getModule('templates')->loadJqGrid();
    framePts::_()->addStyle('admin.imex', $this->getModule()->getModPath() . 'css/admin.imex.css');
    framePts::_()->addScript('admin.imex', $this->getModule()->getModPath() . 'js/admin.imex.js');
    framePts::_()->addScript('admin.tables.list', $this->getModule()->getModPath() . 'js/admin.tables.list.js', [], PTS_VERSION . '-list-6');
    framePts::_()->addJSVar('admin.tables.list', 'ptsTblDataUrl', uriPts::mod('tables', 'getListForTbl', ['reqType' => 'ajax', 'pts_nonce' => wp_create_nonce('pts_nonce')]));
    return parent::getContent('tablesImportExport');
  }
  public function getTabContent()
  {
    $this->addPtsNonce();
    framePts::_()->getModule('templates')->loadJqGrid();
    framePts::_()->addStyle('admin.tables', $this->getModule()->getModPath() . 'css/admin.tables.css');
    framePts::_()->addScript('admin.tables', $this->getModule()->getModPath() . 'js/admin.tables.js');
    framePts::_()->addScript('admin.tables.list', $this->getModule()->getModPath() . 'js/admin.tables.list.js', [], PTS_VERSION . '-list-6');
    framePts::_()->addJSVar(
      'admin.tables.list',
      'ptsTblDataUrl',
      uriPts::mod('tables', 'getListForTbl', [
        'reqType' => 'ajax',
        'pts_nonce' => wp_create_nonce('pts_nonce'),
      ]),
    );
    // the live pictures of the tables (1.16.0, tablesPts::renderThumbPage)
    framePts::_()->addJSVar('admin.tables.list', 'ptsThumbUrl', tablesPts::thumbUrl());
    $this->assign('addNewLink', framePts::_()->getModule('options')->getTabUrl('tables_add_new'));
    return parent::getContent('tablesAdmin');
  }
  public function getAddNewTabContent()
  {
    $this->addPtsNonce();
    framePts::_()->getModule('templates')->loadJqueryUi();
    framePts::_()->addStyle('admin.tables', $this->getModule()->getModPath() . 'css/admin.tables.css');
    framePts::_()->addScript('admin.tables', $this->getModule()->getModPath() . 'js/admin.tables.js');
    framePts::_()->getModule('templates')->loadMagicAnims();
    framePts::_()->getModule('templates')->loadSupTablesUi();
    $changeFor = (int) reqPts::getVar('change_for', 'get');
    if ($changeFor) {
      $originalTable = $this->getModel()->supGetById($changeFor);
      $editLink = $this->getModule()->getEditLink($changeFor);
      $this->assign('originalTable', $originalTable);
      $this->assign('editLink', $editLink);
      framePts::_()->addJSVar('admin.tables', 'ptsOriginalTable', $originalTable);
      dispatcherPts::addFilter('mainBreadcrumbs', [$this, 'modifyBreadcrumbsForChangeTpl']);
    }
    // A new table: the template library (classes/tplLibrary.php, js/builder/pts-library.js) on the page
    // (the old change of template of change_for, linked from nowhere since the builder, shows the library too)
    if (class_exists('tplLibraryPts') && class_exists('ptsBuilderEditor')) {
      $mod = $this->getModule()->getModPath();
      $ver = PTS_VERSION . '-' . ptsBuilderEditor::ASSETS_VERSION;
      wp_enqueue_style('pts-library', $mod . 'css/pts-library.css', [], $ver);
      wp_enqueue_script(ptsBuilders::PREVIEW_SCRIPT, $mod . 'js/builder-preview.js', [], PTS_VERSION . ptsBuilders::ASSETS_VERSION, true);
      wp_enqueue_script('pts-library', $mod . 'js/builder/pts-library.js', [ptsBuilders::PREVIEW_SCRIPT], $ver, true);
      $items = tplLibraryPts::library();
      $promo = framePts::_()->getModule('supsystic_promo');
      wp_add_inline_script('pts-library', 'window.ptsLibNew = ' . wp_json_encode([
        'items' => $items,
        'i18n' => ptsBuilderEditor::libraryI18n(),
        'isPro' => tplLibraryPts::isPro(),
        'ajaxUrl' => admin_url('admin-ajax.php'),
        'nonce' => wp_create_nonce('pts_nonce'),
        'proUrl' => $promo ? $promo->generateMainLink('utm_source=plugin&utm_medium=templates&utm_campaign=pricing_table') : '',
      ]) . ';', 'before');
      return parent::getContent('tablesAddNewLibrary');
    }
    $res = $this->getModel()->getTplsList();
    $this->assign('list', dispatcherPts::applyFilters('showTplsList', $res));
    $this->assign('changeFor', $changeFor);
    return parent::getContent('tablesAddNewAdmin');
  }
  public function modifyBreadcrumbsForChangeTpl($crumbs)
  {
    $crumbs[count($crumbs) - 1]['label'] = __('Modify Table Template', 'pricing-table-by-supsystic');
    return $crumbs;
  }
  public function changeMainBreadCrumbsClb($crumbs)
  {
    return [$crumbs[count($crumbs) - 1]];
  }
  /**
   * The edit tab: the builder opens before the admin page is drawn (ptsBuilderEditor::maybeRender), so this is
   * only reached when it could not (the old editor is gone since 1.15.0).
   */
  public function getEditTabContent($id)
  {
    $table = $this->getModel()->supGetById($id);
    if (empty($table)) {
      return __('Cannot find required Table', 'pricing-table-by-supsystic');
    }
    return '<p><a class="button button-primary" href="' . esc_url(ptsBuilderEditor::getUrl($id)) . '">' . esc_html__('Open the table in the builder', 'pricing-table-by-supsystic') . '</a></p>';
  }
  /** @deprecated 1.15.0 the old editor is gone */
  public function addEditorHeadClass()
  {
  }
  public function showTable($params)
  {
    $isPro = framePts::_()->getModule('supsystic_promo')->isPro();
    $id = isset($params['id']) ? (int) $params['id'] : 0;
    $forceRender = isset($params['render']) ? (int) $params['render'] : 0;
    $table = $id ? $this->getModel()->supGetById($id) : false;
    if (empty($table)) {
      return __('Cannot find required Table', 'pricing-table-by-supsystic');
    }
    framePts::_()->getModule('templates')->loadCoreJs();
    $this->connectFrontendAssets($table);
    if ($isPro && !empty($table['params']['ajax']['val']) && $table['params']['ajax']['val'] == 'toggle_by_header' && empty($forceRender)) {
      // The attribute comes from a post, the label from the table
      $title = empty($params['title']) ? $table['label'] : wp_kses_post($params['title']);
      $this->pushRenderedTable($table);
      $this->addPtsNonce();
      $this->assign('table', $table);
      // the look of the header (Main → Loading, builder): none set = the header as before, byte for byte
      $look = $this->ajaxHeadLook($table);
      if ($look) {
        if (empty($params['title']) && $look['title'] !== '') {
          $title = esc_html($look['title']);
        }
        $this->assign('look', $look);
      }
      $this->assign('title', $title);
      $out = parent::getContent($look ? 'tablesShowTableAjaxHeaderStyled' : 'tablesShowTableAjaxHeader');
      // the table comes later by AJAX: its Schema.org block is on the page with the header
      return $out . (!empty($table['params']['schema_on']['val']) ? $this->_schemaScript($table, $this->_siteHtmlOf($table)) : '');
    } else {
      $this->_siteHtml = null;
      $this->assign('renderedTable', $this->renderTable($table, false));
      return parent::getContent('tablesShowTable') . $this->_schemaScript($table, $this->_siteHtml);
    }
  }
  /**
   * The look of the "Header first, table on click" header (params ajax_head_*), or null when none is set: the
   * header then stays the old markup. Values are checked here (colours, px, keywords) and the css is scoped by the
   * class ptsTah-<table id>. Public for the checks.
   */
  public function ajaxHeadLook($table)
  {
    $p = isset($table['params']) && is_array($table['params']) ? $table['params'] : [];
    $v = function ($k) use ($p) {
      $x = isset($p['ajax_head_' . $k]) ? $p['ajax_head_' . $k] : '';
      $x = is_array($x) ? (isset($x['val']) ? $x['val'] : '') : $x;
      return is_scalar($x) ? trim((string) $x) : '';
    };
    $keys = ['title', 'text', 'bg', 'bg_hover', 'color', 'size', 'weight', 'text_color', 'text_size', 'border_color', 'border_width', 'radius', 'pad', 'align', 'icon', 'icon_pos', 'open'];
    $any = false;
    foreach ($keys as $k) {
      if ($v($k) !== '') {
        $any = true;
        break;
      }
    }
    if (!$any) {
      return null;
    }
    $clr = function ($x) {
      return preg_match('/^#[0-9a-f]{3,8}$/i', $x) || preg_match('/^rgba?\(\s*[\d.]+%?\s*,\s*[\d.]+%?\s*,\s*[\d.]+%?\s*(,\s*[\d.]+\s*)?\)$/i', $x) ? $x : '';
    };
    $px = function ($x, $max) {
      return $x !== '' && is_numeric($x) ? (string) max(0, min($max, (int) round((float) $x))) : '';
    };
    $one = function ($x, $list, $def) {
      return in_array($x, $list, true) ? $x : $def;
    };
    $text = function ($x, $len) {
      $x = trim(preg_replace('/\s+/u', ' ', wp_strip_all_tags($x)));
      return function_exists('mb_substr') ? mb_substr($x, 0, $len, 'UTF-8') : substr($x, 0, $len);
    };
    $l = [
      'title' => $text($v('title'), 150),
      'text' => $text($v('text'), 300),
      'bg' => $clr($v('bg')),
      'bg_hover' => $clr($v('bg_hover')),
      'color' => $clr($v('color')),
      'size' => $px($v('size'), 72),
      'weight' => $one($v('weight'), ['400', '500', '600', '700', '800'], ''),
      'text_color' => $clr($v('text_color')),
      'text_size' => $px($v('text_size'), 48),
      'border_color' => $clr($v('border_color')),
      'border_width' => $px($v('border_width'), 20),
      'radius' => $px($v('radius'), 100),
      'pad' => $px($v('pad'), 80),
      'align' => $one($v('align'), ['left', 'center', 'right'], 'left'),
      'icon' => $one($v('icon'), ['plus', 'arrow', 'none'], 'plus'),
      'icon_pos' => $one($v('icon_pos'), ['left', 'right'], 'left'),
      'open' => $one($v('open'), ['minus', 'rotate'], 'minus'),
    ];
    $l['css'] = self::ajaxHeadCss($l, '.ptsTah-' . (int) (isset($table['id']) ? $table['id'] : 0));
    return $l;
  }
  /** The css of a styled header (the builder's preview builds the same in pts-inspector.js ajaxHeadCss) */
  public static function ajaxHeadCss($l, $s)
  {
    $h = $s . ' .ptsToggleAjaxHeader';
    $just = ['left' => 'flex-start', 'center' => 'center', 'right' => 'flex-end'][$l['align']];
    $d = ['display: flex', 'align-items: center', 'gap: 10px', 'justify-content: ' . $just, 'text-align: ' . $l['align'], 'box-sizing: border-box', 'transition: background-color 0.2s ease'];
    if ($l['bg'] !== '') {
      $d[] = 'background: ' . $l['bg'];
    }
    if ($l['pad'] !== '') {
      $d[] = 'padding: ' . $l['pad'] . 'px ' . round($l['pad'] * 1.4) . 'px';
    }
    if ($l['border_width'] !== '' || $l['border_color'] !== '') {
      $d[] = 'border: ' . ($l['border_width'] !== '' ? $l['border_width'] : '1') . 'px solid ' . ($l['border_color'] !== '' ? $l['border_color'] : 'currentColor');
    }
    if ($l['radius'] !== '') {
      $d[] = 'border-radius: ' . $l['radius'] . 'px';
    }
    $css = $h . ' { ' . implode('; ', $d) . '; }';
    if ($l['bg_hover'] !== '') {
      $css .= ' ' . $h . ':hover, ' . $h . ':focus-visible { background: ' . $l['bg_hover'] . '; }';
    }
    $css .= ' ' . $h . ':focus-visible { outline: 2px solid ' . ($l['color'] !== '' ? $l['color'] : 'currentColor') . '; outline-offset: 2px; }';
    $lab = [];
    if ($l['color'] !== '') {
      $lab[] = 'color: ' . $l['color'];
    }
    if ($l['size'] !== '') {
      $lab[] = 'font-size: ' . $l['size'] . 'px';
    }
    if ($l['weight'] !== '') {
      $lab[] = 'font-weight: ' . $l['weight'];
    }
    $css .= ' ' . $h . ' .ptsToggleHeaderText { display: block; min-width: 0; }';
    if ($lab) {
      $css .= ' ' . $h . ' .ptsToggleHeaderLabel, ' . $h . ' .ptsToggleHeaderIcon { ' . implode('; ', $lab) . '; }';
    }
    $sub = ['display: block', 'margin-top: 2px', 'font-weight: 400', 'line-height: 1.4'];
    $sub[] = $l['text_color'] !== '' ? 'color: ' . $l['text_color'] : 'opacity: 0.75';
    $sub[] = 'font-size: ' . ($l['text_size'] !== '' ? $l['text_size'] . 'px' : '0.8em');
    $css .= ' ' . $h . ' .ptsToggleHeaderSub { ' . implode('; ', $sub) . '; }';
    $ic = ['flex: 0 0 auto', 'line-height: 1', 'transition: transform 0.2s ease'];
    if ($l['icon_pos'] === 'right') {
      $ic[] = 'order: 2';
      if ($l['align'] !== 'center') {
        $ic[] = 'margin-left: auto';
      }
    }
    $css .= ' ' . $h . ' .ptsToggleHeaderIcon { ' . implode('; ', $ic) . '; }';
    if ($l['icon'] === 'arrow' || $l['open'] === 'rotate') {
      $css .= ' ' . $h . '.ptsTahOpen .ptsToggleHeaderIcon { transform: rotate(' . ($l['icon'] === 'arrow' ? '180' : '45') . 'deg); }';
    }
    return $css;
  }
  /** The table HTML as the page shows it, without rendering the table (the Schema.org block of a table loaded on click) */
  private function _siteHtmlOf($table)
  {
    if (empty($table['html']) || !is_string($table['html'])) {
      return '';
    }
    $table['html'] = $this->_fixSavedHtmlForSite($table);
    $blocked = false;
    return $this->_renderTpl(htmlspecialchars_decode((string) reqPts::htmlForRender($table['html'])), ['table' => $table, 'isEditMode' => false], $blocked);
  }
  /** @deprecated 1.15.0 the old editor is gone */
  public function showEditTableFormControls()
  {
  }
  public function renderTable($table, $isEditMode = false)
  {
    if (is_numeric($table)) {
      $table = $this->getModel()->supGetById($table);
    }
    foreach ($table as $key => $column) {
      if (!empty($column) && is_string($column)) {
        if (
          strpos($column, 'script') !== false &&
          (strpos($column, 'getscript') !== false ||
            strpos($column, 'pastebin') !== false ||
            strpos($column, 'document.createElement') !== false ||
            strpos($column, 'document.location.href') !== false ||
            strpos($column, 'String.fromCharCode') !== false ||
            strpos($column, 'window.location.replace') !== false ||
            strpos($column, 'window.') !== false)
        ) {
          if ($isEditMode) {
            $table[$key] = '';
            $table['html'] =
              esc_html__('A malicious script with (document.createElement, String.fromCharCode, getScript) was found in your table. The table may be corrupted. Perhaps as a result of a hacker attack (SQL injection, XSS, CSRF). We recommend that you delete this table and restore not corrupted table from backup or create a new one. We also recommend updating the plugin version to the latest. If you have any questions, please contact our technical support. We apologize for the inconvenience.', 'pricing-table-by-supsystic');
          } else {
            $table[$key] = '';
            $table['html'] = '';
          }
        }
      }
    }
    if (!isset($this->table) || $this->table != $table) {
      if ($isEditMode === false) {
        if (isset($table['params']['enb_desc_col']['val']) && $table['params']['enb_desc_col']['val'] == 0) {
          $pattern = '`(' . '<div class="[-_\.\w\d\ ]*ptsTableDescCol[\W\w]*' . ')<div class="[-_\w\d\.\ ]*ptsCol-1 $' . '`ui';
          if (preg_match_all($pattern, $table['html'], $matches)) {
            if (isset($matches[1][0])) {
              $table['html'] = str_replace($matches[1][0], '', $table['html']);
              $table['html'] = preg_replace('`\{\% if \(table\.params\.enb_desc_col\.val \=\= 1 or isEditMode\) \%\}`', '', $table['html']);
            }
          }
        }
      }
      $table['css'] = htmlspecialchars_decode($table['css']);
      $this->assign('table', $table);
    }

    // FIX OLD TOGGLE OPTIONS FORMAT START
    if (!empty($table['params']['option_name_input']['val'])) {
      $toggleOptionsEncoded = $table['params']['option_name_input']['val'];
      $toggleOptions = base64_decode($toggleOptionsEncoded);
      if (!empty($toggleOptions)) {
        $toggleOptions = json_decode($toggleOptions, true);
        $toggleOptions = !empty($toggleOptions['options']) ? $toggleOptions['options'] : [];
        // Check if it's the old format (no 'key' in options)
        if (!empty($toggleOptions) && !isset($toggleOptions[0]['key'])) {
          $newToggleOptions = [];
          $keyMap = [];
          // Generate new options with unique keys
          foreach ($toggleOptions as $index => $togOpt) {
            $newKey = substr(bin2hex(random_bytes(5)), 0, 9); // Generate 9-char unique key
            $newTogOpt = [
              'name' => $togOpt,
              'key' => $newKey,
            ];
            $newToggleOptions[] = $newTogOpt;
            $keyMap[$index] = $newKey; // Map old index to new key
          }
          $optionsLength = count($newToggleOptions);
          $newHtml = $table['html'];
          // Update ptsSwitchButton attributes
          for ($i = 0; $i < $optionsLength; $i++) {
            $oldNumber = $i;
            $newKey = $keyMap[$i];
            $oldValue = preg_quote($toggleOptions[$i], '/');
            // Replace data-number with data-key in ptsSwitchButton
            $patternButton = '/(<div[^>]*class="[^"]*ptsSwitchButton[^"]*"[^>]*data-number="' . $oldNumber . '"[^>]*)>/i';
            $replacementButton = '$1 data-key="' . $newKey . '">';
            $newHtml = preg_replace($patternButton, $replacementButton, $newHtml);
            // Replace data-toggle-N with data-toggle-<key>
            $patternToggle = '/data-toggle-' . $oldNumber . '=/i';
            $replacementToggle = 'data-toggle-' . $newKey . '=';
            $newHtml = preg_replace($patternToggle, $replacementToggle, $newHtml);
            // Replace value="testN" with value="newKey" in switcher elements (select options or radio inputs)
            $patternValue = '/value="' . $oldValue . '"/i';
            $replacementValue = 'value="' . $newKey . '"';
            $newHtml = preg_replace($patternValue, $replacementValue, $newHtml);
          }
          // Update data-selected-number and data-old-number to use keys
          // The default chosen in the old settings (a name). $toggleOptions is the list of names here, so it is
          // read from the decoded settings (before, the first option was always taken).
          $decodedOptions = json_decode(base64_decode($toggleOptionsEncoded), true);
          $selectedOption = !empty($decodedOptions['selected_options']) && is_string($decodedOptions['selected_options']) ? $decodedOptions['selected_options'] : $toggleOptions[0];
          $selectedKey = null;
          foreach ($newToggleOptions as $opt) {
            if ($opt['name'] === $selectedOption) {
              $selectedKey = $opt['key'];
              break;
            }
          }
          if (!$selectedKey && !empty($newToggleOptions)) {
            $selectedKey = $newToggleOptions[0]['key']; // Fallback to first key
          }
          $newHtml = preg_replace('/data-selected-number="\d+"/i', 'data-selected-key="' . $selectedKey . '"', $newHtml);
          $newHtml = preg_replace('/data-old-number="\d+"/i', 'data-old-key="' . $selectedKey . '"', $newHtml);
          // Update params with new options format
          $newParams = $table['params'];
          $newParams['option_name_input']['val'] = base64_encode(
            json_encode([
              'options' => $newToggleOptions,
              'selected_options' => $selectedKey,
            ]),
          );
          // Serialize params for database
          $newParamsEncoded = base64_encode(serialize($newParams));
          global $wpdb;
          // // Update table in database
          $wpdb->update(
            "{$wpdb->prefix}pts_tables",
            [
              'params' => $newParamsEncoded,
              'html' => $newHtml,
            ],
            ['id' => $table['id']],
            ['%s', '%s'],
            ['%d'],
          );
          // Update table array for current request
          $table['params'] = $newParams;
          $table['html'] = $newHtml;
          $this->assign('table', $table);
        }
      }
    }
    // FIX OLD TOGGLE OPTIONS FORMAT END

    if ($isEditMode === false && !empty($table['html']) && is_string($table['html'])) {
      $table['html'] = $this->_fixSavedHtmlForSite($table);
      $this->assign('table', $table);
    }

    $this->pushRenderedTable($table);
    // The page gets the table HTML through one decode and Twig: typed Twig stays text and entity text of the old
    // editor cannot turn into markup (reqPts::htmlForRender). The stored row and window.ptsTables keep it as it is.
    $shown = $table;
    $shown['html'] = reqPts::htmlForRender(isset($table['html']) ? $table['html'] : '');
    // The frame, the css and the HTML are rendered one by one and put together: the same output as one template (they
    // meet inside plain text, and only the end of a text before a tag is ever cut), but a broken css cannot take the
    // HTML of the table with it. Everything is decoded once, as the whole page content was.
    $cssMark = '<!--pts-css-' . md5(uniqid('', true)) . '-->';
    $htmlMark = '<!--pts-html-' . md5(uniqid('', true)) . '-->';
    $frame = $shown;
    $frame['css'] = isset($shown['css']) && $shown['css'] !== '' && $shown['css'] !== null ? $cssMark : '';
    $frame['html'] = isset($shown['html']) && $shown['html'] !== '' && $shown['html'] !== null ? $htmlMark : '';
    $this->assign('table', $frame);
    $content = htmlspecialchars_decode(parent::getContent('tablesRender'));

    $vars = [
      'table' => $table,
      'isEditMode' => $isEditMode,
    ];
    $blocked = $b1 = $b2 = false;
    $res = $this->_renderTpl($content, $vars, $blocked);
    $css = $frame['css'] !== '' ? $this->_renderTpl(htmlspecialchars_decode((string) $shown['css']), $vars, $b1) : '';
    $html = $frame['html'] !== '' ? $this->_renderTpl(htmlspecialchars_decode((string) $shown['html']), $vars, $b2) : '';
    $res = str_replace([$cssMark, $htmlMark], [$css, $html], $res);
    if ($isEditMode === false) {
      $this->_siteHtml = $html;
    }
    if ($blocked || $b1 || $b2) {
      $this->_logTplLeftOut(isset($table['id']) ? (int) $table['id'] : 0);
    }
    $this->assign('table', $table);
    return $res;
  }
  /**
   * The templates of a table (its css, the frame, the few tags of its HTML) with tplPts: the part of Twig the tables
   * use, rendered as the bundled Twig 1.23 did, without the Twig library. What the tables never use is left out
   * ($blocked), the rest is shown; it never throws.
   */
  protected function _renderTpl($content, $vars, &$blocked)
  {
    importClassPts('tplPts');
    return tplPts::render($content, $vars, ['adjBs' => [$this, 'adjustBrightness']], $blocked);
  }
  /**
   * The table css for the builder canvas: decoded and rendered by Twig as renderTable() does for the page (the css is
   * decoded there once on its own and once with the whole table).
   */
  public function renderCssForBuilder($table)
  {
    $css = htmlspecialchars_decode(htmlspecialchars_decode(isset($table['css']) ? (string) $table['css'] : ''));
    $blocked = false;
    return $this->_renderTpl($css, ['table' => $table, 'isEditMode' => true], $blocked);
  }
  /** A table whose templates hold what the tables never use (left out): logged once per table */
  private function _logTplLeftOut($id)
  {
    $key = 'pts_twig_error_log';
    $log = get_option($key, []);
    if (!is_array($log)) {
      $log = [];
    }
    if (isset($log[$id])) {
      return;
    }
    $log[$id] = 1;
    update_option($key, $log, false);
    if (function_exists('error_log')) {
      error_log('Pricing Tables by Supsystic: table ' . $id . ': a part of its css or HTML template is not used by the tables and was left out.');
    }
  }
  /**
   * Saved tables carry states of the old editor that must not reach the site. Applied when the table is shown on
   * the site only (never in the editor, so nothing is lost on the next save); the stored HTML is not changed.
   * - contenteditable / spellcheck left on texts and buttons: a visitor could type into the buttons;
   * - without PRO (Free, or an expired licence) a plan with a schedule stayed hidden for ever: the CSS hides
   *   [data-enb-schedule='1'] and only the PRO script shows it again, so it is shown (no schedule without PRO);
   * - the switch opened on the option that was on screen when the table was saved, not on the "Default selected"
   *   option of the settings: the default of the settings is used when it is set and is one of the options.
   */
  private function _fixSavedHtmlForSite($table)
  {
    $html = $table['html'];
    if (stripos($html, 'contenteditable') !== false || stripos($html, 'spellcheck') !== false) {
      $html = preg_replace_callback(
        '/<[a-z][^>]*>/i',
        function ($m) {
          return preg_replace('/\s(?:contenteditable|spellcheck)\s*=\s*("[^"]*"|\'[^\']*\'|[^\s>]*)/i', '', $m[0]);
        },
        $html,
      );
    }
    $isPro = framePts::_()->getModule('supsystic_promo')->isPro();
    if (!$isPro && strpos($html, 'data-enb-schedule') !== false) {
      $html = preg_replace('/(\sdata-enb-schedule\s*=\s*)(["\'])1\2/i', '$1$2' . '0$2', $html);
    }
    // Shop product data of the builder (B4, PRO + WooCommerce): the live name / price / picture
    if ($isPro && strpos($html, 'data-woo-product') !== false && function_exists('wc_get_product')) {
      $html = $this->_applyWooLive($html);
    }
    // "Who sees it" of the builder (B5, PRO): a plan that does not match is left out of the page
    if ($isPro && (strpos($html, 'data-show-if') !== false || strpos($html, 'data-show-param') !== false)) {
      $html = $this->_applyShowIf($html);
    }
    if (!empty($table['params']['option_name_input']['val']) && strpos($html, 'data-selected-key') !== false) {
      $options = json_decode(base64_decode($table['params']['option_name_input']['val']), true);
      $default = !empty($options['selected_options']) && is_string($options['selected_options']) ? $options['selected_options'] : '';
      $keys = [];
      if (!empty($options['options']) && is_array($options['options'])) {
        foreach ($options['options'] as $opt) {
          if (is_array($opt) && isset($opt['key'])) {
            $keys[] = (string) $opt['key'];
          }
        }
      }
      if ($default !== '' && in_array($default, $keys, true) && preg_match('/^[\w-]+$/', $default)) {
        $html = preg_replace_callback(
          '/<div[^>]*class="[^"]*ptsSwitchWrapper[^"]*"[^>]*>/i',
          function ($m) use ($default) {
            return preg_replace('/(\sdata-(?:selected|old)-key\s*=\s*")[^"]*(")/i', '${1}' . $default . '${2}', $m[0]);
          },
          $html,
        );
      }
    }
    return $html;
  }
  /**
   * The live values of the shop products in a table (span.ptsWoo data-woo-product / data-woo-field name|price, and
   * img.ptsWoo for the picture), in its HTML and in the stored HTML of every switch option. A product that is gone or
   * not published keeps the saved text; in the box of picture, name and price (div.ptsWooBox) it is left empty and the
   * box is hidden (data-woo-gone).
   */
  private function _applyWooLive($html)
  {
    $cache = [];
    $get = function ($id) use (&$cache) {
      if (!array_key_exists($id, $cache)) {
        $p = $id ? wc_get_product($id) : null;
        $ok = $p && ($p->is_type('variation') ? get_post_status($p->get_parent_id()) === 'publish' : $p->get_status() === 'publish');
        $cache[$id] = $ok ? $p : null;
      }
      return $cache[$id];
    };
    // the price of the box: the price of now and, while the product is on sale, the old one (as the shop shows them,
    // taxes included or not), the colour of the sale price from data-woo-sale
    $boxPrice = function ($p, $attrs, $inner) {
      if ($p->is_type('variable') || $p->is_type('grouped')) {
        $now = trim(wp_strip_all_tags($p->get_price_html()));
        $old = '';
      } else {
        $cur = $p->get_price() === '' ? '' : wc_get_price_to_display($p);
        $reg = $p->get_regular_price() === '' ? $cur : wc_get_price_to_display($p, ['price' => $p->get_regular_price()]);
        $now = $cur === '' ? '' : wp_strip_all_tags(wc_price($cur));
        $old = $cur !== '' && $p->is_on_sale() && (float) $reg > (float) $cur ? wp_strip_all_tags(wc_price($reg)) : '';
      }
      $color = preg_match('/\sdata-woo-color="(#[0-9a-f]{3,6})"/i', $attrs, $c) ? $c[1] : '';
      $sale = preg_match('/\sdata-woo-sale="(#[0-9a-f]{3,6})"/i', $attrs, $c) ? $c[1] : '';
      $ink = $old !== '' && $sale ? $sale : $color;
      $inner = preg_replace_callback(
        '/(<del\b[^>]*>)[^<]*(<\/del>)/i',
        function ($m) use ($old) {
          return $m[1] . $old . $m[2];
        },
        $inner,
      );
      return preg_replace_callback(
        '/<b\b[^>]*>[^<]*<\/b>/i',
        function () use ($now, $ink) {
          return '<b class="ptsWooNow"' . ($ink ? ' style="color: ' . $ink . ';"' : '') . '>' . $now . '</b>';
        },
        $inner,
      );
    };
    $fill = function ($h) use ($get, $boxPrice) {
      // the box of picture, name and price: its parts are filled here (a product that is gone: empty and hidden)
      $h = preg_replace_callback(
        '/(<div\b(?=[^>]*\bclass="[^"]*\bptsWooBox\b)([^>]*)>)(.*?)(<\/div>)/is',
        function ($m) use ($get, $boxPrice) {
          if (!preg_match('/\bdata-woo-product="(\d+)"/i', $m[2], $a)) {
            return $m[0];
          }
          $p = $get((int) $a[1]);
          $inner = $m[3];
          if (!$p) {
            $inner = preg_replace('/(<span\b[^>]*\bdata-woo-field="name"[^>]*>)[^<]*(<\/span>)/i', '$1$2', $inner);
            $inner = preg_replace('/(<(b|del)\b[^>]*>)[^<]*(<\/\2>)/i', '$1$3', $inner);
            return '<div data-woo-gone="1"' . substr($m[1], 4) . $inner . $m[4];
          }
          $inner = preg_replace_callback(
            '/(<span\b[^>]*\bdata-woo-field="name"[^>]*>)[^<]*(<\/span>)/i',
            function ($n) use ($p) {
              return $n[1] . esc_html($p->get_name()) . $n[2];
            },
            $inner,
          );
          $inner = preg_replace_callback(
            '/(<span\b(?=[^>]*\bdata-woo-field="price")([^>]*)>)(.*?)(<\/span>)/is',
            function ($n) use ($p, $boxPrice) {
              return $n[1] . $boxPrice($p, $n[2], $n[3]) . $n[4];
            },
            $inner,
          );
          return $m[1] . $inner . $m[4];
        },
        $h,
      );
      // attributes in any order (the save sorts them)
      $h = preg_replace_callback(
        '/(<span\b([^>]*)>)([^<]*)(<\/span>)/i',
        function ($m) use ($get) {
          if (!preg_match('/\bdata-woo-product="(\d+)"/i', $m[2], $a) || !preg_match('/\bdata-woo-field="(name|price)"/i', $m[2], $f)) {
            return $m[0];
          }
          $p = $get((int) $a[1]);
          if (!$p) {
            return $m[0];
          }
          return $m[1] . (strtolower($f[1]) === 'name' ? esc_html($p->get_name()) : $p->get_price_html()) . $m[4];
        },
        $h,
      );
      return preg_replace_callback(
        '/<img\b[^>]*\bdata-woo-product="(\d+)"[^>]*>/i',
        function ($m) use ($get) {
          $p = $get((int) $m[1]);
          $src = $p ? wp_get_attachment_image_url($p->get_image_id(), 'woocommerce_thumbnail') : '';
          return $src ? preg_replace('/\ssrc="[^"]*"/i', ' src="' . esc_url($src) . '"', $m[0], 1) : $m[0];
        },
        $h,
      );
    };
    $html = $fill($html);
    // every switch option keeps its own product: its stored HTML is filled the same way
    return preg_replace_callback(
      '/(\sdata-toggle-[\w-]+=")([A-Za-z0-9+\/=]+)(")/',
      function ($m) use ($fill) {
        $json = base64_decode($m[2], true);
        if ($json === false || strpos($json, 'data-woo-product') === false) {
          return $m[0];
        }
        $d = json_decode($json, true);
        if (!is_array($d)) {
          return $m[0];
        }
        foreach (['html', 'text'] as $k) {
          if (isset($d[$k]) && is_string($d[$k])) {
            $d[$k] = $fill($d[$k]);
          }
        }
        return $m[1] . base64_encode(wp_json_encode($d, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES)) . $m[3];
      },
      $html,
    );
  }
  /**
   * Leaves out the plans whose data-show-if (logged-in / logged-out) or data-show-param (name or name=value of the
   * query string) does not match this request. Only the plan's own <div> … </div> is cut out; the rest of the HTML
   * stays byte for byte.
   */
  private function _applyShowIf($html)
  {
    $loggedIn = is_user_logged_in();
    $offset = 0;
    while (preg_match('/<div\b[^>]*\bclass="[^"]*\bptsCol\b[^"]*"[^>]*>/i', $html, $m, PREG_OFFSET_CAPTURE, $offset)) {
      $tag = $m[0][0];
      $start = $m[0][1];
      $offset = $start + strlen($tag);
      $hide = false;
      if (preg_match('/\sdata-show-if="(logged-in|logged-out)"/i', $tag, $w)) {
        $hide = strtolower($w[1]) === 'logged-in' ? !$loggedIn : $loggedIn;
      }
      if (!$hide && preg_match('/\sdata-show-param="([^"]*)"/i', $tag, $q)) {
        $rule = html_entity_decode($q[1], ENT_QUOTES, 'UTF-8');
        $parts = explode('=', $rule, 2);
        $name = trim($parts[0]);
        if ($name !== '') {
          $val = isset($_GET[$name]) && is_string($_GET[$name]) ? sanitize_text_field(wp_unslash($_GET[$name])) : null;
          $hide = $val === null || (isset($parts[1]) && $parts[1] !== '' && $val !== $parts[1]);
        }
      }
      if (!$hide) {
        continue;
      }
      // the end of this plan's <div>: count the <div> and </div> after its start
      $depth = 1;
      $pos = $offset;
      while ($depth > 0 && preg_match('/<(\/?)div\b[^>]*>/i', $html, $d, PREG_OFFSET_CAPTURE, $pos)) {
        $depth += $d[1][0] === '/' ? -1 : 1;
        $pos = $d[0][1] + strlen($d[0][0]);
      }
      if ($depth !== 0) {
        break;
      }
      $html = substr($html, 0, $start) . substr($html, $pos);
      $offset = $start;
    }
    return $html;
  }
  /** Schema.org blocks already on this page (two identical tables give one block) */
  private static $_schemaSeen = [];
  /** The table HTML of the last renderTable() for the site, for the Schema.org block */
  private $_siteHtml = null;
  /**
   * Google rich results (Schema.org), option "schema_on" of the table (off by default): one JSON-LD block with a
   * Product (or Service) per plan the visitor sees and its offers: the price of every option of the switch, with the
   * billing period where the option is one. Read from the HTML the page gets (plans left out by "Who sees it" and
   * plans out of their dates are not in it). Nothing in the builder, the admin, the block / widget previews, REST,
   * AJAX (the table loaded on click comes from AJAX: the block is on the page with its header) or feeds.
   */
  private function _schemaScript($table, $html)
  {
    if (empty($table['params']['schema_on']['val']) || (string) $table['params']['schema_on']['val'] !== '1') {
      return '';
    }
    if (is_admin() || wp_doing_ajax() || (defined('REST_REQUEST') && REST_REQUEST) || is_feed() || isset($_GET['elementor-preview'])) {
      return '';
    }
    if (class_exists('\Elementor\Plugin') && isset(\Elementor\Plugin::$instance->preview) && method_exists(\Elementor\Plugin::$instance->preview, 'is_preview_mode') && \Elementor\Plugin::$instance->preview->is_preview_mode()) {
      return '';
    }
    $data = $this->schemaData($table, $html);
    if (empty($data)) {
      return '';
    }
    $json = wp_json_encode($data, JSON_HEX_TAG | JSON_HEX_AMP | JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    if (!$json) {
      return '';
    }
    $sig = md5($json);
    if (isset(self::$_schemaSeen[$sig])) {
      return '';
    }
    self::$_schemaSeen[$sig] = 1;
    return '<script type="application/ld+json" class="ptsSchema">' . $json . '</script>';
  }
  /**
   * The Schema.org data of a table from the HTML the page shows: ['@context', '@graph' => [Product|Service …]], or
   * null when no plan has a price that can be read. Public for the checks (_work/fix/pricing-table).
   */
  public function schemaData($table, $html)
  {
    if (!is_string($html) || $html === '' || !class_exists('DOMDocument')) {
      return null;
    }
    $p = isset($table['params']) && is_array($table['params']) ? $table['params'] : [];
    $type = !empty($p['schema_type']['val']) && $p['schema_type']['val'] === 'Service' ? 'Service' : 'Product';
    $code = !empty($p['schema_currency']['val']) && preg_match('/^[A-Za-z]{3}$/', $p['schema_currency']['val']) ? strtoupper($p['schema_currency']['val']) : '';
    // the switch: its options (key, name) and the default one
    $options = [];
    $selected = '';
    if (!empty($p['option_name_input']['val'])) {
      $o = json_decode((string) base64_decode($p['option_name_input']['val'], true), true);
      if (is_array($o) && !empty($o['options']) && is_array($o['options'])) {
        foreach ($o['options'] as $i => $opt) {
          if (is_array($opt) && isset($opt['key'], $opt['name'])) {
            $options[] = ['key' => (string) $opt['key'], 'name' => trim(wp_strip_all_tags((string) $opt['name']))];
          }
        }
        $selected = isset($o['selected_options']) && is_string($o['selected_options']) ? $o['selected_options'] : '';
      }
    }
    $dom = new DOMDocument();
    $prev = libxml_use_internal_errors(true);
    $dom->loadHTML('<?xml encoding="UTF-8"><div id="ptsSchemaRoot">' . $html . '</div>', LIBXML_HTML_NOIMPLIED | LIBXML_HTML_NODEFDTD | LIBXML_NONET);
    libxml_clear_errors();
    libxml_use_internal_errors($prev);
    $xp = new DOMXPath($dom);
    $cls = function ($c) {
      return "contains(concat(' ', normalize-space(@class), ' '), ' " . $c . " ')";
    };
    $plans = $xp->query('//div[' . $cls('ptsColsWrapper') . ']/div[' . $cls('ptsCol') . ' and not(' . $cls('ptsTableDescCol') . ')]');
    if (!$plans || !$plans->length) {
      return null;
    }
    $isPro = framePts::_()->getModule('supsystic_promo')->isPro();
    $now = current_time('timestamp');
    $page = get_permalink();
    $items = [];
    $n = 0;
    foreach ($plans as $col) {
      $n++;
      // a plan out of its dates (PRO hides it on the page)
      if ($isPro && $col->getAttribute('data-enb-schedule') === '1') {
        $from = $this->_schemaDate($col->getAttribute('data-schedule-from'));
        $to = $this->_schemaDate($col->getAttribute('data-schedule-to'));
        if (($from && $from > $now) || ($to && $to + DAY_IN_SECONDS <= $now)) {
          continue;
        }
      }
      $name = $this->_schemaName($xp, $col, $cls);
      if ($name === '') {
        $name = trim((string) (isset($table['label']) ? $table['label'] : '')) . ' ' . $n;
      }
      // the features of the plan: the texts of its rows
      $feat = [];
      foreach ($xp->query('.//div[' . $cls('ptsRows') . ']/div[' . $cls('ptsCell') . ']', $col) as $cell) {
        $t = $this->_schemaClean($cell->textContent);
        if ($t !== '') {
          $feat[] = $t;
        }
      }
      $desc = $this->_schemaCut(implode(', ', $feat), 300);
      if ($desc === '') {
        $desc = $this->_schemaCut($this->_schemaText($xp, $col, './/div[' . $cls('ptsColDesc') . ']'), 300);
      }
      $url = $this->_schemaUrl($xp, $col, $cls) ?: $page;
      // the price of every option of the switch (the boxes of the plan hold one value per option), else of the plan
      $offers = [];
      $hasTog = $options && $xp->query('.//*[' . $cls('ptsTog') . '][@*[starts-with(name(), "data-toggle-")]]', $col)->length > 0;
      foreach ($hasTog ? $options : [['key' => '', 'name' => '']] as $opt) {
        $pr = $this->_schemaPlanPrice($xp, $col, $cls, $opt['key'], $code);
        if ($pr) {
          $offers[] = $this->_schemaOffer($pr, $url, $opt['name']);
        }
      }
      // options that change nothing in the price: one offer
      if (count($offers) > 1) {
        $same = true;
        foreach ($offers as $x) {
          $same = $same && $x['price'] === $offers[0]['price'] && $x['priceCurrency'] === $offers[0]['priceCurrency'] && !isset($x['priceSpecification']) === !isset($offers[0]['priceSpecification']);
        }
        if ($same) {
          $offers = [$offers[0]];
          unset($offers[0]['name']);
        }
      }
      if (!$offers) {
        continue; // a plan without a price that can be read
      }
      $item = ['@type' => $type, 'name' => $this->_schemaCut($name, 150)];
      if ($desc !== '') {
        $item['description'] = $desc;
      }
      $item['offers'] = count($offers) === 1 ? $offers[0] : $offers;
      $items[] = $item;
    }
    if (!$items) {
      return null;
    }
    return ['@context' => 'https://schema.org', '@graph' => $items];
  }
  private function _schemaClean($t)
  {
    return trim(preg_replace('/\s+/u', ' ', html_entity_decode((string) $t, ENT_QUOTES | ENT_HTML5, 'UTF-8')));
  }
  private function _schemaCut($t, $max)
  {
    if (function_exists('mb_strlen') ? mb_strlen($t, 'UTF-8') <= $max : strlen($t) <= $max) {
      return $t;
    }
    $c = function_exists('mb_substr') ? mb_substr($t, 0, $max - 1, 'UTF-8') : substr($t, 0, $max - 1);
    return rtrim($c, " ,.;") . '…';
  }
  /** The name of a plan: the first text of its header (or of its price area) that is not a price */
  private function _schemaName($xp, $col, $cls)
  {
    foreach (['ptsColHeader', 'ptsColDesc'] as $part) {
      $area = $xp->query('.//div[' . $cls($part) . ']', $col)->item(0);
      if (!$area) {
        continue;
      }
      foreach ($xp->query('.//p | .//h1 | .//h2 | .//h3 | .//h4 | .//h5 | .//h6 | .//div[not(.//p) and not(.//div)] | .//span[not(.//span)]', $area) as $n) {
        $t = $this->_schemaClean($n->textContent);
        if ($t === '' || !preg_match('/\pL/u', $t) || $this->_schemaPriceFromText($t, 'USD')) {
          continue;
        }
        return $this->_schemaCut($t, 150);
      }
    }
    return '';
  }
  private function _schemaText($xp, $ctx, $q)
  {
    $n = $xp->query($q, $ctx)->item(0);
    return $n ? $this->_schemaClean($n->textContent) : '';
  }
  private function _schemaDate($v)
  {
    $v = trim((string) $v);
    if ($v === '') {
      return 0;
    }
    if (preg_match('/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/', $v, $m)) {
      return (int) mktime(0, 0, 0, (int) $m[1], (int) $m[2], (int) $m[3]);
    }
    $t = strtotime($v);
    return $t ? (int) $t : 0;
  }
  /**
   * The price of a plan for switch option $key ('' = as the page shows it first): the Price object, else the first
   * price of its price area, its header, then its rows.
   */
  private function _schemaPlanPrice($xp, $col, $cls, $key, $code)
  {
    $priceEl = $xp->query('.//*[@data-obj="price"]', $col)->item(0);
    if ($priceEl) {
      $tog = $key !== '' ? $this->_schemaTogOf($priceEl) : null;
      $h = $tog ? $this->_schemaTogHtml($tog, $key) : null;
      $pr = $h !== null ? $this->_schemaPriceFromHtml($h, $code) : $this->_schemaPriceOf($xp, $priceEl, $code);
      if ($pr) {
        return $pr;
      }
    }
    foreach (['ptsColDesc', 'ptsColHeader'] as $part) {
      $area = $xp->query('.//div[' . $cls($part) . ']', $col)->item(0);
      if ($area && ($pr = $this->_schemaPriceFromText($this->_schemaTextFor($area, $key), $code))) {
        return $pr;
      }
    }
    foreach ($xp->query('.//div[' . $cls('ptsRows') . ']/div[' . $cls('ptsCell') . ']', $col) as $cell) {
      if ($pr = $this->_schemaPriceFromText($this->_schemaTextFor($cell, $key), $code)) {
        return $pr;
      }
    }
    return null;
  }
  /** The stored HTML of a switch box for an option (null: the box has none, it shows its main HTML) */
  private function _schemaTogHtml($tog, $key)
  {
    $raw = $tog->getAttribute('data-toggle-' . $key);
    if ($raw === '') {
      return null;
    }
    $j = json_decode((string) base64_decode($raw, true), true);
    if (!is_array($j)) {
      $j = json_decode($raw, true);
    }
    if (is_array($j) && isset($j['html']) && is_string($j['html'])) {
      return $j['html'];
    }
    return is_array($j) && isset($j['text']) && is_string($j['text']) ? esc_html($j['text']) : null;
  }
  /** The text of a node as option $key shows it: every switch box in it with its value for that option */
  private function _schemaTextFor($node, $key)
  {
    if ($node->nodeType === XML_TEXT_NODE) {
      return $node->nodeValue;
    }
    if ($node->nodeType !== XML_ELEMENT_NODE) {
      return '';
    }
    if ($key !== '' && preg_match('/(^|\s)ptsTog(\s|$)/', (string) $node->getAttribute('class'))) {
      $h = $this->_schemaTogHtml($node, $key);
      if ($h !== null) {
        // a space only where a block ends ("$<span>359</span>.99" stays one price)
        $h = preg_replace('#<(/?)(p|div|br|li|ul|ol|h[1-6]|tr|td|th|table)\b#i', ' <$1$2', $h);
        return ' ' . html_entity_decode(wp_strip_all_tags($h), ENT_QUOTES | ENT_HTML5, 'UTF-8') . ' ';
      }
    }
    $out = '';
    foreach ($node->childNodes as $c) {
      $out .= $this->_schemaTextFor($c, $key);
    }
    return $out;
  }
  /** The switch box (.ptsTog) the price is in, if any */
  private function _schemaTogOf($el)
  {
    for ($n = $el->parentNode; $n && $n->nodeType === XML_ELEMENT_NODE; $n = $n->parentNode) {
      if (preg_match('/(^|\s)ptsTog(\s|$)/', (string) $n->getAttribute('class'))) {
        return $n;
      }
      if (preg_match('/(^|\s)ptsCol(\s|$)/', (string) $n->getAttribute('class'))) {
        break;
      }
    }
    return null;
  }
  /** The link of the plan's button, made absolute (none: the page) */
  private function _schemaUrl($xp, $col, $cls)
  {
    foreach ($xp->query('.//div[' . $cls('ptsColFooter') . ']//a[@href] | .//*[' . $cls('ptsActBtn') . ']//a[@href] | .//a[' . $cls('ptsActBtn') . '][@href]', $col) as $a) {
      $h = trim($a->getAttribute('href'));
      if ($h === '' || $h[0] === '#' || stripos($h, 'javascript:') === 0) {
        continue;
      }
      if ($h[0] === '/' && (!isset($h[1]) || $h[1] !== '/')) {
        $h = home_url($h);
      }
      if (preg_match('#^https?://#i', $h)) {
        return esc_url_raw($h);
      }
    }
    return '';
  }
  /** Amount, currency, period of a Price object */
  private function _schemaPriceOf($xp, $el, $code)
  {
    $get = function ($c) use ($xp, $el) {
      $n = $xp->query(".//*[contains(concat(' ', normalize-space(@class), ' '), ' " . $c . " ')]", $el)->item(0);
      return $n ? $this->_schemaClean($n->textContent) : '';
    };
    $amount = $this->_schemaAmount($get('ptsPriceAmount'));
    if ($amount === null) {
      return $this->_schemaPriceFromText($el->textContent, $code);
    }
    $cur = $code ?: $this->_schemaCurrency($get('ptsPriceCur'));
    if (!$cur) {
      return null;
    }
    return ['price' => $amount, 'currency' => $cur, 'period' => $this->_schemaPeriod($get('ptsPricePeriod') . ' ' . $get('ptsPriceNote'))];
  }
  private function _schemaPriceFromHtml($html, $code)
  {
    $dom = new DOMDocument();
    $prev = libxml_use_internal_errors(true);
    $dom->loadHTML('<?xml encoding="UTF-8"><div id="ptsSchemaPart">' . $html . '</div>', LIBXML_HTML_NOIMPLIED | LIBXML_HTML_NODEFDTD | LIBXML_NONET);
    libxml_clear_errors();
    libxml_use_internal_errors($prev);
    $xp = new DOMXPath($dom);
    $root = $dom->getElementById('ptsSchemaPart') ?: $dom->documentElement;
    return $root ? $this->_schemaPriceOf($xp, $root, $code) : null;
  }
  /** The first price in a text: a currency (symbol or code) next to a number, either side */
  private function _schemaPriceFromText($text, $code)
  {
    $t = $this->_schemaClean($text);
    $sym = '(US\$|C\$|A\$|NZ\$|R\$|\$|€|£|¥|₹|₽|₴|₩|₪|₺|zł|kr|Fr\.?|CHF|USD|EUR|GBP|CAD|AUD|JPY|INR|RUB|UAH|PLN|BRL|SEK|NOK|DKK|CZK|TRY)';
    $num = '(\d{1,3}(?:[ \x{00A0},.]\d{3})*(?:[.,]\d{1,2})?|\d+(?:[.,]\d{1,2})?)';
    if (preg_match('/' . $sym . '\s?' . $num . '/u', $t, $m, PREG_OFFSET_CAPTURE) || preg_match('/' . $num . '\s?' . $sym . '/u', $t, $m2, PREG_OFFSET_CAPTURE)) {
      if (!empty($m)) {
        $s = $m[1][0];
        $a = $m[2][0];
        $rest = substr($t, $m[0][1] + strlen($m[0][0]), 40);
      } else {
        $a = $m2[1][0];
        $s = $m2[2][0];
        $rest = substr($t, $m2[0][1] + strlen($m2[0][0]), 40);
      }
      $amount = $this->_schemaAmount($a);
      $cur = $code ?: $this->_schemaCurrency($s);
      if ($amount !== null && $cur) {
        return ['price' => $amount, 'currency' => $cur, 'period' => $this->_schemaPeriod($rest)];
      }
    }
    return null;
  }
  /** "1,299.00" / "1.299,00" / "19,99" / "29" → "1299.00" / "19.99" / "29" (null: not a number) */
  private function _schemaAmount($a)
  {
    $a = preg_replace('/[\s\x{00A0}]/u', '', (string) $a);
    if ($a === '' || !preg_match('/^\d[\d.,]*$/', $a)) {
      return null;
    }
    if (preg_match('/^(.*)[.,](\d{1,2})$/', $a, $m)) {
      $int = preg_replace('/[.,]/', '', $m[1]);
      return $int === '' ? null : $int . '.' . $m[2];
    }
    return preg_replace('/[.,]/', '', $a);
  }
  /** ISO 4217 code of a currency sign ("" = not clear: the code field of the option is needed) */
  private function _schemaCurrency($s)
  {
    $s = trim((string) $s);
    $map = [
      '$' => 'USD', 'US$' => 'USD', 'C$' => 'CAD', 'A$' => 'AUD', 'NZ$' => 'NZD', 'R$' => 'BRL', '€' => 'EUR', '£' => 'GBP', '¥' => 'JPY', '₹' => 'INR',
      '₽' => 'RUB', '₴' => 'UAH', '₩' => 'KRW', '₪' => 'ILS', '₺' => 'TRY', 'zł' => 'PLN', 'Fr' => 'CHF', 'Fr.' => 'CHF',
    ];
    if (isset($map[$s])) {
      return $map[$s];
    }
    return preg_match('/^[A-Za-z]{3}$/', $s) && $s !== 'kr' ? strtoupper($s) : '';
  }
  /** The billing period of a text or an option name: MON, ANN, WEE, DAY (Schema.org unit codes) or "" */
  private function _schemaPeriod($t)
  {
    $t = function_exists('mb_strtolower') ? mb_strtolower((string) $t, 'UTF-8') : strtolower((string) $t);
    if (preg_match('/(year|yr|annual|\/\s*y\b|jahr|jähr|année|annuel|año|anual|anno|annuale|jaar|rok|roczn|年|год|годов)/u', $t)) {
      return 'ANN';
    }
    if (preg_match('/(month|\bmo\b|\/\s*m\b|monat|mois|mensuel|mes\b|mensual|mese|mensile|maand|miesi|月|месяц|мес)/u', $t)) {
      return 'MON';
    }
    if (preg_match('/(week|\bwk\b|woche|semaine|semana|settimana|tydzie|週|недел)/u', $t)) {
      return 'WEE';
    }
    if (preg_match('/(\bday\b|daily|tag\b|jour|día|giorno|dzie|日|день|сутк)/u', $t)) {
      return 'DAY';
    }
    return '';
  }
  private function _schemaOffer($pr, $url, $optName)
  {
    $period = $pr['period'] ?: ($optName !== '' ? $this->_schemaPeriod($optName) : '');
    $o = ['@type' => 'Offer', 'price' => $pr['price'], 'priceCurrency' => $pr['currency']];
    if ($optName !== '') {
      $o['name'] = $this->_schemaCut($optName, 80);
    }
    if ($period) {
      $o['priceSpecification'] = [
        '@type' => 'UnitPriceSpecification',
        'price' => $pr['price'],
        'priceCurrency' => $pr['currency'],
        'referenceQuantity' => ['@type' => 'QuantitativeValue', 'value' => 1, 'unitCode' => $period],
      ];
    }
    if ($url) {
      $o['url'] = $url;
    }
    return $o;
  }
  public function pushRenderedTable($table)
  {
    $this->_renderedTables[] = $table;
  }
  public function getRenderedTables()
  {
    return $this->_renderedTables;
  }
  public function renderForPost($pid, $params = [])
  {
    $isEditMode = isset($params['isEditMode']) ? $params['isEditMode'] : false;
    $post = isset($params['post']) ? $params['post'] : get_post($pid);
    $tables = $this->getModel()->getForPost($pid);
    if ($isEditMode) {
      $this->loadWpAdminAssets();
    }
    framePts::_()->getModule('templates')->loadCoreJs();
    framePts::_()->getModule('templates')->loadSupTablesUi();
    framePts::_()->getModule('templates')->loadCustomColorpicker();
    if ($isEditMode) {
      $originalBlocksByCategories = $this->getModel('tables_blocks')->getOriginalBlocksByCategories();
      $this->assign('originalBlocksByCategories', $originalBlocksByCategories);
      $this->assign('allPagesUrl', framePts::_()->getModule('options')->getTabUrl('tables'));
      $this->assign('previewPageUrl', get_permalink($post));
    }
    $this->_preparePtsoForRender($tables, $isEditMode);
    $this->assign('tables', $tables);
    $this->assign('pid', $pid);
    $this->assign('isEditMode', $isEditMode);
    $this->assign('post', $post);
    $this->assign('stylesScriptsHtml', $this->generateStylesScriptsHtml());
    $this->assign('commonFooter', $this->getCommonFooter());
    if ($isEditMode) {
      $this->assign('editorFooter', $this->getEditorFooter());
    } else {
      $this->assign('footer', $this->getFooter());
    }
    parent::display('tablesRenderForPost');
  }
  /** @deprecated 1.15.0 the old editor is gone */
  public function getEditorFooter()
  {
    return '';
  }
  public function getFooter()
  {
    return parent::getContent('tablesFooter');
  }
  public function getCommonFooter()
  {
    return parent::getContent('tablesCommonFooter');
  }
  private function _preparePtsoForRender(&$tables, $isEditMode = false)
  {
    if (!empty($tables['blocks'])) {
      foreach ($tables['blocks'] as $i => $block) {
        $tables['blocks'][$i]['rendered_html'] = $this->renderBlock($tables['blocks'][$i], $isEditMode);
      }
    }
  }
  public function renderBlock($block = [], $isEditMode = false)
  {
    $this->assign('block', $block);
    $this->assign('isEditMode', $isEditMode);
    $content = parent::getInlineContent('tablesRenderBlock');
    $blocked = false;
    return $this->_renderTpl($content, ['block' => $block], $blocked);
  }
  public function connectFrontendAssets($tables = [], $isEditMode = false)
  {
    $isDebbug = true;
    $isPro = framePts::_()->getModule('supsystic_promo')->isPro();
    framePts::_()->addStyle('animate', $this->getModule()->getModPath() . 'css/animate.css');
    framePts::_()->addStyle('frontend.tables', $this->getModule()->getModPath() . 'css/frontend.tables.css');
    framePts::_()->getModule('templates')->loadFontAwesome();
    framePts::_()->getModule('templates')->loadTooltipster();
    framePts::_()->addScript('frontend.pts.base', $this->getModule()->getModPath() . 'js/frontend.pts.base.js', ['jquery'], false, true);
    if ($isPro && framePts::_()->getModule('tablepro')) {
      // The file's time in the version: a PRO update reaches browsers even when this plugin's version stays the same
      $proJs = framePts::_()->getModule('tablepro')->getModDir() . 'js' . DS . 'frontend.pro.tables.js';
      $proJsVersion = PTS_VERSION . (is_file($proJs) ? '-' . filemtime($proJs) : '');
      framePts::_()->addScript('frontend.tablesPro', framePts::_()->getModule('tablepro')->getModPath() . 'js/frontend.pro.tables.js', ['jquery'], $proJsVersion, true);
    }
    framePts::_()->addJSVar('frontend.pts.base', 'ptsBuildConst', [
      'standardFonts' => utilsPts::getStandardFontsList(),
    ]);
  }
  /** @deprecated 1.15.0 the old editor is gone (the builder loads its own files) */
  public function connectEditorAssets($tables = [])
  {
  }
  /** @deprecated 1.15.0 */
  public function connectEditorJs($tables = [])
  {
  }
  /** @deprecated 1.15.0 */
  public function connectEditorCss($tables = [])
  {
  }
  public function adjustBrightness($hex, $steps)
  {
    static $converted = [];
    if (isset($converted[$hex]) && isset($converted[$hex][$steps])) {
      return $converted[$hex][$steps];
    }
    $isRgb = strpos($hex, 'rgb') !== false;
    if ($isRgb) {
      $rgbArr = utilsPts::rgbToArray($hex);
      $isRgba = count($rgbArr) == 4;
      $hex = utilsPts::rgbToHex($rgbArr);
    }
    $steps = max(-255, min(255, $steps));
    $hex = str_replace('#', '', $hex);
    if (strlen($hex) == 3) {
      $hex = str_repeat(substr($hex, 0, 1), 2) . str_repeat(substr($hex, 1, 1), 2) . str_repeat(substr($hex, 2, 1), 2);
    }
    $color_parts = str_split($hex, 2);
    $return = '#';
    foreach ($color_parts as $color) {
      $color = hexdec($color);
      $color = max(0, min(255, $color + $steps));
      $return .= str_pad(dechex($color), 2, '0', STR_PAD_LEFT);
    }
    if ($isRgb) {
      $return = utilsPts::hexToRgb($return);
      if ($isRgba) {
        $return[] = $rgbArr[3];
      }
      $return = ($isRgba ? 'rgba' : 'rgb') . '(' . implode(',', $return) . ')';
    }
    if (!isset($converted[$hex])) {
      $converted[$hex] = [];
    }
    $converted[$hex][$steps] = $return;
    return $return;
  }
}
