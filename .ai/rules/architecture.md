# 架构规则

## 分层职责

- `app.ts`：Express 初始化、CORS、全局鉴权、路由挂载、404/异常处理。调整鉴权或跨域前先确认影响范围。
- `bin/www.ts`：HTTP 服务启动；端口取 `PORT`，默认 `8090`。
- `src/routes/`：只做路由绑定。
  - 公开接口放 `home/`；`home/index.ts` 会自动合并 `common/` 公共接口。
  - 管理接口放 `admin/`，挂载于 `/admin`。
- `src/controllers/`：参数校验 + 调用 service + 返回 `res.json(...)`；统一用 `asyncHandler` 包装，不重复 try/catch。
- `src/services/`：业务规则、多模型协调、输出格式化（日期、封面 URL、分类/标签映射）；返回 `Promise<ServiceResult<T>>`。
- `src/models/`：只负责 SQL 与数据读写；使用 `mysql.query / queryOne / queryCount / execTransaction`，异常向上抛出。
- `src/utils/`：优先复用已有工具，不新增重复实现。
- `src/types/db.ts`：数据库行/写入类型；改动查询返回字段时同步更新类型。
- `src/db/dataBase/`：表名/字段名辅助函数；写 SQL 时使用 `TableXxx.Xxx()`，不硬编码字段名。

## 新增接口清单

1. 路由：按公开/管理归属挂到 `home/`、`common/` 或 `admin/`。
2. 控制器：用 `asyncHandler`；校验必填/类型/长度；成功用 `successResult` 或 `returnResult`，失败用 `failResult`。
3. 服务：再次校验直接调用场景的入参；用 `success`/`fail` 返回；需要跨模型时在此协调。
4. 模型：参数化 SQL；查询列用 `queryFieldFormat` 生成驼峰别名；分页用 `parsePagination`（正整数，默认最大 100）。
5. 关联导出：必要时更新 `controllers/index.ts`、`services/index.ts`、`models/index.ts`。
6. 测试：补充 controller/service/model 或接口级测试；同步 `.ai/wiki/api.md`。

## 响应约定

- 控制器常规响应：`{ status, code, msg, data }`；成功 `code=200`。
- 服务/模型结果：`{ flag: true, data }` 或 `{ flag: false, msg, code, data }`。
- 状态码用 `src/utils/statusCode.ts` 常量：`SUCCESS=200`、`FAIL=-4000`、`TOKEN_INVALID=-4001`、`PARAMS_INVALID=-4002`、`NOT_FOUND=-4004`、`SYS_ERROR=-5000`。
- 鉴权失败、404、413 由 `app.ts` 直接返回 `{ code, msg }`，不要在其他层重复实现。
