import test from 'node:test';
import assert from 'node:assert/strict';
import jwt from 'jsonwebtoken';
import request from 'supertest';
import app from '../app';
import { TOKEN_KEY, TIME } from '../src/config';
import { createToken } from '../src/utils/token';
import { encryptToken } from '../src/utils/encrypt';
import { articleModel, commonModel, tagModel, userModel } from '../src/models/index';
import { commonService } from '../src/services/index';
import { PARAMS_INVALID, SYS_ERROR, TOKEN_INVALID } from '../src/utils/statusCode';

const invalidTokenBody = { code: TOKEN_INVALID, msg: '无效的token' };

const bodyOf = <T>(res: request.Response): T => res.body as T;

test('管理接口收到非法、空值或过期 token 时返回 TOKEN_INVALID 且不查询数据库', async (t) => {
    let checkTokenCalls = 0;
    t.mock.method(commonModel, 'checkToken', async () => {
        checkTokenCalls += 1;
        return undefined;
    });
    const expiredToken = jwt.sign(
        { userId: 'u1', createDate: Date.now() },
        TOKEN_KEY,
        { expiresIn: -1 }
    );

    for (const cookieValue of ['', 'invalid-token', expiredToken]) {
        const res = await request(app)
            .get('/admin/getUserInfo')
            .set('Cookie', `ak=${cookieValue}`);

        assert.equal(res.status, 200);
        assert.deepEqual(res.body, invalidTokenBody);
    }
    assert.equal(checkTokenCalls, 0);
});

test('管理接口 token 与数据库记录不匹配时返回 TOKEN_INVALID', async (t) => {
    const token = await createToken('u1');
    let checkedUserId: string | undefined;
    t.mock.method(commonModel, 'checkToken', async (userId: string) => {
        checkedUserId = userId;
        return {
            accessToken: encryptToken('other-access-token'),
            refreshToken: encryptToken(token.refreshToken)
        };
    });

    const res = await request(app)
        .get('/admin/getUserInfo')
        .set('Cookie', `ak=${token.accessToken}`);

    assert.equal(res.status, 200);
    assert.deepEqual(res.body, invalidTokenBody);
    assert.equal(checkedUserId, 'u1');
});

test('管理接口查询 token 记录异常时返回 TOKEN_INVALID', async (t) => {
    const token = await createToken('u1');
    t.mock.method(commonModel, 'checkToken', async () => {
        throw new Error('db failed');
    });

    const res = await request(app)
        .get('/admin/getUserInfo')
        .set('Cookie', `ak=${token.accessToken}`);

    assert.equal(res.status, 200);
    assert.deepEqual(res.body, invalidTokenBody);
});

test('管理路径边界仅对 /admin 与 /admin/ 子路径执行认证', async (t) => {
    let checkTokenCalls = 0;
    t.mock.method(commonModel, 'checkToken', async () => {
        checkTokenCalls += 1;
        return undefined;
    });
    t.mock.method(console, 'error', () => undefined);

    for (const pathName of ['/admin', '/admin/']) {
        const res = await request(app).get(pathName);
        assert.equal(res.status, 200);
        assert.deepEqual(res.body, invalidTokenBody);
    }

    const nonAdminRes = await request(app).get('/administrator');
    assert.equal(nonAdminRes.status, 200);
    assert.deepEqual(nonAdminRes.body, { code: 404, msg: '接口不存在' });
    assert.equal(checkTokenCalls, 0);
});

