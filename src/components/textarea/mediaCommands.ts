import type {Node as ProseMirrorNode} from "@tiptap/pm/model";
import {NodeSelection, TextSelection} from "@tiptap/pm/state";

export type MediaNodeAction = 'moveUp' | 'moveDown' | 'insertEmptyBefore' | 'insertEmptyAfter' | 'delete';

const MEDIA_NODE_NAMES = new Set(['Img', 'Video']);

/**
 * 判断节点是否为媒体节点
 * @param node 待判断的节点
 */
function isMediaNode(node: ProseMirrorNode | null | undefined): boolean {
    return Boolean(node && MEDIA_NODE_NAMES.has(node.type.name));
}

/**
 * 判断块级节点是否以媒体节点结尾
 * @param node 待判断的块级节点
 */
function blockEndsWithMedia(node: ProseMirrorNode | null | undefined): boolean {
    return Boolean(node?.isTextblock && isMediaNode(node.lastChild));
}

/**
 * 插入媒体块：每个媒体独占一个段落，后面各跟一个空段落作为可独立删除的换行
 * 必须复用命令上下文里的 tr 与 dispatch，自行 dispatch 会和命令管理器提交的事务冲突
 * @param props TipTap 命令上下文，包含 editor、tr、dispatch
 * @param nodeName 媒体节点名称
 * @param urls 媒体地址列表
 * @returns 是否插入成功
 */
export function insertMediaBlocks(props: any, nodeName: string, urls: Array<string | null | undefined>): boolean {
    const {editor, tr, dispatch} = props || {};
    if (!editor?.isEditable || !tr) return false;
    const validUrls = urls.map((url) => (url || '').trim()).filter(Boolean);
    if (validUrls.length === 0) return false;

    const schema = tr.doc.type.schema;
    const paragraphType = schema.nodes.paragraph;
    const mediaType = schema.nodes[nodeName];
    if (!paragraphType || !mediaType) return false;
    if (!dispatch) return true;

    // 每个媒体后面都跟一个空段落，保证「媒体、换行、媒体、换行」的节奏一致
    const blocks: ProseMirrorNode[] = [];
    validUrls.forEach((src) => {
        blocks.push(paragraphType.create(null, mediaType.create({src})));
        blocks.push(paragraphType.create());
    });

    if (!tr.selection.empty) {
        tr.deleteSelection();
    }

    const {$from} = tr.selection;
    const isEmptyParagraph =
        $from.depth === 1 &&
        $from.parent.type === paragraphType &&
        $from.parent.content.size === 0;
    // 光标所在空段落是上一个媒体的换行时要保留它，否则连续插入会把换行吞掉
    const isMediaLineBreak = isEmptyParagraph && blockEndsWithMedia(tr.doc.resolve($from.before(1)).nodeBefore);

    let insertPos: number;
    if (isEmptyParagraph && !isMediaLineBreak) {
        const start = $from.before(1);
        tr.replaceWith(start, $from.after(1), blocks);
        insertPos = start;
    } else {
        const afterPos = $from.depth >= 1 ? $from.after(1) : tr.selection.to;
        tr.insert(afterPos, blocks);
        insertPos = afterPos;
    }

    // 光标落在最后一个媒体后面的空段落里
    const blocksSize = blocks.reduce((size, node) => size + node.nodeSize, 0);
    const cursorPos = insertPos + blocksSize - 1;
    tr.setSelection(TextSelection.create(tr.doc, cursorPos)).scrollIntoView();
    return true;
}

/**
 * 判断块级节点是否以媒体节点开头
 * @param node 待判断的块级节点
 */
function blockStartsWithMedia(node: ProseMirrorNode | null | undefined): boolean {
    return Boolean(node?.isTextblock && isMediaNode(node.firstChild));
}

/**
 * 判断块级节点是否为空段落，也就是媒体之间的换行
 * @param node 待判断的块级节点
 */
function isEmptyTextblock(node: ProseMirrorNode | null | undefined): boolean {
    return Boolean(node?.isTextblock && node.content.size === 0);
}

/**
 * 拦截退格：换行只删换行，媒体节点要先选中再删，避免连带误删
 * @param editor TipTap 编辑器实例
 * @returns 是否已处理
 */
export function handleMediaBackspace(editor: any): boolean {
    const state = editor?.state;
    if (!state || !editor?.isEditable) return false;
    const {selection} = state;
    if (!selection.empty) return false;

    const {$from} = selection;
    if (!$from.parent.isTextblock) return false;

    // 光标紧跟在硬换行后，仅删除换行节点
    if ($from.nodeBefore?.type.name === 'hardBreak') {
        const from = $from.pos - $from.nodeBefore.nodeSize;
        editor.view.dispatch(state.tr.delete(from, $from.pos));
        return true;
    }

    // 光标紧跟在媒体后：第一次退格只选中媒体，再按一次才删除
    if (isMediaNode($from.nodeBefore)) {
        const mediaPos = $from.pos - $from.nodeBefore!.nodeSize;
        editor.view.dispatch(state.tr.setSelection(NodeSelection.create(state.doc, mediaPos)));
        return true;
    }

    if ($from.depth < 1 || $from.parentOffset !== 0) return false;
    const beforePos = $from.before($from.depth);
    if (beforePos <= 0) return false;

    const prevBlock = state.doc.resolve(beforePos).nodeBefore;
    const currentIsEmpty = $from.parent.content.size === 0;

    // 光标在媒体前，上一行是空换行：只删掉上一行，媒体原地不动
    if (blockStartsWithMedia($from.parent) && isEmptyTextblock(prevBlock)) {
        const tr = state.tr.delete(beforePos - prevBlock!.nodeSize, beforePos);
        tr.setSelection(TextSelection.create(tr.doc, beforePos - prevBlock!.nodeSize + 1));
        editor.view.dispatch(tr);
        return true;
    }

    if (!blockEndsWithMedia(prevBlock)) return false;

    // 当前为空段落：只删除这个换行，不删除上一块的媒体
    if (currentIsEmpty) {
        const tr = state.tr.delete(beforePos, $from.after($from.depth));
        tr.setSelection(TextSelection.create(tr.doc, beforePos - 1));
        editor.view.dispatch(tr);
        return true;
    }

    // 当前段落非空：合并段落去掉换行，媒体节点保留
    try {
        editor.view.dispatch(state.tr.join(beforePos));
        return true;
    } catch {
        return false;
    }
}

