/*
 * 台风监测 v2026.12.30
 * 源自 QxScript XiaoMao 台风监测（rewrite/boxJS/XiaoMaoTyhoon.js），Muse 修复版：
 * - 修复详情接口解析条件写反（原版成功时不解析，风圈半径/参考位置/趋势永远缺失）
 * - 无活跃台风时静默（原版每天弹“获取失败或当前无台风”）
 * - 去掉错误通知里无关的图片链接
 * 数据源：浙江省水利厅台风接口 typhoon.slt.zj.gov.cn，无 MITM、无 cookie、无规则。
 */
const TITLE = "🌀 台风监测";
let finished = false;
function done() {
  if (finished) return;
  finished = true;
  $done({});
}
setTimeout(done, 25000);

function getJSON(url, cb) {
  $httpClient.get({ url: url, timeout: 15 }, (err, resp, body) => {
    if (err || !body) return cb(err || "empty response");
    try {
      cb(null, JSON.parse(body));
    } catch (e) {
      cb("JSON parse failed");
    }
  });
}

function radiusText(label, value) {
  if (!value) return "";
  const nums = String(value).split("|").map(Number).filter((n) => !isNaN(n) && n > 0);
  if (!nums.length) return "";
  const lo = Math.min.apply(null, nums);
  const hi = Math.max.apply(null, nums);
  return label + "：" + (lo === hi ? lo : lo + "~" + hi) + "公里\n";
}

function detailText(tfid, cb) {
  getJSON("https://typhoon.slt.zj.gov.cn/Api/TyphoonInfo/" + tfid, (err, obj) => {
    if (err || !obj || !obj.points || !obj.points.length) return cb("");
    const p = obj.points[obj.points.length - 1];
    let text = radiusText("七级风圈", p.radius7);
    text += radiusText("十级风圈", p.radius10);
    text += radiusText("十二级风圈", p.radius12);
    if (p.ckposition) text += "参考位置：" + String(p.ckposition).replace(/\s+/g, "") + "\n";
    if (p.jl) text += "未来趋势：" + String(p.jl).replace(/\s+/g, "") + "\n";
    cb(text);
  });
}

getJSON("https://typhoon.slt.zj.gov.cn/Api/TyhoonActivity", (err, list) => {
  if (err || !Array.isArray(list)) {
    $notification.post(TITLE, "", "台风数据获取失败，请稍后再试");
    return done();
  }
  if (!list.length) {
    console.log("台风监测：当前无活跃台风，静默");
    return done();
  }
  let pending = list.length;
  const parts = new Array(list.length).fill("");
  list.forEach((el, i) => {
    detailText(el.tfid, (detail) => {
      parts[i] =
        "[" + (el.timeformate || "") + "] " +
        String(el.tfid || "").substring(0, 4) + "年第" +
        String(el.tfid || "").substring(4, 6) + "号" +
        (el.strong || "") + (el.name || "") + "(" + (el.enname || "") + ")\n" +
        "当前风速：" + el.speed + "米/秒\n" +
        "移速移向：" + el.movespeed + "公里/小时、" + el.movedirection + "\n" +
        "中心位置：东经" + el.lng + "°、北纬" + el.lat + "°\n" +
        "中心气压：" + el.pressure + "百帕\n" +
        "中心风力：" + el.power + "级\n" +
        detail;
      if (--pending === 0) {
        $notification.post(TITLE, "监测到" + list.length + "条台风数据", parts.join("\n"));
        done();
      }
    });
  });
});
