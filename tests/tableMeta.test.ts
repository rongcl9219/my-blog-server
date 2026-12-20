import test from 'node:test';
import assert from 'node:assert/strict';
import Article from '../src/db/dataBase/table_article';
import ClassTable from '../src/db/dataBase/table_class';
import Comment from '../src/db/dataBase/table_comment';
import Tag from '../src/db/dataBase/table_tag';
import User from '../src/db/dataBase/table_user';

type FieldGetter = (isHump?: boolean) => string;

interface FieldCase {
    getter: string;
    snake: string;
    hump: string;
}

interface TableMetaCase {
    name: string;
    tableClass: Record<string, unknown>;
    tableName: string;
    constants: Record<string, string>;
    fields: FieldCase[];
}

const field = (getter: string, snake: string, hump: string): FieldCase => ({ getter, snake, hump });

const tableCases: TableMetaCase[] = [
    {
        name: 'Article',
        tableClass: Article as unknown as Record<string, unknown>,
        tableName: 'article',
        constants: { Hits: 'hits' },
        fields: [
            field('ArticleId', 'article_id', 'articleId'),
            field('ArticleTitle', 'article_title', 'articleTitle'),
            field('ArticleSubtitle', 'article_subtitle', 'articleSubtitle'),
            field('ArticleKeyword', 'article_keyword', 'articleKeyword'),
            field('ArticleInfo', 'article_info', 'articleInfo'),
            field('ArticleContent', 'article_content', 'articleContent'),
            field('ArticleCover', 'article_cover', 'articleCover'),
            field('ClassType', 'class_type', 'classType'),
            field('TagType', 'tag_type', 'tagType'),
            field('IsPublish', 'is_publish', 'isPublish'),
            field('DiscussNum', 'discuss_num', 'discussNum'),
            field('CreateUser', 'create_user', 'createUser'),
            field('CreateUsername', 'create_username', 'createUsername'),
            field('UpdateDate', 'update_date', 'updateDate'),
            field('IsDelete', 'is_delete', 'isDelete'),
            field('CreateDate', 'create_date', 'createDate')
        ]
    },
    {
        name: 'Class',
        tableClass: ClassTable as unknown as Record<string, unknown>,
        tableName: 'sys_class',
        constants: {},
        fields: [
            field('ClassId', 'class_id', 'classId'),
            field('ClassCode', 'class_code', 'classCode'),
            field('ClassName', 'class_name', 'className'),
            field('ClassType', 'class_type', 'classType'),
            field('ClassDesc', 'class_desc', 'classDesc'),
            field('CreateDate', 'create_date', 'createDate')
        ]
    },
    {
        name: 'Comment',
        tableClass: Comment as unknown as Record<string, unknown>,
        tableName: 'comment',
        constants: { Content: 'content', Status: 'status' },
        fields: [
            field('CommentId', 'comment_id', 'commentId'),
            field('UserName', 'user_name', 'userName'),
            field('ArticleId', 'article_id', 'articleId'),
            field('ParentCommentId', 'parent_comment_id', 'parentCommentId'),
            field('ParentCommentUserName', 'parent_comment_user_name', 'parentCommentUserName'),
            field('ReplyCommentId', 'reply_comment_id', 'replyCommentId'),
            field('ReplyCommentUserName', 'reply_comment_user_name', 'replyCommentUserName'),
            field('CommentLevel', 'comment_level', 'commentLevel'),
            field('PraiseNum', 'praise_num', 'praiseNum'),
            field('IsDelete', 'is_delete', 'isDelete'),
            field('CreateDate', 'create_date', 'createDate')
        ]
    },
    {
        name: 'Tag',
        tableClass: Tag as unknown as Record<string, unknown>,
        tableName: 'sys_tag',
        constants: {},
        fields: [
            field('TagId', 'tag_id', 'tagId'),
            field('TagCode', 'tag_code', 'tagCode'),
            field('TagName', 'tag_name', 'tagName'),
            field('ClassType', 'class_type', 'classType'),
            field('TagDesc', 'tag_desc', 'tagDesc'),
            field('CreateDate', 'create_date', 'createDate')
        ]
    },
    {
        name: 'User',
        tableClass: User as unknown as Record<string, unknown>,
        tableName: 'user',
        constants: {
            Password: 'password',
            Salt: 'salt',
            Email: 'email',
            Avatar: 'avatar',
            Signature: 'signature',
            Status: 'status'
        },
        fields: [
            field('UserId', 'user_id', 'userId'),
            field('UserName', 'user_name', 'userName'),
            field('UserType', 'user_type', 'userType'),
            field('AccessToken', 'access_token', 'accessToken'),
            field('RefreshToken', 'refresh_token', 'refreshToken'),
            field('LoginTime', 'login_time', 'loginTime'),
            field('AllowLoginDate', 'allow_login_date', 'allowLoginDate'),
            field('LastLoginDate', 'last_login_date', 'lastLoginDate'),
            field('CreateDate', 'create_date', 'createDate')
        ]
    }
];

for (const tableCase of tableCases) {
    test(`${tableCase.name} 表名与静态字段常量符合约定`, () => {
        assert.equal(tableCase.tableClass.TableName, tableCase.tableName);
        for (const [key, value] of Object.entries(tableCase.constants)) {
            assert.equal(tableCase.tableClass[key], value);
        }
    });

    test(`${tableCase.name} 字段 getter 在默认、蛇形与驼峰模式间正确返回`, () => {
        for (const item of tableCase.fields) {
            const getter = tableCase.tableClass[item.getter] as FieldGetter;
            assert.equal(typeof getter, 'function', `${tableCase.name}.${item.getter} 应为函数`);
            assert.equal(getter(), item.snake);
            assert.equal(getter(false), item.snake);
            assert.equal(getter(true), item.hump);
        }
    });
}
