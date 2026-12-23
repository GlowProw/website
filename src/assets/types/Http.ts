import {HttpMethod} from "../sripts/http";

/**
 * 请求结构
 */
export interface RequestOptions {
    method?: HttpMethod;
    body?: Record<string, any>;
    data?: Record<string, any>;
    params?: Record<string, any>;
    headers?: Record<string, string>;
    timeout?: number;
    /**
     * 是否允许失败后自动重连，默认允许
     */
    retry?: boolean;
}

/**
 * 请求地址结构
 */
export interface GetUrlOptions {
    protocol: string
    wsProtocol: string
    request: string
    wsRequest: string
    host: string
    wsHost: string
    pathname: string
    wsPathname: string
    port: string
    wsPort: string
    mcpLocation?: string
}

export interface UseHttpOptions {
    withToken?: boolean;
    /**
     * 是否为外部资源请求
     * 不携带内部专属头 x-auth-gp 和 x-token）
     **/
    isExternal?: boolean;
}

export type WebSocketEventMap = {
    open: (event: Event) => void;
    close: (event: CloseEvent) => void;
    error: (event: Event) => void;
    message: (event: MessageEvent) => void;
};
