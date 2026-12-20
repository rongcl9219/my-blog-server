import fs from 'fs';
import path from 'path';

interface AppConfig {
    TOKEN_KEY: string;
    TIME: Record<string, number>;
    QI_NIU: {
        ACCESS_KEY: string;
        SECRET_KEY: string;
        BUCKET: string;
        PUBLIC_BUCKET_DOMAIN: string;
        THUMBNAIL: Record<string, string>;
        ANTILEECH_PRIMARY_KEY: string;
        ANTILEECH_BACKUP_KEY: string;
        ANTILEECH_EXPIRE_SECONDS: number;
    };
    DEFAULT_PASSWORD: string;
}

interface DatabaseConfig {
    host: string;
    port: number;
    user: string;
    password: string;
    database: string;
    connectTimeout?: number;
    multipleStatements?: boolean;
    connectionLimit?: number;
}

/**
 * 优先使用环境变量 CONFIG_DIR 指定配置目录，否则从当前文件向上逐级查找，
 * 兼容 ts-node 与 dist 编译产物
 */
const findConfigDir = (): string => {
    if (process.env.CONFIG_DIR) {
        return path.resolve(process.env.CONFIG_DIR)
    }
    let dir = __dirname;
    while (true) {
        const candidate = path.resolve(dir, '../config');
        if (fs.existsSync(path.join(candidate, 'config.js'))) {
            return candidate;
        }
        const parent = path.dirname(dir);
        if (parent === dir) {
            throw new Error('未找到与项目根目录同级的 config 目录');
        }
        dir = parent;
    }
};

const configDir = findConfigDir();

const appConfig: AppConfig = require(path.join(configDir, 'config'));
const DATABASE: DatabaseConfig = require(path.join(configDir, 'dbConfig'));

export const { TOKEN_KEY, TIME, QI_NIU, DEFAULT_PASSWORD } = appConfig;
export { DATABASE };
