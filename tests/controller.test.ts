import test from 'node:test';
import assert from 'node:assert/strict';
import type { NextFunction, Request, RequestHandler, Response } from 'express';
import '../src/types/express';
import {
    articleController,
    classController,
    commonController,
    tagController,
    userController,
    webInfoController
} from '../src/controllers/index';
import {
    articleService,
    classService,
    commonService,
    tagService,
    userService,
    webInfoService
} from '../src/services/index';
import { success, fail } from '../src/utils/resultHelper';
import { FAIL, PARAMS_INVALID } from '../src/utils/statusCode';
import { TIME } from '../src/config';
import type { AddCommentData, EditArticleData, NewArticleData } from '../src/types/db';

interface ApiResult {
    status: boolean;
    code: number;
    msg: string;
    data: unknown;
}

interface CookieCall {
    name: string;
    value: string;
    options?: Record<string, unknown>;
}

interface MockResponse {
    res: Response;
    responses: ApiResult[];
    cookies: CookieCall[];
    clearedCookies: string[];
}

const createMockRes = (): MockResponse => {
    const responses: ApiResult[] = [];
    const cookies: CookieCall[] = [];
    const clearedCookies: string[] = [];
    const res = {} as Response;
    res.json = ((body: ApiResult): Response => {
        responses.push(body);
        return res;
    }) as Response['json'];
    res.cookie = ((name: string, value: string, options?: Record<string, unknown>): Response => {
        cookies.push({ name, value, options });
        return res;
    }) as Response['cookie'];
    res.clearCookie = ((name: string): Response => {
        clearedCookies.push(name);
        return res;
    }) as Response['clearCookie'];
    return { res, responses, cookies, clearedCookies };
};

interface ControllerRequestOptions {
    body?: Record<string, unknown>;
    query?: Record<string, unknown>;
    data?: { userId: string } | null;
    headers?: Record<string, string>;
    cookies?: Record<string, string>;
    ip?: string;
}

interface ControllerCallResult {
    result: ApiResult;
    cookies: CookieCall[];
    clearedCookies: string[];
}

const callControllerDetailed = async (
    handler: RequestHandler,
    options: ControllerRequestOptions = {}
): Promise<ControllerCallResult> => {
    const { res, responses, cookies, clearedCookies } = createMockRes();
    const headers = options.headers ?? {};
    const req = {
        body: options.body ?? {},
        query: options.query ?? {},
        data: options.data === null ? undefined : (options.data ?? { userId: 'test-user' }),
        headers,
        cookies: options.cookies ?? {},
        ip: options.ip,
        get: (name: string) => headers[name.toLowerCase()]
    } as unknown as Request;
    let nextCalled = false;
    const next: NextFunction = () => {
        nextCalled = true;
    };

    await handler(req, res, next);

    assert.equal(nextCalled, false);
    assert.equal(responses.length, 1);
    return { result: responses[0], cookies, clearedCookies };
};

const callController = async (
    handler: RequestHandler,
    options: ControllerRequestOptions = {}
): Promise<ApiResult> => {
    const { result } = await callControllerDetailed(handler, options);
    return result;
};

const assertParamsInvalid = (result: ApiResult): void => {
    assert.equal(result.status, false);
    assert.equal(result.code, PARAMS_INVALID);
    assert.equal(result.msg, '参数错误');
};

const newArticleBody = {
    articleTitle: '测试文章',
    articleInfo: '文章简介',
    articleCover: 'cover.png',
    classType: '1',
    tagType: '1'
};

const newArticleRequiredFields = ['articleTitle', 'articleInfo', 'articleCover', 'classType', 'tagType'] as const;

for (const field of newArticleRequiredFields) {
    test(`newArticle 缺少 ${field} 时返回参数错误`, async () => {
        const result = await callController(articleController.newArticle, {
            body: { ...newArticleBody, [field]: '' }
        });

        assertParamsInvalid(result);
    });
}

test('newArticle 必填字段为空白时返回参数错误', async () => {
    const result = await callController(articleController.newArticle, {
        body: { ...newArticleBody, articleTitle: '   ' }
    });

    assertParamsInvalid(result);
});

const editArticleRequiredFields = ['articleId', ...newArticleRequiredFields] as const;

for (const field of editArticleRequiredFields) {
    test(`editArticle 缺少 ${field} 时返回参数错误`, async () => {
        const result = await callController(articleController.editArticle, {
            body: { ...newArticleBody, articleId: '1', [field]: '' }
        });

        assertParamsInvalid(result);
    });
}

test('saveContent 缺少 articleId 时返回参数错误', async () => {
    const result = await callController(articleController.saveContent, {
        body: { articledContent: '# 内容' }
    });

    assertParamsInvalid(result);
});

test('saveContent articleId 为空白时返回参数错误', async () => {
    const result = await callController(articleController.saveContent, {
        body: { articleId: '   ' }
    });

    assertParamsInvalid(result);
});

for (const handlerName of ['deleteArticle', 'recoverArticle'] as const) {
    test(`${handlerName} 缺少 articleId 时返回参数错误`, async () => {
        const result = await callController(articleController[handlerName], { query: {} });

        assertParamsInvalid(result);
    });

    test(`${handlerName} articleId 为空白时返回参数错误`, async () => {
        const result = await callController(articleController[handlerName], { query: { articleId: '  ' } });

        assertParamsInvalid(result);
    });
}

test('updatePublish 缺少 articleId 时返回参数错误', async () => {
    const result = await callController(articleController.updatePublish, {
        query: { isPublish: '1' }
    });

    assertParamsInvalid(result);
});

test('updatePublish isPublish 非法时返回参数错误', async () => {
    const result = await callController(articleController.updatePublish, {
        query: { articleId: '1', isPublish: '2' }
    });

    assertParamsInvalid(result);
});

test('updatePublish 缺少 isPublish 时返回参数错误', async () => {
    const result = await callController(articleController.updatePublish, {
        query: { articleId: '1' }
    });

    assertParamsInvalid(result);
});

const newClassBody = {
    classCode: 'C1',
    className: '前端',
    classType: 1,
    classDesc: ''
};

for (const field of ['classCode', 'className'] as const) {
    test(`newClass 缺少 ${field} 时返回参数错误`, async () => {
        const result = await callController(classController.newClass, {
            body: { ...newClassBody, [field]: '' }
        });

        assertParamsInvalid(result);
    });
}

