/**
 * @description webInfoController
 */

import statusCode from '../utils/statusCode';
import { webInfoService } from '../services/index';
import { successResult, failResult, returnResult } from '../utils/resultHelper';
import asyncHandler from '../utils/asyncHandler';

interface SaveWebInfoBody {
    paramObj?: unknown
}

/**
 * 获取网站信息
 */
const getWebInfo = asyncHandler(async (req, res) => {
    let result = await webInfoService.getWebInfo()

    return res.json(successResult(result))
})

/**
 * 保存网站信息
 */
const saveWebInfo = asyncHandler(async (req, res) => {
    let {paramObj} = req.body as SaveWebInfoBody

    if (!paramObj || typeof paramObj !== 'object' || Array.isArray(paramObj)) {
        return res.json(failResult('参数错误', statusCode.PARAMS_INVALID))
    }

    const result = await webInfoService.saveWebInfo(paramObj as Record<string, string>)
    if (!result.flag) {
        return res.json(returnResult(result))
    }

    return res.json(successResult())
})

export { getWebInfo,
    saveWebInfo };
