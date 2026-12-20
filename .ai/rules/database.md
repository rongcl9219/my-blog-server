# 数据库与业务规则

## SQL 与类型

- 所有值使用 `?` 参数化；字段名用 `src/db/dataBase/table_*.ts` 的静态方法获取。
- 查询别名用 `queryFieldFormat(field)` 生成 `snake_case as camelCase`，返回行类型与 `src/types/db.ts` 对齐。
- 事务统一用 `mysql.execTransaction([{ sql, values }])`（如 `web_info` 批量 upsert）。
- datetime 返回 `Date`，对外输出用 `dateFormat('yyyy-MM-dd hh:mm:ss', value)`。
- 无数据库外键；关联与一致性在服务层维护。

## 文章规则

- `articleStatus` 语义（仅管理员可指定）：
  - `0` 全部（含已删除，不附加 `is_delete`/`is_publish` 过滤）
  - `1` 已发布（`is_delete=0 and is_publish=1`）
  - `2` 未发布（`is_delete=0 and is_publish=0`）
  - `3` 已删除（`is_delete=1`）
- 公开/匿名访问强制 `articleStatus=1`；未知状态按已发布可见范围处理。
- 列表响应必须保留 `isDelete` 字段（模型查询 `is_delete as isDelete`，服务映射不得丢弃）。
- 删除为软删（`is_delete=1` 且 `is_publish=0`）；恢复改 `is_delete=0`。
- `updatePublish` 的 `isPublish` 入参是“当前状态”：`0 -> 发布(1)` 并自动恢复软删文章；`1 -> 取消发布(0)`。
- `class_type`/`tag_type` 为逗号分隔 id，按 `CONCAT(',',col,',') LIKE '%,id,%'` 匹配。
- 文章详情/内容公开访问仅允许 `is_delete=0 and is_publish=1`；管理员可查看未发布/已删除。

## 其他表规则

- 分类、标签删除为物理删除；标签 `class_type` 表示所属分类 id。
- 评论查询固定 `is_delete=0 and status=1`；服务层按 `comment_level=1` 作为父节点组装 `children`。
- `web_info` 为键值表（原始列名 `param_key/param_value`），保存前必须校验 key 白名单与长度。
- 用户 `access_token/refresh_token` 仅存哈希；密码只能存 scrypt 哈希。

## 七牛与文件

- 图片 URL 经 `getFileUrl(key, true, '', thumbnail)`；缩略图名：头像 `avatar`、横幅 `zipImage`、文章封面 `articleCover`。
- 非图片附件 URL 追加 `-attname=<encodeURI(fName)>`；key 为空返回空字符串。
- 测试中 mock 七牛 SDK，不发起真实上传/删除请求。
