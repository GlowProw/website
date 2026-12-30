/**
 * 帝国技能 (Empire Skill) 相关类型定义
 */

/**
 * 帝国技能加点方案存储数据
 * 与分享码 payload {v,p} 语义一致，使用可读字段名持久化
 */
export interface EmpireSavedBuild {
    id: string;
    name: string;
    // 已投入的总技能点数
    points: number;
    // 已激活节点数
    nodes: number;
    // 分享码
    code: string;
    createdAt: number;
    updatedAt: number;
}
