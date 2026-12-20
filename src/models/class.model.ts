/**
 * @description classModel
 */

import mysql from '../db/mysql';
import TableClass from '../db/dataBase/table_class';
import { ClassRow, ClassOptionRow, ClassBriefRow } from '../types/db';
import { queryFieldFormat, updateFieldFormat } from '../utils/stringFormat';
import { dateFormat } from '../utils/tool';

interface ClassListResult {
    classList: ClassRow[]
    total: number
}

/**
 * 获取分类列表
 * @param page 分页偏移量
 * @param pageSize 每页数量
 * @returns {Promise<ClassListResult>}
 */
const getClassList = async (page: number, pageSize: number): Promise<ClassListResult> => {
    let selectArr = [
        queryFieldFormat(TableClass.ClassId()),
        queryFieldFormat(TableClass.ClassCode()),
        queryFieldFormat(TableClass.ClassName()),
        queryFieldFormat(TableClass.ClassType()),
        queryFieldFormat(TableClass.ClassDesc()),
        queryFieldFormat(TableClass.CreateDate())
    ]

    let selectSql = `select ${selectArr.join(',')} from ${TableClass.TableName} order by ${TableClass.CreateDate()} desc limit ?,?`

    let classList = await mysql.query<ClassRow[]>(selectSql, [page, pageSize])

    let total = await mysql.queryCount(`select * from ${TableClass.TableName}`)

    return {
        classList,
        total: Number(total)
    }
}

/**
 * 新增分类
 * @param classCode
 * @param className
 * @param classType
 * @param classDesc
 * @returns {Promise<void>}
 */
const newClass = async (classCode: string, className: string, classType: string | number, classDesc: string): Promise<void> => {
    let insertArr = [
        TableClass.ClassCode(),
        TableClass.ClassName(),
        TableClass.ClassDesc(),
        TableClass.ClassType(),
        TableClass.CreateDate()
    ]

    let insertSql = `insert into ${TableClass.TableName} (${insertArr.join(',')}) values (?,?,?,?,?)`

    let insertData = [
        classCode,
        className,
        classDesc,
        classType,
        dateFormat('yyyy-MM-dd hh:mm:ss', new Date())
    ]

    await mysql.query(insertSql, insertData)
}

/**
 * 修改分类
 * @param classId
 * @param classCode
 * @param className
 * @param classType
 * @param classDesc
 * @returns {Promise<void>}
 */
const updateClass = async (classId: string, classCode: string, className: string, classType: string | number, classDesc: string): Promise<void> => {
    let updateArr = [
        updateFieldFormat(TableClass.ClassCode()),
        updateFieldFormat(TableClass.ClassName()),
        updateFieldFormat(TableClass.ClassType()),
        updateFieldFormat(TableClass.ClassDesc())
    ]

    let updateSql = `update ${TableClass.TableName} set ${updateArr.join(',')} where ${TableClass.ClassId()} = ?`

    let updateData = [
        classCode,
        className,
        classType,
        classDesc,
        classId
    ]

    await mysql.query(updateSql, updateData)
}

/**
 * 删除分类
 * @param classId
 * @returns {Promise<void>}
 */
const deleteClass = async (classId: string): Promise<void> => {
    let deleteSql = `delete from ${TableClass.TableName} where ${TableClass.ClassId()} = ?`

    await mysql.query(deleteSql, [classId])
}

/**
 * 获取分类信息
 * @param classId
 * @returns {Promise<ClassRow | undefined>}
 */
const getClassInfo = async (classId: string): Promise<ClassRow | undefined> => {
    let selectArr = [
        queryFieldFormat(TableClass.ClassId()),
        queryFieldFormat(TableClass.ClassCode()),
        queryFieldFormat(TableClass.ClassName()),
        queryFieldFormat(TableClass.ClassType()),
        queryFieldFormat(TableClass.ClassDesc()),
        queryFieldFormat(TableClass.CreateDate())
    ]

    let selectSql = `select ${selectArr.join(',')} from ${TableClass.TableName} where ${TableClass.ClassId()} = ?`

    return await mysql.queryOne<ClassRow>(selectSql, [classId])
}

/**
 * 获取所有分类
 * @param classIds 分类id数组
 * @returns {Promise<ClassOptionRow[]>}
 */
const getAllClass = async (classIds?: string[]): Promise<ClassOptionRow[]> => {
    let selectArr = [
        queryFieldFormat(TableClass.ClassId()),
        queryFieldFormat(TableClass.ClassCode()),
        queryFieldFormat(TableClass.ClassName()),
        queryFieldFormat(TableClass.ClassType())
    ]

    let selectSql = `select ${selectArr.join(',')} from ${TableClass.TableName}`

    let selectData: unknown[] = []

    if (Array.isArray(classIds) && classIds.length > 0) {
        selectSql += ` where ${TableClass.ClassId()} in (?)`

        selectData.push(classIds)
    }

    return await mysql.query<ClassOptionRow[]>(selectSql, selectData)
}

/**
 * 获取分类
 * @returns {Promise<ClassBriefRow[]>}
 */
const getClass = async (): Promise<ClassBriefRow[]> => {
    let selectArr = [
        queryFieldFormat(TableClass.ClassId()),
        queryFieldFormat(TableClass.ClassName())
    ]

    let selectSql = `select ${selectArr.join(',')} from ${TableClass.TableName}`

    return await mysql.query<ClassBriefRow[]>(selectSql)
}

/**
 * 获取分类总数
 * @returns {Promise<number>}
 */
const getClassCount = async (): Promise<number> => {
    const sql = `select ${TableClass.ClassId()} from ${TableClass.TableName}`
    return await mysql.queryCount(sql)
}

export { getClassList,
    newClass,
    updateClass,
    deleteClass,
    getClassInfo,
    getAllClass,
    getClass,
    getClassCount };
