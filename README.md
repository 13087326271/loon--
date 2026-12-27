# Loon 插件

个人自用的 Loon 精简去广告插件，远程托管，Loon 里点更新即可。

## 插件

- `plugins/京东精简去广告.plugin` — 京东去广告 + 每天 08:05 自动签到（脚本 `scripts/jd-clean.js`、`scripts/jd-sign.js`，登录状态仅存手机本地）
- `plugins/富途牛牛精简去广告.plugin` — 富途牛牛拦截统计上报、图片静态资源直连
- `plugins/云闪付精简去广告.plugin` — 云闪付拦截统计上报，支付核心域名不碰

## 安装

Loon → 插件 → 添加插件 → 粘贴对应 .plugin 的 raw 链接。装好远程版后可删掉本地版，避免重复规则。
