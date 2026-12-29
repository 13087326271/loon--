// 京东精简去广告 - http-response 脚本
// 保守清理 api.m.jd.com JSON 响应中的广告/推广/弹窗字段。
// 规律（2026-12-29 学）：保留成功信封、只清空广告列表；删字段/返回 {} 会被 App 判接口异常并回退缓存开屏。
// 解析失败或结构异常时原样放行，绝不影响正常功能。
(function () {
  var args = (typeof $argument === 'object' && $argument) ? $argument : {};
  var cleanAds = args.cleanAds !== false;
  var cleanFloors = args.cleanFloors !== false;

  function done(body) {
    if (typeof body === 'string') $done({ body: body });
    else $done({});
  }

  try {
    if (!cleanAds && !cleanFloors) return done();
    var raw = $response && $response.body;
    if (!raw || typeof raw !== 'string') return done();
    // 只处理看起来像 JSON 的响应
    var trimmed = raw.trim();
    if (trimmed[0] !== '{' && trimmed[0] !== '[') return done();

    var data = JSON.parse(raw);

    // 明确的广告字段名（小写比较）。注意不包含 address/adult 等正常字段。
    var AD_KEYS = {
      ad: 1, ads: 1, adinfo: 1, adlist: 1, addata: 1, aditems: 1,
      advert: 1, adverts: 1, advertisement: 1, advertisements: 1,
      advertinfo: 1, advertlist: 1, adfloor: 1, adfloors: 1,
      bannerad: 1, bannerads: 1, splashad: 1, splashads: 1,
      popupad: 1, popupads: 1, popad: 1, floatad: 1, floatingad: 1,
      promotionad: 1, promotionads: 1,
      jdads: 1, admaterial: 1, admaterials: 1, adcreative: 1
    };
    // 推广楼层/弹窗类字段（精简开关控制）
    var FLOOR_KEYS = {
      popup: 1, popups: 1, popupinfo: 1, popuplist: 1, popwindow: 1,
      splash: 1, splashinfo: 1, splashlist: 1, openad: 1, launchad: 1,
      promotion: 1, promotions: 1, promotioninfo: 1, promotionlist: 1,
      marketing: 1, marketinginfo: 1, floatwindow: 1, floatingwindow: 1,
      couponpopup: 1, redpacketpopup: 1, activitypopup: 1,
      recommendad: 1, feedad: 1, feedads: 1
    };

    function isAdItem(item) {
      if (!item || typeof item !== 'object' || Array.isArray(item)) return false;
      // 数组元素被明确标记为广告时才移除
      if (item.isAd === true || item.is_ad === true || item.adFlag === 1 || item.adFlag === '1') return true;
      var t = item.type || item.floorType || item.materialType || item.cardType;
      if (typeof t === 'string' && /^(ad|ads|advert|banner_ad|splash_ad|popup_ad)$/i.test(t)) return true;
      return false;
    }

    function walk(node, depth) {
      if (depth > 30 || node === null || typeof node !== 'object') return node;
      if (Array.isArray(node)) {
        var out = [];
        for (var i = 0; i < node.length; i++) {
          if (cleanAds && isAdItem(node[i])) continue;
          out.push(walk(node[i], depth + 1));
        }
        return out;
      }
      var result = {};
      for (var key in node) {
        if (!Object.prototype.hasOwnProperty.call(node, key)) continue;
        var lower = key.toLowerCase();
        if ((cleanAds && AD_KEYS[lower]) || (cleanFloors && FLOOR_KEYS[lower])) {
          // 保留键与类型，只清空内容：数组->[]，对象->{}(保留其信封键)，字符串->""，数字->0
          var v = node[key];
          if (Array.isArray(v)) result[key] = [];
          else if (v && typeof v === 'object') {
            var kept = {};
            for (var k2 in v) {
              if (/^(code|msg|message|status|success|resultcode|errcode|errorcode)$/i.test(k2)) kept[k2] = v[k2];
            }
            result[key] = kept;
          }
          else if (typeof v === 'string') result[key] = '';
          else if (typeof v === 'number') result[key] = 0;
          else result[key] = v;
          continue;
        }
        result[key] = walk(node[key], depth + 1);
      }
      return result;
    }

    var cleaned = walk(data, 0);
    done(JSON.stringify(cleaned));
  } catch (e) {
    // 任何异常都原样放行
    done();
  }
})();
