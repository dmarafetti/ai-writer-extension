# AI Writer Extension

Chrome extension para asistencia de escritura con IA. Soporta Claude (Anthropic) y GPT (OpenAI).

## Setup

```bash
npm install
npm run dev     # desarrollo con hot reload
npm run build   # build de producción
```

## Instalar en Chrome (desarrollo)

1. `npm run build`
2. Abrí `chrome://extensions`
3. Activá "Modo desarrollador" (arriba a la derecha)
4. Click en "Cargar descomprimida" → seleccioná la carpeta `.output/chrome-mv3`
5. Abrí la extensión y configurá tu API key

## Estructura del proyecto

```
src/
├── background/
│   └── index.ts          # Service worker: menú contextual + llamadas a API
├── content/
│   └── index.ts          # Script inyectado en páginas: overlay de sugerencias
├── options/
│   └── index.tsx         # Página de configuración (React)
└── popup/
    └── index.tsx         # Popup del toolbar (React)
```

## Cómo funciona

### Flujo principal
1. Usuario selecciona texto en cualquier página
2. Click derecho → AI Writer → acción
3. Background service worker llama a la API
4. Content script muestra overlay con sugerencias
5. Click en sugerencia reemplaza el texto original

### Reemplazo de texto
Soporta tres tipos de editores:
- `<input>` y `<textarea>` estándar
- `contenteditable` (Slack, Gmail, Notion, Linear, etc.)
- Editores React (Slack ProseMirror) via eventos sintéticos

### Seguridad
- Las API keys se guardan en `chrome.storage.sync` (local, cifrado por Chrome)
- Las llamadas a la API van directo desde el background worker (sin servidor intermediario)
- Nunca se envían datos a servidores propios

## Configuración

| Setting | Descripción |
|---|---|
| Provider | Anthropic o OpenAI |
| API Key | Tu key personal |
| Model | Modelo a usar |
| Custom Prompts | Prompts personalizados por acción |

### Custom Prompts
Usá `{{text}}` para insertar el texto seleccionado. La respuesta debe ser un JSON array de strings.

Ejemplo:
```
Improve this email text to sound more professional. Return ONLY a JSON array with 3 options. Text: "{{text}}"
```

## Atajos de teclado

| Atajo | Acción |
|---|---|
| `Cmd/Ctrl + Shift + A` | Mejorar texto seleccionado |
| `Esc` | Cerrar overlay |

## Próximos features (roadmap)

- [ ] Inline suggestions mientras escribís (tipo Copilot)
- [ ] Soporte Cursor API
- [ ] Historial de correcciones
- [ ] Contador de tokens usados
- [ ] Soporte Firefox
