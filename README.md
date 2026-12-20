# my-blog-server

基于 Node.js + Express + TypeScript（CommonJS）的博客后端服务，提供文章、分类、标签、评论、网站信息与用户管理等接口。数据存储使用 MySQL，文件资源托管于七牛云，认证采用 JWT + HttpOnly Cookie。

## 技术栈

- Node.js + Express 5 + TypeScript（`strict: true`）
- MySQL（`mysql2` 连接池，事务支持）与 `table_sql.sql` 建表脚本
- 七牛云 SDK（上传凭证、上传/删除文件、访问地址拼接）
- `jsonwebtoken`、`cookie-parser`、`uuid`
- 测试：Node 内置 test runner + `tsc` 编译 + `supertest`

## 快速开始

```bash
# 安装依赖
npm install

# 开发运行（nodemon + tsx 热重载，默认端口 8090）
npm run start

# 类型检查
npx tsc --noEmit

# 运行测试（mock 数据库与七牛，无需真实数据库）
npm test

# 构建生产产物到 dist/
npm run build

# 清理 dist/
npm run clean
```

## 配置

应用配置与数据库配置从项目根目录同级的 `config` 目录读取，仓库不包含该目录：

- `../config/config.js`：`TOKEN_KEY`、`TIME`、`QI_NIU`、`DEFAULT_PASSWORD`；其中 `QI_NIU` 需包含 `ANTILEECH_PRIMARY_KEY`、`ANTILEECH_BACKUP_KEY`、`ANTILEECH_EXPIRE_SECONDS`（单位秒，如 12 小时为 43200）
- `../config/dbConfig.js`：MySQL 连接参数（`host`、`port`、`user`、`password`、`database` 等）

七牛云域名需开启时间戳防盗链，并在七牛 CDN 控制台配置与 `QI_NIU.ANTILEECH_PRIMARY_KEY` / `ANTILEECH_BACKUP_KEY` 相同的主/备 KEY；服务端生成的七牛访问 URL 均带有效期签名。

可通过环境变量覆盖：

| 环境变量 | 说明 |
|---|---|
| `CONFIG_DIR` | 显式指定配置目录路径 |
| `PORT` | 服务端口，默认 `8090` |
| `ALLOWED_ORIGINS` | 允许携带 Cookie 的跨域来源（逗号分隔）；未命中时保持 `*` |
| `INIT_ADMIN_TOKEN` | 设置后 `/initAdmin` 需携带 `x-init-token` 请求头 |
| `NODE_ENV` | 为 `production` 时登录 Cookie 启用 `Secure` |

数据库表结构见 `table_sql.sql`。请勿将任何配置文件或密钥提交到仓库。

## 项目结构

- `app.ts` — Express 初始化、CORS、全局鉴权中间件、路由挂载、错误处理
- `bin/www.ts` — HTTP 服务入口（`PORT || 8090`）
- `src/routes/` — 路由（`home/` 公开接口、`admin/` 管理接口、`common/` 公共接口）
- `src/controllers/` — 参数校验与响应组装
- `src/services/` — 业务逻辑与数据格式化
- `src/models/` — SQL 访问
- `src/db/` — MySQL 连接池（`mysql.ts`）与表字段辅助（`dataBase/`）
- `src/types/` — 数据库行/写入类型与 Express 类型扩展
- `src/utils/` — 响应、状态码、Token、加密、七牛、格式化与工具函数
- `src/config.ts` — 外部配置加载
- `public/` — 静态资源
- `tests/` — 分层与接口测试
- `.ai/` — 面向 AI 的项目规则与知识库

## 接口与鉴权概览

- 公开接口挂载于 `/`，管理接口挂载于 `/admin`。
- 登录成功后在 `HttpOnly` Cookie `ak` 中设置 accessToken；`/refreshToken` 使用 `Authorization: Bearer <refreshToken>` + Cookie `ak` 刷新。
- `/admin/*` 与 `/getUploadToken` 要求管理员登录（`userType === 2`）。
- `/getArticleList`、`/getArticleInfo`、`/getContent` 对管理员可选鉴权：管理员可查看未发布/已删除文章，匿名与普通用户仅可见已发布文章。
- 完整接口、数据模型与安全规则见 `.ai/wiki/` 与 `.ai/rules/`。

## 相关文档

- `.ai/rules/README.md` — 面向 AI 的项目规则（修改前必读）
- `.ai/wiki/README.md` — 项目知识库（架构、接口、鉴权、数据模型、约定）
- `AGENTS.md` — AI 代理项目说明
- `docs/superpowers/specs/` — TypeScript 迁移设计与实现计划

## 构建与运行说明

- 开发模式直接通过 `tsx` 运行 TypeScript 源码；`npm test` 会先用 `tsc -p tsconfig.test.json` 编译到 `.test-dist/` 再运行测试。
- `npm run build` 先清空并编译到 `dist/`（通过 `tsconfig.build.json` 排除 `tests/`），再通过 gulp 复制 `public/` 与 `package*.json`。
- `dist/` 已被忽略，不提交到仓库。
