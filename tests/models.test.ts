import test from 'node:test';
import type { TestContext } from 'node:test';
import assert from 'node:assert/strict';
import mysql from '../src/db/mysql';
import { SqlTask } from '../src/db/mysql';
import {
    articleModel,
    classModel,
    commonModel,
    tagModel,
    testModel,
    userModel,
    webInfoModel
} from '../src/models/index';
import type {
    ArticleRow,
    ClassOptionRow,
    ClassRow,
    CommentRow,
    LoginUserRow,
    TagListItemRow,
    TagRow,
    UserInfoRow,
    UserPasswordRow,
    UserTokenRow
} from '../src/types/db';

interface QueryCall {
    sql: string
    values: unknown[] | undefined
}

interface QueryCapture {
    calls: QueryCall[]
    queryResult: unknown
    queryOneResult: unknown
    countResult: number
}

const datePattern = /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/;

const mockMysql = (
    t: TestContext,
    options: { queryResult?: unknown; queryOneResult?: unknown; countResult?: number } = {}
): QueryCapture => {
    const capture: QueryCapture = {
        calls: [],
        queryResult: options.queryResult ?? [],
        queryOneResult: options.queryOneResult,
        countResult: options.countResult ?? 0
    };

    t.mock.method(mysql, 'query', async (sql: string, values?: unknown[]) => {
        capture.calls.push({ sql, values: values ? [...values] : undefined });
        return capture.queryResult;
    });
    t.mock.method(mysql, 'queryOne', async (sql: string, values?: unknown[]) => {
        capture.calls.push({ sql, values: values ? [...values] : undefined });
        return capture.queryOneResult;
    });
    t.mock.method(mysql, 'queryCount', async (sql: string, values?: unknown[]) => {
        capture.calls.push({ sql, values: values ? [...values] : undefined });
        return capture.countResult;
    });

    return capture;
};

const createArticleRow = (overrides: Partial<ArticleRow> = {}): ArticleRow => ({
    articleId: 'a1',
    articleTitle: '测试文章',
    articleSubtitle: null,
    articleKeyword: null,
    articleInfo: null,
    articleCover: null,
    classType: null,
    tagType: '',
    isPublish: 1,
    hits: 0,
    discussNum: 0,
    createUser: 'u1',
    createUsername: 'admin',
    updateDate: null,
    createDate: new Date(2024, 0, 2, 3, 4, 5),
    ...overrides
});

test('articleModel.getArticleList 按状态分支拼接条件并返回数值 total', async (t) => {
    const capture = mockMysql(t, { queryResult: [], countResult: 5 });

    const expectations: Array<{ status: number; fragments: string[]; excludedFragments?: string[] }> = [
        { status: 0, fragments: [], excludedFragments: ['is_delete', 'is_publish'] },
        { status: 1, fragments: ['is_delete = 0 and is_publish = 1'] },
        { status: 2, fragments: ['is_delete = 0 and is_publish = 0'] },
        { status: 3, fragments: ['is_delete = 1'] },
        { status: 9, fragments: ['is_delete = 0 and is_publish = 1'] }
    ];

    for (const item of expectations) {
        const result = await articleModel.getArticleList(5, 10, '', '', '', item.status);
        const queryCall = capture.calls[capture.calls.length - 2];
        const countCall = capture.calls[capture.calls.length - 1];

        const queryWhere = queryCall.sql.slice(queryCall.sql.indexOf(' where '));
        const countWhere = countCall.sql.slice(countCall.sql.indexOf(' where '));
        for (const fragment of item.fragments) {
            assert.ok(queryWhere.includes(fragment));
            assert.ok(countWhere.includes(fragment));
        }
        for (const fragment of item.excludedFragments ?? []) {
            assert.ok(!queryWhere.includes(fragment));
            assert.ok(!countWhere.includes(fragment));
        }
        assert.equal(result.total, 5);
    }

    const firstQuery = capture.calls[0];
    assert.deepEqual(firstQuery.values, [5, 10]);
    assert.ok(firstQuery.sql.includes('from article where 1=1'));
    assert.ok(firstQuery.sql.endsWith('order by create_date desc limit ?,?'));
    assert.equal(capture.calls[1].sql, 'select article_id from article where 1=1 ');
});

