/* ============================================================
   Develop Kit — JSON/object parsing, diffing and highlighting core
   No DOM dependencies. Runs in the browser and in Node.
   ============================================================ */

(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) {
    module.exports = api;
  }
  if (root) {
    root.DevelopKitCore = api;
    root.JSONCodeCore = api;
  }
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  const IDENTIFIER_RE = /^[A-Za-z_$][A-Za-z0-9_$]*$/;
  const MAX_DEPTH = 500;
  const MAX_LINE_NUMBER = 50000;

  function isDigit(ch) {
    return ch >= "0" && ch <= "9";
  }

  function isWhitespace(ch) {
    return ch === " " || ch === "\n" || ch === "\r" || ch === "\t";
  }

  function joinPath(base, key) {
    if (IDENTIFIER_RE.test(key)) {
      return base + "." + key;
    }
    return base + "[" + JSON.stringify(key) + "]";
  }

  function sortedEntries(entries) {
    return entries.slice().sort(function (a, b) {
      if (a.key < b.key) return -1;
      if (a.key > b.key) return 1;
      return 0;
    });
  }

  function normalizeOptions(options) {
    const opts = options || {};
    return {
      minify: !!opts.minify,
      sortKeys: !!opts.sortKeys,
      indentUnit:
        typeof opts.indentUnit === "string" ? opts.indentUnit : "  ",
    };
  }

  /**
   * Parse strict JSON into an AST.
   *
   * Numbers are kept as their raw source text so integers larger than
   * Number.MAX_SAFE_INTEGER survive formatting untouched.
   *
   * @param {string} source
   * @returns {{ast: object, warnings: Array, stats: object}}
   */
  function parseJson(source) {
    if (typeof source !== "string") {
      throw {
        name: "JSONParseError",
        message: "输入内容必须是文本",
        index: 0,
        hint: "",
      };
    }

    const length = source.length;
    let index = source.charCodeAt(0) === 0xfeff ? 1 : 0;

    const warnings = [];
    const stats = {
      nodes: 0,
      objects: 0,
      arrays: 0,
      keys: 0,
      strings: 0,
      numbers: 0,
      booleans: 0,
      nulls: 0,
      duplicates: 0,
      depth: 0,
    };

    function fail(message, at, hint) {
      const position =
        typeof at === "number" ? at : index;
      throw {
        name: "JSONParseError",
        message: message,
        index: Math.max(0, Math.min(position, length)),
        hint: hint || "",
      };
    }

    function skipWhitespace() {
      while (index < length && isWhitespace(source[index])) {
        index++;
      }
    }

    function parseValue(depth, path) {
      if (depth > stats.depth) stats.depth = depth;
      if (depth > MAX_DEPTH) {
        fail(
          "嵌套层级过深",
          index,
          "Develop Kit 最多支持 " + MAX_DEPTH + " 层嵌套。"
        );
      }

      skipWhitespace();

      if (index >= length) {
        fail(
          "这里还缺少一个值",
          index,
          "输入在此处结束，请补全 JSON 或删除末尾多余的逗号。"
        );
      }

      const ch = source[index];
      stats.nodes++;

      if (ch === "{") {
        stats.objects++;
        return parseObject(depth, path);
      }

      if (ch === "[") {
        stats.arrays++;
        return parseArray(depth, path);
      }

      if (ch === '"') {
        stats.strings++;
        return parseString();
      }

      if (ch === "-" || isDigit(ch)) {
        stats.numbers++;
        return parseNumber();
      }

      if (ch === "t") {
        stats.booleans++;
        return parseLiteral("true", "boolean", true);
      }

      if (ch === "f") {
        stats.booleans++;
        return parseLiteral("false", "boolean", false);
      }

      if (ch === "n") {
        stats.nulls++;
        return parseLiteral("null", "null", null);
      }

      if (ch === "/") {
        fail(
          "JSON 不支持注释",
          index,
          "请删除 // 或 /* */ 注释，标准 JSON 不允许注释。"
        );
      }

      if (ch === "'") {
        fail(
          "字符串必须使用双引号",
          index,
          "把单引号 ' 改成双引号 \"。"
        );
      }

      if (ch === "+") {
        fail(
          "数字不能以 + 开头",
          index,
          "正数直接写数字即可，例如 42。"
        );
      }

      if (ch === ".") {
        fail(
          "数字需要整数部分",
          index,
          "例如 .5 应写成 0.5。"
        );
      }

      if (ch === "N" || ch === "I") {
        fail(
          "JSON 不支持 " + (ch === "N" ? "NaN" : "Infinity"),
          index,
          "请改用 null，或使用一个普通数字。"
        );
      }

      if (ch === "}" || ch === "]") {
        fail(
          "这里还缺少一个值",
          index,
          "删除多余的 " + ch + "，或补上对应的值。"
        );
      }

      const preview = ch === "\n" ? "换行" : "“" + ch + "”";
      fail(
        "这里应该是一个 JSON 值",
        index,
        "遇到了" + preview + "。支持对象、数组、双引号字符串、数字、true、false 和 null。"
      );
    }

    function parseString() {
      const start = index;
      index++; // opening quote
      let value = "";

      while (index < length) {
        const ch = source[index];

        if (ch === '"') {
          index++;
          return {
            type: "string",
            value: value,
            raw: source.slice(start, index),
            start: start,
            end: index,
          };
        }

        if (ch === "\\") {
          const escapeStart = index;
          index++;

          if (index >= length) {
            fail("字符串没有闭合", start, "补上结尾的双引号。");
          }

          const escaped = source[index];

          if (escaped === '"') {
            value += '"';
            index++;
          } else if (escaped === "\\") {
            value += "\\";
            index++;
          } else if (escaped === "/") {
            value += "/";
            index++;
          } else if (escaped === "b") {
            value += "\b";
            index++;
          } else if (escaped === "f") {
            value += "\f";
            index++;
          } else if (escaped === "n") {
            value += "\n";
            index++;
          } else if (escaped === "r") {
            value += "\r";
            index++;
          } else if (escaped === "t") {
            value += "\t";
            index++;
          } else if (escaped === "u") {
            const hex = source.slice(index + 1, index + 5);
            if (!/^[0-9a-fA-F]{4}$/.test(hex)) {
              fail(
                "\\u 后面需要 4 位十六进制数字",
                escapeStart,
                "例如 \\u4E2D 表示汉字“中”。"
              );
            }
            value += String.fromCharCode(parseInt(hex, 16));
            index += 5;
          } else {
            fail(
              "无效的转义序列 \\" + escaped,
              escapeStart,
              "JSON 支持的转义有 \\\" \\\\ \\/ \\b \\f \\n \\r \\t 和 \\uXXXX。"
            );
          }
          continue;
        }

        const code = ch.charCodeAt(0);
        if (code < 0x20) {
          fail(
            code === 10 || code === 13
              ? "字符串中不能直接换行"
              : "字符串中不能包含未转义的控制字符",
            index,
            "换行、制表符等控制字符需要写成 \\n、\\t 等转义形式。"
          );
        }

        value += ch;
        index++;
      }

      fail("字符串没有闭合", start, "补上结尾的双引号。");
      return null;
    }

    function parseNumber() {
      const start = index;

      if (source[index] === "-") {
        index++;
        if (index >= length) {
          fail("负号后面缺少数字", index, "例如 -12。");
        }
      }

      if (source[index] === "0") {
        index++;
        if (isDigit(source[index])) {
          fail(
            "数字不能以 0 开头",
            index,
            "例如 01 应写成 1，-01 应写成 -1。"
          );
        }
      } else if (source[index] >= "1" && source[index] <= "9") {
        index++;
        while (isDigit(source[index])) index++;
      } else {
        fail(
          "这里应该是一个数字",
          index,
          "有效数字示例：0、-12、3.14、6.02e23。"
        );
      }

      if (source[index] === ".") {
        index++;
        if (!isDigit(source[index])) {
          fail(
            "小数点后面需要数字",
            index,
            "例如 3.14，而不是 3.。"
          );
        }
        while (isDigit(source[index])) index++;
      }

      if (source[index] === "e" || source[index] === "E") {
        index++;
        if (source[index] === "+" || source[index] === "-") index++;
        if (!isDigit(source[index])) {
          fail(
            "指数部分需要数字",
            index,
            "例如 1e10 或 2.5E-3。"
          );
        }
        while (isDigit(source[index])) index++;
      }

      if (
        index < length &&
        /[0-9A-Za-z_.]/.test(source[index])
      ) {
        fail(
          "数字格式不正确",
          index,
          "检查是否有多余的小数点、字母或数字分隔符。"
        );
      }

      return {
        type: "number",
        raw: source.slice(start, index),
        start: start,
        end: index,
      };
    }

    function parseLiteral(word, type, value) {
      for (let offset = 0; offset < word.length; offset++) {
        if (
          index + offset >= length ||
          source[index + offset] !== word[offset]
        ) {
          fail(
            "无法识别字面量 “" + word + "”",
            index + offset,
            "JSON 只支持 true、false 和 null，并且区分大小写。"
          );
        }
      }

      const end = index + word.length;
      if (end < length && /[A-Za-z0-9_$]/.test(source[end])) {
        fail(
          "无法识别字面量 “" + word + "”",
          end,
          "JSON 只支持 true、false 和 null，并且区分大小写。"
        );
      }

      const start = index;
      index = end;

      return {
        type: type,
        value: value,
        raw: word,
        start: start,
        end: end,
      };
    }

    function parseObject(depth, path) {
      const start = index;
      index++; // {
      const entries = [];
      const seenKeys = new Set();

      skipWhitespace();
      if (source[index] === "}") {
        index++;
        return {
          type: "object",
          entries: entries,
          start: start,
          end: index,
        };
      }

      while (true) {
        skipWhitespace();

        if (index >= length) {
          fail(
            "对象没有闭合",
            index,
            "这个 { 缺少对应的 }。"
          );
        }

        if (source[index] === "/") {
          fail(
            "JSON 不支持注释",
            index,
            "请删除 // 或 /* */ 注释，标准 JSON 不允许注释。"
          );
        }

        if (source[index] === "}") {
          fail(
            "对象格式不正确",
            index,
            "删除多余的逗号或补上一个键值对。"
          );
        }

        if (source[index] === ",") {
          fail(
            "这里不应该出现逗号",
            index,
            "对象的第一个键之前不能有逗号。"
          );
        }

        if (source[index] !== '"') {
          fail(
            "对象的键名必须是双引号字符串",
            index,
            "JSON 的键名需要写成 \"key\": value 的形式。"
          );
        }

        const keyNode = parseString();
        const key = keyNode.value;

        skipWhitespace();

        if (index >= length) {
          fail(
            "键名后面缺少冒号",
            index,
            "应该是 \"键\": 值。"
          );
        }

        if (source[index] !== ":") {
          fail(
            "键名后面缺少冒号",
            index,
            "应该是 \"键\": 值。"
          );
        }

        index++;
        stats.keys++;

        const childPath = joinPath(path, key);
        const value = parseValue(depth + 1, childPath);

        if (seenKeys.has(key)) {
          stats.duplicates++;
          warnings.push({
            key: key,
            path: childPath,
            index: keyNode.start,
          });
        } else {
          seenKeys.add(key);
        }

        entries.push({
          key: key,
          value: value,
          start: keyNode.start,
        });

        skipWhitespace();

        if (index >= length) {
          fail(
            "对象没有闭合",
            index,
            "这个 { 缺少对应的 }。"
          );
        }

        if (source[index] === "/") {
          fail(
            "JSON 不支持注释",
            index,
            "请删除 // 或 /* */ 注释，标准 JSON 不允许注释。"
          );
        }

        if (source[index] === "}") {
          index++;
          return {
            type: "object",
            entries: entries,
            start: start,
            end: index,
          };
        }

        if (source[index] === ",") {
          const commaIndex = index;
          index++;
          skipWhitespace();

          if (index >= length) {
            fail(
              "对象没有闭合",
              index,
              "这个 { 缺少对应的 }。"
            );
          }

          if (source[index] === "}") {
            fail(
              "对象末尾不能有逗号",
              commaIndex,
              "删除 } 前面的逗号。"
            );
          }

          continue;
        }

        fail(
          "两个键值对之间缺少逗号",
          index,
          "在上一个值后面补一个逗号。"
        );
      }
    }

    function parseArray(depth, path) {
      const start = index;
      index++; // [
      const items = [];

      skipWhitespace();
      if (source[index] === "]") {
        index++;
        return {
          type: "array",
          items: items,
          start: start,
          end: index,
        };
      }

      while (true) {
        skipWhitespace();

        if (index >= length) {
          fail(
            "数组没有闭合",
            index,
            "这个 [ 缺少对应的 ]。"
          );
        }

        if (source[index] === "]") {
          fail(
            "数组格式不正确",
            index,
            "删除多余的逗号或补上一个值。"
          );
        }

        if (source[index] === ",") {
          fail(
            "数组元素不能为空",
            index,
            "两个逗号之间需要有一个值。"
          );
        }

        const itemPath = path + "[" + items.length + "]";
        const value = parseValue(depth + 1, itemPath);
        items.push(value);

        skipWhitespace();

        if (index >= length) {
          fail(
            "数组没有闭合",
            index,
            "这个 [ 缺少对应的 ]。"
          );
        }

        if (source[index] === "/") {
          fail(
            "JSON 不支持注释",
            index,
            "请删除 // 或 /* */ 注释，标准 JSON 不允许注释。"
          );
        }

        if (source[index] === "]") {
          index++;
          return {
            type: "array",
            items: items,
            start: start,
            end: index,
          };
        }

        if (source[index] === ",") {
          const commaIndex = index;
          index++;
          skipWhitespace();

          if (index >= length) {
            fail(
              "数组没有闭合",
              index,
              "这个 [ 缺少对应的 ]。"
            );
          }

          if (source[index] === "]") {
            fail(
              "数组末尾不能有逗号",
              commaIndex,
              "删除 ] 前面的逗号。"
            );
          }

          continue;
        }

        fail(
          "数组元素之间缺少逗号",
          index,
          "在上一个值后面补一个逗号。"
        );
      }
    }

    skipWhitespace();

    if (index >= length) {
      fail(
        "没有可解析的内容",
        index,
        "粘贴或输入 JSON 后再试，空白内容不算有效 JSON。"
      );
    }

    const ast = parseValue(1, "$");

    skipWhitespace();

    if (index < length) {
      const ch = source[index];

      if (ch === "/") {
        fail(
          "JSON 不支持注释",
          index,
          "请删除 // 或 /* */ 注释，标准 JSON 不允许注释。"
        );
      }

      if (ch === "}" || ch === "]") {
        fail(
          "多余的结束符号 " + ch,
          index,
          "这个 " + ch + " 没有对应的开始符号。"
        );
      }

      fail(
        "JSON 值结束后还有多余内容",
        index,
        "检查是否多了一个逗号、括号或文本。"
      );
    }

    return {
      ast: ast,
      warnings: warnings,
      stats: stats,
    };
  }

  function serializeJson(ast, options) {
    const opts = normalizeOptions(options);
    const parts = [];

    function emit(node, level) {
      if (node.type === "string") {
        parts.push(JSON.stringify(node.value));
        return;
      }

      if (node.type === "number") {
        parts.push(node.raw);
        return;
      }

      if (node.type === "boolean") {
        parts.push(node.value ? "true" : "false");
        return;
      }

      if (node.type === "null") {
        parts.push("null");
        return;
      }

      if (node.type === "undefined") {
        parts.push("undefined");
        return;
      }

      if (node.type === "bigint") {
        parts.push(node.raw);
        return;
      }

      if (node.type === "array") {
        if (node.items.length === 0) {
          parts.push("[]");
          return;
        }

        if (opts.minify) {
          parts.push("[");
          for (let i = 0; i < node.items.length; i++) {
            if (i > 0) parts.push(",");
            emit(node.items[i], level + 1);
          }
          parts.push("]");
          return;
        }

        parts.push("[\n");
        for (let i = 0; i < node.items.length; i++) {
          parts.push(opts.indentUnit.repeat(level + 1));
          emit(node.items[i], level + 1);
          if (i < node.items.length - 1) parts.push(",");
          parts.push("\n");
        }
        parts.push(opts.indentUnit.repeat(level), "]");
        return;
      }

      if (node.type === "object") {
        const entries = opts.sortKeys
          ? sortedEntries(node.entries)
          : node.entries;

        if (entries.length === 0) {
          parts.push("{}");
          return;
        }

        if (opts.minify) {
          parts.push("{");
          for (let i = 0; i < entries.length; i++) {
            if (i > 0) parts.push(",");
            parts.push(JSON.stringify(entries[i].key), ":");
            emit(entries[i].value, level + 1);
          }
          parts.push("}");
          return;
        }

        parts.push("{\n");
        for (let i = 0; i < entries.length; i++) {
          parts.push(opts.indentUnit.repeat(level + 1));
          parts.push(JSON.stringify(entries[i].key));
          parts.push(": ");
          emit(entries[i].value, level + 1);
          if (i < entries.length - 1) parts.push(",");
          parts.push("\n");
        }
        parts.push(opts.indentUnit.repeat(level), "}");
        return;
      }

      throw new Error("Unknown JSON node type: " + node.type);
    }

    emit(ast, 0);
    return parts.join("");
  }

  function escapeHtml(value) {
    return value.replace(/[&<>]/g, function (ch) {
      if (ch === "&") return "&amp;";
      if (ch === "<") return "&lt;";
      if (ch === ">") return "&gt;";
      return ch;
    });
  }

  function highlightJson(ast, options) {
    const opts = normalizeOptions(options);
    const parts = [];

    function token(className, text) {
      parts.push(
        '<span class="' + className + '">' + escapeHtml(text) + "</span>"
      );
    }

    function punct(text) {
      token("tok-punct", text);
    }

    function emit(node, level) {
      if (node.type === "string") {
        token("tok-string", JSON.stringify(node.value));
        return;
      }

      if (node.type === "number") {
        token("tok-number", node.raw);
        return;
      }

      if (node.type === "boolean") {
        token("tok-boolean", node.value ? "true" : "false");
        return;
      }

      if (node.type === "null") {
        token("tok-null", "null");
        return;
      }

      if (node.type === "undefined") {
        token("tok-null", "undefined");
        return;
      }

      if (node.type === "bigint") {
        token("tok-number", node.raw);
        return;
      }

      if (node.type === "array") {
        if (node.items.length === 0) {
          punct("[]");
          return;
        }

        if (opts.minify) {
          punct("[");
          for (let i = 0; i < node.items.length; i++) {
            if (i > 0) punct(",");
            emit(node.items[i], level + 1);
          }
          punct("]");
          return;
        }

        punct("[");
        parts.push("\n");
        for (let i = 0; i < node.items.length; i++) {
          parts.push(opts.indentUnit.repeat(level + 1));
          emit(node.items[i], level + 1);
          if (i < node.items.length - 1) punct(",");
          parts.push("\n");
        }
        parts.push(opts.indentUnit.repeat(level));
        punct("]");
        return;
      }

      if (node.type === "object") {
        const entries = opts.sortKeys
          ? sortedEntries(node.entries)
          : node.entries;

        if (entries.length === 0) {
          punct("{}");
          return;
        }

        if (opts.minify) {
          punct("{");
          for (let i = 0; i < entries.length; i++) {
            if (i > 0) punct(",");
            token("tok-key", JSON.stringify(entries[i].key));
            punct(":");
            emit(entries[i].value, level + 1);
          }
          punct("}");
          return;
        }

        punct("{");
        parts.push("\n");
        for (let i = 0; i < entries.length; i++) {
          parts.push(opts.indentUnit.repeat(level + 1));
          token("tok-key", JSON.stringify(entries[i].key));
          punct(":");
          parts.push(" ");
          emit(entries[i].value, level + 1);
          if (i < entries.length - 1) punct(",");
          parts.push("\n");
        }
        parts.push(opts.indentUnit.repeat(level));
        punct("}");
        return;
      }

      throw new Error("Unknown JSON node type: " + node.type);
    }

    emit(ast, 0);
    return parts.join("");
  }

  /* ============================================================
     Relaxed JSON / JS object literal parser (no eval)
     ============================================================ */

  function isIdentStart(ch) {
    if (!ch) return false;
    const code = ch.charCodeAt(0);
    return (
      (code >= 65 && code <= 90) || // A-Z
      (code >= 97 && code <= 122) || // a-z
      ch === "_" ||
      ch === "$" ||
      code >= 0x80
    );
  }

  function isIdentPart(ch) {
    if (!ch) return false;
    const code = ch.charCodeAt(0);
    return (
      isIdentStart(ch) ||
      (code >= 48 && code <= 57) // 0-9
    );
  }

  function isHexDigit(ch) {
    return (
      (ch >= "0" && ch <= "9") ||
      (ch >= "a" && ch <= "f") ||
      (ch >= "A" && ch <= "F")
    );
  }

  function parseLooseObject(source) {
    if (typeof source !== "string") {
      throw {
        name: "JSONParseError",
        message: "输入内容必须是文本",
        index: 0,
        hint: "",
      };
    }

    const length = source.length;
    let index = source.charCodeAt(0) === 0xfeff ? 1 : 0;

    const warnings = [];
    const stats = {
      nodes: 0,
      objects: 0,
      arrays: 0,
      keys: 0,
      strings: 0,
      numbers: 0,
      booleans: 0,
      nulls: 0,
      duplicates: 0,
      depth: 0,
    };

    function fail(message, at, hint) {
      const position = typeof at === "number" ? at : index;
      throw {
        name: "JSONParseError",
        message: message,
        index: Math.max(0, Math.min(position, length)),
        hint: hint || "",
      };
    }

    function skipSpaceAndComments() {
      while (index < length) {
        const ch = source[index];
        if (isWhitespace(ch) || ch === "\u00a0" || ch === "\ufeff") {
          index++;
          continue;
        }
        if (ch === "/" && source[index + 1] === "/") {
          index += 2;
          while (index < length && source[index] !== "\n" && source[index] !== "\r") {
            index++;
          }
          continue;
        }
        if (ch === "/" && source[index + 1] === "*") {
          const commentStart = index;
          index += 2;
          let closed = false;
          while (index < length - 1) {
            if (source[index] === "*" && source[index + 1] === "/") {
              index += 2;
              closed = true;
              break;
            }
            index++;
          }
          if (!closed) {
            fail("多行注释没有闭合", commentStart, "补上结尾的 */。");
          }
          continue;
        }
        break;
      }
    }

    function skipOptionalDeclarationPrefix() {
      const saved = index;
      const slice = source.slice(index);
      const match =
        /^(?:export\s+default\s+|module\.exports\s*=\s*|(?:const|let|var)\s+[A-Za-z_$\u0080-\uffff][A-Za-z0-9_$\u0080-\uffff]*\s*=\s*)/.exec(
          slice
        );
      if (match) {
        index += match[0].length;
        skipSpaceAndComments();
        if (index >= length) {
          index = saved;
        }
      }
    }

    function parseQuotedString(quote) {
      const start = index;
      index++; // opening quote
      let value = "";

      while (index < length) {
        const ch = source[index];

        if (ch === quote) {
          index++;
          return {
            type: "string",
            value: value,
            raw: source.slice(start, index),
            start: start,
            end: index,
          };
        }

        if (quote === "`" && ch === "$" && source[index + 1] === "{") {
          fail(
            "不支持带插值表达式的模板字符串",
            index,
            "请替换为普通字符串或计算后的静态值。"
          );
        }

        if (ch === "\\") {
          const escapeStart = index;
          index++;
          if (index >= length) {
            fail("字符串没有闭合", start, "补上结尾的引号 " + quote + "。");
          }
          const escaped = source[index];
          if (escaped === "\n") {
            index++;
          } else if (escaped === "\r") {
            index += source[index + 1] === "\n" ? 2 : 1;
          } else if (escaped === '"') {
            value += '"';
            index++;
          } else if (escaped === "'") {
            value += "'";
            index++;
          } else if (escaped === "`") {
            value += "`";
            index++;
          } else if (escaped === "\\") {
            value += "\\";
            index++;
          } else if (escaped === "/") {
            value += "/";
            index++;
          } else if (escaped === "b") {
            value += "\b";
            index++;
          } else if (escaped === "f") {
            value += "\f";
            index++;
          } else if (escaped === "n") {
            value += "\n";
            index++;
          } else if (escaped === "r") {
            value += "\r";
            index++;
          } else if (escaped === "t") {
            value += "\t";
            index++;
          } else if (escaped === "v") {
            value += "\v";
            index++;
          } else if (escaped === "0" && !isDigit(source[index + 1])) {
            value += "\0";
            index++;
          } else if (escaped === "x") {
            const hex = source.slice(index + 1, index + 3);
            if (!/^[0-9a-fA-F]{2}$/.test(hex)) {
              fail("\\x 后面需要 2 位十六进制数字", escapeStart, "例如 \\x41 表示字符 A。");
            }
            value += String.fromCharCode(parseInt(hex, 16));
            index += 3;
          } else if (escaped === "u") {
            if (source[index + 1] === "{") {
              const closeBrace = source.indexOf("}", index + 2);
              if (closeBrace === -1) {
                fail("\\u{...} 转义没有闭合", escapeStart, "补上 }。");
              }
              const hex = source.slice(index + 2, closeBrace);
              if (!/^[0-9a-fA-F]+$/.test(hex)) {
                fail("无效的 Unicode 转义", escapeStart, "大括号内必须是十六进制数字。");
              }
              const cp = parseInt(hex, 16);
              if (cp > 0x10ffff) {
                fail("Unicode 码点超出范围", escapeStart, "码点不能超过 0x10FFFF。");
              }
              value += String.fromCodePoint(cp);
              index = closeBrace + 1;
            } else {
              const hex = source.slice(index + 1, index + 5);
              if (!/^[0-9a-fA-F]{4}$/.test(hex)) {
                fail("\\u 后面需要 4 位十六进制数字", escapeStart, "例如 \\u4E2D 表示汉字“中”。");
              }
              value += String.fromCharCode(parseInt(hex, 16));
              index += 5;
            }
          } else {
            value += escaped;
            index++;
          }
          continue;
        }

        if (quote !== "`" && (ch === "\n" || ch === "\r")) {
          fail("字符串没有闭合", start, "字符串中不能直接换行，请补上引号 " + quote + " 或使用 \\n。");
        }

        value += ch;
        index++;
      }

      fail("字符串没有闭合", start, "补上结尾的引号 " + quote + "。");
      return null;
    }

    function parseLooseNumber() {
      const start = index;
      let sign = "";

      if (source[index] === "+" || source[index] === "-") {
        sign = source[index];
        index++;
        skipSpaceAndComments();
      }

      if (source.slice(index, index + 8) === "Infinity" && !isIdentPart(source[index + 8])) {
        index += 8;
        return {
          type: "number",
          raw: (sign === "-" ? "-" : "") + "Infinity",
          start: start,
          end: index,
        };
      }

      if (source.slice(index, index + 3) === "NaN" && !isIdentPart(source[index + 3])) {
        index += 3;
        return {
          type: "number",
          raw: "NaN",
          start: start,
          end: index,
        };
      }

      // Hex / Binary / Octal
      if (
        source[index] === "0" &&
        (source[index + 1] === "x" ||
          source[index + 1] === "X" ||
          source[index + 1] === "b" ||
          source[index + 1] === "B" ||
          source[index + 1] === "o" ||
          source[index + 1] === "O")
      ) {
        const prefix = source[index + 1].toLowerCase();
        index += 2;
        const digitsStart = index;
        while (index < length) {
          const ch = source[index];
          if (ch === "_") {
            index++;
            continue;
          }
          if (prefix === "x" && isHexDigit(ch)) {
            index++;
          } else if (prefix === "b" && (ch === "0" || ch === "1")) {
            index++;
          } else if (prefix === "o" && ch >= "0" && ch <= "7") {
            index++;
          } else {
            break;
          }
        }
        if (index === digitsStart) {
          fail("数字格式不正确", start, "进制前缀后缺少有效数字。");
        }
        if (source[index] === "n") {
          index++;
          return {
            type: "bigint",
            raw: source.slice(start, index),
            start: start,
            end: index,
          };
        }
        if (index < length && /[0-9A-Za-z_.]/.test(source[index])) {
          fail("数字格式不正确", index, "检查数字后缀或多余字符。");
        }
        return {
          type: "number",
          raw: source.slice(start, index),
          start: start,
          end: index,
        };
      }

      let hasIntDigits = false;
      let hasFracDigits = false;

      if (isDigit(source[index])) {
        hasIntDigits = true;
        while (index < length && (isDigit(source[index]) || source[index] === "_")) {
          index++;
        }
      }

      if (source[index] === ".") {
        index++;
        if (isDigit(source[index])) {
          hasFracDigits = true;
          while (index < length && (isDigit(source[index]) || source[index] === "_")) {
            index++;
          }
        }
      }

      if (!hasIntDigits && !hasFracDigits) {
        fail("这里应该是一个数字", start, "有效数字示例：0、-12、3.14、0xff、1e10。");
      }

      if (source[index] === "e" || source[index] === "E") {
        index++;
        if (source[index] === "+" || source[index] === "-") index++;
        if (!isDigit(source[index])) {
          fail("指数部分需要数字", index, "例如 1e10 或 2.5E-3。");
        }
        while (index < length && (isDigit(source[index]) || source[index] === "_")) {
          index++;
        }
      }

      if (source[index] === "n" && !hasFracDigits && source.slice(start, index).indexOf(".") === -1 && source.slice(start, index).toLowerCase().indexOf("e") === -1) {
        index++;
        return {
          type: "bigint",
          raw: source.slice(start, index),
          start: start,
          end: index,
        };
      }

      if (index < length && /[0-9A-Za-z_.]/.test(source[index])) {
        fail("数字格式不正确", index, "检查是否有多余的小数点、字母或字符。");
      }

      return {
        type: "number",
        raw: source.slice(start, index),
        start: start,
        end: index,
      };
    }

    function readIdentifier() {
      const start = index;
      if (!isIdentStart(source[index])) return null;
      index++;
      while (index < length && isIdentPart(source[index])) {
        index++;
      }
      return {
        text: source.slice(start, index),
        start: start,
        end: index,
      };
    }

    function parseValue(depth, path) {
      if (depth > stats.depth) stats.depth = depth;
      if (depth > MAX_DEPTH) {
        fail("嵌套层级过深", index, "最多支持 " + MAX_DEPTH + " 层嵌套。");
      }

      skipSpaceAndComments();

      if (index >= length) {
        fail("这里还缺少一个值", index, "输入在此处结束，请补全对象或 JSON。");
      }

      const ch = source[index];
      stats.nodes++;

      if (ch === "{") {
        stats.objects++;
        return parseObject(depth, path);
      }

      if (ch === "[") {
        stats.arrays++;
        return parseArray(depth, path);
      }

      if (ch === '"' || ch === "'" || ch === "`") {
        stats.strings++;
        return parseQuotedString(ch);
      }

      if (ch === "-" || ch === "+" || ch === "." || isDigit(ch)) {
        stats.numbers++;
        return parseLooseNumber();
      }

      if (isIdentStart(ch)) {
        const ident = readIdentifier();
        if (ident.text === "true") {
          stats.booleans++;
          return {
            type: "boolean",
            value: true,
            raw: "true",
            start: ident.start,
            end: ident.end,
          };
        }
        if (ident.text === "false") {
          stats.booleans++;
          return {
            type: "boolean",
            value: false,
            raw: "false",
            start: ident.start,
            end: ident.end,
          };
        }
        if (ident.text === "null") {
          stats.nulls++;
          return {
            type: "null",
            value: null,
            raw: "null",
            start: ident.start,
            end: ident.end,
          };
        }
        if (ident.text === "undefined") {
          stats.nulls++;
          return {
            type: "undefined",
            value: undefined,
            raw: "undefined",
            start: ident.start,
            end: ident.end,
          };
        }
        if (ident.text === "NaN" || ident.text === "Infinity") {
          stats.numbers++;
          return {
            type: "number",
            raw: ident.text,
            start: ident.start,
            end: ident.end,
          };
        }
        fail(
          "无法识别标识符 “" + ident.text + "”",
          ident.start,
          "如果是字符串值请加上引号；支持对象、数组、字符串、数字、true、false、null 和 undefined。"
        );
      }

      if (ch === "}" || ch === "]") {
        fail("这里还缺少一个值", index, "删除多余的 " + ch + "，或补上对应的值。");
      }

      const preview = ch === "\n" ? "换行" : "“" + ch + "”";
      fail(
        "这里应该是一个有效值",
        index,
        "遇到了" + preview + "。支持 JSON 和 JS 对象字面量。"
      );
    }

    function parseObject(depth, path) {
      const start = index;
      index++; // {
      const entries = [];
      const seenKeys = new Set();

      skipSpaceAndComments();
      if (source[index] === "}") {
        index++;
        return {
          type: "object",
          entries: entries,
          start: start,
          end: index,
        };
      }

      while (true) {
        skipSpaceAndComments();

        if (index >= length) {
          fail("对象没有闭合", index, "这个 { 缺少对应的 }。");
        }

        if (source[index] === "}") {
          index++;
          return {
            type: "object",
            entries: entries,
            start: start,
            end: index,
          };
        }

        if (source[index] === ",") {
          fail("这里不应该出现逗号", index, "对象的键之前不能有多余逗号。");
        }

        let key = "";
        let keyStart = index;
        const ch = source[index];

        if (ch === '"' || ch === "'" || ch === "`") {
          const keyNode = parseQuotedString(ch);
          key = keyNode.value;
          keyStart = keyNode.start;
        } else if (isDigit(ch) || ch === ".") {
          const numKey = parseLooseNumber();
          key = numKey.raw;
          keyStart = numKey.start;
        } else if (isIdentStart(ch)) {
          const ident = readIdentifier();
          key = ident.text;
          keyStart = ident.start;
        } else {
          fail(
            "对象键名格式不正确",
            index,
            "键名可以是引号字符串、标识符或数字，例如 key: value 或 \"key\": value。"
          );
        }

        skipSpaceAndComments();

        if (index >= length || source[index] !== ":") {
          fail("键名后面缺少冒号", index, "对象属性应写成 key: value 的形式（不支持简写属性或方法）。");
        }

        index++; // :
        stats.keys++;

        const childPath = joinPath(path, key);
        const value = parseValue(depth + 1, childPath);

        if (seenKeys.has(key)) {
          stats.duplicates++;
          warnings.push({
            key: key,
            path: childPath,
            index: keyStart,
          });
        } else {
          seenKeys.add(key);
        }

        entries.push({
          key: key,
          value: value,
          start: keyStart,
        });

        skipSpaceAndComments();

        if (index >= length) {
          fail("对象没有闭合", index, "这个 { 缺少对应的 }。");
        }

        if (source[index] === "}") {
          index++;
          return {
            type: "object",
            entries: entries,
            start: start,
            end: index,
          };
        }

        if (source[index] === ",") {
          index++;
          skipSpaceAndComments();
          if (source[index] === "}") {
            index++;
            return {
              type: "object",
              entries: entries,
              start: start,
              end: index,
            };
          }
          continue;
        }

        fail("两个属性之间缺少逗号", index, "在上一个属性值后面补一个逗号。");
      }
    }

    function parseArray(depth, path) {
      const start = index;
      index++; // [
      const items = [];

      skipSpaceAndComments();
      if (source[index] === "]") {
        index++;
        return {
          type: "array",
          items: items,
          start: start,
          end: index,
        };
      }

      while (true) {
        skipSpaceAndComments();

        if (index >= length) {
          fail("数组没有闭合", index, "这个 [ 缺少对应的 ]。");
        }

        if (source[index] === "]") {
          index++;
          return {
            type: "array",
            items: items,
            start: start,
            end: index,
          };
        }

        if (source[index] === ",") {
          fail("数组元素不能为空", index, "两个逗号之间需要有一个值（不支持稀疏数组）。");
        }

        const itemPath = path + "[" + items.length + "]";
        const value = parseValue(depth + 1, itemPath);
        items.push(value);

        skipSpaceAndComments();

        if (index >= length) {
          fail("数组没有闭合", index, "这个 [ 缺少对应的 ]。");
        }

        if (source[index] === "]") {
          index++;
          return {
            type: "array",
            items: items,
            start: start,
            end: index,
          };
        }

        if (source[index] === ",") {
          index++;
          skipSpaceAndComments();
          if (source[index] === "]") {
            index++;
            return {
              type: "array",
              items: items,
              start: start,
              end: index,
            };
          }
          continue;
        }

        fail("数组元素之间缺少逗号", index, "在上一个元素后面补一个逗号。");
      }
    }

    skipSpaceAndComments();

    if (index >= length) {
      fail("没有可解析的内容", index, "粘贴或输入 JSON / JS 对象后再试。");
    }

    skipOptionalDeclarationPrefix();

    const ast = parseValue(1, "$");

    skipSpaceAndComments();

    if (source[index] === ";") {
      index++;
      skipSpaceAndComments();
    }

    if (index < length) {
      const ch = source[index];
      if (ch === "}" || ch === "]") {
        fail("多余的结束符号 " + ch, index, "这个 " + ch + " 没有对应的开始符号。");
      }
      fail("内容结束后还有多余字符", index, "检查是否多了一个逗号、括号或文本。");
    }

    return {
      ast: ast,
      warnings: warnings,
      stats: stats,
    };
  }

  /**
   * Parse either strict JSON or a JavaScript object/array literal.
   *
   * @param {string} source
   * @returns {{ast: object, warnings: Array, stats: object, format: "json" | "object"}}
   */
  function parseJsonOrObject(source) {
    try {
      const strict = parseJson(source);
      return {
        ast: strict.ast,
        warnings: strict.warnings,
        stats: strict.stats,
        format: "json",
      };
    } catch (strictError) {
      const loose = parseLooseObject(source);
      return {
        ast: loose.ast,
        warnings: loose.warnings,
        stats: loose.stats,
        format: "object",
      };
    }
  }

  /* ============================================================
     Canonical value comparison & recursive AST diff
     ============================================================ */

  function canonicalBigInt(raw) {
    const clean = String(raw).replace(/_/g, "").replace(/n$/, "");
    try {
      if (typeof BigInt === "function") {
        return BigInt(clean).toString(10) + "n";
      }
    } catch (error) {
      /* Fallback below */
    }
    return clean + "n";
  }

  function canonicalNumber(raw) {
    const clean = String(raw).replace(/_/g, "").trim();
    if (clean === "NaN") return "NaN";
    if (clean === "Infinity" || clean === "+Infinity") return "Infinity";
    if (clean === "-Infinity") return "-Infinity";

    // Non-decimal integer literals (hex, binary, octal)
    const radixMatch = /^([+-]?)0([xXbBoO])([0-9a-fA-F]+)$/.exec(clean);
    if (radixMatch) {
      const sign = radixMatch[1] === "-" ? "-" : "";
      const prefix = radixMatch[2].toLowerCase();
      const digits = radixMatch[3];
      let decimalStr = "";
      if (typeof BigInt === "function") {
        decimalStr = BigInt("0" + prefix + digits).toString(10);
      } else {
        const base = prefix === "x" ? 16 : prefix === "b" ? 2 : 8;
        decimalStr = String(parseInt(digits, base));
      }
      if (decimalStr === "0") return "0";
      return canonicalNumber(sign + decimalStr);
    }

    const match = /^([+-]?)(?:(\d+)(?:\.(\d*))?|\.(\d+))(?:[eE]([+-]?\d+))?$/.exec(clean);
    if (!match) return clean;

    const sign = match[1] === "-" ? "-" : "";
    const intPart = match[2] || "";
    const fracPart = match[3] || match[4] || "";
    const expPart = match[5] ? parseInt(match[5], 10) : 0;

    let digits = intPart + fracPart;
    let exp = expPart - fracPart.length;

    let firstNonZero = 0;
    while (firstNonZero < digits.length && digits[firstNonZero] === "0") {
      firstNonZero++;
    }
    if (firstNonZero === digits.length) {
      return "0";
    }
    digits = digits.slice(firstNonZero);

    let lastNonZero = digits.length - 1;
    while (lastNonZero > 0 && digits[lastNonZero] === "0") {
      lastNonZero--;
      exp++;
    }
    digits = digits.slice(0, lastNonZero + 1);

    return sign + digits + "e" + exp;
  }

  function primitivesEqual(nodeA, nodeB) {
    if (nodeA.type !== nodeB.type) return false;
    if (nodeA.type === "string" || nodeA.type === "boolean") {
      return nodeA.value === nodeB.value;
    }
    if (nodeA.type === "null" || nodeA.type === "undefined") {
      return true;
    }
    if (nodeA.type === "number") {
      return canonicalNumber(nodeA.raw) === canonicalNumber(nodeB.raw);
    }
    if (nodeA.type === "bigint") {
      return canonicalBigInt(nodeA.raw) === canonicalBigInt(nodeB.raw);
    }
    return false;
  }

  function objectEntryMap(node) {
    const map = new Map();
    const order = [];
    for (let i = 0; i < node.entries.length; i++) {
      const entry = node.entries[i];
      if (!map.has(entry.key)) {
        order.push(entry.key);
      }
      map.set(entry.key, entry);
    }
    return { map: map, order: order };
  }

  function canonicalSignature(node, ignoreArrayOrder) {
    if (!node) return "none";
    if (node.type === "string") return "s:" + JSON.stringify(node.value);
    if (node.type === "number") return "n:" + canonicalNumber(node.raw);
    if (node.type === "bigint") return "bi:" + canonicalBigInt(node.raw);
    if (node.type === "boolean") return node.value ? "b:1" : "b:0";
    if (node.type === "null") return "null";
    if (node.type === "undefined") return "undef";

    if (node.type === "array") {
      const itemSigs = node.items.map(function (item) {
        return canonicalSignature(item, ignoreArrayOrder);
      });
      if (ignoreArrayOrder) {
        itemSigs.sort();
      }
      return "[" + itemSigs.join(",") + "]";
    }

    if (node.type === "object") {
      const info = objectEntryMap(node);
      const keys = info.order.slice().sort();
      const pairs = keys.map(function (key) {
        return (
          JSON.stringify(key) +
          ":" +
          canonicalSignature(info.map.get(key).value, ignoreArrayOrder)
        );
      });
      return "{" + pairs.join(",") + "}";
    }

    return "";
  }

  function nodeTypeLabel(node) {
    if (!node) return "缺失";
    if (node.type === "object") return "object";
    if (node.type === "array") return "array";
    if (node.type === "string") return "string";
    if (node.type === "number") return "number";
    if (node.type === "bigint") return "bigint";
    if (node.type === "boolean") return "boolean";
    if (node.type === "null") return "null";
    if (node.type === "undefined") return "undefined";
    return node.type;
  }

  /**
   * Recursively diff two parsed ASTs.
   *
   * @param {object} astA
   * @param {object} astB
   * @param {object} [options]
   * @returns {{equal: boolean, tree: object, changes: Array, summary: object}}
   */
  function diffJson(astA, astB, options) {
    const opts = options || {};
    const ignoreArrayOrder = !!opts.ignoreArrayOrder;
    const sortKeys = !!opts.sortKeys;

    const changes = [];
    const summary = {
      total: 0,
      added: 0,
      removed: 0,
      changed: 0,
      typeChanged: 0,
    };

    function recordChange(change) {
      changes.push(change);
      summary.total++;
      if (change.type === "added") summary.added++;
      else if (change.type === "removed") summary.removed++;
      else if (change.type === "changed") {
        summary.changed++;
        if (change.typeChanged) summary.typeChanged++;
      }
    }

    function diffNode(nodeA, nodeB, path, parentPath, key, isIndex, meta) {
      const m = meta || {};
      const leftStart =
        typeof m.leftKeyStart === "number"
          ? m.leftKeyStart
          : nodeA && typeof nodeA.start === "number"
          ? nodeA.start
          : null;
      const rightStart =
        typeof m.rightKeyStart === "number"
          ? m.rightKeyStart
          : nodeB && typeof nodeB.start === "number"
          ? nodeB.start
          : null;

      if (nodeA && !nodeB) {
        recordChange({
          type: "removed",
          path: path,
          parentPath: parentPath,
          key: key,
          isIndex: isIndex,
          left: nodeA,
          right: null,
          leftStart: leftStart,
          rightStart: null,
          typeChanged: false,
        });
        return {
          kind: "removed",
          path: path,
          key: key,
          isIndex: isIndex,
          left: nodeA,
          right: null,
          leftStart: leftStart,
          rightStart: null,
          typeChanged: false,
          children: [],
          diffCount: 1,
        };
      }

      if (!nodeA && nodeB) {
        recordChange({
          type: "added",
          path: path,
          parentPath: parentPath,
          key: key,
          isIndex: isIndex,
          left: null,
          right: nodeB,
          leftStart: null,
          rightStart: rightStart,
          typeChanged: false,
        });
        return {
          kind: "added",
          path: path,
          key: key,
          isIndex: isIndex,
          left: null,
          right: nodeB,
          leftStart: null,
          rightStart: rightStart,
          typeChanged: false,
          children: [],
          diffCount: 1,
        };
      }

      if (nodeA.type !== nodeB.type) {
        recordChange({
          type: "changed",
          path: path,
          parentPath: parentPath,
          key: key,
          isIndex: isIndex,
          left: nodeA,
          right: nodeB,
          leftStart: leftStart,
          rightStart: rightStart,
          typeChanged: true,
        });
        return {
          kind: "changed",
          path: path,
          key: key,
          isIndex: isIndex,
          left: nodeA,
          right: nodeB,
          leftStart: leftStart,
          rightStart: rightStart,
          typeChanged: true,
          children: [],
          diffCount: 1,
        };
      }

      if (nodeA.type === "object") {
        const infoA = objectEntryMap(nodeA);
        const infoB = objectEntryMap(nodeB);
        const keys = infoA.order.slice();
        for (let i = 0; i < infoB.order.length; i++) {
          const k = infoB.order[i];
          if (!infoA.map.has(k)) keys.push(k);
        }
        if (sortKeys) {
          keys.sort(function (a, b) {
            if (a < b) return -1;
            if (a > b) return 1;
            return 0;
          });
        }

        const children = [];
        let diffCount = 0;

        for (let i = 0; i < keys.length; i++) {
          const k = keys[i];
          const entryA = infoA.map.get(k);
          const entryB = infoB.map.get(k);
          const childPath = joinPath(path, k);
          const childDiff = diffNode(
            entryA ? entryA.value : null,
            entryB ? entryB.value : null,
            childPath,
            path,
            k,
            false,
            {
              leftKeyStart: entryA ? entryA.start : null,
              rightKeyStart: entryB ? entryB.start : null,
            }
          );
          diffCount += childDiff.diffCount;
          children.push(childDiff);
        }

        return {
          kind: diffCount > 0 ? "container_changed" : "equal",
          path: path,
          key: key,
          isIndex: isIndex,
          left: nodeA,
          right: nodeB,
          leftStart: leftStart,
          rightStart: rightStart,
          typeChanged: false,
          children: children,
          diffCount: diffCount,
        };
      }

      if (nodeA.type === "array") {
        const itemsA = nodeA.items;
        const itemsB = nodeB.items;
        const children = [];
        let diffCount = 0;

        if (!ignoreArrayOrder) {
          const maxLen = Math.max(itemsA.length, itemsB.length);
          for (let i = 0; i < maxLen; i++) {
            const childPath = path + "[" + i + "]";
            const childDiff = diffNode(
              i < itemsA.length ? itemsA[i] : null,
              i < itemsB.length ? itemsB[i] : null,
              childPath,
              path,
              i,
              true
            );
            diffCount += childDiff.diffCount;
            children.push(childDiff);
          }
        } else {
          // Match identical items first using canonical signatures (multiset).
          const bBuckets = new Map();
          for (let j = 0; j < itemsB.length; j++) {
            const sig = canonicalSignature(itemsB[j], true);
            let list = bBuckets.get(sig);
            if (!list) {
              list = [];
              bBuckets.set(sig, list);
            }
            list.push(j);
          }

          const matchedA = new Array(itemsA.length).fill(-1);
          const matchedB = new Array(itemsB.length).fill(false);

          for (let i = 0; i < itemsA.length; i++) {
            const sig = canonicalSignature(itemsA[i], true);
            const bucket = bBuckets.get(sig);
            if (bucket && bucket.length > 0) {
              const j = bucket.shift();
              matchedA[i] = j;
              matchedB[j] = true;
            }
          }

          const unmatchedA = [];
          const unmatchedB = [];
          for (let i = 0; i < itemsA.length; i++) {
            if (matchedA[i] === -1) unmatchedA.push(i);
          }
          for (let j = 0; j < itemsB.length; j++) {
            if (!matchedB[j]) unmatchedB.push(j);
          }

          // Emit matched (equal) elements in A's order
          for (let i = 0; i < itemsA.length; i++) {
            if (matchedA[i] !== -1) {
              const j = matchedA[i];
              const childPath = path + "[" + i + "]";
              children.push(
                diffNode(itemsA[i], itemsB[j], childPath, path, i, true)
              );
            }
          }

          // Recursively diff remaining unmatched items paired in order
          const pairCount = Math.max(unmatchedA.length, unmatchedB.length);
          for (let k = 0; k < pairCount; k++) {
            const idxA = k < unmatchedA.length ? unmatchedA[k] : -1;
            const idxB = k < unmatchedB.length ? unmatchedB[k] : -1;
            const displayIdx = idxA !== -1 ? idxA : idxB;
            const childPath = path + "[" + displayIdx + "]";
            const childDiff = diffNode(
              idxA !== -1 ? itemsA[idxA] : null,
              idxB !== -1 ? itemsB[idxB] : null,
              childPath,
              path,
              displayIdx,
              true
            );
            diffCount += childDiff.diffCount;
            children.push(childDiff);
          }
        }

        return {
          kind: diffCount > 0 ? "container_changed" : "equal",
          path: path,
          key: key,
          isIndex: isIndex,
          left: nodeA,
          right: nodeB,
          leftStart: leftStart,
          rightStart: rightStart,
          typeChanged: false,
          children: children,
          diffCount: diffCount,
        };
      }

      if (primitivesEqual(nodeA, nodeB)) {
        return {
          kind: "equal",
          path: path,
          key: key,
          isIndex: isIndex,
          left: nodeA,
          right: nodeB,
          leftStart: leftStart,
          rightStart: rightStart,
          typeChanged: false,
          children: [],
          diffCount: 0,
        };
      }

      recordChange({
        type: "changed",
        path: path,
        parentPath: parentPath,
        key: key,
        isIndex: isIndex,
        left: nodeA,
        right: nodeB,
        leftStart: leftStart,
        rightStart: rightStart,
        typeChanged: false,
      });

      return {
        kind: "changed",
        path: path,
        key: key,
        isIndex: isIndex,
        left: nodeA,
        right: nodeB,
        leftStart: leftStart,
        rightStart: rightStart,
        typeChanged: false,
        children: [],
        diffCount: 1,
      };
    }

    const tree = diffNode(astA, astB, "$", null, null, false);

    return {
      equal: changes.length === 0,
      tree: tree,
      changes: changes,
      summary: summary,
    };
  }

  return {
    parseJson: parseJson,
    parseJsonOrObject: parseJsonOrObject,
    serializeJson: serializeJson,
    highlightJson: highlightJson,
    diffJson: diffJson,
    canonicalNumber: canonicalNumber,
    nodeTypeLabel: nodeTypeLabel,
    joinPath: joinPath,
    MAX_LINE_NUMBER: MAX_LINE_NUMBER,
  };
});
