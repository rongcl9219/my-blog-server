import test from 'node:test';
import assert from 'node:assert/strict';
import type { NextFunction, Request, Response } from 'express';
import asyncHandler from '../src/utils/asyncHandler';
import { SYS_ERROR } from '../src/utils/statusCode';

interface MockContext {
    req: Request;
    res: Response;
    next: NextFunction;
    responses: unknown[];
    nextCallCount: () => number;
}

const createContext = (): MockContext => {
    const responses: unknown[] = [];
    const req = {} as Request;
    const res = {} as Response;
    res.json = ((body: unknown): Response => {
        responses.push(body);
        return res;
    }) as Response['json'];
    let nextCalled = 0;
    const next: NextFunction = () => {
        nextCalled += 1;
    };
    return { req, res, next, responses, nextCallCount: () => nextCalled };
};

test('asyncHandler 等待异步 handler 完成并透传请求上下文', async () => {
    const context = createContext();
    const handlerArgs: unknown[] = [];
    let completed = false;
    const wrapped = asyncHandler(async (req, res, next) => {
        handlerArgs.push(req, res, next);
        await Promise.resolve();
        completed = true;
    });

    await wrapped(context.req, context.res, context.next);

    assert.equal(completed, true);
    assert.deepEqual(handlerArgs, [context.req, context.res, context.next]);
    assert.deepEqual(context.responses, []);
    assert.equal(context.nextCallCount(), 0);
});

test('asyncHandler 捕获同步异常并返回系统错误响应', async (t) => {
    const context = createContext();
    const handlerError = new Error('sync failed');
    const loggedErrors: unknown[] = [];
    t.mock.method(console, 'error', (error: unknown) => {
        loggedErrors.push(error);
    });

    const wrapped = asyncHandler(() => {
        throw handlerError;
    });

    await wrapped(context.req, context.res, context.next);

    assert.deepEqual(context.responses, [{
        status: false,
        code: SYS_ERROR,
        msg: 'error',
        data: {}
    }]);
    assert.deepEqual(loggedErrors, [handlerError]);
    assert.equal(context.nextCallCount(), 0);
});

test('asyncHandler 捕获异步异常并返回系统错误响应', async (t) => {
    const context = createContext();
    const handlerError = new Error('async failed');
    const loggedErrors: unknown[] = [];
    t.mock.method(console, 'error', (error: unknown) => {
        loggedErrors.push(error);
    });

    const wrapped = asyncHandler(async () => {
        await Promise.resolve();
        throw handlerError;
    });

    await wrapped(context.req, context.res, context.next);

    assert.deepEqual(context.responses, [{
        status: false,
        code: SYS_ERROR,
        msg: 'error',
        data: {}
    }]);
    assert.deepEqual(loggedErrors, [handlerError]);
    assert.equal(context.nextCallCount(), 0);
});
