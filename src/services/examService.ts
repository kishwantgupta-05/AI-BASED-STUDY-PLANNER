import { apiConfig, apiRequest, getActiveStorageUser, readStorage, writeStorage } from '../api/client';
import { INITIAL_EXAMS } from '../data/mockData';
import { Exam } from '../types';
import { getLocalTodayIso } from '../utils/dateUtils';

const STORAGE_KEY = 'studyflow_exams_v1';

export interface ExamInput {
  subjectId: string;
  subjectName: string;
  title: string;
  examDate: string;
  syllabusTopics?: string;
}

export interface IExamService {
  getAllSync(): Exam[];
  getAll(): Promise<Exam[]>;
  create(input: ExamInput): Promise<Exam>;
  update(id: string, updates: Partial<ExamInput>): Promise<Exam>;
  remove(id: string): Promise<void>;
}

function getFallback(): Exam[] {
  return getActiveStorageUser() ? [] : INITIAL_EXAMS;
}

export const examService: IExamService = {
  getAllSync(): Exam[] {
    return readStorage<Exam[]>(STORAGE_KEY, getFallback());
  },

  async getAll(): Promise<Exam[]> {
    if (!apiConfig.useMockAdapter) {
      return apiRequest<Exam[]>('/v1/exams?limit=100');
    }
    return readStorage<Exam[]>(STORAGE_KEY, getFallback());
  },

  async create(input: ExamInput): Promise<Exam> {
    if (!apiConfig.useMockAdapter) {
      return apiRequest<Exam>('/v1/exams', { method: 'POST', body: JSON.stringify(input) });
    }
    const list = readStorage<Exam[]>(STORAGE_KEY, getFallback());
    const created: Exam = {
      id: `exam-${Date.now()}`,
      subjectId: input.subjectId,
      subjectName: input.subjectName,
      title: input.title.trim(),
      examDate: input.examDate,
      syllabusTopics: input.syllabusTopics?.trim(),
      createdAt: getLocalTodayIso(),
    };
    const next = [...list, created].sort((a, b) => a.examDate.localeCompare(b.examDate));
    writeStorage(STORAGE_KEY, next);
    return created;
  },

  async update(id: string, updates: Partial<ExamInput>): Promise<Exam> {
    if (!apiConfig.useMockAdapter) {
      return apiRequest<Exam>(`/v1/exams/${id}`, { method: 'PUT', body: JSON.stringify(updates) });
    }
    const list = readStorage<Exam[]>(STORAGE_KEY, getFallback());
    let updatedItem: Exam | null = null;
    const next = list.map((item) => {
      if (item.id !== id) return item;
      updatedItem = {
        ...item,
        ...updates,
        title: updates.title !== undefined ? updates.title.trim() : item.title,
      };
      return updatedItem;
    });
    if (!updatedItem) throw new Error('Exam not found');
    writeStorage(STORAGE_KEY, next);
    return updatedItem;
  },

  async remove(id: string): Promise<void> {
    if (!apiConfig.useMockAdapter) {
      await apiRequest<void>(`/v1/exams/${id}`, { method: 'DELETE' });
      return;
    }
    const list = readStorage<Exam[]>(STORAGE_KEY, getFallback());
    writeStorage(
      STORAGE_KEY,
      list.filter((item) => item.id !== id),
    );
  },
};