test('受保护接口的路径大小写与尾斜杠变体不能绕过鉴权', async (t) => {
    let checkTokenCalls = 0;
    t.mock.method(commonModel, 'checkToken', async () => {
        checkTokenCalls += 1;
        return undefined;
    });
    t.mock.method(console, 'error', () => undefined);

    const cases = [
        { name: 'getUploadToken 尾斜杠', send: () => request(app).post('/getUploadToken/').send({ keys: 'a.png' }) },
        { name: 'getUploadToken 全大写', send: () => request(app).post('/GETUPLOADTOKEN').send({ keys: 'a.png' }) },
        { name: 'admin 全大写子路径', send: () => request(app).get('/ADMIN/getUserInfo') },
        { name: 'admin 混合大小写加尾斜杠', send: () => request(app).get('/Admin/getUserInfo/') },
        { name: 'admin 全大写根路径', send: () => request(app).get('/ADMIN') },
        { name: 'refreshToken 全大写', send: () => request(app).post('/REFRESHTOKEN') }
    ];

    for (const item of cases) {
        const res = await item.send();
        assert.equal(res.status, 200, item.name);
        assert.deepEqual(res.body, invalidTokenBody, item.name);
    }
    assert.equal(checkTokenCalls, 0);
});

test('刷新 token 缺少凭证或授权头格式不合法时返回 TOKEN_INVALID 且不查询数据库', async (t) => {
    const token = await createToken('u1');
    let checkTokenCalls = 0;
    t.mock.method(commonModel, 'checkToken', async () => {
        checkTokenCalls += 1;
        return undefined;
    });
    const cases: Array<{ cookie?: string; authorization?: string }> = [
        { cookie: `ak=${token.accessToken}` },
        { authorization: `Bearer ${token.refreshToken}` },
        { cookie: `ak=${token.accessToken}`, authorization: token.refreshToken },
        { cookie: `ak=${token.accessToken}`, authorization: 'Bearer' },
        { cookie: `ak=${token.accessToken}`, authorization: 'Bearer invalid-refresh-token' }
    ];

    for (const item of cases) {
        let req = request(app).post('/refreshToken');
        if (item.cookie) {
            req = req.set('Cookie', item.cookie);
        }
        if (item.authorization) {
            req = req.set('Authorization', item.authorization);
        }
        const res = await req;

        assert.equal(res.status, 200);
        assert.deepEqual(res.body, invalidTokenBody);
    }
    assert.equal(checkTokenCalls, 0);
});

test('刷新 token 与数据库记录不匹配时返回 TOKEN_INVALID 且不更新 token', async (t) => {
    const token = await createToken('u1');
    t.mock.method(commonModel, 'checkToken', async () => undefined);
    let updateCalls = 0;
    t.mock.method(userModel, 'updateToken', async () => {
        updateCalls += 1;
    });

    const res = await request(app)
        .post('/refreshToken')
        .set('Cookie', `ak=${token.accessToken}`)
        .set('Authorization', `Bearer ${token.refreshToken}`);

    assert.equal(res.status, 200);
    assert.deepEqual(res.body, invalidTokenBody);
    assert.equal(updateCalls, 0);
});

test('刷新 token 校验通过后返回新 token、更新数据库并设置 HttpOnly Cookie', async (t) => {
    const token = await createToken('u1');
    t.mock.method(commonModel, 'checkToken', async (userId: string) => {
        assert.equal(userId, 'u1');
        return {
            accessToken: encryptToken(token.accessToken),
            refreshToken: encryptToken(token.refreshToken),
            userType: 2,
            status: 0
        };
    });
    let updated: {
        userId: string;
        tokens: { accessToken?: string; refreshToken?: string };
    } | undefined;
    t.mock.method(
        userModel,
        'updateToken',
        async (userId: string, tokens: { accessToken?: string; refreshToken?: string }) => {
            updated = { userId, tokens };
        }
    );

    const res = await request(app)
        .post('/refreshToken')
        .set('Cookie', `ak=${token.accessToken}`)
        .set('Authorization', `Bearer ${token.refreshToken}`);

    assert.equal(res.status, 200);
    const body = bodyOf<{
        status: boolean;
        code: number;
        msg: string;
        data: { accessToken: string; refreshToken: string; exp: number };
    }>(res);

    assert.equal(body.status, true);
    assert.equal(body.code, 200);
    assert.equal(body.msg, 'success');
    assert.equal(body.data.exp, TIME.MINUTE * 30 * 1000);
    assert.equal(body.data.accessToken.split('.').length, 3);
    assert.equal(body.data.refreshToken.split('.').length, 3);
    if (!updated) {
        throw new Error('应更新 token');
    }
    assert.equal(updated.userId, 'u1');
    assert.equal(updated.tokens.accessToken, encryptToken(body.data.accessToken));
    assert.equal(updated.tokens.refreshToken, encryptToken(body.data.refreshToken));

    const setCookieHeader = res.headers['set-cookie'] as unknown;
    const cookies: string[] = Array.isArray(setCookieHeader)
        ? setCookieHeader.filter((cookie): cookie is string => typeof cookie === 'string')
        : typeof setCookieHeader === 'string' ? [setCookieHeader] : [];
    const akCookie = cookies.find(cookie => cookie.startsWith('ak='));
    if (!akCookie) {
        throw new Error('应设置 ak Cookie');
    }
    assert.ok(akCookie.includes(`ak=${body.data.accessToken}`));
    assert.match(akCookie, /HttpOnly/);
    assert.match(akCookie, /SameSite=Lax/);
});

