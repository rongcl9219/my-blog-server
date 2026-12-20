# 七牛云时间戳防盗链 实现计划

> **面向 AI 代理的工作者：** 必需子技能：使用 subagent-driven-development（推荐）或 executing-plans 逐任务实现此计划。步骤使用复选框（`- [ ]`）语法来跟踪进度。

**目标：** 让服务端生成的所有七牛访问 URL 都带 12 小时有效的时间戳防盗链签名（`sign` + `t`）。

**架构：** 在 `src/config.ts` 声明三个七牛防盗链配置字段并在外部 `../config/config.js` 填值；在 `src/utils/qiniu.ts` 新增纯函数 `buildSignedFileUrl`，由 `getFileUrl` 统一编码路径并签名，所有业务 service 与 `uploadFile` 自动生效。

**技术栈：** Node.js + TypeScript（strict，CommonJS）、`crypto` MD5、内置 `node:test` + `ts-node`、七牛 CDN 时间戳防盗链算法。

**规格：** `docs/superpowers/specs/2026-12-20-qiniu-antileech-design.md`

## 全局约束

- 主 KEY、备用 KEY 只写入仓库外的 `../config/config.js`，禁止出现在仓库代码、测试、文档、计划或提交信息中。
- 主 KEY 必填，不实现“未配置主 KEY”的降级分支。
- URL 有效期默认 `43200` 秒（12 小时），通过 `ANTILEECH_EXPIRE_SECONDS` 配置。
- 签名规则：`T` 为过期时刻的 Unix 秒的小写十六进制；`encodedPath` 为 UTF-8 百分号编码且保留 `/` 的路径；`SIGN = md5(主KEY + encodedPath + T)` 小写十六进制；查询参数为 `?sign=<SIGN>&t=<T>`。
- `getFileUrl` 生成的所有 URL（含非图片附件、缩略图后缀）一律签名；空 key 返回 `''`。
- 外部 `../config` 目录本次已获用户授权修改，只改 `config.js` 的 `QI_NIU` 配置块。
- 不改前台/管理后台代码、数据库结构、接口返回结构，不新增 npm 依赖。

## 审查重点（Review Focus）

- 中文、空格或其他特殊字符的 key / 附件文件名：编码后的 path 必须与参与签名的 path 完全一致，否则 CDN 返回 403。
- 过期时间必须用十六进制表示（`55bb9b80` 而不是 `1438358400`），用错会让 CDN 当成超长有效期导致防盗链失效。
- 缩略图后缀（`-articleCover.webp`）与附件后缀（`-attname=...`）属于 path，必须参与签名，否则带后缀的 URL 会 403。
- 过期时间必须等于“当前 Unix 秒 + 配置的 `ANTILEECH_EXPIRE_SECONDS`”，且改动配置能生效，避免过期过早或永不过期。
- `uploadFile` 返回的 `url` 必须同样带签名（否则管理后台上传后预览 403）；域名末尾带 `/` 时不能拼出 `//` 路径。

---

### 任务 1：七牛 URL 时间戳签名实现

**文件：**
- 修改：`src/config.ts`（`AppConfig.QI_NIU` 增加三个必填字段）
- 修改：`src/utils/qiniu.ts`（新增并导出 `buildSignedFileUrl`，改造 `getFileUrl`）
- 修改：`tests/qiniu.test.ts`
- 修改：`tests/config.test.ts`
- 修改：仓库外 `../config/config.js`（仅此任务第一步使用对话中提供的真实密钥，不提交）

- [ ] **步骤 1：补齐外部配置与配置类型**

在 `../config/config.js` 的 `QI_NIU` 对象中新增三个字段（两个 KEY 使用用户在对话中提供的值，执行者不得把它们写进仓库文件）：

```js
ANTILEECH_PRIMARY_KEY: '<主 KEY>',
ANTILEECH_BACKUP_KEY: '<备用 KEY>',
ANTILEECH_EXPIRE_SECONDS: 43200, // 12 小时
```

若由子代理执行，此步骤由主会话先完成，子代理只做只读确认。

在 `src/config.ts` 的 `AppConfig.QI_NIU` 中新增：

```ts
ANTILEECH_PRIMARY_KEY: string;
ANTILEECH_BACKUP_KEY: string;
ANTILEECH_EXPIRE_SECONDS: number;
```

在 `tests/config.test.ts` 的临时 `config.js` 夹具的 `QI_NIU` 中补：

