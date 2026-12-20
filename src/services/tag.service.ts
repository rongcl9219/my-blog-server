/**
 * @description tagService
 */

import { tagModel } from '../models/index';
import { success, fail, ServiceResult } from '../utils/resultHelper';
import statusCode from '../utils/statusCode';
import { dateFormat, parsePagination } from '../utils/tool';

/**
 * 获取标签列表
 * @param page 当前页
 * @param pageSize 每页数量
 * @returns {Promise<ServiceResult>}
 */
const getTagList = async (page: unknown, pageSize: unknown): Promise<ServiceResult> => {
    const pagination = parsePagination(page, pageSize)
    if (!pagination) {
        return fail('参数错误', statusCode.PARAMS_INVALID)
    }
    const pageIndex = pagination.page
    const pageSizeNum = pagination.pageSize

    let pageNum = (pageIndex - 1) * pageSizeNum

    const {tagList, total} = await tagModel.getTagList(pageNum, pageSizeNum)

    let data = {
        tagList: tagList.map((item, i) => ({
            ...item,
            index: pageNum + i + 1,
            createDate: dateFormat('yyyy-MM-dd hh:mm:ss', item.createDate)
        })),
        pagination: {
            total,
            page: pageIndex,
            pageSize: pageSizeNum
        }
    }

    return success(data)
}

/**
 * 新建标签
 * @param tagName
 * @param classType
 * @param tagDesc
 * @returns {Promise<ServiceResult>}
 */
const newTag = async (tagName: string, classType: string, tagDesc: string): Promise<ServiceResult> => {
    await tagModel.newTag(tagName, classType, tagDesc)

    return success()
}

/**
 * 修改标签
 * @param tagId
 * @param tagName
 * @param classType
 * @param tagDesc
 * @returns {Promise<ServiceResult>}
 */
const updateTag = async (tagId: string, tagName: string, classType: string, tagDesc: string): Promise<ServiceResult> => {
    await tagModel.updateTag(tagId, tagName, classType, tagDesc)

    return success()
}

/**
 * 删除标签
 * @param tagId
 * @returns {Promise<ServiceResult>}
 */
const deleteTag = async (tagId: string): Promise<ServiceResult> => {
    await tagModel.deleteTag(tagId)

    return success()
}

/**
 * 获取标签信息
 * @param tagId
 * @returns {Promise<ServiceResult>}
 */
const getTagInfo = async (tagId: string): Promise<ServiceResult> => {
    let result = await tagModel.getTagInfo(tagId)

    if (!result) {
        return fail('标签不存在', statusCode.NOT_FOUND)
    }

    return success(result)
}

/**
 * 获取所有标签
 * @param tagIds 标签id数组
 * @returns {Promise<ServiceResult>}
 */
const getAllTag = async (tagIds?: string[]): Promise<ServiceResult> => {
    let result = await tagModel.getAllTag(tagIds)

    return success(result)
}

export { getTagList,
    newTag,
    updateTag,
    deleteTag,
    getTagInfo,
    getAllTag };
