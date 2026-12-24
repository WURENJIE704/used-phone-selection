(function () {
  "use strict";

  var STORAGE_KEY = "used-phone-selection-records-v1";
  var SYNC_SETTINGS_KEY = "used-phone-selection-sync-settings-v1";
  var DEFAULT_SYNC_SETTINGS = {
    owner: "WURENJIE704",
    repo: "used-phone-selection-data",
    branch: "main",
    token: ""
  };
  var LEVEL_LABELS = {
    eat: "相对容易得吃",
    gamble: "高手赌词",
    caution: "看价格谨慎",
    bomb: "容易被炸"
  };
  var LEVEL_RANK = { eat: 1, gamble: 2, caution: 3, bomb: 4 };

  function $(id) { return document.getElementById(id); }
  function esc(s) {
    return String(s == null ? "" : s)
      .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
  }
  function num(id) {
    var v = parseFloat($(id).value);
    return isNaN(v) ? null : v;
  }
  function money(v) {
    if (v == null || isNaN(v)) return "—";
    return "¥" + v.toFixed(2);
  }
  var toastTimer = null;
  function toast(msg) {
    var el = $("toast");
    el.textContent = msg;
    el.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.classList.remove("show"); }, 2600);
  }

  /* ---------- tabs ---------- */
  var tabs = document.querySelectorAll(".tab");
  tabs.forEach(function (tab) {
    tab.addEventListener("click", function () {
      tabs.forEach(function (t) { t.classList.remove("active"); });
      tab.classList.add("active");
      document.querySelectorAll(".panel").forEach(function (p) { p.classList.remove("active"); });
      $("tab-" + tab.dataset.tab).classList.add("active");
      window.scrollTo({ top: 0, behavior: "smooth" });
      if (tab.dataset.tab === "records") {
        pullRecordsFromPrivateRepository({ quietIfUnconfigured: true });
      }
    });
  });
  function gotoTab(name) {
    tabs.forEach(function (t) { if (t.dataset.tab === name) t.click(); });
  }

  /* ---------- models ---------- */
  var currentTier = "全部";
  function renderModels() {
    var q = $("modelSearch").value.trim().toLowerCase();
    var list = window.PHONE_MODELS.filter(function (m) {
      if (currentTier === "核心" && !m.core) return false;
      if (currentTier !== "全部" && currentTier !== "核心" && m.tier !== currentTier) return false;
      if (q && m.name.toLowerCase().indexOf(q) === -1) return false;
      return true;
    });
    $("modelGrid").innerHTML = list.length ? list.map(function (m) {
      return '<article class="card model-card">' +
        "<h3>" + (m.core ? "★ " : "") + esc(m.name) + "</h3>" +
        '<p><span class="tag tier-' + esc(m.tier) + '">' + esc(m.tier) + "</span>" +
        (m.core ? '<span class="tag core">核心</span>' : "") +
        '<span class="tag">' + esc(m.priceRef) + "</span></p>" +
        "<p><strong>优先配置：</strong>" + esc(m.config) + "</p>" +
        "<p><strong>为什么好卖：</strong>" + esc(m.why) + "</p>" +
        "<p><strong>验机重点：</strong>" + esc(m.risk) + "</p>" +
        '<p class="muted">' + esc(m.advice) + "</p>" +
        '<button type="button" class="use-model" data-model="' + esc(m.name) + '">按此型号挑机</button>' +
        "</article>";
    }).join("") : '<div class="empty">没有匹配的机型，换个关键词试试。</div>';
    document.querySelectorAll(".use-model").forEach(function (btn) {
      btn.addEventListener("click", function () {
        $("fModel").value = btn.dataset.model;
        gotoTab("calc");
        recalc();
        toast("已带入型号：" + btn.dataset.model);
      });
    });
  }
  $("modelSearch").addEventListener("input", renderModels);
  $("tierChips").addEventListener("click", function (e) {
    if (!e.target.classList.contains("chip")) return;
    document.querySelectorAll("#tierChips .chip").forEach(function (c) { c.classList.remove("active"); });
    e.target.classList.add("active");
    currentTier = e.target.dataset.tier;
    renderModels();
  });
  $("modelOptions").innerHTML = window.PHONE_MODELS.map(function (m) {
    return '<option value="' + esc(m.name) + '">';
  }).join("");

  /* ---------- terms ---------- */
  var currentLevel = "全部";
  function renderTerms() {
    var q = $("termSearch").value.trim();
    var list = window.ABNORMAL_TERMS.filter(function (t) {
      if (currentLevel !== "全部" && t.level !== currentLevel) return false;
      if (q && t.term.indexOf(q) === -1 && t.note.indexOf(q) === -1) return false;
      return true;
    });
    $("termList").innerHTML = list.length ? list.map(function (t) {
      return '<article class="term-card lv-' + t.level + '">' +
        '<span class="level-label">' + LEVEL_LABELS[t.level] + "</span>" +
        "<h3>" + esc(t.term) + "</h3><p>" + esc(t.note) + "</p></article>";
    }).join("") : '<div class="empty">没有匹配的异常词。</div>';
  }
  $("termSearch").addEventListener("input", renderTerms);
  $("levelChips").addEventListener("click", function (e) {
    if (!e.target.classList.contains("chip")) return;
    document.querySelectorAll("#levelChips .chip").forEach(function (c) { c.classList.remove("active"); });
    e.target.classList.add("active");
    currentLevel = e.target.dataset.level;
    renderTerms();
  });
  $("gradeGuide").innerHTML = window.GRADE_GUIDE.map(function (g) {
    return '<article class="card"><h3 style="margin-top:0">' + esc(g.title) + "</h3><p>" + esc(g.body) + "</p></article>";
  }).join("");

  /* ---------- abnormal checks ---------- */
  $("abnormalChecks").innerHTML = window.ABNORMAL_TERMS.map(function (t, i) {
    return '<label class="check-item lv-' + t.level + '">' +
      '<input type="checkbox" class="abnormal-check" value="' + i + '">' +
      "<span>" + esc(t.term) + ' <span class="level-label">· ' + LEVEL_LABELS[t.level] + "</span></span></label>";
  }).join("");
  function selectedAbnormals() {
    return Array.prototype.map.call(
      document.querySelectorAll(".abnormal-check:checked"),
      function (c) { return window.ABNORMAL_TERMS[Number(c.value)]; }
    );
  }
  function riskSummary(abnormals) {
    if (!abnormals.length) return { level: null, text: "未勾选" };
    var worst = abnormals.reduce(function (a, b) {
      return LEVEL_RANK[b.level] > LEVEL_RANK[a.level] ? b : a;
    });
    var bombCount = abnormals.filter(function (t) { return t.level === "bomb"; }).length;
    var cautionCount = abnormals.filter(function (t) { return t.level === "caution"; }).length;
    var text = LEVEL_LABELS[worst.level] + "（共" + abnormals.length + "项）";
    if (bombCount >= 2) text += "，多个被炸词叠加";
    else if (cautionCount >= 3 && worst.level === "caution") text += "，谨慎词叠加按被炸处理";
    return { level: worst.level, text: text, bombCount: bombCount, cautionCount: cautionCount };
  }

  /* ---------- screenshot preview ---------- */
  var shotUrls = [];
  var pendingScreenshotFiles = {};
  var MAX_SCREENSHOTS = 8;
  var MAX_SCREENSHOT_BYTES = 5 * 1024 * 1024;
  var MAX_SCREENSHOTS_TOTAL_BYTES = 15 * 1024 * 1024;
  $("shotInput").addEventListener("change", function (e) {
    var rejected = [];
    Array.prototype.forEach.call(e.target.files, function (file) {
      var totalBytes = shotUrls.reduce(function (sum, s) { return sum + (s.file ? s.file.size : 0); }, 0);
      if (!/^image\//.test(file.type)) {
        rejected.push(file.name + " 不是图片");
      } else if (shotUrls.length >= MAX_SCREENSHOTS) {
        rejected.push("最多只能选 " + MAX_SCREENSHOTS + " 张截图");
      } else if (file.size > MAX_SCREENSHOT_BYTES) {
        rejected.push(file.name + " 超过单张5MB限制");
      } else if (totalBytes + file.size > MAX_SCREENSHOTS_TOTAL_BYTES) {
        rejected.push("截图总大小超过15MB限制");
      } else {
        shotUrls.push({ name: file.name, type: file.type, size: file.size, file: file, url: URL.createObjectURL(file) });
      }
    });
    e.target.value = "";
    renderShots();
    if (rejected.length) toast(rejected[0]);
  });
  function renderShots() {
    $("shotPreview").innerHTML = shotUrls.map(function (s, i) {
      return "<figure><img src=\"" + s.url + "\" alt=\"截图预览 " + (i + 1) + "\">" +
        "<figcaption>" + esc(s.name) + "</figcaption>" +
        '<button type="button" class="remove-shot" data-index="' + i + '">移除</button></figure>';
    }).join("");
    document.querySelectorAll(".remove-shot").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var removed = shotUrls.splice(Number(btn.dataset.index), 1)[0];
        if (removed) URL.revokeObjectURL(removed.url);
        renderShots();
      });
    });
  }

  /* ---------- calculation ---------- */
  function calculate() {
    var buyPrice = num("fBuyPrice");
    var sellPrice = num("fSellPrice");
    var platformFee = num("fPlatformFee") || 0;
    var buyShipping = num("fBuyShipping") || 0;
    var otherCost = num("fOtherCost") || 0;
    var feeRate = (num("fFeeRate") == null ? 1.6 : num("fFeeRate")) / 100;
    var shipFee = num("fShipFee") || 0;
    var reserveRepair = num("fReserveRepair") || 0;
    var reserveAfter = num("fReserveAfter") == null ? 100 : num("fReserveAfter");
    var targetProfit = num("fTargetProfit") == null ? 200 : num("fTargetProfit");
    var abnormals = selectedAbnormals();
    var risk = riskSummary(abnormals);

    var result = {
      buyPrice: buyPrice, sellPrice: sellPrice, platformFee: platformFee,
      buyShipping: buyShipping, otherCost: otherCost, feeRate: feeRate,
      shipFee: shipFee, reserveRepair: reserveRepair, reserveAfter: reserveAfter,
      targetProfit: targetProfit, abnormals: abnormals, risk: risk,
      landed: null, fee: null, profit: null, margin: null, maxBid: null,
      verdict: "待填", verdictClass: "verdict-idle",
      verdictText: "填入拍机堂价和闲鱼预计成交价后自动计算"
    };
    if (buyPrice == null || sellPrice == null) return result;

    result.landed = buyPrice + platformFee + buyShipping + otherCost;
    result.fee = sellPrice * feeRate;
    result.profit = sellPrice - result.fee - shipFee - reserveRepair - reserveAfter - result.landed;
    result.margin = sellPrice ? result.profit / sellPrice : null;
    result.maxBid = sellPrice * (1 - feeRate) - shipFee - reserveRepair - reserveAfter -
      targetProfit - platformFee - buyShipping - otherCost;

    var downgraded = risk.level === "bomb" || risk.level === "gamble" ||
      (risk.level === "caution" && risk.cautionCount >= 3);
    if (result.profit < 0) {
      result.verdict = "不拍（亏钱）";
      result.verdictClass = "verdict-bad";
      result.verdictText = "不拍：预计净利为负，当前价高于最高可拍价 " + money(result.maxBid) + "。";
    } else if (downgraded) {
      result.verdict = "不拍（异常风险高）";
      result.verdictClass = "verdict-bad";
      result.verdictText = "不拍：异常风险为「" + risk.text + "」，即使账面净利 " + money(result.profit) + " 也先放弃或只观察。";
    } else if (result.profit >= targetProfit) {
      result.verdict = "可考虑";
      result.verdictClass = "verdict-good";
      result.verdictText = "可考虑：预计净利达到目标。仍要核对身份、维修和同机况闲鱼价；本金不足3000时只观察。";
    } else {
      result.verdict = "利润太薄";
      result.verdictClass = "verdict-thin";
      result.verdictText = "利润太薄：预计净利低于目标 " + money(targetProfit) + "，出价不要超过最高可拍价 " + money(result.maxBid) + "。";
    }
    return result;
  }

  function recalc() {
    var r = calculate();
    var verdict = $("verdict");
    verdict.className = "verdict " + r.verdictClass;
    verdict.textContent = r.verdictText;
    $("rLanded").textContent = money(r.landed);
    $("rFee").textContent = money(r.fee);
    $("rProfit").textContent = money(r.profit);
    $("rMargin").textContent = r.margin == null ? "—" : (r.margin * 100).toFixed(1) + "%";
    $("rMaxBid").textContent = money(r.maxBid);
    $("rDiff").textContent = (r.buyPrice == null || r.maxBid == null) ? "—" :
      (r.buyPrice <= r.maxBid
        ? "低 " + money(r.maxBid - r.buyPrice) + "，在限内"
        : "高 " + money(r.buyPrice - r.maxBid) + "，超了");
    $("rRisk").textContent = r.risk.text;
    return r;
  }
  $("calcForm").addEventListener("input", recalc);
  $("calcForm").addEventListener("change", recalc);

  /* ---------- records ---------- */
  function loadRecords() {
    try {
      var raw = localStorage.getItem(STORAGE_KEY);
      var parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch (e) { return []; }
  }
  function saveRecords(records) {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(records));
    $("recordCount").textContent = records.length;
  }

  /* ---------- GitHub private-repository sync ---------- */
  function loadSyncSettings() {
    try {
      var raw = localStorage.getItem(SYNC_SETTINGS_KEY);
      var parsed = raw ? JSON.parse(raw) : {};
      return {
        owner: String(parsed.owner || DEFAULT_SYNC_SETTINGS.owner).trim(),
        repo: String(parsed.repo || DEFAULT_SYNC_SETTINGS.repo).trim(),
        branch: String(parsed.branch || DEFAULT_SYNC_SETTINGS.branch).trim(),
        token: String(parsed.token || "")
      };
    } catch (e) {
      return {
        owner: DEFAULT_SYNC_SETTINGS.owner,
        repo: DEFAULT_SYNC_SETTINGS.repo,
        branch: DEFAULT_SYNC_SETTINGS.branch,
        token: ""
      };
    }
  }
  function saveSyncSettings(settings) {
    localStorage.setItem(SYNC_SETTINGS_KEY, JSON.stringify(settings));
  }
  function settingsFromForm(includeSavedToken) {
    var saved = loadSyncSettings();
    var typedToken = $("syncToken").value.trim();
    return {
      owner: $("syncOwner").value.trim() || DEFAULT_SYNC_SETTINGS.owner,
      repo: $("syncRepo").value.trim() || DEFAULT_SYNC_SETTINGS.repo,
      branch: $("syncBranch").value.trim() || DEFAULT_SYNC_SETTINGS.branch,
      token: typedToken || (includeSavedToken ? saved.token : "")
    };
  }
  function setSyncStatus(message, kind) {
    var el = $("syncSettingsStatus");
    el.textContent = message;
    el.className = "sync-status" + (kind ? " " + kind : "");
  }
  function refreshSyncSettingsUI(message, kind) {
    var settings = loadSyncSettings();
    $("syncOwner").value = settings.owner;
    $("syncRepo").value = settings.repo;
    $("syncBranch").value = settings.branch;
    $("syncToken").value = "";
    $("syncToken").placeholder = settings.token
      ? "已保存令牌（不回显）；留空表示不修改"
      : "只填在这里，不要发到聊天里";
    var uploadBox = $("uploadScreenshots");
    if (uploadBox) {
      uploadBox.disabled = !settings.token;
      if (!settings.token) uploadBox.checked = false;
    }
    var shotHint = $("screenshotHint");
    if (shotHint) {
      shotHint.textContent = settings.token
        ? "已配置令牌：勾选上传后，截图原图只写入私有仓库 records/screenshots/，助手定时识图；网站本身不即时识图。最多8张，单张不超过5MB，总大小不超过15MB。手动勾选异常项仍保留。"
        : "未配置令牌：截图只在本机预览、不上传，网站本身没有 AI 识图后端。配置私有仓库令牌后可选择上传截图，等助手定时识别。最多8张，单张不超过5MB，总大小不超过15MB。";
    }
    if (message) {
      setSyncStatus(message, kind);
    } else if (settings.token) {
      setSyncStatus("已配置令牌（已隐藏）。保存记录时会写入 " + settings.owner + "/" + settings.repo + " 的 records/inbox/；打开记录页或点「从私有仓库同步」可拉取其他设备已保存的记录。", "ok");
    } else {
      setSyncStatus("未配置令牌：记录只保存在当前浏览器，可导出 JSON 备用。", "warn");
    }
  }
  function utf8ToBase64(text) {
    var bytes = new TextEncoder().encode(text);
    var binary = "";
    var chunkSize = 0x8000;
    for (var i = 0; i < bytes.length; i += chunkSize) {
      binary += String.fromCharCode.apply(null, bytes.subarray(i, i + chunkSize));
    }
    return btoa(binary);
  }
  function base64ToUtf8(base64) {
    var binary = atob(String(base64 || "").replace(/\s/g, ""));
    var bytes = new Uint8Array(binary.length);
    for (var i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
    return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  }
  function safeRecordFileId(id) {
    var safe = String(id || "").replace(/[^A-Za-z0-9._-]/g, "-").replace(/^\.+/, "").slice(0, 120);
    return safe || ("record-" + Date.now());
  }
  function stripSecrets(value) {
    if (Array.isArray(value)) return value.map(stripSecrets);
    if (!value || typeof value !== "object") return value;
    var clean = {};
    Object.keys(value).forEach(function (key) {
      if (/^(token|githubToken|authorization|syncToken)$/i.test(key)) return;
      clean[key] = stripSecrets(value[key]);
    });
    return clean;
  }
  function githubErrorMessage(status, data) {
    var detail = data && data.message ? String(data.message) : "";
    if (status === 401) return "令牌无效或已过期，请重新生成后填写";
    if (status === 403) return "令牌权限不足或触发 GitHub 限流，请确认只选私有数据仓库且 Contents 为 Read and write";
    if (status === 404) return "找不到仓库、分支或文件，请确认私有仓库已建好、main 分支存在且令牌已授权该仓库";
    if (status === 409) return "GitHub 文件版本冲突，请稍后重试同步";
    if (status === 422) return "GitHub 拒绝写入，可能是文件版本已变化或分支不存在，请重试并检查设置";
    return "GitHub 返回 " + status + (detail ? "：" + detail : "");
  }
  function githubRequest(settings, path, options) {
    options = options || {};
    var headers = {
      "Accept": "application/vnd.github+json",
      "Authorization": "Bearer " + settings.token,
      "X-GitHub-Api-Version": "2022-11-28"
    };
    if (options.body) headers["Content-Type"] = "application/json";
    return fetch("https://api.github.com" + path, {
      method: options.method || "GET",
      headers: headers,
      body: options.body ? JSON.stringify(options.body) : undefined
    }).then(function (response) {
      return response.text().then(function (text) {
        var data = null;
        try { data = text ? JSON.parse(text) : null; } catch (e) { data = null; }
        return { ok: response.ok, status: response.status, data: data };
      });
    }).catch(function () {
      throw new Error("网络连接失败，记录已保留在本地，可稍后重试");
    });
  }
  function repoApiPath(settings) {
    return "/repos/" + encodeURIComponent(settings.owner) + "/" + encodeURIComponent(settings.repo);
  }
  function checkPrivateRepository(settings) {
    if (!settings.token) return Promise.reject(new Error("未配置令牌"));
    return githubRequest(settings, repoApiPath(settings)).then(function (result) {
      if (!result.ok) throw new Error(githubErrorMessage(result.status, result.data));
      if (!result.data || result.data.private !== true) {
        throw new Error("警告：这个仓库不是 private，不要同步个人记录。请改用私有数据仓库");
      }
      return githubRequest(settings, repoApiPath(settings) + "/branches/" + encodeURIComponent(settings.branch))
        .then(function (branchResult) {
          if (!branchResult.ok) {
            throw new Error("私有仓库存在，但找不到分支 " + settings.branch + "。请先在仓库里勾选 README 初始化，或改成分支名后重试");
          }
          return result.data;
        });
    });
  }
  function recordSyncPayload(record) {
    var cleanRecord = stripSecrets(record);
    var abnormalItems = (record.abnormalTerms || []).map(function (term) {
      var found = window.ABNORMAL_TERMS.filter(function (t) { return t.term === term; })[0];
      return { term: term, level: found ? found.level : null, levelLabel: found ? LEVEL_LABELS[found.level] : "" };
    });
    return {
      schemaVersion: 1,
      recordId: record.id,
      createdAt: record.createdAt || record.date || null,
      updatedAt: record.updatedAt || new Date().toISOString(),
      source: "github-pages",
      screenshotPaths: record.screenshotPaths || [],
      recognitionStatus: record.recognitionStatus || "not_requested",
      record: cleanRecord,
      abnormalItems: abnormalItems,
      calculation: {
        buyPrice: record.buyPrice,
        platformFee: record.platformFee,
        buyShipping: record.buyShipping,
        otherCost: record.otherCost,
        landedCost: record.landedCost,
        sellPrice: record.sellPrice,
        feeRate: record.feeRate,
        shipFee: record.shipFee,
        reserveRepair: record.reserveRepair,
        reserveAfter: record.reserveAfter,
        targetProfit: record.targetProfit,
        expectedProfit: record.expectedProfit,
        maxBid: record.maxBid,
        verdict: record.verdict,
        riskLevel: record.riskLevel,
        riskText: record.riskText
      }
    };
  }
  function updateRecordSyncState(recordId, patch) {
    var records = loadRecords();
    var changed = false;
    records.forEach(function (r) {
      if (r.id === recordId) {
        Object.keys(patch).forEach(function (key) { r[key] = patch[key]; });
        changed = true;
      }
    });
    if (changed) saveRecords(records);
    return records.filter(function (r) { return r.id === recordId; })[0] || null;
  }
  function putRecordFile(settings, record, allowRetry) {
    var fileId = safeRecordFileId(record.id);
    var path = "records/inbox/" + fileId + ".json";
    var apiPath = repoApiPath(settings) + "/contents/" + path.split("/").map(encodeURIComponent).join("/");
    return githubRequest(settings, apiPath + "?ref=" + encodeURIComponent(settings.branch)).then(function (existing) {
      var sha = null;
      if (existing.ok && existing.data && existing.data.sha && existing.data.type === "file") {
        sha = existing.data.sha;
      } else if (existing.status !== 404) {
        throw new Error(githubErrorMessage(existing.status, existing.data));
      }
      var body = {
        message: "Sync used phone record " + fileId,
        content: utf8ToBase64(JSON.stringify(recordSyncPayload(record), null, 2) + "\n"),
        branch: settings.branch
      };
      if (sha) body.sha = sha;
      return githubRequest(settings, apiPath, { method: "PUT", body: body }).then(function (result) {
        if (result.ok) return { path: path, response: result.data };
        if (allowRetry && (result.status === 409 || result.status === 422)) {
          return putRecordFile(settings, record, false);
        }
        throw new Error(githubErrorMessage(result.status, result.data));
      });
    });
  }

  function arrayBufferToBase64(buffer) {
    var bytes = new Uint8Array(buffer);
    var binary = "";
    var chunkSize = 0x8000;
    for (var i = 0; i < bytes.length; i += chunkSize) {
      binary += String.fromCharCode.apply(null, bytes.subarray(i, i + chunkSize));
    }
    return btoa(binary);
  }
  function screenshotExtension(file) {
    var byType = {
      "image/jpeg": "jpg",
      "image/png": "png",
      "image/webp": "webp",
      "image/gif": "gif",
      "image/heic": "heic",
      "image/heif": "heif"
    };
    if (byType[file.type]) return byType[file.type];
    var match = String(file.name || "").toLowerCase().match(/\.([a-z0-9]{2,5})$/);
    return match ? match[1] : "jpg";
  }
  function putGitHubFile(settings, path, base64Content, message, allowRetry) {
    var apiPath = repoApiPath(settings) + "/contents/" + path.split("/").map(encodeURIComponent).join("/");
    return githubRequest(settings, apiPath + "?ref=" + encodeURIComponent(settings.branch)).then(function (existing) {
      var sha = null;
      if (existing.ok && existing.data && existing.data.sha && existing.data.type === "file") {
        sha = existing.data.sha;
      } else if (existing.status !== 404) {
        throw new Error(githubErrorMessage(existing.status, existing.data));
      }
      var body = { message: message, content: base64Content, branch: settings.branch };
      if (sha) body.sha = sha;
      return githubRequest(settings, apiPath, { method: "PUT", body: body }).then(function (result) {
        if (result.ok) return { path: path, response: result.data };
        if (allowRetry && (result.status === 409 || result.status === 422)) {
          return putGitHubFile(settings, path, base64Content, message, false);
        }
        throw new Error(githubErrorMessage(result.status, result.data));
      });
    });
  }

  function contentsApiPath(settings, path) {
    return repoApiPath(settings) + "/contents/" + path.split("/").map(encodeURIComponent).join("/");
  }
  function isSafeScreenshotPath(path) {
    return /^records\/screenshots\/[A-Za-z0-9._-]+\/[A-Za-z0-9._-]+$/.test(String(path || ""));
  }
  function recordInboxPath(record) {
    var path = String((record && record.syncPath) || "");
    if (/^records\/inbox\/[A-Za-z0-9._-]+\.json$/i.test(path)) return path;
    return "records/inbox/" + safeRecordFileId(record && record.id) + ".json";
  }
  function recordDeletedPath(recordId) {
    return "records/deleted/" + safeRecordFileId(recordId) + ".json";
  }
  function deleteGitHubFile(settings, path, message, allowRetry) {
    var apiPath = contentsApiPath(settings, path);
    return githubRequest(settings, apiPath + "?ref=" + encodeURIComponent(settings.branch)).then(function (existing) {
      if (existing.status === 404) return { path: path, alreadyDeleted: true };
      if (!existing.ok) throw new Error(githubErrorMessage(existing.status, existing.data));
      if (!existing.data || existing.data.type !== "file" || !existing.data.sha) {
        throw new Error("私有仓库路径 " + path + " 不是文件，无法同步删除");
      }
      return githubRequest(settings, apiPath, {
        method: "DELETE",
        body: { message: message, sha: existing.data.sha, branch: settings.branch }
      }).then(function (result) {
        if (result.ok || result.status === 404) return { path: path, alreadyDeleted: result.status === 404 };
        if (allowRetry && (result.status === 409 || result.status === 422)) {
          return deleteGitHubFile(settings, path, message, false);
        }
        throw new Error(githubErrorMessage(result.status, result.data));
      });
    });
  }
  function writeDeletedMarker(settings, recordId) {
    var payload = {
      recordId: String(recordId),
      deletedAt: new Date().toISOString(),
      source: "github-pages"
    };
    return putGitHubFile(
      settings,
      recordDeletedPath(recordId),
      utf8ToBase64(JSON.stringify(payload, null, 2) + "\n"),
      "Mark used phone record deleted " + safeRecordFileId(recordId),
      true
    );
  }
  function fetchDeletedRecordIds(settings) {
    var apiPath = contentsApiPath(settings, "records/deleted") +
      "?ref=" + encodeURIComponent(settings.branch);
    return githubRequest(settings, apiPath).then(function (result) {
      if (result.status === 404) return { ids: {}, failed: 0 };
      if (!result.ok) throw new Error(githubErrorMessage(result.status, result.data));
      if (!Array.isArray(result.data)) throw new Error("私有仓库 records/deleted 不是目录，请检查仓库结构");
      var ids = {};
      var failed = 0;
      var chain = Promise.resolve();
      result.data.filter(function (item) {
        return item && item.type === "file" && /\.json$/i.test(item.name || item.path || "");
      }).forEach(function (file) {
        chain = chain.then(function () {
          var path = file.path || ("records/deleted/" + file.name);
          return githubRequest(settings, contentsApiPath(settings, path) +
            "?ref=" + encodeURIComponent(settings.branch)).then(function (fileResult) {
            if (!fileResult.ok) throw new Error(githubErrorMessage(fileResult.status, fileResult.data));
            if (!fileResult.data || fileResult.data.type !== "file" || !fileResult.data.content) {
              throw new Error("删除标记内容为空");
            }
            var payload = JSON.parse(base64ToUtf8(fileResult.data.content));
            var id = String((payload && payload.recordId) || "").trim();
            if (!id) {
              id = String(file.name || path.split("/").pop() || "").replace(/\.json$/i, "");
            }
            if (id) ids[id] = true;
          }).catch(function () { failed++; });
        });
      });
      return chain.then(function () { return { ids: ids, failed: failed }; });
    });
  }
  function deleteRecordFromPrivateRepository(settings, record) {
    var screenshotPaths = Array.isArray(record.screenshotPaths)
      ? record.screenshotPaths.filter(isSafeScreenshotPath) : [];
    var chain = Promise.resolve();
    screenshotPaths.forEach(function (path) {
      chain = chain.then(function () {
        return deleteGitHubFile(settings, path,
          "Delete screenshot for used phone record " + safeRecordFileId(record.id), true);
      });
    });
    return chain.then(function () {
      return deleteGitHubFile(settings, recordInboxPath(record),
        "Delete used phone record " + safeRecordFileId(record.id), true);
    }).then(function () {
      return writeDeletedMarker(settings, record.id);
    });
  }

  function uploadRecordScreenshots(settings, record) {
    if (!record.screenshotUploadRequested) return Promise.resolve(record);
    if (record.screenshotPaths && record.screenshotPaths.length) return Promise.resolve(record);
    var files = pendingScreenshotFiles[record.id] || [];
    if (!files.length) {
      throw new Error("截图原图不在当前页面会话里，请重新选择截图后保存；本地记录已保留");
    }
    var totalBytes = files.reduce(function (sum, f) { return sum + f.size; }, 0);
    if (files.length > MAX_SCREENSHOTS || totalBytes > MAX_SCREENSHOTS_TOTAL_BYTES ||
        files.some(function (f) { return !/^image\//.test(f.type) || f.size > MAX_SCREENSHOT_BYTES; })) {
      throw new Error("截图不符合图片类型或大小限制，本地记录已保留");
    }
    var paths = [];
    var chain = Promise.resolve();
    files.forEach(function (file, index) {
      chain = chain.then(function () {
        var number = ("0" + (index + 1)).slice(-2);
        var path = "records/screenshots/" + safeRecordFileId(record.id) + "/" + number + "." + screenshotExtension(file);
        return file.arrayBuffer().then(function (buffer) {
          return putGitHubFile(
            settings,
            path,
            arrayBufferToBase64(buffer),
            "Upload screenshot " + number + " for used phone record " + safeRecordFileId(record.id),
            true
          );
        }).then(function () { paths.push(path); });
      });
    });
    return chain.then(function () {
      var updated = updateRecordSyncState(record.id, {
        screenshotPaths: paths,
        screenshotCount: paths.length,
        recognitionStatus: "pending",
        updatedAt: new Date().toISOString()
      });
      delete pendingScreenshotFiles[record.id];
      return updated || record;
    });
  }
  function syncOneRecord(record, settings, alreadyCheckedPrivate) {
    settings = settings || loadSyncSettings();
    if (!settings.token) {
      updateRecordSyncState(record.id, { syncStatus: "unconfigured", syncError: "" });
      return Promise.resolve({ ok: false, skipped: true, reason: "未配置令牌" });
    }
    updateRecordSyncState(record.id, { syncStatus: "pending", syncError: "" });
    renderRecords();
    var check = alreadyCheckedPrivate ? Promise.resolve() : checkPrivateRepository(settings);
    return check.then(function () {
      var latest = loadRecords().filter(function (r) { return r.id === record.id; })[0] || record;
      return uploadRecordScreenshots(settings, latest);
    }).then(function (latestWithScreenshots) {
      return putRecordFile(settings, latestWithScreenshots, true);
    }).then(function (result) {
      updateRecordSyncState(record.id, {
        syncStatus: "synced",
        syncError: "",
        syncedAt: new Date().toISOString(),
        syncPath: result.path
      });
      renderRecords();
      return { ok: true, path: result.path };
    }).catch(function (err) {
      var message = err && err.message ? err.message : "同步失败，请稍后重试";
      updateRecordSyncState(record.id, { syncStatus: "failed", syncError: message });
      renderRecords();
      return { ok: false, reason: message };
    });
  }
  function syncPendingRecords() {
    var settings = loadSyncSettings();
    if (!settings.token) {
      setSyncStatus("未配置令牌，无法同步。请先填写令牌并保存设置。", "warn");
      toast("先配置令牌再同步");
      return Promise.resolve();
    }
    var pending = loadRecords().filter(function (r) { return r.syncStatus !== "synced"; });
    if (!pending.length) {
      setSyncStatus("没有待同步记录。", "ok");
      toast("没有待同步记录");
      return Promise.resolve();
    }
    setSyncStatus("正在同步 " + pending.length + " 条记录到私有仓库…");
    return checkPrivateRepository(settings).then(function () {
      return fetchDeletedRecordIds(settings);
    }).then(function (deleted) {
      var before = loadRecords();
      var kept = before.filter(function (r) { return !deleted.ids[r.id]; });
      var removedDeleted = before.length - kept.length;
      if (removedDeleted) saveRecords(kept);
      pending = pending.filter(function (r) { return !deleted.ids[r.id]; });
      var success = 0;
      var failed = 0;
      var chain = Promise.resolve();
      pending.forEach(function (record) {
        chain = chain.then(function () {
          return syncOneRecord(record, settings, true).then(function (result) {
            if (result.ok) success++; else failed++;
          });
        });
      });
      return chain.then(function () {
        var deletedNote = removedDeleted ? "，已按删除标记移除 " + removedDeleted + " 条" : "";
        if (failed) {
          setSyncStatus("同步完成：成功 " + success + " 条，失败 " + failed + " 条" + deletedNote + "。失败记录已保留在本地，可修正后重试。", "error");
        } else {
          setSyncStatus("同步完成：成功 " + success + " 条" + deletedNote + "。助手会定时读取私有仓库并导入空间。", "ok");
        }
        renderRecords();
      });
    }).catch(function (err) {
      setSyncStatus(err.message || "同步失败，本地记录已保留。", "error");
      renderRecords();
    });
  }
  var pullInProgress = false;
  var lastPullAt = 0;
  function recordTimestamp(record) {
    var value = record && (record.updatedAt || record.createdAt || record.date);
    var time = value ? Date.parse(value) : NaN;
    return isNaN(time) ? 0 : time;
  }
  function normalizeRemoteRecord(payload, path) {
    if (!payload || typeof payload !== "object" || Array.isArray(payload)) return null;
    var raw = payload.record && typeof payload.record === "object" && !Array.isArray(payload.record)
      ? payload.record : payload;
    var record = stripSecrets(raw);
    var id = String(payload.recordId || record.id || "").trim();
    if (!id) return null;
    record.id = id;
    if (!record.createdAt && payload.createdAt) record.createdAt = payload.createdAt;
    if (!record.updatedAt && payload.updatedAt) record.updatedAt = payload.updatedAt;
    if ((!record.screenshotPaths || !record.screenshotPaths.length) &&
        Array.isArray(payload.screenshotPaths)) {
      record.screenshotPaths = payload.screenshotPaths.slice();
    }
    if (!record.recognitionStatus && payload.recognitionStatus) {
      record.recognitionStatus = payload.recognitionStatus;
    }
    record.syncStatus = "synced";
    record.syncError = "";
    record.syncedAt = new Date().toISOString();
    record.syncPath = path;
    return record;
  }
  function mergeRemoteRecords(remoteRecords, deletedIds) {
    deletedIds = deletedIds || {};
    var records = loadRecords();
    var removedLocalDeleted = 0;
    records = records.filter(function (record) {
      if (record && deletedIds[record.id]) { removedLocalDeleted++; return false; }
      return true;
    });
    var indexById = {};
    records.forEach(function (record, index) {
      if (record && record.id) indexById[record.id] = index;
    });
    var summary = { added: 0, updated: 0, skipped: 0, keptLocalPending: 0, removedLocalDeleted: removedLocalDeleted, skippedDeleted: 0 };
    remoteRecords.forEach(function (remote) {
      if (!remote || !remote.id) {
        summary.skipped++;
        return;
      }
      if (deletedIds[remote.id]) {
        summary.skippedDeleted++;
        summary.skipped++;
        return;
      }
      if (!Object.prototype.hasOwnProperty.call(indexById, remote.id)) {
        indexById[remote.id] = records.length;
        records.push(remote);
        summary.added++;
        return;
      }
      var index = indexById[remote.id];
      var local = records[index];
      var localIsUnsynced = local.syncStatus && local.syncStatus !== "synced";
      if (localIsUnsynced) {
        summary.keptLocalPending++;
        summary.skipped++;
        return;
      }
      if (recordTimestamp(remote) > recordTimestamp(local)) {
        records[index] = remote;
        summary.updated++;
      } else {
        if (!local.syncPath) local.syncPath = remote.syncPath;
        local.syncStatus = "synced";
        local.syncError = "";
        summary.skipped++;
      }
    });
    records.sort(function (a, b) {
      return recordTimestamp(b) - recordTimestamp(a);
    });
    saveRecords(records);
    renderRecords();
    return summary;
  }
  function pullRecordsFromPrivateRepository(options) {
    options = options || {};
    var settings = options.settings || loadSyncSettings();
    if (!settings.token) {
      if (!options.quietIfUnconfigured) {
        setSyncStatus("未配置令牌，无法从私有仓库拉取。请先填写令牌并保存设置。", "warn");
        toast("先配置令牌再同步");
      }
      return Promise.resolve({ ok: false, skipped: true, reason: "未配置令牌" });
    }
    if (pullInProgress) {
      return Promise.resolve({ ok: false, skipped: true, reason: "正在同步" });
    }
    if (!options.force && Date.now() - lastPullAt < 15000) {
      return Promise.resolve({ ok: false, skipped: true, reason: "刚刚同步过" });
    }
    pullInProgress = true;
    lastPullAt = Date.now();
    var pullButton = $("pullSyncBtn");
    if (pullButton) pullButton.disabled = true;
    setSyncStatus((options.statusPrefix ? options.statusPrefix + " " : "") +
      "正在从私有仓库拉取记录…");

    var check = options.alreadyCheckedPrivate
      ? Promise.resolve() : checkPrivateRepository(settings);
    var deletedInfo = { ids: {}, failed: 0 };
    return check.then(function () {
      return fetchDeletedRecordIds(settings);
    }).then(function (deleted) {
      deletedInfo = deleted;
      var apiPath = repoApiPath(settings) + "/contents/records/inbox" +
        "?ref=" + encodeURIComponent(settings.branch);
      return githubRequest(settings, apiPath);
    }).then(function (result) {
      if (result.status === 404) {
        var emptySummary = mergeRemoteRecords([], deletedInfo.ids);
        setSyncStatus((options.statusPrefix ? options.statusPrefix + " " : "") +
          "私有仓库里还没有 records/inbox/ 目录，暂时没有可拉取的记录" +
          (emptySummary.removedLocalDeleted ? "；已按删除标记移除本地 " + emptySummary.removedLocalDeleted + " 条" : "") +
          "。先在任一设备保存一条记录并同步。", "warn");
        return { ok: true, added: 0, updated: 0, skipped: 0, failed: deletedInfo.failed,
          removedLocalDeleted: emptySummary.removedLocalDeleted, skippedDeleted: 0, missingDirectory: true };
      }
      if (!result.ok) throw new Error(githubErrorMessage(result.status, result.data));
      if (!Array.isArray(result.data)) {
        throw new Error("私有仓库 records/inbox 不是目录，请检查仓库结构");
      }
      var files = result.data.filter(function (item) {
        return item && item.type === "file" && /\.json$/i.test(item.name || item.path || "");
      });
      if (!files.length) {
        var noFileSummary = mergeRemoteRecords([], deletedInfo.ids);
        setSyncStatus((options.statusPrefix ? options.statusPrefix + " " : "") +
          "私有仓库 records/inbox/ 里还没有记录文件" +
          (noFileSummary.removedLocalDeleted ? "；已按删除标记移除本地 " + noFileSummary.removedLocalDeleted + " 条" : "") + "。", "warn");
        return { ok: true, added: 0, updated: 0, skipped: 0, failed: deletedInfo.failed,
          removedLocalDeleted: noFileSummary.removedLocalDeleted, skippedDeleted: 0 };
      }
      var remoteRecords = [];
      var failed = 0;
      var chain = Promise.resolve();
      files.forEach(function (file) {
        chain = chain.then(function () {
          var path = file.path || ("records/inbox/" + file.name);
          var apiPath = repoApiPath(settings) + "/contents/" +
            path.split("/").map(encodeURIComponent).join("/") +
            "?ref=" + encodeURIComponent(settings.branch);
          return githubRequest(settings, apiPath).then(function (fileResult) {
            if (!fileResult.ok) throw new Error(githubErrorMessage(fileResult.status, fileResult.data));
            if (!fileResult.data || fileResult.data.type !== "file" || !fileResult.data.content) {
              throw new Error("文件内容为空或格式不对");
            }
            var payload = JSON.parse(base64ToUtf8(fileResult.data.content));
            var record = normalizeRemoteRecord(payload, path);
            if (!record) throw new Error("记录缺少 recordId");
            remoteRecords.push(record);
          }).catch(function () {
            failed++;
          });
        });
      });
      return chain.then(function () {
        var summary = mergeRemoteRecords(remoteRecords, deletedInfo.ids);
        summary.ok = true;
        summary.failed = failed + deletedInfo.failed;
        var message = (options.statusPrefix ? options.statusPrefix + " " : "") +
          "从私有仓库同步完成：新增 " + summary.added + " 条，更新 " + summary.updated +
          " 条，跳过 " + summary.skipped + " 条";
        if (summary.keptLocalPending) {
          message += "，保留本地未同步 " + summary.keptLocalPending + " 条";
        }
        if (summary.removedLocalDeleted) {
          message += "，按删除标记移除本地 " + summary.removedLocalDeleted + " 条";
        }
        if (summary.skippedDeleted) {
          message += "，跳过已删除记录 " + summary.skippedDeleted + " 条";
        }
        if (summary.failed) {
          message += "，有 " + summary.failed + " 个文件读取失败或 JSON 损坏，已跳过";
        }
        message += "。";
        setSyncStatus(message, summary.failed ? "warn" : "ok");
        if (!options.quietToast) toast("已从私有仓库同步记录");
        return summary;
      });
    }).catch(function (err) {
      var message = err && err.message ? err.message : "从私有仓库拉取失败，请稍后重试";
      setSyncStatus("从私有仓库同步失败：" + message + "。本地记录已保留。", "error");
      if (!options.quietToast) toast("从私有仓库同步失败，本地记录已保留");
      return { ok: false, reason: message };
    }).then(function (result) {
      pullInProgress = false;
      if (pullButton) pullButton.disabled = false;
      return result;
    });
  }
  function syncBadge(record) {
    var settings = loadSyncSettings();
    var status = record.syncStatus || (settings.token ? "pending" : "unconfigured");
    if (status === "synced") return '<span class="tag sync-badge synced">已同步</span>';
    if (status === "failed") return '<span class="tag sync-badge failed">同步失败</span>' +
      (record.syncError ? '<span class="muted">' + esc(record.syncError) + "</span>" : "");
    if (status === "pending") return '<span class="tag sync-badge pending">待同步</span>';
    return '<span class="tag sync-badge unconfigured">未配置令牌</span>';
  }

  function buildRecord() {
    var r = recalc();
    var now = new Date().toISOString();
    return {
      id: "local-" + Date.now() + "-" + Math.random().toString(36).slice(2, 8),
      date: now.slice(0, 10),
      createdAt: now,
      updatedAt: now,
      direction: "拍机堂→闲鱼",
      model: $("fModel").value.trim(),
      capacity: $("fCapacity").value.trim(),
      version: $("fVersion").value.trim(),
      color: $("fColor").value.trim(),
      battery: $("fBattery").value.trim(),
      grade: $("fGrade").value.trim(),
      listing: $("fListing").value.trim(),
      abnormalTerms: r.abnormals.map(function (t) { return t.term; }),
      riskLevel: r.risk.level,
      riskText: r.risk.text,
      buyPrice: r.buyPrice,
      platformFee: r.platformFee,
      buyShipping: r.buyShipping,
      otherCost: r.otherCost,
      sellPrice: r.sellPrice,
      feeRate: r.feeRate,
      shipFee: r.shipFee,
      reserveRepair: r.reserveRepair,
      reserveAfter: r.reserveAfter,
      targetProfit: r.targetProfit,
      landedCost: r.landed,
      expectedProfit: r.profit,
      maxBid: r.maxBid,
      verdict: r.verdict,
      status: "观察中",
      screenshotCount: shotUrls.length,
      screenshotPaths: [],
      screenshotUploadRequested: !!($("uploadScreenshots") && $("uploadScreenshots").checked && shotUrls.length),
      recognitionStatus: ($("uploadScreenshots") && $("uploadScreenshots").checked && shotUrls.length)
        ? (loadSyncSettings().token ? "pending" : "not_uploaded")
        : "not_requested",
      note: $("fNote").value.trim(),
      source: "github-pages",
      syncStatus: loadSyncSettings().token ? "pending" : "unconfigured",
      syncError: "",
      syncedAt: null,
      syncPath: ""
    };
  }
  $("saveRecordBtn").addEventListener("click", function () {
    var record = buildRecord();
    if (!record.model) { toast("先填品牌型号再保存"); return; }
    var records = loadRecords();
    if (record.listing && records.some(function (x) { return x.listing === record.listing; })) {
      toast("这个商品编号/链接已经保存过了，没有重复添加");
      return;
    }
    if (record.screenshotUploadRequested) {
      pendingScreenshotFiles[record.id] = shotUrls.map(function (s) { return s.file; }).filter(Boolean);
    }
    records.unshift(record);
    saveRecords(records);
    renderRecords();
    if (!loadSyncSettings().token) {
      toast(shotUrls.length ? "已保存到本地；未配置令牌，截图只本机预览、未上传" : "已保存到本地记录；未配置令牌，可在记录页同步设置或导出 JSON");
      return;
    }
    toast("已保存到本地，正在同步到私有仓库…");
    syncOneRecord(record).then(function (result) {
      if (result.ok) {
        setSyncStatus("记录已写入私有仓库 records/inbox/。助手会定时去重导入 Muse 空间。", "ok");
        toast("已同步到私有仓库");
      } else {
        setSyncStatus("同步失败：" + result.reason + "。本地记录已保留，可在记录页重试。", "error");
        toast("同步失败，本地记录已保留");
      }
    });
  });
  $("resetFormBtn").addEventListener("click", function () {
    $("calcForm").reset();
    $("fBuyShipping").value = 15;
    $("fFeeRate").value = 1.6;
    $("fShipFee").value = 15;
    $("fReserveRepair").value = 20;
    $("fReserveAfter").value = 100;
    $("fTargetProfit").value = 200;
    shotUrls.forEach(function (s) { URL.revokeObjectURL(s.url); });
    shotUrls = [];
    renderShots();
    recalc();
  });


  var deleteInProgress = false;
  function removeLocalRecord(recordId) {
    saveRecords(loadRecords().filter(function (r) { return r.id !== recordId; }));
    renderRecords();
  }
  function deleteRecord(record, button) {
    if (deleteInProgress) return;
    var settings = loadSyncSettings();
    var isSynced = record.syncStatus === "synced" || !!record.syncPath;
    if (!settings.token || !isSynced) {
      var reason = !settings.token ? "未配置令牌" : "这条记录尚未同步到私有仓库";
      if (!confirm("确定删除这条本地记录？\n" + reason + "，本次只删除当前设备本地记录，私有仓库记录未删；如果仓库里已有这条，下次同步可能重新出现。")) return;
      removeLocalRecord(record.id);
      setSyncStatus("已删除本地记录；私有仓库记录未删（" + reason + "）。", "warn");
      toast("已删除本地记录；仓库记录未删");
      return;
    }
    if (!confirm("确定删除这条记录？\n将同时删除私有仓库记录，其他设备同步后也会消失，确定吗？")) return;
    deleteInProgress = true;
    if (button) button.disabled = true;
    setSyncStatus("正在同步删除私有仓库记录…");
    checkPrivateRepository(settings).then(function () {
      return deleteRecordFromPrivateRepository(settings, record);
    }).then(function () {
      deleteInProgress = false;
      removeLocalRecord(record.id);
      setSyncStatus("已同步删除：本地和私有仓库记录都已删除，其他设备同步后也会消失。", "ok");
      toast("已同步删除记录");
    }).catch(function (err) {
      deleteInProgress = false;
      var message = err && err.message ? err.message : "同步删除失败，请稍后重试";
      setSyncStatus("同步删除失败：" + message + "。本地记录已保留，可修正后重试。", "error");
      toast("同步删除失败，本地记录已保留");
      renderRecords();
    });
  }

  function renderRecords() {
    var records = loadRecords();
    $("recordCount").textContent = records.length;
    var q = $("recordSearch").value.trim().toLowerCase();
    var list = records.filter(function (r) {
      if (!q) return true;
      return JSON.stringify(r).toLowerCase().indexOf(q) !== -1;
    });
    $("recordList").innerHTML = list.length ? list.map(function (r) {
      var cls = r.verdict && r.verdict.indexOf("可考虑") === 0 ? "verdict-good" :
        r.verdict && r.verdict.indexOf("利润太薄") === 0 ? "verdict-thin" : "verdict-bad";
      return '<article class="record-card">' +
        '<div class="record-head"><h3>' + esc(r.model || "未填型号") + " " + esc(r.capacity || "") + "</h3>" +
        '<span class="tag ' + cls + '">' + esc(r.verdict || "待填") + "</span>" + syncBadge(r) + "</div>" +
        "<p>" + esc([r.version, r.color, r.battery ? "电池" + r.battery + "%" : "", r.grade ? "等级" + r.grade : ""].filter(Boolean).join(" · ")) + "</p>" +
        "<p>拍机堂价 " + money(r.buyPrice) + " · 闲鱼预计成交 " + money(r.sellPrice) +
        " · 预计净利 " + money(r.expectedProfit) + " · 最高可拍价 " + money(r.maxBid) + "</p>" +
        "<p>异常：" + esc((r.abnormalTerms || []).join("、") || "未勾选") + "（" + esc(r.riskText || "") + "）</p>" +
        ((r.screenshotPaths && r.screenshotPaths.length)
          ? "<p>截图：已上传私有仓库 " + r.screenshotPaths.length + " 张，识图状态 " + esc(r.recognitionStatus || "pending") + "</p>"
          : (r.screenshotUploadRequested ? "<p>截图：待上传到私有仓库，助手定时识图</p>" : "")) +
        (r.note ? "<p>备注：" + esc(r.note) + "</p>" : "") +
        '<p class="muted">' + esc(r.date || "") + " · " + esc(r.status || "观察中") +
        (r.listing ? " · " + esc(r.listing) : "") + "</p>" +
        '<div class="btn-row"><button type="button" class="delete-record danger" data-id="' + esc(r.id) + '">删除这条</button></div>' +
        "</article>";
    }).join("") : '<div class="empty">当前设备还没有记录。配置令牌后点「从私有仓库同步」拉取其他设备已保存的记录，或去「挑机计算」填一台候选机保存。</div>';
    document.querySelectorAll(".delete-record").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var record = loadRecords().filter(function (r) { return r.id === btn.dataset.id; })[0];
        if (record) deleteRecord(record, btn);
      });
    });
  }
  $("recordSearch").addEventListener("input", renderRecords);

  function syncPayload() {
    return {
      type: "used-phone-selection-sync",
      version: 1,
      exportedAt: new Date().toISOString(),
      source: "github-pages",
      note: "备用同步文件：把这个 JSON 发给 Muse 助手，导入二手机选机空间。导出内容不包含令牌。",
      records: stripSecrets(loadRecords())
    };
  }
  $("exportBtn").addEventListener("click", function () {
    var payload = syncPayload();
    if (!payload.records.length) { toast("还没有记录可导出"); return; }
    var blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    var url = URL.createObjectURL(blob);
    var a = document.createElement("a");
    a.href = url;
    a.download = "used-phone-sync-" + new Date().toISOString().slice(0, 10) + ".json";
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
    toast("同步 JSON 已导出，发给助手导入空间");
  });
  $("copySyncBtn").addEventListener("click", function () {
    var payload = syncPayload();
    if (!payload.records.length) { toast("还没有记录可复制"); return; }
    var text = "【二手机选机同步】请把下面 JSON 导入二手机选机空间：\n" + JSON.stringify(payload, null, 2);
    function done() { toast("同步文本已复制，粘贴发给助手即可"); }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(done, function () { fallbackCopy(text); done(); });
    } else {
      fallbackCopy(text);
      done();
    }
  });
  function fallbackCopy(text) {
    var ta = document.createElement("textarea");
    ta.value = text;
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    try { document.execCommand("copy"); } catch (e) { /* ignore */ }
    ta.remove();
  }
  $("importInput").addEventListener("change", function (e) {
    var file = e.target.files[0];
    e.target.value = "";
    if (!file) return;
    var reader = new FileReader();
    reader.onload = function () {
      try {
        var parsed = JSON.parse(String(reader.result));
        var incoming = Array.isArray(parsed) ? parsed : parsed.records;
        if (!Array.isArray(incoming)) throw new Error("格式不对");
        var records = loadRecords();
        var seen = {};
        records.forEach(function (r) { seen[r.id] = true; if (r.listing) seen["listing:" + r.listing] = true; });
        var added = 0;
        incoming.forEach(function (rawRecord) {
          if (!rawRecord || typeof rawRecord !== "object") return;
          var r = stripSecrets(rawRecord.record && typeof rawRecord.record === "object" ? rawRecord.record : rawRecord);
          if (r.id && seen[r.id]) return;
          if (r.listing && seen["listing:" + r.listing]) return;
          if (!r.id) r.id = "local-" + Date.now() + "-" + Math.random().toString(36).slice(2, 8);
          if (!r.syncStatus) r.syncStatus = loadSyncSettings().token ? "pending" : "unconfigured";
          records.unshift(r);
          seen[r.id] = true;
          added++;
        });
        saveRecords(records);
        renderRecords();
        toast("导入完成，新增 " + added + " 条记录");
      } catch (err) {
        toast("导入失败：不是有效的同步 JSON");
      }
    };
    reader.readAsText(file);
  });
  function collectPrivateRecordsForDelete(settings) {
    var apiPath = contentsApiPath(settings, "records/inbox") +
      "?ref=" + encodeURIComponent(settings.branch);
    return githubRequest(settings, apiPath).then(function (result) {
      if (result.status === 404) return [];
      if (!result.ok) throw new Error(githubErrorMessage(result.status, result.data));
      if (!Array.isArray(result.data)) throw new Error("私有仓库 records/inbox 不是目录，请检查仓库结构");
      var records = [];
      var chain = Promise.resolve();
      result.data.filter(function (item) {
        return item && item.type === "file" && /\.json$/i.test(item.name || item.path || "");
      }).forEach(function (file) {
        chain = chain.then(function () {
          var path = file.path || ("records/inbox/" + file.name);
          var fallbackId = String(file.name || path.split("/").pop() || "").replace(/\.json$/i, "");
          return githubRequest(settings, contentsApiPath(settings, path) +
            "?ref=" + encodeURIComponent(settings.branch)).then(function (fileResult) {
            if (!fileResult.ok) throw new Error(githubErrorMessage(fileResult.status, fileResult.data));
            var payload = JSON.parse(base64ToUtf8(fileResult.data.content));
            var record = normalizeRemoteRecord(payload, path);
            if (!record) throw new Error("记录缺少 recordId");
            records.push(record);
          }).catch(function () {
            if (fallbackId) {
              records.push({ id: fallbackId, syncPath: path, screenshotPaths: [], syncStatus: "synced" });
            }
          });
        });
      });
      return chain.then(function () { return records; });
    });
  }
  var clearInProgress = false;
  function clearRecordsWithSyncDelete(settings) {
    if (clearInProgress) return;
    clearInProgress = true;
    var button = $("clearRecordsBtn");
    if (button) button.disabled = true;
    setSyncStatus("正在同步删除私有仓库全部记录…");
    checkPrivateRepository(settings).then(function () {
      return collectPrivateRecordsForDelete(settings);
    }).then(function (remoteRecords) {
      var byId = {};
      remoteRecords.forEach(function (record) { byId[record.id] = record; });
      loadRecords().forEach(function (record) {
        if (record.syncStatus === "synced" || record.syncPath) {
          if (byId[record.id]) {
            var mergedShots = {};
            (byId[record.id].screenshotPaths || []).concat(record.screenshotPaths || []).forEach(function (path) {
              mergedShots[path] = true;
            });
            byId[record.id].screenshotPaths = Object.keys(mergedShots);
          } else {
            byId[record.id] = record;
          }
        }
      });
      var targets = Object.keys(byId).map(function (id) { return byId[id]; });
      var success = 0;
      var failedIds = {};
      var chain = Promise.resolve();
      targets.forEach(function (record) {
        chain = chain.then(function () {
          return deleteRecordFromPrivateRepository(settings, record).then(function () {
            success++;
          }).catch(function () {
            failedIds[record.id] = true;
          });
        });
      });
      return chain.then(function () {
        var retained = loadRecords().filter(function (record) { return failedIds[record.id]; });
        saveRecords(retained);
        renderRecords();
        var failed = Object.keys(failedIds).length;
        if (failed) {
          setSyncStatus("同步清空完成：仓库删除成功 " + success + " 条，失败 " + failed +
            " 条。失败的本地记录已保留，可修正后重试；其他设备同步后已删除记录会消失。", "error");
          toast("同步清空部分失败，未删记录已保留");
        } else {
          setSyncStatus("已清空本地并同步删除仓库记录 " + success +
            " 条，其他设备同步后也会消失。", "ok");
          toast("已清空并同步删除仓库记录");
        }
      });
    }).catch(function (err) {
      var message = err && err.message ? err.message : "同步清空失败，请稍后重试";
      setSyncStatus("同步清空失败：" + message + "。本地记录已保留，可修正后重试。", "error");
      toast("同步清空失败，本地记录已保留");
      renderRecords();
    }).then(function () {
      clearInProgress = false;
      if (button) button.disabled = false;
    });
  }
  $("clearRecordsBtn").addEventListener("click", function () {
    var settings = loadSyncSettings();
    var localCount = loadRecords().length;
    if (!localCount && !settings.token) { toast("本地已经没有记录了"); return; }
    if (!settings.token) {
      if (!confirm("确定清空全部本地记录？\n未配置令牌，本次只清空当前设备，私有仓库记录未删。清空前建议先导出同步 JSON。")) return;
      saveRecords([]);
      renderRecords();
      setSyncStatus("本地记录已清空；私有仓库记录未删（未配置令牌）。", "warn");
      toast("本地记录已清空；仓库记录未删");
      return;
    }
    var syncDelete = confirm("已配置令牌。\n确定清空本地并同步删除私有仓库全部记录吗？其他设备同步后也会消失。\n点「确定」继续同步删除；点「取消」可选择仅清空本地。");
    if (syncDelete) {
      if (!confirm("再次确认：这会逐条删除私有仓库 records/inbox/ 记录和对应截图，并写入删除标记。确定继续吗？")) return;
      clearRecordsWithSyncDelete(settings);
      return;
    }
    if (!localCount) { toast("本地已经没有记录了；私有仓库记录未删"); return; }
    if (!confirm("确定仅清空全部本地记录？\n私有仓库记录不会删除，下次从私有仓库同步时可能重新出现。")) return;
    saveRecords([]);
    renderRecords();
    setSyncStatus("本地记录已清空；私有仓库记录未删，下次同步可能重新出现。", "warn");
    toast("仅清空本地；仓库记录未删");
  });

  $("saveSyncSettingsBtn").addEventListener("click", function () {
    var settings = settingsFromForm(true);
    saveSyncSettings(settings);
    refreshSyncSettingsUI(settings.token
      ? "同步设置已保存，令牌已隐藏。正在确认私有仓库并拉取已有记录…"
      : "同步设置已保存，但还没有令牌。", settings.token ? "ok" : "warn");
    renderRecords();
    toast("同步设置已保存");
    if (settings.token) {
      pullRecordsFromPrivateRepository({
        settings: settings,
        force: true,
        statusPrefix: "同步设置已保存。"
      });
    }
  });
  $("testSyncBtn").addEventListener("click", function () {
    var settings = settingsFromForm(true);
    if (!settings.token) {
      setSyncStatus("请先填写 Fine-grained 令牌，再测试连接。", "warn");
      return;
    }
    setSyncStatus("正在测试私有仓库连接…");
    checkPrivateRepository(settings).then(function (repo) {
      saveSyncSettings(settings);
      refreshSyncSettingsUI("连接成功：" + settings.owner + "/" + settings.repo + " 是 private，分支 " + settings.branch + " 可用。正在拉取已有记录…", "ok");
      renderRecords();
      return pullRecordsFromPrivateRepository({
        settings: settings,
        force: true,
        alreadyCheckedPrivate: true,
        statusPrefix: "连接成功：" + settings.owner + "/" + settings.repo +
          " 是 private，分支 " + settings.branch + " 可用。"
      });
    }).catch(function (err) {
      setSyncStatus("连接失败：" + (err.message || "请检查仓库和令牌权限"), "error");
    });
  });
  $("pullSyncBtn").addEventListener("click", function () {
    var settings = settingsFromForm(true);
    saveSyncSettings(settings);
    refreshSyncSettingsUI();
    pullRecordsFromPrivateRepository({ settings: settings, force: true });
  });
  $("syncPendingBtn").addEventListener("click", function () {
    var settings = settingsFromForm(true);
    saveSyncSettings(settings);
    refreshSyncSettingsUI();
    syncPendingRecords();
  });
  $("clearTokenBtn").addEventListener("click", function () {
    var settings = loadSyncSettings();
    settings.token = "";
    saveSyncSettings(settings);
    var records = loadRecords().map(function (r) {
      if (r.syncStatus === "pending" || r.syncStatus === "failed") {
        r.syncStatus = "unconfigured";
        r.syncError = "";
      }
      return r;
    });
    saveRecords(records);
    refreshSyncSettingsUI("令牌已从当前浏览器清除。已同步到私有仓库的记录不受影响。", "warn");
    renderRecords();
    toast("令牌已清除");
  });

  refreshSyncSettingsUI();
  renderModels();
  renderTerms();
  renderRecords();
  recalc();
})();
