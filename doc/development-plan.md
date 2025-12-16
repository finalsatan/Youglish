# YouTube AI English Coach - 开发计划

## 项目概述
基于 Luke's English Podcast 学习理念的 Chrome 浏览器插件，将 YouTube 视频转化为互动式英语私教课。

## 技术栈确认
- **前端**: 原生 TypeScript + HTML + CSS (无框架)
- **构建工具**: **可选** - 早期可直接使用原生 TS + tsc 编译，无需 Vite/Webpack
- **Chrome Extension**: Manifest V3 (最新稳定版)
- **LLM 服务**: 兼容 OpenAI 格式的 API
- **开发阶段**: MVP (P0 功能优先)
- **数据存储**: API 配置存储在 `chrome.storage.local`，其他暂不持久化
- **图标**: 使用占位图标，后期替换
- **API 配置**: 提供配置界面（侧边栏设置面板）

---

## 阶段一：项目基础搭建

### 1.1 项目脚手架（极简方案）
**关键文件**:
- `package.json` - 仅包含必要的依赖
- `tsconfig.json` - TypeScript 编译配置
- `.gitignore` - Git 忽略规则
- `README.md` - 项目说明

**依赖项（最小化）**:
```json
{
  "devDependencies": {
    "typescript": "^5.3.0",
    "@types/chrome": "^0.0.256"
  },
  "scripts": {
    "build": "tsc",
    "watch": "tsc --watch"
  }
}
```

**为什么不用构建工具？**
- Chrome Extension 可以直接加载编译后的 JS 文件
- TypeScript 的 `tsc` 命令足够处理编译
- 减少配置复杂度，更快上手
- 后期如需打包优化，可随时引入 Vite/Webpack

### 1.2 Chrome Extension 核心结构
**关键文件**:
- `manifest.json` - Manifest V3 配置
  - 权限: `activeTab`, `scripting`, `sidePanel`, `storage`
  - Host: `*://www.youtube.com/*`
- `src/background.ts` - Service Worker (后台逻辑)
- `src/content.ts` - Content Script (YouTube 页面注入)
- `src/sidepanel/` - 侧边栏界面目录

### 1.3 目录结构设计（极简版）
```
youglish/
├── src/
│   ├── background.ts           # Service Worker
│   ├── content.ts              # Content Script
│   ├── types/                  # TypeScript 类型定义
│   │   ├── youtube.d.ts       # YouTube 相关类型
│   │   └── llm.d.ts           # LLM API 类型
│   ├── utils/                  # 工具函数
│   │   ├── subtitle-parser.ts # 字幕提取和解析
│   │   ├── llm-client.ts      # LLM API 客户端
│   │   ├── config-manager.ts  # 配置管理
│   │   └── prompt-templates.ts # Prompt 模板
│   └── sidepanel/             # 侧边栏 UI
│       ├── index.html
│       ├── sidepanel.ts
│       └── sidepanel.css
├── dist/                       # tsc 编译输出（gitignore）
│   ├── background.js
│   ├── content.js
│   ├── utils/
│   └── sidepanel/
├── icons/                      # 占位图标（16x16, 48x48, 128x128）
├── manifest.json              # Extension 清单（直接放根目录）
├── package.json
├── tsconfig.json
└── README.md
```

**注意事项**:
- `manifest.json` 直接放在根目录，便于 Chrome 加载
- `dist/` 目录包含编译后的 JS 文件
- HTML/CSS 文件不需要编译，直接使用
- 图标使用简单的占位 PNG 文件

---

## 阶段二：核心功能模块开发 (MVP P0)

### 2.1 智能上下文注入 (Context Prep)
**目标**: 自动提取 YouTube 字幕和视频元数据

#### 实现要点:
1. **字幕提取** (`src/utils/subtitle-parser.ts`)
   - 监听 YouTube 页面加载
   - 方案 A: 拦截 `/api/timedtext` 网络请求
   - 方案 B: 解析 `ytInitialPlayerResponse` 对象
   - 优先提取人工字幕，降级到自动字幕
   - 输出格式: `{ text: string, start: number, duration: number }[]`

2. **视频元数据提取** (`src/content.ts`)
   - 标题: `document.querySelector('h1.ytd-video-primary-info-renderer')`
   - 频道: `ytInitialData.videoDetails.author`
   - 分类: `ytInitialData.videoDetails.category`

3. **LLM 初始化** (`src/utils/llm-client.ts`)
   - 创建 OpenAI 兼容的 API 客户端
   - 支持配置自定义 Base URL
   - 实现对话上下文管理 (System Prompt + 字幕文本)