test('newClass 必填字段为空白时返回参数错误', async () => {
    const result = await callController(classController.newClass, {
        body: { ...newClassBody, classCode: '   ' }
    });

    assertParamsInvalid(result);
});

const updateClassRequiredFields = ['classId', 'classCode', 'className'] as const;

for (const field of updateClassRequiredFields) {
    test(`updateClass 缺少 ${field} 时返回参数错误`, async () => {
        const result = await callController(classController.updateClass, {
            body: { ...newClassBody, classId: '1', [field]: '' }
        });

        assertParamsInvalid(result);
    });
}

test('deleteClass 缺少 classId 时返回参数错误', async () => {
    const result = await callController(classController.deleteClass, { body: {} });

    assertParamsInvalid(result);
});

test('getClassInfo 缺少 classId 时返回参数错误', async () => {
    const result = await callController(classController.getClassInfo, { query: {} });

    assertParamsInvalid(result);
});

const newTagBody = {
    tagName: 'TS',
    classType: '1',
    tagDesc: ''
};

for (const field of ['tagName', 'classType'] as const) {
    test(`newTag 缺少 ${field} 时返回参数错误`, async () => {
        const result = await callController(tagController.newTag, {
            body: { ...newTagBody, [field]: '' }
        });

        assertParamsInvalid(result);
    });
}

test('newTag 必填字段为空白时返回参数错误', async () => {
    const result = await callController(tagController.newTag, {
        body: { ...newTagBody, tagName: '   ' }
    });

    assertParamsInvalid(result);
});

const updateTagRequiredFields = ['tagId', 'tagName', 'classType'] as const;

for (const field of updateTagRequiredFields) {
    test(`updateTag 缺少 ${field} 时返回参数错误`, async () => {
        const result = await callController(tagController.updateTag, {
            body: { ...newTagBody, tagId: '1', [field]: '' }
        });

        assertParamsInvalid(result);
    });
}

test('deleteTag 缺少 tagId 时返回参数错误', async () => {
    const result = await callController(tagController.deleteTag, { body: {} });

    assertParamsInvalid(result);
});

test('getTagInfo 缺少 tagId 时返回参数错误', async () => {
    const result = await callController(tagController.getTagInfo, { query: {} });

    assertParamsInvalid(result);
});

test('getUserInfo 缺少 userId 时返回参数错误', async () => {
    const result = await callController(userController.getUserInfo, {
        query: {},
        data: null
    });

    assertParamsInvalid(result);
});

test('getUserInfo userId 为空白时返回参数错误', async () => {
    const result = await callController(userController.getUserInfo, {
        query: { userId: '   ' },
        data: null
    });

    assertParamsInvalid(result);
});

const assertPasswordMismatchFail = (result: ApiResult): void => {
    assert.equal(result.status, false);
    assert.equal(result.code, FAIL);
    assert.equal(result.msg, '两次密码输入不一致');
};

test('updatePassword 新密码为空时返回失败', async () => {
    const result = await callController(userController.updatePassword, {
        body: { oldPass: 'oldPass', newPass: '', checkPass: '' }
    });

    assertPasswordMismatchFail(result);
});

test('updatePassword 两次密码不一致时返回失败', async () => {
    const result = await callController(userController.updatePassword, {
        body: { oldPass: 'oldPass', newPass: 'newPass1', checkPass: 'newPass2' }
    });

    assertPasswordMismatchFail(result);
});

test('updateUserInfo 缺少登录用户信息时返回参数错误', async () => {
    const result = await callController(userController.updateUserInfo, {
        body: { avatar: 'avatar.png', signature: '签名', email: 'test@example.com', userId: 'u1' },
        data: null
    });

    assertParamsInvalid(result);
});

test('updateUserInfo 忽略请求体中的 userId 并使用 token 中的用户', async (t) => {
    const calls: Array<[string, string, string, string]> = [];
    t.mock.method(
        userService,
        'updateUserInfo',
        async (avatar: string, signature: string, email: string, userId: string) => {
            calls.push([avatar, signature, email, userId]);
            return success();
        }
    );

    const result = await callController(userController.updateUserInfo, {
        body: { avatar: 'avatar.png', signature: '签名', email: 'a@b.com', userId: 'victim' },
        data: { userId: 'auth-user' }
    });

    assert.deepEqual(calls, [['avatar.png', '签名', 'a@b.com', 'auth-user']]);
    assert.deepEqual(result, { status: true, code: 200, msg: 'success', data: null });
});

test('saveWebInfo 缺少 paramObj 时返回参数错误', async () => {
    const result = await callController(webInfoController.saveWebInfo, { body: {} });

    assertParamsInvalid(result);
});

test('saveWebInfo paramObj 为 null 时返回参数错误', async () => {
    const result = await callController(webInfoController.saveWebInfo, { body: { paramObj: null } });

    assertParamsInvalid(result);
});

test('getArticleList 默认与自定义查询参数均透传至服务并返回结果', async (t) => {
    const calls: Array<[string, string, string, string, string, string]> = [];
    const listData = { articleList: [], pagination: { total: 0, page: 1, pageSize: 10 } };
    t.mock.method(
        articleService,
        'getArticleList',
        async (page: string, pageSize: string, query: string, classType: string, tagType: string, articleStatus: string) => {
            calls.push([page, pageSize, query, classType, tagType, articleStatus]);
            return success(listData);
        }
    );

    const defaultResult = await callController(articleController.getArticleList);
    const customResult = await callController(articleController.getArticleList, {
        query: {
            page: '2',
            pageSize: '20',
            query: 'TS',
            classType: '1',
            tagType: '2',
            articleStatus: '1'
        }
    });

    assert.deepEqual(calls, [
        ['1', '10', '', '', '', '0'],
        ['2', '20', 'TS', '1', '2', '1']
    ]);
    assert.deepEqual(defaultResult, { status: true, code: 200, msg: 'success', data: listData });
    assert.deepEqual(customResult, { status: true, code: 200, msg: 'success', data: listData });
});

