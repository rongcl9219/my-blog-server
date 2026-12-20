import test from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import type { Express } from 'express';

process.env.ALLOWED_ORIGINS = ' https://blog.example.com , https://admin.example.com , ';

const app = (require('../app') as { default: Express }).default;

const assertCommonCorsHeaders = (res: request.Response): void => {
    assert.equal(res.headers['access-control-allow-headers'], 'Content-Type, Authorization');
    assert.equal(res.headers['access-control-allow-methods'], 'DELETE,PUT,POST,GET,OPTIONS');
};

test('命中 ALLOWED_ORIGINS 时回显 Origin 并启用凭证', async () => {
    const blogRes = await request(app)
        .get('/validCode')
        .set('Origin', 'https://blog.example.com');

    assert.equal(blogRes.status, 200);
    assert.equal(blogRes.headers['access-control-allow-origin'], 'https://blog.example.com');
    assert.equal(blogRes.headers['vary'], 'Origin');
    assert.equal(blogRes.headers['access-control-allow-credentials'], 'true');
    assertCommonCorsHeaders(blogRes);

    const adminRes = await request(app)
        .get('/validCode')
        .set('Origin', 'https://admin.example.com');

    assert.equal(adminRes.headers['access-control-allow-origin'], 'https://admin.example.com');
    assert.equal(adminRes.headers['vary'], 'Origin');
    assert.equal(adminRes.headers['access-control-allow-credentials'], 'true');
    assertCommonCorsHeaders(adminRes);
});

test('未命中 ALLOWED_ORIGINS 时返回通配符且不启用凭证', async () => {
    const origins = [
        'https://blog.example.com.evil.com',
        'https://BLOG.example.com',
        'https://other.example.com'
    ];

    for (const origin of origins) {
        const res = await request(app).get('/validCode').set('Origin', origin);

        assert.equal(res.status, 200);
        assert.equal(res.headers['access-control-allow-origin'], '*');
        assert.equal(res.headers['access-control-allow-credentials'], undefined);
        assert.equal(res.headers['vary'], undefined);
        assertCommonCorsHeaders(res);
    }
});

test('请求缺少 Origin 时返回通配符 CORS 头', async () => {
    const res = await request(app).get('/validCode');

    assert.equal(res.status, 200);
    assert.equal(res.headers['access-control-allow-origin'], '*');
    assert.equal(res.headers['access-control-allow-credentials'], undefined);
    assertCommonCorsHeaders(res);
});

test('放行源的 OPTIONS 预检请求直接返回 200 与完整 CORS 头', async () => {
    const res = await request(app)
        .options('/admin/getUserInfo')
        .set('Origin', 'https://admin.example.com')
        .set('Access-Control-Request-Method', 'GET')
        .set('Access-Control-Request-Headers', 'Authorization, Content-Type');

    assert.equal(res.status, 200);
    assert.equal(res.headers['access-control-allow-origin'], 'https://admin.example.com');
    assert.equal(res.headers['vary'], 'Origin');
    assert.equal(res.headers['access-control-allow-credentials'], 'true');
    assertCommonCorsHeaders(res);
});

test('未命中源的 OPTIONS 预检请求返回 200 与通配符头', async () => {
    const res = await request(app)
        .options('/admin/getUserInfo')
        .set('Origin', 'https://unknown.example.com');

    assert.equal(res.status, 200);
    assert.equal(res.headers['access-control-allow-origin'], '*');
    assert.equal(res.headers['access-control-allow-credentials'], undefined);
    assertCommonCorsHeaders(res);
});
