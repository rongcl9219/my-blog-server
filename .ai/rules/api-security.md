# 接口与安全规则

## 鉴权边界

- Cookie `ak` 保存 accessToken（HttpOnly、SameSite=Lax，生产环境 Secure）。
- 以下路径必须通过管理员校验（有效 token + 数据库状态正常 + `userType === 2`）：
  - `/admin`、`/admin/*`
  - `/getUploadToken`
- `/refreshToken` 使用 Cookie `ak` + `Authorization: Bearer <refreshToken>`，走 `checkRefreshToken`。
- `/getArticleList`、`/getArticleInfo`、`/getContent` 为可选管理员鉴权：仅有效管理员设置 `req.data`；匿名/普通用户按公开范围处理。
- 新增管理接口必须挂在 `/admin` 下；不要通过 query/body 判断管理员身份。
- 鉴权中间件的路径判断需先转小写并去除末尾斜杠，避免与 Express 大小写不敏感、忽略尾斜杠的路由匹配产生绕过。
- 修改鉴权逻辑时保持“失败返回 `{ code: -4001, msg: '无效的token' }`”的既有行为。

## Token 与密码

- accessToken 有效期 `TIME.MINUTE * 30`，refreshToken 有效期 `TIME.DAY`；数据库只存 `encryptToken(token)`（HMAC-SHA256）哈希。
- 校验 token 必须同时检查 JWT、数据库状态 `status === 0` 与库中哈希匹配，不得只验 JWT。
- 密码使用 `encrypt(password)`（scrypt，`scrypt$` 前缀 + 随机 salt）；比较用 `passwordEqual`（兼容旧 MD5，登录成功自动升级）。
- 登录失败 10 次锁定 10 分钟；禁用账号（`status !== 0`）不可登录；账号不存在与密码错误使用相同提示，避免枚举。
- `/initAdmin` 仅在无管理员时可用；有 `INIT_ADMIN_TOKEN` 时必须校验 `x-init-token`，否则只允许回环地址且拒绝代理头。

## 参数校验

- 字符串必填用 `isNonEmptyString`；分页用 `parsePagination`（拒绝 0、负数、小数、数组、超上限）。
- 控制器校验请求参数，服务层对直接调用保持同样约束，避免绕过控制器写脏数据。
- 评论：`userName` ≤ 50、`content` ≤ 2000、`articleId` ≤ 64，`commentLevel` 仅 1/2（默认 1）。
- 上传凭证：`keys` 逗号分隔，1~50 个且每个 ≤ 255 字符。
- 网站信息：仅允许 `WEB_TITLE, WEB_USER, WEB_DESC, WEB_AVATAR, WEB_BANNER, GITHUB_LINK, PERSONAL_DESC, MOTTO`，value 必须为字符串且 ≤ 5000。
- 文章新增/编辑：`articleTitle/articleInfo/articleCover/classType/tagType` 非空；`articleSubtitle/articleKeyword` 必须为字符串。

## CORS 与请求限制

- 不擅自修改 `app.ts` 的 CORS 逻辑；`ALLOWED_ORIGINS` 为逗号分隔白名单。
- 请求体上限 `2mb`；超限返回 `{ code: 413, msg: '请求体过大' }`。
- 不要新增会泄露内部错误堆栈的响应；`asyncHandler` 与全局错误处理已统一兜底。
