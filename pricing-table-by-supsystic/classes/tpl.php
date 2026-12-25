<?php
/**
 * The template language of the tables (their css, the few tags of their HTML, the frame of a table, the colour block
 * of a plan): the small part of Twig that the tables use, rendered exactly as the bundled Twig 1.23 rendered it, so
 * every existing table shows the same, without the Twig library.
 *
 * - {{ expr }}, {% if expr %} / {% elseif expr %} / {% else %} / {% endif %}, {# comment #}, the "-" whitespace control;
 * - expressions: numbers, 'strings' / "strings", true / false / null, the names table, el, isEditMode with .attributes
 *   and [items], the function adjBs(), ( ), the operators or and not == != < > <= >= + - * / // % ** and ? : (also
 *   ?: and a ? b). PHP does the arithmetic and the comparisons, as the compiled Twig did. The 44 templates and
 *   the saved tables use part of it (roundtrip/tplinventory.php); the rest is the same arithmetic and comparison;
 * - text, line breaks and the escape of the output as Twig 1.23 did it on this PHP: \r\n and \r become \n, a block tag
 *   ({% %}) and a comment take the line break after them, and the text before a tag is cut at its end where the
 *   lexer of Twig 1.23 did that (on PHP 7.4+ before every tag: its regex and check are used here as they were);
 * - anything else (another tag, a filter, another function or name, an array…) is left out, the rest is shown;
 *   blocked() tells that something was left out.
 */
class tplPts
{
  const TAGS_START = '/(\{\{|\{%|\{#)(-)?/s';
  private $code;
  private $cursor;
  private $end;
  private $vars;
  private $funcs;
  private $blocked = false;
  private $positions;
  private $position;
  // expression tokens
  private $tk;
  private $tp;

  /**
   * Render a template. $vars: names → values (arrays as Twig saw them); $funcs: name → callable (adjBs).
   * Never throws: a broken piece is left out.
   */
  public static function render($template, $vars, $funcs = [], &$blocked = null)
  {
    $t = new self();
    $out = $t->run((string) $template, (array) $vars, (array) $funcs);
    $blocked = $t->blocked;
    return $out;
  }

  private function run($template, $vars, $funcs)
  {
    $this->vars = $vars;
    $this->funcs = $funcs;
    $nodes = $this->lex($template);
    $i = 0;
    $tree = $this->parseNodes($nodes, $i, []);
    return $this->renderNodes($tree);
  }

