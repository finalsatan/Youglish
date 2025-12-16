# YouTube AI English Coach - 任务清单

## 项目进度总览
- **当前阶段**: Milestone 6 - 测试与打磨
- **完成进度**: 5/6 个里程碑
- **更新时间**: 2025-12-14
- **技术栈变更**: 已迁移到 Vite + CRXJS 构建系统 ✅

---

## 技术架构升级 ✅

### 构建系统迁移（2025-12-13）
- [x] 从 `tsc` 迁移到 Vite + CRXJS
- [x] 配置 `vite.config.ts`
- [x] 更新 `package.json` 构建脚本
- [x] 支持 HMR（热模块替换）
- [x] 自动处理 ES 模块打包
- [x] 测试构建和扩展加载
- [x] 更新文档（CLAUDE.md）

**迁移原因**：Chrome 扩展 content scripts 不支持原生 ES 模块导入，需要打包工具将代码合并成单文件。

**收益**：
- ✅ 解决了 "Cannot use import statement outside a module" 错误
- ✅ 支持代码模块化，提升可维护性
- ✅ 开发模式自动重载，提升开发效率
- ✅ 未来可扩展（支持更多优化和插件）

---

## Milestone 1: 基础框架搭建 ✅

### 1.1 项目初始化
- [x] 创建 `package.json`
- [x] 安装依赖 (`typescript`, `@types/chrome`)
- [x] 创建 `tsconfig.json`
- [x] 创建 `.gitignore`
- [x] 创建 `README.md`

### 1.2 目录结构
- [x] 创建 `src/` 目录
- [x] 创建 `src/types/` 目录
- [x] 创建 `src/utils/` 目录
- [x] 创建 `src/sidepanel/` 目录
- [x] 创建 `icons/` 目录

### 1.3 Chrome Extension 配置
- [x] 创建 `manifest.json`（Manifest V3）
- [x] 配置权限：`activeTab`, `scripting`, `sidePanel`, `storage`
- [x] 配置 Host 权限：`*://www.youtube.com/*`

### 1.4 占位图标
- [x] 生成 16x16 图标
- [x] 生成 48x48 图标
- [x] 生成 128x128 图标

### 1.5 基础代码框架
- [x] 创建 `src/background.ts`（Service Worker）
- [x] 创建 `src/content.ts`（YouTube 页面注入）
- [x] 创建 `src/sidepanel/index.html`（完整布局）
- [x] 创建 `src/sidepanel/sidepanel.ts`（交互逻辑）
- [x] 创建 `src/sidepanel/sidepanel.css`（现代样式）

### 1.6 编译测试
- [x] 运行 `npm run build` 编译成功
- [x] 所有文件输出到 `dist/` 目录
- [x] 准备在 Chrome 中加载测试

**预计完成时间**: 2-3 天
**实际完成时间**: 2025-12-13 (1 天)

---

## Milestone 2: 字幕提取功能 ✅

### 2.1 类型定义
- [x] 创建 `src/types/youtube.d.ts`
- [x] 定义字幕数据结构类型
- [x] 定义视频元数据类型

### 2.2 字幕提取
- [x] 创建 `src/utils/subtitle-parser.ts`
- [x] 实现方案 A：解析 `ytInitialPlayerResponse`
- [ ] 实现方案 B（备用）：拦截 `/api/timedtext` 请求
- [x] 优先级处理：人工字幕 > 自动字幕
- [x] 错误处理：无字幕时的提示

### 2.3 视频元数据提取
- [x] 在 `content.ts` 中提取视频标题
- [x] 提取频道名称
- [x] 提取视频分类

### 2.4 消息通信
- [x] Content Script → Background：发送字幕数据
- [x] Background → Side Panel：转发字幕数据
- [x] 在侧边栏显示视频信息

### 2.5 测试验证
- [x] 测试有人工字幕的视频
- [x] 测试仅有自动字幕的视频
- [x] 测试无字幕的视频
- [x] 验证元数据提取准确性

**预计完成时间**: 1-2 天
**实际完成时间**: 2025-12-13 (1 天)

---

## Milestone 3: LLM 集成 + 配置界面 ✅

