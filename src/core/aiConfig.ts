export type AIProviderId = 'gemini' | 'openai' | 'anthropic' | 'openrouter' | 'ollama';

export interface AIConfig {
  provider: AIProviderId;
  model: string;
  apiKey: string;
  baseUrl?: string;
}

export interface AIProviderMeta {
  id: AIProviderId;
  label: string;
  shortLabel: string;
  requiresKey: boolean;
  defaultModel: string;
  defaultBaseUrl?: string;
  keyPlaceholder: string;
  keyHelpUrl: string;
  presetModels: string[];
  description: string;
}

export const AI_PROVIDERS: AIProviderMeta[] = [
  {
    id: 'gemini',
    label: 'Google Gemini',
    shortLabel: 'Gemini',
    requiresKey: true,
    defaultModel: 'gemini-2.5-flash',
    keyPlaceholder: 'AIzaSy...',
    keyHelpUrl: 'https://aistudio.google.com/apikey',
    presetModels: ['gemini-2.5-flash', 'gemini-2.5-pro', 'gemini-2.0-flash'],
    description: 'Fast, generous free tier, great for resume parsing & goal planning.',
  },
  {
    id: 'openai',
    label: 'OpenAI',
    shortLabel: 'OpenAI',
    requiresKey: true,
    defaultModel: 'gpt-4o-mini',
    keyPlaceholder: 'sk-...',
    keyHelpUrl: 'https://platform.openai.com/api-keys',
    presetModels: ['gpt-4o-mini', 'gpt-4o', 'gpt-4.1-mini', 'gpt-4.1'],
    description: 'Reliable structured output and sharp strategic chat.',
  },
  {
    id: 'anthropic',
    label: 'Anthropic Claude',
    shortLabel: 'Claude',
    requiresKey: true,
    defaultModel: 'claude-sonnet-4-20250514',
    keyPlaceholder: 'sk-ant-...',
    keyHelpUrl: 'https://console.anthropic.com/settings/keys',
    presetModels: ['claude-sonnet-4-20250514', 'claude-3-5-haiku-20241022', 'claude-opus-4-20250514'],
    description: 'Strong nuance for personal strategy and trade-off discussions.',
  },
  {
    id: 'openrouter',
    label: 'OpenRouter',
    shortLabel: 'OpenRouter',
    requiresKey: true,
    defaultModel: 'google/gemini-2.5-flash',
    keyPlaceholder: 'sk-or-v1-...',
    keyHelpUrl: 'https://openrouter.ai/keys',
    presetModels: [
      'google/gemini-2.5-flash',
      'anthropic/claude-sonnet-4',
      'openai/gpt-4o-mini',
      'meta-llama/llama-3.3-70b-instruct',
    ],
    description: 'Access hundreds of models from one API key.',
  },
  {
    id: 'ollama',
    label: 'Ollama (Local)',
    shortLabel: 'Ollama',
    requiresKey: false,
    defaultModel: 'llama3.2',
    defaultBaseUrl: 'http://127.0.0.1:11434',
    keyPlaceholder: 'Not required for local Ollama',
    keyHelpUrl: 'https://ollama.com/download',
    presetModels: ['llama3.2', 'qwen2.5', 'mistral', 'gemma3'],
    description: '100% private on your computer. No API key or internet required.',
  },
];

export const DEFAULT_AI_CONFIG: AIConfig = {
  provider: 'gemini',
  model: 'gemini-2.5-flash',
  apiKey: '',
  baseUrl: '',
};

const AI_CONFIG_STORAGE_KEY = 'sacred_timeline_ai_config';

export function getProviderMeta(id: AIProviderId): AIProviderMeta {
  return AI_PROVIDERS.find((p) => p.id === id) ?? AI_PROVIDERS[0];
}

export function loadAIConfig(): AIConfig {
  try {
    const raw = localStorage.getItem(AI_CONFIG_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_AI_CONFIG };
    const parsed = JSON.parse(raw) as Partial<AIConfig>;
    const validProvider = AI_PROVIDERS.some((p) => p.id === parsed.provider)
      ? (parsed.provider as AIProviderId)
      : DEFAULT_AI_CONFIG.provider;
    const meta = getProviderMeta(validProvider);
    return {
      provider: validProvider,
      model: typeof parsed.model === 'string' && parsed.model.trim() ? parsed.model.trim() : meta.defaultModel,
      apiKey: typeof parsed.apiKey === 'string' ? parsed.apiKey.trim() : '',
      baseUrl: typeof parsed.baseUrl === 'string' ? parsed.baseUrl.trim() : '',
    };
  } catch {
    return { ...DEFAULT_AI_CONFIG };
  }
}

export function saveAIConfig(config: AIConfig): void {
  try {
    const sanitized: AIConfig = {
      provider: config.provider,
      model: config.model.trim() || getProviderMeta(config.provider).defaultModel,
      apiKey: config.apiKey.trim(),
      baseUrl: config.baseUrl?.trim() || '',
    };
    localStorage.setItem(AI_CONFIG_STORAGE_KEY, JSON.stringify(sanitized));
  } catch {
    // Ignore storage quota or privacy-mode errors
  }
}

export function clearAIConfig(): void {
  try {
    localStorage.removeItem(AI_CONFIG_STORAGE_KEY);
  } catch {
    // Ignore storage errors
  }
}
