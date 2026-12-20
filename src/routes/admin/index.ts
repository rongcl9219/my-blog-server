import express from 'express';
const router = express.Router()

// 用户模块
import adminUser from './user';

// 分类模块
import adminClass from './class';

// 标签模块
import adminTag from './tag';

import webInfo from './webInfo';

import article from './article';

// 合并后台模块路由
router.use(adminUser)
router.use(adminClass)
router.use(adminTag)
router.use(webInfo)
router.use(article)

export default router;
