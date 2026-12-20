/**
 * @description model层，用于和db交互
 */

import mysql from '../db/mysql';
import TableUser from '../db/dataBase/table_user';
import { UserBriefRow } from '../types/db';

import { queryFieldFormat } from '../utils/stringFormat';

const test = async (): Promise<UserBriefRow[]> => {
    let queryArr = [
        queryFieldFormat(TableUser.UserId()),
        queryFieldFormat(TableUser.UserName())
    ]

    let selectSql = `select ${queryArr.join(',')} from ${TableUser.TableName}`

    return await mysql.query<UserBriefRow[]>(selectSql)
}

export { test };