test('newArticle 参数合法时补齐 userId 调用服务并返回成功', async (t) => {
    let saved: Omit<NewArticleData, 'username'> | undefined;
    t.mock.method(articleService, 'newArticle', async (info: Omit<NewArticleData, 'username'>) => {
        saved = info;
        return success();
    });

    const result = await callController(articleController.newArticle, {
        body: newArticleBody,
        data: { userId: 'u1' }
    });

    assert.deepEqual(result, { status: true, code: 200, msg: 'success', data: null });
    assert.deepEqual(saved, {
        articleTitle: '测试文章',
        articleSubtitle: '',
        articleKeyword: '',
        articleInfo: '文章简介',
        articleCover: 'cover.png',
        classType: '1',
        tagType: '1',
        userId: 'u1'
    });
});

test('editArticle 参数合法时透传文章基础信息并返回成功', async (t) => {
    let saved: EditArticleData | undefined;
    t.mock.method(articleService, 'editArticle', async (info: EditArticleData) => {
        saved = info;
        return success();
    });

    const result = await callController(articleController.editArticle, {
        body: {
            ...newArticleBody,
            articleId: 'a1',
            articleSubtitle: '副标题',
            articleKeyword: '关键词'
        }
    });

    assert.deepEqual(result, { status: true, code: 200, msg: 'success', data: null });
    assert.deepEqual(saved, {
        articleId: 'a1',
        articleTitle: '测试文章',
        articleSubtitle: '副标题',
        articleKeyword: '关键词',
        articleInfo: '文章简介',
        articleCover: 'cover.png',
        classType: '1',
        tagType: '1'
    });
});

test('saveContent 参数合法时透传文章 id 与内容并返回成功', async (t) => {
    const calls: Array<[string, string]> = [];
    t.mock.method(articleService, 'saveContent', async (articleId: string, content: string) => {
        calls.push([articleId, content]);
        return success();
    });

    const result = await callController(articleController.saveContent, {
        body: { articleId: 'a1', articledContent: '# 内容' }
    });

    assert.deepEqual(result, { status: true, code: 200, msg: 'success', data: null });
    assert.deepEqual(calls, [['a1', '# 内容']]);
});

test('deleteArticle 与 recoverArticle 参数合法时调用服务并返回成功', async (t) => {
    const deletedIds: string[] = [];
    const recoveredIds: string[] = [];
    t.mock.method(articleService, 'deleteArticle', async (articleId: string) => {
        deletedIds.push(articleId);
        return success();
    });
    t.mock.method(articleService, 'recoverArticle', async (articleId: string) => {
        recoveredIds.push(articleId);
        return success();
    });

    const deleteResult = await callController(articleController.deleteArticle, { query: { articleId: 'a1' } });
    const recoverResult = await callController(articleController.recoverArticle, { query: { articleId: 'a2' } });

    assert.deepEqual(deleteResult, { status: true, code: 200, msg: 'success', data: null });
    assert.deepEqual(recoverResult, { status: true, code: 200, msg: 'success', data: null });
    assert.deepEqual(deletedIds, ['a1']);
    assert.deepEqual(recoveredIds, ['a2']);
});

test('updatePublish 接受 0 和 1 状态并透传至服务', async (t) => {
    const calls: Array<[string, string]> = [];
    t.mock.method(articleService, 'updatePublish', async (articleId: string, isPublish: string) => {
        calls.push([articleId, isPublish]);
        return success();
    });

    const publishResult = await callController(articleController.updatePublish, {
        query: { articleId: 'a1', isPublish: '0' }
    });
    const unpublishResult = await callController(articleController.updatePublish, {
        query: { articleId: 'a1', isPublish: '1' }
    });

    assert.deepEqual(publishResult, { status: true, code: 200, msg: 'success', data: null });
    assert.deepEqual(unpublishResult, { status: true, code: 200, msg: 'success', data: null });
    assert.deepEqual(calls, [['a1', '0'], ['a1', '1']]);
});

test('getArticleInfo、getContent 与 getCurrentArticles 转发服务成功或失败结果', async (t) => {
    const articleInfo = { articleId: 'a1', articleTitle: '标题' };
    const content = { articleId: 'a1', articleContent: '# 内容' };
    const currentArticles = [{ articleId: 'a1' }];
    t.mock.method(articleService, 'getArticleInfo', async () => success(articleInfo));
    t.mock.method(articleService, 'getContent', async (articleId: string) => {
        if (articleId === 'missing') {
            return fail('文章不存在', -4004);
        }
        return success(content);
    });
    t.mock.method(articleService, 'getCurrentArticles', async () => success(currentArticles));

    const infoResult = await callController(articleController.getArticleInfo, { query: { articleId: 'a1' } });
    const contentResult = await callController(articleController.getContent, { query: { articleId: 'a1' } });
    const missingResult = await callController(articleController.getContent, { query: { articleId: 'missing' } });
    const currentResult = await callController(articleController.getCurrentArticles);

    assert.deepEqual(infoResult, { status: true, code: 200, msg: 'success', data: articleInfo });
    assert.deepEqual(contentResult, { status: true, code: 200, msg: 'success', data: content });
    assert.deepEqual(missingResult, { status: false, code: -4004, msg: '文章不存在', data: {} });
    assert.deepEqual(currentResult, { status: true, code: 200, msg: 'success', data: currentArticles });
});

test('getClassList 默认与自定义分页参数透传至服务并返回结果', async (t) => {
    const calls: Array<[string, string]> = [];
    const listData = { classList: [], pagination: { total: 0, page: 1, pageSize: 10 } };
    t.mock.method(classService, 'getClassList', async (page: string, pageSize: string) => {
        calls.push([page, pageSize]);
        return success(listData);
    });

    const defaultResult = await callController(classController.getClassList);
    const customResult = await callController(classController.getClassList, {
        query: { page: '3', pageSize: '15' }
    });

    assert.deepEqual(calls, [['1', '10'], ['3', '15']]);
    assert.deepEqual(defaultResult, { status: true, code: 200, msg: 'success', data: listData });
    assert.deepEqual(customResult, { status: true, code: 200, msg: 'success', data: listData });
});

