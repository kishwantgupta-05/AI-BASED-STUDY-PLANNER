import { apiConfig, apiRequest, getAuthToken, readStorage, writeStorage } from '../api/client';
import { Exam, GeneratedStudyPlan, PlannerItem, Subject, WeeklyAvailability } from '../types';

const STORAGE_KEY = 'studyflow_generated_plan_v1';

export interface IPlannerService {
  getLatestPlanSync(subjects: Subject[]): GeneratedStudyPlan;
  getLatestPlan(
    subjects: Subject[],
    exams: Exam[],
    availability: WeeklyAvailability,
  ): Promise<GeneratedStudyPlan>;
  generatePlan(
    subjects: Subject[],
    exams: Exam[],
    availability: WeeklyAvailability,
    variationSeed?: number,
  ): Promise<GeneratedStudyPlan>;
  updatePlanItems(items: PlannerItem[]): Promise<GeneratedStudyPlan | null>;
}

const EMPTY_PLAN: GeneratedStudyPlan = {
  id: 'empty-plan',
  generatedAt: '',
  weekLabel: "This Week's Plan",
  isDemoResult: false,
  methodologyNote:
    'Click Generate Plan to create a personalized Gemini AI study schedule from your subjects, exams, and availability.',
  totalPlannedHours: 0,
  items: [],
};

export const plannerService: IPlannerService = {
  getLatestPlanSync(subjects): GeneratedStudyPlan {
    if (subjects.length === 0) {
      return EMPTY_PLAN;
    }
    const existing = readStorage<GeneratedStudyPlan | null>(STORAGE_KEY, null);
    if (existing && existing.items.length > 0) {
      return existing;
    }
    return EMPTY_PLAN;
  },

  async getLatestPlan(subjects): Promise<GeneratedStudyPlan> {
    if (!apiConfig.useMockAdapter) {
      try {
        const remotePlan = await apiRequest<GeneratedStudyPlan | null>('/v1/planner/weekly');
        if (remotePlan && remotePlan.items.length > 0) {
          writeStorage(STORAGE_KEY, remotePlan);
          return remotePlan;
        }
      } catch {
        // Fall back gracefully to local cache if weekly plan has not been saved yet
      }
    }
    return this.getLatestPlanSync(subjects);
  },

  async generatePlan(
    subjects,
    exams,
    availability,
    variationSeed = 0,
  ): Promise<GeneratedStudyPlan> {
    const base = apiConfig.baseUrl ? apiConfig.baseUrl.replace(/\/$/, '') : '/api';
    const token = await getAuthToken();
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
    };
    if (token) {
      headers.Authorization = `Bearer ${token}`;
    }

    const response = await fetch(`${base}/v1/planner/generate`, {
      method: 'POST',
      headers,
      body: JSON.stringify({ subjects, exams, availability, variationSeed }),
    });

    const raw = (await response.json().catch(() => ({}))) as {
      success?: boolean;
      data?: GeneratedStudyPlan;
      message?: string;
      error?: string;
    } & Partial<GeneratedStudyPlan>;

    if (!response.ok) {
      throw new Error(
        raw.message || raw.error || `AI planner request failed (${response.status}).`,
      );
    }

    const generated = (
      raw && typeof raw === 'object' && raw.success === true && 'data' in raw && raw.data
        ? raw.data
        : raw
    ) as GeneratedStudyPlan;

    writeStorage(STORAGE_KEY, generated);
    return generated;
  },

  async updatePlanItems(items: PlannerItem[]): Promise<GeneratedStudyPlan | null> {
    const existing = readStorage<GeneratedStudyPlan | null>(STORAGE_KEY, null);
    if (!existing) return null;

    if (!apiConfig.useMockAdapter && existing.id && existing.id !== 'empty-plan') {
      const updatedRemote = await apiRequest<GeneratedStudyPlan>(`/v1/planner/${existing.id}`, {
        method: 'PUT',
        body: JSON.stringify({ items }),
      });
      writeStorage(STORAGE_KEY, updatedRemote);
      return updatedRemote;
    }

    const totalPlannedHours =
      Math.round(items.reduce((sum, item) => sum + item.recommendedHours, 0) * 10) / 10;
    const updated: GeneratedStudyPlan = {
      ...existing,
      items,
      totalPlannedHours,
    };
    writeStorage(STORAGE_KEY, updated);
    return updated;
  },
};
