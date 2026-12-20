import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

interface FakeConnection {
    query: (sql: string, values: unknown, callback: (err: unknown, rows?: unknown) => void) => void
    release: () => void
    beginTransaction: (callback: (err: unknown) => void) => void
    commit: (callback: (err: unknown) => void) => void
    rollback: (callback: () => void) => void
}

type ConnectionHandler = (callback: (err: unknown, connection?: FakeConnection) => void) => void

const loadModule = createRequire(__filename);

let currentHandler: ConnectionHandler = (callback) => {
    callback(new Error('尚未配置测试连接'));
};

const fakePool = {
    getConnection: (callback: (err: unknown, connection?: FakeConnection) => void): void => {
        currentHandler(callback);
    }
};

interface Mysql2Like {
    createPool: (...args: unknown[]) => unknown
}

const mysql2Module = loadModule('mysql2') as Mysql2Like;
const originalCreatePool = mysql2Module.createPool;
mysql2Module.createPool = () => fakePool;

const mysqlModulePath = loadModule.resolve('../src/db/mysql');
delete loadModule.cache[mysqlModulePath];
const db = loadModule('../src/db/mysql') as typeof import('../src/db/mysql');

after(() => {
    mysql2Module.createPool = originalCreatePool;
    delete loadModule.cache[mysqlModulePath];
});

const createConnection = (overrides: Partial<FakeConnection> = {}): FakeConnection => ({
    query: (_sql, _values, callback) => callback(null, []),
    release: () => undefined,
    beginTransaction: (callback) => callback(null),
    commit: (callback) => callback(null),
    rollback: (callback) => callback(),
    ...overrides
});

const useConnection = (connection: FakeConnection): void => {
    currentHandler = (callback) => callback(null, connection);
};

test('mysql.queryOne 无结果时返回 undefined 并释放连接', async () => {
    let released = false;
    const calls: Array<{ sql: string; values: unknown }> = [];
    const connection = createConnection({
        query: (sql, values, callback) => {
            calls.push({ sql, values });
            callback(null, []);
        },
        release: () => {
            released = true;
        }
    });
    useConnection(connection);

    const result = await db.queryOne<{ userId: string }>('select user_id from user where user_id = ?', ['missing']);

    assert.equal(result, undefined);
    assert.equal(released, true);
    assert.deepEqual(calls, [
        { sql: 'select user_id from user where user_id = ?', values: ['missing'] }
    ]);
});

test('mysql.queryOne 返回多行时取第一行', async () => {
    let released = false;
    const firstRow = { userId: 'u1' };
    const connection = createConnection({
        query: (_sql, _values, callback) => callback(null, [firstRow, { userId: 'u2' }]),
        release: () => {
            released = true;
        }
    });
    useConnection(connection);

    const result = await db.queryOne<{ userId: string }>('select user_id from user');

    assert.equal(result, firstRow);
    assert.equal(released, true);
});

test('mysql.queryOne 查询错误时释放连接并 reject', async () => {
    let released = false;
    const queryError = new Error('query failed');
    const connection = createConnection({
        query: (_sql, _values, callback) => callback(queryError),
        release: () => {
            released = true;
        }
    });
    useConnection(connection);

    await assert.rejects(
        db.queryOne('select 1'),
        (err: unknown) => err === queryError
    );
    assert.equal(released, true);
});

test('mysql.queryCount 将字符串形式的统计值转换为数字', async () => {
    let released = false;
    const calls: Array<{ sql: string; values: unknown }> = [];
    const connection = createConnection({
        query: (sql, values, callback) => {
            calls.push({ sql, values });
            callback(null, [{ total: '42' }]);
        },
        release: () => {
            released = true;
        }
    });
    useConnection(connection);

    const result = await db.queryCount('select article_id from article where is_delete = 0', [1]);

    assert.equal(typeof result, 'number');
    assert.equal(result, 42);
    assert.equal(released, true);
    assert.deepEqual(calls, [
        {
            sql: 'select count(*) as total from (select article_id from article where is_delete = 0) t',
            values: [1]
        }
    ]);
});

test('mysql.queryCount 将 null 统计值转换为 0', async () => {
    const connection = createConnection({
        query: (_sql, _values, callback) => callback(null, [{ total: null }])
    });
    useConnection(connection);

    const result = await db.queryCount('select 1');

    assert.equal(result, 0);
    assert.equal(Number.isNaN(result), false);
});

test('mysql.execTransaction 任一语句失败时回滚并释放连接且不提交', async (t) => {
    t.mock.method(console, 'log', () => undefined);
    const events: string[] = [];
    const queryError = new Error('second query failed');
    const connection = createConnection({
        query: (sql, _values, callback) => {
            events.push(`query:${sql}`);
            if (sql === 'first sql') {
                callback(null, { affectedRows: 1 });
            } else {
                callback(queryError);
            }
        },
        beginTransaction: (callback) => {
            events.push('begin');
            callback(null);
        },
        commit: (callback) => {
            events.push('commit');
            callback(null);
        },
        rollback: (callback) => {
            events.push('rollback');
            callback();
        },
        release: () => {
            events.push('release');
        }
    });
    useConnection(connection);

    await assert.rejects(
        db.execTransaction([
            { sql: 'first sql', values: [1] },
            { sql: 'second sql', values: [2] },
            { sql: 'third sql', values: [3] }
        ]),
        (err: unknown) => err === queryError
    );

    assert.deepEqual(events, [
        'begin',
        'query:first sql',
        'query:second sql',
        'rollback',
        'release'
    ]);
});