**关键文件**:
- `src/utils/subtitle-parser.ts`
- `src/utils/llm-client.ts`
- `src/utils/prompt-templates.ts` (全局角色设定 Prompt)

---

### 2.2 听力理解教练 (Comprehension Trainer)
**目标**: 基于当前播放进度生成理解测试题，支持时间戳跳转

#### 实现要点:
1. **进度追踪** (`src/content.ts`)
   - 监听 `<video>` 元素的 `timeupdate` 事件
   - 每 5-10 分钟触发一次测试生成
   - 提取当前时间前后 3 分钟的字幕片段

2. **题目生成** (`src/utils/prompt-templates.ts`)
   - Prompt 设计 (参考 PRD 第 105-132 行)
   - 要求 AI 返回 JSON 格式:
     ```json
     {
       "questions": [
         {
           "id": 1,
           "type": "gist|detail|tone",
           "text": "问题内容",
           "timestamp_start": "4:05"
         }
       ]
     }
     ```

3. **侧边栏交互** (`src/sidepanel/sidepanel.ts`)
   - 显示问题列表
   - 用户输入答案框
   - 提交按钮 → 发送给 LLM 批改
   - 错误时显示 "Small Hint"
   - 时间戳链接 → 调用 Content Script 跳转视频

4. **视频时间跳转** (`src/content.ts`)
   - 接收来自 Sidepanel 的消息
   - 控制 `document.querySelector('video').currentTime = timestamp`

**关键文件**:
- `src/sidepanel/sidepanel.ts` (UI 逻辑)
- `src/utils/prompt-templates.ts` (生成题目 + 批改 Prompt)
- `src/content.ts` (视频控制)

---

### 2.3 词汇挖掘与填空 (Vocab Mining & Cloze)
**目标**: 提取地道表达并生成填空练习

#### 实现要点:
1. **地道表达提取** (`src/utils/prompt-templates.ts`)
   - Prompt 设计 (参考 PRD 第 156-176 行)
   - 返回 JSON 格式:
     ```json
     {
       "vocab_list": [
         {
           "expression": "fly by the seat of your pants",
           "context_sentence": "...",
           "definition": "...",
           "timestamp": "2:00"
         }
       ]
     }
     ```

2. **填空题生成**
   - 选取 3-5 句话的段落
   - 移除 3-5 个关键词 (动词/介词/搭配)
   - 显示为 `____` 占位符

3. **侧边栏展示**
   - 词汇卡片 (表达 + 定义 + 时间戳)
   - 填空练习区域
   - 提交答案 → LLM 检查

**关键文件**:
- `src/utils/prompt-templates.ts` (词汇挖掘 + 填空生成 Prompt)
- `src/sidepanel/sidepanel.ts` (词汇展示逻辑)

---

## 阶段三：UI/UX 实现

### 3.1 侧边栏界面设计
**布局** (`src/sidepanel/index.html`):
```
┌─────────────────────────┐
│ 🎓 YouTube AI Coach     │ (Header)
│ [⚙️ Settings]           │ (设置按钮)
├─────────────────────────┤
│ 📊 Video Info           │
│ • Level: B2             │
│ • Topic: Technology     │
├─────────────────────────┤
│ 💬 Chat / Quiz Area     │ (主内容区)
│                         │
│ [问题/答案/词汇卡片]      │
│                         │
├─────────────────────────┤
│ [Input Box]             │ (输入框)
│ [Send] [Generate Quiz]  │ (操作按钮)
└─────────────────────────┘
```

**配置界面** (点击 ⚙️ 按钮弹出):
```
┌─────────────────────────┐
│ ⚙️ API Configuration    │
├─────────────────────────┤
│ Base URL:               │
│ [https://api.openai...] │
│                         │
│ API Key:                │
│ [sk-...] [👁️]          │
│                         │
│ Model:                  │
│ [gpt-4o-mini ▼]        │
│                         │
│ [Save] [Cancel]         │
└─────────────────────────┘
```

**样式要求** (`src/sidepanel/sidepanel.css`):
- 简洁现代风格
- 卡片式布局 (问题卡片、词汇卡片)
- 时间戳链接高亮可点击
- 响应式设计 (适配不同窗口宽度)
- 配置界面使用模态框或折叠面板

### 3.2 消息流设计
```
Content Script ←→ Background ←→ Side Panel
     ↓                ↓              ↓
  字幕提取        消息路由      UI 渲染
  视频控制        LLM 调用      用户交互
```

