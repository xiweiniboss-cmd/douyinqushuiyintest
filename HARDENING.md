# 限流存储故障策略

解析必须绑定 `PARSE_DB`，并使用已有的 `rate_counter(k,n,last,exp)` 表。缺少绑定、SQL 错误、2 秒内未完成或缺失可信客户端 IP 均拒绝，返回 HTTP 503 和「服务繁忙，请稍后再试」。不再用 KV 或进程内存替代。达到正常额度/冷却限制仍是 HTTP 429。

生产和预览采用同一故障策略；已有预览禁用付费解析的规则不变。不要为了测试给公开预览连接生产付费凭据。不新增数据库结构或修改环境绑定。配额查询失败也不再从旧 KV 读出虚假的剩余次数。

本地测试需要 Node.js 24+：`node --test test/*.test.mjs`。新增测试使用 `node:sqlite` 执行真实条件 SQL，包括并发和存储故障；不访问真实上游。

## Cloudflare Pages 发布

在项目根目录执行 `node build-pages.mjs`，构建输出目录设为 `dist`。构建保留 `_worker.js` 和 `_headers`，排除测试、夹具和工程文档。
