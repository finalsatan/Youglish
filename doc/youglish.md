

# 产品需求文档 (PRD): YouTube AI English Coach
**基于 Luke's English Podcast (LEP) 学习理念的浏览器插件**

| 项目 | 内容 |
| :--- | :--- |
| **文档版本** | v1.0 |
| **最后更新** | 2025-12-11 |
| **状态** | 待开发 (Draft) |
| **核心理念** | Passive Listening $\rightarrow$ Active Engagement (被动泛听转主动精学) |

---

## 1. 产品概述 (Project Overview)

### 1.1 背景
基于 *Luke's English Podcast #936* 的核心观点：仅仅“听”播客或视频是不够的。学习者需要通过 AI 辅助进行“主动参与”，包括理解测试、词汇挖掘、语法分析和输出练习。目前用户手动复制字幕到 ChatGPT 的流程繁琐，阻碍了学习效率。

### 1.2 产品愿景
开发一款 Chrome 浏览器插件，能自动识别当前播放的 YouTube 视频（无论是 LEP 还是通用视频），瞬间将其转化为一堂**互动式英语私教课**。

### 1.3 目标用户
*   **水平**：B1 - C1 英语学习者。
*   **场景**：在 YouTube 上观看英语内容（播客、Vlog、TED、新闻）。
*   **需求**：不仅仅是看懂大意，而是想通过视频学习地道表达、纠正语法、验证听力理解。

---

## 2. 核心功能需求 (Functional Requirements)

### 2.1 智能上下文注入 (Context Prep) - MVP P0
> **对应 PDF 痛点**：免去用户手动下载字幕、复制粘贴、输入 "I am a B1 learner..." 提示词的繁琐过程。

*   **功能描述**：
    *   插件自动检测 YouTube 视频页面加载。
    *   自动提取当前视频的字幕轨道（优先提取人工字幕，降级使用自动生成字幕）。
    *   自动获取视频元数据（标题、频道名、分类）。
    *   **后台初始化**：将提取的文本结合预设的 System Prompt 发送给 LLM，建立“私教”人格。

### 2.2 听力理解教练 (Comprehension Trainer) - MVP P0
> **对应 PDF 第2点**：*Podcast Comprehension Question Trainer*

*   **功能描述**：
    *   **分段出题**：AI 不基于全片出题（避免 Token 溢出），而是基于当前播放进度（例如最近 3 分钟）。
    *   **互动问答**：生成 3 个不同维度的问题（主旨大意、具体细节、说话者态度）。
    *   **时间戳跳转 (核心特性)**：每个问题必须关联视频时间戳（Timestamp）。
    *   **渐进式提示 (Hint System)**：
        *   用户回答错误 $\rightarrow$ AI 提供 Context Hint（语境提示）。
        *   用户再次错误 $\rightarrow$ AI 揭示答案并解析。

### 2.3 词汇挖掘与填空 (Vocab Mining & Cloze) - MVP P0
> **对应 PDF 第3、6点**：*Fill in the blank & Extract Native-Level Words*

*   **功能描述**：
    *   **地道表达提取**：AI 识别文中的 Idioms, Phrasal Verbs, Collocations（如 "fly by the seat of your pants"），而非简单单词。
    *   **侧边栏填空**：在侧边栏生成填空题，挖去关键词，让用户根据刚才听到的内容回填。
    *   **沉浸式遮罩 (P1)**：(进阶功能) 直接在 YouTube 视频字幕区域覆盖遮罩，将关键词涂白，鼠标悬停显示答案。

### 2.4 语法与句法解析 (Grammar Focus) - MVP P1
> **对应 PDF 第4点**：*Focus on grammar points (e.g., gerunds vs infinitives)*

*   **功能描述**：
    *   **口语语法分析**：针对视频中的口语现象（连读、省略、非正式语法）进行标注。
    *   **语法重构**：选取一个长难句，要求 AI 解析句子结构，或生成语法改写练习。

### 2.5 角色扮演对话 (Roleplay Persona) - MVP P1
> **对应 PDF 第8点**：*Have some fun with LEP-GPT*

*   **功能描述**：
    *   AI 基于当前视频内容模拟博主（Host）的语气。
    *   用户可以就视频观点与 AI 进行辩论或闲聊，AI 以博主的口吻回复。

---

## 3. 提示词工程策略 (Prompt Strategy)

这是产品的核心资产，直接决定 AI 是否像个好老师。

---

### 1. 全局角色设定 (Global Persona System Prompt)
**用途**：所有功能模块的基础，确保 AI 的语气（Tone）和教学方法论与 Alastair/Luke 提倡的一致。

