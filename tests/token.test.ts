import test from 'node:test';
import assert from 'node:assert/strict';
import jwt from 'jsonwebtoken';
import { TOKEN_KEY, TIME } from '../src/config';
import { createToken, verifyToken, checkRefreshToken } from '../src/utils/token';
import { encryptToken, hmacSha256 } from '../src/utils/encrypt';
import * as commonModel from '../src/models/common.model';
import type { UserTokenRow } from '../src/types/db';

test('createToken 生成 accessToken、refreshToken 与 exp', async () => {
    const token = await createToken('u1');

    const accessPayload = jwt.verify(token.accessToken, TOKEN_KEY) as jwt.JwtPayload;
    const refreshPayload = jwt.verify(token.refreshToken, TOKEN_KEY) as jwt.JwtPayload;

    assert.equal(accessPayload.userId, 'u1');
    assert.equal(refreshPayload.userId, 'u1');
    assert.equal(refreshPayload.accessToken, hmacSha256(token.accessToken, TOKEN_KEY));
    assert.equal(token.exp, TIME.MINUTE * 30 * 1000);
    assert.ok(token.exp > 0);
    assert.notEqual(token.accessToken, token.refreshToken);
});

test('verifyToken 校验签名与数据库 token 哈希后返回 payload', async (t) => {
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

    const payload = await verifyToken(token.accessToken);

    assert.equal(payload.userId, 'u1');
    assert.equal(typeof payload.createDate, 'number');
});

test('verifyToken 非法 token 直接 reject 且不查询数据库', async (t) => {
    let called = false;
    t.mock.method(commonModel, 'checkToken', async () => {
        called = true;
        return undefined;
    });

    await assert.rejects(verifyToken('invalid-token'));
    await assert.rejects(verifyToken(''));

    assert.equal(called, false);
});

test('verifyToken 过期 token 直接 reject 且不查询数据库', async (t) => {
    const expiredToken = jwt.sign(
        { userId: 'u1', createDate: Date.now() },
        TOKEN_KEY,
        { expiresIn: -1 }
    );
    let called = false;
    t.mock.method(commonModel, 'checkToken', async () => {
        called = true;
        return undefined;
    });

    await assert.rejects(verifyToken(expiredToken));
    assert.equal(called, false);
});

test('verifyToken 数据库无记录、accessToken 为空或不匹配时 reject', async (t) => {
    const token = await createToken('u1');
    const storedResults: Array<UserTokenRow | undefined> = [
        undefined,
        { accessToken: null, refreshToken: encryptToken(token.refreshToken), userType: 2, status: 0 },
        { accessToken: encryptToken('other-token'), refreshToken: encryptToken(token.refreshToken), userType: 2, status: 0 }
    ];
    let index = 0;
    t.mock.method(commonModel, 'checkToken', async () => storedResults[index++]);

    for (let i = 0; i < storedResults.length; i++) {
        await assert.rejects(verifyToken(token.accessToken));
    }
    assert.equal(index, storedResults.length);
});

test('verifyToken 数据库查询失败时 reject', async (t) => {
    const token = await createToken('u1');
    t.mock.method(commonModel, 'checkToken', async () => {
        throw new Error('db failed');
    });

    await assert.rejects(verifyToken(token.accessToken));
});

test('checkRefreshToken 校验 accessToken 绑定与刷新 token 哈希后返回 payload', async (t) => {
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

    const payload = await checkRefreshToken(token.accessToken, `Bearer ${token.refreshToken}`);

    assert.equal(payload.userId, 'u1');
    assert.equal(typeof payload.createDate, 'number');
});

test('checkRefreshToken 缺少凭证或刷新头格式不合法时 reject 且不查询数据库', async (t) => {
    const token = await createToken('u1');
    let called = false;
    t.mock.method(commonModel, 'checkToken', async () => {
        called = true;
        return undefined;
    });

    await assert.rejects(checkRefreshToken('', `Bearer ${token.refreshToken}`));
    await assert.rejects(checkRefreshToken(token.accessToken, ''));
    await assert.rejects(checkRefreshToken(token.accessToken, token.refreshToken));
    await assert.rejects(checkRefreshToken(token.accessToken, 'Bearer '));

    assert.equal(called, false);
});

test('checkRefreshToken 与 refreshToken 绑定的 accessToken 不一致时 reject', async (t) => {
    const token = await createToken('u1');
    let called = false;
    t.mock.method(commonModel, 'checkToken', async () => {
        called = true;
        return undefined;
    });

    await assert.rejects(checkRefreshToken('other-access-token', `Bearer ${token.refreshToken}`));
    assert.equal(called, false);
});