```js
ANTILEECH_PRIMARY_KEY: 'test-primary-key',
ANTILEECH_BACKUP_KEY: 'test-backup-key',
ANTILEECH_EXPIRE_SECONDS: 43200
```

并在该测试的断言区新增对被加载配置字段的校验（主 KEY 为 `'test-primary-key'`、备用 KEY 为 `'test-backup-key'`、有效期 `43200`）。

运行：`node -r ts-node/register --test tests/config.test.ts`
预期：PASS。

- [ ] **步骤 2：更新并新增失败的测试（`tests/qiniu.test.ts`）**

引入 `crypto` 与 `buildSignedFileUrl`，新增测试内辅助函数：

```ts
const md5hex = (value: string): string =>
    crypto.createHash('md5').update(value).digest('hex');
```

删除 `mockPublicDownloadUrl` 及对 `BucketManager.publicDownloadUrl` 的 mock 与调用断言（`getFileUrl` 不再使用它）。

新增/改写以下测试（使用 `t.mock.timers.enable({ apis: ['Date'], now: NOW_MS })` 固定时间，`NOW_MS` 为任意固定毫秒时间戳）：

1. `buildSignedFileUrl` 官方示例向量：

```ts
const url = buildSignedFileUrl(
    'http://xxx.yyy.com',
    '/DIR1/中文/vodfile.mp4',
    '9388f4ba63b89bba5b9b84aa70a92eaac099d39b',
    1438358400
);
assert.equal(
    url,
    'http://xxx.yyy.com/DIR1/%E4%B8%AD%E6%96%87/vodfile.mp4?sign=b4b7f94dd7817ce0283b5491861c3936&t=55bb9b80'
);
```

2. `buildSignedFileUrl` 域名末尾带 `/`（如 `https://cdn.test/`）时结果与不带 `/` 相同，不出现 `//`。
3. `getFileUrl(null/undefined/'', ...)` 仍返回 `''`。
4. `getFileUrl` 非图片附件：`key='docs/a.pdf'`、`fName='报告 2024.pdf'`，断言等于 `expectedSignedUrl('/docs/a.pdf-attname%3D%E6%8A%A5%E5%91%8A%202024.pdf', NOW_MS)`，其中测试辅助函数按规格独立计算：

```ts
const expectedSignedUrl = (encodedPath: string, nowMs: number): string => {
    const t = (Math.floor(nowMs / 1000) + QI_NIU.ANTILEECH_EXPIRE_SECONDS).toString(16);
    const sign = md5hex(QI_NIU.ANTILEECH_PRIMARY_KEY + encodedPath + t);
    return `${QI_NIU.PUBLIC_BUCKET_DOMAIN.replace(/\/+$/, '')}${encodedPath}?sign=${sign}&t=${t}`;
};
```

5. `getFileUrl` 图片：空/空白/未知缩略图时路径无后缀；命中 `QI_NIU.THUMBNAIL` 时路径含 `-<缩略图值>`（如 `encodeURIComponent` 段拼接后的路径），两者都带正确签名。
6. `getFileUrl` 含中文和空格的 key（如 `'图片/封面 1.png'`）编码路径为 `/%E5%9B%BE%E7%89%87/%E5%B0%81%E9%9D%A2%201.png` 并签名一致。
7. `uploadFile` 图片与非图片成功用例：不再断言 `publicDownloadUrl` 调用；改为在固定时间下断言 `result.url`：图片用例等于 `expectedSignedUrl('/' + captured.key, NOW_MS)`；附件用例中 `getFileUrl` 收到的文件名来自响应体 `fprefix + ext`（`files/doc` + `.txt`），因此等于 `expectedSignedUrl('/' + captured.key + '-attname%3Dfiles/doc.txt', NOW_MS)`。

- [ ] **步骤 3：运行测试验证失败**

运行：`node -r ts-node/register --test tests/qiniu.test.ts`
预期：FAIL，`buildSignedFileUrl` 未导出或 `getFileUrl` 返回值缺少 `sign`/`t`。

- [ ] **步骤 4：在 `src/utils/qiniu.ts` 中实现签名**

新增并用 `export` 导出以下纯函数，`getFileUrl` 改为调用它：

```ts
export const buildSignedFileUrl = (
    domain: string,
    rawPath: string,
    key: string,
    expireAtSeconds: number
): string => { ... }
```

