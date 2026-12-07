更新日期：2026-12-07。API 地址：`https://api.peanutmap.org`，业务前缀 `/api/v1`。

通过侧栏浏览接口、字段与响应，在代码面板切换 cURL、Java、Node.js、Python、Go 等语言。可[下载 OpenAPI](/openapi/zh.json) 导入 Postman、Apifox 或其他工具。

本文档不发送在线请求。请在自己的运行环境调用；成功空结果也会消耗额度。

## 获取 API 密钥

登录[个人中心 → API 密钥](https://www.peanutmap.org/#/account/personalcenter?tab=7)，按账户权益创建具备所需 scope 的密钥。新密钥只展示一次，请妥善保存。浏览器登录 token 不能替代 API 密钥；不要将真实密钥写入前端代码、URL、提示词、日志或代码仓库。

程序通过 `PEANUTMAP_API_KEY` 环境变量或 Secret Manager 读取密钥。Bash 可隐藏输入，避免明文进入命令历史：

```bash
read -r -s -p 'PeanutMap API Key: ' PEANUTMAP_API_KEY
printf '\n'
export PEANUTMAP_API_KEY
```

业务请求统一使用 `Authorization: Bearer <API_KEY>`；POST 再加 `Content-Type: application/json`。

## 第一次调用

先调用 `GET /api/v1/userinfo` 免费读取本人账户与五维 API 余额，再调用 `GET /api/v1/search/policy` 读取结果窗口和时间策略。两者不扣查询额度，但仍受限速约束。

```bash
curl --silent --show-error --fail-with-body --max-time 30 \
  -H "Authorization: Bearer ${PEANUTMAP_API_KEY:?Set PEANUTMAP_API_KEY}" \
  https://api.peanutmap.org/api/v1/userinfo

curl --silent --show-error --fail-with-body --max-time 30 \
  -H "Authorization: Bearer ${PEANUTMAP_API_KEY:?Set PEANUTMAP_API_KEY}" \
  -H 'Content-Type: application/json' \
  --data '{"sql_text":"ip=\"203.0.113.10\" && port=\"443\"","page":1,"page_size":1}' \
  https://api.peanutmap.org/api/v1/search/data
```

示例 IP 和域名为文档占位目标，请替换为实际查询目标，不保证命中。curl 需 7.76+。`sql_text` 是明文 DSL，不是 SQL，不做 Base64 编码。Key scope 与账户套餐共同约束可用能力。

## 参数与查询语法

- 请求体必须为 JSON 对象，拒绝未知字段、显式 `null` 和错误类型。
- 搜索、批量用 `page_size`；服务历史、IP 服务列表和两种游标列表用 `pageSize`。页码从 1 开始，分页大小协议上限 100，套餐可进一步限制。搜索默认 10，其他分页默认 20。
- `sql_text` 最多 4096 UTF-8 字节、256 个 token、12 层嵌套。`sql_list` 为 1～1000 条完整表达式，受套餐批量上限约束；首尾去空白后去重并按 OR 查询。
- 排行的 `sql_text` 与 `sql_list` 二选一，不接受分页参数。IP 详情和统计也不接受分页参数。
- IP 参数只接受单个 IPv4/IPv6；CIDR 使用 DSL，例如 `ip="203.0.113.0/24"`。可通过 `&&`、`||`、括号组合条件；值用双引号。
- 服务历史可指定字符串 `host`、`protocol` 缩小范围。域名用 ASCII 或 punycode，不传完整 URL。

## 时间范围

`/search/*` 与 `/ip/info`、`/ip/port`、`/ip/statistics` 支持 `time_range`：`1m`、`6m`、`1y`、`custom`。省略采用当前后台默认值，仍受套餐、结果窗口与自定义最大天数限制。

```json
{"sql_text":"port=\"443\"","page":1,"page_size":1,"time_range":"custom","from":"2026-12-01T00:00:00Z","to":"2026-12-02T00:00:00Z"}
```

`from/to` 仅用于 custom，必须同时提供带时区的 RFC3339 时间，区间 `[from,to)`。`/ip/domain` 及两个 `/domain/*` 不接受时间参数。

## 分页与结果完整性

搜索和服务列表返回 `total`、`accessible_total`、`result_window`，只在可读取窗口内翻页。计数单位为 observation（观测），不能直接当成独立 IP 或机器数量；结果为实时查询，不是冻结快照。

IP 关联域名与 DNS 历史使用 `cursor`：首次不传，之后原样传回 `nextCursor`。只按 `hasMore` 判断是否继续，空 `list` 仍可能有下一页；`total: null` 表示总数未知。续页保持原目标和查询参数，设置最大页数和预算。

## 响应与计费

成功同时满足 HTTP 200、数值 `code: 0`，包含 `msg/requestId`。搜索结果在 `list[].entry`，服务观测在 `list[]`，详情在 `data`。按接口解析，保留 null、缺失字段与截断标记。

- userinfo 的 `data.usage.items` 免费返回当前五维余额；查询成功的顶层 `usage.items` 返回实际结算的两个维度。关注 `feature_code/charged/used/reserved/remaining`。
- 每次成功查询（含空结果）扣 `api.request=1` 加对应业务维度。批量业务维度按首尾去空白后的唯一完整表达式数扣减。
- API 额度与 Web 返回条数、长期积分池分开；无限额度的 `limit/remaining` 为 `null`。查询显示实际结算周期，userinfo 显示当前周期；并发调用可改变余额。
- `X-Request-ID` 不提供幂等免扣。提交后断连或客户端超时可能已扣费；重试是新调用，不应自动无限重试。生产使用前明确预算和结算不确定时的处理流程。

DNS 结果按 source/scope/qtype 分别保留最新尝试、确定结果和正向结果。最新请求失败不意味着旧正向记录仍有效。`whois_status/icp_status/risk_status` 为 unavailable 时代表数据不可用，不能解释为风险为零或补造字段。

## 错误处理

| HTTP | 处理方式 |
| --- | --- |
| 400 | 修正字段、类型、DSL、时间或 cursor 后再试 |
| 401 | 检查 Bearer 头、Key 完整性、过期和撤销状态 |
| 403 | 检查 Key scope、账户状态与套餐权限 |
| 404 / 405 | 核对路径与方法，不沿用其他供应商接口 |
| 413 / 415 | 缩小请求体或使用正确 JSON Content-Type |
| 422 | 缩小查询或时间范围到可读取窗口 |
| 429 | 用 error_code 区分限速与额度不足；有 Retry-After 时遵守提示 |
| 500 / 503 | 保留 requestId，评估是否已结算，再决定是否重试 |

错误包括 `code/msg/error_code/requestId`，收到 JSON 不代表成功。排障联系 `admin@peanutmap.org`，提供时间、脱敏请求、HTTP 状态和 requestId；不要发送密钥。Agent 使用约定见 [agent.md](https://www.peanutmap.org/agent.md)。
