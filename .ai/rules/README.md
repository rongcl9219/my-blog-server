# AI 规则索引

本目录是 `my-blog-server` 的项目级 AI 行为规则，修改代码前先阅读相关规则；背景知识查 `../wiki/`。

## 规则文件

- [core.md](./core.md) — 最高优先级约束、禁止事项、工作流程
- [architecture.md](./architecture.md) — 分层职责、新增/修改接口的固定做法
- [api-security.md](./api-security.md) — 鉴权、响应格式、参数校验、安全边界
- [database.md](./database.md) — SQL 规范、类型、文章/评论/配置业务规则
- [verification.md](./verification.md) — TypeScript、依赖、测试与构建要求

## 优先级

1. 用户当前明确指令
2. 本目录规则
3. `AGENTS.md` 与 `../wiki/`
4. 既有代码实现

规则与代码冲突时，先核对代码事实并向用户说明，不要默默沿用过期描述。
