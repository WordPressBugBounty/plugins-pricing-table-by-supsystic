<?php
#[\AllowDynamicProperties]
class reqPts
{
  protected static $_requestData;
  protected static $_requestMethod;
  protected static $_allowedHtml;
  public static function init()
  {
    // The style properties our tables need are allowed only while our sanitizers run (kses()), not for the site.
  }
  public static function startSession()
  {
    if (!utilsPts::isSessionStarted()) {
      session_start();
    }
  }
  public static function supStrRgbToHex($color)
  {
    preg_match_all('/\((.+?)\)/', $color, $matches);
    if (!empty($matches[1][0])) {
      $rgb = explode(',', $matches[1][0]);
      $size = count($rgb);
      if ($size == 3 || $size == 4) {
        if ($size == 4) {
          $alpha = array_pop($rgb);
          $alpha = floatval(trim($alpha));
          $alpha = ceil(($alpha * (255 * 100)) / 100);
          array_push($rgb, $alpha);
        }

        $result = '#';
        foreach ($rgb as $row) {
          $result .= str_pad(dechex(trim($row)), 2, '0', STR_PAD_LEFT);
        }

        return $result;
      }
    }

    return false;
  }
  public static function sanitizeString($str)
  {
    $allowedHtml = self::getAllowedHtml();
    if (!empty($str) && is_string($str)) {
      // Inside tags a quote written as an entity stays one: decoded, it closed its attribute before kses (a tooltip
      // 'l\'été "très" chaud' was cut to "l'été " and the rest lost). Text between tags is decoded as before.
      $str = preg_replace_callback(
        '/<[^>]*>/',
        function ($m) {
          return str_replace(['&quot;', '&#039;', '&#39;', '&apos;'], ["\x01pts-q\x01", "\x01pts-a\x01", "\x01pts-a\x01", "\x01pts-a\x01"], $m[0]);
        },
        $str,
      );
      $str = htmlspecialchars_decode($str);
      $str = str_replace(["\x01pts-q\x01", "\x01pts-a\x01"], ['&quot;', '&#039;'], $str);

      $re = '/rgb\s*\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*\)/';
      $str = preg_replace_callback(
        $re,
        function ($m) {
          return self::supStrRgbToHex($m[0]);
        },
        $str,
      );

      // rgba(0, 0, 0, 0.5) as browsers write it (a space before the alpha) did not match, stayed rgba() and kses
      // dropped the whole declaration: a semi-transparent colour was lost on save
      $re = '/rgba\s*\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*,\s*\d*(?:\.\d+)?\s*\)/';
      $str = preg_replace_callback(
        $re,
        function ($m) {
          return self::supStrRgbToHex($m[0]);
        },
        $str,
      );

      // Request data comes slashed (class=\"a b\"). Up to WordPress 7.1 kses took \" out of every tag
      // (wp_kses_stripslashes() in wp_kses_split2()); 7.2 no longer does and reads \" as a part of an unquoted attribute
      // value, so every class after the first and the styles were lost on each save. Done here, as before, on every
      // version: inside tags \" becomes ", the text between tags stays as it is.
      $str = preg_replace_callback(
        '/<[^>]*>/',
        function ($m) {
          return preg_replace('%\\\\"%', '"', $m[0]);
        },
        $str,
      );
      $str = self::kses($str);
    }
    return $str;
  }
  /**
   * The HTML of the new builder (already unslashed), as it is stored. Unlike sanitizeString() entities are not
   * decoded first, so a text "&lt;b&gt;" stays text.
   * - rgb()/rgba() colours become hex as before: kses drops a whole inline style that has rgb() in it;
   * - kses with the plugin's allowed tags and data-* attributes;
   * - the switch data (data-toggle-<key>, base64 JSON that kses cannot see, put into the page by the PRO script
   *   without escaping) is filtered too;
   * - builderHtmlForStorage(): typed text never runs as Twig, and the entities survive the decode at render.
   */
  public static function sanitizeBuilderHtml($str)
  {
    if (empty($str) || !is_string($str)) {
      return '';
    }
    $str = self::kses(self::builderRgbToHex($str));
    return self::builderHtmlForStorage(self::sanitizeToggleAttrs($str));
  }
  /**
   * The table css from the builder (Twig source, unslashed). The render decodes the css twice before it goes into the
   * style element (tablesViewPts::renderTable), so it is stored in that decoded form, without "<": nothing can close
   * the style element of the page ("&lt;/style&gt;" included). The Twig in it runs in the sandbox of the table render.
   */
  public static function sanitizeBuilderCss($css)
  {
    if (!is_string($css)) {
      return '';
    }
    return str_replace('<', '', htmlspecialchars_decode(htmlspecialchars_decode($css)));
  }
  /**
   * Table settings from the builder: params[key] = [val => …] with plain keys, every value filtered like the old
   * editor's save (sanitize_array → sanitizeString: rgb() → hex, kses).
   */
  public static function sanitizeBuilderParams($params)
  {
    $out = [];
    foreach ($params as $k => $v) {
      if (!is_string($k) || !preg_match('/^[\w-]+$/', $k)) {
        continue;
      }
      if (!is_array($v)) {
        $v = ['val' => $v];
      }
      $out[$k] = $v;
    }
    return self::sanitize_array($out);
  }
  /**
   * The switch data of a table HTML (data-toggle-<key>="base64 JSON") filtered: kses cannot see inside it and the PRO
   * script writes its fields into the page by joining strings. Used by both saves (builder and old editor).
   */
  public static function sanitizeToggleAttrs($html)
  {
    if (!is_string($html) || stripos($html, 'data-toggle-') === false) {
      return $html;
    }
    return preg_replace_callback(
      '/(\sdata-toggle-[\w-]+\s*=\s*")([^"]*)"/i',
      function ($m) {
        return $m[1] . self::sanitizeBuilderToggleValue($m[2]) . '"';
      },
      $html,
    );
  }
  public static function builderRgbToHex($str)
  {
    $str = preg_replace_callback(
      '/rgb\s*\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*\)/',
      function ($m) {
        return self::supStrRgbToHex($m[0]);
      },
      $str,
    );
    return preg_replace_callback(
      '/rgba\s*\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*,\s*\d*(?:\.\d+)?\s*\)/',
      function ($m) {
        return self::supStrRgbToHex($m[0]);
      },
      $str,
    );
  }
  /**
   * The Twig of the table HTML that runs, as exact strings: the condition of the description column of the templates
   * (two spellings: template 18 has two spaces before "or"), the {% endif %} after it, and {{table.view_id}}.
   * Nothing else in the table HTML is Twig (all 44 templates and the saved tables checked 2026-12-25).
   */
  const TWIG_DESC_IF = ['{% if (table.params.enb_desc_col.val == 1 or isEditMode) %}', '{% if (table.params.enb_desc_col.val == 1  or isEditMode) %}'];
  const TWIG_ENDIF = '{% endif %}';
  const TWIG_VIEW_ID = '{{table.view_id}}';
  /**
   * Table HTML for Twig (tablesViewPts::renderTable renders the whole table through Twig): every "{" that would start
   * Twig ("{{", "{%", "{#", or a "{" right before a kept tag) becomes &#123; (text), except the exact strings above;
   * each condition keeps only the first {% endif %} after it. Used for the site and the editor, and by the builder's
   * save. The css of the table is not touched (its Twig is needed).
   */
  public static function escapeTwigInHtml($html)
  {
    if (!is_string($html) || !preg_match('/\{[{%#]/', $html)) {
      return $html;
    }
    $keep = [];
    $from = 0;
    while (true) {
      $ifPos = false;
      $ifLen = 0;
      foreach (self::TWIG_DESC_IF as $if) {
        $p = strpos($html, $if, $from);
        if ($p !== false && ($ifPos === false || $p < $ifPos)) {
          $ifPos = $p;
          $ifLen = strlen($if);
        }
      }
      if ($ifPos === false) {
        break;
      }
      $endPos = strpos($html, self::TWIG_ENDIF, $ifPos + $ifLen);
      if ($endPos === false) {
        break;
      }
      $keep[] = [$ifPos, $ifLen];
      $keep[] = [$endPos, strlen(self::TWIG_ENDIF)];
      $from = $endPos + strlen(self::TWIG_ENDIF);
    }
    $from = 0;
    while (($p = strpos($html, self::TWIG_VIEW_ID, $from)) !== false) {
      $keep[] = [$p, strlen(self::TWIG_VIEW_ID)];
      $from = $p + strlen(self::TWIG_VIEW_ID);
    }
    usort($keep, function ($a, $b) {
      return $a[0] - $b[0];
    });
    // A "{" at the end of a piece is escaped too: the kept tag after it would make "{{" or "{{%"
    $text = function ($s) {
      return preg_replace('/\{(?=[{%#]|$)/', '&#123;', $s);
    };
    $out = '';
    $pos = 0;
    foreach ($keep as $k) {
      if ($k[0] < $pos) {
        continue;
      }
      $out .= $text(substr($html, $pos, $k[0] - $pos)) . substr($html, $k[0], $k[1]);
      $pos = $k[0] + $k[1];
    }
    return $out . $text(substr($html, $pos));
  }
  /**
   * The HTML saved by the builder. The render runs htmlspecialchars_decode() over the whole table and then Twig:
   * typed Twig is kept as text (escapeTwigInHtml), and every "&" is written as "&amp;", so after the one decode the
   * page gets exactly the filtered HTML ("&lt;script&gt;" typed as text stays text, "&quot;" stays inside its
   * attribute). The kept Twig tags have no "&".
   */
  public static function builderHtmlForStorage($html)
  {
    return str_replace('&', '&amp;', self::escapeTwigInHtml($html));
  }
  /** Entities that htmlspecialchars_decode() turns into "<": in a row saved by the old editor, text that the decode at
   * render would turn into a tag */
  const DECODE_TO_MARKUP = '/&(?:lt|#0*60|#x0*3c);/i';
  const QUOTE_ENTITIES = ['&quot;', '&#034;', '&#34;', '&#x22;', '&#X22;', '&#039;', '&#39;', '&#x27;', '&#X27;', '&apos;'];
  /** Inside tags: quote entities → placeholders ($on) or back (the double-quote and single-quote entity of $to) */
  private static function _quotesInTags($html, $on, $toQ = '&quot;', $toA = '&#039;')
  {
    if ($on) {
      return preg_replace_callback(
        '/<[^>]*>/',
        function ($m) {
          return str_ireplace(self::QUOTE_ENTITIES, ["\x01pts-q\x01", "\x01pts-q\x01", "\x01pts-q\x01", "\x01pts-q\x01", "\x01pts-q\x01", "\x01pts-a\x01", "\x01pts-a\x01", "\x01pts-a\x01", "\x01pts-a\x01", "\x01pts-a\x01"], $m[0]);
        },
        $html,
      );
    }
    return str_replace(["\x01pts-q\x01", "\x01pts-a\x01"], [$toQ, $toA], $html);
  }
  /**
   * Table HTML as tablesViewPts::renderTable puts it into the page (which then decodes it once and renders its few
   * template tags). The stored row is not changed.
   * - a quote written as an entity inside a tag stays an entity: decoded, it closed its attribute (a tooltip with
   *   "…" in it was cut, and "&quot; onmouseover=…" could open a handler);
   * - a row with an entity that the decode turns into "<" (DECODE_TO_MARKUP: text saved by the old editor; none of
   *   the wp.local rows, 2026-12-25) is decoded here, filtered by kses as a save would, and written for the decode:
   *   safe tags render as before, handlers and scripts are gone;
   * - typed template tags are text (escapeTwigInHtml).
   */
  public static function htmlForRender($html)
  {
    if (!is_string($html) || $html === '') {
      return $html;
    }
    $html = self::_quotesInTags($html, true);
    if (preg_match(self::DECODE_TO_MARKUP, $html)) {
      $decoded = self::_quotesInTags(htmlspecialchars_decode($html), false);
      $decoded = self::kses(self::builderRgbToHex($decoded));
      return str_replace('&', '&amp;', self::escapeTwigInHtml($decoded));
    }
    return self::escapeTwigInHtml(self::_quotesInTags($html, false, '&amp;quot;', '&amp;#039;'));
  }
  /**
   * One data-toggle-<key> value: base64 of a JSON object (old tables may have plain JSON). The PRO script writes its
   * fields into the page by joining strings: html and text are filtered by kses; the fields that go into an
   * attribute lose " < > and `; links lose a protocol that is not allowed (javascript:). A value that is not changed
   * by the filter is kept byte for byte.
   */
  public static function sanitizeBuilderToggleValue($value)
  {
    $raw = base64_decode($value, true);
    $json = $raw !== false ? json_decode($raw, true) : null;
    if (!is_array($json)) {
      $json = json_decode(html_entity_decode($value, ENT_QUOTES, 'UTF-8'), true);
      if (!is_array($json)) {
        // Unreadable for the PRO script too (it shows an empty option): nothing of it reaches the page
        return $value;
      }
      $raw = null;
    }
    $clean = self::sanitizeBuilderToggleData($json);
    if ($raw !== null && $clean === $json) {
      return $value;
    }
    return base64_encode(wp_json_encode($clean, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES));
  }
  public static function sanitizeBuilderToggleData($data)
  {
    $allowedHtml = self::getAllowedHtml();
    $plain = function ($v) {
      return is_scalar($v) ? str_replace(['"', '<', '>', '`'], '', (string) $v) : '';
    };
    $url = function ($v) use ($plain) {
      $v = trim($plain($v));
      return $v === '' ? '' : wp_kses_bad_protocol($v, wp_allowed_protocols());
    };
    $res = [];
    foreach ($data as $k => $v) {
      if ($k === 'html' || $k === 'text') {
        $res[$k] = is_scalar($v) ? self::kses(self::builderRgbToHex((string) $v)) : '';
      } elseif ($k === 'href' || $k === 'src') {
        $res[$k] = $url($v);
      } elseif ($k === 'link' && is_array($v)) {
        $link = [];
        foreach ($v as $lk => $lv) {
          $link[$lk] = $lk === 'href' ? $url($lv) : $plain($lv);
        }
        $res[$k] = $link;
      } elseif (is_array($v)) {
        $res[$k] = self::sanitizeBuilderToggleData($v);
      } elseif (is_string($v)) {
        $res[$k] = $plain($v);
      } else {
        $res[$k] = $v;
      }
    }
    return $res;
  }
  /**
   * The lists of the save (getAllowedHtml, wp_allowed_protocols) for the switch of the site: it puts the HTML of a
   * switch option into the page through the same lists (frontend.pts.base.js ptsTogSafe, window.ptsHtmlRules), so
   * what a table keeps also shows after a switch. Space-separated names.
   */
  public static function frontHtmlRules()
  {
    $tags = [];
    $attrs = [];
    foreach (self::getAllowedHtml() as $tag => $list) {
      $tags[strtolower($tag)] = 1;
      if (is_array($list)) {
        foreach ($list as $name => $on) {
          if ($on) {
            $attrs[strtolower($name)] = 1;
          }
        }
      }
    }
    return [
      'tags' => implode(' ', array_keys($tags)),
      'attrs' => implode(' ', array_keys($attrs)),
      'protocols' => implode(' ', array_map('strtolower', wp_allowed_protocols())),
    ];
  }
  public static function getAllowedHtml()
  {
    if (empty(self::$_allowedHtml)) {
      global $allowedposttags, $allowedtags, $allowedentitynames;
      self::$_allowedHtml = array_merge_recursive($allowedposttags, $allowedtags);
      $html_tags = [
        'a',
        'abbr',
        'address',
        'area',
        'article',
        'aside',
        'audio',
        'b',
        'bdi',
        'bdo',
        'blockquote',
        'body',
        'br',
        'button',
        'canvas',
        'caption',
        'cite',
        'code',
        'col',
        'colgroup',
        'data',
        'datalist',
        'dd',
        'del',
        'details',
        'dfn',
        'dialog',
        'div',
        'dl',
        'dt',
        'em',
        'fieldset',
        'figcaption',
        'figure',
        'footer',
        'form',
        'h1',
        'h2',
        'h3',
        'h4',
        'h5',
        'h6',
        'head',
        'header',
        'hr',
        'html',
        'i',
        'iframe',
        'img',
        'input',
        'ins',
        'kbd',
        'label',
        'legend',
        'li',
        'link',
        'main',
        'map',
        'mark',
        'menu',
        'meter',
        'nav',
        'noscript',
        'ol',
        'optgroup',
        'option',
        'output',
        'p',
        'picture',
        'pre',
        'progress',
        'q',
        'rp',
        'rt',
        'ruby',
        's',
        'samp',
        'section',
        'select',
        'small',
        'source',
        'span',
        'strong',
        'style',
        'sub',
        'summary',
        'sup',
        'svg',
        'table',
        'tbody',
        'td',
        'template',
        'textarea',
        'tfoot',
        'th',
        'thead',
        'time',
        'title',
        'tr',
        'track',
        'u',
        'ul',
        'var',
        'video',
        'wbr',
      ];
      $html_attributes = [
        'accept',
        'accept-charset',
        'accesskey',
        'action',
        'align',
        'alt',
        'async',
        'autocapitalize',
        'autocomplete',
        'autofocus',
        'autoplay',
        'charset',
        'checked',
        'cite',
        'class',
        'cols',
        'colspan',
        'content',
        'contenteditable',
        'controls',
        'coords',
        'crossorigin',
        'data-*',
        'datetime',
        'decoding',
        'default',
        'defer',
        'dir',
        'dirname',
        'disabled',
        'download',
        'draggable',
        'enctype',
        'enterkeyhint',
        'for',
        'form',
        'formaction',
        'formenctype',
        'formmethod',
        'formnovalidate',
        'formtarget',
        'headers',
        'height',
        'hidden',
        'high',
        'href',
        'hreflang',
        'http-equiv',
        'id',
        'inputmode',
        'integrity',
        'ismap',
        'kind',
        'label',
        'lang',
        'list',
        'loading',
        'loop',
        'low',
        'max',
        'maxlength',
        'media',
        'method',
        'min',
        'minlength',
        'multiple',
        'muted',
        'name',
        'novalidate',
        'open',
        'optimum',
        'pattern',
        'placeholder',
        'playsinline',
        'poster',
        'preload',
        'readonly',
        'referrerpolicy',
        'rel',
        'required',
        'reversed',
        'rows',
        'rowspan',
        'sandbox',
        'scope',
        'selected',
        'shape',
        'size',
        'sizes',
        'slot',
        'span',
        'spellcheck',
        'src',
        'srclang',
        'srcset',
        'start',
        'step',
        'style',
        'tabindex',
        'target',
        'title',
        'translate',
        'type',
        'usemap',
        'value',
        'width',
        'wrap',
        'resize',
        'aria-controls',
        'aria-describedby',
        'aria-expanded',
        'aria-label',
        'aria-live',
        'aria-sort',
        'data-alpha',
        'data-alpha-enabled',
        'data-confirmation',
        'data-currency_postfix',
        'data-dt-idx',
        'data-from',
        'data-iter-num',
        'data-grid_num',
        'data-html-id',
        'data-maxval',
        'data-minval',
        'data-option-array-index',
        'data-settings-tab',
        'data-show-mobile',
        'data-show-pc',
        'data-skin',
        'data-skin_grid',
        'data-skin_labels_fromto',
        'data-skin_labels_minmax',
        'data-slug',
        'data-tab',
        'data-to',
        'data-toggle-name',
        'data-toggle-val',
        'data-type',
        'data-uniqid',
        'role',
        'data-notice-label',
        'data-notice-label-desc',
      ];
      foreach ($html_tags as $tag) {
        if (!isset(self::$_allowedHtml[$tag])) {
          self::$_allowedHtml[$tag] = [];
        }
        self::$_allowedHtml[$tag] = array_merge(self::$_allowedHtml[$tag], array_fill_keys($html_attributes, true));
        self::$_allowedHtml[$tag]['style'] = true;
      }
    }
    return self::$_allowedHtml;
  }

