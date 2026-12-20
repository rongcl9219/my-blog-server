import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'crypto';
import {
    articleService,
    classService,
    commonService,
    tagService,
    testService,
    userService,
    webInfoService
} from '../src/services/index';
import {
    articleModel,
    classModel,
    commonModel,
    tagModel,
    testModel,
    userModel,
    webInfoModel
} from '../src/models/index';
import mysql from '../src/db/mysql';
import { encrypt, encryptToken, PasswordHash } from '../src/utils/encrypt';
import { TokenInfo } from '../src/utils/token';
import type { ServiceResult, FailResult } from '../src/utils/resultHelper';
import { NOT_FOUND, PARAMS_INVALID } from '../src/utils/statusCode';
import type {
    AddCommentData,
    ArticleListItem,
    ArticleRow,
    ClassOptionRow,
    ClassRow,
    CommentRow,
    CommentTreeNode,
    EditArticleData,
    LoginUserRow,
    NewArticleData,
    NewUserData,
    TagListItemRow,
    TagRow,
    UpdateLoginTimeData,
    UserInfoRow,
    UserPasswordRow
} from '../src/types/db';

const expectSuccessData = <T>(result: ServiceResult): T => {
    assert.equal(result.flag, true);
    if (result.flag === true) {
        return result.data as T;
    }
    throw new Error('expected success result');
};

const expectFail = (result: ServiceResult): FailResult => {
    assert.equal(result.flag, false);
    if (result.flag === false) {
        return result;
    }
    throw new Error('expected fail result');
};

const assertParamsInvalid = (result: ServiceResult): void => {
    const failure = expectFail(result);
    assert.equal(failure.code, PARAMS_INVALID);
    assert.equal(failure.msg, '参数错误');
};

const createLegacyPassword = (password: string, salt: string): string => {
    return crypto.createHash('md5').update(password + salt).digest('hex');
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
    isDelete: 0,
    ...overrides
});

const classOptions: ClassOptionRow[] = [
    { classId: 1, classCode: 'C1', className: '前端', classType: 1 },
    { classId: 2, classCode: 'C2', className: '后端', classType: 1 },
    { classId: 3, classCode: 'C3', className: '工具', classType: 2 }
];

const createClassRow = (classId: number, className: string): ClassRow => ({
    classId,
    classCode: `C${classId}`,
    className,
    classType: null,
    classDesc: null,
    createDate: new Date(2024, 0, 2, 3, 4, 5)
});

const createTagRow = (tagId: number, tagName: string): TagRow => ({
    tagId,
    tagName,
    classType: 1,
    tagDesc: null,
    createDate: new Date(2024, 0, 2, 3, 4, 5)
});

const createCommentRow = (overrides: Partial<CommentRow> = {}): CommentRow => ({
    commentId: 1,
    userName: 'user',
    parentCommentId: null,
    parentCommentUserName: null,
    replyCommentId: null,
    replyCommentUserName: null,
    content: '评论',
    commentLevel: 1,
    createDate: new Date(2024, 0, 2, 3, 4, 5),
    ...overrides
});

test('articleService.getArticleList 匿名访问强制发布状态并透传分页边界', async (t) => {
    t.mock.method(articleModel, 'getArticleList', async (
        page: number, pageSize: number, query: string, classType: string, tagType: string, articleStatus: number
    ) => {
        assert.deepEqual([page, pageSize, query, classType, tagType, articleStatus], [0, 10, '', '', '3', 1]);
        return { articleData: [], total: 0 };
    });
    t.mock.method(classModel, 'getAllClass', async () => {
        throw new Error('空列表不应查询分类');
    });
    t.mock.method(tagModel, 'getAllTag', async () => {
        throw new Error('空列表不应查询标签');
    });

    const result = await articleService.getArticleList('1', '10', '', '', '3', '3');
    const data = expectSuccessData<{ articleList: ArticleListItem[]; pagination: { total: number; page: number; pageSize: number } }>(result);

    assert.deepEqual(data, {
        articleList: [],
        pagination: { total: 0, page: 1, pageSize: 10 }
    });
});

test('articleService.getArticleList 非法分页与管理员非法状态返回参数错误', async (t) => {
    let called = false;
    t.mock.method(articleModel, 'getArticleList', async () => {
        called = true;
        return { articleData: [], total: 0 };
    });

    assertParamsInvalid(await articleService.getArticleList('0', '10', '', '', '', '0'));
    assertParamsInvalid(await articleService.getArticleList('1', '101', '', '', '', '0'));
    assertParamsInvalid(await articleService.getArticleList('1', '10', '', '', '', '9', true));
    assertParamsInvalid(await articleService.getArticleList('1', '10', ['a'], '', '', '0', true));
    assert.equal(called, false);
});

test('articleService.getArticleList 处理可空分类、标签、封面并映射匹配列表', async (t) => {
    const rows: ArticleRow[] = [
        createArticleRow({ articleId: 'a1', classType: null, tagType: '', articleCover: null, isDelete: 0 }),
        createArticleRow({
            articleId: 'a2',
            classType: '1,3',
            tagType: '2',
            articleCover: 'cover.png',
            createDate: new Date(2024, 5, 7, 8, 9, 10),
            isDelete: 1
        })
    ];

    t.mock.method(articleModel, 'getArticleList', async () => ({ articleData: rows, total: 2 }));
    t.mock.method(classModel, 'getAllClass', async () => classOptions);
    t.mock.method(tagModel, 'getAllTag', async () => [createTagRow(2, 'TS'), createTagRow(3, 'Node')]);

    const result = await articleService.getArticleList('1', '10', '', '', '', '0');
    const data = expectSuccessData<{ articleList: ArticleListItem[]; pagination: { total: number; page: number; pageSize: number } }>(result);

    assert.equal(data.articleList.length, 2);

    const first = data.articleList[0];
    assert.deepEqual(first.classTypeList, []);
    assert.deepEqual(first.tagTypeList, []);
    assert.equal(first.articleCover, '');
    assert.equal(first.createDate, '2024-01-02 03:04:05');
    assert.equal(first.isDelete, 0);

    const second = data.articleList[1];
    assert.deepEqual(second.classTypeList.map(item => item.classId), [1, 3]);
    assert.deepEqual(second.tagTypeList.map(item => item.tagId), [2]);
    assert.equal(second.createDate, '2024-06-07 08:09:10');
    assert.equal(second.isDelete, 1);
    assert.equal(typeof second.articleCover, 'string');
    if (second.articleCover === null) {
        throw new Error('articleCover 不应为空');
    }
    assert.ok(second.articleCover.length > 0);
});

