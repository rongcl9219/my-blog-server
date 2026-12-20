# TypeScript 迁移实现计划

## 目标

将 `my-blog-server` 完整迁移到 TypeScript，并保持：

- `npm run start` 用于开发启动，支持热重载运行 TypeScript 源码
- `npm run build` 用于构建生产产物，输出到 `dist/`

## 实现步骤

### 1. 初始化 TypeScript 环境

- 在项目根目录创建 `tsconfig.json`
- 安装开发依赖：
  - `typescript`
  - `ts-node`
  - `nodemon`
  - `@types/node`
  - `@types/express`
  - `@types/cookie-parser`
  - `@types/body-parser`
  - `@types/jsonwebtoken`
  - `@types/debug`
  - `@types/morgan`
  - `@types/mysql`
  - `@types/qiniu`
  - `@types/request`
  - `@types/uuid`
- 评估是否需要 `ts-node-dev`；本计划优先使用已有 `nodemon`。

### 2. 修改 `package.json` 脚本

- `start` 改为 `nodemon --watch src --watch bin --ext ts,js --exec ts-node ./bin/www.ts`
- `build` 改为 `npm run clean && tsc`
- 添加 `clean` 脚本（如果需要）：`rimraf dist` 或 `rm -rf dist`
- 由于 `build` 后需要拷贝静态和其他文件，保留/扩展现有 `gulp build` 逻辑或新增 `copy-assets` 脚本。

### 3. 创建 `tsconfig.json`

- 设置 `compilerOptions`：
  - `target`: `ES2020` 或 `ES2021`
  - `module`: `CommonJS`
  - `outDir`: `dist`
  - `rootDir`: `.`
  - `esModuleInterop`: `true`
  - `resolveJsonModule`: `true`
  - `skipLibCheck`: `true`
  - `strict`: `false`（迁移初期可选，再逐步收紧）
  - `moduleResolution`: `node`
  - `allowJs`: `false`
  - `noEmitOnError`: `true`
- 视情况添加 `include` 和 `exclude`。

### 4. 迁移入口与配置文件

- 将 `app.js` 重命名为 `app.ts`
- 将 `bin/www` 重命名为 `bin/www.ts`
- 修改 `bin/www.ts` 引用 `app.ts`
- 检查是否有其他根 JS 文件需要迁移（如 `gulpfile.js` 可先保留 JS）

### 5. 重命名源文件并转换语法

- 将 `src/**/*.js` 全部重命名为 `src/**/*.ts`
- 将 `require()` / `module.exports` 改为 `import` / `export`
- 对 `src/utils/*.js`, `src/controllers/*.js`, `src/services/*.js`, `src/models/*.js`, `src/db/*.js` 等逐步改造

### 6. 补充类型定义

- 为常见 Express 处理器显式声明类型：
  - `Request`, `Response`, `NextFunction`
- 为 `resultHelper` 提取接口类型：
  - `SuccessResult`, `FailResult`, `ReturnResult`, `ModelResult`
- 为 MySQL 查询方法、连接池、数据库字段等补类型
- 为 token/加密/上传工具函数添加参数/返回类型
- 对 `src/db/dataBase/*.ts` 的表字段函数返回类型进行补充
- 如必要，先使用轻量 `any` 或 `unknown`，然后逐步收紧

### 7. 保持构建输出行为

- 选择一个产物构建方式：
  - 直接 `tsc` 生成 `dist/`，再用 `gulp` 拷贝静态资源；或
  - 保留 `gulp build`，让其作为 `dist` 产物整理工具
- 如果继续使用 `gulp build`：
  - 将 `gulpfile.js` 修改为同时拷贝 `dist/bin`, `dist/public`, `dist/views`, `dist/package.json`
  - 确保 `dist/src` 中保留编译后的 JS
- 最终目标：`dist/` 包含可运行的服务入口和静态资源

### 8. 验证与调整

- 运行 `npm run start`，验证开发服务是否正常启动
- 运行 `npm run build`，验证 `dist/` 产物是否生成
- 检查 `dist/bin/www.js` 是否可执行，并确认静态资源复制正确
- 修复 TypeScript 编译错误

### 9. 清理与优化

- 逐步启用更严格 TypeScript 选项（如 `strict`, `noImplicitAny`）
- 如果 `gulpfile.js` 仍然是 JS，可考虑后续迁移为 `gulpfile.ts`
- 更新 `README.md`，记录新的启动与构建命令

## 验收标准

- `npm run start` 能正常启动服务并运行 TS 源码
- `npm run build` 能生成完整的 `dist/` 目录
- 所有业务源文件已迁移为 `.ts`
- 路由、认证、数据库功能行为与现有 JS 项目一致