test('mysql.execTransaction 全部成功时提交并返回执行结果', async (t) => {
    t.mock.method(console, 'log', () => undefined);
    const events: string[] = [];
    const connection = createConnection({
        query: (sql, _values, callback) => {
            events.push(`query:${sql}`);
            callback(null, { affectedRows: 1, sql });
        },
        beginTransaction: (callback) => {
            events.push('begin');
            callback(null);
        },
        commit: (callback) => {
            events.push('commit');
            callback(null);
        },
        release: () => {
            events.push('release');
        }
    });
    useConnection(connection);

    const result = await db.execTransaction([
        { sql: 'first sql', values: [1] },
        { sql: 'second sql', values: [2] }
    ]);

    assert.deepEqual(events, [
        'begin',
        'query:first sql',
        'query:second sql',
        'commit',
        'release'
    ]);
    assert.deepEqual(result, [
        { rows: { affectedRows: 1, sql: 'first sql' }, success: true },
        { rows: { affectedRows: 1, sql: 'second sql' }, success: true }
    ]);
});

test('mysql.query 成功返回查询结果并释放连接', async () => {
    let released = false;
    const rows = [{ articleId: 'a1' }, { articleId: 'a2' }];
    const calls: Array<{ sql: string; values: unknown }> = [];
    const connection = createConnection({
        query: (sql, values, callback) => {
            calls.push({ sql, values });
            callback(null, rows);
        },
        release: () => {
            released = true;
        }
    });
    useConnection(connection);

    const result = await db.query<typeof rows>('select article_id from article where is_delete = ?', [0]);

    assert.equal(result, rows);
    assert.equal(released, true);
    assert.deepEqual(calls, [
        { sql: 'select article_id from article where is_delete = ?', values: [0] }
    ]);
});

test('mysql.query 查询错误时释放连接并 reject', async () => {
    let released = false;
    const queryError = new Error('query failed');
    const connection = createConnection({
        query: (_sql, _values, callback) => callback(queryError),
        release: () => {
            released = true;
        }
    });
    useConnection(connection);

    await assert.rejects(
        db.query('select 1'),
        (err: unknown) => err === queryError
    );
    assert.equal(released, true);
});

test('mysql.query 获取连接失败时 reject', async () => {
    const connectionError = new Error('connection failed');
    currentHandler = (callback) => callback(connectionError);

    await assert.rejects(
        db.query('select 1'),
        (err: unknown) => err === connectionError
    );
});

test('mysql.queryOne 获取连接失败时 reject', async () => {
    const connectionError = new Error('connection failed');
    currentHandler = (callback) => callback(connectionError);

    await assert.rejects(
        db.queryOne('select 1'),
        (err: unknown) => err === connectionError
    );
});

test('mysql.queryCount 获取连接失败时 reject', async () => {
    const connectionError = new Error('connection failed');
    currentHandler = (callback) => callback(connectionError);

    await assert.rejects(
        db.queryCount('select 1'),
        (err: unknown) => err === connectionError
    );
});

test('mysql.queryCount 查询错误时释放连接并 reject', async () => {
    let released = false;
    const queryError = new Error('count query failed');
    const connection = createConnection({
        query: (_sql, _values, callback) => callback(queryError),
        release: () => {
            released = true;
        }
    });
    useConnection(connection);

    await assert.rejects(
        db.queryCount('select 1'),
        (err: unknown) => err === queryError
    );
    assert.equal(released, true);
});

test('mysql.execTransaction 获取连接失败时 reject', async () => {
    const connectionError = new Error('connection failed');
    currentHandler = (callback) => callback(connectionError);

    await assert.rejects(
        db.execTransaction([{ sql: 'first sql' }]),
        (err: unknown) => err === connectionError
    );
});

test('mysql.execTransaction 提交失败时回滚并释放连接', async (t) => {
    t.mock.method(console, 'log', () => undefined);
    const events: string[] = [];
    const commitError = new Error('commit failed');
    const connection = createConnection({
        query: (sql, _values, callback) => {
            events.push(`query:${sql}`);
            callback(null, { affectedRows: 1 });
        },
        beginTransaction: (callback) => {
            events.push('begin');
            callback(null);
        },
        commit: (callback) => {
            events.push('commit');
            callback(commitError);
        },
        rollback: (callback) => {
            events.push('rollback');
            callback();
        },
        release: () => {
            events.push('release');
        }
    });
    useConnection(connection);

    await assert.rejects(
        db.execTransaction([{ sql: 'first sql', values: [1] }]),
        (err: unknown) => err === commitError
    );
    assert.deepEqual(events, [
        'begin',
        'query:first sql',
        'commit',
        'rollback',
        'release'
    ]);
});

test('mysql.execTransaction 开启事务失败时释放连接并 reject 原始错误', async () => {
    const events: string[] = [];
    const beginError = new Error('begin failed');
    const connection = createConnection({
        beginTransaction: (callback) => {
            events.push('begin');
            callback(beginError);
        },
        release: () => {
            events.push('release');
        }
    });
    useConnection(connection);

    await assert.rejects(
        db.execTransaction([{ sql: 'first sql' }]),
        (err: unknown) => err === beginError
    );
    assert.deepEqual(events, ['begin', 'release']);
});

test('mysql.queryCount 空结果时返回 0', async () => {
    const connection = createConnection({
        query: (_sql, _values, callback) => callback(null, [])
    });
    useConnection(connection);

    const result = await db.queryCount('select 1');
    assert.equal(result, 0);
    assert.equal(Number.isNaN(result), false);
});
