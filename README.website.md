# NEW SPEED WORKSHOP Official Website

Website V1 是独立的 Node.js 服务器渲染网站。英文入口为 `/`，中文入口为 `/zh`，PDR 专页及案例库为 `/services/pdr#cases`。项目无需安装运行时依赖。启动需要 Node.js 22 或更高版本。

## 本地开发与后台

1. 复制 `.env.example` 为 `.env`。公开预览和远程部署使用 HTTPS。仅在本机回环地址通过 HTTP 测试登录时，设置 `INSECURE_LOCAL_COOKIES=true`。
2. 在本机生成并安全保存管理员密码与独立会话密钥。密码至少 14 字符，密钥至少 32 字符。将其写入 `.env` 或主机秘密配置。避免提交 `.env`。
3. 运行 `npm start`。本地访问 `http://localhost:3000`。使用 `/admin` 登录。变更环境变量后重启服务。

后台可以创建和编辑服务、知识中心页面、案例及六个认证展示项。草稿仅在后台可见。案例发布需要两张不同的、已核对前后顺序的照片。认证文凭编号为 1–6。可使用后台图片上传，接受 JPEG、PNG、WebP，每张上限 8 MiB。资料经核对后再勾选 Published，勾选会影响当前实例。现有页面的核心文案与界面模板保存在 `src/content.mjs` 和 `src/views.mjs`，样式在 `public/style.css`。未来加入 Bahasa Melayu 时，沿用独立 URL 前缀并新增页面翻译、语言切换、hreflang 及 sitemap URL。

后台的 JSON 导出可用于内容审计。完整迁移时备份整个 `DATA_DIR`，包括 `content.json` 及 `media/`，并和 Git 源码一并保留。部署完整后台时使用单个 Node 进程、可写的持久化存储和 HTTPS。容器可从 Dockerfile 构建，并挂载持久卷到 `/data`。反向代理需保留对外公开的 Host 信息。应用的后台会话是八小时有效的签名 cookie。更换会话密钥可撤销现有会话。

## 预览与发布选项

- **私人预览**。当前 Codex Cloud 环境在端口 3000 运行。预览模式的 robots.txt 禁止抓取，页面发送 noindex。临时预览地址依赖该 Cloud 环境。
- **免费静态站点**。经业主确认可发布后，配置正式 URL 并运行 `npm run export`。将新建的 `dist/` 上传到 Cloudflare Pages 免费层，或使用现有静态托管。可先使用平台子域名，再绑定自有域名。导出包括英文与中文页面、公开素材、sitemap、robots 及 404。静态站支持浏览、对比、询价与已配置的追踪。编辑仍在本地 Node 后台完成，每批更新重新导出和部署。核查平台额度及当期条款。
- **完整 Node 应用**。需要在线后台时，部署到现有 Linux 主机或提供 HTTPS、Node/Docker 与持久化存储的托管服务。连接独立域名，设置备份并测试恢复。临时文件系统会在重建时丢失编辑资料，选型时请核查持久卷条件和费用。最后再调整 DNS 并启用索引。

## 上线资料与设置

- 确认准确街道地址、营业时间、WhatsApp 及发布许可。配置 `WHATSAPP_NUMBER` 为国际号码数字并将 `WHATSAPP_VERIFIED=true`，启用直接跳转。预览下询价仅在浏览器中整理信息。
- 核对完整漆料配套、价格、适用条件、保固条款、七步施工内容及漆料层数，再更新页面。Drive 的公司简介图存在不同保固表述，V1 使用本次确认的日本漆 2–3 年、德国漆 4–5 年范围，并保留配套条款说明。
- 导入六张获准公开、去除无关个人信息的文凭。补充案例图片前后顺序、车身受损范围、实际修复结果和发布许可。替换首页 AI 示意图时同步修改图片出处标签。
- 绑定正式 HTTPS 域名并配置 `SITE_URL`、`PUBLIC_SITE=true`，启用自引用 canonical、语言互链和索引。Google Search Console 由业主完成域名 DNS 验证，或配置 `GSC_VERIFICATION` 使用 HTML 验证，然后提交 `/sitemap.xml`。完成后检查 URL 索引及本地商家名称、地址和电话一致性。
- 审核网站隐私政策、数据保留与追踪用途，使用有效的 `GA4_ID` 和 `META_PIXEL_ID` 再开启 `TRACKING_APPROVED`。访问者同意后才加载对应脚本，记录页面访问与 WhatsApp 点击，保留符合规则的 UTM 至当次浏览会话。测试 GA4 DebugView 与 Meta Test Events，并确认广告链接不含个人信息。询价表单输入不会由本网站随事件发送。

## 素材记录

- Logo 来自 Google Drive 的 `Logo 2.png`。
- PDR 工作实拍来自 `PDR/PDR 17/11/IMG_4365.JPG`，经裁剪后展示施工状态。文件夹中的其他角度照片仍需确认前后标签。
- 首页用 AI 汽车照片作参考画面，并在首页图上标注。案例对比组件的演示使用抽象占位。

## 验证

在安装 Python Playwright 和 Chromium 的环境运行 `python scripts/check.py`。可用 `CHROMIUM_PATH` 指定 Chromium。脚本启动隔离测试实例和临时内容库，分析供应商脚本使用拦截，测试时无需连接真实账户。
