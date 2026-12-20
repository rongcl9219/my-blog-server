# 验证与工程规则

## 代码与依赖

- TypeScript 开启 `strict: true`，`module`/`moduleResolution` 为 `NodeNext`（package 未设 `type: module`，产物为 CommonJS）；避免 `any`，新函数/新字段补齐类型。
- TypeScript 7 不再提供旧编译器 API，`ts-node` 不兼容，开发运行使用 `tsx`；测试由 `tsc -p tsconfig.test.json` 编译到 `.test-dist/` 后运行（该目录已忽略）。
- `uuid` 必须命名导入：`import { v1 as uuidV1 } from 'uuid'`，禁止默认导入。
- `qiniu` 的 zone 通过 `new qiniu.conf.Config({ zone: qiniu.zone.Zone_z2 })` 传入，不读取实例 `zone` 属性；mock 时自行补全方法参数类型。
- 不随意新增依赖；升级依赖需确认与 CommonJS、Node 版本、现有测试兼容，并检查 `npm audit`。

## 测试

- 测试使用 `node:test` + `supertest`；数据库与七牛通过 `t.mock.method` 模拟，测试不得依赖真实 MySQL/网络。
- `t.mock.method` 需要可写导出对象；不要改用 esbuild 类 ESM 运行器直接跑测试，以免模块命名空间只读导致 mock 失败。
- 修改接口/模型/工具行为时，同步新增或更新对应测试断言；不能只改实现不改测试。
- 断言过滤条件时区分 select 字段与 where 子句（例如 `is_delete` 同时出现在查询列里）。
- 常用命令：
  - `npx tsc --noEmit` — 类型检查
  - `npm test` — 全量测试
  - `npm run build` — 涉及入口、构建脚本、依赖或静态资源时验证

## 构建与配置

- 开发运行：`npm run start`（nodemon + tsx 运行 `bin/www.ts`）。
- 构建：`npm run clean && tsc && gulp build`，产物到 `dist/`（含 `public/`、`package*.json`）；`dist/` 不入库。
- 配置路径：优先 `CONFIG_DIR`，否则向上查找与项目根目录同级的 `config/config.js` 与 `config/dbConfig.js`；测试与本地运行若缺配置不要写死到仓库。
- 完成前必须实际运行验证命令并依据输出汇报，不要仅凭代码推断“已通过”。
