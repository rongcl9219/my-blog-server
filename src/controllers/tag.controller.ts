/**
 * @description tagController
 */

import statusCode from '../utils/statusCode';
import { tagService } from '../services/index';
import { successResult, failResult, returnResult } from '../utils/resultHelper';
import asyncHandler from '../utils/asyncHandler';
import { isNonEmptyString } from '../utils/tool';

interface PaginationQuery {
    page?: string
    pageSize?: string
}

interface TagIdQuery {
    tagId?: string
}

interface NewTagBody {
    tagName?: string
    classType?: string
    tagDesc?: string
}

interface UpdateTagBody extends NewTagBody {
    tagId?: string
}

interface DeleteTagBody {
    tagId?: string
}

/**
 * 获取标签列表
 */
const getTagList = asyncHandler(async (req, res) => {
    let {page = '1', pageSize = '10'} = req.query as PaginationQuery

    let result = await tagService.getTagList(page, pageSize)

    return res.json(returnResult(result))
})

/**
 * 新建标签
 */
const newTag = asyncHandler(async (req, res) => {
    let {tagName = '', classType, tagDesc = ''} = req.body as NewTagBody

    if (
        !isNonEmptyString(tagName)
        || !isNonEmptyString(classType)
        || typeof tagDesc !== 'string'
    ) {
        return res.json(failResult('参数错误', statusCode.PARAMS_INVALID))
    }

    await tagService.newTag(tagName, classType, tagDesc)

    return res.json(successResult())
})

/**
 * 修改标签
 */
const updateTag = asyncHandler(async (req, res) => {
    let {tagId, tagName = '', classType = '', tagDesc = ''} = req.body as UpdateTagBody

    if (
        !isNonEmptyString(tagId)
        || !isNonEmptyString(tagName)
        || !isNonEmptyString(classType)
        || typeof tagDesc !== 'string'
    ) {
        return res.json(failResult('参数错误', statusCode.PARAMS_INVALID))
    }

    await tagService.updateTag(tagId, tagName, classType, tagDesc)

    return res.json(successResult())
})

/**
 * 删除标签
 */
const deleteTag = asyncHandler(async (req, res) => {
    let {tagId} = req.body as DeleteTagBody

    if (!isNonEmptyString(tagId)) {
        return res.json(failResult('参数错误', statusCode.PARAMS_INVALID))
    }

    await tagService.deleteTag(tagId)

    return res.json(successResult())
})

/**
 * 获取标签信息
 */
const getTagInfo = asyncHandler(async (req, res) => {
    let {tagId} = req.query as TagIdQuery

    if (!isNonEmptyString(tagId)) {
        return res.json(failResult('参数错误', statusCode.PARAMS_INVALID))
    }

    let result = await tagService.getTagInfo(tagId)

    return res.json(returnResult(result))
})

/**
 * 获取所有标签
 */
const getAllTag = asyncHandler(async (req, res) => {
    let result = await tagService.getAllTag()

    return res.json(returnResult(result))
})

export { getTagList,
    newTag,
    updateTag,
    deleteTag,
    getTagInfo,
    getAllTag };
