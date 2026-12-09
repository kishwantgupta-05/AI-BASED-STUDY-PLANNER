import React, { useEffect, useRef, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import {
  BookOpen,
  CalendarDays,
  ChevronDown,
  Clock,
  Crown,
  History,
  LayoutDashboard,
  LogOut,
  Menu,
  Moon,
  Settings,
  Sun,
  User,
  Wand2,
  X,
} from 'lucide-react';
import { StudyFlowLogo } from '../components/common/StudyFlowLogo';
import { GlobalSearch } from '../components/navigation/GlobalSearch';
import { NotificationCenter } from '../components/navigation/NotificationCenter';
import { useTheme } from '../context/ThemeContext';
import { useAppAuth } from '../context/AuthContext';
import { useProfile } from '../hooks/useStudyFlow';
import { DASHBOARD_NAV_ITEMS } from '../constants/navigation';
import { cn } from '../utils/cn';
import { Modal } from '../components/modals/Modal';
import { Button } from '../components/buttons/Button';

const ICON_MAP = {
  LayoutDashboard,
  CalendarDays,
  BookOpen,
  Clock,
  History,
  Wand2,
  User,
  Settings,
};

interface DashboardLayoutProps {
  children: React.ReactNode;
}

export const DashboardLayout: React.FC<DashboardLayoutProps> = ({ children }) => {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const [upgradeModalOpen, setUpgradeModalOpen] = useState(false);

  const userMenuRef = useRef<HTMLDivElement>(null);
  const location = useLocation();
  const navigate = useNavigate();
  const { resolvedTheme, toggleTheme } = useTheme();
  const { isClerkConfigured, clerkUser, signOut } = useAppAuth();
  const { data: profile } = useProfile();

  const displayName =
    profile?.fullName?.trim() ||
    (isClerkConfigured && clerkUser ? clerkUser.displayName : '') ||
    'Student';
  const displayEmail =
    (isClerkConfigured && clerkUser ? clerkUser.email : '') ||
    profile?.email ||
    '';
  const displayAvatar =
    (isClerkConfigured && clerkUser ? clerkUser.imageUrl : undefined) || profile?.avatarUrl;

  useEffect(() => {
    setSidebarOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (userMenuRef.current && !userMenuRef.current.contains(e.target as Node)) {
        setUserMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  const SidebarContent = (
    <div className="flex h-full flex-col justify-between px-4 py-5">
      <div>
        <div className="flex items-center justify-between px-2">
          <Link to="/" aria-label="StudyFlow Homepage">
            <StudyFlowLogo />
          </Link>
          <button
            type="button"
            onClick={() => setSidebarOpen(false)}
            aria-label="Close sidebar"
            className="rounded-lg p-1.5 text-[#60616B] hover:bg-[#FAF9F6] lg:hidden dark:text-[#9CA3AF] dark:hover:bg-[#1C202B]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav className="mt-7 space-y-1" aria-label="Workspace navigation">
          {DASHBOARD_NAV_ITEMS.map((item) => {
            const Icon = ICON_MAP[item.iconName];
            const isSubjectsActive =
              item.to === '/subjects' &&
              (location.pathname === '/subjects' || location.pathname === '/exams');

            return (
              <NavLink
                key={item.to}
                to={item.to}
                className={({ isActive }) =>
                  cn(
                    'flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition-colors whitespace-nowrap',
                    isActive || isSubjectsActive
                      ? 'bg-[#C69235]/12 text-[#A97518] dark:bg-[#C69235]/20 dark:text-[#E7C98D]'
                      : 'text-[#60616B] hover:bg-[#FAF9F6] hover:text-[#171923] dark:text-[#9CA3AF] dark:hover:bg-[#1C202B] dark:hover:text-[#F3F4F6]',
                  )
                }
              >
                <Icon className="h-4.5 w-4.5 shrink-0" />
                <span>{item.label}</span>
              </NavLink>
            );
          })}
        </nav>
      </div>

      <div className="mt-6 rounded-xl border border-[#E7C98D]/60 bg-[#FAF9F6] p-4 dark:border-[#C69235]/30 dark:bg-[#1C202B]">
        <div className="flex items-center gap-2 text-xs font-semibold text-[#A97518] dark:text-[#E7C98D]">
          <Crown className="h-4 w-4 shrink-0" />
          <span>StudyFlow Pro</span>
        </div>
        <p className="mt-1.5 text-xs leading-relaxed text-[#60616B] dark:text-[#9CA3AF]">
          Unlock unlimited subjects, adaptive AI rescheduling, and priority exam alerts.
        </p>
        <Button
          size="sm"
          variant="outline"
          onClick={() => setUpgradeModalOpen(true)}
          className="mt-3 w-full"
        >
          Explore Pro
        </Button>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-[#FAF9F6] text-[#171923] dark:bg-[#0F1117] dark:text-[#F3F4F6]">
      {/* Desktop Sidebar */}
      <aside className="hidden w-64 shrink-0 border-r border-[#ECEAE5] bg-white lg:block dark:border-[#262A36] dark:bg-[#161922]">
        <div className="sticky top-0 h-screen overflow-y-auto">{SidebarContent}</div>
      </aside>

      {/* Mobile Drawer Sidebar */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-[#171923]/45"
            onClick={() => setSidebarOpen(false)}
          />
          <aside className="relative z-10 w-72 max-w-[85vw] border-r border-[#ECEAE5] bg-white dark:border-[#262A36] dark:bg-[#161922]">
            {SidebarContent}
          </aside>
        </div>
      )}

      {/* Main Column */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 border-b border-[#ECEAE5] bg-white/95 backdrop-blur-sm dark:border-[#262A36] dark:bg-[#161922]/95">
          <div className="flex h-16 items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
            <div className="flex min-w-0 flex-1 items-center gap-3">
              <button
                type="button"
                onClick={() => setSidebarOpen(true)}
                aria-label="Open navigation sidebar"
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-[#ECEAE5] text-[#171923] lg:hidden dark:border-[#262A36] dark:text-[#F3F4F6]"
              >
                <Menu className="h-5 w-5" />
              </button>
              <GlobalSearch />
            </div>

            <div className="flex items-center gap-2.5 shrink-0">
              <button
                type="button"
                onClick={toggleTheme}
                aria-label={`Switch to ${resolvedTheme === 'dark' ? 'light' : 'dark'} mode`}
                className="hidden sm:flex h-10 w-10 items-center justify-center rounded-lg border border-[#ECEAE5] bg-white text-[#60616B] transition-colors hover:bg-[#FAF9F6] hover:text-[#171923] dark:border-[#262A36] dark:bg-[#161922] dark:text-[#9CA3AF] dark:hover:bg-[#1C202B] dark:hover:text-white"
              >
                {resolvedTheme === 'dark' ? (
                  <Sun className="h-4 w-4 text-[#E7C98D]" />
                ) : (
                  <Moon className="h-4 w-4" />
                )}
              </button>

              <NotificationCenter />

              {/* User Dropdown */}
              <div className="relative" ref={userMenuRef}>
                <button
                  type="button"
                  onClick={() => setUserMenuOpen((prev) => !prev)}
                  aria-expanded={userMenuOpen}
                  aria-label="User account menu"
                  className="flex items-center gap-2.5 rounded-lg border border-[#ECEAE5] bg-white py-1.5 pl-1.5 pr-2.5 transition-colors hover:bg-[#FAF9F6] dark:border-[#262A36] dark:bg-[#161922] dark:hover:bg-[#1C202B]"
                >
                  {displayAvatar ? (
                    <img
                      src={displayAvatar}
                      alt={displayName}
                      referrerPolicy="no-referrer"
                      className="h-7 w-7 rounded-md object-cover"
                    />
                  ) : (
                    <div className="flex h-7 w-7 items-center justify-center rounded-md bg-[#C69235] text-xs font-semibold text-white">
                      {displayName.charAt(0)}
                    </div>
                  )}
                  <span className="hidden max-w-28 truncate text-sm font-medium text-[#171923] md:inline dark:text-[#F3F4F6]">
                    {displayName}
                  </span>
                  <ChevronDown className="h-3.5 w-3.5 text-[#60616B] dark:text-[#9CA3AF]" />
                </button>

                {userMenuOpen && (
                  <div className="absolute right-0 z-50 mt-2 w-56 rounded-xl border border-[#ECEAE5] bg-white py-1.5 shadow-xl dark:border-[#262A36] dark:bg-[#161922]">
                    <div className="border-b border-[#ECEAE5] px-4 py-2.5 dark:border-[#262A36]">
                      <p className="truncate text-sm font-semibold text-[#171923] dark:text-[#F3F4F6]">
                        {displayName}
                      </p>
                      <p className="truncate text-xs text-[#60616B] dark:text-[#9CA3AF]">
                        {displayEmail}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setUserMenuOpen(false);
                        navigate('/profile');
                      }}
                      className="flex w-full items-center gap-2.5 px-4 py-2 text-left text-sm text-[#171923] hover:bg-[#FAF9F6] dark:text-[#F3F4F6] dark:hover:bg-[#1C202B]"
                    >
                      <User className="h-4 w-4 text-[#60616B]" />
                      Profile
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setUserMenuOpen(false);
                        navigate('/settings');
                      }}
                      className="flex w-full items-center gap-2.5 px-4 py-2 text-left text-sm text-[#171923] hover:bg-[#FAF9F6] dark:text-[#F3F4F6] dark:hover:bg-[#1C202B]"
                    >
                      <Settings className="h-4 w-4 text-[#60616B]" />
                      Settings
                    </button>
                    <div className="my-1 border-t border-[#ECEAE5] dark:border-[#262A36]" />
                    <button
                      type="button"
                      onClick={async () => {
                        setUserMenuOpen(false);
                        await signOut();
                        navigate('/signin');
                      }}
                      className="flex w-full items-center gap-2.5 px-4 py-2 text-left text-sm text-[#DC4545] hover:bg-[#FAF9F6] dark:hover:bg-[#1C202B]"
                    >
                      <LogOut className="h-4 w-4" />
                      Sign Out
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>
        </header>

        <main className="mx-auto w-full max-w-7xl flex-1 p-4 sm:p-6 lg:p-8">{children}</main>
      </div>

      <Modal
        open={upgradeModalOpen}
        onClose={() => setUpgradeModalOpen(false)}
        title="StudyFlow Pro"
        description="Designed for intensive exam seasons and multi-course semesters."
      >
        <div className="space-y-4">
          <div className="rounded-xl border border-[#ECEAE5] bg-[#FAF9F6] p-4 dark:border-[#262A36] dark:bg-[#1C202B]">
            <p className="text-sm font-semibold text-[#171923] dark:text-[#F3F4F6]">
              Included in StudyFlow Pro
            </p>
            <ul className="mt-2.5 space-y-2 text-sm text-[#60616B] dark:text-[#9CA3AF]">
              <li>• Adaptive AI study allocation &amp; one-click calendar scheduling</li>
              <li>• Unlimited subjects, courses, and multi-term archives</li>
              <li>• Priority exam countdown alerts &amp; formatted PDF exports</li>
            </ul>
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setUpgradeModalOpen(false)}>
              Close
            </Button>
            <Button
              onClick={() => {
                setUpgradeModalOpen(false);
                navigate('/pricing');
              }}
            >
              Compare Plans
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
};
