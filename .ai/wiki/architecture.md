# 架构

## 请求链路

```
HTTP -> app.ts 中间件（body 2mb / cookie-parser / static / CORS / 鉴权）
     -> src/routes（home 挂载于 /，admin 挂载于 /admin）
     -> controller（参数校验、组装响应）
     -> service（业务逻辑、格式化、调用工具）
     -> model（手写 SQL，参数化查询）
     -> src/db/mysql.ts（连接池）
```

## 目录职责

| 路径 | 职责 |
|---|---|
| `app.ts` | Express 初始化、CORS、全局鉴权中间件、路由挂载、404 与错误处理 |
| `bin/www.ts` | 创建并启动 HTTP 服务，监听 `PORT` |
| `src/routes/` | `home/` 公开接口（并合并 `common/`）、`admin/` 管理接口、`test.ts`（已导出但未挂载） |
| `src/controllers/` | 参数校验、调用 service、`res.json(...)`；统一包 `asyncHandler` |
| `src/services/` | 业务规则；返回 `ServiceResult<T>`（`success`/`fail`） |
| `src/models/` | SQL 构造与执行；通过 `src/types/db.ts` 泛型指定行类型 |
| `src/db/mysql.ts` | 连接池与 `query` / `queryOne` / `queryCount` / `execTransaction` |
| `src/db/dataBase/` | 表名与字段名辅助函数（如 `TableArticle.ArticleId()`） |
| `src/types/` | 数据库行/写入类型（`db.ts`）、`Express.Request.data` 扩展（`express.ts`） |
| `src/utils/` | 响应、状态码、Token、加密、七牛、字符串、时间/分页、异步包装 |
| `src/config.ts` | 从外部 `config` 目录加载并导出应用/数据库配置 |
| `table_sql.sql` | MySQL 建表脚本 |
| `tests/` | `node:test` 测试，覆盖工具、中间件、控制器、服务、模型（mock 数据库/七牛） |

## 数据访问约定

- 全部 SQL 使用 `?` 占位参数，禁止拼接用户输入。
- 字段别名由 `queryFieldFormat(field)` 生成：`snake_case as camelCase`，与 `src/types/db.ts` 字段名一致。
- `queryCount(sql, values)` 自动包装为 `select count(*) as total from (sql) t`。
- `execTransaction(tasks)` 顺序执行 `{sql, values}`，失败整体回滚，成功返回 `{rows, success}` 数组。
- `datetime` 列默认返回 `Date`（`DateTime = Date | string`）；对外输出多用 `dateFormat('yyyy-MM-dd hh:mm:ss', ...)`。

## 七牛云工具（`src/utils/qiniu.ts`）

- `createUploadToken(key)`：按 key 生成上传凭证。
- `uploadFile(stream, isImg, fName, thumbnail)`：成功后返回响应体并附加 `url`；失败返回 `false`，异常 reject。
- `buildSignedFileUrl(domain, rawPath, key, expireAtSeconds)`：纯函数，按七牛时间戳防盗链算法编码 path（保留 `/`）、生成 `sign` 与 16 进制 `t` 并拼接 URL。
- `getFileUrl(key, isImg, fName, thumbnail)`：key 为空返回 `''`；图片按 `QI_NIU.THUMBNAIL[thumbnail.toUpperCase()]` 映射追加 `-<值>`，未知缩略图不追加；非图片追加 `-attname=<fName>`；缩略图与附件后缀都编码进 path 并参与签名，非图片附件同样签名；返回带时间戳防盗链签名的 URL（`?sign=...&t=...`，有效期取 `QI_NIU.ANTILEECH_EXPIRE_SECONDS`），签名使用 `QI_NIU.ANTILEECH_PRIMARY_KEY`，`ANTILEECH_BACKUP_KEY` 仅存入配置供轮换。
- `deleteFiles('a,b')`：逗号分隔批量删除，200/298 返回响应体，其余返回 `false`。
- 缩略图名约定：头像 `avatar`、横幅 `zipImage`、文章封面 `articleCover`。
