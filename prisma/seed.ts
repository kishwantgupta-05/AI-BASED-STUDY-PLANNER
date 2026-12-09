import 'dotenv/config';
import { PrismaClient } from '@prisma/client';
import { addDays, format } from 'date-fns';

const prisma = new PrismaClient();

async function seed() {
  const demoClerkId = process.env.SEED_CLERK_USER_ID || 'user_studyflow_demo_seed';
  const today = new Date();
  const todayIso = format(today, 'yyyy-MM-dd');

  const user = await prisma.user.upsert({
    where: { clerkUserId: demoClerkId },
    update: {
      fullName: 'Aarav Sharma',
      firstName: 'Aarav',
      lastName: 'Sharma',
      university: 'National Institute of Technology',
      major: 'B.Tech Computer Science',
    },
    create: {
      clerkUserId: demoClerkId,
      email: 'aarav.sharma@studyflow.edu',
      firstName: 'Aarav',
      lastName: 'Sharma',
      fullName: 'Aarav Sharma',
      university: 'National Institute of Technology',
      major: 'B.Tech Computer Science',
      studyStreakDays: 5,
    },
  });

  await prisma.userSettings.upsert({
    where: { userId: user.id },
    update: {},
    create: {
      userId: user.id,
      theme: 'system',
      timezone: 'Asia/Kolkata',
      dailyGoalHours: 4,
      preferredSessionMins: 90,
      examReminderDays: 3,
      aiRebalancing: true,
      emailDigest: false,
    },
  });

  await prisma.reminderPreference.upsert({
    where: { userId: user.id },
    update: {},
    create: {
      userId: user.id,
      examRemindersEnabled: true,
      examReminderDaysBefore: [7, 3, 1],
      studyRemindersEnabled: true,
      studyReminderMinutesBefore: 30,
      emailEnabled: false,
      inAppEnabled: true,
    },
  });

  const subjectDefs = [
    {
      name: 'Linear Algebra & Calculus',
      description: 'Eigenvalues, vector spaces, multivariable calculus',
      difficulty: 'Difficult',
      progress: 55,
      targetHoursPerWeek: 8,
      color: '#C69235',
    },
    {
      name: 'Data Structures & Algorithms',
      description: 'Graphs, dynamic programming, trees',
      difficulty: 'Difficult',
      progress: 68,
      targetHoursPerWeek: 7,
      color: '#269B59',
    },
    {
      name: 'Database Management Systems',
      description: 'Relational algebra, normalization, transactions',
      difficulty: 'Medium',
      progress: 75,
      targetHoursPerWeek: 5,
      color: '#E3A51D',
    },
  ];

  const subjects = [];
  for (const def of subjectDefs) {
    const sub = await prisma.subject.upsert({
      where: { userId_name: { userId: user.id, name: def.name } },
      update: def,
      create: { userId: user.id, ...def },
    });
    subjects.push(sub);
  }

  const existingExams = await prisma.exam.count({ where: { userId: user.id } });
  if (existingExams === 0) {
    await prisma.exam.createMany({
      data: [
        {
          userId: user.id,
          subjectId: subjects[0].id,
          subjectName: subjects[0].name,
          title: 'Midterm II',
          examDate: format(addDays(today, 5), 'yyyy-MM-dd'),
          syllabusTopics: 'Eigenvalues, Orthogonal Projections, Diagonalization',
          priority: 'HIGH',
          status: 'UPCOMING',
        },
        {
          userId: user.id,
          subjectId: subjects[1].id,
          subjectName: subjects[1].name,
          title: 'Algorithms Assessment',
          examDate: format(addDays(today, 11), 'yyyy-MM-dd'),
          syllabusTopics: 'Shortest Paths, DP on DAGs, MST',
          priority: 'HIGH',
          status: 'UPCOMING',
        },
      ],
    });
  }

  const existingSlots = await prisma.availabilitySlot.count({ where: { userId: user.id } });
  if (existingSlots === 0) {
    await prisma.availabilitySlot.createMany({
      data: [
        { userId: user.id, day: 'Monday', startTime: '08:00', endTime: '11:30', timezone: 'Asia/Kolkata', isAvailable: true },
        { userId: user.id, day: 'Tuesday', startTime: '18:00', endTime: '21:00', timezone: 'Asia/Kolkata', isAvailable: true },
        { userId: user.id, day: 'Wednesday', startTime: '08:00', endTime: '11:30', timezone: 'Asia/Kolkata', isAvailable: true },
        { userId: user.id, day: 'Thursday', startTime: '17:00', endTime: '20:30', timezone: 'Asia/Kolkata', isAvailable: true },
        { userId: user.id, day: 'Friday', startTime: '14:00', endTime: '18:00', timezone: 'Asia/Kolkata', isAvailable: true },
        { userId: user.id, day: 'Saturday', startTime: '09:30', endTime: '13:30', timezone: 'Asia/Kolkata', isAvailable: true },
      ],
    });
  }

  const existingSessions = await prisma.studySession.count({ where: { userId: user.id } });
  if (existingSessions === 0) {
    await prisma.studySession.createMany({
      data: [
        {
          userId: user.id,
          subjectId: subjects[0].id,
          subjectName: subjects[0].name,
          topic: 'Eigenvalue Decomposition Practice',
          date: format(addDays(today, -1), 'yyyy-MM-dd'),
          startTime: '09:00',
          endTime: '10:30',
          durationMinutes: 90,
          status: 'Done',
          completedAt: addDays(today, -1),
        },
        {
          userId: user.id,
          subjectId: subjects[1].id,
          subjectName: subjects[1].name,
          topic: 'Dijkstra & Bellman-Ford Drills',
          date: todayIso,
          startTime: '18:00',
          endTime: '19:30',
          durationMinutes: 90,
          status: 'Pending',
        },
      ],
    });
  }

  console.log(`Seeded StudyFlow PostgreSQL database for user ${user.email}`);
}

seed()
  .catch((err) => {
    console.error('Seed error:', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
