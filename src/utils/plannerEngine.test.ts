import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildSessionsFromPlan,
  calculateStudyProgress,
  computeExamCountdown,
  generateRuleBasedStudyPlan,
  searchStudyFlowData,
  validateAvailabilitySlot,
} from './plannerEngine';
import { setActiveStorageUser } from '../api/client';
import { subjectService } from '../services/subjectService';
import { examService } from '../services/examService';
import { sessionService } from '../services/sessionService';
import { profileService } from '../services/profileService';
import { dashboardService } from '../services/dashboardService';
import type { AvailabilitySlot, Exam, StudySession, Subject, WeeklyAvailability } from '../types';

test('validateAvailabilitySlot rejects startTime >= endTime and overlaps', () => {
  const existing: AvailabilitySlot[] = [
    { id: 's1', day: 'Monday', startTime: '09:00', endTime: '11:00', isAvailable: true },
  ];

  assert.equal(
    validateAvailabilitySlot({ startTime: '12:00', endTime: '10:00' }, existing).valid,
    false,
  );
  assert.equal(
    validateAvailabilitySlot({ startTime: '10:00', endTime: '12:00' }, existing).valid,
    false,
  );
  assert.equal(
    validateAvailabilitySlot({ startTime: '11:00', endTime: '13:00' }, existing).valid,
    true,
  );
  assert.equal(
    validateAvailabilitySlot({ id: 's1', startTime: '09:00', endTime: '11:30' }, existing).valid,
    true,
  );
});

test('calculateStudyProgress computes completion rate and hours accurately', () => {
  const sessions: StudySession[] = [
    {
      id: '1',
      subjectId: 'sub1',
      subjectName: 'Mathematics',
      title: 'Linear Algebra',
      date: '2026-12-08',
      startTime: '09:00',
      endTime: '10:30',
      durationMinutes: 90,
      status: 'Done',
    },
    {
      id: '2',
      subjectId: 'sub2',
      subjectName: 'Data Structures',
      title: 'Graphs',
      date: '2026-12-08',
      startTime: '14:00',
      endTime: '15:00',
      durationMinutes: 60,
      status: 'Pending',
    },
    {
      id: '3',
      subjectId: 'sub3',
      subjectName: 'Database Systems',
      title: 'Normalization',
      date: '2026-12-07',
      startTime: '16:00',
      endTime: '17:00',
      durationMinutes: 60,
      status: 'Missed',
    },
  ];

  const stats = calculateStudyProgress(sessions);
  assert.equal(stats.total, 3);
  assert.equal(stats.completed, 1);
  assert.equal(stats.pending, 1);
  assert.equal(stats.missed, 1);
  assert.equal(stats.completionRate, 33);
  assert.equal(stats.completedHours, 1.5);
});

test('computeExamCountdown classifies critical, upcoming, scheduled, and past exams', () => {
  assert.equal(computeExamCountdown('2026-12-10', '2026-12-08').urgency, 'critical');
  assert.equal(computeExamCountdown('2026-12-18', '2026-12-08').urgency, 'upcoming');
  assert.equal(computeExamCountdown('2027-01-10', '2026-12-08').urgency, 'scheduled');
  assert.equal(computeExamCountdown('2026-12-01', '2026-12-08').isPast, true);
});

test('generateRuleBasedStudyPlan prioritizes difficult subjects with closer exams', () => {
  const subjects: Subject[] = [
    {
      id: 'sub1',
      name: 'Mathematics',
      difficulty: 'Difficult',
      progress: 45,
      targetHoursPerWeek: 8,
      updatedAt: '2026-12-01',
    },
    {
      id: 'sub2',
      name: 'Technical Writing',
      difficulty: 'Easy',
      progress: 90,
      targetHoursPerWeek: 3,
      updatedAt: '2026-12-01',
    },
  ];
  const exams: Exam[] = [
    {
      id: 'ex1',
      subjectId: 'sub1',
      subjectName: 'Mathematics',
      title: 'Midterm II',
      examDate: '2026-12-13',
      createdAt: '2026-12-01',
    },
  ];
  const availability: WeeklyAvailability = {
    Monday: [{ id: 'a1', day: 'Monday', startTime: '08:00', endTime: '12:00', isAvailable: true }],
    Tuesday: [{ id: 'a2', day: 'Tuesday', startTime: '18:00', endTime: '21:00', isAvailable: true }],
    Wednesday: [{ id: 'a3', day: 'Wednesday', startTime: '08:00', endTime: '12:00', isAvailable: true }],
    Thursday: [],
    Friday: [{ id: 'a4', day: 'Friday', startTime: '14:00', endTime: '18:00', isAvailable: true }],
    Saturday: [],
    Sunday: [],
  };

  const plan = generateRuleBasedStudyPlan(subjects, exams, availability, '2026-12-08');
  assert.equal(plan.isDemoResult, true);
  assert.equal(plan.items[0].subjectName, 'Mathematics');
  assert.equal(plan.items[0].priority, 'High');
  assert.ok(plan.items[0].recommendedHours >= plan.items[1].recommendedHours);
});