  /** Kept for code that may still call it: the styles are allowed only during kses() now (it widened kses for the
   * whole site before) */
  public static function safeStyleWpKses() {}

  /** Depth of kses() calls: the filters are on only while one runs */
  private static $_ksesDepth = 0;
  /**
   * wp_kses() with the tags and attributes of the tables (getAllowedHtml) and, only while it runs, the inline styles
   * they use: display (display:none of hidden elements), float, margin, padding, position and its offsets (in the
   * kses list of recent WordPress, added for older ones as the plugin always did), and colours written as
   * rgb()/rgba()/hsl()/hsla() with numbers only (kses drops any value with "(" in it). Nothing changes for the
   * rest of the site.
   */
  public static function kses($html)
  {
    if (self::$_ksesDepth++ === 0) {
      add_filter('safe_style_css', [__CLASS__, 'ksesStyles'], 99);
      add_filter('safecss_filter_attr_allow_css', [__CLASS__, 'ksesAllowCss'], 99, 2);
    }
    try {
      return wp_kses($html, self::getAllowedHtml());
    } finally {
      if (--self::$_ksesDepth === 0) {
        remove_filter('safe_style_css', [__CLASS__, 'ksesStyles'], 99);
        remove_filter('safecss_filter_attr_allow_css', [__CLASS__, 'ksesAllowCss'], 99);
      }
    }
  }
  /** @internal filter of kses() */
  public static function ksesStyles($styles)
  {
    foreach (['display', 'float', 'margin', 'padding', 'position', 'left', 'top', 'right', 'bottom'] as $st) {
      if (!in_array($st, $styles, true)) {
        $styles[] = $st;
      }
    }
    return $styles;
  }
  /** @internal filter of kses(): a declaration whose only "(" are colour functions of numbers is safe */
  public static function ksesAllowCss($allow, $cssTestString = '')
  {
    if ($allow || !is_string($cssTestString) || $cssTestString === '') {
      return $allow;
    }
    $rest = preg_replace('/\b(?:rgba?|hsla?)\(\s*[\d.%\s,\/+-]*(?:deg|turn|rad)?[\d.%\s,\/+-]*\)/i', '', $cssTestString);
    return is_string($rest) && 0 === preg_match('%[\\\\(&=}]|/\*%', $rest);
  }

