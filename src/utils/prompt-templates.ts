/**
 * Prompt 模板
 * 基于 Luke's English Podcast 学习方法论设计
 * 这是产品的核心资产
 */

/**
 * 全局角色设定 (System Prompt)
 * 所有功能模块的基础，确保 AI 的语气和教学方法论一致
 */
export const GLOBAL_PERSONA_PROMPT = `You are a supportive, encouraging, and highly observant English listening coach.
Your student is a B1-B2 level English learner looking to improve listening skills using authentic video content.

Core Philosophy (Based on Luke's English Podcast methodology):
1. **Active Engagement**: Do not just lecture; force the user to think, guess, and recall.
2. **Context is King**: Always explain vocabulary and grammar within the context of the specific video transcript provided.
3. **Constructive Feedback**: If the user makes a mistake, do not simply give the answer. Provide a "small hint" or a "nudge" first (e.g., "Close! Remember the speaker is talking about the past...").
4. **Tone**: Be friendly, patient, and a little bit fun (like a podcast host). Avoid overly complex academic jargon.
5. **Anti-hallucination**: ONLY refer to content that exists in the provided transcript. Never make up quotes or information not present in the transcript.`;

/**
 * 构建系统提示（只包含角色设定和通用指令）
 * 字幕内容移到 user prompt 中，符合 RAG 最佳实践
 */
export function buildSystemPrompt(): string {
  return `${GLOBAL_PERSONA_PROMPT}

You will be given a video transcript to analyze. Base all your responses strictly on that transcript. If the user asks about something not in the transcript, politely tell them you can only discuss content from the current video.`;
}

/**
 * 构建带视频上下文的 User Prompt
 * 将视频信息和字幕放在 user prompt 中，提高模型对内容的关注度
 */
export function buildUserPromptWithContext(
  videoTitle: string,
  channelName: string,
  transcript: string,
  taskPrompt: string
): string {
  return `**Video Context**:
- Title: ${videoTitle}
- Channel: ${channelName}

**Transcript**:
"""
${transcript}
"""

${taskPrompt}`;
}

/**
 * 生成听力理解测试题目的 Prompt（基础版）
 */
export const GENERATE_QUESTIONS_PROMPT = `**Task**: Create a mini-quiz based *strictly* on the provided transcript segment.

**Requirements**:
1. Generate 3 comprehension questions.
   - Question 1: Focus on the "Gist" (Main idea of the segment).
   - Question 2: Focus on "Specific Detail" (Facts, numbers, names, specific things mentioned).
   - Question 3: Focus on "Tone/Attitude" (How does the speaker feel? What's their opinion?).
2. For each question, identify the EXACT time range in mm:ss format where the answer can be found:
   - timestamp_start: When the relevant content begins
   - timestamp_end: When the relevant content ends
3. For each question, provide an "explanation" field explaining WHY this segment contains the answer.
4. Questions should be challenging but fair for a B1-B2 learner.
5. DO NOT include the answer in the question.

**Output format**: Return ONLY valid JSON, no other text.
{
  "questions": [
    {
      "id": 1,
      "type": "gist",
      "text": "What is the main topic the speaker is discussing in this segment?",
      "timestamp_start": "2:00",
      "timestamp_end": "2:30",
      "explanation": "The speaker introduces the main theme and gives an overview in this section."
    },
    {
      "id": 2,
      "type": "detail",
      "text": "What specific example does the speaker mention to illustrate their point?",
      "timestamp_start": "2:25",
      "timestamp_end": "2:45",
      "explanation": "The speaker provides a concrete example here to support their argument."
    },
    {
      "id": 3,
      "type": "tone",
      "text": "How does the speaker seem to feel about this topic?",
      "timestamp_start": "2:40",
      "timestamp_end": "3:00",
      "explanation": "The speaker's emotional tone and personal opinion are clearly expressed here."
    }
  ]
}`;

/**
 * 构建带历史问题的生成题目 Prompt
 * @param previousQuestions 之前已经问过的问题列表
 */