test('newClass 与 updateClass 参数合法时透传字段并返回成功', async (t) => {
    const created: Array<[string, string, string | number, string]> = [];
    const updated: Array<[string, string, string, string | number, string]> = [];
    t.mock.method(
        classService,
        'newClass',
        async (classCode: string, className: string, classType: string | number, classDesc: string) => {
            created.push([classCode, className, classType, classDesc]);
            return success();
        }
    );
    t.mock.method(
        classService,
        'updateClass',
        async (classId: string, classCode: string, className: string, classType: string | number, classDesc: string) => {
            updated.push([classId, classCode, className, classType, classDesc]);
            return success();
        }
    );

    const newResult = await callController(classController.newClass, { body: newClassBody });
    const updateResult = await callController(classController.updateClass, {
        body: { ...newClassBody, classId: 'c1' }
    });

    assert.deepEqual(newResult, { status: true, code: 200, msg: 'success', data: null });
    assert.deepEqual(updateResult, { status: true, code: 200, msg: 'success', data: null });
    assert.deepEqual(created, [['C1', '前端', 1, '']]);
    assert.deepEqual(updated, [['c1', 'C1', '前端', 1, '']]);
});

test('deleteClass、getClassInfo、getAllClass 与 getClass 参数合法时调用服务', async (t) => {
    const deletedIds: string[] = [];
    const classInfo = { classId: 1, className: '前端' };
    const allClasses = [{ classId: 1, className: '前端' }];
    const classCounts = [{ classId: 1, className: '前端', count: 2 }];
    t.mock.method(classService, 'deleteClass', async (classId: string) => {
        deletedIds.push(classId);
        return success();
    });
    t.mock.method(classService, 'getClassInfo', async () => success(classInfo));
    t.mock.method(classService, 'getAllClass', async () => success(allClasses));
    t.mock.method(classService, 'getClass', async () => classCounts);

    const deleteResult = await callController(classController.deleteClass, { body: { classId: 'c1' } });
    const infoResult = await callController(classController.getClassInfo, { query: { classId: '1' } });
    const allResult = await callController(classController.getAllClass);
    const countResult = await callController(classController.getClass);

    assert.deepEqual(deleteResult, { status: true, code: 200, msg: 'success', data: null });
    assert.deepEqual(infoResult, { status: true, code: 200, msg: 'success', data: classInfo });
    assert.deepEqual(allResult, { status: true, code: 200, msg: 'success', data: allClasses });
    assert.deepEqual(countResult, { status: true, code: 200, msg: 'success', data: classCounts });
    assert.deepEqual(deletedIds, ['c1']);
});

test('getTagList 默认与自定义分页参数透传至服务并返回结果', async (t) => {
    const calls: Array<[string, string]> = [];
    const listData = { tagList: [], pagination: { total: 0, page: 1, pageSize: 10 } };
    t.mock.method(tagService, 'getTagList', async (page: string, pageSize: string) => {
        calls.push([page, pageSize]);
        return success(listData);
    });

    const defaultResult = await callController(tagController.getTagList);
    const customResult = await callController(tagController.getTagList, {
        query: { page: '2', pageSize: '5' }
    });

    assert.deepEqual(calls, [['1', '10'], ['2', '5']]);
    assert.deepEqual(defaultResult, { status: true, code: 200, msg: 'success', data: listData });
    assert.deepEqual(customResult, { status: true, code: 200, msg: 'success', data: listData });
});

test('newTag 与 updateTag 参数合法时透传字段并返回成功', async (t) => {
    const created: Array<[string, string, string]> = [];
    const updated: Array<[string, string, string, string]> = [];
    t.mock.method(tagService, 'newTag', async (tagName: string, classType: string, tagDesc: string) => {
        created.push([tagName, classType, tagDesc]);
        return success();
    });
    t.mock.method(
        tagService,
        'updateTag',
        async (tagId: string, tagName: string, classType: string, tagDesc: string) => {
            updated.push([tagId, tagName, classType, tagDesc]);
            return success();
        }
    );

    const newResult = await callController(tagController.newTag, { body: newTagBody });
    const updateResult = await callController(tagController.updateTag, {
        body: { ...newTagBody, tagId: 't1' }
    });

    assert.deepEqual(newResult, { status: true, code: 200, msg: 'success', data: null });
    assert.deepEqual(updateResult, { status: true, code: 200, msg: 'success', data: null });
    assert.deepEqual(created, [['TS', '1', '']]);
    assert.deepEqual(updated, [['t1', 'TS', '1', '']]);
});

test('deleteTag、getTagInfo 与 getAllTag 参数合法时调用服务', async (t) => {
    const deletedIds: string[] = [];
    const tagInfo = { tagId: 1, tagName: 'TS' };
    const allTags = [{ tagId: 1, tagName: 'TS' }];
    t.mock.method(tagService, 'deleteTag', async (tagId: string) => {
        deletedIds.push(tagId);
        return success();
    });
    t.mock.method(tagService, 'getTagInfo', async () => success(tagInfo));
    t.mock.method(tagService, 'getAllTag', async () => success(allTags));

    const deleteResult = await callController(tagController.deleteTag, { body: { tagId: 't1' } });
    const infoResult = await callController(tagController.getTagInfo, { query: { tagId: '1' } });
    const allResult = await callController(tagController.getAllTag);

    assert.deepEqual(deleteResult, { status: true, code: 200, msg: 'success', data: null });
    assert.deepEqual(infoResult, { status: true, code: 200, msg: 'success', data: tagInfo });
    assert.deepEqual(allResult, { status: true, code: 200, msg: 'success', data: allTags });
    assert.deepEqual(deletedIds, ['t1']);
});

test('initValidCode 返回验证码服务结果', async (t) => {
    t.mock.method(commonService, 'validCode', () => success(['A', 'B', 'C', 'D']));

    const result = await callController(commonController.initValidCode);

    assert.deepEqual(result, { status: true, code: 200, msg: 'success', data: ['A', 'B', 'C', 'D'] });
});

