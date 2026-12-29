// 通用开屏/广告接口净化 - http-response 脚本（不含任何 App 域名）
// 规律：保留成功信封（code/msg/status 等），只清空广告列表；
// 返回 {} 或删字段会被 App 判接口异常并回退展示本地缓存开屏。
(function () {
  function done(body) {
    if (typeof body === 'string') $done({ body: body });
    else $done({});
  }
  var ENVELOPE = /^(code|msg|message|status|success|resultcode|errcode|errorcode|timestamp|time)$/i;
  function clean(node, depth) {
    if (depth > 20 || node === null || typeof node !== 'object') return node;
    if (Array.isArray(node)) return [];
    var out = {};
    for (var k in node) {
      if (!Object.prototype.hasOwnProperty.call(node, k)) continue;
      var v = node[k];
      if (ENVELOPE.test(k)) { out[k] = v; continue; }
      if (Array.isArray(v)) out[k] = [];
      else if (v && typeof v === 'object') out[k] = clean(v, depth + 1);
      else if (typeof v === 'string') out[k] = '';
      else if (typeof v === 'number') out[k] = 0;
      else out[k] = v;
    }
    return out;
  }
  try {
    var raw = $response && $response.body;
    if (!raw || typeof raw !== 'string') return done();
    var t = raw.trim();
    if (t[0] !== '{' && t[0] !== '[') return done();
    var data = JSON.parse(raw);
    if (Array.isArray(data)) return done('[]');
    done(JSON.stringify(clean(data, 0)));
  } catch (e) {
    done();
  }
})();
