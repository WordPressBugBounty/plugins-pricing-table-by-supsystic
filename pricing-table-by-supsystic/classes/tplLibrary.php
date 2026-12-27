<?php
/**
 * The template library of Pricing Tables: one data file per template, in the plugins themselves (no server).
 *
 *   pricing-table-by-supsystic/templates/index.php        every template (the PRO ones for their tiles without PRO)
 *   pricing-table-by-supsystic/templates/data/<slug>.php  the Free ones
 *   pricing-table-by-supsystic/templates/previews/*.webp  a picture of every template
 *   price-table-supsystic-pro/templates/index.php + data/  the PRO ones (filter pts_template_sources)
 *
 * A data file returns the row of the template exactly as the installer writes it (unique_id, label, params as
 * base64 of a serialized array, html, css …). A template gets its row in {prefix}pts_tables only when it is used
 * (a new table, a change of template): ensureRow() = installerPts::installDataByUid(), so a template that was
 * installed before (by unique_id) is updated, never doubled. Tables made from it are copies, as before.
 * Read only in the admin (the library, the builder, the installer); the site never reads these files.
 */
if (!defined('ABSPATH')) {
  exit();
}
class tplLibraryPts
{
  const FORMAT = 1;
  const KEYS = ['format', 'unique_id', 'label', 'original_id', 'params', 'html', 'css', 'img', 'sort_order', 'is_base', 'date_created', 'is_pro'];
  private static $index = null;
  private static $sources = null;

  /** Folders with templates: Free, then those of the add-ons (PRO) */
  public static function sources()
  {
    if (self::$sources !== null) {
      return self::$sources;
    }
    $out = ['free' => ['dir' => PTS_DIR . 'templates', 'url' => plugins_url('templates', PTS_DIR . 'pts.php'), 'pro' => false]];
    $more = function_exists('apply_filters') ? apply_filters('pts_template_sources', []) : [];
    $base = wp_normalize_path(WP_PLUGIN_DIR);
    foreach (is_array($more) ? $more : [] as $key => $s) {
      if (!is_array($s) || empty($s['dir']) || empty($s['url']) || !is_string($key) || !preg_match('/^[a-z0-9_]+$/', $key) || $key === 'free') {
        continue;
      }
      $dir = wp_normalize_path(realpath($s['dir']) ?: '');
      // only a folder of a plugin
      if ($dir === '' || strpos($dir . '/', $base . '/') !== 0 || !is_file($dir . '/index.php')) {
        continue;
      }
      $out[$key] = ['dir' => $dir, 'url' => untrailingslashit($s['url']), 'pro' => !empty($s['pro'])];
    }
    return self::$sources = $out;
  }

  /** uid => entry (name, slug, cat, styles, feats, plans, pro, legacy, img, new, sort) + src (the source with its data) */
  public static function index()
  {
    if (self::$index !== null) {
      return self::$index;
    }
    $all = [];
    foreach (self::sources() as $key => $s) {
      $file = $s['dir'] . '/index.php';
      $idx = is_file($file) ? include $file : null;
      if (!is_array($idx) || !isset($idx['format'], $idx['templates']) || (int) $idx['format'] !== self::FORMAT || !is_array($idx['templates'])) {
        continue;
      }
      foreach ($idx['templates'] as $uid => $e) {
        if (!is_string($uid) || !preg_match('/^[A-Za-z0-9]{8}$/', $uid) || !is_array($e) || empty($e['slug']) || !preg_match('/^[a-z0-9-]{1,64}$/', $e['slug'])) {
          continue;
        }
        $has = is_file($s['dir'] . '/data/' . $e['slug'] . '.php');
        if (!isset($all[$uid])) {
          $all[$uid] = $e + ['src' => null];
        }
        // the data of a template: the source that has its file (a PRO one only in the PRO folder)
        if ($has && ($all[$uid]['src'] === null || $key !== 'free')) {
          if (!empty($e['pro']) && !$s['pro']) {
            continue;
          }
          $all[$uid]['src'] = $key;
        }
      }
    }
    return self::$index = $all;
  }

  public static function entry($uid)
  {
    $all = self::index();
    return is_string($uid) && isset($all[$uid]) ? $all[$uid] : null;
  }

