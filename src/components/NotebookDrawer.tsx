import { useMemo, useState } from 'react';
import { BookOpen, CheckCircle2, XCircle, Atom, X, ArrowRight } from 'lucide-react';
import { REAGENTS, type ExperimentId, type ReagentId } from '../chemistry/data';
import type { ReactionId } from '../chemistry/engine';
import { NOTEBOOK_ENTRIES, type StudyCategory } from '../chemistry/studyContent';

interface NotebookDrawerProps {
  open: boolean;
  focusReactionId?: ReactionId | null;
  completedReactions: ReactionId[];
  correctQuizIds: string[];
  onAnswerQuiz: (quizId: string, isCorrect: boolean) => void;
  onInspectMolecule: (reagentId: ReagentId) => void;
  onOpenExperiment: (experimentId: ExperimentId) => void;
  onClose: () => void;
}

const CATEGORIES: Array<{ id: 'all' | StudyCategory; label: string }> = [
  { id: 'all', label: 'Tất cả' },
  { id: 'ester', label: 'Ester' },
  { id: 'fragrant', label: 'Mùi thơm' },
  { id: 'lipid', label: 'Chất béo' },
  { id: 'fatty_acid', label: 'Acid béo' },
];

export function NotebookDrawer({
  open,
  focusReactionId,
  completedReactions,
  correctQuizIds,
  onAnswerQuiz,
  onInspectMolecule,
  onOpenExperiment,
  onClose,
}: NotebookDrawerProps) {
  const [category, setCategory] = useState<'all' | StudyCategory>('all');
  const [selectedAnswers, setSelectedAnswers] = useState<Record<string, number>>({});

  const visibleEntries = useMemo(() => {
    const base =
      category === 'all'
        ? NOTEBOOK_ENTRIES
        : NOTEBOOK_ENTRIES.filter((e) => e.category === category);
    if (!focusReactionId) return base;
    const focused = base.find((e) => e.reactionId === focusReactionId);
    if (!focused) return base;
    return [focused, ...base.filter((e) => e.reactionId !== focusReactionId)];
  }, [category, focusReactionId]);

  if (!open) return null;

  return (
    <section
      aria-label="Sổ tay phản ứng và câu hỏi trắc nghiệm"
      className="pointer-events-auto mb-2 flex max-h-[60dvh] w-full max-w-[1140px] flex-col overflow-hidden rounded-2xl border border-slate-700/85 text-slate-100 shadow-2xl"
      style={{ backgroundColor: 'rgba(13, 20, 32, 0.96)' }}
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-700/70 px-4 py-2.5 sm:px-5 sm:py-3">
        <div className="flex items-center gap-2">
          <BookOpen className="h-4 w-4 shrink-0 text-sky-400" aria-hidden="true" />
          <h2 className="text-sm font-semibold text-white sm:text-base">
            Sổ tay phản ứng & Trắc nghiệm SGK
          </h2>
        </div>

        <div className="flex items-center gap-2">
          <div className="flex items-center gap-1 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            {CATEGORIES.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => setCategory(c.id)}
                className={`shrink-0 whitespace-nowrap rounded-md px-2.5 py-1 text-[11px] font-medium transition-colors ${
                  category === c.id
                    ? 'bg-sky-500 text-slate-950'
                    : 'bg-slate-800/80 text-slate-300 hover:bg-slate-700 hover:text-white'
                }`}
              >
                {c.label}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng sổ tay phản ứng"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-slate-800 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      <div className="space-y-3 overflow-y-auto p-3 sm:p-4">
        {visibleEntries.map((entry) => {
          const done = completedReactions.includes(entry.reactionId);
          const isFocused = focusReactionId === entry.reactionId;
          return (
            <article
              key={entry.reactionId}
              className={`rounded-xl border p-3.5 sm:p-4 ${
                isFocused
                  ? 'border-sky-400/70 bg-sky-950/20'
                  : 'border-slate-700/75 bg-slate-900/65'
              }`}
            >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex items-center gap-2 text-[11px] text-slate-400">
                    <span>{entry.condition}</span>
                    {done && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="inline-flex items-center gap-1 font-medium text-emerald-400">
                          <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                          Đã thực hành
                        </span>
                      </>
                    )}
                  </div>
                  <h3 className="mt-0.5 text-sm font-semibold text-white">{entry.title}</h3>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    onOpenExperiment(entry.experimentId);
                    onClose();
                  }}
                  className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-slate-700 bg-slate-800 px-2.5 py-1.5 text-[11px] font-medium text-sky-200 transition-colors hover:bg-slate-700"
                >
                  Thử nghiệm
                  <ArrowRight className="h-3 w-3" aria-hidden="true" />
                </button>
              </div>

              <p className="mt-2 rounded-lg bg-slate-950/75 px-3 py-2 font-mono text-xs text-sky-200">
                {entry.equation}
              </p>

              <div className="mt-2 grid gap-1.5 text-xs leading-relaxed text-slate-300 sm:grid-cols-2 sm:gap-4">
                <p>
                  <strong className="text-slate-100">Hiện tượng: </strong>
                  {entry.phenomenon}
                </p>
                <p>
                  <strong className="text-slate-100">Ứng dụng: </strong>
                  {entry.application}
                </p>
              </div>

              <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                <span className="text-[11px] text-slate-400">Soi 3D:</span>
                {entry.reagents.map((rid) => (
                  <button
                    key={rid}
                    type="button"
                    onClick={() => onInspectMolecule(rid)}
                    className="inline-flex items-center gap-1 rounded-md border border-slate-700/80 bg-slate-800/75 px-2 py-1 text-[11px] font-medium text-slate-200 transition-colors hover:border-sky-400/60 hover:text-white"
                  >
                    <Atom className="h-3 w-3 text-sky-400" aria-hidden="true" />
                    {REAGENTS[rid].shortName}
                  </button>
                ))}
              </div>

              {entry.quizzes.length > 0 && (
                <div className="mt-3 space-y-2.5 border-t border-slate-700/60 pt-3">
                  {entry.quizzes.map((q) => {
                    const picked = selectedAnswers[q.id];
                    const alreadyRight = correctQuizIds.includes(q.id);
                    const answered = picked !== undefined;
                    const isRight = picked === q.correctIndex;
                    return (
                      <div key={q.id} className="space-y-1.5">
                        <div className="flex items-start justify-between gap-2 text-xs font-medium text-slate-100">
                          <span>Câu hỏi: {q.question}</span>
                          {alreadyRight && (
                            <span className="shrink-0 text-[11px] font-normal text-emerald-400">
                              +25đ
                            </span>
                          )}
                        </div>
                        <div className="grid gap-1.5 sm:grid-cols-2">
                          {q.options.map((opt, idx) => {
                            let cls =
                              'border-slate-700/80 bg-slate-800/65 text-slate-200 hover:bg-slate-700/75';
                            if (answered) {
                              if (idx === q.correctIndex) {
                                cls = 'border-emerald-500/70 bg-emerald-950/50 text-emerald-200';
                              } else if (idx === picked) {
                                cls = 'border-rose-500/70 bg-rose-950/45 text-rose-200';
                              }
                            }
                            return (
                              <button
                                key={opt}
                                type="button"
                                onClick={() => {
                                  setSelectedAnswers((prev) => ({ ...prev, [q.id]: idx }));
                                  onAnswerQuiz(q.id, idx === q.correctIndex);
                                }}
                                className={`flex items-start gap-2 rounded-lg border px-2.5 py-2 text-left text-[11.5px] leading-snug transition-colors ${cls}`}
                              >
                                <span className="shrink-0 font-mono font-semibold text-slate-400">
                                  {String.fromCharCode(65 + idx)}.
                                </span>
                                <span>{opt}</span>
                              </button>
                            );
                          })}
                        </div>
                        {answered && (
                          <p
                            className={`flex items-start gap-1.5 text-[11.5px] leading-relaxed ${
                              isRight ? 'text-emerald-300' : 'text-amber-300'
                            }`}
                          >
                            {isRight ? (
                              <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                            ) : (
                              <XCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                            )}
                            <span>
                              {isRight ? 'Chính xác! ' : 'Chưa đúng. '}
                              {q.explanation}
                            </span>
                          </p>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </article>
          );
        })}
      </div>
    </section>
  );
}
