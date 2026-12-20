import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { createRequire } from 'node:module';

const loadModule = createRequire(__filename);
const configModulePath = loadModule.resolve('../src/config');

const clearTempRequireCache = (tempDir: string): void => {
    for (const key of Object.keys(loadModule.cache)) {
        if (key.startsWith(tempDir)) {
            delete loadModule.cache[key];
        }
    }
};

test('config 支持通过 CONFIG_DIR 加载外部配置目录', () => {
    const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'blog-config-'));
    fs.writeFileSync(
        path.join(tempDir, 'config.js'),
        `module.exports = {
            TOKEN_KEY: 'test-token-key',
            TIME: { DAY: 1, MINUTE: 2 },
            QI_NIU: {
                ACCESS_KEY: 'test-ak',
                SECRET_KEY: 'test-sk',
                BUCKET: 'test-bucket',
                PUBLIC_BUCKET_DOMAIN: 'https://cdn.test',
                THUMBNAIL: { AVATAR: 'thumb' },
                ANTILEECH_PRIMARY_KEY: 'test-primary-key',
                ANTILEECH_BACKUP_KEY: 'test-backup-key',
                ANTILEECH_EXPIRE_SECONDS: 43200
            },
            DEFAULT_PASSWORD: 'test-default-password'
        }`
    );
    fs.writeFileSync(
        path.join(tempDir, 'dbConfig.js'),
        `module.exports = {
            host: '127.0.0.1',
            port: 3306,
            user: 'test-user',
            password: 'test-db-password',
            database: 'test-db',
            connectionLimit: 2
        }`
    );
    const originalConfigDir = process.env.CONFIG_DIR;
    const originalCache = loadModule.cache[configModulePath];
    process.env.CONFIG_DIR = tempDir;
    delete loadModule.cache[configModulePath];

    try {
        const config = loadModule('../src/config') as typeof import('../src/config');

        assert.equal(config.TOKEN_KEY, 'test-token-key');
        assert.deepEqual(config.TIME, { DAY: 1, MINUTE: 2 });
        assert.equal(config.QI_NIU.BUCKET, 'test-bucket');
        assert.equal(config.QI_NIU.ANTILEECH_PRIMARY_KEY, 'test-primary-key');
        assert.equal(config.QI_NIU.ANTILEECH_BACKUP_KEY, 'test-backup-key');
        assert.equal(config.QI_NIU.ANTILEECH_EXPIRE_SECONDS, 43200);
        assert.equal(config.DEFAULT_PASSWORD, 'test-default-password');
        assert.equal(config.DATABASE.host, '127.0.0.1');
        assert.equal(config.DATABASE.database, 'test-db');
    } finally {
        if (originalConfigDir === undefined) {
            delete process.env.CONFIG_DIR;
        } else {
            process.env.CONFIG_DIR = originalConfigDir;
        }
        delete loadModule.cache[configModulePath];
        if (originalCache) {
            loadModule.cache[configModulePath] = originalCache;
        }
        clearTempRequireCache(tempDir);
        fs.rmSync(tempDir, { recursive: true, force: true });
    }
});

test('config 未设置 CONFIG_DIR 且向上查找不到同级 config 目录时抛出错误', (t) => {
    const originalConfigDir = process.env.CONFIG_DIR;
    const originalExistsSync = fs.existsSync;
    const originalCache = loadModule.cache[configModulePath];
    delete process.env.CONFIG_DIR;
    delete loadModule.cache[configModulePath];
    t.mock.method(fs, 'existsSync', (target: fs.PathLike) => {
        if (String(target).endsWith(path.join('config', 'config.js'))) {
            return false;
        }
        return originalExistsSync(target);
    });

    try {
        assert.throws(
            () => loadModule('../src/config'),
            /未找到与项目根目录同级的 config 目录/
        );
    } finally {
        if (originalConfigDir === undefined) {
            delete process.env.CONFIG_DIR;
        } else {
            process.env.CONFIG_DIR = originalConfigDir;
        }
        delete loadModule.cache[configModulePath];
        if (originalCache) {
            loadModule.cache[configModulePath] = originalCache;
        }
    }
});
