import type {NormalizeVideoResult, VideoPlatform} from "@/assets/types/Video"

const VIDEO_FILE_RE = /\.(mp4|webm|ogv|ogg|mov|m4v|m3u8)(\?|#|$)/i

// 需要服务端跟随跳转才能拿到真实地址的视频平台短链域名
const SHORT_LINK_HOSTS = ['b23.tv', 'bili2233.cn', 'v.douyin.com', 'url.cn']

// 受支持平台的页面域名，未匹配到具体视频 id 时降级为外链卡片
const PLATFORM_DOMAINS: Array<{domain: string; platform: VideoPlatform}> = [
    {domain: 'youtube.com', platform: 'youtube'},
    {domain: 'youtube-nocookie.com', platform: 'youtube'},
    {domain: 'bilibili.com', platform: 'bilibili'},
    {domain: 'v.qq.com', platform: 'tencent'},
    {domain: 'youku.com', platform: 'youku'},
    {domain: 'douyin.com', platform: 'douyin'},
    {domain: 'iesdouyin.com', platform: 'douyin'},
    {domain: 'ixigua.com', platform: 'ixigua'},
    {domain: 'vimeo.com', platform: 'vimeo'},
]

/**
 * 判断主机名是否命中指定域名或其任意子域名
 * @param host 待判断的主机名
 * @param domain 注册域名
 */
function isHost(host: string, domain: string): boolean {
    return host === domain || host.endsWith(`.${domain}`)
}

/**
 * 将链接协议统一升级为 https，避免 http 资源被浏览器或后端拦截
 * @param url 原始地址对象
 */
function toHttps(url: URL): string {
    const cloned = new URL(url.toString())
    cloned.protocol = 'https:'
    return cloned.toString()
}

/**
 * 从输入文本中提取第一个可用链接，兼容直接粘贴分享文案的场景
 * @param input 用户输入或粘贴的原始文本
 */
function extractInputUrl(input: string): string {
    const trimmed = String(input ?? '').trim()
    if (!trimmed) return ''

    const embedded = trimmed.match(/https?:\/\/[^\s<>"'，。；！？、）】]+/i)
    if (embedded) return embedded[0].replace(/[),.;!?]+$/g, '')

    if (/^[\w-]+(\.[\w-]+)+(\/.*)?$/i.test(trimmed)) {
        return `https://${trimmed}`
    }

    return ''
}

/**
 * 校验 YouTube 视频 id 是否合法
 * @param id 待校验的视频 id
 */
function isValidYoutubeId(id: string): boolean {
    return /^[A-Za-z0-9_-]{6,}$/.test(id)
}

/**
 * 构造哔哩哔哩统一播放器地址
 * @param options 视频标识与分页参数
 */
function buildBilibiliPlayerUrl(options: {bvid?: string; aid?: string; epId?: string; page?: string}): string {
    const search = new URLSearchParams()
    if (options.bvid) {
        search.set('bvid', options.bvid)
    } else if (options.aid) {
        search.set('aid', options.aid)
    } else if (options.epId) {
        search.set('ep_id', options.epId)
    }
    if (!options.epId) {
        search.set('page', options.page || '1')
    }
    search.set('high_quality', '1')
    return `https://player.bilibili.com/player.html?${search.toString()}`
}

/**
 * 识别并归一化视频地址，将各平台页面链接转换为纯播放器地址
 * @param input 用户输入的链接或包含链接的分享文案
 */
export function normalizeVideoUrl(input: string): NormalizeVideoResult {
    const raw = extractInputUrl(input)
    if (!raw) return {ok: false, reason: 'invalid'}

    let url: URL
    try {
        url = new URL(raw)
    } catch {
        return {ok: false, reason: 'invalid'}
    }

    if (url.protocol !== 'http:' && url.protocol !== 'https:') {
        return {ok: false, reason: 'invalid'}
    }
    if (url.username || url.password) {
        return {ok: false, reason: 'invalid'}
    }

    const host = url.hostname.toLowerCase()
    const path = url.pathname

    // 平台短链接需要交给服务端展开后再二次解析
    if (SHORT_LINK_HOSTS.some(domain => isHost(host, domain))) {
        return {ok: false, reason: 'shortLink', shortUrl: toHttps(url)}
    }

    /* YouTube：watch / shorts / live / embed / v / attribution_link 以及 youtu.be 短链 */
    if (isHost(host, 'youtube.com') || isHost(host, 'youtube-nocookie.com') || isHost(host, 'youtu.be')) {
        let id = ''
        if (isHost(host, 'youtu.be')) {
            id = path.split('/').filter(Boolean)[0] || ''
        } else if (path === '/watch') {
            id = url.searchParams.get('v') || ''
        } else if (path === '/attribution_link') {
            const target = url.searchParams.get('u') || ''
            try {
                id = new URL(target, 'https://www.youtube.com').searchParams.get('v') || ''
            } catch {
                id = ''
            }
        } else if (/^\/(shorts|embed|live|v)\//.test(path)) {
            id = path.split('/')[2] || ''
        }
        id = decodeURIComponent(id).trim()
        if (isValidYoutubeId(id)) {
            return {ok: true, embed: true, url: `https://www.youtube.com/embed/${id}`, platform: 'youtube'}
        }
        if (isHost(host, 'youtu.be')) {
            return {ok: false, reason: 'invalid'}
        }
        return {ok: true, embed: false, url: toHttps(url), platform: 'youtube'}
    }

    /* 哔哩哔哩：普通视频、番剧与播放器地址 */
    if (isHost(host, 'bilibili.com')) {
        if (host === 'player.bilibili.com' && path.startsWith('/player.html')) {
            const bvid = (url.searchParams.get('bvid') || '').trim()
            const aid = (url.searchParams.get('aid') || '').trim()
            const epId = (url.searchParams.get('ep_id') || '').trim()
            const page = (url.searchParams.get('p') || url.searchParams.get('page') || '1').replace(/\D/g, '') || '1'
            if (/^BV[0-9A-Za-z]+$/i.test(bvid)) {
                return {ok: true, embed: true, url: buildBilibiliPlayerUrl({bvid, page}), platform: 'bilibili'}
            }
            if (/^\d+$/.test(aid)) {
                return {ok: true, embed: true, url: buildBilibiliPlayerUrl({aid, page}), platform: 'bilibili'}
            }
            if (/^\d+$/.test(epId)) {
                return {ok: true, embed: true, url: buildBilibiliPlayerUrl({epId}), platform: 'bilibili'}
            }
            return {ok: true, embed: false, url: toHttps(url), platform: 'bilibili'}
        }

        const videoMatch = path.match(/\/video\/((?:BV[0-9A-Za-z]+)|(?:av\d+))/i)
        if (videoMatch) {
            const id = videoMatch[1]
            const page = (url.searchParams.get('p') || '1').replace(/\D/g, '') || '1'
            if (/^bv/i.test(id)) {
                return {ok: true, embed: true, url: buildBilibiliPlayerUrl({bvid: id, page}), platform: 'bilibili'}
            }
            return {ok: true, embed: true, url: buildBilibiliPlayerUrl({aid: id.replace(/^av/i, ''), page}), platform: 'bilibili'}
        }

        const bangumiMatch = path.match(/\/bangumi\/play\/ep(\d+)/i)
        if (bangumiMatch) {
            return {ok: true, embed: true, url: buildBilibiliPlayerUrl({epId: bangumiMatch[1]}), platform: 'bilibili'}
        }

        return {ok: true, embed: false, url: toHttps(url), platform: 'bilibili'}
    }

    /* 腾讯视频：播放器、/x/page/、/x/cover/{cid}/{vid}.html 以及移动端播放页 */
    if (isHost(host, 'v.qq.com')) {
        let vid = (url.searchParams.get('vid') || '').trim()
        if (!vid) {
            const pageMatch = path.match(/^\/x\/page\/([A-Za-z0-9]+)\.html$/i)
            const coverMatch = path.match(/^\/x\/cover\/[^/]+\/([A-Za-z0-9]+)\.html$/i)
            vid = pageMatch?.[1] || coverMatch?.[1] || ''
        }
        if (/^[A-Za-z0-9]{6,32}$/.test(vid)) {
            return {ok: true, embed: true, url: `https://v.qq.com/txp/iframe/player.html?vid=${vid}`, platform: 'tencent'}
        }
        return {ok: true, embed: false, url: toHttps(url), platform: 'tencent'}
    }

    /* 优酷：v_show / 移动端视频页与 player.youku.com/embed 播放器 */
    if (isHost(host, 'youku.com')) {
        let id = ''
        if (host === 'player.youku.com') {
            const embedMatch = path.match(/\/embed\/([^/]+)/i)
            if (embedMatch) id = embedMatch[1]
        }
        if (!id) {
            let decodedPath = path
            try {
                decodedPath = decodeURIComponent(path)
            } catch {
                decodedPath = path
            }
            const idMatch = decodedPath.match(/\/id_([A-Za-z0-9=]+)/i)
            if (idMatch) id = idMatch[1]
        }
        if (id) {
            return {ok: true, embed: true, url: `https://player.youku.com/embed/${id}`, platform: 'youku'}
        }
        return {ok: true, embed: false, url: toHttps(url), platform: 'youku'}
    }

    /* 抖音：网页端视频页、分享页与开放平台播放器 */
    if (isHost(host, 'douyin.com') || isHost(host, 'iesdouyin.com')) {
        let id = ''
        if (host === 'open.douyin.com' && path.startsWith('/player/video')) {
            id = (url.searchParams.get('vid') || '').trim()
        }
        if (!id) {
            const idMatch = path.match(/\/(?:share\/)?video\/(\d{8,24})/i)
            if (idMatch) id = idMatch[1]
        }
        if (/^\d{8,24}$/.test(id)) {
            return {ok: true, embed: true, url: `https://open.douyin.com/player/video?vid=${id}&autoplay=0`, platform: 'douyin'}
        }
        return {ok: true, embed: false, url: toHttps(url), platform: 'douyin'}
    }

    /* 西瓜视频：网页视频页与 iframe 播放器 */
    if (isHost(host, 'ixigua.com')) {
        let id = (url.searchParams.get('vid') || '').trim()
        if (!id) {
            const idMatch = path.match(/^\/(?:iframe\/)?i?(\d{10,24})(?:\/|$)/i)
            if (idMatch) id = idMatch[1]
        }
        if (/^\d{10,24}$/.test(id)) {
            return {ok: true, embed: true, url: `https://www.ixigua.com/iframe/${id}?autoplay=0`, platform: 'ixigua'}
        }
        return {ok: true, embed: false, url: toHttps(url), platform: 'ixigua'}
    }

    /* Vimeo：普通视频页、频道/分组视频页与 player.vimeo.com 播放器 */
    if (isHost(host, 'vimeo.com')) {
        let id = ''
        let hash = ''
        if (host === 'player.vimeo.com') {
            const playerMatch = path.match(/^\/video\/(\d+)/i)
            if (playerMatch) {
                id = playerMatch[1]
                hash = (url.searchParams.get('h') || '').trim()
            }
        } else {
            const pageMatch = path.match(/\/(?:channels\/[^/]+\/|groups\/[^/]+\/videos\/|video\/)?(\d+)(?:\/([0-9a-f]+))?\/?$/i)
            if (pageMatch) {
                id = pageMatch[1]
                hash = pageMatch[2] || ''
            }
        }
        if (/^\d+$/.test(id)) {
            const query = /^[0-9a-f]+$/i.test(hash) ? `?h=${hash}` : ''
            return {ok: true, embed: true, url: `https://player.vimeo.com/video/${id}${query}`, platform: 'vimeo'}
        }
        return {ok: true, embed: false, url: toHttps(url), platform: 'vimeo'}
    }

    /* 受支持平台域名下的其余页面保留外链卡片，避免被目标站点 frame-ancestors 拦截 */
    const matchedPlatform = PLATFORM_DOMAINS.find(item => isHost(host, item.domain))
    if (matchedPlatform) {
        return {ok: true, embed: false, url: toHttps(url), platform: matchedPlatform.platform}
    }

    /* 视频文件直链：浏览器原生播放器可直接播放 */
    if (VIDEO_FILE_RE.test(path) || VIDEO_FILE_RE.test(url.toString())) {
        return {ok: true, embed: true, direct: true, url: url.toString(), platform: 'file'}
    }

    return {ok: false, reason: 'unsupported'}
}

export {
    SHORT_LINK_HOSTS,
}