test('articleModel.getArticleList 过滤空白查询并保留分类标签模糊条件边界', async (t) => {
    const capture = mockMysql(t, { queryResult: [], countResult: 0 });

    await articleModel.getArticleList(0, 10, '   ', '1', '2', 0);

    const blankQueryCall = capture.calls[0];
    assert.ok(blankQueryCall.sql.includes("CONCAT(',',class_type,',') LIKE ?"));
    assert.ok(blankQueryCall.sql.includes("CONCAT(',',tag_type,',') LIKE ?"));
    assert.ok(!blankQueryCall.sql.includes('article_title like ?'));
    assert.deepEqual(blankQueryCall.values, ['%,1,%', '%,2,%', 0, 10]);

    await articleModel.getArticleList(0, 10, '标题', '', '', 0);

    const keywordCall = capture.calls[2];
    assert.ok(keywordCall.sql.includes('article_title like ?'));
    assert.ok(keywordCall.sql.includes('article_subtitle like ?'));
    assert.ok(keywordCall.sql.includes('article_keyword like ?'));
    assert.deepEqual(keywordCall.values, ['%标题%', '%标题%', '%标题%', 0, 10]);
});

test('articleModel.newArticle 生成 uuid 与日期并写入 11 个字段', async (t) => {
    const capture = mockMysql(t);

    await articleModel.newArticle({
        articleTitle: '标题',
        articleSubtitle: '副标题',
        articleKeyword: '关键词',
        articleInfo: '简介',
        articleCover: 'cover.png',
        classType: '1,2',
        tagType: '3',
        userId: 'u1',
        username: 'admin'
    });

    const call = capture.calls[0];
    assert.ok(call.sql.startsWith('insert into article (article_id,article_title,article_subtitle,article_keyword,article_info,article_cover,class_type,tag_type,create_user,create_username,create_date) values (?,?,?,?,?,?,?,?,?,?,?)'));
    if (!call.values) {
        throw new Error('缺少写入参数');
    }
    assert.equal(call.values.length, 11);
    assert.match(String(call.values[0]), /^[0-9a-f]{32}$/);
    assert.deepEqual(call.values.slice(1, 10), [
        '标题', '副标题', '关键词', '简介', 'cover.png', '1,2', '3', 'u1', 'admin'
    ]);
    assert.match(String(call.values[10]), datePattern);
});

test('articleModel.editArticle 与 saveContent 更新参数顺序正确', async (t) => {
    const capture = mockMysql(t);

    await articleModel.editArticle({
        articleId: 'a1',
        articleTitle: '标题',
        articleSubtitle: '副标题',
        articleKeyword: '关键词',
        articleInfo: '简介',
        articleCover: 'cover.png',
        classType: '1',
        tagType: '2'
    });

    const editCall = capture.calls[0];
    assert.ok(editCall.sql.startsWith('update article set article_title = ?,article_subtitle = ?,article_keyword = ?,article_info = ?,article_cover = ?,class_type = ?,tag_type = ?,update_date = ? where article_id = ?'));
    if (!editCall.values) {
        throw new Error('缺少编辑参数');
    }
    assert.equal(editCall.values.length, 9);
    assert.deepEqual(editCall.values.slice(0, 7), ['标题', '副标题', '关键词', '简介', 'cover.png', '1', '2']);
    assert.match(String(editCall.values[7]), datePattern);
    assert.equal(editCall.values[8], 'a1');

    await articleModel.saveContent('a1', '# 内容');

    const contentCall = capture.calls[1];
    assert.equal(contentCall.sql, 'update article set article_content = ?,update_date = ? where article_id = ?');
    if (!contentCall.values) {
        throw new Error('缺少内容参数');
    }
    assert.equal(contentCall.values.length, 3);
    assert.equal(contentCall.values[0], '# 内容');
    assert.match(String(contentCall.values[1]), datePattern);
    assert.equal(contentCall.values[2], 'a1');
});

