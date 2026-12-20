import test, { type TestContext } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'crypto';
import { Readable } from 'stream';
import qiniu from 'qiniu';
import { QI_NIU } from '../src/config';
import {
    uploadFile,
    getFileUrl,
    deleteFiles,
    createUploadToken,
    buildSignedFileUrl
} from '../src/utils/qiniu';

interface PutStreamCallback {
    (
        respErr: Error | null,
        respBody: Record<string, unknown>,
        respInfo: { statusCode: number }
    ): void;
}

interface PutExtraLike {
    fname?: string;
}

interface FormUploaderProto {
    putStream: (
        uploadToken: string,
        key: string,
        fileStream: Readable,
        putExtra: PutExtraLike,
        callback: PutStreamCallback
    ) => void;
}

interface BatchCallback {
    (
        err: Error | null,
        respBody: Record<string, unknown>,
        respInfo: { statusCode: number }
    ): void;
}

interface BucketManagerProto {
    batch: (operations: string[], callback: BatchCallback) => void;
}

interface PutStreamCall {
    uploadToken: string;
    key: string;
    fileStream: Readable;
    putExtra: PutExtraLike;
    callback: PutStreamCallback;
}

const formUploaderProto = qiniu.form_up.FormUploader.prototype as unknown as FormUploaderProto;
const bucketManagerProto = qiniu.rs.BucketManager.prototype as unknown as BucketManagerProto;

const NOW_MS = 1766196000000;

const md5hex = (value: string): string =>
    crypto.createHash('md5').update(value).digest('hex');

const expectedSignedUrl = (encodedPath: string, nowMs: number): string => {
    const t = (Math.floor(nowMs / 1000) + QI_NIU.ANTILEECH_EXPIRE_SECONDS).toString(16);
    const sign = md5hex(QI_NIU.ANTILEECH_PRIMARY_KEY + encodedPath + t);
    return `${QI_NIU.PUBLIC_BUCKET_DOMAIN.replace(/\/+$/, '')}${encodedPath}?sign=${sign}&t=${t}`;
};

test('buildSignedFileUrl 生成与七牛官方示例一致的签名 URL', () => {
    const url = buildSignedFileUrl(
        'http://xxx.yyy.com',
        '/DIR1/中文/vodfile.mp4',
        '9388f4ba63b89bba5b9b84aa70a92eaac099d39b',
        1438358400
    );

    assert.equal(
        url,
        'http://xxx.yyy.com/DIR1/%E4%B8%AD%E6%96%87/vodfile.mp4?sign=b4b7f94dd7817ce0283b5491861c3936&t=55bb9b80'
    );
});

test('buildSignedFileUrl 去掉域名末尾斜线且不产生双斜线路径', () => {
    const url = buildSignedFileUrl('https://cdn.test/', '/img.png', 'test-key', 1438358400);
    const sign = md5hex('test-key/img.png55bb9b80');

    assert.equal(url, `https://cdn.test/img.png?sign=${sign}&t=55bb9b80`);
    assert.ok(!url.includes('//img.png'));
});

test('getFileUrl key 为空时直接返回空字符串且不拼接访问地址', () => {
    assert.equal(getFileUrl(null, true, 'a.png', ''), '');
    assert.equal(getFileUrl(undefined, false, 'a.pdf', ''), '');
    assert.equal(getFileUrl('', true, 'a.png', ''), '');
});

test('getFileUrl 非图片生成带签名的附件地址', (t) => {
    t.mock.timers.enable({ apis: ['Date'], now: NOW_MS });
    const fName = '报告 2024.pdf';

    assert.equal(
        getFileUrl('docs/a.pdf', false, fName, 'ignored'),
        expectedSignedUrl('/docs/a.pdf-attname%3D%E6%8A%A5%E5%91%8A%202024.pdf', NOW_MS)
    );
});

test('getFileUrl 图片忽略空白或未知缩略图并支持缩略图映射', (t) => {
    t.mock.timers.enable({ apis: ['Date'], now: NOW_MS });

    assert.equal(getFileUrl('img.png', true, 'img.png', '   '), expectedSignedUrl('/img.png', NOW_MS));
    assert.equal(
        getFileUrl('img.png', true, 'img.png', 'definitely_unknown_thumbnail_123'),
        expectedSignedUrl('/img.png', NOW_MS)
    );

    const mappedEntry = Object.entries(QI_NIU.THUMBNAIL)
        .find(([key, value]) => key === key.toUpperCase() && value);
    if (mappedEntry) {
        const [thumbKey, thumbValue] = mappedEntry;
        assert.equal(
            getFileUrl('img.png', true, 'img.png', thumbKey.toLowerCase()),
            expectedSignedUrl(`/img.png-${thumbValue.split('/').map(encodeURIComponent).join('/')}`, NOW_MS)
        );
    }
});

