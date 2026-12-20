export interface SuccessResponse<T = unknown> {
    status: true
    code: number
    msg: string
    data: T
}

export interface FailResponse {
    status: false
    code: number
    msg: string
    data: unknown
}

/**
 * 成功返回 (Controller层使用)
 * @param {String} msg 提示
 * @param data 数据
 */
const successResult = (data: unknown = null, msg: string = 'success'): SuccessResponse => {
    return {
        status: true,
        code: 200,
        msg: msg,
        data: data
    }
}

/**
 * 失败返回 (Controller层使用)
 * @param {String} msg 错误提示信息
 * @param {Number} code 错误编号
 * @param data 错误返回数据
 * @returns {FailResponse}
 */
const failResult = (msg: string = 'error', code: number = -200, data: unknown = {}): FailResponse => {
    return {
        status: false,
        code: code,
        msg: msg,
        data: data
    }
}

/**
 * 返回调用
 * @param result
 * @returns {SuccessResponse | FailResponse}
 */
const returnResult = (result: ServiceResult): SuccessResponse | FailResponse => {
    if (result.flag === true) {
        return successResult(result.data)
    } else {
        return failResult(result.msg, result.code, result.data)
    }
}

export interface SuccessResult<T = unknown> {
    flag: true
    data: T
}

export interface FailResult {
    flag: false
    msg: string
    code: number
    data: unknown
}

export type ServiceResult<T = unknown> = SuccessResult<T> | FailResult

/**
 * 成功返回 (Model层使用)
 * @param data
 * @returns {{data: string, flag: boolean}}
 */
function success(): SuccessResult<string>
function success<T>(data: T): SuccessResult<T>
function success(data: unknown = 'success'): SuccessResult<unknown> {
    return {
        flag: true,
        data: data
    }
}

/**
 * 失败返回 (Model层使用)
 * @param msg
 * @param code
 * @param data
 * @returns {{msg: string, code: number, flag: boolean}}
 */
const fail = (msg: string = 'fail', code: number = -200, data: unknown = {}): FailResult => {
    return {
        flag: false,
        msg: msg,
        code: code,
        data: data
    }
}

export { returnResult,
    successResult,
    failResult,
    success,
    fail };