test('articleModel 删除恢复与发布状态更新 SQL 正确', async (t) => {
    const capture = mockMysql(t);

    await articleModel.deleteArticle('a1');
    await articleModel.recoverArticle('a2');
    await articleModel.updatePublish('a3', 1);

    assert.equal(capture.calls[0].sql, 'update article set is_publish = 0, is_delete = 1 where article_id = ?');
    assert.deepEqual(capture.calls[0].values, ['a1']);
    assert.equal(capture.calls[1].sql, 'update article set is_delete = 0 where article_id = ?');
    assert.deepEqual(capture.calls[1].values, ['a2']);
    assert.equal(capture.calls[2].sql, 'update article set is_publish = ? where article_id = ?');
    assert.deepEqual(capture.calls[2].values, [1, 'a3']);
});

test('articleModel.getArticleInfo 与 getContent 透传 queryOne 的 undefined 与行数据', async (t) => {
    const row = createArticleRow({ articleContent: '内容' });
    const contentRow: Pick<ArticleRow, 'articleId' | 'articleContent'> = {
        articleId: 'a1',
        articleContent: null
    };
    const calls: QueryCall[] = [];

    t.mock.method(mysql, 'queryOne', async (sql: string, values?: unknown[]) => {
        calls.push({ sql, values: values ? [...values] : undefined });
        if (sql.includes('class_type as classType')) {
            return values?.[0] === 'missing' ? undefined : row;
        }
        return values?.[0] === 'missing' ? undefined : contentRow;
    });

    assert.equal(await articleModel.getArticleInfo('missing'), undefined);
    assert.equal(await articleModel.getArticleInfo('a1'), row);
    assert.equal(await articleModel.getContent('missing'), undefined);
    assert.equal(await articleModel.getContent('a1'), contentRow);

    assert.ok(calls[0].sql.includes('select article_id as articleId,article_title as articleTitle'));
    assert.ok(calls[0].sql.includes('article_content as articleContent'));
    assert.ok(calls[0].sql.includes('from article where article_id = ? and is_delete = 0 and is_publish = 1'));
    assert.deepEqual(calls[0].values, ['missing']);

    assert.ok(calls[2].sql.startsWith('select article_id as articleId,article_content as articleContent from article where article_id = ? and is_delete = 0 and is_publish = 1'));
    assert.deepEqual(calls[2].values, ['missing']);
});

test('articleModel 统计、文章分类、时间线与最近文章查询边界', async (t) => {
    const rows = [createArticleRow()];
    const capture = mockMysql(t, { queryResult: rows, countResult: 7 });

    const count = await articleModel.getArticleCount();
    const articles = await articleModel.getArticles();
    const timeline = await articleModel.getTimeLine();
    const current = await articleModel.getCurrentArticles();

    assert.equal(count, 7);
    assert.equal(articles, rows);
    assert.equal(timeline, rows);
    assert.equal(current, rows);

    const countCall = capture.calls[0];
    assert.equal(countCall.sql, 'select article_id from article where is_delete = 0 and is_publish = 1');

    const articlesCall = capture.calls[1];
    assert.ok(articlesCall.sql.startsWith('select class_type as classType from article where is_delete = 0 and is_publish = 1'));

    const timelineCall = capture.calls[2];
    assert.ok(timelineCall.sql.includes('order by create_date desc'));
    assert.ok(!timelineCall.sql.includes('limit'));

    const currentCall = capture.calls[3];
    assert.ok(currentCall.sql.endsWith('order by create_date desc limit ?,?'));
    assert.deepEqual(currentCall.values, [0, 10]);
});

test('userModel.login 查询字段完整且透传 undefined', async (t) => {
    const row: LoginUserRow = {
        userId: 'u1',
        userName: 'admin',
        salt: 'salt',
        password: 'hash',
        loginTime: null,
        allowLoginDate: null,
        status: 0
    };
    const calls: QueryCall[] = [];

    t.mock.method(mysql, 'queryOne', async (sql: string, values?: unknown[]) => {
        calls.push({ sql, values: values ? [...values] : undefined });
        return values?.[0] === 'admin' ? row : undefined;
    });

    assert.equal(await userModel.login('admin'), row);
    assert.equal(await userModel.login('missing'), undefined);

    const call = calls[0];
    assert.ok(call.sql.startsWith('select user_id as userId,user_name as userName,salt,password,login_time as loginTime,allow_login_date as allowLoginDate,status as status from user where user_name = ?'));
    assert.deepEqual(call.values, ['admin']);
});

