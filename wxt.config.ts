import { defineConfig } from 'wxt';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  extensionApi: 'chrome',
  modules: ['@wxt-dev/module-react'],
  vite: () => ({
    // @tailwindcss/vite types itself against its own bundled Vite, which clashes with
    // the Vite instance WXT 0.19 ships; the plugin is runtime-compatible.
    plugins: [tailwindcss() as never],
  }),
  manifest: {
    name: 'AI Writing Assistant',
    description: 'Fix grammar, rewrite, translate and find synonyms on any site with Claude or GPT. Select text, right-click, done.',
    permissions: [
      'contextMenus',
      'storage'
    ],
    host_permissions: [
      'https://api.anthropic.com/*',
      'https://api.openai.com/*'
    ],
    action: {
      default_popup: 'popup.html',
      default_icon: {
        '16': 'icon-16.png',
        '48': 'icon-48.png',
        '128': 'icon-128.png'
      }
    },
    options_ui: {
      page: 'options.html',
      open_in_tab: true
    },
    commands: {
      'improve-selection': {
        suggested_key: {
          default: 'Ctrl+Shift+U',
          mac: 'Command+Shift+U'
        },
        description: 'Improve selected text'
      }
    }
  }
});
