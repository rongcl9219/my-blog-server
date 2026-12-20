# my-blog-server 知识库

Express 5 + TypeScript（CommonJS）博客后端：MySQL + 七牛云对象存储，JWT + HttpOnly Cookie 鉴权。

## 快速事实

| 项 | 内容 |
|---|---|
| 入口 | `app.ts`（Express 配置）、`bin/www.ts`（HTTP 服务） |
| 端口 | `process.env.PORT || '8090'` |
| 配置 | 外部目录 `../config`（`config.js`、`dbConfig.js`），可用 `CONFIG_DIR` 覆盖；仓库不含配置 |
| 启动 | `npm run start`（nodemon + tsx） |
| 测试 | `npm test`（tsc 编译到 `.test-dist/` + node:test + supertest，无需真实数据库） |
| 构建 | `npm run build`（clean + `tsc -p tsconfig.build.json` + gulp 复制 `public/` 与 `package*.json` 到 `dist/`，不打包 `tests/`） |
| 类型 | TypeScript 7、`strict: true`、`NodeNext`（输出 CommonJS），`src/types/db.ts` 定义数据行类型 |

## 文档导航

- [architecture.md](./architecture.md) — 分层架构、请求链路、数据访问与工具层
- [api.md](./api.md) — 全部接口、鉴权要求、参数与响应要点
- [auth-security.md](./auth-security.md) — 登录、Token/Cookie 刷新、权限、密码与 CORS
- [data-model.md](./data-model.md) — 表结构、状态值与数据约定
- [conventions.md](./conventions.md) — 编码约定、构建测试与易错点

## 核心约束

- 外部配置不得修改，不得将密钥/密码/token 写入仓库或文档。
- 除非用户明确要求，不修改全局 CORS 通配符行为。
- 保持已有返回格式与 token 验证行为一致。
