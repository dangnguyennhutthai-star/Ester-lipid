import { CheckCircle2, ArrowRight, Trophy, X } from 'lucide-react';
import type { ExperimentId } from '../chemistry/data';
import { CHALLENGES } from '../chemistry/studyContent';

interface ChallengesDrawerProps {
  open: boolean;
  completedChallenges: string[];
  totalPoints: number;
  onClose: () => void;
  onStartExperiment: (experimentId: ExperimentId) => void;
}

export function ChallengesDrawer({
  open,
  completedChallenges,
  totalPoints,
  onClose,
  onStartExperiment,
}: ChallengesDrawerProps) {
  if (!open) return null;

  const doneCount = completedChallenges.length;

  return (
    <section
      aria-label="Danh sách thử thách thí nghiệm"
      className="pointer-events-auto mb-2 flex max-h-[56dvh] w-full max-w-[1140px] flex-col overflow-hidden rounded-2xl border border-slate-700/85 text-slate-100 shadow-2xl"
      style={{ backgroundColor: 'rgba(13, 20, 32, 0.96)' }}
    >
      <div className="flex items-center justify-between gap-3 border-b border-slate-700/70 px-4 py-2.5 sm:px-5 sm:py-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <Trophy className="h-4 w-4 shrink-0 text-amber-400" aria-hidden="true" />
            <h2 className="truncate text-sm font-semibold text-white sm:text-base">
              Thử thách thực hành Hóa 12
            </h2>
          </div>
          <p className="mt-0.5 text-[11px] text-slate-400 tabular-nums">
            Đã hoàn thành {doneCount}/{CHALLENGES.length} nhiệm vụ · Tổng điểm: {totalPoints}
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Đóng bảng thử thách"
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-slate-800 hover:text-white"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="grid gap-2.5 overflow-y-auto p-3 sm:grid-cols-2 sm:p-4 lg:grid-cols-4">
        {CHALLENGES.map((c) => {
          const isDone = completedChallenges.includes(c.id);
          return (
            <div
              key={c.id}
              className={`flex flex-col justify-between gap-2.5 rounded-xl border p-3 transition-colors ${
                isDone
                  ? 'border-emerald-500/50 bg-emerald-950/25'
                  : 'border-slate-700/75 bg-slate-900/70'
              }`}
            >
              <div>
                <div className="flex items-center justify-between gap-2 text-[11px] text-slate-400 tabular-nums">
                  <span>{c.difficulty} · +{c.points} điểm</span>
                  {isDone && (
                    <span className="inline-flex items-center gap-1 font-medium text-emerald-400">
                      <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                      Đạt
                    </span>
                  )}
                </div>
                <h3 className="mt-1 text-xs font-semibold text-white sm:text-[13px]">
                  {c.title}
                </h3>
                <p className="mt-1 text-[11.5px] leading-relaxed text-slate-300">
                  {c.description}
                </p>
                <p className="mt-1.5 font-mono text-[10.5px] leading-snug text-sky-300">
                  {c.targetHint}
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  onStartExperiment(c.experimentId);
                  onClose();
                }}
                className={`inline-flex items-center justify-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                  isDone
                    ? 'border border-emerald-500/40 bg-emerald-500/10 text-emerald-200 hover:bg-emerald-500/20'
                    : 'bg-sky-500 text-slate-950 hover:bg-sky-400'
                }`}
              >
                {isDone ? 'Làm lại' : 'Thực hiện ngay'}
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          );
        })}
      </div>
    </section>
  );
}
