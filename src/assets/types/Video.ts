/**
 * 视频相关类型定义
 */

export type VideoUrlError = 'invalid' | 'unsupported' | 'shortLink'

export type VideoPlatform = 'youtube' | 'bilibili' | 'tencent' | 'youku' | 'douyin' | 'ixigua' | 'vimeo' | 'file'

export interface NormalizeVideoResult {
    ok: boolean
    embed?: boolean
    url?: string
    reason?: VideoUrlError
    /**
     * 识别出的视频平台
     */
    platform?: VideoPlatform
    /**
     * 是否为可直接播放的视频文件直链
     */
    direct?: boolean
    /**
     * 需要服务端展开的短链接地址
     */
    shortUrl?: string
}
