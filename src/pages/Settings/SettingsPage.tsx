import React, { useEffect, useState } from 'react';
import { Monitor, Moon, Save, Sun } from 'lucide-react';
import { Button } from '../../components/buttons/Button';
import { Card } from '../../components/cards/Card';
import { useTheme } from '../../context/ThemeContext';
import { useSettings, useSettingsMutations } from '../../hooks/useStudyFlow';
import { AppSettings, ThemePreference } from '../../types';
import { useToast } from '../../context/ToastContext';
import { getErrorMessage } from '../../api/client';

const THEME_OPTIONS: { value: ThemePreference; label: string; Icon: React.FC<{ className?: string }> }[] = [
  { value: 'light', label: 'Light', Icon: Sun },
  { value: 'system', label: 'System', Icon: Monitor },
  { value: 'dark', label: 'Dark', Icon: Moon },
];

export const SettingsPage: React.FC = () => {
  const { data: savedSettings } = useSettings();
  const { saveSettings } = useSettingsMutations();
  const { theme, setTheme } = useTheme();
  const { showToast } = useToast();

  const [formState, setFormState] = useState<AppSettings>(() => savedSettings);

  useEffect(() => {
    setFormState({ ...savedSettings, theme });
  }, [savedSettings, theme]);

  const handleThemeSelect = (nextTheme: ThemePreference) => {
    setTheme(nextTheme);
    setFormState((prev) => ({ ...prev, theme: nextTheme }));
  };

  const handleSave = () => {
    saveSettings.mutate(formState, {
      onSuccess: () => {
        showToast({
          title: 'Settings saved',
          description: 'Your theme and notification preferences were persisted.',
        });
      },
      onError: (err) => {
        showToast({
          title: 'Could not save settings',
          description: getErrorMessage(err),
          variant: 'error',
        });
      },
    });
  };

  return (
    <div className="space-y-6 max-w-3xl">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-[#171923] sm:text-3xl dark:text-[#F3F4F6]">
          Settings
        </h1>
        <p className="mt-1 text-sm text-[#60616B] dark:text-[#9CA3AF]">
          Manage your application preferences.
        </p>
      </div>

      {/* Theme Card */}
      <Card className="p-6">
        <h2 className="text-base font-semibold text-[#171923] dark:text-[#F3F4F6]">Theme</h2>
        <p className="mt-1 text-xs text-[#60616B] dark:text-[#9CA3AF]">
          Choose how StudyFlow looks across all public and dashboard pages.
        </p>

        <div className="mt-4 grid gap-3 sm:grid-cols-3">
          {THEME_OPTIONS.map(({ value, label, Icon }) => {
            const active = formState.theme === value;
            return (
              <button
                key={value}
                type="button"
                onClick={() => handleThemeSelect(value)}
                aria-pressed={active}
                className={`flex items-center gap-3 rounded-xl border p-3.5 text-left transition-colors ${
                  active
                    ? 'border-[#C69235] bg-[#FAF9F6] text-[#171923] dark:border-[#C69235] dark:bg-[#1C202B] dark:text-[#F3F4F6]'
                    : 'border-[#ECEAE5] bg-white text-[#60616B] hover:border-[#E7C98D] dark:border-[#262A36] dark:bg-[#161922] dark:text-[#9CA3AF]'
                }`}
              >
                <Icon className={`h-4.5 w-4.5 ${active ? 'text-[#C69235]' : ''}`} />
                <span className="text-sm font-medium">{label}</span>
              </button>
            );
          })}
        </div>
      </Card>

      {/* Notifications Card */}
      <Card className="p-6">
        <h2 className="text-base font-semibold text-[#171923] dark:text-[#F3F4F6]">
          Notifications
        </h2>
        <p className="mt-1 text-xs text-[#60616B] dark:text-[#9CA3AF]">
          Configure how StudyFlow reminds you about study blocks and upcoming exams.
        </p>

        <div className="mt-5 divide-y divide-[#ECEAE5] dark:divide-[#262A36]">
          <div className="flex items-center justify-between gap-4 py-3.5 first:pt-0">
            <div>
              <p className="text-sm font-medium text-[#171923] dark:text-[#F3F4F6]">
                Email Notifications
              </p>
              <p className="text-xs text-[#60616B] dark:text-[#9CA3AF]">
                Receive weekly study summary emails and exam alerts.
              </p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={formState.emailNotifications}
              aria-label="Email Notifications"
              onClick={() =>
                setFormState((prev) => ({
                  ...prev,
                  emailNotifications: !prev.emailNotifications,
                }))
              }
              className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors ${
                formState.emailNotifications ? 'bg-[#C69235]' : 'bg-[#ECEAE5] dark:bg-[#262A36]'
              }`}
            >
              <span
                className={`inline-block h-4.5 w-4.5 transform rounded-full bg-white shadow-xs transition-transform ${
                  formState.emailNotifications ? 'translate-x-5.5' : 'translate-x-1'
                }`}
              />
            </button>
          </div>

          <div className="flex items-center justify-between gap-4 py-3.5 last:pb-0">
            <div>
              <p className="text-sm font-medium text-[#171923] dark:text-[#F3F4F6]">
                Study Reminders
              </p>
              <p className="text-xs text-[#60616B] dark:text-[#9CA3AF]">
                Prompt before scheduled daily study sessions start.
              </p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={formState.studyReminders}
              aria-label="Study Reminders"
              onClick={() =>
                setFormState((prev) => ({
                  ...prev,
                  studyReminders: !prev.studyReminders,
                }))
              }
              className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors ${
                formState.studyReminders ? 'bg-[#C69235]' : 'bg-[#ECEAE5] dark:bg-[#262A36]'
              }`}
            >
              <span
                className={`inline-block h-4.5 w-4.5 transform rounded-full bg-white shadow-xs transition-transform ${
                  formState.studyReminders ? 'translate-x-5.5' : 'translate-x-1'
                }`}
              />
            </button>
          </div>
        </div>
      </Card>

      <div className="flex justify-end">
        <Button onClick={handleSave} disabled={saveSettings.isPending}>
          <Save className="h-4 w-4" />
          {saveSettings.isPending ? 'Saving...' : 'Save Changes'}
        </Button>
      </div>
    </div>
  );
};
