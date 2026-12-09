import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Search, X, ArrowUpRight } from 'lucide-react';
import { useExams, useGeneratedPlan, useSessions, useSubjects } from '../../hooks/useStudyFlow';
import { searchStudyFlowData } from '../../utils/plannerEngine';

export const GlobalSearch: React.FC = () => {
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const wrapperRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const navigate = useNavigate();

  const { data: subjects = [] } = useSubjects();
  const { data: exams = [] } = useExams();
  const { data: sessions = [] } = useSessions();
  const { data: plan } = useGeneratedPlan();

  const results = useMemo(() => {
    return searchStudyFlowData(query, {
      subjects,
      exams,
      sessions,
      plannerItems: plan?.items ?? [],
    });
  }, [query, subjects, exams, sessions, plan]);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const handleShortcut = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        inputRef.current?.focus();
        setOpen(true);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    window.addEventListener('keydown', handleShortcut);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      window.removeEventListener('keydown', handleShortcut);
    };
  }, []);

  return (
    <div ref={wrapperRef} className="relative w-full max-w-md">
      <div className="relative flex items-center">
        <Search className="pointer-events-none absolute left-3 h-4 w-4 text-[#60616B] dark:text-[#9CA3AF]" />
        <input
          ref={inputRef}
          type="search"
          value={query}
          onFocus={() => setOpen(true)}
          onChange={(e) => {
            setQuery(e.target.value);
            setOpen(true);
          }}
          placeholder="Search subjects, exams, sessions..."
          aria-label="Global search"
          className="h-10 w-full rounded-lg border border-[#ECEAE5] bg-[#FAF9F6] pl-9 pr-14 text-sm text-[#171923] placeholder:text-[#60616B] transition-colors focus:border-[#C69235] focus:bg-white focus:outline-none dark:border-[#262A36] dark:bg-[#1C202B] dark:text-[#F3F4F6] dark:placeholder:text-[#9CA3AF] dark:focus:bg-[#161922]"
        />
        {query ? (
          <button
            type="button"
            onClick={() => {
              setQuery('');
              inputRef.current?.focus();
            }}
            aria-label="Clear search"
            className="absolute right-2.5 rounded-md p-1 text-[#60616B] hover:text-[#171923] dark:text-[#9CA3AF] dark:hover:text-white"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        ) : (
          <kbd className="pointer-events-none absolute right-2.5 hidden rounded border border-[#ECEAE5] bg-white px-1.5 py-0.5 text-[10px] font-medium text-[#60616B] sm:inline-block dark:border-[#262A36] dark:bg-[#161922] dark:text-[#9CA3AF]">
            ⌘K
          </kbd>
        )}
      </div>

      {open && query.trim().length > 0 && (
        <div
          className="absolute left-0 right-0 z-50 mt-2 max-h-96 overflow-y-auto rounded-xl border border-[#ECEAE5] bg-white shadow-xl dark:border-[#262A36] dark:bg-[#161922]"
          role="listbox"
          aria-label="Search results"
        >
          {results.length === 0 ? (
            <div className="px-4 py-6 text-center">
              <p className="text-sm font-medium text-[#171923] dark:text-[#F3F4F6]">
                No matches for &ldquo;{query}&rdquo;
              </p>
              <p className="mt-1 text-xs text-[#60616B] dark:text-[#9CA3AF]">
                Try searching for a subject, exam title, or session status.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-[#ECEAE5] dark:divide-[#262A36]">
              {results.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    navigate(item.route);
                    setOpen(false);
                  }}
                  className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left transition-colors hover:bg-[#FAF9F6] dark:hover:bg-[#1C202B]"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 text-xs text-[#A97518] dark:text-[#E7C98D]">
                      <span className="font-medium">{item.category}</span>
                    </div>
                    <p className="truncate text-sm font-medium text-[#171923] dark:text-[#F3F4F6]">
                      {item.title}
                    </p>
                    <p className="truncate text-xs text-[#60616B] dark:text-[#9CA3AF]">
                      {item.subtitle}
                    </p>
                  </div>
                  <ArrowUpRight className="h-4 w-4 shrink-0 text-[#60616B] dark:text-[#9CA3AF]" />
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