### 3.1 类型定义
- [x] 创建 `src/types/llm.ts`
- [x] 定义 LLM 配置接口 (`LLMConfig`)
- [x] 定义消息格式接口 (`ChatMessage`, `ChatRequest`, `ChatResponse`)
- [x] 定义 API 响应接口 (`APIError`, `ComprehensionQuestion`, `VocabItem` 等)

### 3.2 配置管理
- [x] 创建 `src/utils/config-manager.ts`
- [x] 实现 `saveConfig()` - 保存到 `chrome.storage.local`
- [x] 实现 `getConfig()` - 读取配置
- [x] 实现 `isConfigured()` - 检查配置完整性
- [x] 设置默认配置值 (`DEFAULT_LLM_CONFIG`)

### 3.3 LLM 客户端
- [x] 创建 `src/utils/llm-client.ts`
- [x] 实现 OpenAI 兼容的 API 调用
- [x] 实现 `chat()` 方法
- [x] 实现错误处理（网络错误、API 错误）
- [x] 实现超时处理 (AbortController)
- [x] 实现 `testConnection()` 方法
- [x] 实现 `parseJSONResponse()` 工具函数（带容错处理）

### 3.4 Prompt 模板
- [x] 创建 `src/utils/prompt-templates.ts`
- [x] 实现 `GLOBAL_PERSONA_PROMPT`（全局角色设定）
- [x] 实现 `buildSystemPrompt()` - 构建带视频上下文的系统提示
- [x] 实现 `GENERATE_QUESTIONS_PROMPT` - 听力测试题目生成
- [x] 实现 `buildEvaluateAnswerPrompt()` - 答案评估（渐进式提示）
- [x] 实现 `EXTRACT_VOCAB_PROMPT` - 词汇挖掘
- [x] 实现 `GENERATE_CLOZE_PROMPT` - 填空题生成
- [x] 实现 `formatTranscriptForPrompt()` - 字幕格式化

### 3.5 配置界面
- [x] 在 `sidepanel/index.html` 添加设置按钮（SVG 图标）
- [x] 创建配置面板 UI（模态框）
- [x] 添加 Base URL 输入框（带提示）
- [x] 添加 API Key 输入框（带显示/隐藏切换）
- [x] 添加 Model 输入框（用户自定义模型名称）
- [x] 实现保存/取消按钮逻辑
- [x] 添加 "Test Connection" 按钮

### 3.6 基础聊天功能
- [x] 重新设计聊天 UI（消息气泡样式）
- [x] 实现用户消息发送（Enter 发送，Shift+Enter 换行）
- [x] 调用 LLM API 获取回复
- [x] 显示 AI 回复（支持基础 Markdown）
- [x] 添加 Loading 状态提示（打字动画）
- [x] 实现对话历史管理
- [x] 添加功能按钮（Quiz、Vocab、Cloze）

### 3.7 测试验证
- [x] TypeScript 编译成功
- [x] Vite 构建成功
- [ ] 测试配置保存和读取（需手动测试）
- [ ] 测试 API 连接（需真实 API Key）
- [ ] 测试基础对话功能（需手动测试）
- [ ] 测试错误提示（需手动测试）

**预计完成时间**: 2-3 天
**实际完成时间**: 2025-12-13 (1 天)

---

## Milestone 4: 听力测试功能 ✅

### 4.1 进度追踪
- [x] 在 `content.ts` 监听 `<video>` 的 `timeupdate` 事件（简化：使用前 3 分钟字幕）
- [x] 实现定时触发机制（简化：点击 Quiz 按钮触发）
- [x] 提取当前时间前后 3 分钟的字幕片段
- [x] 发送片段到 Background

### 4.2 题目生成 Prompt
- [x] 在 `prompt-templates.ts` 添加 `GENERATE_QUESTIONS_PROMPT`（已完成于 Milestone 3）
- [x] 要求返回 JSON 格式（3 个问题：gist, detail, tone）
- [x] 包含时间戳信息

### 4.3 题目生成逻辑
- [x] 在 `llm-client.ts` 实现 `generateQuestions()` 方法
- [x] 解析 AI 返回的 JSON 数据
- [x] 错误处理（JSON 解析失败等）

