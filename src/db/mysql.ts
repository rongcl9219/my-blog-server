import mysql from 'mysql2';
import { DATABASE } from '../config';

const pool = mysql.createPool(DATABASE)

/**
 * 事务
 * @param sqlArr (需要执行的sql语句数组)
 * @returns {Promise<unknown>}
 */
export type SqlValues = unknown[]

export type SqlTask = { sql: string; values?: SqlValues }

interface SqlTaskResult {
    rows: unknown
    success: boolean
}

const execTransaction = (sqlArr: SqlTask[]): Promise<SqlTaskResult[]> => {
    return new Promise((resolve, reject) => {
        pool.getConnection((err, connection) => {
            if (err) {
                return reject(err)
            }
            connection.beginTransaction(beginErr => {
                if (beginErr) {
                    connection.release()
                    return reject(beginErr)
                }

                const rollback = (error: unknown): void => {
                    connection.rollback(() => {
                        connection.release()
                        reject(error)
                    })
                }

                // 事务内 sql 按顺序执行，任意一条失败则整体回滚
                ;(async () => {
                    const results: SqlTaskResult[] = []
                    for (const {sql, values} of sqlArr) {
                        const rows = await new Promise<unknown>((res, rej) => {
                            connection.query(sql, values, (e, rows) => {
                                if (e) {
                                    rej(e)
                                } else {
                                    res(rows)
                                }
                            })
                        })
                        results.push({rows, success: true})
                    }
                    return results
                })().then(results => {
                    connection.commit(commitErr => {
                        if (commitErr) {
                            return rollback(commitErr)
                        }
                        connection.release()
                        resolve(results)
                    })
                }).catch(rollback)
            })
        })
    })
}

/**
 * @param sql
 * @param values
 * @returns {Promise<T>} 查询结果，需在调用处通过泛型指定行结构
 */
const query = <T = unknown>(sql: string, values?: SqlValues): Promise<T> => {
    return new Promise<T>((resolve, reject) => {
        pool.getConnection((err, connection) => {
            if (err) {
                return reject(err)
            }
            connection.query(sql, values, (err, rows) => {
                connection.release()
                if (err) {
                    reject(err)
                } else {
                    resolve(rows as T)
                }
            })
        })
    })
}

/** 查询单行，无结果时返回 undefined */
const queryOne = <T = unknown>(sql: string, values?: SqlValues): Promise<T | undefined> => {
    return new Promise<T | undefined>((resolve, reject) => {
        pool.getConnection((err, connection) => {
            if (err) {
                return reject(err)
            }
            connection.query(sql, values, (err, rows) => {
                connection.release()
                if (err) {
                    reject(err)
                } else {
                    const rowList = rows as unknown[]
                    resolve(rowList[0] as T | undefined)
                }
            })
        })
    })
}

const queryCount = (sql: string, values?: SqlValues): Promise<number> => {
    const countSql = `select count(*) as total from (${sql}) t`

    return new Promise<number>((resolve, reject) => {
        pool.getConnection((err, connection) => {
            if (err) {
                return reject(err)
            }
            connection.query(countSql, values, (err, rows) => {
                connection.release()
                if (err) {
                    reject(err)
                } else {
                    const countRows = rows as Array<{ total?: unknown }>
                    resolve(Number(countRows[0]?.total ?? 0))
                }
            })
        })
    })
}

export { query,
    queryOne,
    queryCount,
    execTransaction };

export default {
    query,
    queryOne,
    queryCount,
    execTransaction
};
