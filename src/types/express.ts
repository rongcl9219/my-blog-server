import type { TokenPayload } from '../utils/token';

declare global {
    namespace Express {
        interface Request {
            data?: TokenPayload;
        }
    }
}

export {};
