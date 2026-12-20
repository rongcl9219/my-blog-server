/**
 * @description userService
 */
import { userModel } from '../models/index';
import { passwordEqual, isLegacyHash, encryptToken, encrypt, uuid } from '../utils/encrypt';
import { fail, success, ServiceResult } from '../utils/resultHelper';
import statusCode from '../utils/statusCode';
import { createToken, TokenInfo } from '../utils/token';
import { dateFormat } from '../utils/tool';
import { getFileUrl } from '../utils/qiniu';
import { DEFAULT_PASSWORD } from '../config';

/**
 * 登录
 * @param {String} username 用户名
 * @param {String} password 密码
 * @returns {Promise<ServiceResult<TokenInfo>>}
 */
const login = async (username: string, password: string): Promise<ServiceResult<TokenInfo>> => {

    let userInfo = await userModel.login(username)

    // 统一账号不存在与密码错误的提示，避免账号枚举
    if (!userInfo) {
        return fail('用户名或密码错误', statusCode.PARAMS_INVALID)
    }

    if (userInfo.status !== 0) {
        return fail('账号已被禁用', statusCode.FAIL)
    }

    let loginTime = userInfo.loginTime ?? 0

    if (loginTime >= 10) {
        let allowLoginDate = userInfo.allowLoginDate ? new Date(userInfo.allowLoginDate).getTime() : 0
        let dateNow = new Date().getTime()

        if (dateNow < allowLoginDate) {
            return fail('登录错误次数超过10次，请10分钟后再试!', statusCode.PARAMS_INVALID, {allowLoginDate: userInfo.allowLoginDate})
        }
        // 重新计算登录次数
        loginTime = 0
    }

    // 判断密码是否正确
    if (!await passwordEqual(password, userInfo.salt, userInfo.password)) {
        loginTime += 1
        let allowLoginDate = ''
        let allowLoginTime = 10 - loginTime

        if (loginTime >= 10) {
            allowLoginTime = 0
            let date = new Date()
            allowLoginDate = dateFormat('yyyy-MM-dd hh:mm:ss', new Date(date.setMinutes(date.getMinutes() + 10)))
        }

        await userModel.updateLoginTime({allowLoginDate, loginTime, username})

        return fail('用户名或密码错误', statusCode.PARAMS_INVALID, {loginTime: allowLoginTime})
    }

    // 登录成功后将旧版 MD5 哈希升级为 scrypt
    if (isLegacyHash(userInfo.password)) {
        const encryptData = await encrypt(password)

        await userModel.updatePassword(userInfo.userId, encryptData)
    }

    loginTime = 0
    let lastLoginDate = dateFormat('yyyy-MM-dd hh:mm:ss', new Date())
    await userModel.updateLoginTime({loginTime, username, lastLoginDate})

    const token = await createToken(userInfo.userId)

    await userModel.updateToken(userInfo.userId, {
        accessToken: encryptToken(token.accessToken),
        refreshToken: encryptToken(token.refreshToken)
    })

    return success(token)
}

/**
 * 获取用户信息
 * @param userId 用户id
 * @returns {Promise<ServiceResult>}
 */
const getUserInfo = async (userId: string): Promise<ServiceResult> => {
    const userInfo = await userModel.getUserInfo(userId)

    if (!userInfo) {
        return fail('用户不存在', statusCode.NOT_FOUND)
    }

    return success({
        userInfo: {
            ...userInfo,
            avatarUrl: getFileUrl(userInfo.avatar, true, '', 'avatar')
        }
    })
}

/**
 * 退出登录
 * @param accessToken
 * @returns {Promise<ServiceResult>}
 */
const loginOut = async (accessToken: string): Promise<ServiceResult> => {
    await userModel.loginOut(encryptToken(accessToken))
    return success()
}

/**
 * 修改密码
 * @param userId 用户id
 * @param newPass 用户新密码
 * @param oldPass 用户旧密码
 * @returns {Promise<ServiceResult>}
 */
const updatePassword = async (userId: string, newPass: string, oldPass: string): Promise<ServiceResult> => {
    const userInfo = await userModel.checkPassword(userId)

    if (!userInfo) {
        return fail('用户不存在', statusCode.NOT_FOUND)
    }

    // 判断旧密码是否正确
    if (!await passwordEqual(oldPass, userInfo.salt, userInfo.password)) {
        return fail('旧密码错误')
    }

    let encryptData = await encrypt(newPass)

    await userModel.updatePassword(userId, encryptData)

    return success()
}

/**
 * 修改用户信息
 * @param avatar 头像
 * @param signature 个性签名
 * @param email 邮箱
 * @param userId 用户id
 * @returns {Promise<ServiceResult>}
 */
const updateUserInfo = async (avatar: string, signature: string, email: string, userId: string): Promise<ServiceResult> => {
    await userModel.updateUserInfo(avatar, signature, email, userId)

    return success()
}

/**
 * 初始化管理员
 * @returns {Promise<ServiceResult>}
 */
const initAdmin = async (): Promise<ServiceResult> => {
    let checkInfo = await userModel.checkAdmin()

    if (checkInfo) {
        return fail('管理员已初始化')
    }

    let encryptData = await encrypt(DEFAULT_PASSWORD)

    let userInfo = {
        userId: uuid(),
        username: 'admin',
        userType: 2,
        password: encryptData.password,
        salt: encryptData.salt,
        status: 0
    }

    await userModel.newUser(userInfo)

    return success({
        username: 'admin'
    })
}

export { login,
    getUserInfo,
    loginOut,
    updatePassword,
    updateUserInfo,
    initAdmin };
