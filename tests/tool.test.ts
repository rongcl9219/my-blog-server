import test from 'node:test';
import assert from 'node:assert/strict';
import { dateFormat, initValidCode, checkNumber, parsePagination, isNonEmptyString } from '../src/utils/tool';

test('dateFormat 格式化年月日时分秒并补零', () => {
    const date = new Date(2024, 0, 2, 3, 4, 5);

    assert.equal(dateFormat('yyyy-MM-dd hh:mm:ss', date), '2024-01-02 03:04:05');
});

test('dateFormat 支持单个占位符不补零、两位年份、季度与毫秒', () => {
    const date = new Date(2024, 0, 2, 3, 4, 5, 7);

    assert.equal(dateFormat('yy-M-d h:m:s', date), '24-1-2 3:4:5');
    assert.equal(dateFormat('yyyy', date), '2024');
    assert.equal(dateFormat('yy', date), '24');
    assert.equal(dateFormat('q', date), '1');
    assert.equal(dateFormat('S', date), '7');
    assert.equal(dateFormat('yy q S', date), '24 1 7');
});

test('dateFormat 正确计算季度边界', () => {
    assert.equal(dateFormat('q', new Date(2024, 2, 31)), '1');
    assert.equal(dateFormat('q', new Date(2024, 3, 1)), '2');
    assert.equal(dateFormat('q', new Date(2024, 6, 1)), '3');
    assert.equal(dateFormat('q', new Date(2024, 9, 1)), '4');
    assert.equal(dateFormat('q', new Date(2024, 11, 31)), '4');
});

test('dateFormat 处理年末、三位毫秒与闰年日期', () => {
    const yearEnd = new Date(2024, 11, 31, 23, 59, 59, 999);

    assert.equal(dateFormat('yyyy-MM-dd hh:mm:ss', yearEnd), '2024-12-31 23:59:59');
    assert.equal(dateFormat('S', yearEnd), '999');
    assert.equal(dateFormat('yy', yearEnd), '24');
    assert.equal(dateFormat('yyyy-MM-dd', new Date(2024, 1, 29)), '2024-02-29');
});

test('dateFormat 同时支持 Date、时间戳与本地时间字符串', () => {
    const date = new Date(2024, 5, 7, 8, 9, 10);

    assert.equal(dateFormat('yyyy-MM-dd hh:mm:ss', date), '2024-06-07 08:09:10');
    assert.equal(dateFormat('yyyy-MM-dd hh:mm:ss', date.getTime()), '2024-06-07 08:09:10');
    assert.equal(dateFormat('yyyy-MM-dd hh:mm:ss', '2024-06-07T08:09:10'), '2024-06-07 08:09:10');
});

test('dateFormat 空格式与无占位符格式原样返回', () => {
    const date = new Date(2024, 0, 2, 3, 4, 5);

    assert.equal(dateFormat('', date), '');
    assert.equal(dateFormat('plain text', date), 'plain text');
});

test('checkNumber 处理数字、数字字符串与非法值边界', () => {
    assert.equal(checkNumber(12), 12);
    assert.equal(checkNumber('12'), 12);
    assert.equal(checkNumber(' 3.5 '), 3.5);
    assert.equal(checkNumber(-5), -5);
    assert.equal(checkNumber('abc'), 0);
    assert.equal(checkNumber(undefined), 0);
    assert.equal(checkNumber(null), 0);
    assert.equal(checkNumber(''), 0);
});

test('initValidCode 按长度与返回形态生成验证码', () => {
    const code = initValidCode();

    if (typeof code !== 'string') {
        throw new Error('默认应返回字符串验证码');
    }
    assert.equal(code.length, 4);
    assert.match(code, /^[A-Za-z0-9]{4}$/);

    const codeArr = initValidCode(6, true);
    if (!Array.isArray(codeArr)) {
        throw new Error('isArray 为 true 时应返回数组');
    }
    assert.equal(codeArr.length, 6);
    for (const char of codeArr) {
        assert.match(char, /^[A-Za-z0-9]$/);
    }

    assert.equal(initValidCode(0), '');
    assert.deepEqual(initValidCode(0, true), []);
});

