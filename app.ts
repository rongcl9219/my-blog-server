import createError from 'http-errors';
import type { HttpError } from 'http-errors';
import express from 'express';
import path from 'path';
import cookieParser from 'cookie-parser';
import { verifyToken, checkRefreshToken } from './src/utils/token';
import { TOKEN_INVALID } from './src/utils/statusCode';
import { adminRouter, homeRouter } from './src/routes/index';
import './src/types/express';

const app = express();

app.use(express.json({ limit: '2mb' }));
app.use(express.urlencoded({ extended: false, limit: '2mb' }));
app.use(cookieParser());
app.use(express.static(path.join(__dirname, 'public')));

// 设置跨域
const allowedOrigins = (process.env.ALLOWED_ORIGINS || '').split(',').map(origin => origin.trim()).filter(Boolean)

app.all('/{*splat}', function (req: express.Request, res: express.Response, next: express.NextFunction): void {
  const origin = req.headers.origin
  if (origin && allowedOrigins.includes(origin)) {
    res.header('Access-Control-Allow-Origin', origin)
    res.header('Vary', 'Origin')
    res.header('Access-Control-Allow-Credentials', 'true')
  } else {
    res.header('Access-Control-Allow-Origin', '*')
  }
  res.header('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  res.header('Access-Control-Allow-Methods', 'DELETE,PUT,POST,GET,OPTIONS');
  if (req.method.toLowerCase() === 'options') {
    res.sendStatus(200);
  } else {
    next();
  }
});

const sendInvalidToken = (res: express.Response): void => {
  res.json({
    code: TOKEN_INVALID,
    msg: '无效的token'
  });
};

const normalizeAuthPath = (pathName: string): string => {
  const normalized = pathName.toLowerCase().replace(/\/+$/, '')
  return normalized || '/'
};

const requiresAdminAuth = (pathName: string): boolean => {
  return pathName === '/admin'
    || pathName.startsWith('/admin/')
    || pathName === '/getuploadtoken';
};

const optionalAdminPaths = new Set(['/getarticlelist', '/getarticleinfo', '/getcontent']);

app.use(function (req: express.Request, res: express.Response, next: express.NextFunction): void {
  const pathName: string = normalizeAuthPath(req.path);
  if (requiresAdminAuth(pathName)) {
    const accessToken: string = typeof req.cookies.ak === 'string' ? req.cookies.ak : '';
    if (!accessToken) {
      sendInvalidToken(res);
      return;
    }
    verifyToken(accessToken)
      .then((data) => {
        if (data.userType !== 2) {
          sendInvalidToken(res);
          return;
        }
        req.data = data;
        next();
      })
      .catch(() => {
        sendInvalidToken(res);
      });
  } else if (pathName === '/refreshtoken') {
    const accessToken: string = typeof req.cookies.ak === 'string' ? req.cookies.ak : '';
    const refreshToken: string = req.headers.authorization || '';
    checkRefreshToken(accessToken, refreshToken)
      .then((data) => {
        req.data = data;
        next();
      })
      .catch(() => {
        sendInvalidToken(res);
      });
  } else if (optionalAdminPaths.has(pathName)) {
    const accessToken: string = typeof req.cookies.ak === 'string' ? req.cookies.ak : '';
    if (!accessToken) {
      next();
      return;
    }
    verifyToken(accessToken)
      .then((data) => {
        if (data.userType === 2) {
          req.data = data;
        }
        next();
      })
      .catch(() => {
        next();
      });
  } else {
    next();
  }
});

app.use('/', homeRouter);
app.use('/admin', adminRouter);

app.use(function (req: express.Request, res: express.Response, next: express.NextFunction): void {
  next(createError(404));
});

app.use(function (err: HttpError & { type?: string }, req: express.Request, res: express.Response, next: express.NextFunction): void {
  if (err.status === 401) {
    res.json({
      code: TOKEN_INVALID,
      msg: '无效的token'
    });
    return;
  }
  if (err.status === 413 || err.type === 'entity.too.large') {
    res.json({
      code: 413,
      msg: '请求体过大'
    });
    return;
  }
  console.error(err);
  res.json({
    code: err.status || 500,
    msg: err.status === 404 ? '接口不存在' : '服务器内部错误'
  });
});

export default app;
