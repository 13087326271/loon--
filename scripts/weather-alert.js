// 东莞天气预警 + 晨间简报（含台风）+ 突变提醒 v1.2 [v2026.12.30]
// 数据源：晴川观象 Playground 免登录接口（meteo.weishenai.cn）；台风：浙江省水利厅 typhoon.slt.zj.gov.cn（源自 QxScript XiaoMao 台风监测，Muse 修复版逻辑）
// 合并说明：原独立「台风监测」每天9点推送已并入07:00晨间简报同一条通知，不再单独推送。
// 触发：每30分钟查预警；每天07:00简报；每小时突变检查。
// 手动测试：$argument 传 "alert"/"briefing"/"change" 强制对应模式。
// 状态只存手机本地 $persistentStore，无 cookie、无 key、无 MITM。
(function () {
  var STORE_KEY = 'weather_alert_state_v1';
  var BRIEF_KEY = 'weather_briefing_day_v1';
  var CHANGE_KEY = 'weather_change_state_v1';
  var args = {}, forceMode = '';
  try {
    if (typeof $argument === 'object' && $argument) args = $argument;
    else if (typeof $argument === 'string' && $argument) {
      var s = $argument.trim();
      if (s === 'alert' || s === 'briefing' || s === 'change') forceMode = s;
      else { try { args = JSON.parse(s) || {}; } catch (e) {} }
    }
  } catch (e) {}
  if (args.mode) forceMode = args.mode;
  var city = (typeof args.city === 'string' && args.city.trim()) ? args.city.trim() : '东莞';
  function sw(v) { return v !== false && v !== 'false'; }
  var alertNotify = sw(args.alertNotify), briefingNotify = sw(args.briefingNotify), changeNotify = sw(args.changeNotify), typhoonNotify = sw(args.typhoonNotify);
  var now = new Date();
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  var todayStr = now.getFullYear() + '-' + pad(now.getMonth() + 1) + '-' + pad(now.getDate());
  var mode = forceMode;
  if (!mode) {
    if (briefingNotify && now.getHours() === 7 && now.getMinutes() < 30 && $persistentStore.read(BRIEF_KEY) !== todayStr) mode = 'briefing';
    else if (now.getMinutes() >= 3 && now.getMinutes() <= 10) mode = 'change';
    else mode = 'alert';
  }
  function notify(t, sub, body) { try { $notification.post(t, sub || '', body || ''); } catch (e) {} }
  function log(m) { try { console.log('[天气] ' + m); } catch (e) {} }
  function getJSON(url, cb) {
    $httpClient.get({ url: url, headers: { 'User-Agent': 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15' } },
      function (error, response, body) {
        if (error) return cb(error);
        try { cb(null, JSON.parse(body)); } catch (e) { cb(new Error('JSON解析失败')); }
      });
  }
  var encCity = encodeURIComponent(city);
  var warningsUrl = 'https://meteo.weishenai.cn/api/open-api/playground/warnings?city=' + encCity;
  var weatherUrl = 'https://meteo.weishenai.cn/api/open-api/playground/weather?city=' + encCity + '&days=7&hours=24';
  function fmtTemp(v) { return (v == null) ? '--' : (Math.round(v * 10) / 10) + '°C'; }

  function checkWarnings(warnings, silent) {
    var prev = {};
    try { prev = JSON.parse($persistentStore.read(STORE_KEY) || '{}') || {}; } catch (e) {}
    var next = {}, msgs = [];
    (warnings || []).forEach(function (w) {
      var key = (w.adcode || city) + '|' + (w.type || w.title || '');
      var sev = typeof w.severity === 'number' ? w.severity : 0;
      next[key] = { id: w.id || '', level: w.level || '', severity: sev, title: w.title || '', type: w.type || '' };
      var old = prev[key];
      if (!old) msgs.push({ title: '⚠️ ' + city + (w.type || '') + (w.level || '') + '预警', body: w.description || w.title || '' });
      else if (sev > (old.severity || 0)) msgs.push({ title: '⚠️ ' + city + (w.type || '') + '预警升级为' + (w.level || ''), body: w.description || w.title || '' });
    });
    Object.keys(prev).forEach(function (key) {
      if (!next[key]) msgs.push({ title: '✅ ' + city + (prev[key].type || '') + '预警已解除', body: '此前发布的' + (prev[key].type || '') + (prev[key].level || '') + '预警信号已解除。' });
    });
    $persistentStore.write(JSON.stringify(next), STORE_KEY);
    if (!silent) msgs.forEach(function (m) { notify(m.title, '', m.body); });
    return msgs.length;
  }

  function sendBriefing(data, typhoonLines) {
    var n = data.now || {}, daily = data.daily || [], today = null;
    for (var i = 0; i < daily.length; i++) if (daily[i].date === todayStr) { today = daily[i]; break; }
    if (!today) today = daily[0] || {};
    var lines = [];
    lines.push('现在 ' + fmtTemp(n.temp) + '（体感 ' + fmtTemp(n.feels_like) + '）' + (n.text || '') +
      (n.wind_dir ? '，' + n.wind_dir + (n.wind_scale || '') : '') +
      (n.humidity != null ? '，湿度 ' + Math.round(n.humidity) + '%' : ''));
    lines.push('今日 ' + (today.text || '') + ' ' + fmtTemp(today.temp_min) + ' ~ ' + fmtTemp(today.temp_max) +
      (today.wind_dir ? '，' + today.wind_dir + (today.wind_scale || '') : '') +
      (today.precipitation > 0 ? '，降水约 ' + today.precipitation + 'mm' : '，基本无降水') +
      (today.sunrise ? '，日出 ' + today.sunrise + ' 日落 ' + today.sunset : ''));
    var keyHours = [8, 12, 18, 21], parts = [];
    (data.hourly || []).forEach(function (h) {
      var m = /T(\d{2}):/.exec(h.time || '');
      if (m && h.time.indexOf(todayStr) === 0 && keyHours.indexOf(parseInt(m[1], 10)) >= 0)
        parts.push(m[1] + '时 ' + fmtTemp(h.temp) + (h.text || '') + (h.precipitation > 0 ? ' 降水' + h.precipitation + 'mm' : ''));
    });
    if (parts.length) lines.push('逐时：' + parts.join('；'));
    var warnings = data.warnings || [];
    if (warnings.length) warnings.forEach(function (w) { lines.push('⚠️ ' + (w.type || '') + (w.level || '') + '预警：' + (w.description || w.title || '')); });
    else lines.push('当前无生效预警。');
    var idx = {};
    (data.indices || []).forEach(function (x) { idx[x.id] = x; });
    if (idx.dressing) lines.push('👕 穿衣「' + idx.dressing.level + '」' + (idx.dressing.advice || ''));
    if (idx.umbrella) lines.push('☂️ 带伞「' + idx.umbrella.level + '」' + (idx.umbrella.advice || ''));
    if (idx.uv) lines.push('🧴 防晒「' + idx.uv.level + '」' + (idx.uv.advice || ''));
    (typhoonLines || []).forEach(function (l) { lines.push(l); });
    notify('🌤️ ' + city + '晨间天气简报', todayStr, lines.join('\n'));
    $persistentStore.write(todayStr, BRIEF_KEY);
    log('简报已发送');
  }


  function fetchTyphoon(cb) {
    if (!typhoonNotify) return cb([]);
    getJSON('https://typhoon.slt.zj.gov.cn/Api/TyhoonActivity', function (err, list) {
      if (err || !Array.isArray(list)) { log('台风数据获取失败，简报略过台风段'); return cb([]); }
      if (!list.length) return cb(['🌀 台风：当前无活跃台风。']);
      var lines = ['🌀 台风：监测到 ' + list.length + ' 条活跃台风数据'];
      list.forEach(function (el) {
        var no = String(el.tfid || '');
        lines.push('· ' + (no.substring(0, 4) ? no.substring(0, 4) + '年第' + no.substring(4, 6) + '号' : '') +
          (el.strong || '') + (el.name || '') + (el.enname ? '(' + el.enname + ')' : '') +
          '，中心风力 ' + (el.power || '--') + '级，风速 ' + (el.speed || '--') + '米/秒' +
          '，移速移向 ' + (el.movespeed || '--') + '公里/小时 ' + (el.movedirection || '') +
          '，中心东经' + (el.lng || '--') + '° 北纬' + (el.lat || '--') + '°，气压 ' + (el.pressure || '--') + '百帕');
      });
      cb(lines);
    });
  }

  function checkChange(data) {
    var n = data.now || {}, hourly = data.hourly || [];
    var state = {};
    try { state = JSON.parse($persistentStore.read(CHANGE_KEY) || '{}') || {}; } catch (e) {}
    var cutoff = Date.now() - 48 * 3600 * 1000;
    Object.keys(state).forEach(function (k) { if (state[k] < cutoff) delete state[k]; });
    var msgs = [];
    function once(key, title, body) { if (!state[key]) { state[key] = Date.now(); msgs.push({ title: title, body: body }); } }
    var next3 = hourly.slice(1, 4), next6 = hourly.slice(1, 7);
    // 未来3小时开始下雨
    if (!(n.precipitation > 0)) {
      for (var i = 0; i < next3.length; i++) {
        var h = next3[i];
        if (h.precipitation >= 0.1 || h.weather_code >= 51) {
          once('rain|' + h.time, '🌧️ ' + city + '未来3小时有雨', h.time.slice(11, 16) + ' 起' + (h.text || '降雨') + '，降水约 ' + (h.precipitation || 0) + 'mm，出门记得带伞。');
          break;
        }
      }
    }
    // 气温骤降≥5度（未来6小时最低 vs 现在）
    if (n.temp != null && next6.length) {
      var minH = next6[0];
      next6.forEach(function (h) { if (h.temp < minH.temp) minH = h; });
      if (n.temp - minH.temp >= 5)
        once('cold|' + todayStr + '|' + minH.time, '🥶 ' + city + '气温骤降', '现在 ' + fmtTemp(n.temp) + '，' + minH.time.slice(11, 16) + ' 降至 ' + fmtTemp(minH.temp) + '，降幅约 ' + Math.round((n.temp - minH.temp) * 10) / 10 + '°C，注意添衣。');
    }
    // 风力增强（未来3小时达6级，或比现在升≥3级且达5级）
    if (next3.length) {
      var maxW = next3[0];
      next3.forEach(function (h) { if ((h.wind_scale_num || 0) > (maxW.wind_scale_num || 0)) maxW = h; });
      var cur = n.wind_scale_num || 0, mx = maxW.wind_scale_num || 0;
      if (mx >= 6 || (mx >= 5 && mx - cur >= 3))
        once('wind|' + maxW.time, '💨 ' + city + '风力增强', maxW.time.slice(11, 16) + ' ' + (maxW.wind_dir || '') + (maxW.wind_scale || '') + '，注意防风。');
    }
    $persistentStore.write(JSON.stringify(state), CHANGE_KEY);
    if (changeNotify || forceMode === 'change') msgs.forEach(function (m) { notify(m.title, '', m.body); });
    log('突变检查完成，本次通知 ' + msgs.length + ' 条');
    return msgs.length;
  }

  if (mode === 'briefing') {
    getJSON(weatherUrl, function (err, data) {
      if (err || !data || !data.now) {
        log('简报获取失败');
        if (forceMode === 'briefing') notify('🌤️ ' + city + '晨间天气简报', '', '获取天气失败，请稍后重试。');
        return $done();
      }
      checkWarnings(data.warnings || [], true);
      fetchTyphoon(function (typhoonLines) {
        sendBriefing(data, typhoonLines);
        $done();
      });
    });
  } else if (mode === 'change') {
    getJSON(weatherUrl, function (err, data) {
      if (err || !data || !data.now) { log('突变检查获取失败'); return $done(); }
      checkWarnings(data.warnings || [], !alertNotify);
      checkChange(data);
      $done();
    });
  } else {
    getJSON(warningsUrl, function (err, data) {
      if (err || !data || !Array.isArray(data.warnings)) { log('预警检查失败'); return $done(); }
      var count = checkWarnings(data.warnings, !alertNotify && forceMode !== 'alert');
      log('预警检查完成：生效 ' + data.warnings.length + ' 条，通知 ' + count + ' 条');
      $done();
    });
  }
})();