  // ---------------------------------------------------------------- lexer (Twig_Lexer 1.23, data and block states)
  private function lex($code)
  {
    $this->code = str_replace(["\r\n", "\r"], "\n", $code);
    $this->cursor = 0;
    $this->end = strlen($this->code);
    preg_match_all(self::TAGS_START, $this->code, $m, PREG_OFFSET_CAPTURE);
    $this->positions = $m;
    $this->position = -1;
    $nodes = [];
    while ($this->cursor < $this->end) {
      $count = count($this->positions[0]);
      if ($this->position + 1 >= $count) {
        $nodes[] = ['text', substr($this->code, $this->cursor)];
        $this->cursor = $this->end;
        break;
      }
      $pos = $this->positions[0][++$this->position];
      while ($pos[1] < $this->cursor) {
        if ($this->position == $count - 1) {
          // only tag starts inside what was read already: the rest is text (Twig's next lexData call)
          $nodes[] = ['text', substr($this->code, $this->cursor)];
          $this->cursor = $this->end;
          return $nodes;
        }
        $pos = $this->positions[0][++$this->position];
      }
      $text = substr($this->code, $this->cursor, $pos[1] - $this->cursor);
      // Twig 1.23: if (isset($this->positions[2][$this->position][0])) $text = rtrim($text);
      if (isset($this->positions[2][$this->position][0])) {
        $text = rtrim($text);
      }
      if ($text !== '') {
        $nodes[] = ['text', $text];
      }
      $this->cursor = $pos[1] + strlen($pos[0]);
      $start = $this->positions[1][$this->position][0];
      if ($start === '{#') {
        if (!preg_match('/(?:-#\}\s*|#\})\n?/s', $this->code, $mm, PREG_OFFSET_CAPTURE, $this->cursor)) {
          $this->blocked = true;
          $this->cursor = $this->end;
          break;
        }
        $this->cursor = $mm[0][1] + strlen($mm[0][0]);
      } elseif ($start === '{%') {
        $inner = $this->until('/\s*(?:-%\}\s*|\s*%\})\n?/A');
        if ($inner === null) {
          break;
        }
        $nodes[] = ['block', trim($inner)];
      } else {
        $inner = $this->until('/\s*-\}\}\s*|\s*\}\}/A');
        if ($inner === null) {
          break;
        }
        $nodes[] = ['var', trim($inner)];
      }
    }
    return $nodes;
  }
  /** The code of a tag up to its end (strings may hold the end mark); the cursor goes past the end */
  private function until($endRe)
  {
    $from = $this->cursor;
    $i = $this->cursor;
    while ($i < $this->end) {
      $c = $this->code[$i];
      if ($c === '"' || $c === "'") {
        $j = $i + 1;
        while ($j < $this->end && $this->code[$j] !== $c) {
          $j += $this->code[$j] === '\\' ? 2 : 1;
        }
        $i = $j + 1;
        continue;
      }
      if (preg_match($endRe, $this->code, $m, 0, $i)) {
        $this->cursor = $i + strlen($m[0]);
        return substr($this->code, $from, $i - $from);
      }
      $i++;
    }
    // an unclosed tag: Twig stopped with an error; here the rest is left out
    $this->blocked = true;
    $this->cursor = $this->end;
    return null;
  }