test('userModel.updateLoginTime 仅在日期为真值时追加对应列', async (t) => {
    const capture = mockMysql(t);

    await userModel.updateLoginTime({ username: 'admin', loginTime: 0 });
    await userModel.updateLoginTime({ username: 'admin', loginTime: 1, allowLoginDate: '' });
    await userModel.updateLoginTime({ username: 'admin', loginTime: 10, allowLoginDate: '2024-01-02 03:13:05' });
    await userModel.updateLoginTime({ username: 'admin', loginTime: 0, lastLoginDate: '2024-01-02 03:04:05' });
    await userModel.updateLoginTime({
        username: 'admin',
        loginTime: 0,
        allowLoginDate: '2024-01-02 03:13:05',
        lastLoginDate: '2024-01-02 03:04:05'
    });

    assert.equal(capture.calls[0].sql, 'update user set login_time = ? where user_name = ?');
    assert.deepEqual(capture.calls[0].values, [0, 'admin']);

    assert.equal(capture.calls[1].sql, 'update user set login_time = ? where user_name = ?');
    assert.deepEqual(capture.calls[1].values, [1, 'admin']);

    assert.equal(capture.calls[2].sql, 'update user set login_time = ?,allow_login_date = ? where user_name = ?');
    assert.deepEqual(capture.calls[2].values, [10, '2024-01-02 03:13:05', 'admin']);

    assert.equal(capture.calls[3].sql, 'update user set login_time = ?,last_login_date = ? where user_name = ?');
    assert.deepEqual(capture.calls[3].values, [0, '2024-01-02 03:04:05', 'admin']);

    assert.equal(capture.calls[4].sql, 'update user set login_time = ?,allow_login_date = ?,last_login_date = ? where user_name = ?');
    assert.deepEqual(capture.calls[4].values, [0, '2024-01-02 03:13:05', '2024-01-02 03:04:05', 'admin']);
});

test('userModel.updateToken 为缺失的 token 使用空字符串默认值', async (t) => {
    const capture = mockMysql(t);

    await userModel.updateToken('u1', {});
    await userModel.updateToken('u1', { accessToken: 'access-only' });
    await userModel.updateToken('u1', { accessToken: 'access', refreshToken: 'refresh' });

    assert.equal(capture.calls[0].sql, 'update user set access_token = ?, refresh_token = ? where user_id = ?');
    assert.deepEqual(capture.calls[0].values, ['', '', 'u1']);
    assert.deepEqual(capture.calls[1].values, ['access-only', '', 'u1']);
    assert.deepEqual(capture.calls[2].values, ['access', 'refresh', 'u1']);
});

test('userModel.getUserInfo、checkPassword 与 checkAdmin 透传查询结果', async (t) => {
    const userInfo: UserInfoRow = {
        userId: 'u1',
        userName: 'admin',
        userType: 2,
        avatar: null,
        signature: null,
        email: null,
        lastLoginDate: null
    };
    const passwordRow: UserPasswordRow = { salt: 'salt', password: 'hash' };
    const calls: QueryCall[] = [];

    t.mock.method(mysql, 'queryOne', async (sql: string, values?: unknown[]) => {
        calls.push({ sql, values: values ? [...values] : undefined });
        if (sql.includes('from user where user_name =')) {
            return undefined;
        }
        if (sql.startsWith('select salt,password')) {
            return passwordRow;
        }
        return values?.[0] === 'u1' ? userInfo : undefined;
    });

    assert.equal(await userModel.getUserInfo('u1'), userInfo);
    assert.equal(await userModel.getUserInfo('missing'), undefined);
    assert.equal(await userModel.checkPassword('u1'), passwordRow);
    assert.equal(await userModel.checkAdmin(), undefined);

    assert.ok(calls[0].sql.includes('select user_id as userId,user_name as userName,user_type as userType,avatar,signature,email,last_login_date as lastLoginDate from user where user_id = ?'));
    assert.deepEqual(calls[0].values, ['u1']);
    assert.equal(calls[2].sql, 'select salt,password from user where user_id = ?');
    assert.deepEqual(calls[2].values, ['u1']);
    assert.equal(calls[3].sql, 'select user_id as userId from user where user_name = \'admin\'');
    assert.equal(calls[3].values, undefined);
});

