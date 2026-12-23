'use client';

import * as React from 'react';
import { CheckCircle2, Clock, XCircle } from 'lucide-react';
import { BookingApprovalProgress } from '@/types';
import { formatDateTimeInAppTz } from '@/lib/utils/timezone';

interface ApprovalProgressTimelineProps {
  progress: BookingApprovalProgress;
  compact?: boolean;
}

export function ApprovalProgressTimeline({
  progress,
  compact = false,
}: ApprovalProgressTimelineProps) {
  if (!progress || progress.steps.length === 0) return null;

  return (
    <div className="p-3.5 rounded-lg bg-[#FBF9F5] border border-[#E5DFD5] space-y-2.5 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="font-bold text-[#1C1917] uppercase tracking-wider text-[11px]">
          Approval Workflow Progress ({progress.steps.filter((s) => s.status === 'APPROVED').length}/
          {progress.totalStages} Stages)
        </span>
        {progress.currentStageOrder && (
          <span className="text-[11px] font-semibold text-[#92400E] bg-[#FEF3C7] px-2 py-0.5 rounded border border-[#FDE68A]">
            Stage {progress.currentStageOrder} Pending Review
          </span>
        )}
      </div>

      <ol className="relative space-y-2.5 pl-4 border-l-2 border-[#E5DFD5]">
        {progress.steps.map((step) => {
          const isCurrent =
            progress.currentStageOrder === step.stageOrder && step.status === 'PENDING';
          return (
            <li key={step.id} className="relative pl-3">
              <span
                aria-hidden="true"
                className={`absolute -left-[23px] top-0.5 w-4 h-4 rounded-full flex items-center justify-center bg-white border ${
                  step.status === 'APPROVED'
                    ? 'border-[#1A3B2B] text-[#1A3B2B]'
                    : step.status === 'REJECTED'
                    ? 'border-[#B42318] text-[#B42318]'
                    : isCurrent
                    ? 'border-[#D97706] text-[#D97706]'
                    : 'border-[#CDC5B7] text-[#8A8275]'
                }`}
              >
                {step.status === 'APPROVED' ? (
                  <CheckCircle2 className="w-3 h-3" />
                ) : step.status === 'REJECTED' ? (
                  <XCircle className="w-3 h-3" />
                ) : (
                  <Clock className="w-3 h-3" />
                )}
              </span>

              <div className="flex flex-wrap items-center justify-between gap-1">
                <span className="font-semibold text-[#1C1917]">
                  Stage {step.stageOrder}: {step.stageName}
                </span>
                <span
                  className={`text-[10px] font-bold px-1.5 py-0.5 rounded ${
                    step.status === 'APPROVED'
                      ? 'bg-[#EBF3EE] text-[#1A3B2B]'
                      : step.status === 'REJECTED'
                      ? 'bg-[#FEF3F2] text-[#B42318]'
                      : isCurrent
                      ? 'bg-[#FEF3C7] text-[#92400E]'
                      : 'bg-white text-[#615B52] border border-[#E5DFD5]'
                  }`}
                >
                  {step.status === 'APPROVED'
                    ? 'Approved'
                    : step.status === 'REJECTED'
                    ? 'Declined'
                    : isCurrent
                    ? 'In Review'
                    : 'Upcoming'}
                </span>
              </div>

              {!compact && (step.decidedAt || step.decisionNotes || step.reviewerEmail) && (
                <div className="mt-1 text-[11px] text-[#615B52] space-y-0.5">
                  {step.decidedAt && (
                    <div>
                      Reviewed {formatDateTimeInAppTz(step.decidedAt)}
                      {step.reviewerEmail ? ` • ${step.reviewerEmail}` : ''}
                    </div>
                  )}
                  {step.decisionNotes && (
                    <div className="italic text-[#4D4841]">&ldquo;{step.decisionNotes}&rdquo;</div>
                  )}
                </div>
              )}
            </li>
          );
        })}
      </ol>
    </div>
  );
}
