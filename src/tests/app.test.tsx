import React from 'react';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { ThemeProvider } from '../context/ThemeContext';
import { ToastProvider } from '../context/ToastContext';
import { AuthProvider, useAppAuth } from '../context/AuthContext';
import { ProtectedDashboardOutlet } from '../routes/AppRoutes';
import { HomePage } from '../pages/Home/HomePage';
import { SignInPage } from '../pages/SignIn/SignInPage';
import { SignUpPage } from '../pages/SignUp/SignUpPage';
import { ForgotPasswordPage } from '../pages/ForgotPassword/ForgotPasswordPage';
import { SubjectsPage } from '../pages/Subjects/SubjectsPage';
import { AvailabilityPage } from '../pages/Availability/AvailabilityPage';
import { SettingsPage } from '../pages/Settings/SettingsPage';
import { AIPlannerPage } from '../pages/AIPlanner/AIPlannerPage';
import { SessionHistoryPage } from '../pages/SessionHistory/SessionHistoryPage';
import { DashboardPage } from '../pages/Dashboard/DashboardPage';
import { ProfilePage } from '../pages/Profile/ProfilePage';
import { setActiveStorageUser } from '../api/client';
import { subjectService } from '../services/subjectService';

function renderWithProviders(ui: React.ReactElement, initialEntries: string[] = ['/']) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}>
      <MemoryRouter initialEntries={initialEntries}>
        <AuthProvider>
          <ThemeProvider>
            <ToastProvider>{ui}</ToastProvider>
          </ThemeProvider>
        </AuthProvider>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe('StudyFlow Frontend Flows', () => {
  beforeEach(() => {
    setActiveStorageUser(null);
    window.localStorage.clear();
    document.documentElement.classList.remove('dark');
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('renders Homepage hero, feature strip, how it works, and demo testimonials', () => {
    renderWithProviders(<HomePage />);
    expect(screen.getByText(/Smarter Study\. Better Results\./i)).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: /AI-Based Study Planner/i })).toBeInTheDocument();
    expect(screen.getByText(/Smart Scheduling/i)).toBeInTheDocument();
    expect(screen.getByText(/Step 1/i)).toBeInTheDocument();
    expect(screen.getByText(/Ananya Verma/i)).toBeInTheDocument();
  });

  it('redirects unauthenticated users away from protected dashboard routes without demo bypass', async () => {
    const AuthProbe: React.FC = () => {
      const { isSignedIn } = useAppAuth();
      return <span data-testid="auth-state">{String(isSignedIn)}</span>;
    };

    renderWithProviders(
      <Routes>
        <Route path="/signin" element={<SignInPage />} />
        <Route element={<ProtectedDashboardOutlet />}>
          <Route path="/dashboard" element={<DashboardPage />} />
        </Route>
      </Routes>,
      ['/dashboard'],
    );

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /Authentication Setup Required/i })).toBeInTheDocument();
    });
    expect(screen.queryByText(/Welcome back/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/Aarav Sharma/i)).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Continue to Workspace/i })).not.toBeInTheDocument();

    renderWithProviders(<AuthProbe />);
    expect(screen.getByTestId('auth-state')).toHaveTextContent('false');
  });

  it('renders SignUpPage and ForgotPasswordPage without demo credential shortcuts', () => {
    renderWithProviders(<SignUpPage />);
    expect(screen.getByRole('heading', { name: /Registration Unavailable/i })).toBeInTheDocument();

    renderWithProviders(<ForgotPasswordPage />);
    expect(screen.getByRole('heading', { name: /Password Reset Unavailable/i })).toBeInTheDocument();
  });

  it('supports adding and filtering subjects on SubjectsPage', async () => {
    renderWithProviders(<SubjectsPage />);
    expect(screen.getByText('Mathematics')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Add Subject/i }));
    fireEvent.change(screen.getByLabelText(/Subject Name/i), {
      target: { value: 'Compiler Design' },
    });
    fireEvent.click(screen.getByRole('button', { name: /^Save$/i }));

    await waitFor(() => {
      expect(screen.getByText('Compiler Design')).toBeInTheDocument();
    });
  });

  it('validates overlapping and invalid time slots on AvailabilityPage', async () => {
    renderWithProviders(<AvailabilityPage />);
    fireEvent.click(screen.getByRole('button', { name: /Add Time Slot for Monday/i }));

    // Monday already has 08:00-11:00; try overlapping 09:00-10:30
    fireEvent.change(screen.getByLabelText(/Start Time/i), { target: { value: '09:00' } });
    fireEvent.change(screen.getByLabelText(/End Time/i), { target: { value: '10:30' } });
    fireEvent.click(screen.getByRole('button', { name: /Add Slot/i }));

    expect(await screen.findByRole('alert')).toHaveTextContent(/overlaps/i);
  });

  it('switches themes and persists settings to localStorage', async () => {
    renderWithProviders(<SettingsPage />);
    fireEvent.click(screen.getByRole('button', { name: /^Dark$/i }));
    expect(document.documentElement.classList.contains('dark')).toBe(true);

    fireEvent.click(screen.getByRole('button', { name: /Save Changes/i }));
    await waitFor(() => {
      const saved = window.localStorage.getItem('studyflow_settings_v1');
      expect(saved).toContain('"theme":"dark"');
    });
  });

  it('generates AI study plan via /api/planner/generate on AIPlannerPage', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          id: 'plan-1',
          generatedAt: new Date().toISOString(),
          weekLabel: "This Week's Plan",
          isDemoResult: false,
          methodologyNote: 'Prioritized around your upcoming midterm.',
          totalPlannedHours: 8,
          items: [
            {
              id: 'item-1',
              subjectId: 'sub-1',
              subjectName: 'Mathematics',
              difficulty: 'Difficult',
              priority: 'High',
              recommendedHours: 8,
              scheduledDays: ['Monday', 'Wednesday', 'Friday'],
              focusTopic: 'Eigenvalues & Linear Systems',
              reason: 'Upcoming Midterm Exam',
            },
          ],
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      ),
    );

    renderWithProviders(<AIPlannerPage />);
    expect(screen.getByRole('heading', { name: /AI Study Planner/i })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Generate Plan/i }));
    await waitFor(() => {
      expect(screen.getByText(/Your Generated Plan/i)).toBeInTheDocument();
      expect(screen.getByText('Mathematics')).toBeInTheDocument();
      expect(screen.getByText(/Eigenvalues & Linear Systems/i)).toBeInTheDocument();
    });
  });

  it('filters SessionHistoryPage by Completed status', async () => {
    renderWithProviders(<SessionHistoryPage />);
    fireEvent.click(screen.getByRole('button', { name: /^Completed$/i }));
    await waitFor(() => {
      expect(screen.queryByText(/CPU Scheduling & Semaphores/i)).not.toBeInTheDocument();
      expect(screen.getByText(/Eigenvalue Decomposition Practice/i)).toBeInTheDocument();
    });
  });

  it('starts fresh workspace with zeroed stats and clean onboarding for a new user', async () => {
    setActiveStorageUser('user_fresh_account');
    renderWithProviders(<DashboardPage />);

    expect(screen.getByText(/Set up your subjects and weekly availability/i)).toBeInTheDocument();
    expect(screen.getByText(/0 hrs/i)).toBeInTheDocument();
    expect(screen.getByText(/0 Days/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Add First Subject/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Set Availability/i })).toBeInTheDocument();
    expect(screen.queryByText(/Load Sample Demo Data/i)).not.toBeInTheDocument();

    setActiveStorageUser(null);
  });

  it('keeps modal open and shows error message when subject creation fails', async () => {
    vi.spyOn(subjectService, 'create').mockRejectedValueOnce(
      new Error('You already have a subject with that name.'),
    );

    renderWithProviders(<SubjectsPage />);
    fireEvent.click(screen.getByRole('button', { name: /Add Subject/i }));
    fireEvent.change(screen.getByLabelText(/Subject Name/i), {
      target: { value: 'Mathematics' },
    });
    fireEvent.click(screen.getByRole('button', { name: /^Save$/i }));

    expect(await screen.findByRole('dialog')).toBeInTheDocument();
    expect(screen.getByRole('alert')).toHaveTextContent(/already have a subject/i);
  });

  it('allows saving ProfilePage with optional blank university/major and reflects updated fullName', async () => {
    setActiveStorageUser('user_profile_test');
    renderWithProviders(<ProfilePage />);

    fireEvent.click(screen.getByRole('button', { name: /Edit Profile/i }));
    fireEvent.change(screen.getByLabelText(/Full Name/i), { target: { value: 'Riya Patel' } });
    fireEvent.change(screen.getByLabelText(/^Email$/i), { target: { value: 'riya@studyflow.edu' } });
    fireEvent.change(screen.getByLabelText(/Institution/i), { target: { value: '' } });
    fireEvent.change(screen.getByLabelText(/Program \/ Major/i), { target: { value: '' } });
    fireEvent.click(screen.getByRole('button', { name: /Save Profile/i }));

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: 'Riya Patel' })).toBeInTheDocument();
    });
    setActiveStorageUser(null);
  });

  it('displays Fallback Schedule badge when planner returns a fallback schedule', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          id: 'plan-fb-1',
          generatedAt: new Date().toISOString(),
          weekLabel: "This Week's Plan",
          isDemoResult: false,
          isFallback: true,
          generationType: 'DETERMINISTIC',
          methodologyNote: 'Fallback deterministic schedule.',
          totalPlannedHours: 6,
          items: [
            {
              id: 'item-fb-1',
              subjectId: 'sub-1',
              subjectName: 'Mathematics',
              difficulty: 'Difficult',
              priority: 'High',
              recommendedHours: 6,
              scheduledDays: ['Monday', 'Wednesday'],
              focusTopic: 'Calculus Drills',
              reason: 'Deterministic priority fallback',
            },
          ],
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      ),
    );

    renderWithProviders(<AIPlannerPage />);
    fireEvent.click(screen.getByRole('button', { name: /Generate Plan/i }));

    await waitFor(() => {
      expect(screen.getByText('Fallback Schedule')).toBeInTheDocument();
      expect(screen.getByText(/Calculus Drills/i)).toBeInTheDocument();
    });
  });
});
