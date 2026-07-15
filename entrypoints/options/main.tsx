import React, { useState, useEffect, useCallback } from 'react';
import { createRoot } from 'react-dom/client';

// ── Types ──────────────────────────────────────────────────────────────────────
type Provider = 'anthropic' | 'openai';

interface Settings {
  provider: Provider;
  apiKey: string;
  model: string;
  customPrompts: Record<string, string>;
}

const ANTHROPIC_MODELS = [
  { value: 'claude-sonnet-4-20250514', label: 'Claude Sonnet 4 (recommended)' },
  { value: 'claude-opus-4-5', label: 'Claude Opus 4.5 (most capable)' },
  { value: 'claude-haiku-4-5-20251001', label: 'Claude Haiku 4.5 (fastest)' },
];

const OPENAI_MODELS = [
  { value: 'gpt-4o', label: 'GPT-4o (recommended)' },
  { value: 'gpt-4o-mini', label: 'GPT-4o Mini (fast)' },
  { value: 'gpt-4-turbo', label: 'GPT-4 Turbo' },
];

const ACTIONS = [
  { id: 'fix_grammar', label: '✏️ Corregir gramática', placeholder: 'Fix grammar and spelling errors in this text. Return ONLY a JSON array with 2-3 corrected versions. Text: "{{text}}"' },
  { id: 'improve', label: '✨ Mejorar redacción', placeholder: 'Improve the writing quality of this text. Return ONLY a JSON array with 3 improved versions. Text: "{{text}}"' },
  { id: 'shorten', label: '✂️ Acortar', placeholder: 'Shorten this text while preserving meaning. Return ONLY a JSON array with 2-3 shorter versions. Text: "{{text}}"' },
  { id: 'formal', label: '👔 Tono formal', placeholder: 'Rewrite this text in a more formal tone. Return ONLY a JSON array with 2-3 formal versions. Text: "{{text}}"' },
  { id: 'casual', label: '😊 Tono casual', placeholder: 'Rewrite this text in a casual, friendly tone. Return ONLY a JSON array with 2-3 casual versions. Text: "{{text}}"' },
  { id: 'translate_en', label: '🌐 Traducir al inglés', placeholder: 'Translate this text to English. Return ONLY a JSON array with 2-3 translation options. Text: "{{text}}"' },
  { id: 'translate_es', label: '🌐 Traducir al español', placeholder: 'Translate this text to Spanish. Return ONLY a JSON array with 2-3 translation options. Text: "{{text}}"' },
];

