/**
 * Pricing Tables builder — the template language of the tables in the browser: the same as classes/tpl.php (tplPts),
 * so the canvas renders the table css at once and as the site does. Values follow PHP 8: numeric strings count as
 * numbers, "0" and "" are false, a non-numeric string in arithmetic is an error (that expression is left out), loose
 * == as PHP 8, floats printed with 14 significant digits, strings escaped as htmlspecialchars(ENT_QUOTES).
 *
 * window.PtsTpl.render(template, vars, funcs, { trim }) → { out, blocked }
 *   trim: the lexer cuts the text before every tag (Twig 1.23 on PHP 7.4+; tplPts::trimsBeforeEveryTag()).
 * window.PtsTpl.adjBs(hex, steps): tablesViewPts::adjustBrightness.
 */
(function (root) {
  'use strict';

  function Err(m) {
    this.message = m;
  }

  // ---------------------------------------------------------------- PHP values
  function numericStr(s) {
    return /^\s*[+-]?(\d+(\.\d*)?|\.\d+)([eE][+-]?\d+)?\s*$/.test(s);
  }
  function leadingNum(s) {
    var m = /^\s*[+-]?(\d+(\.\d*)?|\.\d+)([eE][+-]?\d+)?/.exec(s);
    return m ? parseFloat(m[0]) : null;
  }
  /** PHP 8 number from an operand of arithmetic */
  function num(v) {
    if (typeof v === 'number') return v;
    if (typeof v === 'boolean') return v ? 1 : 0;
    if (v === null || v === undefined) return 0;
    if (typeof v === 'string') {
      if (numericStr(v)) return parseFloat(v);
      var l = leadingNum(v);
      if (l !== null) return l; // "5px": PHP warns and uses 5
      throw new Err('non-numeric');
    }
    throw new Err('unsupported operand');
  }
  function truthy(v) {
    if (v === null || v === undefined || v === false) return false;
    if (typeof v === 'number') return v !== 0;
    if (typeof v === 'string') return v !== '' && v !== '0';
    if (Array.isArray(v)) return v.length > 0;
    if (typeof v === 'object') return Object.keys(v).length > 0;
    return !!v;
  }
  /** PHP string conversion: floats as PHP prints them with precision 14 (%.14G: 0.33333333333333, 3.0E-6, 1.0E+15) */
  function str(v) {
    if (v === null || v === undefined || v === false) return '';
    if (v === true) return '1';
    if (typeof v === 'number') {
      if (isNaN(v)) return 'NAN';
      if (!isFinite(v)) return v > 0 ? 'INF' : '-INF';
      if (v === 0) return Object.is(v, -0) ? '-0' : '0';
      if (Number.isInteger(v) && Math.abs(v) < 1e15) return String(v);
      var e = v.toExponential(13).split('e'),
        exp = parseInt(e[1], 10),
        mant = String(parseFloat(e[0]));
      if (exp < -4 || exp >= 14) {
        if (mant.indexOf('.') < 0) mant += '.0';
        return mant + 'E' + (exp < 0 ? '-' : '+') + Math.abs(exp);
      }
      return String(parseFloat(v.toPrecision(14)));
    }
    if (Array.isArray(v) || typeof v === 'object') return 'Array';
    return String(v);
  }
  function isNumLike(v) {
    return typeof v === 'number' || (typeof v === 'string' && numericStr(v));
  }
  /** PHP 8 loose comparison: <0, 0, >0 */
  function cmp(a, b) {
    if (a === undefined) a = null;
    if (b === undefined) b = null;
    if (typeof a === 'boolean' || typeof b === 'boolean' || a === null || b === null) {
      if (a === null && typeof b === 'string') return a === b ? 0 : '' === b ? 0 : '' < b ? -1 : 1;
      if (b === null && typeof a === 'string') return a === '' ? 0 : a < '' ? -1 : 1;
      var x = truthy(a) ? 1 : 0,
        y = truthy(b) ? 1 : 0;
      return x - y;
    }
    if (isNumLike(a) && isNumLike(b)) {
      var d = parseFloat(a) - parseFloat(b);
      return d < 0 ? -1 : d > 0 ? 1 : 0;
    }
    if (typeof a === 'number' && typeof b === 'string') {
      var sa = str(a);
      return sa === b ? 0 : sa < b ? -1 : 1;
    }
    if (typeof b === 'number' && typeof a === 'string') {
      var sb = str(b);
      return a === sb ? 0 : a < sb ? -1 : 1;
    }
    var s1 = str(a),
      s2 = str(b);
    return s1 === s2 ? 0 : s1 < s2 ? -1 : 1;
  }
  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#039;' }[c];
    });
  }
  /** PHP stripcslashes for string literals */
  function unslash(s) {
    return s.replace(/\\(x[0-9a-fA-F]{1,2}|[0-7]{1,3}|.)/g, function (m, c) {
      var map = { n: '\n', t: '\t', r: '\r', a: '\x07', v: '\v', b: '\b', f: '\f' };
      if (map[c]) return map[c];
      if (c[0] === 'x') return String.fromCharCode(parseInt(c.substr(1), 16));
      if (/^[0-7]/.test(c)) return String.fromCharCode(parseInt(c, 8) & 255);
      return c;
    });
  }

  // ---------------------------------------------------------------- adjBs
  function adjBs(hex, steps) {
    hex = str(hex);
    var isRgb = hex.indexOf('rgb') !== -1,
      rgbArr = null;
    if (isRgb) {
      // utilsPts::rgbToArray: rgb, a, ( and ) out, split at commas, trimmed
      rgbArr = hex
        .replace(/rgb|a|\(|\)/g, '')
        .trim()
        .split(',')
        .map(function (x) {
          return x.trim();
        });
      hex = rgbArr
        .slice(0, 3)
        .map(function (n) {
          return ('0' + (Math.trunc(num(n)) >>> 0).toString(16)).slice(-2);
        })
        .join('');
    }
    steps = Math.max(-255, Math.min(255, Math.trunc(num(steps))));
    hex = hex.replace(/#/g, '');
    if (hex.length === 3) hex = hex[0] + hex[0] + hex[1] + hex[1] + hex[2] + hex[2];
    var out = '#';
    for (var i = 0; i < hex.length; i += 2) {
      var part = hex.substr(i, 2).replace(/[^0-9a-fA-F]/g, '');
      var c = part ? parseInt(part, 16) : 0;
      c = Math.max(0, Math.min(255, c + steps));
      out += ('0' + c.toString(16)).slice(-2);
    }
    if (isRgb) {
      var h = out.replace('#', '');
      var parts = [parseInt(h.substr(0, 2), 16), parseInt(h.substr(2, 2), 16), parseInt(h.substr(4, 2), 16)];
      if (rgbArr.length === 4) parts.push(rgbArr[3]);
      out = (rgbArr.length === 4 ? 'rgba' : 'rgb') + '(' + parts.join(',') + ')';
    }
    return out;
  }

  // ---------------------------------------------------------------- lexer (as tplPts::lex)
  var BINARY = { or: [10, 'l'], and: [15, 'l'], '==': [20, 'l'], '!=': [20, 'l'], '<': [20, 'l'], '>': [20, 'l'], '>=': [20, 'l'], '<=': [20, 'l'], '+': [30, 'l'], '-': [30, 'l'], '*': [60, 'l'], '/': [60, 'l'], '//': [60, 'l'], '%': [60, 'l'], '**': [200, 'r'] };
  function render(template, vars, funcs, opts) {
    var st = { blocked: false, vars: vars || {}, funcs: funcs || {}, trim: !!(opts && opts.trim) };
    var nodes = lex(String(template), st);
    var i = { v: 0 };
    var tree = parseNodes(nodes, i, [], st);
    return { out: renderNodes(tree, st), blocked: st.blocked };
  }
  function lex(code, st) {
    code = code.replace(/\r\n|\r/g, '\n');
    var re = /(\{\{|\{%|\{#)(-)?/g,
      starts = [],
      m;
    while ((m = re.exec(code))) starts.push({ at: m.index, len: m[0].length, open: m[1], dash: m[2] !== undefined });
    var nodes = [],
      cursor = 0,
      p = -1,
      end = code.length;
    while (cursor < end) {
      if (p + 1 >= starts.length) {
        nodes.push(['text', code.substr(cursor)]);
        break;
      }
      var pos = starts[++p];
      var stop = false;
      while (pos.at < cursor) {
        if (p === starts.length - 1) {
          stop = true;
          break;
        }
        pos = starts[++p];
      }
      if (stop) {
        // only tag starts inside what was read already: the rest is text (Twig's next lexData call)
        nodes.push(['text', code.substr(cursor)]);
        break;
      }
      var text = code.substring(cursor, pos.at);
      if (st.trim || pos.dash) text = text.replace(/[ \t\n\r\0\x0B]+$/, '');
      if (text !== '') nodes.push(['text', text]);
      cursor = pos.at + pos.len;
      var r;
      if (pos.open === '{#') {
        var cm = /(?:-#\}\s*|#\})\n?/g;
        cm.lastIndex = cursor;
        var c = cm.exec(code);
        if (!c) {
          st.blocked = true;
          break;
        }
        cursor = c.index + c[0].length;
      } else if (pos.open === '{%') {
        r = until(code, cursor, /\s*(?:-%\}\s*|\s*%\})\n?/y, st);
        if (!r) break;
        nodes.push(['block', r.inner.trim()]);
        cursor = r.cursor;
      } else {
        r = until(code, cursor, /\s*-\}\}\s*|\s*\}\}/y, st);
        if (!r) break;
        nodes.push(['var', r.inner.trim()]);
        cursor = r.cursor;
      }
    }
    return nodes;
  }
  function until(code, from, endRe, st) {
    var i = from,
      end = code.length;
    while (i < end) {
      var ch = code[i];
      if (ch === '"' || ch === "'") {
        var j = i + 1;
        while (j < end && code[j] !== ch) j += code[j] === '\\' ? 2 : 1;
        i = j + 1;
        continue;
      }
      endRe.lastIndex = i;
      var m = endRe.exec(code);
      if (m) return { inner: code.substring(from, i), cursor: i + m[0].length };
      i++;
    }
    st.blocked = true;
    return null;
  }

  // ---------------------------------------------------------------- tags
  function tagOf(s) {
    var m = /^(\w+)\s*([\s\S]*)$/.exec(s);
    return m ? [m[1], m[2]] : null;
  }
  function parseNodes(nodes, i, stopAt, st) {
    var out = [];
    while (i.v < nodes.length) {
      var node = nodes[i.v];
      if (node[0] !== 'block') {
        out.push(node);
        i.v++;
        continue;
      }
      var t = tagOf(node[1]);
      if (!t) {
        st.blocked = true;
        i.v++;
        continue;
      }
      if (stopAt.indexOf(t[0]) >= 0) return out;
      if (t[0] === 'if') {
        i.v++;
        var branches = [[t[1], parseNodes(nodes, i, ['elseif', 'else', 'endif'], st)]],
          els = [];
        while (i.v < nodes.length) {
          var e = tagOf(nodes[i.v][1]) || ['endif', ''];
          i.v++;
          if (e[0] === 'elseif') branches.push([e[1], parseNodes(nodes, i, ['elseif', 'else', 'endif'], st)]);
          else if (e[0] === 'else') els = parseNodes(nodes, i, ['endif'], st);
          else break;
        }
        out.push(['if', branches, els]);
        continue;
      }
      st.blocked = true;
      i.v++;
    }
    return out;
  }
  function renderNodes(nodes, st) {
    var s = '';
    nodes.forEach(function (node) {
      if (node[0] === 'text') s += node[1];
      else if (node[0] === 'var') s += output(node[1], st);
      else if (node[0] === 'if') {
        var done = false;
        for (var k = 0; k < node[1].length; k++) {
          var ok;
          try {
            ok = truthy(evaluate(node[1][k][0], st));
          } catch (e) {
            st.blocked = true;
            ok = false;
          }
          if (ok) {
            s += renderNodes(node[1][k][1], st);
            done = true;
            break;
          }
        }
        if (!done) s += renderNodes(node[2], st);
      }
    });
    return s;
  }
  function output(expr, st) {
    var n, v;
    try {
      var ps = parser(expr, st);
      n = ps.expression(0);
      ps.done();
      while (n[0] === 'cond') n = truthy(ev(n[1], st)) ? n[2] : n[3];
      v = ev(n, st);
    } catch (e) {
      st.blocked = true;
      return '';
    }
    if (typeof v === 'string') return n[0] === 'lit' ? v : esc(v);
    if (Array.isArray(v) || (v && typeof v === 'object')) {
      st.blocked = true;
      return 'Array';
    }
    return str(v);
  }
  function evaluate(expr, st) {
    var ps = parser(expr, st);
    var n = ps.expression(0);
    ps.done();
    return ev(n, st);
  }

  // ---------------------------------------------------------------- expressions (as tplPts)
  function tokens(expr) {
    var out = [],
      re = /\s*(?:(\d+(?:\.\d+)?)|("(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*')|(not in|is not|\/\/|\*\*|==|!=|<=|>=|\?:|\.\.|[-+*\/%~<>()\[\].,?:|{}])|([A-Za-z_]\w*))/y,
      i = 0;
    while (i < expr.length) {
      re.lastIndex = i;
      var m = re.exec(expr);
      if (!m) {
        if (!expr.substr(i).trim()) break;
        throw new Err('bad expression');
      }
      i = re.lastIndex;
      if (m[1] !== undefined) out.push(['num', m[1].indexOf('.') >= 0 ? parseFloat(m[1]) : parseInt(m[1], 10)]);
      else if (m[2] !== undefined) out.push(['str', unslash(m[2].slice(1, -1))]);
      else if (m[3] !== undefined) out.push(['op', m[3]]);
      else if (m[4] !== undefined) out.push(['or and not in is b matches starts ends'.split(' ').indexOf(m[4]) >= 0 ? 'op' : 'name', m[4]]);
    }
    return out;
  }
  function parser(expr, st) {
    var tk = tokens(expr),
      tp = 0;
    function peek() {
      return tk[tp] || [null, null];
    }
    function isOp(v) {
      var t = peek();
      return t[0] === 'op' && t[1] === v;
    }
    function expect(v) {
      if (!isOp(v)) throw new Err('expected ' + v);
      tp++;
    }
    function expression(prec) {
      var left = unary();
      for (;;) {
        var t = peek();
        if (t[0] === 'op' && BINARY[t[1]] && BINARY[t[1]][0] >= prec) {
          tp++;
          var p = BINARY[t[1]];
          left = ['bin', t[1], left, expression(p[1] === 'l' ? p[0] + 1 : p[0])];
          continue;
        }
        if (t[0] === 'op' && ['in', 'not in', 'is', 'is not', 'matches', 'starts', 'ends', 'b', '..', '|'].indexOf(t[1]) >= 0) throw new Err('operator not used by the tables');
        break;
      }
      if (prec === 0) {
        while (isOp('?') || isOp('?:')) {
          if (isOp('?:')) {
            tp++;
            left = ['elvis', left, expression(0)];
            continue;
          }
          tp++;
          var then = expression(0),
            els = ['lit', ''];
          if (isOp(':')) {
            tp++;
            els = expression(0);
          }
          left = ['cond', left, then, els];
        }
      }
      return left;
    }
    function unary() {
      if (isOp('not')) {
        tp++;
        return ['not', expression(50)];
      }
      if (isOp('-')) {
        tp++;
        return ['neg', expression(500)];
      }
      if (isOp('+')) {
        tp++;
        return ['pos', expression(500)];
      }
      return postfix(primary());
    }
    function primary() {
      var t = peek();
      tp++;
      if (t[0] === 'num' || t[0] === 'str') return ['lit', t[1]];
      if (t[0] === 'op' && t[1] === '(') {
        var v = expression(0);
        expect(')');
        return v;
      }
      if (t[0] === 'name') {
        var low = t[1].toLowerCase();
        if (low === 'true') return ['lit', true];
        if (low === 'false') return ['lit', false];
        if (low === 'null' || low === 'none') return ['lit', null];
        if (isOp('(')) {
          tp++;
          var args = [];
          if (!isOp(')')) {
            for (;;) {
              args.push(expression(0));
              if (isOp(',')) {
                tp++;
                continue;
              }
              break;
            }
          }
          expect(')');
          if (typeof st.funcs[t[1]] !== 'function') throw new Err('function not used by the tables');
          return ['call', t[1], args];
        }
        if (!Object.prototype.hasOwnProperty.call(st.vars, t[1])) throw new Err('name not used by the tables');
        return ['var', t[1]];
      }
      throw new Err('not used by the tables');
    }
    function postfix(node) {
      for (;;) {
        if (isOp('.')) {
          tp++;
          var a = peek();
          tp++;
          if (a[0] !== 'name' && a[0] !== 'num') throw new Err('bad attribute');
          if (isOp('(')) throw new Err('method calls are not used by the tables');
          node = ['item', node, ['lit', a[1]]];
          continue;
        }
        if (isOp('[')) {
          tp++;
          var k = expression(0);
          expect(']');
          node = ['item', node, k];
          continue;
        }
        if (isOp('|')) throw new Err('filters are not used by the tables');
        return node;
      }
    }
    return {
      expression: expression,
      done: function () {
        if (tp < tk.length) throw new Err('unexpected');
      },
    };
  }
  function ev(n, st) {
    var a, b;
    switch (n[0]) {
      case 'lit':
        return n[1];
      case 'var':
        return st.vars[n[1]];
      case 'item':
        var o = ev(n[1], st),
          k = ev(n[2], st);
        if (typeof k === 'boolean') k = k ? 1 : 0;
        if (typeof k === 'number') k = Math.trunc(k);
        if (o === null || o === undefined || typeof o !== 'object') return null;
        return Object.prototype.hasOwnProperty.call(o, String(k)) ? o[String(k)] : null;
      case 'call':
        return st.funcs[n[1]].apply(null, n[2].map(function (x) {
          return ev(x, st);
        }));
      case 'not':
        return !truthy(ev(n[1], st));
      case 'neg':
        return -num(ev(n[1], st));
      case 'pos':
        return num(ev(n[1], st));
      case 'cond':
        return truthy(ev(n[1], st)) ? ev(n[2], st) : ev(n[3], st);
      case 'elvis':
        a = ev(n[1], st);
        return truthy(a) ? a : ev(n[2], st);
      case 'bin':
        if (n[1] === 'or') return truthy(ev(n[2], st)) || truthy(ev(n[3], st));
        if (n[1] === 'and') return truthy(ev(n[2], st)) && truthy(ev(n[3], st));
        a = ev(n[2], st);
        b = ev(n[3], st);
        switch (n[1]) {
          case '==':
            return cmp(a, b) === 0;
          case '!=':
            return cmp(a, b) !== 0;
          case '<':
            return cmp(a, b) < 0;
          case '>':
            return cmp(a, b) > 0;
          case '<=':
            return cmp(a, b) <= 0;
          case '>=':
            return cmp(a, b) >= 0;
          case '+':
            return num(a) + num(b);
          case '-':
            return num(a) - num(b);
          case '*':
            return num(a) * num(b);
          case '/':
            if (num(b) === 0) throw new Err('division by zero');
            return num(a) / num(b);
          case '//':
            if (num(b) === 0) throw new Err('division by zero');
            return Math.floor(num(a) / num(b));
          case '%':
            var y = Math.trunc(num(b));
            if (y === 0) throw new Err('modulo by zero');
            return Math.trunc(num(a)) % y;
          case '**':
            return Math.pow(num(a), num(b));
        }
    }
    throw new Err('node');
  }

  root.PtsTpl = { render: render, adjBs: adjBs };
})(window);
