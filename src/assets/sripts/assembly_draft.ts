import {StorageIntermediateTransfer, StorageIntermediateTransferSaveType} from './storage_assembly';

/**
 * 配装草稿类型：create 为新建发布草稿，edit 为已有配装编辑草稿
 */
export type AssemblyDraftType = 'create' | 'edit';

/**
 * 配装草稿记录（包含元信息与完整快照内容）
 */
export type AssemblyDraftRecord = Record<string, any> & {
    /** 草稿唯一标识 */
    id: string;
    /** 草稿名称 */
    name: string;
    /** 草稿类型 */
    draftType: AssemblyDraftType;
    /** 编辑草稿关联的线上配装 UUID */
    targetUuid: string;
    /** 编辑草稿关联的线上配装名称（保存时快照） */
    targetName: string;
    /** 是否为快速/自动草稿 */
    isQuick: boolean;
    /** 创建时间（毫秒时间戳） */
    createdAt: number;
    /** 最近编辑时间（毫秒时间戳） */
    updatedAt: number;
};

/** 草稿快照中需要参与一致性比对的内容字段 */
export interface AssemblyDraftComparable {
    name: string;
    description: string;
    tags: string[];
    assembly: { visibility: string; attr: Record<string, any> };
    wheel: { visibility: string; attr: Record<string, any> };
    warehouse: { visibility: string; attr: Record<string, any> };
    mastery: { visibility: string; attr: Record<string, any> };
    assemblyData: any;
    wheelData: any;
    warehouseData: any;
    masteryData: any;
}

const transfer = new StorageIntermediateTransfer();
const QUICK_DRAFT_PREFIX = 'quickArchiving';
const DRAFT_OPTIONS = {
    saveType: StorageIntermediateTransferSaveType.Draft,
    category: 'assembly' as const
};

/**
 * 获取指定草稿类型对应的快速草稿标识
 *
 * @param draftType 草稿类型
 * @param targetUuid 编辑草稿关联的配装 UUID
 */
export const getQuickDraftId = (draftType: AssemblyDraftType, targetUuid?: string): string => {
    if (draftType === 'edit') {
        return `${QUICK_DRAFT_PREFIX}:${targetUuid || ''}`;
    }
    return QUICK_DRAFT_PREFIX;
};

/**
 * 判断草稿标识是否为快速草稿
 *
 * @param id 草稿标识
 */
export const isQuickDraftId = (id?: string): boolean => {
    if (!id) return false;
    return id === QUICK_DRAFT_PREFIX || id.startsWith(`${QUICK_DRAFT_PREFIX}:`);
};

/**
 * 解析草稿类型，旧版无类型草稿统一视为新建发布草稿
 *
 * @param payload 草稿载荷
 */
export const resolveDraftType = (payload: any): AssemblyDraftType => {
    return payload?.draftType === 'edit' ? 'edit' : 'create';
};

/**
 * 将草稿载荷归一化为统一的草稿记录结构
 *
 * @param raw 原始存储项（含 id）
 * @param fallbackTime 存储层兜底时间戳（旧草稿无创建/编辑时间时使用）
 */
const normalizeDraftRecord = (raw: any, fallbackTime: number): AssemblyDraftRecord => {
    const {id: rawId, ...payload} = raw || {};
    const id = String(rawId || '');
    const draftType = resolveDraftType(payload);
    const publishData = payload.publishData && typeof payload.publishData === 'object' ? payload.publishData : null;
    const targetUuid = draftType === 'edit' ? String(payload.targetUuid || payload.uuid || '') : '';
    const targetName = draftType === 'edit' ? String(payload.targetName || publishData?.name || payload.name || '') : '';
    const name = String(payload.name || publishData?.name || '').trim();
    const createdAt = Number(payload.createdAt) || Number(payload.updatedAt) || fallbackTime || 0;
    const updatedAt = Number(payload.updatedAt) || Number(payload.createdAt) || fallbackTime || 0;

    return {
        ...payload,
        id,
        name,
        draftType,
        targetUuid,
        targetName,
        isQuick: isQuickDraftId(id),
        createdAt,
        updatedAt,
    };
};

/**
 * 读取全部配装草稿，并按最近编辑时间倒序排列
 */
export const listAssemblyDrafts = (): AssemblyDraftRecord[] => {
    const result: any = transfer.gets(DRAFT_OPTIONS);
    if (result?.code !== 0 || !Array.isArray(result.data)) return [];
    const fallbackTime = Number(result.time) || 0;
    return result.data
        .map((raw: any) => normalizeDraftRecord(raw, fallbackTime))
        .sort((a: AssemblyDraftRecord, b: AssemblyDraftRecord) => b.updatedAt - a.updatedAt);
};

/**
 * 按标识读取单条草稿
 *
 * @param id 草稿标识
 */
export const getAssemblyDraft = (id: string): AssemblyDraftRecord | null => {
    if (!id) return null;
    return listAssemblyDrafts().find(item => item.id === id) || null;
};

/**
 * 保存草稿快照并维护创建/编辑时间与类型元信息
 *
 * @param id 草稿标识
 * @param payload 草稿内容快照
 * @param meta 草稿类型与关联配装信息
 */
export const saveAssemblyDraft = (
    id: string,
    payload: Record<string, any>,
    meta: { draftType: AssemblyDraftType; targetUuid?: string; targetName?: string }
): { code: number; uid?: string } => {
    const existing = getAssemblyDraft(id);
    const now = Date.now();
    const {
        id: _dropId,
        draftVersion: _dropVersion,
        createdAt: _dropCreatedAt,
        updatedAt: _dropUpdatedAt,
        ...rest
    } = payload || {};

    const record = {
        ...rest,
        draftVersion: 2,
        draftType: meta.draftType,
        targetUuid: meta.draftType === 'edit' ? String(meta.targetUuid || '') : '',
        targetName: meta.draftType === 'edit' ? String(meta.targetName || '') : '',
        createdAt: existing?.createdAt || now,
        updatedAt: now,
    };

    return transfer.update(record, {
        ...DRAFT_OPTIONS,
        uid: id,
    });
};

