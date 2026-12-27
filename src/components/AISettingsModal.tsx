import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { Check, ExternalLink, Eye, EyeOff, KeyRound, ShieldCheck, Trash2, X } from 'lucide-react';
import {
  AI_PROVIDERS,
  AIConfig,
  AIProviderId,
  clearAIConfig,
  DEFAULT_AI_CONFIG,
  getProviderMeta,
  saveAIConfig,
} from '../core/aiConfig';
import { testAIConnection } from '../services/aiClient';

interface AISettingsModalProps {
  initialConfig: AIConfig;
  onSave: (config: AIConfig) => void;
  onClose: () => void;
}

export const AISettingsModal: React.FC<AISettingsModalProps> = ({
  initialConfig,
  onSave,
  onClose,
}) => {
  const [provider, setProvider] = useState<AIProviderId>(initialConfig.provider);
  const [model, setModel] = useState<string>(initialConfig.model);
  const [apiKey, setApiKey] = useState<string>(initialConfig.apiKey);
  const [baseUrl, setBaseUrl] = useState<string>(initialConfig.baseUrl || '');
  const [showKey, setShowKey] = useState(false);
  const [testing, setTesting] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const meta = getProviderMeta(provider);

  const handleSelectProvider = (nextProvider: AIProviderId) => {
    const nextMeta = getProviderMeta(nextProvider);
    setProvider(nextProvider);
    setModel(nextMeta.defaultModel);
    if (nextProvider === 'ollama' && !baseUrl) {
      setBaseUrl(nextMeta.defaultBaseUrl || 'http://127.0.0.1:11434');
    }
    setStatusMessage(null);
    setErrorMessage(null);
  };

  const buildCurrentConfig = (): AIConfig => ({
    provider,
    model: model.trim() || meta.defaultModel,
    apiKey: provider === 'ollama' ? '' : apiKey.trim(),
    baseUrl: provider === 'ollama' ? (baseUrl.trim() || 'http://127.0.0.1:11434') : '',
  });

  const handleTest = async () => {
    setTesting(true);
    setStatusMessage(null);
    setErrorMessage(null);
    try {
      const cfg = buildCurrentConfig();
      const result = await testAIConnection(cfg);
      setStatusMessage(`Connected to ${meta.label} (${result.model}): "${result.reply}"`);
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Connection test failed.');
    } finally {
      setTesting(false);
    }
  };

  const handleSave = () => {
    const cfg = buildCurrentConfig();
    saveAIConfig(cfg);
    onSave(cfg);
    setStatusMessage(`Saved ${meta.label} (${cfg.model}) on this device.`);
    setErrorMessage(null);
  };

  const handleClear = () => {
    clearAIConfig();
    const reset = { ...DEFAULT_AI_CONFIG };
    setProvider(reset.provider);
    setModel(reset.model);
    setApiKey('');
    setBaseUrl('');
    onSave(reset);
    setStatusMessage('Cleared saved API key and reset to defaults.');
    setErrorMessage(null);
  };

  return (
    <motion.div
      role="dialog"
      aria-modal="true"
      aria-label="AI Provider Settings"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4"
      onClick={onClose}
    >
      <motion.div
        initial={{ opacity: 0, y: 16, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: 16, scale: 0.98 }}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-2xl max-h-[88vh] bg-[#130f0c] border border-[#d96226]/30 rounded-2xl flex flex-col overflow-hidden"
      >
        <div className="px-6 py-4 border-b border-white/[0.08] flex items-center justify-between">
          <div>
            <h2 className="font-display text-xl font-semibold text-[#f4f1ea]">AI Provider & API Key</h2>
            <p className="text-xs text-[#9a948a] mt-0.5">
              Choose which AI powers goal chats, suggestions, branch merges, and resume parsing.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close AI settings"
            className="p-2 text-[#9a948a] hover:text-[#f4f1ea] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6 space-y-5">
          {statusMessage && (
            <div className="px-4 py-2.5 rounded-lg bg-[#1d1a12] border border-[#e5a93c]/40 text-xs text-[#f2c15a]">
              {statusMessage}
            </div>
          )}
          {errorMessage && (
            <div className="px-4 py-2.5 rounded-lg bg-[#261614] border border-[#d97757]/50 text-xs text-[#f0b4a2]">
              {errorMessage}
            </div>
          )}

          {/* Provider selector */}
          <div className="space-y-2">
            <label className="text-xs font-medium text-[#c7c1b6]">Provider</label>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
              {AI_PROVIDERS.map((p) => {
                const selected = p.id === provider;
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => handleSelectProvider(p.id)}
                    className={`p-3 rounded-xl border text-left transition-colors cursor-pointer ${
                      selected
                        ? 'bg-[#221912] border-[#e5a93c] text-[#f4f1ea]'
                        : 'bg-[#17161b] border-white/[0.08] text-[#b8ab98] hover:border-white/[0.2]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold">{p.label}</span>
                      {selected && <Check className="w-3.5 h-3.5 text-[#e5a93c] shrink-0" />}
                    </div>
                    <p className="text-[11px] text-[#9a948a] mt-1 leading-snug">
                      {p.requiresKey ? 'API Key' : 'Local · Free'}
                    </p>
                  </button>
                );
              })}
            </div>
            <p className="text-[11px] text-[#9a948a]">{meta.description}</p>
          </div>

          {/* Model input + quick presets */}
          <div className="space-y-2">
            <label htmlFor="ai-model-input" className="block text-xs font-medium text-[#c7c1b6]">
              Model ID
            </label>
            <input
              id="ai-model-input"
              type="text"
              value={model}
              onChange={(e) => setModel(e.target.value)}
              placeholder={meta.defaultModel}
              className="w-full px-3.5 py-2.5 rounded-lg bg-[#17161b] border border-white/[0.1] text-sm font-mono text-[#f4f1ea] focus:outline-none focus:border-[#e5a93c]"
            />
            <div className="flex flex-wrap gap-1.5">
              {meta.presetModels.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setModel(preset)}
                  className={`px-2.5 py-1 rounded-md text-[11px] font-mono border cursor-pointer transition-colors ${
                    model === preset
                      ? 'bg-[#2a1f14] border-[#e5a93c]/60 text-[#f2c15a]'
                      : 'bg-[#17161b] border-white/[0.08] text-[#9a948a] hover:text-[#f4f1ea]'
                  }`}
                >
                  {preset}
                </button>
              ))}
            </div>
          </div>

          {/* API Key or Ollama Base URL */}
          {meta.requiresKey ? (
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <label htmlFor="ai-key-input" className="flex items-center gap-1.5 text-xs font-medium text-[#c7c1b6]">
                  <KeyRound className="w-3.5 h-3.5 text-[#e5a93c]" />
                  {meta.label} API Key
                </label>
                <a
                  href={meta.keyHelpUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-[11px] text-[#e5a93c] hover:underline"
                >
                  Get a key
                  <ExternalLink className="w-3 h-3" />
                </a>
              </div>
              <div className="relative">
                <input
                  id="ai-key-input"
                  type={showKey ? 'text' : 'password'}
                  value={apiKey}
                  onChange={(e) => setApiKey(e.target.value)}
                  placeholder={meta.keyPlaceholder}
                  autoComplete="off"
                  spellCheck={false}
                  className="w-full pl-3.5 pr-10 py-2.5 rounded-lg bg-[#17161b] border border-white/[0.1] text-sm font-mono text-[#f4f1ea] focus:outline-none focus:border-[#e5a93c]"
                />
                <button
                  type="button"
                  onClick={() => setShowKey((s) => !s)}
                  aria-label={showKey ? 'Hide API key' : 'Show API key'}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-[#9a948a] hover:text-[#f4f1ea] cursor-pointer"
                >
                  {showKey ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-2">
              <label htmlFor="ollama-url-input" className="block text-xs font-medium text-[#c7c1b6]">
                Local Ollama Base URL
              </label>
              <input
                id="ollama-url-input"
                type="url"
                value={baseUrl}
                onChange={(e) => setBaseUrl(e.target.value)}
                placeholder="http://127.0.0.1:11434"
                className="w-full px-3.5 py-2.5 rounded-lg bg-[#17161b] border border-white/[0.1] text-sm font-mono text-[#f4f1ea] focus:outline-none focus:border-[#e5a93c]"
              />
              <p className="text-[11px] text-[#9a948a]">
                Restricted to <span className="font-mono">localhost</span> / <span className="font-mono">127.0.0.1</span> for security. Make sure Ollama is running and the model is pulled.
              </p>
            </div>
          )}

          {/* Security & privacy note */}
          <div className="flex items-start gap-2.5 p-3.5 rounded-xl bg-[#16151a] border border-white/[0.07] text-[11px] text-[#b8ab98] leading-relaxed">
            <ShieldCheck className="w-4 h-4 text-[#e5a93c] shrink-0 mt-0.5" />
            <div>
              Your API key is stored <strong className="text-[#f4f1ea]">only in this browser’s local storage</strong>, is never logged by the server, and is <strong className="text-[#f4f1ea]">never included in JSON database exports</strong>. Requests go only to your local backend (<span className="font-mono">127.0.0.1</span>).
            </div>
          </div>
        </div>

        {/* Footer actions */}
        <div className="px-6 py-4 border-t border-white/[0.08] flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={handleClear}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs text-[#b8ab98] hover:text-[#f0b4a2] cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" />
            Clear Saved Key
          </button>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={handleTest}
              disabled={testing}
              className="px-4 py-2 rounded-lg text-xs font-medium bg-[#1f1e25] border border-white/[0.12] text-[#f4f1ea] hover:border-[#e5a93c] cursor-pointer disabled:opacity-50"
            >
              {testing ? 'Testing…' : 'Test Connection'}
            </button>
            <button
              type="button"
              onClick={handleSave}
              className="px-4 py-2 rounded-lg text-xs font-semibold bg-[#d96226] text-[#fff8ef] hover:bg-[#ef7835] cursor-pointer"
            >
              Save Settings
            </button>
          </div>
        </div>
      </motion.div>
    </motion.div>
  );
};