test('articleService.newArticle 用户不存在时返回 NOT_FOUND 且不创建文章', async (t) => {
    t.mock.method(userModel, 'getUserInfo', async () => undefined);
    t.mock.method(articleModel, 'newArticle', async () => {
        throw new Error('用户不存在时不应创建文章');
    });

    const result = await articleService.newArticle({
        articleTitle: '标题',
        articleSubtitle: '',
        articleKeyword: '',
        articleInfo: '简介',
        articleCover: 'cover.png',
        classType: '1',
        tagType: '1',
        userId: 'missing'
    });
    const failure = expectFail(result);

    assert.equal(failure.code, NOT_FOUND);
    assert.equal(failure.msg, '用户不存在');
});

test('articleService.newArticle 用户存在时补齐 username', async (t) => {
    const userInfo: UserInfoRow = {
        userId: 'u1',
        userName: 'author',
        userType: 2,
        avatar: null,
        signature: null,
        email: null,
        lastLoginDate: null
    };
    let saved: NewArticleData | undefined;

    t.mock.method(userModel, 'getUserInfo', async () => userInfo);
    t.mock.method(articleModel, 'newArticle', async (data: NewArticleData) => {
        saved = data;
    });

    const input = {
        articleTitle: '标题',
        articleSubtitle: '',
        articleKeyword: '',
        articleInfo: '简介',
        articleCover: 'cover.png',
        classType: '1',
        tagType: '1',
        userId: 'u1'
    };
    const result = await articleService.newArticle(input);

    assert.equal(expectSuccessData<string>(result), 'success');
    assert.deepEqual(saved, { ...input, username: 'author' });
});

test('articleService.getArticleInfo 文章不存在时返回 NOT_FOUND', async (t) => {
    t.mock.method(articleModel, 'getArticleInfo', async () => undefined);
    t.mock.method(classModel, 'getAllClass', async () => {
        throw new Error('文章不存在时不应查询分类');
    });
    t.mock.method(tagModel, 'getAllTag', async () => {
        throw new Error('文章不存在时不应查询标签');
    });

    const result = await articleService.getArticleInfo('missing');
    const failure = expectFail(result);

    assert.equal(failure.code, NOT_FOUND);
    assert.equal(failure.msg, '文章不存在');
});

test('articleService.getArticleInfo 处理可空字段与空分类标签列表', async (t) => {
    let classIdsArg: string[] | undefined;
    let tagIdsArg: string[] | undefined;

    t.mock.method(articleModel, 'getArticleInfo', async () => createArticleRow({
        articleCover: null,
        classType: null,
        tagType: '',
        createDate: new Date(2024, 0, 2, 3, 4, 5)
    }));
    t.mock.method(classModel, 'getAllClass', async (classIds?: string[]) => {
        classIdsArg = classIds;
        return [];
    });
    t.mock.method(tagModel, 'getAllTag', async (tagIds?: string[]) => {
        tagIdsArg = tagIds;
        return [];
    });

    const result = await articleService.getArticleInfo('a1');
    const data = expectSuccessData<ArticleRow & {
        createDate: string
        articleCoverInfo: { key: string | null; url: string }
        classTypeList: ClassOptionRow[]
        tagTypeList: TagRow[]
    }>(result);

    assert.equal(data.createDate, '2024-01-02 03:04:05');
    assert.deepEqual(data.articleCoverInfo, { key: null, url: '' });
    assert.deepEqual(data.classTypeList, []);
    assert.deepEqual(data.tagTypeList, []);
    assert.deepEqual(classIdsArg, []);
    assert.deepEqual(tagIdsArg, []);
});

test('articleService.getArticleInfo 拆分逗号分隔的分类与标签 id', async (t) => {
    t.mock.method(articleModel, 'getArticleInfo', async () => createArticleRow({
        classType: '1,3',
        tagType: '2,3'
    }));
    t.mock.method(classModel, 'getAllClass', async (classIds?: string[]) => {
        assert.deepEqual(classIds, ['1', '3']);
        return classOptions.filter(item => classIds?.includes(String(item.classId)));
    });
    t.mock.method(tagModel, 'getAllTag', async (tagIds?: string[]) => {
        assert.deepEqual(tagIds, ['2', '3']);
        return [createTagRow(2, 'TS'), createTagRow(3, 'Node')];
    });

    const result = await articleService.getArticleInfo('a1');
    const data = expectSuccessData<{ classTypeList: ClassOptionRow[]; tagTypeList: TagRow[] }>(result);

    assert.deepEqual(data.classTypeList.map(item => item.classId), [1, 3]);
    assert.deepEqual(data.tagTypeList.map(item => item.tagId), [2, 3]);
});

test('articleService.getContent 文章不存在返回 NOT_FOUND', async (t) => {
    t.mock.method(articleModel, 'getContent', async () => undefined);

    const result = await articleService.getContent('missing');
    const failure = expectFail(result);

    assert.equal(failure.code, NOT_FOUND);
    assert.equal(failure.msg, '文章不存在');
});

test('articleService.getContent 保留可空 articleContent', async (t) => {
    t.mock.method(articleModel, 'getContent', async () => ({ articleId: 'a1', articleContent: null }));

    const result = await articleService.getContent('a1');
    const data = expectSuccessData<{ articleId: string; articleContent: string | null }>(result);

    assert.deepEqual(data, { articleId: 'a1', articleContent: null });
});

test('articleService.updatePublish 按当前状态边界切换并仅在发布时恢复文章', async (t) => {
    const calls: Array<{ method: string; args: unknown[] }> = [];

    t.mock.method(articleModel, 'recoverArticle', async (articleId: string) => {
        calls.push({ method: 'recover', args: [articleId] });
    });
    t.mock.method(articleModel, 'updatePublish', async (articleId: string, isPublish: number) => {
        calls.push({ method: 'publish', args: [articleId, isPublish] });
    });

    expectSuccessData(await articleService.updatePublish('a1', '0'));
    expectSuccessData(await articleService.updatePublish('a1', '1'));
    expectSuccessData(await articleService.updatePublish('a2', 'unexpected'));

    assert.deepEqual(calls, [
        { method: 'recover', args: ['a1'] },
        { method: 'publish', args: ['a1', 1] },
        { method: 'publish', args: ['a1', 0] },
        { method: 'publish', args: ['a2', 0] }
    ]);
});