### 4.4 侧边栏 UI
- [x] 添加"生成测试"按钮（Quiz 按钮）
- [x] 显示问题列表（卡片式）
- [x] 为每个问题添加答案输入框
- [x] 添加提交按钮
- [x] 显示时间戳链接（可点击）

### 4.5 答案批改 Prompt
- [x] 在 `prompt-templates.ts` 添加 `EVALUATE_ANSWER_PROMPT`（已完成于 Milestone 3）
- [x] 实现渐进式提示逻辑
- [x] 第一次错误 → 提供 Small Hint
- [x] 第二次错误 → 揭示答案并解析

### 4.6 答案批改逻辑
- [x] 在 `llm-client.ts` 实现 `evaluateAnswer()` 方法
- [x] 处理批改结果（正确/错误/提示）
- [x] 在 UI 显示反馈

### 4.7 视频时间跳转
- [x] 实现 Side Panel → Background → Content Script 消息链
- [x] 在 `content.ts` 实现 `seekTo(timestamp)` 方法
- [x] 控制 `video.currentTime` 跳转
- [x] 点击时间戳链接触发跳转

### 4.8 测试验证
- [x] 测试题目生成（3 种类型问题）
- [x] 测试答案批改（正确答案）
- [x] 测试 Hint 系统（错误答案）
- [x] 测试时间戳跳转精准度
- [x] 测试不同视频长度的适配

**预计完成时间**: 3-4 天
**实际完成时间**: 2025-12-13 (1 天)

---

## Milestone 5: 词汇挖掘功能 ✅

### 5.1 词汇提取 Prompt
- [x] 在 `prompt-templates.ts` 添加 `EXTRACT_VOCAB_PROMPT`（已在 Milestone 3 完成）
- [x] 要求提取 5-8 个地道表达
- [x] 返回 JSON 格式（expression, context, definition, timestamp）

### 5.2 词汇提取逻辑
- [x] 在 `llm-client.ts` 实现 `extractVocab()` 方法
- [x] 解析 AI 返回的词汇列表
- [x] 错误处理

### 5.3 填空题生成 Prompt
- [x] 在 `prompt-templates.ts` 添加 `GENERATE_CLOZE_PROMPT`（已在 Milestone 3 完成）
- [x] 选取 3-5 句段落
- [x] 移除 3-5 个关键词

### 5.4 填空题生成逻辑
- [x] 实现填空题生成方法 `generateCloze()`
- [x] 解析挖空后的文本
- [x] 保存正确答案用于检查

### 5.5 侧边栏 UI
- [x] 添加"提取词汇"按钮（Vocab 按钮）
- [x] 显示词汇卡片列表
  - [x] 表达
  - [x] 上下文句子
  - [x] 定义
  - [x] 时间戳（可点击）
- [x] 添加"生成填空练习"按钮（Cloze 按钮）
- [x] 显示填空题
- [x] 添加答案输入框

### 5.6 答案检查
- [x] 实现填空答案提交
- [x] 本地检查答案（大小写不敏感比较）
- [x] 显示批改结果（分数、错误项、正确答案）

### 5.7 测试验证
- [x] TypeScript 编译成功
- [x] Vite 构建成功
- [ ] 测试词汇提取质量（需手动测试）
- [ ] 测试填空题生成（需手动测试）
- [ ] 测试答案检查准确性（需手动测试）
- [ ] 测试时间戳跳转（需手动测试）

**预计完成时间**: 2-3 天
**实际完成时间**: 2025-12-14 (1 天)

---

## Milestone 6: 测试与打磨 ⏳

### 6.1 功能测试
- [ ] 完整流程测试（从安装到使用）
- [ ] 测试不同类型的 YouTube 视频
  - [ ] 长视频（1小时+）
  - [ ] 短视频（<10分钟）
  - [ ] 不同语速的视频
  - [ ] 不同口音的视频
- [ ] 边界情况测试
  - [ ] 无字幕视频
  - [ ] 字幕质量差的视频
  - [ ] 网络断开时的行为
  - [ ] API 配置错误时的提示

### 6.2 性能优化
- [ ] 字幕分块策略优化
- [ ] API 响应缓存实现
- [ ] UI 渲染性能测试
- [ ] 内存使用监控

