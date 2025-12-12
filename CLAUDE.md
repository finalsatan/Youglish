# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

**YouTube AI English Coach** - A Chrome extension that transforms YouTube videos into interactive English lessons based on Luke's English Podcast learning methodology. Target users are B1-C1 English learners.

**Core Philosophy**: Convert passive listening into active engagement through AI-powered comprehension tests, vocabulary mining, and contextual feedback.

## Tech Stack

- **Language**: TypeScript (no frameworks)
- **Build**: `tsc` compiler only (no webpack/vite)
- **Extension**: Chrome Manifest V3
- **LLM**: OpenAI-compatible API format
- **Storage**: `chrome.storage.local` for API config only

## Development Commands

```bash
# Install dependencies
npm install

# Build (compile TypeScript to dist/)
npm run build

# Watch mode (auto-compile on change)
npm run watch

# Load extension in Chrome
# 1. Open chrome://extensions/
# 2. Enable "Developer mode"
# 3. Click "Load unpacked" and select project root directory
# 4. After code changes, click refresh button in chrome://extensions/
```

## Architecture

### Three-Part Message Flow

```
Content Script ←→ Background (Service Worker) ←→ Side Panel
     ↓                      ↓                        ↓
  字幕提取              消息路由                 UI 渲染
  视频控制              LLM 调用                用户交互
```

- **Content Script** (`src/content.ts`): Injected into YouTube pages, extracts subtitles from `ytInitialPlayerResponse` object, controls video playback via `video.currentTime`
- **Background** (`src/background.ts`): Service Worker that routes messages, cannot run long-term due to MV3 limitations
- **Side Panel** (`src/sidepanel/`): Persistent UI for chat, quizzes, vocab cards, all state managed here

### Subtitle Extraction Strategy

**Primary method**: Parse `ytInitialPlayerResponse.captions` object (more stable)
**Fallback method**: Intercept `/api/timedtext` network requests
**Priority**: Manual captions > Auto-generated captions

Output format: `{ text: string, start: number, duration: number }[]`

### LLM Integration

All AI features use OpenAI-compatible API format with streaming disabled for simplicity. Config stored in `chrome.storage.local`:

```typescript
{
  baseURL: 'https://api.openai.com/v1',  // Customizable
  apiKey: '',                            // User-provided
  model: 'gpt-4o-mini'                   // Default
}
```

**Token cost control**: Only analyze 3-5 minute segments around current playback position, never analyze entire video.

**Anti-hallucination**: All prompts include "Strictly based on the provided transcript" constraint and require timestamp references for verification.

### Prompt Engineering

Prompt templates are the core product asset. Located in `src/utils/prompt-templates.ts`:

1. **GLOBAL_PERSONA_PROMPT**: Sets friendly, patient "English coach" tone (based on Luke's methodology)
2. **GENERATE_QUESTIONS_PROMPT**: Creates 3 types of comprehension questions (gist/detail/tone) with timestamps
3. **EVALUATE_ANSWER_PROMPT**: Provides "small hints" on first error, reveals answer on second error
4. **EXTRACT_VOCAB_PROMPT**: Identifies 5-8 idiomatic expressions (phrasal verbs, collocations, not basic words)
5. **GENERATE_CLOZE_PROMPT**: Removes 3-5 key words from 3-5 sentence paragraphs

All AI responses must return JSON format for parsing.

### Critical Files

- `manifest.json`: Manifest V3 config (root directory for Chrome loading)
- `src/utils/subtitle-parser.ts`: Subtitle extraction logic
- `src/utils/llm-client.ts`: OpenAI-compatible API client
- `src/utils/config-manager.ts`: Chrome storage wrapper for API config
- `src/utils/prompt-templates.ts`: All prompt templates
- `src/types/youtube.d.ts`: YouTube API types
- `src/types/llm.d.ts`: LLM request/response types

## MVP Features (P0)

1. **Context Injection**: Auto-extract YouTube subtitles and video metadata
2. **Comprehension Trainer**: Generate 3 quiz questions per segment with timestamp jump feature
3. **Vocab Mining**: Extract idiomatic expressions with fill-in-the-blank exercises

P1 features (grammar focus, roleplay) are documented but not prioritized.

## Key Constraints

- **No build tools**: Direct `tsc` compilation only, HTML/CSS not processed
- **No persistent state**: Only API config is saved, no learning history or vocab lists (for MVP)
- **Segment-based processing**: Process 3-5 min chunks, not full videos (token cost)
- **Chrome MV3 limits**: Background script cannot maintain long-running state, all state lives in side panel

## Known Technical Challenges

1. **YouTube DOM instability**: YouTube frequently changes class names. Always prefer `ytInitialPlayerResponse` object access over DOM selectors where possible.

2. **Service Worker lifecycle**: MV3 background scripts can terminate anytime. Never store critical state in background, always in side panel or forward immediately.

3. **Timestamp accuracy**: Video `currentTime` is in seconds (float). Subtitle timestamps may be in ms or seconds depending on source. Always normalize to seconds.

4. **JSON parsing robustness**: LLM may return invalid JSON. Always wrap `JSON.parse()` in try-catch and provide fallback UI (show raw text + error message).

## Development Workflow

See `doc/tasks.md` for detailed task checklist across 6 milestones. Current status tracked there.

See `doc/development-plan.md` for complete technical specifications and implementation details.

See `doc/youglish.md` (PRD) for full product requirements and prompt templates.
