import test from 'node:test';
import assert from 'node:assert/strict';
import {
    successResult,
    failResult,
    returnResult,
    success,
    fail
} from '../src/utils/resultHelper';

test('successResult 返回控制器成功响应默认格式', () => {
    assert.deepEqual(successResult(), {
        status: true,
        code: 200,
        msg: 'success',
        data: null
    });
});

test('successResult 支持自定义数据与消息并保留 falsy 数据', () => {
    assert.deepEqual(successResult({ id: 1 }, 'created'), {
        status: true,
        code: 200,
        msg: 'created',
        data: { id: 1 }
    });
    assert.deepEqual(successResult(0, ''), {
        status: true,
        code: 200,
        msg: '',
        data: 0
    });
    assert.deepEqual(successResult(undefined), {
        status: true,
        code: 200,
        msg: 'success',
        data: null
    });
});

test('failResult 返回控制器失败响应默认格式', () => {
    assert.deepEqual(failResult(), {
        status: false,
        code: -200,
        msg: 'error',
        data: {}
    });
});

test('failResult 支持自定义消息、错误码与数据边界', () => {
    assert.deepEqual(failResult('参数错误', -4002, null), {
        status: false,
        code: -4002,
        msg: '参数错误',
        data: null
    });
    assert.deepEqual(failResult(undefined, undefined, { detail: 'x' }), {
        status: false,
        code: -200,
        msg: 'error',
        data: { detail: 'x' }
    });
});

test('returnResult 将服务层成功结果转换为控制器响应', () => {
    assert.deepEqual(returnResult({ flag: true, data: { id: 1 } }), {
        status: true,
        code: 200,
        msg: 'success',
        data: { id: 1 }
    });
    assert.deepEqual(returnResult({ flag: true, data: null }), {
        status: true,
        code: 200,
        msg: 'success',
        data: null
    });
});

test('returnResult 将服务层失败结果转换为控制器响应', () => {
    assert.deepEqual(
        returnResult({ flag: false, msg: '参数错误', code: -4002, data: { field: 'x' } }),
        {
            status: false,
            code: -4002,
            msg: '参数错误',
            data: { field: 'x' }
        }
    );
    assert.deepEqual(
        returnResult({ flag: false, msg: '失败', code: -4000, data: null }),
        {
            status: false,
            code: -4000,
            msg: '失败',
            data: null
        }
    );
});

test('success 与 fail 返回模型层标志格式及默认值', () => {
    assert.deepEqual(success(), { flag: true, data: 'success' });
    assert.deepEqual(success(undefined), { flag: true, data: 'success' });
    assert.deepEqual(success(null), { flag: true, data: null });
    assert.deepEqual(success(0), { flag: true, data: 0 });
    assert.deepEqual(success({ list: [] }), { flag: true, data: { list: [] } });

    assert.deepEqual(fail(), { flag: false, msg: 'fail', code: -200, data: {} });
    assert.deepEqual(fail('查询失败', -5000, null), {
        flag: false,
        msg: '查询失败',
        code: -5000,
        data: null
    });
});