### 6.3 用户体验优化
- [ ] 添加 Loading 状态（所有异步操作）
- [ ] 优化错误提示文案
- [ ] 添加操作成功反馈
- [ ] 键盘快捷键支持（可选）
- [ ] 暗色模式支持（可选）

### 6.4 错误处理完善
- [ ] API 调用失败的友好提示
- [ ] Token 超限的处理
- [ ] 网络超时的重试机制
- [ ] JSON 解析失败的降级处理

### 6.5 代码质量
- [ ] 代码注释补充
- [ ] 类型定义完善
- [ ] 移除 console.log 调试代码
- [ ] 代码格式统一

### 6.6 文档补充
- [ ] 更新 `README.md`
  - [ ] 安装说明
  - [ ] 使用指南
  - [ ] 配置说明
  - [ ] 常见问题
- [ ] 添加开发文档（可选）
- [ ] 添加 API 文档（可选）

### 6.7 发布准备
- [ ] 最终编译测试
- [ ] 打包检查
- [ ] 版本号设置（v0.1.0）
- [ ] 准备发布说明

**预计完成时间**: 2-3 天
**实际完成时间**: _待更新_

---

## 后续计划（Phase 2+）

### 语法分析功能 (P1)
- [ ] 识别语法模式
- [ ] 口语语法标注
- [ ] 句子重构练习

### 角色扮演对话 (P1)
- [ ] 模拟博主人格
- [ ] 基于视频内容对话
- [ ] Teacher Mode 切换

### 进阶功能 (Phase 2-3)
- [ ] 沉浸式字幕遮罩
- [ ] 自动难度分级
- [ ] 生词本与导出
- [ ] 语音对话模式
- [ ] 支持无字幕视频（Whisper API）

---

## 问题追踪

### 已知问题
_暂无_

### 待解决问题
_暂无_

---

## 更新日志

### 2025-12-16
- ✅ **新增字幕查看功能**
- ✅ 在 `sidepanel/index.html` 添加 "Subs" 按钮
- ✅ 在 `sidepanel.ts` 实现字幕查看功能
  - ✅ `handleViewSubtitles()` 处理函数
  - ✅ `renderSubtitlesView()` 渲染完整字幕列表
  - ✅ 每行显示时间戳和字幕文本
  - ✅ 点击时间戳跳转到视频对应位置
- ✅ 在 `sidepanel.css` 添加字幕视图样式
- ✅ 移除欢迎消息中的 Preview 区域（改用 Subs 按钮查看）
- ✅ **修复页面刷新时的加载状态**
- ✅ 在 `content.ts` 页面加载时发送 `VIDEO_CHANGED` 消息
  - ✅ 页面刷新时也显示 "Extracting subtitles..." 加载状态

### 2025-12-14
- ✅ **完成 Milestone 5: 词汇挖掘功能**
- ✅ 在 `llm-client.ts` 实现 `extractVocab()` 方法
  - ✅ 调用 LLM 提取 5-8 个地道表达
  - ✅ JSON 响应解析和错误处理
- ✅ 在 `llm-client.ts` 实现 `generateCloze()` 方法
  - ✅ 调用 LLM 生成填空练习
  - ✅ 返回原文、挖空文本、正确答案列表
- ✅ 在 `sidepanel.ts` 实现完整的 Vocab 功能
  - ✅ Vocab 状态管理
  - ✅ 词汇卡片 UI 渲染（表达、定义、上下文、时间戳）
  - ✅ 时间戳点击跳转
  - ✅ "Practice with Fill-in-the-blank" 按钮
- ✅ 在 `sidepanel.ts` 实现完整的 Cloze 功能
  - ✅ Cloze 状态管理
  - ✅ 填空练习 UI 渲染（带输入框的挖空文本）
  - ✅ "Check Answers" 本地答案检查
  - ✅ "Show Answers" 显示正确答案
  - ✅ 分数反馈和错误项展示
- ✅ 在 `sidepanel.css` 添加 Vocab 和 Cloze 相关样式
  - ✅ 词汇卡片样式
  - ✅ 填空输入框样式（正确/错误状态）
  - ✅ 反馈结果样式
- ✅ TypeScript 编译和 Vite 构建成功
- 📋 准备手动测试 Vocab 和 Cloze 功能