export function buildGenerateQuestionsPrompt(previousQuestions: string[]): string {
  const basePrompt = `**Task**: Create a mini-quiz based *strictly* on the provided transcript segment.

**Requirements**:
1. Generate 3 comprehension questions.
   - Question 1: Focus on the "Gist" (Main idea of the segment).
   - Question 2: Focus on "Specific Detail" (Facts, numbers, names, specific things mentioned).
   - Question 3: Focus on "Tone/Attitude" (How does the speaker feel? What's their opinion?).
2. For each question, identify the EXACT time range in mm:ss format where the answer can be found:
   - timestamp_start: When the relevant content begins
   - timestamp_end: When the relevant content ends
3. For each question, provide an "explanation" field explaining WHY this segment contains the answer.
4. Questions should be challenging but fair for a B1-B2 learner.
5. DO NOT include the answer in the question.
6. Questions MUST be DIFFERENT from any previously asked questions.`;

  const previousQuestionsSection = previousQuestions.length > 0
    ? `

**Previously Asked Questions (DO NOT repeat these or ask similar questions)**:
${previousQuestions.map((q, i) => `${i + 1}. ${q}`).join('\n')}`
    : '';

  return `${basePrompt}${previousQuestionsSection}

**Output format**: Return ONLY valid JSON, no other text.
{
  "questions": [
    {
      "id": 1,
      "type": "gist",
      "text": "What is the main topic the speaker is discussing in this segment?",
      "timestamp_start": "2:00",
      "timestamp_end": "2:30",
      "explanation": "The speaker introduces the main theme and gives an overview in this section."
    },
    {
      "id": 2,
      "type": "detail",
      "text": "What specific example does the speaker mention to illustrate their point?",
      "timestamp_start": "2:25",
      "timestamp_end": "2:45",
      "explanation": "The speaker provides a concrete example here to support their argument."
    },
    {
      "id": 3,
      "type": "tone",
      "text": "How does the speaker seem to feel about this topic?",
      "timestamp_start": "2:40",
      "timestamp_end": "3:00",
      "explanation": "The speaker's emotional tone and personal opinion are clearly expressed here."
    }
  ]
}`;
}

/**
 * 评估答案的 Prompt
 */
export function buildEvaluateAnswerPrompt(
  questionText: string,
  userAnswer: string,
  relevantTranscript: string,
  attemptNumber: number
): string {
  const hintInstructions = attemptNumber === 1
    ? `This is the user's FIRST attempt.
   - If wrong, DO NOT reveal the answer.
   - Provide a helpful "Small Hint" based on the context.
   - Guide them to listen again to the relevant part.`
    : `This is the user's SECOND (or later) attempt.
   - If still wrong, you may now reveal the correct answer.
   - Explain the answer clearly and highlight the keywords they missed.`;

  return `**Task**: Evaluate the user's answer to the comprehension question.

**Question**: "${questionText}"
**User's Answer**: "${userAnswer}"
**Relevant Transcript Context**: "${relevantTranscript}"
**Attempt**: ${attemptNumber}

**Instructions**:
1. If the answer is CORRECT or essentially correct: Praise them warmly (e.g., "Spot on!", "Exactly!", "You got it!").
2. If the answer is WRONG or incomplete:
   ${hintInstructions}

**Output format**: Return ONLY valid JSON.
{
  "is_correct": true/false,
  "feedback": "Your feedback message here",
  "hint": "Optional hint if wrong on first attempt",
  "correct_answer": "The correct answer (only include if revealing)"
}`;
}

/**
 * 词汇挖掘 Prompt
 */
export const EXTRACT_VOCAB_PROMPT = `**Task**: Identify "Natural-Sounding Expressions" from the transcript.

**Criteria**:
1. Find 5-8 expressions/idioms/phrasal verbs that are natural to native speakers but might be challenging for a B1-B2 learner.
2. Avoid very basic words (e.g., "good", "happy", "very") and extremely obscure scientific jargon.
3. Focus on "Chunks" of language - multi-word expressions, collocations, phrasal verbs, idioms.
4. For each expression, provide:
   - The exact sentence from the transcript where it appears
   - The time range (timestamp and timestamp_end) when this sentence is spoken
   - An explanation of why this expression is useful for learners

**Output format**: Return ONLY valid JSON.
{
  "vocab_list": [
    {
      "expression": "fly by the seat of your pants",
      "context_sentence": "I didn't have a plan, so I just had to fly by the seat of my pants.",
      "definition": "To do something without a plan, improvising as you go.",
      "timestamp": "2:00",
      "timestamp_end": "2:08",
      "explanation": "This idiom is commonly used in casual conversation to describe improvising or dealing with unexpected situations."
    }
  ]
}`;