test('articleService.getCurrentArticles 透传模型结果', async (t) => {
    const rows = [{ articleId: 'a1', articleTitle: '标题', createDate: new Date(2024, 0, 1) }];
    t.mock.method(articleModel, 'getCurrentArticles', async () => rows);

    const result = await articleService.getCurrentArticles();

    assert.equal(expectSuccessData<typeof rows>(result), rows);
});

test('userService.login 用户不存在返回失败', async (t) => {
    t.mock.method(userModel, 'login', async () => undefined);

    const result = await userService.login('nobody', 'pass');
    const failure = expectFail(result);

    assert.equal(failure.code, PARAMS_INVALID);
    assert.equal(failure.msg, '用户名或密码错误');
});

test('userService.login 禁用账号拒绝登录', async (t) => {
    const salt = 'abc';
    const user: LoginUserRow = {
        userId: 'u1',
        userName: 'admin',
        salt,
        password: createLegacyPassword('right', salt),
        loginTime: 0,
        allowLoginDate: null,
        status: 1
    };
    t.mock.method(userModel, 'login', async () => user);
    t.mock.method(userModel, 'updateToken', async () => {
        throw new Error('禁用账号不应更新 token');
    });

    const result = await userService.login('admin', 'right');
    const failure = expectFail(result);

    assert.equal(failure.msg, '账号已被禁用');
});

test('userService.login loginTime 为 null 时按 0 计数并返回剩余次数', async (t) => {
    const salt = 'abc';
    const user: LoginUserRow = {
        userId: 'u1',
        userName: 'admin',
        salt,
        password: createLegacyPassword('right', salt),
        loginTime: null,
        allowLoginDate: null,
        status: 0
    };
    let updated: UpdateLoginTimeData | undefined;

    t.mock.method(userModel, 'login', async () => user);
    t.mock.method(userModel, 'updateLoginTime', async (data: UpdateLoginTimeData) => {
        updated = data;
    });

    const result = await userService.login('admin', 'wrong');
    const failure = expectFail(result);

    assert.equal(failure.code, PARAMS_INVALID);
    assert.equal(failure.msg, '用户名或密码错误');
    assert.deepEqual(failure.data, { loginTime: 9 });
    assert.deepEqual(updated, { allowLoginDate: '', loginTime: 1, username: 'admin' });
});

test('userService.login 登录次数达到 10 且仍在锁定期时拒绝登录', async (t) => {
    const future = new Date(Date.now() + 10 * 60 * 1000);
    const salt = 'abc';
    const user: LoginUserRow = {
        userId: 'u1',
        userName: 'admin',
        salt,
        password: createLegacyPassword('right', salt),
        loginTime: 10,
        allowLoginDate: future,
        status: 0
    };

    t.mock.method(userModel, 'login', async () => user);
    t.mock.method(userModel, 'updateLoginTime', async () => {
        throw new Error('锁定期内不应更新登录次数');
    });

    const result = await userService.login('admin', 'right');
    const failure = expectFail(result);

    assert.equal(failure.code, PARAMS_INVALID);
    assert.equal(failure.msg, '登录错误次数超过10次，请10分钟后再试!');
    assert.deepEqual(failure.data, { allowLoginDate: future });
});

test('userService.login lock 已过期且 loginTime=10 时重置计数', async (t) => {
    const salt = 'abc';
    const user: LoginUserRow = {
        userId: 'u1',
        userName: 'admin',
        salt,
        password: createLegacyPassword('right', salt),
        loginTime: 10,
        allowLoginDate: new Date(Date.now() - 60 * 1000),
        status: 0
    };
    let updated: UpdateLoginTimeData | undefined;

    t.mock.method(userModel, 'login', async () => user);
    t.mock.method(userModel, 'updateLoginTime', async (data: UpdateLoginTimeData) => {
        updated = data;
    });

    const result = await userService.login('admin', 'wrong');
    const failure = expectFail(result);

    assert.deepEqual(failure.data, { loginTime: 9 });
    assert.equal(updated?.loginTime, 1);
});

test('userService.login 第 10 次密码错误时写入锁定时间', async (t) => {
    const salt = 'abc';
    const user: LoginUserRow = {
        userId: 'u1',
        userName: 'admin',
        salt,
        password: createLegacyPassword('right', salt),
        loginTime: 9,
        allowLoginDate: null,
        status: 0
    };
    let updated: UpdateLoginTimeData | undefined;

    t.mock.method(userModel, 'login', async () => user);
    t.mock.method(userModel, 'updateLoginTime', async (data: UpdateLoginTimeData) => {
        updated = data;
    });

    const result = await userService.login('admin', 'wrong');
    const failure = expectFail(result);

    assert.deepEqual(failure.data, { loginTime: 0 });
    if (!updated) {
        throw new Error('未更新登录次数');
    }
    assert.equal(updated.loginTime, 10);
    assert.equal(typeof updated.allowLoginDate, 'string');
    assert.match(updated.allowLoginDate ?? '', /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/);
});

test('userService.login 成功时升级旧版密码哈希并保存 token 哈希', async (t) => {
    const salt = 'abc';
    const user: LoginUserRow = {
        userId: 'u1',
        userName: 'admin',
        salt,
        password: createLegacyPassword('oldpass', salt),
        loginTime: 5,
        allowLoginDate: null,
        status: 0
    };
    let upgraded: { userId: string; hash: PasswordHash } | undefined;
    let loginUpdate: UpdateLoginTimeData | undefined;
    let tokenUpdate: { userId: string; tokens: { accessToken?: string; refreshToken?: string } } | undefined;

    t.mock.method(userModel, 'login', async () => user);
    t.mock.method(userModel, 'updatePassword', async (userId: string, hash: PasswordHash) => {
        upgraded = { userId, hash };
    });
    t.mock.method(userModel, 'updateLoginTime', async (data: UpdateLoginTimeData) => {
        loginUpdate = data;
    });
    t.mock.method(userModel, 'updateToken', async (userId: string, tokens: { accessToken?: string; refreshToken?: string }) => {
        tokenUpdate = { userId, tokens };
    });

    const result = await userService.login('admin', 'oldpass');
    const token = expectSuccessData<TokenInfo>(result);

    assert.equal(typeof token.accessToken, 'string');
    assert.equal(typeof token.refreshToken, 'string');
    assert.equal(typeof token.exp, 'number');

    if (!upgraded) {
        throw new Error('旧版哈希未升级');
    }
    assert.equal(upgraded.userId, 'u1');
    assert.ok(upgraded.hash.password.startsWith('scrypt$'));
    assert.equal(upgraded.hash.salt.length, 32);

    assert.equal(loginUpdate?.loginTime, 0);
    assert.equal(loginUpdate?.username, 'admin');
    assert.equal(typeof loginUpdate?.lastLoginDate, 'string');

    assert.equal(tokenUpdate?.userId, 'u1');
    assert.equal(tokenUpdate?.tokens.accessToken?.length, 64);
    assert.equal(tokenUpdate?.tokens.refreshToken?.length, 64);
});

