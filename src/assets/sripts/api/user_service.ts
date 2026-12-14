import { useHttpToken } from "@/assets/sripts/http_util";
import { PaginationParams } from "@/assets/types";
import { UserSpaceAssemblysQuery } from "@/assets/types/Assembly";
import { UserSpaceTeamupsQuery } from "@/assets/types/Teamup";
import { SigninParams } from "@/assets/types/User.Login";
import { SignupParams } from "@/assets/types/User.Signup";
import { ChangePasswordParams, ForgotPasswordParams, ResetPasswordParams } from "@/assets/types/User";
import { ApiError } from "@/assets/types/Api";
import { CaptchaParams } from "@/assets/types/Captcha";
import { createApiBase } from "@/assets/sripts/api/api-util";
import { getTrustToken } from "@/assets/sripts/two_fa_trust";

export interface AvatarPreset {
    id?: string
    path: string
    url: string
    name: string
}

export interface AvatarResult {
    path: string
    url: string
}

export interface AvatarQuota {
    /**
     * 总额度上限
     */
    total: number
    /**
     * 已使用次数
     */
    used: number
    /**
     * 剩余可用次数
     */
    remaining: number
    /**
     * 冷却周期毫秒数
     */
    cooldownMs: number
    /**
     * 上次上传时间戳
     */
    lastUploadAt: number | null
    /**
     * 下次可更换时间
     */
    nextAvailableAt: string | null
    /**
     * 当前是否还有上传额度
     */
    canUpload?: boolean
}

/**
 * 用户接口
 */
