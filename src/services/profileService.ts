import { apiConfig, apiRequest, getActiveStorageUser, readStorage, writeStorage } from '../api/client';
import { INITIAL_USER_PROFILE } from '../data/mockData';
import { UserProfile } from '../types';

const STORAGE_KEY = 'studyflow_profile_v1';

const EMPTY_USER_PROFILE: UserProfile = {
  id: 'new-student',
  fullName: '',
  email: '',
  avatarUrl: '',
  university: '',
  major: '',
  memberSince: new Date().toLocaleDateString('en-US', { month: 'long', year: 'numeric' }),
  studyStreakDays: 0,
};

export interface IProfileService {
  getProfileSync(): UserProfile;
  getProfile(): Promise<UserProfile>;
  updateProfile(updates: Partial<UserProfile>): Promise<UserProfile>;
}

function getFallback(): UserProfile {
  return getActiveStorageUser() ? EMPTY_USER_PROFILE : INITIAL_USER_PROFILE;
}

export const profileService: IProfileService = {
  getProfileSync(): UserProfile {
    return readStorage<UserProfile>(STORAGE_KEY, getFallback());
  },

  async getProfile(): Promise<UserProfile> {
    if (!apiConfig.useMockAdapter) {
      return apiRequest<UserProfile>('/v1/profile');
    }
    return readStorage<UserProfile>(STORAGE_KEY, getFallback());
  },

  async updateProfile(updates: Partial<UserProfile>): Promise<UserProfile> {
    if (!apiConfig.useMockAdapter) {
      return apiRequest<UserProfile>('/v1/profile', {
        method: 'PUT',
        body: JSON.stringify(updates),
      });
    }
    const current = readStorage<UserProfile>(STORAGE_KEY, getFallback());
    const updated: UserProfile = {
      ...current,
      ...updates,
    };
    writeStorage(STORAGE_KEY, updated);
    return updated;
  },
};
