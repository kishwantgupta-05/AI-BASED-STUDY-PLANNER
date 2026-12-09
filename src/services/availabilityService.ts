import { apiConfig, apiRequest, getActiveStorageUser, readStorage, writeStorage } from '../api/client';
import { INITIAL_AVAILABILITY } from '../data/mockData';
import { WeeklyAvailability } from '../types';

const STORAGE_KEY = 'studyflow_availability_v1';

const EMPTY_AVAILABILITY: WeeklyAvailability = {
  Monday: [],
  Tuesday: [],
  Wednesday: [],
  Thursday: [],
  Friday: [],
  Saturday: [],
  Sunday: [],
};

export interface IAvailabilityService {
  getAllSync(): WeeklyAvailability;
  getAll(): Promise<WeeklyAvailability>;
  saveAll(availability: WeeklyAvailability): Promise<WeeklyAvailability>;
}

function getFallback(): WeeklyAvailability {
  return getActiveStorageUser() ? EMPTY_AVAILABILITY : INITIAL_AVAILABILITY;
}

export const availabilityService: IAvailabilityService = {
  getAllSync(): WeeklyAvailability {
    return readStorage<WeeklyAvailability>(STORAGE_KEY, getFallback());
  },

  async getAll(): Promise<WeeklyAvailability> {
    if (!apiConfig.useMockAdapter) {
      return apiRequest<WeeklyAvailability>('/v1/availability');
    }
    return readStorage<WeeklyAvailability>(STORAGE_KEY, getFallback());
  },

  async saveAll(availability: WeeklyAvailability): Promise<WeeklyAvailability> {
    if (!apiConfig.useMockAdapter) {
      return apiRequest<WeeklyAvailability>('/v1/availability/bulk', {
        method: 'PUT',
        body: JSON.stringify(availability),
      });
    }
    writeStorage(STORAGE_KEY, availability);
    return availability;
  },
};
