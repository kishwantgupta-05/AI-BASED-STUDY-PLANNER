import React from 'react';
import { Link } from 'react-router-dom';
import { Moon, Sun } from 'lucide-react';
import { StudyFlowLogo } from '../components/common/StudyFlowLogo';
import { ASSETS } from '../constants/navigation';
import { useTheme } from '../context/ThemeContext';

interface AuthLayoutProps {
  children: React.ReactNode;
}

export const AuthLayout: React.FC<AuthLayoutProps> = ({ children }) => {
  const { resolvedTheme, toggleTheme } = useTheme();

  return (
    <div className="min-h-screen bg-[#FAF9F6] text-[#171923] dark:bg-[#0F1117] dark:text-[#F3F4F6]">
      <div className="grid min-h-screen lg:grid-cols-2">
        {/* Left Auth Form Column */}
        <div className="flex flex-col justify-between p-5 sm:p-8 lg:p-10 bg-white dark:bg-[#0F1117]">
          <div className="flex items-center justify-between">
            <Link to="/" aria-label="StudyFlow Home">
              <StudyFlowLogo />
            </Link>
            <button
              type="button"
              onClick={toggleTheme}
              aria-label="Toggle theme"
              className="flex h-10 w-10 items-center justify-center rounded-lg border border-[#ECEAE5] text-[#60616B] hover:bg-[#FAF9F6] dark:border-[#262A36] dark:text-[#9CA3AF] dark:hover:bg-[#161922]"
            >
              {resolvedTheme === 'dark' ? (
                <Sun className="h-4 w-4 text-[#E7C98D]" />
              ) : (
                <Moon className="h-4 w-4" />
              )}
            </button>
          </div>

          <div className="mx-auto my-5 w-full max-w-md">{children}</div>

          <p className="text-xs text-[#60616B] dark:text-[#9CA3AF]">
            © {new Date().getFullYear()} StudyFlow · Built for focused academic preparation
          </p>
        </div>

        {/* Right Photography Showcase Column */}
        <div className="relative hidden lg:block overflow-hidden bg-[#171923]">
          <img
            src={ASSETS.authStudent}
            alt="University student studying at a sunlit library desk"
            referrerPolicy="no-referrer"
            className="h-full w-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#171923]/85 via-[#171923]/30 to-transparent" />
          <div className="absolute bottom-12 left-12 right-12 rounded-2xl border border-white/15 bg-[#171923]/75 p-6 backdrop-blur-sm">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#E7C98D]">
              Structured Academic Rhythm
            </p>
            <p className="mt-2 text-lg font-medium leading-snug text-white">
              Turn scattered syllabus chapters into clear daily study sessions aligned with your exam
              calendar.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