  public static function isPro()
  {
    $promo = class_exists('framePts') ? framePts::_()->getModule('supsystic_promo') : null;
    return $promo && $promo->isPro();
  }

  /** The row of a template from its file (validated), or null */
  public static function data($uid)
  {
    $e = self::entry($uid);
    if (!$e || $e['src'] === null) {
      return null;
    }
    $s = self::sources()[$e['src']];
    $row = include $s['dir'] . '/data/' . $e['slug'] . '.php';
    if (!is_array($row) || self::validate($row, $uid) !== '') {
      return null;
    }
    unset($row['format']);
    return $row;
  }

  /** '' when the row of a data file is right */
  public static function validate(array $row, $uid)
  {
    if (array_keys($row) !== self::KEYS || (int) $row['format'] !== self::FORMAT) {
      return 'keys';
    }
    if ($row['unique_id'] !== $uid) {
      return 'unique_id';
    }
    foreach (['label', 'params', 'html', 'css', 'img', 'date_created'] as $k) {
      if (!is_string($row[$k])) {
        return $k;
      }
    }
    if (strlen($row['html']) > 400000 || strlen($row['css']) > 64000 || strlen($row['params']) > 200000) {
      return 'size';
    }
    $p = @unserialize(base64_decode($row['params'], true), ['allowed_classes' => false]);
    if (!is_array($p)) {
      return 'params';
    }
    $obj = false;
    array_walk_recursive($p, function ($v) use (&$obj) {
      if (is_object($v) || $v instanceof __PHP_Incomplete_Class) {
        $obj = true;
      }
    });
    return $obj ? 'params' : '';
  }

  /** The id of the row of a template already in pts_tables (installed before, by the installer or PRO), or 0 */
  public static function rowId($uid)
  {
    global $wpdb;
    return (int) $wpdb->get_var($wpdb->prepare("SELECT id FROM {$wpdb->prefix}pts_tables WHERE unique_id = %s AND original_id = 0 AND is_base = 1 ORDER BY id LIMIT 1", $uid));
  }

  /**
   * Can the user take this template now: Free ones always, PRO ones with PRO active; the data is in a file or, with
   * an older PRO (it installs its templates as rows), in the row it wrote.
   */
  public static function usable($uid)
  {
    $e = self::entry($uid);
    if (!$e || (!empty($e['pro']) && !self::isPro())) {
      return false;
    }
    return $e['src'] !== null || self::rowId($uid) > 0;
  }

  /** The row of the template in pts_tables (made or brought up to date from its file); its id, or 0 */
  public static function ensureRow($uid)
  {
    if (!self::usable($uid)) {
      return 0;
    }
    $row = self::data($uid);
    if ($row === null) {
      // an older PRO keeps the row up to date itself
      return self::rowId($uid);
    }
    $id = installerPts::installDataByUid('@__tables', $uid, $row);
    return $id ? (int) $id : 0;
  }

  /** The rows of the templates of a source the installer writes as before (the 7 of Free): uid => row */
  public static function legacyRows($source)
  {
    $out = [];
    foreach (self::index() as $uid => $e) {
      if (!empty($e['legacy']) && $e['src'] === $source) {
        $row = self::data($uid);
        if ($row !== null) {
          $out[$uid] = $row;
        }
      }
    }
    return $out;
  }

  /**
   * The palettes of a template (its index entry 'pal'), validated; [] when it has fewer than two. The first one is the
   * template's own colours (its css declares them), the others give its CSS variables (--pt-*) other values. Free for
   * every template the user can take (custom design is free).
   * [['id' => 'own', 'name' => 'Coral', 'dot' => ['#e8573f', '#1f2a44'], 'vars' => ['--pt-acc' => '#e8573f', …]], …]
   */
  public static function palettes($e)
  {
    if (!is_array($e) || empty($e['pal']) || !is_array($e['pal'])) {
      return [];
    }
    $out = [];
    $ids = [];
    foreach (array_slice($e['pal'], 0, 10) as $p) {
      if (!is_array($p) || !isset($p['id'], $p['vars']) || !is_string($p['id']) || !preg_match('/^[a-z0-9-]{1,24}$/', $p['id']) || isset($ids[$p['id']]) || !is_array($p['vars'])) {
        continue;
      }
      $vars = [];
      foreach ($p['vars'] as $k => $v) {
        if (is_string($k) && preg_match('/^--pt-[a-z0-9-]{1,32}$/', $k) && is_string($v) && self::isColor($v)) {
          $vars[$k] = $v;
        }
      }
      // a cap against a broken index, not a design limit: the kit of the templates declares up to ~30
      if (!$vars || count($vars) > 64) {
        continue;
      }
      $dot = [];
      foreach (array_slice(isset($p['dot']) && is_array($p['dot']) ? $p['dot'] : [], 0, 2) as $c) {
        if (is_string($c) && self::isColor($c)) {
          $dot[] = $c;
        }
      }
      $ids[$p['id']] = 1;
      $out[] = [
        'id' => $p['id'],
        'name' => isset($p['name']) && is_string($p['name']) && preg_match('/^[A-Za-z0-9 &\'-]{1,40}$/', $p['name']) ? $p['name'] : '',
        'dot' => $dot ? $dot : [reset($vars)],
        'vars' => $vars,
      ];
    }
    return count($out) > 1 ? $out : [];
  }

