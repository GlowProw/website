import {mergeAttributes, Node, type RawCommands, VueNodeViewRenderer} from "@tiptap/vue-3"
import {TextSelection} from "@tiptap/pm/state"
import Component from "./view.vue";

const LangNode = Node.create({
    name: 'Lang',
    group: 'block',
    content: 'block+',
    addAttributes() {
        return {
            lang: {
                default: 'zh-CN',
                parseHTML: element => element.getAttribute('data-lang'),
                renderHTML: attributes => {
                    if (!attributes.lang) return {}
                    return {'data-lang': attributes.lang}
                }
            },
        }
    },
    parseHTML() {
        return [{
            tag: 'div[data-lang]',
            getAttrs: (node) => {
                if (typeof node === 'string') return null
                return {
                    lang: node.getAttribute('data-lang')
                }
            },
        }]
    },
    renderHTML({HTMLAttributes}) {
        return ['div',
            mergeAttributes(HTMLAttributes, { 'data-type': 'lang' }),
            0
        ]
    },
    addNodeView() {
        return VueNodeViewRenderer(Component)
    },
    addCommands() {
        return {
            insertLang: (options: { lang: string }) => ({commands, editor, state, tr, dispatch}: { commands: any, editor: any, state: any, tr: any, dispatch: any }) => {
                const {selection} = state;
                const {$from, $to, from, to, empty} = selection;

                // 1. 光标已在语言区域内：再次点击同一语言取消（解包），点击其他语言则切换语言
                let langDepth = -1;
                for (let d = $from.depth; d >= 0; d--) {
                    if ($from.node(d).type.name === this.name) {
                        langDepth = d;
                        break;
                    }
                }

                if (langDepth >= 0) {
                    const langNode = $from.node(langDepth);
                    const langPos = $from.before(langDepth);

                    if (langNode.attrs?.lang === options.lang) {
                        if (dispatch) {
                            const nextPos = Math.max(0, from - 1);
                            tr.replaceWith(langPos, langPos + langNode.nodeSize, langNode.content);
                            const clamped = Math.min(nextPos, tr.doc.content.size);
                            tr.setSelection(TextSelection.near(tr.doc.resolve(clamped)));
                            dispatch(tr.scrollIntoView());
                        }
                        return true;
                    }

                    if (dispatch) {
                        tr.setNodeMarkup(langPos, undefined, {
                            ...langNode.attrs,
                            lang: options.lang,
                        });
                        dispatch(tr.scrollIntoView());
                    }
                    return true;
                }

                // 2. 存在文本/内容选区：将框选区域包裹为语言区域
                if (!empty) {
                    const isSameTextblock = $from.parent === $to.parent && $from.parent.isTextblock;
                    const isPartialInBlock = isSameTextblock && ($from.parentOffset > 0 || $to.parentOffset < $to.parent.content.size);

                    if (isPartialInBlock) {
                        if (dispatch) {
                            let targetFrom = from;
                            let targetTo = to;

                            // 先切分选区尾部，避免影响前面偏移量
                            if ($to.parentOffset < $to.parent.content.size) {
                                tr.split(targetTo);
                            }
                            if ($from.parentOffset > 0) {
                                tr.split(targetFrom);
                                targetFrom += 2;
                                targetTo += 2;
                            }

                            const range = tr.doc.resolve(targetFrom).blockRange(tr.doc.resolve(targetTo));
                            if (range) {
                                tr.wrap(range, [{type: this.type, attrs: {lang: options.lang}}]);
                                dispatch(tr.scrollIntoView());
                                return true;
                            }
                        }
                        return true;
                    }

                    return commands.wrapIn(this.name, {lang: options.lang});
                }

                // 3. 普通空光标：插入新的语言区域
                return commands.insertContent({
                    type: this.name,
                    attrs: {
                        lang: options.lang
                    },
                    content: [
                        {
                            type: 'paragraph'
                        }
                    ]
                })
            },
        } as Partial<RawCommands>
    },
})

export {
    LangNode,
}