test('searchStudyFlowData finds matching records across categories', () => {
  const results = searchStudyFlowData('graph', {
    subjects: [
      { id: '1', name: 'Data Structures', difficulty: 'Difficult', progress: 60, targetHoursPerWeek: 6, updatedAt: '2026-12-01' },
    ],
    exams: [],
    sessions: [
      {
        id: 's1',
        subjectId: '1',
        subjectName: 'Data Structures',
        title: 'Graph Traversal Lab',
        date: '2026-12-08',
        startTime: '09:00',
        endTime: '10:30',
        durationMinutes: 90,
        status: 'Pending',
      },
    ],
    plannerItems: [],
  });

  assert.equal(results.length, 1);
  assert.equal(results[0].category, 'Session');
});

test('authenticated user starts with an empty workspace and zeroed dashboard summary', async () => {
  setActiveStorageUser('user_new_account_test');
  try {
    const subjects = subjectService.getAllSync();
    const exams = examService.getAllSync();
    const sessions = sessionService.getAllSync();
    const profile = profileService.getProfileSync();

    assert.equal(subjects.length, 0);
    assert.equal(exams.length, 0);
    assert.equal(sessions.length, 0);
    assert.equal(profile.studyStreakDays, 0);

    const summary = await dashboardService.getSummary(sessions, exams, profile, -1);
    assert.equal(summary.studyHoursThisWeek, 0);
    assert.equal(summary.completedSessionsCount, 0);
    assert.equal(summary.upcomingExamsCount, 0);
    assert.equal(summary.studyStreakDays, 0);
    assert.equal(summary.weeklyChart.every((d) => d.hours === 0), true);
  } finally {
    setActiveStorageUser(null);
  }

  assert.ok(subjectService.getAllSync().length > 0);
});

test('buildSessionsFromPlan schedules weekly study blocks inside availability slots', () => {
  const plan = generateRuleBasedStudyPlan(
    [
      {
        id: 'sub1',
        name: 'Mathematics',
        difficulty: 'Difficult',
        progress: 40,
        targetHoursPerWeek: 6,
        updatedAt: '2026-12-08',
      },
    ],
    [],
    {
      Monday: [{ id: 'a1', day: 'Monday', startTime: '08:30', endTime: '11:30', isAvailable: true }],
      Tuesday: [],
      Wednesday: [{ id: 'a2', day: 'Wednesday', startTime: '14:00', endTime: '17:00', isAvailable: true }],
      Thursday: [],
      Friday: [],
      Saturday: [],
      Sunday: [],
    },
    '2026-12-08',
  );

  const drafts = buildSessionsFromPlan(
    plan,
    {
      Monday: [{ id: 'a1', day: 'Monday', startTime: '08:30', endTime: '11:30', isAvailable: true }],
      Tuesday: [],
      Wednesday: [{ id: 'a2', day: 'Wednesday', startTime: '14:00', endTime: '17:00', isAvailable: true }],
      Thursday: [],
      Friday: [],
      Saturday: [],
      Sunday: [],
    },
    '2026-12-07',
  );

  assert.ok(drafts.length > 0);
  assert.equal(drafts[0].subjectId, 'sub1');
  assert.equal(drafts[0].date, '2026-12-07');
  assert.equal(drafts[0].startTime, '08:30');
});
