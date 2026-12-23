import {useHttpToken} from "@/assets/sripts/http_util";

/**
 * 视频地址解析相关接口
 * 对应后端 /api/video/* 路由
 */
export function useVideoApi() {
    const http = useHttpToken();

    /**
     * 展开视频平台短链接，返回跳转后的真实页面地址
     * @param url 待展开的短链接
     */
    const resolveShortLink = async (url: string): Promise<string | null> => {
        try {
            const res = await http.get(`video/resolve?url=${encodeURIComponent(url)}`, {
                timeout: 12000,
                retry: false,
            });
            const body = (res as any).data;
            if (body?.success === 1 && body?.data?.url) {
                return String(body.data.url);
            }
            return null;
        } catch {
            return null;
        }
    };

    return {resolveShortLink};
}