/**
 * 删除指定草稿
 *
 * @param id 草稿标识
 */
export const deleteAssemblyDraft = (id: string): boolean => {
    if (!id) return false;
    return transfer.delete(id, DRAFT_OPTIONS);
};

/**
 * 判断草稿是否属于当前工坊上下文
 *
 * @param record 草稿记录
 * @param context 当前上下文类型与目标配装
 */
export const draftMatchesContext = (
    record: AssemblyDraftRecord,
    context: { draftType: AssemblyDraftType; targetUuid?: string }
): boolean => {
    if (context.draftType === 'edit') {
        return record.draftType === 'edit' && record.targetUuid === String(context.targetUuid || '');
    }
    return record.draftType === 'create';
};

/**
 * 提取标签纯文本字符串
 *
 * @param tag 原始标签项
 */
const extractTagString = (tag: any): string => {
    if (typeof tag === 'string') return tag.trim();
    if (tag && typeof tag === 'object') {
        const val = tag.value ?? tag.raw ?? tag.label ?? tag.title ?? '';
        return typeof val === 'string' ? val.trim() : String(val).trim();
    }
    return '';
};

/**
 * 解包形如 { data, attr, visibility } 的分区包装结构
 *
 * @param section 分区原始数据
 */
export const unwrapDraftSection = (section: any): any => {
    if (!section || typeof section !== 'object' || Array.isArray(section)) return section;
    const looksLikeWrapper = ('data' in section) && (('attr' in section) || ('visibility' in section));
    return looksLikeWrapper ? section.data : section;
};

/**
 * 归一化分区属性对象
 *
 * @param attr 属性对象
 */
const pickAttr = (attr: any): Record<string, any> => {
    return attr && typeof attr === 'object' && !Array.isArray(attr) ? attr : {};
};

/**
 * 归一化分区发布设置（可见性与属性）
 *
 * @param section 分区对象
 */
const pickSectionSetting = (section: any): { visibility: string; attr: Record<string, any> } => {
    if (!section || typeof section !== 'object' || Array.isArray(section)) {
        return {visibility: '', attr: {}};
    }
    return {
        visibility: String(section.visibility ?? ''),
        attr: pickAttr(section.attr),
    };
};

/**
 * 构建用于本地草稿与线上数据比对的标准化结构
 *
 * @param source 草稿载荷或工坊实时快照
 */
export const buildDraftComparable = (source: any): AssemblyDraftComparable => {
    const publish = source?.publishData && typeof source.publishData === 'object' ? source.publishData : {};
    const name = String(publish.name ?? source?.name ?? '').trim();
    const description = String(publish.description ?? source?.description ?? '');
    const rawTags = publish.assembly?.tags ?? source?.tags ?? [];
    const tags = Array.isArray(rawTags) ? rawTags.map(extractTagString).filter(Boolean) : [];

    return {
        name,
        description,
        tags,
        assembly: {
            visibility: String(publish.assembly?.visibility ?? source?.visibility ?? 'publicly'),
            attr: pickAttr(publish.assembly?.attr ?? source?.attr),
        },
        wheel: pickSectionSetting(publish.wheel ?? source?.wheel),
        warehouse: pickSectionSetting(publish.warehouse ?? source?.warehouse),
        mastery: pickSectionSetting(publish.mastery ?? source?.mastery),
        assemblyData: unwrapDraftSection(source?.assembly),
        wheelData: unwrapDraftSection(source?.wheel),
        warehouseData: unwrapDraftSection(source?.warehouse),
        masteryData: unwrapDraftSection(source?.mastery),
    };
};

/**
 * 判断值是否为空（null、undefined、空串、空数组、空对象）
 *
 * @param value 待判断值
 */
const isEmptyValue = (value: any): boolean => {
    if (value === null || value === undefined || value === '') return true;
    if (Array.isArray(value)) return value.length === 0;
    if (typeof value === 'object') return Object.keys(value).length === 0;
    return false;
};

/**
 * 宽松深度比较：忽略对象键顺序与空值形态差异，数组保持顺序敏感
 *
 * @param a 值 A
 * @param b 值 B
 */
const isDeepEqualLoose = (a: any, b: any): boolean => {
    if (a === b) return true;

    const aEmpty = isEmptyValue(a);
    const bEmpty = isEmptyValue(b);
    if (aEmpty && bEmpty) return true;
    if (aEmpty || bEmpty) return false;

    if (Array.isArray(a) || Array.isArray(b)) {
        if (!Array.isArray(a) || !Array.isArray(b) || a.length !== b.length) return false;
        return a.every((item, index) => isDeepEqualLoose(item, b[index]));
    }

    if (typeof a === 'object' && typeof b === 'object') {
        const keys = new Set([...Object.keys(a), ...Object.keys(b)]);
        for (const key of keys) {
            if (!isDeepEqualLoose(a[key], b[key])) return false;
        }
        return true;
    }

    return false;
};

/**
 * 判断草稿内容与工坊实时快照是否一致
 *
 * @param draft 本地草稿载荷
 * @param snapshot 工坊实时快照
 */
export const isDraftContentEqual = (draft: any, snapshot: any): boolean => {
    return isDeepEqualLoose(buildDraftComparable(draft), buildDraftComparable(snapshot));
};
