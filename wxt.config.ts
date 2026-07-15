import { defineConfig } from 'wxt';

export default defineConfig({
  extensionApi: 'chrome',
  modules: ['@wxt-dev/module-react'],
  manifest: {
    name: 'AI Writer Assistant',
    description: 'AI-powered writing assistant with context menu support',
    permissions: [
      'contextMenus',
      'storage',
      'activeTab',
      'scripting'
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