/**
 * 拦截向前删除：删除媒体前后的换行时不连带删除媒体
 * @param editor TipTap 编辑器实例
 * @returns 是否已处理
 */
export function handleMediaDelete(editor: any): boolean {
    const state = editor?.state;
    if (!state || !editor?.isEditable) return false;
    const {selection} = state;
    if (!selection.empty) return false;

    const {$from} = selection;
    if (!$from.parent.isTextblock) return false;

    // 光标紧挨硬换行前，仅删除换行节点
    if ($from.nodeAfter?.type.name === 'hardBreak') {
        editor.view.dispatch(state.tr.delete($from.pos, $from.pos + $from.nodeAfter.nodeSize));
        return true;
    }

    // 光标紧挨媒体前：第一次删除只选中媒体，再按一次才删除
    if (isMediaNode($from.nodeAfter)) {
        editor.view.dispatch(state.tr.setSelection(NodeSelection.create(state.doc, $from.pos)));
        return true;
    }

    if ($from.depth < 1 || $from.parentOffset !== $from.parent.content.size) return false;
    const afterPos = $from.after($from.depth);
    if (afterPos >= state.doc.content.size) return false;

    const nextBlock = state.doc.resolve(afterPos).nodeAfter;
    const currentIsEmpty = $from.parent.content.size === 0;

    // 光标在媒体后，下一行是空换行：只删掉下一行
    if (blockEndsWithMedia($from.parent) && isEmptyTextblock(nextBlock)) {
        editor.view.dispatch(state.tr.delete(afterPos, afterPos + nextBlock!.nodeSize));
        return true;
    }

    if (!blockStartsWithMedia(nextBlock)) return false;

    // 当前为空段落：删除这个换行，光标停在下一块媒体前
    if (currentIsEmpty) {
        const beforePos = $from.before($from.depth);
        const tr = state.tr.delete(beforePos, afterPos);
        tr.setSelection(TextSelection.create(tr.doc, beforePos + 1));
        editor.view.dispatch(tr);
        return true;
    }

    // 当前段落非空：合并段落去掉换行，媒体节点保留
    try {
        editor.view.dispatch(state.tr.join(afterPos));
        return true;
    } catch {
        return false;
    }
}

/**
 * 读取媒体节点所在顶层块级容器的范围与索引
 * @param doc 当前文档节点
 * @param pos 媒体节点位置
 */
function resolveTopLevelBlock(doc: ProseMirrorNode, pos: number) {
    const $pos = doc.resolve(pos);
    if ($pos.depth < 1) return null;
    const index = $pos.index(0);
    return {
        index,
        start: $pos.before(1),
        end: $pos.after(1),
        node: doc.child(index),
    };
}

/**
 * 执行富文本媒体节点的移动、插入空行或删除操作
 * @param editor TipTap 编辑器实例
 * @param getPos 获取当前节点文档位置的回调
 * @param action 要执行的操作
 * @returns 操作是否生效
 */
export function runMediaNodeAction(editor: any, getPos: () => number | undefined, action: MediaNodeAction): boolean {
    if (!editor?.state || !editor?.view || !editor?.isEditable) return false;
    const pos = getPos?.();
    if (typeof pos !== 'number') return false;

    const {state, view} = editor;
    const doc = state.doc;
    const node = doc.nodeAt(pos);
    if (!node) return false;

    if (action === 'delete') {
        view.dispatch(state.tr.delete(pos, pos + node.nodeSize));
        view.focus();
        return true;
    }

    const block = resolveTopLevelBlock(doc, pos);
    if (!block) return false;

    if (action === 'insertEmptyBefore' || action === 'insertEmptyAfter') {
        const paragraph = editor.schema?.nodes?.paragraph?.create();
        if (!paragraph) return false;
        view.dispatch(state.tr.insert(action === 'insertEmptyBefore' ? block.start : block.end, paragraph));
        view.focus();
        return true;
    }

    if (action === 'moveUp') {
        if (block.index <= 0) return false;
        const prevNode = doc.child(block.index - 1);
        const tr = state.tr.delete(block.start, block.end);
        tr.insert(block.start - prevNode.nodeSize, block.node);
        view.dispatch(tr);
        view.focus();
        return true;
    }

    if (action === 'moveDown') {
        const nextIndex = block.index + 1;
        if (nextIndex >= doc.childCount) return false;
        const nextNode = doc.child(nextIndex);
        const tr = state.tr.delete(block.start, block.end);
        tr.insert(block.start + nextNode.nodeSize, block.node);
        view.dispatch(tr);
        view.focus();
        return true;
    }

    return false;
}
