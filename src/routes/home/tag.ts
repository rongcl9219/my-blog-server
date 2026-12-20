import express from 'express';
import { tagController } from '../../controllers/index';
const router = express.Router()

/**
 * 获取全部标签
 */
router.get('/getAllTag', tagController.getAllTag)

export default router;
