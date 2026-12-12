# Privacy Policy for AI Writing Assistant

Last updated: 2026-12-02

AI Writing Assistant is a browser extension that rewrites, corrects and translates text you select on a web page, using an AI provider you configure with your own API key. It has no developer-operated servers, no accounts, no analytics and no tracking.

## What Data Is Processed

- **Text you explicitly select and submit.** When you trigger an action (from the right-click menu or the keyboard shortcut), the selected text is sent to the AI provider you configured — Anthropic (api.anthropic.com), OpenAI (api.openai.com), Google Gemini (generativelanguage.googleapis.com), or NEAR AI Cloud (cloud-api.near.ai) — to generate the suggestions you requested. Nothing is sent anywhere until you trigger an action, and nothing else on the page is read or transmitted.
- **Your API key.** The key you enter in the options page is stored only on your device (browser local storage). It is sent exclusively to the provider it belongs to, as the authentication header of your own requests. It is never synced to your Google account and never shared with anyone else.
- **Your settings.** Provider, model, language preferences and custom prompts are saved with Chrome's settings sync (`chrome.storage.sync`). If you have Chrome sync enabled, Google transmits and stores this data as part of your browser profile so your settings follow you across devices. The API key is excluded from this.

## What Is NOT Collected

The developer does not collect, receive, store or have access to any of your data. There are no intermediary servers: requests go directly from your browser to the AI provider. The extension contains no analytics, telemetry, ads or third-party trackers.

## Third-Party Services

Your selected text is processed by the provider you chose, under that provider's terms:

- Anthropic — https://www.anthropic.com/legal/privacy
- OpenAI — https://openai.com/policies/privacy-policy
- Google Gemini — https://policies.google.com/privacy
- NEAR AI Cloud — https://near.ai/privacy-policy

The extension only ever contacts the provider you configured, and only when you trigger an action.

## Data Retention and Deletion

The developer retains nothing. On your device, settings and the API key persist until you change them, clear them from the options page, or uninstall the extension — uninstalling removes all locally stored data. Retention of request contents by the AI provider is governed by that provider's policy (linked above).

## Changes to This Policy

If the extension's data practices ever change, this policy will be updated here and the "Last updated" date bumped before the new version is published.

## Contact

Questions about privacy: dmarafetti@gmail.com or https://github.com/dmarafetti/ai-writer-extension/issues
