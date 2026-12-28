import { LINKS, ROUTES, VERSION, PI_VERSION } from '../lib/site';

export const DOC_GROUPS = ['日常使用', '模型与工具', '工作流与隔离'] as const;
type DocGroup = (typeof DOC_GROUPS)[number];
type DocSlug = Exclude<keyof typeof ROUTES, 'home' | 'install' | 'start' | 'docs' | 'releases' | 'notFound'>;

interface ReferenceRow { term: string; desc: string; mono?: boolean }
type CodeTone = 'warm' | 'first-line';
type Block =
  | { type: 'paragraph'; text: string }
  | { type: 'code'; label: string; code: string; copyable: boolean; tone?: CodeTone }
  | { type: 'table'; rows: ReferenceRow[] }
  | { type: 'callout'; title: string; text: string };

export interface DocSection {
  id: string;
  title: string;
  blocks: Block[];
}

export interface DocArticle {
  slug: DocSlug;
  title: string;
  group: DocGroup;
  intro: string;
  icon: string;
  summary: string;
  shareDescription: string;
  source: string;
  sections: [DocSection, DocSection, DocSection, DocSection];
}

const p = (text: string): Block => ({ type: 'paragraph', text });
const block = (label: string, code: string, copyable = true): Block => ({ type: 'code', label, code, copyable });
const command = (label: string, code: string, tone: CodeTone = 'warm'): Block =>
  ({ type: 'code', label, code, copyable: true, tone });
const row = (term: string, desc: string, mono = false): ReferenceRow => ({ term, desc, mono });
const table = (rows: ReferenceRow[]): Block => ({ type: 'table', rows });
const note = (title: string, text: string): Block => ({ type: 'callout', title, text });
const section = (id: string, title: string, blocks: Block[]): DocSection => ({ id, title, blocks });
const source = (file: string) => `${LINKS.github}/blob/codey-v0.1.0/docs/wiki/${file}`;

