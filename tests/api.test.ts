import test from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import app from '../app';
import { PARAMS_INVALID, TOKEN_INVALID } from '../src/utils/statusCode';

interface ApiResponse<T = unknown> {
    status: boolean;
    code: number;
    msg: string;
    data: T;
}

const getBody = <T = unknown>(res: request.Response): ApiResponse<T> => res.body as ApiResponse<T>;

const assertParamsInvalid = (body: ApiResponse, msg: string = '参数错误'): void => {
    assert.equal(body.status, false);
    assert.equal(body.code, PARAMS_INVALID);
    assert.equal(body.msg, msg);
};

test('GET /validCode 返回验证码', async () => {
    const res = await request(app).get('/validCode');
    const body = getBody<{ validCode: string }>(res);

    assert.equal(res.status, 200);
    assert.equal(body.status, true);
    assert.equal(body.data.validCode.length, 4);
});

test('未匹配路由返回 404', async () => {
    const res = await request(app).get('/__not_found__');
    const body = getBody(res);

    assert.equal(res.status, 200);
    assert.equal(body.code, 404);
    assert.equal(body.msg, '接口不存在');
});

test('管理接口缺少 token 时返回 TOKEN_INVALID', async () => {
    const res = await request(app).get('/admin/getUserInfo');
    const body = getBody(res);

    assert.equal(res.status, 200);
    assert.equal(body.code, TOKEN_INVALID);
});

test('刷新 token 缺少凭证时返回 TOKEN_INVALID', async () => {
    const res = await request(app).post('/refreshToken');
    const body = getBody(res);

    assert.equal(res.status, 200);
    assert.equal(body.code, TOKEN_INVALID);
});

test('预检请求返回 CORS 头', async () => {
    const res = await request(app).options('/admin/getUserInfo');

    assert.equal(res.status, 200);
    assert.equal(res.headers['access-control-allow-origin'], '*');
    assert.match(String(res.headers['access-control-allow-headers']), /Authorization/);
});

test('非法参数返回参数错误', async () => {
    const res = await request(app).get('/getComment');
    const body = getBody(res);

    assert.equal(res.status, 200);
    assertParamsInvalid(body);
});

test('登录参数为空或空白时返回参数错误', async () => {
    const emptyRes = await request(app).post('/login').send({});
    assertParamsInvalid(getBody(emptyRes), '用户名或密码不能为空');

    const blankRes = await request(app).post('/login').send({ username: '   ', password: '123456' });
    assertParamsInvalid(getBody(blankRes), '用户名或密码不能为空');
});

test('addComment 缺少必填参数时返回参数错误', async () => {
    const emptyRes = await request(app).post('/addComment').send({});
    assertParamsInvalid(getBody(emptyRes));

    const blankRes = await request(app).post('/addComment').send({ userName: 'user', content: '   ', articleId: '1' });
    assertParamsInvalid(getBody(blankRes));
});

test('getUploadToken 未认证时返回 TOKEN_INVALID', async () => {
    const res = await request(app).post('/getUploadToken').send({});
    const body = getBody(res);

    assert.equal(res.status, 200);
    assert.equal(body.code, TOKEN_INVALID);
    assert.equal(body.msg, '无效的token');
});

test('获取评论 articleId 为空白时返回参数错误', async () => {
    const res = await request(app).get('/getComment').query({ articleId: '   ' });
    assertParamsInvalid(getBody(res));
});

test('获取文章信息或内容缺少 articleId 时返回参数错误', async () => {
    const infoRes = await request(app).get('/getArticleInfo');
    assertParamsInvalid(getBody(infoRes));

    const contentRes = await request(app).get('/getContent').query({ articleId: '   ' });
    assertParamsInvalid(getBody(contentRes));
});
