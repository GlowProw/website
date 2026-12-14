import {mergeAttributes, Node, type RawCommands, VueNodeViewRenderer} from "@tiptap/vue-3"
import {TextSelection} from "@tiptap/pm/state"
import Component from "./view.vue";

const ImgNode = Node.create({
    name: 'Img',
    priority: 1000,
    group: 'inline',
    topNode: false,
    atom: true,
    inline: true,
    selectable: true,
    draggable: false,
    addAttributes() {
        return {
            src: {
                default: null
            }
        }
    },
    parseHTML() {
        return [{
            tag: 'img',
            getAttrs: (node) => {
                return {
                    src: node.getAttribute('src'),
                }
            },
        }]
    },
    renderHTML({HTMLAttributes}) {
        return ['img', mergeAttributes(HTMLAttributes)]
    },
    addNodeView() {
        return VueNodeViewRenderer(Component)
    },
    addKeyboardShortcuts() {
        return {
            Backspace: ({ editor }) => {
                const { state } = editor;
                const { selection } = state;
                if (!selection.empty) return false;

                const { $from } = selection;

                // 情况 1：光标紧跟在硬换行 <br> 后，仅删除该换行节点，避免误删其前面的图片
                if ($from.nodeBefore && $from.nodeBefore.type.name === 'hardBreak') {
                    const from = $from.pos - $from.nodeBefore.nodeSize;
                    editor.view.dispatch(state.tr.delete(from, $from.pos));
                    return true;
                }

                // 情况 2：光标位于段落开头（例如两张图片之间的空行，或第二张图片所在段落的开头）
                if ($from.parent.type.name === 'paragraph' && $from.parentOffset === 0 && $from.depth >= 1) {
                    const beforePos = $from.before($from.depth);
                    if (beforePos > 0) {
                        const resolvedBefore = state.doc.resolve(beforePos);
                        const prevNode = resolvedBefore.nodeBefore;
                        if (prevNode) {
                            let prevEndsWithImg = prevNode.type.name === 'Img';
                            if (!prevEndsWithImg && prevNode.content && prevNode.content.size > 0) {
                                const lastChild = prevNode.lastChild;
                                if (lastChild && lastChild.type.name === 'Img') {
                                    prevEndsWithImg = true;
                                }
                            }
                            if (prevEndsWithImg) {
                                // 2a：当前段落为空行 -> 仅删除该空段落，光标移至上一张图片之后，不删除图片
                                if ($from.parent.content.size === 0) {
                                    const afterPos = $from.after($from.depth);
                                    const tr = state.tr.delete(beforePos, afterPos);
                                    const targetPos = Math.max(1, Math.min(beforePos - 1, tr.doc.content.size));
                                    tr.setSelection(TextSelection.near(tr.doc.resolve(targetPos), -1));
                                    editor.view.dispatch(tr);
                                    return true;
                                }
                                // 2b：当前段落非空（如紧接下一张图片）-> 仅合并段落消除换行，不删除上一张图片
                                try {
                                    const tr = state.tr.join(beforePos);
                                    editor.view.dispatch(tr);
                                    return true;
                                } catch {
                                    return true;
                                }
                            }
                        }
                    }
                }

                return false;
            },
        };
    },
    addCommands() {
        return {
            insertImg: (src: string | string[] | { src: string }) => ({ commands }: any) => {
                if (Array.isArray(src)) {
                    const validUrls = src
                        .map((item) => (typeof item === 'string' ? item.trim() : ''))
                        .filter(Boolean);
                    if (validUrls.length === 0) return false;
                    // 多图插入：每张图片独占一个段落，避免紧邻挤在同一行导致回退误删
                    const content = validUrls.map((url) => ({
                        type: 'paragraph',
                        content: [{ type: 'Img', attrs: { src: url } }],
                    }));
                    return commands.insertContent(content);
                }
                const imgSrc = typeof src === 'string' ? src : (src as any)?.src;
                if (!imgSrc) return false;
                return commands.insertContent({
                    type: 'Img',
                    attrs: {
                        src: imgSrc,
                    },
                });
            },
        } as Partial<RawCommands>
    },
})

export {
    ImgNode,
}
