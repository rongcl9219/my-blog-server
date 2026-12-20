/**
 * 时间格式化处理
 * @param fmt
 * @param date 时间
 * @returns {string}
 */
const dateFormat = (fmt: string, date: Date | string | number): string => {
    let dateObj = new Date(date)
    let o: Record<string, number> = {
        "M+": dateObj.getMonth() + 1,                 //月份
        "d+": dateObj.getDate(),                    //日
        "h+": dateObj.getHours(),                   //小时
        "m+": dateObj.getMinutes(),                 //分
        "s+": dateObj.getSeconds(),                 //秒
        "q+": Math.floor((dateObj.getMonth() + 3) / 3), //季度
        "S": dateObj.getMilliseconds()             //毫秒
    };
    if (/(y+)/.test(fmt)) {
        fmt = fmt.replace(RegExp.$1, (dateObj.getFullYear() + "").substr(4 - RegExp.$1.length))
    }
    for (let k in o) {
        if (new RegExp("(" + k + ")").test(fmt)) {
            fmt = fmt.replace(RegExp.$1, (RegExp.$1.length == 1) ? String(o[k]) : (("00" + o[k]).substr(("" + o[k]).length)))
        }
    }
    return fmt
}

/**
 * 生成随机数
 * @param num 随机数长度
 * @param isArray 是否返回数组
 * @param special 是否包含特殊字符
 * @returns {string|string[]}
 */
const initValidCode = (num: number = 4, isArray: boolean = false, special: boolean = false): string | string[] => {
    let char = 'ABCDEFGHJKMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789'

    let specialChar = ["!", "@", "#", "$", "?", "|", "{", "/", ":", ";",
        "%", "^", "&", "*", "(", ")", "-", "_", "[", "]",
        "}", "<", ">", "~", "+", "=", ",", "."].join('')

    let newChar = char + (special ? specialChar : '')

    if (!isArray) {
        let codeStr = ''
        for (let i = 0; i < num; i++) {
            codeStr += newChar.charAt(Math.floor(Math.random() * newChar.length))
        }
        return codeStr
    } else {
        let codeArr: string[] = []
        for (let i = 0; i < num; i++) {
            codeArr.push(newChar.charAt(Math.floor(Math.random() * newChar.length)))
        }
        return codeArr
    }
}

/**
 * 检查数字
 * @param num
 * @returns {number}
 */
const checkNumber = (num: unknown): number => {
    let newNum = Number(num)

    if (isNaN(newNum)) {
        newNum = 0
    }

    return newNum
}

interface PaginationParams {
    page: number
    pageSize: number
}

/**
 * 解析分页参数，要求为正整数且每页数量不超过上限
 * @param page 当前页
 * @param pageSize 每页数量
 * @param maxPageSize 每页数量上限
 * @returns {PaginationParams | null}
 */
const parsePagination = (page: unknown, pageSize: unknown, maxPageSize: number = 100): PaginationParams | null => {
    const parsePositiveInt = (value: unknown): number | null => {
        if (typeof value === 'number') {
            return Number.isInteger(value) && value > 0 ? value : null
        }
        if (typeof value !== 'string') {
            return null
        }
        const trimmed = value.trim()
        if (!/^\d+$/.test(trimmed)) {
            return null
        }
        const parsed = Number(trimmed)
        return Number.isSafeInteger(parsed) && parsed > 0 ? parsed : null
    }

    const pageNum = parsePositiveInt(page)
    const pageSizeNum = parsePositiveInt(pageSize)
    if (pageNum === null || pageSizeNum === null || pageSizeNum > maxPageSize) {
        return null
    }

    return { page: pageNum, pageSize: pageSizeNum }
}

const isNonEmptyString = (value: unknown): value is string => {
    return typeof value === 'string' && value.trim().length > 0
}

export { dateFormat,
    initValidCode,
    checkNumber,
    parsePagination,
    isNonEmptyString };