test('userService.login 已是 scrypt 哈希时不再重复升级密码', async (t) => {
    const hash = await encrypt('right');
    const user: LoginUserRow = {
        userId: 'u1',
        userName: 'admin',
        salt: hash.salt,
        password: hash.password,
        loginTime: 0,
        allowLoginDate: null,
        status: 0
    };

    t.mock.method(userModel, 'login', async () => user);
    t.mock.method(userModel, 'updatePassword', async () => {
        throw new Error('scrypt 哈希不应再次升级');
    });
    t.mock.method(userModel, 'updateLoginTime', async () => undefined);
    t.mock.method(userModel, 'updateToken', async () => undefined);

    const result = await userService.login('admin', 'right');

    expectSuccessData<TokenInfo>(result);
});

test('userService.getUserInfo 用户不存在返回 NOT_FOUND', async (t) => {
    t.mock.method(userModel, 'getUserInfo', async () => undefined);

    const result = await userService.getUserInfo('missing');
    const failure = expectFail(result);

    assert.equal(failure.code, NOT_FOUND);
    assert.equal(failure.msg, '用户不存在');
});

test('userService.getUserInfo 头像为空时返回空 avatarUrl', async (t) => {
    const userInfo: UserInfoRow = {
        userId: 'u1',
        userName: 'admin',
        userType: 2,
        avatar: null,
        signature: null,
        email: null,
        lastLoginDate: null
    };
    t.mock.method(userModel, 'getUserInfo', async () => userInfo);

    const result = await userService.getUserInfo('u1');
    const data = expectSuccessData<{ userInfo: UserInfoRow & { avatarUrl: string } }>(result);

    assert.equal(data.userInfo.avatarUrl, '');
    assert.equal(data.userInfo.userId, 'u1');
});

test('userService.updatePassword 用户不存在返回 NOT_FOUND', async (t) => {
    t.mock.method(userModel, 'checkPassword', async () => undefined);

    const result = await userService.updatePassword('missing', 'newPass', 'oldPass');
    const failure = expectFail(result);

    assert.equal(failure.code, NOT_FOUND);
    assert.equal(failure.msg, '用户不存在');
});

test('userService.updatePassword 旧密码错误返回失败', async (t) => {
    const salt = 'abc';
    const passwordRow: UserPasswordRow = {
        salt,
        password: createLegacyPassword('oldPass', salt)
    };
    t.mock.method(userModel, 'checkPassword', async () => passwordRow);

    const result = await userService.updatePassword('u1', 'newPass', 'wrongPass');
    const failure = expectFail(result);

    assert.equal(failure.msg, '旧密码错误');
});

test('userService.updatePassword 旧密码正确时保存新密码哈希', async (t) => {
    const salt = 'abc';
    const passwordRow: UserPasswordRow = {
        salt,
        password: createLegacyPassword('oldPass', salt)
    };
    let saved: { userId: string; hash: PasswordHash } | undefined;

    t.mock.method(userModel, 'checkPassword', async () => passwordRow);
    t.mock.method(userModel, 'updatePassword', async (userId: string, hash: PasswordHash) => {
        saved = { userId, hash };
    });

    const result = await userService.updatePassword('u1', 'newPass', 'oldPass');

    expectSuccessData(result);
    if (!saved) {
        throw new Error('未保存新密码');
    }
    assert.equal(saved.userId, 'u1');
    assert.ok(saved.hash.password.startsWith('scrypt$'));
});

test('userService.updateUserInfo 透传参数', async (t) => {
    let args: string[] | undefined;
    t.mock.method(userModel, 'updateUserInfo', async (avatar: string, signature: string, email: string, userId: string) => {
        args = [avatar, signature, email, userId];
    });

    const result = await userService.updateUserInfo('avatar.png', '签名', 'test@example.com', 'u1');

    expectSuccessData(result);
    assert.deepEqual(args, ['avatar.png', '签名', 'test@example.com', 'u1']);
});

test('userService.loginOut 将 token 哈希后传给模型', async (t) => {
    let savedHash = '';
    t.mock.method(userModel, 'loginOut', async (accessToken: string) => {
        savedHash = accessToken;
    });

    const result = await userService.loginOut('access-token');

    expectSuccessData(result);
    assert.equal(savedHash, encryptToken('access-token'));
    assert.equal(savedHash.length, 64);
});

test('userService.initAdmin 管理员已存在时返回失败', async (t) => {
    t.mock.method(userModel, 'checkAdmin', async () => ({ userId: 'u1' }));
    t.mock.method(userModel, 'newUser', async () => {
        throw new Error('管理员已存在时不应重复创建');
    });

    const result = await userService.initAdmin();
    const failure = expectFail(result);

    assert.equal(failure.msg, '管理员已初始化');
});

test('userService.initAdmin 管理员不存在时创建默认管理员', async (t) => {
    let created: NewUserData | undefined;
    t.mock.method(userModel, 'checkAdmin', async () => undefined);
    t.mock.method(userModel, 'newUser', async (data: NewUserData) => {
        created = data;
    });

    const result = await userService.initAdmin();
    const data = expectSuccessData<{ username: string }>(result);

    assert.equal(data.username, 'admin');
    if (!created) {
        throw new Error('未创建管理员');
    }
    assert.equal(created.username, 'admin');
    assert.equal(created.userType, 2);
    assert.equal(created.status, 0);
    assert.ok(created.password.startsWith('scrypt$'));
    assert.equal(created.salt.length, 32);
    assert.equal(created.userId.length, 32);
});

test('commonService.validCode 返回数组类型验证码', () => {
    const result = commonService.validCode();
    const data = expectSuccessData<{ validCode: string | string[] }>(result);

    if (!Array.isArray(data.validCode)) {
        throw new Error('validCode 应为数组');
    }
    assert.equal(data.validCode.length, 4);
    for (const char of data.validCode) {
        assert.equal(char.length, 1);
    }
});

