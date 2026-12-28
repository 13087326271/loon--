// HiFiTi 签到 - 双模式脚本
// 1) http-request：从 hifiti.com 请求头提取 bbs_token/bbs_sid，
//    只存手机本地 $persistentStore，绝不外发、绝不打印 cookie 值。
// 2) cron（每天 8:10）：POST https://www.hifiti.com/sg_sign.htm 签到并通知。
// 接口事实参考开源项目 ewigl/hifini-auto-checkin：POST 表单、
// X-Requested-With 头，响应 JSON code==="0" 为成功，
// message==="今天已经签过啦！" 为已签到。
(function () {
  var STORE_KEY = 'hifiti_cookie_v1';
  var args = (typeof $argument === 'object' && $argument) ? $argument : {};
  var notifySuccess = args.signNotify !== false;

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
    notify('HiFiTi 签到', '还没有 HiFiTi 登录状态，请保持 Loon 开启，用 Safari 打开 hifiti.com 登录一次，脚本会自动抓取，之后每天 8:10 签到。');
    $done();
    return;
  }

  var options = {
    url: 'https://www.hifiti.com/sg_sign.htm',
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8',
      'X-Requested-With': 'XMLHttpRequest',
      'User-Agent': 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1',
      'Referer': 'https://www.hifiti.com/',
      'Cookie': 'bbs_token=' + saved.bbs_token + '; bbs_sid=' + saved.bbs_sid
    },
    body: ''
  };

  $httpClient.post(options, function (error, response, body) {
    try {
      if (error) {
        notify('HiFiTi 签到失败', '网络请求失败，请检查网络后手动打开 hifiti.com 签到。');
        return $done();
      }
      var data = null;
      try { data = JSON.parse(body); } catch (e) {}
      if (!data) {
        notify('HiFiTi 签到失败', '接口返回异常（登录状态可能已失效），请打开 hifiti.com 重新登录一次。');
        return $done();
      }
      var msg = String(data.message || '');
      if (String(data.code) === '0') {
        if (notifySuccess) notify('HiFiTi 签到成功', msg || '签到完成，金币已到账。');
        return $done();
      }
      if (/已经签过|已签到|重复签到/.test(msg)) {
        if (notifySuccess) notify('HiFiTi 签到', '今天已经签过啦。');
        return $done();
      }
      if (/登录|未登录|失效|过期/.test(msg)) {
        notify('HiFiTi 签到失败', 'HiFiTi 登录状态已失效，请打开 hifiti.com 重新登录一次（不要点退出登录）。');
        return $done();
      }
      notify('HiFiTi 签到', '签到结果不明确' + (msg ? ('：' + msg) : '') + '，建议打开 hifiti.com 确认。');
      $done();
    } catch (e) {
      notify('HiFiTi 签到失败', '脚本处理异常，请手动打开 hifiti.com 签到。');
      $done();
    }
  });
})();
