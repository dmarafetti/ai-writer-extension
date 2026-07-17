# Chrome Web Store Listing — AI Writing Assistant

> Last Updated: 2026-07-17

## Store Listing

**Extension Name**
AI Writing Assistant

**Short Description**
Fix grammar, rewrite, translate and find synonyms on any site with Claude or GPT. Select text, right-click, done.

**Detailed Description**
See `STORE_LISTING.md` (detailed description section) — kept there as the single copy source.

**Category**
Productivity → Communication

**Single Purpose**
Rewrites, corrects and translates text the user selects on a web page, replacing it in place with the chosen suggestion.

**Primary Language**
English

## Graphics & Assets

| Asset | Dimensions | Status | Filename |
|-------|-----------|--------|----------|
| Store Icon [REQUIRED] | 128×128 PNG | ✅ Ready | `public/icon-128.png` |
| Screenshot 1 [REQUIRED] | 1280×800 (24-bit PNG, no alpha) | ✅ Ready | `store-assets/screenshot-1-1280x800.png` |
| Screenshot 2 [RECOMMENDED] | 1280×800 (24-bit PNG, no alpha) | ✅ Ready | `store-assets/screenshot-2-1280x800.png` |
| Screenshot 3 [RECOMMENDED] | 1280×800 (24-bit PNG, no alpha) | ✅ Ready | `store-assets/screenshot-3-1280x800.png` |
| Small Promo Tile [RECOMMENDED] | 440×280 | ⬜ Not created | |

### Screenshot Notes
1. Options page, General tab: provider/API key/model configuration (light frame).
2. Options page, Language tab: assistance/native language dropdowns and a custom
   prompt being edited (light frame).
3. Suggestions overlay over a selection in a chat editor, dark frame with brand glow.
   Nice-to-have for later: a shot of the right-click context menu showing the
   "Translate to {language}" items following the configured languages.

## Permissions Justification

| Permission | Type | Justification |
|------------|------|---------------|
| `contextMenus` | permissions | Adds the "AI Writing Assistant" right-click menu over selected text — the primary way users trigger an action (fix grammar, translate, etc.). |
| `storage` | permissions | Saves the user's settings: chosen AI provider, model, language preferences, custom prompts (synced via Chrome sync), and their API key (device-local only, never synced). |
| `https://api.anthropic.com/*` | host_permissions | Sends the user's selected text to Anthropic's API to generate suggestions, only when the user explicitly triggers an action and has configured Anthropic as their provider. |
| `https://api.openai.com/*` | host_permissions | Sends the user's selected text to OpenAI's API to generate suggestions, only when the user explicitly triggers an action and has configured OpenAI as their provider. |

Note: the content script runs on all sites (`<all_urls>` in `content_scripts`) because the extension's single purpose is to work in any text field on any website the user is writing in. It only reads the user's explicit text selection and injects the suggestions panel; it does not read or collect page content.

## Privacy & Data Use

### Data Collection

**Does the extension collect user data?** Yes (user-selected text is transmitted to the AI provider the user configured; nothing is collected by the developer).

Note for the disclosure form: non-sensitive settings (provider, model, languages, custom prompts) are stored with `chrome.storage.sync`, which Google transmits/stores as part of Chrome sync — this counts as off-device transmission. The API key is deliberately kept in `chrome.storage.local` and excluded from sync.

| Data Type | Collected? | Transmitted Off-Device? | Purpose | Shared with Third Parties? |
|-----------|-----------|------------------------|---------|---------------------------|
| Personally identifiable info | No | — | — | No |
| Health info | No | — | — | No |
| Financial info | No | — | — | No |
| Authentication info | Yes (user's own API key) | No (stored in `chrome.storage.local` on-device; sent only to the provider it belongs to as the auth header) | Authenticate the user's API requests | No |
| Personal communications | No | — | — | No |
| Location | No | — | — | No |
| Web history | No | — | — | No |
| User activity | No | — | — | No |
| Website content | Yes (only text the user explicitly selects and submits) | Yes, to the user's configured AI provider (Anthropic or OpenAI) | Generate the requested suggestions | Only the provider processing the request |

### Data Use Certification
- [x] Data is NOT sold to third parties
- [x] Data is NOT used for purposes unrelated to the extension's core functionality
- [x] Data is NOT used for creditworthiness or lending purposes

## Privacy Policy

**Privacy Policy URL** [REQUIRED]
🟡 Written — `PRIVACY_POLICY.md` in the repo root. Push to GitHub and use:
`https://github.com/dmarafetti/ai-writer-extension/blob/main/PRIVACY_POLICY.md`
(verify the URL is publicly reachable before submitting; the repo must be public, or host the file on GitHub Pages instead).

## Distribution

**Visibility**: Public
**Regions**: All regions

## Developer Info

**Publisher Name**: dmarafetti
**Contact Email**: dmarafetti@gmail.com
**Support URL / Email**: https://github.com/dmarafetti/ai-writer-extension/issues
**Homepage URL**: https://github.com/dmarafetti/ai-writer-extension

## Version History

| Version | Date | Changes | Status |
|---------|------|---------|--------|
| 0.41.0 | 2026-07-17 | First submission. Language settings (assistance + native, 4 languages: en-US, es-AR, pt-BR, fr-FR), per-language default prompts, dynamic translate actions, custom prompts, platform-aware shortcut hint, robustness fixes. | Draft |

## Review Notes

### Known Issues / Limitations
- Content script matches `<all_urls>` — justified above; expect the reviewer to ask about it.
- Publishing ZIP (`npm run zip`) must exclude `.git/`, `node_modules/`, `.env` and this file.

### Rejection History
(none)