test('commonService.refreshToken 生成并保存新 token 哈希', async (t) => {
    let saved: { userId: string; tokens: { accessToken?: string; refreshToken?: string } } | undefined;
    t.mock.method(userModel, 'updateToken', async (userId: string, tokens: { accessToken?: string; refreshToken?: string }) => {
        saved = { userId, tokens };
    });

    const result = await commonService.refreshToken('u1');
    const token = expectSuccessData<TokenInfo>(result);

    assert.equal(typeof token.accessToken, 'string');
    if (!saved) {
        throw new Error('未保存 token');
    }
    assert.equal(saved.userId, 'u1');
    assert.equal(saved.tokens.accessToken?.length, 64);
    assert.equal(saved.tokens.refreshToken?.length, 64);
});

test('commonService.getUploadToken 按逗号拆分 keys', () => {
    const result = commonService.getUploadToken('a,b', 'avatar');
    const data = expectSuccessData<Array<{ key: string; token: string; url: string }>>(result);

    assert.deepEqual(data.map(item => item.key), ['a', 'b']);
    assert.ok(data.every(item => item.token.length > 0));
    assert.ok(data.every(item => typeof item.url === 'string'));

    const single = commonService.getUploadToken('a', '');
    const singleData = expectSuccessData<Array<{ key: string; token: string; url: string }>>(single);
    assert.deepEqual(singleData.map(item => item.key), ['a']);
});

test('commonService.getAsideInfo 聚合统计与网站信息', async (t) => {
    t.mock.method(tagModel, 'getTagCount', async () => 5);
    t.mock.method(classModel, 'getClassCount', async () => 3);
    t.mock.method(articleModel, 'getArticleCount', async () => 10);
    t.mock.method(webInfoModel, 'getWebInfo', async () => [{ param_key: 'WEB_TITLE', param_value: '博客' }]);

    const result = await commonService.getAsideInfo();
    const data = expectSuccessData<{
        articleCount: number
        classCount: number
        tagCount: number
        webInfo: Record<string, unknown>
    }>(result);

    assert.deepEqual(data, {
        articleCount: 10,
        classCount: 3,
        tagCount: 5,
        webInfo: { WEB_TITLE: '博客' }
    });
});

test('commonService.getComment 构建评论树并保留可空父级边界', async (t) => {
    const comments: CommentRow[] = [
        createCommentRow({ commentId: 1, commentLevel: 1 }),
        createCommentRow({ commentId: 2, commentLevel: 2, parentCommentId: 1 }),
        createCommentRow({ commentId: 3, commentLevel: 2, parentCommentId: 99 }),
        createCommentRow({ commentId: 4, commentLevel: 2, parentCommentId: null })
    ];
    t.mock.method(commonModel, 'getComment', async (articleId: string) => {
        assert.equal(articleId, 'a1');
        return comments;
    });

    const result = await commonService.getComment('a1');
    const data = expectSuccessData<{ commentList: CommentTreeNode[]; count: number }>(result);

    assert.equal(data.count, 4);
    assert.equal(data.commentList.length, 1);
    assert.equal(data.commentList[0].commentId, 1);
    assert.deepEqual(data.commentList[0].children.map(child => child.commentId), [2]);
});

test('commonService.getComment 空评论列表返回空树', async (t) => {
    t.mock.method(commonModel, 'getComment', async () => []);

    const result = await commonService.getComment('a1');
    const data = expectSuccessData<{ commentList: CommentTreeNode[]; count: number }>(result);

    assert.deepEqual(data, { commentList: [], count: 0 });
});

test('commonService.addComment 将空父级与回复 id 归一为 0', async (t) => {
    const saved: AddCommentData[] = [];
    t.mock.method(commonModel, 'addComment', async (data: AddCommentData) => {
        saved.push({ ...data });
    });

    expectSuccessData(await commonService.addComment({ userName: 'u', content: 'c', articleId: 'a1' }));
    expectSuccessData(await commonService.addComment({
        userName: 'u', content: 'c', articleId: 'a1', parentCommentId: null, replyCommentId: 5
    }));
    expectSuccessData(await commonService.addComment({
        userName: 'u', content: 'c', articleId: 'a1', parentCommentId: '3', replyCommentId: 0
    }));

    assert.equal(saved[0].parentCommentId, 0);
    assert.equal(saved[0].replyCommentId, 0);
    assert.equal(saved[1].parentCommentId, 0);
    assert.equal(saved[1].replyCommentId, 5);
    assert.equal(saved[2].parentCommentId, '3');
    assert.equal(saved[2].replyCommentId, 0);
});

test('commonService.getTimeLine 空列表返回空时间线', async (t) => {
    t.mock.method(articleModel, 'getTimeLine', async () => []);

    const result = await commonService.getTimeLine();
    const data = expectSuccessData<{ list: unknown[]; total: number }>(result);

    assert.deepEqual(data, { list: [], total: 0 });
});

test('commonService.getTimeLine 按年份分组并保留月份', async (t) => {
    t.mock.method(articleModel, 'getTimeLine', async () => [
        { articleId: 'a1', articleTitle: '标题1', createDate: new Date(2024, 0, 5) },
        { articleId: 'a2', articleTitle: '标题2', createDate: new Date(2024, 2, 10) },
        { articleId: 'a3', articleTitle: '标题3', createDate: new Date(2023, 11, 31) }
    ]);

    const result = await commonService.getTimeLine();
    const data = expectSuccessData<{
        list: Array<{ year: string; list: Array<{ articleId: string; articleTitle: string; month: string }> }>
        total: number
    }>(result);

    assert.equal(data.total, 3);
    assert.deepEqual(data.list, [
        {
            year: '2024',
            list: [
                { articleId: 'a1', articleTitle: '标题1', month: '01-05' },
                { articleId: 'a2', articleTitle: '标题2', month: '03-10' }
            ]
        },
        {
            year: '2023',
            list: [{ articleId: 'a3', articleTitle: '标题3', month: '12-31' }]
        }
    ]);
});

test('classService.getClassList 映射序号与日期并拒绝非法分页', async (t) => {
    t.mock.method(classModel, 'getClassList', async (page: number, pageSize: number) => {
        assert.deepEqual([page, pageSize], [5, 5]);
        return {
            classList: [createClassRow(1, '前端'), createClassRow(2, '后端')],
            total: 2
        };
    });

    const result = await classService.getClassList('2', '5');
    const data = expectSuccessData<{
        classList: Array<ClassRow & { index: number; createDate: string }>
        pagination: { total: number; page: number; pageSize: number }
    }>(result);

    assert.deepEqual(data.pagination, { total: 2, page: 2, pageSize: 5 });
    assert.equal(data.classList[0].index, 6);
    assert.equal(data.classList[1].index, 7);
    assert.equal(data.classList[0].createDate, '2024-01-02 03:04:05');

    assertParamsInvalid(await classService.getClassList('abc', '10'));
    assertParamsInvalid(await classService.getClassList('1', '101'));
});