test('getFileUrl 对含中文与空格的 key 按路径编码并签名', (t) => {
    t.mock.timers.enable({ apis: ['Date'], now: NOW_MS });

    assert.equal(
        getFileUrl('图片/封面 1.png', true, '', ''),
        expectedSignedUrl('/%E5%9B%BE%E7%89%87/%E5%B0%81%E9%9D%A2%201.png', NOW_MS)
    );
});

test('uploadFile 图片上传成功返回响应体并拼接图片访问地址', async (t) => {
    t.mock.timers.enable({ apis: ['Date'], now: NOW_MS });
    const stream = Readable.from(['image-bytes']);
    const responseBody: Record<string, unknown> = {
        fprefix: 'images/abc',
        ext: '.png',
        hash: 'etag-1'
    };
    let captured: PutStreamCall | undefined;
    t.mock.method(
        formUploaderProto,
        'putStream',
        (
            uploadToken: string,
            key: string,
            fileStream: Readable,
            putExtra: PutExtraLike,
            callback: PutStreamCallback
        ) => {
            captured = { uploadToken, key, fileStream, putExtra, callback };
            callback(null, responseBody, { statusCode: 200 });
        }
    );

    const result = await uploadFile(stream, true, 'origin.png', 'unknown-thumb');
    if (result === false) {
        throw new Error('图片上传应成功');
    }
    if (!captured) {
        throw new Error('应调用 putStream');
    }

    assert.equal(typeof captured.uploadToken, 'string');
    assert.ok(captured.uploadToken.length > 0);
    assert.match(captured.key, /^[0-9a-f]{64}$/);
    assert.equal(captured.fileStream, stream);
    assert.equal(result, responseBody);
    assert.equal(result.fprefix, 'images/abc');
    assert.equal(result.url, expectedSignedUrl(`/${captured.key}`, NOW_MS));
});

test('uploadFile 非图片默认按附件上传并设置 fname', async (t) => {
    t.mock.timers.enable({ apis: ['Date'], now: NOW_MS });
    const stream = Readable.from(['document-bytes']);
    const fName = '报告 2024.txt';
    let captured: PutStreamCall | undefined;
    t.mock.method(
        formUploaderProto,
        'putStream',
        (
            uploadToken: string,
            key: string,
            fileStream: Readable,
            putExtra: PutExtraLike,
            callback: PutStreamCallback
        ) => {
            captured = { uploadToken, key, fileStream, putExtra, callback };
            callback(null, { fprefix: 'files/doc', ext: '.txt', hash: 'etag-2' }, { statusCode: 200 });
        }
    );

    const result = await uploadFile(stream, undefined, fName, 'ignored');
    if (result === false) {
        throw new Error('附件上传应成功');
    }
    if (!captured) {
        throw new Error('应调用 putStream');
    }

    assert.equal(captured.putExtra.fname, fName);
    assert.equal(
        result.url,
        expectedSignedUrl(`/${captured.key}-attname%3Dfiles/doc.txt`, NOW_MS)
    );
});

test('uploadFile 七牛返回非 200 状态时返回 false', async (t) => {
    const stream = Readable.from(['data']);
    t.mock.method(
        formUploaderProto,
        'putStream',
        (
            _uploadToken: string,
            _key: string,
            _fileStream: Readable,
            _putExtra: PutExtraLike,
            callback: PutStreamCallback
        ) => {
            callback(null, {}, { statusCode: 201 });
        }
    );

    const result = await uploadFile(stream, false, 'a.txt', '');

    assert.equal(result, false);
});

test('uploadFile 上传出错时 reject 原始错误', async (t) => {
    const stream = Readable.from(['data']);
    const uploadError = new Error('upload failed');
    t.mock.method(
        formUploaderProto,
        'putStream',
        (
            _uploadToken: string,
            _key: string,
            _fileStream: Readable,
            _putExtra: PutExtraLike,
            callback: PutStreamCallback
        ) => {
            callback(uploadError, {}, { statusCode: 500 });
        }
    );

    await assert.rejects(
        uploadFile(stream, false, 'a.txt', ''),
        (err: unknown) => err === uploadError
    );
});

test('createUploadToken 根据 key 生成不同的非空上传凭证', () => {
    const tokenA = createUploadToken('a.png');
    const tokenB = createUploadToken('b.png');

    assert.equal(typeof tokenA, 'string');
    assert.ok(tokenA.length > 0);
    assert.notEqual(tokenA, tokenB);
});

interface DeleteOpCall {
    bucket: string;
    key: string;
}

const mockDeleteOp = (t: TestContext): DeleteOpCall[] => {
    const calls: DeleteOpCall[] = [];
    t.mock.method(qiniu.rs, 'deleteOp', (bucketName: string, key: string) => {
        calls.push({ bucket: bucketName, key });
        return `delete:${key}`;
    });
    return calls;
};

