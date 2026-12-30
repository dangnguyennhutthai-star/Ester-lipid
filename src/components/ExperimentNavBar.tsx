import { useCallback, useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { EXPERIMENTS, type ExperimentId } from '../chemistry/data';

interface ExperimentNavBarProps {
  experimentId: ExperimentId;
  onSelectExperiment: (id: ExperimentId) => void;
}

export function ExperimentNavBar({
  experimentId,
  onSelectExperiment,
}: ExperimentNavBarProps) {
  const navRef = useRef<HTMLDivElement | null>(null);
  const tabRefs = useRef<Map<ExperimentId, HTMLButtonElement>>(new Map());
  const dragStateRef = useRef<{
    active: boolean;
    pointerId: number;
    startX: number;
    startScrollLeft: number;
    moved: boolean;
  }>({
    active: false,
    pointerId: -1,
    startX: 0,
    startScrollLeft: 0,
    moved: false,
  });

  const [scrollMetrics, setScrollMetrics] = useState({
    scrollLeft: 0,
    maxScroll: 0,
    canScrollLeft: false,
    canScrollRight: false,
  });

  const syncScrollMetrics = useCallback(() => {
    const el = navRef.current;
    if (!el) return;
    const maxScroll = Math.max(0, el.scrollWidth - el.clientWidth);
    const scrollLeft = Math.min(maxScroll, Math.max(0, el.scrollLeft));
    setScrollMetrics({
      scrollLeft,
      maxScroll,
      canScrollLeft: scrollLeft > 2,
      canScrollRight: scrollLeft < maxScroll - 2,
    });
  }, []);

  useEffect(() => {
    syncScrollMetrics();
    const el = navRef.current;
    if (!el) return;
    const ro = new ResizeObserver(syncScrollMetrics);
    ro.observe(el);
    window.addEventListener('resize', syncScrollMetrics);
    return () => {
      ro.disconnect();
      window.removeEventListener('resize', syncScrollMetrics);
    };
  }, [syncScrollMetrics]);

  // Smoothly center the newly selected reaction tab inside the scrollable strip
  useEffect(() => {
    const btn = tabRefs.current.get(experimentId);
    if (!btn) return;
    btn.scrollIntoView({ inline: 'center', block: 'nearest', behavior: 'smooth' });
  }, [experimentId]);

  const handleSliderChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const el = navRef.current;
    if (!el) return;
    el.scrollLeft = Number(e.target.value);
    syncScrollMetrics();
  };

  const scrollByStep = (dir: -1 | 1) => {
    const el = navRef.current;
    if (!el) return;
    el.scrollBy({ left: dir * Math.max(150, el.clientWidth * 0.55), behavior: 'smooth' });
  };

  const handleWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    const el = navRef.current;
    if (!el || el.scrollWidth <= el.clientWidth) return;
    if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) {
      el.scrollLeft += e.deltaY;
      syncScrollMetrics();
    }
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === 'touch') return; // let native touch momentum scrolling stay silky
    const el = navRef.current;
    if (!el || el.scrollWidth <= el.clientWidth) return;
    dragStateRef.current = {
      active: true,
      pointerId: e.pointerId,
      startX: e.clientX,
      startScrollLeft: el.scrollLeft,
      moved: false,
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const drag = dragStateRef.current;
    if (!drag.active || e.pointerId !== drag.pointerId) return;
    const el = navRef.current;
    if (!el) return;
    const dx = e.clientX - drag.startX;
    if (!drag.moved && Math.abs(dx) > 6) {
      drag.moved = true;
    }
    if (drag.moved) {
      el.scrollLeft = drag.startScrollLeft - dx;
      syncScrollMetrics();
    }
  };

  const handlePointerEnd = (e: React.PointerEvent<HTMLDivElement>) => {
    const drag = dragStateRef.current;
    if (!drag.active || e.pointerId !== drag.pointerId) return;
    drag.active = false;
    if (drag.moved) {
      window.setTimeout(() => {
        dragStateRef.current.moved = false;
      }, 0);
    }
  };

  const hasOverflow = scrollMetrics.maxScroll > 2;

  return (
    <div className="order-3 mt-1 flex w-full min-w-0 flex-col border-t border-slate-800/80 pt-1 md:order-2 md:mt-0 md:w-auto md:max-w-[calc(100vw-330px)] md:border-t-0 md:pt-0">
      <div className="flex min-w-0 items-center gap-0.5">
        {hasOverflow && (
          <button
            type="button"
            onClick={() => scrollByStep(-1)}
            disabled={!scrollMetrics.canScrollLeft}
            aria-label="Cuộn danh sách phản ứng sang trái"
            className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-md border border-slate-700/70 transition-colors md:h-7 md:w-7 ${
              scrollMetrics.canScrollLeft
                ? 'bg-slate-800/85 text-slate-200 hover:bg-slate-700 hover:text-white'
                : 'cursor-default bg-slate-900/50 text-slate-600'
            }`}
          >
            <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        )}

        <nav
          ref={navRef}
          aria-label="Bài thí nghiệm Chương 1 Ester – Lipid"
          onScroll={syncScrollMetrics}
          onWheel={handleWheel}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerEnd}
          onPointerCancel={handlePointerEnd}
          onPointerLeave={handlePointerEnd}
          className={`flex min-w-0 flex-1 items-center gap-1 overflow-x-auto pb-0.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden ${
            hasOverflow ? 'cursor-grab active:cursor-grabbing' : ''
          }`}
        >
          {EXPERIMENTS.map((exp) => {
            const isActive = exp.id === experimentId;
            return (
              <button
                key={exp.id}
                ref={(el) => {
                  if (el) tabRefs.current.set(exp.id, el);
                  else tabRefs.current.delete(exp.id);
                }}
                type="button"
                aria-current={isActive ? 'page' : undefined}
                onClick={(e) => {
                  if (dragStateRef.current.moved) {
                    e.preventDefault();
                    return;
                  }
                  onSelectExperiment(exp.id);
                }}
                className={`shrink-0 whitespace-nowrap rounded-md px-2.5 py-1 text-xs font-medium transition-colors md:px-3 md:py-1.5 md:text-[13px] ${
                  isActive
                    ? 'bg-sky-500/20 text-sky-300'
                    : 'text-slate-400 hover:bg-slate-800/80 hover:text-slate-100'
                }`}
              >
                {exp.tabLabel}
              </button>
            );
          })}
        </nav>

        {hasOverflow && (
          <button
            type="button"
            onClick={() => scrollByStep(1)}
            disabled={!scrollMetrics.canScrollRight}
            aria-label="Cuộn danh sách phản ứng sang phải"
            className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-md border border-slate-700/70 transition-colors md:h-7 md:w-7 ${
              scrollMetrics.canScrollRight
                ? 'bg-slate-800/85 text-slate-200 hover:bg-slate-700 hover:text-white'
                : 'cursor-default bg-slate-900/50 text-slate-600'
            }`}
          >
            <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        )}
      </div>

      {/* Interactive horizontal drag-slider bar synced bidirectionally with reaction tab strip */}
      {hasOverflow && (
        <div className="mt-0.5 flex items-center px-1 pb-0.5 md:px-2">
          <input
            type="range"
            min={0}
            max={Math.max(1, Math.round(scrollMetrics.maxScroll))}
            value={Math.round(scrollMetrics.scrollLeft)}
            onChange={handleSliderChange}
            aria-label="Thanh kéo chọn nhanh loại phản ứng"
            className="h-2 w-full cursor-pointer appearance-none rounded-full bg-slate-800/95 accent-sky-400 [&::-moz-range-thumb]:h-2.5 [&::-moz-range-thumb]:w-8 [&::-moz-range-thumb]:rounded-full [&::-moz-range-thumb]:border-0 [&::-moz-range-thumb]:bg-sky-400 [&::-moz-range-thumb]:shadow-sm [&::-webkit-slider-thumb]:h-2.5 [&::-webkit-slider-thumb]:w-8 [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:bg-sky-400 [&::-webkit-slider-thumb]:shadow-sm hover:[&::-webkit-slider-thumb]:bg-sky-300"
          />
        </div>
      )}
    </div>
  );
}
