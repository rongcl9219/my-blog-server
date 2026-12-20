/**
 * @description commonController
 */

import { commonService } from '../services/index';
import statusCode from '../utils/statusCode';
import { failResult, returnResult, successResult } from '../utils/resultHelper';
import asyncHandler from '../utils/asyncHandler';
import { TIME } from '../config';
import { Response } from 'express';
import { isNonEmptyString } from '../utils/tool';

interface UploadTokenBody {
    keys?: string
    thumbnail?: string
}

interface CommentQuery {
    articleId?: string
}

interface AddCommentBody {
    userName?: string
    content?: string
    articleId?: string
    commentLevel?: number | string
    parentCommentId?: number | string
    parentCommentUserName?: string
    replyCommentId?: number | string
    replyCommentUserName?: string
}

const ACCESS_TOKEN_COOKIE = 'ak';

const setAccessTokenCookie = (res: Response, accessToken: string) => {
    res.cookie(ACCESS_TOKEN_COOKIE, accessToken, {
        httpOnly: true,
        sameSite: 'lax',
        secure: process.env.NODE_ENV === 'production',
        maxAge: TIME.DAY * 1000
    })
};

/**
 * 生成登录验证码
 */
const initValidCode = asyncHandler(async (req, res) => {
    const result = commonService.validCode()

    return res.json(returnResult(result))
})

/**
 * token过期刷新token
 */
const refreshToken = asyncHandler(async (req, res) => {
    const userId = req.data!.userId

    const result = await commonService.refreshToken(userId)

    if (result.flag && result.data && result.data.accessToken) {
        setAccessTokenCookie(res, result.data.accessToken)
    }

    return res.json(returnResult(result))
})

/**
 * 获取上传token
 */
const getUploadToken = asyncHandler(async (req, res) => {
    let {keys, thumbnail = ''} = req.body as UploadTokenBody

    if (!isNonEmptyString(keys) || typeof thumbnail !== 'string') {
        return res.json(failResult('参数错误', statusCode.PARAMS_INVALID))
    }

    const result = commonService.getUploadToken(keys, thumbnail)

    return res.json(returnResult(result))
})

/**
 * 获取侧边栏信息
 */
const getAsideInfo = asyncHandler(async (req, res) => {
    const result = await commonService.getAsideInfo()

    return res.json(returnResult(result))
})

/**
 * 获取文章评论
 */
const getComment = asyncHandler(async (req, res) => {
    const {articleId = ''} = req.query as CommentQuery

    if (!isNonEmptyString(articleId)) {
        return res.json(failResult('参数错误', statusCode.PARAMS_INVALID))
    }

    const result = await commonService.getComment(articleId)

    return res.json(returnResult(result))
})

/**
 * 添加评论和回复
 */
const addComment = asyncHandler(async (req, res) => {
    const {userName = '', content = '', articleId = '', commentLevel, parentCommentId = '', parentCommentUserName = '', replyCommentId = '', replyCommentUserName = ''} = req.body as AddCommentBody

    if (
        !isNonEmptyString(userName)
        || userName.trim().length > 50
        || !isNonEmptyString(content)
        || content.trim().length > 2000
        || !isNonEmptyString(articleId)
        || articleId.trim().length > 64
        || (commentLevel !== undefined && commentLevel !== null && commentLevel !== '' && Number(commentLevel) !== 1 && Number(commentLevel) !== 2)
    ) {
        return res.json(failResult('参数错误', statusCode.PARAMS_INVALID))
    }

    await commonService.addComment({userName, content, articleId, commentLevel, parentCommentId, parentCommentUserName, replyCommentId, replyCommentUserName})

    return res.json(successResult())
})

/**
 * 获取时间线数据
 */
const getTimeLine = asyncHandler(async (req, res) => {
    const result = await commonService.getTimeLine()

    return res.json(returnResult(result))
})

export { initValidCode,
    refreshToken,
    getUploadToken,
    getAsideInfo,
    getComment,
    addComment,
    getTimeLine };