test('initValidCode 支持特殊字符开关边界', (t) => {
    t.mock.method(Math, 'random', () => 0.9999);

    assert.equal(initValidCode(1), '9');
    assert.equal(initValidCode(1, false, true), '.');
});

test('dateFormat 处理零点时间、月首与毫秒为零', () => {
    const date = new Date(2024, 0, 1, 0, 0, 0, 0);

    assert.equal(dateFormat('yyyy-MM-dd hh:mm:ss', date), '2024-01-01 00:00:00');
    assert.equal(dateFormat('M-d h:m:s S', date), '1-1 0:0:0 0');
});

test('dateFormat 支持中文模板与混合未识别字符', () => {
    const date = new Date(2024, 8, 9, 10, 11, 12, 34);

    assert.equal(
        dateFormat('yyyy年MM月dd日 hh时mm分ss秒', date),
        '2024年09月09日 10时11分12秒'
    );
    assert.equal(
        dateFormat('T yyyy-MM-dd hh:mm:ss', date),
        'T 2024-09-09 10:11:12'
    );
});

test('initValidCode 处理随机数下界与负数长度', (t) => {
    t.mock.method(Math, 'random', () => 0);

    assert.equal(initValidCode(1), 'A');
    assert.equal(initValidCode(1, false, true), 'A');
    assert.equal(initValidCode(-2), '');
    assert.deepEqual(initValidCode(-2, true), []);
});

test('checkNumber 处理 NaN、空白、带单位字符串与特殊数值', () => {
    assert.equal(checkNumber(Number.NaN), 0);
    assert.equal(checkNumber('   '), 0);
    assert.equal(checkNumber('12px'), 0);
    assert.equal(checkNumber('-2.5'), -2.5);
    assert.equal(checkNumber('1e3'), 1000);
    assert.equal(checkNumber(true), 1);
    assert.equal(checkNumber(false), 0);
    assert.equal(checkNumber(Infinity), Infinity);
});


test('parsePagination 解析合法正整数分页参数', () => {
    assert.deepEqual(parsePagination('1', '10'), { page: 1, pageSize: 10 });
    assert.deepEqual(parsePagination(' 2 ', ' 20 '), { page: 2, pageSize: 20 });
    assert.deepEqual(parsePagination(3, 30), { page: 3, pageSize: 30 });
    assert.deepEqual(parsePagination('1', '100'), { page: 1, pageSize: 100 });
});

test('parsePagination 拒绝非法、超限与数组分页参数', () => {
    assert.equal(parsePagination('0', '10'), null);
    assert.equal(parsePagination('-1', '10'), null);
    assert.equal(parsePagination('1.5', '10'), null);
    assert.equal(parsePagination('1', '0'), null);
    assert.equal(parsePagination('1', '101'), null);
    assert.equal(parsePagination('1', '1000000'), null);
    assert.equal(parsePagination(Infinity, '10'), null);
    assert.equal(parsePagination('1', '10', 5), null);
    assert.equal(parsePagination(['1', '2'], '10'), null);
    assert.equal(parsePagination(undefined, '10'), null);
    assert.equal(parsePagination('1', null), null);
});

test('isNonEmptyString 仅接受非空白字符串', () => {
    assert.equal(isNonEmptyString('abc'), true);
    assert.equal(isNonEmptyString(' a '), true);
    assert.equal(isNonEmptyString('   '), false);
    assert.equal(isNonEmptyString(''), false);
    assert.equal(isNonEmptyString(123), false);
    assert.equal(isNonEmptyString(['a']), false);
    assert.equal(isNonEmptyString(null), false);
});
