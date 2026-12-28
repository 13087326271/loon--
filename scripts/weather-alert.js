// 东莞天气预警 + 晨间简报 v1.0
// 数据源：晴川观象 Playground 免登录接口（meteo.weishenai.cn）
//   预警：GET /api/open-api/playground/warnings?city=东莞
//   天气：GET /api/open-api/playground/weather?city=东莞&days=7&hours=24
// 触发：cron 每 30 分钟查预警；每天 07:00 晨间简报（同一脚本，按时间+日期去重区分）。
// 手动测试：$argument 传 "alert" 强制查预警，传 "briefing" 强制发简报。
// 去重状态只存手机本地 $persistentStore，无 cookie、无 key、无 MITM。
(function () {
  var STORE_KEY = 'weather_alert_state_v1';
  var BRIEF_KEY = 'weather_briefing_day_v1';

  // ---- 参数解析：插件传对象，手动运行可传字符串/JSON ----
  var args = {};
  var forceMode = '';
  try {
    if (typeof $argument === 'object' && $argument) args = $argument;
    else if (typeof $argument === 'string' && $argument) {
      var s = $argument.trim();
      if (s === 'alert' || s === 'briefing') forceMode = s;
      else { try { args = JSON.parse(s) || {}; } catch (e) {} }
    }
  } catch (e) {}
  if (args.mode === 'alert' || args.mode === 'briefing') forceMode = args.mode;

  var city = (typeof args.city === 'string' && args.city.trim()) ? args.city.trim() : '东莞';
  var alertNotify = args.alertNotify !== false && args.alertNotify !== 'false';
  var briefingNotify = args.briefingNotify !== false && args.briefingNotify !== 'false';

  var now = new Date();
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  var todayStr = now.getFullYear() + '-' + pad(now.getMonth() + 1) + '-' + pad(now.getDate());
  var isBriefingTime = now.getHours() === 7 && now.getMinutes() < 30;
  var wantBriefing = forceMode === 'briefing' ||
    (forceMode !== 'alert' && briefingNotify && isBriefingTime &&
      $persistentStore.read(BRIEF_KEY) !== todayStr);

  function notify(title, subtitle, body) {
    try { $notification.post(title, subtitle || '', body || ''); } catch (e) {}
  }
  function log(msg) { try { console.log('[天气预警] ' + msg); } catch (e) {} }

  function getJSON(url, cb) {
    $httpClient.get({ url: url, headers: { 'User-Agent': 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15' }, timeout: 15 },
      function (error, response, body) {
        if (error) return cb(error);
        try { cb(null, JSON.parse(body)); }
        catch (e) { cb(new Error('JSON 解析失败')); }
      });
  }

  var encCity = encodeURIComponent(city);
  var warningsUrl = 'https://meteo.weishenai.cn/api/open-api/playground/warnings?city=' + encCity;
  var weatherUrl = 'https://meteo.weishenai.cn/api/open-api/playground/weather?city=' + encCity + '&days=7&hours=24';

  // ---- 预警去重：key = adcode + type；新预警/等级升级才通知，解除通知一次 ----
  function checkWarnings(warnings, silent) {
    var prev = {};
    try { prev = JSON.parse($persistentStore.read(STORE_KEY) || '{}') || {}; } catch (e) {}
    var next = {};
    var msgs = [];
    (warnings || []).forEach(function (w) {
      var key = (w.adcode || city) + '|' + (w.type || w.title || '');
      var sev = typeof w.severity === 'number' ? w.severity : 0;
      next[key] = { id: w.id || '', level: w.level || '', severity: sev, title: w.title || '', type: w.type || '' };
      var old = prev[key];
      if (!old) {
        msgs.push({ title: '⚠️ ' + city + (w.type || '') + (w.level || '') + '预警', body: (w.description || w.title || '') });
      } else if (sev > (old.severity || 0)) {
        msgs.push({ title: '⚠️ ' + city + (w.type || '') + '预警升级为' + (w.level || ''), body: (w.description || w.title || '') });
      }
    });
    Object.keys(prev).forEach(function (key) {
      if (!next[key]) {
        msgs.push({ title: '✅ ' + city + (prev[key].type || '') + '预警已解除', body: '此前发布的' + (prev[key].type || '') + (prev[key].level || '') + '预警信号已解除。' });
      }
    });
    $persistentStore.write(JSON.stringify(next), STORE_KEY);
    if (!silent) msgs.forEach(function (m) { notify(m.title, '', m.body); });
    return msgs.length;
  }

  function fmtTemp(v) { return (v === undefined || v === null) ? '--' : (Math.round(v * 10) / 10) + '°C'; }

  function sendBriefing(data) {
    var n = data.now || {};
    var daily = data.daily || [];
    var today = null;
    for (var i = 0; i < daily.length; i++) if (daily[i].date === todayStr) { today = daily[i]; break; }
    if (!today) today = daily[0] || {};
    var lines = [];
    lines.push('现在 ' + fmtTemp(n.temp) + '（体感 ' + fmtTemp(n.feels_like) + '）' + (n.text || '') +
      (n.wind_dir ? '，' + n.wind_dir + (n.wind_scale || '') : '') +
      (n.humidity != null ? '，湿度 ' + Math.round(n.humidity) + '%' : ''));
    lines.push('今日 ' + (today.text || '') + ' ' + fmtTemp(today.temp_min) + ' ~ ' + fmtTemp(today.temp_max) +
      (today.wind_dir ? '，' + today.wind_dir + (today.wind_scale || '') : '') +
      (today.precipitation > 0 ? '，降水约 ' + today.precipitation + 'mm' : ''));
    var warnings = data.warnings || [];
    if (warnings.length) {
      warnings.forEach(function (w) {
        lines.push('⚠️ ' + (w.type || '') + (w.level || '') + '预警：' + (w.description || w.title || ''));
      });
    } else lines.push('当前无生效预警。');
    var idx = {};
    (data.indices || []).forEach(function (x) { idx[x.id] = x; });
    if (idx.dressing) lines.push('👕 穿衣「' + idx.dressing.level + '」' + (idx.dressing.advice || ''));
    if (idx.umbrella) lines.push('☂️ 带伞「' + idx.umbrella.level + '」' + (idx.umbrella.advice || ''));
    notify('🌤️ ' + city + '晨间天气简报', todayStr, lines.join('\n'));
    $persistentStore.write(todayStr, BRIEF_KEY);
    log('简报已发送：' + lines.join(' | '));
  }

  // ---- 主流程 ----
  if (wantBriefing) {
    getJSON(weatherUrl, function (err, data) {
      if (err || !data || !data.now) {
        log('简报获取失败：' + (err && err.message || err || '无数据'));
        if (forceMode === 'briefing') notify('🌤️ ' + city + '晨间天气简报', '', '获取天气失败，请稍后重试。');
        return $done();
      }
      // 简报里已包含预警，同时同步去重状态，避免 7 点重复弹预警通知
      checkWarnings(data.warnings || [], true);
      sendBriefing(data);
      $done();
    });
  } else {
    getJSON(warningsUrl, function (err, data) {
      if (err || !data || !Array.isArray(data.warnings)) {
        log('预警检查失败：' + (err && err.message || err || '无数据'));
        return $done();
      }
      var count = checkWarnings(data.warnings, !alertNotify && forceMode !== 'alert');
      log('预警检查完成：当前生效 ' + data.warnings.length + ' 条，本次通知 ' +
        ((alertNotify || forceMode === 'alert') ? count : 0) + ' 条');
      $done();
    });
  }
})();