实现约定：

- `encodedPath = rawPath.split('/').map(encodeURIComponent).join('/')`（保留 `/`，其余按段做 UTF-8 百分号编码）。
- `t = expireAtSeconds.toString(16)`。
- `sign = crypto.createHash('md5').update(key + encodedPath + t).digest('hex')`。
- 返回 `${domain.replace(/\/+$/, '')}${encodedPath}?sign=${sign}&t=${t}`。

改造 `getFileUrl`：

- key 为空返回 `''`。
- 组装原始路径 `'/' + key + suffix`：
  - 图片：`thumbnail.trim()` 非空且 `QI_NIU.THUMBNAIL[thumbnail.toUpperCase()]` 命中时 `suffix = '-' + 值`，否则 `''`；
  - 非图片：`suffix = '-attname=' + fName`（不再调用 `encodeURI`，由路径统一编码）。
- 调用 `buildSignedFileUrl(QI_NIU.PUBLIC_BUCKET_DOMAIN, rawPath, QI_NIU.ANTILEECH_PRIMARY_KEY, Math.floor(Date.now() / 1000) + QI_NIU.ANTILEECH_EXPIRE_SECONDS)`。
- 删除 `getFileUrl` 对 `bucketManager.publicDownloadUrl` 的依赖；`bucketManager` 保留给 `deleteFiles` 使用。`uploadFile` 代码无需修改。

- [ ] **步骤 5：运行类型检查与全量测试验证通过**

运行：`npx tsc --noEmit`
预期：无错误。

运行：`npm test`
预期：全部测试 PASS。

- [ ] **步骤 6：Commit**

只暂存仓库内文件（确认不含外部配置与任何密钥）：

```bash
git add src/config.ts src/utils/qiniu.ts tests/qiniu.test.ts tests/config.test.ts
git commit -m "feat(qiniu): 为七牛访问链接添加时间戳防盗链签名"
```

---

### 任务 2：同步项目文档

**文件：**
- 修改：`.ai/wiki/architecture.md`
- 修改：`.ai/wiki/data-model.md`
- 修改：`README.md`
- 修改：`AGENTS.md`
- 新增（已存在则纳入提交）：`docs/superpowers/specs/2026-12-20-qiniu-antileech-design.md`、`docs/superpowers/plans/2026-12-20-qiniu-antileech-plan.md`

- [ ] **步骤 1：更新文档说明（只写字段名与算法，不写密钥值）**

- `.ai/wiki/architecture.md` 的“七牛云工具”一节：更新 `getFileUrl` 说明——返回带时间戳防盗链签名的 URL（`sign` + `t`，有效期取 `QI_NIU.ANTILEECH_EXPIRE_SECONDS`），图片缩略图后缀与 `-attname` 附件后缀都编码进 path 并参与签名，非图片附件同样签名；签名使用 `QI_NIU.ANTILEECH_PRIMARY_KEY`，`ANTILEECH_BACKUP_KEY` 仅存入配置供轮换。
- `.ai/wiki/data-model.md` 约定与注意最后一条：改为“七牛访问 URL 由 `getFileUrl(key, true, '', thumbnail)` 生成并带时间戳防盗链签名，空 key 返回 `''`”。
- `README.md` 配置一节：在 `../config/config.js` 说明后补充 `QI_NIU` 需包含 `ANTILEECH_PRIMARY_KEY`、`ANTILEECH_BACKUP_KEY`、`ANTILEECH_EXPIRE_SECONDS`（单位秒，如 12 小时为 43200），且七牛 CDN 控制台需配置相同主/备 KEY 并开启时间戳防盗链。
- `AGENTS.md` 的项目约定或重要实现模式中补充一句：七牛访问 URL 统一经 `getFileUrl` 生成并带时间戳防盗链签名，配置项只从外部 `config.js` 读取，密钥不得入库。

- [ ] **步骤 2：回归验证**

运行：`npx tsc --noEmit`
预期：无错误。

运行：`npm test`
预期：全部测试 PASS。

- [ ] **步骤 3：Commit**

```bash
git add .ai/wiki/architecture.md .ai/wiki/data-model.md README.md AGENTS.md docs/superpowers/specs/2026-12-20-qiniu-antileech-design.md docs/superpowers/plans/2026-12-20-qiniu-antileech-plan.md
git commit -m "docs: 补充七牛时间戳防盗链说明"
```
