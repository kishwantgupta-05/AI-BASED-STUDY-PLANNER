import { jsPDF } from 'jspdf';
import { GeneratedStudyPlan } from '../types';

export function downloadStudyPlanPdf(plan: GeneratedStudyPlan, studentName: string = 'Student'): void {
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  let y = 56;

  // Brand header
  doc.setFillColor(250, 249, 246);
  doc.rect(0, 0, pageWidth, 110, 'F');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(22);
  doc.setTextColor(23, 25, 35);
  doc.text('StudyFlow', 48, y);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(11);
  doc.setTextColor(169, 117, 24);
  doc.text('AI STUDY PLANNER · WEEKLY SCHEDULE EXPORT', 48, y + 20);

  doc.setFontSize(10);
  doc.setTextColor(96, 97, 107);
  doc.text(`Prepared for: ${studentName}`, pageWidth - 48, y, { align: 'right' });
  doc.text(`Total Planned: ${plan.totalPlannedHours} hours/week`, pageWidth - 48, y + 18, {
    align: 'right',
  });

  y = 144;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(15);
  doc.setTextColor(23, 25, 35);
  doc.text(plan.weekLabel, 48, y);

  y += 18;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.setTextColor(96, 97, 107);
  const splitNote = doc.splitTextToSize(plan.methodologyNote, pageWidth - 96);
  doc.text(splitNote, 48, y);
  y += splitNote.length * 14 + 18;

  // Table header
  doc.setDrawColor(236, 234, 229);
  doc.setFillColor(250, 249, 246);
  doc.rect(48, y, pageWidth - 96, 28, 'FD');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(23, 25, 35);
  doc.text('Subject', 60, y + 18);
  doc.text('Priority', 220, y + 18);
  doc.text('Hours', 295, y + 18);
  doc.text('Scheduled Days', 360, y + 18);

  y += 38;

  plan.items.forEach((item, index) => {
    if (y > 760) {
      doc.addPage();
      y = 56;
    }

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.setTextColor(23, 25, 35);
    doc.text(`${index + 1}. ${item.subjectName}`, 60, y);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(10);
    doc.setTextColor(169, 117, 24);
    doc.text(item.priority, 220, y);

    doc.setTextColor(23, 25, 35);
    doc.text(`${item.recommendedHours} hrs`, 295, y);

    doc.setTextColor(96, 97, 107);
    doc.text(item.scheduledDays.join(', '), 360, y);

    y += 16;
    doc.setFontSize(9);
    doc.setTextColor(96, 97, 107);
    doc.text(`Focus: ${item.focusTopic} (${item.reason})`, 60, y);

    y += 14;
    doc.setDrawColor(236, 234, 229);
    doc.line(48, y, pageWidth - 48, y);
    y += 20;
  });

  doc.save(`StudyFlow-Weekly-Plan-${new Date().toISOString().slice(0, 10)}.pdf`);
}