test('refreshToken 成功时设置 HttpOnly Cookie，失败或缺少 accessToken 时不设置', async (t) => {
    t.mock.method(commonService, 'refreshToken', async (userId: string) => {
        if (userId === 'failed-user') {
            return fail('无效的token', -4001);
        }
        if (userId === 'empty-user') {
            return success({ accessToken: '', refreshToken: '', exp: 0 });
        }
        return success({ accessToken: 'new-access-token', refreshToken: 'new-refresh-token', exp: 1000 });
    });

    const successCall = await callControllerDetailed(commonController.refreshToken, {
        data: { userId: 'u1' }
    });
    const emptyCall = await callControllerDetailed(commonController.refreshToken, {
        data: { userId: 'empty-user' }
    });
    const failedCall = await callControllerDetailed(commonController.refreshToken, {
        data: { userId: 'failed-user' }
    });

    assert.deepEqual(successCall.result.data, {
        accessToken: 'new-access-token',
        refreshToken: 'new-refresh-token',
        exp: 1000
    });
    assert.deepEqual(successCall.cookies, [
        {
            name: 'ak',
            value: 'new-access-token',
            options: {
                httpOnly: true,
                sameSite: 'lax',
                secure: false,
                maxAge: TIME.DAY * 1000
            }
        }
    ]);
    assert.equal(emptyCall.cookies.length, 0);
    assert.equal(failedCall.cookies.length, 0);
    assert.deepEqual(failedCall.result, { status: false, code: -4001, msg: '无效的token', data: {} });
});

test('getUploadToken 缺少 keys 时返回参数错误，合法时透传参数并返回结果', async (t) => {
    const calls: Array<[string, string]> = [];
    const tokenData = { token: 'upload-token' };
    t.mock.method(commonService, 'getUploadToken', (keys: string, thumbnail: string) => {
        calls.push([keys, thumbnail]);
        return success(tokenData);
    });

    const invalidResult = await callController(commonController.getUploadToken, { body: {} });
    const defaultResult = await callController(commonController.getUploadToken, {
        body: { keys: 'a.png,b.png' }
    });
    const customResult = await callController(commonController.getUploadToken, {
        body: { keys: 'a.png', thumbnail: 'avatar' }
    });

    assertParamsInvalid(invalidResult);
    assert.deepEqual(calls, [['a.png,b.png', ''], ['a.png', 'avatar']]);
    assert.deepEqual(defaultResult, { status: true, code: 200, msg: 'success', data: tokenData });
    assert.deepEqual(customResult, { status: true, code: 200, msg: 'success', data: tokenData });
});

test('getAsideInfo 与 getTimeLine 返回服务结果', async (t) => {
    const asideData = { articleCount: 3, commentCount: 5 };
    const timelineData = [{ year: '2024', list: [] }];
    t.mock.method(commonService, 'getAsideInfo', async () => success(asideData));
    t.mock.method(commonService, 'getTimeLine', async () => success(timelineData));

    const asideResult = await callController(commonController.getAsideInfo);
    const timelineResult = await callController(commonController.getTimeLine);

    assert.deepEqual(asideResult, { status: true, code: 200, msg: 'success', data: asideData });
    assert.deepEqual(timelineResult, { status: true, code: 200, msg: 'success', data: timelineData });
});

test('getComment 缺少 articleId 时返回参数错误，合法时调用服务并返回结果', async (t) => {
    const receivedIds: string[] = [];
    const comments = [{ commentId: 1, content: '评论' }];
    t.mock.method(commonService, 'getComment', async (articleId: string) => {
        receivedIds.push(articleId);
        return success(comments);
    });

    const invalidResult = await callController(commonController.getComment, { query: { articleId: '   ' } });
    const successResultData = await callController(commonController.getComment, {
        query: { articleId: 'a1' }
    });

    assertParamsInvalid(invalidResult);
    assert.deepEqual(receivedIds, ['a1']);
    assert.deepEqual(successResultData, { status: true, code: 200, msg: 'success', data: comments });
});

test('addComment 缺少必填字段时返回参数错误，合法时透传数据并返回成功', async (t) => {
    const saved: AddCommentData[] = [];
    t.mock.method(commonService, 'addComment', async (data: AddCommentData) => {
        saved.push(data);
        return success();
    });
    const invalidCases = [
        { content: '评论', articleId: 'a1' },
        { userName: '张三', articleId: 'a1' },
        { userName: '张三', content: '评论' }
    ];

    for (const body of invalidCases) {
        const invalidResult = await callController(commonController.addComment, { body });
        assertParamsInvalid(invalidResult);
    }

    const validResult = await callController(commonController.addComment, {
        body: {
            userName: '张三',
            content: '评论',
            articleId: 'a1',
            commentLevel: 1,
            parentCommentId: 0,
            parentCommentUserName: '',
            replyCommentId: 0,
            replyCommentUserName: ''
        }
    });

    assert.equal(saved.length, 1);
    assert.deepEqual(saved[0], {
        userName: '张三',
        content: '评论',
        articleId: 'a1',
        commentLevel: 1,
        parentCommentId: 0,
        parentCommentUserName: '',
        replyCommentId: 0,
        replyCommentUserName: ''
    });
    assert.deepEqual(validResult, { status: true, code: 200, msg: 'success', data: null });
});

test('login 校验用户名密码，成功时设置 Cookie，失败时不设置', async (t) => {
    t.mock.method(userService, 'login', async (username: string, password: string) => {
        if (password === 'wrong') {
            return fail('账号或密码错误', FAIL);
        }
        return success({
            accessToken: `${username}-access-token`,
            refreshToken: `${username}-refresh-token`,
            exp: 1000
        });
    });

    const emptyUsername = await callController(userController.login, {
        body: { username: '   ', password: 'secret' }
    });
    const emptyPassword = await callController(userController.login, {
        body: { username: 'admin', password: '' }
    });
    const successCall = await callControllerDetailed(userController.login, {
        body: { username: 'admin', password: 'secret' }
    });
    const failedCall = await callControllerDetailed(userController.login, {
        body: { username: 'admin', password: 'wrong' }
    });

    assert.equal(emptyUsername.status, false);
    assert.equal(emptyUsername.code, PARAMS_INVALID);
    assert.equal(emptyUsername.msg, '用户名或密码不能为空');
    assert.equal(emptyPassword.status, false);
    assert.equal(emptyPassword.code, PARAMS_INVALID);
    assert.equal(successCall.result.status, true);
    assert.deepEqual(successCall.cookies, [
        {
            name: 'ak',
            value: 'admin-access-token',
            options: {
                httpOnly: true,
                sameSite: 'lax',
                secure: false,
                maxAge: TIME.DAY * 1000
            }
        }
    ]);
    assert.equal(failedCall.cookies.length, 0);
    assert.deepEqual(failedCall.result, {
        status: false,
        code: FAIL,
        msg: '账号或密码错误',
        data: {}
    });
});

