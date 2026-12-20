/**
 * 数据库行结构与写入参数类型
 *
 * 行字段名与模型层 queryFieldFormat 生成的驼峰别名保持一致；
 * datetime 列由 mysql2 默认返回 Date 对象，统一用 DateTime 表示。
 */

export type DateTime = Date | string

/** article 表（可空列与 table_sql.sql 保持一致） */
export interface ArticleRow {
    articleId: string
    articleTitle: string
    articleSubtitle: string | null
    articleKeyword: string | null
    articleInfo: string | null
    /** 仅 getArticleInfo / getContent 查询该列 */
    articleContent?: string | null
    articleCover: string | null
    /** 分类id，多个以逗号分隔 */
    classType: string | null
    /** 标签id，多个以逗号分隔 */
    tagType: string
    isPublish: number
    hits: number | null
    discussNum: number | null
    createUser: string
    createUsername: string
    updateDate: DateTime | null
    createDate: DateTime
    /** 仅 getArticleList 查询该列 */
    isDelete?: number
}

export type ArticleBriefRow = Pick<ArticleRow, 'articleId' | 'articleTitle' | 'createDate'>

export type ArticleListItem = ArticleRow & {
    classTypeList: ClassOptionRow[]
    tagTypeList: TagRow[]
}

export interface NewArticleData {
    articleTitle: string
    articleSubtitle: string
    articleKeyword: string
    articleInfo: string
    articleCover: string
    classType: string
    tagType: string
    userId: string
    username: string
}

export interface EditArticleData {
    articleId: string
    articleTitle: string
    articleSubtitle: string
    articleKeyword: string
    articleInfo: string
    articleCover: string
    classType: string
    tagType: string
}

/** sys_class 表 */
export interface ClassRow {
    classId: number
    classCode: string
    className: string
    classType: number | null
    classDesc: string | null
    createDate: DateTime
}

export type ClassOptionRow = Pick<ClassRow, 'classId' | 'classCode' | 'className' | 'classType'>

export type ClassBriefRow = Pick<ClassRow, 'classId' | 'className'>

/** sys_tag 表 */
export interface TagRow {
    tagId: number
    tagName: string
    classType: number
    tagDesc: string | null
    createDate: DateTime
}

/** 标签列表联表查询附带所属分类名（左连接，分类可能不存在） */
export type TagListItemRow = TagRow & { className: string | null }

export type TagBriefRow = Pick<TagRow, 'tagId' | 'tagName'>

/** user 表 */
export interface UserRow {
    userId: string
    userName: string
    userType: number
    password: string
    accessToken: string | null
    refreshToken: string | null
    salt: string
    email: string | null
    avatar: string | null
    signature: string | null
    loginTime: number | null
    allowLoginDate: DateTime | null
    lastLoginDate: DateTime | null
    createDate: DateTime
    status: number
}

export type LoginUserRow = Pick<UserRow, 'userId' | 'userName' | 'salt' | 'password' | 'loginTime' | 'allowLoginDate' | 'status'>

export type UserInfoRow = Pick<UserRow, 'userId' | 'userName' | 'userType' | 'avatar' | 'signature' | 'email' | 'lastLoginDate'>

export type UserPasswordRow = Pick<UserRow, 'salt' | 'password'>

export type UserTokenRow = Pick<UserRow, 'accessToken' | 'refreshToken' | 'userType' | 'status'>

export type UserBriefRow = Pick<UserRow, 'userId' | 'userName'>

export interface NewUserData {
    userId: string
    username: string
    userType: number
    password: string
    salt: string
    status: number
    email?: string
    avatar?: string
    signature?: string
}

export interface UpdateLoginTimeData {
    username: string
    loginTime: number
    allowLoginDate?: string
    lastLoginDate?: string
}

/** comment 表 */
export interface CommentRow {
    commentId: number
    userName: string
    parentCommentId: number | null
    parentCommentUserName: string | null
    replyCommentId: number | null
    replyCommentUserName: string | null
    content: string | null
    commentLevel: number
    createDate: DateTime
}

/** 一级评论及其子评论 */
export type CommentTreeNode = CommentRow & { children: CommentRow[] }

export interface AddCommentData {
    userName: string
    content: string
    articleId: string
    commentLevel?: number | string
    parentCommentId?: number | string | null
    parentCommentUserName?: string
    replyCommentId?: number | string | null
    replyCommentUserName?: string
}

/** web_info 表（查询未使用驼峰别名） */
export interface WebInfoRow {
    param_key: string
    param_value: string
}