test('退出登录缺少 Authorization 时使用 Cookie ak 清理服务端 token', async (t) => {
    const token = await createToken('u1');
    const loggedOutTokens: string[] = [];
    t.mock.method(userModel, 'loginOut', async (accessToken: string) => {
        loggedOutTokens.push(accessToken);
    });

    const res = await request(app)
        .post('/loginOut')
        .set('Cookie', `ak=${token.accessToken}`);

    assert.equal(res.status, 200);
    assert.deepEqual(res.body, { status: true, code: 200, msg: 'success', data: null });
    assert.deepEqual(loggedOutTokens, [encryptToken(token.accessToken)]);
    const setCookieHeader = res.headers['set-cookie'] as unknown;
    const cookies: string[] = Array.isArray(setCookieHeader)
        ? setCookieHeader.filter((cookie): cookie is string => typeof cookie === 'string')
        : typeof setCookieHeader === 'string' ? [setCookieHeader] : [];
    assert.ok(cookies.some(cookie => cookie.startsWith('ak=;')));
});

test('异步路由异常时返回 SYS_ERROR 并记录错误日志', async (t) => {
    const dbError = new Error('db failed');
    t.mock.method(tagModel, 'getTagCount', async () => {
        throw dbError;
    });
    const loggedErrors: unknown[] = [];
    t.mock.method(console, 'error', (error: unknown) => {
        loggedErrors.push(error);
    });

    const res = await request(app).get('/getAsideInfo');

    assert.equal(res.status, 200);
    assert.deepEqual(res.body, {
        status: false,
        code: SYS_ERROR,
        msg: 'error',
        data: {}
    });
    assert.deepEqual(loggedErrors, [dbError]);
});

test('同步路由异常时返回 SYS_ERROR 并记录错误日志', async (t) => {
    const serviceError = new Error('sync service failed');
    t.mock.method(commonService, 'validCode', () => {
        throw serviceError;
    });
    const loggedErrors: unknown[] = [];
    t.mock.method(console, 'error', (error: unknown) => {
        loggedErrors.push(error);
    });

    const res = await request(app).get('/validCode');

    assert.equal(res.status, 200);
    assert.deepEqual(res.body, {
        status: false,
        code: SYS_ERROR,
        msg: 'error',
        data: {}
    });
    assert.deepEqual(loggedErrors, [serviceError]);
});

test('畸形 JSON 请求体触发错误处理并返回 400', async (t) => {
    const loggedErrors: unknown[] = [];
    t.mock.method(console, 'error', (error: unknown) => {
        loggedErrors.push(error);
    });

    const res = await request(app)
        .post('/login')
        .set('Content-Type', 'application/json')
        .send('{invalid json');

    assert.equal(res.status, 200);
    assert.deepEqual(res.body, { code: 400, msg: '服务器内部错误' });
    assert.equal(loggedErrors.length, 1);
    assert.equal((loggedErrors[0] as { status?: number }).status, 400);
});

