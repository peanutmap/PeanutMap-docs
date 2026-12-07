Updated: 2026-12-07. API origin: `https://api.peanutmap.org`. Business endpoint prefix: `/api/v1`.
Browse endpoints in the sidebar and switch languages in the code sample panel. Download the [OpenAPI document](/openapi.json) for Postman, Apifox, or your own tooling.

This reference does not send live requests. Run copied requests in your own environment; successful empty queries also consume quota.

## Get an API Key

Sign in to [Account Center → API Keys](https://www.peanutmap.org/#/account/personalcenter?tab=7)
and create a key with the required scopes, subject to your account entitlements.
A newly created secret is displayed only once; store it securely.
A browser login token cannot replace an API Key. Keep keys out of browser-side code, URLs, and repositories.

Applications read the key from `PEANUTMAP_API_KEY`. In Bash, use hidden input to keep the value out of command history:

```bash
read -r -s -p 'PeanutMap API Key: ' PEANUTMAP_API_KEY
printf '\n'
export PEANUTMAP_API_KEY
```

All business requests require `Authorization: Bearer <API_KEY>`.
POST requests also require `Content-Type: application/json`.

## Make Your First Calls

Read your account and API balances first, then retrieve the result window and time policy.
These metadata calls do not consume query quota but remain subject to rate limits.

```bash
curl --silent --show-error --fail-with-body --max-time 30 \
  -H "Authorization: Bearer ${PEANUTMAP_API_KEY:?Set PEANUTMAP_API_KEY}" \
  https://api.peanutmap.org/api/v1/userinfo

curl --silent --show-error --fail-with-body --max-time 30 \
  -H "Authorization: Bearer ${PEANUTMAP_API_KEY:?Set PEANUTMAP_API_KEY}" \
  https://api.peanutmap.org/api/v1/search/policy

curl --silent --show-error --fail-with-body --max-time 30 \
  -H "Authorization: Bearer ${PEANUTMAP_API_KEY:?Set PEANUTMAP_API_KEY}" \
  -H 'Content-Type: application/json' \
  --data '{"sql_text":"ip=\"203.0.113.10\" && port=\"443\"","page":1,"page_size":1}' \
  https://api.peanutmap.org/api/v1/search/data
```

The example IP addresses and domains are documentation placeholders. Replace them with your actual query targets; matches are not guaranteed.
**Successful queries consume quota even when no records match.**
`sql_text` contains plain DSL, not SQL. Do not Base64-encode it.
The curl examples require version 7.76 or later for `--fail-with-body`.

### Parameter Rules

- Request bodies must be JSON objects. Unknown fields, explicit `null`, and incorrect types are rejected.
- Search and batch use `page_size`. Service history, IP service lists, and both cursor lists use `pageSize`.
  Page numbers start at 1. The protocol maximum page size is 100; smaller plan limits may apply.
  Search defaults to 10 records per page; other paginated endpoints default to 20.
- `sql_text` allows at most 4096 UTF-8 bytes, 256 tokens, and 12 nesting levels.
  `sql_list` accepts 1–1000 complete expressions, subject to the plan's batch limit.
  Expressions are trimmed, deduplicated, and combined with OR.
- Rank accepts exactly one of `sql_text` and `sql_list`, with no pagination parameters.
- IP details and IP statistics do not accept pagination parameters.
  IP parameters accept a single IPv4 or IPv6 address. For CIDR, use the DSL, such as `ip="203.0.113.0/24"`.
- `/search/history` also accepts string parameters `host` and `protocol` to narrow the observation scope.
- The domain parameter in `/domain/*` must be ASCII or punycode, not a complete URL.

### Time Ranges

`/search/*`, `/ip/info`, `/ip/port`, and `/ip/statistics` accept `time_range`:
`1m`, `6m`, `1y`, or `custom`. Omitting it uses the current administrator-configured default.
Account entitlements, the result window, and the maximum custom duration still apply.

```json
{
  "sql_text": "port=\"443\"",
  "page": 1,
  "page_size": 1,
  "time_range": "custom",
  "from": "2026-12-01T00:00:00Z",
  "to": "2026-12-02T00:00:00Z"
}
```

`from` and `to` are used only with `custom`. Supply both as RFC3339 timestamps with a timezone.
The interval is inclusive at the start and exclusive at the end: `[from,to)`.
`/ip/domain` and both `/domain/*` endpoints do not accept time parameters.

### Pagination and Completeness

Search and service lists return `total`, `accessible_total`, and `result_window`.
Page only within the accessible window. Asset counts use observations as their unit;
they are not counts of unique IP addresses or machines. Results are live rather than a frozen snapshot.

IP-associated domains and DNS history use `cursor` pagination.
Omit the cursor on the first request, then return `nextCursor` unchanged.
Continue according to `hasMore`: an empty `list` can still have a next page.
`total: null` means the total is unknown. Keep the original IP/domain and other query parameters
when advancing, and set a maximum page count and quota budget.

## Responses and Billing

Success requires HTTP 200 and numeric `code: 0`, with `msg` and `requestId`.
Search records are in `list[].entry`, service observations are in `list[]`, and details are in `data`.
Parse each endpoint's response shape separately and preserve nulls, missing fields, and truncation markers.

- `/userinfo` returns current balances for all five dimensions in `data.usage.items` without query charges.
  Successful queries return the two settled dimensions in top-level `usage.items`.
  Inspect `feature_code/charged/used/reserved/remaining`.
- Each successful query, including empty results, consumes `api.request=1` plus its business dimension.
  Batch business usage is charged by the number of unique complete expressions after trimming.
- API quota is separate from Web result rows and long-term credits.
  Unlimited `limit/remaining` values are `null`.
- Query responses show snapshots for the actual settlement periods;
  userinfo shows the current periods at read time. Concurrent calls may change balances.
- `X-Request-ID` does not provide idempotency or free retries.
  A disconnect or client timeout after settlement may already have consumed quota; retrying is a new call.
  The examples do not automatically retry paid queries. Define retry budgets and a process
  for uncertain settlement before using retries in production.

Current DNS results distinguish the latest attempt, latest definitive result, and latest positive result
for each source/scope/qtype. A failed latest attempt does not establish that an earlier positive record is still current.
An `unavailable` value in `whois_status/icp_status/risk_status` means data is unavailable;
do not interpret it as zero risk or manufacture missing fields.

## Error Handling

| HTTP | Action |
| --- | --- |
| 400 | Correct field names, types, DSL, time ranges, or the cursor before retrying |
| 401 | Check the Bearer header, key completeness, expiry, and revocation status |
| 403 | Check key scopes, account status, and plan entitlements |
| 404 / 405 | Verify the path and method; do not reuse another provider's endpoints |
| 413 / 415 | Reduce the request body size or send JSON with the correct Content-Type |
| 422 | Narrow the query or time range to the readable window |
| 429 | Use `error_code` to distinguish rate limits from exhausted quota; honor `Retry-After` when supplied |
| 500 / 503 | Preserve `requestId` and assess possible settlement before deciding whether to retry |

Error responses include `code/msg/error_code/requestId`. Receiving JSON alone does not establish success.
For support, contact `admin@peanutmap.org` with the request time, a redacted request, HTTP status, and requestId.
Do not include your API Key.

For the full Agent usage guide, see [agent.md](https://www.peanutmap.org/agent.md).
