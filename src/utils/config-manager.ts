/**
 * LLM 配置管理器
 * 负责保存和读取 API 配置到 chrome.storage.local
 */

import type { LLMConfig } from '../types/llm';
import { DEFAULT_LLM_CONFIG } from '../types/llm';

const STORAGE_KEY = 'llmConfig';

/**
 * 保存 LLM 配置到 chrome.storage.local
 */
export async function saveConfig(config: LLMConfig): Promise<void> {
  await chrome.storage.local.set({ [STORAGE_KEY]: config });
}

/**
 * 从 chrome.storage.local 读取 LLM 配置
 * 如果没有配置，返回默认值
 */
export async function getConfig(): Promise<LLMConfig> {
  const result = await chrome.storage.local.get(STORAGE_KEY);
  if (result[STORAGE_KEY]) {
    return {
      ...DEFAULT_LLM_CONFIG,
      ...result[STORAGE_KEY]
    };
  }
  return { ...DEFAULT_LLM_CONFIG };
}

/**
 * 检查配置是否完整（有效）
 * 需要 baseURL 和 apiKey 都存在
 */
export async function isConfigured(): Promise<boolean> {
  const config = await getConfig();
  return !!(config.baseURL && config.apiKey);
}

/**
 * 检查给定配置是否有效
 */
export function isValidConfig(config: LLMConfig): boolean {
  return !!(
    config.baseURL &&
    config.baseURL.trim() !== '' &&
    config.apiKey &&
    config.apiKey.trim() !== ''
  );
}

/**
 * 清除配置
 */
export async function clearConfig(): Promise<void> {
  await chrome.storage.local.remove(STORAGE_KEY);
}

/**
 * 获取默认配置
 */
export function getDefaultConfig(): LLMConfig {
  return { ...DEFAULT_LLM_CONFIG };
}