test('userModel 退出、修改密码、修改用户信息与新增用户写入参数正确', async (t) => {
    const capture = mockMysql(t);

    await userModel.loginOut('token-hash');
    await userModel.updatePassword('u1', { password: 'new-hash', salt: 'new-salt' });
    await userModel.updateUserInfo('avatar.png', '签名', 'test@example.com', 'u1');
    await userModel.newUser({
        userId: 'u2',
        username: 'user2',
        userType: 1,
        password: 'hash',
        salt: 'salt',
        status: 0
    });
    await userModel.newUser({
        userId: 'u3',
        username: 'user3',
        userType: 1,
        password: 'hash',
        salt: 'salt',
        status: 0,
        email: 'u3@example.com',
        avatar: 'avatar3.png',
        signature: '签名3'
    });

    assert.equal(capture.calls[0].sql, 'update user set access_token = ?, refresh_token = ? where access_token = ?');
    assert.deepEqual(capture.calls[0].values, ['', '', 'token-hash']);

    assert.equal(capture.calls[1].sql, 'update user set password = ?,salt = ?,access_token = ?,refresh_token = ? where user_id = ?');
    assert.deepEqual(capture.calls[1].values, ['new-hash', 'new-salt', '', '', 'u1']);

    assert.equal(capture.calls[2].sql, 'update user set avatar = ?,signature = ?,email = ? where user_id = ?');
    assert.deepEqual(capture.calls[2].values, ['avatar.png', '签名', 'test@example.com', 'u1']);

    const defaultUserCall = capture.calls[3];
    assert.equal(defaultUserCall.sql, 'insert into user (user_id,user_name,user_type,password,salt,status,email,avatar,signature,create_date) values (?,?,?,?,?,?,?,?,?,?)');
    if (!defaultUserCall.values) {
        throw new Error('缺少默认用户参数');
    }
    assert.equal(defaultUserCall.values.length, 10);
    assert.deepEqual(defaultUserCall.values.slice(0, 9), ['u2', 'user2', 1, 'hash', 'salt', 0, '', '', '']);
    assert.match(String(defaultUserCall.values[9]), datePattern);

    const fullUserCall = capture.calls[4];
    if (!fullUserCall.values) {
        throw new Error('缺少完整用户参数');
    }
    assert.deepEqual(fullUserCall.values.slice(0, 9), [
        'u3', 'user3', 1, 'hash', 'salt', 0, 'u3@example.com', 'avatar3.png', '签名3'
    ]);
    assert.match(String(fullUserCall.values[9]), datePattern);
});

test('classModel.getClassList 分页参数与总数转换', async (t) => {
    const rows: ClassRow[] = [{
        classId: 1,
        classCode: 'C1',
        className: '前端',
        classType: null,
        classDesc: null,
        createDate: new Date(2024, 0, 2, 3, 4, 5)
    }];
    const capture = mockMysql(t, { queryResult: rows, countResult: 12 });

    const result = await classModel.getClassList(5, 10);

    assert.equal(result.classList, rows);
    assert.equal(result.total, 12);
    assert.equal(capture.calls[0].sql, 'select class_id as classId,class_code as classCode,class_name as className,class_type as classType,class_desc as classDesc,create_date as createDate from sys_class order by create_date desc limit ?,?');
    assert.deepEqual(capture.calls[0].values, [5, 10]);
    assert.equal(capture.calls[1].sql, 'select * from sys_class');
});