test('login 在生产环境为 Cookie 启用 secure', async (t) => {
    const originalEnv = process.env.NODE_ENV;
    process.env.NODE_ENV = 'production';
    try {
        t.mock.method(userService, 'login', async () => success({
            accessToken: 'prod-access-token',
            refreshToken: 'prod-refresh-token',
            exp: 1000
        }));

        const { cookies } = await callControllerDetailed(userController.login, {
            body: { username: 'admin', password: 'secret' }
        });

        assert.equal(cookies.length, 1);
        assert.equal(cookies[0].options?.secure, true);
    } finally {
        if (originalEnv === undefined) {
            delete process.env.NODE_ENV;
        } else {
            process.env.NODE_ENV = originalEnv;
        }
    }
});

test('getUserInfo 优先使用认证用户并支持查询参数回退', async (t) => {
    const receivedIds: string[] = [];
    const userInfo = { userId: 'u1', userName: 'admin' };
    t.mock.method(userService, 'getUserInfo', async (userId: string) => {
        receivedIds.push(userId);
        return success(userInfo);
    });

    const fromAuth = await callController(userController.getUserInfo, {
        data: { userId: 'auth-user' },
        query: { userId: 'query-user' }
    });
    const fromQuery = await callController(userController.getUserInfo, {
        data: null,
        query: { userId: 'query-user' }
    });

    assert.deepEqual(receivedIds, ['auth-user', 'query-user']);
    assert.deepEqual(fromAuth, { status: true, code: 200, msg: 'success', data: userInfo });
    assert.deepEqual(fromQuery, { status: true, code: 200, msg: 'success', data: userInfo });
});

test('loginOut 根据 Authorization 头决定是否调用服务并始终清理 Cookie', async (t) => {
    const loggedOutTokens: string[] = [];
    t.mock.method(userService, 'loginOut', async (accessToken: string) => {
        loggedOutTokens.push(accessToken);
        return success();
    });

    const withoutHeader = await callControllerDetailed(userController.loginOut);
    const withHeader = await callControllerDetailed(userController.loginOut, {
        headers: { authorization: 'Bearer access-token' }
    });

    assert.deepEqual(loggedOutTokens, ['access-token']);
    assert.deepEqual(withoutHeader.clearedCookies, ['ak']);
    assert.deepEqual(withHeader.clearedCookies, ['ak']);
    assert.deepEqual(withoutHeader.result, { status: true, code: 200, msg: 'success', data: null });
    assert.deepEqual(withHeader.result, { status: true, code: 200, msg: 'success', data: null });
});

test('loginOut 缺少 Authorization 时使用 Cookie ak 清理服务端 token', async (t) => {
    const loggedOutTokens: string[] = [];
    t.mock.method(userService, 'loginOut', async (accessToken: string) => {
        loggedOutTokens.push(accessToken);
        return success();
    });

    const fromCookie = await callControllerDetailed(userController.loginOut, {
        cookies: { ak: 'cookie-access-token' }
    });
    const headerPreferred = await callControllerDetailed(userController.loginOut, {
        headers: { authorization: 'Bearer header-access-token' },
        cookies: { ak: 'cookie-access-token' }
    });
    const blankCookie = await callControllerDetailed(userController.loginOut, {
        cookies: { ak: '   ' }
    });

    assert.deepEqual(loggedOutTokens, ['cookie-access-token', 'header-access-token']);
    assert.deepEqual(fromCookie.clearedCookies, ['ak']);
    assert.deepEqual(headerPreferred.clearedCookies, ['ak']);
    assert.deepEqual(blankCookie.clearedCookies, ['ak']);
    assert.deepEqual(fromCookie.result, { status: true, code: 200, msg: 'success', data: null });
    assert.deepEqual(headerPreferred.result, { status: true, code: 200, msg: 'success', data: null });
    assert.deepEqual(blankCookie.result, { status: true, code: 200, msg: 'success', data: null });
});

test('updatePassword 参数一致时透传用户与密码字段并返回成功', async (t) => {
    const calls: Array<[string, string, string]> = [];
    t.mock.method(
        userService,
        'updatePassword',
        async (userId: string, newPass: string, oldPass: string) => {
            calls.push([userId, newPass, oldPass]);
            return success();
        }
    );

    const result = await callController(userController.updatePassword, {
        body: { oldPass: 'old', newPass: 'new', checkPass: 'new' },
        data: { userId: 'u1' }
    });

    assert.deepEqual(calls, [['u1', 'new', 'old']]);
    assert.deepEqual(result, { status: true, code: 200, msg: 'success', data: null });
});

test('updatePassword 透传服务失败结果', async (t) => {
    t.mock.method(
        userService,
        'updatePassword',
        async () => fail('旧密码错误')
    );

    const result = await callController(userController.updatePassword, {
        body: { oldPass: 'wrong', newPass: 'new', checkPass: 'new' },
        data: { userId: 'u1' }
    });

    assert.deepEqual(result, { status: false, code: -200, msg: '旧密码错误', data: {} });
});

test('updateUserInfo 参数合法时透传用户信息并返回成功', async (t) => {
    const calls: Array<[string, string, string, string]> = [];
    t.mock.method(
        userService,
        'updateUserInfo',
        async (avatar: string, signature: string, email: string, userId: string) => {
            calls.push([avatar, signature, email, userId]);
            return success();
        }
    );

    const result = await callController(userController.updateUserInfo, {
        body: { avatar: 'avatar.png', signature: '签名', email: 'a@b.com' },
        data: { userId: 'u1' }
    });

    assert.deepEqual(calls, [['avatar.png', '签名', 'a@b.com', 'u1']]);
    assert.deepEqual(result, { status: true, code: 200, msg: 'success', data: null });
});

test('initAdmin 本机请求返回服务结果', async (t) => {
    const adminInfo = { userId: 'admin', userName: 'admin' };
    t.mock.method(userService, 'initAdmin', async () => success(adminInfo));

    const result = await callController(userController.initAdmin, { ip: '127.0.0.1' });

    assert.deepEqual(result, { status: true, code: 200, msg: 'success', data: adminInfo });
});

test('initAdmin 非本机请求且未配置令牌时被拒绝', async (t) => {
    t.mock.method(userService, 'initAdmin', async () => {
        throw new Error('不应调用服务');
    });

    const result = await callController(userController.initAdmin, { ip: '10.0.0.8' });

    assert.deepEqual(result, { status: false, code: PARAMS_INVALID, msg: '禁止初始化管理员', data: {} });
});

