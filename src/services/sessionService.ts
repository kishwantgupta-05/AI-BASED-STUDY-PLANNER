import { apiConfig, apiRequest, getActiveStorageUser, readStorage, writeStorage } from '../api/client';
import { INITIAL_SESSIONS } from '../data/mockData';
import { SessionStatus, StudySession } from '../types';
import { timeToMinutes } from '../utils/plannerEngine';

const STORAGE_KEY = 'studyflow_sessions_v1';

export interface SessionInput {
  subjectId: string;
  subjectName: string;
  title: string;
  date: string;
  startTime: string;
  endTime: string;
  status?: SessionStatus;
  notes?: string;
}

export interface ISessionService {
  getAllSync(): StudySession[];
  getAll(): Promise<StudySession[]>;
  create(input: SessionInput): Promise<StudySession>;
  update(id: string, updates: Partial<SessionInput>): Promise<StudySession>;
  updateStatus(id: string, status: SessionStatus): Promise<StudySession>;
  remove(id: string): Promise<void>;
}

function computeDuration(startTime: string, endTime: string): number {
  const s = timeToMinutes(startTime);
  const e = timeToMinutes(endTime);
  if (s >= 0 && e > s) return e - s;
  return 60;
}

function getFallback(): StudySession[] {
  return getActiveStorageUser() ? [] : INITIAL_SESSIONS;
}

export const sessionService: ISessionService = {
  getAllSync(): StudySession[] {
    return readStorage<StudySession[]>(STORAGE_KEY, getFallback());
  },

  async getAll(): Promise<StudySession[]> {
    if (!apiConfig.useMockAdapter) {
      return apiRequest<StudySession[]>('/v1/sessions?limit=100');
    }
    return readStorage<StudySession[]>(STORAGE_KEY, getFallback());
  },

  async create(input: SessionInput): Promise<StudySession> {
    if (!apiConfig.useMockAdapter) {
      return apiRequest<StudySession>('/v1/sessions', {
        method: 'POST',
        body: JSON.stringify(input),
      });
    }
    const list = readStorage<StudySession[]>(STORAGE_KEY, getFallback());
    const created: StudySession = {
      id: `ses-${Date.now()}`,
      subjectId: input.subjectId,
      subjectName: input.subjectName,
      title: input.title.trim(),
      date: input.date,
      startTime: input.startTime,
      endTime: input.endTime,
      durationMinutes: computeDuration(input.startTime, input.endTime),
      status: input.status ?? 'Pending',
      notes: input.notes?.trim(),
    };
    const next = [created, ...list];
    writeStorage(STORAGE_KEY, next);
    return created;
  },

  async update(id: string, updates: Partial<SessionInput>): Promise<StudySession> {
    if (!apiConfig.useMockAdapter) {
      return apiRequest<StudySession>(`/v1/sessions/${id}`, {
        method: 'PUT',
        body: JSON.stringify(updates),
      });
    }
    const list = readStorage<StudySession[]>(STORAGE_KEY, getFallback());
    let updatedItem: StudySession | null = null;
    const next = list.map((item) => {
      if (item.id !== id) return item;
      const startTime = updates.startTime ?? item.startTime;
      const endTime = updates.endTime ?? item.endTime;
      updatedItem = {
        ...item,
        ...updates,
        startTime,
        endTime,
        durationMinutes: computeDuration(startTime, endTime),
      };
      return updatedItem;
    });
    if (!updatedItem) throw new Error('Session not found');
    writeStorage(STORAGE_KEY, next);
    return updatedItem;
  },

  async updateStatus(id: string, status: SessionStatus): Promise<StudySession> {
    if (!apiConfig.useMockAdapter) {
      return apiRequest<StudySession>(`/v1/sessions/${id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      });
    }
    return this.update(id, { status });
  },

  async remove(id: string): Promise<void> {
    if (!apiConfig.useMockAdapter) {
      await apiRequest<void>(`/v1/sessions/${id}`, { method: 'DELETE' });
      return;
    }
    const list = readStorage<StudySession[]>(STORAGE_KEY, getFallback());
    writeStorage(
      STORAGE_KEY,
      list.filter((item) => item.id !== id),
    );
  },
};