test('classService.getClassInfo 不存在返回 NOT_FOUND，存在时返回可空字段', async (t) => {
    t.mock.method(classModel, 'getClassInfo', async (classId: string) => {
        if (classId === 'missing') {
            return undefined;
        }
        return createClassRow(1, '前端');
    });

    const missingResult = await classService.getClassInfo('missing');
    const failure = expectFail(missingResult);
    assert.equal(failure.code, NOT_FOUND);
    assert.equal(failure.msg, '分类不存在');

    const foundResult = await classService.getClassInfo('1');
    const data = expectSuccessData<ClassRow>(foundResult);
    assert.equal(data.classId, 1);
    assert.equal(data.classType, null);
    assert.equal(data.classDesc, null);
});

test('classService.getClass 统计文章数并忽略逗号边界误匹配', async (t) => {
    t.mock.method(classModel, 'getClass', async () => [
        { classId: 1, className: '前端' },
        { classId: 2, className: '后端' }
    ]);
    t.mock.method(articleModel, 'getArticles', async () => [
        { classType: null },
        { classType: '1,2' },
        { classType: '11' },
        { classType: '3' },
        { classType: '2' }
    ]);

    const result = await classService.getClass();

    assert.deepEqual(result, [
        { classId: 1, className: '前端', count: 1 },
        { classId: 2, className: '后端', count: 2 }
    ]);
});

test('classService.newClass 与 updateClass 支持数字类型 classType', async (t) => {
    const calls: Array<{ method: string; args: unknown[] }> = [];
    t.mock.method(classModel, 'newClass', async (
        classCode: string, className: string, classType: string | number, classDesc: string
    ) => {
        calls.push({ method: 'newClass', args: [classCode, className, classType, classDesc] });
    });
    t.mock.method(classModel, 'updateClass', async (
        classId: string, classCode: string, className: string, classType: string | number, classDesc: string
    ) => {
        calls.push({ method: 'updateClass', args: [classId, classCode, className, classType, classDesc] });
    });

    expectSuccessData(await classService.newClass('C1', '前端', 2, '描述'));
    expectSuccessData(await classService.updateClass('1', 'C1', '前端', 2, '描述'));

    assert.deepEqual(calls, [
        { method: 'newClass', args: ['C1', '前端', 2, '描述'] },
        { method: 'updateClass', args: ['1', 'C1', '前端', 2, '描述'] }
    ]);
});

test('tagService.getTagList 映射序号日期并保留可空分类名', async (t) => {
    t.mock.method(tagModel, 'getTagList', async (page: number, pageSize: number) => {
        assert.deepEqual([page, pageSize], [0, 10]);
        return {
            tagList: [{
                tagId: 1,
                tagName: 'TS',
                classType: 1,
                tagDesc: null,
                createDate: new Date(2024, 0, 2, 3, 4, 5),
                className: null
            }],
            total: 1
        };
    });

    const result = await tagService.getTagList('1', '10');
    const data = expectSuccessData<{
        tagList: Array<TagListItemRow & { index: number; createDate: string }>
        pagination: { total: number; page: number; pageSize: number }
    }>(result);

    assert.deepEqual(data.pagination, { total: 1, page: 1, pageSize: 10 });
    assert.equal(data.tagList[0].index, 1);
    assert.equal(data.tagList[0].className, null);
    assert.equal(data.tagList[0].createDate, '2024-01-02 03:04:05');
});

test('tagService.getTagInfo 不存在返回 NOT_FOUND，存在时返回可空描述', async (t) => {
    t.mock.method(tagModel, 'getTagInfo', async (tagId: string) => {
        if (tagId === 'missing') {
            return undefined;
        }
        return createTagRow(1, 'TS');
    });

    const missingResult = await tagService.getTagInfo('missing');
    const failure = expectFail(missingResult);
    assert.equal(failure.code, NOT_FOUND);
    assert.equal(failure.msg, '标签不存在');

    const foundResult = await tagService.getTagInfo('1');
    const data = expectSuccessData<TagRow>(foundResult);
    assert.equal(data.tagId, 1);
    assert.equal(data.tagDesc, null);
});

test('webInfoService.getWebInfo 转换头像、横幅与普通配置并处理空结果', async (t) => {
    t.mock.method(webInfoModel, 'getWebInfo', async () => [
        { param_key: 'WEB_TITLE', param_value: 'MyBlog' },
        { param_key: 'WEB_AVATAR', param_value: 'avatar.png' },
        { param_key: 'WEB_BANNER', param_value: '' }
    ]);

    const result = await webInfoService.getWebInfo();
    const data = result.paramData;

    assert.equal(data.WEB_TITLE, 'MyBlog');
    const avatar = data.WEB_AVATAR;
    if (typeof avatar === 'string') {
        throw new Error('WEB_AVATAR 应为对象');
    }
    assert.equal(avatar.key, 'avatar.png');
    assert.ok(avatar.url.length > 0);

    const banner = data.WEB_BANNER;
    if (typeof banner === 'string') {
        throw new Error('WEB_BANNER 应为对象');
    }
    assert.deepEqual(banner, { url: '', key: '' });
});

test('webInfoService.getWebInfo 空结果返回空配置', async (t) => {
    t.mock.method(webInfoModel, 'getWebInfo', async () => []);

    const result = await webInfoService.getWebInfo();

    assert.deepEqual(result.paramData, {});
});

test('webInfoService.saveWebInfo 使用事务内 upsert 任务保存配置', async (t) => {
    const savedTasks: Array<Array<{ sql: string; values?: unknown[] }>> = [];
    t.mock.method(webInfoModel, 'saveWebInfo', async (tasks: Array<{ sql: string; values?: unknown[] }>) => {
        savedTasks.push(tasks);
    });

    const result = await webInfoService.saveWebInfo({ WEB_TITLE: 'MyBlog', WEB_DESC: '描述' });

    expectSuccessData(result);
    assert.equal(savedTasks.length, 1);
    assert.equal(savedTasks[0].length, 2);
    for (const task of savedTasks[0]) {
        assert.equal(
            task.sql,
            'insert into web_info (param_key, param_value) values (?,?) on duplicate key update param_value = values(param_value)'
        );
    }
    assert.deepEqual(savedTasks[0][0].values, ['WEB_TITLE', 'MyBlog']);
    assert.deepEqual(savedTasks[0][1].values, ['WEB_DESC', '描述']);
});