  /**
   * The palettes of the template a row of pts_tables is (a table's original_id): ['uid' => …, 'pal' => […]] or null.
   * $css: the table's own css; a table made before its template had palettes (its css has none of their variables)
   * gets none: a palette would change nothing in it.
   */
  public static function palettesOfRow($rowId, $css = null)
  {
    global $wpdb;
    if ($rowId <= 0 || ($css !== null && strpos((string) $css, 'var(--pt-') === false)) {
      return null;
    }
    $uid = (string) $wpdb->get_var($wpdb->prepare("SELECT unique_id FROM {$wpdb->prefix}pts_tables WHERE id = %d AND original_id = 0", $rowId));
    $pal = $uid !== '' ? self::palettes(self::entry($uid)) : [];
    return $pal ? ['uid' => $uid, 'pal' => $pal] : null;
  }

  /** The dots of the palettes for the list of the library (no variables: they come with the preview, see tplPreview) */
  public static function paletteDots($e)
  {
    $out = [];
    foreach (self::palettes($e) as $p) {
      $out[] = ['id' => $p['id'], 'name' => $p['name'], 'dot' => $p['dot']];
    }
    return $out;
  }

  /** A colour a palette may give a variable: #rgb … #rrggbbaa, rgb()/rgba()/hsl()/hsla() with numbers only */
  public static function isColor($v)
  {
    return is_string($v) && (bool) preg_match('/^(#[0-9a-fA-F]{3,8}|(rgb|rgba|hsl|hsla)\([0-9., %]{1,40}\))$/', $v);
  }

  /**
   * The css of the tagged block "pts palette" for a palette of a template; null for its own colours (the first) and
   * for an unknown id. The builder writes the same text (pts-library.js PtsLibrary.paletteCss).
   */
  public static function paletteCss(array $pals, $id)
  {
    foreach ($pals as $i => $p) {
      if ($p['id'] === $id) {
        if ($i === 0) {
          return null;
        }
        $d = [];
        foreach ($p['vars'] as $k => $v) {
          $d[] = $k . ': ' . $v . ';';
        }
        return '#{{table.view_id}} { ' . implode(' ', $d) . ' }';
      }
    }
    return null;
  }

  /**
   * The css of a table with the colours of Design > Look, for the builder (user 12-27: "Background", "Header text"…
   * did nothing in the templates on variables, and the table's own background could not be chosen). A table keeps
   * its own copy of its template's css, so a table made before has not got them: each comes only when it is set.
   * - Table background (container_bg): for every table, the old ones too.
   * - Plan background and the three texts: only for a table on the template variables; the old templates read
   *   these params in their own css (bg_color colours their rows there), and their look stays as it is.
   * The templates of the library have the same rules in their frame css (build tool, ptg_css_frame).
   */
  public static function withLookCss($css)
  {
    $css = (string) $css;
    $T = '#{{table.view_id}}';
    $rules = [];
    if (strpos($css, 'table.params.container_bg') === false) {
      $rules['container_bg'] = "$T .ptsContainer { background: %s !important; }";
    }
    if (strpos($css, 'var(--pt-') !== false && strpos($css, 'table.params.text_color_header') === false) {
      $rules['bg_color'] = "$T .ptsCol .ptsTableElementContent { background: %s !important; }";
      $rules['text_color_header'] = "$T .ptsColHeader, $T .ptsColHeader p, $T .ptsColHeader p * { color: %s !important; }";
      $rules['text_color_desc'] = "$T .ptsColDesc, $T .ptsColDesc p, $T .ptsColDesc p * { color: %s !important; }";
      $rules['text_color'] = "$T .ptsRows .ptsCell, $T .ptsRows .ptsCell p, $T .ptsRows .ptsCell p *, $T .ptsRows .ptsCell[data-pts-label]::before { color: %s !important; }";
    }
    if (!$rules) {
      return $css;
    }
    $add = '';
    foreach ($rules as $k => $rule) {
      $add .= "{% if table.params.$k.val %}\n" . sprintf($rule, "{{ table.params.$k.val }}") . "\n{% endif %}\n";
    }
    return $css . "\n/*start for pts look*/\n" . $add . '/*end for pts look*/';
  }