test('classModel 新增与修改支持数字和字符串 classType', async (t) => {
    const capture = mockMysql(t);

    await classModel.newClass('C1', '前端', 2, '描述');
    await classModel.updateClass('1', 'C1', '前端', '2', '描述');

    assert.equal(capture.calls[0].sql, 'insert into sys_class (class_code,class_name,class_desc,class_type,create_date) values (?,?,?,?,?)');
    if (!capture.calls[0].values) {
        throw new Error('缺少新增分类参数');
    }
    assert.deepEqual(capture.calls[0].values.slice(0, 4), ['C1', '前端', '描述', 2]);
    assert.match(String(capture.calls[0].values[4]), datePattern);

    assert.equal(capture.calls[1].sql, 'update sys_class set class_code = ?,class_name = ?,class_type = ?,class_desc = ? where class_id = ?');
    assert.deepEqual(capture.calls[1].values, ['C1', '前端', '2', '描述', '1']);
});

test('classModel.deleteClass 与 getClassInfo 边界', async (t) => {
    const row: ClassRow = {
        classId: 1,
        classCode: 'C1',
        className: '前端',
        classType: 1,
        classDesc: '描述',
        createDate: new Date(2024, 0, 2, 3, 4, 5)
    };
    const capture = mockMysql(t, { queryOneResult: row });

    await classModel.deleteClass('1');
    const found = await classModel.getClassInfo('1');
    capture.queryOneResult = undefined;
    const missing = await classModel.getClassInfo('missing');

    assert.equal(capture.calls[0].sql, 'delete from sys_class where class_id = ?');
    assert.deepEqual(capture.calls[0].values, ['1']);
    assert.equal(found, row);
    assert.equal(missing, undefined);
    assert.ok(capture.calls[1].sql.includes('from sys_class where class_id = ?'));
    assert.deepEqual(capture.calls[1].values, ['1']);
    assert.deepEqual(capture.calls[2].values, ['missing']);
});

test('classModel.getAllClass 处理 undefined、空数组与非空 id 数组', async (t) => {
    const rows: ClassOptionRow[] = [
        { classId: 1, classCode: 'C1', className: '前端', classType: 1 }
    ];
    const capture = mockMysql(t, { queryResult: rows });

    assert.equal(await classModel.getAllClass(), rows);
    assert.equal(await classModel.getAllClass([]), rows);
    assert.equal(await classModel.getAllClass(['1', '3']), rows);

    assert.ok(!capture.calls[0].sql.includes('where'));
    assert.deepEqual(capture.calls[0].values, []);
    assert.ok(!capture.calls[1].sql.includes('where'));
    assert.deepEqual(capture.calls[1].values, []);
    assert.ok(capture.calls[2].sql.endsWith('from sys_class where class_id in (?)'));
    assert.deepEqual(capture.calls[2].values, [['1', '3']]);
});

test('classModel.getClass 与 getClassCount 返回查询结果', async (t) => {
    const rows = [{ classId: 1, className: '前端' }];
    const capture = mockMysql(t, { queryResult: rows, countResult: 4 });

    assert.equal(await classModel.getClass(), rows);
    assert.equal(await classModel.getClassCount(), 4);

    assert.equal(capture.calls[0].sql, 'select class_id as classId,class_name as className from sys_class');
    assert.equal(capture.calls[1].sql, 'select class_id from sys_class');
});

test('tagModel.getTagList 联表查询并转换总数', async (t) => {
    const rows: TagListItemRow[] = [{
        tagId: 1,
        tagName: 'TS',
        classType: 1,
        tagDesc: null,
        createDate: new Date(2024, 0, 2, 3, 4, 5),
        className: null
    }];
    const capture = mockMysql(t, { queryResult: rows, countResult: 3 });

    const result = await tagModel.getTagList(0, 10);

    assert.equal(result.tagList, rows);
    assert.equal(result.total, 3);
    assert.equal(capture.calls[0].sql, 'select tag.tag_id as tagId,tag.tag_name as tagName,tag.class_type as classType,class.class_name as className,tag.tag_desc as tagDesc,tag.create_date as createDate from sys_tag tag left join sys_class class on tag.class_type = class.class_id order by tag.create_date desc limit ?,?');
    assert.deepEqual(capture.calls[0].values, [0, 10]);
    assert.equal(capture.calls[1].sql, 'select * from sys_tag');
});

