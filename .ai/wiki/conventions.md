# 开发约定与易错点

## 编码约定

- 严格分层：路由只绑定控制器；控制器用 `asyncHandler` 包装、只做参数校验并转发 service；service 协调模型与工具，返回 `ServiceResult<T>`；model 只写 SQL 与返回数据。
- 响应工具：
  - 控制器：`successResult(data, msg)`、`failResult(msg, code, data)`、`returnResult(serviceResult)`。
  - 服务/模型：`success(data)`、`fail(msg, code, data)`，结构 `{ flag, data }` / `{ flag, msg, code, data }`。
  - 状态码常量见 `src/utils/statusCode.ts`：`SUCCESS=200`、`FAIL=-4000`、`TOKEN_INVALID=-4001`、`PARAMS_INVALID=-4002`、`NOT_FOUND=-4004`、`SYS_ERROR=-5000`。
- `asyncHandler` 捕获异常并 `console.error` 后返回 `failResult('error', SYS_ERROR)`；控制器内不要重复 try/catch。
- 参数校验工具：`isNonEmptyString`、`parsePagination`（正整数，默认最大 pageSize 100）。
- 所有 SQL 必须参数化；字段名通过 `src/db/dataBase/*` 辅助函数获取，输出别名用 `queryFieldFormat`，更新片段用 `updateFieldFormat`。
- 新增接口按 `routes -> controller -> service -> model` 全链路补齐，并在 `tests/` 补对应用例。

## 依赖与类型注意

- 项目产物为 CommonJS（`module`/`moduleResolution` 为 `NodeNext`，package 未设 `type: module`）：`uuid` 必须命名导入 `import { v1 as uuidV1 } from 'uuid'`，不要默认导入。
- Express 5 通配路由需使用具名通配符（如 `/{*splat}`），不能再写 `'*'`；`req.query` 默认使用简单解析器。
- `qiniu` 的 zone 通过 `new qiniu.conf.Config({ zone: qiniu.zone.Zone_z2 })` 传入，不要读取实例 `zone` 属性（类型声明缺失）；为其写测试时需自行补全 mock 方法参数类型（strict 模式）。
- `mysql2` 的 datetime 返回 `Date`，对外格式化用 `dateFormat`。
- `tsconfig.json` 包含 `tests/**/*`（用于类型检查），测试编译使用 `tsconfig.test.json` 输出到 `.test-dist/`，构建使用 `tsconfig.build.json` 只编译 `app.ts`、`bin/**/*`、`src/**/*`，不打包 `tests/`；`strict: true`、`noEmitOnError: true`。

## 构建与测试

- 开发：`npm run start`（nodemon 监听 `src`、`bin`，tsx 运行 `bin/www.ts`；TypeScript 7 不兼容 ts-node）。
- 类型检查：`npx tsc --noEmit`。
- 测试：`npm test` → `rimraf .test-dist && tsc -p tsconfig.test.json && node --test ".test-dist/tests/*.test.js"`；测试通过 mock 数据库/七牛运行，不需要真实数据库。
- 构建：`npm run build` → `rimraf dist` + `tsc -p tsconfig.build.json` + `gulp build`（复制 `public/`、`package.json`、`package-lock.json` 到 `dist/`），产物不含测试文件。

## 易错点

- 端口：代码默认 `PORT || '8090'`，README/AGENTS 的 90 已过时。
- `saveContent` 请求字段是 `articledContent`（保留拼写）。
- `updatePublish` 的 `isPublish` 参数是“当前状态”，服务层取反切换；`0` 会发布并恢复软删文章。
- 公开文章列表忽略 `articleStatus`，强制 `1`；仅管理员请求可指定 0~3，其中 `0` 为全部（含已删除）。
- `/getCurrentArticles` 挂在 `/admin` 下，需管理员鉴权。
- `/test` 路由虽存在但未在 `app.ts` 挂载。
- `getClass`（公开）直接 `successResult` 包装 service 返回的数组；`getWebInfo` 同样直接包装 `{ paramData }`。
- 外部 `../config` 目录是运行必需配置，修改/新增配置项前先确认部署环境；禁止提交任何密钥。
