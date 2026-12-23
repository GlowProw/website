import {mergeAttributes, Node, type RawCommands, VueNodeViewRenderer} from "@tiptap/vue-3"
import Component from "./view.vue";
import {handleMediaBackspace, handleMediaDelete, insertMediaBlocks} from "../mediaCommands";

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
            Backspace: ({editor}: any) => handleMediaBackspace(editor),
            Delete: ({editor}: any) => handleMediaDelete(editor),
        };
    },
    addCommands() {
        return {
            insertImg: (src: string | string[] | { src: string }) => (props: any) => {
                const urls = Array.isArray(src)
                    ? src
                    : [typeof src === 'string' ? src : (src as any)?.src];
                return insertMediaBlocks(props, 'Img', urls);
            },
        } as Partial<RawCommands>
    },
})

export {
    ImgNode,
}
