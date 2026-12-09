import React, { useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { Menu, Moon, Sun, X, ArrowRight } from 'lucide-react';
import { StudyFlowLogo } from '../components/common/StudyFlowLogo';
import { Button } from '../components/buttons/Button';
import { useTheme } from '../context/ThemeContext';
import { Modal } from '../components/modals/Modal';

interface PublicLayoutProps {
  children: React.ReactNode;
}

export const PublicLayout: React.FC<PublicLayoutProps> = ({ children }) => {
  const { resolvedTheme, toggleTheme } = useTheme();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [legalModal, setLegalModal] = useState<'privacy' | 'terms' | null>(null);
  const location = useLocation();
  const navigate = useNavigate();

  const handleTestimonialsClick = (e: React.MouseEvent) => {
    e.preventDefault();
    setMobileMenuOpen(false);
    if (location.pathname === '/') {
      document.getElementById('testimonials')?.scrollIntoView({ behavior: 'smooth' });
    } else {
      navigate('/#testimonials');
    }
  };

  const navLinkClass = ({ isActive }: { isActive: boolean }) =>
    `text-sm font-medium whitespace-nowrap shrink-0 transition-colors hover:text-[#C69235] ${
      isActive
        ? 'text-[#C69235]'
        : 'text-[#60616B] dark:text-[#9CA3AF] dark:hover:text-[#E7C98D]'
    }`;

  return (
    <div className="flex min-h-screen flex-col bg-white text-[#171923] dark:bg-[#0F1117] dark:text-[#F3F4F6]">
      <header className="sticky top-0 z-40 border-b border-[#ECEAE5] bg-white/95 backdrop-blur-sm dark:border-[#262A36] dark:bg-[#0F1117]/95">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-6 px-4 sm:px-6 lg:px-8">
          <Link to="/" aria-label="StudyFlow Home" className="shrink-0">
            <StudyFlowLogo />
          </Link>

          <nav aria-label="Primary navigation" className="hidden lg:flex items-center gap-7">
            <NavLink to="/" end className={navLinkClass}>
              Home
            </NavLink>
            <NavLink to="/features" className={navLinkClass}>
              Features
            </NavLink>
            <NavLink to="/about" className={navLinkClass}>
              About
            </NavLink>
            <NavLink to="/pricing" className={navLinkClass}>
              Pricing
            </NavLink>
            <a
              href="/#testimonials"
              onClick={handleTestimonialsClick}
              className="text-sm font-medium text-[#60616B] whitespace-nowrap shrink-0 transition-colors hover:text-[#C69235] dark:text-[#9CA3AF] dark:hover:text-[#E7C98D]"
            >
              Testimonials
            </a>
            <NavLink to="/contact" className={navLinkClass}>
              Contact
            </NavLink>
          </nav>

          <div className="hidden lg:flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={`Switch to ${resolvedTheme === 'dark' ? 'light' : 'dark'} theme`}
              className="flex h-10 w-10 items-center justify-center rounded-lg border border-[#ECEAE5] bg-white text-[#60616B] transition-colors hover:bg-[#FAF9F6] hover:text-[#171923] dark:border-[#262A36] dark:bg-[#161922] dark:text-[#9CA3AF] dark:hover:bg-[#1C202B] dark:hover:text-[#F3F4F6]"
            >
              {resolvedTheme === 'dark' ? (
                <Sun className="h-4 w-4 text-[#E7C98D]" />
              ) : (
                <Moon className="h-4 w-4" />
              )}
            </button>
            <Link
              to="/signin"
              className="px-3 py-2 text-sm font-medium text-[#171923] whitespace-nowrap shrink-0 hover:text-[#C69235] dark:text-[#F3F4F6]"
            >
              Sign In
            </Link>
            <Button onClick={() => navigate('/signup')}>Get Started Free</Button>
          </div>

          <div className="flex items-center gap-2 lg:hidden">
            <button
              type="button"
              onClick={toggleTheme}
              aria-label="Toggle theme"
              className="flex h-10 w-10 items-center justify-center rounded-lg border border-[#ECEAE5] text-[#60616B] dark:border-[#262A36] dark:text-[#9CA3AF]"
            >
              {resolvedTheme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
            <button
              type="button"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
              aria-expanded={mobileMenuOpen}
              className="flex h-10 w-10 items-center justify-center rounded-lg border border-[#ECEAE5] text-[#171923] dark:border-[#262A36] dark:text-[#F3F4F6]"
            >
              {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </div>

        {mobileMenuOpen && (
          <div className="border-t border-[#ECEAE5] bg-white px-4 py-4 lg:hidden dark:border-[#262A36] dark:bg-[#0F1117]">
            <nav className="flex flex-col gap-1" aria-label="Mobile navigation">
              {[
                { label: 'Home', to: '/' },
                { label: 'Features', to: '/features' },
                { label: 'About', to: '/about' },
                { label: 'Pricing', to: '/pricing' },
                { label: 'Contact', to: '/contact' },
              ].map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  onClick={() => setMobileMenuOpen(false)}
                  className="rounded-lg px-3 py-2.5 text-sm font-medium text-[#171923] hover:bg-[#FAF9F6] dark:text-[#F3F4F6] dark:hover:bg-[#161922]"
                >
                  {item.label}
                </NavLink>
              ))}
              <a
                href="/#testimonials"
                onClick={handleTestimonialsClick}
                className="rounded-lg px-3 py-2.5 text-sm font-medium text-[#171923] hover:bg-[#FAF9F6] dark:text-[#F3F4F6] dark:hover:bg-[#161922]"
              >
                Testimonials
              </a>
            </nav>
            <div className="mt-4 grid grid-cols-2 gap-2.5 border-t border-[#ECEAE5] pt-4 dark:border-[#262A36]">
              <Button
                variant="secondary"
                onClick={() => {
                  setMobileMenuOpen(false);
                  navigate('/signin');
                }}
              >
                Sign In
              </Button>
              <Button
                onClick={() => {
                  setMobileMenuOpen(false);
                  navigate('/signup');
                }}
              >
                Get Started Free
              </Button>
            </div>
          </div>
        )}
      </header>

      <main className="flex-1">{children}</main>

      <footer className="border-t border-[#ECEAE5] bg-[#FAF9F6] dark:border-[#262A36] dark:bg-[#161922]">
        <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
          <div className="grid gap-8 md:grid-cols-4">
            <div className="md:col-span-1">
              <StudyFlowLogo />
              <p className="mt-3 text-sm leading-relaxed text-[#60616B] dark:text-[#9CA3AF]">
                Calm, structured study planning built for university students preparing for exams.
              </p>
            </div>

            <div>
              <h3 className="text-sm font-semibold text-[#171923] dark:text-[#F3F4F6]">Product</h3>
              <ul className="mt-3 space-y-2.5 text-sm text-[#60616B] dark:text-[#9CA3AF]">
                <li>
                  <Link to="/features" className="hover:text-[#C69235]">
                    Features
                  </Link>
                </li>
                <li>
                  <Link to="/pricing" className="hover:text-[#C69235]">
                    Pricing
                  </Link>
                </li>
                <li>
                  <Link to="/dashboard" className="hover:text-[#C69235]">
                    Dashboard
                  </Link>
                </li>
              </ul>
            </div>

            <div>
              <h3 className="text-sm font-semibold text-[#171923] dark:text-[#F3F4F6]">Company</h3>
              <ul className="mt-3 space-y-2.5 text-sm text-[#60616B] dark:text-[#9CA3AF]">
                <li>
                  <Link to="/about" className="hover:text-[#C69235]">
                    About
                  </Link>
                </li>
                <li>
                  <Link to="/contact" className="hover:text-[#C69235]">
                    Contact
                  </Link>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => setLegalModal('privacy')}
                    className="hover:text-[#C69235]"
                  >
                    Privacy Policy
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => setLegalModal('terms')}
                    className="hover:text-[#C69235]"
                  >
                    Terms
                  </button>
                </li>
              </ul>
            </div>

            <div>
              <h3 className="text-sm font-semibold text-[#171923] dark:text-[#F3F4F6]">Connect</h3>
              <ul className="mt-3 space-y-2.5 text-sm text-[#60616B] dark:text-[#9CA3AF]">
                <li>
                  <a
                    href="https://github.com"
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 hover:text-[#C69235]"
                  >
                    GitHub <ArrowRight className="h-3 w-3" />
                  </a>
                </li>
                <li>
                  <a
                    href="https://linkedin.com"
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 hover:text-[#C69235]"
                  >
                    LinkedIn <ArrowRight className="h-3 w-3" />
                  </a>
                </li>
                <li>
                  <a
                    href="https://x.com"
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 hover:text-[#C69235]"
                  >
                    X (Twitter) <ArrowRight className="h-3 w-3" />
                  </a>
                </li>
              </ul>
            </div>
          </div>

          <div className="mt-10 flex flex-col items-start justify-between gap-4 border-t border-[#ECEAE5] pt-6 text-xs text-[#60616B] sm:flex-row sm:items-center dark:border-[#262A36] dark:text-[#9CA3AF]">
            <p>© {new Date().getFullYear()} StudyFlow. All rights reserved.</p>
            <p>AI-Based Study Planning &amp; Exam Scheduling</p>
          </div>
        </div>
      </footer>

      <Modal
        open={legalModal !== null}
        onClose={() => setLegalModal(null)}
        title={legalModal === 'privacy' ? 'Privacy Policy' : 'Terms of Service'}
        description="How StudyFlow protects your account and study schedule data."
      >
        {legalModal === 'privacy' ? (
          <div className="space-y-3 text-sm leading-relaxed text-[#60616B] dark:text-[#9CA3AF]">
            <p>
              Your study subjects, exam dates, weekly availability, and sessions are scoped
              strictly to your signed-in student account.
            </p>
            <p>
              Authentication is secured via Clerk, and AI study plans are generated through our
              server-side Gemini endpoint without exposing API credentials to your browser.
            </p>
          </div>
        ) : (
          <div className="space-y-3 text-sm leading-relaxed text-[#60616B] dark:text-[#9CA3AF]">
            <p>
              StudyFlow provides structured planning tools and AI-generated study recommendations to
              support your academic preparation.
            </p>
            <p>
              You retain full control over your schedule and may edit, reschedule, or export your
              weekly plans at any time.
            </p>
          </div>
        )}
        <div className="mt-6 flex justify-end">
          <Button onClick={() => setLegalModal(null)}>Close</Button>
        </div>
      </Modal>
    </div>
  );
};
