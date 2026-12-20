/**
 * @description commonModel
 */

import mysql from '../db/mysql';
import TableUser from '../db/dataBase/table_user';
import TableComment from '../db/dataBase/table_comment';
import { UserTokenRow, CommentRow, AddCommentData } from '../types/db';
import { dateFormat } from '../utils/tool';
import { queryFieldFormat } from '../utils/stringFormat';

/**
 * 验证token
 * @param userId
 * @returns {Promise<UserTokenRow | undefined>}
 */
const checkToken = async (userId: string): Promise<UserTokenRow | undefined> => {
    let selectSql = `select ${queryFieldFormat(TableUser.AccessToken())}, ${queryFieldFormat(TableUser.RefreshToken())}, ${queryFieldFormat(TableUser.UserType())}, ${queryFieldFormat(TableUser.Status)} from ${TableUser.TableName} where ${TableUser.UserId()} = ?`

    return await mysql.queryOne<UserTokenRow>(selectSql, [userId])
}

/**
 * 获取文章评论
 * @param articleId
 * @returns {Promise<CommentRow[]>}
 */
const getComment = async (articleId: string): Promise<CommentRow[]> => {
    const selectArr = [
        queryFieldFormat(TableComment.CommentId()),
        queryFieldFormat(TableComment.UserName()),
        queryFieldFormat(TableComment.ParentCommentId()),
        queryFieldFormat(TableComment.ParentCommentUserName()),
        queryFieldFormat(TableComment.ReplyCommentId()),
        queryFieldFormat(TableComment.ReplyCommentUserName()),
        TableComment.Content,
        queryFieldFormat(TableComment.CommentLevel()),
        queryFieldFormat(TableComment.CreateDate())
    ]

    const whereStr = 'is_delete = 0 and status = 1 and article_id = ?'

    const selectSql = `select ${selectArr.join(',')} from ${TableComment.TableName} where ${whereStr} order by create_date desc`

    return await mysql.query<CommentRow[]>(selectSql, [articleId])
}

/**
 * 添加评论和回复
 * @param data
 * @returns {Promise<void>}
 */
const addComment = async (data: AddCommentData): Promise<void> => {
    const {
        userName,
        content,
        articleId,
        commentLevel,
        parentCommentId,
        parentCommentUserName,
        replyCommentId,
        replyCommentUserName
    } = data

    const insertArr = [
        TableComment.UserName(),
        TableComment.ArticleId(),
        TableComment.ParentCommentId(),
        TableComment.ParentCommentUserName(),
        TableComment.ReplyCommentId(),
        TableComment.ReplyCommentUserName(),
        TableComment.CommentLevel(),
        TableComment.Content,
        TableComment.CreateDate()
    ]

    const insertSql = `insert into ${TableComment.TableName} (${insertArr.join(',')}) values (?,?,?,?,?,?,?,?,?)`

    const insertData = [
        userName,
        articleId,
        parentCommentId,
        parentCommentUserName,
        replyCommentId,
        replyCommentUserName,
        commentLevel,
        content,
        dateFormat('yyyy-MM-dd hh:mm:ss', new Date())
    ]

    await mysql.query(insertSql, insertData)
}

export { checkToken,
    getComment,
    addComment };
