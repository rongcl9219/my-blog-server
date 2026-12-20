/**
 * @description classController
 */

import statusCode from '../utils/statusCode';
import { classService } from '../services/index';
import { successResult, failResult, returnResult } from '../utils/resultHelper';
import asyncHandler from '../utils/asyncHandler';
import { isNonEmptyString } from '../utils/tool';

interface PaginationQuery {
    page?: string
    pageSize?: string
}

interface ClassIdQuery {
    classId?: string
}

interface NewClassBody {
    classCode?: string
    className?: string
    classType?: string | number
    classDesc?: string
}

interface UpdateClassBody extends NewClassBody {
    classId?: string
}

interface DeleteClassBody {
    classId?: string
}

/**
 * 获取分类列表
 */
const getClassList = asyncHandler(async (req, res) => {
    let {page = '1', pageSize = '10'} = req.query as PaginationQuery

    let result = await classService.getClassList(page, pageSize)

    return res.json(returnResult(result))
})

/**
 * 新增分类
 */
const newClass = asyncHandler(async (req, res) => {
    let {classCode = '', className = '', classType = 0, classDesc = ''} = req.body as NewClassBody

    if (
        !isNonEmptyString(classCode)
        || !isNonEmptyString(className)
        || (typeof classType !== 'string' && typeof classType !== 'number')
        || typeof classDesc !== 'string'
    ) {
        return res.json(failResult('参数错误', statusCode.PARAMS_INVALID))
    }

    await classService.newClass(classCode, className, classType, classDesc)

    return res.json(successResult())
})

/**
 * 修改分类
 */
const updateClass = asyncHandler(async (req, res) => {
    let {classId, classCode = '', className = '', classType = 0, classDesc = ''} = req.body as UpdateClassBody

    if (
        !isNonEmptyString(classId)
        || !isNonEmptyString(classCode)
        || !isNonEmptyString(className)
        || (typeof classType !== 'string' && typeof classType !== 'number')
        || typeof classDesc !== 'string'
    ) {
        return res.json(failResult('参数错误', statusCode.PARAMS_INVALID))
    }

    await classService.updateClass(classId, classCode, className, classType, classDesc)

    return res.json(successResult())
})

/**
 * 删除分类
 */
const deleteClass = asyncHandler(async (req, res) => {
    let {classId} = req.body as DeleteClassBody

    if (!isNonEmptyString(classId)) {
        return res.json(failResult('参数错误', statusCode.PARAMS_INVALID))
    }

    await classService.deleteClass(classId)

    return res.json(successResult())
})

/**
 * 获取分类信息
 */
const getClassInfo = asyncHandler(async (req, res) => {
    let {classId} = req.query as ClassIdQuery

    if (!isNonEmptyString(classId)) {
        return res.json(failResult('参数错误', statusCode.PARAMS_INVALID))
    }

    let result = await classService.getClassInfo(classId)

    return res.json(returnResult(result))
})

/**
 * 获取所有分类
 */
const getAllClass = asyncHandler(async (req, res) => {
    let result = await classService.getAllClass()

    return res.json(returnResult(result))
})

/**
 * 获取分类
 */
const getClass = asyncHandler(async (req, res) => {
    const result = await classService.getClass()

    return res.json(successResult(result))
})

export { getClassList,
    newClass,
    updateClass,
    deleteClass,
    getClassInfo,
    getAllClass,
    getClass };
