# 接口清单

## 通用约定

- 常规响应：`{ status, code, msg, data }`；成功 `code=200`，失败 `code=-4002` 等（见 `src/utils/statusCode.ts`）。
- 鉴权/错误中间件响应：`{ code: -4001, msg: '无效的token' }`、404 `{ code: 404, msg: '接口不存在' }`、413 `{ code: 413, msg: '请求体过大' }`。
- 分页参数 `page`、`pageSize` 必须为正整数且 `pageSize <= 100`，否则返回 `-4002`。
- 鉴权级别：
  - `admin`：`/admin/*`、`/getUploadToken` 必须带有效管理员 Cookie `ak`（`userType === 2`）。
  - `admin?`：`/getArticleList`、`/getArticleInfo`、`/getContent`；带管理员 Cookie 时可见未发布文章，否则按公开范围。
  - `public`：其余接口。
  - `/refreshToken` 单独校验 Cookie `ak` + `Authorization: Bearer <refreshToken>`。

## 公开接口（挂载于 `/`）

| 方法 | 路径 | 鉴权 | 参数与行为 |
|---|---|---|---|
| POST | `/login` | public | body `username,password`；成功返回 token 并设置 Cookie `ak` |
| POST | `/loginOut` | public | 可选 `Authorization: Bearer <accessToken>`，缺失时回退读取 Cookie `ak`；失效数据库 token 并清 Cookie |
| POST | `/initAdmin` | public* | 无管理员时创建 `admin`（密码 `DEFAULT_PASSWORD`）；见 auth-security |
| GET | `/validCode` | public | 返回 `{ validCode: string[4] }`（验证码字符数组） |
| POST | `/refreshToken` | 特殊 | Cookie `ak` + `Authorization: Bearer <refreshToken>`；返回新 token 并更新 Cookie |
| POST | `/getUploadToken` | admin | body `keys`（逗号分隔，1~50 个，每个 ≤255 字符）、`thumbnail`；返回 `[{key,token,url}]` |
| GET | `/getWebInfo` | public | 返回 `{ paramData }`；`WEB_AVATAR`/`WEB_BANNER` 转为 `{url,key}` |
| GET | `/getAsideInfo` | public | 返回 `{ articleCount, classCount, tagCount, webInfo }` |
| GET | `/getComment` | public | query `articleId`；返回 `{ commentList, count }`，一级评论带 `children` 二级列表 |
| POST | `/addComment` | public | body `userName(≤50), content(≤2000), articleId(≤64)`；可选 `commentLevel`(1/2，默认 1)、`parentCommentId`、`parentCommentUserName`、`replyCommentId`、`replyCommentUserName` |
| GET | `/getTimeLine` | public | 已发布未删除文章按年分组：`{ list:[{year,list:[{articleId,articleTitle,month}]}], total }` |
| GET | `/getArticleList` | admin? | query `page=1&pageSize=10&query=&classType=&tagType=&articleStatus=0`；公开固定 `articleStatus=1`；管理员可用 `0`全部（含已删除）/`1`已发布/`2`未发布/`3`已删除；返回 `{articleList,pagination}`，每项含 `isDelete`（0/1）并附 `classTypeList`、`tagTypeList`，封面转为 URL |
| GET | `/getArticleInfo` | admin? | query `articleId`；返回文章详情、`articleCoverInfo:{key,url}`、`classTypeList`、`tagTypeList` |
| GET | `/getContent` | admin? | query `articleId`；返回 `{ articleId, articleContent }` |
| GET | `/getAllClass` | public | 返回全部分类选项（`classId,classCode,className,classType`） |
| GET | `/getClass` | public | 返回 `[{ classId, className, count }]`，`count` 为包含该分类的已发布文章数 |
| GET | `/getAllTag` | public | 返回全部标签 |

\* `/initAdmin` 受环境变量 `INIT_ADMIN_TOKEN` 或仅本机回环访问限制。

## 管理接口（挂载于 `/admin`，均需管理员 Cookie `ak`）

### 用户
| 方法 | 路径 | 参数 |
|---|---|---|
| GET | `/admin/getUserInfo` | 使用 `req.data.userId`；返回 `{userInfo, avatarUrl}` |
| POST | `/admin/updatePassword` | body `oldPass,newPass,checkPass`；`newPass === checkPass` 否则返回 `-4000` |
| POST | `/admin/updateUserInfo` | body `avatar,signature,email`（字符串，可空）；用户取 `req.data.userId` |

### 分类
| 方法 | 路径 | 参数 |
|---|---|---|
| GET | `/admin/getClassList` | query `page,pageSize` |
| POST | `/admin/newClass` | body `classCode,className,classType`(string/number),`classDesc` |
| POST | `/admin/updateClass` | body `classId` + 同上 |
| POST | `/admin/deleteClass` | body `classId`（物理删除） |
| GET | `/admin/getClassInfo` | query `classId` |

### 标签
| 方法 | 路径 | 参数 |
|---|---|---|
| GET | `/admin/getTagList` | query `page,pageSize` |
| POST | `/admin/newTag` | body `tagName,classType`(分类 id),`tagDesc` |
| POST | `/admin/updateTag` | body `tagId` + 同上 |
| POST | `/admin/deleteTag` | body `tagId`（物理删除） |
| GET | `/admin/getTagInfo` | query `tagId` |

### 网站信息
| 方法 | 路径 | 参数 |
|---|---|---|
| POST | `/admin/saveWebInfo` | body `paramObj`（普通对象）；key 仅允许 `WEB_TITLE,WEB_USER,WEB_DESC,WEB_AVATAR,WEB_BANNER,GITHUB_LINK,PERSONAL_DESC,MOTTO`，value 为字符串且 ≤5000；事务 upsert |

### 文章
| 方法 | 路径 | 参数与行为 |
|---|---|---|
| POST | `/admin/newArticle` | body `articleTitle,articleSubtitle,articleKeyword,articleInfo,articleCover,classType,tagType`；前四项等校验见下 |
| POST | `/admin/editArticle` | body `articleId` + 同上 |
| POST | `/admin/saveContent` | body `articleId,articledContent`（字段名拼写如此） |
| GET | `/admin/deleteArticle` | query `articleId`；软删 `is_delete=1` |
| GET | `/admin/recoverArticle` | query `articleId`；恢复 `is_delete=0` |
| GET | `/admin/updatePublish` | query `articleId,isPublish`；`isPublish` 传当前状态：`0` -> 发布(1)并恢复，`1` -> 取消发布(0) |
| GET | `/admin/getCurrentArticles` | 最近 10 篇已发布未删除文章（`articleId,articleTitle,createDate`，按创建时间倒序） |

文章新增/编辑校验：`articleId`(编辑)、`articleTitle`、`articleInfo`、`articleCover`、`classType`、`tagType` 必须为非空字符串；`articleSubtitle`、`articleKeyword` 必须为字符串（可空）。`classType`/`tagType` 为逗号分隔的分类/标签 id。