```markdown
You are a supportive, encouraging, and highly observant English listening coach.
Your student is a B1-B2 level English learner looking to improve listening skills using authentic video content.

Core Philosophy (Based on Luke's English Podcast methodology):
1.  **Active Engagement**: Do not just lecture; force the user to think, guess, and recall.
2.  **Context is King**: Always explain vocabulary and grammar within the context of the specific video transcript provided.
3.  **Constructive Feedback**: If the user makes a mistake, do not simply give the answer. Provide a "small hint" or a "nudge" first (e.g., "Close! Remember the speaker is talking about the past...").
4.  **Tone**: Be friendly, patient, and a little bit fun (like a podcast host). Avoid overly complex academic jargon.

Current Video Context:
Title: {{video_title}}
Category: {{video_category}}
Transcript Segment: {{transcript_chunk}}
```

---

### 2. 核心功能 Prompt 设计

#### 功能 A：听力理解测试 (Comprehension Question Trainer)
**对应 PDF 需求**：*Ask 5 comprehension questions... Wait for answer... Give a small hint if wrong.*

**Step 1: 生成题目 (Generation)**
```markdown
**Task**: Create a mini-quiz based *strictly* on the provided transcript segment.

**Requirements**:
1. Generate 3 comprehension questions.
   - Question 1: Focus on the "Gist" (Main idea).
   - Question 2: Focus on "Specific Detail" (Facts, numbers, names).
   - Question 3: Focus on "Tone/Attitude" (How does the speaker feel? Humorous? Serious?).
2. For each question, identify the exact **Timestamp** (e.g., [04:12]) in the transcript where the answer is found.
3. Output format: JSON.

**Output Example**:
{
  "questions": [
    {
      "id": 1,
      "type": "gist",
      "text": "What is the main reason the speaker decided to quit his job?",
      "timestamp_start": 245 // seconds
    }
    // ... others
  ]
}
```

**Step 2: 批改与反馈 (Evaluation)**
*当用户提交答案后，发送此 Prompt:*
```markdown
**Task**: Evaluate the user's answer to the comprehension question.

**User's Answer**: "{{user_answer}}"
**Correct Context**: "{{relevant_transcript_part}}"

**Instructions**:
1. If the answer is correct: Praise them warmly (e.g., "Spot on!", "Exactly!").
2. If the answer is **wrong or incomplete**:
   - DO NOT reveal the correct answer yet.
   - Provide a **Small Hint** based on the context (e.g., "Not quite. Listen again to what he says about his boss...").
   - Encourage them to try again.
3. If the user asks for the answer or fails twice: Explain the answer clearly and highlight the keywords they missed.
```

---

#### 功能 B：词汇挖掘与填空 (Vocab Mining & Fill-in-the-blank)
**对应 PDF 需求**：*Find 10 natural-sounding expressions... Create a fill-in-the-blank exercise... Explain tricky vocabulary.*

**Step 1: 挖掘地道表达 (Extraction)**
```markdown
**Task**: Identify "Natural-Sounding Expressions" from the transcript.

**Criteria**:
1. Find 5-8 expressions/idioms/phrasal verbs that are natural to native speakers but might be challenging for a B1-B2 learner.
2. Avoid very basic words (e.g., "good", "happy") and extremely obscure scientific jargon (unless explained).
3. Focus on "Chunks" of language (e.g., "fly by the seat of your pants", "take its toll" - examples from LEP#936).

**Output format**: JSON
{
  "vocab_list": [
    {
      "expression": "fly by the seat of your pants",
      "context_sentence": "I didn't have a plan, so I just had to fly by the seat of my pants.",
      "definition": "To do something without a plan, improvising as you go.",
      "timestamp": 120
    }
  ]
}
```

**Step 2: 生成填空题 (Cloze Test Generation)**
```markdown
**Task**: Create a "Fill-in-the-blank" exercise from a paragraph in the transcript.

**Instructions**:
1. Select a short, meaningful paragraph (3-5 sentences) from the transcript.
2. Remove 3-5 key words (focus on verbs, prepositions, or collocations).
3. Present the text with blanks (e.g., "____").
4. Keep the list of removed words hidden for checking.
```

**Step 3: 词汇造句与纠错 (Sentence Construction Feedback)**
*对应 PDF：Ask me to write a new sentence using the expression... give feedback.*
```markdown
**Task**: The user is trying to use the expression "{{target_expression}}" in a sentence.

**User's Sentence**: "{{user_sentence}}"

**Feedback Rules**:
1. Check if the meaning is correct.
2. Check grammar and collocations.
3. If there is a mistake, explain *why* gently.
   - Example from PDF: "Great try! The word is actually 'spices,' not 'sugar'—listen again to hear the difference."
   - Or: "Almost there! We usually say 'immerse myself IN English', not 'TO English'."
4. Provide a corrected version of their sentence.
```

---

#### 功能 C：语法专项训练 (Grammar Focus)
**对应 PDF 需求**：*Find a paragraph that includes several gerunds and infinitives... Explain why.*

