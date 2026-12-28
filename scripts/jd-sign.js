// 京东签到 - 双模式脚本
// 1) http-request 模式：从 api.m.jd.com 请求头提取 pt_key/pt_pin，
//    只存入手机本地 $persistentStore，绝不外发、绝不打印完整 cookie。
// 2) cron 模式（每天 8:05）：用存好的 cookie 调用 signBeanAct 签到并通知结果。
(function () {
  var STORE_KEY = 'jd_cookie_v1';
  var args = (typeof $argument === 'object' && $argument) ? $argument : {};
  var notifySuccess = args.signNotify !== false;

  var mergeNotify = args.merge === true;
  function report(s, msg) {
    try {
      var rec = { v: 1, t: Date.now(), name: '京东', author: 'Muse', s: s, msg: msg || '' };
      $persistentStore.write(JSON.stringify(rec), 'jd_status');
      var reg = {};
      try { reg = JSON.parse($persistentStore.read('checkin_registry') || '{}') || {}; } catch (e) {}
      reg['jd_status'] = { name: '京东', author: 'Muse' };
      $persistentStore.write(JSON.stringify(reg), 'checkin_registry');
    } catch (e) {}
  }

  function notify(title, body) {
    try { $notification.post(title, '', body); } catch (e) {}
  }

  // ---------- 抓 cookie 模式 ----------
  if (typeof $request !== 'undefined' && $request && $request.headers) {
    try {
      var headers = $request.headers;
      var cookie = headers.Cookie || headers.cookie || '';
      var keyMatch = /(?:^|;\s*)pt_key=([^;]+)/.exec(cookie);
      var pinMatch = /(?:^|;\s*)pt_pin=([^;]+)/.exec(cookie);
      if (!(keyMatch && pinMatch)) {
        // 诊断：每天最多通知一次，只报 cookie 字段名，不报值
        try {
          var today = new Date().toDateString();
          if ($persistentStore.read('jd_cookie_debug_day') !== today) {
            $persistentStore.write(today, 'jd_cookie_debug_day');
            var keys = cookie ? cookie.split(';').map(function (kv) { return kv.split('=')[0].trim(); }).filter(Boolean).join(',') : '(无Cookie头)';
            notify('京东签到未抓到登录状态', '脚本已触发，但请求里没有 pt_key。Cookie字段：' + keys.slice(0, 180));
          }
        } catch (e) {}
      }
      if (keyMatch && pinMatch) {
        var prev = null;
        try { prev = JSON.parse($persistentStore.read(STORE_KEY) || 'null'); } catch (e) {}
        var isNew = !prev || prev.pt_pin !== pinMatch[1];
        $persistentStore.write(JSON.stringify({
          pt_key: keyMatch[1],
          pt_pin: pinMatch[1],
          updatedAt: Date.now()
        }), STORE_KEY);
        if (isNew) notify('京东签到', '已获取京东登录状态，每天 8:05 自动签到领京豆。');
      }
    } catch (e) {
      // 抓取失败不影响请求本身
    }
    $done({});
    return;
  }

  // ---------- cron 签到模式 ----------
  var saved = null;
  try { saved = JSON.parse($persistentStore.read(STORE_KEY) || 'null'); } catch (e) {}
  if (!saved || !saved.pt_key || !saved.pt_pin) {
    report('cookie', '还没有登录状态，打开京东 App 重抓');
    if (!mergeNotify) notify('京东签到', '还没有京东登录状态，请打开一次京东 App，脚本会自动抓取，之后每天 8:05 签到。');
    $done();
    return;
  }

  var url = 'https://api.m.jd.com/client.action?functionId=signBeanAct' +
    '&body=%7B%7D&appid=ld&client=apple&clientVersion=13.0.0&networkType=wifi&osVersion=17.0';
  var options = {
    url: url,
    headers: {
      'Cookie': 'pt_key=' + saved.pt_key + ';pt_pin=' + saved.pt_pin + ';',
      'User-Agent': 'jdapp;iPhone;13.0.0;17.0;network/wifi;Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148',
      'Referer': 'https://api.m.jd.com/',
      'Accept': 'application/json'
    }
  };

  $httpClient.get(options, function (error, response, body) {
    try {
      if (error) {
        report('fail', '网络请求失败');
        if (!mergeNotify) notify('京东签到失败', '网络请求失败，请检查网络后手动打开京东签到。');
        return $done();
      }
      var data = null;
      try { data = JSON.parse(body); } catch (e) {}
      if (!data) {
        report('fail', '接口返回异常');
        if (!mergeNotify) notify('京东签到失败', '接口返回异常（可能接口已变化），请手动打开京东签到。');
        return $done();
      }
      var code = data.code;
      var d = data.data || {};
      var msg = String(data.message || data.msg || d.message || '');

      // 登录失效
      if (code === '3' || code === 3 || /登录|未登录|失效|过期/.test(msg)) {
        report('cookie', '登录状态已失效，打开京东 App 重抓');
        if (!mergeNotify) notify('京东签到失败', '京东登录状态已失效，请打开一次京东 App 重新抓取。');
        return $done();
      }
      // 已签到
      if (d.status === '2' || d.status === 2 || /已签到|已经签到|重复签到/.test(msg)) {
        report('ok', '今日已签');
        if (notifySuccess && !mergeNotify) notify('京东签到', '今天已经签到过了。');
        return $done();
      }
      // 签到成功，尝试取京豆数（容错多种结构）
      if (code === '0' || code === 0 || d.status === '1' || d.status === 1) {
        var beans = null;
        try {
          var award = d.dailyAward || d.award || {};
          var beanAward = award.beanAward || award;
          beans = beanAward.beanCount != null ? beanAward.beanCount :
                  (d.beanCount != null ? d.beanCount : null);
        } catch (e) {}
        report('ok', beans != null ? ('+' + beans + ' 京豆') : '签到成功');
        if (notifySuccess && !mergeNotify) {
          notify('京东签到成功', beans != null ? ('获得 ' + beans + ' 京豆。') : '签到完成，京豆已到账。');
        }
        return $done();
      }
      report('fail', '结果不明确' + (msg ? ('：' + msg) : ''));
      if (!mergeNotify) notify('京东签到', '签到结果不明确' + (msg ? ('：' + msg) : '') + '，建议打开京东确认。');
      $done();
    } catch (e) {
      report('fail', '脚本处理异常');
      if (!mergeNotify) notify('京东签到失败', '脚本处理异常，请手动打开京东签到。');
      $done();
    }
  });
})();
