import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'crypto';
import { TOKEN_KEY } from '../src/config';
import {
    encrypt,
    passwordEqual,
    isLegacyHash,
    encryptToken,
    hmacSha256,
    safeEqual,
    uuid
} from '../src/utils/encrypt';

test('encrypt 使用 scrypt 生成带前缀的哈希', async () => {
    const result = await encrypt('secret123');

    assert.ok(result.password.startsWith('scrypt$'));
    assert.equal(result.salt.length, 32);
    assert.equal(isLegacyHash(result.password), false);
});

test('passwordEqual 校验正确密码并拒绝错误密码', async () => {
    const result = await encrypt('secret123');

    assert.equal(await passwordEqual('secret123', result.salt, result.password), true);
    assert.equal(await passwordEqual('wrong', result.salt, result.password), false);
    assert.equal(await passwordEqual('secret123', '', result.password), false);
});

test('passwordEqual 兼容旧版 MD5 加盐哈希', async () => {
    const salt = 'abc123';
    const legacyHash = crypto.createHash('md5').update('oldpass' + salt).digest('hex');

    assert.equal(isLegacyHash(legacyHash), true);
    assert.equal(await passwordEqual('oldpass', salt, legacyHash), true);
    assert.equal(await passwordEqual('wrong', salt, legacyHash), false);
});

test('token 哈希使用 HMAC-SHA256', () => {
    const token = 'access-token';

    assert.equal(encryptToken(token).length, 64);
    assert.equal(encryptToken(token), encryptToken(token));
    assert.notEqual(encryptToken(token), encryptToken('other'));
    assert.match(hmacSha256(token, 'key'), /^[a-f0-9]{64}$/);
});

test('encrypt 每次生成独立盐值与 128 位十六进制哈希', async () => {
    const first = await encrypt('same-password');
    const second = await encrypt('same-password');

    assert.match(first.salt, /^[a-f0-9]{32}$/);
    assert.match(first.password, /^scrypt\$[a-f0-9]{128}$/);
    assert.notEqual(first.salt, second.salt);
    assert.notEqual(first.password, second.password);
    assert.equal(await passwordEqual('same-password', first.salt, first.password), true);
});

test('encrypt 与 passwordEqual 支持空密码与 Unicode 密码', async () => {
    for (const password of ['', '密码🔐abc']) {
        const result = await encrypt(password);

        assert.equal(await passwordEqual(password, result.salt, result.password), true);
        assert.equal(await passwordEqual(`${password}!`, result.salt, result.password), false);
    }
});

test('passwordEqual 对空哈希、空盐与损坏格式返回 false', async () => {
    const result = await encrypt('secret123');

    assert.equal(await passwordEqual('secret123', result.salt, ''), false);
    assert.equal(await passwordEqual('secret123', '', ''), false);
    assert.equal(await passwordEqual('secret123', result.salt, 'scrypt$abc'), false);
    assert.equal(await passwordEqual('secret123', result.salt, 'short-legacy-hash'), false);
});

test('isLegacyHash 按大小写敏感前缀区分新旧哈希', () => {
    assert.equal(isLegacyHash('scrypt$abc'), false);
    assert.equal(isLegacyHash('scrypt'), true);
    assert.equal(isLegacyHash('SCRYPT$abc'), true);
    assert.equal(isLegacyHash(''), true);
    assert.equal(isLegacyHash('d41d8cd98f00b204e9800998ecf8427e'), true);
});

test('safeEqual 处理等长、不等长与空字符串边界', () => {
    assert.equal(safeEqual('abc', 'abc'), true);
    assert.equal(safeEqual('abc', 'abd'), false);
    assert.equal(safeEqual('abc', 'abcd'), false);
    assert.equal(safeEqual('', ''), true);
    assert.equal(safeEqual('', 'a'), false);
});

test('uuid 返回无连字符的 32 位小写十六进制字符串且每次不同', () => {
    const first = uuid();
    const second = uuid();

    assert.match(first, /^[0-9a-f]{32}$/);
    assert.equal(first.includes('-'), false);
    assert.notEqual(first, second);
});

test('hmacSha256 匹配标准向量并区分密钥且绑定配置密钥', () => {
    const token = 'The quick brown fox jumps over the lazy dog';

    assert.equal(
        hmacSha256(token, 'key'),
        'f7bc83f430538424b13298e6aa6fb143ef4d59a14946175997479dbc2d1a3cd8'
    );
    assert.notEqual(hmacSha256(token, 'key'), hmacSha256(token, 'other-key'));
    assert.equal(encryptToken(token), hmacSha256(token, TOKEN_KEY));
});

test('scrypt 出错时 encrypt 与 passwordEqual 均 reject 原始错误', async (t) => {
    const scryptError = new Error('scrypt failed');
    t.mock.method(
        crypto,
        'scrypt',
        (
            _password: string | Buffer,
            _salt: string | Buffer,
            _keylen: number,
            _options: crypto.ScryptOptions,
            callback: (err: Error | null, derivedKey: Buffer) => void
        ) => {
            callback(scryptError, Buffer.alloc(0));
        }
    );

    await assert.rejects(
        encrypt('secret123'),
        (err: unknown) => err === scryptError
    );
    await assert.rejects(
        passwordEqual('secret123', 'salt', 'scrypt$deadbeef'),
        (err: unknown) => err === scryptError
    );
});