  // ---------------------------------------------------------------- tags
  private function parseNodes($nodes, &$i, $stopAt)
  {
    $out = [];
    $n = count($nodes);
    while ($i < $n) {
      $node = $nodes[$i];
      if ($node[0] !== 'block') {
        $out[] = $node;
        $i++;
        continue;
      }
      if (!preg_match('/^(\w+)\s*(.*)$/s', $node[1], $tm)) {
        $this->blocked = true;
        $i++;
        continue;
      }
      $tag = $tm[1];
      if (in_array($tag, $stopAt, true)) {
        return $out;
      }
      if ($tag === 'if') {
        $i++;
        $branches = [[$tm[2], $this->parseNodes($nodes, $i, ['elseif', 'else', 'endif'])]];
        $else = [];
        while ($i < $n) {
          preg_match('/^(\w+)\s*(.*)$/s', $nodes[$i][1], $em);
          $i++;
          if ($em[1] === 'elseif') {
            $branches[] = [$em[2], $this->parseNodes($nodes, $i, ['elseif', 'else', 'endif'])];
          } elseif ($em[1] === 'else') {
            $else = $this->parseNodes($nodes, $i, ['endif']);
          } else {
            break; // endif
          }
        }
        $out[] = ['if', $branches, $else];
        continue;
      }
      // elseif / else / endif without an if, or a tag the tables do not use: left out
      $this->blocked = true;
      $i++;
    }
    return $out;
  }
  private function renderNodes($nodes)
  {
    $s = '';
    foreach ($nodes as $node) {
      if ($node[0] === 'text') {
        $s .= $node[1];
      } elseif ($node[0] === 'var') {
        $s .= $this->output($node[1]);
      } elseif ($node[0] === 'if') {
        $done = false;
        foreach ($node[1] as $br) {
          if ($this->truthy($br[0])) {
            $s .= $this->renderNodes($br[1]);
            $done = true;
            break;
          }
        }
        if (!$done) {
          $s .= $this->renderNodes($node[2]);
        }
      }
    }
    return $s;
  }
  private function truthy($expr)
  {
    try {
      return (bool) $this->evaluate($expr);
    } catch (Throwable $e) {
      $this->blocked = true;
      return false;
    }
  }
  /**
   * {{ expr }}: Twig's html escape of strings (htmlspecialchars), other values as PHP echoes them. A literal string is
   * not escaped (Twig took constants as safe), also in the branch of a ? : that is taken.
   */
  private function output($expr)
  {
    try {
      $this->tk = $this->tokens($expr);
      $this->tp = 0;
      $node = $this->expression(0);
      if ($this->tp < count($this->tk)) {
        throw new Exception('tpl: unexpected');
      }
      while ($node[0] === 'cond') {
        $node = $this->ev($node[1]) ? $node[2] : $node[3];
      }
      $v = $this->ev($node);
    } catch (Throwable $e) {
      $this->blocked = true;
      return '';
    }
    if (is_string($v) && $node[0] === 'lit') {
      return $v;
    }
    if (is_string($v)) {
      return htmlspecialchars($v, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');
    }
    if (is_array($v)) {
      $this->blocked = true;
      return 'Array';
    }
    return (string) $v;
  }

  // ---------------------------------------------------------------- expressions (Twig 1.23 precedence)
  private static $BINARY = [
    'or' => [10, 'l'],
    'and' => [15, 'l'],
    '==' => [20, 'l'],
    '!=' => [20, 'l'],
    '<' => [20, 'l'],
    '>' => [20, 'l'],
    '>=' => [20, 'l'],
    '<=' => [20, 'l'],
    '+' => [30, 'l'],
    '-' => [30, 'l'],
    '*' => [60, 'l'],
    '/' => [60, 'l'],
    '//' => [60, 'l'],
    '%' => [60, 'l'],
    '**' => [200, 'r'],
  ];
  /** Parse to a tree, then evaluate it as the compiled Twig did (PHP operators; and / or / ? : only as far as needed) */
  private function evaluate($expr)
  {
    $this->tk = $this->tokens($expr);
    $this->tp = 0;
    $node = $this->expression(0);
    if ($this->tp < count($this->tk)) {
      throw new Exception('tpl: unexpected ' . $this->tk[$this->tp][1]);
    }
    return $this->ev($node);
  }
  private function tokens($expr)
  {
    $out = [];
    $re = '/\s*(?:(\d+(?:\.\d+)?)|("(?:[^"\\\\]|\\\\.)*"|\'(?:[^\'\\\\]|\\\\.)*\')|(not in|is not|\/\/|\*\*|==|!=|<=|>=|\?:|\.\.|[-+*\/%~<>()\[\].,?:|{}])|([A-Za-z_]\w*))/As';
    $i = 0;
    $n = strlen($expr);
    while ($i < $n) {
      if (!preg_match($re, $expr, $m, 0, $i)) {
        if (trim(substr($expr, $i)) === '') {
          break;
        }
        throw new Exception('tpl: bad expression');
      }
      $i += strlen($m[0]);
      if (isset($m[1]) && $m[1] !== '') {
        $out[] = ['num', strpos($m[1], '.') !== false ? (float) $m[1] : (int) $m[1]];
      } elseif (isset($m[2]) && $m[2] !== '') {
        $out[] = ['str', stripcslashes(substr($m[2], 1, -1))];
      } elseif (isset($m[3]) && $m[3] !== '') {
        $out[] = ['op', $m[3]];
      } elseif (isset($m[4]) && $m[4] !== '') {
        $out[] = in_array($m[4], ['or', 'and', 'not', 'in', 'is', 'b', 'matches', 'starts', 'ends'], true) ? ['op', $m[4]] : ['name', $m[4]];
      }
    }
    return $out;
  }
  private function peek()
  {
    return isset($this->tk[$this->tp]) ? $this->tk[$this->tp] : [null, null];
  }
  private function isOp($v)
  {
    $t = $this->peek();
    return $t[0] === 'op' && $t[1] === $v;
  }
  private function expect($v)
  {
    if (!$this->isOp($v)) {
      throw new Exception('tpl: expected ' . $v);
    }
    $this->tp++;
  }
  /** Twig_ExpressionParser::parseExpression + parseConditionalExpression (1.23 precedences) */
  private function expression($prec)
  {
    $left = $this->unary();
    while (true) {
      $t = $this->peek();
      if ($t[0] === 'op' && isset(self::$BINARY[$t[1]]) && self::$BINARY[$t[1]][0] >= $prec) {
        $this->tp++;
        $p = self::$BINARY[$t[1]];
        $right = $this->expression($p[1] === 'l' ? $p[0] + 1 : $p[0]);
        $left = ['bin', $t[1], $left, $right];
        continue;
      }
      if ($t[0] === 'op' && in_array($t[1], ['in', 'not in', 'is', 'is not', 'matches', 'starts', 'ends', 'b', '..', '|'], true)) {
        throw new Exception('tpl: operator not used by the tables');
      }
      break;
    }
    if ($prec === 0) {
      while ($this->isOp('?') || $this->isOp('?:')) {
        if ($this->isOp('?:')) {
          $this->tp++;
          $left = ['elvis', $left, $this->expression(0)];
          continue;
        }
        $this->tp++;
        $then = $this->expression(0);
        $else = ['lit', ''];
        if ($this->isOp(':')) {
          $this->tp++;
          $else = $this->expression(0);
        }
        $left = ['cond', $left, $then, $else];
      }
    }
    return $left;
  }
  private function unary()
  {
    if ($this->isOp('not')) {
      $this->tp++;
      return ['not', $this->expression(50)];
    }
    if ($this->isOp('-')) {
      $this->tp++;
      return ['neg', $this->expression(500)];
    }
    if ($this->isOp('+')) {
      $this->tp++;
      return ['pos', $this->expression(500)];
    }
    return $this->postfix($this->primary());
  }
  private function primary()
  {
    $t = $this->peek();
    $this->tp++;
    if ($t[0] === 'num' || $t[0] === 'str') {
      return ['lit', $t[1]];
    }
    if ($t[0] === 'op' && $t[1] === '(') {
      $v = $this->expression(0);
      $this->expect(')');
      return $v;
    }
    if ($t[0] === 'name') {
      $low = strtolower($t[1]);
      if ($low === 'true') {
        return ['lit', true];
      }
      if ($low === 'false') {
        return ['lit', false];
      }
      if ($low === 'null' || $low === 'none') {
        return ['lit', null];
      }
      if ($this->isOp('(')) {
        $this->tp++;
        $args = [];
        if (!$this->isOp(')')) {
          while (true) {
            $args[] = $this->expression(0);
            if ($this->isOp(',')) {
              $this->tp++;
              continue;
            }
            break;
          }
        }
        $this->expect(')');
        if (!isset($this->funcs[$t[1]])) {
          throw new Exception('tpl: function not used by the tables');
        }
        return ['call', $t[1], $args];
      }
      if (!array_key_exists($t[1], $this->vars)) {
        throw new Exception('tpl: name not used by the tables');
      }
      return ['var', $t[1]];
    }
    throw new Exception('tpl: not used by the tables');
  }
  /** .attribute and [item] of arrays as Twig_Template::getAttribute (missing → null) */
  private function postfix($node)
  {
    while (true) {
      if ($this->isOp('.')) {
        $this->tp++;
        $a = $this->peek();
        $this->tp++;
        if ($a[0] !== 'name' && $a[0] !== 'num') {
          throw new Exception('tpl: bad attribute');
        }
        if ($this->isOp('(')) {
          throw new Exception('tpl: method calls are not used by the tables');
        }
        $node = ['item', $node, ['lit', $a[1]]];
        continue;
      }
      if ($this->isOp('[')) {
        $this->tp++;
        $k = $this->expression(0);
        $this->expect(']');
        $node = ['item', $node, $k];
        continue;
      }
      if ($this->isOp('|')) {
        throw new Exception('tpl: filters are not used by the tables');
      }
      return $node;
    }
  }
  private function ev($n)
  {
    switch ($n[0]) {
      case 'lit':
        return $n[1];
      case 'var':
        return $this->vars[$n[1]];
      case 'item':
        $v = $this->ev($n[1]);
        $k = $this->ev($n[2]);
        $k = is_bool($k) || is_float($k) ? (int) $k : $k;
        return is_array($v) && (is_int($k) || is_string($k)) && array_key_exists($k, $v) ? $v[$k] : null;
      case 'call':
        $args = [];
        foreach ($n[2] as $a) {
          $args[] = $this->ev($a);
        }
        return call_user_func_array($this->funcs[$n[1]], $args);
      case 'not':
        return !$this->ev($n[1]);
      case 'neg':
        return -$this->num($this->ev($n[1]));
      case 'pos':
        return +$this->num($this->ev($n[1]));
      case 'cond':
        return $this->ev($n[1]) ? $this->ev($n[2]) : $this->ev($n[3]);
      case 'elvis':
        $v = $this->ev($n[1]);
        return $v ? $v : $this->ev($n[2]);
      case 'bin':
        $op = $n[1];
        if ($op === 'or') {
          return $this->ev($n[2]) || $this->ev($n[3]);
        }
        if ($op === 'and') {
          return $this->ev($n[2]) && $this->ev($n[3]);
        }
        $a = $this->ev($n[2]);
        $b = $this->ev($n[3]);
        if (in_array($op, ['+', '-', '*', '/', '//', '%', '**'], true)) {
          // arithmetic as PHP 8 on every PHP (and as the canvas): a non-numeric string or an array is an error, so is a
          // division by zero (PHP 7 only warned and went on with INF / 0)
          $a = $this->num($a);
          $b = $this->num($b);
          if (($op === '/' || $op === '//' || $op === '%') && (float) $b == 0.0) {
            throw new Exception('tpl: division by zero');
          }
        }
        switch ($op) {
          case '==':
            return $a == $b;
          case '!=':
            return $a != $b;
          case '<':
            return $a < $b;
          case '>':
            return $a > $b;
          case '<=':
            return $a <= $b;
          case '>=':
            return $a >= $b;
          case '+':
            return $a + $b;
          case '-':
            return $a - $b;
          case '*':
            return $a * $b;
          case '/':
            return $a / $b;
          case '//':
            return (int) floor($a / $b);
          case '%':
            return $a % $b;
          case '**':
            return pow($a, $b);
        }
    }
    throw new Exception('tpl: node');
  }
  /**
   * An operand of arithmetic as PHP 8 takes it: numbers and numeric strings as they are, a leading-numeric string
   * ("5px") by its number, true / false / null as 1 / 0 / 0; a non-numeric string or an array is an error.
   */
  private function num($v)
  {
    if (is_int($v) || is_float($v)) {
      return $v;
    }
    if (is_bool($v) || $v === null) {
      return (int) $v;
    }
    if (is_string($v)) {
      if (is_numeric($v) || is_numeric(trim($v))) {
        return $v + 0;
      }
      if (preg_match('/^\s*[+-]?(\d+(\.\d*)?|\.\d+)([eE][+-]?\d+)?/', $v, $m)) {
        return $m[0] + 0;
      }
    }
    throw new Exception('tpl: not a number');
  }
  /** A value in a ~ concatenation, as PHP's string conversion */
  private function str($v)
  {
    if (is_array($v)) {
      return 'Array';
    }
    return (string) $v;
  }

  /**
   * Does the lexer of Twig 1.23 cut the text before every tag on this PHP (an unmatched "-" group still counts as
   * set: PHP 7.4+)? The builder canvas renders the css the same way.
   */
  public static function trimsBeforeEveryTag()
  {
    preg_match_all(self::TAGS_START, 'a {{ b }}', $m, PREG_OFFSET_CAPTURE);
    return isset($m[2][0][0]);
  }
}
