# 数据模型

建表脚本：`table_sql.sql`。数据库行类型见 `src/types/db.ts`，模型层通过 `queryFieldFormat` 将 `snake_case` 列别名转为 `camelCase`。

## 表一览

### `user`
主键 `user_id`（varchar 50，`uuid()` 生成 32 位 hex）。
关键列：`user_name`、`user_type`（1 普通用户 / 2 管理员）、`password`、`salt`、`access_token`、`refresh_token`（均存 hash）、`email`、`avatar`、`signature`、`login_time`（连续登录失败次数）、`allow_login_date`、`last_login_date`、`create_date`、`status`（0 正常，非 0 禁用）。

### `sys_class`
主键 `class_id`（自增 int）。列：`class_code`、`class_name`、`class_type`、`class_desc`、`create_date`。

### `sys_tag`
主键 `tag_id`（自增 int）。列：`tag_code`、`tag_name`、`class_type`（所属分类 id，逻辑关联 `sys_class`）、`tag_desc`、`create_date`。

### `article`
主键 `article_id`（varchar 50，uuid）。
关键列：`article_title`、`article_subtitle`、`article_keyword`、`article_info`、`article_content`、`article_cover`（七牛 key）、`class_type`（分类 id，逗号分隔多个）、`tag_type`（标签 id，逗号分隔多个）、`is_publish`（0 未发布 / 1 已发布）、`hits`、`discuss_num`、`create_user`、`create_username`、`update_date`、`create_date`、`is_delete`（0 未删除 / 1 已删除，软删）。

文章列表 `articleStatus` 语义：`0` 全部（含已删除）、`1` 已发布（默认公开，且 `is_delete=0`）、`2` 未发布、`3` 已删除。

### `comment`
主键 `comment_id`（自增 int）。
列：`user_name`、`article_id`、`parent_comment_id`、`parent_comment_user_name`、`reply_comment_id`、`reply_comment_user_name`、`comment_level`（1 一级 / 2 二级）、`content`、`praise_num`、`status`（1 有效 / 2 未生效）、`is_delete`、`create_date`。
查询条件固定为 `is_delete=0 and status=1`；服务层将 `comment_level=1` 作为父节点并挂载同 `parent_comment_id` 的子评论。

### `web_info`
键值表：`param_key`（主键）、`param_value`。
允许 key：`WEB_TITLE`、`WEB_USER`、`WEB_DESC`、`WEB_AVATAR`、`WEB_BANNER`、`GITHUB_LINK`、`PERSONAL_DESC`、`MOTTO`。
`WEB_AVATAR` / `WEB_BANNER` 存七牛 key，读取时包装为 `{ url, key }`（缩略图分别为 `avatar` / `zipImage`）。

## 约定与注意

- 无数据库外键，关联关系均在业务层维护。
- 分类/标签删除为物理删除（`deleteClass`/`deleteTag`），文章删除为软删除。
- 文章 `updatePublish`：发布时若原为软删会先恢复；取消发布只改 `is_publish=0`。
- `web_info` 查询使用原始列名（未转驼峰），类型为 `WebInfoRow`。
- 七牛访问 URL 由 `getFileUrl(key, true, '', thumbnail)` 生成并带时间戳防盗链签名，空 key 返回 `''`。
