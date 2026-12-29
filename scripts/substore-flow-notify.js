// Muse: Loon wrapper for Sub-Store flow-info (Surge panel -> Loon notification)
const __arg = (typeof $argument !== 'undefined' && $argument) ? $argument : 'sub=2,3,Kitty%20Network';
const __origLog = console.log;
console.log = function () {}; // flow-info logs subscription URLs; keep them out of Loon logs
function __finish(title, content) {
  console.log = __origLog;
  $notification.post(title || '订阅流量', '', content || '无数据');
  $done();
}
$httpClient.get('https://raw.githubusercontent.com/13087326271/loon--/main/scripts/flow-info.min.js', function (err, resp, data) {
  if (err || !data) { __finish('订阅流量', '脚本下载失败'); return; }
  try {
    const $argument = __arg;
    const $done = function (panel) {
      panel = panel || {};
      __finish(panel.title, panel.content);
    };
    eval(data);
  } catch (e) {
    __finish('订阅流量', '运行出错：' + e.message);
  }
});
