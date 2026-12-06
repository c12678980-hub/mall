import { api } from './api';
import type { StoreConfig } from './types';

let cached: Promise<StoreConfig> | null = null;

/** Single shared /api/config request for the whole app. */
export function loadConfig(force = false): Promise<StoreConfig> {
  if (!cached || force) cached = api.get<StoreConfig>('/config');
  return cached;
}

export function resetConfigCache() {
  cached = null;
}
