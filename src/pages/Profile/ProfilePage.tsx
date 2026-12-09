import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { Bell, CreditCard, Edit3, Shield, Sliders, User } from 'lucide-react';
import { Button } from '../../components/buttons/Button';
import { Card } from '../../components/cards/Card';
import { useAppAuth } from '../../context/AuthContext';
import { useProfile, useProfileMutations } from '../../hooks/useStudyFlow';
import { useToast } from '../../context/ToastContext';

import { getErrorMessage } from '../../api/client';

const profileSchema = z.object({
  fullName: z.string().trim().min(2, 'Full name must be at least 2 characters.').max(120, 'Full name is too long.'),
  email: z.string().trim().email('Valid email address is required.').max(255),
  university: z.string().trim().max(160, 'Institution name must be 160 characters or fewer.'),
  major: z.string().trim().max(160, 'Program / major must be 160 characters or fewer.'),
});

type ProfileFormValues = z.infer<typeof profileSchema>;

export const ProfilePage: React.FC = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const activeTab = searchParams.get('tab') || 'profile';
  const [isEditing, setIsEditing] = useState(false);

  const { isClerkConfigured, clerkUser } = useAppAuth();
  const { data: profile } = useProfile();
  const { updateProfile } = useProfileMutations();
  const { showToast } = useToast();

  const effectiveName =
    profile.fullName?.trim() ||
    (isClerkConfigured && clerkUser ? clerkUser.displayName : '') ||
    'Student';
  const effectiveEmail =
    (isClerkConfigured && clerkUser ? clerkUser.email : '') || profile.email || '';
  const effectiveAvatar =
    (isClerkConfigured && clerkUser ? clerkUser.imageUrl || profile.avatarUrl : '') ||
    profile.avatarUrl;
  const effectiveMemberSince =
    profile.memberSince || (isClerkConfigured && clerkUser?.createdAt ? clerkUser.createdAt : '');

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<ProfileFormValues>({
    resolver: zodResolver(profileSchema),
    defaultValues: {
      fullName: effectiveName,
      email: effectiveEmail,
      university: profile.university || '',
      major: profile.major || '',
    },
  });

  useEffect(() => {
    reset({
      fullName: effectiveName,
      email: effectiveEmail,
      university: profile.university || '',
      major: profile.major || '',
    });
  }, [effectiveName, effectiveEmail, profile.university, profile.major, reset]);

  const onSubmit = (values: ProfileFormValues) => {
    updateProfile.mutate(values, {
      onSuccess: () => {
        setIsEditing(false);
        showToast({
          title: 'Profile updated',
          description: 'Your student profile details have been saved.',
        });
      },
      onError: (err) => {
        showToast({
          title: 'Could not update profile',
          description: getErrorMessage(err),
          variant: 'error',
        });
      },
    });
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-[#171923] sm:text-3xl dark:text-[#F3F4F6]">
          Student Profile
        </h1>
        <p className="mt-1 text-sm text-[#60616B] dark:text-[#9CA3AF]">
          View and manage your account details.
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Left Settings Navigation */}
        <Card className="h-fit p-2 lg:col-span-3">
          <nav className="space-y-1" aria-label="Account sections">
            <button
              type="button"
              onClick={() => setSearchParams({})}
              className={`flex w-full items-center gap-2.5 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors ${
                activeTab === 'profile'
                  ? 'bg-[#C69235]/12 text-[#A97518] dark:bg-[#C69235]/20 dark:text-[#E7C98D]'
                  : 'text-[#60616B] hover:bg-[#FAF9F6] dark:text-[#9CA3AF] dark:hover:bg-[#1C202B]'
              }`}
            >
              <User className="h-4 w-4" />
              Profile
            </button>
            <Link
              to="/settings"
              className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2.5 text-sm font-medium text-[#60616B] hover:bg-[#FAF9F6] dark:text-[#9CA3AF] dark:hover:bg-[#1C202B]"
            >
              <Sliders className="h-4 w-4" />
              Settings
            </Link>
            <button
              type="button"
              onClick={() => setSearchParams({ tab: 'notifications' })}
              className={`flex w-full items-center gap-2.5 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors ${
                activeTab === 'notifications'
                  ? 'bg-[#C69235]/12 text-[#A97518] dark:bg-[#C69235]/20 dark:text-[#E7C98D]'
                  : 'text-[#60616B] hover:bg-[#FAF9F6] dark:text-[#9CA3AF] dark:hover:bg-[#1C202B]'
              }`}
            >
              <Bell className="h-4 w-4" />
              Notifications
            </button>
            <button
              type="button"
              onClick={() => setSearchParams({ tab: 'privacy' })}
              className={`flex w-full items-center gap-2.5 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors ${
                activeTab === 'privacy'
                  ? 'bg-[#C69235]/12 text-[#A97518] dark:bg-[#C69235]/20 dark:text-[#E7C98D]'
                  : 'text-[#60616B] hover:bg-[#FAF9F6] dark:text-[#9CA3AF] dark:hover:bg-[#1C202B]'
              }`}
            >
              <Shield className="h-4 w-4" />
              Privacy
            </button>
            <button
              type="button"
              onClick={() => setSearchParams({ tab: 'billing' })}
              className={`flex w-full items-center gap-2.5 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors ${
                activeTab === 'billing'
                  ? 'bg-[#C69235]/12 text-[#A97518] dark:bg-[#C69235]/20 dark:text-[#E7C98D]'
                  : 'text-[#60616B] hover:bg-[#FAF9F6] dark:text-[#9CA3AF] dark:hover:bg-[#1C202B]'
              }`}
            >
              <CreditCard className="h-4 w-4" />
              Billing
            </button>
          </nav>
        </Card>

        {/* Main Panel */}
        <div className="lg:col-span-9">
          {activeTab === 'profile' && (
            <Card className="p-6">
              <div className="flex flex-col justify-between gap-4 border-b border-[#ECEAE5] pb-6 sm:flex-row sm:items-center dark:border-[#262A36]">
                <div className="flex items-center gap-4">
                  {effectiveAvatar ? (
                    <img
                      src={effectiveAvatar}
                      alt={effectiveName}
                      referrerPolicy="no-referrer"
                      className="h-16 w-16 rounded-full border border-[#ECEAE5] object-cover dark:border-[#262A36]"
                    />
                  ) : (
                    <div className="flex h-16 w-16 items-center justify-center rounded-full border border-[#ECEAE5] bg-[#C69235] text-xl font-bold text-white dark:border-[#262A36]">
                      {(effectiveName || 'S').charAt(0).toUpperCase()}
                    </div>
                  )}
                  <div>
                    <h2 className="text-lg font-bold text-[#171923] dark:text-[#F3F4F6]">
                      {effectiveName}
                    </h2>
                    <p className="text-sm text-[#60616B] dark:text-[#9CA3AF]">{effectiveEmail}</p>
                    <p className="mt-0.5 text-xs text-[#A97518] dark:text-[#E7C98D]">
                      {isClerkConfigured ? 'Synced with Clerk Account' : 'Student Account'}
                    </p>
                  </div>
                </div>

                {!isEditing && (
                  <Button variant="secondary" onClick={() => setIsEditing(true)}>
                    <Edit3 className="h-4 w-4" />
                    Edit Profile
                  </Button>
                )}
              </div>

              {isEditing ? (
                <form onSubmit={handleSubmit(onSubmit)} className="mt-6 space-y-4" noValidate>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div>
                      <label
                        htmlFor="profile-fullname"
                        className="block text-sm font-medium text-[#171923] dark:text-[#F3F4F6]"
                      >
                        Full Name
                      </label>
                      <input
                        id="profile-fullname"
                        type="text"
                        {...register('fullName')}
                        className="mt-1.5 h-10 w-full rounded-lg border border-[#ECEAE5] bg-white px-3 text-sm text-[#171923] focus:border-[#C69235] focus:outline-none dark:border-[#262A36] dark:bg-[#1C202B] dark:text-[#F3F4F6]"
                      />
                      {errors.fullName && (
                        <p className="mt-1 text-xs text-[#DC4545]">{errors.fullName.message}</p>
                      )}
                    </div>

                    <div>
                      <label
                        htmlFor="profile-email"
                        className="block text-sm font-medium text-[#171923] dark:text-[#F3F4F6]"
                      >
                        Email
                      </label>
                      <input
                        id="profile-email"
                        type="email"
                        readOnly={isClerkConfigured}
                        {...register('email')}
                        className="mt-1.5 h-10 w-full rounded-lg border border-[#ECEAE5] bg-white px-3 text-sm text-[#171923] focus:border-[#C69235] focus:outline-none read-only:cursor-not-allowed read-only:opacity-70 dark:border-[#262A36] dark:bg-[#1C202B] dark:text-[#F3F4F6]"
                      />
                      {isClerkConfigured && (
                        <p className="mt-1 text-[11px] text-[#60616B] dark:text-[#9CA3AF]">
                          Primary email is verified and managed by Clerk.
                        </p>
                      )}
                      {errors.email && (
                        <p className="mt-1 text-xs text-[#DC4545]">{errors.email.message}</p>
                      )}
                    </div>

                    <div>
                      <label
                        htmlFor="profile-university"
                        className="block text-sm font-medium text-[#171923] dark:text-[#F3F4F6]"
                      >
                        Institution
                      </label>
                      <input
                        id="profile-university"
                        type="text"
                        {...register('university')}
                        placeholder="e.g. GLA University"
                        className="mt-1.5 h-10 w-full rounded-lg border border-[#ECEAE5] bg-white px-3 text-sm text-[#171923] focus:border-[#C69235] focus:outline-none dark:border-[#262A36] dark:bg-[#1C202B] dark:text-[#F3F4F6]"
                      />
                      {errors.university && (
                        <p className="mt-1 text-xs text-[#DC4545]">{errors.university.message}</p>
                      )}
                    </div>

                    <div>
                      <label
                        htmlFor="profile-major"
                        className="block text-sm font-medium text-[#171923] dark:text-[#F3F4F6]"
                      >
                        Program / Major
                      </label>
                      <input
                        id="profile-major"
                        type="text"
                        {...register('major')}
                        placeholder="e.g. Computer Science"
                        className="mt-1.5 h-10 w-full rounded-lg border border-[#ECEAE5] bg-white px-3 text-sm text-[#171923] focus:border-[#C69235] focus:outline-none dark:border-[#262A36] dark:bg-[#1C202B] dark:text-[#F3F4F6]"
                      />
                      {errors.major && (
                        <p className="mt-1 text-xs text-[#DC4545]">{errors.major.message}</p>
                      )}
                    </div>
                  </div>

                  <div className="flex justify-end gap-2 pt-2">
                    <Button
                      variant="secondary"
                      disabled={updateProfile.isPending}
                      onClick={() => {
                        reset({
                          fullName: effectiveName,
                          email: effectiveEmail,
                          university: profile.university || '',
                          major: profile.major || '',
                        });
                        setIsEditing(false);
                      }}
                    >
                      Cancel
                    </Button>
                    <Button type="submit" disabled={updateProfile.isPending}>
                      {updateProfile.isPending ? 'Saving...' : 'Save Profile'}
                    </Button>
                  </div>
                </form>
              ) : (
                <dl className="mt-6 grid gap-5 sm:grid-cols-2">
                  <div>
                    <dt className="text-xs font-medium text-[#60616B] dark:text-[#9CA3AF]">
                      Full Name
                    </dt>
                    <dd className="mt-1 text-sm font-medium text-[#171923] dark:text-[#F3F4F6]">
                      {effectiveName}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs font-medium text-[#60616B] dark:text-[#9CA3AF]">
                      Email
                    </dt>
                    <dd className="mt-1 text-sm font-medium text-[#171923] dark:text-[#F3F4F6]">
                      {effectiveEmail}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs font-medium text-[#60616B] dark:text-[#9CA3AF]">
                      Member Since
                    </dt>
                    <dd className="mt-1 text-sm font-medium text-[#171923] dark:text-[#F3F4F6]">
                      {effectiveMemberSince}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs font-medium text-[#60616B] dark:text-[#9CA3AF]">
                      Program &amp; Institution
                    </dt>
                    <dd className="mt-1 text-sm font-medium text-[#171923] dark:text-[#F3F4F6]">
                      {[profile.major, profile.university].filter(Boolean).join(' · ') || 'Not set yet'}
                    </dd>
                  </div>
                </dl>
              )}
            </Card>
          )}

          {activeTab === 'notifications' && (
            <Card className="p-6">
              <h2 className="text-lg font-semibold text-[#171923] dark:text-[#F3F4F6]">
                Notification Preferences
              </h2>
              <p className="mt-1.5 text-sm text-[#60616B] dark:text-[#9CA3AF]">
                Manage email reminders and study alerts in Settings.
              </p>
              <Button className="mt-4" onClick={() => navigate('/settings')}>
                Open Notification Settings
              </Button>
            </Card>
          )}

          {activeTab === 'privacy' && (
            <Card className="p-6 space-y-3">
              <h2 className="text-lg font-semibold text-[#171923] dark:text-[#F3F4F6]">
                Data &amp; Privacy
              </h2>
              <p className="text-sm leading-relaxed text-[#60616B] dark:text-[#9CA3AF]">
                Your subjects, exam dates, weekly availability, and study sessions are stored
                strictly scoped to your student account.
              </p>
            </Card>
          )}

          {activeTab === 'billing' && (
            <Card className="p-6 space-y-3">
              <h2 className="text-lg font-semibold text-[#171923] dark:text-[#F3F4F6]">
                Billing &amp; Plan
              </h2>
              <p className="text-sm leading-relaxed text-[#60616B] dark:text-[#9CA3AF]">
                You are currently on the Student Starter plan with full access to weekly planning
                and Gemini AI schedule generation.
              </p>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
};
