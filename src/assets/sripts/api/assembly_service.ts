import type {AssemblyListParams, EditAssemblyData, PublishAssemblyData} from '@/assets/types/Assembly';
import {useHttpToken} from "@/assets/sripts/http_util";
import {PaginationParams} from "@/assets/types";
import {createApiBase} from "@/assets/sripts/api/api-util";

/**
 * 配装接口
 */
export function useAssemblyApi() {
    const createHttp = () => useHttpToken()
    const http = createHttp()
    const {handleError, handleResponse} = createApiBase()

    /**
     * 发布组件
     * @param data
     */
    const publishAssembly = async (data: PublishAssemblyData) => {
        try {
            const result = await http.post('assembly/publish', {data})
            return handleResponse(result)
        } catch (error) {
            return handleError(error)
        }
    };

    /**
     * 获取配装列表
     * @param params
     */
    const getAssemblyList = async (params?: AssemblyListParams & PaginationParams) => {
        try {
            const result = await http.get('assembly/list', {params})
            return handleResponse(result)
        } catch (error) {
            return handleError(error)
        }
    };

    /**
     * 获取配装详情
     * @param assemblyUuid
     * @param options
     */
    const getAssemblyItem = async (assemblyUuid: string, options?: {
        password?: string | null,
        force?: boolean
    }) => {
        try {
            const result = await http.get(`assembly/item`, {
                params: {
                    uuid: assemblyUuid,
                    password: options?.password
                },
                data: {
                    force: options?.force
                }
            })
            return handleResponse(result)
        } catch (error) {
            return handleError(error)
        }
    };

    /**
     * 编辑配装
     * @param data
     */
    const editAssembly = async (data: EditAssemblyData) => {
        try {
            const result = await http.post(`assembly/edit`, {data})
            return handleResponse(result)
        } catch (error) {
            return handleError(error)
        }
    };

    /**
     * 删除组件
     * @param assemblyUuid
     */
    const deleteAssembly = async (assemblyUuid: string) => {
        try {
            const result = await http.post(`assembly/delete`, {
                data: {uuid: assemblyUuid}
            })
            return handleResponse(result)
        } catch (error) {
            return handleError(error)
        }
    };

    /**
     * 克隆配装到当前账户
     * @param assemblyUuid 来源配装 UUID
     */
    const cloneAssembly = async (assemblyUuid: string) => {
        try {
            const result = await http.post(`assembly/clone`, {
                data: {uuid: assemblyUuid}
            })
            return handleResponse(result)
        } catch (error) {
            return handleError(error)
        }
    };

    /**
     * 获取组件属性
     */
    const getAssemblyAttr = async (assemblyUuid: string) => {
        try {
            const result = await http.get(`assembly/attr`, {
                params: {
                    uuid: assemblyUuid
                }
            })
            return handleResponse(result)
        } catch (error) {
            return handleError(error)
        }
    };

    /**
     * 编辑组件属性
     */
    const editAssemblyAttr = async (assemblyUuid: string, attrData: any) => {
        try {
            const result = await http.post(`assembly/attr/edit`, {
                data: {
                    uuid: assemblyUuid,
                    ...attrData
                }
            })
            return handleResponse(result)
        } catch (error) {
            return handleError(error)
        }
    };

    /**
     * 获取回收站列表
     */
    const getTrashList = async (params?: PaginationParams) => {
        try {
            const result = await http.get(`assembly/trash`, {params})
            return handleResponse(result)
        } catch (error) {
            return handleError(error)
        }
    };

    /**
     * 恢复组件
     */
    const restoreAssembly = async (assemblyUuid: string) => {
        try {
            const result = await http.post(`assembly/restore`, {
                data: {uuid: assemblyUuid}
            })
            return handleResponse(result)
        } catch (error) {
            return handleError(error)
        }
    };

    /**
     * 获取公开配装作者列表（供配装浏览页作者筛选）
     */
    const getAssemblyAuthors = async (params?: { keyword?: string; limit?: number }) => {
        try {
            const result = await http.get('assembly/authors', {params})
            return handleResponse(result)
        } catch (error) {
            return handleError(error)
        }
    };

    /**
     * 搜索站内用户（公开接口，供转移配装所有权与添加合作创作者）
     */
    const searchAssemblyUsers = async (keyword: string, limit = 15) => {
        try {
            const result = await http.get('users/search', {
                params: {keyword, limit}
            })
            return handleResponse(result)
        } catch (error) {
            return handleError(error)
        }
    };

    /**
     * 转移配装所有权
     */
    const transferAssemblyOwnership = async (uuid: string, targetUserId: string) => {
        try {
            const result = await http.post('assembly/transfer', {
                data: {uuid, targetUserId}
            })
            return handleResponse(result)
        } catch (error) {
            return handleError(error)
        }
    };

    return {
        publishAssembly,
        getAssemblyList,
        getAssemblyAuthors,
        searchAssemblyUsers,
        transferAssemblyOwnership,
        getAssemblyItem,
        editAssembly,
        deleteAssembly,
        cloneAssembly,
        getAssemblyAttr,
        editAssemblyAttr,
        getTrashList,
        restoreAssembly,
    };
}
