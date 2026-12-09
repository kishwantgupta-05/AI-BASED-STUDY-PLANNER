import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { subjectService, SubjectInput } from '../services/subjectService';
import { examService, ExamInput } from '../services/examService';
import { sessionService, SessionInput } from '../services/sessionService';
import { availabilityService } from '../services/availabilityService';
import { plannerService } from '../services/plannerService';
import { profileService } from '../services/profileService';
import { settingsService } from '../services/settingsService';
import { notificationService } from '../services/notificationService';
import { apiConfig, apiRequest, writeStorage } from '../api/client';
import {
  AppSettings,
  GeneratedStudyPlan,
  PlannerItem,
  SessionStatus,
  UserProfile,
  WeeklyAvailability,
} from '../types';
import { buildSessionsFromPlan } from '../utils/plannerEngine';
import { getLocalTodayIso, getMondayOfWeek } from '../utils/dateUtils';
import {
  INITIAL_AVAILABILITY,
  INITIAL_EXAMS,
  INITIAL_NOTIFICATIONS,
  INITIAL_SESSIONS,
  INITIAL_SUBJECTS,
  INITIAL_USER_PROFILE,
} from '../data/mockData';

export const QUERY_KEYS = {
  subjects: ['subjects'] as const,
  exams: ['exams'] as const,
  sessions: ['sessions'] as const,
  availability: ['availability'] as const,
  planner: ['planner'] as const,
  profile: ['profile'] as const,
  settings: ['settings'] as const,
  notifications: ['notifications'] as const,
};

export function useSubjects() {
  return useQuery({
    queryKey: QUERY_KEYS.subjects,
    queryFn: () => subjectService.getAll(),
    initialData: () => subjectService.getAllSync(),
  });
}

export function useSubjectMutations() {
  const qc = useQueryClient();
  const invalidate = () => {
    void qc.invalidateQueries({ queryKey: QUERY_KEYS.subjects });
    void qc.invalidateQueries({ queryKey: QUERY_KEYS.exams });
    void qc.invalidateQueries({ queryKey: QUERY_KEYS.sessions });
    void qc.invalidateQueries({ queryKey: QUERY_KEYS.planner });
  };

  const createSubject = useMutation({
    mutationFn: (input: SubjectInput) => subjectService.create(input),
    onSuccess: invalidate,
  });

  const updateSubject = useMutation({
    mutationFn: ({ id, updates }: { id: string; updates: Partial<SubjectInput> }) =>
      subjectService.update(id, updates),
    onSuccess: invalidate,
  });

  const deleteSubject = useMutation({
    mutationFn: (id: string) => subjectService.remove(id),
    onSuccess: invalidate,
  });

  return { createSubject, updateSubject, deleteSubject };
}

export function useExams() {
  return useQuery({
    queryKey: QUERY_KEYS.exams,
    queryFn: () => examService.getAll(),
    initialData: () => examService.getAllSync(),
  });
}

export function useExamMutations() {
  const qc = useQueryClient();
  const invalidate = () => {
    void qc.invalidateQueries({ queryKey: QUERY_KEYS.exams });
    void qc.invalidateQueries({ queryKey: QUERY_KEYS.planner });
    void qc.invalidateQueries({ queryKey: QUERY_KEYS.notifications });
  };

  const createExam = useMutation({
    mutationFn: (input: ExamInput) => examService.create(input),
    onSuccess: invalidate,
  });

  const updateExam = useMutation({
    mutationFn: ({ id, updates }: { id: string; updates: Partial<ExamInput> }) =>
      examService.update(id, updates),
    onSuccess: invalidate,
  });

  const deleteExam = useMutation({
    mutationFn: (id: string) => examService.remove(id),
    onSuccess: invalidate,
  });

  return { createExam, updateExam, deleteExam };
}

export function useSessions() {
  return useQuery({
    queryKey: QUERY_KEYS.sessions,
    queryFn: () => sessionService.getAll(),
    initialData: () => sessionService.getAllSync(),
  });
}

export function useSessionMutations() {
  const qc = useQueryClient();
  const invalidate = () => qc.invalidateQueries({ queryKey: QUERY_KEYS.sessions });

  const createSession = useMutation({
    mutationFn: (input: SessionInput) => sessionService.create(input),
    onSuccess: invalidate,
  });

  const updateSession = useMutation({
    mutationFn: ({ id, updates }: { id: string; updates: Partial<SessionInput> }) =>
      sessionService.update(id, updates),
    onSuccess: invalidate,
  });

  const updateSessionStatus = useMutation({
    mutationFn: ({ id, status }: { id: string; status: SessionStatus }) =>
      sessionService.updateStatus(id, status),
    onSuccess: () => {
      void invalidate();
      void qc.invalidateQueries({ queryKey: QUERY_KEYS.subjects });
      void qc.invalidateQueries({ queryKey: QUERY_KEYS.profile });
      void qc.invalidateQueries({ queryKey: QUERY_KEYS.notifications });
    },
  });

  const deleteSession = useMutation({
    mutationFn: (id: string) => sessionService.remove(id),
    onSuccess: invalidate,
  });

  return { createSession, updateSession, updateSessionStatus, deleteSession };
}

export function useAvailability() {
  return useQuery({
    queryKey: QUERY_KEYS.availability,
    queryFn: () => availabilityService.getAll(),
    initialData: () => availabilityService.getAllSync(),
  });
}