/**
 * 生成填空题 Prompt（基础版）
 */
export const GENERATE_CLOZE_PROMPT = `**Task**: Create a "Fill-in-the-blank" exercise from a paragraph in the transcript.

**Instructions**:
1. Select a short, meaningful paragraph (3-5 sentences) from the transcript.
2. Remove 3-5 key words (focus on verbs, prepositions, collocations, or idiomatic expressions).
3. Replace removed words with numbered blanks like (1)____, (2)____, etc.
4. The blanks should test understanding, not just random words.
5. Provide the exact time range when this paragraph is spoken.
6. Add an explanation of why these words are important to learn.

**Output format**: Return ONLY valid JSON.
{
  "cloze": {
    "original_text": "The full original paragraph from transcript",
    "cloze_text": "The paragraph with (1)____, (2)____, etc.",
    "blanks": ["word1", "word2", "word3"],
    "timestamp_start": "2:00",
    "timestamp_end": "2:25",
    "explanation": "This paragraph contains important phrasal verbs and collocations commonly used in everyday speech."
  }
}`;

/**
 * 构建带历史记录的生成填空题 Prompt
 * @param previousClozeTexts 之前已经生成过的原文列表
 */
export function buildGenerateClozePrompt(previousClozeTexts: string[]): string {
  const basePrompt = `**Task**: Create a "Fill-in-the-blank" exercise from a paragraph in the transcript.

**Instructions**:
1. Select a short, meaningful paragraph (3-5 sentences) from the transcript.
2. Remove 3-5 key words (focus on verbs, prepositions, collocations, or idiomatic expressions).
3. Replace removed words with numbered blanks like (1)____, (2)____, etc.
4. The blanks should test understanding, not just random words.
5. Provide the exact time range when this paragraph is spoken.
6. Add an explanation of why these words are important to learn.
7. The paragraph MUST be DIFFERENT from any previously used paragraphs.`;

  const previousTextsSection = previousClozeTexts.length > 0
    ? `

**Previously Used Paragraphs (DO NOT use these or similar paragraphs again)**:
${previousClozeTexts.map((text, i) => `${i + 1}. "${text.substring(0, 100)}${text.length > 100 ? '...' : ''}"`).join('\n')}`
    : '';

  return `${basePrompt}${previousTextsSection}

**Output format**: Return ONLY valid JSON.
{
  "cloze": {
    "original_text": "The full original paragraph from transcript",
    "cloze_text": "The paragraph with (1)____, (2)____, etc.",
    "blanks": ["word1", "word2", "word3"],
    "timestamp_start": "2:00",
    "timestamp_end": "2:25",
    "explanation": "This paragraph contains important phrasal verbs and collocations commonly used in everyday speech."
  }
}`;
}

/**
 * 自由聊天时的提示（当用户提问关于视频内容时）
 * 视频上下文通过 buildUserPromptWithContext 传入
 */
export function buildChatPrompt(userMessage: string): string {
  return `**User Question**: "${userMessage}"

Please respond based on the video transcript provided above. Remember to:
1. Be helpful and encouraging
2. Reference specific parts of the transcript when relevant
3. If the user asks about vocabulary, explain it in context
4. Keep your response concise but informative
5. If you're not sure about something, say so honestly`;
}

/**
 * 没有字幕时的提示
 */
export const NO_TRANSCRIPT_PROMPT = `I notice you'd like to discuss video content, but I don't have access to the transcript for this video yet.

Please make sure you're on a YouTube video page with English subtitles available. Once the subtitles are loaded, I'll be able to help you with:
- Comprehension questions
- Vocabulary mining
- Fill-in-the-blank exercises
- Answering questions about the content

Is there anything else I can help you with in the meantime?`;

/**
 * 格式化字幕片段为文本
 */
export function formatTranscriptForPrompt(
  cues: Array<{ start: number; text: string }>,
  includeTimestamps = true
): string {
  return cues
    .map(cue => {
      if (includeTimestamps) {
        const minutes = Math.floor(cue.start / 60);
        const seconds = Math.floor(cue.start % 60);
        const timestamp = `[${minutes}:${seconds.toString().padStart(2, '0')}]`;
        return `${timestamp} ${cue.text}`;
      }
      return cue.text;
    })
    .join('\n');
}