test('tagModel 新增、修改、删除与查询单条标签', async (t) => {
    const row: TagRow = {
        tagId: 1,
        tagName: 'TS',
        classType: 1,
        tagDesc: null,
        createDate: new Date(2024, 0, 2, 3, 4, 5)
    };
    const capture = mockMysql(t, { queryOneResult: row });

    await tagModel.newTag('TS', '1', '描述');
    await tagModel.updateTag('1', 'TS2', '2', '描述2');
    await tagModel.deleteTag('3');
    const found = await tagModel.getTagInfo('1');
    capture.queryOneResult = undefined;
    const missing = await tagModel.getTagInfo('missing');

    assert.equal(capture.calls[0].sql, 'insert into sys_tag (tag_name,class_type,tag_desc,create_date) values (?,?,?,?)');
    if (!capture.calls[0].values) {
        throw new Error('缺少新增标签参数');
    }
    assert.deepEqual(capture.calls[0].values.slice(0, 3), ['TS', '1', '描述']);
    assert.match(String(capture.calls[0].values[3]), datePattern);

    assert.equal(capture.calls[1].sql, 'update sys_tag set tag_name = ?,class_type = ?,tag_desc = ? where tag_id = ?');
    assert.deepEqual(capture.calls[1].values, ['TS2', '2', '描述2', '1']);

    assert.equal(capture.calls[2].sql, 'delete from sys_tag where tag_id = ?');
    assert.deepEqual(capture.calls[2].values, ['3']);

    assert.ok(capture.calls[3].sql.startsWith('select tag_id as tagId,tag_name as tagName,class_type as classType,tag_desc as tagDesc,create_date as createDate from sys_tag where tag_id = ?'));
    assert.equal(found, row);
    assert.equal(missing, undefined);
    assert.deepEqual(capture.calls[4].values, ['missing']);
});

test('tagModel.getAllTag 处理 undefined、空数组与非空 id 数组', async (t) => {
    const rows: TagRow[] = [{
        tagId: 1,
        tagName: 'TS',
        classType: 1,
        tagDesc: null,
        createDate: new Date(2024, 0, 2, 3, 4, 5)
    }];
    const capture = mockMysql(t, { queryResult: rows });

    assert.equal(await tagModel.getAllTag(), rows);
    assert.equal(await tagModel.getAllTag([]), rows);
    assert.equal(await tagModel.getAllTag(['2']), rows);

    assert.ok(!capture.calls[0].sql.includes('where'));
    assert.deepEqual(capture.calls[0].values, []);
    assert.ok(!capture.calls[1].sql.includes('where'));
    assert.deepEqual(capture.calls[1].values, []);
    assert.ok(capture.calls[2].sql.endsWith('from sys_tag where tag_id in (?)'));
    assert.deepEqual(capture.calls[2].values, [['2']]);
});

test('tagModel.getTags 与 getTagCount 返回查询结果', async (t) => {
    const rows = [{ tagId: 1, tagName: 'TS' }];
    const capture = mockMysql(t, { queryResult: rows, countResult: 6 });

    assert.equal(await tagModel.getTags(), rows);
    assert.equal(await tagModel.getTagCount(), 6);

    assert.equal(capture.calls[0].sql, 'select tag_id as tagId,tag_name as tagName from sys_tag');
    assert.equal(capture.calls[1].sql, 'select tag_id from sys_tag');
});

test('commonModel.checkToken 透传 undefined 与单行结果', async (t) => {
    const tokenRow: UserTokenRow = { accessToken: null, refreshToken: null, userType: 2, status: 0 };
    const calls: QueryCall[] = [];

    t.mock.method(mysql, 'queryOne', async (sql: string, values?: unknown[]) => {
        calls.push({ sql, values: values ? [...values] : undefined });
        return values?.[0] === 'u1' ? tokenRow : undefined;
    });

    assert.equal(await commonModel.checkToken('u1'), tokenRow);
    assert.equal(await commonModel.checkToken('missing'), undefined);
    assert.equal(calls[0].sql, 'select access_token as accessToken, refresh_token as refreshToken, user_type as userType, status as status from user where user_id = ?');
    assert.deepEqual(calls[0].values, ['u1']);
});

