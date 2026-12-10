# 职业重启 · 行动包第一版

面向有行政、客服或运营相关经历、正在离职/空窗/转行的人。14 项现实条件梳理 → 候选方向比较 → 真实经历预览 → 按需购买 → 可编辑草稿、面试提纲与 7 天验证任务。静态站 + Vercel Serverless；经历仅在本机处理，不上传 AI。

## 当前范围

- 默认聚焦行政专员、人事专员、招聘助理、客服专员、售后专员、新媒体运营六个岗位，可主动扩大至原有 180 岗位。
- 新版移除人格情景题与性别收集；人格不参与岗位准入。旧报告和旧购买权益保留，新版重测前保存本机旧报告快照。
- 学历、已列证书和明确不可接受的条件先过滤，不凑足推荐；薪资为城市系数估算，需核实实际招聘。
- 经历草稿与预览使用同一份本机整理逻辑，不编造事实；用户能编辑、复制、下载文本、记录任务与自评反馈。
- 诊断 JSON 备份支持换浏览器导入；备份不含购买令牌，权益另凭订单号恢复。
- 当前支付沿用支付宝与服务端价格配置（默认 9.90）；没有上线价格实验。

## 主要文件

| 文件 | 职责 |
| --- | --- |
| `js/app.js` | 诊断、推荐、预览、支付、备份导入导出与事件 |
| `js/action-kit.js` | 预览、付费交付和文本导出共享的行动材料 |
| `js/data.js` | 14 项诊断以及旧人格数据兼容 |
| `js/jobs.js` / `js/cities.js` | 原岗位和城市参考库 |
| `js/report.js` | 原深度报告与长期参考附录 |
| `tests/action-flow.cjs` | 本地浏览器流程回归，支付为模拟接口 |
| `scripts/build-guide.mjs` | 233 个原有静态入口页生成器 |

产品范围、事件口径、运营指标和未执行事项见 [行动包产品与运营验证](docs/行动包产品与运营验证.md)。

## 验证

```powershell
npm run check
npm run test:data
# 使用已安装的 Playwright；需要系统 Chrome，无需下载浏览器
$env:PLAYWRIGHT_MODULE = '已有安装的绝对路径/playwright'
npm run test:flow
```

浏览器回归在 127.0.0.1 随机端口启动受限静态服务，模拟价格、下单与验单，不访问真实收银台。覆盖答题、约束、预览、编辑、任务、反馈、导出、跨浏览器导入、异常文件与旧权益。

## 本地预览

```bash
npx serve .          # 或 VS Code Live Server / python -m http.server
```

手机同局域网访问即可真机预览海报与分享流程。

## 部署到 Vercel

CLI：

```bash
npm i -g vercel
vercel            # 首次，自动关联账号
vercel --prod     # 上线 production
```

面板：vercel.com → Import `career-reboot` 目录 → Deploy。

- **缓存纪律**：改动 js/css 后，把 index.html 里全部 `?v=N` 参数 +1 再部署。
  Vercel/CDN 会缓存静态资源、浏览器也会吃旧文件——曾因用户测到修复前的
  旧版 data.js 白屏而返工，版本号是强制刷新的唯一手段。

**绑自有域名**：Deploy 页 Domain → Add → 输入你的域名 → 按提示把 DNS 的
`CNAME` 指向 `cname.vercel-dns.com`（根域用 A 记录指 `76.76.21.21`）。

## 静态图鉴（SEO / 低维护）

`npm run build:guide` 会从 `js/jobs.js`、`js/cities.js` 生成：

- `/guide/` 索引页
- `/guide/jobs/*.html`：180 个岗位页
- `/guide/cities/*.html`：40 个重点城市页
- `/guide/questions/*.html`：12 个转行问题页
- `sitemap.xml` / `robots.txt`

这些页面是纯静态 HTML，不依赖前端 JS；样式在 `css/guide.css`。数据更新后重跑一次即可，之后只需每月检查一次。`vercel.json` 已把 `/guide/` 排除在 SPA rewrite 之外，并给静态页设置 1 小时缓存。

## 微信里分享的三件事（上线前必做）

1. **og:image**：微信抓链接卡片需要一张常驻静态图。把海报样式导出成
   `og-card.png` 放到项目根目录（index.html 已引用 `/og-card.png`）。
   内容与各型无关，做一张通用版即可。
2. **二维码**：海报二维码走 `api.qrserver.com`（公网服务，已内置失败降级）。
   若要彻底离线，把 `poster.js` 的 `loadQR()` 换成本地 qrcode 库即可。
3. **中文域名/短链**：海外二维码服务对长链支持良好，无需短链；保持
   `location.href` 原样生成即可。

## 扩展题库的守则

- `QUESTIONS[].opts[]`：`add.dims` 的键必须命中 `AXES` 的 key（`analytic/maker/creative/social/leader/stable`），否则该维度永远为 0
- `ARCHETYPES[].combo` 同理；组合型写两个轴 key，别写错拼写（曾有 `analyst/analytic` 一字之差导致双高型全灭的事故，以此校验为准）
- `JOBS[]`：每条 L3 必须有 `tasks(≥5) / req / skills / arcs / tr / salRange / orgs / learn / week1`；同一个岗位允许 `arcs` 多原型归属
- 改完岗位或城市数据后跑自检：`npm run test:data`（校验 180 岗、8 大类分布、旧 16 型数据每型 ≥20 个候选、城市字段）
- 参与人数不再展示虚构数字；如需展示，必须接入真实埋点并标注口径

## 合规红线（已内置，勿删改）

- 新版说明职业建议需核实，不承诺就业；旧人格说明仅供趣味探索
- 不收集手机号、不要求登录、不做诱导分享；作答默认只存本机，旧报告的可选 AI 摘要经点击后发送匿名画像
- 职业薪资为公开报告量级参考，免责写在页面底部；健康题可跳过

## 当前商业化（最小方案）

| 收入点 | 位置 | 说明 |
|---|---|---|
| 职业重启行动包 | 真实经历预览后 | 默认 9.90，具体以服务端为准；支付宝 H5；原报告保留，凭订单号恢复 |
| 免费图鉴/SEO | `/guide/` | 180 岗位 + 40 城市 + 12 问题页，作为自然流量入口 |
| 广告 | 暂不接 | H5/微信场景下展示广告收益极低且合规成本高；如要做，优先联盟/CPS |