test('webInfoService.saveWebInfo 空对象时提交空任务列表', async (t) => {
    const savedTasks: Array<Array<{ sql: string; values?: unknown[] }>> = [];
    t.mock.method(webInfoModel, 'saveWebInfo', async (tasks: Array<{ sql: string; values?: unknown[] }>) => {
        savedTasks.push(tasks);
    });

    const result = await webInfoService.saveWebInfo({});

    expectSuccessData(result);
    assert.deepEqual(savedTasks, [[]]);
});

test('webInfoService.saveWebInfo 拒绝非法结构与未在白名单内的配置项', async (t) => {
    t.mock.method(webInfoModel, 'saveWebInfo', async () => {
        throw new Error('非法参数不应写数据库');
    });

    assertParamsInvalid(await webInfoService.saveWebInfo({ UNKNOWN_KEY: 'x' }));
    assertParamsInvalid(await webInfoService.saveWebInfo({ WEB_DESC: 123 as unknown as string }));
    assertParamsInvalid(await webInfoService.saveWebInfo(null as unknown as Record<string, string>));
    assertParamsInvalid(await webInfoService.saveWebInfo([] as unknown as Record<string, string>));
    assertParamsInvalid(await webInfoService.saveWebInfo('WEB_TITLE' as unknown as Record<string, string>));
});

test('testService.test 返回 userList', async (t) => {
    const rows = [{ userId: 'u1', userName: 'admin' }];
    t.mock.method(testModel, 'test', async () => rows);

    const result = await testService.test();

    assert.equal(result.userList, rows);
});

test('articleService.editArticle 透传文章基础信息并返回成功', async (t) => {
    let saved: EditArticleData | undefined;
    t.mock.method(articleModel, 'editArticle', async (data: EditArticleData) => {
        saved = data;
    });
    const input: EditArticleData = {
        articleId: 'a1',
        articleTitle: '标题',
        articleSubtitle: '副标题',
        articleKeyword: '关键词',
        articleInfo: '简介',
        articleCover: 'cover.png',
        classType: '1',
        tagType: '2'
    };

    const result = await articleService.editArticle(input);

    assert.equal(expectSuccessData<string>(result), 'success');
    assert.deepEqual(saved, input);
});

test('articleService.saveContent 透传文章 id 与内容并返回成功', async (t) => {
    const calls: Array<[string, string]> = [];
    t.mock.method(articleModel, 'saveContent', async (articleId: string, content: string) => {
        calls.push([articleId, content]);
    });

    const result = await articleService.saveContent('a1', '# 内容');

    assert.equal(expectSuccessData<string>(result), 'success');
    assert.deepEqual(calls, [['a1', '# 内容']]);
});

test('articleService.deleteArticle 与 recoverArticle 透传文章 id 并返回成功', async (t) => {
    const deletedIds: string[] = [];
    const recoveredIds: string[] = [];
    t.mock.method(articleModel, 'deleteArticle', async (articleId: string) => {
        deletedIds.push(articleId);
    });
    t.mock.method(articleModel, 'recoverArticle', async (articleId: string) => {
        recoveredIds.push(articleId);
    });

    const deleteResult = await articleService.deleteArticle('a1');
    const recoverResult = await articleService.recoverArticle('a1');

    assert.equal(expectSuccessData<string>(deleteResult), 'success');
    assert.equal(expectSuccessData<string>(recoverResult), 'success');
    assert.deepEqual(deletedIds, ['a1']);
    assert.deepEqual(recoveredIds, ['a1']);
});

test('classService.deleteClass 透传分类 id 并返回成功', async (t) => {
    const deletedIds: string[] = [];
    t.mock.method(classModel, 'deleteClass', async (classId: string) => {
        deletedIds.push(classId);
    });

    const result = await classService.deleteClass('c1');

    assert.equal(expectSuccessData<string>(result), 'success');
    assert.deepEqual(deletedIds, ['c1']);
});

test('classService.getAllClass 透传可选 id 列表并返回模型结果', async (t) => {
    const receivedArgs: Array<string[] | undefined> = [];
    const classRows: ClassOptionRow[] = [
        { classId: 1, classCode: 'C1', className: '前端', classType: 1 }
    ];
    t.mock.method(classModel, 'getAllClass', async (classIds?: string[]) => {
        receivedArgs.push(classIds);
        return classRows;
    });

    const first = await classService.getAllClass();
    const second = await classService.getAllClass(['1', '2']);

    assert.equal(expectSuccessData<ClassOptionRow[]>(first), classRows);
    assert.equal(expectSuccessData<ClassOptionRow[]>(second), classRows);
    assert.deepEqual(receivedArgs, [undefined, ['1', '2']]);
});

test('tagService.newTag 透传参数并返回成功', async (t) => {
    const calls: Array<[string, string, string]> = [];
    t.mock.method(tagModel, 'newTag', async (tagName: string, classType: string, tagDesc: string) => {
        calls.push([tagName, classType, tagDesc]);
    });

    const result = await tagService.newTag('TS', '1', '描述');

    assert.equal(expectSuccessData<string>(result), 'success');
    assert.deepEqual(calls, [['TS', '1', '描述']]);
});

test('tagService.updateTag 透传参数并返回成功', async (t) => {
    const calls: Array<[string, string, string, string]> = [];
    t.mock.method(tagModel, 'updateTag', async (tagId: string, tagName: string, classType: string, tagDesc: string) => {
        calls.push([tagId, tagName, classType, tagDesc]);
    });

    const result = await tagService.updateTag('t1', 'TS', '1', '描述');

    assert.equal(expectSuccessData<string>(result), 'success');
    assert.deepEqual(calls, [['t1', 'TS', '1', '描述']]);
});

test('tagService.deleteTag 透传标签 id 并返回成功', async (t) => {
    const deletedIds: string[] = [];
    t.mock.method(tagModel, 'deleteTag', async (tagId: string) => {
        deletedIds.push(tagId);
    });

    const result = await tagService.deleteTag('t1');

    assert.equal(expectSuccessData<string>(result), 'success');
    assert.deepEqual(deletedIds, ['t1']);
});

test('tagService.getAllTag 透传可选 id 列表并返回模型结果', async (t) => {
    const receivedArgs: Array<string[] | undefined> = [];
    const tagRows: TagRow[] = [
        { tagId: 1, tagName: 'TS', classType: 1, tagDesc: '描述', createDate: new Date(2024, 0, 1) }
    ];
    t.mock.method(tagModel, 'getAllTag', async (tagIds?: string[]) => {
        receivedArgs.push(tagIds);
        return tagRows;
    });

    const first = await tagService.getAllTag();
    const second = await tagService.getAllTag(['1']);

    assert.equal(expectSuccessData<TagRow[]>(first), tagRows);
    assert.equal(expectSuccessData<TagRow[]>(second), tagRows);
    assert.deepEqual(receivedArgs, [undefined, ['1']]);
});


