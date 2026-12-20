import express from 'express';
import { webInfoController } from '../../controllers/index';
const router = express.Router()

/**
 * 保存网站信息
 */
router.post('/saveWebInfo', webInfoController.saveWebInfo)

export default router;
