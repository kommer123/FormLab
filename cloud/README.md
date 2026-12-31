# FormLab 5.0 私有云端版

此目录提供独立的单人工作台。方案、提交记录和撤回事件写入 Cloudflare D1，图片保存在私有 R2 存储桶。4.1 实验室与 5.0 首页共用设计记忆，历史工具保留独立的浏览器记录。部署从虚构的维护舱和空评审库开始。部署者需要自己的 Cloudflare 账户，相关服务可能计费。

## 在仓库根目录构建

使用 Node.js 24 和干净的源码副本。以下命令只构建并在内存中测试，不连接个人站点。

```sh
npm run build:cloud
npm run test:cloud
```

生成文件位于 `dist/cloud/index.mjs`。为避免把私人档案打进部署包，构建器会拒绝带有本地 4.0、4.1 预置记录或设置了 FORMLAB_STUDY 的环境。切换到个人项目时应使用自己的私有仓库。

## 部署到独立的 Cloudflare Worker

1. 登录并初始化自己的资源。下例从仓库根目录执行。先创建 D1 和私有存储桶，再复制配置模板。

```sh
npx wrangler@4 login
npx wrangler@4 d1 create formlab-workbench
npx wrangler@4 r2 bucket create formlab-pictures
cp cloud/wrangler.example.toml wrangler.toml
```

2. 将根目录 `wrangler.toml` 中的数据库 ID 改为上一步返回的值。若资源名已被占用，同时修改创建命令和配置。保持绑定名为 `DB` 和 `BUCKET`。不要为 R2 启用公共访问。

3. 在密码管理器里生成 32 至 128 位随机密码，只使用英文字母、数字、下划线或短横线。完成迁移后部署，通过交互提示设置密码。缺少合规密码时请求将返回 503，页面和数据均不可访问。

```sh
npx wrangler@4 d1 migrations apply formlab-workbench --remote
npx wrangler@4 deploy
npx wrangler@4 secret put FORMLAB_PASSWORD
```

4. 通过部署结果中的 HTTPS 网址访问。浏览器提示登录时输入用户名 `formlab` 和自己的密码。错误密码返回 401。所有登录共用一份项目资料，不适合多用户协作。管理权限与登录凭据应仅限本人。

## 数据边界

- 手动关联 JPEG、PNG 或 WebP 图片，单张上限 12 MiB。图片生成仍由支持生图的 GPT 客户端完成。
- 个人评价保存在自己的部署中。只有已提交的分数与授权沿用的意见影响下一次推导。撤回不会删除历史事件。
- 顶栏 JSON 备份含方案与评价，可能含个人原文，图片只保留链接。完整迁移需要同时备份 D1 与 R2。原始评审和备份不应纳入 Git。
- 本机版、云端版和 GPT 客户端不会自动同步数据库。桌面 MCP 和 Actions 的配置见[本机使用说明](../docs/FormLab5.md)。
