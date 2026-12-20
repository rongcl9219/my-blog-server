# 七牛云时间戳防盗链设计

## 意图与原因

防止外站盗链消耗七牛流量，同时让图片等资源链接带上访问时效（默认 12 小时）。当前所有七牛访问地址都是不带时效的公开直链，任何站点拿到地址后可以长期直接引用。

## 目标

- 七牛访问 URL 全部带时间戳签名，有效期默认 12 小时，可通过配置调整。
- 覆盖所有经服务端生成的七牛 URL：文章封面、文章详情封面、用户头像、站点头像/横幅、上传接口返回的 `url`、`/getUploadToken` 返回的 `url`。
- 密钥轮换时可通过主/备 KEY 无缝切换。

## 非目标与反目标

- 不改前台/管理后台代码，不改接口返回结构，只改变 URL 字符串。
- 不改数据库存储方式，数据库仍只存文件 key。
- 不使用七牛私有空间下载凭证（`e` + `token`），不改空间访问属性。

## 约束

- 主 KEY、备用 KEY 属于密钥，只写入仓库外的 `../config/config.js`，不得写入仓库、文档或提交；设计文档与代码中只出现配置字段名。
- 项目规则规定不修改外部 `../config` 目录，是否由本次改动直接写入需用户确认。
- 七牛时间戳防盗链在 CDN 域名级别生效，开启后该域名下未签名请求一律返回 403，因此非图片附件的 URL 也必须签名。
- 签名算法必须与七牛官方文档一致（见 https://developer.qiniu.com/fusion/kb/1670/timestamp-hotlinking-prevention ）：
  - `path`：URL 路径部分，不含域名与查询串；
  - `url_encode(path)`：UTF-8 百分号编码，斜线 `/` 不编码；
  - `T`：过期时间的 Unix 时间戳，小写十六进制；
  - `SIGN = md5(key + url_encode(path) + T)`，小写十六进制；
  - 以查询参数 `sign=<SIGN>&t=<T>` 追加到 URL 末尾。

## 实现方案

### 方案一（采用）：在 `getFileUrl` 内统一生成带签名 URL

所有七牛 URL 都经过 `src/utils/qiniu.ts` 的 `getFileUrl`，在这里完成路径拼接、编码与签名。各业务 service 无需改动，不会漏签；签名逻辑集中，便于测试与后续调整有效期。

### 方案二（不采用）：各 service 返回前分别签名

调用点分散（文章、用户、站点信息、上传、上传凭证），以后新增接口容易漏签，且每个调用点都要重复处理编码与时间。

### 方案三（不采用）：只签图片，非图片附件保持原样

域名级防盗链开启后，未签名的附件 URL 会直接 403，无法满足"开启防盗链且附件可下载"。

### 方案四（不采用）：改用七牛私有空间下载凭证

同样能实现时效访问，但需要把空间改为私有，使用 AK/SK 生成 `e` + `token`，用不上用户提供的主/备 KEY，与需求不匹配。

## 具体设计

### 配置

`src/config.ts` 的 `QI_NIU` 类型新增必填字段，外部 `../config/config.js` 的 `QI_NIU` 同步新增：

- `ANTILEECH_PRIMARY_KEY`：主 KEY，用于签名；
- `ANTILEECH_BACKUP_KEY`：备用 KEY，仅保存在配置中供轮换使用，不参与签名；
- `ANTILEECH_EXPIRE_SECONDS`：URL 有效期（秒），默认使用 `43200`（12 小时）。

主 KEY 为必填配置，不存在未配置时的降级分支。

### 签名生成

`getFileUrl` 生成流程：

1. key 为空仍返回 `''`（不参与签名）。
2. 组装原始路径：`'/' + key`，并按现有规则追加后缀：
   - 图片：命中缩略图映射时追加 `-<缩略图值>`；
   - 非图片：追加 `-attname=<fName>`。
3. 对原始路径做统一路径编码：UTF-8 百分号编码且保留 `/`（等价于逐段 `encodeURIComponent` 再以 `/` 拼接，与七牛文档的 `url_encode` 一致）。缩略图后缀与附件文件名都属于 path，一起参与签名与访问。
4. `T = (floor(Date.now() / 1000) + ANTILEECH_EXPIRE_SECONDS).toString(16)`（小写）。
5. `sign = md5(ANTILEECH_PRIMARY_KEY + encodedPath + T)`（小写）。
6. 返回 `PUBLIC_BUCKET_DOMAIN（去掉末尾斜线） + encodedPath + '?sign=' + sign + '&t=' + T`。

说明：

- 附件下载地址中的 `-attname=...` 由原先 `encodeURI(fName)` 改为统一 path 编码，`=` 会编码为 `%3D`，与官方算法中的 `url_encode(path)` 保持一致；CDN 校验的是编码后的 path。
- 目前 `getFileUrl` 不产生查询串，直接使用 `?sign=...&t=...`；若未来路径已有查询串则用 `&` 追加。
- 时间基准为服务器时钟，`t` 为过期时刻，12 小时内有效，与访问方时区无关。
- 数据库只存 key，每次接口返回都会用当前时间重新签名；超过有效期的旧链接会返回 403，这是预期行为。

### 影响范围

`getFileUrl` 的现有调用方自动生效，无需改动：

- `src/services/article.service.ts`：文章列表封面、文章详情封面；
- `src/services/user.service.ts`：用户头像；
- `src/services/webInfo.service.ts`：站点头像、横幅；
- `src/services/common.service.ts`：`/getUploadToken` 返回的 `url`；
- `src/utils/qiniu.ts`：`uploadFile` 返回的 `url`。

### 留给建造者决定

- 签名辅助函数/编码函数的命名与拆分方式，是否需要独立导出的纯函数以便单测。
- 测试中固定时间的方式（如 mock 计时器或可注入当前时间）与具体用例组织。
- 配置文件若授权修改时，字段在 `QI_NIU` 中的书写顺序。

## 用户已定事项

- 防盗链用于防止外站盗链消耗流量。
- 有效期默认 12 小时，可通过配置调整。
- 所有图片 URL 都需要签名。
- 非图片附件因域名级防盗链也必须一起签名。
- 必须配置主 KEY，不处理"未配置主 KEY"的情况。

## 验证与文档同步

- `npx tsc --noEmit` 通过。
- `npm test` 通过：更新现有 `getFileUrl` / `uploadFile` 相关断言，补充签名字符串与过期时间（含官方文档示例向量和可控时间）用例。
- 同步更新 `.ai/wiki/architecture.md`、`.ai/wiki/data-model.md`、`README.md` 中七牛配置与 URL 生成说明（仅字段名与算法，不含密钥值）。
- 开启顺序：配置并上线带签名的服务端 → 七牛 CDN 控制台为域名填写相同的主/备 KEY → 用控制台校验框验证服务端生成的 URL → 开启时间戳防盗链开关。