**Chrome Message Passing**:
- `chrome.runtime.sendMessage()` - Content → Background
- `chrome.runtime.onMessage.addListener()` - 接收消息
- `chrome.tabs.sendMessage()` - Background → Content

---

## 阶段四：API 集成

### 4.1 LLM 客户端实现 (`src/utils/llm-client.ts`)
```typescript
interface LLMConfig {
  baseURL: string;     // 从 chrome.storage.local 读取
  apiKey: string;      // 从 chrome.storage.local 读取
  model: string;       // 从 chrome.storage.local 读取
}

class LLMClient {
  async chat(messages: Message[]): Promise<string>
  async generateQuestions(transcript: string): Promise<Question[]>
  async evaluateAnswer(question: string, userAnswer: string, context: string): Promise<Feedback>
  async extractVocab(transcript: string): Promise<VocabItem[]>
}
```

### 4.2 配置管理 (`src/utils/config-manager.ts`)
```typescript
class ConfigManager {
  // 保存配置到 chrome.storage.local
  async saveConfig(config: LLMConfig): Promise<void>

  // 读取配置
  async getConfig(): Promise<LLMConfig | null>

  // 检查配置是否完整
  async isConfigured(): Promise<boolean>
}
```

**默认配置**:
```typescript
{
  baseURL: 'https://api.openai.com/v1',
  apiKey: '',  // 用户必须填写
  model: 'gpt-4o-mini'
}
```

### 4.3 Prompt 模板库 (`src/utils/prompt-templates.ts`)
实现 PRD 第 85-246 行的所有 Prompt:
- `GLOBAL_PERSONA_PROMPT` - 全局角色设定
- `GENERATE_QUESTIONS_PROMPT` - 题目生成
- `EVALUATE_ANSWER_PROMPT` - 答案批改
- `EXTRACT_VOCAB_PROMPT` - 词汇挖掘
- `GENERATE_CLOZE_PROMPT` - 填空生成

---

## 阶段五：测试与优化

### 5.1 功能测试清单
- [ ] 字幕提取：测试不同视频 (有/无人工字幕)
- [ ] 元数据提取：验证标题/频道/分类准确性
- [ ] 题目生成：检查 JSON 格式正确性
- [ ] 时间戳跳转：确保视频跳转精准
- [ ] 答案批改：验证 Hint 逻辑
- [ ] 词汇提取：检查表达质量
- [ ] API 错误处理：网络失败、Token 超限等

### 5.2 性能优化
- 字幕分块策略 (避免单次请求过大)
- API 响应缓存 (相同字幕片段不重复请求)
- UI 渲染优化 (虚拟滚动 for 长对话历史)

### 5.3 用户体验优化
- Loading 状态提示
- 错误提示友好化
- 键盘快捷键支持
- 暗色模式支持

---

## 开发里程碑

### Milestone 1: 基础框架 (2-3 天)
- ✅ 项目脚手架搭建
- ✅ Chrome Extension 能加载并显示侧边栏
- ✅ Content Script 能注入到 YouTube 页面

### Milestone 2: 字幕提取 (1-2 天)
- ✅ 实现字幕提取功能
- ✅ 提取视频元数据
- ✅ 在侧边栏显示视频信息

### Milestone 3: LLM 集成 (2-3 天)
- ✅ LLM 客户端实现
- ✅ 配置管理器 + 配置界面
- ✅ Prompt 模板库
- ✅ 基础聊天功能 (用户问 AI 答)

### Milestone 4: 听力测试功能 (3-4 天)
- ✅ 题目生成
- ✅ 答案批改
- ✅ 时间戳跳转
- ✅ Hint 系统

### Milestone 5: 词汇功能 (2-3 天)
- ✅ 词汇提取
- ✅ 填空题生成
- ✅ 词汇卡片展示

### Milestone 6: 测试与打磨 (2-3 天)
- ✅ 完整功能测试
- ✅ UI/UX 优化
- ✅ 错误处理完善
- ✅ 文档补充

---

## 关键技术难点与解决方案

### 难点 1: YouTube 字幕提取稳定性
**风险**: YouTube 频繁改版可能导致抓取失效
**方案**:
- 优先使用 `ytInitialPlayerResponse` (较稳定)
- 备用方案: 拦截 `/api/timedtext` 请求
- 容错处理: 无字幕时提示用户

### 难点 2: Token 成本控制
**风险**: 长视频消耗大量 Token
**方案**:
- 只分析当前播放进度前后 3-5 分钟
- 不进行全片分析
- 实现智能分块策略

