/**
 * @description userController
 */

import statusCode from '../utils/statusCode';
import { userService } from '../services/index';
import { successResult, failResult, returnResult } from '../utils/resultHelper';
import asyncHandler from '../utils/asyncHandler';
import { TIME } from '../config';
import { safeEqual } from '../utils/encrypt';
import { Response } from 'express';
import { isNonEmptyString } from '../utils/tool';

const ACCESS_TOKEN_COOKIE = 'ak';

interface LoginBody {
    username?: string
    password?: string
}

interface UserInfoQuery {
    userId?: string
}

interface UpdatePasswordBody {
    oldPass?: string
    newPass?: string
    checkPass?: string
}

interface UpdateUserInfoBody {
    avatar?: string
    signature?: string
    email?: string
    userId?: string
}

const setAccessTokenCookie = (res: Response, accessToken: string) => {
    res.cookie(ACCESS_TOKEN_COOKIE, accessToken, {
        httpOnly: true,
        sameSite: 'lax',
        secure: process.env.NODE_ENV === 'production',
        maxAge: TIME.DAY * 1000
    })
};

/**
 * 登录
 */
const login = asyncHandler(async (req, res) => {
    let {username = '', password = ''} = req.body as LoginBody

    if (!isNonEmptyString(username) || !isNonEmptyString(password)) {
        return res.json(failResult('用户名或密码不能为空', statusCode.PARAMS_INVALID))
    }

    const result = await userService.login(username, password)

    if (result.flag && result.data && result.data.accessToken) {
        setAccessTokenCookie(res, result.data.accessToken)
    }

    return res.json(returnResult(result))
})

/**
 * 获取用户信息
 */
const getUserInfo = asyncHandler(async (req, res) => {
    let {userId} = req.data || (req.query as UserInfoQuery)

    if (!isNonEmptyString(userId)) {
        return res.json(failResult('参数错误', statusCode.PARAMS_INVALID))
    }

    let result = await userService.getUserInfo(userId)

    return res.json(returnResult(result))
})

/**
 * 退出登录
 */
const loginOut = asyncHandler(async (req, res) => {
    const authorization = req.headers['authorization']
    const parts = typeof authorization === 'string' ? authorization.trim().split(/\s+/) : []
    const headerToken = parts.length === 2 && parts[0] === 'Bearer' && parts[1] ? parts[1] : ''
    const cookieToken = req.cookies?.ak
    const accessToken = headerToken || (isNonEmptyString(cookieToken) ? cookieToken.trim() : '')

    if (accessToken) {
        await userService.loginOut(accessToken)
    }

    res.clearCookie(ACCESS_TOKEN_COOKIE, {
        httpOnly: true,
        sameSite: 'lax',
        secure: process.env.NODE_ENV === 'production'
    })

    return res.json(successResult())
})

/**
 * 修改密码
 */
const updatePassword = asyncHandler(async (req, res) => {
    let {oldPass = '', newPass = '', checkPass = ''} = req.body as UpdatePasswordBody

    let {userId} = req.data!

    if (!isNonEmptyString(newPass) || newPass !== checkPass || typeof oldPass !== 'string') {
        return res.json(failResult('两次密码输入不一致', statusCode.FAIL))
    }

    const result = await userService.updatePassword(userId, newPass, oldPass)

    if (!result.flag) {
        return res.json(returnResult(result))
    }

    return res.json(successResult())
})

/**
 * 修改用户信息
 */
const updateUserInfo = asyncHandler(async (req, res) => {
    let {avatar = '', signature = '', email = ''} = req.body as UpdateUserInfoBody
    const userId = req.data?.userId

    if (
        !userId
        || !isNonEmptyString(userId)
        || typeof avatar !== 'string'
        || typeof signature !== 'string'
        || typeof email !== 'string'
    ) {
        return res.json(failResult('参数错误', statusCode.PARAMS_INVALID))
    }

    await userService.updateUserInfo(avatar, signature, email, userId)

    return res.json(successResult())
})

const isLoopbackIp = (ip: string | undefined): boolean => {
    if (!ip) {
        return false
    }
    const normalized = ip.startsWith('::ffff:') ? ip.slice(7) : ip
    return normalized === '127.0.0.1' || normalized === '::1'
}

/**
 * 初始化管理员
 */
const initAdmin = asyncHandler(async (req, res) => {
    const configuredToken = (process.env.INIT_ADMIN_TOKEN || '').trim()
    if (configuredToken) {
        const providedToken = req.get('x-init-token') || ''
        if (!providedToken || !safeEqual(providedToken, configuredToken)) {
            return res.json(failResult('禁止初始化管理员', statusCode.PARAMS_INVALID))
        }
    } else if (
        !isLoopbackIp(req.ip)
        || !!req.headers['x-forwarded-for']
        || !!req.headers['forwarded']
    ) {
        return res.json(failResult('禁止初始化管理员', statusCode.PARAMS_INVALID))
    }

    let result = await userService.initAdmin()
    return res.json(returnResult(result))
})

export { login,
    getUserInfo,
    loginOut,
    updatePassword,
    updateUserInfo,
    initAdmin };
