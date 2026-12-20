/**
 * @description commonService
 */
import { userModel, tagModel, classModel, articleModel, commonModel } from '../models/index';
import { initValidCode, dateFormat, isNonEmptyString } from '../utils/tool';
import { success, fail, ServiceResult } from '../utils/resultHelper';
import { createToken, TokenInfo } from '../utils/token';
import { encryptToken } from '../utils/encrypt';
import { getFileUrl, createUploadToken } from '../utils/qiniu';
import { AddCommentData, CommentTreeNode } from '../types/db';
import * as webInfoService from './webInfo.service';
import statusCode from '../utils/statusCode';

interface UploadTokenItem {
    key: string
    token: string
    url: string
}

interface TimeLineGroup {
    year: string
    list: { articleId: string, articleTitle: string, month: string }[]
}

/**
 * 生成验证码
 * @returns {ServiceResult}
 */
const validCode = (): ServiceResult => {
    return success({validCode: initValidCode(4, true)})
}

/**
 * 刷新token
 * @param userId 用户id
 * @returns {Promise<ServiceResult<TokenInfo>>}
 */
const refreshToken = async (userId: string): Promise<ServiceResult<TokenInfo>> => {
    const token = await createToken(userId)

    await userModel.updateToken(userId, {
        accessToken: encryptToken(token.accessToken),
        refreshToken: encryptToken(token.refreshToken)
    })

    return success(token)
}

/**
 * 获取上传token
 * @param keys 文件key，多个以逗号分隔
 * @param thumbnail 图片处理格式名称
 * @returns {ServiceResult}
 */
const getUploadToken = (keys: unknown, thumbnail: unknown = ''): ServiceResult => {
    if (!isNonEmptyString(keys) || (thumbnail !== undefined && typeof thumbnail !== 'string')) {
        return fail('参数错误', statusCode.PARAMS_INVALID)
    }
    let keyArr = keys.split(',').map(key => key.trim()).filter(Boolean)
    if (keyArr.length === 0 || keyArr.length > 50 || keyArr.some(key => key.length > 255)) {
        return fail('参数错误', statusCode.PARAMS_INVALID)
    }
    const thumbnailStr = typeof thumbnail === 'string' ? thumbnail : ''

    let tokenArr: UploadTokenItem[] = keyArr.map(key => {
        return {
            key: key,
            token: createUploadToken(key),
            url: getFileUrl(key, true, '', thumbnailStr)
        }
    })

    return success(tokenArr)
}

/**
 * 获取侧边栏信息
 * @returns {Promise<ServiceResult>}
 */
const getAsideInfo = async (): Promise<ServiceResult> => {
    const tagCount = await tagModel.getTagCount()

    const classCount = await classModel.getClassCount()

    const articleCount = await articleModel.getArticleCount()

    const webInfo = await webInfoService.getWebInfo()

    return success({
        articleCount,
        classCount,
        tagCount,
        webInfo: webInfo.paramData
    })
}

/**
 * 获取文章评论
 * @param articleId
 * @returns {Promise<ServiceResult>}
 */
const getComment = async (articleId: string): Promise<ServiceResult> => {
    const commentList = await commonModel.getComment(articleId)
    const commentCount = commentList.length
    const commentTree: CommentTreeNode[] = commentList
        .filter(parent => parent.commentLevel === 1)
        .map(parent => ({
            ...parent,
            children: commentList.filter(child => parent.commentId === child.parentCommentId)
        }))

    return success({
        commentList: commentTree,
        count: commentCount
    })
}

/**
 * 添加评论和回复
 * @param data
 * @returns {Promise<ServiceResult>}
 */
const addComment = async (data: AddCommentData): Promise<ServiceResult> => {
    if (
        !isNonEmptyString(data.userName)
        || data.userName.trim().length > 50
        || !isNonEmptyString(data.content)
        || data.content.trim().length > 2000
        || !isNonEmptyString(data.articleId)
        || data.articleId.trim().length > 64
    ) {
        return fail('参数错误', statusCode.PARAMS_INVALID)
    }

    const level = data.commentLevel === undefined || data.commentLevel === null || data.commentLevel === ''
        ? 1
        : Number(data.commentLevel)
    if (!Number.isInteger(level) || (level !== 1 && level !== 2)) {
        return fail('参数错误', statusCode.PARAMS_INVALID)
    }

    await commonModel.addComment({
        ...data,
        commentLevel: level,
        parentCommentId: data.parentCommentId || 0,
        replyCommentId: data.replyCommentId || 0
    })

    return success()
}

/**
 * 获取时间线数据
 * @returns {Promise<ServiceResult>}
 */
const getTimeLine = async (): Promise<ServiceResult> => {
    let articleList = await articleModel.getTimeLine()

    let timeArr: TimeLineGroup[] = []

    if (articleList.length > 0) {
        timeArr = articleList.reduce<TimeLineGroup[]>((arr, cur, index, prev) => {
            let curYear = dateFormat('yyyy', cur.createDate)
            if (index > 0) {
                let prevYear = dateFormat('yyyy', prev[index - 1].createDate)

                if (curYear === prevYear) {
                    arr[arr.length - 1].list.push({
                        articleId: cur.articleId,
                        articleTitle: cur.articleTitle,
                        month: dateFormat('MM-dd', cur.createDate)
                    })
                    return arr
                }
            }
            arr.push({
                year: curYear,
                list: [
                    {
                        articleId: cur.articleId,
                        articleTitle: cur.articleTitle,
                        month: dateFormat('MM-dd', cur.createDate)
                    }
                ]
            })
            return arr
        }, [])
    }

    return success({
        list: timeArr,
        total: articleList.length
    })
}

export { validCode,
    refreshToken,
    getUploadToken,
    getAsideInfo,
    getComment,
    addComment,
    getTimeLine };
