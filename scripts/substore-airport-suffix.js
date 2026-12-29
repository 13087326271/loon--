/**
 * Sub-Store 节点机场后缀脚本 v1.0.0 (2026-12-29)
 * 用途: 在组合订阅里给每个节点名末尾追加来源机场名和协议
 * 例: 🇭🇰 香港 01 IPLC · Kitty Network · VLESS
 * 用法: Sub-Store 组合订阅 -> 操作 -> 脚本操作 -> 远程链接
 * 链接: https://raw.githubusercontent.com/13087326271/loon--/main/scripts/substore-airport-suffix.js
 * 参数(可选, 以 # 开头, & 连接):
 *   #notype        不追加协议, 只加机场名
 *   #sep=|         自定义分隔符 (默认 " · ", URL 里需自行编码特殊字符)
 * 前置: 先把单条订阅的显示名称改成真实机场名 (别只叫 2、3),
 *       本脚本读 _subDisplayName / _subName 作为机场名。
 * 顺序: 放在改名脚本之后、测活/排序之前。机场名放末尾不影响地区筛选正则。
 */
function operator(proxies) {
  var args = (typeof $arguments !== 'undefined' && $arguments) || {};
  var sep = args.sep ? ' ' + args.sep + ' ' : ' · ';
  var withType = !args.notype;
  return proxies.map(function (p) {
    var airport = p._subDisplayName || p._subName || '';
    if (!airport) return p;
    var suffix = sep + airport;
    if (withType && p.type) suffix += sep + String(p.type).toUpperCase();
    if (p.name.indexOf(sep + airport) === -1) p.name = p.name + suffix;
    return p;
  });
}
