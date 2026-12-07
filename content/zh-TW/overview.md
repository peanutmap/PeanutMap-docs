更新日期：2026-12-07。API 位址：`https://api.peanutmap.org`，業務前綴 `/api/v1`。

透過側欄瀏覽介面、欄位與回應，在程式碼面板切換 cURL、Java、Node.js、Python、Go 等語言。可[下載 OpenAPI](/openapi/zh-TW.json) 匯入 Postman、Apifox 或其他工具。

本文件不傳送線上請求。請在自己的執行環境呼叫；成功但結果為空仍會消耗額度。

## 取得 API 金鑰

登入[個人中心 → API 金鑰](https://www.peanutmap.org/#/account/personalcenter?tab=7)，依帳戶權益建立具備所需 scope 的金鑰。新金鑰僅顯示一次，請妥善保存。瀏覽器登入 token 無法取代 API 金鑰；請勿將真實金鑰寫入前端程式碼、URL、提示詞、日誌或程式碼儲存庫。

程式透過 `PEANUTMAP_API_KEY` 環境變數或 Secret Manager 讀取金鑰。Bash 可隱藏輸入，避免明文進入命令歷史：

```bash
read -r -s -p 'PeanutMap API Key: ' PEANUTMAP_API_KEY
printf '\n'
export PEANUTMAP_API_KEY
```

業務請求統一使用 `Authorization: Bearer <API_KEY>`；POST 另加 `Content-Type: application/json`。

## 第一次呼叫

先呼叫 `GET /api/v1/userinfo` 免費讀取本人帳戶與五維 API 餘額，再呼叫 `GET /api/v1/search/policy` 讀取結果視窗及時間原則。兩者不扣查詢額度，但仍受速率限制。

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

範例 IP 與網域為文件佔位目標，請替換為實際查詢目標，不保證命中。curl 需 7.76+。`sql_text` 是明文 DSL，不是 SQL，不做 Base64 編碼。Key scope 與帳戶方案共同限制可用能力。

## 參數與查詢語法

- 請求本文必須為 JSON 物件，拒絕未知欄位、明確 `null` 與錯誤型別。
- 搜尋、批次使用 `page_size`；服務歷史、IP 服務清單與兩種游標清單使用 `pageSize`。頁碼從 1 開始，每頁筆數協定上限為 100，方案可進一步限制。搜尋預設 10，其他分頁預設 20。
- `sql_text` 最多 4096 UTF-8 位元組、256 個 token、12 層巢狀。`sql_list` 為 1～1000 條完整運算式，受方案批次上限限制；移除前後空白後去重並以 OR 查詢。
- 排行的 `sql_text` 與 `sql_list` 二選一，不接受分頁參數。IP 詳細資料與統計也不接受分頁參數。
- IP 參數僅接受單一 IPv4/IPv6；CIDR 使用 DSL，例如 `ip="203.0.113.0/24"`。可透過 `&&`、`||`、括號組合條件；值使用雙引號。
- 服務歷史可指定字串 `host`、`protocol` 縮小範圍。網域使用 ASCII 或 punycode，不傳完整 URL。

## 時間範圍

`/search/*` 與 `/ip/info`、`/ip/port`、`/ip/statistics` 支援 `time_range`：`1m`、`6m`、`1y`、`custom`。省略時採用目前後台預設值，仍受方案、結果視窗與自訂最大天數限制。

```json
{"sql_text":"port=\"443\"","page":1,"page_size":1,"time_range":"custom","from":"2026-12-01T00:00:00Z","to":"2026-12-02T00:00:00Z"}
```

`from/to` 僅用於 custom，必須同時提供含時區的 RFC3339 時間，區間 `[from,to)`。`/ip/domain` 及兩個 `/domain/*` 不接受時間參數。

## 分頁與結果完整性

搜尋與服務清單回傳 `total`、`accessible_total`、`result_window`，僅在可讀取視窗內翻頁。計數單位為 observation（觀測），不可直接視為獨立 IP 或機器數量；結果為即時查詢，不是凍結快照。

IP 關聯網域與 DNS 歷史使用 `cursor`：首次不傳，之後原樣傳回 `nextCursor`。僅依 `hasMore` 判斷是否繼續，空 `list` 仍可能有下一頁；`total: null` 表示總數未知。續頁維持原目標與查詢參數，設定最大頁數及預算。

## 回應與計費

成功須同時滿足 HTTP 200、數值 `code: 0`，包含 `msg/requestId`。搜尋結果在 `list[].entry`，服務觀測在 `list[]`，詳細資料在 `data`。依介面解析，保留 null、缺失欄位及截斷標記。

- userinfo 的 `data.usage.items` 免費回傳目前五維餘額；查詢成功的頂層 `usage.items` 回傳實際結算的兩個維度。關注 `feature_code/charged/used/reserved/remaining`。
- 每次成功查詢（含空結果）扣 `api.request=1` 加對應業務維度。批次業務維度依移除前後空白後的唯一完整運算式數量扣減。
- API 額度與 Web 回傳筆數、長期點數池分開；無限額度的 `limit/remaining` 為 `null`。查詢顯示實際結算週期，userinfo 顯示目前週期；並行呼叫可能改變餘額。
- `X-Request-ID` 不提供冪等免扣。提交後斷線或用戶端逾時可能已扣費；重試是新呼叫，不應自動無限重試。正式使用前須明確訂定預算及結算不確定時的處理流程。

DNS 結果依 source/scope/qtype 分別保留最新嘗試、確定結果與正向結果。最新請求失敗不代表舊正向紀錄仍有效。`whois_status/icp_status/risk_status` 為 unavailable 時表示資料無法取得，不可解讀為風險為零或補造欄位。

## 錯誤處理

| HTTP | 處理方式 |
| --- | --- |
| 400 | 修正欄位、型別、DSL、時間或 cursor 後再試 |
| 401 | 檢查 Bearer 標頭、Key 完整性、到期與撤銷狀態 |
| 403 | 檢查 Key scope、帳戶狀態與方案權限 |
| 404 / 405 | 核對路徑與方法，不沿用其他供應商介面 |
| 413 / 415 | 縮小請求本文或使用正確 JSON Content-Type |
| 422 | 縮小查詢或時間範圍至可讀取視窗 |
| 429 | 以 error_code 區分速率限制與額度不足；有 Retry-After 時遵守提示 |
| 500 / 503 | 保留 requestId，評估是否已結算，再決定是否重試 |

錯誤包含 `code/msg/error_code/requestId`，收到 JSON 不代表成功。疑難排解請聯絡 `admin@peanutmap.org`，提供時間、已遮蔽敏感資料的請求、HTTP 狀態與 requestId；請勿傳送金鑰。Agent 使用約定見 [agent.md](https://www.peanutmap.org/agent.md)。
