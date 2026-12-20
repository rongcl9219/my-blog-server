# my-blog-server AI 代理说明

此仓库是一个基于 Node.js + Express 5 + TypeScript（CommonJS）的博客后端服务器，使用 MySQL 与七牛云对象存储，采用 JWT + HttpOnly Cookie 鉴权。

## 关键事实

- 入口文件：`app.ts`（Express 初始化）和 `bin/www.ts`（HTTP 服务启动），默认端口 `process.env.PORT || '8090'`
- npm 脚本：
  - `npm install`
  - `npm run start` — 使用 `nodemon` + `tsx` 直接运行 TypeScript 源码并热重载
  - `npm run build` — `npm run clean && tsc -p tsconfig.build.json && gulp build`，先清空并编译到 `dist/`（不包含 `tests/`），再复制 `public/` 与 `package*.json`
  - `npm run clean` — `rimraf dist`
  - `npm test` — 使用 `tsc -p tsconfig.test.json` 编译到 `.test-dist/` 后由 Node 内置 test runner + `supertest` 运行测试，数据库与七牛均通过 mock，无需真实数据库
- TypeScript 配置见 `tsconfig.json`（TypeScript 7，`strict: true`，`module`/`moduleResolution` 为 `NodeNext` 并输出 CommonJS，输出目录 `dist/`），测试编译使用 `tsconfig.test.json`，生产构建使用 `tsconfig.build.json` 排除 `tests/`
- 配置从与项目根目录同级的 `config` 目录读取（`config.js`、`dbConfig.js`），仓库内不包含该目录；可通过环境变量 `CONFIG_DIR` 显式指定

## AI 文档与规则

- 修改代码前先阅读 `.ai/rules/README.md` 及其规则文件（核心约束、架构、接口安全、数据库、验证）
- 背景知识查阅 `.ai/wiki/README.md`（架构、接口清单、鉴权安全、数据模型、开发约定）
- 规则优先级：用户当前明确指令 > `.ai/rules/` > 本文件与 `.ai/wiki/` > 既有代码
- 修改接口、数据模型或关键约定时，同步更新 `.ai/wiki/` 对应文档与测试

## 架构

- `src/routes/` 定义 Express 路由，入口为 `src/routes/index.ts`。
- `src/controllers/` 处理 HTTP 请求/响应并调用服务层。
- `src/services/` 包含业务逻辑，返回类型标注为 `Promise<ServiceResult<T>>`。
- `src/models/` 包含数据库访问和 SQL 操作，返回行数据或 `void`，异常向上抛出。
- `src/db/mysql.ts` 创建 MySQL 连接池，并提供 `query`、`queryOne`、`queryCount`、`execTransaction`。
- `src/db/dataBase/` 定义表级字段和元数据辅助函数。
- `src/types/db.ts` 定义各表的行结构类型（`ArticleRow`、`UserRow` 等）与写入参数类型，模型层查询通过 `mysql.query<Row[]>` / `mysql.queryOne<Row>` 指定返回类型；`src/types/express.ts` 扩展 `Request.data`。
- `src/utils/` 包含令牌、加密、格式化、上传、响应和异步处理等可复用工具。
- `src/config.ts` 加载外部应用配置与数据库配置。

## 项目约定

- API 返回值由 `src/utils/resultHelper.ts` 统一定义。
  - 控制器层使用 `successResult`、`failResult` 或 `returnResult`。
  - 服务层返回 `success` / `fail` 构造的 `ServiceResult<T>`（`{ flag, data }` / `{ flag, msg, code, data }`）。
- 状态码定义在 `src/utils/statusCode.ts`：`SUCCESS=200`、`FAIL=-4000`、`TOKEN_INVALID=-4001`、`PARAMS_INVALID=-4002`、`NOT_FOUND=-4004`、`SYS_ERROR=-5000`。
- 路由组织：
  - `src/routes/home/` 用于公开接口（通过 `router.use()` 合并 `src/routes/common/`）。
  - `src/routes/admin/` 用于管理接口。
  - `src/routes/common/` 用于公共共享接口。
