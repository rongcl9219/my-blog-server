/**
 * @description webInfoModel
 */

import mysql, { SqlTask } from '../db/mysql';
import { WebInfoRow } from '../types/db';

/**
 * 获取网站信息
 * @returns {Promise<WebInfoRow[]>}
 */
const getWebInfo = async (): Promise<WebInfoRow[]> => {
    return await mysql.query<WebInfoRow[]>(`select * from web_info`)
}

/**
 * 保存网站信息
 * @param insertSqlArr
 * @returns {Promise<void>}
 */
const saveWebInfo = async (insertSqlArr: SqlTask[]): Promise<void> => {
    await mysql.execTransaction(insertSqlArr)
}

export { getWebInfo,
    saveWebInfo };
