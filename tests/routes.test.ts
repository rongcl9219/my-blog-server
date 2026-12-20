import test from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import app from '../app';
import { commonModel } from '../src/models/index';
import { createToken } from '../src/utils/token';
import { encryptToken } from '../src/utils/encrypt';
import { PARAMS_INVALID } from '../src/utils/statusCode';

test('GET /test 不再挂载测试路由', async () => {
    const res = await request(app).get('/test');

    assert.equal(res.status, 200);
    assert.deepEqual(res.body, {
        code: 404,
        msg: '接口不存在'
    });
});

test('管理路由通过认证后挂载到 /admin 并进入控制器校验', async (t) => {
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

    const res = await request(app)
        .post('/admin/newArticle')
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
