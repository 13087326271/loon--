// Bilibili 大会员积分签到 - 双模式脚本
// 1) http-request：从 api.bilibili.com 请求头提取 SESSDATA/bili_jct/DedeUserID，
//    只存手机本地 $persistentStore，绝不外发、绝不打印 cookie 值。
// 2) cron（每天 8:20）：POST 大会员大积分签到接口，结果写状态记录进汇总。
// 接口事实参考 BiliBiliToolPro VipBigPoint 源码（旧 sign 已标 Obsolete）：
// POST https://api.bilibili.com/pgc/activity/score/task/sign2
//   ?mobi_app=android&csrf=bili_jct&platform=android
// JSON body {device:"phone", t:毫秒时间戳, ts:秒时间戳}，
// Referer https://big.bilibili.com/mobile/index，
// SESSDATA 中逗号需 url 编码为 %2C；响应 code=0 成功，
// data 含 score（今日获得）/count/duration/vipScore，
// -101 未登录，-403 权限不足（以 message 为准）。
// 总积分从 GET /x/vip_point/task/combine 的 data.point_info.point
// 解析，解析不到就不显示，不编造。
(function () {
  var STORE_KEY = 'bilibili_cookie_v1';
  var args = (typeof $argument === 'object' && $argument) ? $argument : {};
  var mergeNotify = args.merge === true;
  var UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1';

  function report(s, msg) {
    try {
      var rec = { v: 1, t: Date.now(), name: 'B站大会员', author: 'Muse', s: s, msg: msg || '' };
      $persistentStore.write(JSON.stringify(rec), 'bilibili_status');
      var reg = {};
      try { reg = JSON.parse($persistentStore.read('checkin_registry') || '{}') || {}; } catch (e) {}
      reg['bilibili_status'] = { name: 'B站大会员', author: 'Muse' };
      $persistentStore.write(JSON.stringify(reg), 'checkin_registry');
    } catch (e) {}
  }
  function notify(title, body) {
    try { $notification.post(title, '', body); } catch (e) {}
  }
  function pick(cookie, name) {
    var m = new RegExp('(?:^|;\\s*)' + name + '=([^;]+)').exec(cookie);
    return m ? m[1] : null;
  }

  // ---------- 抓 cookie 模式 ----------
  if (typeof $request !== 'undefined' && $request && $request.headers) {
    try {
      var headers = $request.headers;
      var cookie = headers.Cookie || headers.cookie || '';
      var sess = pick(cookie, 'SESSDATA');
      var jct = pick(cookie, 'bili_jct');
      var uid = pick(cookie, 'DedeUserID');
      if (sess && jct) {
        var prev = null;
        try { prev = JSON.parse($persistentStore.read(STORE_KEY) || 'null'); } catch (e) {}
        var isNew = !prev || prev.SESSDATA !== sess;
        $persistentStore.write(JSON.stringify({
          SESSDATA: sess, bili_jct: jct, DedeUserID: uid || '', updatedAt: Date.now()
        }), STORE_KEY);
        notify('B站大会员签到', (isNew ? '已获取 B站登录状态' : 'B站登录状态已刷新') + '，每天 8:20 自动签到领大会员积分。记得关掉抓取开关。');
      }
    } catch (e) {}
    $done({});
    return;
  }

  // ---------- cron 签到模式 ----------
  var saved = null;
  try { saved = JSON.parse($persistentStore.read(STORE_KEY) || 'null'); } catch (e) {}
  if (!saved || !saved.SESSDATA || !saved.bili_jct) {
    report('cookie', '还没有登录状态，打开抓取开关进B站App重抓');
    if (!mergeNotify) notify('B站大会员签到', '还没有 B站登录状态：打开签到合集的抓取开关，进 B站 App 刷一下，收到成功通知后关掉抓取开关。');
    $done();
    return;
  }

  var cookieHeader = 'SESSDATA=' + saved.SESSDATA.replace(/,/g, '%2C') +
    '; bili_jct=' + saved.bili_jct +
    (saved.DedeUserID ? ('; DedeUserID=' + saved.DedeUserID) : '');
  var baseHeaders = {
    'User-Agent': UA,
    'Referer': 'https://big.bilibili.com/mobile/index',
    'Origin': 'https://big.bilibili.com',
    'Cookie': cookieHeader
  };

  // 从 combine 响应里找总积分：data.point_info.point 优先，找不到返回 null
  function parseTotal(data) {
    if (!data || typeof data !== 'object') return null;
    if (data.point_info && /^\d+$/.test(String(data.point_info.point))) return String(data.point_info.point);
    var fields = ['point', 'total_point', 'totalPoint', 'score', 'total_score', 'balance'];
    for (var i = 0; i < fields.length; i++) {
      var v = data[fields[i]];
      if (v !== undefined && v !== null && /^\d+$/.test(String(v))) return String(v);
    }
    return null;
  }
  function fetchTotal(cb) {
    try {
      $httpClient.get({
        url: 'https://api.bilibili.com/x/vip_point/task/combine',
        headers: baseHeaders
      }, function (error, response, body) {
        var total = null;
        if (!error && body) {
          try {
            var j = JSON.parse(body);
            total = parseTotal(j.data) || parseTotal(j);
          } catch (e) {}
        }
        cb(total);
      });
    } catch (e) { cb(null); }
  }
  function finishOk(baseMsg) {
    fetchTotal(function (total) {
      var msg = baseMsg + (total !== null ? ('，总积分 ' + total) : '');
      report('ok', msg);
      if (!mergeNotify) notify('B站大会员签到', msg + '。');
      $done();
    });
  }

  var nowMs = Date.now();
  $httpClient.post({
    url: 'https://api.bilibili.com/pgc/activity/score/task/sign2?mobi_app=android&csrf=' +
      encodeURIComponent(saved.bili_jct) + '&platform=android',
    headers: Object.assign({
      'Content-Type': 'application/json'
    }, baseHeaders),
    body: JSON.stringify({ device: 'phone', t: nowMs, ts: Math.floor(nowMs / 1000) })
  }, function (error, response, body) {
    try {
      if (error) {
        report('fail', '网络请求失败');
        if (!mergeNotify) notify('B站大会员签到失败', '网络请求失败，请检查网络后手动进 B站大会员中心签到。');
        return $done();
      }
      var data = null;
      try { data = JSON.parse(body); } catch (e) {}
      if (!data) {
        report('fail', '接口返回异常');
        if (!mergeNotify) notify('B站大会员签到失败', '接口返回异常，请手动进 B站大会员中心确认。');
        return $done();
      }
      var code = Number(data.code);
      var msg = String(data.message || data.msg || '');
      var d = (data.data && typeof data.data === 'object') ? data.data : {};
      if (code === 0) {
        var okMsg = '签到成功';
        if (/^\d+$/.test(String(d.score))) okMsg += '，今日+' + d.score + '积分';
        if (/^\d+$/.test(String(d.count)) && /^\d+$/.test(String(d.duration))) okMsg += '，累计' + d.count + '/' + d.duration + '天';
        return finishOk(okMsg);
      }
      if (/已签|已经签|重复/.test(msg)) return finishOk('今日已签');
      if (code === -101 || /未登录|登录.*失效|过期/.test(msg)) {
        report('cookie', '登录状态已失效(code=' + code + ')，打开抓取开关进B站App重抓');
        if (!mergeNotify) notify('B站大会员签到失败', 'B站登录状态已失效(code=' + code + ')：打开抓取开关，进 B站 App 刷一下重抓，抓完关掉。');
        return $done();
      }
      if (code === -403) {
        report('fail', '权限不足(code=-403)' + (msg ? ('：' + msg) : '，可能非大会员或今日已签'));
        if (!mergeNotify) notify('B站大会员签到', '签到返回权限不足(code=-403)' + (msg ? ('：' + msg) : '') + '，请进大会员中心确认会员状态。');
        return $done();
      }
      report('fail', '签到失败 code=' + code + (msg ? ('：' + msg) : ''));
      if (!mergeNotify) notify('B站大会员签到', '签到失败 code=' + code + (msg ? ('：' + msg) : '') + '，建议进大会员中心确认。');
      $done();
    } catch (e) {
      report('fail', '脚本处理异常');
      if (!mergeNotify) notify('B站大会员签到失败', '脚本处理异常，请手动签到。');
      $done();
    }
  });
})();
