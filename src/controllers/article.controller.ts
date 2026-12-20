/**
 * @description articleController
 */
import statusCode from '../utils/statusCode';
import { articleService } from '../services/index';
import { successResult, failResult, returnResult } from '../utils/resultHelper';
import asyncHandler from '../utils/asyncHandler';
import { isNonEmptyString } from '../utils/tool';

interface ArticleListQuery {
    page?: string
    pageSize?: string
    query?: string
    classType?: string
    tagType?: string
    articleStatus?: string
}

interface ArticleIdQuery {
    articleId?: string
}

interface UpdatePublishQuery {
    articleId?: string
    isPublish?: string
}

interface NewArticleBody {
    articleTitle?: string
    articleSubtitle?: string
    articleKeyword?: string
    articleInfo?: string
    articleCover?: string
    classType?: string
    tagType?: string
}

interface EditArticleBody extends NewArticleBody {
    articleId?: string
}

interface SaveContentBody {
    articleId?: string
    articledContent?: string
}

/**
 * 获取文章列表
 */
const getArticleList = asyncHandler(async (req, res) => {
    let {page = '1', pageSize = '10', query = '', classType = '', tagType = '', articleStatus = '0'} = req.query as ArticleListQuery

    let result = await articleService.getArticleList(page, pageSize, query, classType, tagType, articleStatus, Boolean(req.data))

    return res.json(returnResult(result))
})

/**
 * 新增文章
 */
const newArticle = asyncHandler(async (req, res) => {
    let {
        articleTitle = '',
        articleSubtitle = '',
        articleKeyword = '',
        articleInfo = '',
        articleCover = '',
        classType = '',
        tagType = ''
    } = req.body as NewArticleBody

    let {userId} = req.data!

    if (
        !isNonEmptyString(articleTitle)
        || !isNonEmptyString(articleInfo)
        || !isNonEmptyString(articleCover)
        || !isNonEmptyString(classType)
        || !isNonEmptyString(tagType)
        || typeof articleSubtitle !== 'string'
        || typeof articleKeyword !== 'string'
    ) {
        return res.json(failResult('参数错误', statusCode.PARAMS_INVALID))
    }

    await articleService.newArticle({articleTitle, articleSubtitle, articleKeyword, articleInfo, articleCover, classType, tagType, userId})

    return res.json(successResult())
})

/**
 * 编辑文章基础信息
 */
const editArticle = asyncHandler(async (req, res) => {
    let {
        articleId = '',
        articleTitle = '',
        articleSubtitle = '',
        articleKeyword = '',
        articleInfo = '',
        articleCover = '',
        classType = '',
        tagType = ''
    } = req.body as EditArticleBody

    if (
        !isNonEmptyString(articleId)
        || !isNonEmptyString(articleTitle)
        || !isNonEmptyString(articleInfo)
        || !isNonEmptyString(articleCover)
        || !isNonEmptyString(classType)
        || !isNonEmptyString(tagType)
        || typeof articleSubtitle !== 'string'
        || typeof articleKeyword !== 'string'
    ) {
        return res.json(failResult('参数错误', statusCode.PARAMS_INVALID))
    }

    await articleService.editArticle({articleId, articleTitle, articleSubtitle, articleKeyword, articleInfo, articleCover, classType, tagType})

    return res.json(successResult())
})

/**
 * 保存文章内容
 */
const saveContent = asyncHandler(async (req, res) => {
    let {articleId, articledContent = ''} = req.body as SaveContentBody

    if (!isNonEmptyString(articleId) || typeof articledContent !== 'string') {
        return res.json(failResult('参数错误', statusCode.PARAMS_INVALID))
    }

    await articleService.saveContent(articleId, articledContent)

    return res.json(successResult())
})

/**
 * 删除文章(假删)
 */
const deleteArticle = asyncHandler(async (req, res) => {
    let {articleId = ''} = req.query as ArticleIdQuery

    if (!isNonEmptyString(articleId)) {
        return res.json(failResult('参数错误', statusCode.PARAMS_INVALID))
    }

    await articleService.deleteArticle(articleId)

    return res.json(successResult())
})

/**
 * 恢复文章
 */
const recoverArticle = asyncHandler(async (req, res) => {
    let {articleId = ''} = req.query as ArticleIdQuery

    if (!isNonEmptyString(articleId)) {
        return res.json(failResult('参数错误', statusCode.PARAMS_INVALID))
    }

    await articleService.recoverArticle(articleId)

    return res.json(successResult())
})

/**
 * 切换文章发布状态
 */
const updatePublish = asyncHandler(async (req, res) => {
    let {articleId = '', isPublish} = req.query as UpdatePublishQuery
    isPublish = String(isPublish)
    if (!isNonEmptyString(articleId) || (isPublish !== '0' && isPublish !== '1')) {
        return res.json(failResult('参数错误', statusCode.PARAMS_INVALID))
    }

    await articleService.updatePublish(articleId, isPublish)

    return res.json(successResult())
})

/**
 * 获取文章信息
 */
const getArticleInfo = asyncHandler(async (req, res) => {
    let {articleId = ''} = req.query as ArticleIdQuery

    if (!isNonEmptyString(articleId)) {
        return res.json(failResult('参数错误', statusCode.PARAMS_INVALID))
    }

    let result = await articleService.getArticleInfo(articleId, Boolean(req.data))

    return res.json(returnResult(result))
})

/**
 * 获取文章内容
 */
const getContent = asyncHandler(async (req, res) => {
    let {articleId = ''} = req.query as ArticleIdQuery

    if (!isNonEmptyString(articleId)) {
        return res.json(failResult('参数错误', statusCode.PARAMS_INVALID))
    }

    let result = await articleService.getContent(articleId, Boolean(req.data))

    return res.json(returnResult(result))
})

/**
 * 获取最近发布的文章
 */
const getCurrentArticles = asyncHandler(async (req, res) => {
    let result = await articleService.getCurrentArticles()

    return res.json(returnResult(result))
})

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
