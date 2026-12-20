# 鉴权与安全

## 登录与 Token

- 登录成功：签发 accessToken（JWT，有效期 `TIME.MINUTE * 30`）与 refreshToken（JWT，有效期 `TIME.DAY`），返回 `{ accessToken, refreshToken, exp }`，同时设置 Cookie：
  - 名称 `ak`，值为 accessToken；`HttpOnly`、`SameSite=Lax`、`Secure`（仅 `NODE_ENV === 'production'`）、`maxAge = TIME.DAY * 1000`。
- 数据库 `user.access_token` / `refresh_token` 存的是 `HMAC-SHA256(token, TOKEN_KEY)` 十六进制值（`encryptToken`）。
- refreshToken payload 内嵌 `accessToken` 的 HMAC 值，用于绑定当前 accessToken。
- `verifyToken(accessToken)`：校验 JWT 签名与 payload → 查库确认 `status === 0` 且库中 `accessToken` 哈希与当前 token 哈希一致 → 返回带 `userType/status` 的 payload；否则 reject。
- `checkRefreshToken(accessToken, refreshToken)`：要求 `Authorization` 形如 `Bearer <refreshToken>`；校验 refreshToken JWT、payload 内 `accessToken` 哈希与当前 Cookie 中的 accessToken 一致、库中 refreshToken 哈希一致且 `status === 0`。
- 刷新成功会生成新一对 token、覆盖数据库哈希并重设 Cookie `ak`。

## 中间件规则（`app.ts`）

- `/admin`、`/admin/*`、`/getUploadToken`：必须有 Cookie `ak`，`verifyToken` 通过且 `userType === 2`，结果写入 `req.data`。
- `/refreshToken`：走 `checkRefreshToken(cookie ak, Authorization header)`，结果写入 `req.data`。
- `/getArticleList`、`/getArticleInfo`、`/getContent`：可选鉴权；无 Cookie 或校验失败继续匿名处理；有效管理员设置 `req.data`。
- 其他路径直接放行（含 `/login`、`/loginOut`、`/initAdmin`、评论与公开查询）；`/loginOut` 优先使用合法 `Authorization: Bearer <accessToken>`，缺失时回退使用 Cookie `ak` 清理数据库 token。
- 鉴权路径判断前统一转小写并去除末尾斜杠，与 Express 默认大小写不敏感、忽略尾斜杠的路由规则一致，避免 `/ADMIN/*`、`/getUploadToken/` 等变体绕过中间件。
- 鉴权失败统一返回 `{ code: -4001, msg: '无效的token' }`（HTTP 200）。

## 密码

- 存储格式：`scrypt$<hex>`，scrypt 参数 `N=16384, r=8, p=1, keylen=64`；`salt` 为 16 字节随机 hex。
- `passwordEqual` 兼容旧版 `md5(password + salt)` 哈希（无 `scrypt$` 前缀），使用 `timingSafeEqual` 比较。
- 登录成功时若检测到旧版 MD5 哈希，会自动重算为 scrypt 并更新数据库。
- 登录失败限制：`user.loginTime` 记录连续失败次数；达到 10 次后写 `allow_login_date = now + 10 分钟`，锁定期内拒绝登录；`status !== 0` 返回“账号已被禁用”；账号不存在与密码错误提示一致（防枚举）。
- 修改密码需验证旧密码；新密码为 scrypt 重新哈希。

## 初始化管理员

- `POST /initAdmin` 仅在不存在 `userType === 2` 用户时创建 `admin`，密码来自配置 `DEFAULT_PASSWORD`。
- 保护方式：若环境变量 `INIT_ADMIN_TOKEN` 非空，要求请求头 `x-init-token` 常量时间相等；否则仅允许回环 IP（`127.0.0.1`/`::1`，去掉 `::ffff:` 前缀），且拒绝带 `x-forwarded-for` / `forwarded` 的请求。
- 已初始化时返回失败（“管理员已初始化”）。

## CORS 与错误处理

- 环境变量 `ALLOWED_ORIGINS`（逗号分隔）：命中请求 `Origin` 时回显该 Origin、设置 `Vary: Origin` 并启用 `Access-Control-Allow-Credentials: true`；否则 `Access-Control-Allow-Origin: *`（不带 credentials）。
- 允许头：`Content-Type, Authorization`；允许方法：`DELETE,PUT,POST,GET,OPTIONS`；`OPTIONS` 直接返回 200。
- 请求体上限 `2mb`；超限返回 `{ code: 413, msg: '请求体过大' }`。
- 未匹配路由返回 `{ code: 404, msg: '接口不存在' }`；未捕获异常返回 `{ code: err.status || 500, msg: '服务器内部错误' }`。
