/**
 * @description tagModel
 */

import mysql from '../db/mysql';
import TableTag from '../db/dataBase/table_tag';
import TableClass from '../db/dataBase/table_class';
import { TagRow, TagListItemRow, TagBriefRow } from '../types/db';
import { queryFieldFormat, updateFieldFormat } from '../utils/stringFormat';
import { dateFormat } from '../utils/tool';

interface TagListResult {
    tagList: TagListItemRow[]
    total: number
}

/**
 * 获取标签列表
 * @param page 分页偏移量
 * @param pageSize 每页数量
 * @returns {Promise<TagListResult>}
 */
const getTagList = async (page: number, pageSize: number): Promise<TagListResult> => {
    let selectArr = [
        `tag.${queryFieldFormat(TableTag.TagId())}`,
        `tag.${queryFieldFormat(TableTag.TagName())}`,
        `tag.${queryFieldFormat(TableTag.ClassType())}`,
        `class.${queryFieldFormat(TableClass.ClassName())}`,
        `tag.${queryFieldFormat(TableTag.TagDesc())}`,
        `tag.${queryFieldFormat(TableTag.CreateDate())}`
    ]

    let selectSql = `select ${selectArr.join(',')} from ${TableTag.TableName} tag left join ${TableClass.TableName} class on tag.${TableTag.ClassType()} = class.${TableClass.ClassId()} order by tag.${TableTag.CreateDate()} desc limit ?,?`

    let tagList = await mysql.query<TagListItemRow[]>(selectSql, [page, pageSize])

    let total = await mysql.queryCount(`select * from ${TableTag.TableName}`)

    return {
        tagList,
        total: Number(total)
    }
}

/**
 * 新增标签
 * @param tagName
 * @param classType
 * @param tagDesc
 * @returns {Promise<void>}
 */
const newTag = async (tagName: string, classType: string, tagDesc: string): Promise<void> => {
    let insertArr = [
        TableTag.TagName(),
        TableTag.ClassType(),
        TableTag.TagDesc(),
        TableTag.CreateDate()
    ]

    let insertSql = `insert into ${TableTag.TableName} (${insertArr.join(',')}) values (?,?,?,?)`

    let insertData = [
        tagName,
        classType,
        tagDesc,
        dateFormat('yyyy-MM-dd hh:mm:ss', new Date())
    ]

    await mysql.query(insertSql, insertData)
}

/**
 * 修改标签
 * @param tagId
 * @param tagName
 * @param classType
 * @param tagDesc
 * @returns {Promise<void>}
 */
const updateTag = async (tagId: string, tagName: string, classType: string, tagDesc: string): Promise<void> => {
    let updateArr = [
        updateFieldFormat(TableTag.TagName()),
        updateFieldFormat(TableTag.ClassType()),
        updateFieldFormat(TableTag.TagDesc())
    ]

    let updateSql = `update ${TableTag.TableName} set ${updateArr.join(',')} where ${TableTag.TagId()} = ?`

    let updateData = [
        tagName,
        classType,
        tagDesc,
        tagId
    ]

    await mysql.query(updateSql, updateData)
}

/**
 * 删除标签
 * @param tagId
 * @returns {Promise<void>}
 */
const deleteTag = async (tagId: string): Promise<void> => {
    let deleteSql = `delete from ${TableTag.TableName} where ${TableTag.TagId()} = ?`

    await mysql.query(deleteSql, [tagId])
}

/**
 * 获取标签信息
 * @param tagId
 * @returns {Promise<TagRow | undefined>}
 */
const getTagInfo = async (tagId: string): Promise<TagRow | undefined> => {
    let selectArr = [
        queryFieldFormat(TableTag.TagId()),
        queryFieldFormat(TableTag.TagName()),
        queryFieldFormat(TableTag.ClassType()),
        queryFieldFormat(TableTag.TagDesc()),
        queryFieldFormat(TableTag.CreateDate())
    ]

    let selectSql = `select ${selectArr.join(',')} from ${TableTag.TableName} where ${TableTag.TagId()} = ?`

    return await mysql.queryOne<TagRow>(selectSql, [tagId])
}

/**
 * 获取所有标签
 * @param tagIds 标签id数组
 * @returns {Promise<TagRow[]>}
 */
const getAllTag = async (tagIds?: string[]): Promise<TagRow[]> => {
    let selectArr = [
        queryFieldFormat(TableTag.TagId()),
        queryFieldFormat(TableTag.TagName()),
        queryFieldFormat(TableTag.ClassType()),
        queryFieldFormat(TableTag.TagDesc()),
        queryFieldFormat(TableTag.CreateDate())
    ]

    let selectSql = `select ${selectArr.join(',')} from ${TableTag.TableName}`

    let selectData: unknown[] = []

    if (Array.isArray(tagIds) && tagIds.length > 0) {
        selectSql += ` where ${TableTag.TagId()} in (?)`

        selectData.push(tagIds)
    }

    return await mysql.query<TagRow[]>(selectSql, selectData)
}

/**
 * 获取标签
 * @returns {Promise<TagBriefRow[]>}
 */
const getTags = async (): Promise<TagBriefRow[]> => {
    let selectArr = [
        queryFieldFormat(TableTag.TagId()),
        queryFieldFormat(TableTag.TagName())
    ]

    let selectSql = `select ${selectArr.join(',')} from ${TableTag.TableName}`

    return await mysql.query<TagBriefRow[]>(selectSql)
}

/**
 * 获取标签总数
 * @returns {Promise<number>}
 */
const getTagCount = async (): Promise<number> => {
    const sql = `select ${TableTag.TagId()} from ${TableTag.TableName}`
    return await mysql.queryCount(sql)
}

export { getTagList,
    newTag,
    updateTag,
    deleteTag,
    getTagInfo,
    getAllTag,
    getTags,
    getTagCount };