// 画板附录 A：数组顺序同时定义索引、侧栏和翻页顺序。已发布片段 ID 不随标题修改。
export const DOCS: readonly DocArticle[] = [
  {
    slug: "cli",
    title: "命令与会话",
    group: "日常使用",
    intro: "先分清命令输入在哪里：在系统终端运行 codey，在 Codey 对话中输入以斜杠开头的命令。",
    icon: "term",
    summary: "启动、退出，或继续上次的对话。",
    shareDescription: "查找 Codey 常用命令，了解如何启动、退出，以及恢复上次保存的对话。",
    source: source("Install.md"),
    sections: [
      section("launch", "从当前目录启动", [
        p("打开一个项目目录，启动交互会话。用 --help 查看本机版本支持的选项。"),
        block("Terminal", "codey\ncodey --help"),
        p(`要检查安装版本，分别运行 codey --version 和 codey --pi-version。当前发布版本 Codey ${VERSION} 内置 Pi ${PI_VERSION}。`),
      ]),
      section("session-commands", "会话里常用的命令", [
        table([
          row("/login", "按服务商提示连接账户或录入 API key。", true),
          row("/provider", "添加或编辑模型网关。", true),
          row("/model", "选择当前会话使用的模型。", true),
          row("/plan", "进入只读规划模式。", true),
          row("/review", "检查当前工作区的 Git 改动。", true),
          row("/worktree", "在独立目录中继续工作。", true),
          row("/mcp", "查看服务、登录或重连。", true),
          row("/quit", "结束本次会话，返回系统终端。", true),
        ]),
      ]),
      section("resume", "继续上次的对话", [
        p("回到项目目录，运行下方命令，从列表中选择已保存的会话。"),
        block("Terminal", "codey --resume"),
        note("恢复后还在只读模式？", "保存为 Plan 的会话会以只读状态恢复。确认要动手时，用 /plan execute 切换，再单独发出执行请求。"),
      ]),
      section("missing-sessions", "找不到之前的会话", [
        p("确认进入了同一个项目，启动的是 codey。Codey 默认使用独立的用户目录，不会自动导入 Pi 的会话。"),
        p("如果曾经指定 --agent-dir，恢复时继续使用相同的目录。命令行设置优先于 CODEY_CODING_AGENT_DIR。"),
      ]),
    ],
  },
  {
    slug: "project",
    title: "配置与信任",
    group: "日常使用",
    intro: "同一个项目可以有自己的提示词、技能和工具。第一次加载前，先检查项目里提供了什么。",
    icon: "pages",
    summary: "了解配置放在哪里，决定是否信任项目。",
    shareDescription: "查找用户和项目配置，了解如何信任项目，以及何时读取已有的 Pi 配置。",
    source: source("README.md"),
    sections: [
      section("user-directory", "用户目录", [
        p("普通会话把用户设置、凭据、服务商配置和会话保存在独立目录。Pi 的安装和数据保持原状。"),
        block("Home", "~/.codey/agent/\n~/.codey/agent/settings.json\n~/.codey/agent/mcp.json"),
        p("需要临时使用另一套配置时，可在启动时指定 --agent-dir。不要把含有凭据的用户目录提交到仓库。"),
      ]),
      section("project-directory", "项目目录", [
        p("在项目根目录建立 .codey/，把随项目使用的配置放在这里。例如："),
        block("storefront/", ".codey/\n  prompts/\n    polish-drafts.md\n  mcp.json"),
        p("信任项目后，在输入框里输入 /polish-drafts 即可使用这条提示词。"),
      ]),
      section("project-trust", "检查项目来源", [
        p("扩展会执行代码，MCP 可能连接外部服务。取用别人的仓库时，先审阅相关文件。用下面的命令管理项目的信任决定。"),
        command("Codey", "/trust"),
        note("信任项目不等于启用沙箱", "如果还需要限制工具的文件或网络权限，请按平台单独选择沙箱入口。"),
      ]),
      section("pi-compatibility", "兼容已有 Pi 项目", [
        p("只在项目内没有 .codey/ 时，Codey 才会回退到 .pi/。两个目录并存时不会合并，也不会自动迁移。"),
        p("如果团队同时使用 Pi 和 Codey，复制需要的文件到 .codey/，保留原来的 .pi/，然后重启 Codey。"),
      ]),
    ],
  },
  {
    slug: "providers",
    title: "登录与模型",
    group: "模型与工具",
    intro: "有现成的服务商账户，可以直接登录。团队使用自己的网关时，用 /provider 配置连接。",
    icon: "modules",
    summary: "登录账户、接入自定义网关和切换模型。",
    shareDescription: "登录模型服务商、接入自定义网关，或在当前会话里切换模型。",
    source: source("Providers.md"),
    sections: [
      section("sign-in", "登录服务商", [
        p("在普通会话中输入 /login，选择菜单列出的服务商，根据提示使用账户或 API key 登录。"),
        command("Codey", "/login\n/model", "first-line"),
        p("在 /model 中选择模型。普通选择只影响当前会话；要让新会话也用它，请按选择器底部 set as default 标出的快捷键。"),
      ]),
      section("custom-gateway", "添加自定义网关", [
        p("输入 /provider，选择 Add provider。以 LiteLLM 为例，填入网关提供的地址和认证方式。"),
        table([
          row("名称", "LiteLLM。显示名保留大小写，内部 ID 为 litellm。"),
          row("协议", "按网关选择 OpenAI Chat Completions、OpenAI Responses 或 Anthropic Messages。"),
          row("Base URL", "填服务的基础地址，公网端点必须用 HTTPS。", true),
          row("认证", "选择 API Key 或 No authentication。请勿把密钥发进对话。"),
        ]),
      ]),
      section("model-id", "选择模型 ID", [
        p("选 Discover via the model catalog 从目录勾选模型。没有目录时，选 Enter model IDs manually，填一个 ID 或 JSON 数组。"),
        block("JSON", "[\"coding-assistant\", \"code-reviewer\"]"),
        p("这些是示例别名，请换成网关提供的真实 ID。保存后回到 /model；若目录未刷新，输入 /reload。"),
      ]),
      section("sign-in-issues", "排查登录问题", [
        table([
          row("401 / 403", "检查网关密钥和模型访问权限。"),
          row("404", "核对 Base URL 和协议，不要把完整的聊天请求路径填进来。"),
          row("模型列表为空", "核对当前用户目录、模型 ID 和环境变量。"),
        ]),
        note("退出账户", "/logout 会移除已保存的凭据。通过环境变量提供的密钥仍会生效。"),
      ]),
    ],
  },
  {
    slug: "mcp",
    title: "MCP 与证书",
    group: "模型与工具",
    intro: "在普通终端会话里输入 /mcp，查看工具服务的连接状态。添加前确认服务来源和它会收到的数据。",
    icon: "socket",
    summary: "连接工具服务，检查 OAuth 与证书。",
    shareDescription: "添加和重连 MCP 服务，处理 OAuth 登录与证书，并查找配置文件。",
    source: source("MCP.md"),
    sections: [
      section("direct-server", "添加直连服务", [
        p("选择 Add direct MCP server，或直接输入以下命令。填写一个未占用的服务名和完整的 HTTPS 地址。"),
        command("Codey", "/mcp add"),
        p("证书受信任时可直接添加。需要 OAuth 的服务可选 Open browser to sign in；也可以稍后从 /mcp 菜单登录。"),
      ]),
      section("login-reconnect", "登录或重新连接", [
        p("假设你把服务命名为 docs。用第一行完成直连登录，授权之后需要重连时执行第二行。"),
        command("Codey", "/mcp direct login docs\n/mcp reconnect docs", "first-line"),
        p("删除向导创建的直连服务时，使用 /mcp direct remove docs。该命令也会移除这个服务的本地授权。"),
      ]),
      section("config-files", "配置文件放在哪里", [
        table([
          row("用户级", "~/.codey/agent/mcp.json"),
          row("项目级", ".codey/mcp.json。只有信任项目后才加载。"),
          row("旧版项目", "没有 .codey/ 时才读取 .pi/mcp.json。"),
          row("向导直连", "~/.codey/agent/mcp-direct"),
        ]),
        p("需要单独的本地 Node 子进程时，用 /mcp bridge add 为一个 HTTPS 服务创建桥接。"),
      ]),
      section("certificates-http", "证书和本地 HTTP", [
        p("自签名服务会显示 SHA-256 指纹。通过可信渠道向管理员核对，完全匹配后再确认。用 IP 连接时，证书的 IP SAN 必须包含该地址。"),
        note("只在可信网络使用 HTTP", "HTTP 仅用于无需认证的本机或私网服务，通信未加密。公网、OAuth 和 Bearer 认证需要 HTTPS。不要为跳过错误而关闭 TLS 验证。"),
        p("证书变更后重新核对。要为单个端点信任私有 CA，请按下方原始文档配置，别修改系统全局信任。"),
      ]),
    ],
  },
  {
    slug: "clients",
    title: "Y3 与 T3 接入",
    group: "模型与工具",
    intro: "先在运行服务的机器上安装 Codey，在普通终端完成登录。再根据客户端选择连接方式。",
    icon: "socket",
    summary: "区分原生提供方、兼容入口和本地 ACP。",
    shareDescription: "在 Y3 或 T3 中连接 Codey，选对原生提供方、Pi 兼容入口或本地 ACP。",
    source: source("Workflow.md"),
    sections: [
      section("y3-provider", "Y3 原生提供方", [
        p("在支持 Codey 的 Y3 客户端里选择原生 Codey 提供方。新版组合支持结构化提问和任务清单；能否使用取决于客户端与服务端的版本。"),
        p("在聊天中发送 /plan 进入只读规划。使用新的工作树时，先核对目录和来源，再决定是否信任本次启动。"),
      ]),
      section("t3-pi-entry", "T3 的 Pi 兼容入口", [
        p("如果使用 T3 Code 0.1.11 的 Pi provider，先在 T3 服务所在的机器上查找兼容入口。"),
        block("Terminal · macOS / Linux", "command -v codey-t3"),
        p("把返回的绝对路径填进 Binary path，保存并刷新 provider。版本探测会看到 Pi 的运行时版本，日常调用仍使用 Codey 的配置。"),
      ]),
      section("macos-acp", "macOS 本地 ACP", [
        p("在 T3 的 ACP Provider 中选择 Local command，Executable 填服务端 codey 的绝对路径。Arguments 分两行填写："),
        block("Arguments", "acp\n--sandbox=workspace-write"),
        p("确保服务端的 PATH 包含 Node.js。新建空白聊天；在同一个工作目录、同一个 provider 里恢复会话。"),
      ]),
      section("permissions-sessions", "权限和会话边界", [
        note("需要固定只读时", "另建一条使用 acp 和 --sandbox=read-only 的启动配置。旧客户端的权限菜单可能不会把选择传给 Codey。"),
        p("普通终端、Pi RPC 与沙箱 ACP 的会话不要混用。配置切换后，从新的空白聊天开始，保留旧会话以便用原入口打开。"),
      ]),
    ],
  },
  {
    slug: "plan",
    title: "计划与执行",
    group: "工作流与隔离",
    intro: "Plan 模式让你先讨论改法。进入只读状态后，即使在对话中说「开始实现」，Codey 也会继续规划。",
    icon: "pages",
    summary: "先只读探索，再明确交给 Codey 执行。",
    shareDescription: "先只读探索项目、确认方案，再切换到执行模式并发出明确指令。",
    source: source("Workflow.md"),
    sections: [
      section("read-only", "进入只读模式", [
        p("在普通 Codey 会话输入 /plan，或者把问题直接跟在命令后。"),
        command("Codey", "/plan 请求超时后重试，如何避免重复下单？"),
        p("看到底栏显示 Plan · read-only，说明进入了规划模式。Codey 可以浏览工作区目录，读取小型文本文件，并展示探索进度。"),
        note("只读不代表内容留在本机", "Plan 不调用 shell、普通写工具、扩展工具或 MCP。读取的文本仍会发送给你选择的模型。"),
      ]),
      section("clarifying-questions", "回答澄清问题", [
        p("如果方案取决于你的偏好，Codey 可以在当前轮提出一个问题。选择选项或输入自己的答案，再选 Send answer。"),
        p("关闭问题不会替你选择推荐项，回答问题也不会授予写入权限。"),
      ]),
      section("execute", "从计划切换到执行", [
        p("先看清计划里的文件、改动和验证方法。方案合适时，输入下面的命令，确认切换。"),
        command("Codey", "/plan execute"),
        p("切换只恢复进入 Plan 前的工具。还要再发一条明确的请求，才会开始动手。例如："),
        block("下一条消息", "按方案复用同一个订单 ID，并补一条超时重试测试。", false),
      ]),
      section("cancel", "暂停或放弃计划", [
        p("要停止正在进行的请求，按配置的中断键。要丢弃当前规划上下文又保持只读，可以输入 /plan cancel。"),
        p("已经保存的 Plan 会话恢复后仍是只读模式，不会自动运行计划。"),
      ]),
    ],
  },
  {
    slug: "worktree",
    title: "Git 工作树",
    group: "工作流与隔离",
    intro: "手上还有没交完的改动，又要修另一个问题？从已提交的状态创建一个独立目录，不用先把当前文件收起来。",
    icon: "branch",
    summary: "带着对话去新分支，原目录保持不变。",
    shareDescription: "在独立的 Git 工作树继续对话，保留原目录的未提交改动。",
    source: source("Workflow.md"),
    sections: [
      section("create-in-chat", "从对话创建", [
        p("在 Git 仓库里启动 Codey，输入下面的命令。选择复制当前对话，或用一段空白会话开始。"),
        command("Codey", "/worktree"),
        p("切换目录需要已保存的会话。原目录的暂存、未提交文件和旧会话都会留在原处。"),
      ]),
      section("create-in-terminal", "从终端创建", [
        p("下面的例子从本地 main 创建工作树，使用分支 codey/fix-retry。省略 --base 时从 HEAD 开始。"),
        block("Terminal", "codey worktree fix-retry --base main"),
        table([
          row("原目录", "继续保留当前分支与未提交的文件。"),
          row("新目录", "只包含基准提交的文件，改动单独写入。"),
          row("共享内容", "工作树与原仓库共用 Git 对象和引用。"),
        ]),
      ]),
      section("list-clean-up", "查看和清理", [
        p("先列出工作树，确认要删除的 ID。离开对应的目录及其子目录后再执行删除，把占位符换成实际 ID。"),
        block("Terminal", "codey worktree list\ncodey worktree delete <id>"),
        p("这里只能删除 Codey 管理的干净工作树。分支会保留，有改动的工作树也会保留。"),
      ]),
      section("sandbox", "什么时候需要沙箱", [
        note("工作树不隔离权限", "工作树解决的是多条任务共用目录的问题。需要约束工具能读取的文件或网络访问时，请另外使用沙箱。"),
      ]),
    ],
  },
  {
    slug: "review",
    title: "代码审查",
    group: "工作流与隔离",
    intro: "把你选择的差异交给当前模型检查。Codey 会在对话里按优先级列出问题和相关代码位置。",
    icon: "check",
    summary: "检查本地改动、分支或指定提交。",
    shareDescription: "用 Codey 审查本地改动、分支或单次提交，按优先级核对发现的问题。",
    source: source("Workflow.md"),
    sections: [
      section("review-scope", "选择审查范围", [
        p("在项目的普通终端会话中，输入 /review 检查当前工作区。需要选择分支或提交时，用交互菜单。"),
        command("Codey", "/review --interactive"),
        table([
          row("/review", "查看暂存、未暂存和未被 Git 忽略的未跟踪文件。", true),
          row("/review main", "从本地 main 和 HEAD 的共同祖先到 HEAD，只看已提交改动。", true),
          row("/review origin/main", "使用本地已有的远程跟踪引用，不主动拉取。", true),
        ]),
      ]),
      section("single-commit", "只看一个提交", [
        p("将占位符替换为本地非合并提交的完整 40 位 SHA。该模式只读取 Git 对象，忽略索引和工作区。"),
        command("Codey", "/review --commit <完整 SHA>"),
        p("Codey 比较这条提交与它的父提交。如果是根提交，则与空树比较。"),
      ]),
      section("review-results", "读懂审查结果", [
        block("示例 · orders.ts", "P1  orders.ts:42\n重试时生成了新键，可能重复下单。", false),
        p("先到对应行核对代码，再判断是否需要修复。审查不会自动修改文件、工作树或索引。按 Esc 或已配置的中断键可取消。"),
      ]),
      section("review-limits", "范围太大时", [
        p("一次审查的输入上限是 64 KiB 和 100 个未跟踪文件。超过上限时，缩小到特定分支或单次提交。"),
        note("留意未发布代码", "使用在线模型会把选中的代码差异发送给服务商，并可能产生费用。审查前先检查范围。"),
      ]),
    ],
  },
  {
    slug: "sandbox",
    title: "沙箱与权限",
    group: "工作流与隔离",
    intro: "普通会话默认不开沙箱。需要限制工具的文件与网络访问时，先确认系统和任务类型，再选择启动入口。",
    icon: "shield",
    summary: "比较 macOS 工作区隔离和 Linux 离线快照。",
    shareDescription: "按平台选择 macOS 工作区隔离或 Linux 离线快照，了解文件和网络权限。",
    source: source("Sandbox.md"),
    sections: [
      section("macos-workspace-write", "macOS 工作区写入", [
        p("先在普通 Codey 中登录。进入任务目录后运行以下命令，使用 Seatbelt 限制工具进程。"),
        block("Terminal · macOS", "codey --sandbox workspace-write"),
        p("可以原地修改工作区文件，包括未提交的改动。工具进程默认断网，可信宿主处理模型请求。此终端入口不加载 MCP 和扩展，退出后不保存本次会话。"),
      ]),
      section("https-read", "批准单次 HTTPS 读取", [
        p("工具请求 https_read 时，核对地址、工作目录和用途，再输入当次审批码。按 Enter 拒绝，30 秒未回答则过期。"),
        block("查看当前工作区的域名列表", "codey --sandbox workspace-write --list-domains"),
        p("一次批准只允许当次 HTTPS GET，不会把域名永久加入白名单。"),
      ]),
      section("linux-offline-snapshot", "Linux 离线快照", [
        p("按照隔离指南从可信提交构建本地 Docker 镜像，将不可变镜像 ID 存入变量 image。先预览，再决定是否运行。"),
        block("Terminal · Linux", "codey sandbox --commit HEAD --image \"$image\" --dry-run\ncodey sandbox --commit HEAD --image \"$image\""),
        p("只复制选中提交的已跟踪内容，不包含当前未提交文件。容器离线，不传入用户凭据，没有真实模型网关。检查输出目录后自行选取改动。"),
      ]),
      section("strict-bot", "Strict Bot 的边界", [
        note("仅适用于 macOS", "Strict Bot 通过 ACP 使用。即使选择 full-access，也只限获准的 Bot 工作区和允许的工具。客户端还需要支持相应的协议能力。"),
        p("Linux 和 Windows 可以正常使用普通 Codey 会话，但不能使用 macOS Seatbelt。隔离检查失败时不会静默切换为普通运行。"),
      ]),
    ],
  },
];

export const DOC_NAV = [
  {
    title: '开始',
    links: [
      { id: 'docs', label: '手册总览', href: ROUTES.docs },
      { id: 'install', label: '安装 Codey', href: ROUTES.install },
      { id: 'start', label: '快速上手', href: ROUTES.start },
    ],
  },
  ...DOC_GROUPS.map((title) => ({
    title,
    links: DOCS.filter((doc) => doc.group === title).map((doc) => ({
      id: doc.slug, label: doc.title, href: ROUTES[doc.slug],
    })),
  })),
];
