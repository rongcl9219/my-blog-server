# my-blog-server AI 代理说明

此仓库是一个基于 Node.js + Express + TypeScript 的博客后端服务器。

## 关键事实

- 入口文件：`app.ts`（Express 初始化）和 `bin/www.ts`（HTTP 服务启动），默认端口 `90`
- npm 脚本：
  - `npm install`
  - `npm run start` — 使用 `nodemon` + `ts-node` 直接运行 TypeScript 源码并热重载
  - `npm run build` — `npm run clean && tsc && gulp build`，先清空并编译到 `dist/`，再复制 `public/` 与 `package*.json`
  - `npm run clean` — `rimraf dist`
  - `npm test` — 使用 Node 内置 test runner + supertest 运行 `tests/` 下的基础接口与工具测试
- TypeScript 配置见 `tsconfig.json`（已开启 `strict: true`；输出目录 `dist/`）

## 架构

- `src/routes/` 定义 Express 路由，入口为 `src/routes/index.ts`。
- `src/controllers/` 处理 HTTP 请求/响应并调用服务层。
- `src/services/` 包含业务逻辑。
- `src/models/` 包含数据库访问和 SQL 操作。
- `src/db/mysql.ts` 创建 MySQL 连接池，并提供 `query`、`queryOne`、`queryCount`、`execTransaction`。
- `src/db/dataBase/` 定义表级字段和元数据辅助函数。
- `src/types/db.ts` 定义各表的行结构类型（`ArticleRow`、`UserRow` 等）与写入参数类型，模型层查询通过 `mysql.query<Row[]>` / `mysql.queryOne<Row>` 指定返回类型。
- `src/utils/` 包含令牌、加密、格式化、上传和响应等可复用工具。
- `src/config.ts` 从与项目根目录同级的 `config` 目录（`config.js`、`dbConfig.js`）加载应用配置与数据库配置，仓库内不包含 `config` 目录；可通过环境变量 `CONFIG_DIR` 显式指定配置目录。

## 项目约定

- API 返回值由 `src/utils/resultHelper.ts` 统一定义。
  - 控制器层应使用 `successResult`、`failResult` 或 `returnResult`。
  - 模型层应使用 `success` / `fail`，返回值格式为 `{ flag, data, msg, code }`；服务层函数的返回类型标注为 `Promise<ServiceResult<T>>`。
- 状态码定义在 `src/utils/statusCode.ts`。
- 路由组织：
  - `src/routes/home/` 用于公开接口（通过 `router.use()` 合并 `src/routes/common/`）。
  - `src/routes/admin/` 用于管理接口。
  - `src/routes/common/` 用于公共共享接口。
- 认证规则：
  - 所有 `/admin/*` 请求均通过 cookie `ak` 和 `src/utils/token.ts` 验证。
  - `/refreshToken` 使用请求头 `Authorization` 和 cookie `ak` 进行刷新验证。
- CORS：默认 `Access-Control-Allow-Origin: *`；如需跨域携带 Cookie，通过环境变量 `ALLOWED_ORIGINS`（逗号分隔）配置允许的源，命中时回显 Origin 并启用 credentials。`Access-Control-Allow-Headers: Content-Type, Authorization`。
- 登录与刷新 token 时由服务端设置 HttpOnly Cookie `ak`。
- 静态文件由 `public/` 提供服务。

## 重要实现模式

- 控制器应保持精简，并将结果转发给服务层。
- 控制器使用 `src/utils/asyncHandler.ts` 统一捕获异常并返回系统错误，无需重复编写 try/catch。
- 服务层负责协调多个模型和辅助工具。
- 模型层手工构建 SQL 字符串，并使用共享的 MySQL 连接池。
- 不应假定仓库中存在任何前端代码或测试环境。

## 有用文件

- `README.md` — 安装、启动、构建说明。
- `package.json` — 依赖与脚本。
- `tsconfig.json` — TypeScript 编译配置。
- `app.ts` — Express 初始化、CORS、认证中间件、错误处理。
- `bin/www.ts` — HTTP 服务启动入口。
- `src/routes/index.ts` — 路由挂载入口。
- `src/controllers/index.ts`、`src/services/index.ts`、`src/models/index.ts` — 中央导出。
- `docs/superpowers/specs/` — TypeScript 迁移设计与实现计划。

## 代理使用指南

- 新增接口时，遵循路由/控制器/服务/模型分层。
- 保持已有返回格式和 token 验证行为一致。
- 优先使用 `src/utils/` 中现有工具，避免随意新增零散逻辑。
- 除非用户明确要求，否则不要修改全局 CORS 或通配符行为。
- 如需说明文档或架构细节，优先参考 `README.md` 和本文件。