test('未匹配路由或方法不匹配时返回 404 统一错误响应', async (t) => {
    const loggedErrors: unknown[] = [];
    t.mock.method(console, 'error', (error: unknown) => {
        loggedErrors.push(error);
    });

    const missingRes = await request(app).get('/__not_found__');
    const wrongMethodRes = await request(app).post('/validCode');

    for (const res of [missingRes, wrongMethodRes]) {
        assert.equal(res.status, 200);
        assert.deepEqual(res.body, { code: 404, msg: '接口不存在' });
    }
    assert.equal(loggedErrors.length, 2);
    for (const error of loggedErrors) {
        assert.equal((error as { status?: number }).status, 404);
    }
});


test('管理接口与上传凭证接口拒绝普通用户 token', async (t) => {
    const token = await createToken('u1');
    t.mock.method(commonModel, 'checkToken', async () => ({
        accessToken: encryptToken(token.accessToken),
        refreshToken: encryptToken(token.refreshToken),
        userType: 1,
        status: 0
    }));

    for (const requestPath of ['/admin/getUserInfo', '/getUploadToken']) {
        const res = requestPath === '/getUploadToken'
            ? await request(app).post(requestPath).set('Cookie', `ak=${token.accessToken}`).send({ keys: 'a.png' })
            : await request(app).get(requestPath).set('Cookie', `ak=${token.accessToken}`);

        assert.equal(res.status, 200);
        assert.deepEqual(res.body, invalidTokenBody);
    }
});

test('getUploadToken 要求管理员认证并继续进入参数校验', async (t) => {
    const token = await createToken('u1');
    t.mock.method(commonModel, 'checkToken', async () => ({
        accessToken: encryptToken(token.accessToken),
        refreshToken: encryptToken(token.refreshToken),
        userType: 2,
        status: 0
    }));

    const res = await request(app)
        .post('/getUploadToken')
        .set('Cookie', `ak=${token.accessToken}`)
        .send({});

    assert.equal(res.status, 200);
    assert.deepEqual(res.body, {
        status: false,
        code: PARAMS_INVALID,
        msg: '参数错误',
        data: {}
    });
});

test('公开文章列表匿名访问强制使用已发布状态并忽略非法状态', async (t) => {
    let checkTokenCalls = 0;
    const statuses: number[] = [];
    t.mock.method(commonModel, 'checkToken', async () => {
        checkTokenCalls += 1;
        return undefined;
    });
    t.mock.method(articleModel, 'getArticleList', async (
        _page: number,
        _pageSize: number,
        _query: string,
        _classType: string,
        _tagType: string,
        articleStatus: number
    ) => {
        statuses.push(articleStatus);
        return { articleData: [], total: 0 };
    });

    const res = await request(app).get('/getArticleList').query({ articleStatus: '9' });

    assert.equal(res.status, 200);
    assert.equal((res.body as { status: boolean }).status, true);
    assert.deepEqual(statuses, [1]);
    assert.equal(checkTokenCalls, 0);
});