export function useAvailabilityMutations() {
  const qc = useQueryClient();
  const saveAvailability = useMutation({
    mutationFn: (next: WeeklyAvailability) => availabilityService.saveAll(next),
    onSuccess: (data) => qc.setQueryData(QUERY_KEYS.availability, data),
  });
  return { saveAvailability };
}

export function useGeneratedPlan() {
  const { data: subjects = [] } = useSubjects();
  const { data: exams = [] } = useExams();
  const { data: availability } = useAvailability();

  return useQuery({
    queryKey: [
      ...QUERY_KEYS.planner,
      subjects.length,
      exams.length,
    ],
    queryFn: () =>
      plannerService.getLatestPlan(subjects, exams, availability ?? INITIAL_AVAILABILITY),
    initialData: () => plannerService.getLatestPlanSync(subjects),
  });
}

export function usePlannerMutations() {
  const qc = useQueryClient();
  const { data: subjects = [] } = useSubjects();
  const { data: exams = [] } = useExams();
  const { data: availability } = useAvailability();

  const generatePlan = useMutation({
    mutationFn: (variationSeed: number = 0) =>
      plannerService.generatePlan(
        subjects,
        exams,
        availability ?? INITIAL_AVAILABILITY,
        variationSeed,
      ),
    onSuccess: (data) => {
      qc.setQueriesData({ queryKey: QUERY_KEYS.planner }, data);
    },
  });

  const updatePlanItems = useMutation({
    mutationFn: (items: PlannerItem[]) => plannerService.updatePlanItems(items),
    onSuccess: (data) => {
      if (data) {
        qc.setQueriesData({ queryKey: QUERY_KEYS.planner }, data);
      }
    },
  });

  return { generatePlan, updatePlanItems };
}

export function useProfile() {
  return useQuery({
    queryKey: QUERY_KEYS.profile,
    queryFn: () => profileService.getProfile(),
    initialData: () => profileService.getProfileSync(),
  });
}

export function useProfileMutations() {
  const qc = useQueryClient();
  const updateProfile = useMutation({
    mutationFn: (updates: Partial<UserProfile>) => profileService.updateProfile(updates),
    onSuccess: (data) => qc.setQueryData(QUERY_KEYS.profile, data),
  });
  return { updateProfile };
}

export function useSettings() {
  return useQuery({
    queryKey: QUERY_KEYS.settings,
    queryFn: () => settingsService.getSettings(),
    initialData: () => settingsService.getSettingsSync(),
  });
}

export function useSettingsMutations() {
  const qc = useQueryClient();
  const saveSettings = useMutation({
    mutationFn: (next: AppSettings) => settingsService.saveSettings(next),
    onSuccess: (data) => qc.setQueryData(QUERY_KEYS.settings, data),
  });
  return { saveSettings };
}

export function useNotifications() {
  return useQuery({
    queryKey: QUERY_KEYS.notifications,
    queryFn: () => notificationService.getAll(),
    initialData: () => notificationService.getAllSync(),
  });
}

export function useNotificationMutations() {
  const qc = useQueryClient();
  const markAsRead = useMutation({
    mutationFn: (id: string) => notificationService.markAsRead(id),
    onSuccess: (data) => qc.setQueryData(QUERY_KEYS.notifications, data),
  });
  const markAllAsRead = useMutation({
    mutationFn: () => notificationService.markAllAsRead(),
    onSuccess: (data) => qc.setQueryData(QUERY_KEYS.notifications, data),
  });
  const clearNotification = useMutation({
    mutationFn: (id: string) => notificationService.clearOne(id),
    onSuccess: (data) => qc.setQueryData(QUERY_KEYS.notifications, data),
  });

  return { markAsRead, markAllAsRead, clearNotification };
}

export function useApplyPlanToSchedule() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({
      plan,
      availability,
    }: {
      plan: GeneratedStudyPlan;
      availability: WeeklyAvailability;
    }) => {
      if (!apiConfig.useMockAdapter && plan.id && plan.id !== 'empty-plan') {
        const result = await apiRequest<{ createdSessionsCount: number }>(
          `/v1/planner/${plan.id}/publish`,
          { method: 'POST' },
        );
        return result.createdSessionsCount ?? 0;
      }

      const mondayIso = getLocalTodayIso(getMondayOfWeek(new Date()));
      const drafts = buildSessionsFromPlan(plan, availability, mondayIso);
      const existing = sessionService.getAllSync();
      let createdCount = 0;

      for (const draft of drafts) {
        const duplicate = existing.some(
          (s) =>
            s.subjectId === draft.subjectId &&
            s.date === draft.date &&
            s.startTime === draft.startTime,
        );
        if (!duplicate) {
          await sessionService.create(draft);
          createdCount += 1;
        }
      }
      return createdCount;
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: QUERY_KEYS.sessions });
      void qc.invalidateQueries({ queryKey: QUERY_KEYS.planner });
      void qc.invalidateQueries({ queryKey: QUERY_KEYS.notifications });
    },
  });
}

export function useSeedSampleWorkspace() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async () => {
      writeStorage('studyflow_subjects_v1', INITIAL_SUBJECTS);
      writeStorage('studyflow_exams_v1', INITIAL_EXAMS);
      writeStorage('studyflow_sessions_v1', INITIAL_SESSIONS);
      writeStorage('studyflow_availability_v1', INITIAL_AVAILABILITY);
      writeStorage('studyflow_notifications_v1', INITIAL_NOTIFICATIONS);
      await profileService.updateProfile({
        studyStreakDays: INITIAL_USER_PROFILE.studyStreakDays,
      });
    },
    onSuccess: () => {
      void qc.invalidateQueries();
    },
  });
}
