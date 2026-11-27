# agent-scope-web

「旅问」是 AgentScope Java 旅游多智能体 Demo 的前端入口，使用 Vue 3、TypeScript 和 Vite 构建。页面将用户问题发送给后端，由后端完成意图路由、RAG 知识检索、专家回答和指南整理，并在前端展示回答、路由原因和知识来源。

## 功能特性

- 旅游咨询对话，支持行程、美食、预算和通用四类专家。
- 会话编号本地保存，同一编号用于延续后端会话上下文。
- 内置成都美食、舒缓行程、旅行预算等快捷问题。
- 展示加载、失败、重试和空状态，避免重复提交。
- 使用 `marked` 渲染 Markdown，并通过 `DOMPurify` 清理 HTML。
- 展示路由专家、路由原因、实时信息提醒和知识引用详情。
- 问题长度限制为 2000 个字符，支持 `Ctrl / Cmd + Enter` 发送。
- 使用 Lucide 图标和自定义 CSS 构建响应式旅游咨询工作台。

## 技术栈

| 技术 | 用途 |
| --- | --- |
| Vue 3 | 组件、响应式状态和页面交互 |
| TypeScript | 接口模型与静态类型检查 |
| Vite | 开发服务、环境变量和生产构建 |
| Lucide Vue | 界面图标 |
| marked | Markdown 渲染 |
| DOMPurify | HTML 安全清理 |

## 目录结构

```text
agent-scope-web/
├── src/
│   ├── components/
│   │   ├── KnowledgeSourceCard.vue    # 知识来源折叠卡片
│   │   └── MarkdownContent.vue        # 安全 Markdown 渲染
│   ├── services/
│   │   └── travelApi.ts               # 后端请求与响应校验
│   ├── types/
│   │   └── travel.ts                  # 请求、响应和会话类型
│   ├── App.vue                        # 页面入口与主要交互
│   ├── main.ts                        # Vue 应用挂载
│   └── style.css                      # 全局样式和响应式布局
├── .env.example                       # 本地开发配置示例
├── index.html
├── package.json
├── package-lock.json
├── tsconfig*.json
└── vite.config.ts                     # 开发服务器与 API 代理
```

## 本地运行

建议使用 Node.js 22 LTS 或更高版本。

### 1. 安装依赖

```bash
npm ci
```

### 2. 启动后端

后端默认地址为 `http://localhost:8080`，需要提供接口：

```http
POST /api/travel/chat
Content-Type: application/json
```

后端项目位于 `springboot-collection-jdk21/springboot-ai/springboot-agent-scope/springboot-agent-scope-travel`。数据库、模型服务和启动配置以后端项目文档为准。

### 3. 启动前端

```bash
npm run dev
```

访问 `http://localhost:5173`。Vite 使用固定端口，并将 `/api` 请求代理到后端。

### 4. 生产构建与预览

```bash
npm run build
npm run preview
```

`build` 会先执行 TypeScript 类型检查，再生成 `dist` 目录。预览命令只用于本地检查生产构建，正式部署时应使用 Nginx 等静态服务器，并将 `/api` 反向代理到后端。

## 开发配置

可选地创建 `.env.local`，该文件已被 Git 忽略：

```dotenv
VITE_API_BASE_URL=/api
VITE_API_PROXY_TARGET=http://localhost:8080
```

| 配置 | 说明 |
| --- | --- |
| `VITE_API_BASE_URL` | 浏览器请求后端的 API 前缀，默认 `/api` |
| `VITE_API_PROXY_TARGET` | Vite 开发服务器将 `/api` 代理到的后端地址，默认 `http://localhost:8080` |

`VITE_API_BASE_URL` 会参与生产构建。修改后需要重新执行 `npm run build`。开发代理只作用于 Vite 开发服务器，不会自动配置生产环境反向代理。

## 后端接口约定

### 请求

```json
{
  "sessionId": "travel-demo-001",
  "message": "我和朋友两个人去成都玩三天两夜，请介绍当地美食。"
}
```

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `sessionId` | `string` | 会话编号，仅支持字母、数字、下划线和短横线，最长 100 个字符 |
| `message` | `string` | 用户问题，去除首尾空白后不能为空，最长 2000 个字符 |

### 响应

```json
{
  "sessionId": "travel-demo-001",
  "routedAgent": "FOOD",
  "routeReason": "用户想了解成都三天两夜的美食推荐。",
  "answer": "成都美食可以了解火锅和小吃。[1]",
  "notice": "本指南由本地模型生成，出行前请通过官方渠道核实。",
  "knowledgeSources": [
    {
      "id": "chengdu-food-1",
      "title": "成都美食指南 - 代表性美食",
      "source": "chengdu-food.md",
      "score": 87,
      "content": "可以了解火锅、串串和小吃。"
    }
  ]
}
```

`routedAgent` 支持 `ITINERARY`、`FOOD`、`BUDGET`、`GENERAL`。`score` 是知识相似度百分比，不是概率，也不保证内容一定正确。

前端在发送请求前会校验输入，在接收响应后会检查字段、专家类型和知识来源结构。网络失败、HTTP 错误和响应格式异常都会转换为页面可读的错误信息。

## 常用命令

| 命令 | 说明 |
| --- | --- |
| `npm ci` | 按锁文件安装依赖 |
| `npm run dev` | 启动开发服务器 |
| `npm run type-check` | 检查应用和 Vite 配置的 TypeScript 类型 |
| `npm run build` | 类型检查并生成生产构建 |
| `npm run preview` | 本地预览生产构建 |

## 安全与边界

- 不在仓库中保存真实密钥、数据库密码或 `.env.local`。
- Markdown 内容必须经过 `DOMPurify` 清理后才能使用 `v-html` 渲染。
- 不把后端返回的文本直接当作可信 HTML。
- 当前会话编号保存在浏览器 `localStorage`，不是用户认证方案。
- 当前页面只调用旅游问答接口，不直接访问 MySQL、PostgreSQL 或模型服务。
- 回答来自后端静态知识和本地模型，不保证票价、天气、政策和营业信息实时准确。

更多开发约束见 [AGENTS.md](AGENTS.md)。
