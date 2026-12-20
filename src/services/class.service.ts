/**
 * @description classService
 */

import { classModel } from '../models/index';
import { success, fail, ServiceResult } from '../utils/resultHelper';
import statusCode from '../utils/statusCode';
import { dateFormat, parsePagination } from '../utils/tool';
import { articleModel } from '../models/index';
import { ClassBriefRow } from '../types/db';

/**
 * 获取分类列表
 * @param page 当前页
 * @param pageSize 每页数量
 * @returns {Promise<ServiceResult>}
 */
const getClassList = async (page: unknown, pageSize: unknown): Promise<ServiceResult> => {
    const pagination = parsePagination(page, pageSize)
    if (!pagination) {
        return fail('参数错误', statusCode.PARAMS_INVALID)
    }
    const pageIndex = pagination.page
    const pageSizeNum = pagination.pageSize

    let pageNum = (pageIndex - 1) * pageSizeNum

    const {classList, total} = await classModel.getClassList(pageNum, pageSizeNum)

    let data = {
        classList: classList.map((item, i) => ({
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
 * 新增分类
 * @param classCode
 * @param className
 * @param classType
 * @param classDesc
 * @returns {Promise<ServiceResult>}
 */
const newClass = async (classCode: string, className: string, classType: string | number, classDesc: string): Promise<ServiceResult> => {
    await classModel.newClass(classCode, className, classType, classDesc)

    return success()
}

/**
 * 修改分类
 * @param classId
 * @param classCode
 * @param className
 * @param classType
 * @param classDesc
 * @returns {Promise<ServiceResult>}
 */
const updateClass = async (classId: string, classCode: string, className: string, classType: string | number, classDesc: string): Promise<ServiceResult> => {
    await classModel.updateClass(classId, classCode, className, classType, classDesc)

    return success()
}

/**
 * 删除分类
 * @param classId
 * @returns {Promise<ServiceResult>}
 */
const deleteClass = async (classId: string): Promise<ServiceResult> => {
    await classModel.deleteClass(classId)

    return success()
}

/**
 * 获取分类信息
 * @param classId
 * @returns {Promise<ServiceResult>}
 */
const getClassInfo = async (classId: string): Promise<ServiceResult> => {
    let result = await classModel.getClassInfo(classId)

    if (!result) {
        return fail('分类不存在', statusCode.NOT_FOUND)
    }

    return success(result)
}

/**
 * 获取所有分类
 * @param classIds 分类id数组
 * @returns {Promise<ServiceResult>}
 */
const getAllClass = async (classIds?: string[]): Promise<ServiceResult> => {
    let result = await classModel.getAllClass(classIds)

    return success(result)
}

/**
 * 获取分类及其文章数
 * @returns {Promise<(ClassBriefRow & {count: number})[]>}
 */
const getClass = async (): Promise<(ClassBriefRow & {count: number})[]> => {
    let classData = await classModel.getClass()

    let articleData = await articleModel.getArticles()

    return classData.map(c => {
        let count = 0
        articleData.forEach(a => {
            let classType = ',' + a.classType + ','
            if (classType.indexOf(`,${c.classId},`) > -1) {
                count++
            }
        })
        return {...c, count}
    })
}

export { getClassList,
    newClass,
    updateClass,
    deleteClass,
    getClassInfo,
    getAllClass,
    getClass };
