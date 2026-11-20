import {mergeAttributes, Node, type RawCommands, VueNodeViewRenderer} from "@tiptap/vue-3"
import Component from "./view.vue";

const LinkNode = Node.create({
    name: 'Link',
    group: 'inline',
    topNode: false,
    atom: true,
    inline: true,
    selectable: true,
    draggable: false,
    priority: 1000,
    addAttributes() {
        return {
            text: {
                default: '',
                parseHTML: element => element.textContent?.trim() || '',
            },
            href: {
                default: '',
                parseHTML: element => element.getAttribute('href') || '',
            }
        }
    },
    parseHTML() {
        return [
            {
                tag: 'a[href]',
                getAttrs: (node) => {
                    if (typeof node === 'string') return null
                    return {
                        text: node.textContent?.trim() || '',
                        href: node.getAttribute('href') || '',
                    }
                },
            },
            {
                tag: 'a',
                getAttrs: (node) => {
                    if (typeof node === 'string') return null
                    return {
                        text: node.textContent?.trim() || '',
                        href: node.getAttribute('href') || '',
                    }
                },
            },
            {
                tag: 'span[data-type="link"]',
                getAttrs: (node) => {
                    if (typeof node === 'string') return null
                    return {
                        text: node.getAttribute('data-text') || node.textContent?.trim() || '',
                        href: node.getAttribute('data-href') || '',
                    }
                },
            }
        ]
    },
    renderHTML({HTMLAttributes}) {
        const attrs = mergeAttributes(HTMLAttributes)
        return ['a', {
            href: attrs.href || '',
            target: '_blank',
            rel: 'noopener noreferrer'
        }, attrs.text || attrs.href || '']
    },
    addNodeView() {
        return VueNodeViewRenderer(Component)
    },
    addCommands() {
        return {
            insertLink: (href, text) => ({commands}) => {
                return commands.insertContent({
                    type: 'Link',
                    attrs: {
                        href,
                        text: text || href,
                    }
                })
            },
            setLink: (pos, href, text) => ({commands}) => {
                return commands.updateAttributes(pos, undefined, {href, text: text || href})
            }
        } as any
    },
})

export {
    LinkNode,
}