test('commonService.addComment 默认一级评论并拒绝非法评论等级与超长内容', async (t) => {
    const saved: AddCommentData[] = [];
    t.mock.method(commonModel, 'addComment', async (data: AddCommentData) => {
        saved.push({ ...data });
    });

    expectSuccessData(await commonService.addComment({
        userName: 'user', content: '评论', articleId: 'a1'
    }));
    expectSuccessData(await commonService.addComment({
        userName: 'user', content: '回复', articleId: 'a1', commentLevel: '2'
    }));
    assert.equal(saved[0].commentLevel, 1);
    assert.equal(saved[1].commentLevel, 2);

    assertParamsInvalid(await commonService.addComment({
        userName: 'user', content: '评论', articleId: 'a1', commentLevel: 3
    }));
    assertParamsInvalid(await commonService.addComment({
        userName: 'user', content: '评论', articleId: 'a1', commentLevel: 'abc'
    }));
    assertParamsInvalid(await commonService.addComment({
        userName: 'u'.repeat(51), content: '评论', articleId: 'a1'
    }));
    assertParamsInvalid(await commonService.addComment({
        userName: 'user', content: 'c'.repeat(2001), articleId: 'a1'
    }));
    assert.equal(saved.length, 2);
});

test('commonService.getUploadToken 校验 keys 数量、空 key 与长度', () => {
    const result = commonService.getUploadToken(' a.png , b.png ', '');
    const data = expectSuccessData<Array<{ key: string; token: string; url: string }>>(result);
    assert.deepEqual(data.map(item => item.key), ['a.png', 'b.png']);
    assert.equal(data.every(item => item.token.length > 0), true);

    assertParamsInvalid(commonService.getUploadToken('', ''));
    assertParamsInvalid(commonService.getUploadToken('a', null));
    assertParamsInvalid(commonService.getUploadToken(123 as unknown as string, ''));
    assertParamsInvalid(commonService.getUploadToken(['a'] as unknown as string, ''));
    assertParamsInvalid(commonService.getUploadToken('a', 123 as unknown as string));
    assertParamsInvalid(commonService.getUploadToken(' , , ', ''));
    assertParamsInvalid(commonService.getUploadToken('a'.repeat(256), ''));
    assertParamsInvalid(commonService.getUploadToken(Array.from({ length: 51 }, (_, i) => `k${i}`).join(','), ''));
    const undefinedThumbnail = expectSuccessData<Array<{ key: string }>>(
        commonService.getUploadToken('a.png', undefined)
    );
    assert.deepEqual(undefinedThumbnail.map(item => item.key), ['a.png']);
});

test('tagService.getTagList 拒绝非法分页并映射空列表', async (t) => {
    const calls: Array<[number, number]> = [];
    t.mock.method(tagModel, 'getTagList', async (page: number, pageSize: number) => {
        calls.push([page, pageSize]);
        return { tagList: [], total: 0 };
    });

    assertParamsInvalid(await tagService.getTagList('0', '10'));
    assertParamsInvalid(await tagService.getTagList('1', '101'));
    assertParamsInvalid(await tagService.getTagList('1', ['10'] as unknown as string));

    const result = await tagService.getTagList('2', '5');
    const data = expectSuccessData<{
        tagList: TagListItemRow[]
        pagination: { total: number; page: number; pageSize: number }
    }>(result);

    assert.deepEqual(data, {
        tagList: [],
        pagination: { total: 0, page: 2, pageSize: 5 }
    });
    assert.deepEqual(calls, [[5, 5]]);
});

test('articleService.getArticleList 管理员支持数字状态并逐项校验查询字段类型', async (t) => {
    const calls: Array<[number, number, string, string, string, number]> = [];
    t.mock.method(articleModel, 'getArticleList', async (
        page: number, pageSize: number, query: string, classType: string, tagType: string, articleStatus: number
    ) => {
        calls.push([page, pageSize, query, classType, tagType, articleStatus]);
        return { articleData: [], total: 0 };
    });

    expectSuccessData(await articleService.getArticleList('1', '10', undefined, undefined, undefined, 3, true));
    expectSuccessData(await articleService.getArticleList('1', '10', '', '', '', ' 2 ', true));
    expectSuccessData(await articleService.getArticleList('1', '10', '', '', '', '0', true));
    assertParamsInvalid(await articleService.getArticleList('1', '10', ['a'], '', '', '0', true));
    assertParamsInvalid(await articleService.getArticleList('1', '10', '', ['a'], '', '0', true));
    assertParamsInvalid(await articleService.getArticleList('1', '10', '', '', ['a'], '0', true));
    assertParamsInvalid(await articleService.getArticleList('1', '10', '', '', '', {} as unknown, true));
    assert.deepEqual(calls, [
        [0, 10, '', '', '', 3],
        [0, 10, '', '', '', 2],
        [0, 10, '', '', '', 0]
    ]);
});

test('commonService.addComment 校验 articleId 与空白字段及默认等级', async (t) => {
    const saved: AddCommentData[] = [];
    t.mock.method(commonModel, 'addComment', async (data: AddCommentData) => {
        saved.push({ ...data });
    });

    expectSuccessData(await commonService.addComment({
        userName: 'u', content: 'c', articleId: 'a1', commentLevel: null as unknown as string
    }));
    expectSuccessData(await commonService.addComment({
        userName: 'u', content: 'c', articleId: 'a1', commentLevel: ''
    }));
    assert.equal(saved[0].commentLevel, 1);
    assert.equal(saved[1].commentLevel, 1);

    assertParamsInvalid(await commonService.addComment({ userName: '  ', content: 'c', articleId: 'a1' }));
    assertParamsInvalid(await commonService.addComment({ userName: 'u', content: '  ', articleId: 'a1' }));
    assertParamsInvalid(await commonService.addComment({ userName: 'u', content: 'c', articleId: '  ' }));
    assertParamsInvalid(await commonService.addComment({ userName: 'u', content: 'c', articleId: 'a'.repeat(65) }));
});

test('webInfoService.saveWebInfo 拒绝超长配置值', async (t) => {
    t.mock.method(webInfoModel, 'saveWebInfo', async () => {
        throw new Error('超长参数不应写数据库');
    });

    assertParamsInvalid(await webInfoService.saveWebInfo({ WEB_TITLE: 'a'.repeat(5001) }));
});
