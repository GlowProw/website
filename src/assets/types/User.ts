/**
 * 属性
 */
export interface UserAttr {
    introduction: string
    dmEnabled?: boolean
    spaceEnabled?: boolean
    showDescription?: boolean
    showAchievements?: boolean
    notifyMessage?: boolean
    notifyReply?: boolean
    notifyLike?: boolean
    assemblyUseVersion?: number
    isShowItemName?: boolean
}

/**
 * 用户身份
 */
export type UserPrivilege = 'normal' | 'admin' | 'super' | 'root' | 'dev' | 'blacklisted' | 'freezed'

/**
 * 用户实体
 */
export interface User {
    attr: UserAttr
    id: string
    uuid?: string
    lastOnlineTime?: string
    privilege: UserPrivilege[]
    userAvatar?: string
    username: string
    alternativeName?: string
}

/**
 * 改变密码请求体
 */
export interface SpaceUserResult extends User {
    joinTime?: string
    role?: string[]
}

/**
 * 改变密码请求体
 */
export interface ChangePasswordParams {
    oldPassword: string
    newPassword: string
}

/**
 * 用户数据
 * 存储本地数据结构
 */
export interface UserLocalResult {
    token: string
    userId: string
    role: string[]
    userAvatar?: string
    username?: string
    alternativeName?: string
    privilege?: UserPrivilege[]
}

export interface AccountCardWidgetProps {
    id: string | null
}

export interface RolesTagWidgetProps {
    data: string[] | string
    density?: string | any | null
    size?: string
    tagType?: string
}
/**
 * 忘记密码请求体
 */
export interface ForgotPasswordParams {
    identifier: string
    email: string
}

/**
 * 重置密码请求体
 */
export interface ResetPasswordParams {
    username: string
    code: string
    newPassword: string
}

export type UserInfoSessionType = 'user' | 'achievement'

export type HeaderAccountType = 'header-drawer' | 'header'
