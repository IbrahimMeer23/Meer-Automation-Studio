// Self-contained Chrome-75-compatible Offline Turbo C / ANSI C & Basic C++ Engine
// Supports: Full C89/C99, <stdio.h>, <conio.h> (clrscr, gotoxy, textcolor, textbackground, getch, getche, cprintf),
// <stdlib.h> (malloc, calloc, realloc, free, atoi, rand, srand, exit, system), <string.h> (strrev, strupr, strlwr, strtok, strstr, etc.),
// <math.h>, <ctype.h>, <time.h>, <stdbool.h>, Virtual FILE* (fopen/fclose/fprintf/fscanf/fgets),
// typedef, enum, struct, union, pointers & pointer arithmetic, 1D/2D/3D arrays, static locals, goto, void main(), and cout/cin.

export const C_OFFLINE_ENGINE_JS = `
(function(global) {
  function prepareSource(sourceCode) {
    var defines = {
      'NULL': '0',
      'EOF': '-1',
      'TRUE': '1',
      'FALSE': '0',
      'true': '1',
      'false': '0',
      'M_PI': '3.141592653589793',
      'M_E': '2.718281828459045',
      'INT_MAX': '2147483647',
      'INT_MIN': '-2147483648',
      'RAND_MAX': '32767',
      'SEEK_SET': '0',
      'SEEK_CUR': '1',
      'SEEK_END': '2',
      'CLOCKS_PER_SEC': '1000',
      'BLACK': '0', 'BLUE': '1', 'GREEN': '2', 'CYAN': '3',
      'RED': '4', 'MAGENTA': '5', 'BROWN': '6', 'LIGHTGRAY': '7',
      'DARKGRAY': '8', 'LIGHTBLUE': '9', 'LIGHTGREEN': '10', 'LIGHTCYAN': '11',
      'LIGHTRED': '12', 'LIGHTMAGENTA': '13', 'YELLOW': '14', 'WHITE': '15'
    };
    var funcMacros = {};
    var cleanLines = [];
    var raw = String(sourceCode || '').replace(/\\r\\n/g, '\\n').replace(/\\r/g, '\\n');
    raw = raw.replace(/\\/\\*[\\s\\S]*?\\*\\//g, function(m) {
      return m.replace(/[^\\n]/g, ' ');
    });
    var lines = raw.split('\\n');
    var condStack = [];
    function isActive() {
      for (var i = 0; i < condStack.length; i++) {
        if (!condStack[i]) return false;
      }
      return true;
    }

    for (var li = 0; li < lines.length; li++) {
      var line = lines[li];
      var inStr = false, inChr = false, esc = false, cut = -1;
      for (var ci = 0; ci < line.length; ci++) {
        var ch = line.charAt(ci);
        if (esc) { esc = false; continue; }
        if (ch === '\\\\') { esc = true; continue; }
        if (!inChr && ch === '"') inStr = !inStr;
        else if (!inStr && ch === "'") inChr = !inChr;
        else if (!inStr && !inChr && ch === '/' && line.charAt(ci + 1) === '/') {
          cut = ci; break;
        }
      }
      if (cut !== -1) line = line.slice(0, cut);
      var trimmed = line.trim();

      if (trimmed.indexOf('#ifdef ') === 0) {
        var nm1 = trimmed.slice(7).trim();
        condStack.push(isActive() && Object.prototype.hasOwnProperty.call(defines, nm1));
        cleanLines.push(''); continue;
      }
      if (trimmed.indexOf('#ifndef ') === 0) {
        var nm2 = trimmed.slice(8).trim();
        condStack.push(isActive() && !Object.prototype.hasOwnProperty.call(defines, nm2));
        cleanLines.push(''); continue;
      }
      if (trimmed === '#else') {
        if (condStack.length > 0) {
          var prev = condStack.pop();
          condStack.push(isActive() && !prev);
        }
        cleanLines.push(''); continue;
      }
      if (trimmed === '#endif') {
        if (condStack.length > 0) condStack.pop();
        cleanLines.push(''); continue;
      }
      if (!isActive()) {
        cleanLines.push(''); continue;
      }
      if (trimmed.indexOf('#define ') === 0) {
        var rest = trimmed.slice(8).trim();
        var mFn = rest.match(/^([a-zA-Z_][a-zA-Z0-9_]*)\\(([^)]*)\\)\\s*(.*)$/);
        if (mFn) {
          var fParams = mFn[2].split(',').map(function(s) { return s.trim(); }).filter(Boolean);
          funcMacros[mFn[1]] = { params: fParams, body: mFn[3] || '0' };
        } else {
          var sp = rest.search(/\\s/);
          if (sp !== -1) defines[rest.slice(0, sp)] = rest.slice(sp + 1).trim();
          else if (rest) defines[rest] = '1';
        }
        cleanLines.push(''); continue;
      }
      if (trimmed.indexOf('#undef ') === 0) {
        var unm = trimmed.slice(7).trim();
        delete defines[unm];
        delete funcMacros[unm];
        cleanLines.push(''); continue;
      }
      if (trimmed.charAt(0) === '#') {
        cleanLines.push(''); continue;
      }
      // Remove optional "using namespace std;"
      if (/^using\\s+namespace\\s+std\\s*;/.test(trimmed)) {
        cleanLines.push(''); continue;
      }
      cleanLines.push(line);
    }

    var preprocessed = cleanLines.join('\\n');
    // Expand simple object-like & function-like macros outside strings
    function tokenizeCode(codeStr) {
      var toks = [];
      var p = 0, curLine = 1, len = codeStr.length;
      var twoOps = ['++','--','==','!=','<=','>=','&&','||','+=','-=','*=','/=','%=','<<','>>','->'];
      while (p < len) {
        var c = codeStr.charAt(p);
        if (c === '\\n') { curLine++; p++; continue; }
        if (/\\s/.test(c)) { p++; continue; }
        if (c === '"') {
          var s = '', startLine = curLine; p++;
          while (p < len && codeStr.charAt(p) !== '"') {
            var sc = codeStr.charAt(p++);
            if (sc === '\\\\' && p < len) {
              var nx = codeStr.charAt(p++);
              if (nx === 'n') s += '\\n';
              else if (nx === 't') s += '\\t';
              else if (nx === 'r') s += '\\r';
              else if (nx === 'b') s += '\\b';
              else if (nx === '0') s += '\\0';
              else s += nx;
            } else {
              if (sc === '\\n') curLine++;
              s += sc;
            }
          }
          p++;
          toks.push({ type: 'STR', val: s, line: startLine });
          continue;
        }
        if (c === "'") {
          var cLine = curLine; p++;
          var cv = 0;
          if (p < len && codeStr.charAt(p) === '\\\\') {
            p++;
            var enx = codeStr.charAt(p++);
            if (enx === 'n') cv = 10;
            else if (enx === 't') cv = 9;
            else if (enx === 'r') cv = 13;
            else if (enx === '0') cv = 0;
            else cv = enx.charCodeAt(0);
          } else if (p < len) {
            cv = codeStr.charCodeAt(p++);
          }
          if (p < len && codeStr.charAt(p) === "'") p++;
          toks.push({ type: 'CHAR', val: cv, line: cLine });
          continue;
        }
        if (/[0-9]/.test(c) || (c === '.' && /[0-9]/.test(codeStr.charAt(p + 1)))) {
          var numStr = '', nLine = curLine;
          if (c === '0' && (codeStr.charAt(p + 1) === 'x' || codeStr.charAt(p + 1) === 'X')) {
            numStr = codeStr.slice(p, p + 2); p += 2;
            while (p < len && /[0-9a-fA-F]/.test(codeStr.charAt(p))) numStr += codeStr.charAt(p++);
            while (p < len && /[uUlL]/.test(codeStr.charAt(p))) p++;
            toks.push({ type: 'NUM', val: parseInt(numStr, 16), isFloat: false, line: nLine });
          } else {
            var isF = false;
            while (p < len && /[0-9.]/.test(codeStr.charAt(p))) {
              if (codeStr.charAt(p) === '.') isF = true;
              numStr += codeStr.charAt(p++);
            }
            if ((codeStr.charAt(p) === 'e' || codeStr.charAt(p) === 'E')) {
              isF = true;
              numStr += codeStr.charAt(p++);
              if (codeStr.charAt(p) === '+' || codeStr.charAt(p) === '-') numStr += codeStr.charAt(p++);
              while (p < len && /[0-9]/.test(codeStr.charAt(p))) numStr += codeStr.charAt(p++);
            }
            while (p < len && /[fFlLuU]/.test(codeStr.charAt(p))) p++;
            toks.push({ type: 'NUM', val: isF ? parseFloat(numStr) : parseInt(numStr, 10), isFloat: isF, line: nLine });
          }
          continue;
        }
        if (/[a-zA-Z_]/.test(c)) {
          var id = '', iLine = curLine;
          while (p < len && /[a-zA-Z0-9_]/.test(codeStr.charAt(p))) id += codeStr.charAt(p++);
          if (Object.prototype.hasOwnProperty.call(defines, id)) {
            var subToks = tokenizeCode(defines[id]);
            for (var si = 0; si < subToks.length; si++) {
              subToks[si].line = iLine;
              toks.push(subToks[si]);
            }
            continue;
          }
          toks.push({ type: 'ID', val: id, line: iLine });
          continue;
        }
        var two = codeStr.slice(p, p + 2);
        if (twoOps.indexOf(two) !== -1) {
          toks.push({ type: 'SYM', val: two, line: curLine });
          p += 2;
          continue;
        }
        toks.push({ type: 'SYM', val: c, line: curLine });
        p++;
      }
      return toks;
    }

    // Simple function-macro text expansion pass before full tokenize
    var macroNames = Object.keys(funcMacros);
    if (macroNames.length > 0) {
      for (var mi = 0; mi < macroNames.length; mi++) {
        var mn = macroNames[mi];
        var mdef = funcMacros[mn];
        var re = new RegExp('\\\\b' + mn + '\\\\s*\\\\(([^()]*)\\\\)', 'g');
        preprocessed = preprocessed.replace(re, function(_, argStr) {
          var parts = argStr.split(',');
          var out = mdef.body;
          for (var pi = 0; pi < mdef.params.length; pi++) {
            var pName = mdef.params[pi];
            var pVal = (parts[pi] || '0').trim();
            out = out.replace(new RegExp('\\\\b' + pName + '\\\\b', 'g'), '(' + pVal + ')');
          }
          return '(' + out + ')';
        });
      }
    }

    return { tokens: tokenizeCode(preprocessed), lineCount: lines.length };
  }

  function parseProgramTokens(tokens) {
    var ti = 0;
    var typedefs = {};
    var enumConsts = {};

    function peek(offset) { return tokens[ti + (offset || 0)] || { type: 'EOF', val: '', line: tokens.length ? tokens[tokens.length - 1].line : 1 }; }
    function next() { return tokens[ti++] || { type: 'EOF', val: '', line: 1 }; }
    function match(val) { if (peek().val === val) { next(); return true; } return false; }
    function expect(val) {
      var t = peek();
      if (t.val !== val) throw new Error('Line ' + t.line + ': Expected "' + val + '" before "' + t.val + '"');
      return next();
    }

    var BASE_TYPES = [
      'int','float','double','char','void','long','short','unsigned','signed',
      'const','static','register','auto','volatile','extern','struct','union',
      'bool','size_t','FILE','int8_t','uint8_t','int16_t','uint16_t','int32_t','uint32_t','int64_t','uint64_t'
    ];
    function isTypeStart(off) {
      var v = peek(off || 0).val;
      if (BASE_TYPES.indexOf(v) !== -1) return true;
      if (Object.prototype.hasOwnProperty.call(typedefs, v)) return true;
      if (v === 'enum') return true;
      return false;
    }

    function parseType() {
      var parts = [];
      var isStatic = false;
      var resolvedAlias = null;
      while (true) {
        var v = peek().val;
        if (v === 'static') { isStatic = true; next(); continue; }
        if (v === 'const' || v === 'signed' || v === 'register' || v === 'auto' || v === 'volatile' || v === 'extern') { next(); continue; }
        if ((v === 'struct' || v === 'union') && peek(1).type === 'ID') {
          next();
          parts.push('struct ' + next().val);
          continue;
        }
        if (v === 'enum') {
          next();
          if (peek().type === 'ID') next();
          parts.push('int');
          continue;
        }
        if (BASE_TYPES.indexOf(v) !== -1) {
          parts.push(next().val);
          continue;
        }
        if (Object.prototype.hasOwnProperty.call(typedefs, v)) {
          resolvedAlias = typedefs[next().val];
          break;
        }
        break;
      }
      var ptr = resolvedAlias ? resolvedAlias.ptr : 0;
      while (match('*')) ptr++;
      var base = resolvedAlias ? resolvedAlias.base : (parts.join(' ') || 'int');
      return { base: base, ptr: ptr, isStatic: isStatic };
    }

    function parseEnumBody(structs) {
      expect('enum');
      if (peek().type === 'ID') next();
      if (match('{')) {
        var nextVal = 0;
        while (peek().val !== '}' && peek().type !== 'EOF') {
          var ename = next().val;
          if (match('=')) {
            var neg = match('-');
            var num = Number(next().val) || 0;
            nextVal = neg ? -num : num;
          }
          enumConsts[ename] = nextVal++;
          if (!match(',')) break;
        }
        expect('}');
      }
      match(';');
    }

    function parseStructFields() {
      expect('{');
      var fields = [];
      while (peek().val !== '}' && peek().type !== 'EOF') {
        var ft = parseType();
        do {
          var extraP = 0;
          while (match('*')) extraP++;
          var fn = next().val;
          var fArr = null;
          if (match('[')) {
            if (peek().val !== ']') fArr = parseExpr();
            expect(']');
          }
          fields.push({ name: fn, vtype: { base: ft.base, ptr: ft.ptr + extraP }, arrExpr: fArr });
        } while (match(','));
        expect(';');
      }
      expect('}');
      return fields;
    }

    function parseVarDeclWithType(t, consumeSemi) {
      var items = [];
      do {
        var extraPtr = 0;
        while (match('*')) extraPtr++;
        if (peek().type !== 'ID') break;
        var vName = next().val;
        var dims = [];
        while (match('[')) {
          if (peek().val === ']') { next(); dims.push(null); }
          else { dims.push(parseExpr()); expect(']'); }
        }
        var init = null;
        if (match('=')) {
          if (peek().val === '{') init = parseInitList();
          else init = parseAssignExpr();
        }
        items.push({ name: vName, ptr: t.ptr + extraPtr, dims: dims, init: init });
      } while (match(','));
      if (consumeSemi) expect(';');
      return { kind: 'vardecl', vtype: t, items: items };
    }

    function parseInitList() {
      expect('{');
      var vals = [];
      while (peek().val !== '}' && peek().type !== 'EOF') {
        if (peek().val === '{') vals.push(parseInitList());
        else vals.push(parseAssignExpr());
        if (!match(',')) break;
      }
      expect('}');
      return { kind: 'initlist', vals: vals };
    }

    function parseBlock() {
      expect('{');
      var stmts = [];
      while (peek().val !== '}' && peek().type !== 'EOF') {
        stmts.push(parseStmt());
      }
      expect('}');
      return { kind: 'block', stmts: stmts };
    }

    function parseStmt() {
      var tk = peek();
      if (tk.val === ';') { next(); return { kind: 'empty' }; }
      if (tk.val === '{') return parseBlock();
      if (tk.type === 'ID' && peek(1).val === ':') {
        var lblName = next().val; next();
        return { kind: 'label', name: lblName, stmt: parseStmt(), line: tk.line };
      }
      if (tk.val === 'goto') {
        next();
        var target = next().val;
        expect(';');
        return { kind: 'goto', target: target, line: tk.line };
      }
      if (tk.val === 'typedef') {
        next();
        if ((peek().val === 'struct' || peek().val === 'union')) {
          var kw = next().val;
          var sTag = peek().type === 'ID' ? next().val : ('_anon_' + ti);
          if (peek().val === '{') {
            var fields = parseStructFields();
            var alias = next().val;
            expect(';');
            typedefs[alias] = { base: 'struct ' + sTag, ptr: 0, fields: fields, tag: sTag };
            return { kind: 'typedefStruct', tag: sTag, fields: fields };
          }
          var al2 = next().val;
          expect(';');
          typedefs[al2] = { base: 'struct ' + sTag, ptr: 0 };
          return { kind: 'empty' };
        }
        var tt = parseType();
        var talias = next().val;
        expect(';');
        typedefs[talias] = tt;
        return { kind: 'empty' };
      }
      if ((tk.val === 'struct' || tk.val === 'union') && peek(1).type === 'ID' && peek(2).val === '{') {
        next();
        var sn = next().val;
        var sf = parseStructFields();
        match(';');
        return { kind: 'typedefStruct', tag: sn, fields: sf };
      }
      if (tk.val === 'enum' && (peek(1).val === '{' || (peek(1).type === 'ID' && peek(2).val === '{'))) {
        parseEnumBody();
        return { kind: 'empty' };
      }
      if (tk.val === 'if') {
        next(); expect('(');
        var cond = parseExpr();
        expect(')');
        var thenB = parseStmt();
        var elseB = match('else') ? parseStmt() : null;
        return { kind: 'if', cond: cond, thenB: thenB, elseB: elseB, line: tk.line };
      }
      if (tk.val === 'while') {
        next(); expect('(');
        var wcond = parseExpr();
        expect(')');
        return { kind: 'while', cond: wcond, body: parseStmt(), line: tk.line };
      }
      if (tk.val === 'do') {
        next();
        var dbody = parseStmt();
        expect('while'); expect('(');
        var dcond = parseExpr();
        expect(')'); expect(';');
        return { kind: 'dowhile', cond: dcond, body: dbody, line: tk.line };
      }
      if (tk.val === 'for') {
        next(); expect('(');
        var init = null;
        if (peek().val !== ';') {
          if (isTypeStart(0)) {
            var ft = parseType();
            init = parseVarDeclWithType(ft, false);
          } else {
            init = parseExpr();
          }
        }
        expect(';');
        var fcond = peek().val !== ';' ? parseExpr() : null;
        expect(';');
        var fstep = peek().val !== ')' ? parseExpr() : null;
        expect(')');
        return { kind: 'for', init: init, cond: fcond, step: fstep, body: parseStmt(), line: tk.line };
      }
      if (tk.val === 'switch') {
        next(); expect('(');
        var sexpr = parseExpr();
        expect(')'); expect('{');
        var cases = [];
        while (peek().val !== '}' && peek().type !== 'EOF') {
          if (match('case')) {
            var cval = parseExpr();
            expect(':');
            var cstmts = [];
            while (peek().val !== 'case' && peek().val !== 'default' && peek().val !== '}' && peek().type !== 'EOF') {
              cstmts.push(parseStmt());
            }
            cases.push({ isDefault: false, expr: cval, stmts: cstmts });
          } else if (match('default')) {
            expect(':');
            var dstmts = [];
            while (peek().val !== 'case' && peek().val !== 'default' && peek().val !== '}' && peek().type !== 'EOF') {
              dstmts.push(parseStmt());
            }
            cases.push({ isDefault: true, expr: null, stmts: dstmts });
          } else {
            next();
          }
        }
        expect('}');
        return { kind: 'switch', expr: sexpr, cases: cases, line: tk.line };
      }
      if (tk.val === 'break') { next(); expect(';'); return { kind: 'break' }; }
      if (tk.val === 'continue') { next(); expect(';'); return { kind: 'continue' }; }
      if (tk.val === 'return') {
        next();
        var rval = peek().val !== ';' ? parseExpr() : null;
        expect(';');
        return { kind: 'return', expr: rval, line: tk.line };
      }
      // Basic C++ cout << ...; and cin >> ...;
      if (tk.type === 'ID' && tk.val === 'cout' && peek(1).val === '<<') {
        next();
        var parts = [];
        while (match('<<')) {
          parts.push(parseShiftOperand());
        }
        expect(';');
        return { kind: 'cout', parts: parts, line: tk.line };
      }
      if (tk.type === 'ID' && tk.val === 'cin' && peek(1).val === '>>') {
        next();
        var targets = [];
        while (match('>>')) {
          targets.push(parseUnary());
        }
        expect(';');
        return { kind: 'cin', targets: targets, line: tk.line };
      }
      if (isTypeStart(0)) {
        var vt = parseType();
        return parseVarDeclWithType(vt, true);
      }
      var ex = parseExpr();
      expect(';');
      return { kind: 'expr', expr: ex, line: tk.line };
    }

    function parseShiftOperand() {
      var e = parseAdd();
      return e;
    }

    function parseExpr() {
      var e = parseAssignExpr();
      while (match(',')) e = { kind: 'comma', left: e, right: parseAssignExpr() };
      return e;
    }
    function parseAssignExpr() {
      var left = parseTernary();
      var op = peek().val;
      if (op === '=' || op === '+=' || op === '-=' || op === '*=' || op === '/=' || op === '%=') {
        next();
        return { kind: 'assign', op: op, left: left, right: parseAssignExpr() };
      }
      return left;
    }
    function parseTernary() {
      var cond = parseLogOr();
      if (match('?')) {
        var t = parseExpr();
        expect(':');
        var f = parseTernary();
        return { kind: 'ternary', cond: cond, t: t, f: f };
      }
      return cond;
    }
    function parseLogOr() { var e = parseLogAnd(); while (match('||')) e = { kind: 'bin', op: '||', left: e, right: parseLogAnd() }; return e; }
    function parseLogAnd() { var e = parseBitOr(); while (match('&&')) e = { kind: 'bin', op: '&&', left: e, right: parseBitOr() }; return e; }
    function parseBitOr() { var e = parseBitXor(); while (match('|')) e = { kind: 'bin', op: '|', left: e, right: parseBitXor() }; return e; }
    function parseBitXor() { var e = parseBitAnd(); while (match('^')) e = { kind: 'bin', op: '^', left: e, right: parseBitAnd() }; return e; }
    function parseBitAnd() { var e = parseEq(); while (match('&')) e = { kind: 'bin', op: '&', left: e, right: parseEq() }; return e; }
    function parseEq() {
      var e = parseRel();
      while (peek().val === '==' || peek().val === '!=') e = { kind: 'bin', op: next().val, left: e, right: parseRel() };
      return e;
    }
    function parseRel() {
      var e = parseShift();
      while (peek().val === '<' || peek().val === '>' || peek().val === '<=' || peek().val === '>=') e = { kind: 'bin', op: next().val, left: e, right: parseShift() };
      return e;
    }
    function parseShift() {
      var e = parseAdd();
      while (peek().val === '<<' || peek().val === '>>') e = { kind: 'bin', op: next().val, left: e, right: parseAdd() };
      return e;
    }
    function parseAdd() {
      var e = parseMul();
      while (peek().val === '+' || peek().val === '-') e = { kind: 'bin', op: next().val, left: e, right: parseMul() };
      return e;
    }
    function parseMul() {
      var e = parseUnary();
      while (peek().val === '*' || peek().val === '/' || peek().val === '%') e = { kind: 'bin', op: next().val, left: e, right: parseUnary() };
      return e;
    }
    function parseUnary() {
      var tk = peek();
      if (tk.val === '(' && isTypeStart(1)) {
        next();
        var ct = parseType();
        expect(')');
        return { kind: 'cast', vtype: ct, expr: parseUnary() };
      }
      if (tk.val === 'sizeof') {
        next(); expect('(');
        if (isTypeStart(0)) {
          var st = parseType();
          expect(')');
          var sz = st.ptr > 0 ? 4 : (st.base === 'char' ? 1 : ((st.base === 'double' || st.base.indexOf('long') !== -1) ? 8 : 4));
          return { kind: 'num', val: sz, isFloat: false };
        }
        var se = parseExpr();
        expect(')');
        return { kind: 'sizeof', expr: se };
      }
      if (tk.val === '++' || tk.val === '--' || tk.val === '+' || tk.val === '-' || tk.val === '!' || tk.val === '~' || tk.val === '*' || tk.val === '&') {
        next();
        return { kind: 'unary', op: tk.val, expr: parseUnary(), line: tk.line };
      }
      return parsePostfix();
    }
    function parsePostfix() {
      var e = parsePrimary();
      while (true) {
        if (match('(')) {
          var args = [];
          if (peek().val !== ')') {
            do { args.push(parseAssignExpr()); } while (match(','));
          }
          expect(')');
          e = { kind: 'call', fn: e, args: args };
        } else if (match('[')) {
          var idx = parseExpr();
          expect(']');
          e = { kind: 'index', target: e, index: idx };
        } else if (match('.')) {
          e = { kind: 'member', target: e, field: next().val };
        } else if (match('->')) {
          e = { kind: 'member', target: { kind: 'unary', op: '*', expr: e }, field: next().val };
        } else if (peek().val === '++' || peek().val === '--') {
          e = { kind: 'post', op: next().val, expr: e };
        } else {
          break;
        }
      }
      return e;
    }
    function parsePrimary() {
      var tk = next();
      if (tk.type === 'NUM') return { kind: 'num', val: tk.val, isFloat: tk.isFloat };
      if (tk.type === 'CHAR') return { kind: 'num', val: tk.val, isFloat: false, isChar: true };
      if (tk.type === 'STR') {
        var strVal = tk.val;
        while (peek().type === 'STR') strVal += next().val;
        return { kind: 'str', val: strVal };
      }
      if (tk.type === 'ID') return { kind: 'id', name: tk.val, line: tk.line };
      if (tk.val === '(') {
        var e = parseExpr();
        expect(')');
        return e;
      }
      throw new Error('Line ' + tk.line + ': Syntax error near "' + tk.val + '"');
    }

    var decls = [];
    var structs = {};
    while (peek().type !== 'EOF') {
      if (peek().val === ';') { next(); continue; }
      if (peek().val === 'enum' && (peek(1).val === '{' || (peek(1).type === 'ID' && peek(2).val === '{'))) { parseEnumBody(structs); continue; }
      if (peek().val === 'typedef') {
        next();
        if (peek().val === 'enum') {
          parseEnumBody(structs);
          continue;
        }
        if (peek().val === 'struct' || peek().val === 'union') {
          next();
          var sTag = peek().type === 'ID' ? next().val : ('_anon_' + ti);
          if (peek().val === '{') {
            structs[sTag] = parseStructFields();
          }
          var al = next().val;
          expect(';');
          typedefs[al] = { base: 'struct ' + sTag, ptr: 0 };
          continue;
        }
        var tdT = parseType();
        var tdAlias = next().val;
        expect(';');
        typedefs[tdAlias] = tdT;
        continue;
      }
      if ((peek().val === 'struct' || peek().val === 'union') && peek(1).type === 'ID' && peek(2).val === '{') {
        next();
        var sName = next().val;
        structs[sName] = parseStructFields();
        match(';');
        continue;
      }
      var t = parseType();
      var name = next().val;
      if (peek().val === '(') {
        expect('(');
        var params = [];
        if (peek().val !== ')') {
          if (peek().val === 'void' && peek(1).val === ')') { next(); }
          else {
            do {
              var pt = parseType();
              var pExtra = 0; while (match('*')) pExtra++;
              pt.ptr += pExtra;
              var pn = (peek().type === 'ID') ? next().val : ('_arg' + params.length);
              var pIsArr = false;
              while (match('[')) {
                if (peek().val !== ']') parseExpr();
                expect(']');
                pIsArr = true;
              }
              params.push({ name: pn, vtype: pt, isArr: pIsArr });
            } while (match(','));
          }
        }
        expect(')');
        if (match(';')) continue;
        var body = parseBlock();
        decls.push({ kind: 'func', name: name, retType: t, params: params, body: body });
      } else {
        ti -= 1;
        decls.push(parseVarDeclWithType(t, true));
      }
    }
    return { decls: decls, structs: structs, enumConsts: enumConsts };
  }

  function compileOfflineC(sourceCode) {
    var prep = prepareSource(sourceCode);
    var prog = parseProgramTokens(prep.tokens);
    var hasMain = false;
    for (var i = 0; i < prog.decls.length; i++) {
      if (prog.decls[i].kind === 'func' && prog.decls[i].name === 'main') { hasMain = true; break; }
    }
    if (!hasMain) {
      throw new Error('Linker Error: Undefined reference to main()');
    }
    return { ok: true, lines: prep.lineCount, errors: 0, warnings: 0 };
  }

  function runOfflineC(sourceCode, stdinText) {
    var stdout = '';
    var usedDosGrid = false;
    var dosCols = 80, dosRows = 25;
    var curX = 0, curY = 0;
    var curFg = 7, curBg = 0;
    var dosGrid = [];
    function resetDosGrid() {
      dosGrid = [];
      for (var r = 0; r < dosRows; r++) {
        var row = [];
        for (var c = 0; c < dosCols; c++) row.push({ ch: ' ', fg: 7, bg: 0 });
        dosGrid.push(row);
      }
      curX = 0; curY = 0;
    }
    resetDosGrid();

    var styledSegments = [];
    function appendOutput(text) {
      stdout += text;
      styledSegments.push({ text: text, fg: curFg, bg: curBg });
      for (var i = 0; i < text.length; i++) {
        var ch = text.charAt(i);
        if (ch === '\\n') {
          curX = 0;
          if (curY < dosRows - 1) curY++;
        } else if (ch === '\\r') {
          curX = 0;
        } else if (ch === '\\t') {
          curX = Math.min(dosCols - 1, curX + 4);
        } else {
          if (curX >= dosCols) { curX = 0; if (curY < dosRows - 1) curY++; }
          dosGrid[curY][curX] = { ch: ch, fg: curFg, bg: curBg };
          curX++;
        }
      }
    }

    var stepCount = 0;
    var MAX_STEPS = 400000;
    var stdinTokens = [];
    if (typeof stdinText === 'string' && stdinText.trim().length > 0) {
      stdinTokens = stdinText.trim().split(/\\s+/);
    }
    var stdinIdx = 0;
    var charBuf = typeof stdinText === 'string' ? stdinText : '';
    var charIdx = 0;

    function nextToken(promptLabel) {
      if (stdinIdx < stdinTokens.length) return stdinTokens[stdinIdx++];
      if (typeof global.prompt === 'function') {
        var ans = global.prompt('Turbo C Input (scanf / cin)' + (promptLabel ? ' [' + promptLabel + ']' : '') + ':', '');
        if (ans !== null && ans.trim().length > 0) {
          var parts = ans.trim().split(/\\s+/);
          for (var pi = 1; pi < parts.length; pi++) stdinTokens.push(parts[pi]);
          return parts[0];
        }
      }
      return '0';
    }
    function nextLineInput() {
      if (charIdx < charBuf.length) {
        var nl = charBuf.indexOf('\\n', charIdx);
        if (nl === -1) { var s1 = charBuf.slice(charIdx); charIdx = charBuf.length; return s1; }
        var s2 = charBuf.slice(charIdx, nl);
        charIdx = nl + 1;
        return s2;
      }
      if (typeof global.prompt === 'function') {
        var ans = global.prompt('Turbo C Input (gets / fgets):', '');
        return ans === null ? '' : ans;
      }
      return '';
    }

    var prep = prepareSource(sourceCode);
    var program = parseProgramTokens(prep.tokens);
    var funcs = {};
    var staticFuncVars = {};
    var globalScope = { parent: null, vars: {} };

    function getVfs() {
      try { return JSON.parse(global.localStorage ? (global.localStorage.getItem('meerz_c_vfs') || '{}') : '{}'); } catch(e) { return {}; }
    }
    function saveVfs(vfs) {
      try { if (global.localStorage) global.localStorage.setItem('meerz_c_vfs', JSON.stringify(vfs)); } catch(e){}
    }

    function makeCell(val, vtype) { return { val: val, vtype: vtype || 'int' }; }
    function makeArrPtr(arr, idx, baseType) {
      return {
        __ptrArr: arr,
        __ptrIdx: idx,
        get val() { return (arr[idx] && Object.prototype.hasOwnProperty.call(arr[idx], 'val')) ? arr[idx].val : 0; },
        set val(v) { if (arr[idx]) arr[idx].val = v; },
        vtype: baseType || 'int'
      };
    }

    function lookupCell(scope, name) {
      var s = scope;
      while (s) {
        if (Object.prototype.hasOwnProperty.call(s.vars, name)) return s.vars[name];
        s = s.parent;
      }
      return null;
    }

    function castVal(val, baseType) {
      if (val && typeof val === 'object') return val;
      if (baseType === 'bool') return val ? 1 : 0;
      if (baseType === 'char') return typeof val === 'number' ? ((val << 24) >> 24) : 0;
      if (baseType === 'int' || baseType === 'long' || baseType === 'long long' || baseType === 'short' || baseType === 'size_t' || (baseType && baseType.indexOf('int') === 0)) {
        return typeof val === 'number' ? (val < 0 ? Math.ceil(val) : Math.floor(val)) : 0;
      }
      if (baseType === 'float' || baseType === 'double') return Number(val) || 0;
      return val;
    }

    function readCharArrAsString(cell) {
      if (!cell) return '';
      if (typeof cell === 'string') return cell;
      if (typeof cell.val === 'string') return cell.val;
      if (cell.__ptrArr) {
        var outP = '';
        for (var pi = cell.__ptrIdx; pi < cell.__ptrArr.length; pi++) {
          var cd = cell.__ptrArr[pi].val;
          if (!cd) break;
          outP += String.fromCharCode(cd);
        }
        return outP;
      }
      if (Array.isArray(cell)) {
        var outR = '';
        for (var ri = 0; ri < cell.length; ri++) {
          var rcode = cell[ri].val;
          if (!rcode) break;
          outR += String.fromCharCode(rcode);
        }
        return outR;
      }
      if (Array.isArray(cell.val)) {
        var out = '';
        for (var i = 0; i < cell.val.length; i++) {
          var code = cell.val[i].val;
          if (!code) break;
          out += String.fromCharCode(code);
        }
        return out;
      }
      return String(cell.val || '');
    }

    function writeStringToCharArr(cell, str) {
      if (!cell) return;
      if (cell.__ptrArr) {
        for (var pi = 0; pi < str.length && (cell.__ptrIdx + pi) < cell.__ptrArr.length; pi++) {
          cell.__ptrArr[cell.__ptrIdx + pi].val = str.charCodeAt(pi);
        }
        if ((cell.__ptrIdx + str.length) < cell.__ptrArr.length) cell.__ptrArr[cell.__ptrIdx + str.length].val = 0;
        return;
      }
      if (!Array.isArray(cell.val)) { cell.val = str; return; }
      for (var i = 0; i < cell.val.length; i++) {
        cell.val[i].val = i < str.length ? str.charCodeAt(i) : 0;
      }
    }

    function allocCharBuffer(str) {
      var arr = [];
      for (var i = 0; i < str.length; i++) arr.push(makeCell(str.charCodeAt(i), 'char'));
      arr.push(makeCell(0, 'char'));
      return makeCell(arr, 'char[]');
    }

    function allocArray(dims, baseType, initNode, scope) {
      var sz = dims[0] ? Math.max(1, Math.floor(Number(evalExpr(dims[0], scope)))) : 32;
      if (dims.length === 1 && baseType === 'char' && initNode && initNode.kind === 'str') {
        var str = initNode.val;
        if (!dims[0]) sz = str.length + 1;
        var carr = [];
        for (var ci = 0; ci < sz; ci++) carr.push(makeCell(ci < str.length ? str.charCodeAt(ci) : 0, 'char'));
        return makeCell(carr, 'char[]');
      }
      if (dims.length === 1 && initNode && initNode.kind === 'initlist') {
        if (!dims[0]) sz = initNode.vals.length;
        var arr = [];
        for (var i = 0; i < sz; i++) {
          var iv = i < initNode.vals.length ? castVal(evalExpr(initNode.vals[i], scope), baseType) : 0;
          arr.push(makeCell(iv, baseType));
        }
        return makeCell(arr, baseType + '[]');
      }
      var res = [];
      for (var k = 0; k < sz; k++) {
        if (dims.length > 1) {
          var subInit = (initNode && initNode.kind === 'initlist' && initNode.vals[k]) ? initNode.vals[k] : null;
          res.push(allocArray(dims.slice(1), baseType, subInit, scope));
        } else if (baseType.indexOf('struct ') === 0) {
          var subInit2 = (initNode && initNode.kind === 'initlist' && initNode.vals[k]) ? initNode.vals[k] : null;
          res.push(makeStructCell(baseType.slice(7), subInit2, scope));
        } else {
          res.push(makeCell(0, baseType));
        }
      }
      return makeCell(res, baseType + '[]');
    }

    function makeStructCell(sn, initNode, scope) {
      var fdefs = program.structs[sn] || [];
      var obj = {};
      for (var fi = 0; fi < fdefs.length; fi++) {
        var fd = fdefs[fi];
        var iv = (initNode && initNode.kind === 'initlist' && initNode.vals[fi]) ? initNode.vals[fi] : null;
        if (fd.arrExpr) {
          obj[fd.name] = allocArray([fd.arrExpr], fd.vtype.base, iv, scope);
        } else if (fd.vtype.base.indexOf('struct ') === 0) {
          obj[fd.name] = makeStructCell(fd.vtype.base.slice(7), iv, scope);
        } else {
          var v = iv ? castVal(evalExpr(iv, scope), fd.vtype.base) : 0;
          obj[fd.name] = makeCell(v, fd.vtype.base);
        }
      }
      return makeCell(obj, 'struct ' + sn);
    }

    function execVarDecl(node, scope) {
      var bt = node.vtype.base;
      for (var i = 0; i < node.items.length; i++) {
        var it = node.items[i];
        if (it.dims && it.dims.length > 0) {
          scope.vars[it.name] = allocArray(it.dims, bt, it.init, scope);
        } else if (bt.indexOf('struct ') === 0 && it.ptr === 0) {
          scope.vars[it.name] = makeStructCell(bt.slice(7), it.init, scope);
        } else {
          var val = 0;
          if (it.init) {
            val = evalExpr(it.init, scope);
            if (it.ptr > 0 && typeof val === 'string' && bt === 'char') {
              val = allocCharBuffer(val);
            } else if (!it.ptr) {
              val = castVal(val, bt);
            }
          }
          scope.vars[it.name] = makeCell(val, it.ptr ? (bt + '*') : bt);
        }
      }
    }

    function resolveLValue(expr, scope) {
      if (expr.kind === 'id') {
        var c = lookupCell(scope, expr.name);
        if (!c) throw new Error('Line ' + (expr.line || '?') + ': Undeclared variable "' + expr.name + '"');
        return c;
      }
      if (expr.kind === 'index') {
        var targetCell = resolveLValue(expr.target, scope);
        var idx = Math.floor(Number(evalExpr(expr.index, scope)));
        // If pointer to array/heap cell
        var baseArr = null;
        var baseOff = 0;
        if (Array.isArray(targetCell.val)) { baseArr = targetCell.val; }
        else if (targetCell.val && Array.isArray(targetCell.val.val)) { baseArr = targetCell.val.val; }
        else if (targetCell.val && targetCell.val.__ptrArr) { baseArr = targetCell.val.__ptrArr; baseOff = targetCell.val.__ptrIdx; }
        else if (targetCell.__ptrArr) { baseArr = targetCell.__ptrArr; baseOff = targetCell.__ptrIdx; }
        if (baseArr) {
          var realIdx = baseOff + idx;
          if (realIdx < 0 || realIdx >= baseArr.length) {
            if (realIdx >= 0 && realIdx < 8192) {
              while (baseArr.length <= realIdx) baseArr.push(makeCell(0, 'int'));
            } else {
              throw new Error('Array index out of bounds: ' + realIdx);
            }
          }
          return baseArr[realIdx];
        }
        throw new Error('Subscripted value is not an array or pointer');
      }
      if (expr.kind === 'unary' && expr.op === '*') {
        var ptrVal = evalExpr(expr.expr, scope);
        if (ptrVal && typeof ptrVal === 'object') {
          if (Array.isArray(ptrVal.val) && ptrVal.val.length > 0) return ptrVal.val[0];
          if (Object.prototype.hasOwnProperty.call(ptrVal, 'val')) return ptrVal;
        }
        throw new Error('Invalid pointer dereference');
      }
      if (expr.kind === 'member') {
        var sc = resolveLValue(expr.target, scope);
        if (sc && sc.val && typeof sc.val === 'object' && Object.prototype.hasOwnProperty.call(sc.val, expr.field)) {
          return sc.val[expr.field];
        }
        throw new Error('Unknown struct/union field "' + expr.field + '"');
      }
      throw new Error('Expression is not assignable');
    }

    function formatPrintf(fmt, args) {
      var out = '', ai = 0;
      for (var i = 0; i < fmt.length; i++) {
        var ch = fmt.charAt(i);
        if (ch !== '%') { out += ch; continue; }
        i++;
        if (i >= fmt.length) break;
        if (fmt.charAt(i) === '%') { out += '%'; continue; }
        var leftAlign = false, zeroPad = false;
        while (i < fmt.length && (fmt.charAt(i) === '-' || fmt.charAt(i) === '0' || fmt.charAt(i) === '+')) {
          if (fmt.charAt(i) === '-') leftAlign = true;
          if (fmt.charAt(i) === '0') zeroPad = true;
          i++;
        }
        var widthStr = '';
        while (i < fmt.length && /[0-9]/.test(fmt.charAt(i))) widthStr += fmt.charAt(i++);
        var prec = -1;
        if (fmt.charAt(i) === '.') {
          i++;
          var pStr = '';
          while (i < fmt.length && /[0-9]/.test(fmt.charAt(i))) pStr += fmt.charAt(i++);
          prec = pStr ? parseInt(pStr, 10) : 0;
        }
        while (i < fmt.length && (fmt.charAt(i) === 'l' || fmt.charAt(i) === 'h' || fmt.charAt(i) === 'z')) i++;
        var spec = fmt.charAt(i);
        var val = args[ai++];
        var piece = '';
        if (spec === 'd' || spec === 'i' || spec === 'u') {
          var n = Math.trunc ? Math.trunc(Number(val) || 0) : parseInt(val || 0, 10);
          piece = String(spec === 'u' && n < 0 ? (n >>> 0) : n);
        } else if (spec === 'f' || spec === 'F' || spec === 'g' || spec === 'e') {
          var fn = Number(val) || 0;
          piece = spec === 'g' ? String(fn) : (spec === 'e' ? fn.toExponential(prec >= 0 ? prec : 6) : fn.toFixed(prec >= 0 ? prec : 6));
        } else if (spec === 'c') {
          piece = typeof val === 'number' ? String.fromCharCode(val) : String(val || '').charAt(0);
        } else if (spec === 's') {
          if (val && typeof val === 'object' && (Array.isArray(val.val) || val.__ptrArr)) piece = readCharArrAsString(val);
          else piece = String(val === undefined ? '' : val);
        } else if (spec === 'x' || spec === 'X' || spec === 'p') {
          var hx = (Math.floor(Number(val) || 0) >>> 0).toString(16);
          piece = spec === 'p' ? ('0x' + hx) : (spec === 'X' ? hx.toUpperCase() : hx);
        } else if (spec === 'o') {
          piece = (Math.floor(Number(val) || 0) >>> 0).toString(8);
        } else {
          piece = String(val === undefined ? '' : val);
        }
        var w = widthStr ? parseInt(widthStr, 10) : 0;
        var padCh = (!leftAlign && zeroPad) ? '0' : ' ';
        while (piece.length < w) piece = leftAlign ? (piece + ' ') : (padCh + piece);
        out += piece;
      }
      return out;
    }

    function runScanfFmt(fmt, argExprs, startArgIdx, tokensSourceFn, scope) {
      var specs = [];
      for (var si = 0; si < fmt.length; si++) {
        if (fmt.charAt(si) === '%') {
          si++;
          while (si < fmt.length && (fmt.charAt(si) === 'l' || fmt.charAt(si) === 'h' || /[0-9]/.test(fmt.charAt(si)))) si++;
          if (fmt.charAt(si) === '[') {
            while (si < fmt.length && fmt.charAt(si) !== ']') si++;
            specs.push('line');
          } else if (si < fmt.length && fmt.charAt(si) !== '%') {
            specs.push(fmt.charAt(si));
          }
        }
      }
      var count = 0;
      for (var ai = 0; ai < specs.length && (ai + startArgIdx) < argExprs.length; ai++) {
        var targetExpr = argExprs[ai + startArgIdx];
        var sp = specs[ai];
        var tok = tokensSourceFn(sp);
        if (tok === null) break;
        var destCell = null;
        if (targetExpr.kind === 'unary' && targetExpr.op === '&') destCell = resolveLValue(targetExpr.expr, scope);
        else if (targetExpr.kind === 'id') destCell = lookupCell(scope, targetExpr.name);
        else destCell = evalExpr(targetExpr, scope);
        if (destCell) {
          if (sp === 's' || sp === 'line') writeStringToCharArr(destCell, tok);
          else if (sp === 'c') destCell.val = tok.charCodeAt(0) || 0;
          else if (sp === 'f' || sp === 'F' || sp === 'g') destCell.val = parseFloat(tok) || 0;
          else destCell.val = parseInt(tok, 10) || 0;
          count++;
        }
      }
      return count;
    }

    function callBuiltin(name, argExprs, scope) {
      var args = [];
      for (var i = 0; i < argExprs.length; i++) {
        var ae = argExprs[i];
        if ((name === 'scanf' || name === 'sscanf' || name === 'fscanf') && i > (name === 'scanf' ? 0 : 1)) {
          args.push(ae);
        } else if (ae.kind === 'id') {
          var cell = lookupCell(scope, ae.name);
          if (cell && Array.isArray(cell.val)) args.push(cell);
          else args.push(evalExpr(ae, scope));
        } else {
          args.push(evalExpr(ae, scope));
        }
      }

      if (name === 'printf' || name === 'cprintf') {
        var text = formatPrintf(String(args[0] || ''), args.slice(1));
        appendOutput(text);
        return text.length;
      }
      if (name === 'sprintf' || name === 'snprintf') {
        var off = name === 'snprintf' ? 2 : 1;
        var stxt = formatPrintf(String(args[off] || ''), args.slice(off + 1));
        writeStringToCharArr(args[0], stxt);
        return stxt.length;
      }
      if (name === 'puts' || name === 'cputs') {
        var ps = (args[0] && (args[0].val || args[0].__ptrArr)) ? readCharArrAsString(args[0]) : String(args[0] || '');
        appendOutput(ps + (name === 'puts' ? '\\n' : ''));
        return 1;
      }
      if (name === 'putchar' || name === 'putch') {
        appendOutput(String.fromCharCode(Number(args[0]) || 0));
        return args[0];
      }
      if (name === 'getchar') {
        if (charIdx < charBuf.length) return charBuf.charCodeAt(charIdx++);
        return 10;
      }
      if (name === 'getch' || name === 'getche') {
        var gc = 10;
        if (charIdx < charBuf.length) gc = charBuf.charCodeAt(charIdx++);
        if (name === 'getche') appendOutput(String.fromCharCode(gc));
        return gc;
      }
      if (name === 'kbhit') return charIdx < charBuf.length ? 1 : 0;
      if (name === 'clrscr') {
        stdout = ''; styledSegments = []; resetDosGrid();
        return 0;
      }
      if (name === 'gotoxy') {
        usedDosGrid = true;
        curX = Math.max(0, Math.min(dosCols - 1, (Math.floor(Number(args[0])) || 1) - 1));
        curY = Math.max(0, Math.min(dosRows - 1, (Math.floor(Number(args[1])) || 1) - 1));
        return 0;
      }
      if (name === 'textcolor') { curFg = (Number(args[0]) || 7) & 15; return 0; }
      if (name === 'textbackground') { curBg = (Number(args[0]) || 0) & 7; return 0; }
      if (name === 'delay' || name === 'sleep' || name === 'window' || name === 'fflush') { return 0; }
      if (name === 'system') {
        var cmd = String(args[0] || '').toLowerCase();
        if (cmd === 'cls' || cmd === 'clear') { stdout = ''; styledSegments = []; resetDosGrid(); }
        return 0;
      }
      if (name === 'scanf') {
        return runScanfFmt(String(args[0] || ''), argExprs, 1, function(sp) {
          return sp === 'line' ? nextLineInput() : nextToken('%' + sp);
        }, scope);
      }
      if (name === 'sscanf') {
        var srcS = readCharArrAsString(args[0]).trim().split(/\\s+/);
        var sIdx = 0;
        return runScanfFmt(String(args[1] || ''), argExprs, 2, function() {
          return sIdx < srcS.length ? srcS[sIdx++] : null;
        }, scope);
      }
      if (name === 'gets') {
        var ln = nextLineInput();
        writeStringToCharArr(args[0], ln);
        return args[0];
      }
      if (name === 'fgets') {
        var fHandle = args[2];
        if (fHandle && fHandle.__isFile) {
          if (fHandle.pos >= fHandle.content.length) return 0;
          var nIdx = fHandle.content.indexOf('\\n', fHandle.pos);
          var maxL = Math.max(1, (Number(args[1]) || 64) - 1);
          var slice = nIdx === -1 ? fHandle.content.slice(fHandle.pos) : fHandle.content.slice(fHandle.pos, nIdx + 1);
          slice = slice.slice(0, maxL);
          fHandle.pos += slice.length;
          writeStringToCharArr(args[0], slice);
          return args[0];
        }
        var ln2 = nextLineInput();
        writeStringToCharArr(args[0], ln2);
        return args[0];
      }
      if (name === 'fopen') {
        var fname = readCharArrAsString(args[0]);
        var mode = readCharArrAsString(args[1]) || 'r';
        var vfs = getVfs();
        if (mode.indexOf('r') !== -1 && !Object.prototype.hasOwnProperty.call(vfs, fname)) return 0;
        if (mode.indexOf('w') !== -1) vfs[fname] = '';
        else if (!Object.prototype.hasOwnProperty.call(vfs, fname)) vfs[fname] = '';
        saveVfs(vfs);
        return { __isFile: true, fname: fname, mode: mode, content: vfs[fname] || '', pos: 0 };
      }
      if (name === 'fclose') {
        var fh = args[0];
        if (fh && fh.__isFile) {
          var vfs2 = getVfs(); vfs2[fh.fname] = fh.content; saveVfs(vfs2);
        }
        return 0;
      }
      if (name === 'fprintf') {
        var fp = args[0];
        var ft = formatPrintf(String(args[1] || ''), args.slice(2));
        if (fp && fp.__isFile) { fp.content += ft; var vfs3 = getVfs(); vfs3[fp.fname] = fp.content; saveVfs(vfs3); }
        else appendOutput(ft);
        return ft.length;
      }
      if (name === 'fscanf') {
        var fp2 = args[0];
        if (!fp2 || !fp2.__isFile) return -1;
        var rem = fp2.content.slice(fp2.pos).trim();
        var toks = rem ? rem.split(/\\s+/) : [];
        var fti = 0;
        var cnt = runScanfFmt(String(args[1] || ''), argExprs, 2, function() { return fti < toks.length ? toks[fti++] : null; }, scope);
        if (cnt > 0) fp2.pos = fp2.content.length;
        return cnt || -1;
      }
      if (name === 'fputs') {
        var fps = readCharArrAsString(args[0]), ffp = args[1];
        if (ffp && ffp.__isFile) { ffp.content += fps; var vfs4 = getVfs(); vfs4[ffp.fname] = ffp.content; saveVfs(vfs4); }
        return 1;
      }
      if (name === 'fputc') {
        var chF = String.fromCharCode(Number(args[0]) || 0), ffp2 = args[1];
        if (ffp2 && ffp2.__isFile) { ffp2.content += chF; var vfs5 = getVfs(); vfs5[ffp2.fname] = ffp2.content; saveVfs(vfs5); }
        return args[0];
      }
      if (name === 'fgetc') {
        var ffp3 = args[0];
        if (!ffp3 || !ffp3.__isFile || ffp3.pos >= ffp3.content.length) return -1;
        return ffp3.content.charCodeAt(ffp3.pos++);
      }
      if (name === 'feof') {
        var ffp4 = args[0];
        return (!ffp4 || !ffp4.__isFile || ffp4.pos >= ffp4.content.length) ? 1 : 0;
      }
      if (name === 'rewind') { if (args[0] && args[0].__isFile) args[0].pos = 0; return 0; }
      if (name === 'remove') { var vfsR = getVfs(); delete vfsR[readCharArrAsString(args[0])]; saveVfs(vfsR); return 0; }

      // <stdlib.h> dynamic memory & conversions
      if (name === 'malloc' || name === 'calloc') {
        var count = name === 'calloc' ? Math.max(1, Math.floor(Number(args[0])) || 1) : Math.max(1, Math.ceil((Number(args[0]) || 4) / 4));
        var cells = [];
        for (var hi = 0; hi < Math.min(8192, count); hi++) cells.push(makeCell(0, 'int'));
        return makeCell(cells, 'heap[]');
      }
      if (name === 'realloc') {
        var oldC = args[0];
        var newCnt = Math.max(1, Math.ceil((Number(args[1]) || 4) / 4));
        if (oldC && Array.isArray(oldC.val)) {
          while (oldC.val.length < newCnt) oldC.val.push(makeCell(0, 'int'));
          return oldC;
        }
        var nc = []; for (var ri = 0; ri < newCnt; ri++) nc.push(makeCell(0, 'int'));
        return makeCell(nc, 'heap[]');
      }
      if (name === 'free') return 0;
      if (name === 'atoi' || name === 'atol') return parseInt(readCharArrAsString(args[0]), 10) || 0;
      if (name === 'atof') return parseFloat(readCharArrAsString(args[0])) || 0;
      if (name === 'strtol') return parseInt(readCharArrAsString(args[0]), Number(args[2]) || 10) || 0;
      if (name === 'strtod') return parseFloat(readCharArrAsString(args[0])) || 0;
      if (name === 'exit' || name === 'abort') throw { __cExit: true, code: Number(args[0]) || 0 };
      if (name === 'rand') return Math.floor(Math.random() * 32768);
      if (name === 'srand') return 0;
      if (name === 'time') return Math.floor(Date.now() / 1000);
      if (name === 'clock') return Date.now() % 1000000;
      if (name === 'difftime') return Number(args[0]) - Number(args[1]);

      // <math.h>
      if (name === 'sqrt') return Math.sqrt(Number(args[0]));
      if (name === 'cbrt') return Math.cbrt ? Math.cbrt(Number(args[0])) : Math.pow(Number(args[0]), 1/3);
      if (name === 'pow') return Math.pow(Number(args[0]), Number(args[1]));
      if (name === 'exp') return Math.exp(Number(args[0]));
      if (name === 'log') return Math.log(Number(args[0]));
      if (name === 'log10') return Math.log(Number(args[0])) / Math.LN10;
      if (name === 'log2') return Math.log(Number(args[0])) / Math.LN2;
      if (name === 'abs' || name === 'fabs' || name === 'labs' || name === 'llabs') return Math.abs(Number(args[0]));
      if (name === 'ceil') return Math.ceil(Number(args[0]));
      if (name === 'floor') return Math.floor(Number(args[0]));
      if (name === 'round') return Math.round(Number(args[0]));
      if (name === 'trunc') return Math.trunc ? Math.trunc(Number(args[0])) : parseInt(args[0], 10);
      if (name === 'fmod') return Number(args[0]) % Number(args[1]);
      if (name === 'sin') return Math.sin(Number(args[0]));
      if (name === 'cos') return Math.cos(Number(args[0]));
      if (name === 'tan') return Math.tan(Number(args[0]));
      if (name === 'asin') return Math.asin(Number(args[0]));
      if (name === 'acos') return Math.acos(Number(args[0]));
      if (name === 'atan') return Math.atan(Number(args[0]));
      if (name === 'atan2') return Math.atan2(Number(args[0]), Number(args[1]));
      if (name === 'hypot') return Math.sqrt(Number(args[0]) * Number(args[0]) + Number(args[1]) * Number(args[1]));

      // <ctype.h>
      if (name === 'isalpha') { var ca = String.fromCharCode(Number(args[0]) || 0); return /^[a-zA-Z]$/.test(ca) ? 1 : 0; }
      if (name === 'isdigit') { var cd = String.fromCharCode(Number(args[0]) || 0); return /^[0-9]$/.test(cd) ? 1 : 0; }
      if (name === 'isalnum') { var cl = String.fromCharCode(Number(args[0]) || 0); return /^[a-zA-Z0-9]$/.test(cl) ? 1 : 0; }
      if (name === 'isupper') { var cu = String.fromCharCode(Number(args[0]) || 0); return /^[A-Z]$/.test(cu) ? 1 : 0; }
      if (name === 'islower') { var cw = String.fromCharCode(Number(args[0]) || 0); return /^[a-z]$/.test(cw) ? 1 : 0; }
      if (name === 'isspace') { var cs = String.fromCharCode(Number(args[0]) || 0); return /^\\s$/.test(cs) ? 1 : 0; }
      if (name === 'ispunct') { var cp = Number(args[0]) || 0; return (cp >= 33 && cp <= 126 && !/^[a-zA-Z0-9]$/.test(String.fromCharCode(cp))) ? 1 : 0; }
      if (name === 'isprint') { var cpr = Number(args[0]) || 0; return (cpr >= 32 && cpr <= 126) ? 1 : 0; }
      if (name === 'toupper') { return String.fromCharCode(Number(args[0]) || 0).toUpperCase().charCodeAt(0); }
      if (name === 'tolower') { return String.fromCharCode(Number(args[0]) || 0).toLowerCase().charCodeAt(0); }

      // <string.h>
      if (name === 'strlen') return readCharArrAsString(args[0]).length;
      if (name === 'strcpy' || name === 'strncpy') {
        var s2 = readCharArrAsString(args[1]);
        if (name === 'strncpy') s2 = s2.slice(0, Math.max(0, Number(args[2]) || 0));
        writeStringToCharArr(args[0], s2);
        return args[0];
      }
      if (name === 'strcat' || name === 'strncat') {
        var s1 = readCharArrAsString(args[0]);
        var sAdd = readCharArrAsString(args[1]);
        if (name === 'strncat') sAdd = sAdd.slice(0, Math.max(0, Number(args[2]) || 0));
        writeStringToCharArr(args[0], s1 + sAdd);
        return args[0];
      }
      if (name === 'strcmp' || name === 'strncmp' || name === 'stricmp' || name === 'strcmpi' || name === 'strcasecmp') {
        var a1 = readCharArrAsString(args[0]);
        var a2 = readCharArrAsString(args[1]);
        if (name === 'strncmp') { var nn = Number(args[2]) || 0; a1 = a1.slice(0, nn); a2 = a2.slice(0, nn); }
        if (name === 'stricmp' || name === 'strcmpi' || name === 'strcasecmp') { a1 = a1.toLowerCase(); a2 = a2.toLowerCase(); }
        return a1 === a2 ? 0 : (a1 < a2 ? -1 : 1);
      }
      if (name === 'strrev') {
        var rs = readCharArrAsString(args[0]).split('').reverse().join('');
        writeStringToCharArr(args[0], rs);
        return args[0];
      }
      if (name === 'strupr') {
        writeStringToCharArr(args[0], readCharArrAsString(args[0]).toUpperCase());
        return args[0];
      }
      if (name === 'strlwr') {
        writeStringToCharArr(args[0], readCharArrAsString(args[0]).toLowerCase());
        return args[0];
      }
      if (name === 'strchr' || name === 'strrchr') {
        var scS = readCharArrAsString(args[0]);
        var chT = String.fromCharCode(Number(args[1]) || 0);
        var pos = name === 'strchr' ? scS.indexOf(chT) : scS.lastIndexOf(chT);
        if (pos === -1) return 0;
        if (args[0] && Array.isArray(args[0].val)) return makeArrPtr(args[0].val, pos, 'char');
        return allocCharBuffer(scS.slice(pos));
      }
      if (name === 'strstr') {
        var hay = readCharArrAsString(args[0]), ndl = readCharArrAsString(args[1]);
        var idxS = hay.indexOf(ndl);
        if (idxS === -1) return 0;
        if (args[0] && Array.isArray(args[0].val)) return makeArrPtr(args[0].val, idxS, 'char');
        return allocCharBuffer(hay.slice(idxS));
      }
      if (name === 'memset') {
        var dstM = args[0], mVal = Number(args[1]) || 0, mCnt = Math.min(8192, Math.max(0, Number(args[2]) || 0));
        if (dstM && Array.isArray(dstM.val)) {
          for (var mi = 0; mi < mCnt && mi < dstM.val.length; mi++) dstM.val[mi].val = mVal;
        }
        return dstM;
      }
      if (name === 'assert') { if (!args[0]) throw new Error('Assertion failed!'); return 0; }
      return undefined;
    }

    function addPtrOffset(baseVal, delta) {
      if (baseVal && typeof baseVal === 'object') {
        if (Array.isArray(baseVal.val)) return makeArrPtr(baseVal.val, delta, 'int');
        if (baseVal.__ptrArr) return makeArrPtr(baseVal.__ptrArr, baseVal.__ptrIdx + delta, baseVal.vtype);
      }
      return Number(baseVal) + delta;
    }

    function evalExpr(expr, scope) {
      if (++stepCount > MAX_STEPS) throw new Error('Execution limit reached (possible infinite loop)');
      if (!expr) return 0;
      if (expr.kind === 'num') return expr.val;
      if (expr.kind === 'str') return expr.val;
      if (expr.kind === 'id') {
        var c = lookupCell(scope, expr.name);
        if (!c) {
          if (Object.prototype.hasOwnProperty.call(program.enumConsts, expr.name)) return program.enumConsts[expr.name];
          throw new Error('Line ' + (expr.line || '?') + ': Undeclared variable "' + expr.name + '"');
        }
        if (Array.isArray(c.val)) return c;
        return c.val;
      }
      if (expr.kind === 'index') {
        var ic = resolveLValue(expr, scope);
        return Array.isArray(ic.val) ? ic : ic.val;
      }
      if (expr.kind === 'member') {
        var mc = resolveLValue(expr, scope);
        return Array.isArray(mc.val) ? mc : mc.val;
      }
      if (expr.kind === 'cast') return castVal(evalExpr(expr.expr, scope), expr.vtype.base);
      if (expr.kind === 'sizeof') {
        var sv = evalExpr(expr.expr, scope);
        if (sv && Array.isArray(sv.val)) {
          var elemSz = (sv.vtype && sv.vtype.indexOf('char') === 0) ? 1 : 4;
          return sv.val.length * elemSz;
        }
        return 4;
      }
      if (expr.kind === 'comma') { evalExpr(expr.left, scope); return evalExpr(expr.right, scope); }
      if (expr.kind === 'ternary') return evalExpr(expr.cond, scope) ? evalExpr(expr.t, scope) : evalExpr(expr.f, scope);
      if (expr.kind === 'unary') {
        if (expr.op === '&') return resolveLValue(expr.expr, scope);
        if (expr.op === '*') return resolveLValue(expr, scope).val;
        if (expr.op === '++' || expr.op === '--') {
          var uc = resolveLValue(expr.expr, scope);
          var d = expr.op === '++' ? 1 : -1;
          if (uc.val && (Array.isArray(uc.val.val) || uc.val.__ptrArr)) {
            uc.val = addPtrOffset(uc.val, d);
            return uc.val;
          }
          uc.val = Number(uc.val) + d;
          return uc.val;
        }
        var v = Number(evalExpr(expr.expr, scope));
        if (expr.op === '-') return -v;
        if (expr.op === '+') return +v;
        if (expr.op === '!') return v ? 0 : 1;
        if (expr.op === '~') return ~v;
      }
      if (expr.kind === 'post') {
        var pc = resolveLValue(expr.expr, scope);
        var d2 = expr.op === '++' ? 1 : -1;
        if (pc.val && (Array.isArray(pc.val.val) || pc.val.__ptrArr)) {
          var oldPtr = pc.val;
          pc.val = addPtrOffset(pc.val, d2);
          return oldPtr;
        }
        var old = Number(pc.val);
        pc.val = old + d2;
        return old;
      }
      if (expr.kind === 'assign') {
        var lcell = resolveLValue(expr.left, scope);
        var rval = evalExpr(expr.right, scope);
        if (expr.op === '=') {
          if (typeof rval === 'string' && lcell.vtype && lcell.vtype.indexOf('*') !== -1) {
            lcell.val = allocCharBuffer(rval);
          } else {
            lcell.val = castVal(rval, lcell.vtype);
          }
        } else if (expr.op === '+=') {
          if (lcell.val && (Array.isArray(lcell.val.val) || lcell.val.__ptrArr)) lcell.val = addPtrOffset(lcell.val, Number(rval));
          else lcell.val = castVal(Number(lcell.val) + Number(rval), lcell.vtype);
        } else if (expr.op === '-=') {
          if (lcell.val && (Array.isArray(lcell.val.val) || lcell.val.__ptrArr)) lcell.val = addPtrOffset(lcell.val, -Number(rval));
          else lcell.val = castVal(Number(lcell.val) - Number(rval), lcell.vtype);
        } else if (expr.op === '*=') lcell.val = castVal(Number(lcell.val) * Number(rval), lcell.vtype);
        else if (expr.op === '/=') {
          if (Number(rval) === 0) throw new Error('Division by zero');
          lcell.val = castVal(Number(lcell.val) / Number(rval), lcell.vtype);
        } else if (expr.op === '%=') lcell.val = Number(lcell.val) % Number(rval);
        return lcell.val;
      }
      if (expr.kind === 'bin') {
        if (expr.op === '&&') return evalExpr(expr.left, scope) ? (evalExpr(expr.right, scope) ? 1 : 0) : 0;
        if (expr.op === '||') return evalExpr(expr.left, scope) ? 1 : (evalExpr(expr.right, scope) ? 1 : 0);
        var L = evalExpr(expr.left, scope);
        var R = evalExpr(expr.right, scope);
        if (expr.op === '+' && ((L && typeof L === 'object' && (Array.isArray(L.val) || L.__ptrArr)) || (R && typeof R === 'object' && (Array.isArray(R.val) || R.__ptrArr)))) {
          return (L && typeof L === 'object') ? addPtrOffset(L, Number(R) || 0) : addPtrOffset(R, Number(L) || 0);
        }
        if (expr.op === '-' && L && typeof L === 'object' && (Array.isArray(L.val) || L.__ptrArr)) {
          if (R && typeof R === 'object' && (Array.isArray(R.val) || R.__ptrArr)) {
            var iL = L.__ptrArr ? L.__ptrIdx : 0;
            var iR = R.__ptrArr ? R.__ptrIdx : 0;
            return iL - iR;
          }
          return addPtrOffset(L, -(Number(R) || 0));
        }
        switch (expr.op) {
          case '+': return Number(L) + Number(R);
          case '-': return Number(L) - Number(R);
          case '*': return Number(L) * Number(R);
          case '/':
            if (Number(R) === 0) throw new Error('Division by zero');
            return (Math.floor(L) === L && Math.floor(R) === R) ? (L / R < 0 ? Math.ceil(L / R) : Math.floor(L / R)) : (Number(L) / Number(R));
          case '%': return Number(L) % Number(R);
          case '==': return L == R ? 1 : 0;
          case '!=': return L != R ? 1 : 0;
          case '<': return Number(L) < Number(R) ? 1 : 0;
          case '>': return Number(L) > Number(R) ? 1 : 0;
          case '<=': return Number(L) <= Number(R) ? 1 : 0;
          case '>=': return Number(L) >= Number(R) ? 1 : 0;
          case '&': return Number(L) & Number(R);
          case '|': return Number(L) | Number(R);
          case '^': return Number(L) ^ Number(R);
          case '<<': return Number(L) << Number(R);
          case '>>': return Number(L) >> Number(R);
        }
      }
      if (expr.kind === 'call') {
        var fnName = expr.fn.name;
        var built = callBuiltin(fnName, expr.args, scope);
        if (built !== undefined) return built;
        var fdecl = funcs[fnName];
        if (!fdecl) throw new Error('Undefined function "' + fnName + '"');
        var evalArgs = [];
        for (var ai = 0; ai < expr.args.length; ai++) evalArgs.push(evalExpr(expr.args[ai], scope));
        return callUserFunc(fdecl, evalArgs);
      }
      return 0;
    }

    function execStmt(stmt, scope, funcStaticMap) {
      if (++stepCount > MAX_STEPS) throw new Error('Execution limit reached');
      if (!stmt || stmt.kind === 'empty') return null;
      if (stmt.kind === 'typedefStruct') { program.structs[stmt.tag] = stmt.fields; return null; }
      if (stmt.kind === 'label') { return execStmt(stmt.stmt, scope, funcStaticMap); }
      if (stmt.kind === 'goto') { return { signal: 'goto', target: stmt.target }; }
      if (stmt.kind === 'cout') {
        for (var ci = 0; ci < stmt.parts.length; ci++) {
          var pe = stmt.parts[ci];
          if (pe.kind === 'id' && pe.name === 'endl') { appendOutput('\\n'); continue; }
          var cv = evalExpr(pe, scope);
          if (cv && typeof cv === 'object' && (Array.isArray(cv.val) || cv.__ptrArr)) appendOutput(readCharArrAsString(cv));
          else appendOutput(String(cv));
        }
        return null;
      }
      if (stmt.kind === 'cin') {
        for (var ti2 = 0; ti2 < stmt.targets.length; ti2++) {
          var tc = resolveLValue(stmt.targets[ti2], scope);
          var tk = nextToken('cin');
          if (Array.isArray(tc.val)) writeStringToCharArr(tc, tk);
          else if (tc.vtype === 'float' || tc.vtype === 'double') tc.val = parseFloat(tk) || 0;
          else if (tc.vtype === 'char') tc.val = tk.charCodeAt(0) || 0;
          else tc.val = parseInt(tk, 10) || 0;
        }
        return null;
      }
      if (stmt.kind === 'vardecl') {
        if (stmt.vtype && stmt.vtype.isStatic && funcStaticMap) {
          var skey = stmt.items[0] ? stmt.items[0].name : '_st';
          if (!Object.prototype.hasOwnProperty.call(funcStaticMap, skey)) {
            execVarDecl(stmt, scope);
            for (var si2 = 0; si2 < stmt.items.length; si2++) funcStaticMap[stmt.items[si2].name] = scope.vars[stmt.items[si2].name];
          } else {
            for (var si3 = 0; si3 < stmt.items.length; si3++) scope.vars[stmt.items[si3].name] = funcStaticMap[stmt.items[si3].name];
          }
        } else {
          execVarDecl(stmt, scope);
        }
        return null;
      }
      if (stmt.kind === 'expr') { evalExpr(stmt.expr, scope); return null; }
      if (stmt.kind === 'break') return { signal: 'break' };
      if (stmt.kind === 'continue') return { signal: 'continue' };
      if (stmt.kind === 'return') return { signal: 'return', val: stmt.expr ? evalExpr(stmt.expr, scope) : 0 };
      if (stmt.kind === 'block') {
        var inner = { parent: scope, vars: {} };
        var idx = 0;
        while (idx < stmt.stmts.length) {
          var sig = execStmt(stmt.stmts[idx], inner, funcStaticMap);
          if (sig && sig.signal === 'goto') {
            var foundLbl = -1;
            for (var li = 0; li < stmt.stmts.length; li++) {
              if (stmt.stmts[li].kind === 'label' && stmt.stmts[li].name === sig.target) { foundLbl = li; break; }
            }
            if (foundLbl !== -1) { idx = foundLbl; continue; }
            return sig;
          }
          if (sig) return sig;
          idx++;
        }
        return null;
      }
      if (stmt.kind === 'if') {
        if (evalExpr(stmt.cond, scope)) return execStmt(stmt.thenB, scope, funcStaticMap);
        if (stmt.elseB) return execStmt(stmt.elseB, scope, funcStaticMap);
        return null;
      }
      if (stmt.kind === 'while') {
        while (evalExpr(stmt.cond, scope)) {
          var sigW = execStmt(stmt.body, scope, funcStaticMap);
          if (sigW) {
            if (sigW.signal === 'break') break;
            if (sigW.signal === 'return' || sigW.signal === 'goto') return sigW;
          }
        }
        return null;
      }
      if (stmt.kind === 'dowhile') {
        do {
          var sigD = execStmt(stmt.body, scope, funcStaticMap);
          if (sigD) {
            if (sigD.signal === 'break') break;
            if (sigD.signal === 'return' || sigD.signal === 'goto') return sigD;
          }
        } while (evalExpr(stmt.cond, scope));
        return null;
      }
      if (stmt.kind === 'for') {
        var fscope = { parent: scope, vars: {} };
        if (stmt.init) {
          if (stmt.init.kind === 'vardecl') execVarDecl(stmt.init, fscope);
          else evalExpr(stmt.init, fscope);
        }
        while (!stmt.cond || evalExpr(stmt.cond, fscope)) {
          var sigF = execStmt(stmt.body, fscope, funcStaticMap);
          if (sigF) {
            if (sigF.signal === 'break') break;
            if (sigF.signal === 'return' || sigF.signal === 'goto') return sigF;
          }
          if (stmt.step) evalExpr(stmt.step, fscope);
        }
        return null;
      }
      if (stmt.kind === 'switch') {
        var sv = evalExpr(stmt.expr, scope);
        var matched = false, defIdx = -1;
        for (var ci2 = 0; ci2 < stmt.cases.length; ci2++) {
          if (stmt.cases[ci2].isDefault) defIdx = ci2;
          else if (!matched && evalExpr(stmt.cases[ci2].expr, scope) == sv) {
            matched = true;
            for (var cj = ci2; cj < stmt.cases.length; cj++) {
              for (var sk = 0; sk < stmt.cases[cj].stmts.length; sk++) {
                var sigS = execStmt(stmt.cases[cj].stmts[sk], scope, funcStaticMap);
                if (sigS) {
                  if (sigS.signal === 'break') return null;
                  if (sigS.signal === 'return' || sigS.signal === 'continue' || sigS.signal === 'goto') return sigS;
                }
              }
            }
            return null;
          }
        }
        if (!matched && defIdx !== -1) {
          for (var dj = defIdx; dj < stmt.cases.length; dj++) {
            for (var dk = 0; dk < stmt.cases[dj].stmts.length; dk++) {
              var sigDef = execStmt(stmt.cases[dj].stmts[dk], scope, funcStaticMap);
              if (sigDef) {
                if (sigDef.signal === 'break') return null;
                if (sigDef.signal === 'return' || sigDef.signal === 'continue' || sigDef.signal === 'goto') return sigDef;
              }
            }
          }
        }
        return null;
      }
      return null;
    }

    function callUserFunc(fdecl, argVals) {
      if (!staticFuncVars[fdecl.name]) staticFuncVars[fdecl.name] = {};
      var fscope = { parent: globalScope, vars: {} };
      for (var i = 0; i < fdecl.params.length; i++) {
        var pm = fdecl.params[i];
        var v = argVals[i];
        if (v && typeof v === 'object' && Array.isArray(v.val)) {
          fscope.vars[pm.name] = v;
        } else if (pm.vtype.ptr > 0 || pm.isArr) {
          fscope.vars[pm.name] = makeCell(v === undefined ? 0 : v, pm.vtype.base + '*');
        } else {
          fscope.vars[pm.name] = makeCell(v === undefined ? 0 : castVal(v, pm.vtype.base), pm.vtype.base);
        }
      }
      var sig = execStmt(fdecl.body, fscope, staticFuncVars[fdecl.name]);
      return sig && sig.signal === 'return' ? sig.val : 0;
    }

    for (var di = 0; di < program.decls.length; di++) {
      var d = program.decls[di];
      if (d.kind === 'func') funcs[d.name] = d;
      else if (d.kind === 'vardecl') execVarDecl(d, globalScope);
    }
    if (!funcs.main) throw new Error('Linker Error: No main() function found in C program.');
    var exitCode = 0;
    try {
      exitCode = callUserFunc(funcs.main, []);
    } catch (ex) {
      if (ex && ex.__cExit) exitCode = ex.code;
      else throw ex;
    }
    return {
      ok: true,
      stdout: stdout,
      styledSegments: styledSegments,
      usedDosGrid: usedDosGrid,
      dosGrid: usedDosGrid ? dosGrid : null,
      lines: prep.lineCount,
      exitCode: Number(exitCode) || 0
    };
  }

  global.compileOfflineC = compileOfflineC;
  global.runOfflineC = runOfflineC;
})(typeof window !== 'undefined' ? window : globalThis);
`;
