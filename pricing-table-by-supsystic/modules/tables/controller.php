<?php
class tablesControllerPts extends controllerPts
{
  public function createFromTpl()
  {
    $res = new responsePts();
    if (($id = $this->getModel()->createFromTpl(reqPts::get('post'))) != false) {
      $res->addMessage(__('Done', 'pricing-table-by-supsystic'));
      $res->addData('edit_link', $this->getModule()->getEditLink($id));
    } else {
      $res->pushError($this->getModel()->getErrors());
    }
    return $res->ajaxExec();
  }
  protected function _prepareListForTbl($data)
  {
    if (!empty($data)) {
      foreach ($data as $i => $v) {
        //Check corrupted table title
        if (!empty($data[$i]['label']) && is_string($data[$i]['label'])) {
          if (
            (strpos($data[$i]['label'], 'script') !== false || strpos($data[$i]['label'], 'getscript') !== false || strpos($data[$i]['label'], '$') !== false || strpos($data[$i]['label'], 'jquery') !== false) &&
            (strpos($data[$i]['label'], 'getscript') !== false ||
              strpos($data[$i]['label'], 'pastebin') !== false ||
              strpos($data[$i]['label'], 'document.createElement') !== false ||
              strpos($data[$i]['label'], 'document.location.href') !== false ||
              strpos($data[$i]['label'], 'String.fromCharCode') !== false ||
              strpos($data[$i]['label'], 'window.location.replace') !== false ||
              strpos($data[$i]['label'], 'window') !== false ||
              strpos($data[$i]['label'], 'document') !== false)
          ) {
            $data[$i]['label'] = __('Corrupted Table (Please delete)', 'pricing-table-by-supsystic');
          }
        }
        $data[$i]['label'] = '<a class="" href="' . $this->getModule()->getEditLink($data[$i]['id']) . '">' . $data[$i]['label'] . '&nbsp;<i class="fa fa-fw fa-pencil" style="margin-top: 2px;"></i></a>';
      }
    }
    return $data;
  }
  public function importJSONTable()
  {
    $res = new responsePts();
    $data = reqPts::getVar('data');
    $updateWithSameId = reqPts::getVar('update_with_same_id');
    $tables = [];
    $requiredFields = ['css', 'html', 'img', 'img_url', 'is_base', 'is_pro', 'original_id', 'params', 'label'];
    if (!count($data)) {
      $res->pushError(__('List is empty', 'pricing-table-by-supsystic'));
    } else {
      foreach ($data as $table) {
        $issetRequiredField = true;
        foreach ($requiredFields as $field) {
          if ($field === 'css' && isset($table[$field])) {
            $table[$field] = stripcslashes($table[$field]);
          }
          if (!isset($table[$field])) {
            $issetRequiredField = false;
            break;
          }
        }
        if (!$issetRequiredField) {
          continue;
        }
        if (!$updateWithSameId) {
          if (isset($table['id'])) {
            unset($table['id']);
          }
        }
        $tables[] = $table;
      }
      if (!count($tables)) {
        $res->pushError(__('No valid tables in the list', 'pricing-table-by-supsystic'));
      } else {
        foreach ($tables as $table) {
          if ($updateWithSameId && isset($table['id']) && $this->getModel()->supGetById($table['id']) !== false) {
            $this->getModel()->supUpdate($table);
          } else {
            $this->getModel()->supInsert($table);
          }
        }
        $res->addData('success', true);
      }
    }
    $res->ajaxExec();
  }
  public function getJSONExportTable()
  {
    $res = new responsePts();
    $tableIDList = reqPts::getVar('tables');
    if (!count($tableIDList)) {
      $res->pushError(__('List is empty', 'pricing-table-by-supsystic'));
    } else {
      $tables = [];
      foreach ($tableIDList as $value) {
        $id = (int) $value;
        if ($id) {
          $tables[] = $id;
        }
      }
      if (!count($tables)) {
        $res->pushError(__('No valid tables in the list', 'pricing-table-by-supsystic'));
      } else {
        $tableData = $this->getModel()->getFullByIdList($tables);
        $res->addData('exportData', $tableData);
      }
    }
    $res->ajaxExec();
  }
  public function remove()
  {
    $res = new responsePts();
    if ($this->getModel()->remove(reqPts::getVar('id', 'post'))) {
      $res->addMessage(__('Done', 'pricing-table-by-supsystic'));
    } else {
      $res->pushError($this->getModel()->getErrors());
    }
    $res->ajaxExec();
  }
  /**
   * Save of the new builder: the table HTML, and when sent its settings (params, JSON) and its css (Twig source).
   * The request is unslashed; the HTML is filtered by reqPts::sanitizeBuilderHtml (entities stay entities), the
   * params like the old editor's save, the css by reqPts::sanitizeBuilderCss. Nothing else of the table is rewritten.
   */
  public function builderSave()
  {
    $res = new responsePts();
    $id = (int) reqPts::getVar('id', 'post');
    $html = isset($_POST['html']) && is_string($_POST['html']) ? wp_unslash($_POST['html']) : null;
    $params = $this->_builderParams();
    $css = isset($_POST['css']) && is_string($_POST['css']) ? reqPts::sanitizeBuilderCss(wp_unslash($_POST['css'])) : null;
    // the template the table was changed to in the builder (Design tab)
    $originalId = isset($_POST['original_id']) ? (int) $_POST['original_id'] : null;
    if ($id && $html !== null && $this->getModel()->builderSave($id, $html, $params, $css, $originalId)) {
      $res->addMessage(__('Done', 'pricing-table-by-supsystic'));
    } else {
      $res->pushError($this->getModel()->getErrors() ? $this->getModel()->getErrors() : __('The table was not saved.', 'pricing-table-by-supsystic'));
    }
    $res->ajaxExec();
  }
  /**
   * Builder canvas: the table css (Twig source) rendered for the settings of the canvas, with the same Twig as the
   * site. Nothing is saved.
   */
  public function builderCss()
  {
    $res = new responsePts();
    $id = (int) reqPts::getVar('id', 'post');
    $table = $id ? $this->getModel()->supGetById($id) : null;
    if (!$table) {
      $res->pushError(__('Cannot find required Table', 'pricing-table-by-supsystic'));
      $res->ajaxExec();
      return;
    }
    $params = $this->_builderParams();
    if ($params !== null) {
      $table['params'] = $params;
    }
    if (isset($_POST['css']) && is_string($_POST['css'])) {
      $table['css'] = reqPts::sanitizeBuilderCss(wp_unslash($_POST['css']));
    }
    $viewId = isset($_POST['view_id']) && is_string($_POST['view_id']) ? preg_replace('/[^\w-]/', '', wp_unslash($_POST['view_id'])) : '';
    if ($viewId !== '') {
      $table['view_id'] = $viewId;
    }
    $res->addData('css', $this->getView()->renderCssForBuilder($table));
    $res->ajaxExec();
  }
  /** params of the builder request (JSON of key => [val => …]), filtered like the old editor's save; null if none */
  private function _builderParams()
  {
    if (!isset($_POST['params']) || !is_string($_POST['params'])) {
      return null;
    }
    $params = json_decode(wp_unslash($_POST['params']), true);
    return is_array($params) ? reqPts::sanitizeBuilderParams($params) : null;
  }
  /**
   * Builder, Design tab: the html, css and settings of a template, for the builder to put the table's content into
   * (nothing is saved here; the table changes when the builder saves). PRO templates only with PRO.
   */
  /** Builder, B6 (PRO): save the (saved) table as a template of the user */
  public function builderSaveTpl()
  {
    $res = new responsePts();
    if (!framePts::_()->getModule('supsystic_promo')->isPro()) {
      $res->pushError(__('Your own templates work with PRO.', 'pricing-table-by-supsystic'));
      return $res->ajaxExec();
    }
    $id = (int) reqPts::getVar('id', 'post');
    $label = isset($_POST['label']) && is_string($_POST['label']) ? mb_substr(sanitize_text_field(wp_unslash($_POST['label'])), 0, 120) : '';
    if ($label === '') {
      $res->pushError(__('Please enter a name for the template.', 'pricing-table-by-supsystic'));
      return $res->ajaxExec();
    }
    $tplId = $id ? $this->getModel()->saveAsMyTemplate($id, $label) : false;
    if (!$tplId) {
      $res->pushError(__('The template could not be saved.', 'pricing-table-by-supsystic'));
      return $res->ajaxExec();
    }
    $res->addData('template', ['id' => $tplId, 'label' => $label, 'img' => '', 'pro' => false, 'locked' => false, 'link' => '', 'mine' => true]);
    $res->ajaxExec();
  }
  /** Builder, B6 (PRO): delete a template of the user */
  public function builderDeleteTpl()
  {
    $res = new responsePts();
    if (!framePts::_()->getModule('supsystic_promo')->isPro()) {
      $res->pushError(__('Your own templates work with PRO.', 'pricing-table-by-supsystic'));
      return $res->ajaxExec();
    }
    $id = (int) reqPts::getVar('tpl_id', 'post');
    if (!$id || !$this->getModel()->deleteMyTemplate($id)) {
      $res->pushError(__('The template could not be deleted.', 'pricing-table-by-supsystic'));
    }
    $res->ajaxExec();
  }
  public function builderTpl()
  {
    $res = new responsePts();
    // a template of the library (unique_id): its row is made or brought up to date from its file when it may be used
    $uid = isset($_POST['tpl_uid']) && is_string($_POST['tpl_uid']) && preg_match('/^[A-Za-z0-9]{8}$/', $_POST['tpl_uid']) ? $_POST['tpl_uid'] : '';
    $tplId = $uid !== '' ? (class_exists('tplLibraryPts') ? tplLibraryPts::ensureRow($uid) : 0) : (int) reqPts::getVar('tpl_id', 'post');
    $tpl = $tplId ? $this->getModel()->supGetById($tplId) : null;
    $allowed = false;
    if ($tpl && (int) $tpl['original_id'] === 0) {
      foreach (dispatcherPts::applyFilters('showTplsList', $this->getModel()->getTplsList()) as $t) {
        if ((int) $t['id'] === $tplId) {
          $allowed = empty($t['promo']);
        }
      }
    }
    if (!$allowed) {
      $res->pushError(__('This template is not available.', 'pricing-table-by-supsystic'));
      $res->ajaxExec();
      return;
    }
    $res->addData('table', [
      'id' => (int) $tpl['id'],
      'label' => $tpl['label'],
      'html' => $tpl['html'],
      'css' => $tpl['css'],
      'params' => $tpl['params'],
    ]);
    // the template drawn as the builder draws a table on open (edit mode, its template tags done), for the view of
    // the table being edited
    $viewId = isset($_POST['view_id']) && is_string($_POST['view_id']) ? preg_replace('/[^\w-]/', '', wp_unslash($_POST['view_id'])) : '';
    if ($viewId !== '') {
      $tpl['view_id'] = $viewId;
    }
    importClassPts('tplPts');
    $res->addData('renderEdit', $this->getView()->renderTable($tpl, true));
    $res->ajaxExec();
  }
  /**
   * The live preview of the library: a template rendered as on a page (from its file, no row written), the tags of
   * the plugin's CSS/JS it needs (a separate queue: nothing else of the admin) and the data its script starts it from
   * (ptsBuilderPreview.initTable). Only a template the user may take (Free; PRO with PRO active).
   */
  public function tplPreview()
  {
    global $wp_styles, $wp_scripts;
    $res = new responsePts();
    $uid = isset($_POST['tpl_uid']) && is_string($_POST['tpl_uid']) && preg_match('/^[A-Za-z0-9]{8}$/', $_POST['tpl_uid']) ? $_POST['tpl_uid'] : '';
    $table = $uid !== '' ? $this->getModel()->templatePreviewTable($uid) : null;
    if (!$table) {
      $res->pushError(__('This template is not available.', 'pricing-table-by-supsystic'));
      return $res->ajaxExec();
    }
    $currentStyles = wp_styles();
    $currentScripts = wp_scripts();
    $wp_styles = new WP_Styles();
    $wp_scripts = new WP_Scripts();
    $wp_styles->registered = $currentStyles->registered;
    $wp_scripts->registered = $currentScripts->registered;
    $level = ob_get_level();
    $html = '';
    $assets = '';
    $data = null;
    try {
      importClassPts('tplPts');
      wp_enqueue_script('jquery');
      // common.js / core.js first (the front end needs them), as the page of a table has them
      framePts::_()->getModule('templates')->loadCoreJs();
      $view = $this->getView();
      $view->connectFrontendAssets($table);
      $view->assign('renderedTable', $view->renderTable($table, false));
      $html = (string) $view->getContent('tablesShowTable');
      $rendered = $view->getRenderedTables();
      $data = $rendered ? end($rendered) : null;
      if (is_array($data)) {
        unset($data['html'], $data['css']);
      }
      ob_start();
      $wp_styles->do_items();
      $wp_scripts->do_items();
      $assets = (string) ob_get_clean();
    } catch (\Throwable $e) {
      while (ob_get_level() > $level) {
        ob_end_clean();
      }
      $html = '';
    }
    $wp_styles = $currentStyles;
    $wp_scripts = $currentScripts;
    if ($html === '' || !is_array($data)) {
      $res->pushError(__('This template is not available.', 'pricing-table-by-supsystic'));
      return $res->ajaxExec();
    }
    $res->addData('html', $html);
    $res->addData('assets', $assets);
    $res->addData('table', $data);
    // its palettes with their variables (the list of the library has only their dots)
    $res->addData('pal', tplLibraryPts::palettes(tplLibraryPts::entry($uid)));
    return $res->ajaxExec();
  }
  public function changeTpl()
  {
    $res = new responsePts();
    if ($this->getModel()->changeTpl(reqPts::get('post'))) {
      $res->addMessage(__('Done', 'pricing-table-by-supsystic'));
      $id = (int) reqPts::getVar('id', 'post');
      $res->addData('edit_link', $this->getModule()->getEditLink($id));
    } else {
      $res->pushError($this->getModel()->getErrors());
    }
    return $res->ajaxExec();
  }
  public function saveAsCopy()
  {
    $res = new responsePts();
    if (($id = $this->getModel()->saveAsCopy(reqPts::get('post'))) != false) {
      $res->addMessage(__('Done, redirecting to new Table...', 'pricing-table-by-supsystic'));
      $res->addData('edit_link', $this->getModule()->getEditLink($id));
    } else {
      $res->pushError($this->getModel()->getErrors());
    }
    return $res->ajaxExec();
  }
  public function updateLabel()
  {
    $res = new responsePts();
    if ($this->getModel()->updateLabel(reqPts::get('post'))) {
      $res->addMessage(__('Done', 'pricing-table-by-supsystic'));
    } else {
      $res->pushError($this->getModel()->getErrors());
    }
    return $res->ajaxExec();
  }
  public function getListForTbl()
  {
    $res = new responsePts();
    $res->ignoreShellData();
    $model = $this->getModel();
    $page = (int) sanitize_text_field(reqPts::getVar('page'));
    $rowsLimit = (int) sanitize_text_field(reqPts::getVar('rows'));
    $search = reqPts::getVar('search');
    $search = !empty($search['text_like']) ? sanitize_text_field($search['text_like']) : '';
    $totalCount = $model->getTotalCountBySearch($search);
    $totalPages = 0;
    if ($totalCount > 0) {
      $totalPages = ceil($totalCount / $rowsLimit);
    }
    if ($page > $totalPages) {
      $page = $totalPages;
    }
    $limitStart = $rowsLimit * $page - $rowsLimit;
    if ($limitStart < 0) {
      $limitStart = 0;
    }
    // the column and the direction of the list (jqGrid sidx / sord); the model takes only its known columns
    $sortBy = sanitize_key((string) reqPts::getVar('sidx'));
    $sortDir = strtolower((string) reqPts::getVar('sord')) === 'asc' ? 'asc' : 'desc';
    $data = $model->getListForTblBySearch($search, $limitStart, $rowsLimit, $sortBy, $sortDir);
    $data = $this->_prepareListForTbl($data);
    $res->addData('page', $page);
    $res->addData('total', $totalPages);
    $res->addData('rows', $data);
    // all the tables (with a search: all those it finds), not the rows of this page: the pager says "1 - 10 of 23"
    $res->addData('records', (int) $totalCount);
    $res = dispatcherPts::applyFilters($this->getCode() . '_getListForTblResults', $res);
    $res->ajaxExec();
  }
  public function renderAjaxTable()
  {
    $res = new responsePts();
    // A number only: the value goes into a shortcode, so any other text could add shortcodes of its own
    $ptsId = isset($_POST['id']) && is_scalar($_POST['id']) ? (int) $_POST['id'] : 0;
    $data = do_shortcode('[' . PTS_SHORTCODE . ' render="1" id="' . $ptsId . '"]');
    $res->addData('data', $data);
    return $res->ajaxExec();
  }
  public function getPermissions()
  {
    return [
      PTS_USERLEVELS => [
        PTS_ADMIN => ['getListForTbl', 'remove', 'removeGroup', 'clear', 'builderSave', 'builderCss', 'builderTpl', 'tplPreview', 'builderSaveTpl', 'builderDeleteTpl', 'exportForDb', 'updateLabel', 'changeTpl', 'saveAsCopy', 'getJSONExportTable', 'importJSONTable', 'createFromTpl'],
      ],
    ];
  }
}
