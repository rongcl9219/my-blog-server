import express from 'express';
const router = express.Router()

import { testController } from '../controllers/index';

/**
 * 测试
 */
router.get('/', testController.test)

export default router;
