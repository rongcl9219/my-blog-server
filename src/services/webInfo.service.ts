/**
 * @description webInfoService
 */

import { webInfoModel } from '../models/index';
import { getFileUrl } from '../utils/qiniu';
import { success, fail, ServiceResult } from '../utils/resultHelper';
import type { SqlTask } from '../db/mysql';
import statusCode from '../utils/statusCode';

export interface WebParamData {
    [key: string]: string | { url: string, key: string }
}

const ALLOWED_WEB_INFO_KEYS = new Set([
    'WEB_TITLE',
    'WEB_USER',
    'WEB_DESC',
    'WEB_AVATAR',
    'WEB_BANNER',
    'GITHUB_LINK',
    'PERSONAL_DESC',
    'MOTTO'
])

/**
 * 获取网站信息
 * @returns {Promise<{paramData: WebParamData}>}
 */
const getWebInfo = async (): Promise<{paramData: WebParamData}> => {
    let webParams = await webInfoModel.getWebInfo()

    let paramData: WebParamData = {}
    webParams.forEach((param) => {
        paramData[param.param_key] = param.param_value
        if (param.param_key === 'WEB_AVATAR') {
            paramData[param.param_key] = {
                url: getFileUrl(param.param_value, true, '', 'avatar'),
                key: param.param_value
            }
        }

        if (param.param_key === 'WEB_BANNER') {
            paramData[param.param_key] = {
                url: getFileUrl(param.param_value, true, '', 'zipImage'),
                key: param.param_value
            }
        }
    })

    return {paramData}
}

/**
 * 保存网站信息
 * @param paramObj
 * @returns {Promise<ServiceResult>}
 */
const saveWebInfo = async (paramObj: Record<string, string>): Promise<ServiceResult> => {
    if (paramObj === null || typeof paramObj !== 'object' || Array.isArray(paramObj)) {
        return fail('参数错误', statusCode.PARAMS_INVALID)
    }

    const entries = Object.entries(paramObj)
    for (const [key, value] of entries) {
        if (!ALLOWED_WEB_INFO_KEYS.has(key) || typeof value !== 'string' || value.length > 5000) {
            return fail('参数错误', statusCode.PARAMS_INVALID)
        }
    }

    const upsertSql = 'insert into web_info (param_key, param_value) values (?,?) on duplicate key update param_value = values(param_value)'
    const insertSqlArr: SqlTask[] = entries.map(([key, value]) => ({
        sql: upsertSql,
        values: [key, value]
    }))

    await webInfoModel.saveWebInfo(insertSqlArr)

    return success()
}

export { getWebInfo,
    saveWebInfo };
