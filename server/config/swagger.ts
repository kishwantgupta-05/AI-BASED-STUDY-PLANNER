export const openApiSpec = {
  openapi: '3.0.3',
  info: {
    title: 'StudyFlow Backend API',
    version: '1.0.0',
    description:
      'Production REST API for StudyFlow EdTech SaaS: Clerk-authenticated academic planner, subject/exam tracking, availability engine, study sessions & streak analytics, deterministic + Google Gemini AI scheduling, and notification reminders.',
  },
  servers: [
    { url: '/api/v1', description: 'API v1 base path' },
    { url: '/api', description: 'Root API & health endpoints' },
  ],
  tags: [
    { name: 'System', description: 'Health, readiness, and public contact endpoints' },
    { name: 'Auth', description: 'Clerk identity verification, sync, and account deletion' },
    { name: 'Dashboard', description: 'Overview stats, weekly progress, exams, and study streak' },
    { name: 'Subjects', description: 'Subject CRUD and syllabus progress tracking' },
    { name: 'Exams', description: 'Exam CRUD and urgency countdowns' },
    { name: 'Availability', description: 'Weekly study slot availability and timezone validation' },
    { name: 'Sessions', description: 'Study sessions CRUD, conflict checks, history, and status' },
    { name: 'Planner', description: 'AI & deterministic study plan generation, edit, publish, rollback' },
    { name: 'AI', description: 'Direct AI plan generation and usage tracking' },
    { name: 'Profile', description: 'Student profile read/update synchronized with Clerk' },
    { name: 'Settings', description: 'User settings and notification reminder preferences' },
    { name: 'Notifications', description: 'In-app notifications and unread counts' },
    { name: 'Webhooks', description: 'Clerk Svix webhook receiver' },
  ],
  components: {
    securitySchemes: {
      BearerAuth: {
        type: 'http',
        scheme: 'bearer',
        bearerFormat: 'JWT',
        description: 'Clerk session JWT token passed via Authorization: Bearer <token>',
      },
    },
    schemas: {
      SuccessEnvelope: {
        type: 'object',
        properties: {
          success: { type: 'boolean', example: true },
          message: { type: 'string' },
          data: {},
          meta: { type: 'object', additionalProperties: true },
        },
      },
      ErrorEnvelope: {
        type: 'object',
        properties: {
          success: { type: 'boolean', example: false },
          message: { type: 'string' },
          error: { type: 'string' },
          code: { type: 'string' },
          errors: { type: 'array', items: { type: 'object' } },
        },
      },
      SubjectInput: {
        type: 'object',
        required: ['name'],
        properties: {
          name: { type: 'string', minLength: 2, maxLength: 100, example: 'Linear Algebra' },
          description: { type: 'string', maxLength: 500 },
          difficulty: { type: 'string', enum: ['Easy', 'Medium', 'Difficult'] },
          progress: { type: 'integer', minimum: 0, maximum: 100 },
          targetHoursPerWeek: { type: 'integer', minimum: 1, maximum: 60 },
          colorTag: { type: 'string', pattern: '^#[0-9A-Fa-f]{6}$', example: '#C69235' },
        },
      },
      ExamInput: {
        type: 'object',
        required: ['subjectId', 'title', 'examDate'],
        properties: {
          subjectId: { type: 'string' },
          title: { type: 'string', minLength: 2, maxLength: 140 },
          examDate: { type: 'string', pattern: '^\\d{4}-\\d{2}-\\d{2}$', example: '2026-12-20' },
          syllabusTopics: { type: 'string', maxLength: 1000 },
          priority: { type: 'string', enum: ['HIGH', 'MEDIUM', 'LOW'] },
          status: { type: 'string', enum: ['UPCOMING', 'COMPLETED', 'CANCELLED'] },
        },
      },
      AvailabilitySlotInput: {
        type: 'object',
        required: ['day', 'startTime', 'endTime'],
        properties: {
          day: {
            type: 'string',
            enum: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'],
          },
          startTime: { type: 'string', example: '09:00' },
          endTime: { type: 'string', example: '12:00' },
          timezone: { type: 'string', example: 'America/New_York' },
          isAvailable: { type: 'boolean', default: true },
        },
      },
      SessionInput: {
        type: 'object',
        required: ['subjectId', 'date'],
        properties: {
          subjectId: { type: 'string' },
          title: { type: 'string', example: 'Eigenvalues Problem Set' },
          date: { type: 'string', example: '2026-12-10' },
          startTime: { type: 'string', example: '09:00' },
          endTime: { type: 'string', example: '10:30' },
          status: { type: 'string', enum: ['Pending', 'In Progress', 'Done', 'Missed', 'Cancelled'] },
          notes: { type: 'string' },
        },
      },
      GeneratePlanInput: {
        type: 'object',
        properties: {
          variationSeed: { type: 'integer', minimum: 0, maximum: 1000 },
          maxDailyHours: { type: 'number', minimum: 1, maximum: 16 },
          preferredSessionMinutes: { type: 'integer', minimum: 30, maximum: 180 },
          breakMinutes: { type: 'integer', minimum: 0, maximum: 60 },
          startDate: { type: 'string', example: '2026-12-10' },
          useAI: { type: 'boolean', default: true },
        },
      },
      ContactInput: {
        type: 'object',
        required: ['fullName', 'email', 'subject', 'message'],
        properties: {
          fullName: { type: 'string' },
          email: { type: 'string', format: 'email' },
          subject: { type: 'string' },
          message: { type: 'string' },
        },
      },
    },
  },
  paths: {
    '/health': {
      get: {
        tags: ['System'],
        summary: 'Liveness & configuration health check',
        responses: { '200': { description: 'Service is running' } },
      },
    },
    '/ready': {
      get: {
        tags: ['System'],
        summary: 'Database readiness probe',
        responses: {
          '200': { description: 'Database connection verified' },
          '503': { description: 'Database unavailable' },
        },
      },
    },
    '/contact': {
      post: {
        tags: ['System'],
        summary: 'Submit public contact inquiry',
        requestBody: {
          required: true,
          content: { 'application/json': { schema: { $ref: '#/components/schemas/ContactInput' } } },
        },
        responses: { '201': { description: 'Contact message saved' }, '400': { description: 'Validation failed' } },
      },
    },
    '/webhooks/clerk': {
      post: {
        tags: ['Webhooks'],
        summary: 'Clerk Svix webhook endpoint (user.created, user.updated, user.deleted)',
        responses: { '200': { description: 'Webhook processed' }, '400': { description: 'Invalid signature' } },
      },
    },
    '/v1/auth/me': {
      get: {
        tags: ['Auth'],
        security: [{ BearerAuth: [] }],
        summary: 'Get authenticated Clerk user and synced PostgreSQL profile',
        responses: { '200': { description: 'Authenticated user' }, '401': { description: 'Unauthorized' } },
      },
    },
    '/v1/auth/sync': {
      post: {
        tags: ['Auth'],
        security: [{ BearerAuth: [] }],
        summary: 'Bootstrap/synchronize authenticated Clerk user into PostgreSQL',
        responses: { '200': { description: 'User synchronized' } },
      },
    },
    '/v1/auth/account': {
      delete: {
        tags: ['Auth'],
        security: [{ BearerAuth: [] }],
        summary: 'Delete user account and all cascaded data',
        responses: { '200': { description: 'Account deleted' } },
      },
    },
    '/v1/dashboard/overview': {
      get: {
        tags: ['Dashboard'],
        security: [{ BearerAuth: [] }],
        summary: 'Combined dashboard stats, weekly chart, today schedule, upcoming exams, and streak',
        parameters: [
          { name: 'weekOffset', in: 'query', schema: { type: 'integer' } },
          { name: 'timezone', in: 'query', schema: { type: 'string' } },
        ],
        responses: { '200': { description: 'Dashboard overview' } },
      },
    },
    '/v1/dashboard/stats': {
      get: {
        tags: ['Dashboard'],
        security: [{ BearerAuth: [] }],
        summary: 'Dashboard KPI statistics',
        responses: { '200': { description: 'Dashboard stats' } },
      },
    },
    '/v1/dashboard/weekly-progress': {
      get: {
        tags: ['Dashboard'],
        security: [{ BearerAuth: [] }],
        summary: '7-day planned vs completed study hours chart data',
        responses: { '200': { description: 'Weekly progress chart points' } },
      },
    },
    '/v1/dashboard/today-schedule': {
      get: {
        tags: ['Dashboard'],
        security: [{ BearerAuth: [] }],
        summary: "Today's scheduled study sessions in user timezone",
        responses: { '200': { description: "Today's sessions" } },
      },
    },
    '/v1/dashboard/upcoming-exams': {
      get: {
        tags: ['Dashboard'],
        security: [{ BearerAuth: [] }],
        summary: 'Upcoming exams with countdowns',
        responses: { '200': { description: 'Upcoming exams' } },
      },
    },
    '/v1/dashboard/recent-activity': {
      get: {
        tags: ['Dashboard'],
        security: [{ BearerAuth: [] }],
        summary: 'Recent session and plan activity feed',
        responses: { '200': { description: 'Recent activity' } },
      },
    },
    '/v1/dashboard/streak': {
      get: {
        tags: ['Dashboard'],
        security: [{ BearerAuth: [] }],
        summary: 'Study streak and longest streak metrics',
        responses: { '200': { description: 'Streak metrics' } },
      },
    },
    '/v1/subjects': {
      get: {
        tags: ['Subjects'],
        security: [{ BearerAuth: [] }],
        summary: 'List user subjects with search, difficulty filter, sort, pagination',
        responses: { '200': { description: 'Subjects list' } },
      },
      post: {
        tags: ['Subjects'],
        security: [{ BearerAuth: [] }],
        summary: 'Create a new subject',
        requestBody: {
          required: true,
          content: { 'application/json': { schema: { $ref: '#/components/schemas/SubjectInput' } } },
        },
        responses: { '201': { description: 'Subject created' }, '409': { description: 'Duplicate subject' } },
      },
    },
    '/v1/subjects/{id}': {
      get: {
        tags: ['Subjects'],
        security: [{ BearerAuth: [] }],
        summary: 'Get subject by ID',
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { '200': { description: 'Subject detail' }, '403': { description: 'Forbidden' }, '404': { description: 'Not found' } },
      },
      put: {
        tags: ['Subjects'],
        security: [{ BearerAuth: [] }],
        summary: 'Update subject',
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { '200': { description: 'Subject updated' } },
      },
      delete: {
        tags: ['Subjects'],
        security: [{ BearerAuth: [] }],
        summary: 'Delete subject',
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { '200': { description: 'Subject deleted' } },
      },
    },
    '/v1/subjects/{id}/progress': {
      patch: {
        tags: ['Subjects'],
        security: [{ BearerAuth: [] }],
        summary: 'Update syllabus completion progress (0-100)',
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { '200': { description: 'Progress updated' } },
      },
    },
    '/v1/exams': {
      get: {
        tags: ['Exams'],
        security: [{ BearerAuth: [] }],
        summary: 'List exams with upcoming/past filter and countdowns',
        responses: { '200': { description: 'Exams list' } },
      },
      post: {
        tags: ['Exams'],
        security: [{ BearerAuth: [] }],
        summary: 'Create a new exam',
        requestBody: {
          required: true,
          content: { 'application/json': { schema: { $ref: '#/components/schemas/ExamInput' } } },
        },
        responses: { '201': { description: 'Exam created' } },
      },
    },
    '/v1/exams/upcoming': {
      get: {
        tags: ['Exams'],
        security: [{ BearerAuth: [] }],
        summary: 'List upcoming exams sorted by nearest date',
        responses: { '200': { description: 'Upcoming exams' } },
      },
    },
    '/v1/exams/{id}': {
      get: {
        tags: ['Exams'],
        security: [{ BearerAuth: [] }],
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { '200': { description: 'Exam detail' } },
      },
      put: {
        tags: ['Exams'],
        security: [{ BearerAuth: [] }],
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { '200': { description: 'Exam updated' } },
      },
      delete: {
        tags: ['Exams'],
        security: [{ BearerAuth: [] }],
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { '200': { description: 'Exam deleted' } },
      },
    },
    '/v1/availability': {
      get: {
        tags: ['Availability'],
        security: [{ BearerAuth: [] }],
        summary: 'Get weekly availability grouped by day plus total weekly hours',
        responses: { '200': { description: 'Weekly availability' } },
      },
      post: {
        tags: ['Availability'],
        security: [{ BearerAuth: [] }],
        summary: 'Add a single availability slot (checks overlap)',
        requestBody: {
          required: true,
          content: {
            'application/json': { schema: { $ref: '#/components/schemas/AvailabilitySlotInput' } },
          },
        },
        responses: { '201': { description: 'Slot created' }, '409': { description: 'Overlapping slot' } },
      },
    },
    '/v1/availability/bulk': {
      put: {
        tags: ['Availability'],
        security: [{ BearerAuth: [] }],
        summary: 'Bulk replace weekly availability slots with overlap validation',
        responses: { '200': { description: 'Weekly availability replaced' } },
      },
    },
    '/v1/availability/{id}': {
      put: {
        tags: ['Availability'],
        security: [{ BearerAuth: [] }],
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { '200': { description: 'Slot updated' } },
      },
      delete: {
        tags: ['Availability'],
        security: [{ BearerAuth: [] }],
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { '200': { description: 'Slot deleted' } },
      },
    },
    '/v1/sessions': {
      get: {
        tags: ['Sessions'],
        security: [{ BearerAuth: [] }],
        summary: 'List study sessions with filters and pagination',
        responses: { '200': { description: 'Sessions list' } },
      },
      post: {
        tags: ['Sessions'],
        security: [{ BearerAuth: [] }],
        summary: 'Schedule a study session (checks overlapping sessions)',
        requestBody: {
          required: true,
          content: { 'application/json': { schema: { $ref: '#/components/schemas/SessionInput' } } },
        },
        responses: { '201': { description: 'Session created' }, '409': { description: 'Schedule conflict' } },
      },
    },
    '/v1/sessions/history': {
      get: {
        tags: ['Sessions'],
        security: [{ BearerAuth: [] }],
        summary: 'Get chronological session history',
        responses: { '200': { description: 'Session history' } },
      },
    },
    '/v1/sessions/statistics': {
      get: {
        tags: ['Sessions'],
        security: [{ BearerAuth: [] }],
        summary: 'Get study completion statistics and hours by subject',
        responses: { '200': { description: 'Session statistics' } },
      },
    },
    '/v1/sessions/{id}/status': {
      patch: {
        tags: ['Sessions'],
        security: [{ BearerAuth: [] }],
        summary: 'Transition session status and update streak/subject progress on completion',
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { '200': { description: 'Session status updated' } },
      },
    },
    '/v1/planner/generate': {
      post: {
        tags: ['Planner'],
        security: [{ BearerAuth: [] }],
        summary: 'Generate personalized weekly study plan via Gemini AI + deterministic fallback',
        requestBody: {
          content: { 'application/json': { schema: { $ref: '#/components/schemas/GeneratePlanInput' } } },
        },
        responses: { '201': { description: 'Study plan generated and saved' } },
      },
    },
    '/v1/planner/weekly': {
      get: {
        tags: ['Planner'],
        security: [{ BearerAuth: [] }],
        summary: 'Get latest saved weekly study plan',
        responses: { '200': { description: 'Latest weekly plan' } },
      },
    },
    '/v1/planner/{id}': {
      get: {
        tags: ['Planner'],
        security: [{ BearerAuth: [] }],
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { '200': { description: 'Study plan detail with version history' } },
      },
      put: {
        tags: ['Planner'],
        security: [{ BearerAuth: [] }],
        summary: 'Manually edit a study plan (creates new version snapshot)',
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { '200': { description: 'Study plan updated' } },
      },
    },
    '/v1/planner/{id}/regenerate': {
      post: {
        tags: ['Planner'],
        security: [{ BearerAuth: [] }],
        summary: 'Regenerate an existing study plan as a new version',
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { '200': { description: 'Study plan regenerated' } },
      },
    },
    '/v1/planner/{id}/publish': {
      post: {
        tags: ['Planner'],
        security: [{ BearerAuth: [] }],
        summary: 'Publish study plan items into non-overlapping weekly study sessions',
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { '200': { description: 'Study plan published' } },
      },
    },
    '/v1/planner/{id}/rollback': {
      post: {
        tags: ['Planner'],
        security: [{ BearerAuth: [] }],
        summary: 'Roll back study plan to a prior version snapshot',
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { '200': { description: 'Study plan rolled back' } },
      },
    },
    '/v1/ai/generate-plan': {
      post: {
        tags: ['AI'],
        security: [{ BearerAuth: [] }],
        summary: 'Generate AI-assisted study plan',
        responses: { '201': { description: 'Study plan generated' } },
      },
    },
    '/v1/ai/usage': {
      get: {
        tags: ['AI'],
        security: [{ BearerAuth: [] }],
        summary: 'Get user Gemini AI usage logs and token/fallback statistics',
        responses: { '200': { description: 'AI usage history' } },
      },
    },
    '/v1/profile': {
      get: {
        tags: ['Profile'],
        security: [{ BearerAuth: [] }],
        summary: 'Get authenticated student profile',
        responses: { '200': { description: 'Profile data' } },
      },
      put: {
        tags: ['Profile'],
        security: [{ BearerAuth: [] }],
        summary: 'Update student profile and sync changes to Clerk',
        responses: { '200': { description: 'Profile updated' } },
      },
    },
    '/v1/settings': {
      get: {
        tags: ['Settings'],
        security: [{ BearerAuth: [] }],
        summary: 'Get user settings and reminder preferences',
        responses: { '200': { description: 'Settings and reminder preferences' } },
      },
      put: {
        tags: ['Settings'],
        security: [{ BearerAuth: [] }],
        summary: 'Update user settings and reminder preferences',
        responses: { '200': { description: 'Settings updated' } },
      },
    },
    '/v1/notifications': {
      get: {
        tags: ['Notifications'],
        security: [{ BearerAuth: [] }],
        summary: 'List user notifications',
        responses: { '200': { description: 'Notifications list' } },
      },
      delete: {
        tags: ['Notifications'],
        security: [{ BearerAuth: [] }],
        summary: 'Delete all notifications for authenticated user',
        responses: { '200': { description: 'Notifications cleared' } },
      },
    },
    '/v1/notifications/unread-count': {
      get: {
        tags: ['Notifications'],
        security: [{ BearerAuth: [] }],
        summary: 'Get unread notification count',
        responses: { '200': { description: 'Unread count' } },
      },
    },
    '/v1/notifications/{id}/read': {
      patch: {
        tags: ['Notifications'],
        security: [{ BearerAuth: [] }],
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { '200': { description: 'Marked as read' } },
      },
    },
    '/v1/notifications/read-all': {
      patch: {
        tags: ['Notifications'],
        security: [{ BearerAuth: [] }],
        responses: { '200': { description: 'All notifications marked read' } },
      },
    },
  },
} as const;
