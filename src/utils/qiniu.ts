import qiniu from 'qiniu';
import crypto from 'crypto';
import { Readable } from 'stream';
import { QI_NIU } from '../config';
import { v1 as uuidV1 } from 'uuid';

//需要填写你的 Access Key 和 Secret Key
const accessKey = QI_NIU.ACCESS_KEY;
const secretKey = QI_NIU.SECRET_KEY;

// 公共资源访问域名
const publicBucketDomain = QI_NIU.PUBLIC_BUCKET_DOMAIN;

const bucket = QI_NIU.BUCKET;

const config: qiniu.conf.Config = new qiniu.conf.Config({
    // 空间对应的机房
    zone: qiniu.zone.Zone_z2
});
// 是否使用https域名
//config.useHttpsDomain = true;
// 上传是否使用cdn加速
//config.useCdnDomain = true;

// 创建各种上传凭证之前，我们需要定义好其中鉴权对象mac
let mac = new qiniu.auth.digest.Mac(accessKey, secretKey);

let formUploader = new qiniu.form_up.FormUploader(config);

// 构建上传凭证
function upToken(bucket: string, key: string): string {
    let options = {
        scope: bucket + ":" + key,
        returnBody: '{"status":true,"key":"$(key)","hash":"$(etag)","name":"$(fname)","mimeType":"$(mimeType)","fsize":$(fsize),"ext":"$(ext)","fprefix":"${fprefix}"}',
        callbackBodyType: 'application/json'
    };
    let putPolicy = new qiniu.rs.PutPolicy(options);

    return putPolicy.uploadToken(mac);
}

let bucketManager = new qiniu.rs.BucketManager(mac, config);

/**
 * 拼接七牛时间戳防盗链签名 URL
 * @param domain 访问域名
 * @param rawPath 未编码的路径（含开头 /，可带缩略图或附件后缀）
 * @param key 防盗链主 KEY
 * @param expireAtSeconds 过期时刻（Unix 秒，签名时转为小写 16 进制）
 */
const buildSignedFileUrl = (domain: string, rawPath: string, key: string, expireAtSeconds: number): string => {
    const encodedPath = rawPath.split('/').map(encodeURIComponent).join('/')
    const t = expireAtSeconds.toString(16)
    const sign = crypto.createHash('md5').update(key + encodedPath + t).digest('hex')
    return `${domain.replace(/\/+$/, '')}${encodedPath}?sign=${sign}&t=${t}`
}

/**
 * 获取带时间戳防盗链签名的文件访问地址
 * @param key 文件key
 * @param isImg 是否是图片
 * @param fName 文件名称
 * @param thumbnail 图片处理格式名称
 * @returns {string}
 */
function getFileUrl(key: string | null | undefined, isImg: boolean, fName: string, thumbnail: string): string {
    if (!key) {
        return ''
    }
    let suffix = ''
    if (isImg) {
        if (thumbnail.trim()) {
            const thumbnailValue = QI_NIU.THUMBNAIL[thumbnail.toUpperCase()]
            suffix = thumbnailValue ? '-' + thumbnailValue : ''
        }
    } else {
        suffix = '-attname=' + fName
    }
    return buildSignedFileUrl(
        publicBucketDomain,
        '/' + key + suffix,
        QI_NIU.ANTILEECH_PRIMARY_KEY,
        Math.floor(Date.now() / 1000) + QI_NIU.ANTILEECH_EXPIRE_SECONDS
    )
}

/**
 * 获取上传凭证
 * @param key (文件名)
 */
const createUploadToken = (key: string): string => {
    return upToken(bucket, key);
}

/**
 * 上传文件
 * @param fileStream (可读文件流)
 * @param isImg 是否是图片
 * @param fName (文件名)
 * @param thumbnail
 * @returns {Promise<Record<string, unknown> | false>} 上传成功返回响应体（附加 url），失败返回 false
 */
const uploadFile = (fileStream: Readable, isImg: boolean = false, fName: string, thumbnail: string): Promise<Record<string, unknown> | false> => {
    return new Promise((resolve, reject) => {
        let key = crypto.createHash('sha256').update(uuidV1()).digest('hex')
        let uploadToken = upToken(bucket, key)
        const putExtra = new qiniu.form_up.PutExtra()
        if (!isImg) {
            putExtra.fname = fName
        }
        formUploader.putStream(uploadToken, key, fileStream, putExtra, function (respErr, respBody, respInfo) {
            if (respErr) {
                return reject(respErr)
            }
            if (!respInfo) {
                return resolve(false)
            }

            if (respInfo.statusCode === 200 && respBody) {
                let fileName = respBody.fprefix + respBody.ext
                respBody.url = getFileUrl(key, isImg, fileName, thumbnail)
                resolve(respBody)
            } else {
                resolve(false)
            }
        })
    })
}

/**
 * 获取需要删除的文件key字符串(用,隔开)
 * @param keys
 * @returns {Promise<unknown>}
 */
const deleteFiles = (keys: string): Promise<unknown> => {
    const keyArr = keys.split(',').map(key => key.trim()).filter(Boolean)
    if (keyArr.length === 0) {
        return Promise.resolve(false)
    }
    const deleteOperations = keyArr.map(key => qiniu.rs.deleteOp(bucket, key))
    return new Promise((resolve, reject) => {
        bucketManager.batch(deleteOperations, function (err, respBody, respInfo) {
            if (err) {
                return reject(err)
            }
            if (!respInfo) {
                return resolve(false)
            }
            // 200 is success, 298 is part success
            if (respInfo.statusCode === 200 || respInfo.statusCode === 298) {
                resolve(respBody)
            } else {
                resolve(false)
            }
        })
    })
}

export { uploadFile,
    getFileUrl,
    buildSignedFileUrl,
    deleteFiles,
    createUploadToken };
