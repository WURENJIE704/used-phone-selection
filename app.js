(function () {
  "use strict";

  var STORAGE_KEY = "used-phone-selection-records-v1";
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
  $("shotInput").addEventListener("change", function (e) {
    Array.prototype.forEach.call(e.target.files, function (file) {
      if (!/^image\//.test(file.type)) return;
      shotUrls.push({ name: file.name, url: URL.createObjectURL(file) });
    });
    e.target.value = "";
    renderShots();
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
  function buildRecord() {
    var r = recalc();
    return {
      id: "local-" + Date.now() + "-" + Math.random().toString(36).slice(2, 8),
      date: new Date().toISOString().slice(0, 10),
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
      note: $("fNote").value.trim(),
      source: "github-pages-static"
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
    records.unshift(record);
    saveRecords(records);
    renderRecords();
    toast("已保存到本地记录，可在记录页导出同步");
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
        '<span class="tag ' + cls + '">' + esc(r.verdict || "待填") + "</span></div>" +
        "<p>" + esc([r.version, r.color, r.battery ? "电池" + r.battery + "%" : "", r.grade ? "等级" + r.grade : ""].filter(Boolean).join(" · ")) + "</p>" +
        "<p>拍机堂价 " + money(r.buyPrice) + " · 闲鱼预计成交 " + money(r.sellPrice) +
        " · 预计净利 " + money(r.expectedProfit) + " · 最高可拍价 " + money(r.maxBid) + "</p>" +
        "<p>异常：" + esc((r.abnormalTerms || []).join("、") || "未勾选") + "（" + esc(r.riskText || "") + "）</p>" +
        (r.note ? "<p>备注：" + esc(r.note) + "</p>" : "") +
        '<p class="muted">' + esc(r.date || "") + " · " + esc(r.status || "观察中") +
        (r.listing ? " · " + esc(r.listing) : "") + "</p>" +
        '<div class="btn-row"><button type="button" class="delete-record danger" data-id="' + esc(r.id) + '">删除这条</button></div>' +
        "</article>";
    }).join("") : '<div class="empty">还没有本地记录。去「挑机计算」填一台候选机保存，或导入之前导出的 JSON。</div>';
    document.querySelectorAll(".delete-record").forEach(function (btn) {
      btn.addEventListener("click", function () {
        if (!confirm("确定删除这条本地记录？")) return;
        saveRecords(loadRecords().filter(function (r) { return r.id !== btn.dataset.id; }));
        renderRecords();
        toast("已删除");
      });
    });
  }
  $("recordSearch").addEventListener("input", renderRecords);

  function syncPayload() {
    return {
      type: "used-phone-selection-sync",
      version: 1,
      exportedAt: new Date().toISOString(),
      source: "github-pages-static",
      note: "把这个 JSON 发给 Muse 助手，导入二手机选机空间；静态站不会自动同步。",
      records: loadRecords()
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
        incoming.forEach(function (r) {
          if (!r || typeof r !== "object") return;
          if (r.id && seen[r.id]) return;
          if (r.listing && seen["listing:" + r.listing]) return;
          if (!r.id) r.id = "local-" + Date.now() + "-" + Math.random().toString(36).slice(2, 8);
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
  $("clearRecordsBtn").addEventListener("click", function () {
    if (!loadRecords().length) { toast("本地已经没有记录了"); return; }
    if (!confirm("确定清空全部本地记录？清空前建议先导出同步 JSON。")) return;
    saveRecords([]);
    renderRecords();
    toast("本地记录已清空");
  });

  renderModels();
  renderTerms();
  renderRecords();
  recalc();
})();