// ── Main Options Component ────────────────────────────────────────────────────
export default function Options() {
  const [settings, setSettings] = useState<Settings>({
    provider: 'anthropic',
    apiKey: '',
    model: 'claude-sonnet-4-20250514',
    customPrompts: {},
  });
  const [saved, setSaved] = useState(false);
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<{ ok: boolean; msg: string } | null>(null);
  const [activeTab, setActiveTab] = useState<'general' | 'prompts'>('general');
  const [showKey, setShowKey] = useState(false);

  useEffect(() => {
    chrome.storage.sync.get(['provider', 'apiKey', 'model', 'customPrompts'], (data: Partial<Settings>) => {
      setSettings((prev) => ({
        ...prev,
        ...(data.provider && { provider: data.provider }),
        ...(data.apiKey && { apiKey: data.apiKey }),
        ...(data.model && { model: data.model }),
        ...(data.customPrompts && { customPrompts: data.customPrompts }),
      }));
    });
  }, []);

  const handleSave = useCallback(() => {
    chrome.storage.sync.set(settings, () => {
      setSaved(true);
      setTimeout(() => setSaved(false), 2000);
    });
  }, [settings]);

  const handleTest = useCallback(async () => {
    setTesting(true);
    setTestResult(null);
    try {
      const response = await new Promise<any>((resolve) => {
        chrome.runtime.sendMessage(
          { type: 'AI_WRITER_PROCESS', text: 'Hello world', action: 'fix_grammar' },
          resolve
        );
      });
      if (response?.success) {
        setTestResult({ ok: true, msg: `✓ Conexión exitosa. Respuesta: "${response.suggestions[0]}"` });
      } else {
        setTestResult({ ok: false, msg: response?.error || 'Error desconocido' });
      }
    } catch (e: any) {
      setTestResult({ ok: false, msg: e.message });
    } finally {
      setTesting(false);
    }
  }, []);

  const models = settings.provider === 'anthropic' ? ANTHROPIC_MODELS : OPENAI_MODELS;

  return (
    <div style={{
      minHeight: '100vh',
      background: '#080808',
      color: '#e0e0e0',
      fontFamily: "'SF Mono', 'Fira Code', monospace",
    }}>
      {/* Header */}
      <div style={{
        borderBottom: '1px solid #1a1a1a',
        padding: '24px 40px',
        display: 'flex',
        alignItems: 'center',
        gap: '14px',
        background: '#0a0a0a',
      }}>
        <div style={{
          width: 36, height: 36,
          background: 'linear-gradient(135deg, #7c6bff, #a78bfa)',
          borderRadius: 10,
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          fontSize: 18,
        }}>✦</div>
        <div>
          <div style={{ fontFamily: 'system-ui, sans-serif', fontSize: 18, fontWeight: 700, color: '#fff', letterSpacing: '-0.02em' }}>
            AI Writer
          </div>
          <div style={{ fontSize: 11, color: '#444', fontFamily: 'system-ui, sans-serif' }}>
            Configuración de la extensión
          </div>
        </div>
      </div>

      <div style={{ maxWidth: 680, margin: '0 auto', padding: '32px 40px' }}>
        {/* Tabs */}
        <div style={{ display: 'flex', gap: 4, marginBottom: 28, background: '#111', borderRadius: 8, padding: 4, width: 'fit-content' }}>
          {(['general', 'prompts'] as const).map((tab) => (
            <button key={tab} onClick={() => setActiveTab(tab)} style={{
              padding: '6px 18px',
              background: activeTab === tab ? '#1e1e1e' : 'transparent',
              border: activeTab === tab ? '1px solid #2a2a2a' : '1px solid transparent',
              borderRadius: 6,
              color: activeTab === tab ? '#e0e0e0' : '#555',
              cursor: 'pointer',
              fontSize: 12,
              fontFamily: 'system-ui, sans-serif',
              fontWeight: activeTab === tab ? 500 : 400,
              transition: 'all 0.15s',
            }}>
              {tab === 'general' ? '⚙️ General' : '📝 Prompts'}
            </button>
          ))}
        </div>

        {activeTab === 'general' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
            {/* Provider */}
            <Section title="Proveedor de IA">
              <div style={{ display: 'flex', gap: 10 }}>
                {(['anthropic', 'openai'] as Provider[]).map((p) => (
                  <ProviderCard
                    key={p}
                    provider={p}
                    selected={settings.provider === p}
                    onClick={() => setSettings((s) => ({
                      ...s,
                      provider: p,
                      model: p === 'anthropic' ? 'claude-sonnet-4-20250514' : 'gpt-4o',
                      apiKey: '',
                    }))}
                  />
                ))}
              </div>
            </Section>

            {/* API Key */}
            <Section title="API Key">
              <div style={{ position: 'relative' }}>
                <input
                  type={showKey ? 'text' : 'password'}
                  value={settings.apiKey}
                  onChange={(e) => setSettings((s) => ({ ...s, apiKey: e.target.value }))}
                  placeholder={settings.provider === 'anthropic' ? 'sk-ant-...' : 'sk-...'}
                  style={inputStyle}
                />
                <button onClick={() => setShowKey(!showKey)} style={{
                  position: 'absolute', right: 12, top: '50%', transform: 'translateY(-50%)',
                  background: 'none', border: 'none', cursor: 'pointer', color: '#555', fontSize: 14,
                }}>
                  {showKey ? '🙈' : '👁'}
                </button>
              </div>
              <div style={{ marginTop: 6, fontSize: 11, color: '#444', fontFamily: 'system-ui, sans-serif' }}>
                {settings.provider === 'anthropic'
                  ? '→ console.anthropic.com'
                  : '→ platform.openai.com/api-keys'}
              </div>
            </Section>

            {/* Model */}
            <Section title="Modelo">
              <select
                value={settings.model}
                onChange={(e) => setSettings((s) => ({ ...s, model: e.target.value }))}
                style={{ ...inputStyle, cursor: 'pointer' }}
              >
                {models.map((m) => (
                  <option key={m.value} value={m.value}>{m.label}</option>
                ))}
              </select>
            </Section>

            {/* Shortcut info */}
            <Section title="Atajos de teclado">
              <div style={{ background: '#111', borderRadius: 8, padding: '12px 14px', fontFamily: 'system-ui, sans-serif' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                  <span style={{ fontSize: 12, color: '#888' }}>Mejorar texto seleccionado</span>
                  <Kbd keys={['⌘', 'Shift', 'A']} />
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span style={{ fontSize: 12, color: '#888' }}>Menú de acciones</span>
                  <Kbd keys={['Click derecho', '→ AI Writer']} />
                </div>
              </div>
            </Section>

            {/* Test connection */}
            <Section title="Probar conexión">
              <button onClick={handleTest} disabled={testing || !settings.apiKey} style={{
                ...btnStyle,
                opacity: (testing || !settings.apiKey) ? 0.4 : 1,
                cursor: (testing || !settings.apiKey) ? 'not-allowed' : 'pointer',
              }}>
                {testing ? '⏳ Probando...' : '🔌 Probar conexión'}
              </button>
              {testResult && (
                <div style={{
                  marginTop: 10, padding: '10px 12px', borderRadius: 8,
                  background: testResult.ok ? '#0a1a0a' : '#1a0a0a',
                  border: `1px solid ${testResult.ok ? '#1a3a1a' : '#3a1a1a'}`,
                  fontSize: 12, color: testResult.ok ? '#4ade80' : '#f87171',
                  fontFamily: 'system-ui, sans-serif',
                }}>
                  {testResult.msg}
                </div>
              )}
            </Section>
          </div>
        )}

        {activeTab === 'prompts' && (
          <div>
            <div style={{ marginBottom: 16, fontSize: 12, color: '#555', fontFamily: 'system-ui, sans-serif', lineHeight: 1.6 }}>
              Personaliza los prompts para cada acción. Usa <code style={{ background: '#1a1a1a', padding: '1px 5px', borderRadius: 4, color: '#7c6bff' }}>{'{{text}}'}</code> para insertar el texto seleccionado.
              <br />Si dejás el campo vacío, se usa el prompt por defecto.
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              {ACTIONS.map((action) => (
                <div key={action.id}>
                  <label style={{ display: 'block', fontSize: 12, color: '#888', marginBottom: 6, fontFamily: 'system-ui, sans-serif' }}>
                    {action.label}
                  </label>
                  <textarea
                    value={settings.customPrompts[action.id] || ''}
                    onChange={(e) => setSettings((s) => ({
                      ...s,
                      customPrompts: { ...s.customPrompts, [action.id]: e.target.value },
                    }))}
                    placeholder={action.placeholder}
                    rows={3}
                    style={{
                      ...inputStyle,
                      resize: 'vertical',
                      minHeight: 72,
                      lineHeight: 1.5,
                    }}
                  />
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Save button */}
        <div style={{ marginTop: 28, display: 'flex', gap: 10, alignItems: 'center' }}>
          <button onClick={handleSave} style={{
            ...btnStyle,
            background: 'linear-gradient(135deg, #7c6bff, #a78bfa)',
            color: '#fff',
            fontWeight: 600,
          }}>
            {saved ? '✓ Guardado' : 'Guardar cambios'}
          </button>
        </div>
      </div>
    </div>
  );
}

// ── Sub-components ────────────────────────────────────────────────────────────
function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div>
      <div style={{ fontSize: 10, color: '#555', letterSpacing: '0.08em', textTransform: 'uppercase', marginBottom: 10 }}>
        {title}
      </div>
      {children}
    </div>
  );
}

function ProviderCard({ provider, selected, onClick }: { provider: Provider; selected: boolean; onClick: () => void }) {
  const info = {
    anthropic: { emoji: '◆', name: 'Anthropic', sub: 'Claude models' },
    openai: { emoji: '○', name: 'OpenAI', sub: 'GPT models' },
  }[provider];

  return (
    <button onClick={onClick} style={{
      flex: 1, padding: '14px 16px',
      background: selected ? '#141418' : '#0e0e0e',
      border: `1px solid ${selected ? '#7c6bff66' : '#1e1e1e'}`,
      borderRadius: 10, cursor: 'pointer', textAlign: 'left',
      transition: 'all 0.15s',
      boxShadow: selected ? '0 0 0 1px #7c6bff33' : 'none',
    }}>
      <div style={{ fontSize: 20, marginBottom: 6, color: selected ? '#7c6bff' : '#444' }}>{info.emoji}</div>
      <div style={{ fontFamily: 'system-ui, sans-serif', fontSize: 13, fontWeight: 600, color: selected ? '#e0e0e0' : '#666' }}>{info.name}</div>
      <div style={{ fontFamily: 'system-ui, sans-serif', fontSize: 11, color: '#444', marginTop: 2 }}>{info.sub}</div>
    </button>
  );
}

function Kbd({ keys }: { keys: string[] }) {
  return (
    <div style={{ display: 'flex', gap: 4, alignItems: 'center' }}>
      {keys.map((k, i) => (
        <React.Fragment key={i}>
          <kbd style={{
            background: '#1a1a1a', border: '1px solid #2a2a2a', borderRadius: 4,
            padding: '2px 7px', fontSize: 11, color: '#aaa',
            fontFamily: 'system-ui, sans-serif',
          }}>{k}</kbd>
          {i < keys.length - 1 && k !== 'Click derecho' && (
            <span style={{ color: '#333', fontSize: 10 }}>+</span>
          )}
        </React.Fragment>
      ))}
    </div>
  );
}

// ── Shared styles ─────────────────────────────────────────────────────────────
const inputStyle: React.CSSProperties = {
  width: '100%',
  background: '#111',
  border: '1px solid #222',
  borderRadius: 8,
  padding: '10px 12px',
  color: '#e0e0e0',
  fontSize: 13,
  fontFamily: "'SF Mono', 'Fira Code', monospace",
  outline: 'none',
  boxSizing: 'border-box',
  transition: 'border-color 0.15s',
};

const btnStyle: React.CSSProperties = {
  background: '#1a1a1a',
  border: '1px solid #2a2a2a',
  borderRadius: 8,
  padding: '10px 20px',
  color: '#e0e0e0',
  cursor: 'pointer',
  fontSize: 13,
  fontFamily: 'system-ui, sans-serif',
  transition: 'all 0.15s',
};

// ── Mount ─────────────────────────────────────────────────────────────────────
const root = createRoot(document.getElementById('root')!);
root.render(<Options />);
