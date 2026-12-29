/**
 * Sub-Store 地区内延迟排序脚本 v1.0.0 (2026-12-29)
 * 用途: 先按地区分组排序, 同地区内按延迟从低到高; 无延迟数据时按名称排
 * 用法: Sub-Store 组合订阅 -> 操作 -> 脚本操作 -> 远程链接
 * 链接: https://raw.githubusercontent.com/13087326271/loon--/main/scripts/substore-region-latency-sort.js
 * 参数(可选, 以 # 开头):
 *   #limit=8   每地区只保留前 N 个 (默认不限制; 配合测活时保留最快的 N 个)
 * 顺序: 放在 availability 测活脚本之后 (测活写入 _latency 且自动隐藏超时节点),
 *       本脚本只排序不测速, 本身几乎不耗时, 不会拖慢 Loon 拉取。
 * 注意: availability 不要开 show_latency, 否则节点名每次刷新都变。
 */
function operator(proxies) {
  var args = (typeof $arguments !== 'undefined' && $arguments) || {};
  var limit = parseInt(args.limit, 10) || 0;
  var regions = ['香港', '台湾', '日本', '韩国', '新加坡', '马来西亚', '泰国', '越南', '菲律宾', '印度', '美国', '加拿大', '英国', '德国', '法国', '荷兰', '瑞士', '澳大利亚', '新西兰', '俄罗斯', '土耳其', '阿联酋', '巴西', '阿根廷', '南非', '澳门'];
  function rank(p) {
    for (var i = 0; i < regions.length; i++) {
      if (p.name.indexOf(regions[i]) !== -1) return i;
    }
    return 999;
  }
  function latency(p) {
    var v = p._latency != null ? p._latency : p.latency;
    v = Number(v);
    return isFinite(v) && v > 0 ? v : 999999;
  }
  var sorted = proxies.slice().sort(function (a, b) {
    return rank(a) - rank(b) ||
      latency(a) - latency(b) ||
      a.name.localeCompare(b.name, 'zh-Hans-CN', { numeric: true });
  });
  if (!limit) return sorted;
  var counts = {};
  return sorted.filter(function (p) {
    var r = rank(p);
    counts[r] = (counts[r] || 0) + 1;
    return counts[r] <= limit;
  });
}
