/**
 * @description userModel
 */

import mysql from '../db/mysql';
import TableUser from '../db/dataBase/table_user';
import { LoginUserRow, UserInfoRow, UserPasswordRow, NewUserData, UpdateLoginTimeData } from '../types/db';
import { PasswordHash } from '../utils/encrypt';

import { queryFieldFormat, updateFieldFormat } from '../utils/stringFormat';
import { dateFormat } from '../utils/tool';

/**
 * 登录
 * @param username 用户名
 * @returns {Promise<LoginUserRow | undefined>}
 */
const login = async (username: string): Promise<LoginUserRow | undefined> => {
    let queryArr = [
        queryFieldFormat(TableUser.UserId()),
        queryFieldFormat(TableUser.UserName()),
        TableUser.Salt,
        TableUser.Password,
        queryFieldFormat(TableUser.LoginTime()),
        queryFieldFormat(TableUser.AllowLoginDate()),
        queryFieldFormat(TableUser.Status)
    ]

    let selectSql = `select ${queryArr.join(',')} from ${TableUser.TableName} where ${TableUser.UserName()} = ?`

    return await mysql.queryOne<LoginUserRow>(selectSql, [username])
}

/**
 * 修改登录次数
 * @param updateData
 * @returns {Promise<void>}
 */
const updateLoginTime = async (updateData: UpdateLoginTimeData): Promise<void> => {
    let {username, loginTime, allowLoginDate, lastLoginDate} = updateData
    let updateArr = [
        updateFieldFormat(TableUser.LoginTime())
    ]

    let updateDataArr: (string | number)[] = [
        loginTime
    ]

    if (allowLoginDate) {
        updateArr.push(updateFieldFormat(TableUser.AllowLoginDate()))

        updateDataArr.push(allowLoginDate)
    }

    if (lastLoginDate) {
        updateArr.push(updateFieldFormat(TableUser.LastLoginDate()))

        updateDataArr.push(lastLoginDate)
    }

    updateDataArr.push(username)

    let updateSql = `update ${TableUser.TableName} set ${updateArr.join(',')} where ${TableUser.UserName()} = ?`

    await mysql.queryOne(updateSql, updateDataArr)
}

/**
 * 修改token
 * @param userId
 * @param tokens
 * @returns {Promise<void>}
 */
const updateToken = async (userId: string, {accessToken = '', refreshToken = ''}: {accessToken?: string, refreshToken?: string}): Promise<void> => {
    let updateSql = `update ${TableUser.TableName} set ${updateFieldFormat(TableUser.AccessToken())}, ${updateFieldFormat(TableUser.RefreshToken())} where ${TableUser.UserId()} = ?`

    await mysql.queryOne(updateSql, [accessToken, refreshToken, userId])
}

/**
 * 获取用户信息
 * @param userId 用户id
 * @returns {Promise<UserInfoRow | undefined>}
 */
const getUserInfo = async (userId: string): Promise<UserInfoRow | undefined> => {
    let queryArr = [
        queryFieldFormat(TableUser.UserId()),
        queryFieldFormat(TableUser.UserName()),
        queryFieldFormat(TableUser.UserType()),
        TableUser.Avatar,
        TableUser.Signature,
        TableUser.Email,
        queryFieldFormat(TableUser.LastLoginDate())
    ]

    let selectSql = `select ${queryArr.join(',')} from ${TableUser.TableName} where ${TableUser.UserId()} = ?`

    return await mysql.queryOne<UserInfoRow>(selectSql, [userId])
}

/**
 * 退出登录
 * @param accessToken
 * @returns {Promise<void>}
 */
const loginOut = async (accessToken: string): Promise<void> => {
    let updateSql = `update ${TableUser.TableName} set ${updateFieldFormat(TableUser.AccessToken())}, ${updateFieldFormat(TableUser.RefreshToken())} where ${TableUser.AccessToken()} = ?`

    await mysql.queryOne(updateSql, ['', '', accessToken])
}

/**
 * 检查密码
 * @param userId
 * @returns {Promise<UserPasswordRow | undefined>}
 */
const checkPassword = async (userId: string): Promise<UserPasswordRow | undefined> => {
    let queryArr = [
        TableUser.Salt,
        TableUser.Password
    ]

    let selectSql = `select ${queryArr.join(',')} from ${TableUser.TableName} where ${TableUser.UserId()} = ?`

    let result = await mysql.queryOne<UserPasswordRow>(selectSql, [userId])

    return result
}

/**
 * 修改密码
 * @param userId 用户id
 * @param passwordHash 密码哈希与盐值
 * @returns {Promise<void>}
 */
const updatePassword = async (userId: string, {password, salt}: PasswordHash): Promise<void> => {
    let updateArr = [
        updateFieldFormat(TableUser.Password),
        updateFieldFormat(TableUser.Salt),
        updateFieldFormat(TableUser.AccessToken()),
        updateFieldFormat(TableUser.RefreshToken())
    ]

    let updateSql = `update ${TableUser.TableName} set ${updateArr.join(',')} where ${TableUser.UserId()} = ?`

    await mysql.query(updateSql, [password, salt, '', '', userId])
}

/**
 * 修改用户信息
 * @param avatar 头像
 * @param signature 个性签名
 * @param email 邮箱
 * @param userId 用户id
 * @returns {Promise<void>}
 */
const updateUserInfo = async (avatar: string, signature: string, email: string, userId: string): Promise<void> => {
    let updateArr = [
        updateFieldFormat(TableUser.Avatar),
        updateFieldFormat(TableUser.Signature),
        updateFieldFormat(TableUser.Email)
    ]

    let updateSql = `update ${TableUser.TableName} set ${updateArr.join(',')} where ${TableUser.UserId()} = ?`

    await mysql.query(updateSql, [avatar, signature, email, userId])
}

/**
 * 新增用户
 * @param userInfo
 * @returns {Promise<void>}
 */
const newUser = async (userInfo: NewUserData): Promise<void> => {
    const {userId, username, userType, password, salt, status, email = '', avatar = '', signature = ''} = userInfo

    let insertArr = [
        TableUser.UserId(),
        TableUser.UserName(),
        TableUser.UserType(),
        TableUser.Password,
        TableUser.Salt,
        TableUser.Status,
        TableUser.Email,
        TableUser.Avatar,
        TableUser.Signature,
        TableUser.CreateDate()
    ]

    let insertSql = `insert into ${TableUser.TableName} (${insertArr.join(',')}) values (?,?,?,?,?,?,?,?,?,?)`

    let insertData = [
        userId,
        username,
        userType,
        password,
        salt,
        status,
        email,
        avatar,
        signature,
        dateFormat('yyyy-MM-dd hh:mm:ss', new Date())
    ]

    await mysql.query(insertSql, insertData)
}

/**
 * 检查管理员
 * @returns {Promise<{userId: string} | undefined>}
 */
const checkAdmin = async (): Promise<{userId: string} | undefined> => {
    let selectSql = `select ${queryFieldFormat(TableUser.UserId())} from ${TableUser.TableName} where ${TableUser.UserName()} = 'admin'`

    return await mysql.queryOne<{ userId: string }>(selectSql)
}

export { login,
    updateLoginTime,
    getUserInfo,
    updateToken,
    loginOut,
    checkPassword,
    updatePassword,
    updateUserInfo,
    newUser,
    checkAdmin };