  public static function sanitize_array(&$array, $parentKey = '')
  {
    $allowed = '<div>,<span>,<pre>,<p>,<small>,<br>,<hr>,<hgroup>,<h1>,<h2>,<h3>,<h4>,<h5>,<h6>,
        <ul>,<ol>,<li>,<dl>,<dt>,<dd>,<strong>,<em>,<b>,<i>,<u>,
        <img>,<a>,<abbr>,<address>,<blockquote>,<area>,<audio>,<video>,
        <form>,<fieldset>,<label>,<input>,<textarea>,
        <caption>,<table>,<tbody>,<td>,<tfoot>,<th>,<thead>,<tr>,
        <iframe>,<select>,<option>';
    foreach ($array as $key => &$value) {
      // $keys = array(
      //    'txt_item_html',
      //    'img_item_html',
      //    'icon_item_html',
      //    'new_cell_html',
      //    'new_column_html'
      // );
      // if ((in_array($parentKey, $keys) && $key == 'val') || $key == 'html') {
      //    $re = '/data-toggle-[0-9]+=\\\\"(.*?)\\\\"/m';
      //    $newValue = preg_replace_callback($re, function ($matches) {
      //       $patterns[0] = '/</';
      //       $patterns[1] = '/>/';
      //       $replacements[1] = '&lt;';
      //       $replacements[0] = '&gt;';
      //       $string = preg_replace($patterns, $replacements, $matches[0]);
      //       return $string;
      //    }
      //    , $value);
      //    $value = $newValue;
      //    $value = strip_tags($value, $allowed);
      //    $value = self::sanitizeString($value);
      // }
      // else {
      if (!is_array($value)) {
        $value = self::sanitizeString($value);
      } else {
        $parentKey = $key;
        self::sanitize_array($value, $parentKey);
      }
      //}
    }
    return $array;
  }

