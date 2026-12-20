import test from 'node:test';
import assert from 'node:assert/strict';
import statusCode, {
    SUCCESS,
    FAIL,
    TOKEN_INVALID,
    PARAMS_INVALID,
    NOT_FOUND,
    SYS_ERROR
} from '../src/utils/statusCode';

test('statusCode 命名导出符合约定的状态码数值', () => {
    assert.equal(SUCCESS, 200);
    assert.equal(FAIL, -4000);
    assert.equal(TOKEN_INVALID, -4001);
    assert.equal(PARAMS_INVALID, -4002);
    assert.equal(NOT_FOUND, -4004);
    assert.equal(SYS_ERROR, -5000);

    const values = [SUCCESS, FAIL, TOKEN_INVALID, PARAMS_INVALID, NOT_FOUND, SYS_ERROR];
    assert.equal(new Set(values).size, values.length);
});

test('statusCode 默认导出包含全部状态码且与命名导出一致', () => {
    assert.deepEqual(statusCode, {
        SUCCESS: 200,
        FAIL: -4000,
        TOKEN_INVALID: -4001,
        PARAMS_INVALID: -4002,
        NOT_FOUND: -4004,
        SYS_ERROR: -5000
    });
    assert.equal(statusCode.SUCCESS, SUCCESS);
    assert.equal(statusCode.FAIL, FAIL);
    assert.equal(statusCode.TOKEN_INVALID, TOKEN_INVALID);
    assert.equal(statusCode.PARAMS_INVALID, PARAMS_INVALID);
    assert.equal(statusCode.NOT_FOUND, NOT_FOUND);
    assert.equal(statusCode.SYS_ERROR, SYS_ERROR);
});
