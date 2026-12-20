import { snakeToHump } from '../../utils/stringFormat';

/**
 * user表
 */
class User {
    /**
     * 名表
     * @type {string}
     */
    static TableName = 'user'

    /**
     * 主键id
     * @param isHump
     * @returns {string|string}
     * @constructor
     */
    static UserId(isHump: boolean = false): string {
        const field = 'user_id'
        return isHump ? snakeToHump(field) : field
    }

    /**
     * 用户名
     * @param isHump
     * @returns {string|string}
     * @constructor
     */
    static UserName(isHump: boolean = false): string {
        const field = 'user_name'
        return isHump ? snakeToHump(field) : field
    }

    /**
     * 用户类型(1-普通用户, 2-管理员)
     * @param isHump
     * @returns {string|string}
     * @constructor
     */
    static UserType(isHump: boolean = false): string {
        const field = 'user_type'
        return isHump ? snakeToHump(field) : field
    }

    /**
     * 用户密码
     * @type {string}
     */
    static Password = 'password'

    /**
     * 访问接口使用的token
     * @param isHump
     * @returns {string|string}
     * @constructor
     */
    static AccessToken(isHump: boolean = false): string {
        const field = 'access_token'
        return isHump ? snakeToHump(field) : field
    }

    /**
     * access_token过期后用于刷续期的token
     * @param isHump
     * @returns {string|string}
     * @constructor
     */
    static RefreshToken(isHump: boolean = false): string {
        const field = 'refresh_token'
        return isHump ? snakeToHump(field) : field
    }

    /**
     * 盐值
     * @type {string}
     */
    static Salt = 'salt'

    /**
     * 用户邮箱
     * @type {string}
     */
    static Email = 'email'

    /**
     * 用户头像
     * @type {string}
     */
    static Avatar = 'avatar'

    /**
     * 个性签名
     * @type {string}
     */
    static Signature = 'signature'

    /**
     * 用户登录错误次数
     * @param isHump
     * @returns {string|string}
     * @constructor
     */
    static LoginTime(isHump: boolean = false): string {
        const field = 'login_time'
        return isHump ? snakeToHump(field) : field
    }

    /**
     * 允许登录时间
     * @param isHump
     * @returns {string|string}
     * @constructor
     */
    static AllowLoginDate(isHump: boolean = false): string {
        const field = 'allow_login_date'
        return isHump ? snakeToHump(field) : field
    }

    /**
     * 最后登录时间
     * @param isHump
     * @returns {string|string}
     * @constructor
     */
    static LastLoginDate(isHump: boolean = false): string {
        const field = 'last_login_date'
        return isHump ? snakeToHump(field) : field
    }

    /**
     * 创建时间
     * @param isHump
     * @returns {string|string}
     * @constructor
     */
    static CreateDate(isHump: boolean = false): string {
        const field = 'create_date'
        return isHump ? snakeToHump(field) : field
    }

    /**
     * 账号状态(0为正常，默认0)
     * @type {string}
     */
    static Status = 'status'
}

export default User;
