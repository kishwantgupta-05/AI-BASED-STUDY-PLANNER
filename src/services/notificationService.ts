import { apiConfig, apiRequest, getActiveStorageUser, readStorage, writeStorage } from '../api/client';
import { INITIAL_NOTIFICATIONS } from '../data/mockData';
import { AppNotification } from '../types';

const STORAGE_KEY = 'studyflow_notifications_v1';

export interface INotificationService {
  getAllSync(): AppNotification[];
  getAll(): Promise<AppNotification[]>;
  markAsRead(id: string): Promise<AppNotification[]>;
  markAllAsRead(): Promise<AppNotification[]>;
  clearOne(id: string): Promise<AppNotification[]>;
}

function getFallback(): AppNotification[] {
  return getActiveStorageUser() ? [] : INITIAL_NOTIFICATIONS;
}

export const notificationService: INotificationService = {
  getAllSync(): AppNotification[] {
    return readStorage<AppNotification[]>(STORAGE_KEY, getFallback());
  },

  async getAll(): Promise<AppNotification[]> {
    if (!apiConfig.useMockAdapter) {
      return apiRequest<AppNotification[]>('/v1/notifications');
    }
    return readStorage<AppNotification[]>(STORAGE_KEY, getFallback());
  },

  async markAsRead(id: string): Promise<AppNotification[]> {
    if (!apiConfig.useMockAdapter) {
      return apiRequest<AppNotification[]>(`/v1/notifications/${id}/read`, { method: 'PATCH' });
    }
    const list = readStorage<AppNotification[]>(STORAGE_KEY, getFallback());
    const next = list.map((n) => (n.id === id ? { ...n, read: true } : n));
    writeStorage(STORAGE_KEY, next);
    return next;
  },

  async markAllAsRead(): Promise<AppNotification[]> {
    if (!apiConfig.useMockAdapter) {
      return apiRequest<AppNotification[]>('/v1/notifications/read-all', { method: 'PATCH' });
    }
    const list = readStorage<AppNotification[]>(STORAGE_KEY, getFallback());
    const next = list.map((n) => ({ ...n, read: true }));
    writeStorage(STORAGE_KEY, next);
    return next;
  },

  async clearOne(id: string): Promise<AppNotification[]> {
    if (!apiConfig.useMockAdapter) {
      return apiRequest<AppNotification[]>(`/v1/notifications/${id}`, { method: 'DELETE' });
    }
    const list = readStorage<AppNotification[]>(STORAGE_KEY, getFallback());
    const next = list.filter((n) => n.id !== id);
    writeStorage(STORAGE_KEY, next);
    return next;
  },
};
