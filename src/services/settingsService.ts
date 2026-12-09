import { apiConfig, apiRequest, readStorage, writeStorage } from '../api/client';
import { INITIAL_SETTINGS } from '../data/mockData';
import { AppSettings } from '../types';

const STORAGE_KEY = 'studyflow_settings_v1';

export interface ISettingsService {
  getSettings(): Promise<AppSettings>;
  getSettingsSync(): AppSettings;
  saveSettings(settings: AppSettings): Promise<AppSettings>;
}

function emitSettingsUpdated(settings: AppSettings): void {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent<AppSettings>('studyflow:settings-updated', { detail: settings }));
  }
}

export const settingsService: ISettingsService = {
  getSettingsSync(): AppSettings {
    return readStorage<AppSettings>(STORAGE_KEY, INITIAL_SETTINGS);
  },

  async getSettings(): Promise<AppSettings> {
    if (!apiConfig.useMockAdapter) {
      const remote = await apiRequest<AppSettings>('/v1/settings');
      writeStorage(STORAGE_KEY, remote);
      emitSettingsUpdated(remote);
      return remote;
    }
    return readStorage<AppSettings>(STORAGE_KEY, INITIAL_SETTINGS);
  },

  async saveSettings(settings: AppSettings): Promise<AppSettings> {
    if (!apiConfig.useMockAdapter) {
      const saved = await apiRequest<AppSettings>('/v1/settings', {
        method: 'PUT',
        body: JSON.stringify(settings),
      });
      writeStorage(STORAGE_KEY, saved);
      emitSettingsUpdated(saved);
      return saved;
    }
    writeStorage(STORAGE_KEY, settings);
    emitSettingsUpdated(settings);
    return settings;
  },
};