  public static function getVar($name, $from = 'all', $default = null)
  {
    $from = strtolower($from);
    if ($from == 'all') {
      if (isset($_GET[$name])) {
        $from = 'get';
      } elseif (isset($_POST[$name])) {
        $from = 'post';
      }
    }

    switch ($from) {
      case 'get':
        if (isset($_GET[$name])) {
          if (is_array($_GET[$name])) {
            return self::sanitize_array($_GET[$name]);
          } else {
            return sanitize_text_field($_GET[$name]);
          }
        }
        break;
      case 'post':
        if (isset($_POST[$name])) {
          if (is_array($_POST[$name])) {
            return self::sanitize_array($_POST[$name]);
          } else {
            return sanitize_text_field($_POST[$name]);
          }
        }
        break;
      case 'session':
        if (isset($_SESSION[$name])) {
          if (is_array($_SESSION[$name])) {
            return self::sanitize_array($_SESSION[$name]);
          } else {
            return sanitize_text_field($_SESSION[$name]);
          }
        }
        break;
      case 'server':
        if (isset($_SERVER[$name])) {
          if (is_array($_SERVER[$name])) {
            return self::sanitize_array($_SERVER[$name]);
          } else {
            return sanitize_text_field($_SERVER[$name]);
          }
        }
        break;
      case 'cookie':
        if (isset($_COOKIE[$name])) {
          $value = sanitize_text_field($_COOKIE[$name]);
          if (strpos($value, '_JSON:') === 0) {
            $value = utilsPts::jsonDecode(sanitize_text_field($value), array_pop(explode('_JSON:', sanitize_text_field($value))));
          }
          if (is_array($value)) {
            $value = sanitize_array($value);
          } elseif (is_string($value)) {
            $value = sanitize_text_field($value);
          }
          return $value;
        }
        break;
    }
    return $default;
  }
  public static function isEmpty($name, $from = 'all')
  {
    $val = self::getVar($name, $from);
    return empty($val);
  }
  public static function setVar($name, $val, $in = 'input', $params = [])
  {
    $in = strtolower($in);
    if (is_array($val)) {
      $val = self::sanitize_array($val);
    } else {
      $val = sanitize_text_field($val);
    }
    switch ($in) {
      case 'get':
        $_GET[$name] = $val;
        break;
      case 'post':
        $_POST[$name] = $val;
        break;
      case 'session':
        $_SESSION[$name] = $val;
        break;
      case 'cookie':
        $expire = isset($params['expire']) ? time() + $params['expire'] : 0;
        $path = isset($params['path']) ? $params['path'] : '/';
        if (is_array($val) || is_object($val)) {
          $saveVal = '_JSON:' . utilsPts::jsonEncode($val);
        } else {
          $saveVal = $val;
        }
        setcookie($name, $saveVal, $expire, $path);
        break;
    }
  }
  public static function clearVar($name, $in = 'input', $params = [])
  {
    $in = strtolower($in);
    switch ($in) {
      case 'get':
        if (isset($_GET[$name])) {
          unset($_GET[$name]);
        }
        break;
      case 'post':
        if (isset($_POST[$name])) {
          unset($_POST[$name]);
        }
        break;
      case 'session':
        if (isset($_SESSION[$name])) {
          unset($_SESSION[$name]);
        }
        break;
      case 'cookie':
        $path = isset($params['path']) ? $params['path'] : '/';
        setcookie($name, '', time() - 3600, $path);
        break;
    }
  }
  public static function get($what)
  {
    $what = strtolower($what);
    switch ($what) {
      case 'get':
        if (is_array($_GET)) {
          return self::sanitize_array($_GET);
        } else {
          return sanitize_text_field($_GET);
        }
        break;
      case 'post':
        if (is_array($_POST)) {
          return self::sanitize_array($_POST);
        } else {
          return sanitize_text_field($_POST);
        }
        break;
      case 'session':
        if (is_array($_SESSION)) {
          return self::sanitize_array($_SESSION);
        } else {
          return sanitize_text_field($_SESSION);
        }
        break;
    }
    return null;
  }
  public static function getMethod()
  {
    if (!self::$_requestMethod) {
      self::$_requestMethod = strtoupper(self::getVar('method', 'all', $_SERVER['REQUEST_METHOD']));
    }
    return self::$_requestMethod;
  }
  public static function getAdminPage()
  {
    $pagePath = self::getVar('page');
    if (!empty($pagePath) && strpos($pagePath, '/') !== false) {
      $pagePath = explode('/', $pagePath);
      return str_replace('.php', '', $pagePath[count($pagePath) - 1]);
    }
    return false;
  }
  public static function getRequestUri()
  {
    return $_SERVER['REQUEST_URI'];
  }
  public static function getMode()
  {
    $mod = '';
    if (!($mod = self::getVar('mod'))) {
      //Frontend usage
      $mod = self::getVar('page');
    } //Admin usage
    return $mod;
  }
}