test('公开文章列表管理员可访问草稿与删除状态，普通用户和非法 token 仍按匿名处理', async (t) => {
    const adminToken = await createToken('admin');
    const userToken = await createToken('user');
    const statuses: number[] = [];
    t.mock.method(articleModel, 'getArticleList', async (
        _page: number,
        _pageSize: number,
        _query: string,
        _classType: string,
        _tagType: string,
        articleStatus: number
    ) => {
        statuses.push(articleStatus);
        return { articleData: [], total: 0 };
    });
    t.mock.method(commonModel, 'checkToken', async (userId: string) => {
        if (userId === 'admin') {
            return {
                accessToken: encryptToken(adminToken.accessToken),
                refreshToken: encryptToken(adminToken.refreshToken),
                userType: 2,
                status: 0
            };
        }
        if (userId === 'user') {
            return {
                accessToken: encryptToken(userToken.accessToken),
                refreshToken: encryptToken(userToken.refreshToken),
                userType: 1,
                status: 0
            };
        }
        return undefined;
    });

    const adminRes = await request(app)
        .get('/getArticleList')
        .query({ articleStatus: '3' })
        .set('Cookie', `ak=${adminToken.accessToken}`);
    const userRes = await request(app)
        .get('/getArticleList')
        .query({ articleStatus: '3' })
        .set('Cookie', `ak=${userToken.accessToken}`);
    const invalidRes = await request(app)
        .get('/getArticleList')
        .query({ articleStatus: '3' })
        .set('Cookie', 'ak=invalid-token');

    assert.equal((adminRes.body as { status: boolean }).status, true);
    assert.equal((userRes.body as { status: boolean }).status, true);
    assert.equal((invalidRes.body as { status: boolean }).status, true);
    assert.deepEqual(statuses, [3, 1, 1]);
});

test('请求体超过限制时返回 413', async () => {
    const res = await request(app)
        .post('/login')
        .send({ username: 'a'.repeat(2 * 1024 * 1024 + 1024), password: 'x' });

    assert.equal(res.status, 200);
    assert.deepEqual(res.body, { code: 413, msg: '请求体过大' });
});

test('cookie 值为非字符串对象时按未登录处理', async (t) => {
    let checkTokenCalls = 0;
    t.mock.method(commonModel, 'checkToken', async () => {
        checkTokenCalls += 1;
        return undefined;
    });
    t.mock.method(articleModel, 'getArticleList', async () => ({ articleData: [], total: 0 }));
    const objectCookie = `ak=${encodeURIComponent('j:{"role":"admin"}')}`;

    const adminRes = await request(app)
        .get('/admin/getUserInfo')
        .set('Cookie', objectCookie);
    const listRes = await request(app)
        .get('/getArticleList')
        .set('Cookie', objectCookie);

    assert.deepEqual(adminRes.body, invalidTokenBody);
    assert.equal((listRes.body as { status: boolean }).status, true);
    assert.equal(checkTokenCalls, 0);
});

test('公开文章详情与内容接口支持可选管理员认证并透传管理员标记', async (t) => {
    const adminToken = await createToken('admin');
    const infoFlags: boolean[] = [];
    const contentFlags: boolean[] = [];
    t.mock.method(commonModel, 'checkToken', async (userId: string) => {
        if (userId !== 'admin') {
            return undefined;
        }
        return {
            accessToken: encryptToken(adminToken.accessToken),
            refreshToken: encryptToken(adminToken.refreshToken),
            userType: 2,
            status: 0
        };
    });
    t.mock.method(articleModel, 'getArticleInfo', async (_articleId: string, isAdmin?: boolean) => {
        infoFlags.push(Boolean(isAdmin));
        return undefined;
    });
    t.mock.method(articleModel, 'getContent', async (articleId: string, isAdmin?: boolean) => {
        contentFlags.push(Boolean(isAdmin));
        return { articleId, articleContent: '# 内容' };
    });

    await request(app)
        .get('/getArticleInfo')
        .query({ articleId: 'a1' })
        .set('Cookie', `ak=${adminToken.accessToken}`);
    await request(app)
        .get('/getArticleInfo')
        .query({ articleId: 'a1' })
        .set('Cookie', 'ak=invalid-token');
    await request(app)
        .get('/getContent')
        .query({ articleId: 'a1' })
        .set('Cookie', `ak=${adminToken.accessToken}`);
    await request(app)
        .get('/getContent')
        .query({ articleId: 'a1' });

    assert.deepEqual(infoFlags, [true, false]);
    assert.deepEqual(contentFlags, [true, false]);
});