test('initAdmin 经代理转发的请求即使来源为本机也被拒绝', async (t) => {
    t.mock.method(userService, 'initAdmin', async () => {
        throw new Error('不应调用服务');
    });

    const result = await callController(userController.initAdmin, {
        ip: '127.0.0.1',
        headers: { 'x-forwarded-for': '203.0.113.10' }
    });

    assert.deepEqual(result, { status: false, code: PARAMS_INVALID, msg: '禁止初始化管理员', data: {} });
});

test('initAdmin 配置令牌时校验 x-init-token 请求头', async (t) => {
    const adminInfo = { userId: 'admin', userName: 'admin' };
    t.mock.method(userService, 'initAdmin', async () => success(adminInfo));
    const originalToken = process.env.INIT_ADMIN_TOKEN;
    process.env.INIT_ADMIN_TOKEN = 'setup-secret';

    try {
        const rejected = await callController(userController.initAdmin, {
            ip: '10.0.0.8',
            headers: { 'x-init-token': 'wrong' }
        });
        const accepted = await callController(userController.initAdmin, {
            ip: '10.0.0.8',
            headers: { 'x-init-token': 'setup-secret' }
        });

        assert.deepEqual(rejected, { status: false, code: PARAMS_INVALID, msg: '禁止初始化管理员', data: {} });
        assert.deepEqual(accepted, { status: true, code: 200, msg: 'success', data: adminInfo });
    } finally {
        if (originalToken === undefined) {
            delete process.env.INIT_ADMIN_TOKEN;
        } else {
            process.env.INIT_ADMIN_TOKEN = originalToken;
        }
    }
});

test('getWebInfo 返回网站信息结果', async (t) => {
    const webInfo = { paramData: { WEB_TITLE: 'MyBlog' } };
    t.mock.method(webInfoService, 'getWebInfo', async () => webInfo);

    const result = await callController(webInfoController.getWebInfo);

    assert.deepEqual(result, { status: true, code: 200, msg: 'success', data: webInfo });
});

test('saveWebInfo 参数合法时透传配置对象并返回成功', async (t) => {
    const savedParams: Array<Record<string, string>> = [];
    t.mock.method(webInfoService, 'saveWebInfo', async (paramObj: Record<string, string>) => {
        savedParams.push(paramObj);
        return success();
    });

    const result = await callController(webInfoController.saveWebInfo, {
        body: { paramObj: { WEB_TITLE: 'MyBlog' } }
    });

    assert.deepEqual(savedParams, [{ WEB_TITLE: 'MyBlog' }]);
    assert.deepEqual(result, { status: true, code: 200, msg: 'success', data: null });
});

test('saveWebInfo 拒绝数组参数并透传服务失败结果', async (t) => {
    t.mock.method(webInfoService, 'saveWebInfo', async () => fail('参数错误', PARAMS_INVALID));

    const arrayResult = await callController(webInfoController.saveWebInfo, {
        body: { paramObj: ['WEB_TITLE'] }
    });
    const failResult = await callController(webInfoController.saveWebInfo, {
        body: { paramObj: { WEB_TITLE: 'MyBlog' } }
    });

    assertParamsInvalid(arrayResult);
    assert.deepEqual(failResult, { status: false, code: PARAMS_INVALID, msg: '参数错误', data: {} });
});

test('文章控制器拒绝非字符串可选字段与正文内容', async () => {
    assertParamsInvalid(await callController(articleController.newArticle, {
        body: { ...newArticleBody, articleSubtitle: ['副标题'] }
    }));
    assertParamsInvalid(await callController(articleController.newArticle, {
        body: { ...newArticleBody, articleKeyword: 123 }
    }));
    assertParamsInvalid(await callController(articleController.editArticle, {
        body: { ...newArticleBody, articleId: 'a1', articleSubtitle: {} }
    }));
    assertParamsInvalid(await callController(articleController.editArticle, {
        body: { ...newArticleBody, articleId: 'a1', articleKeyword: 123 }
    }));
    assertParamsInvalid(await callController(articleController.saveContent, {
        body: { articleId: 'a1', articledContent: 123 }
    }));
});

test('分类控制器拒绝非字符串类型字段与描述', async () => {
    assertParamsInvalid(await callController(classController.newClass, {
        body: { ...newClassBody, classType: true }
    }));
    assertParamsInvalid(await callController(classController.newClass, {
        body: { ...newClassBody, classDesc: [] }
    }));
    assertParamsInvalid(await callController(classController.updateClass, {
        body: { ...newClassBody, classId: 'c1', classType: {} }
    }));
    assertParamsInvalid(await callController(classController.updateClass, {
        body: { ...newClassBody, classId: 'c1', classDesc: 123 }
    }));
});

test('标签控制器拒绝非字符串字段', async () => {
    assertParamsInvalid(await callController(tagController.newTag, {
        body: { ...newTagBody, tagName: 123 }
    }));
    assertParamsInvalid(await callController(tagController.newTag, {
        body: { ...newTagBody, classType: ['1'] }
    }));
    assertParamsInvalid(await callController(tagController.newTag, {
        body: { ...newTagBody, tagDesc: [] }
    }));
    assertParamsInvalid(await callController(tagController.updateTag, {
        body: { ...newTagBody, tagId: 't1', tagName: {} }
    }));
    assertParamsInvalid(await callController(tagController.updateTag, {
        body: { ...newTagBody, tagId: 't1', classType: 1 }
    }));
    assertParamsInvalid(await callController(tagController.updateTag, {
        body: { ...newTagBody, tagId: 't1', tagDesc: 0 }
    }));
});

test('getUploadToken 拒绝非字符串 keys 与 thumbnail', async () => {
    assertParamsInvalid(await callController(commonController.getUploadToken, {
        body: { keys: ['a.png'] }
    }));
    assertParamsInvalid(await callController(commonController.getUploadToken, {
        body: { keys: 'a.png', thumbnail: 123 }
    }));
});

