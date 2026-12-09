import React, { useEffect, useState } from 'react';
import { Clock, Edit3, Plus, Save, Trash2 } from 'lucide-react';
import { Button } from '../../components/buttons/Button';
import { Card } from '../../components/cards/Card';
import { Modal } from '../../components/modals/Modal';
import { DAYS_OF_WEEK } from '../../constants/navigation';
import { useAvailability, useAvailabilityMutations } from '../../hooks/useStudyFlow';
import { AvailabilitySlot, DayOfWeek, WeeklyAvailability } from '../../types';
import { formatTime12h } from '../../utils/dateUtils';
import { validateAvailabilitySlot } from '../../utils/plannerEngine';
import { useToast } from '../../context/ToastContext';
import { getErrorMessage } from '../../api/client';

export const AvailabilityPage: React.FC = () => {
  const { data: savedAvailability } = useAvailability();
  const { saveAvailability } = useAvailabilityMutations();
  const { showToast } = useToast();

  const [draft, setDraft] = useState<WeeklyAvailability>(() => savedAvailability);
  const [editMode, setEditMode] = useState(true);
  const [slotModalDay, setSlotModalDay] = useState<DayOfWeek | null>(null);
  const [startTime, setStartTime] = useState('09:00');
  const [endTime, setEndTime] = useState('11:00');
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    setDraft(savedAvailability);
  }, [savedAvailability]);

  const openAddSlotModal = (day: DayOfWeek) => {
    setSlotModalDay(day);
    setStartTime('14:00');
    setEndTime('16:00');
    setFormError(null);
  };

  const handleAddSlot = (e: React.FormEvent) => {
    e.preventDefault();
    if (!slotModalDay) return;

    const existingForDay = draft[slotModalDay] || [];
    const validation = validateAvailabilitySlot({ startTime, endTime }, existingForDay);
    if (!validation.valid) {
      setFormError(validation.error || 'Invalid time slot.');
      return;
    }

    const newSlot: AvailabilitySlot = {
      id: `av-${slotModalDay.toLowerCase()}-${Date.now()}`,
      day: slotModalDay,
      startTime,
      endTime,
      isAvailable: true,
    };

    const nextSlots = [...existingForDay, newSlot].sort((a, b) =>
      a.startTime.localeCompare(b.startTime),
    );

    setDraft((prev) => ({
      ...prev,
      [slotModalDay]: nextSlots,
    }));
    setSlotModalDay(null);
    showToast({
      title: 'Time slot added',
      description: `Added ${formatTime12h(startTime)} – ${formatTime12h(endTime)} to ${slotModalDay}.`,
    });
  };

  const handleDeleteSlot = (day: DayOfWeek, id: string) => {
    setDraft((prev) => ({
      ...prev,
      [day]: (prev[day] || []).filter((slot) => slot.id !== id),
    }));
  };

  const handleToggleSlotStatus = (day: DayOfWeek, id: string) => {
    setDraft((prev) => ({
      ...prev,
      [day]: (prev[day] || []).map((slot) =>
        slot.id === id ? { ...slot, isAvailable: !slot.isAvailable } : slot,
      ),
    }));
  };

  const handleSaveChanges = () => {
    saveAvailability.mutate(draft, {
      onSuccess: () => {
        showToast({
          title: 'Availability saved',
          description: 'Your weekly study windows have been updated.',
        });
      },
      onError: (err) => {
        showToast({
          title: 'Could not save availability',
          description: getErrorMessage(err),
          variant: 'error',
        });
      },
    });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#171923] sm:text-3xl dark:text-[#F3F4F6]">
            Availability
          </h1>
          <p className="mt-1 text-sm text-[#60616B] dark:text-[#9CA3AF]">
            Manage your weekly availability.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Button
            variant={editMode ? 'secondary' : 'outline'}
            onClick={() => setEditMode((prev) => !prev)}
          >
            <Edit3 className="h-4 w-4" />
            {editMode ? 'Editing Active' : 'Edit Availability'}
          </Button>
          <Button onClick={handleSaveChanges} disabled={saveAvailability.isPending}>
            <Save className="h-4 w-4" />
            {saveAvailability.isPending ? 'Saving...' : 'Save Changes'}
          </Button>
        </div>
      </div>

      <div className="space-y-3">
        {DAYS_OF_WEEK.map((day) => {
          const slots = draft[day] || [];
          const hasActiveSlot = slots.some((s) => s.isAvailable);

          return (
            <Card key={day} className="p-4 sm:p-5">
              <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
                <div className="min-w-40">
                  <div className="flex items-center gap-2.5">
                    <h2 className="text-base font-semibold text-[#171923] dark:text-[#F3F4F6]">
                      {day}
                    </h2>
                    <span
                      className={`rounded-md px-2 py-0.5 text-xs font-medium ${
                        hasActiveSlot
                          ? 'bg-[#269B59]/10 text-[#1F824A] dark:text-[#5CD38F]'
                          : 'bg-[#FAF9F6] text-[#60616B] border border-[#ECEAE5] dark:bg-[#1C202B] dark:border-[#262A36] dark:text-[#9CA3AF]'
                      }`}
                    >
                      {hasActiveSlot ? 'Available' : 'Unavailable'}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-[#60616B] tabular-nums dark:text-[#9CA3AF]">
                    {slots.length} {slots.length === 1 ? 'time slot' : 'time slots'}
                  </p>
                </div>

                <div className="flex flex-1 flex-wrap items-center gap-2.5">
                  {slots.length === 0 ? (
                    <span className="text-sm text-[#60616B] dark:text-[#9CA3AF]">
                      No study windows set for {day}.
                    </span>
                  ) : (
                    slots.map((slot) => (
                      <div
                        key={slot.id}
                        className={`flex items-center gap-2.5 rounded-xl border px-3 py-2 text-sm ${
                          slot.isAvailable
                            ? 'border-[#E7C98D] bg-[#FAF9F6] text-[#171923] dark:border-[#C69235]/40 dark:bg-[#1C202B] dark:text-[#F3F4F6]'
                            : 'border-[#ECEAE5] bg-white text-[#60616B] opacity-70 dark:border-[#262A36] dark:bg-[#161922] dark:text-[#9CA3AF]'
                        }`}
                      >
                        <Clock className="h-3.5 w-3.5 text-[#C69235] shrink-0" />
                        <span className="font-medium tabular-nums">
                          {formatTime12h(slot.startTime)} – {formatTime12h(slot.endTime)}
                        </span>

                        {editMode && (
                          <div className="flex items-center gap-1 border-l border-[#ECEAE5] pl-2 dark:border-[#262A36]">
                            <button
                              type="button"
                              onClick={() => handleToggleSlotStatus(day, slot.id)}
                              className="rounded px-1.5 py-0.5 text-xs font-medium text-[#A97518] hover:bg-white dark:text-[#E7C98D] dark:hover:bg-[#262A36]"
                            >
                              {slot.isAvailable ? 'Active' : 'Paused'}
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteSlot(day, slot.id)}
                              aria-label={`Delete ${day} slot ${slot.startTime} to ${slot.endTime}`}
                              className="rounded p-1 text-[#60616B] hover:text-[#DC4545] dark:text-[#9CA3AF]"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        )}
                      </div>
                    ))
                  )}
                </div>

                {editMode && (
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => openAddSlotModal(day)}
                    aria-label={`Add Time Slot for ${day}`}
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Add Time Slot
                  </Button>
                )}
              </div>
            </Card>
          );
        })}
      </div>

      {/* Add Time Slot Modal */}
      <Modal
        open={slotModalDay !== null}
        onClose={() => setSlotModalDay(null)}
        title={`Add Time Slot — ${slotModalDay || ''}`}
        description="Start time must precede end time and cannot overlap existing slots."
      >
        <form onSubmit={handleAddSlot} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="slot-start"
                className="block text-sm font-medium text-[#171923] dark:text-[#F3F4F6]"
              >
                Start Time
              </label>
              <input
                id="slot-start"
                type="time"
                value={startTime}
                onChange={(e) => {
                  setStartTime(e.target.value);
                  setFormError(null);
                }}
                className="mt-1.5 h-10 w-full rounded-lg border border-[#ECEAE5] bg-white px-3 text-sm text-[#171923] focus:border-[#C69235] focus:outline-none dark:border-[#262A36] dark:bg-[#1C202B] dark:text-[#F3F4F6]"
              />
            </div>

            <div>
              <label
                htmlFor="slot-end"
                className="block text-sm font-medium text-[#171923] dark:text-[#F3F4F6]"
              >
                End Time
              </label>
              <input
                id="slot-end"
                type="time"
                value={endTime}
                onChange={(e) => {
                  setEndTime(e.target.value);
                  setFormError(null);
                }}
                className="mt-1.5 h-10 w-full rounded-lg border border-[#ECEAE5] bg-white px-3 text-sm text-[#171923] focus:border-[#C69235] focus:outline-none dark:border-[#262A36] dark:bg-[#1C202B] dark:text-[#F3F4F6]"
              />
            </div>
          </div>

          {formError && (
            <p role="alert" className="text-xs font-medium text-[#DC4545]">
              {formError}
            </p>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={() => setSlotModalDay(null)}>
              Cancel
            </Button>
            <Button type="submit">Add Slot</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
