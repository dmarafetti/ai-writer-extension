<div align="center">

<img src="public/icon-128.png" width="96" alt="AI Writing Assistant icon" />

# AI Writing Assistant

**Fix grammar, rewrite, translate and find synonyms on any site — with Claude, GPT or Gemini.**
Select text, right-click, done.

[![Version](https://img.shields.io/badge/version-0.42.0-blue)](https://github.com/dmarafetti/ai-writer-extension/releases)
[![Manifest V3](https://img.shields.io/badge/Chrome-Manifest%20V3-4285F4?logo=googlechrome&logoColor=white)](https://developer.chrome.com/docs/extensions/develop/migrate/what-is-mv3)
[![Built with WXT](https://img.shields.io/badge/built%20with-WXT-67d55e)](https://wxt.dev)
[![TypeScript](https://img.shields.io/badge/TypeScript-React-3178C6?logo=typescript&logoColor=white)](tsconfig.json)
[![Tests](https://img.shields.io/badge/tests-Vitest-6E9F18?logo=vitest&logoColor=white)](tests/)

<img src="store-assets/screenshot-3-1280x800.png" width="720" alt="Suggestions overlay improving a message in Slack" />

</div>

---

## ✨ What it does

Select any text on any website — an email in Gmail, a message in Slack, a comment on
GitHub, a post on LinkedIn — right-click, and pick an action. A floating panel shows
two or three suggestions next to your selection; one click replaces the original text
in place. No copy-pasting, no switching tabs.

| Action | What you get |
|---|---|
| 📝 **Fix grammar** | Spelling, punctuation, accents and agreement fixed — style untouched |
| ✍️ **Improve** | Clearer, more natural phrasing (tuned to avoid the "AI tone") |
| ✂️ **Shorten** | Same meaning, fewer words |
| 🎩 **Formal** / 😎 **Casual** | Shift the register up or down |
| 🌍 **Translate** | Into your working language, or back into your native one |
| 📖 **Synonyms** / **Antonyms** | Alternatives for a single word, in its own language |

**Made for people who write in a second language.** Pick your assistance language
(American English, Español, Português do Brasil, Français) and your native language;
the two translate actions adapt automatically, and suggestions respect each
language's regional variety — corrections in Spanish keep the voseo, translations
into English sound like a native wrote them.

## 🔒 Privacy first

- **Bring your own API key** — Claude (Anthropic), GPT (OpenAI), Gemini (Google) or NEAR AI Cloud, your choice.
- Your key lives in `chrome.storage.local` and is **never synced** to your Google account.
- Every request goes **directly from your browser** to the provider's API. No middleman server, no telemetry, no data collection. ([Privacy policy](PRIVACY_POLICY.md))

## 🚀 Getting started

> 🏪 Chrome Web Store listing coming soon — for now, install from source below.

1. Clone and build:
   ```bash
   git clone https://github.com/dmarafetti/ai-writer-extension.git
   cd ai-writer-extension
   npm install
   npm run build
   ```
2. Open `chrome://extensions`, enable **Developer mode** (top right).
3. Click **Load unpacked** → select the `.output/chrome-mv3` folder.
4. Click the extension icon → **Settings** → pick a provider, paste your API key
   ([Anthropic](https://console.anthropic.com/settings/keys) · [OpenAI](https://platform.openai.com/api-keys) · [Google](https://aistudio.google.com/apikey) · [NEAR AI](https://cloud.near.ai)),
   and choose your languages.
5. Select some text anywhere, right-click → **AI Writing Assistant** → enjoy.

### ⌨️ Keyboard shortcuts

| Shortcut | Action |
|---|---|
| `Cmd/Ctrl + Shift + H` | Fix grammar of selected text |
| `Cmd/Ctrl + Shift + U` | Improve selected text |
| `Esc` | Close the overlay |

Remap both at `chrome://extensions/shortcuts`.

## ⚙️ Settings

<div align="center">
<img src="store-assets/screenshot-1-1280x800.png" width="49%" alt="General settings: provider, API key, model" />
<img src="store-assets/screenshot-2-1280x800.png" width="49%" alt="Language settings and custom prompts" />
</div>

| Setting | Description |
|---|---|
| Provider | Anthropic (Claude), OpenAI (GPT) or Google (Gemini) |
| API Key | Your personal key, stored locally |
| Model | Any model of the chosen provider |
| Assistance language | The language you want writing help in |
| Native language | Used by the second translate action |
| Custom prompts | Override the prompt for any action |

### Custom prompts

Every action's prompt can be customized. Use `{{text}}` to insert the selected text;
the response must be a JSON array of strings (each item becomes a suggestion):

```text
Improve this email text to sound more professional.
Return ONLY a JSON array with 3 options. Text: "{{text}}"
```

Clearing a custom prompt restores the default.

## 🛠️ Development

Built with [WXT](https://wxt.dev), React and TypeScript. Unit tests run on [Vitest](https://vitest.dev).

```bash
npm run dev     # development with hot reload
npm run build   # production build
npm test        # run unit tests
```

### Project structure

```
entrypoints/
├── background.ts   # Service worker: context menu, shortcut relay + API calls
├── content.ts      # Injected into pages: suggestions overlay
├── options/        # Settings page (React)
└── popup/          # Toolbar popup (React)
lib/
├── prompts.ts      # Default prompts and anti-AI-tone style rules
├── parse.ts        # Model reply parsing
└── text.ts         # Pure text/position helpers
tests/              # Unit tests (Vitest)
```

### How it works

1. The user selects text on any page.
2. Right-click → **AI Writing Assistant** → action (or keyboard shortcut).
3. The background service worker calls the provider's API directly.
4. The content script renders an overlay with the suggestions.
5. Clicking a suggestion replaces the original text in place.

Text replacement supports three kinds of editors:

- Standard `<input>` and `<textarea>`
- `contenteditable` (Gmail, Notion, Linear, …)
- React-based editors (Slack's ProseMirror) via synthetic events

## 🗺️ Roadmap

- [ ] Inline suggestions while typing (Copilot-style)
- [ ] Local models via OpenAI-compatible endpoints (Ollama, LM Studio)
- [ ] Cursor API support
- [ ] Correction history
- [ ] Token usage counter
- [ ] Firefox support

Ideas and bug reports are welcome — [open an issue](https://github.com/dmarafetti/ai-writer-extension/issues).
