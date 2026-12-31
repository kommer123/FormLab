# FormLab 5.0 本机工作台

本版用虚构的园区维护舱演示从设计要求到造型推导、评审、再设计的过程。尺寸和情境仅供教学。首次运行会创建本地 SQLite 数据库。每份克隆独立保存已提交的记录。

## 完成第一轮设计

安装 Node.js 24 和随附的 npm。在仓库根目录运行 `npm start`，Windows 也可双击 `Start-FormLab.cmd`。启动时会构建工作台。保持终端运行，在同一台电脑打开 [FormLab 5.0](http://127.0.0.1:3000/v5/)。

1. 输入「给园区维护舱做三款整机方案。远处看起来简洁，走近后容易找到维护终端。保留卷帘门和信息板，先不要生图。」
2. 对比方案的比例、支撑方式和拆装关系。分别评价概念和造型。有配图时可以点选图中位置，记录想保留或修改的细节。只对允许下次使用的意见勾选授权。
3. 提交评审。下一轮提出相似需求，查看参考了哪些意见。撤回已提交评审后，该轮不再参与后续推导。未提交的浏览器草稿无法通过聊天工具读取。

工作台按规则生成文字方案和图片任务书。需要概念图时，可将任务书交给有生图能力的客户端，在逐款评审中将 PNG 上传到对应方案。确认关联后无法替换，请在提交评审前核对图片。视觉稿还需核查净空、装配和安全。评审会更新项目的偏好估计及局部修改依据，GPT 和生图模型的网络权重保持不变。

## 接续已有评审

在「设计记忆」中选择「检查本机 4.0 / 4.1 记录」，读取同一浏览器、同一站点中兼容的已提交记录。若换过浏览器或站点，可选择「导入评价 JSON」，导入本人信任且匹配本项目的完整档案。提交前给每款的概念与造型打分，再选出首选或明确无首选。

## 从命令行调用

在另一个终端进入同一仓库目录。`try` 只预览，`design` 创建可评审批次。将下方占位编号替换为返回的 `id` 和 `cards` 中的方案 `id`。

```sh
npm run chat -- status
npm run chat -- try "设计两款轻盈且便于维护的外观，先不要生图"
npm run chat -- design "设计两款有明显区别的整机形态，提供出图任务书"
npm run chat -- show 批次ID
npm run chat -- prompt 批次ID 方案ID
npm run chat -- attach 批次ID 方案ID 设计图.png
npm run chat -- memory
```

需要机器可读的 JSON 时，直接运行 `node src/v5/cli.js status` 等命令。可将以下内容保存为 UTF-8 文件 `brief.json`，运行 `node src/v5/cli.js design @brief.json`。`count` 允许 1 至 10。需要独立探索时把 `memory` 设为 `false`。

```json
{"brief":"整机简洁，维护终端容易找到","count":3,"images":false,"memory":true}
```

## 连接支持 MCP 的本地客户端

1. 按 [配置示例](mcp.example.json) 将 `args` 换成克隆目录中 `src/v5/mcp.js` 的绝对路径。客户端通过 Node 启动 stdio 服务。独立调试时可运行 `npm run --silent mcp`。
2. 另开 `npm start` 运行评审网站。默认链接使用本机 3000 端口。如果更改了 `PORT`，将客户端的 `FORMLAB_REVIEW_ORIGIN` 同步到相同端口的站点根地址，省略 `/v5/`。
3. 在客户端先调用 `formlab_project` 确认当前项目，再调用 `formlab_design`。支持文件技能的客户端还可参考 [FormLab 技能](../skill/formlab5/SKILL.md)。复制说明文件本身不会连接数据库。

## 配置个人 GPT Actions（可选）

远程 GPT 无法直接访问你电脑的回环地址。只有具备 HTTPS 反向代理、独立认证和服务器管理条件时才配置此项。默认本机工作台没有公网用户认证，请勿直接对外开放。

1. 在安全主机运行工作台与动作服务，两者指向同一数据库。给评审网站设置登录保护。为动作服务设置 `FORMLAB_REVIEW_ORIGIN`，值为评审网站的 HTTPS 根地址。
2. 为动作服务设置 `FORMLAB_ACTION_KEY`，使用至少 32 个字符的独立随机凭证。运行 `npm run actions`，默认监听 `127.0.0.1:3311`。仅将 `/actions/` 经 HTTPS 反向代理至此端口，保留 Authorization 请求头，限制请求速率。不要向对话或仓库发送凭证。
3. 将 [OpenAPI 示例](openapi.example.json) 中的 `servers[0].url` 替换为动作服务的 HTTPS 域名，在个人 GPT 的 Actions 中导入，选择 API Key 的 Bearer 鉴权，填入同一凭证。可用 [说明模板](GPT-Instructions.txt) 配置使用流程。限制为本人使用。
4. 先测试 `getFormLabProject`，再试 `designWithFormLab`。动作允许新建批次、读取方案和相关授权意见。仅使用动作连接时，对话生成的图片需另行关联。评审由本人在工作台提交。

## 备份与恢复

运行 `node src/v5/cli.js backup 新备份.sqlite`，或使用工作台的备份入口。运行期间不要直接复制数据库主文件。将可信备份放到新位置，给工作台、命令行与 MCP 统一设置 `FORMLAB_DB` 为该文件的绝对路径，再重启并用 `status` 核对批次。保留原库直到核对完毕。两个副本不会自动同步。请把数据库、图像、评审导出和凭证保存在公开仓库之外。
