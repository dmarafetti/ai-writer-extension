# Chrome Web Store Listing — AI Writing Assistant

> Last Updated: 2026-07-17

## Store Listing

**Extension Name**
AI Writing Assistant

**Short Description**
Fix grammar, rewrite, translate and find synonyms on any site with Claude, GPT or Gemini. Select text, right-click, done.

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
| Small Promo Tile [RECOMMENDED] | 440×280 (24-bit PNG, no alpha) | ✅ Ready | `store-assets/promo-small-440x280.png` |
| Marquee Promo Tile | 1400×560 (24-bit PNG, no alpha) | ✅ Ready | `store-assets/promo-marquee-1400x560.png` |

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
| `https://generativelanguage.googleapis.com/*` | host_permissions | Sends the user's selected text to Google's Gemini API to generate suggestions, only when the user explicitly triggers an action and has configured Gemini as their provider. |
| `https://cloud-api.near.ai/*` | host_permissions | Sends the user's selected text to NEAR AI Cloud to generate suggestions, only when the user explicitly triggers an action and has configured NEAR AI as their provider. |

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
✅ Live (repo made public 2026-07-17; URL, Support and Homepage all verified 200):
`https://github.com/dmarafetti/ai-writer-extension/blob/main/PRIVACY_POLICY.md`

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
| 0.45.0 | 2026-07-23 | Added Gemini as a supported AI provider; refactored provider calls into a Command pattern and unified provider typing/registry. | Draft |
| 0.42.0 | 2026-07-17 | First submission. Language settings (assistance + native, 4 languages: en-US, es-AR, pt-BR, fr-FR), per-language default prompts, dynamic translate actions, custom prompts, platform-aware shortcut hint, robustness fixes. | Draft |

## Review Notes

### Known Issues / Limitations
- Content script matches `<all_urls>` — justified above; expect the reviewer to ask about it.
- Publishing ZIP: use `npx wxt zip` (packages only the build output — verified clean; `npm run zip`/`npm run build` also bump the minor version via the prebuild hook).
- ~~BLOCKER: privacy policy URL 404 while repo private~~ — resolved 2026-07-17, repo is public and all listing URLs verified live.

### Pre-submission verification (2026-07-23, v0.45.0)
- Manifest V3; version 0.45.0 matches package.json and this doc's history.
- Typecheck clean (`npx tsc --noEmit`); 59/59 unit tests passing.
- ZIP `.output/ai-writer-extension-0.45.0-chrome.zip` (222 KB, build output only, via `npx wxt zip`).
- Manual smoke test in Chrome (load `.output/chrome-mv3` unpacked) still pending.

### Pre-submission verification (2026-07-17, v0.42.0)
- Manifest V3; version 0.42.0 matches package.json and this doc's history.
- Description 113/132 chars; permissions minimal (`contextMenus`, `storage`); host_permissions scoped to the two provider APIs; icons 16/48/128 present.
- ZIP `.output/ai-writer-extension-0.42.0-chrome.zip` (224 KB, 15 files, build output only).
- Typecheck clean; 59/59 unit tests passing.
- 3 screenshots ready in `store-assets/` (1280×800, 24-bit PNG, no alpha).
- Everything committed and pushed to origin/main.
- Manual smoke test in Chrome (load `.output/chrome-mv3` unpacked) still pending.

### Rejection History
(none)
