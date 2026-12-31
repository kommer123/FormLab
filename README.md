# FormLab 3.2

工业设计概念发现、造型推导与盲评工作台。公开示例以虚构的公共设备维护舱为对象，每版 4 款。也能导入自己的两组文字方案，每组支持 1 到 40 款。全程为文字研究，无需图像模型、账户或 API 密钥。

**准备参加盲评时，先启动评审页。** 源码和复盘页包含版本关系，评审完成前请勿查看数据文件。版本号表示两条设计流程，两组均由 GPT 完成文字综合，当前未训练新神经网络。

## 启动评审

需要 Node.js 20 或更新版本。可从 [Node.js 官方网站](https://nodejs.org/) 安装。运行服务只用 Node 标准库，安装 Node 后直接执行下列命令。

```sh
git clone https://github.com/kommer123/FormLab.git
cd FormLab
npm start
```

打开 [盲评工作台](http://127.0.0.1:3000/blind.html)。默认只在本机监听。可以用 PORT 和 HOST 环境变量指定监听地址。请通过受保护的私有服务访问，程序本身没有账号系统。

1. 用 1–5 分分别评价概念价值和造型表现。分值越高越认可。选填维度会单独报告实际评分项数。
2. 铅笔可点评观察、主张、形式原理、体块、截面、曲面和细节。只有勾选迁移、有意图且有文字的局部意见进入下轮清单。
3. 用「候选」建立短名单。任选两款比较，可选相当、都不选或信息不足。两两判断独立保存。
4. 在「评审汇总」指定首选或整轮无首选。锁定后本轮只读，自动导出评价 JSON。
5. 在同一浏览器打开[复盘](http://127.0.0.1:3000/debrief32.html)，读取已锁定记录，或导入 JSON。完成后可查看各维度均值、样本数、候选数与对比结果。

记录保存在浏览器，刷新可恢复。清理站点数据、换设备或端口前请导出。导入会先询问是否覆盖。跨设备和聊天之间不自动传输。请勿提交个人记录。复盘门槛防止误揭盲，有源码访问权的人可以读到对应关系。

## 换成自己的设计

以下命令以 macOS 或 Linux 为例。所有个人文件放入已被 Git 忽略的 private 目录。

```sh
mkdir -p private
node src/v32/cli.js example > private/input.json
```

编辑示例，更新 title 和 keep（产品名、固定条件），以 B 和 N 两个等长数组分别记录原流程和新流程的文字稿。每案都需提供概念主题 family、部位列表 zones 和八个完整字段。每段文字至少十个字符。两组的公开标识为流程 3.1 和 3.2。一次打乱后保留生成的 JSON，重复 prepare 会重排编号。

```sh
node src/v32/cli.js prepare private/input.json > private/study.json
export FORMLAB_STUDY=private/study.json
npm start
```

在 Windows 上，命令提示符可以用 `mkdir private` 创建文件夹，用 `set FORMLAB_STUDY=private\study.json` 指定批次。PowerShell 可以用 `$env:FORMLAB_STUDY="private/study.json"`，文件编码须为 UTF-8。复盘与执行 learn、next 时使用相同环境变量和同一份批次文件。移除环境变量后恢复公开示例。

## 研究与复现

两组使用同样的虚构结构条件和八个文字栏目。公开演示不附真实项目档案、个人数据或在评项目。3.1 从感知目标出发选取主辅路线，保留未经强制置顶的候选顺序。3.2 从 4 条产品观察出发，按六种方法展开 24 个研究问题。GPT 据此编写了示例候选，程序按观察覆盖、方法差异和文本重复度选择。覆盖分只用于选题。两组均有设计师式的文字编辑与取舍，盲评结果只支持这批文字方案的判断。

| 能力 | 可复核的实现 |
| --- | --- |
| 发现机会 | 在结构事实之外单列假设、观察者变化、问题和反例 |
| 生成概念 | TRIZ 分离、C-K 知识扩展、问题重构、意义、材料、原型重组，交给 GPT 发展主张 |
| 造型推导 | 主张、反命题、对照构造、体块、截面、曲面、细节与验证，附几何备选试验 |
| 演化记录 | 有向无环图保存观察、主张、版本、原型分支、评价与授权迁移 |
| 评审学习 | 概念与形式分别累计，成对选择单列，保留整轮无首选和局部反例 |

项目使用几何与关系规则、案例迁移和 GPT 前置任务书。开发版不会后台调用模型。TRIZ 只迁移适用的问题分析方法，演化记录借鉴 Pro2Booth，矩形数据转换参考 Label Studio。当前未接入外部标注服务，未加载 Rhino 实体。局部尺寸、公差、材料、开合、车辆包络及安全性需要另行工程复核。

## 新的探索任务

```sh
node src/v32/cli.js audit
node src/v32/cli.js discover > private/brief.json
node src/v32/cli.js discover private/observations.json > private/custom-brief.json
node src/v32/cli.js develop private/responses.json private/custom-brief.json > private/candidates.json
node src/v32/cli.js learn private/FormLab_Review.json > private/analysis.json
node src/v32/cli.js next private/FormLab_Review.json > private/next-brief.json
```

用实际下载的文件名替换示例名。首次尝试只需运行 discover。将任务书交给 GPT，按其中的 responseSchema 返回数组。用 develop 复核候选。自定义观察参照 src/v32/observations.json，可以省略不适用的方法。discover 与 develop 复用示例的几何区域和固定条件，研究不同品类时需要先更换 src/contexts.js 和相关语义。导入自定义盲评批次独立于几何引擎。learn 和 next 接受锁定后的完整记录。前者生成内部分析，含完整点评记录。后者输出再设计任务，分离概念证据和获准迁移的具体意见。生成文件可能含私人数据。建议在私有目录下保存。

批次名称由匿名文字及固定条件计算。修改方案会形成新批次，旧记录会拒绝导入。旧版评分不用于推断本轮胜者。评审页面只包含匿名内容。核查批次顺序及映射可用 audit 查看承诺摘要。

## 自动检查

```sh
npm test
npm run build
```

测试使用虚构评价，独立于真实记录。运行 npm start 不需要预构建。构建产物位于 dist 与 release，不应发布其中的私有批次与映射。若用 Docker 演示，可执行 `docker build -t formlab .` 和 `docker run --rm -p 127.0.0.1:3000:3000 formlab`。

学术方法和产品案例出处随每个问题与推导分支记录。可用 discover 导出方法链接及方法适用条件。技能说明在 [skill/formlab32](skill/formlab32/SKILL.md)。
