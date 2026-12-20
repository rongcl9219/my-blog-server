/**
 * @description articleService
 */
import { articleModel, classModel, tagModel, userModel } from '../models/index';
import { success, fail, ServiceResult } from '../utils/resultHelper';
import statusCode from '../utils/statusCode';
import { dateFormat, parsePagination } from '../utils/tool';
import { getFileUrl } from '../utils/qiniu';
import { ArticleListItem, NewArticleData, EditArticleData } from '../types/db';

/**
 * 获取文章列表
 * @param page 当前页
 * @param pageSize 每页数量
 * @param query 查询
 * @param classType 分类id
 * @param tagType 标签id
 * @param articleStatus 文章状态
 * @returns {Promise<ServiceResult>}
 */
const getArticleList = async (
    page: unknown,
    pageSize: unknown,
    query: unknown,
    classType: unknown,
    tagType: unknown,
    articleStatus: unknown,
    isAdmin: boolean = false
): Promise<ServiceResult> => {
    const pagination = parsePagination(page, pageSize)
    if (!pagination) {
        return fail('参数错误', statusCode.PARAMS_INVALID)
    }
    if (
        (query !== undefined && typeof query !== 'string')
        || (classType !== undefined && typeof classType !== 'string')
        || (tagType !== undefined && typeof tagType !== 'string')
    ) {
        return fail('参数错误', statusCode.PARAMS_INVALID)
    }

    let statusNum = 1
    if (isAdmin) {
        const statusStr = typeof articleStatus === 'string'
            ? articleStatus.trim()
            : typeof articleStatus === 'number' ? String(articleStatus) : ''
        if (!['0', '1', '2', '3'].includes(statusStr)) {
            return fail('参数错误', statusCode.PARAMS_INVALID)
        }
        statusNum = Number(statusStr)
    }

    const pageIndex = pagination.page
    const pageSizeNum = pagination.pageSize
    const pageNum = (pageIndex - 1) * pageSizeNum

    const {articleData, total} = await articleModel.getArticleList(
        pageNum,
        pageSizeNum,
        typeof query === 'string' ? query : '',
        typeof classType === 'string' ? classType : '',
        typeof tagType === 'string' ? tagType : '',
        statusNum
    )

    let articleList: ArticleListItem[] = []

    if (articleData.length > 0) {
        const classList = await classModel.getAllClass()

        const tagList = await tagModel.getAllTag()

        articleList = articleData.map(article => {
            const classTypeIds = article.classType ? article.classType.split(',') : []
            const tagTypeIds = article.tagType ? article.tagType.split(',') : []

            return {
                ...article,
                isDelete: article.isDelete,
                createDate: dateFormat('yyyy-MM-dd hh:mm:ss', article.createDate),
                articleCover: getFileUrl(article.articleCover, true, '', 'articleCover'),
                classTypeList: classList.filter(classType => {
                    return classTypeIds.indexOf(classType.classId.toString()) > -1
                }),
                tagTypeList: tagList.filter(tagType => {
                    return tagTypeIds.indexOf(tagType.tagId.toString()) > -1
                })
            }
        })
    }

    let data = {
        articleList,
        pagination: {
            total,
            page: pageIndex,
            pageSize: pageSizeNum
        }
    }

    return success(data)
}

/**
 * 新增文章
 * @param newInfo
 * @returns {Promise<ServiceResult>}
 */
const newArticle = async (newInfo: Omit<NewArticleData, 'username'>): Promise<ServiceResult> => {
    let userInfo = await userModel.getUserInfo(newInfo.userId)

    if (!userInfo) {
        return fail('用户不存在', statusCode.NOT_FOUND)
    }

    await articleModel.newArticle({
        ...newInfo,
        username: userInfo.userName
    })

    return success()
}

/**
 * 编辑文章基础信息
 * @param editInfo
 * @returns {Promise<ServiceResult>}
 */
const editArticle = async (editInfo: EditArticleData): Promise<ServiceResult> => {
    await articleModel.editArticle(editInfo)

    return success()
}

/**
 * 保存文章内容
 * @param articleId
 * @param articledContent
 * @returns {Promise<ServiceResult>}
 */
const saveContent = async (articleId: string, articledContent: string): Promise<ServiceResult> => {
    await articleModel.saveContent(articleId, articledContent)

    return success()
}

/**
 * 删除文章(假删)
 * @param articleId
 * @returns {Promise<ServiceResult>}
 */
const deleteArticle = async (articleId: string): Promise<ServiceResult> => {
    await articleModel.deleteArticle(articleId)

    return success()
}

/**
 * 恢复文章
 * @param articleId
 * @returns {Promise<ServiceResult>}
 */
const recoverArticle = async (articleId: string): Promise<ServiceResult> => {
    await articleModel.recoverArticle(articleId)

    return success()
}

/**
 * 切换文章发布状态
 * @param articleId
 * @param currentPublish 当前发布状态(0-未发布,1-已发布)
 * @returns {Promise<ServiceResult>}
 */
const updatePublish = async (articleId: string, currentPublish: string): Promise<ServiceResult> => {
    const isPublish = currentPublish === '0' ? 1 : 0

    if (isPublish === 1) {
        await articleModel.recoverArticle(articleId)
    }

    await articleModel.updatePublish(articleId, isPublish)

    return success()
}

/**
 * 获取文章信息
 * @param articleId
 * @returns {Promise<ServiceResult>}
 */
const getArticleInfo = async (articleId: string, isAdmin: boolean = false): Promise<ServiceResult> => {
    let result = await articleModel.getArticleInfo(articleId, isAdmin)

    if (!result) {
        return fail('文章不存在', statusCode.NOT_FOUND)
    }

    return success({
        ...result,
        createDate: dateFormat('yyyy-MM-dd hh:mm:ss', result.createDate),
        articleCoverInfo: {
            key: result.articleCover,
            url: getFileUrl(result.articleCover, true, '', 'articleCover')
        },
        classTypeList: await classModel.getAllClass(result.classType ? result.classType.split(',') : []),
        tagTypeList: await tagModel.getAllTag(result.tagType ? result.tagType.split(',') : [])
    })
}

/**
 * 获取文章内容
 * @param articleId
 * @returns {Promise<ServiceResult>}
 */
const getContent = async (articleId: string, isAdmin: boolean = false): Promise<ServiceResult> => {
    let result = await articleModel.getContent(articleId, isAdmin)

    if (!result) {
        return fail('文章不存在', statusCode.NOT_FOUND)
    }

    return success(result)
}

/**
 * 获取最近发布的文章
 * @returns {Promise<ServiceResult>}
 */
const getCurrentArticles = async (): Promise<ServiceResult> => {
    let result = await articleModel.getCurrentArticles()

    return success(result)
}

export { getArticleList,
    newArticle,
    editArticle,
    saveContent,
    deleteArticle,
    recoverArticle,
    updatePublish,
    getArticleInfo,
    getContent,
    getCurrentArticles };
