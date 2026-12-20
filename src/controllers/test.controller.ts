/**
 * @description controller层，用于参数校验和返回数据
 */

import { testService } from '../services/index';
import asyncHandler from '../utils/asyncHandler';

const test = asyncHandler(async (req, res) => {

    // 调用service层
    let data = await testService.test()

    return res.json({
        code: 200,
        msg: 'test build',
        data: data
    })
})

export { test };