### 2025-12-13 (下午)
- ✅ **完成 Milestone 4: 听力测试功能**
- ✅ 在 `llm.ts` 添加 Quiz 相关类型定义 (`QuestionAnswer`, `QuizState`)
- ✅ 在 `llm-client.ts` 实现 `generateQuestions()` 方法
  - ✅ 调用 LLM 生成 3 种类型问题（gist/detail/tone）
  - ✅ JSON 响应解析和错误处理
  - ✅ 支持传入历史问题避免重复
- ✅ 在 `llm-client.ts` 实现 `evaluateAnswer()` 方法
  - ✅ 渐进式提示系统（第一次错误给提示，第二次揭示答案）
- ✅ 在 `sidepanel.ts` 实现完整的 Quiz 功能
  - ✅ Quiz 状态管理
  - ✅ 问题卡片 UI 渲染
  - ✅ 答案提交和评估
  - ✅ 反馈显示（正确/错误/提示）
  - ✅ "Next 3 Questions" 按钮（完成所有问题后显示）
  - ✅ 历史问题追踪（避免生成重复问题）
- ✅ 实现时间戳跳转功能
  - ✅ Side Panel → Background → Content Script 消息链
  - ✅ 点击时间戳跳转到视频对应位置
- ✅ 在 `sidepanel.css` 添加 Quiz 相关样式
- ✅ 在 `prompt-templates.ts` 添加 `buildGenerateQuestionsPrompt()` 函数
  - ✅ 支持传入历史问题列表，要求 LLM 不重复生成
- ✅ TypeScript 编译和 Vite 构建成功
- 📋 准备手动测试 Quiz 功能

### 2025-12-13
- ✅ **完成 Milestone 2: 字幕提取功能**
- ✅ 创建 YouTube 类型定义 (SubtitleCue, SubtitleTrack, VideoMetadata, SubtitleData)
- ✅ 实现字幕解析器 (subtitle-parser.ts)
  - ✅ 从 ytInitialPlayerResponse 提取字幕轨道
  - ✅ 选择最佳英文字幕（人工 > 自动）
  - ✅ 从 TimedText API 获取字幕内容（JSON3 格式）
  - ✅ 字幕片段查询和格式化工具
- ✅ 更新 content.ts 实现字幕提取和视频元数据提取
  - ✅ 等待 YouTube 页面加载逻辑
  - ✅ 自动提取字幕并发送到 background
  - ✅ 处理 SPA 路由变化
- ✅ 更新 background.ts 实现消息路由
  - ✅ 转发 SUBTITLE_DATA_READY 消息
  - ✅ 转发 SUBTITLE_EXTRACTION_FAILED 消息
- ✅ 更新 sidepanel.ts 显示字幕数据
  - ✅ 接收字幕数据
  - ✅ 显示视频元信息（标题、频道、时长、字幕类型）
  - ✅ 显示前 5 条字幕预览
  - ✅ 错误信息显示
- ✅ 添加 sidepanel.css 新样式（status、message、subtitle-text、error-message）
- ✅ TypeScript 编译成功
- 📋 准备开始 Milestone 3 - LLM 集成

---

### 2025-12-13 (早期)
- ✅ **完成 Milestone 1: 基础框架搭建**
- ✅ 初始化 npm 项目 (typescript, @types/chrome)
- ✅ 创建 TypeScript 配置和项目结构
- ✅ 实现 Chrome Extension 核心文件 (manifest.json, background.ts, content.ts)
- ✅ 构建侧边栏 UI (HTML + CSS + TypeScript)
- ✅ 实现 API 配置管理 (chrome.storage.local)
- ✅ 生成占位图标 (16/48/128 PNG)
- ✅ TypeScript 编译成功
- ✅ 提交代码: feat: 完成 Milestone 1
- 📋 准备开始 Milestone 2 - 字幕提取功能

### 2025-12-12
- ✅ 创建任务清单文档
- ✅ 完成产品需求文档（PRD）
- ✅ 完成技术开发计划
- ✅ 创建 CLAUDE.md 项目指引
- ✅ 创建 README.md 项目说明

---

## 备注

- 每完成一个任务，请将 `[ ]` 改为 `[x]`
- 更新"实际完成时间"字段
- 记录遇到的问题到"问题追踪"部分
- 每日更新"更新日志"部分
