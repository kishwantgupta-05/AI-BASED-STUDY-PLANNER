import React, { useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { CheckCircle2, Mail, MapPin, MessageSquare } from 'lucide-react';
import { Button } from '../../components/buttons/Button';
import { Card } from '../../components/cards/Card';
import { useToast } from '../../context/ToastContext';

const contactSchema = z.object({
  fullName: z.string().trim().min(2, 'Please enter your name.').max(120, 'Name is too long.'),
  email: z.string().trim().email('Please enter a valid email address.').max(255),
  subject: z.string().trim().min(3, 'Please enter a brief subject.').max(160, 'Subject is too long.'),
  message: z
    .string()
    .trim()
    .min(10, 'Message must be at least 10 characters.')
    .max(2000, 'Message must be 2000 characters or fewer.'),
});

type ContactFormValues = z.infer<typeof contactSchema>;

export const ContactPage: React.FC = () => {
  const [submitted, setSubmitted] = useState(false);
  const { showToast } = useToast();

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<ContactFormValues>({
    resolver: zodResolver(contactSchema),
  });

  const [submitting, setSubmitting] = useState(false);

  const onSubmit = async (values: ContactFormValues) => {
    setSubmitting(true);
    try {
      const response = await fetch('/api/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(values),
      });
      if (!response.ok) {
        const body = (await response.json().catch(() => ({}))) as {
          message?: string;
          error?: string;
        };
        throw new Error(body.message || body.error || 'Unable to send message.');
      }
      setSubmitted(true);
      showToast({
        title: 'Message sent',
        description: 'Thanks for reaching out. We have received your inquiry.',
        variant: 'success',
      });
      reset();
    } catch (err) {
      showToast({
        title: 'Could not send message',
        description: err instanceof Error ? err.message : 'Please try again.',
        variant: 'error',
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="bg-white py-14 sm:py-20 dark:bg-[#0F1117]">
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <div className="grid gap-10 lg:grid-cols-12">
          <div className="lg:col-span-5">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#A97518] dark:text-[#E7C98D]">
              Contact StudyFlow
            </p>
            <h1 className="mt-2 text-balance text-3xl font-bold tracking-tight text-[#171923] dark:text-[#F3F4F6]">
              Questions about StudyFlow?
            </h1>
            <p className="mt-3 text-sm leading-relaxed text-[#60616B] dark:text-[#9CA3AF]">
              Send feedback on the student planner interface or campus pilot inquiries.
            </p>

            <div className="mt-8 space-y-5">
              <div className="flex items-start gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#FAF9F6] border border-[#ECEAE5] text-[#C69235] dark:border-[#262A36] dark:bg-[#161922]">
                  <Mail className="h-4.5 w-4.5" />
                </div>
                <div>
                  <p className="text-sm font-semibold text-[#171923] dark:text-[#F3F4F6]">Email</p>
                  <p className="text-sm text-[#60616B] dark:text-[#9CA3AF]">
                    support@studyflow.edu
                  </p>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#FAF9F6] border border-[#ECEAE5] text-[#C69235] dark:border-[#262A36] dark:bg-[#161922]">
                  <MessageSquare className="h-4.5 w-4.5" />
                </div>
                <div>
                  <p className="text-sm font-semibold text-[#171923] dark:text-[#F3F4F6]">
                    Student Feedback
                  </p>
                  <p className="text-sm text-[#60616B] dark:text-[#9CA3AF]">
                    Responses typically within 1–2 academic days
                  </p>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#FAF9F6] border border-[#ECEAE5] text-[#C69235] dark:border-[#262A36] dark:bg-[#161922]">
                  <MapPin className="h-4.5 w-4.5" />
                </div>
                <div>
                  <p className="text-sm font-semibold text-[#171923] dark:text-[#F3F4F6]">
                    Campus Program
                  </p>
                  <p className="text-sm text-[#60616B] dark:text-[#9CA3AF]">
                    Bengaluru &amp; Remote Academic Teams
                  </p>
                </div>
              </div>
            </div>
          </div>

          <div className="lg:col-span-7">
            <Card className="p-6 sm:p-8">
              {submitted ? (
                <div className="py-8 text-center">
                  <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[#269B59]/12 text-[#269B59]">
                    <CheckCircle2 className="h-6 w-6" />
                  </div>
                  <h2 className="mt-4 text-lg font-semibold text-[#171923] dark:text-[#F3F4F6]">
                    Thank you for reaching out
                  </h2>
                  <p className="mt-1.5 text-sm text-[#60616B] dark:text-[#9CA3AF]">
                    Your message has been submitted and our support team will respond shortly.
                  </p>
                  <Button
                    variant="secondary"
                    className="mt-5"
                    onClick={() => setSubmitted(false)}
                  >
                    Send Another Message
                  </Button>
                </div>
              ) : (
                <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div>
                      <label
                        htmlFor="contact-name"
                        className="block text-sm font-medium text-[#171923] dark:text-[#F3F4F6]"
                      >
                        Full Name
                      </label>
                      <input
                        id="contact-name"
                        type="text"
                        {...register('fullName')}
                        placeholder="Aarav Sharma"
                        className="mt-1.5 h-10 w-full rounded-lg border border-[#ECEAE5] bg-white px-3 text-sm text-[#171923] focus:border-[#C69235] focus:outline-none dark:border-[#262A36] dark:bg-[#1C202B] dark:text-[#F3F4F6]"
                      />
                      {errors.fullName && (
                        <p className="mt-1 text-xs text-[#DC4545]">{errors.fullName.message}</p>
                      )}
                    </div>

                    <div>
                      <label
                        htmlFor="contact-email"
                        className="block text-sm font-medium text-[#171923] dark:text-[#F3F4F6]"
                      >
                        Email Address
                      </label>
                      <input
                        id="contact-email"
                        type="email"
                        {...register('email')}
                        placeholder="you@university.edu"
                        className="mt-1.5 h-10 w-full rounded-lg border border-[#ECEAE5] bg-white px-3 text-sm text-[#171923] focus:border-[#C69235] focus:outline-none dark:border-[#262A36] dark:bg-[#1C202B] dark:text-[#F3F4F6]"
                      />
                      {errors.email && (
                        <p className="mt-1 text-xs text-[#DC4545]">{errors.email.message}</p>
                      )}
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="contact-subject"
                      className="block text-sm font-medium text-[#171923] dark:text-[#F3F4F6]"
                    >
                      Subject
                    </label>
                    <input
                      id="contact-subject"
                      type="text"
                      {...register('subject')}
                      placeholder="Question about weekly study planner"
                      className="mt-1.5 h-10 w-full rounded-lg border border-[#ECEAE5] bg-white px-3 text-sm text-[#171923] focus:border-[#C69235] focus:outline-none dark:border-[#262A36] dark:bg-[#1C202B] dark:text-[#F3F4F6]"
                    />
                    {errors.subject && (
                      <p className="mt-1 text-xs text-[#DC4545]">{errors.subject.message}</p>
                    )}
                  </div>

                  <div>
                    <label
                      htmlFor="contact-message"
                      className="block text-sm font-medium text-[#171923] dark:text-[#F3F4F6]"
                    >
                      Message
                    </label>
                    <textarea
                      id="contact-message"
                      rows={4}
                      {...register('message')}
                      placeholder="Share your feedback or question..."
                      className="mt-1.5 w-full rounded-lg border border-[#ECEAE5] bg-white p-3 text-sm text-[#171923] focus:border-[#C69235] focus:outline-none dark:border-[#262A36] dark:bg-[#1C202B] dark:text-[#F3F4F6]"
                    />
                    {errors.message && (
                      <p className="mt-1 text-xs text-[#DC4545]">{errors.message.message}</p>
                    )}
                  </div>

                  <Button type="submit" disabled={submitting} className="w-full sm:w-auto">
                    {submitting ? 'Sending...' : 'Send Message'}
                  </Button>
                </form>
              )}
            </Card>
          </div>
        </div>
      </div>
    </div>
  );
};
