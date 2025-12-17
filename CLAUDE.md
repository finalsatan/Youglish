# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

**YouTube AI English Coach** - A Chrome extension that transforms YouTube videos into interactive English lessons based on Luke's English Podcast learning methodology. Target users are B1-C1 English learners.

**Core Philosophy**: Convert passive listening into active engagement through AI-powered comprehension tests, vocabulary mining, and contextual feedback.

## Tech Stack

- **Language**: TypeScript (no frameworks)
- **Build System**:
  - **Vite**: Modern build tool with HMR support
  - **CRXJS**: Vite plugin for Chrome extensions (auto-handles module bundling)
  - **TypeScript**: Type checking and compilation
  - **Philosophy**: Modern tooling for best developer experience
- **Extension**: Chrome Manifest V3
- **LLM**: OpenAI-compatible API format
- **Storage**: `chrome.storage.local` for API config only

## Development Commands

```bash
# Install dependencies
npm install

# Development mode (with Hot Module Reload)
npm run dev
# → Vite starts dev server
# → Extension auto-reloads on code changes
# → Open chrome://extensions/ and load the 'dist/' directory

# Build for production
npm run build
# → Optimized build in dist/

# Preview production build
npm run preview

# Type check only
npm run type-check

# Load extension in Chrome
# 1. Open chrome://extensions/
# 2. Enable "Developer mode"
# 3. Click "Load unpacked" and select 'dist/' directory (not root!)
# 4. In dev mode, extension auto-reloads on save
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

**Primary method**: InnerTube API (`/youtubei/v1/player`) with Android client context (more reliable)
**Fallback method**: Parse `ytInitialPlayerResponse.captions` object from page
**Priority**: Manual captions > Auto-generated captions

**Implementation notes**:
- Uses InnerTube API with Android client identity (same approach as youtube-transcript-api Python library)
- Extracts `INNERTUBE_API_KEY` from page scripts for API authentication
- Supports both new (`name.runs[0].text`) and legacy (`name.simpleText`) caption track formats
- Prefers XML format for subtitle content (more stable than JSON3)
- Falls back to JSON3 format if XML parsing fails
- Detects PoToken requirements (`&exp=xpe` in URL) and reports clear error
- Handle YouTube SPA routing with `MutationObserver` on document to detect URL changes

Output format: `SubtitleCue[] = { text: string, start: number, duration: number }[]`

### LLM Integration

All AI features use OpenAI-compatible API format with streaming disabled for simplicity. Config stored in `chrome.storage.local`:

```typescript
{
  baseURL: 'https://api.openai.com/v1',  // Customizable
  apiKey: '',                            // User-provided
  model: 'gpt-4o-mini'                   // Default
}
```

**Token handling**: All LLM features (Quiz, Vocab, Cloze, Chat) use the complete video transcript for better context and accuracy. For long videos (>30 min), this increases token consumption but improves generation quality.

**Anti-hallucination**: All prompts include "Strictly based on the provided transcript" constraint and require timestamp references for verification.

### Prompt Engineering

Prompt templates are the core product asset. Located in `src/utils/prompt-templates.ts`:

1. **GLOBAL_PERSONA_PROMPT**: Sets friendly, patient "English coach" tone (based on Luke's methodology)
2. **GENERATE_QUESTIONS_PROMPT**: Creates 3 types of comprehension questions (gist/detail/tone) with timestamp ranges and explanations
3. **EVALUATE_ANSWER_PROMPT**: Provides "small hints" on first error, reveals answer on second error
4. **EXTRACT_VOCAB_PROMPT**: Identifies 5-8 idiomatic expressions (phrasal verbs, collocations, not basic words) with timestamp ranges and explanations
5. **GENERATE_CLOZE_PROMPT**: Removes 3-5 key words from 3-5 sentence paragraphs with timestamp ranges and explanations

All AI responses must return JSON format for parsing. Each response includes:
- `timestamp_start` / `timestamp_end`: Time range in mm:ss format (e.g., "2:30 - 2:45")
- `explanation`: Why this segment/expression is relevant (shown after answer reveal)

### Critical Files

- `manifest.json`: Manifest V3 config (root directory for Chrome loading, not in src/)
- `src/types/youtube.d.ts`: YouTube API types (`SubtitleCue`, `SubtitleTrack`, `VideoMetadata`, `SubtitleData`, `CaptionTrackRaw`, `InnerTubeResponse`)
- `src/types/llm.ts`: LLM types (`LLMConfig`, `ChatMessage`, `ChatRequest`, `ChatResponse`, `ComprehensionQuestion`, `VocabItem`, `ClozeTest` - all with timestamp ranges and explanations)
- `src/utils/subtitle-parser.ts`: Subtitle extraction logic with InnerTube API support
- `src/utils/llm-client.ts`: OpenAI-compatible API client with timeout, error handling, and debug logging (prints all LLM requests/responses to console)
- `src/utils/config-manager.ts`: Chrome storage wrapper for API config
- `src/utils/prompt-templates.ts`: All prompt templates for English coaching

## MVP Features (P0)

1. **Context Injection**: Auto-extract YouTube subtitles and video metadata
2. **Comprehension Trainer**: Generate 3 quiz questions per segment with timestamp jump feature
3. **Vocab Mining**: Extract idiomatic expressions with fill-in-the-blank exercises

P1 features (grammar focus, roleplay) are documented but not prioritized.

## Key Constraints

- **Modern build tooling**: Vite + CRXJS for optimal developer experience with HMR
- **No persistent state**: Only API config saved in `chrome.storage.local`, no learning history or vocab lists (for MVP)
- **Segment-based processing**: Process 3-5 min chunks around current video position, not full videos (token cost control)
- **Chrome MV3 limits**: Background script cannot maintain long-running state, all state lives in side panel
- **Minimal runtime dependencies**: Only build-time dependencies (Vite, CRXJS); no runtime libraries in bundled code

## Known Technical Challenges

1. **YouTube API structure changes**: YouTube frequently updates data structures. The extension supports both new (`name.runs[0].text`) and legacy (`name.simpleText`) formats. Always check both formats when parsing caption track data.

2. **Service Worker lifecycle**: MV3 background scripts can terminate anytime. Never store critical state in background, always in side panel or forward immediately.

3. **Timestamp accuracy**: Video `currentTime` is in seconds (float). Subtitle timestamps may be in ms or seconds depending on source. Always normalize to seconds.

4. **JSON parsing robustness**: LLM may return invalid JSON. Always wrap `JSON.parse()` in try-catch and provide fallback UI (show raw text + error message).

5. **PoToken requirements**: Some videos require authentication tokens. The extension detects `&exp=xpe` in subtitle URLs and reports a clear error instead of failing silently.

## Debugging Chrome Extension

**Three separate console contexts**:
1. **YouTube page console** (F12 on youtube.com/watch): See Content Script logs
2. **Side Panel console** (Right-click side panel > Inspect): See Side Panel logs
3. **Background console** (chrome://extensions/ > Service Worker > Inspect): See Background logs

**Common checks**:
- Verify `ytInitialPlayerResponse` exists: Type in YouTube console: `window.ytInitialPlayerResponse`
- Check InnerTube API key: Search for `INNERTUBE_API_KEY` in page source
- Check message flow: Search for "received message:" in all three consoles
- Test subtitle API: `fetch(baseUrl).then(r => r.text()).then(console.log)` (XML format)

**Reload workflow**: After code changes in dev mode, Vite's HMR will auto-reload the extension. For production builds, run `npm run build`, then click refresh icon in chrome://extensions/, then reload YouTube page.

## Current Implementation Status

**Completed Milestones** (4/6):
- ✅ **Milestone 1**: Basic framework, manifest V3, side panel UI
- ✅ **Milestone 2**: Subtitle extraction, video metadata, message communication
- ✅ **Milestone 3**: LLM integration, config management, chat UI, prompt templates
- ✅ **Milestone 4**: Comprehension quiz feature with answer evaluation

**In Progress**:
- ⏳ **Milestone 5**: Vocabulary mining feature

**Key Implementation Details**:

### Subtitle Extraction (`src/utils/subtitle-parser.ts`)
- `extractInnerTubeApiKey()`: Extracts API key from page scripts
- `fetchInnerTubeData()`: Calls InnerTube API with Android client context
- `extractYTInitialPlayerResponse()`: Fallback method to get data from page object
- `extractSubtitleTracks()`: Converts raw caption tracks to internal format (handles both name formats)
- `selectBestEnglishTrack()`: Manual captions prioritized over auto-generated
- `fetchSubtitleCuesXML()`: Primary method - fetches subtitles in XML format
- `fetchSubtitleCues()`: Fallback method - fetches subtitles in JSON3 format
- `getSubtitleSegment()`: Time-based filtering for LLM context windows

### Message Flow Implementation
1. **Content → Background**: `VIDEO_CHANGED` (immediate) / `SUBTITLE_DATA_READY` / `SUBTITLE_EXTRACTION_FAILED`
2. **Background → Side Panel**: Auto-forwarded via `chrome.runtime.onMessage`
3. **Side Panel → Content**: `SEEK_TO_TIMESTAMP` for video jump (Milestone 4)

### Video Switch Transition
When user switches videos, the extension provides smooth transition with loading state:
1. Content Script detects URL change via `MutationObserver`
2. Immediately sends `VIDEO_CHANGED` message (before subtitle extraction)
3. Side Panel shows loading spinner with "Extracting subtitles..." message
4. Old content fades out (0.2s), new content fades in (0.3s)
5. CSS classes: `.fade-out`, `.fade-in`, `.loading-message`, `.spinner`

### State Management
- **Content Script**: Stateless, re-extracts on YouTube SPA navigation
- **Background**: Stateless relay only (MV3 constraint)
- **Side Panel**: Stores `currentSubtitleData: SubtitleData | null` and `chatHistory: ChatMessage[]` as persistent state

### LLM Integration (`src/utils/llm-client.ts`)
- `LLMClient` class: OpenAI-compatible API client with timeout support
- `chat()`: Sends messages to LLM API, returns response text
- `testConnection()`: Validates API configuration
- `generateQuestions()`: Generates 3 comprehension questions (gist/detail/tone)
- `evaluateAnswer()`: Evaluates user answers with progressive hints
- `parseJSONResponse()`: Robust JSON parsing with markdown code block handling

### Config Management (`src/utils/config-manager.ts`)
- `saveConfig()`: Saves LLM config to `chrome.storage.local`
- `getConfig()`: Retrieves config with defaults
- `isConfigured()`: Checks if API key is set

### Prompt Templates (`src/utils/prompt-templates.ts`)
- `GLOBAL_PERSONA_PROMPT`: English coach persona based on Luke's methodology
- `buildSystemPrompt()`: Returns persona + general instructions only (no video context)
- `buildUserPromptWithContext()`: Combines video context + transcript + task prompt (RAG best practice)
- `GENERATE_QUESTIONS_PROMPT`: Creates comprehension quiz (gist/detail/tone)
- `buildGenerateQuestionsPrompt()`: Creates quiz with history to avoid duplicates
- `buildEvaluateAnswerPrompt()`: Progressive hint system for wrong answers
- `EXTRACT_VOCAB_PROMPT`: Identifies idiomatic expressions
- `GENERATE_CLOZE_PROMPT`: Creates fill-in-the-blank exercises
- `buildGenerateClozePrompt()`: Creates cloze with history to avoid duplicates

**Prompt Structure (RAG Best Practice)**:
- System Prompt: Persona + general instructions only
- User Prompt: Video context + transcript + specific task

### Chat UI Features
- Message bubbles with user/assistant distinction
- Typing indicator animation during API calls
- Enter to send, Shift+Enter for newline
- Basic markdown rendering (bold, italic, code)
- Video info section (collapsible)
- Action buttons: Quiz, Vocab, Cloze

### Quiz Feature (Milestone 4)
- **Quiz Generation**: Click "Quiz" button to generate 3 comprehension questions
- **Question Types**: Main Idea (gist), Detail, Tone/Attitude
- **Timestamp Ranges**: Click to jump to relevant video position (displays "2:30 - 2:45" format)
- **Answer Evaluation**: Progressive hint system (first wrong → hint, second wrong → reveal answer)
- **Explanation Display**: After answer reveal, shows why the selected segment contains the answer
- **UI States**: Generating, error, quiz cards with feedback and explanation sections
- **Next 3 Questions**: After completing all questions, button appears to generate more
- **Duplicate Prevention**: Tracks previously asked questions to avoid repetition

## Development Workflow

**Testing**: See `doc/milestone2-testing.md` for comprehensive test scenarios (manual captions, auto captions, no captions, SPA routing).

**Task Tracking**: See `doc/tasks.md` for detailed checklist across 6 milestones. Current status: Milestone 5 in progress (4/6 complete).

**Specifications**: See `doc/development-plan.md` for technical specs and `doc/youglish.md` (PRD) for product requirements and prompt templates.
