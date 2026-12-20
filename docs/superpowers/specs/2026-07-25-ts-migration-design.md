# TypeScript 迁移设计文档

## 目标

将整个 `my-blog-server` 项目从 JavaScript 全量迁移到 TypeScript，并保持现有命令语义：

- `npm run start` 继续用于开发启动，使用热重载运行 TypeScript 源码
- `npm run build` 继续用于生成发布产物，输出到 `dist/`

## 当前项目现状

- 入口文件：`app.js`、`bin/www`
- 构建命令：`npm run build` 当前执行 `gulp build`，仅拷贝文件到 `dist/`
- 运行命令：`npm run start` 当前执行 `nodemon ./bin/www`
- 代码库为纯 JavaScript，无 TypeScript 配置文件、无 `.ts` 源文件
- `src/` 按路由、控制器、服务、模型、工具分层组织

## 迁移方案

### 1. 使用 `ts-node` + `nodemon` 做开发启动

保留 `npm run start`，改为：

- `nodemon --watch src --watch bin --ext ts,js --exec ts-node ./bin/www.ts`

这样可以：
- 直接运行 TypeScript 源码
- 保持开发快速迭代体验
- 避免每次启动前手动编译

### 2. 使用 `tsc` 生成产物并保留 `build` 语义

修改 `npm run build` 为：

- `npm run clean && tsc`

或保留 `gulp build`，但让它先运行 `tsc`，然后再拷贝产物到 `dist/`。

产物目录结构建议：

- `dist/bin/www.js`
- `dist/app.js`
- `dist/src/...`
- `dist/public/...`
- `dist/views/...`
- `dist/package.json`

### 3. 全量 TS 改造策略

- 将所有 `.js` 文件重命名为 `.ts`，包括 `app.js`, `bin/www`, `src/**/*.js`, `gulpfile.js`（可选）
- 添加 `tsconfig.json`，设置输出目录为 `dist`，启用 `esModuleInterop`、`resolveJsonModule`、`skipLibCheck`
- 修改 `package.json` 依赖：
  - 添加 `typescript`, `ts-node`, `ts-node-dev` 或 `nodemon` 配合 `ts-node`
  - 并发起必要的类型包：`@types/express`, `@types/node`, `@types/cookie-parser`, `@types/body-parser`, `@types/jsonwebtoken`, `@types/debug`, `@types/morgan`, `@types/mysql`, `@types/qiniu`, `@types/request`, `@types/uuid`
- 将 `require` 语句迁移为 `import` / `export` 语法
- 为关键对象和函数补充类型定义：
  - `express.Request`, `express.Response`, `NextFunction`
  - `MySQL` 连接池、查询函数返回类型
  - `resultHelper` 返回值类型
  - `token`/`encrypt` 工具函数参数与返回值类型
- 逐步完成源文件迁移：
  - 先迁移核心入口文件和通用工具
  - 再迁移路由和控制器
  - 然后迁移服务层、模型层、数据库助手
  - 最后迁移测试与附加配置文件

## 风险与注意事项

- `mysql` 模块旧版类型声明不完善，可能需要手动补充接口类型
- 部分工具函数当前返回 `any`，需先定义最小类型再逐步收紧
- 可能存在 `require('../../../config/config')` 这种相对路径，需同步检查 `tsconfig.paths` 或调整引用
- `gulpfile.js` 可以保留为 JS，若改为 TS 需额外配置 `ts-node/register` 或 `gulpfile.ts`

## 迁移步骤建议

1. 添加 `tsconfig.json` 和 `tsconfig.build.json`（可选）
2. 安装 TypeScript 相关依赖和类型包
3. 修改 `package.json` 脚本
4. 迁移入口文件 `app.js` 和 `bin/www`
5. 重命名 `src/` 中的 JS 文件为 `.ts`
6. 将 `require`/`module.exports` 改为 `import`/`export`
7. 补齐类型声明与接口
8. 运行 `npm run start` 验证开发启动
9. 运行 `npm run build` 验证产物构建

## 成功标准

- `npm run start` 能使用 TypeScript 源码启动服务器并支持热重载
- `npm run build` 能生成 `dist/` 产物，包含编译后的 JS、静态资源和必要文件
- 项目源代码不再包含 `.js` 业务文件，全部迁移为 `.ts`
- 现有路由和功能行为保持一致