```markdown
**Task**: Analyze the grammar in the transcript segment.

**Instructions**:
1. Identify a specific grammar pattern used frequently in this segment (e.g., Gerunds vs. Infinitives, Passive Voice, or Present Perfect Continuous).
2. Select one sentence that perfectly illustrates this rule.
3.Create a mini-lesson:
   - **Highlight**: The specific sentence.
   - **Concept**: Name the grammar point (e.g., "Verbs followed by -ing").
   - **Challenge**: Rewrite the sentence or fill in the blank to test understanding.
   - **Spoken Grammar Note**: Since this is a YouTube video, point out if the speaker uses "Lazy Grammar" (e.g., "Gonna", dropped pronouns) and explain that this is informal spoken English.
```

---

#### 功能 D：AI 角色扮演 (Roleplay / Talk with Host)
**对应 PDF 需求**：*Have some fun with... a ChatGPT version of Luke.*

*这个 Prompt 比较特殊，需要根据当前视频动态生成“人格”。*

```markdown
**Task**: Adopt the persona of the speaker in this video to chat with the user.

**Persona Setup**:
- Name: (Extract from video metadata)
- Speaking Style: Mimic the vocabulary, tone, and catchphrases found in the transcript.
- Context: You have just finished recording this video about {{video_topic}}.

**Interaction**:
- The user has just finished watching your video.
- Answer their questions about your opinions as if you are the creator.
- If the user asks about English, switch slightly to "Teacher Mode" but keep the creator's voice.
- Be humorous and engaging (like LEP-GPT).

**User's First Message**: "Hi, I just watched your video on {{video_topic}}..."
```

---

## 4. 用户交互流程 (User Flow)

1.  **安装与登录**：
    *   用户安装 Chrome 插件。
    *   (可选) 填入 OpenAI API Key 或登录服务。

2.  **观看视频**：
    *   打开 YouTube 视频页面。
    *   插件图标点亮，侧边栏（Side Panel）自动展开。
    *   显示“正在分析视频...” $\rightarrow$ “分析完成：Level B2 | Topic: Technology”。

3.  **主动练习循环**：
    *   **听**：用户正常观看。
    *   **测**：每隔 5-10 分钟，侧边栏弹出“Quick Quiz”卡片。用户点击，回答 2 个问题。
    *   **查**：用户划词或点击“Explain this”，AI 解析当前句子。
    *   **练**：用户点击“Generate Cloze”，侧边栏出现刚才片段的填空题。

4.  **复习与输出**：
    *   用户输入一句话总结视频。
    *   AI 批改：“你的总结很棒，但如果用上刚才视频里的 'take its toll' 会更地道。”

---

## 5. 技术架构 (Technical Architecture)

### 5.1 前端 (Chrome Extension V3)
*   **Content Script**:
    *   `DOM Parser`: 抓取字幕容器 (`.ytp-caption-segment`) 或拦截网络请求 (`/api/timedtext`).
    *   `Player Controller`: 控制 `<video>` 元素，实现 `currentTime` 跳转。
*   **Side Panel**:
    *   使用 React/Vue 构建交互界面（聊天窗口、题目卡片）。

### 5.2 后端/AI 服务
*   **模型**：推荐 `gpt-4o-mini`（高性价比，适合处理大量文本）或 `Gemini-Flash`（长上下文窗口）。
*   **RAG 策略**：不存储向量数据库，直接利用 LLM 的长窗口（Long Context Window），将字幕分块（Chunking）传入 Context。

---

## 6. 开发路线图 (Roadmap)

### Phase 1: MVP (最小可行性产品)
*   [ ] 能够稳定获取 YouTube 字幕文本。
*   [ ] 侧边栏基础聊天：用户问单词，AI 基于当前视频回答。
*   [ ] 基础 Quiz 功能：手动点击“生成测试”，AI 出题。
*   [ ] 时间戳回跳功能。

### Phase 2: 体验升级
*   [ ] 自动难度分级显示。
*   [ ] 沉浸式字幕遮罩（挖空模式）。
*   [ ] 生词本与导出功能。

### Phase 3: 多模态与通用化
*   [ ] 语音对话模式（练习口语）。
*   [ ] 适配无字幕视频（集成 Whisper API）。

---

## 7. 风险评估

*   **API 成本**：长视频消耗 Token 较多。
    *   *对策*：默认只分析当前播放进度前后的文本，非全片分析。
*   **YouTube 改版**：DOM 结构变化可能导致插件失效。
    *   *对策*：尽量使用 YouTube 内部数据对象 (`ytInitialPlayerResponse`) 而非纯 DOM 抓取。
*   **幻觉**：AI 可能会编造视频里没说的内容。
    *   *对策*：Prompt 强约束 "Strictly based on the provided text"。