  /** The picture of a template (Free has those of all; an add-on may bring the picture of a newer template) */
  public static function previewUrl(array $e)
  {
    $img = isset($e['img']) && preg_match('/^[a-z0-9-]{1,64}\.webp$/', $e['img']) ? $e['img'] : '';
    if ($img === '') {
      return '';
    }
    // a PRO template of before with an older PRO: that PRO keeps its row in the old look, so its old picture
    if (!empty($e['legacy']) && !empty($e['pro']) && $e['src'] === null && self::isPro()) {
      $free = self::sources()['free'];
      if (is_file($free['dir'] . '/previews/legacy/' . $img)) {
        return $free['url'] . '/previews/legacy/' . $img;
      }
    }
    foreach (self::sources() as $s) {
      if (is_file($s['dir'] . '/previews/' . $img)) {
        return $s['url'] . '/previews/' . $img;
      }
    }
    return '';
  }

  /**
   * The list for the library: every template of the index (Free first in their order), with what the user can do with
   * it, then the user's own templates (PRO, is_base 0 rows).
   * id = the row of the template when it has one (a table made from it points to it: "Current" in the builder).
   */
  public static function library()
  {
    global $wpdb;
    $isPro = self::isPro();
    $rows = [];
    foreach ((array) $wpdb->get_results("SELECT id, unique_id FROM {$wpdb->prefix}pts_tables WHERE original_id = 0 AND is_base = 1 ORDER BY id", ARRAY_A) as $r) {
      if (!isset($rows[$r['unique_id']])) {
        $rows[$r['unique_id']] = (int) $r['id'];
      }
    }
    $out = [];
    foreach (self::index() as $uid => $e) {
      $pro = !empty($e['pro']);
      $has = $e['src'] !== null || isset($rows[$uid]);
      $out[] = [
        'uid' => $uid,
        'id' => isset($rows[$uid]) ? $rows[$uid] : 0,
        'name' => (string) $e['name'],
        'slug' => (string) $e['slug'],
        'cat' => (string) $e['cat'],
        'styles' => array_values((array) $e['styles']),
        'feats' => array_values((array) $e['feats']),
        'plans' => (int) $e['plans'],
        'pro' => $pro,
        // without PRO: a PRO tile; with PRO but not in this PRO yet (PRO older than Free): "update PRO"
        'locked' => $pro && !$isPro,
        'update' => $pro && $isPro && !$has,
        'new' => !empty($e['new']),
        'sort' => (int) $e['sort'],
        'img' => self::previewUrl($e),
        'pal' => self::paletteDots($e),
      ];
    }
    usort($out, function ($a, $b) {
      return $a['pro'] === $b['pro'] ? $a['sort'] - $b['sort'] : ($a['pro'] ? 1 : -1);
    });
    $mine = $wpdb->get_results("SELECT id, label FROM {$wpdb->prefix}pts_tables WHERE original_id = 0 AND is_base = 0 ORDER BY id DESC", ARRAY_A);
    foreach ((array) $mine as $m) {
      $out[] = ['uid' => '', 'id' => (int) $m['id'], 'name' => (string) $m['label'], 'slug' => '', 'cat' => '', 'styles' => [], 'feats' => [], 'plans' => 0, 'pro' => false, 'locked' => false, 'update' => false, 'new' => false, 'sort' => 0, 'img' => '', 'pal' => [], 'mine' => true];
    }
    return $out;
  }
}
