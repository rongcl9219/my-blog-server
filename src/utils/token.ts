import jwt, { JwtPayload } from 'jsonwebtoken';
import { TOKEN_KEY, TIME } from '../config';
import { encryptToken, hmacSha256, safeEqual } from '../utils/encrypt';
import { checkToken } from '../models/common.model';

export interface TokenPayload extends JwtPayload {
    userId: string;
    accessToken?: string;
    userType?: number;
    status?: number;
}

const isValidPayload = (payload: unknown): payload is TokenPayload => {
    return !!payload
        && typeof payload === 'object'
        && typeof (payload as TokenPayload).userId === 'string'
        && (payload as TokenPayload).userId.trim().length > 0
}

export interface TokenInfo {
    accessToken: string
    refreshToken: string
    exp: number
}

/**
 * 生成token
 * @param {String} userId id
 * @returns {Promise<TokenInfo>}
 */
const createToken = (userId: string): Promise<TokenInfo> => {
    return new Promise((resolve) => {
        const createDate = new Date().getTime()
        const accessToken = jwt.sign({
            userId: userId,
            createDate: createDate
        }, TOKEN_KEY, {expiresIn: TIME.MINUTE * 30})

        const refreshToken = jwt.sign({
            accessToken: hmacSha256(accessToken, TOKEN_KEY),
            userId: userId,
            createDate: createDate
        }, TOKEN_KEY, {expiresIn: TIME.DAY})

        resolve({accessToken, refreshToken, exp: TIME.MINUTE * 30 * 1000})
    })
}

/**
 * 验证token
 * @param {String} accessToken
 * @returns {Promise<unknown>}
 */
const verifyToken = (accessToken: string): Promise<TokenPayload> => {
    return new Promise<TokenPayload>((resolve, reject) => {
        try {
            const payload: unknown = jwt.verify(accessToken, TOKEN_KEY)
            if (!isValidPayload(payload)) {
                return reject()
            }
            const info = payload

            checkToken(info.userId).then(tokenInfo => {
                if (
                    tokenInfo
                    && tokenInfo.status === 0
                    && tokenInfo.accessToken
                    && safeEqual(encryptToken(accessToken), tokenInfo.accessToken)
                ) {
                    resolve({ ...info, userType: tokenInfo.userType, status: tokenInfo.status })
                } else {
                    reject()
                }
            }).catch(() => reject())
        } catch (e) {
            reject()
        }
    })
}

/**
 * 验证刷新token
 * @param accessToken
 * @param refreshToken
 * @returns {Promise<unknown>}
 */
const checkRefreshToken = (accessToken: string, refreshToken: string): Promise<TokenPayload> => {
    return new Promise<TokenPayload>((resolve, reject) => {
        try {
            if (!accessToken || !refreshToken) {
                return reject()
            }
            const refreshParts = refreshToken.trim().split(/\s+/)
            if (refreshParts.length !== 2 || refreshParts[0] !== 'Bearer') {
                return reject()
            }
            const refresh = refreshParts[1]
            if (!refresh) {
                return reject()
            }
            const payload: unknown = jwt.verify(refresh, TOKEN_KEY)
            if (!isValidPayload(payload)) {
                return reject()
            }
            const info = payload
            const accessTokenHash = hmacSha256(accessToken, TOKEN_KEY)

            if (!info.accessToken || !safeEqual(info.accessToken, accessTokenHash)) {
                return reject()
            }

            checkToken(info.userId).then(tokenInfo => {
                if (
                    tokenInfo
                    && tokenInfo.status === 0
                    && tokenInfo.refreshToken
                    && safeEqual(encryptToken(refresh), tokenInfo.refreshToken)
                ) {
                    resolve({ ...info, userType: tokenInfo.userType, status: tokenInfo.status })
                } else {
                    reject()
                }
            }).catch(() => reject())
        } catch (e) {
            reject()
        }
    })
}

export { createToken,
    verifyToken,
    checkRefreshToken };