### 难点 3: LLM 幻觉问题
**风险**: AI 可能编造视频中没有的内容
**方案**:
- Prompt 强约束: "Strictly based on the provided transcript"
- 要求 AI 返回时间戳 (可验证)
- 答案批改时要求引用原文

### 难点 4: Chrome Extension V3 限制
**挑战**: Service Worker 不支持长期运行
**方案**:
- 使用 `chrome.sidePanel` API (持久化 UI)
- 状态管理在 Side Panel 中进行
- Background 仅做消息路由

---

## 后续扩展方向 (Phase 2+)

### 语法分析功能 (P1)
- 识别语法模式 (Gerunds/Infinitives)
- 口语语法标注 (连读、省略)
- 句子重构练习

### 角色扮演对话 (P1)
- 模拟博主人格
- 基于视频内容对话
- Teacher Mode 切换

### 进阶功能 (Phase 2-3)
- 沉浸式字幕遮罩 (直接在视频字幕上挖空)
- 自动难度分级
- 生词本与导出
- 语音对话模式
- 支持无字幕视频 (Whisper API)

---

## 关键文件清单

| 文件路径 | 功能描述 | 优先级 |
|---------|---------|--------|
| `manifest.json` | Extension 配置 | P0 |
| `src/background.ts` | Service Worker | P0 |
| `src/content.ts` | YouTube 页面注入 | P0 |
| `src/utils/subtitle-parser.ts` | 字幕提取 | P0 |
| `src/utils/llm-client.ts` | LLM API 客户端 | P0 |
| `src/utils/config-manager.ts` | 配置管理 | P0 |
| `src/utils/prompt-templates.ts` | Prompt 模板库 | P0 |
| `src/sidepanel/index.html` | 侧边栏 HTML | P0 |
| `src/sidepanel/sidepanel.ts` | 侧边栏逻辑 | P0 |
| `src/sidepanel/sidepanel.css` | 侧边栏样式 | P0 |
| `src/types/youtube.d.ts` | YouTube 类型定义 | P0 |
| `src/types/llm.d.ts` | LLM API 类型定义 | P0 |
| `tsconfig.json` | TypeScript 配置 | P0 |
| `package.json` | 项目配置 | P0 |

---

## 开始开发步骤

1. **初始化项目**（极简方式）
   ```bash
   npm init -y
   npm install -D typescript @types/chrome
   ```

2. **创建配置文件**
   - `tsconfig.json` - 设置编译选项，输出到 `dist/`
   - `.gitignore` - 忽略 `node_modules/`, `dist/`
   - `manifest.json` - Manifest V3 配置

3. **创建目录结构**
   ```bash
   mkdir -p src/{types,utils,sidepanel} icons
   ```

4. **生成占位图标**
   - 创建简单的 16x16, 48x48, 128x128 PNG 文件
   - 可以使用纯色或简单的字母图标

5. **编写核心代码**（按 Milestone 顺序）
   - Milestone 1: 基础框架
   - Milestone 2: 字幕提取
   - Milestone 3: LLM 集成 + 配置界面
   - Milestone 4: 听力测试
   - Milestone 5: 词汇功能

6. **编译与加载**
   ```bash
   npm run build          # 编译 TypeScript
   # 在 Chrome 中访问 chrome://extensions/
   # 开启"开发者模式"
   # 点击"加载已解压的扩展程序"，选择项目根目录
   ```

7. **开发模式**
   ```bash
   npm run watch          # 监听文件变化，自动编译
   # 修改代码后，在 chrome://extensions/ 点击刷新按钮
   ```

---

## 总结

这是一个功能丰富但架构清晰的项目。MVP 阶段专注于 3 个核心功能:
1. **智能上下文注入** - 自动化字幕提取
2. **听力理解教练** - 互动式测试
3. **词汇挖掘** - 地道表达学习

**技术方案（极简版）**:
- ✅ 原生 TypeScript 开发，无框架依赖
- ✅ 仅用 `tsc` 编译，无需 Vite/Webpack
- ✅ Manifest V3 保证长期兼容性
- ✅ 配置界面存储在 `chrome.storage.local`
- ✅ 占位图标，后期替换

**关键优势**:
- 📦 最小依赖，启动快速
- 🛠️ 配置简单，易于维护
- 🔄 后期可随时引入构建工具优化
- 🎯 聚焦核心功能，快速迭代

开发过程中随时可根据实际情况调整优先级和技术方案。
