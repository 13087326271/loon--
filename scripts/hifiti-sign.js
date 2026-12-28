// HiFiTi 签到 - 双模式脚本 v2
// 1) http-request：从 hifiti.com 请求头提取 bbs_token/bbs_sid，
//    只存手机本地 $persistentStore，绝不外发、绝不打印 cookie 值。
// 2) cron（每天 8:10）：POST https://www.hifiti.com/sg_sign.htm 签到，
//    通知显示今日获得金币 + 当前总金币。
// 接口事实参考开源项目 ewigl/hifini-auto-checkin：POST 表单、
// X-Requested-With 头，响应 JSON code==="0" 为成功，
// message==="今天已经签过啦！" 为已签到。该项目不取余额，
// sg_sign 响应也未见余额字段，故总金币改为签到后用同一 cookie
// GET 用户页/首页解析 HTML 中的金币数；解析不到就不显示总分，不编造。
(function () {
  var STORE_KEY = 'hifiti_cookie_v1';
  var args = (typeof $argument === 'object' && $argument) ? $argument : {};
  var notifySuccess = args.signNotify !== false;

  var mergeNotify = args.merge === true;
  function report(s, msg) {
    try {
      var rec = { v: 1, t: Date.now(), name: 'HiFiTi', author: 'Muse', s: s, msg: msg || '' };
      $persistentStore.write(JSON.stringify(rec), 'hifiti_status');
      var reg = {};
      try { reg = JSON.parse($persistentStore.read('checkin_registry') || '{}') || {}; } catch (e) {}
      reg['hifiti_status'] = { name: 'HiFiTi', author: 'Muse' };
      $persistentStore.write(JSON.stringify(reg), 'checkin_registry');
    } catch (e) {}
  }
  var UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1';

  function notify(title, body) {
    try { $notification.post(title, '', body); } catch (e) {}
  }

  if (typeof $request !== 'undefined' && $request && $request.headers) {
    try {
      var headers = $request.headers;
      var cookie = headers.Cookie || headers.cookie || '';
      var tokenMatch = /(?:^|;\s*)bbs_token=([^;]+)/.exec(cookie);
      var sidMatch = /(?:^|;\s*)bbs_sid=([^;]+)/.exec(cookie);
      if (tokenMatch && sidMatch) {
        var prev = null;
        try { prev = JSON.parse($persistentStore.read(STORE_KEY) || 'null'); } catch (e) {}
        var isNew = !prev || prev.bbs_token !== tokenMatch[1];
        $persistentStore.write(JSON.stringify({
          bbs_token: tokenMatch[1],
          bbs_sid: sidMatch[1],
          updatedAt: Date.now()
        }), STORE_KEY);
        if (isNew) notify('HiFiTi 签到', '已获取 HiFiTi 登录状态，每天 8:10 自动签到。注意不要在网站点退出登录，否则登录状态失效。');
      }
    } catch (e) {}
    $done({});
    return;
  }

  var saved = null;
  try { saved = JSON.parse($persistentStore.read(STORE_KEY) || 'null'); } catch (e) {}
  if (!saved || !saved.bbs_token || !saved.bbs_sid) {
    report('cookie', '还没有登录状态，打开 hifiti.com 重抓');
    if (!mergeNotify) notify('HiFiTi 签到', '还没有 HiFiTi 登录状态，请保持 Loon 开启，用 Safari 打开 hifiti.com 登录一次，脚本会自动抓取，之后每天 8:10 签到。');
    $done();
    return;
  }

  var cookieHeader = 'bbs_token=' + saved.bbs_token + '; bbs_sid=' + saved.bbs_sid;

  // 从签到响应里取今日获得：优先数字字段，其次解析 message 文案
  function parseTodayGain(data, msg) {
    var fields = ['gold', 'golds', 'coin', 'coins', 'credit', 'credits', 'point', 'points', 'reward', 'add', 'num'];
    for (var i = 0; i < fields.length; i++) {
      var v = data[fields[i]];
      if (v !== undefined && v !== null && /^\d+$/.test(String(v))) return String(v);
    }
    var m = /(?:获得|奖励|增加|\+)\s*(\d+)\s*(?:金币|积分|分)?/.exec(msg)
      || /(\d+)\s*(?:金币|积分)/.exec(msg);
    return m ? m[1] : null;
  }

  // 从用户页/首页 HTML 解析总金币
  function parseBalance(html) {
    if (!html) return null;
    var text = String(html).replace(/<[^>]+>/g, ' ');
    var patterns = [
      /金币\s*[:：]?\s*(\d[\d,]*)/,
      /(\d[\d,]*)\s*金币/,
      /积分\s*[:：]\s*(\d[\d,]*)/,
      /credits?\s*[:：]?\s*(\d[\d,]*)/i,
      /golds?\s*[:：]?\s*(\d[\d,]*)/i
    ];
    for (var i = 0; i < patterns.length; i++) {
      var m = patterns[i].exec(text);
      if (m) return m[1].replace(/,/g, '');
    }
    return null;
  }

  // 签到后查总金币：先用户页，再首页；都失败回调 null
  function fetchBalance(cb) {
    var urls = ['https://www.hifiti.com/my.htm', 'https://www.hifiti.com/'];
    var idx = 0;
    function next() {
      if (idx >= urls.length) return cb(null);
      var url = urls[idx++];
      try {
        $httpClient.get({
          url: url,
          headers: { 'User-Agent': UA, 'Referer': 'https://www.hifiti.com/', 'Cookie': cookieHeader }
        }, function (error, response, body) {
          var bal = (!error && body) ? parseBalance(body) : null;
          if (bal !== null) return cb(bal);
          next();
        });
      } catch (e) { next(); }
    }
    next();
  }

  var options = {
    url: 'https://www.hifiti.com/sg_sign.htm',
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8',
      'X-Requested-With': 'XMLHttpRequest',
      'User-Agent': UA,
      'Referer': 'https://www.hifiti.com/',
      'Cookie': cookieHeader
    },
    body: ''
  };

  $httpClient.post(options, function (error, response, body) {
    try {
      if (error) {
        report('fail', '网络请求失败');
        if (!mergeNotify) notify('HiFiTi 签到失败', '网络请求失败，请检查网络后手动打开 hifiti.com 签到。');
        return $done();
      }
      var data = null;
      try { data = JSON.parse(body); } catch (e) {}
      if (!data) {
        report('cookie', '接口返回异常，登录状态可能已失效');
        if (!mergeNotify) notify('HiFiTi 签到失败', '接口返回异常（登录状态可能已失效），请打开 hifiti.com 重新登录一次。');
        return $done();
      }
      var msg = String(data.message || '');
      if (String(data.code) === '0') {
        var gain = parseTodayGain(data, msg);
        return fetchBalance(function (bal) {
          report('ok', (gain !== null ? ('+' + gain + ' 金币') : (msg || '签到成功')) + (bal !== null ? ('，总金币 ' + bal) : ''));
          if (notifySuccess && !mergeNotify) {
            var parts = [];
            if (gain !== null) parts.push('今日获得 ' + gain + ' 金币');
            else if (msg) parts.push(msg);
            if (bal !== null) parts.push('当前总金币 ' + bal);
            notify('HiFiTi 签到成功', parts.length ? parts.join('，') + '。' : '签到完成，金币已到账。');
          }
          $done();
        });
      }
      if (/已经签过|已签到|重复签到/.test(msg)) {
        return fetchBalance(function (bal) {
          report('ok', '今日已签' + (bal !== null ? ('，总金币 ' + bal) : ''));
          if (notifySuccess && !mergeNotify) {
            notify('HiFiTi 签到', '今天已经签过啦' + (bal !== null ? ('，当前总金币 ' + bal) : '') + '。');
          }
          $done();
        });
      }
      if (/登录|未登录|失效|过期/.test(msg)) {
        report('cookie', '登录状态已失效，打开 hifiti.com 重抓');
        if (!mergeNotify) notify('HiFiTi 签到失败', 'HiFiTi 登录状态已失效，请打开 hifiti.com 重新登录一次（不要点退出登录）。');
        return $done();
      }
      report('fail', '结果不明确' + (msg ? ('：' + msg) : ''));
      if (!mergeNotify) notify('HiFiTi 签到', '签到结果不明确' + (msg ? ('：' + msg) : '') + '，建议打开 hifiti.com 确认。');
      $done();
    } catch (e) {
      report('fail', '脚本处理异常');
      if (!mergeNotify) notify('HiFiTi 签到失败', '脚本处理异常，请手动打开 hifiti.com 签到。');
      $done();
    }
  });
})();
