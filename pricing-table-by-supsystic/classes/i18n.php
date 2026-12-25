<?php
/**
 * Pricing Tables: the plugin's languages (1.15.0). The admin speaks the WordPress user's language and the site the
 * site's language (determine_locale()); English when the plugin has no file for it.
 *
 * Text domain pricing-table-by-supsystic (the WordPress.org slug), shared by Pricing Tables PRO. The files, in the order
 * WordPress looks a string up (the first file that has it wins):
 * 1. the site's own translations: Loco Translate's custom folder (wp-content/languages/loco/plugins/);
 * 2. the plugin's own files in languages/ (complete for the shipped languages), then PRO's in its languages/ folder
 *    (filter pts_translation_dirs);
 * 3. the WordPress.org language pack (wp-content/languages/plugins/pricing-table-by-supsystic-<locale>.mo), only for
 *    the strings the files above do not have: a partial or older pack never replaces them.
 * A locale without its own file takes the file of its language (fr_CA → fr_FR, de_CH / de_DE_formal → de_DE,
 * pt_PT → pt_BR, es_MX → es_ES).
 *
 * Settings › Language › "Plugin language" (option pts_opts_data, key plugin_language; as in Data Tables and Photo
 * Gallery): '' = Default (the admin in the WordPress user's language, the site in the site's language, else English),
 * en_US = English, or one of the plugin's languages, then used everywhere: admin, builder and site. Only the files of
 * the plugin's text domain change; WordPress keeps its own language. Texts the owner wrote are never translated.
 */
class i18nPts
{
  const DOMAIN = 'pricing-table-by-supsystic';
  /** The setting: key plugin_language of the plugin's options (pts_opts_data) */
  const KEY = 'plugin_language';
  /** The names of the languages in their own language (Settings › Plugin language) */
  const NAMES = [
    'en_US' => 'English',
    'de_DE' => 'Deutsch',
    'es_ES' => 'Español',
    'fr_FR' => 'Français',
    'it_IT' => 'Italiano',
    'ja' => '日本語',
    'nl_NL' => 'Nederlands',
    'pl_PL' => 'Polski',
    'pt_BR' => 'Português do Brasil',
    'ru_RU' => 'Русский',
  ];

  /** The option that holds the plugin's settings */
  private static function optionName()
  {
    return (defined('PTS_CODE') ? PTS_CODE : 'pts') . '_opts_data';
  }

  /** A valid locale code or '' */
  public static function clean($value)
  {
    $value = is_string($value) ? trim($value) : '';
    return preg_match('/^[a-z]{2,3}(?:_[A-Z]{2})?(?:_[a-z0-9]+)?$/', $value) ? $value : '';
  }

  /** Settings › Plugin language: English and every language the plugin has a file for, names in their own language */
  public static function languages()
  {
    $list = [];
    foreach (self::localesIn(PTS_DIR . DS . 'languages' . DS, self::DOMAIN) as $locale) {
      $list[$locale] = isset(self::NAMES[$locale]) ? self::NAMES[$locale] : $locale;
    }
    asort($list, SORT_NATURAL | SORT_FLAG_CASE);
    return ['en_US' => self::NAMES['en_US']] + $list;
  }

  /** The choices of the field: Default, then the languages */
  public static function choices()
  {
    $out = ['' => __('Default (your profile language in the admin, the site language on the site)', 'pricing-table-by-supsystic')];
    foreach (self::languages() as $locale => $name) {
      $out[$locale] = esc_html($name);
    }
    return $out;
  }

  /** The chosen language, '' = Default */
  public static function setting()
  {
    $opts = get_option(self::optionName());
    $value = is_array($opts) && isset($opts[self::KEY]) && is_array($opts[self::KEY]) && isset($opts[self::KEY]['value']) ? self::clean($opts[self::KEY]['value']) : '';
    return $value !== '' && isset(self::languages()[$value]) ? $value : '';
  }

  /**
   * Saving the settings: only a language the plugin has (else Default), and only by a user who may manage the site;
   * the other settings are as they were sent
   */
  public static function beforeSave($value, $old)
  {
    if (!is_array($value) || !isset($value[self::KEY])) {
      return $value;
    }
    $was = is_array($old) && isset($old[self::KEY]['value']) ? self::clean($old[self::KEY]['value']) : '';
    $new = is_array($value[self::KEY]) && isset($value[self::KEY]['value']) ? self::clean($value[self::KEY]['value']) : '';
    if (!current_user_can('manage_options')) {
      $new = $was;
    } elseif ($new !== '' && !isset(self::languages()[$new])) {
      $new = '';
    }
    $value[self::KEY] = is_array($value[self::KEY]) ? $value[self::KEY] : [];
    $value[self::KEY]['value'] = $new;
    return $value;
  }

  /** The folders whose files go into the text domain, in order: dir => file prefix (PRO adds its own) */
  public static function dirs()
  {
    $dirs = [PTS_DIR . DS . 'languages' . DS => self::DOMAIN];
    return (array) apply_filters('pts_translation_dirs', $dirs);
  }