test('commonModel.getComment 查询有效评论并按创建时间倒序', async (t) => {
    const rows: CommentRow[] = [{
        commentId: 1,
        userName: 'user',
        parentCommentId: null,
        parentCommentUserName: null,
        replyCommentId: null,
        replyCommentUserName: null,
        content: '评论',
        commentLevel: 1,
        createDate: new Date(2024, 0, 2, 3, 4, 5)
    }];
    const capture = mockMysql(t, { queryResult: rows });

    const result = await commonModel.getComment('a1');

    assert.equal(result, rows);
    assert.ok(capture.calls[0].sql.endsWith('from comment where is_delete = 0 and status = 1 and article_id = ? order by create_date desc'));
    assert.deepEqual(capture.calls[0].values, ['a1']);
});

test('commonModel.addComment 写入字段顺序并保留可选字段边界', async (t) => {
    const capture = mockMysql(t);

    await commonModel.addComment({
        userName: 'u',
        content: 'c',
        articleId: 'a1',
        commentLevel: 1,
        parentCommentId: 0,
        parentCommentUserName: '',
        replyCommentId: 0,
        replyCommentUserName: ''
    });
    await commonModel.addComment({
        userName: 'u2',
        content: 'c2',
        articleId: 'a2'
    });

    const fullCall = capture.calls[0];
    assert.equal(fullCall.sql, 'insert into comment (user_name,article_id,parent_comment_id,parent_comment_user_name,reply_comment_id,reply_comment_user_name,comment_level,content,create_date) values (?,?,?,?,?,?,?,?,?)');
    if (!fullCall.values) {
        throw new Error('缺少评论参数');
    }
    assert.equal(fullCall.values.length, 9);
    assert.deepEqual(fullCall.values.slice(0, 8), ['u', 'a1', 0, '', 0, '', 1, 'c']);
    assert.match(String(fullCall.values[8]), datePattern);

    const minimalCall = capture.calls[1];
    if (!minimalCall.values) {
        throw new Error('缺少最小评论参数');
    }
    assert.equal(minimalCall.values.length, 9);
    assert.deepEqual(minimalCall.values.slice(0, 8), ['u2', 'a2', undefined, undefined, undefined, undefined, undefined, 'c2']);
    assert.match(String(minimalCall.values[8]), datePattern);
});

test('webInfoModel.getWebInfo 返回查询行', async (t) => {
    const rows = [{ param_key: 'WEB_TITLE', param_value: 'MyBlog' }];
    const capture = mockMysql(t, { queryResult: rows });

    const result = await webInfoModel.getWebInfo();

    assert.equal(result, rows);
    assert.equal(capture.calls[0].sql, 'select * from web_info');
    assert.equal(capture.calls[0].values, undefined);
});

test('webInfoModel.saveWebInfo 将任务数组交给事务执行', async (t) => {
    const tasks: SqlTask[] = [
        { sql: 'insert into web_info (param_key, param_value) values (?,?)', values: ['k', 'v'] },
        { sql: 'update web_info set param_value = ? where param_key = ?', values: ['v2', 'k2'] }
    ];
    let received: SqlTask[] | undefined;
    t.mock.method(mysql, 'execTransaction', async (sqlArr: SqlTask[]) => {
        received = sqlArr;
        return [{ rows: [], success: true }];
    });

    await webInfoModel.saveWebInfo(tasks);

    assert.equal(received, tasks);
});

test('testModel.test 查询用户基本信息', async (t) => {
    const rows = [{ userId: 'u1', userName: 'admin' }];
    const capture = mockMysql(t, { queryResult: rows });

    const result = await testModel.test();

    assert.equal(result, rows);
    assert.equal(capture.calls[0].sql, 'select user_id as userId,user_name as userName from user');
    assert.equal(capture.calls[0].values, undefined);
});
