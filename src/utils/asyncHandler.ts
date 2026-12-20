import { Request, Response, NextFunction, RequestHandler } from 'express';
import { failResult } from './resultHelper';
import statusCode from './statusCode';

type Handler = (req: Request, res: Response, next: NextFunction) => unknown | Promise<unknown>;

/**
 * 统一捕获控制器异常，避免重复的 try/catch 样板代码
 */
const asyncHandler = (handler: Handler): RequestHandler => {
    return async (req: Request, res: Response, next: NextFunction): Promise<void> => {
        try {
            await handler(req, res, next)
        } catch (e) {
            console.error(e)
            res.json(failResult('error', statusCode.SYS_ERROR))
        }
    }
};

export default asyncHandler;