  /** The locales that have a translation file in a folder (pricing-table-by-supsystic-fr_FR.mo / .l10n.php) */
  public static function localesIn($dir, $prefix)
  {
    static $cache = [];
    $key = $dir . '|' . $prefix;
    if (isset($cache[$key])) {
      return $cache[$key];
    }
    $out = [];
    $files = is_dir($dir) ? (array) @scandir($dir) : [];
    foreach ($files as $file) {
      if (preg_match('/^' . preg_quote($prefix, '/') . '-([a-z]{2,3}(?:_[A-Z]{2})?(?:_[a-z0-9]+)?)\.(?:mo|l10n\.php)$/', (string) $file, $m)) {
        $out[$m[1]] = true;
      }
    }
    return $cache[$key] = array_keys($out);
  }

  /** The file to use for a locale: its own, else its language's main one (fr_CA → fr_FR), else any of its language */
  public static function bestLocale($locale, array $have)
  {
    $locale = (string) $locale;
    if ($locale === '' || !$have) {
      return '';
    }
    if (in_array($locale, $have, true)) {
      return $locale;
    }
    $lang = strtolower((string) strtok($locale, '_'));
    $preferred = ['pt' => 'pt_BR', 'es' => 'es_ES', 'en' => 'en_US'];
    foreach ([isset($preferred[$lang]) ? $preferred[$lang] : '', $lang . '_' . strtoupper($lang), $lang] as $try) {
      if ($try !== '' && in_array($try, $have, true)) {
        return $try;
      }
    }
    $same = array_values(array_filter($have, function ($l) use ($lang) {
      return strtolower((string) strtok($l, '_')) === $lang;
    }));
    sort($same);
    return isset($same[0]) ? $same[0] : '';
  }

  /** A translation file exists (.mo, or the .l10n.php WordPress 6.5+ prefers) */
  private static function exists($mo)
  {
    return is_readable($mo) || is_readable(substr($mo, 0, -3) . '.l10n.php');
  }

  /** The files to load for a locale, in order (none for English) */
  public static function files($locale)
  {
    $locale = (string) $locale;
    if ($locale === '' || strtolower((string) strtok($locale, '_')) === 'en') {
      return [];
    }
    $files = [];
    // 1. the site's own translations (Loco Translate's custom folder)
    $own = WP_LANG_DIR . '/loco/plugins/' . self::DOMAIN . '-' . $locale . '.mo';
    if (self::exists($own)) {
      $files[] = $own;
    }
    // 2. the plugin's own files, then PRO's
    $used = [];
    foreach (self::dirs() as $dir => $prefix) {
      $use = self::bestLocale($locale, self::localesIn((string) $dir, (string) $prefix));
      if ($use !== '') {
        $files[] = $dir . $prefix . '-' . $use . '.mo';
        $used[] = $use;
      }
    }
    // 3. the WordPress.org language pack of the slug, only for what the files above lack
    $lang = strtolower((string) strtok($locale, '_'));
    foreach (array_unique(array_merge([$locale], $used)) as $pack) {
      $mo = WP_LANG_DIR . '/plugins/' . self::DOMAIN . '-' . $pack . '.mo';
      if (strtolower((string) strtok($pack, '_')) === $lang && self::exists($mo)) {
        $files[] = $mo;
        break;
      }
    }
    return $files;
  }

  /**
   * Loads the text domain in the language of this request (init), or in the language switch_to_locale() switched to
   * (change_locale gives it). Everything is kept under WordPress's current locale (only the files differ), so
   * WordPress's own strings and its language stay as they are.
   */
  public static function load($locale = null)
  {
    $current = is_string($locale) && $locale !== '' ? $locale : (function_exists('determine_locale') ? (string) determine_locale() : (string) get_locale());
    // the language of the plugin: the one chosen in Settings, else WordPress's of this request
    $chosen = self::setting();
    $use = $chosen !== '' ? $chosen : $current;
    // not "reloadable": a WordPress.org pack loaded just in time before (an early __()) leaves, so it cannot come first
    unload_textdomain(self::DOMAIN);
    $loaded = false;
    foreach (self::files($use) as $file) {
      $loaded = load_textdomain(self::DOMAIN, $file, $current) || $loaded;
    }
    if (!$loaded && class_exists('NOOP_Translations')) {
      // English, or a language without files: no file of WordPress's language may fill the gap just in time
      $GLOBALS['l10n'][self::DOMAIN] = new NOOP_Translations();
    }
  }
}

// After after_setup_theme (no "loaded too early" notice), before the plugin's modules start (init, priority 5)
add_action('init', ['i18nPts', 'load'], 0);
// switch_to_locale() reloads every domain just in time: this order again
add_action('change_locale', ['i18nPts', 'load']);
// Settings › Plugin language: checked when the settings are saved
add_filter('pre_update_option_' . (defined('PTS_CODE') ? PTS_CODE : 'pts') . '_opts_data', ['i18nPts', 'beforeSave'], 10, 2);
