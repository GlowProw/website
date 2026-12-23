import {mergeAttributes, Node, type RawCommands, VueNodeViewRenderer} from "@tiptap/vue-3"
import Component from "./view.vue";
import {normalizeVideoUrl} from "./normalize";
import {handleMediaBackspace, handleMediaDelete, insertMediaBlocks} from "../mediaCommands";

const VideoNode = Node.create({
    name: 'Video',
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
            tag: 'video',
            getAttrs: (node) => {
                return {
                    src: node.getAttribute('src'),
                }
            },
        }]
    },
    renderHTML({HTMLAttributes}) {
        const attrs = mergeAttributes(HTMLAttributes)
        return ['video', {src: attrs.src}, attrs.src || '']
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
            insertVideo: (src: string) => (props: any) => insertMediaBlocks(props, 'Video', [src]),
        } as Partial<RawCommands>
    },
})

export {
    VideoNode,
    normalizeVideoUrl,
}