test('checkRefreshToken 非法、过期或缺少绑定字段的刷新 token 时 reject', async (t) => {
    let called = false;
    t.mock.method(commonModel, 'checkToken', async () => {
        called = true;
        return undefined;
    });

    await assert.rejects(checkRefreshToken('access-token', 'Bearer invalid-refresh-token'));

    const refreshWithoutAccessHash = jwt.sign(
        { userId: 'u1', createDate: Date.now() },
        TOKEN_KEY,
        { expiresIn: TIME.DAY }
    );
    await assert.rejects(checkRefreshToken('access-token', `Bearer ${refreshWithoutAccessHash}`));

    const expiredRefresh = jwt.sign(
        { accessToken: hmacSha256('access-token', TOKEN_KEY), userId: 'u1', createDate: Date.now() },
        TOKEN_KEY,
        { expiresIn: -1 }
    );
    await assert.rejects(checkRefreshToken('access-token', `Bearer ${expiredRefresh}`));

    assert.equal(called, false);
});

test('checkRefreshToken 数据库 refreshToken 缺失或不匹配时 reject', async (t) => {
    const token = await createToken('u1');
    const storedResults: Array<UserTokenRow | undefined> = [
        undefined,
        { accessToken: encryptToken(token.accessToken), refreshToken: null, userType: 2, status: 0 },
        { accessToken: encryptToken(token.accessToken), refreshToken: encryptToken('other-refresh'), userType: 2, status: 0 }
    ];
    let index = 0;
    t.mock.method(commonModel, 'checkToken', async () => storedResults[index++]);

    for (let i = 0; i < storedResults.length; i++) {
        await assert.rejects(checkRefreshToken(token.accessToken, `Bearer ${token.refreshToken}`));
    }
    assert.equal(index, storedResults.length);
});


test('verifyToken 返回数据库中的用户类型并在禁用账号时 reject', async (t) => {
    const token = await createToken('u1');
    let status: number | undefined = 0;
    t.mock.method(commonModel, 'checkToken', async () => ({
        accessToken: encryptToken(token.accessToken),
        refreshToken: encryptToken(token.refreshToken),
        userType: 2,
        status: status ?? 0
    }));

    const payload = await verifyToken(token.accessToken);
    assert.equal(payload.userType, 2);
    assert.equal(payload.status, 0);

    status = 1;
    await assert.rejects(verifyToken(token.accessToken));
});

test('verifyToken 拒绝缺少 userId 的 JWT payload', async (t) => {
    let called = false;
    t.mock.method(commonModel, 'checkToken', async () => {
        called = true;
        return undefined;
    });
    const tokenWithoutUserId = jwt.sign({ createDate: Date.now() }, TOKEN_KEY, { expiresIn: TIME.MINUTE });

    await assert.rejects(verifyToken(tokenWithoutUserId));
    assert.equal(called, false);
});

test('checkRefreshToken 在账号禁用时 reject', async (t) => {
    const token = await createToken('u1');
    t.mock.method(commonModel, 'checkToken', async () => ({
        accessToken: encryptToken(token.accessToken),
        refreshToken: encryptToken(token.refreshToken),
        userType: 1,
        status: 1
    }));

    await assert.rejects(checkRefreshToken(token.accessToken, `Bearer ${token.refreshToken}`));
});

test('verifyToken 拒绝空白 userId 与非对象 payload', async (t) => {
    let called = false;
    t.mock.method(commonModel, 'checkToken', async () => {
        called = true;
        return undefined;
    });
    const emptyUserId = jwt.sign({ userId: '   ', createDate: Date.now() }, TOKEN_KEY, { expiresIn: TIME.MINUTE });
    const stringPayload = jwt.sign('plain-string', TOKEN_KEY);

    await assert.rejects(verifyToken(emptyUserId));
    await assert.rejects(verifyToken(stringPayload));
    assert.equal(called, false);
});

test('verifyToken 在数据库查询抛错时 reject', async (t) => {
    const token = await createToken('u1');
    t.mock.method(commonModel, 'checkToken', async () => {
        throw new Error('db failed');
    });

    await assert.rejects(verifyToken(token.accessToken));
});

test('checkRefreshToken 拒绝缺少 userId、字符串 payload 与数据库异常', async (t) => {
    const token = await createToken('u1');
    const accessHash = hmacSha256(token.accessToken, TOKEN_KEY);
    let shouldThrow = false;
    let called = 0;
    t.mock.method(commonModel, 'checkToken', async () => {
        called += 1;
        if (shouldThrow) {
            throw new Error('db failed');
        }
        return undefined;
    });

    const withoutUserId = jwt.sign(
        { accessToken: accessHash, createDate: Date.now() },
        TOKEN_KEY,
        { expiresIn: TIME.DAY }
    );
    const emptyUserId = jwt.sign(
        { accessToken: accessHash, userId: '', createDate: Date.now() },
        TOKEN_KEY,
        { expiresIn: TIME.DAY }
    );
    const stringRefresh = jwt.sign('plain-refresh', TOKEN_KEY);

    await assert.rejects(checkRefreshToken(token.accessToken, `Bearer ${withoutUserId}`));
    await assert.rejects(checkRefreshToken(token.accessToken, `Bearer ${emptyUserId}`));
    await assert.rejects(checkRefreshToken(token.accessToken, `Bearer ${stringRefresh}`));
    assert.equal(called, 0);

    shouldThrow = true;
    await assert.rejects(checkRefreshToken(token.accessToken, `Bearer ${token.refreshToken}`));
    assert.equal(called, 1);
});
