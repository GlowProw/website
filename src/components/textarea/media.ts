import type {MediaViewerItem} from "~/stores/mediaViewerStore";
import {normalizeVideoUrl} from "./video/normalize";

/**
 * 收集富文本编辑器内的图片与可嵌入视频，转换为全屏媒体查看器条目
 * @param editor Tiptap 编辑器实例
 */
export function collectEditorMedia(editor: any): MediaViewerItem[] {
    const mediaList: MediaViewerItem[] = [];
    if (!editor?.state?.doc) return mediaList;

    try {
        editor.state.doc.descendants((node: any) => {
            if (node.type.name === 'Img' && node.attrs?.src) {
                mediaList.push({
                    src: node.attrs.src,
                    type: 'image',
                });
            } else if (node.type.name === 'Video' && node.attrs?.src) {
                const resolved = normalizeVideoUrl(node.attrs.src);
                if (resolved.ok && resolved.embed && resolved.url) {
                    mediaList.push({
                        src: resolved.url,
                        type: resolved.direct ? 'video' : 'iframe',
                    });
                }
            }
        });
    } catch {
        // 文档结构异常时返回已收集到的媒体
    }

    return mediaList;
}
