/* ============================================================
   Develop Kit — application UI
   ============================================================ */

(function () {
  "use strict";

  const Core = window.DevelopKitCore || window.JSONCodeCore;

  if (!Core) {
    console.error("Develop Kit: core script failed to load.");
    return;
  }

  const SAMPLE_JSON = `{
  "project": "Develop Kit",
  "tagline": "清爽、离线的开发工具箱",
  "version": "1.0.0",
  "features": [
    "格式化与压缩",
    "语法校验和行列定位",
    "树形结构浏览",
    "大整数精度保留"
  ],
  "settings": {
    "theme": "auto",
    "indent": 2,
    "sortKeys": false,
    "telemetry": null
  },
  "stats": {
    "stars": 1280,
    "forks": 96,
    "rating": 4.9
  },
  "maintainers": [
    {
      "name": "Lin",
      "role": "design",
      "active": true
    },
    {
      "name": "Chen",
      "role": "engineering",
      "active": true
    }
  ],
  "largeNumber": 900719925474099312345,
  "released": "2026-10-26T10:30:00+08:00",
  "license": "MIT"
}`;

  const DIFF_SAMPLE_A = `{
  "service": "order-api",
  "version": 1,
  "legacyMode": true,
  "config": {
    "timeout": 3000,
    "theme": "light",
    "retries": 2,
    "cache": {
      "enabled": true,
      "ttl": 60,
      "provider": "memory"
    }
  },
  "tags": ["stable", "v1", "public"],
  "maintainers": [
    { "name": "Lin", "role": "owner", "active": true },
    { "name": "Chen", "role": "developer", "active": true }
  ],
  "traceId": 900719925474099312345
}`;

  const DIFF_SAMPLE_B = `{
  service: 'order-api',
  version: '2.0',
  releaseChannel: 'canary',
  config: {
    theme: 'dark',
    retries: 3,
    cache: {
      enabled: true,
      ttl: 120,
      region: 'cn-east',
    },
  },
  tags: ['stable', 'v2', 'public', 'edge'],
  maintainers: [
    { name: 'Lin', role: 'owner', active: true },
    { name: 'Chen', role: 'maintainer', active: true, onCall: true },
  ],
  traceId: 900719925474099312346,
}`;

  const STORAGE_KEYS = {
    theme: "devkit.theme",
    indent: "devkit.indent",
    sort: "devkit.sort",
    split: "devkit.split",
    view: "devkit.view",
    diffSplit: "devkit.diffSplit",
  };

  const LIVE_VALIDATE_LIMIT = 2 * 1024 * 1024;
  const AUTO_FORMAT_LIMIT = 8 * 1024 * 1024;
  const AUTO_FORMAT_DELAY = 200;
  const AUTO_DIFF_DELAY = 240;
  const MAX_FILE_SIZE = 40 * 1024 * 1024;
  const HIGHLIGHT_MAX_CHARS = 900000;
  const HIGHLIGHT_MAX_LINES = 15000;
  const TREE_CHILD_LIMIT = 200;
  const TREE_AUTO_EXPAND_LIMIT = 400;
  const DIFF_LIST_PAGE_SIZE = 150;

  const SVG_NS = "http://www.w3.org/2000/svg";
  const isMac = /Mac|iPhone|iPad|iPod/.test(
    navigator.platform || navigator.userAgent
  );

  const dom = {
    html: document.documentElement,
    themeMeta: document.querySelector('meta[name="theme-color"]'),
    workspace: document.getElementById("workspace"),
    resizer: document.getElementById("resizer"),

    navFormatBtn: document.getElementById("navFormatBtn"),
    navDiffBtn: document.getElementById("navDiffBtn"),
    navDiffBadge: document.getElementById("navDiffBadge"),
    formatActions: document.getElementById("formatActions"),
    diffActions: document.getElementById("diffActions"),

    input: document.getElementById("input"),
    inputGutter: document.getElementById("inputGutter"),
    positionText: document.getElementById("positionText"),
    charCount: document.getElementById("charCount"),
    inputHint: document.getElementById("inputHint"),
    inputPane: document.querySelector("#workspace .input-pane"),
    paneTitle: document.querySelector("#workspace .input-pane .pane-title"),

    formatBtn: document.getElementById("formatBtn"),
    minifyBtn: document.getElementById("minifyBtn"),
    validateBtn: document.getElementById("validateBtn"),
    themeBtn: document.getElementById("themeBtn"),
    openBtn: document.getElementById("openBtn"),
    sampleBtn: document.getElementById("sampleBtn"),
    clearBtn: document.getElementById("clearBtn"),

    resultTab: document.getElementById("resultTab"),
    treeTab: document.getElementById("treeTab"),
    emptyState: document.getElementById("emptyState"),
    emptyTitle: document.querySelector("#emptyState h2"),
    emptyText: document.querySelector("#emptyState p"),
    emptySampleBtn: document.getElementById("emptySampleBtn"),
    errorView: document.getElementById("errorView"),
    resultPanel: document.getElementById("resultPanel"),
    treePanel: document.getElementById("treePanel"),
    staleBadge: document.getElementById("staleBadge"),
    resultMode: document.getElementById("resultMode"),
    copyBtn: document.getElementById("copyBtn"),
    downloadBtn: document.getElementById("downloadBtn"),

    warningNotice: document.getElementById("warningNotice"),
    warningText: document.getElementById("warningText"),
    codeScroll: document.getElementById("codeScroll"),
    outputGutter: document.getElementById("outputGutter"),
    outputCode: document.getElementById("outputCode"),
    resultStats: document.getElementById("resultStats"),

    indentSelect: document.getElementById("indentSelect"),
    sortBtn: document.getElementById("sortBtn"),

    treeSearch: document.getElementById("treeSearch"),
    treeMatch: document.getElementById("treeMatch"),
    treeScroll: document.getElementById("treeScroll"),
    treeRoot: document.getElementById("treeRoot"),
    treeNoMatch: document.getElementById("treeNoMatch"),
    expandAllBtn: document.getElementById("expandAllBtn"),
    collapseAllBtn: document.getElementById("collapseAllBtn"),

    statusPill: document.getElementById("statusPill"),
    statusText: document.getElementById("statusText"),
    formatKbd: document.getElementById("formatKbd"),
    hintFormat: document.getElementById("hintFormat"),
    hintMinify: document.getElementById("hintMinify"),
    hintOpen: document.getElementById("hintOpen"),
    formatStatusHints: document.getElementById("formatStatusHints"),
    diffStatusHints: document.getElementById("diffStatusHints"),
    hintDiffRun: document.getElementById("hintDiffRun"),
    hintDiffSwap: document.getElementById("hintDiffSwap"),

    /* Diff workspace DOM */
    diffWorkspace: document.getElementById("diffWorkspace"),
    diffInputs: document.getElementById("diffInputs"),
    diffResizer: document.getElementById("diffResizer"),
    diffResultPane: document.getElementById("diffResultPane"),

    diffSwapBtn: document.getElementById("diffSwapBtn"),
    diffSampleBtn: document.getElementById("diffSampleBtn"),
    diffRunBtn: document.getElementById("diffRunBtn"),
    diffRunKbd: document.getElementById("diffRunKbd"),

    diffPaneA: document.getElementById("diffPaneA"),
    diffTitleA: document.getElementById("diffTitleA"),
    diffFormatChipA: document.getElementById("diffFormatChipA"),
    diffOpenABtn: document.getElementById("diffOpenABtn"),
    diffFormatABtn: document.getElementById("diffFormatABtn"),
    diffClearABtn: document.getElementById("diffClearABtn"),
    diffGutterA: document.getElementById("diffGutterA"),
    diffInputA: document.getElementById("diffInputA"),
    diffPosA: document.getElementById("diffPosA"),
    diffCharCountA: document.getElementById("diffCharCountA"),
    diffHintA: document.getElementById("diffHintA"),

    diffPaneB: document.getElementById("diffPaneB"),
    diffTitleB: document.getElementById("diffTitleB"),
    diffFormatChipB: document.getElementById("diffFormatChipB"),
    diffOpenBBtn: document.getElementById("diffOpenBBtn"),
    diffFormatBBtn: document.getElementById("diffFormatBBtn"),
    diffClearBBtn: document.getElementById("diffClearBBtn"),
    diffGutterB: document.getElementById("diffGutterB"),
    diffInputB: document.getElementById("diffInputB"),
    diffPosB: document.getElementById("diffPosB"),
    diffCharCountB: document.getElementById("diffCharCountB"),
    diffHintB: document.getElementById("diffHintB"),

    diffTreeTab: document.getElementById("diffTreeTab"),
    diffListTab: document.getElementById("diffListTab"),
    diffSummaryBar: document.getElementById("diffSummaryBar"),
    diffCopyReportBtn: document.getElementById("diffCopyReportBtn"),
    diffToggleExpandBtn: document.getElementById("diffToggleExpandBtn"),
    diffToggleExpandLabel: document.getElementById("diffToggleExpandLabel"),

    diffEmptyState: document.getElementById("diffEmptyState"),
    diffEmptyTitle: document.getElementById("diffEmptyTitle"),
    diffEmptyText: document.getElementById("diffEmptyText"),
    diffEmptySampleBtn: document.getElementById("diffEmptySampleBtn"),
    diffErrorView: document.getElementById("diffErrorView"),
    diffEqualBanner: document.getElementById("diffEqualBanner"),

    diffTreePanel: document.getElementById("diffTreePanel"),
    diffTreeSearch: document.getElementById("diffTreeSearch"),
    diffTreeMatch: document.getElementById("diffTreeMatch"),
    diffExpandAllBtn: document.getElementById("diffExpandAllBtn"),
    diffCollapseAllBtn: document.getElementById("diffCollapseAllBtn"),
    diffTreeScroll: document.getElementById("diffTreeScroll"),
    diffTreeRoot: document.getElementById("diffTreeRoot"),
    diffTreeNoMatch: document.getElementById("diffTreeNoMatch"),

    diffListPanel: document.getElementById("diffListPanel"),
    diffFilterBar: document.getElementById("diffFilterBar"),
    diffListSearch: document.getElementById("diffListSearch"),
    diffListMatch: document.getElementById("diffListMatch"),
    diffListScroll: document.getElementById("diffListScroll"),
    diffListRoot: document.getElementById("diffListRoot"),
    diffListNoMatch: document.getElementById("diffListNoMatch"),

    diffResultStats: document.getElementById("diffResultStats"),
    diffOnlyChangesBtn: document.getElementById("diffOnlyChangesBtn"),
    diffIgnoreOrderBtn: document.getElementById("diffIgnoreOrderBtn"),
    diffSortKeysBtn: document.getElementById("diffSortKeysBtn"),

    fileInput: document.getElementById("fileInput"),
    dropOverlay: document.getElementById("dropOverlay"),
    toastRegion: document.getElementById("toastRegion"),
  };

  const state = {
    activeView: "format", // format | diff

    mode: "formatted",
    view: "empty", // empty | result | error
    activeTab: "result",

    ast: null,
    stats: null,
    warnings: [],
    error: null,

    resultText: "",
    resultHTML: null,
    resultLines: 0,
    resultBytes: 0,
    lastFormattedText: null,
    stale: false,

    indent: "2",
    sortKeys: false,
    split: 50,
    fileName: null,

    expanded: new Set(["$"]),
    fullPaths: new Set(),
    treeSearch: "",

    live: {
      status: "empty",
      stats: null,
      warnings: [],
      error: null,
    },

    validateTimer: null,
    autoFormatTimer: null,
    treeTimer: null,
    dragDepth: 0,
    dragState: null,

    diff: {
      view: "empty", // empty | result | error
      activeTab: "tree", // tree | list
      filter: "all", // all | added | removed | changed
      onlyChanges: true,
      ignoreArrayOrder: false,
      sortKeys: false,
      resultExpanded: false,
      split: 44,

      fileNameA: null,
      fileNameB: null,
      fileTarget: null, // null | "a" | "b"

      sideA: { status: "empty", format: null, error: null, ast: null, stats: null, warnings: [] },
      sideB: { status: "empty", format: null, error: null, ast: null, stats: null, warnings: [] },

      result: null,
      expanded: new Set(["$"]),
      fullPaths: new Set(),
      treeSearch: "",
      listSearch: "",
      listLimit: DIFF_LIST_PAGE_SIZE,

      autoTimer: null,
      treeSearchTimer: null,
      listSearchTimer: null,
      dragState: null,
      lastGutterA: -1,
      lastGutterB: -1,
    },
  };

  let lastGutterLineCount = -1;
  const lineNumberCache = new Map();

  /* ============================================================
     Small utilities
     ============================================================ */

  function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  }

  function createIcon(id, className) {
    const svg = document.createElementNS(SVG_NS, "svg");
    svg.setAttribute("class", className || "icon");
    svg.setAttribute("aria-hidden", "true");
    const use = document.createElementNS(SVG_NS, "use");
    use.setAttribute("href", "#" + id);
    svg.appendChild(use);
    return svg;
  }

  function clamp(value, min, max) {
    return Math.min(Math.max(value, min), max);
  }

  const numberFormatter = new Intl.NumberFormat("zh-CN");

  function formatNumber(value) {
    return numberFormatter.format(value);
  }

  function formatBytes(bytes) {
    if (!bytes) return "0 B";
    if (bytes < 1024) return bytes + " B";
    if (bytes < 1024 * 1024) {
      const value = bytes / 1024;
      return (value >= 10 ? value.toFixed(0) : value.toFixed(1)) + " KB";
    }
    const value = bytes / (1024 * 1024);
    return (value >= 10 ? value.toFixed(0) : value.toFixed(1)) + " MB";
  }

  function utf8Size(text) {
    if (typeof TextEncoder !== "undefined") {
      return new TextEncoder().encode(text).length;
    }
    return new Blob([text]).size;
  }

  function countLines(text) {
    if (!text) return 1;
    let lines = 1;
    for (let i = 0; i < text.length; i++) {
      if (text.charCodeAt(i) === 10) lines++;
    }
    return lines;
  }

  function getLineNumbers(count) {
    if (count > 50000) return "…";
    const cached = lineNumberCache.get(count);
    if (cached !== undefined) return cached;
    const numbers = new Array(count);
    for (let i = 0; i < count; i++) numbers[i] = i + 1;
    const result = numbers.join("\n");
    if (lineNumberCache.size > 4) lineNumberCache.clear();
    lineNumberCache.set(count, result);
    return result;
  }

  function indexToPosition(text, index) {
    const safeIndex = clamp(index, 0, text.length);
    let line = 1;
    let lineStart = 0;
    for (let i = 0; i < safeIndex; i++) {
      if (text.charCodeAt(i) === 10) {
        line++;
        lineStart = i + 1;
      }
    }
    return {
      line: line,
      column: safeIndex - lineStart + 1,
      lineStart: lineStart,
      index: safeIndex,
    };
  }

  function expandTabs(text) {
    return text.replace(/\t/g, "  ");
  }

  function syncInputGutter() {
    dom.inputGutter.scrollTop = dom.input.scrollTop;
  }

  function updateCaretPosition() {
    const position = indexToPosition(dom.input.value, dom.input.selectionStart);
    dom.positionText.textContent =
      "第 " + position.line + " 行，第 " + position.column + " 列";
  }

  function updateEditorMetrics() {
    const value = dom.input.value;
    const lines = countLines(value);

    if (lines !== lastGutterLineCount) {
      dom.inputGutter.textContent = getLineNumbers(lines);
      lastGutterLineCount = lines;
    }

    dom.charCount.textContent = formatNumber(value.length) + " 字符";
    dom.clearBtn.disabled = value.length === 0;
    updateCaretPosition();
    syncInputGutter();
  }

  function storageGet(key) {
    try {
      const value = window.localStorage.getItem(key);
      if (value !== null) return value;
      if (key.indexOf("devkit.") === 0) {
        return window.localStorage.getItem("jsoncode." + key.slice(7));
      }
      return null;
    } catch (error) {
      return null;
    }
  }

  function storageSet(key, value) {
    try {
      window.localStorage.setItem(key, value);
    } catch (error) {
      /* Local storage can be blocked; preferences are not essential. */
    }
  }

  function normalizeParseError(error, text) {
    const index =
      error && typeof error.index === "number" ? error.index : 0;
    return {
      message:
        error && error.message ? error.message : "无法解析这段 JSON",
      hint: error && error.hint ? error.hint : "",
      index: clamp(index, 0, text.length),
      text: text,
    };
  }

  /* ============================================================
     Theme, preferences, layout
     ============================================================ */

  function getInitialTheme() {
    const stored = storageGet(STORAGE_KEYS.theme);
    if (stored === "light" || stored === "dark") return stored;
    return window.matchMedia &&
      window.matchMedia("(prefers-color-scheme: dark)").matches
      ? "dark"
      : "light";
  }

  function applyTheme(theme, persist) {
    dom.html.dataset.theme = theme;
    if (dom.themeMeta) {
      dom.themeMeta.setAttribute(
        "content",
        theme === "dark" ? "#0e100f" : "#f3f1ea"
      );
    }
    if (dom.themeBtn) {
      dom.themeBtn.setAttribute(
        "aria-label",
        theme === "dark" ? "切换到浅色主题" : "切换到深色主题"
      );
      dom.themeBtn.title =
        theme === "dark" ? "切换到浅色主题" : "切换到深色主题";
    }
    if (persist) storageSet(STORAGE_KEYS.theme, theme);
  }

  function toggleTheme() {
    applyTheme(
      dom.html.dataset.theme === "dark" ? "light" : "dark",
      true
    );
  }

  function applySplit(percent, persist) {
    const safe = clamp(percent, 28, 72);
    state.split = safe;
    dom.workspace.style.gridTemplateColumns =
      "minmax(0, " +
      safe +
      "fr) 12px minmax(0, " +
      (100 - safe) +
      "fr)";
    dom.resizer.setAttribute("aria-valuemin", "28");
    dom.resizer.setAttribute("aria-valuemax", "72");
    dom.resizer.setAttribute("aria-valuenow", String(Math.round(safe)));
    if (persist) storageSet(STORAGE_KEYS.split, String(safe));
  }

  function applyDiffSplit(percent, persist) {
    const safe = clamp(percent, 22, 72);
    state.diff.split = safe;
    dom.diffWorkspace.style.gridTemplateRows =
      "minmax(120px, " +
      safe +
      "fr) 12px minmax(160px, " +
      (100 - safe) +
      "fr)";
    dom.diffResizer.setAttribute("aria-valuemin", "22");
    dom.diffResizer.setAttribute("aria-valuemax", "72");
    dom.diffResizer.setAttribute("aria-valuenow", String(Math.round(safe)));
    if (persist) storageSet(STORAGE_KEYS.diffSplit, String(safe));
  }

  function loadPreferences() {
    const indent = storageGet(STORAGE_KEYS.indent);
    if (indent === "2" || indent === "4" || indent === "tab") {
      state.indent = indent;
    }
    dom.indentSelect.value = state.indent;

    state.sortKeys = storageGet(STORAGE_KEYS.sort) === "1";
    updateSortButton();

    const rawSplit = parseFloat(storageGet(STORAGE_KEYS.split));
    if (!isNaN(rawSplit)) applySplit(rawSplit, false);
    else applySplit(50, false);

    const rawDiffSplit = parseFloat(storageGet(STORAGE_KEYS.diffSplit));
    if (!isNaN(rawDiffSplit)) applyDiffSplit(rawDiffSplit, false);
    else applyDiffSplit(44, false);

    applyTheme(getInitialTheme(), false);
  }

  function updateSortButton() {
    dom.sortBtn.setAttribute(
      "aria-pressed",
      state.sortKeys ? "true" : "false"
    );
    dom.sortBtn.title = state.sortKeys
      ? "当前按键名排序，点击恢复原始顺序"
      : "按键名 A → Z 排序";
  }

  function getIndentUnit() {
    if (state.indent === "tab") return "\t";
    return " ".repeat(Number(state.indent) || 2);
  }

  function updateShortcutLabels() {
    const mod = isMac ? "⌘" : "Ctrl";
    dom.formatKbd.textContent = isMac ? "⌘↵" : "Ctrl ↵";
    dom.hintFormat.textContent = isMac ? "⌘↵" : "Ctrl ↵";
    dom.hintMinify.textContent = isMac ? "⌘⇧M" : "Ctrl Shift M";
    if (dom.hintOpen) dom.hintOpen.textContent = isMac ? "⌘O" : "Ctrl O";

    if (dom.diffRunKbd) dom.diffRunKbd.textContent = isMac ? "⌘↵" : "Ctrl ↵";
    if (dom.hintDiffRun) dom.hintDiffRun.textContent = isMac ? "⌘↵" : "Ctrl ↵";
    if (dom.hintDiffSwap) dom.hintDiffSwap.textContent = isMac ? "⌘⇧X" : "Ctrl Shift X";

    dom.formatBtn.title = "格式化 JSON（" + mod + " + Enter）";
    dom.minifyBtn.title = "压缩为一行（" + mod + " + Shift + M）";
    dom.openBtn.title = "打开本地 JSON 文件（" + mod + " + O）";
    dom.diffRunBtn.title = "开始递归对比（" + mod + " + Enter）";
    dom.diffSwapBtn.title = "交换对象 A 与对象 B（" + mod + " + Shift + X）";

    dom.input.placeholder =
      "{\n" +
      '  "提示": "在这里粘贴 JSON",\n' +
      '  "快捷键": "' +
      mod +
      ' + Enter 格式化",\n' +
      '  "自动格式化": "输入后 ' +
      AUTO_FORMAT_DELAY +
      'ms 更新"\n' +
      "}";
  }

  /* ============================================================
     Status bar
     ============================================================ */

  const EMPTY_STATE_COPY = {
    title: "把 JSON 放进来",
    text: "在左侧粘贴、拖入文件，或载入示例。格式化、校验和结构浏览都会即时更新。",
  };

  function updateEmptyStateCopy() {
    if (!dom.emptyTitle || !dom.emptyText) return;

    const hasText = dom.input.value.trim().length > 0;
    const status = state.live.status;

    if (!hasText) {
      dom.emptyTitle.textContent = EMPTY_STATE_COPY.title;
      dom.emptyText.textContent = EMPTY_STATE_COPY.text;
      return;
    }

    if (status === "checking") {
      return;
    }

    if (status === "valid") {
      dom.emptyTitle.textContent = "JSON 已就绪";
      dom.emptyText.textContent =
        "语法检查通过，格式化结果会自动更新。也可以点击“格式化”，或按 " +
        (isMac ? "⌘ + Enter" : "Ctrl + Enter") +
        " 立即生成。";
    } else if (status === "invalid") {
      dom.emptyTitle.textContent = "JSON 还有语法错误";
      dom.emptyText.textContent =
        "底部状态栏会显示具体位置。点击“格式化”可以查看完整的错误上下文。";
    } else if (status === "skipped") {
      dom.emptyTitle.textContent = "内容较大";
      dom.emptyText.textContent =
        "已暂停自动校验。点击“格式化”开始处理这份 JSON。";
    } else {
      dom.emptyTitle.textContent = EMPTY_STATE_COPY.title;
      dom.emptyText.textContent = EMPTY_STATE_COPY.text;
    }
  }

  function updateStatus() {
    const live = state.live;
    let label = "等待输入";
    let tone = "empty";
    let title = "";

    if (live.status === "checking") {
      label = "正在校验…";
      tone = "checking";
    } else if (live.status === "valid") {
      const duplicates =
        live.warnings && live.warnings.length ? live.warnings.length : 0;
      if (duplicates > 0) {
        label =
          "JSON 有效 · " + formatNumber(duplicates) + " 个重复键";
        tone = "warning";
        title = "输入是有效 JSON，但存在重复键。点击查看重复位置。";
      } else {
        label =
          "JSON 有效 · " +
          formatNumber(live.stats ? live.stats.nodes : 0) +
          " 个节点";
        tone = "valid";
        title = "JSON 语法正确";
      }
    } else if (live.status === "invalid" && live.error) {
      const position = indexToPosition(
        live.error.text || dom.input.value,
        live.error.index
      );
      label =
        "第 " +
        position.line +
        " 行，第 " +
        position.column +
        " 列 · " +
        live.error.message;
      tone = "invalid";
      title = live.error.message + "，点击定位到错误";
    } else if (live.status === "skipped") {
      label = "内容较大 · 点击“格式化”校验";
      tone = "empty";
      title = "已暂停自动校验，手动格式化仍可处理";
    }

    if (state.activeView === "format") {
      dom.statusPill.dataset.state = tone;
      dom.statusText.textContent = label;
      dom.statusPill.title = title || label;
    }

    dom.paneTitle.classList.toggle(
      "is-valid",
      tone === "valid" || tone === "warning"
    );
    dom.paneTitle.classList.toggle("is-invalid", tone === "invalid");
    dom.paneTitle.classList.toggle("is-warning", tone === "warning");
    updateEmptyStateCopy();
  }

  function scheduleValidation(delay) {
    if (state.validateTimer) {
      clearTimeout(state.validateTimer);
      state.validateTimer = null;
    }

    const text = dom.input.value;

    if (!text.trim()) {
      state.live = {
        status: "empty",
        stats: null,
        warnings: [],
        error: null,
      };
      if (state.view === "error") {
        clearOutputData();
        state.view = "empty";
        state.error = null;
        updateChrome();
      }
      updateStatus();
      return;
    }

    if (text.length > LIVE_VALIDATE_LIMIT) {
      state.live = {
        status: "skipped",
        stats: null,
        warnings: [],
        error: null,
      };
      updateStatus();
      return;
    }

    state.live = {
      status: "checking",
      stats: null,
      warnings: [],
      error: null,
    };
    updateStatus();

    state.validateTimer = setTimeout(
      runLiveValidation,
      typeof delay === "number" ? delay : 260
    );
  }

  function runLiveValidation() {
    state.validateTimer = null;
    const text = dom.input.value;

    if (!text.trim()) {
      state.live = {
        status: "empty",
        stats: null,
        warnings: [],
        error: null,
      };
      updateStatus();
      return;
    }

    try {
      const parsed = Core.parseJson(text);
      state.live = {
        status: "valid",
        stats: parsed.stats,
        warnings: parsed.warnings,
        error: null,
      };

      if (state.view === "error") {
        clearOutputData();
        state.view = "empty";
        state.error = null;
        updateChrome();
      }
    } catch (error) {
      state.live = {
        status: "invalid",
        stats: null,
        warnings: [],
        error: normalizeParseError(error, text),
      };

      if (state.view === "error") {
        state.error = state.live.error;
        renderError(state.error);
        updateChrome();
      }
    }

    updateStatus();
  }

  function cancelValidation() {
    if (state.validateTimer) {
      clearTimeout(state.validateTimer);
      state.validateTimer = null;
    }
  }

  function cancelAutoFormat() {
    if (state.autoFormatTimer) {
      clearTimeout(state.autoFormatTimer);
      state.autoFormatTimer = null;
    }
  }

  function scheduleAutoFormat() {
    cancelAutoFormat();

    if (dom.input.value.length > AUTO_FORMAT_LIMIT) return;

    state.autoFormatTimer = setTimeout(runAutoFormat, AUTO_FORMAT_DELAY);
  }

  function runAutoFormat() {
    state.autoFormatTimer = null;
    const text = dom.input.value;

    if (!text.trim()) {
      cancelValidation();
      state.live = {
        status: "empty",
        stats: null,
        warnings: [],
        error: null,
      };

      if (state.view !== "empty") {
        clearOutputData();
        state.view = "empty";
        state.activeTab = "result";
        updateChrome();
      }

      updateStatus();
      return;
    }

    if (text.length > AUTO_FORMAT_LIMIT) return;

    processJson("formatted", {
      quiet: true,
      auto: true,
      preserveScroll: true,
    });
  }

  /* ============================================================
     Output state and rendering
     ============================================================ */

  function createOutputData(ast, mode) {
    const minify = mode === "minified";
    const indentUnit = getIndentUnit();
    const text = Core.serializeJson(ast, {
      indentUnit: indentUnit,
      minify: minify,
      sortKeys: state.sortKeys,
    });
    const lines = countLines(text);
    const bytes = utf8Size(text);
    const canHighlight =
      text.length <= HIGHLIGHT_MAX_CHARS && lines <= HIGHLIGHT_MAX_LINES;

    return {
      text: text,
      lines: lines,
      bytes: bytes,
      html: canHighlight
        ? Core.highlightJson(ast, {
            indentUnit: indentUnit,
            minify: minify,
            sortKeys: state.sortKeys,
          })
        : null,
    };
  }

  function updateResultStats() {
    if (state.view !== "result" || !state.resultText) {
      return;
    }

    const parts = [
      "<strong>" + formatNumber(state.resultLines) + "</strong> 行",
      formatBytes(state.resultBytes),
      "<strong>" +
        formatNumber(state.stats ? state.stats.nodes : 0) +
        "</strong> 个节点",
      "深度 " + (state.stats ? state.stats.depth : 0),
    ];

    if (state.resultHTML === null) {
      parts.push("纯文本模式");
    }

    dom.resultStats.innerHTML = parts.join(" · ");
    dom.resultStats.title =
      "结果：" +
      formatNumber(state.resultLines) +
      " 行，" +
      formatBytes(state.resultBytes) +
      "，输入 " +
      formatNumber(dom.input.value.length) +
      " 字符";
  }

  function renderWarnings() {
    const warnings = state.warnings;
    if (!warnings.length) {
      dom.warningNotice.hidden = true;
      dom.warningText.textContent = "";
      return;
    }

    dom.warningNotice.hidden = false;
    dom.warningText.textContent = "";

    const lead = el("span");
    lead.textContent =
      "发现 " +
      formatNumber(warnings.length) +
      " 个重复键。格式化会完整保留，但大多数解析器只会采用最后一个值。";
    dom.warningText.appendChild(lead);

    const pathRow = el("div", "notice-paths");
    pathRow.appendChild(document.createTextNode("重复位置："));

    warnings.slice(0, 3).forEach(function (warning, index) {
      if (index > 0) pathRow.appendChild(document.createTextNode("、"));
      pathRow.appendChild(el("code", null, warning.path));
    });

    if (warnings.length > 3) {
      pathRow.appendChild(
        document.createTextNode(
          " 等 " + formatNumber(warnings.length) + " 处"
        )
      );
    }

    dom.warningText.appendChild(pathRow);
  }

  function renderOutput(options) {
    const opts = options || {};
    const preserveScroll = !!opts.preserveScroll;

    dom.warningNotice.hidden = true;
    dom.warningText.textContent = "";
    renderWarnings();

    if (state.resultHTML !== null) {
      dom.outputCode.innerHTML = state.resultHTML;
    } else {
      dom.outputCode.textContent = state.resultText;
    }

    if (state.resultLines <= 50000) {
      dom.outputGutter.style.display = "";
      dom.outputGutter.textContent = getLineNumbers(state.resultLines);
    } else {
      dom.outputGutter.style.display = "none";
      dom.outputGutter.textContent = "";
    }

    if (!preserveScroll) {
      dom.codeScroll.scrollTop = 0;
      dom.codeScroll.scrollLeft = 0;
    }

    updateResultStats();
    updateChrome();

    if (
      opts.animate &&
      dom.outputCode.animate &&
      !window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      dom.outputCode.animate(
        [
          { opacity: 0.35, transform: "translateY(1px)" },
          { opacity: 1, transform: "translateY(0)" },
        ],
        { duration: 190, easing: "ease-out" }
      );
    }
  }

  function cancelTreeSearchTimer() {
    if (state.treeTimer) {
      clearTimeout(state.treeTimer);
      state.treeTimer = null;
    }
  }

  function clearOutputDom() {
    dom.outputCode.textContent = "";
    dom.outputGutter.textContent = "";
    dom.outputGutter.style.display = "";
    dom.warningNotice.hidden = true;
    dom.warningText.textContent = "";
    dom.errorView.textContent = "";
    dom.errorView.hidden = true;
  }

  function clearOutputData() {
    cancelTreeSearchTimer();
    state.ast = null;
    state.stats = null;
    state.warnings = [];
    state.error = null;
    state.resultText = "";
    state.resultHTML = null;
    state.resultLines = 0;
    state.resultBytes = 0;
    state.lastFormattedText = null;
    state.stale = false;
    state.expanded = new Set(["$"]);
    state.fullPaths = new Set();
    state.treeSearch = "";
    dom.treeSearch.value = "";
    dom.treeMatch.hidden = true;
    dom.treeNoMatch.hidden = true;
    dom.treeRoot.textContent = "";
    clearOutputDom();
  }

  function rebuildOutput() {
    if (state.view !== "result" || !state.ast) return;

    const output = createOutputData(state.ast, state.mode);
    state.resultText = output.text;
    state.resultLines = output.lines;
    state.resultBytes = output.bytes;
    state.resultHTML = output.html;

    renderOutput({ preserveScroll: true, animate: false });
    updateChrome();

    if (state.activeTab === "tree") {
      renderTree({ preserveScroll: true });
    }
  }

  /* ============================================================
     Error view
     ============================================================ */

  function focusInputAt(index) {
    const safeIndex = clamp(index, 0, dom.input.value.length);
    const position = indexToPosition(dom.input.value, safeIndex);
    const lineHeight =
      parseFloat(window.getComputedStyle(dom.input).lineHeight) || 24;

    dom.input.focus({ preventScroll: true });
    dom.input.setSelectionRange(
      safeIndex,
      Math.min(safeIndex + 1, dom.input.value.length)
    );

    const top =
      (position.line - 1) * lineHeight -
      dom.input.clientHeight / 2 +
      lineHeight;
    dom.input.scrollTop = Math.max(0, top);
    syncInputGutter();
    updateCaretPosition();
  }

  function buildErrorSnippet(error, position) {
    const text = error.text || "";
    const lines = text.split("\n");
    const activeLine = clamp(position.line - 1, 0, lines.length - 1);
    const start = Math.max(0, activeLine - 2);
    const end = Math.min(lines.length - 1, activeLine + 2);
    const wrapper = el("div", "error-snippet");

    for (let i = start; i <= end; i++) {
      let raw = lines[i];
      if (raw.endsWith("\r")) raw = raw.slice(0, -1);

      const row = el(
        "div",
        "snippet-line" + (i === activeLine ? " is-error" : "")
      );
      row.appendChild(el("span", "snippet-ln", String(i + 1)));
      const code = el("span", "snippet-code");

      if (i === activeLine) {
        const offset = clamp(position.column - 1, 0, raw.length);
        const before = expandTabs(raw.slice(0, offset));
        const rawChar = raw.slice(offset, offset + 1);
        const hitChar =
          rawChar === "\t" ? "  " : rawChar === "" ? " " : rawChar;
        const after = expandTabs(raw.slice(offset + rawChar.length));

        code.appendChild(document.createTextNode(before));
        const hit = el("span", "snippet-hit", hitChar);
        code.appendChild(hit);
        code.appendChild(document.createTextNode(after));
      } else {
        code.textContent = expandTabs(raw);
      }

      row.appendChild(code);
      wrapper.appendChild(row);

      if (i === activeLine) {
        const caret = el("div", "snippet-caret");
        caret.appendChild(el("span", "snippet-ln", ""));
        const caretCode = el("span", "snippet-code");
        const offset = clamp(position.column - 1, 0, raw.length);
        caretCode.textContent =
          expandTabs(raw.slice(0, offset)).replace(/./g, " ") + "^";
        caret.appendChild(caretCode);
        wrapper.appendChild(caret);
      }
    }

    return wrapper;
  }

  function renderError(error) {
    dom.errorView.textContent = "";
    const position = indexToPosition(error.text || "", error.index);
    const head = el("div", "error-head");

    const iconWrap = el("div", "error-icon");
    iconWrap.appendChild(createIcon("i-x-circle"));
    head.appendChild(iconWrap);

    const titleWrap = el("div");
    titleWrap.appendChild(el("div", "error-kicker", "JSON 语法错误"));
    titleWrap.appendChild(el("h2", "error-title", error.message));
    head.appendChild(titleWrap);

    const location = el("div", "error-location");
    location.appendChild(
      el("span", "location-pill", "第 " + position.line + " 行")
    );
    location.appendChild(
      el("span", "location-pill", "第 " + position.column + " 列")
    );
    location.appendChild(
      el(
        "span",
        "location-pill",
        "字符偏移 " + formatNumber(error.index)
      )
    );
    location.appendChild(
      el("span", null, "错误附近的内容在下方标出")
    );

    const snippet = buildErrorSnippet(error, position);

    const actions = el("div", "error-actions");
    const locateBtn = el("button", "btn btn-primary", "");
    locateBtn.type = "button";
    locateBtn.appendChild(createIcon("i-locate"));
    locateBtn.appendChild(document.createTextNode("定位到错误"));
    locateBtn.addEventListener("click", function () {
      focusInputAt(error.index);
    });
    actions.appendChild(locateBtn);

    const copyErrorBtn = el("button", "btn-secondary", "");
    copyErrorBtn.type = "button";
    copyErrorBtn.appendChild(createIcon("i-copy"));
    copyErrorBtn.appendChild(document.createTextNode("复制错误信息"));
    copyErrorBtn.addEventListener("click", async function () {
      const details = [
        error.message,
        "第 " + position.line + " 行，第 " + position.column + " 列",
        error.hint,
      ]
        .filter(Boolean)
        .join("\n");
      const copied = await copyText(details);
      showToast(copied ? "已复制错误信息" : "复制失败，请手动选择", {
        tone: copied ? "success" : "danger",
      });
    });
    actions.appendChild(copyErrorBtn);

    dom.errorView.appendChild(head);
    dom.errorView.appendChild(location);
    dom.errorView.appendChild(snippet);

    if (error.hint) {
      const hint = el("div", "error-hint");
      hint.appendChild(createIcon("i-alert"));
      hint.appendChild(el("span", null, error.hint));
      dom.errorView.appendChild(hint);
    }

    dom.errorView.appendChild(actions);
  }

  function showParseError(error, text) {
    const record = normalizeParseError(error, text);
    clearOutputData();
    state.mode = state.mode || "formatted";
    state.view = "error";
    state.error = record;
    state.activeTab = "result";
    state.live = {
      status: "invalid",
      stats: null,
      warnings: [],
      error: record,
    };
    renderError(record);
    updateStatus();
    updateChrome();
  }

  /* ============================================================
     Main actions
     ============================================================ */

  function processJson(mode, options) {
    const opts = options || {};
    const text = dom.input.value;

    cancelAutoFormat();

    if (!text.trim()) {
      if (!opts.quiet) {
        showToast("先粘贴或输入一些 JSON 再试", { tone: "warning" });
        dom.input.focus();
      }
      return false;
    }

    let parsed;
    try {
      parsed = Core.parseJson(text);
    } catch (error) {
      if (opts.auto) return false;
      cancelValidation();
      state.mode = mode;
      showParseError(error, text);
      return false;
    }

    cancelValidation();

    const sameDocument = state.lastFormattedText === text && !!state.ast;

    state.mode = mode;
    state.ast = parsed.ast;
    state.stats = parsed.stats;
    state.warnings = parsed.warnings;
    state.error = null;
    state.view = "result";
    state.lastFormattedText = text;
    state.stale = false;

    if (!sameDocument) {
      cancelTreeSearchTimer();
      state.expanded = defaultExpandedPaths(parsed.ast, parsed.stats);
      state.fullPaths = new Set();
      state.treeSearch = "";
      dom.treeSearch.value = "";
      dom.treeMatch.hidden = true;
      dom.treeNoMatch.hidden = true;
    }

    state.live = {
      status: "valid",
      stats: parsed.stats,
      warnings: parsed.warnings,
      error: null,
    };

    const output = createOutputData(parsed.ast, mode);
    state.resultText = output.text;
    state.resultLines = output.lines;
    state.resultBytes = output.bytes;
    state.resultHTML = output.html;

    if (state.activeTab !== "tree") state.activeTab = "result";

    renderOutput({
      animate: !opts.quiet && !opts.auto,
      preserveScroll: !!opts.preserveScroll,
    });
    updateStatus();
    updateChrome();

    if (state.activeTab === "tree") {
      renderTree({ preserveScroll: !!opts.preserveScroll });
    }

    return true;
  }

  function validateOnly() {
    const text = dom.input.value;

    if (!text.trim()) {
      showToast("先粘贴或输入一些 JSON 再试", { tone: "warning" });
      dom.input.focus();
      return;
    }

    let parsed;
    try {
      parsed = Core.parseJson(text);
    } catch (error) {
      const record = normalizeParseError(error, text);
      state.live = {
        status: "invalid",
        stats: null,
        warnings: [],
        error: record,
      };
      updateStatus();

      if (state.view === "result" && state.resultText) {
        const position = indexToPosition(text, record.index);
        showToast(
          "第 " +
            position.line +
            " 行第 " +
            position.column +
            " 列 · " +
            record.message,
          {
            tone: "danger",
            duration: 6000,
            actionLabel: "定位",
            onAction: function () {
              focusInputAt(record.index);
            },
          }
        );
      } else {
        cancelValidation();
        showParseError(error, text);
      }
      return;
    }

    state.live = {
      status: "valid",
      stats: parsed.stats,
      warnings: parsed.warnings,
      error: null,
    };
    updateStatus();

    if (parsed.warnings.length > 0) {
      showToast(
        "JSON 有效，但发现 " +
          formatNumber(parsed.warnings.length) +
          " 个重复键",
        { tone: "warning" }
      );
    } else {
      showToast(
        "JSON 有效 · " + formatNumber(parsed.stats.nodes) + " 个节点",
        { tone: "success" }
      );
    }
  }

  function updateChrome() {
    const hasResult =
      state.view === "result" && state.resultText.length > 0;

    if (!hasResult && state.activeTab === "tree") {
      state.activeTab = "result";
    }

    dom.treeTab.disabled = !hasResult;
    dom.resultTab.setAttribute(
      "aria-selected",
      state.activeTab === "result" ? "true" : "false"
    );
    dom.treeTab.setAttribute(
      "aria-selected",
      state.activeTab === "tree" ? "true" : "false"
    );
    dom.resultTab.tabIndex = state.activeTab === "result" ? 0 : -1;
    dom.treeTab.tabIndex = state.activeTab === "tree" ? 0 : -1;

    dom.copyBtn.disabled = !hasResult;
    dom.downloadBtn.disabled = !hasResult;

    dom.resultMode.hidden = !hasResult;
    if (hasResult) {
      dom.resultMode.textContent =
        state.mode === "minified" ? "已压缩" : "已格式化";
    }

    dom.staleBadge.hidden = !(hasResult && state.stale);

    const indentDisabled = hasResult && state.mode === "minified";
    dom.indentSelect.disabled = indentDisabled;
    const indentField = dom.indentSelect.closest(".mini-field");
    if (indentField) {
      indentField.classList.toggle("is-disabled", indentDisabled);
    }

    if (state.view === "result") {
      dom.emptyState.hidden = true;
      dom.errorView.hidden = true;
      dom.resultPanel.hidden = state.activeTab !== "result";
      dom.treePanel.hidden = state.activeTab !== "tree";
    } else if (state.view === "error") {
      dom.emptyState.hidden = true;
      dom.errorView.hidden = false;
      dom.resultPanel.hidden = true;
      dom.treePanel.hidden = true;
    } else {
      dom.emptyState.hidden = false;
      dom.errorView.hidden = true;
      dom.resultPanel.hidden = true;
      dom.treePanel.hidden = true;
    }

    dom.resultPanel.classList.toggle(
      "is-stale",
      hasResult && state.stale
    );

    if (state.view === "empty") {
      dom.resultStats.textContent = "等待格式化";
      dom.resultStats.title = "";
    } else if (state.view === "error") {
      dom.resultStats.textContent = "解析失败，未生成结果";
      dom.resultStats.title = "";
    }

    dom.inputHint.textContent =
      state.fileName ||
      "自动格式化已开启 · " + AUTO_FORMAT_DELAY + "ms";
    dom.inputHint.title = state.fileName || "";
    dom.clearBtn.disabled = dom.input.value.length === 0;

    updateTabsHint();
  }

  function updateTabsHint() {
    dom.resultTab.title = "查看格式化结果";
    dom.treeTab.title =
      state.view === "result"
        ? "浏览 JSON 结构"
        : "生成结果后可以浏览结构";
  }

  function selectTab(tab, options) {
    const opts = options || {};

    if (tab === "tree" && state.view !== "result") return;

    state.activeTab = tab;

    if (tab === "tree") {
      cancelTreeSearchTimer();
      state.treeSearch = dom.treeSearch.value;
      renderTree({ preserveScroll: true });
    }

    updateChrome();

    if (opts.focus) {
      (tab === "tree" ? dom.treeTab : dom.resultTab).focus();
    }
  }

  function refreshStale() {
    const stale =
      !!state.resultText &&
      state.lastFormattedText !== null &&
      dom.input.value !== state.lastFormattedText;

    if (state.stale !== stale) {
      state.stale = stale;
      updateChrome();
    }
  }

  function handleInput() {
    updateEditorMetrics();
    refreshStale();
    scheduleValidation();
    scheduleAutoFormat();
    updateChrome();
  }

  /* ============================================================
     Tree view
     ============================================================ */

  function isContainer(node) {
    return node.type === "object" || node.type === "array";
  }

  function containerSize(node) {
    return node.type === "object"
      ? node.entries.length
      : node.items.length;
  }

  function orderedEntries(node) {
    if (node.type !== "object") return [];
    if (!state.sortKeys) return node.entries;
    return node.entries.slice().sort(function (a, b) {
      if (a.key < b.key) return -1;
      if (a.key > b.key) return 1;
      return 0;
    });
  }

  function childDescriptors(node, path) {
    if (node.type === "object") {
      return orderedEntries(node).map(function (entry) {
        return {
          node: entry.value,
          key: entry.key,
          isIndex: false,
          path: Core.joinPath(path, entry.key),
        };
      });
    }

    return node.items.map(function (item, index) {
      return {
        node: item,
        key: index,
        isIndex: true,
        path: path + "[" + index + "]",
      };
    });
  }

  function primitiveText(node) {
    if (node.type === "string") return JSON.stringify(node.value);
    if (node.type === "number") return node.raw;
    if (node.type === "boolean") return node.value ? "true" : "false";
    if (node.type === "null") return "null";
    return "";
  }

  function defaultExpandedPaths(ast, stats) {
    const expanded = new Set();
    if (!isContainer(ast)) return expanded;
    if (stats.nodes > TREE_AUTO_EXPAND_LIMIT) {
      expanded.add("$");
      return expanded;
    }

    expanded.add("$");
    childDescriptors(ast, "$").forEach(function (child) {
      if (isContainer(child.node) && containerSize(child.node) > 0) {
        expanded.add(child.path);
      }
    });
    return expanded;
  }

  function descriptorKeyMatches(descriptor, query) {
    return !!(
      descriptor &&
      !descriptor.isIndex &&
      !descriptor.isRoot &&
      descriptor.key !== null &&
      String(descriptor.key).toLowerCase().indexOf(query) !== -1
    );
  }

  function countMatches(node, descriptor, query) {
    let count = 0;

    if (descriptorKeyMatches(descriptor, query)) {
      count++;
    }

    if (isContainer(node)) {
      childDescriptors(node, descriptor ? descriptor.path : "$").forEach(
        function (child) {
          count += countMatches(child.node, child, query);
        }
      );
    } else if (
      primitiveText(node).toLowerCase().indexOf(query) !== -1
    ) {
      count++;
    }

    return count;
  }

  function subtreeMatches(node, descriptor, query) {
    if (descriptorKeyMatches(descriptor, query)) {
      return true;
    }

    if (isContainer(node)) {
      const children = childDescriptors(
        node,
        descriptor ? descriptor.path : "$"
      );
      for (let i = 0; i < children.length; i++) {
        if (subtreeMatches(children[i].node, children[i], query)) {
          return true;
        }
      }
      return false;
    }

    return primitiveText(node).toLowerCase().indexOf(query) !== -1;
  }

  function appendHighlightedText(parent, text, query) {
    if (!query) {
      parent.appendChild(document.createTextNode(text));
      return;
    }

    const haystack = text.toLowerCase();
    let cursor = 0;

    while (cursor < text.length) {
      const found = haystack.indexOf(query, cursor);
      if (found === -1) break;

      if (found > cursor) {
        parent.appendChild(
          document.createTextNode(text.slice(cursor, found))
        );
      }

      parent.appendChild(el("mark", null, text.slice(found, found + query.length)));
      cursor = found + query.length;
    }

    if (cursor < text.length) {
      parent.appendChild(document.createTextNode(text.slice(cursor)));
    }
  }

  function renderTree(options) {
    const opts = options || {};
    const preserveScroll = !!opts.preserveScroll;
    const scrollTop = preserveScroll ? dom.treeScroll.scrollTop : 0;
    const query = state.treeSearch.trim().toLowerCase();
    const hasData = state.view === "result" && !!state.ast;

    dom.treeRoot.textContent = "";
    dom.treeRoot.hidden = true;
    dom.treeNoMatch.hidden = true;
    dom.treeMatch.hidden = !query;

    if (!hasData) {
      dom.treeScroll.scrollTop = 0;
      return;
    }

    let matchCount = 0;
    if (query) {
      matchCount = countMatches(state.ast, { isRoot: true, key: null, path: "$" }, query);
      dom.treeMatch.textContent =
        formatNumber(matchCount) + " 处匹配";
    }

    if (query && matchCount === 0) {
      dom.treeNoMatch.hidden = false;
      dom.treeScroll.scrollTop = 0;
      return;
    }

    dom.treeRoot.hidden = false;

    const rootDescriptor = {
      isRoot: true,
      key: null,
      isIndex: false,
      path: "$",
    };

    renderTreeNode(state.ast, rootDescriptor, dom.treeRoot, query, false);

    dom.treeScroll.scrollTop = scrollTop;
  }

  function renderTreeNode(node, descriptor, parent, query, revealAll) {
    const keyMatches = !!query && descriptorKeyMatches(descriptor, query);
    const hasMatch = !!query && subtreeMatches(node, descriptor, query);

    if (query && !revealAll && !hasMatch) {
      return false;
    }

    parent.appendChild(createTreeRow(node, descriptor, query));

    if (isContainer(node)) {
      const open = canOpenTreeNode(node, descriptor, query, keyMatches, hasMatch);
      if (!open) return true;

      const children = childDescriptors(node, descriptor.path);
      const showAllChildren = !query || revealAll || keyMatches;
      const visible = showAllChildren
        ? children
        : children.filter(function (child) {
            return subtreeMatches(child.node, child, query);
          });

      if (visible.length === 0) return true;

      const limit = state.fullPaths.has(descriptor.path)
        ? visible.length
        : TREE_CHILD_LIMIT;
      const childrenWrap = el("div", "tree-children");

      visible.slice(0, limit).forEach(function (child) {
        renderTreeNode(child.node, child, childrenWrap, query, revealAll || keyMatches);
      });

      if (visible.length > limit) {
        const moreWrap = el("div", "tree-more-wrap");
        const moreBtn = el(
          "button",
          "tree-more",
          "显示余下 " + formatNumber(visible.length - limit) + " 项"
        );
        moreBtn.type = "button";
        moreBtn.addEventListener("click", function () {
          state.fullPaths.add(descriptor.path);
          renderTree({ preserveScroll: true });
        });
        moreWrap.appendChild(moreBtn);
        childrenWrap.appendChild(moreWrap);
      }

      parent.appendChild(childrenWrap);
    }

    return true;
  }

  function canOpenTreeNode(node, descriptor, query, keyMatches, hasMatch) {
    if (!isContainer(node) || containerSize(node) === 0) return false;
    if (!query) return state.expanded.has(descriptor.path);
    return keyMatches || hasMatch;
  }

  function createTreeRow(node, descriptor, query) {
    const container = isContainer(node);
    const size = container ? containerSize(node) : 0;
    const canOpen = container && size > 0;
    const open = canOpen && (query || state.expanded.has(descriptor.path));
    const row = el(
      "div",
      "tree-row" + (descriptor.isRoot ? " tree-row-root" : "")
    );
    row.setAttribute("role", "treeitem");
    row.dataset.path = descriptor.path;

    if (canOpen) {
      row.setAttribute("aria-expanded", open ? "true" : "false");
    }

    if (canOpen) {
      if (query) {
        const staticToggle = el("span", "tree-toggle");
        staticToggle.appendChild(createIcon("i-chevron-down"));
        staticToggle.setAttribute("aria-hidden", "true");
        row.appendChild(staticToggle);
      } else {
        const toggle = el("button", "tree-toggle");
        toggle.type = "button";
        toggle.dataset.togglePath = descriptor.path;
        toggle.setAttribute(
          "aria-label",
          (open ? "折叠 " : "展开 ") +
            describeNode(descriptor, node)
        );
        toggle.title = open ? "折叠" : "展开";
        toggle.appendChild(
          createIcon(open ? "i-chevron-down" : "i-chevron-right")
        );
        toggle.addEventListener("click", function (event) {
          event.stopPropagation();
          toggleTreePath(descriptor.path);
        });
        row.appendChild(toggle);
      }
    } else {
      row.appendChild(el("span", "tree-spacer"));
    }

    if (descriptor.isRoot) {
      row.appendChild(el("span", "tree-key tree-key-root", "$"));
      row.appendChild(document.createTextNode(" "));
      row.appendChild(
        el(
          "span",
          "tree-type",
          node.type === "object" ? "object" : node.type === "array" ? "array" : ""
        )
      );
      if (container) {
        row.appendChild(document.createTextNode(" "));
      }
    } else if (descriptor.isIndex) {
      row.appendChild(el("span", "tree-index", String(descriptor.key)));
      row.appendChild(el("span", "tree-colon", ":"));
    } else {
      const key = el("span", "tree-key");
      appendHighlightedText(key, descriptor.key, query);
      row.appendChild(key);
      row.appendChild(el("span", "tree-colon", ":"));
    }

    if (container) {
      if (size === 0) {
        row.appendChild(
          el("span", "tree-bracket", node.type === "object" ? "{}" : "[]")
        );
        row.appendChild(el("span", "tree-type", " 空"));
      } else {
        row.appendChild(
          el("span", "tree-bracket", node.type === "object" ? "{" : "[")
        );
        row.appendChild(el("span", "tree-count", formatNumber(size)));
        row.appendChild(
          el("span", "tree-bracket", node.type === "object" ? "}" : "]")
        );
      }
    } else {
      const value = el(
        "span",
        "tree-value tree-value-" + node.type
      );
      const text = primitiveText(node);
      appendHighlightedText(value, text, query);
      if (text.length <= 2000) value.title = text;
      row.appendChild(value);
    }

    const copyPath = el("button", "tree-copy");
    copyPath.type = "button";
    copyPath.title = "复制路径 " + descriptor.path;
    copyPath.setAttribute("aria-label", "复制路径 " + descriptor.path);
    copyPath.appendChild(createIcon("i-copy"));
    copyPath.addEventListener("click", async function (event) {
      event.stopPropagation();
      const copied = await copyText(descriptor.path);
      showToast(copied ? "已复制路径 " + descriptor.path : "复制失败", {
        tone: copied ? "success" : "danger",
      });
    });
    row.appendChild(copyPath);

    return row;
  }

  function describeNode(descriptor, node) {
    if (descriptor.isRoot) {
      return node.type === "object" ? "根对象" : "根数组";
    }
    return String(descriptor.key).slice(0, 40);
  }

  function toggleTreePath(path) {
    if (state.expanded.has(path)) state.expanded.delete(path);
    else state.expanded.add(path);

    renderTree({ preserveScroll: true });

    window.requestAnimationFrame(function () {
      const buttons = dom.treeRoot.querySelectorAll("[data-toggle-path]");
      for (let i = 0; i < buttons.length; i++) {
        if (buttons[i].dataset.togglePath === path) {
          buttons[i].focus({ preventScroll: true });
          break;
        }
      }
    });
  }

  function expandAllTree() {
    if (!state.ast) return;

    const capped =
      state.stats && state.stats.nodes > 2000;
    const maxDepth = capped ? 1 : Infinity;
    const next = new Set();

    (function walk(node, path, depth) {
      if (!isContainer(node) || containerSize(node) === 0) return;

      if (depth <= maxDepth) next.add(path);

      if (depth < maxDepth) {
        childDescriptors(node, path).forEach(function (child) {
          walk(child.node, child.path, depth + 1);
        });
      }
    })(state.ast, "$", 0);

    state.expanded = next;
    state.fullPaths = new Set();
    renderTree({ preserveScroll: true });

    if (capped) {
      showToast("节点较多，已展开前两层", { tone: "warning" });
    }
  }

  function collapseAllTree() {
    state.expanded = new Set();
    state.fullPaths = new Set();
    renderTree({ preserveScroll: true });
  }

  /* ============================================================
     Clipboard, download, toasts
     ============================================================ */

  async function copyText(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      try {
        await navigator.clipboard.writeText(text);
        return true;
      } catch (error) {
        /* Fall through to the older method. */
      }
    }

    const activeElement = document.activeElement;
    let helper = null;

    try {
      helper = document.createElement("textarea");
      helper.value = text;
      helper.setAttribute("readonly", "");
      helper.style.position = "fixed";
      helper.style.top = "0";
      helper.style.left = "-9999px";
      helper.style.opacity = "0";
      document.body.appendChild(helper);
      helper.focus();
      helper.select();
      return document.execCommand("copy");
    } catch (error) {
      return false;
    } finally {
      if (helper && helper.parentNode) helper.remove();
      if (
        activeElement &&
        activeElement.focus &&
        document.contains(activeElement)
      ) {
        activeElement.focus({ preventScroll: true });
      }
    }
  }

  async function copyResult() {
    if (!state.resultText) return;
    const copied = await copyText(state.resultText);
    if (!copied) {
      showToast("复制失败，请手动选择结果文本", { tone: "danger" });
      return;
    }
    showToast(
      state.stale ? "已复制当前结果（输入已修改）" : "已复制结果",
      { tone: "success" }
    );
  }

  function timestamp() {
    const now = new Date();
    const pad = function (value) {
      return String(value).padStart(2, "0");
    };
    return (
      now.getFullYear() +
      pad(now.getMonth() + 1) +
      pad(now.getDate()) +
      "-" +
      pad(now.getHours()) +
      pad(now.getMinutes())
    );
  }

  function buildDownloadName() {
    const suffix = state.mode === "minified" ? ".min" : ".formatted";
    if (state.fileName) {
      const base = state.fileName
        .replace(/\.[^.]+$/, "")
        .replace(/[\\/:*?"<>|]+/g, "-");
      return base + suffix + ".json";
    }
    return "develop-kit-" + timestamp() + suffix + ".json";
  }

  function downloadResult() {
    if (!state.resultText) return;

    const blob = new Blob([state.resultText], {
      type: "application/json;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = buildDownloadName();
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(function () {
      URL.revokeObjectURL(url);
    }, 1000);

    showToast("已下载 " + link.download, { tone: "success" });
  }

  function showToast(message, options) {
    const opts = options || {};
    const toast = el(
      "div",
      "toast" + (opts.tone === "danger" ? " is-danger" : "")
    );
    const iconId =
      opts.tone === "danger"
        ? "i-x-circle"
        : opts.tone === "warning"
        ? "i-alert"
        : "i-check";

    toast.appendChild(createIcon(iconId));
    toast.appendChild(el("span", "toast-message", message));

    function remove() {
      if (toast.dataset.leaving === "1") return;
      toast.dataset.leaving = "1";
      toast.classList.add("is-leaving");
      window.setTimeout(function () {
        toast.remove();
      }, 180);
    }

    if (opts.actionLabel && typeof opts.onAction === "function") {
      const action = el("button", "toast-action", opts.actionLabel);
      action.type = "button";
      action.addEventListener("click", function () {
        remove();
        opts.onAction();
      });
      toast.appendChild(action);
    }

    dom.toastRegion.appendChild(toast);

    while (dom.toastRegion.children.length > 3) {
      dom.toastRegion.firstElementChild.remove();
    }

    const duration =
      typeof opts.duration === "number"
        ? opts.duration
        : opts.actionLabel
        ? 6000
        : 2800;

    window.setTimeout(remove, duration);
  }

  /* ============================================================
     Snapshots / undo
     ============================================================ */

  function captureSnapshot() {
    return {
      text: dom.input.value,
      scrollTop: dom.input.scrollTop,
      fileName: state.fileName,
      mode: state.mode,
      view: state.view,
      activeTab: state.activeTab,
      ast: state.ast,
      stats: state.stats,
      warnings: state.warnings.slice(),
      error: state.error,
      resultText: state.resultText,
      resultHTML: state.resultHTML,
      resultLines: state.resultLines,
      resultBytes: state.resultBytes,
      lastFormattedText: state.lastFormattedText,
      stale: state.stale,
      expanded: new Set(state.expanded),
      fullPaths: new Set(state.fullPaths),
      treeSearch: state.treeSearch,
      live: {
        status: state.live.status,
        stats: state.live.stats,
        warnings: state.live.warnings.slice(),
        error: state.live.error,
      },
    };
  }

  function restoreSnapshot(snapshot) {
    if (!snapshot) return;

    cancelValidation();
    cancelAutoFormat();
    cancelTreeSearchTimer();

    dom.input.value = snapshot.text;
    state.fileName = snapshot.fileName;
    state.mode = snapshot.mode;
    state.view = snapshot.view;
    state.activeTab = snapshot.activeTab;
    state.ast = snapshot.ast;
    state.stats = snapshot.stats;
    state.warnings = snapshot.warnings.slice();
    state.error = snapshot.error;
    state.resultText = snapshot.resultText;
    state.resultHTML = snapshot.resultHTML;
    state.resultLines = snapshot.resultLines;
    state.resultBytes = snapshot.resultBytes;
    state.lastFormattedText = snapshot.lastFormattedText;
    state.stale = snapshot.stale;
    state.expanded = new Set(snapshot.expanded);
    state.fullPaths = new Set(snapshot.fullPaths);
    state.treeSearch = snapshot.treeSearch;
    state.live = {
      status: snapshot.live.status,
      stats: snapshot.live.stats,
      warnings: snapshot.live.warnings.slice(),
      error: snapshot.live.error,
    };
    if (state.live.status === "checking") {
      scheduleValidation(0);
    }
    dom.treeSearch.value = snapshot.treeSearch;

    lastGutterLineCount = -1;
    updateEditorMetrics();
    dom.input.scrollTop = snapshot.scrollTop || 0;
    syncInputGutter();

    if (state.view === "result") {
      renderOutput({ preserveScroll: true, animate: false });
    } else if (state.view === "error") {
      clearOutputDom();
      renderError(state.error);
    } else {
      clearOutputDom();
    }

    if (state.activeTab === "tree" && state.view === "result") {
      renderTree({ preserveScroll: true });
    }

    updateStatus();
    updateChrome();
  }

  function undoToast(snapshot, message) {
    showToast(message, {
      tone: "success",
      actionLabel: "撤销",
      duration: 6000,
      onAction: function () {
        restoreSnapshot(snapshot);
        showToast("已撤销", { tone: "success" });
      },
    });
  }

  /* ============================================================
     Load / clear / files
     ============================================================ */

  function clearAll() {
    if (!dom.input.value) {
      dom.input.focus();
      return;
    }

    const snapshot = captureSnapshot();

    cancelValidation();
    cancelAutoFormat();
    dom.input.value = "";
    state.fileName = null;
    state.view = "empty";
    state.activeTab = "result";
    state.error = null;
    state.live = {
      status: "empty",
      stats: null,
      warnings: [],
      error: null,
    };
    clearOutputData();
    lastGutterLineCount = -1;
    updateEditorMetrics();
    updateStatus();
    updateChrome();
    dom.input.focus();

    undoToast(snapshot, "已清空");
  }

  function loadSample(options) {
    const opts = options || {};
    const hasExisting = dom.input.value.length > 0;
    const snapshot = hasExisting ? captureSnapshot() : null;

    cancelValidation();
    cancelAutoFormat();
    dom.input.value = SAMPLE_JSON;
    state.fileName = null;
    state.view = "empty";
    state.activeTab = "result";
    lastGutterLineCount = -1;
    updateEditorMetrics();
    dom.input.scrollTop = 0;
    syncInputGutter();

    processJson("formatted", { quiet: true });

    if (!opts.silent) {
      if (snapshot) {
        undoToast(snapshot, "已载入示例");
      } else {
        showToast("已载入示例", { tone: "success" });
      }
    }
  }

  function isReadableFile(file) {
    if (!file) return false;
    const name = (file.name || "").toLowerCase();
    if (/\.(json|txt|geojson|har)$/.test(name)) return true;
    if (/json|text/.test(file.type || "")) return true;
    return false;
  }

  function readFileText(file) {
    if (file.text) return file.text();
    return new Promise(function (resolve, reject) {
      const reader = new FileReader();
      reader.onload = function () {
        resolve(String(reader.result || ""));
      };
      reader.onerror = function () {
        reject(reader.error);
      };
      reader.readAsText(file);
    });
  }

  async function handleFile(file) {
    if (!file) return;

    cancelAutoFormat();

    if (!isReadableFile(file)) {
      showToast("请打开 .json 或文本文件", { tone: "warning" });
      return;
    }

    if (file.size > MAX_FILE_SIZE) {
      showToast("文件超过 40 MB，浏览器处理起来可能很卡", {
        tone: "danger",
      });
      return;
    }

    const snapshot = dom.input.value ? captureSnapshot() : null;
    let text;
    try {
      text = await readFileText(file);
    } catch (error) {
      showToast("读取文件失败", { tone: "danger" });
      return;
    }

    cancelValidation();
    dom.input.value = text;
    state.fileName = file.name;
    state.view = "empty";
    state.activeTab = "result";
    state.error = null;
    lastGutterLineCount = -1;
    updateEditorMetrics();
    dom.input.scrollTop = 0;
    syncInputGutter();
    clearOutputData();
    state.view = "empty";
    state.live = {
      status: "empty",
      stats: null,
      warnings: [],
      error: null,
    };
    updateStatus();
    updateChrome();

    if (!text.trim()) {
      if (snapshot) {
        undoToast(snapshot, "文件是空的");
      } else {
        showToast("文件是空的", { tone: "warning" });
      }
      return;
    }

    if (text.length <= AUTO_FORMAT_LIMIT) {
      const ok = processJson("formatted", { quiet: true });
      const toastOptions = {
        tone: ok ? "success" : "danger",
        duration: 6000,
      };

      if (snapshot) {
        toastOptions.actionLabel = "撤销";
        toastOptions.onAction = function () {
          restoreSnapshot(snapshot);
          showToast("已撤销", { tone: "success" });
        };
      }

      showToast(
        ok
          ? "已载入并格式化 " + file.name
          : "已载入 " + file.name + "，但 JSON 有语法错误",
        toastOptions
      );
    } else {
      scheduleValidation(0);
      if (snapshot) {
        undoToast(snapshot, "已载入 " + file.name + "，内容较大，请手动格式化");
      } else {
        showToast("已载入 " + file.name + "，内容较大，请手动格式化", {
          tone: "warning",
        });
      }
    }
  }

  /* ============================================================
     Menu & View Switching
     ============================================================ */

  function switchView(view, options) {
    const opts = options || {};
    const next = view === "diff" ? "diff" : "format";
    state.activeView = next;

    const isFormat = next === "format";

    dom.navFormatBtn.setAttribute("aria-selected", isFormat ? "true" : "false");
    dom.navDiffBtn.setAttribute("aria-selected", !isFormat ? "true" : "false");
    dom.navFormatBtn.tabIndex = isFormat ? 0 : -1;
    dom.navDiffBtn.tabIndex = !isFormat ? 0 : -1;

    dom.workspace.hidden = !isFormat;
    dom.diffWorkspace.hidden = isFormat;
    dom.formatActions.hidden = !isFormat;
    dom.diffActions.hidden = isFormat;
    dom.formatStatusHints.hidden = !isFormat;
    dom.diffStatusHints.hidden = isFormat;

    if (opts.persist !== false) {
      storageSet(STORAGE_KEYS.view, next);
    }

    if (isFormat) {
      updateStatus();
    } else {
      updateDiffEditorMetrics("a");
      updateDiffEditorMetrics("b");
      updateDiffStatusBar();
    }

    if (opts.focusNav) {
      (isFormat ? dom.navFormatBtn : dom.navDiffBtn).focus();
    }
  }

  function handleNavKeydown(event) {
    if (
      event.key !== "ArrowLeft" &&
      event.key !== "ArrowRight" &&
      event.key !== "Home" &&
      event.key !== "End"
    ) {
      return;
    }
    event.preventDefault();
    const order = ["format", "diff"];
    const currentIndex = order.indexOf(state.activeView);
    let nextIndex = 0;
    if (event.key === "ArrowRight") {
      nextIndex = (currentIndex + 1) % order.length;
    } else if (event.key === "ArrowLeft") {
      nextIndex = (currentIndex - 1 + order.length) % order.length;
    } else if (event.key === "End") {
      nextIndex = order.length - 1;
    }
    switchView(order[nextIndex], { focusNav: true });
  }

  /* ============================================================
     Diff workspace — editors, parsing, recursive diff & rendering
     ============================================================ */

  function getDiffSideDom(side) {
    if (side === "a") {
      return {
        input: dom.diffInputA,
        gutter: dom.diffGutterA,
        pos: dom.diffPosA,
        charCount: dom.diffCharCountA,
        hint: dom.diffHintA,
        clearBtn: dom.diffClearABtn,
        title: dom.diffTitleA,
        chip: dom.diffFormatChipA,
        pane: dom.diffPaneA,
      };
    }
    return {
      input: dom.diffInputB,
      gutter: dom.diffGutterB,
      pos: dom.diffPosB,
      charCount: dom.diffCharCountB,
      hint: dom.diffHintB,
      clearBtn: dom.diffClearBBtn,
      title: dom.diffTitleB,
      chip: dom.diffFormatChipB,
      pane: dom.diffPaneB,
    };
  }

  function syncDiffGutter(side) {
    const d = getDiffSideDom(side);
    d.gutter.scrollTop = d.input.scrollTop;
  }

  function updateDiffCaretPosition(side) {
    const d = getDiffSideDom(side);
    const pos = indexToPosition(d.input.value, d.input.selectionStart);
    d.pos.textContent = "第 " + pos.line + " 行，第 " + pos.column + " 列";
  }

  function updateDiffEditorMetrics(side) {
    const d = getDiffSideDom(side);
    const value = d.input.value;
    const lines = countLines(value);
    const cacheKey = side === "a" ? "lastGutterA" : "lastGutterB";

    if (lines !== state.diff[cacheKey]) {
      d.gutter.textContent = getLineNumbers(lines);
      state.diff[cacheKey] = lines;
    }

    d.charCount.textContent = formatNumber(value.length) + " 字符";
    d.clearBtn.disabled = value.length === 0;
    updateDiffCaretPosition(side);
    syncDiffGutter(side);
  }

  function focusDiffInputAt(side, index) {
    if (state.diff.resultExpanded) {
      toggleDiffResultExpand(false);
    }
    const d = getDiffSideDom(side);
    const safeIndex = clamp(index, 0, d.input.value.length);
    const position = indexToPosition(d.input.value, safeIndex);
    const lineHeight =
      parseFloat(window.getComputedStyle(d.input).lineHeight) || 22;

    d.input.focus({ preventScroll: true });
    d.input.setSelectionRange(
      safeIndex,
      Math.min(safeIndex + 1, d.input.value.length)
    );

    const top =
      (position.line - 1) * lineHeight -
      d.input.clientHeight / 2 +
      lineHeight;
    d.input.scrollTop = Math.max(0, top);
    syncDiffGutter(side);
    updateDiffCaretPosition(side);
  }

  function updateDiffSideHeader(side) {
    const d = getDiffSideDom(side);
    const info = side === "a" ? state.diff.sideA : state.diff.sideB;
    const fileName = side === "a" ? state.diff.fileNameA : state.diff.fileNameB;

    d.title.classList.toggle("is-valid", info.status === "valid");
    d.title.classList.toggle("is-invalid", info.status === "invalid");
    d.title.classList.toggle(
      "is-warning",
      info.status === "valid" && info.warnings && info.warnings.length > 0
    );

    if (info.status === "valid") {
      d.chip.textContent = info.format === "object" ? "JS 对象" : "JSON";
    } else if (info.status === "invalid") {
      d.chip.textContent = "语法错误";
    } else {
      d.chip.textContent = "JSON / 对象";
    }

    d.hint.textContent =
      fileName ||
      (side === "a"
        ? "支持 JSON 与 JS 对象字面量"
        : "输入后自动递归对比");
    d.hint.title = fileName || "";
  }

  function updateDiffStatusBar() {
    const diff = state.diff;
    const total =
      diff.view === "result" && diff.result ? diff.result.summary.total : 0;

    if (diff.view === "result" && total > 0) {
      dom.navDiffBadge.hidden = false;
      dom.navDiffBadge.textContent = total > 99 ? "99+" : String(total);
    } else {
      dom.navDiffBadge.hidden = true;
      dom.navDiffBadge.textContent = "";
    }

    if (state.activeView !== "diff") return;

    let label = "等待输入对象 A 和对象 B";
    let tone = "empty";
    let title = "";

    if (diff.view === "error") {
      const errA = diff.sideA.status === "invalid" ? diff.sideA.error : null;
      const errB = diff.sideB.status === "invalid" ? diff.sideB.error : null;
      if (errA && errB) {
        label = "对象 A 与对象 B 均有语法错误";
        title = "点击定位到对象 A 错误位置";
      } else if (errA) {
        const pos = indexToPosition(errA.text || dom.diffInputA.value, errA.index);
        label = "对象 A 第 " + pos.line + " 行第 " + pos.column + " 列 · " + errA.message;
        title = "点击定位到对象 A 错误位置";
      } else if (errB) {
        const pos = indexToPosition(errB.text || dom.diffInputB.value, errB.index);
        label = "对象 B 第 " + pos.line + " 行第 " + pos.column + " 列 · " + errB.message;
        title = "点击定位到对象 B 错误位置";
      }
      tone = "invalid";
    } else if (diff.view === "result" && diff.result) {
      const s = diff.result.summary;
      if (diff.result.equal) {
        label = "对比完成 · 两份数据完全一致";
        tone = "valid";
        title = "未发现任何差异";
      } else {
        const parts = [];
        if (s.added) parts.push("+" + formatNumber(s.added) + " 新增");
        if (s.removed) parts.push("-" + formatNumber(s.removed) + " 缺失");
        if (s.changed) parts.push("~" + formatNumber(s.changed) + " 修改");
        label = "发现 " + formatNumber(s.total) + " 处差异 · " + parts.join(" · ");
        tone = "warning";
        title = label;
      }
    } else if (diff.sideA.status === "invalid" || diff.sideB.status === "invalid") {
      const sideLabel = diff.sideA.status === "invalid" ? "对象 A" : "对象 B";
      const err = diff.sideA.status === "invalid" ? diff.sideA.error : diff.sideB.error;
      const pos = indexToPosition(err.text || "", err.index);
      label = sideLabel + " 第 " + pos.line + " 行第 " + pos.column + " 列 · " + err.message;
      tone = "invalid";
      title = "点击定位到错误位置";
    } else if (diff.sideA.status === "valid" && diff.sideB.status === "empty") {
      label = "已解析对象 A · 请继续输入对象 B";
      tone = "empty";
    } else if (diff.sideB.status === "valid" && diff.sideA.status === "empty") {
      label = "已解析对象 B · 请继续输入对象 A";
      tone = "empty";
    }

    dom.statusPill.dataset.state = tone;
    dom.statusText.textContent = label;
    dom.statusPill.title = title || label;
  }

  function parseDiffSide(text) {
    if (!text.trim()) {
      return {
        status: "empty",
        format: null,
        error: null,
        ast: null,
        stats: null,
        warnings: [],
      };
    }
    try {
      const parsed = Core.parseJsonOrObject(text);
      return {
        status: "valid",
        format: parsed.format,
        error: null,
        ast: parsed.ast,
        stats: parsed.stats,
        warnings: parsed.warnings,
      };
    } catch (error) {
      return {
        status: "invalid",
        format: null,
        error: normalizeParseError(error, text),
        ast: null,
        stats: null,
        warnings: [],
      };
    }
  }

  function cancelAutoDiff() {
    if (state.diff.autoTimer) {
      clearTimeout(state.diff.autoTimer);
      state.diff.autoTimer = null;
    }
  }

  function scheduleAutoDiff() {
    cancelAutoDiff();
    if (
      dom.diffInputA.value.length > AUTO_FORMAT_LIMIT ||
      dom.diffInputB.value.length > AUTO_FORMAT_LIMIT
    ) {
      return;
    }
    state.diff.autoTimer = setTimeout(function () {
      state.diff.autoTimer = null;
      runDiff({ quiet: true, auto: true });
    }, AUTO_DIFF_DELAY);
  }

  function defaultDiffExpandedPaths(tree) {
    const expanded = new Set(["$"]);
    let count = 0;
    const MAX_AUTO_EXPAND = 300;

    (function walk(node) {
      if (count >= MAX_AUTO_EXPAND) return;
      if (node.kind === "container_changed") {
        expanded.add(node.path);
        count++;
        for (let i = 0; i < node.children.length; i++) {
          walk(node.children[i]);
        }
      } else if (node.path === "$" && node.children.length > 0) {
        expanded.add(node.path);
        for (let i = 0; i < Math.min(node.children.length, 12); i++) {
          const ch = node.children[i];
          if (ch.children && ch.children.length > 0 && count < 30) {
            expanded.add(ch.path);
            count++;
          }
        }
      }
    })(tree);

    return expanded;
  }

  function runDiff(options) {
    const opts = options || {};
    cancelAutoDiff();

    const textA = dom.diffInputA.value;
    const textB = dom.diffInputB.value;
    const hasA = textA.trim().length > 0;
    const hasB = textB.trim().length > 0;

    state.diff.sideA = parseDiffSide(textA);
    state.diff.sideB = parseDiffSide(textB);
    updateDiffSideHeader("a");
    updateDiffSideHeader("b");

    if (!hasA && !hasB) {
      state.diff.view = "empty";
      state.diff.result = null;
      dom.diffEmptyTitle.textContent = "放进两份 JSON 或 JS 对象";
      dom.diffEmptyText.textContent =
        "在上方分别粘贴对象 A 与对象 B，自动递归对比每一层属性的新增、缺失、值修改与类型变更。";
      if (!opts.quiet) {
        showToast("先在对象 A 和对象 B 中输入内容再对比", { tone: "warning" });
        dom.diffInputA.focus();
      }
      updateDiffChrome();
      updateDiffStatusBar();
      return false;
    }

    if (!hasA || !hasB) {
      const filledInvalid =
        (hasA && state.diff.sideA.status === "invalid") ||
        (hasB && state.diff.sideB.status === "invalid");

      if (filledInvalid && !opts.auto) {
        state.diff.view = "error";
        state.diff.result = null;
        renderDiffErrors();
        updateDiffChrome();
        updateDiffStatusBar();
        return false;
      }

      state.diff.view = "empty";
      state.diff.result = null;
      if (hasA && !hasB) {
        dom.diffEmptyTitle.textContent =
          state.diff.sideA.status === "invalid"
            ? "对象 A 有语法错误，且缺少对象 B"
            : "已就绪对象 A，请继续输入对象 B";
        dom.diffEmptyText.textContent =
          state.diff.sideA.status === "invalid"
            ? "修正对象 A 的语法并在右侧填入对象 B 后，即可自动生成递归差异。"
            : "在右侧粘贴要对比的 JSON 或 JS 对象，系统将自动递归比对所有属性。";
      } else {
        dom.diffEmptyTitle.textContent =
          state.diff.sideB.status === "invalid"
            ? "对象 B 有语法错误，且缺少对象 A"
            : "已就绪对象 B，请继续输入对象 A";
        dom.diffEmptyText.textContent =
          state.diff.sideB.status === "invalid"
            ? "修正对象 B 的语法并在左侧填入对象 A 后，即可自动生成递归差异。"
            : "在左侧粘贴基准 JSON 或 JS 对象，系统将自动递归比对所有属性。";
      }

      if (!opts.quiet) {
        showToast(hasA ? "请继续在对象 B 中输入内容" : "请先在对象 A 中输入内容", {
          tone: "warning",
        });
        (hasA ? dom.diffInputB : dom.diffInputA).focus();
      }

      updateDiffChrome();
      updateDiffStatusBar();
      return false;
    }

    if (
      state.diff.sideA.status === "invalid" ||
      state.diff.sideB.status === "invalid"
    ) {
      state.diff.view = "error";
      state.diff.result = null;
      renderDiffErrors();
      updateDiffChrome();
      updateDiffStatusBar();
      return false;
    }

    const result = Core.diffJson(state.diff.sideA.ast, state.diff.sideB.ast, {
      ignoreArrayOrder: state.diff.ignoreArrayOrder,
      sortKeys: state.diff.sortKeys,
    });

    state.diff.result = result;
    state.diff.view = "result";
    state.diff.expanded = defaultDiffExpandedPaths(result.tree);
    state.diff.fullPaths = new Set();
    state.diff.listLimit = DIFF_LIST_PAGE_SIZE;

    updateDiffSummary();
    updateDiffChrome();
    renderActiveDiffPanel({ preserveScroll: !!opts.preserveScroll });
    updateDiffStatusBar();

    if (!opts.quiet) {
      if (result.equal) {
        showToast("对比完成：两份数据完全一致", { tone: "success" });
      } else {
        showToast(
          "对比完成：共发现 " + formatNumber(result.summary.total) + " 处差异",
          { tone: "success" }
        );
      }
    }

    return true;
  }

  function renderDiffErrors() {
    dom.diffErrorView.textContent = "";
    const grid = el("div", "diff-error-grid");

    const sides = [
      { key: "a", label: "对象 A（基准）", info: state.diff.sideA },
      { key: "b", label: "对象 B（对比）", info: state.diff.sideB },
    ];

    sides.forEach(function (item) {
      if (item.info.status !== "invalid" || !item.info.error) return;
      const err = item.info.error;
      const position = indexToPosition(err.text || "", err.index);
      const block = el("div", "diff-error-block");

      const head = el("div", "error-head");
      const iconWrap = el("div", "error-icon");
      iconWrap.appendChild(createIcon("i-x-circle"));
      head.appendChild(iconWrap);

      const titleWrap = el("div");
      titleWrap.appendChild(el("div", "error-kicker", item.label + " · 解析失败"));
      titleWrap.appendChild(el("h2", "error-title", err.message));
      head.appendChild(titleWrap);

      const location = el("div", "error-location");
      location.appendChild(el("span", "location-pill", "第 " + position.line + " 行"));
      location.appendChild(el("span", "location-pill", "第 " + position.column + " 列"));
      location.appendChild(
        el("span", "location-pill", "字符偏移 " + formatNumber(err.index))
      );

      const snippet = buildErrorSnippet(err, position);

      const actions = el("div", "error-actions");
      const locateBtn = el("button", "btn btn-primary", "");
      locateBtn.type = "button";
      locateBtn.appendChild(createIcon("i-locate"));
      locateBtn.appendChild(document.createTextNode("定位到 " + item.label));
      locateBtn.addEventListener("click", function () {
        focusDiffInputAt(item.key, err.index);
      });
      actions.appendChild(locateBtn);

      block.appendChild(head);
      block.appendChild(location);
      block.appendChild(snippet);

      if (err.hint) {
        const hint = el("div", "error-hint");
        hint.appendChild(createIcon("i-alert"));
        hint.appendChild(el("span", null, err.hint));
        block.appendChild(hint);
      }

      block.appendChild(actions);
      grid.appendChild(block);
    });

    dom.diffErrorView.appendChild(grid);
  }

  function updateDiffSummary() {
    dom.diffSummaryBar.textContent = "";
    const result = state.diff.result;
    if (!result) {
      dom.diffSummaryBar.hidden = true;
      return;
    }

    dom.diffSummaryBar.hidden = false;
    const s = result.summary;

    if (result.equal) {
      dom.diffSummaryBar.appendChild(el("span", "diff-pill diff-pill-equal", "完全一致"));
    } else {
      if (s.added > 0) {
        dom.diffSummaryBar.appendChild(
          el("span", "diff-pill diff-pill-added", "+" + formatNumber(s.added) + " 新增")
        );
      }
      if (s.removed > 0) {
        dom.diffSummaryBar.appendChild(
          el("span", "diff-pill diff-pill-removed", "-" + formatNumber(s.removed) + " 缺失")
        );
      }
      if (s.changed > 0) {
        dom.diffSummaryBar.appendChild(
          el("span", "diff-pill diff-pill-changed", "~" + formatNumber(s.changed) + " 修改")
        );
      }
    }

    const filterCounts = {
      all: s.total,
      added: s.added,
      removed: s.removed,
      changed: s.changed,
    };
    const countEls = dom.diffFilterBar.querySelectorAll("[data-count]");
    for (let i = 0; i < countEls.length; i++) {
      const key = countEls[i].dataset.count;
      countEls[i].textContent = formatNumber(filterCounts[key] || 0);
    }
  }

  function updateDiffChrome() {
    const diff = state.diff;
    const hasResult = diff.view === "result" && !!diff.result;

    dom.diffTreeTab.disabled = !hasResult;
    dom.diffListTab.disabled = !hasResult;
    dom.diffTreeTab.setAttribute(
      "aria-selected",
      diff.activeTab === "tree" ? "true" : "false"
    );
    dom.diffListTab.setAttribute(
      "aria-selected",
      diff.activeTab === "list" ? "true" : "false"
    );
    dom.diffTreeTab.tabIndex = diff.activeTab === "tree" ? 0 : -1;
    dom.diffListTab.tabIndex = diff.activeTab === "list" ? 0 : -1;

    dom.diffCopyReportBtn.disabled = !hasResult;

    dom.diffOnlyChangesBtn.setAttribute(
      "aria-pressed",
      diff.onlyChanges ? "true" : "false"
    );
    dom.diffIgnoreOrderBtn.setAttribute(
      "aria-pressed",
      diff.ignoreArrayOrder ? "true" : "false"
    );
    dom.diffSortKeysBtn.setAttribute(
      "aria-pressed",
      diff.sortKeys ? "true" : "false"
    );

    dom.diffSummaryBar.hidden = !hasResult;

    if (diff.view === "result") {
      dom.diffEmptyState.hidden = true;
      dom.diffErrorView.hidden = true;
      dom.diffEqualBanner.hidden = !diff.result.equal;
      dom.diffTreePanel.hidden = diff.activeTab !== "tree";
      dom.diffListPanel.hidden = diff.activeTab !== "list";

      const s = diff.result.summary;
      if (diff.result.equal) {
        dom.diffResultStats.innerHTML =
          "<strong>0</strong> 处差异 · 对象 A（" +
          formatNumber(diff.sideA.stats ? diff.sideA.stats.nodes : 0) +
          " 节点）与对象 B（" +
          formatNumber(diff.sideB.stats ? diff.sideB.stats.nodes : 0) +
          " 节点）完全一致";
      } else {
        dom.diffResultStats.innerHTML =
          "共 <strong>" +
          formatNumber(s.total) +
          "</strong> 处差异 · 新增 <strong>" +
          formatNumber(s.added) +
          "</strong> · 缺失 <strong>" +
          formatNumber(s.removed) +
          "</strong> · 修改 <strong>" +
          formatNumber(s.changed) +
          "</strong>";
      }
    } else if (diff.view === "error") {
      dom.diffEmptyState.hidden = true;
      dom.diffErrorView.hidden = false;
      dom.diffEqualBanner.hidden = true;
      dom.diffTreePanel.hidden = true;
      dom.diffListPanel.hidden = true;
      dom.diffResultStats.textContent = "解析失败，请先修正语法错误";
    } else {
      dom.diffEmptyState.hidden = false;
      dom.diffErrorView.hidden = true;
      dom.diffEqualBanner.hidden = true;
      dom.diffTreePanel.hidden = true;
      dom.diffListPanel.hidden = true;
      dom.diffResultStats.textContent = "等待输入对象 A 和对象 B";
    }
  }

  function selectDiffTab(tab, options) {
    const opts = options || {};
    if (state.diff.view !== "result") return;
    state.diff.activeTab = tab === "list" ? "list" : "tree";
    updateDiffChrome();
    renderActiveDiffPanel({ preserveScroll: true });
    if (opts.focus) {
      (state.diff.activeTab === "list" ? dom.diffListTab : dom.diffTreeTab).focus();
    }
  }

  function renderActiveDiffPanel(options) {
    if (state.diff.view !== "result" || !state.diff.result) return;
    if (state.diff.activeTab === "tree") {
      renderDiffTree(options);
    } else {
      renderDiffList(options);
    }
  }

  function nodeCompactText(node, maxLen) {
    if (!node) return "";
    const limit = maxLen || 120;
    if (node.type === "string") return JSON.stringify(node.value);
    if (node.type === "number" || node.type === "bigint") return node.raw;
    if (node.type === "boolean") return node.value ? "true" : "false";
    if (node.type === "null") return "null";
    if (node.type === "undefined") return "undefined";
    const text = Core.serializeJson(node, { minify: true });
    if (text.length <= limit) return text;
    return text.slice(0, limit - 1) + "…";
  }

  function nodePrettyText(node) {
    if (!node) return "";
    if (!isContainer(node)) {
      return nodeCompactText(node, 4000);
    }
    return Core.serializeJson(node, {
      indentUnit: "  ",
      minify: false,
      sortKeys: state.diff.sortKeys,
    });
  }

  function buildInertDiffChildren(astNode, parentPath, inheritedKind) {
    if (!astNode || !isContainer(astNode)) return [];
    if (astNode.type === "object") {
      const entries = state.diff.sortKeys
        ? astNode.entries.slice().sort(function (a, b) {
            return a.key < b.key ? -1 : a.key > b.key ? 1 : 0;
          })
        : astNode.entries;
      return entries.map(function (entry) {
        const childPath = Core.joinPath(parentPath, entry.key);
        return {
          kind: inheritedKind,
          path: childPath,
          key: entry.key,
          isIndex: false,
          left: inheritedKind === "removed" ? entry.value : null,
          right: inheritedKind === "added" ? entry.value : null,
          leftStart: inheritedKind === "removed" ? entry.start : null,
          rightStart: inheritedKind === "added" ? entry.start : null,
          typeChanged: false,
          children: [],
          inertAst: entry.value,
          diffCount: 0,
        };
      });
    }
    return astNode.items.map(function (item, idx) {
      const childPath = parentPath + "[" + idx + "]";
      return {
        kind: inheritedKind,
        path: childPath,
        key: idx,
        isIndex: true,
        left: inheritedKind === "removed" ? item : null,
        right: inheritedKind === "added" ? item : null,
        leftStart: inheritedKind === "removed" ? item.start : null,
        rightStart: inheritedKind === "added" ? item.start : null,
        typeChanged: false,
        children: [],
        inertAst: item,
        diffCount: 0,
      };
    });
  }

  function getDiffNodeChildren(diffNode) {
    if (diffNode.children && diffNode.children.length > 0) {
      return diffNode.children;
    }
    if (diffNode.kind === "added" && diffNode.right && isContainer(diffNode.right)) {
      return buildInertDiffChildren(diffNode.right, diffNode.path, "added");
    }
    if (diffNode.kind === "removed" && diffNode.left && isContainer(diffNode.left)) {
      return buildInertDiffChildren(diffNode.left, diffNode.path, "removed");
    }
    return [];
  }

  function diffNodeHasExpandableChildren(diffNode) {
    if (diffNode.children && diffNode.children.length > 0) return true;
    if (diffNode.kind === "added" && diffNode.right && isContainer(diffNode.right)) {
      return containerSize(diffNode.right) > 0;
    }
    if (diffNode.kind === "removed" && diffNode.left && isContainer(diffNode.left)) {
      return containerSize(diffNode.left) > 0;
    }
    return false;
  }

  function diffNodeMatchesQuery(diffNode, query) {
    if (!query) return true;
    if (diffNode.path && diffNode.path.toLowerCase().indexOf(query) !== -1) {
      return true;
    }
    if (
      !diffNode.isIndex &&
      diffNode.key !== null &&
      String(diffNode.key).toLowerCase().indexOf(query) !== -1
    ) {
      return true;
    }
    if (diffNode.left && !isContainer(diffNode.left)) {
      if (nodeCompactText(diffNode.left, 500).toLowerCase().indexOf(query) !== -1) {
        return true;
      }
    }
    if (diffNode.right && !isContainer(diffNode.right)) {
      if (nodeCompactText(diffNode.right, 500).toLowerCase().indexOf(query) !== -1) {
        return true;
      }
    }
    return false;
  }

  function diffSubtreeMatches(diffNode, query, onlyChanges) {
    if (onlyChanges && diffNode.kind === "equal") return false;
    if (diffNodeMatchesQuery(diffNode, query)) return true;
    const children = getDiffNodeChildren(diffNode);
    for (let i = 0; i < children.length; i++) {
      if (diffSubtreeMatches(children[i], query, onlyChanges)) return true;
    }
    return false;
  }

  function countDiffTreeMatches(diffNode, query, onlyChanges) {
    if (onlyChanges && diffNode.kind === "equal") return 0;
    let count = diffNodeMatchesQuery(diffNode, query) ? 1 : 0;
    const children = getDiffNodeChildren(diffNode);
    for (let i = 0; i < children.length; i++) {
      count += countDiffTreeMatches(children[i], query, onlyChanges);
    }
    return count;
  }

  function renderDiffTree(options) {
    const opts = options || {};
    const preserveScroll = !!opts.preserveScroll;
    const scrollTop = preserveScroll ? dom.diffTreeScroll.scrollTop : 0;
    const result = state.diff.result;
    const query = state.diff.treeSearch.trim().toLowerCase();
    const onlyChanges = state.diff.onlyChanges && result && !result.equal;

    dom.diffTreeRoot.textContent = "";
    dom.diffTreeRoot.hidden = true;
    dom.diffTreeNoMatch.hidden = true;
    dom.diffTreeMatch.hidden = !query;

    if (!result) {
      dom.diffTreeScroll.scrollTop = 0;
      return;
    }

    if (query) {
      const matchCount = countDiffTreeMatches(result.tree, query, onlyChanges);
      dom.diffTreeMatch.textContent = formatNumber(matchCount) + " 处匹配";
      if (matchCount === 0) {
        dom.diffTreeNoMatch.hidden = false;
        dom.diffTreeScroll.scrollTop = 0;
        return;
      }
    }

    dom.diffTreeRoot.hidden = false;
    renderDiffTreeNode(result.tree, dom.diffTreeRoot, query, onlyChanges, false);
    dom.diffTreeScroll.scrollTop = scrollTop;
  }

  function renderDiffTreeNode(diffNode, parent, query, onlyChanges, revealAll) {
    if (onlyChanges && diffNode.kind === "equal") {
      return false;
    }

    const selfMatches = !!query && diffNodeMatchesQuery(diffNode, query);
    const hasMatch = !!query && diffSubtreeMatches(diffNode, query, onlyChanges);

    if (query && !revealAll && !hasMatch) {
      return false;
    }

    const expandable = diffNodeHasExpandableChildren(diffNode);
    const open =
      expandable &&
      (query ? selfMatches || hasMatch : state.diff.expanded.has(diffNode.path));

    parent.appendChild(createDiffTreeRow(diffNode, expandable, open, query));

    if (expandable && open) {
      let children = getDiffNodeChildren(diffNode);
      if (onlyChanges) {
        children = children.filter(function (ch) {
          return ch.kind !== "equal";
        });
      }
      if (query && !revealAll && !selfMatches) {
        children = children.filter(function (ch) {
          return diffSubtreeMatches(ch, query, onlyChanges);
        });
      }

      if (children.length > 0) {
        const limit = state.diff.fullPaths.has(diffNode.path)
          ? children.length
          : TREE_CHILD_LIMIT;
        const childrenWrap = el("div", "tree-children");

        children.slice(0, limit).forEach(function (child) {
          renderDiffTreeNode(
            child,
            childrenWrap,
            query,
            onlyChanges,
            revealAll || selfMatches
          );
        });

        if (children.length > limit) {
          const moreWrap = el("div", "tree-more-wrap");
          const moreBtn = el(
            "button",
            "tree-more",
            "显示余下 " + formatNumber(children.length - limit) + " 项"
          );
          moreBtn.type = "button";
          moreBtn.addEventListener("click", function () {
            state.diff.fullPaths.add(diffNode.path);
            renderDiffTree({ preserveScroll: true });
          });
          moreWrap.appendChild(moreBtn);
          childrenWrap.appendChild(moreWrap);
        }

        parent.appendChild(childrenWrap);
      }
    }

    return true;
  }

  function createDiffTreeRow(diffNode, expandable, open, query) {
    const isRoot = diffNode.path === "$";
    const rowClasses = ["tree-row"];
    if (isRoot) rowClasses.push("tree-row-root");
    if (diffNode.kind === "added") rowClasses.push("diff-row-added");
    else if (diffNode.kind === "removed") rowClasses.push("diff-row-removed");
    else if (diffNode.kind === "changed") rowClasses.push("diff-row-changed");
    else if (diffNode.kind === "container_changed")
      rowClasses.push("diff-row-container-changed");
    else rowClasses.push("diff-row-equal");

    const row = el("div", rowClasses.join(" "));
    row.setAttribute("role", "treeitem");
    row.dataset.path = diffNode.path;

    if (expandable) {
      row.setAttribute("aria-expanded", open ? "true" : "false");
      if (query) {
        const staticToggle = el("span", "tree-toggle");
        staticToggle.appendChild(createIcon("i-chevron-down"));
        staticToggle.setAttribute("aria-hidden", "true");
        row.appendChild(staticToggle);
      } else {
        const toggle = el("button", "tree-toggle");
        toggle.type = "button";
        toggle.title = open ? "折叠" : "展开";
        toggle.setAttribute("aria-label", (open ? "折叠 " : "展开 ") + diffNode.path);
        toggle.appendChild(
          createIcon(open ? "i-chevron-down" : "i-chevron-right")
        );
        toggle.addEventListener("click", function (event) {
          event.stopPropagation();
          toggleDiffTreePath(diffNode.path);
        });
        row.appendChild(toggle);
      }
    } else {
      row.appendChild(el("span", "tree-spacer"));
    }

    // Diff status badge
    if (diffNode.kind === "added") {
      row.appendChild(el("span", "diff-badge diff-badge-added", "+"));
    } else if (diffNode.kind === "removed") {
      row.appendChild(el("span", "diff-badge diff-badge-removed", "−"));
    } else if (diffNode.kind === "changed") {
      row.appendChild(el("span", "diff-badge diff-badge-changed", "~"));
    } else if (diffNode.kind === "container_changed") {
      row.appendChild(
        el(
          "span",
          "diff-badge diff-badge-container",
          formatNumber(diffNode.diffCount) + " 差异"
        )
      );
    } else {
      row.appendChild(el("span", "diff-badge diff-badge-equal", "="));
    }

    // Key / Index / Root
    if (isRoot) {
      row.appendChild(el("span", "tree-key tree-key-root", "$"));
    } else if (diffNode.isIndex) {
      row.appendChild(el("span", "tree-index", "[" + diffNode.key + "]"));
      row.appendChild(el("span", "tree-colon", ":"));
    } else {
      const keyEl = el("span", "tree-key");
      appendHighlightedText(keyEl, String(diffNode.key), query);
      row.appendChild(keyEl);
      row.appendChild(el("span", "tree-colon", ":"));
    }

    // Value rendering
    if (diffNode.kind === "changed") {
      const wrap = el("span", "diff-inline-change");
      const oldText = nodeCompactText(diffNode.left, 100);
      const newText = nodeCompactText(diffNode.right, 100);

      const oldSpan = el("span", "diff-val-old");
      appendHighlightedText(oldSpan, oldText, query);
      oldSpan.title = "对象 A：" + nodePrettyText(diffNode.left).slice(0, 800);

      const newSpan = el("span", "diff-val-new");
      appendHighlightedText(newSpan, newText, query);
      newSpan.title = "对象 B：" + nodePrettyText(diffNode.right).slice(0, 800);

      wrap.appendChild(oldSpan);
      wrap.appendChild(el("span", "diff-val-arrow", "→"));
      wrap.appendChild(newSpan);

      if (diffNode.typeChanged) {
        wrap.appendChild(
          el(
            "span",
            "diff-val-note diff-val-note-type",
            Core.nodeTypeLabel(diffNode.left) +
              " → " +
              Core.nodeTypeLabel(diffNode.right)
          )
        );
      }

      row.appendChild(wrap);
    } else if (diffNode.kind === "added") {
      const target = diffNode.right;
      if (isContainer(target)) {
        const size = containerSize(target);
        row.appendChild(
          el(
            "span",
            "tree-bracket",
            target.type === "object"
              ? size === 0
                ? "{}"
                : "{"
              : size === 0
              ? "[]"
              : "["
          )
        );
        if (size > 0) {
          row.appendChild(el("span", "tree-count", formatNumber(size)));
          row.appendChild(
            el("span", "tree-bracket", target.type === "object" ? "}" : "]")
          );
        }
      } else {
        const val = el("span", "tree-value tree-value-" + target.type);
        const txt = nodeCompactText(target, 240);
        appendHighlightedText(val, txt, query);
        val.title = txt;
        row.appendChild(val);
      }
      if (!diffNode.inertAst) {
        row.appendChild(
          el("span", "diff-val-note diff-val-note-added", "仅 B 有")
        );
      }
    } else if (diffNode.kind === "removed") {
      const target = diffNode.left;
      if (isContainer(target)) {
        const size = containerSize(target);
        row.appendChild(
          el(
            "span",
            "tree-bracket",
            target.type === "object"
              ? size === 0
                ? "{}"
                : "{"
              : size === 0
              ? "[]"
              : "["
          )
        );
        if (size > 0) {
          row.appendChild(el("span", "tree-count", formatNumber(size)));
          row.appendChild(
            el("span", "tree-bracket", target.type === "object" ? "}" : "]")
          );
        }
      } else {
        const val = el("span", "tree-value tree-value-" + target.type);
        const txt = nodeCompactText(target, 240);
        appendHighlightedText(val, txt, query);
        val.title = txt;
        row.appendChild(val);
      }
      if (!diffNode.inertAst) {
        row.appendChild(
          el("span", "diff-val-note diff-val-note-removed", "B 缺失")
        );
      }
    } else {
      const target = diffNode.left || diffNode.right;
      if (isContainer(target)) {
        const sizeA = diffNode.left ? containerSize(diffNode.left) : 0;
        const sizeB = diffNode.right ? containerSize(diffNode.right) : 0;
        const isObj = target.type === "object";
        row.appendChild(el("span", "tree-bracket", isObj ? "{" : "["));
        row.appendChild(
          el(
            "span",
            "tree-count",
            sizeA === sizeB
              ? formatNumber(sizeA)
              : formatNumber(sizeA) + " → " + formatNumber(sizeB)
          )
        );
        row.appendChild(el("span", "tree-bracket", isObj ? "}" : "]"));
      } else {
        const val = el("span", "tree-value tree-value-" + target.type);
        const txt = nodeCompactText(target, 240);
        appendHighlightedText(val, txt, query);
        val.title = txt;
        row.appendChild(val);
      }
    }

    // Hover actions: locate A, locate B, copy path
    const actions = el("div", "diff-row-actions");

    if (typeof diffNode.leftStart === "number") {
      const btnA = el("button", "diff-mini-btn", "A");
      btnA.type = "button";
      btnA.title = "在对象 A 中定位 " + diffNode.path;
      btnA.addEventListener("click", function (event) {
        event.stopPropagation();
        focusDiffInputAt("a", diffNode.leftStart);
      });
      actions.appendChild(btnA);
    }

    if (typeof diffNode.rightStart === "number") {
      const btnB = el("button", "diff-mini-btn", "B");
      btnB.type = "button";
      btnB.title = "在对象 B 中定位 " + diffNode.path;
      btnB.addEventListener("click", function (event) {
        event.stopPropagation();
        focusDiffInputAt("b", diffNode.rightStart);
      });
      actions.appendChild(btnB);
    }

    const copyBtn = el("button", "diff-mini-btn");
    copyBtn.type = "button";
    copyBtn.title = "复制路径 " + diffNode.path;
    copyBtn.setAttribute("aria-label", "复制路径 " + diffNode.path);
    copyBtn.appendChild(createIcon("i-copy"));
    copyBtn.addEventListener("click", async function (event) {
      event.stopPropagation();
      const copied = await copyText(diffNode.path);
      showToast(copied ? "已复制路径 " + diffNode.path : "复制失败", {
        tone: copied ? "success" : "danger",
      });
    });
    actions.appendChild(copyBtn);

    row.appendChild(actions);
    return row;
  }

  function toggleDiffTreePath(path) {
    if (state.diff.expanded.has(path)) state.diff.expanded.delete(path);
    else state.diff.expanded.add(path);
    renderDiffTree({ preserveScroll: true });
  }

  function expandAllDiffTree() {
    if (!state.diff.result) return;
    const next = new Set();
    let count = 0;
    const MAX_NODES = 1500;

    (function walk(node) {
      if (count >= MAX_NODES) return;
      if (diffNodeHasExpandableChildren(node)) {
        next.add(node.path);
        count++;
        const children = getDiffNodeChildren(node);
        for (let i = 0; i < children.length; i++) {
          walk(children[i]);
        }
      }
    })(state.diff.result.tree);

    state.diff.expanded = next;
    state.diff.fullPaths = new Set();
    renderDiffTree({ preserveScroll: true });

    if (count >= MAX_NODES) {
      showToast("节点较多，已展开前 " + formatNumber(MAX_NODES) + " 个容器", {
        tone: "warning",
      });
    }
  }

  function collapseAllDiffTree() {
    state.diff.expanded = new Set(["$"]);
    state.diff.fullPaths = new Set();
    renderDiffTree({ preserveScroll: true });
  }

  function describeChange(change) {
    if (change.type === "added") {
      return {
        tag: change.isIndex ? "新增元素" : "新增属性",
        desc: "仅对象 B 存在",
        tagClass: "diff-card-tag-added",
      };
    }
    if (change.type === "removed") {
      return {
        tag: change.isIndex ? "缺失元素" : "缺失属性",
        desc: "仅对象 A 存在，对象 B 缺失",
        tagClass: "diff-card-tag-removed",
      };
    }
    if (change.typeChanged) {
      return {
        tag: "类型变更",
        desc:
          Core.nodeTypeLabel(change.left) +
          " → " +
          Core.nodeTypeLabel(change.right),
        tagClass: "diff-card-tag-changed",
      };
    }
    return {
      tag: "值不同",
      desc: "同一路径的值发生变化",
      tagClass: "diff-card-tag-changed",
    };
  }

  function renderDiffList(options) {
    const opts = options || {};
    const preserveScroll = !!opts.preserveScroll;
    const scrollTop = preserveScroll ? dom.diffListScroll.scrollTop : 0;
    const result = state.diff.result;

    dom.diffListRoot.textContent = "";
    dom.diffListNoMatch.hidden = true;
    dom.diffListMatch.hidden = true;

    if (!result) return;

    const filter = state.diff.filter;
    const query = state.diff.listSearch.trim().toLowerCase();

    const filtered = result.changes.filter(function (change) {
      if (filter !== "all" && change.type !== filter) return false;
      if (!query) return true;
      if (change.path.toLowerCase().indexOf(query) !== -1) return true;
      if (change.left && nodeCompactText(change.left, 400).toLowerCase().indexOf(query) !== -1) {
        return true;
      }
      if (change.right && nodeCompactText(change.right, 400).toLowerCase().indexOf(query) !== -1) {
        return true;
      }
      return false;
    });

    if (query) {
      dom.diffListMatch.hidden = false;
      dom.diffListMatch.textContent = formatNumber(filtered.length) + " 项匹配";
    }

    if (filtered.length === 0) {
      dom.diffListNoMatch.hidden = false;
      dom.diffListNoMatch.textContent = result.equal
        ? "两份数据完全一致，没有差异项"
        : "当前筛选条件下没有差异项";
      dom.diffListScroll.scrollTop = 0;
      return;
    }

    const limit = state.diff.listLimit;
    const visible = filtered.slice(0, limit);

    visible.forEach(function (change) {
      const meta = describeChange(change);
      const card = el("article", "diff-card diff-card-" + change.type);

      const head = el("div", "diff-card-head");
      const metaWrap = el("div", "diff-card-meta");
      metaWrap.appendChild(el("span", "diff-card-tag " + meta.tagClass, meta.tag));

      const pathEl = el("span", "diff-card-path");
      appendHighlightedText(pathEl, change.path, query);
      pathEl.title = change.path;
      metaWrap.appendChild(pathEl);

      metaWrap.appendChild(el("span", "diff-card-desc", meta.desc));
      head.appendChild(metaWrap);

      const actions = el("div", "diff-card-actions");

      if (typeof change.leftStart === "number") {
        const locateA = el("button", "diff-mini-btn", "定位 A");
        locateA.type = "button";
        locateA.addEventListener("click", function () {
          focusDiffInputAt("a", change.leftStart);
        });
        actions.appendChild(locateA);
      }

      if (typeof change.rightStart === "number") {
        const locateB = el("button", "diff-mini-btn", "定位 B");
        locateB.type = "button";
        locateB.addEventListener("click", function () {
          focusDiffInputAt("b", change.rightStart);
        });
        actions.appendChild(locateB);
      }

      const copyPathBtn = el("button", "diff-mini-btn");
      copyPathBtn.type = "button";
      copyPathBtn.title = "复制路径 " + change.path;
      copyPathBtn.setAttribute("aria-label", "复制路径 " + change.path);
      copyPathBtn.appendChild(createIcon("i-copy"));
      copyPathBtn.addEventListener("click", async function () {
        const copied = await copyText(change.path);
        showToast(copied ? "已复制路径 " + change.path : "复制失败", {
          tone: copied ? "success" : "danger",
        });
      });
      actions.appendChild(copyPathBtn);

      head.appendChild(actions);
      card.appendChild(head);

      const body = el("div", "diff-card-body");

      // Side A
      const sideA = el(
        "div",
        "diff-card-side" +
          (change.type === "removed" || change.type === "changed" ? " is-del" : "")
      );
      const labelA = el("div", "diff-card-side-label");
      labelA.appendChild(el("span", null, "对象 A（基准）"));
      labelA.appendChild(
        el("span", "diff-card-side-type", Core.nodeTypeLabel(change.left))
      );
      sideA.appendChild(labelA);

      if (change.left) {
        const preA = el("pre", "diff-card-code");
        preA.textContent = nodePrettyText(change.left);
        sideA.appendChild(preA);
      } else {
        sideA.appendChild(
          el(
            "span",
            "diff-card-missing",
            change.isIndex ? "对象 A 中无此元素" : "对象 A 中无此属性"
          )
        );
      }

      // Side B
      const sideB = el(
        "div",
        "diff-card-side" +
          (change.type === "added" || change.type === "changed" ? " is-add" : "")
      );
      const labelB = el("div", "diff-card-side-label");
      labelB.appendChild(el("span", null, "对象 B（对比）"));
      labelB.appendChild(
        el("span", "diff-card-side-type", Core.nodeTypeLabel(change.right))
      );
      sideB.appendChild(labelB);

      if (change.right) {
        const preB = el("pre", "diff-card-code");
        preB.textContent = nodePrettyText(change.right);
        sideB.appendChild(preB);
      } else {
        sideB.appendChild(
          el(
            "span",
            "diff-card-missing",
            change.isIndex ? "对象 B 中缺失此元素" : "对象 B 中缺失此属性"
          )
        );
      }

      body.appendChild(sideA);
      body.appendChild(sideB);
      card.appendChild(body);
      dom.diffListRoot.appendChild(card);
    });

    if (filtered.length > limit) {
      const moreWrap = el("div", "tree-more-wrap");
      const moreBtn = el(
        "button",
        "tree-more",
        "显示余下 " + formatNumber(filtered.length - limit) + " 项差异"
      );
      moreBtn.type = "button";
      moreBtn.addEventListener("click", function () {
        state.diff.listLimit += DIFF_LIST_PAGE_SIZE;
        renderDiffList({ preserveScroll: true });
      });
      moreWrap.appendChild(moreBtn);
      dom.diffListRoot.appendChild(moreWrap);
    }

    dom.diffListScroll.scrollTop = scrollTop;
  }

  function buildDiffReportJson() {
    if (!state.diff.result) return "";
    const result = state.diff.result;
    const report = {
      equal: result.equal,
      summary: result.summary,
      changes: result.changes.map(function (c) {
        const item = {
          type: c.type,
          path: c.path,
        };
        if (c.typeChanged) item.typeChanged = true;
        if (c.left) {
          item.leftType = Core.nodeTypeLabel(c.left);
          item.left = Core.serializeJson(c.left, { minify: true });
        }
        if (c.right) {
          item.rightType = Core.nodeTypeLabel(c.right);
          item.right = Core.serializeJson(c.right, { minify: true });
        }
        return item;
      }),
    };
    return JSON.stringify(report, null, 2);
  }

  async function copyDiffReport() {
    if (!state.diff.result) return;
    const text = buildDiffReportJson();
    const copied = await copyText(text);
    showToast(copied ? "已复制 JSON 差异报告" : "复制失败", {
      tone: copied ? "success" : "danger",
    });
  }

  function toggleDiffResultExpand(force) {
    const next =
      typeof force === "boolean" ? force : !state.diff.resultExpanded;
    state.diff.resultExpanded = next;
    dom.diffWorkspace.classList.toggle("is-result-expanded", next);
    dom.diffToggleExpandBtn.setAttribute("aria-pressed", next ? "true" : "false");
    dom.diffToggleExpandLabel.textContent = next ? "还原输入区" : "展开结果";
    dom.diffToggleExpandBtn.title = next ? "恢复显示对象 A/B 输入区" : "展开对比结果区";
  }

  function handleDiffInput(side) {
    updateDiffEditorMetrics(side);
    scheduleAutoDiff();
  }

  function formatDiffSide(side) {
    const d = getDiffSideDom(side);
    const raw = d.input.value;
    if (!raw.trim()) {
      showToast("对象 " + side.toUpperCase() + " 为空", { tone: "warning" });
      d.input.focus();
      return;
    }
    try {
      const parsed = Core.parseJsonOrObject(raw);
      const formatted = Core.serializeJson(parsed.ast, {
        indentUnit: getIndentUnit(),
        minify: false,
        sortKeys: state.diff.sortKeys,
      });
      d.input.value = formatted;
      updateDiffEditorMetrics(side);
      runDiff({ quiet: true });
      showToast("已格式化对象 " + side.toUpperCase(), { tone: "success" });
    } catch (error) {
      const record = normalizeParseError(error, raw);
      const pos = indexToPosition(raw, record.index);
      showToast(
        "对象 " +
          side.toUpperCase() +
          " 第 " +
          pos.line +
          " 行第 " +
          pos.column +
          " 列 · " +
          record.message,
        {
          tone: "danger",
          duration: 5000,
          actionLabel: "定位",
          onAction: function () {
            focusDiffInputAt(side, record.index);
          },
        }
      );
    }
  }

  function clearDiffSide(side) {
    const d = getDiffSideDom(side);
    if (!d.input.value) {
      d.input.focus();
      return;
    }
    const prevValue = d.input.value;
    const prevFileName = side === "a" ? state.diff.fileNameA : state.diff.fileNameB;
    d.input.value = "";
    if (side === "a") state.diff.fileNameA = null;
    else state.diff.fileNameB = null;
    updateDiffEditorMetrics(side);
    runDiff({ quiet: true, auto: true });
    d.input.focus();

    showToast("已清空对象 " + side.toUpperCase(), {
      tone: "success",
      actionLabel: "撤销",
      duration: 5000,
      onAction: function () {
        d.input.value = prevValue;
        if (side === "a") state.diff.fileNameA = prevFileName;
        else state.diff.fileNameB = prevFileName;
        updateDiffEditorMetrics(side);
        runDiff({ quiet: true });
        showToast("已撤销", { tone: "success" });
      },
    });
  }

  function swapDiffSides() {
    const valA = dom.diffInputA.value;
    const valB = dom.diffInputB.value;
    if (!valA && !valB) {
      showToast("两边输入均为空", { tone: "warning" });
      return;
    }
    dom.diffInputA.value = valB;
    dom.diffInputB.value = valA;
    const tmpName = state.diff.fileNameA;
    state.diff.fileNameA = state.diff.fileNameB;
    state.diff.fileNameB = tmpName;
    updateDiffEditorMetrics("a");
    updateDiffEditorMetrics("b");
    runDiff({ quiet: true });
    showToast("已交换对象 A 与对象 B", { tone: "success" });
  }

  function loadDiffSample(options) {
    const opts = options || {};
    const prevA = dom.diffInputA.value;
    const prevB = dom.diffInputB.value;
    const hasPrev = prevA.length > 0 || prevB.length > 0;

    if (state.diff.resultExpanded) {
      toggleDiffResultExpand(false);
    }

    dom.diffInputA.value = DIFF_SAMPLE_A;
    dom.diffInputB.value = DIFF_SAMPLE_B;
    state.diff.fileNameA = null;
    state.diff.fileNameB = null;
    updateDiffEditorMetrics("a");
    updateDiffEditorMetrics("b");
    dom.diffInputA.scrollTop = 0;
    dom.diffInputB.scrollTop = 0;
    syncDiffGutter("a");
    syncDiffGutter("b");

    runDiff({ quiet: true });

    if (!opts.silent) {
      if (hasPrev) {
        showToast("已载入对比示例（JSON vs JS 对象）", {
          tone: "success",
          actionLabel: "撤销",
          duration: 6000,
          onAction: function () {
            dom.diffInputA.value = prevA;
            dom.diffInputB.value = prevB;
            updateDiffEditorMetrics("a");
            updateDiffEditorMetrics("b");
            runDiff({ quiet: true, auto: true });
            showToast("已撤销", { tone: "success" });
          },
        });
      } else {
        showToast("已载入对比示例（JSON vs JS 对象）", { tone: "success" });
      }
    }
  }

  async function handleDiffFile(file, side) {
    if (!file) return;
    if (!isReadableFile(file)) {
      showToast("请打开 .json 或文本文件", { tone: "warning" });
      return;
    }
    if (file.size > MAX_FILE_SIZE) {
      showToast("文件超过 40 MB，浏览器处理起来可能很卡", { tone: "danger" });
      return;
    }
    let text;
    try {
      text = await readFileText(file);
    } catch (error) {
      showToast("读取文件失败", { tone: "danger" });
      return;
    }

    const d = getDiffSideDom(side);
    d.input.value = text;
    if (side === "a") state.diff.fileNameA = file.name;
    else state.diff.fileNameB = file.name;
    updateDiffEditorMetrics(side);
    d.input.scrollTop = 0;
    syncDiffGutter(side);
    runDiff({ quiet: true, auto: true });
    showToast("已载入到对象 " + side.toUpperCase() + "：" + file.name, {
      tone: "success",
    });
  }

  function startDiffResize(event) {
    if (window.innerWidth <= 960 || state.diff.resultExpanded) return;
    event.preventDefault();
    state.diff.dragState = {
      pointerId: event.pointerId,
      rect: dom.diffWorkspace.getBoundingClientRect(),
    };
    document.body.classList.add("is-resizing-row");
    dom.diffResizer.classList.add("is-dragging");
    try {
      dom.diffResizer.setPointerCapture(event.pointerId);
    } catch (error) {
      /* best effort */
    }
  }

  function moveDiffResize(event) {
    if (!state.diff.dragState) return;
    event.preventDefault();
    const rect = state.diff.dragState.rect;
    const styles = window.getComputedStyle(dom.diffWorkspace);
    const padTop = parseFloat(styles.paddingTop) || 0;
    const padBottom = parseFloat(styles.paddingBottom) || 0;
    const usable = rect.height - padTop - padBottom;
    const y = event.clientY - rect.top - padTop - 6;
    const ratio = (y / (usable - 12)) * 100;
    applyDiffSplit(ratio, false);
  }

  function endDiffResize() {
    if (!state.diff.dragState) return;
    state.diff.dragState = null;
    document.body.classList.remove("is-resizing-row");
    dom.diffResizer.classList.remove("is-dragging");
    storageSet(STORAGE_KEYS.diffSplit, String(state.diff.split));
  }

  function handleDiffResizeKeydown(event) {
    if (event.key !== "ArrowUp" && event.key !== "ArrowDown") return;
    event.preventDefault();
    applyDiffSplit(
      state.diff.split + (event.key === "ArrowDown" ? 2 : -2),
      true
    );
  }

  function handleDiffTabsKeydown(event) {
    if (
      event.key !== "ArrowLeft" &&
      event.key !== "ArrowRight" &&
      event.key !== "Home" &&
      event.key !== "End"
    ) {
      return;
    }
    event.preventDefault();
    const tabs = [dom.diffTreeTab, dom.diffListTab].filter(function (tab) {
      return !tab.disabled;
    });
    if (!tabs.length) return;
    const currentIndex = tabs.indexOf(document.activeElement);
    let nextIndex = 0;
    if (event.key === "ArrowRight") nextIndex = (currentIndex + 1) % tabs.length;
    else if (event.key === "ArrowLeft")
      nextIndex = (currentIndex - 1 + tabs.length) % tabs.length;
    else if (event.key === "End") nextIndex = tabs.length - 1;
    const next = tabs[nextIndex];
    selectDiffTab(next === dom.diffListTab ? "list" : "tree", { focus: true });
  }

  function handleTextareaTab(textarea, onFallbackInput, event) {
    if (event.key !== "Tab" || event.metaKey || event.ctrlKey) return;
    event.preventDefault();
    const start = textarea.selectionStart;
    const end = textarea.selectionEnd;
    const tab = "  ";

    if (start === end) {
      try {
        const inserted = document.execCommand("insertText", false, tab);
        if (!inserted) throw new Error("insertText unavailable");
      } catch (error) {
        textarea.setRangeText(tab, start, end, "end");
        onFallbackInput();
      }
    } else {
      const selected = textarea.value.slice(start, end);
      const indented = selected
        .split("\n")
        .map(function (line) {
          return tab + line;
        })
        .join("\n");
      try {
        textarea.setSelectionRange(start, end);
        document.execCommand("insertText", false, indented);
      } catch (error) {
        textarea.setRangeText(indented, start, end, "select");
        onFallbackInput();
      }
    }
  }

  /* ============================================================
     Event handlers
     ============================================================ */

  function handleGlobalKeydown(event) {
    const mod = event.metaKey || event.ctrlKey;
    const key = event.key.toLowerCase();

    if (state.activeView === "diff") {
      if (mod && !event.shiftKey && event.key === "Enter") {
        event.preventDefault();
        runDiff();
        return;
      }

      if (mod && event.shiftKey && key === "x") {
        event.preventDefault();
        swapDiffSides();
        return;
      }
    } else {
      if (mod && !event.shiftKey && event.key === "Enter") {
        event.preventDefault();
        processJson("formatted");
        return;
      }

      if (mod && event.shiftKey && key === "m") {
        event.preventDefault();
        processJson("minified");
        return;
      }

      if (mod && !event.shiftKey && key === "o") {
        event.preventDefault();
        state.diff.fileTarget = null;
        dom.fileInput.click();
        return;
      }

      if (mod && !event.shiftKey && key === "s") {
        if (state.resultText) {
          event.preventDefault();
          downloadResult();
        }
        return;
      }
    }

    if (event.key === "Escape") {
      if (!dom.dropOverlay.hidden) {
        state.dragDepth = 0;
        dom.dropOverlay.hidden = true;
      }
    }
  }

  function handleEditorKeydown(event) {
    handleTextareaTab(dom.input, handleInput, event);
  }

  function handleTabsKeydown(event) {
    if (
      event.key !== "ArrowLeft" &&
      event.key !== "ArrowRight" &&
      event.key !== "Home" &&
      event.key !== "End"
    ) {
      return;
    }

    event.preventDefault();
    const tabs = [dom.resultTab, dom.treeTab].filter(function (tab) {
      return !tab.disabled;
    });
    if (!tabs.length) return;

    const currentIndex = tabs.indexOf(document.activeElement);
    let nextIndex = 0;

    if (event.key === "ArrowRight") {
      nextIndex = (currentIndex + 1) % tabs.length;
    } else if (event.key === "ArrowLeft") {
      nextIndex =
        (currentIndex - 1 + tabs.length) % tabs.length;
    } else if (event.key === "End") {
      nextIndex = tabs.length - 1;
    }

    const next = tabs[nextIndex];
    selectTab(next === dom.treeTab ? "tree" : "result", {
      focus: true,
    });
  }

  function handleSearchInput() {
    if (state.treeTimer) {
      clearTimeout(state.treeTimer);
      state.treeTimer = null;
    }

    const value = dom.treeSearch.value;
    state.treeTimer = setTimeout(function () {
      state.treeTimer = null;
      if (dom.treeSearch.value !== value) return;
      state.treeSearch = value;
      renderTree({ preserveScroll: false });
    }, 140);
  }

  function flushSearch() {
    if (state.treeTimer) {
      clearTimeout(state.treeTimer);
      state.treeTimer = null;
    }
    state.treeSearch = dom.treeSearch.value;
    renderTree({ preserveScroll: false });
  }

  function startResize(event) {
    if (window.innerWidth <= 960) return;
    event.preventDefault();
    state.dragState = {
      pointerId: event.pointerId,
      rect: dom.workspace.getBoundingClientRect(),
    };
    document.body.classList.add("is-resizing");
    dom.resizer.classList.add("is-dragging");
    try {
      dom.resizer.setPointerCapture(event.pointerId);
    } catch (error) {
      /* pointer capture is best effort */
    }
  }

  function moveResize(event) {
    if (!state.dragState) return;
    event.preventDefault();

    const rect = state.dragState.rect;
    const styles = window.getComputedStyle(dom.workspace);
    const padLeft = parseFloat(styles.paddingLeft) || 0;
    const padRight = parseFloat(styles.paddingRight) || 0;
    const usable = rect.width - padLeft - padRight;
    const x = event.clientX - rect.left - padLeft - 6;
    const ratio = (x / (usable - 12)) * 100;
    applySplit(ratio, false);
  }

  function endResize() {
    if (!state.dragState) return;
    state.dragState = null;
    document.body.classList.remove("is-resizing");
    dom.resizer.classList.remove("is-dragging");
    storageSet(STORAGE_KEYS.split, String(state.split));
  }

  function handleResizeKeydown(event) {
    if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") {
      return;
    }
    event.preventDefault();
    applySplit(
      state.split + (event.key === "ArrowRight" ? 2 : -2),
      true
    );
  }

  function hasFiles(event) {
    if (!event.dataTransfer) return false;
    const types = event.dataTransfer.types;
    if (!types) return false;
    for (let i = 0; i < types.length; i++) {
      if (types[i] === "Files") return true;
    }
    return false;
  }

  function handleDragEnter(event) {
    if (!hasFiles(event)) return;
    event.preventDefault();
    state.dragDepth++;
    dom.dropOverlay.hidden = false;
  }

  function handleDragOver(event) {
    if (!hasFiles(event)) return;
    event.preventDefault();
    if (event.dataTransfer) event.dataTransfer.dropEffect = "copy";
    if (dom.dropOverlay.hidden) dom.dropOverlay.hidden = false;
  }

  function handleDragLeave(event) {
    if (!hasFiles(event) && state.dragDepth === 0) return;
    state.dragDepth = Math.max(0, state.dragDepth - 1);
    if (state.dragDepth === 0) dom.dropOverlay.hidden = true;
  }

  function handleDrop(event) {
    if (!hasFiles(event)) return;
    event.preventDefault();
    state.dragDepth = 0;
    dom.dropOverlay.hidden = true;

    const files = event.dataTransfer && event.dataTransfer.files;
    if (!files || files.length === 0) return;

    if (state.activeView === "diff") {
      if (files.length >= 2) {
        handleDiffFile(files[0], "a");
        handleDiffFile(files[1], "b");
        return;
      }
      const target = event.target;
      let side = "a";
      if (target && dom.diffPaneB.contains(target)) {
        side = "b";
      } else if (target && dom.diffPaneA.contains(target)) {
        side = "a";
      } else if (dom.diffInputA.value.trim() && !dom.diffInputB.value.trim()) {
        side = "b";
      }
      handleDiffFile(files[0], side);
      return;
    }

    handleFile(files[0]);
  }

  function updateFileFromInput() {
    const file = dom.fileInput.files && dom.fileInput.files[0];
    const diffTarget = state.diff.fileTarget;
    state.diff.fileTarget = null;
    if (file) {
      if (diffTarget === "a" || diffTarget === "b") {
        handleDiffFile(file, diffTarget);
      } else {
        handleFile(file);
      }
    }
    dom.fileInput.value = "";
  }

  /* ============================================================
     Binding and init
     ============================================================ */

  function bindEvents() {
    /* Menu navigation */
    dom.navFormatBtn.addEventListener("click", function () {
      switchView("format");
    });
    dom.navDiffBtn.addEventListener("click", function () {
      switchView("diff");
    });
    dom.navFormatBtn.addEventListener("keydown", handleNavKeydown);
    dom.navDiffBtn.addEventListener("keydown", handleNavKeydown);

    /* Format workspace events */
    dom.formatBtn.addEventListener("click", function () {
      processJson("formatted");
    });
    dom.minifyBtn.addEventListener("click", function () {
      processJson("minified");
    });
    dom.validateBtn.addEventListener("click", validateOnly);
    dom.themeBtn.addEventListener("click", toggleTheme);

    dom.openBtn.addEventListener("click", function () {
      state.diff.fileTarget = null;
      dom.fileInput.click();
    });
    dom.fileInput.addEventListener("change", updateFileFromInput);

    dom.sampleBtn.addEventListener("click", function () {
      loadSample();
    });
    dom.emptySampleBtn.addEventListener("click", function () {
      loadSample();
    });
    dom.clearBtn.addEventListener("click", clearAll);

    dom.copyBtn.addEventListener("click", copyResult);
    dom.downloadBtn.addEventListener("click", downloadResult);

    dom.resultTab.addEventListener("click", function () {
      selectTab("result");
    });
    dom.treeTab.addEventListener("click", function () {
      selectTab("tree");
    });
    dom.resultTab.addEventListener("keydown", handleTabsKeydown);
    dom.treeTab.addEventListener("keydown", handleTabsKeydown);

    dom.treeSearch.addEventListener("input", handleSearchInput);
    dom.treeSearch.addEventListener("keydown", function (event) {
      if (event.key === "Enter") {
        event.preventDefault();
        flushSearch();
      } else if (event.key === "Escape") {
        event.preventDefault();
        cancelTreeSearchTimer();
        dom.treeSearch.value = "";
        state.treeSearch = "";
        renderTree({ preserveScroll: false });
        dom.treeSearch.blur();
      }
    });

    dom.expandAllBtn.addEventListener("click", expandAllTree);
    dom.collapseAllBtn.addEventListener("click", collapseAllTree);

    dom.indentSelect.addEventListener("change", function () {
      state.indent = dom.indentSelect.value;
      storageSet(STORAGE_KEYS.indent, state.indent);

      if (state.view === "result" && state.ast) {
        if (state.stale) {
          scheduleAutoFormat();
        } else if (state.mode !== "minified") {
          rebuildOutput();
        }
      }
    });

    dom.sortBtn.addEventListener("click", function () {
      state.sortKeys = !state.sortKeys;
      storageSet(STORAGE_KEYS.sort, state.sortKeys ? "1" : "0");
      updateSortButton();

      if (state.view === "result" && state.ast) {
        if (state.stale) {
          scheduleAutoFormat();
        } else {
          rebuildOutput();
        }
      }
    });

    dom.input.addEventListener("input", handleInput);
    dom.input.addEventListener("keydown", handleEditorKeydown);
    dom.input.addEventListener("scroll", syncInputGutter);
    dom.input.addEventListener("keyup", updateCaretPosition);
    dom.input.addEventListener("click", updateCaretPosition);
    dom.input.addEventListener("select", updateCaretPosition);

    /* Diff workspace events */
    dom.diffRunBtn.addEventListener("click", function () {
      runDiff();
    });
    dom.diffSwapBtn.addEventListener("click", swapDiffSides);
    dom.diffSampleBtn.addEventListener("click", function () {
      loadDiffSample();
    });
    dom.diffEmptySampleBtn.addEventListener("click", function () {
      loadDiffSample();
    });

    dom.diffOpenABtn.addEventListener("click", function () {
      state.diff.fileTarget = "a";
      dom.fileInput.click();
    });
    dom.diffOpenBBtn.addEventListener("click", function () {
      state.diff.fileTarget = "b";
      dom.fileInput.click();
    });
    dom.diffFormatABtn.addEventListener("click", function () {
      formatDiffSide("a");
    });
    dom.diffFormatBBtn.addEventListener("click", function () {
      formatDiffSide("b");
    });
    dom.diffClearABtn.addEventListener("click", function () {
      clearDiffSide("a");
    });
    dom.diffClearBBtn.addEventListener("click", function () {
      clearDiffSide("b");
    });

    ["a", "b"].forEach(function (side) {
      const d = getDiffSideDom(side);
      d.input.addEventListener("input", function () {
        handleDiffInput(side);
      });
      d.input.addEventListener("keydown", function (event) {
        handleTextareaTab(
          d.input,
          function () {
            handleDiffInput(side);
          },
          event
        );
      });
      d.input.addEventListener("scroll", function () {
        syncDiffGutter(side);
      });
      d.input.addEventListener("keyup", function () {
        updateDiffCaretPosition(side);
      });
      d.input.addEventListener("click", function () {
        updateDiffCaretPosition(side);
      });
      d.input.addEventListener("select", function () {
        updateDiffCaretPosition(side);
      });
    });

    dom.diffTreeTab.addEventListener("click", function () {
      selectDiffTab("tree");
    });
    dom.diffListTab.addEventListener("click", function () {
      selectDiffTab("list");
    });
    dom.diffTreeTab.addEventListener("keydown", handleDiffTabsKeydown);
    dom.diffListTab.addEventListener("keydown", handleDiffTabsKeydown);

    dom.diffCopyReportBtn.addEventListener("click", copyDiffReport);
    dom.diffToggleExpandBtn.addEventListener("click", function () {
      toggleDiffResultExpand();
    });

    dom.diffTreeSearch.addEventListener("input", function () {
      if (state.diff.treeSearchTimer) {
        clearTimeout(state.diff.treeSearchTimer);
        state.diff.treeSearchTimer = null;
      }
      const value = dom.diffTreeSearch.value;
      state.diff.treeSearchTimer = setTimeout(function () {
        state.diff.treeSearchTimer = null;
        if (dom.diffTreeSearch.value !== value) return;
        state.diff.treeSearch = value;
        renderDiffTree({ preserveScroll: false });
      }, 140);
    });
    dom.diffTreeSearch.addEventListener("keydown", function (event) {
      if (event.key === "Enter") {
        event.preventDefault();
        if (state.diff.treeSearchTimer) {
          clearTimeout(state.diff.treeSearchTimer);
          state.diff.treeSearchTimer = null;
        }
        state.diff.treeSearch = dom.diffTreeSearch.value;
        renderDiffTree({ preserveScroll: false });
      } else if (event.key === "Escape") {
        event.preventDefault();
        dom.diffTreeSearch.value = "";
        state.diff.treeSearch = "";
        renderDiffTree({ preserveScroll: false });
        dom.diffTreeSearch.blur();
      }
    });

    dom.diffExpandAllBtn.addEventListener("click", expandAllDiffTree);
    dom.diffCollapseAllBtn.addEventListener("click", collapseAllDiffTree);

    dom.diffFilterBar.addEventListener("click", function (event) {
      const btn = event.target.closest("[data-filter]");
      if (!btn) return;
      const filter = btn.dataset.filter;
      state.diff.filter = filter;
      state.diff.listLimit = DIFF_LIST_PAGE_SIZE;
      const buttons = dom.diffFilterBar.querySelectorAll("[data-filter]");
      for (let i = 0; i < buttons.length; i++) {
        buttons[i].setAttribute(
          "aria-pressed",
          buttons[i].dataset.filter === filter ? "true" : "false"
        );
      }
      renderDiffList({ preserveScroll: false });
    });

    dom.diffListSearch.addEventListener("input", function () {
      if (state.diff.listSearchTimer) {
        clearTimeout(state.diff.listSearchTimer);
        state.diff.listSearchTimer = null;
      }
      const value = dom.diffListSearch.value;
      state.diff.listSearchTimer = setTimeout(function () {
        state.diff.listSearchTimer = null;
        if (dom.diffListSearch.value !== value) return;
        state.diff.listSearch = value;
        state.diff.listLimit = DIFF_LIST_PAGE_SIZE;
        renderDiffList({ preserveScroll: false });
      }, 140);
    });
    dom.diffListSearch.addEventListener("keydown", function (event) {
      if (event.key === "Escape") {
        event.preventDefault();
        dom.diffListSearch.value = "";
        state.diff.listSearch = "";
        renderDiffList({ preserveScroll: false });
        dom.diffListSearch.blur();
      }
    });

    dom.diffOnlyChangesBtn.addEventListener("click", function () {
      state.diff.onlyChanges = !state.diff.onlyChanges;
      updateDiffChrome();
      if (state.diff.view === "result") {
        renderDiffTree({ preserveScroll: true });
      }
    });

    dom.diffIgnoreOrderBtn.addEventListener("click", function () {
      state.diff.ignoreArrayOrder = !state.diff.ignoreArrayOrder;
      updateDiffChrome();
      if (dom.diffInputA.value.trim() && dom.diffInputB.value.trim()) {
        runDiff({ quiet: true, preserveScroll: true });
      }
    });

    dom.diffSortKeysBtn.addEventListener("click", function () {
      state.diff.sortKeys = !state.diff.sortKeys;
      updateDiffChrome();
      if (dom.diffInputA.value.trim() && dom.diffInputB.value.trim()) {
        runDiff({ quiet: true, preserveScroll: true });
      }
    });

    dom.diffResizer.addEventListener("pointerdown", startDiffResize);
    dom.diffResizer.addEventListener("pointermove", moveDiffResize);
    dom.diffResizer.addEventListener("pointerup", endDiffResize);
    dom.diffResizer.addEventListener("pointercancel", endDiffResize);
    dom.diffResizer.addEventListener("keydown", handleDiffResizeKeydown);
    dom.diffResizer.addEventListener("dblclick", function () {
      applyDiffSplit(44, true);
    });

    dom.statusPill.addEventListener("click", function () {
      if (state.activeView === "diff") {
        if (state.diff.sideA.status === "invalid" && state.diff.sideA.error) {
          focusDiffInputAt("a", state.diff.sideA.error.index);
        } else if (
          state.diff.sideB.status === "invalid" &&
          state.diff.sideB.error
        ) {
          focusDiffInputAt("b", state.diff.sideB.error.index);
        } else {
          dom.diffInputA.focus();
        }
        return;
      }

      if (state.live.status === "invalid" && state.live.error) {
        focusInputAt(state.live.error.index);
      } else {
        dom.input.focus();
      }
    });

    dom.resizer.addEventListener("pointerdown", startResize);
    dom.resizer.addEventListener("pointermove", moveResize);
    dom.resizer.addEventListener("pointerup", endResize);
    dom.resizer.addEventListener("pointercancel", endResize);
    dom.resizer.addEventListener("keydown", handleResizeKeydown);
    dom.resizer.addEventListener("dblclick", function () {
      applySplit(50, true);
    });

    window.addEventListener("dragenter", handleDragEnter);
    window.addEventListener("dragover", handleDragOver);
    window.addEventListener("dragleave", handleDragLeave);
    window.addEventListener("drop", handleDrop);

    document.addEventListener("keydown", handleGlobalKeydown);

    if (window.matchMedia) {
      const media = window.matchMedia("(prefers-color-scheme: dark)");
      const listener = function (event) {
        if (!storageGet(STORAGE_KEYS.theme)) {
          applyTheme(event.matches ? "dark" : "light", false);
        }
      };
      if (media.addEventListener) media.addEventListener("change", listener);
      else if (media.addListener) media.addListener(listener);
    }
  }

  function init() {
    loadPreferences();
    updateShortcutLabels();
    dom.treeRoot.setAttribute("role", "tree");
    dom.diffTreeRoot.setAttribute("role", "tree");
    bindEvents();

    lastGutterLineCount = -1;
    updateEditorMetrics();
    updateStatus();
    updateChrome();
    dom.inputGutter.scrollTop = 0;

    updateDiffEditorMetrics("a");
    updateDiffEditorMetrics("b");
    updateDiffSideHeader("a");
    updateDiffSideHeader("b");
    updateDiffChrome();
    dom.diffGutterA.scrollTop = 0;
    dom.diffGutterB.scrollTop = 0;

    const params = new URLSearchParams(window.location.search);
    const hash = window.location.hash;
    const savedView = storageGet(STORAGE_KEYS.view);

    let initialView = savedView === "diff" ? "diff" : "format";
    if (hash === "#diff" || params.get("view") === "diff") {
      initialView = "diff";
    } else if (hash === "#format" || params.get("view") === "format") {
      initialView = "format";
    }

    switchView(initialView, { persist: false });

    const showDemo = params.has("demo") || hash === "#demo";

    if (showDemo) {
      if (initialView === "diff") {
        loadDiffSample({ silent: true });
      } else {
        loadSample({ silent: true });
      }
    } else if (
      window.matchMedia &&
      window.matchMedia("(pointer: fine)").matches
    ) {
      (initialView === "diff" ? dom.diffInputA : dom.input).focus();
    }
  }

  init();
})();
