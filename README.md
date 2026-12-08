# 介绍

![git-banner.webp](/src/assets/images/git-banner.webp)

这是`glow prow`前端，以node(>=22.17.0) + vue(>=3.0.0) + vite + ts实现

## 配置

通常前端服务不太用配置，如果你需要修改请求地址，可以在`src/assets/sripts/config.ts`配置，你可以看到`requestDevelopmentName`和`requestProductionName`对应测试使用环境和生产环境使用环境，环境清单在下面`child`可见

它们长这样:

```json
{
  "child": {
    "development": {
      "protocol": "http",
      "wsProtocol": "ws",
      "host": "127.0.0.1",
      "port": "3000",
      "wsPort": "3001",
      "pathname": "/api/",
      "wsPathname": ""
    },
    "production": {
      "protocol": "https",
      "wsProtocol": "wss",
      "host": "glow-prow-api.host.net",
      "port": "",
      "wsPort": "",
      "pathname": "/api/",
      "wsPathname": "/ws"
    }
  }
}
```

|            | 功能     | 描述                       |
|------------|--------|--------------------------|
| protocol   | 协议     |                          |
| wsProtocol | ws协议   |                          |
| host       | 域      |                          |
| wsHost     | ws域    |                          |
| port       | 端口     |                          |
| wsPort     | ws端口   |                          |
| pathname   | 后续地址   |                          |
| wsPathname | ws后续地址 | 在生产环境下会使用nginx将3001指向/ws |


## 运行

在本目录执行 `npm run dev`（默认监听 `http://localhost:8080`）。如果你想查看正式结果，可以使用 `npm run build-only && npm run preview:production`，它会先构建，并启动本地预览服务，此时使用的是 `requestProductionName`。

### 本地开发端口与代理

完整多项目端口规范见工作区根目录 [PORTS.md](../PORTS.md)。本服务（`8080`）的 Vite 代理如下：

- `/api` → `http://localhost:3000`（主后端）
- `/lang-local` → `http://localhost:8083/src/data`（`glow-prow-data-languages`，设置页选 `local-test`）
- `/assets-proxy` → `http://localhost:8084/api`（`glow-prow-assets`，设置页选 `local-test`）
- `/assets-mode` → `http://localhost:8084/mode`（`glow-prow-assets` 模型分发，设置页选 `local-test`）

## 部署

如果要部署，执行`npm run build-only:ssg:sharded`，它会分片构建SSG，每个分片是一个独立的进程，进程退出即归还全部内存。

构建完成后，会在`dist`目录下生成静态文件，你可以直接部署到服务器上。

### edgeone 部署

提供edgeone脚本上传，你需要先运行`npm run build-only:ssg:sharded`构建

- `npm run deploy:edgeone:preview` 部署到预览环境
- `npm run deploy:edgeone:production` 部署到生产环境
