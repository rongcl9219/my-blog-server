import crypto from 'crypto';
import { TOKEN_KEY } from '../config';
import { v1 as uuidV1 } from 'uuid';

const SCRYPT_PREFIX = 'scrypt$'
const SCRYPT_KEY_LENGTH = 64
const SCRYPT_OPTIONS = { N: 16384, r: 8, p: 1 }

const scryptAsync = (password: string, salt: string): Promise<string> => {
    return new Promise((resolve, reject) => {
        crypto.scrypt(password, salt, SCRYPT_KEY_LENGTH, SCRYPT_OPTIONS, (err, derivedKey) => {
            if (err) {
                reject(err)
            } else {
                resolve(derivedKey.toString('hex'))
            }
        })
    })
}

const safeEqual = (a: string, b: string): boolean => {
    const bufA = Buffer.from(a)
    const bufB = Buffer.from(b)
    if (bufA.length !== bufB.length) {
        return false
    }
    return crypto.timingSafeEqual(bufA, bufB)
}

export interface PasswordHash {
    password: string
    salt: string
}

/**
 * 生成密码哈希和盐值（scrypt）
 * @param {String} password 明文密码
 * @returns {Promise<PasswordHash>}
 */
const encrypt = async (password: string): Promise<PasswordHash> => {
    // 生成随机的盐值
    const salt = crypto.randomBytes(16).toString('hex')

    const newPassword = await scryptAsync(password, salt)

    return {
        password: SCRYPT_PREFIX + newPassword,
        salt: salt,
    }
}

/**
 * 判断是否为迁移前的旧版 MD5 哈希
 * @param hash 哈希密码
 * @returns {Boolean}
 */
const isLegacyHash = (hash: string): boolean => {
    return !hash.startsWith(SCRYPT_PREFIX)
}

/**
 * 验证密码（兼容旧版 MD5 加盐密码）
 * @param {String} password 明文密码
 * @param {String} salt 盐值
 * @param {String} hash 哈希密码
 * @returns {Promise<Boolean>}
 */
const passwordEqual = async (password: string, salt: string, hash: string): Promise<boolean> => {
    if (!hash || !salt) {
        return false
    }
    if (isLegacyHash(hash)) {
        return safeEqual(md5(password + salt), hash)
    }
    const newHash = SCRYPT_PREFIX + await scryptAsync(password, salt)

    return safeEqual(newHash, hash)
}

/**
 * token加密（HMAC-SHA256）
 * @param token
 * @returns {string}
 */
const encryptToken = (token: string): string => {
    return hmacSha256(token, TOKEN_KEY)
}

/**
 * HMAC-SHA256
 * @param str 需要加密的字符串
 * @param key 密钥
 * @returns {string}
 */
const hmacSha256 = (str: string, key: string): string => {
    return crypto.createHmac('sha256', key).update(String(str)).digest('hex')
}

/**
 * md5加密（仅用于兼容校验迁移前的旧密码哈希）
 * @param str 需要加密的字符串
 * @param key
 * @returns {string}
 */
const md5 = (str: string, key: string = ''): string => {
    const hash = key ? crypto.createHmac('md5', key) : crypto.createHash('md5')
    return hash.update(String(str)).digest('hex')
}

/**
 * 生成uuid
 * @returns {string}
 */
const uuid = (): string => {
    return uuidV1().replace(/-/g, '')
}

export { encrypt,
    passwordEqual,
    isLegacyHash,
    encryptToken,
    hmacSha256,
    safeEqual,
    uuid };