export function useUserApi() {
    const createHttp = () => useHttpToken()
    const http = createHttp()
    const { handleError, handleResponse } = createApiBase()

    /**
     * 用户登录
     */
    const signin = async (data: SigninParams) => {
        try {
            const trustToken = getTrustToken()
            const result = await http.post('user/signin', { data, headers: trustToken ? { 'x-2fa-trust-token': trustToken } : {} })
            return handleResponse(result)
        } catch (error) {
            if (error instanceof ApiError) {
                throw error;
            }
            return handleError(error)
        }
    };

    /**
     * 用户注册
     */
    const signup = async (data: SignupParams) => {
        try {
            const result = await http.post('user/signup', { data })
            return handleResponse(result)
        } catch (error) {
            if (error instanceof ApiError) {
                throw error;
            }
            return handleError(error)
        }
    };

    /**
     * 获取当前用户信息
     */
    const getMe = async () => {
        try {
            const result = await http.get('user/me')
            return handleResponse(result)
        } catch (error) {
            if (error instanceof ApiError) {
                throw error;
            }
            return handleError(error)
        }
    };

    /**
     * 获取当前用户信息
     */
    const updateMeAttr = async (attr: any) => {
        try {
            const result = await http.post('user/me', { data: { attr } })
            return handleResponse(result)
        } catch (error) {
            if (error instanceof ApiError) {
                throw error;
            }
            return handleError(error)
        }
    };

    /**
     * 获取用户信息
     * 公开接口
     */
    const getUserInfo = async (userId?: string) => {
        try {
            const result = await http.get('user/info', {
                params: { id: userId }
            })
            return handleResponse(result)
        } catch (error) {
            if (error instanceof ApiError) {
                throw error;
            }
            return handleError(error)
        }
    };

    /**
     * 获取用户空间资料（受“公开用户空间”开关保护，关闭时非本人返回 403）
     */
    const getSpaceUserInfo = async (userId: string) => {
        try {
            const result = await http.get('user/space/info', {
                params: { id: userId }
            })
            return handleResponse(result)
        } catch (error) {
            if (error instanceof ApiError) {
                throw error;
            }
            return handleError(error)
        }
    };

    /**
     * 修改密码
     * @param data
     */
    const changePassword = async (data: ChangePasswordParams) => {
        try {
            const result = await http.put('user/changePassword', { data })
            return handleResponse(result)
        } catch (error) {
            if (error instanceof ApiError) {
                throw error;
            }
            return handleError(error)
        }
    };

    /**
     * 修改昵称
     * @param alternativeName
     */
    const changeAlternativeName = async (alternativeName: string) => {
        try {
            const result = await http.put('user/changeAlternativeName', {
                data: {
                    username: alternativeName
                }
            })
            return handleResponse(result)
        } catch (error) {
            if (error instanceof ApiError) {
                throw error;
            }
            return handleError(error)
        }
    };

    /**
     * 获取站内用户组队列表
     * @param userId
     * @param params 分页与筛选参数
     */
    const getUserTeamups = async (userId: string, params?: UserSpaceTeamupsQuery) => {
        try {
            const url = `user/space/teamups`;
            const result = await http.get(url, {
                params: { ...params, id: userId }
            })
            return handleResponse(result)
        } catch (error) {
            if (error instanceof ApiError) {
                throw error;
            }
            return handleError(error)
        }
    };

    /**
     * 获取站内用户组队列表
     * @param pagination
     */
    const getMeTeamups = async (pagination?: PaginationParams) => {
        try {
            const url = `user/me/teamups`;
            const result = await http.get(url, {
                params: { ...pagination }
            })
            return handleResponse(result)
        } catch (error) {
            if (error instanceof ApiError) {
                throw error;
            }
            return handleError(error)
        }
    };

    /**
     * 获取站内用户配装列表
     * @param userId
     * @param params 分页与筛选参数
     */
    const getUserAssemblys = async (userId: string, params?: UserSpaceAssemblysQuery) => {
        try {
            const url = `user/space/assemblys`;
            const result = await http.get(url, {
                params: { ...params, id: userId }
            })
            return handleResponse(result)
        } catch (error) {
            if (error instanceof ApiError) {
                throw error;
            }
            return handleError(error)
        }
    };

    /**
     * 获取自己配装列表
     * @param pagination
     */
    const getMeAssemblys = async (pagination?: PaginationParams) => {
        try {
            const url = `user/me/assemblys`;
            const result = await http.get(url, {
                params: { ...pagination }
            })
            return handleResponse(result)
        } catch (error) {
            if (error instanceof ApiError) {
                throw error;
            }
            return handleError(error)
        }
    };

    /**
     * 获取自己指定类型的自定义数据
     * （配装、精通、轮盘、船厂）
     * @param params 查询分类与分页参数
     */
    const getMeCustomData = async (params: { category: string; page?: number; pageSize?: number }) => {
        try {
            const url = `user/me/custom-data`;
            const result = await http.get(url, {
                params
            })
            return handleResponse(result)
        } catch (error) {
            if (error instanceof ApiError) {
                throw error;
            }
            return handleError(error)
        }
    };

    /**
     * 获取自己订单列表（包含订阅赞助记录）
     * @param params 分页与筛选参数
     */
    const getMyOrders = async (params?: { page?: number; pageSize?: number; status?: string; platform?: string; keyword?: string }) => {
        try {
            const url = `user/me/orders`;
            const result = await http.get(url, {
                params: { ...params }
            })
            return handleResponse(result)
        } catch (error) {
            if (error instanceof ApiError) {
                throw error;
            }
            return handleError(error)
        }
    };

    /**
     * 获取用户评论
     * @param pagination
     */
    const getUserComments = async (pagination?: PaginationParams) => {
        try {
            const result = await http.get('user/comments', {
                params: { ...pagination }
            })
            return handleResponse(result)
        } catch (error) {
            if (error instanceof ApiError) {
                throw error;
            }
            return handleError(error)
        }
    };

    /**
     * 获取用户点赞
     */
    const getUserLikes = async (userId?: string, pagination?: PaginationParams) => {
        try {
            const url = userId ? `user/space/likes` : 'user/likes';
            const result = await http.get(url, {
                params: { ...pagination, userId }
            })
            return handleResponse(result)
        } catch (error) {
            if (error instanceof ApiError) {
                throw error;
            }
            return handleError(error)
        }
    };

    /**
     * 激活账户
     */
    const activate = async (data: { username: string, code: string }) => {
        try {
            const result = await http.post('user/activate', { data })
            return handleResponse(result)
        } catch (error) {
            if (error instanceof ApiError) {
                throw error;
            }
            return handleError(error)
        }
    }

    /**
     * 请求更换邮箱验证码
     */
    const requestEmailChangeCode = async (newEmail: string) => {
        try {
            const result = await http.post('user/request-email-change', {
                data: { newEmail }
            })
            return handleResponse(result)
        } catch (error) {
            if (error instanceof ApiError) {
                throw error;
            }
            return handleError(error)
        }
    }

    /**
     * 确认更换邮箱
     */
    const confirmEmailChange = async (newEmail: string, code: string) => {
        try {
            const result = await http.post('user/confirm-email-change', {
                data: { newEmail, code }
            })
            return handleResponse(result)
        } catch (error) {
            if (error instanceof ApiError) {
                throw error;
            }
            return handleError(error)
        }
    }

    /**
     * 重新发送激活邮件
     */
    const resendActivationCode = async (username: string) => {
        try {
            const result = await http.post('user/resend-activation-code', {
                data: { username }
            })
            return handleResponse(result)
        } catch (error) {
            if (error instanceof ApiError) {
                throw error;
            }
            return handleError(error)
        }
    }

    /**
     * 忘记密码 - 发送验证码
     */
    const forgotPassword = async (data: ForgotPasswordParams) => {
        try {
            const result = await http.post('user/forgot-password', {
                data
            })
            return handleResponse(result)
        } catch (error) {
            if (error instanceof ApiError) {
                throw error;
            }
            return handleError(error)
        }
    }

    /**
     * 重置密码 - 确认重置
     */
    const resetPassword = async (data: ResetPasswordParams) => {
        try {
            const result = await http.post('user/reset-password', {
                data
            })
            return handleResponse(result)
        } catch (error) {
            if (error instanceof ApiError) {
                throw error;
            }
            return handleError(error)
        }
    }

    /**
     * 获取支持的第三方登录提供商
     */
    const getOAuthProviders = async () => {
        try {
            const result = await http.get('user/oauth/providers')
            return handleResponse(result)
        } catch (error) {
            if (error instanceof ApiError) throw error;
            return handleError(error)
        }
    }

    /**
     * 获取第三方授权跳转 URL
     */
    const getOAuthUrl = async (platform: string, redirectUrl?: string) => {
        try {
            const result = await http.get(`user/oauth/${platform}/url`, {
                params: { redirectUrl }
            })
            return handleResponse(result)
        } catch (error) {
            if (error instanceof ApiError) throw error;
            return handleError(error)
        }
    }

    /**
     * 处理第三方授权回调
     */
    const oauthCallback = async (platform: string, data: { code: string; state?: string }) => {
        try {
            // 第三方回调 设置 20 秒超时
            const timeout = platform === 'qq' ? 20000 : 20000;
            const trustToken = getTrustToken()
            const result = await http.post(`user/oauth/${platform}/callback`, {
                data,
                timeout,
                headers: trustToken ? { 'x-2fa-trust-token': trustToken } : {}
            })
            return handleResponse(result)
        } catch (error) {
            if (error instanceof ApiError) throw error;
            return handleError(error)
        }
    }

    /**
     * 第三方登录新用户补充注册
     */
    const oauthCompleteSignup = async (data: { oauthTicket: string; username: string; alternativeName?: string; password: string; email: string; captcha: CaptchaParams; language?: string }) => {
        try {
            const result = await http.post('user/oauth/complete-signup', { data })
            return handleResponse(result)
        } catch (error) {
            if (error instanceof ApiError) throw error;
            return handleError(error)
        }
    }

    /**
     * 第三方登录绑定已有账号
     */
    const oauthCompleteBind = async (data: { oauthTicket: string; username: string; password: string; captcha: CaptchaParams }) => {
        try {
            const result = await http.post('user/oauth/complete-bind', { data })
            return handleResponse(result)
        } catch (error) {
            if (error instanceof ApiError) throw error;
            return handleError(error)
        }
    }

    /**
     * 获取当前用户的所有第三方绑定
     */
    const getUserBindings = async () => {
        try {
            const result = await http.get('user/account/bindings')
            return handleResponse(result)
        } catch (error) {
            if (error instanceof ApiError) throw error;
            return handleError(error)
        }
    }

    /**
     * 解绑第三方平台
     */
    const unbindOAuth = async (platform: string) => {
        try {
            const result = await http.post(`user/account/bindings/${platform}/unbind`)
            return handleResponse(result)
        } catch (error) {
            if (error instanceof ApiError) throw error;
            return handleError(error)
        }
    }

    /**
     * 获取已授权的 AI 连接器（MCP）应用列表
     */
    const getAiConnectors = async () => {
        try {
            const result = await http.get('user/account/ai-connectors')
            return handleResponse(result)
        } catch (error) {
            if (error instanceof ApiError) throw error;
            return handleError(error)
        }
    }

    /**
     * 断开指定 AI 连接器应用的授权
     */
    const revokeAiConnector = async (clientId: string) => {
        try {
            const result = await http.post(`user/account/ai-connectors/${encodeURIComponent(clientId)}/revoke`)
            return handleResponse(result)
        } catch (error) {
            if (error instanceof ApiError) throw error;
            return handleError(error)
        }
    }

    /**
     * 获取预设头像列表
     */
    const getAvatarPresets = async (): Promise<AvatarPreset[]> => {
        try {
            const result = await http.get('user/avatar/presets')
            const res = handleResponse(result)

            return (res as any)?.data?.data?.presets || (res as any)?.data?.presets || []
        } catch (error) {
            if (error instanceof ApiError) throw error;
            return handleError(error)
        }
    }

    /**
     * 选择预设头像
     */
    const setPresetAvatar = async (path: string): Promise<AvatarResult> => {
        try {
            const result = await http.post('user/avatar/preset', { data: { path } })
            const res = handleResponse(result)
            return (res as any)?.data?.data || (res as any)?.data || res
        } catch (error) {
            if (error instanceof ApiError) throw error;
            return handleError(error)
        }
    }

    /**
     * 上传自定义头像
     */
    const uploadAvatar = async (file: File): Promise<AvatarResult> => {
        try {
            const formData = new FormData()
            formData.append('file', file)
            const result = await http.post('user/avatar/upload', { data: formData })
            const res = handleResponse(result)
            return (res as any)?.data?.data || (res as any)?.data || res
        } catch (error) {
            if (error instanceof ApiError) throw error;
            return handleError(error)
        }
    }

    /**
     * 获取用户头像上传额度与冷却状态
     */
    const getAvatarQuota = async (): Promise<AvatarQuota> => {
        try {
            const result = await http.get('user/avatar/quota')
            const res = handleResponse(result)
            return (res as any)?.data?.data || (res as any)?.data || res
        } catch (error) {
            if (error instanceof ApiError) throw error;
            return handleError(error)
        }
    }

    /**
     * 删除自定义头像（恢复为默认头像或 Gravatar）
     *
     * @returns {Promise<AvatarResult>} 删除操作结果
     */
    const deleteAvatar = async (): Promise<AvatarResult> => {
        try {
            const result = await http.delete('user/avatar')
            const res = handleResponse(result)
            return (res as any)?.data?.data || (res as any)?.data || res
        } catch (error) {
            if (error instanceof ApiError) throw error;
            return handleError(error)
        }
    }

    /**
     * 2FA：查询启用状态
     */
    const get2faStatus = async () => {
        try {
            const result = await http.get('user/2fa/status')
            return handleResponse(result)
        } catch (error) {
            if (error instanceof ApiError) throw error;
            return handleError(error)
        }
    }

    /**
     * 2FA：启动设置流程（生成 secret + 恢复码）
     */
    const setup2fa = async (password: string, issuer?: string) => {
        try {
            const result = await http.post('user/2fa/setup', { data: { password, issuer } })
            return handleResponse(result)
        } catch (error) {
            if (error instanceof ApiError) throw error;
            return handleError(error)
        }
    }

    /**
     * 2FA：校验 TOTP 并启用
     */
    const verify2fa = async (setupToken: string, code: string) => {
        try {
            const result = await http.post('user/2fa/verify', { data: { setupToken, code } })
            return handleResponse(result)
        } catch (error) {
            if (error instanceof ApiError) throw error;
            return handleError(error)
        }
    }

    /**
     * 2FA：禁用
     */
    const disable2fa = async (password: string, recoveryCode?: string) => {
        try {
            const result = await http.post('user/2fa/disable', { data: { password, recoveryCode } })
            return handleResponse(result)
        } catch (error) {
            if (error instanceof ApiError) throw error;
            return handleError(error)
        }
    }

    /**
     * 2FA：重新生成恢复码
     */
    const regenerateRecoveryCodes = async (password: string) => {
        try {
            const result = await http.post('user/2fa/recovery/regenerate', { data: { password } })
            return handleResponse(result)
        } catch (error) {
            if (error instanceof ApiError) throw error;
            return handleError(error)
        }
    }

    /**
     * 登出：通知服务端吊销当前会话
     * 本地登录态由调用方清理，这里失败也不抛出，避免卡住退出流程
     */
    const signout = async () => {
        try {
            const result = await http.post('user/logout')
            return handleResponse(result)
        } catch (error) {
            return {success: 0, code: 'user.signout.failed'}
        }
    }

    /**
     * 2FA：登录场景完成验证（不需要 token）
     */
    const loginVerify2fa = async (loginToken: string, code: string, client?: string, trustDevice?: boolean) => {
        try {
            const result = await http.post('user/2fa/login-verify', { data: { loginToken, code, client, trustDevice } })
            return handleResponse(result)
        } catch (error) {
            if (error instanceof ApiError) throw error;
            return handleError(error)
        }
    }

    /**
     * 2FA：首次登录强制设置并完成验证登录
     */
    const enforceVerify2fa = async (setupToken: string, code: string, client?: string, trustDevice?: boolean) => {
        try {
            const result = await http.post('user/2fa/enforce-verify', { data: { setupToken, code, client, trustDevice } })
            return handleResponse(result)
        } catch (error) {
            if (error instanceof ApiError) throw error;
            return handleError(error)
        }
    }

    /**
     * 公开站内用户搜索
     */
    const searchUsers = async (keyword: string, limit = 10) => {
        try {
            const result = await http.get('user/search', { params: { keyword, limit } })
            return handleResponse(result)
        } catch (error) {
            return handleError(error)
        }
    }

    return {
        signin,
        signout,
        signup,
        searchUsers,
        getMe,
        updateMeAttr,
        getUserInfo,
        getSpaceUserInfo,
        changePassword,
        changeAlternativeName,
        getUserTeamups,
        getMeTeamups,
        getUserAssemblys,
        getMeAssemblys,
        getMeCustomData,
        getMyOrders,
        getUserComments,
        getUserLikes,
        activate,
        requestEmailChangeCode,
        confirmEmailChange,
        resendActivationCode,
        forgotPassword,
        resetPassword,
        getOAuthProviders,
        getOAuthUrl,
        oauthCallback,
        oauthCompleteSignup,
        oauthCompleteBind,
        getUserBindings,
        unbindOAuth,
        getAiConnectors,
        revokeAiConnector,
        getAvatarPresets,
        setPresetAvatar,
        uploadAvatar,
        getAvatarQuota,
        deleteAvatar,
        get2faStatus,
        setup2fa,
        verify2fa,
        disable2fa,
        regenerateRecoveryCodes,
        loginVerify2fa,
        enforceVerify2fa,
        getUserSessions: async () => {
            try {
                const result = await http.get('user/sessions')
                return handleResponse(result)
            } catch (error) {
                if (error instanceof ApiError) throw error;
                return handleError(error)
            }
        },
        revokeOtherSessions: async () => {
            try {
                const result = await http.post('user/sessions/revoke-others', {})
                return handleResponse(result)
            } catch (error) {
                if (error instanceof ApiError) throw error;
                return handleError(error)
            }
        },
        revokeUserSession: async (sessionId: string) => {
            try {
                const result = await http.delete(`user/sessions/${sessionId}`)
                return handleResponse(result)
            } catch (error) {
                if (error instanceof ApiError) throw error;
                return handleError(error)
            }
        },
    };
}
