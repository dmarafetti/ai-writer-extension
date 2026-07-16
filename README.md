# AI Writing Assistant

Chrome extension for AI-powered writing assistance. Supports Claude (Anthropic) and GPT (OpenAI).

## Setup

```bash
npm install
npm run dev     # development with hot reload
npm run build   # production build
npm test        # run unit tests
```

## Install in Chrome (development)

1. `npm run build`
2. Open `chrome://extensions`
3. Enable "Developer mode" (top right)
4. Click "Load unpacked" → select the `.output/chrome-mv3` folder
5. Open the extension and configure your API key

## Project structure

```
entrypoints/
├── background.ts         # Service worker: context menu, shortcut relay + API calls
├── content.ts            # Script injected into pages: suggestions overlay
├── options/              # Settings page (React)
└── popup/                # Toolbar popup (React)
lib/
├── prompts.ts            # Default prompts and anti-AI-tone style rules
├── parse.ts              # Model reply parsing
└── text.ts               # Pure text/position helpers
tests/                    # Unit tests (Vitest)
```

## How it works

### Main flow
1. The user selects text on any page
2. Right click → AI Writing Assistant → action
3. The background service worker calls the API
4. The content script shows an overlay with suggestions
5. Clicking a suggestion replaces the original text

### Text replacement
Three kinds of editors are supported:
- Standard `<input>` and `<textarea>`
- `contenteditable` (Slack, Gmail, Notion, Linear, etc.)
- React-based editors (Slack ProseMirror) via synthetic events

### Security
- The API key is stored in `chrome.storage.local` (never synced to the Google account)
- API calls go directly from the background worker (no intermediary server)
- No data is ever sent to first-party servers

## Settings

| Setting | Description |
|---|---|
| Provider | Anthropic or OpenAI |
| API Key | Your personal key |
| Model | Model to use |
| Custom Prompts | Custom prompt per action |

### Custom Prompts
Use `{{text}}` to insert the selected text. The response must be a JSON array of strings.

Example:
```
Improve this email text to sound more professional. Return ONLY a JSON array with 3 options. Text: "{{text}}"
```

## Keyboard shortcuts

| Shortcut | Action |
|---|---|
| `Cmd/Ctrl + Shift + U` | Improve selected text (remappable at `chrome://extensions/shortcuts`) |
| `Esc` | Close overlay |

## Roadmap

- [ ] Inline suggestions while typing (Copilot-style)
- [ ] Cursor API support
- [ ] Correction history
- [ ] Token usage counter
- [ ] Firefox support
