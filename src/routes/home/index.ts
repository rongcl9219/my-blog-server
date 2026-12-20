import express from 'express';
const router = express.Router()

// 用户模块
import User from './user';

// 公共模块
import Common from '../common/index';

import Class from './class';

import Tag from './tag';

import Article from './article';

// 合并前台模块路由
router.use(User)
router.use(Common)
router.use(Article)
router.use(Class)
router.use(Tag)

export default router;
