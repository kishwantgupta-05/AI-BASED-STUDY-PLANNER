import { apiConfig, apiRequest, getActiveStorageUser, readStorage, writeStorage } from '../api/client';
import { INITIAL_SUBJECTS } from '../data/mockData';
import { DifficultyLevel, Subject } from '../types';
import { getLocalTodayIso } from '../utils/dateUtils';

const STORAGE_KEY = 'studyflow_subjects_v1';

export interface SubjectInput {
  name: string;
  difficulty: DifficultyLevel;
  progress?: number;
  targetHoursPerWeek?: number;
}

export interface ISubjectService {
  getAllSync(): Subject[];
  getAll(): Promise<Subject[]>;
  create(input: SubjectInput): Promise<Subject>;
  update(id: string, updates: Partial<SubjectInput>): Promise<Subject>;
  remove(id: string): Promise<void>;
}

function getFallback(): Subject[] {
  return getActiveStorageUser() ? [] : INITIAL_SUBJECTS;
}

export const subjectService: ISubjectService = {
  getAllSync(): Subject[] {
    return readStorage<Subject[]>(STORAGE_KEY, getFallback());
  },

  async getAll(): Promise<Subject[]> {
    if (!apiConfig.useMockAdapter) {
      return apiRequest<Subject[]>('/v1/subjects?limit=100');
    }
    return readStorage<Subject[]>(STORAGE_KEY, getFallback());
  },

  async create(input: SubjectInput): Promise<Subject> {
    if (!apiConfig.useMockAdapter) {
      return apiRequest<Subject>('/v1/subjects', { method: 'POST', body: JSON.stringify(input) });
    }
    const list = readStorage<Subject[]>(STORAGE_KEY, getFallback());
    const created: Subject = {
      id: `sub-${Date.now()}`,
      name: input.name.trim(),
      difficulty: input.difficulty,
      progress: input.progress ?? 0,
      targetHoursPerWeek: input.targetHoursPerWeek ?? 4,
      updatedAt: getLocalTodayIso(),
    };
    const next = [created, ...list];
    writeStorage(STORAGE_KEY, next);
    return created;
  },

  async update(id: string, updates: Partial<SubjectInput>): Promise<Subject> {
    if (!apiConfig.useMockAdapter) {
      return apiRequest<Subject>(`/v1/subjects/${id}`, {
        method: 'PUT',
        body: JSON.stringify(updates),
      });
    }
    const list = readStorage<Subject[]>(STORAGE_KEY, getFallback());
    let updatedItem: Subject | null = null;
    const next = list.map((item) => {
      if (item.id !== id) return item;
      updatedItem = {
        ...item,
        ...updates,
        name: updates.name !== undefined ? updates.name.trim() : item.name,
        updatedAt: getLocalTodayIso(),
      };
      return updatedItem;
    });
    if (!updatedItem) throw new Error('Subject not found');
    writeStorage(STORAGE_KEY, next);
    return updatedItem;
  },

  async remove(id: string): Promise<void> {
    if (!apiConfig.useMockAdapter) {
      await apiRequest<void>(`/v1/subjects/${id}`, { method: 'DELETE' });
      return;
    }
    const list = readStorage<Subject[]>(STORAGE_KEY, getFallback());
    writeStorage(
      STORAGE_KEY,
      list.filter((item) => item.id !== id),
    );
  },
};