- 认证规则：
  - 所有 `/admin`、`/admin/*` 以及 `/getUploadToken` 均通过 cookie `ak` 和 `src/utils/token.ts` 验证，且要求 `userType === 2`。
  - `/getArticleList`、`/getArticleInfo`、`/getContent` 为可选管理员鉴权：有效管理员设置 `req.data`，其他请求按公开范围处理。
  - `/refreshToken` 使用请求头 `Authorization: Bearer <refreshToken>` 和 cookie `ak` 进行刷新验证。
  - 登录与刷新 token 时由服务端设置 HttpOnly Cookie `ak`（`SameSite=Lax`，生产环境 `Secure`）。
- CORS：默认 `Access-Control-Allow-Origin: *`；如需跨域携带 Cookie，通过环境变量 `ALLOWED_ORIGINS`（逗号分隔）配置允许的源，命中时回显 Origin 并启用 credentials。`Access-Control-Allow-Headers: Content-Type, Authorization`。
- 静态文件由 `public/` 提供服务。
- 密码使用 scrypt 哈希（`encrypt` / `passwordEqual`），兼容旧版 MD5 并在登录成功时自动升级；登录连续失败 10 次锁定 10 分钟。

## 重要实现模式

- 控制器保持精简，使用 `src/utils/asyncHandler.ts` 统一捕获异常并返回系统错误，不重复编写 try/catch。
- 控制器做参数校验并转发服务层；服务层协调多个模型和辅助工具；模型层手工构建 SQL 并使用共享 MySQL 连接池。
- 所有 SQL 必须使用 `?` 参数化，字段名通过 `src/db/dataBase/` 辅助函数获取，查询别名使用 `queryFieldFormat`。
- 分页参数使用 `parsePagination`（正整数，默认最大 `pageSize=100`）；必填字符串使用 `isNonEmptyString`。
- 文章列表 `articleStatus` 语义：`0` 全部（含已删除）、`1` 已发布、`2` 未发布、`3` 已删除；公开接口强制为 `1`；列表返回必须保留 `isDelete` 字段。
- 文章删除为软删（`is_delete=1` 且 `is_publish=0`）；`updatePublish` 的 `isPublish` 参数为当前状态，`0` 会发布并恢复软删文章。
- 外部 `../config` 配置目录不得修改；不得将密钥、密码、Token 等敏感信息写入仓库、文档或提交。
- 七牛访问 URL 统一经 `getFileUrl` 生成并带时间戳防盗链签名（`sign` + `t`），防盗链配置项只从外部 `config.js` 的 `QI_NIU` 读取，密钥不得入库。
- 不应假定仓库中存在任何前端代码或真实数据库测试环境。

## 验证

- 运行 `npx tsc --noEmit` 检查类型。
- 运行 `npm test` 运行全部测试；行为变更需同步更新或补充测试。
- 涉及入口、构建脚本、依赖或静态资源变更时运行 `npm run build`。
- 完成前必须以实际命令输出为依据，不要仅凭推断宣称通过。

## 有用文件

- `README.md` — 安装、启动、配置、构建说明。
- `package.json` — 依赖与脚本。
- `tsconfig.json` — TypeScript 编译配置。
- `app.ts` — Express 初始化、CORS、认证中间件、错误处理。
- `bin/www.ts` — HTTP 服务启动入口。
- `src/routes/index.ts` — 路由挂载入口。
- `src/controllers/index.ts`、`src/services/index.ts`、`src/models/index.ts` — 中央导出。
- `.ai/rules/` — AI 行为规则文件。
- `.ai/wiki/` — 项目知识库文件。
- `docs/superpowers/specs/` — TypeScript 迁移设计与实现计划。
- `table_sql.sql` — MySQL 表结构。

## 代理使用指南

- 新增接口时，遵循路由/控制器/服务/模型分层，并同步补测试与文档。
- 保持已有返回格式和 token 验证行为一致，不绕过鉴权或校验。
- 优先使用 `src/utils/` 中现有工具，避免随意新增零散逻辑。
- 除非用户明确要求，否则不要修改全局 CORS 或通配符行为。
- 如需说明文档或架构细节，优先参考 `.ai/wiki/`、`.ai/rules/`、`README.md` 和本文件。
