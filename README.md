# YouTube AI English Coach

Transform YouTube videos into interactive English lessons with AI-powered comprehension tests and vocabulary mining.

## Overview

Based on Luke's English Podcast learning methodology, this Chrome extension converts passive listening into active engagement through:

- **智能上下文注入**: Automatic subtitle extraction and video metadata
- **听力理解教练**: AI-generated comprehension questions with timestamp jumping
- **词汇挖掘**: Idiomatic expression extraction and fill-in-the-blank exercises

## Development

### Prerequisites

- Node.js 16+ and npm
- Chrome browser (latest version)
- TypeScript 5.3+

### Installation

```bash
# Install dependencies
npm install

# Build the extension
npm run build

# Watch mode (auto-compile on changes)
npm run watch
```

### Loading in Chrome

1. Open Chrome and navigate to `chrome://extensions/`
2. Enable "Developer mode" (toggle in top right)
3. Click "Load unpacked"
4. Select the project root directory (`youglish/`)
5. The extension should now appear in your extensions list

### Project Structure

```
youglish/
├── src/
│   ├── background.ts           # Service Worker (background logic)
│   ├── content.ts              # Content Script (injected into YouTube)
│   ├── types/                  # TypeScript type definitions
│   ├── utils/                  # Utility functions
│   └── sidepanel/             # Side panel UI
│       ├── index.html
│       ├── sidepanel.ts
│       └── sidepanel.css
├── dist/                       # Compiled JavaScript (gitignored)
├── icons/                      # Extension icons
├── manifest.json              # Chrome Extension manifest
└── package.json
```

### Technology Stack

- **Language**: TypeScript (no frameworks)
- **Build**: `tsc` compiler only (no webpack/vite)
- **Extension**: Chrome Manifest V3
- **LLM**: OpenAI-compatible API format
- **Storage**: `chrome.storage.local` for API configuration

## Usage

1. Navigate to any YouTube video
2. Click the extension icon to open the side panel
3. Configure your API settings (⚙️ button)
   - Base URL (default: `https://api.openai.com/v1`)
   - API Key (required)
   - Model (default: `gpt-4o-mini`)
4. Start interacting with the AI coach!

## Development Roadmap

See [doc/tasks.md](doc/tasks.md) for detailed task checklist.

### Milestone 1: Basic Framework ✅
- Project scaffolding
- Chrome Extension configuration
- Basic UI and message passing

### Milestone 2: Subtitle Extraction ✅
- YouTube subtitle extraction from `ytInitialPlayerResponse`
- Video metadata extraction (title, channel, duration)
- Message communication (Content → Background → Side Panel)
- Display video info and subtitle preview in side panel

### Milestone 3: LLM Integration (In Progress)
- LLM client implementation
- Prompt template library
- Basic chat functionality

## Testing

### Quick Test (Milestone 2)

1. Build and load the extension:
   ```bash
   npm run build
   ```
2. Open `chrome://extensions/`, enable Developer mode, load unpacked from project root
3. Go to any YouTube video with English subtitles
4. Click extension icon to open side panel
5. Check that video info and subtitles appear

For detailed testing guide, see [doc/milestone2-testing.md](doc/milestone2-testing.md).

## Documentation

- [Product Requirements (PRD)](doc/youglish.md) - Complete product specification
- [Development Plan](doc/development-plan.md) - Technical implementation guide
- [Task Checklist](doc/tasks.md) - Detailed milestone tracking
- [CLAUDE.md](CLAUDE.md) - Architecture guide for Claude Code

## Contributing

This is currently in early MVP development. Contributions welcome after initial release.

## License

MIT