test('deleteFiles 拆分多个 key 并在批量删除 200 时返回响应体', async (t) => {
    const deleteOpCalls = mockDeleteOp(t);
    const responseBody = { status: true, deleted: 2 };
    let capturedOperations: string[] | undefined;
    t.mock.method(
        bucketManagerProto,
        'batch',
        (operations: string[], callback: BatchCallback) => {
            capturedOperations = operations;
            callback(null, responseBody, { statusCode: 200 });
        }
    );

    const result = await deleteFiles('images/a.png,images/b.png');

    assert.equal(result, responseBody);
    assert.deepEqual(capturedOperations, ['delete:images/a.png', 'delete:images/b.png']);
    assert.deepEqual(deleteOpCalls, [
        { bucket: QI_NIU.BUCKET, key: 'images/a.png' },
        { bucket: QI_NIU.BUCKET, key: 'images/b.png' }
    ]);
});

test('deleteFiles 批量删除部分成功 298 时返回响应体', async (t) => {
    mockDeleteOp(t);
    const responseBody = { status: true, failed: 1 };
    t.mock.method(
        bucketManagerProto,
        'batch',
        (_operations: string[], callback: BatchCallback) => {
            callback(null, responseBody, { statusCode: 298 });
        }
    );

    const result = await deleteFiles('images/a.png');

    assert.equal(result, responseBody);
});

test('deleteFiles 批量删除返回其他状态码时返回 false', async (t) => {
    mockDeleteOp(t);
    t.mock.method(
        bucketManagerProto,
        'batch',
        (_operations: string[], callback: BatchCallback) => {
            callback(null, { error: 'bad request' }, { statusCode: 400 });
        }
    );

    const result = await deleteFiles('images/a.png');

    assert.equal(result, false);
});

test('deleteFiles 批量删除出错时 reject 原始错误', async (t) => {
    mockDeleteOp(t);
    const batchError = new Error('batch failed');
    t.mock.method(
        bucketManagerProto,
        'batch',
        (_operations: string[], callback: BatchCallback) => {
            callback(batchError, {}, { statusCode: 500 });
        }
    );

    await assert.rejects(
        deleteFiles('images/a.png'),
        (err: unknown) => err === batchError
    );
});


test('uploadFile 每次上传使用独立的 putExtra 且响应信息缺失时返回 false', async (t) => {
    const captured: PutStreamCall[] = [];
    t.mock.method(
        formUploaderProto,
        'putStream',
        (
            uploadToken: string,
            key: string,
            fileStream: Readable,
            putExtra: PutExtraLike,
            callback: PutStreamCallback
        ) => {
            captured.push({ uploadToken, key, fileStream, putExtra, callback });
            callback(null, { fprefix: 'files/a', ext: '.txt' }, { statusCode: 200 });
        }
    );

    await uploadFile(Readable.from(['a']), false, 'a.txt', '');
    await uploadFile(Readable.from(['b']), false, 'b.txt', '');

    assert.equal(captured.length, 2);
    assert.notEqual(captured[0].putExtra, captured[1].putExtra);
    assert.equal(captured[0].putExtra.fname, 'a.txt');
    assert.equal(captured[1].putExtra.fname, 'b.txt');

    let missingInfoResult: unknown;
    t.mock.method(
        formUploaderProto,
        'putStream',
        (
            _uploadToken: string,
            _key: string,
            _fileStream: Readable,
            _putExtra: PutExtraLike,
            callback: PutStreamCallback
        ) => {
            callback(null, {}, undefined as unknown as { statusCode: number });
        }
    );
    missingInfoResult = await uploadFile(Readable.from(['c']), false, 'c.txt', '');
    assert.equal(missingInfoResult, false);
});

test('deleteFiles 空白 key 列表直接返回 false 且不调用批量接口', async (t) => {
    let batchCalled = false;
    t.mock.method(bucketManagerProto, 'batch', () => {
        batchCalled = true;
    });

    const result = await deleteFiles(' , , ');

    assert.equal(result, false);
    assert.equal(batchCalled, false);
});

test('uploadFile 状态 200 但响应体为空时返回 false', async (t) => {
    t.mock.method(
        formUploaderProto,
        'putStream',
        (
            _uploadToken: string,
            _key: string,
            _fileStream: Readable,
            _putExtra: PutExtraLike,
            callback: PutStreamCallback
        ) => {
            callback(null, null as unknown as Record<string, unknown>, { statusCode: 200 });
        }
    );

    const result = await uploadFile(Readable.from(['data']), true, 'a.png', '');

    assert.equal(result, false);
});

test('deleteFiles 响应信息缺失时返回 false 且批量操作去除空白', async (t) => {
    const deleteOpCalls = mockDeleteOp(t);
    t.mock.method(
        bucketManagerProto,
        'batch',
        (_operations: string[], callback: BatchCallback) => {
            callback(null, {}, undefined as unknown as { statusCode: number });
        }
    );

    const result = await deleteFiles(' images/a.png ,  images/b.png ');

    assert.equal(result, false);
    assert.deepEqual(deleteOpCalls.map(call => call.key), ['images/a.png', 'images/b.png']);
});
