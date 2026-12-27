# Loon 配置备份

- 备份日期：2026-12-27
- 原始配置：`Loon_optimized_plugins_sorted.conf`（当前启用配置）
- 文件：`Loon_optimized_plugins_sorted-2026-12-27.conf`

## 脱敏说明（本仓库为公开仓库）

以下内容已打码为 `<REDACTED>`，推送前已全文件扫描密钥模式确认无残留：

- 节点订阅链接的查询参数（token 等）
- Tailscale 节点主机名
- MITM 证书字段（ca-p12 / ca-passphrase）
- 所有 URL 查询参数值
- 配置中本就不存在的：节点密码/UUID/PSK（节点全部来自订阅）、授权 Key

## 恢复注意事项

1. 导入配置后，需自行补回三条节点订阅的真实链接（本地白嫖 / sub / Kitty Network，链接参数已脱敏）。
2. MITM 证书需在 Loon 里重新生成并安装信任。
3. Tailscale 节点需按自己的 tailnet 重新设置主机名。
4. 本地插件（瓜子精简去广告等）不在本仓库内，需另行保存 iCloud 文件；远程插件会按链接自动拉取。

## 订阅清单快照

- 节点订阅: 本地白嫖
- 节点订阅: sub
- 节点订阅: Kitty Network
- rejectAd
- UnionPay.list
- AppleMusic
- WeChat
- Bilibili
- Spotify
- Apple
- AI
- TikTok
- Telegram
- GitHub
- Google
- Microsoft
- Instagram
- X
- YouTube
- Global
- ChinaMax
- LAN
- CN REGION

## 插件清单快照（58 个，54 启用）

| 插件 | 来源 | 状态 |
|---|---|---|
| 云闪付精简去广告.plugin | 远程 | 启用 |
| 富途牛牛精简去广告.plugin | 远程 | 启用 |
| 京东精简去广告.plugin | 远程 | 启用 |
| smzdm-fixed.lpx | 本地 | 启用 |
| WeiboEnhanced.sgmodule | 远程 | 启用 |
| ScriptHub.Loon.plugin | 远程 | 启用 |
| paperclip-cookie.lpx | 远程 | 禁用 |
| Block_HTTPDNS.lpx | 远程 | 启用 |
| BlockAdvertisers.lpx | 远程 | 启用 |
| Remove_ads_by_keli.lpx | 远程 | 启用 |
| gh429.plugin | 远程 | 启用 |
| Prevent_DNS_Leaks.lpx | 远程 | 启用 |
| loon-panel.lpx | 远程 | 启用 |
| Loon.plugin | 远程 | 启用 |
| script-hub.beta.loon.plugin | 远程 | 启用 |
| boxjs.rewrite.loon.plugin | 远程 | 启用 |
| paperclip-checkin.lpx | 远程 | 启用 |
| iRingo.TVKit.plugin | 远程 | 启用 |
| iRingo.WeatherKit 2.lpx | 本地 | 启用 |
| iRingo.MapKit.plugin | 远程 | 启用 |
| YouTube_remove_ads.lpx | 远程 | 启用 |
| Spotify_lyrics_translation.lpx | 远程 | 启用 |
| SpotifyPremium.plugin | 远程 | 启用 |
| QQMusic_remove_ads.lpx | 远程 | 启用 |
| NetEaseGodlike_remove_ads.lpx | 远程 | 启用 |
| Douyu_remove_ads.lpx | 远程 | 启用 |
| Ad(loon).plugin | 远程 | 启用 |
| VVebo_repair.lpx | 远程 | 启用 |
| TelegramRedirect.lpx | 远程 | 启用 |
| BiliBili.Redirect.plugin | 远程 | 启用 |
| Biliverse.Enhanced.plugin | 远程 | 启用 |
| BiliBili.ADBlock.plugin | 远程 | 启用 |
| weibo.lpx | 远程 | 启用 |
| Zhihu.plugin | 远程 | 启用 |
| Weixin_Official_Accounts_remove_ads.lpx | 远程 | 启用 |
| Weixin_external_links_unlock.lpx | 远程 | 启用 |
| WexinMiniPrograms_Remove_ads.lpx | 远程 | 启用 |
| RedPaper_remove_ads.lpx | 远程 | 启用 |
| XiaoHeiHe_remove_ads.lpx | 远程 | 启用 |
| WPForum_remove_ads.lpx | 远程 | 启用 |
| huangdou.lpx | 远程 | 启用 |
| nga-fix.lpx | 本地 | 启用 |
| 瓜子精简去广告.plugin | 本地 | 启用 |
| 云闪付精简去广告.plugin | 本地 | 禁用 |
| 富途牛牛精简去广告.plugin | 本地 | 禁用 |
| 京东精简去广告.plugin | 本地 | 禁用 |
| tuhu_splash_ad_block.plugin | 远程 | 启用 |
| CMCC-Ad-Clean-Legacy.lpx | 远程 | 启用 |
| MT.sgmodule | 远程 | 启用 |
| GoofishAds.sgmodule | 远程 | 启用 |
| PinDuoDuo_remove_ads.lpx | 远程 | 启用 |
| CoolApk_remove_ads.lpx | 远程 | 启用 |
| HUPU_remove_ads.lpx | 远程 | 启用 |
| Amap_remove_ads.lpx | 远程 | 启用 |
| 12306_remove_ads.lpx | 远程 | 启用 |
| AutoHome_remove_ads.lpx | 远程 | 启用 |
| ZhuanZhuan_remove_ads.lpx | 远程 | 启用 |
| xiaoxiongyouhao-adblock.lpx | 本地 | 启用 |
