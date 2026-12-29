// 节点解锁检测 (Muse, 2026-12-29)
// 真实逐节点请求: $httpClient 的 node 参数指定节点, 不改变当前策略组选择。
// 参数(argument): mode=quick|all & services=gpt,nf,disney,yt,gemini,claude & keyword=日本 & limit=20
// quick: 各地区组/AI组当前选中节点; all: Global 组全部节点(可用 keyword 按地区过滤)
// 注意: Netflix 检测页约 2MB/节点, 全量 106 节点约 200MB 流量, 建议按地区分批。
(function () {
  var arg = {};
  String(typeof $argument !== "undefined" ? $argument : "").split("&").forEach(function (kv) {
    var p = kv.split("="); if (p[0]) arg[p[0]] = decodeURIComponent(p[1] || "");
  });
  var mode = arg.mode || "quick";
  var services = (arg.services || "gpt,nf,disney,yt,gemini,claude").split(",");
  var keyword = arg.keyword || "";
  var limit = parseInt(arg.limit || "0", 10);
  var UA = { "User-Agent": "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15", "Accept-Language": "en-US,en;q=0.9" };
  var GPT_BLOCKED = ["CN", "HK", "RU", "BY", "IR", "KP", "CU", "SY", "VE"];

  function req(node, url, cb) {
    var t0 = Date.now();
    $httpClient.get({ url: url, node: node, timeout: 8000, headers: UA, "auto-cookie": false }, function (e, r, d) {
      cb(e, r ? r.status : 0, d || "", Date.now() - t0);
    });
  }

  var CHECKS = {
    gpt: { label: "GPT", run: function (node, done) {
      req(node, "https://chat.openai.com/cdn-cgi/trace", function (e, st, d, ms) {
        var m = d.match(/loc=([A-Z]{2})/);
        if (e || !m) return done({ ok: -1, text: "✗不通", ms: ms });
        var loc = m[1];
        done({ ok: GPT_BLOCKED.indexOf(loc) < 0 ? 1 : 0, text: (GPT_BLOCKED.indexOf(loc) < 0 ? "✓" : "✗") + loc, ms: ms });
      });
    } },
    nf: { label: "NF", run: function (node, done) {
      req(node, "https://www.netflix.com/title/81280792", function (e, st, d, ms) {
        if (e || st !== 200) return done({ ok: -1, text: "✗不通", ms: ms });
        var cm = d.match(/"country":"([A-Z]{2})"[^}]*"default":true/);
        var cc = cm ? cm[1] : "??";
        if (d.indexOf("locally-unavailable") < 0) return done({ ok: 1, text: "✓全解锁" + cc, ms: ms });
        // 非自制不可用 -> 再测自制剧区分"仅自制/全锁"
        req(node, "https://www.netflix.com/title/80018499", function (e2, st2, d2, ms2) {
          if (!e2 && st2 === 200 && d2.indexOf("locally-unavailable") < 0)
            return done({ ok: 0, text: "△仅自制" + cc, ms: ms + ms2 });
          done({ ok: 0, text: "✗锁区" + cc, ms: ms + ms2 });
        });
      });
    } },
    disney: { label: "Disney", run: function (node, done) {
      req(node, "https://www.disneyplus.com/home", function (e, st, d, ms) {
        if (e) return done({ ok: -1, text: "✗不通", ms: ms });
        if (/not available in your|unavailable in your country/i.test(d)) return done({ ok: 0, text: "✗锁区", ms: ms });
        done({ ok: st === 200 ? 1 : 0, text: st === 200 ? "✓" : "✗" + st, ms: ms });
      });
    } },
    yt: { label: "YT", run: function (node, done) {
      req(node, "https://www.youtube.com/premium", function (e, st, d, ms) {
        if (e || st !== 200) return done({ ok: -1, text: "✗不通", ms: ms });
        var m = d.match(/"gl":"([A-Z]{2})"/);
        if (/Premium is not available in your country/i.test(d)) return done({ ok: 0, text: "✗无Premium" + (m ? m[1] : ""), ms: ms });
        done({ ok: 1, text: "✓" + (m ? m[1] : ""), ms: ms });
      });
    } },
    gemini: { label: "Gemini", run: function (node, done) {
      req(node, "https://gemini.google.com/app", function (e, st, d, ms) {
        if (e) return done({ ok: -1, text: "✗不通", ms: ms });
        if (/isn't available|is not available in your|not available in your country/i.test(d)) return done({ ok: 0, text: "✗锁区", ms: ms });
        done({ ok: st === 200 ? 1 : 0, text: st === 200 ? "✓" : "✗" + st, ms: ms });
      });
    } },
    claude: { label: "Claude", run: function (node, done) {
      req(node, "https://claude.ai/login", function (e, st, d, ms) {
        if (e) return done({ ok: -1, text: "✗不通", ms: ms });
        if (/Claude is not available|not available in your country/i.test(d)) return done({ ok: 0, text: "✗锁区", ms: ms });
        done({ ok: st === 200 ? 1 : 0, text: st === 200 ? "✓可达" : "✗" + st, ms: ms });
      });
    } }
  };

  function runAll(nodes) {
    if (keyword) nodes = nodes.filter(function (n) { return n.indexOf(keyword) >= 0; });
    if (limit > 0) nodes = nodes.slice(0, limit);
    var tasks = [];
    nodes.forEach(function (n) { services.forEach(function (s) { if (CHECKS[s]) tasks.push([n, s]); }); });
    var results = {}, idx = 0, active = 0, finished = 0;
    nodes.forEach(function (n) { results[n] = {}; });
    if (!tasks.length) { $notification.post("节点解锁检测", "没有可测节点", "检查 mode/keyword 参数"); return $done(); }
    function pump() {
      while (active < 8 && idx < tasks.length) {
        (function (task) {
          active++;
          CHECKS[task[1]].run(task[0], function (res) {
            results[task[0]][task[1]] = res;
            active--; finished++;
            if (finished === tasks.length) finish(nodes, results); else pump();
          });
        })(tasks[idx++]);
      }
    }
    pump();
  }

  function finish(nodes, results) {
    var lines = [], summary = [];
    services.forEach(function (s) {
      if (!CHECKS[s]) return;
      var okNodes = nodes.filter(function (n) { return results[n][s] && results[n][s].ok === 1; });
      summary.push(CHECKS[s].label + " ✓" + okNodes.length + "/" + nodes.length);
    });
    nodes.forEach(function (n) {
      var parts = services.filter(function (s) { return CHECKS[s]; }).map(function (s) {
        return CHECKS[s].label + ":" + (results[n][s] ? results[n][s].text : "-");
      });
      lines.push(n + "  " + parts.join("  "));
    });
    try {
      $persistentStore.write(JSON.stringify({ ts: Date.now(), mode: mode, keyword: keyword, lines: lines }), "unlock_results_v1");
    } catch (e) {}
    console.log(lines.join("\n"));
    $notification.post("节点解锁检测完成 (" + nodes.length + "节点)", summary.join(" · "), lines.slice(0, 6).join("\n") + (lines.length > 6 ? "\n…详情看脚本日志" : ""));
    $done();
  }

  // 从节点入口运行时只测该节点
  var envNode = null;
  try { envNode = $environment && $environment.params && $environment.params.node; } catch (e) {}
  if (envNode) return runAll([envNode]);

  if (mode === "all") {
    $config.getSubPolicies("Global", function (json) {
      var arr = [];
      try { arr = JSON.parse(json); } catch (e) {}
      runAll(arr.filter(function (x) { return typeof x === "string"; }));
    });
  } else {
    var groups = ["Hong Kong", "Taiwan", "Japan", "South Korea", "Singapore", "United States", "AI"];
    var seen = {}, nodes = [];
    groups.forEach(function (g) {
      try {
        var sel = $config.getSelectedPolicy(g);
        if (sel && !seen[sel] && sel !== "DIRECT") { seen[sel] = 1; nodes.push(sel); }
      } catch (e) {}
    });
    runAll(nodes);
  }
})();