test('addComment 校验长度、articleId 与评论等级边界', async (t) => {
    const saved: AddCommentData[] = [];
    t.mock.method(commonService, 'addComment', async (data: AddCommentData) => {
        saved.push(data);
        return success();
    });

    assertParamsInvalid(await callController(commonController.addComment, {
        body: { userName: 'u'.repeat(51), content: '评论', articleId: 'a1' }
    }));
    assertParamsInvalid(await callController(commonController.addComment, {
        body: { userName: 'user', content: 'c'.repeat(2001), articleId: 'a1' }
    }));
    assertParamsInvalid(await callController(commonController.addComment, {
        body: { userName: 'user', content: '评论', articleId: 'a'.repeat(65) }
    }));
    assertParamsInvalid(await callController(commonController.addComment, {
        body: { userName: 'user', content: '评论', articleId: 'a1', commentLevel: 3 }
    }));

    const emptyLevelResult = await callController(commonController.addComment, {
        body: { userName: 'user', content: '评论', articleId: 'a1', commentLevel: '' }
    });

    assert.equal(saved.length, 1);
    assert.equal(saved[0].commentLevel, '');
    assert.deepEqual(emptyLevelResult, { status: true, code: 200, msg: 'success', data: null });
});

test('login 拒绝非字符串用户名与密码', async () => {
    const arrayUsername = await callController(userController.login, {
        body: { username: ['admin'], password: 'secret' }
    });
    const objectPassword = await callController(userController.login, {
        body: { username: 'admin', password: { value: 'secret' } }
    });

    assert.deepEqual(arrayUsername, {
        status: false,
        code: PARAMS_INVALID,
        msg: '用户名或密码不能为空',
        data: {}
    });
    assert.deepEqual(objectPassword, {
        status: false,
        code: PARAMS_INVALID,
        msg: '用户名或密码不能为空',
        data: {}
    });
});

test('updatePassword 与 updateUserInfo 拒绝非字符串字段', async () => {
    assertPasswordMismatchFail(await callController(userController.updatePassword, {
        body: { oldPass: ['old'], newPass: 'new', checkPass: 'new' }
    }));
    assertPasswordMismatchFail(await callController(userController.updatePassword, {
        body: { oldPass: 'old', newPass: ['new'], checkPass: ['new'] }
    }));

    assertParamsInvalid(await callController(userController.updateUserInfo, {
        body: { avatar: ['a.png'], signature: '签名', email: 'a@b.com' }
    }));
    assertParamsInvalid(await callController(userController.updateUserInfo, {
        body: { avatar: 'a.png', signature: 123, email: 'a@b.com' }
    }));
    assertParamsInvalid(await callController(userController.updateUserInfo, {
        body: { avatar: 'a.png', signature: '签名', email: {} }
    }));
});

test('loginOut 忽略非合法 Bearer 授权头并始终清理 Cookie', async (t) => {
    let called = 0;
    t.mock.method(userService, 'loginOut', async () => {
        called += 1;
        return success();
    });

    const headersList: Array<Record<string, string>> = [
        { authorization: 'Bearer' },
        { authorization: 'Bearer a b' },
        { authorization: 'Basic access-token' },
        { authorization: 'Bearer    ' },
        { authorization: ['Bearer', 'access-token'] as unknown as string }
    ];
    for (const headers of headersList) {
        const result = await callControllerDetailed(userController.loginOut, { headers });
        assert.deepEqual(result.clearedCookies, ['ak']);
    }

    assert.equal(called, 0);
});

test('initAdmin 支持 IPv6 回环地址并拒绝缺失 IP 与各个代理请求头', async (t) => {
    const adminInfo = { userId: 'admin', userName: 'admin' };
    t.mock.method(userService, 'initAdmin', async () => success(adminInfo));

    const mappedIp = await callController(userController.initAdmin, { ip: '::ffff:127.0.0.1' });
    const ipv6Loopback = await callController(userController.initAdmin, { ip: '::1' });
    const missingIp = await callController(userController.initAdmin);
    const forwarded = await callController(userController.initAdmin, {
        ip: '127.0.0.1',
        headers: { forwarded: 'for=203.0.113.10' }
    });

    assert.deepEqual(mappedIp, { status: true, code: 200, msg: 'success', data: adminInfo });
    assert.deepEqual(ipv6Loopback, { status: true, code: 200, msg: 'success', data: adminInfo });
    assert.deepEqual(missingIp, { status: false, code: PARAMS_INVALID, msg: '禁止初始化管理员', data: {} });
    assert.deepEqual(forwarded, { status: false, code: PARAMS_INVALID, msg: '禁止初始化管理员', data: {} });
});

test('initAdmin 配置令牌时缺少请求头也被拒绝', async (t) => {
    t.mock.method(userService, 'initAdmin', async () => {
        throw new Error('缺少令牌不应调用服务');
    });
    const originalToken = process.env.INIT_ADMIN_TOKEN;
    process.env.INIT_ADMIN_TOKEN = 'setup-secret';

    try {
        const result = await callController(userController.initAdmin, { ip: '127.0.0.1' });
        assert.deepEqual(result, { status: false, code: PARAMS_INVALID, msg: '禁止初始化管理员', data: {} });
    } finally {
        if (originalToken === undefined) {
            delete process.env.INIT_ADMIN_TOKEN;
        } else {
            process.env.INIT_ADMIN_TOKEN = originalToken;
        }
    }
});

test('getArticleInfo 与 getContent 根据认证信息透传管理员标记', async (t) => {
    const infoFlags: boolean[] = [];
    const contentFlags: boolean[] = [];
    t.mock.method(articleService, 'getArticleInfo', async (_articleId: string, isAdmin?: boolean) => {
        infoFlags.push(Boolean(isAdmin));
        return success({ articleId: 'a1' });
    });
    t.mock.method(articleService, 'getContent', async (_articleId: string, isAdmin?: boolean) => {
        contentFlags.push(Boolean(isAdmin));
        return success({ articleId: 'a1', articleContent: 'x' });
    });

    await callController(articleController.getArticleInfo, { query: { articleId: 'a1' }, data: null });
    await callController(articleController.getArticleInfo, { query: { articleId: 'a1' } });
    await callController(articleController.getContent, { query: { articleId: 'a1' }, data: null });
    await callController(articleController.getContent, { query: { articleId: 'a1' } });

    assert.deepEqual(infoFlags, [false, true]);
    assert.deepEqual(contentFlags, [false, true]);
});
