/**
 * @description server层，处理业务逻辑，需要连接数据库
 */

import { testModel } from '../models/index';
import { UserBriefRow } from '../types/db';

const test = async (): Promise<{ userList: UserBriefRow[] }> => {
    // 调用model层
    let userList = await testModel.test()
    return {
        userList
    }
}

export { test };
