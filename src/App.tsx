import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Camera,
  CameraOff,
  ChevronDown,
  ChevronUp,
  Flame,
  Hand,
  RotateCcw,
  Waves,
  CheckCircle2,
  FlaskConical,
} from 'lucide-react';
import {
  EXPERIMENT_BY_ID,
  EXPERIMENTS,
  REAGENTS,
  type ExperimentId,
  type ReagentId,
} from './chemistry/data';
import {
  addReagent,
  advanceFlaskState,
  createInitialFlaskState,
  evaluateReaction,
  type FlaskState,
} from './chemistry/engine';
import { getGestureLabelVi, type HandGestureState } from './chemistry/handGestures';
import { LabScene3D, type ActiveHandInput } from './scene/LabScene3D';
import { CameraHandTracker, type CameraTrackerStatus } from './components/CameraHandTracker';
import { HandGuideDialog } from './components/HandGuideDialog';

const STORAGE_KEY = 'esterlab_completed_reactions_v1';

function loadCompletedReactions(): FlaskState['completedReactions'] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export default function App() {
  const [experimentId, setExperimentId] = useState<ExperimentId>('esterification');
  const [flask, setFlask] = useState<FlaskState>(() => ({
    ...createInitialFlaskState(),
    completedReactions: loadCompletedReactions(),
  }));
  const [dockOpen, setDockOpen] = useState(true);
  const [panelCollapsed, setPanelCollapsed] = useState(
    () => typeof window !== 'undefined' && window.innerWidth < 768,
  );
  const [guideOpen, setGuideOpen] = useState(false);
  const [arEnabled, setArEnabled] = useState(false);
  const [cameraStatus, setCameraStatus] = useState<CameraTrackerStatus>('off');
  const [cameraMessage, setCameraMessage] = useState<string>('');
  const [activeGesture, setActiveGesture] = useState<HandGestureState | null>(null);
  const [hoveredReagent, setHoveredReagent] = useState<ReagentId | null>(null);
  const [grabbedReagent, setGrabbedReagent] = useState<ReagentId | null>(null);
  const [pourTrigger, setPourTrigger] = useState<{ reagentId: ReagentId; seq: number } | null>(null);
  const pourSeqRef = useRef(0);

  // Mutable ref bridged directly from MediaPipe to Three.js without 60Hz React renders
  const handInputRef = useRef<ActiveHandInput>({
    active: false,
    state: {
      gesture: 'idle',
      cursorX: 0.5,
      cursorY: 0.5,
      pinchDistance: 1,
      isPinching: false,
      tiltAngleRad: 0,
      handSpan: 0.2,
      isFist: false,
      isTwoFingers: false,
    },
  });

  const currentExperiment = EXPERIMENT_BY_ID[experimentId];

  // Smooth chemical kinetics loop (runs gently at 10Hz for clean UI updates)
  useEffect(() => {
    let last = performance.now();
    const id = window.setInterval(() => {
      const now = performance.now();
      const dt = (now - last) / 1000;
      last = now;
      setFlask((prev) => {
        const next = advanceFlaskState(prev, dt);
        if (
          next.temperatureC === prev.temperatureC &&
          next.stirIntensity === prev.stirIntensity &&
          next.reactionProgress === prev.reactionProgress &&
          next.activeReaction === prev.activeReaction &&
          next.completedReactions === prev.completedReactions
        ) {
          return prev;
        }
        return next;
      });
    }, 100);
    return () => window.clearInterval(id);
  }, []);

  // Persist completed reactions to localStorage
  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(flask.completedReactions));
    } catch {
      // ignore storage quota errors
    }
  }, [flask.completedReactions]);

  // Keyboard shortcut H to toggle dock visibility cleanly
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.key.toLowerCase() === 'h') {
        setDockOpen((v) => !v);
      } else if (e.key === 'Escape') {
        setGuideOpen(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const evaluation = useMemo(
    () => evaluateReaction(flask, experimentId),
    [flask, experimentId],
  );

  // Sync key state attributes onto body for easy inspection/accessibility
  useEffect(() => {
    document.body.dataset.experiment = experimentId;
    document.body.dataset.phase = evaluation.phase;
    document.body.dataset.ar = arEnabled ? 'on' : 'off';
  }, [experimentId, evaluation.phase, arEnabled]);

  const handlePourReagent = useCallback((reagentId: ReagentId, volumeMl?: number) => {
    setFlask((prev) => addReagent(prev, reagentId, volumeMl));
  }, []);

  const handleQuickPourClick = useCallback((reagentId: ReagentId) => {
    pourSeqRef.current += 1;
    setPourTrigger({ reagentId, seq: pourSeqRef.current });
  }, []);

  const handleStirPulse = useCallback(() => {
    setFlask((prev) => ({
      ...prev,
      stirIntensity: Math.min(1, prev.stirIntensity + 0.58),
    }));
  }, []);

  const handleToggleHeater = useCallback(() => {
    setFlask((prev) => ({
      ...prev,
      heaterOn: !prev.heaterOn,
    }));
  }, []);

  const handleResetFlask = useCallback(() => {
    setFlask((prev) => ({
      ...createInitialFlaskState(),
      completedReactions: prev.completedReactions,
    }));
  }, []);

  const handleSelectExperiment = useCallback((id: ExperimentId) => {
    setExperimentId(id);
    setFlask((prev) => ({
      ...createInitialFlaskState(),
      completedReactions: prev.completedReactions,
    }));
  }, []);

  const handleCameraStatusChange = useCallback((status: CameraTrackerStatus, msg?: string) => {
    setCameraStatus(status);
    setCameraMessage(msg ?? '');
    if (status === 'error') {
      setArEnabled(false);
    }
  }, []);

  const activeFocusReagent = grabbedReagent ?? hoveredReagent;

  return (
    <div className="relative h-full w-full overflow-hidden bg-[#0d1420] text-slate-100 select-none">
      {/* Layer 1: Live mirrored AR camera feed + 21-point hand skeleton overlay */}
      <CameraHandTracker
        enabled={arEnabled}
        handInputRef={handInputRef}
        onStatusChange={handleCameraStatusChange}
        onGestureChange={setActiveGesture}
      />

      {/* Layer 2: Interactive 3D Three.js WebGL Stage (full viewport, transparent in AR mode) */}
      <LabScene3D
        reagentIds={currentExperiment.reagents}
        evaluation={evaluation}
        temperatureC={flask.temperatureC}
        heaterOn={flask.heaterOn}
        stirIntensity={flask.stirIntensity}
        arActive={arEnabled && cameraStatus === 'active'}
        pourTrigger={pourTrigger}
        handInputRef={handInputRef}
        onPourReagent={handlePourReagent}
        onStirPulse={handleStirPulse}
        onToggleHeater={handleToggleHeater}
        onHoverReagent={setHoveredReagent}
        onGrabReagent={setGrabbedReagent}
      />

      {/* Layer 3: Responsive Header Bar (single 3-zone row on desktop, clean 2-row bar on mobile) */}
      <header
        className="absolute inset-x-0 top-0 z-20 flex flex-wrap items-center justify-between gap-x-4 border-b border-slate-700/60 px-3 py-1.5 md:h-14 md:flex-nowrap md:gap-8 md:px-6 md:py-0"
        style={{ backgroundColor: 'rgba(13, 20, 32, 0.92)' }}
      >
        {/* Zone 1: Single-line brand wordmark */}
        <a
          href="#lab"
          onClick={(e) => {
            e.preventDefault();
            handleSelectExperiment('esterification');
          }}
          className="order-1 flex shrink-0 items-center gap-2 whitespace-nowrap text-base font-bold tracking-tight text-white"
        >
          <FlaskConical className="h-4.5 w-4.5 text-sky-400" aria-hidden="true" />
          EsterLab AR
        </a>

        {/* Zone 2: Chapter 1 experiment navigation tabs (full-width swipe row on mobile, scrollable centered row on desktop) */}
        <nav
          aria-label="Bài thí nghiệm Chương 1 Ester – Lipid"
          className="order-3 mt-1 flex w-full min-w-0 items-center gap-1 overflow-x-auto border-t border-slate-800/80 pt-1 pb-0.5 md:order-2 md:mt-0 md:w-auto md:max-w-[calc(100vw-330px)] md:border-t-0 md:pt-0 md:pb-0 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        >
          {EXPERIMENTS.map((exp) => {
            const isActive = exp.id === experimentId;
            return (
              <button
                key={exp.id}
                type="button"
                aria-current={isActive ? 'page' : undefined}
                onClick={() => handleSelectExperiment(exp.id)}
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

        {/* Zone 3: Single primary action (AR Camera toggle) */}
        <div className="order-2 shrink-0 md:order-3">
          <button
            type="button"
            onClick={() => {
              if (!arEnabled) {
                setCameraMessage('');
                setArEnabled(true);
              } else {
                setArEnabled(false);
              }
            }}
            className={`inline-flex shrink-0 items-center gap-2 whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors md:px-4 md:py-2 ${
              arEnabled
                ? 'bg-rose-500 text-white hover:bg-rose-400'
                : 'bg-sky-500 text-slate-950 hover:bg-sky-400'
            }`}
          >
            {arEnabled ? (
              <>
                <CameraOff className="h-3.5 w-3.5" aria-hidden="true" />
                <span className="hidden sm:inline">Tắt Camera AR</span>
                <span className="sm:hidden">Tắt AR</span>
              </>
            ) : (
              <>
                <Camera className="h-3.5 w-3.5" aria-hidden="true" />
                <span className="hidden sm:inline">Bật Camera AR</span>
                <span className="sm:hidden">Camera AR</span>
              </>
            )}
          </button>
        </div>
      </header>

      {/* Compact Top-Left Lab Readout Card (Equation, Phase, Temperature & Observation) */}
      <aside
        aria-label="Thông tin phản ứng hiện tại"
        className="fixed left-2.5 top-[78px] z-10 w-[calc(100vw-20px)] max-w-[295px] rounded-xl border border-slate-700/75 text-slate-100 shadow-xl md:left-5 md:top-[68px]"
        style={{ backgroundColor: 'rgba(13, 20, 32, 0.88)' }}
      >
        <div className="flex items-center justify-between gap-2 px-3 py-1.5 md:px-4 md:py-3">
          <div className="min-w-0">
            <h1 className="truncate text-[13px] font-semibold text-white md:text-sm">
              {evaluation.totalVolumeMl > 0 ? evaluation.reactionTitle : currentExperiment.title}
            </h1>
            <div className="mt-0.5 flex flex-wrap items-center gap-x-1.5 text-[11px] text-slate-400 tabular-nums">
              <span>{Math.round(flask.temperatureC)}°C</span>
              <span aria-hidden="true">·</span>
              <span>{Math.round(evaluation.totalVolumeMl)} mL</span>
              <span aria-hidden="true">·</span>
              <span className={evaluation.isComplete ? 'font-medium text-emerald-400' : 'text-sky-300'}>
                {evaluation.phaseLabel}
              </span>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setPanelCollapsed((v) => !v)}
            aria-label={panelCollapsed ? 'Mở rộng thông tin phản ứng' : 'Thu gọn thông tin phản ứng'}
            aria-expanded={!panelCollapsed}
            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-slate-400 transition-colors hover:bg-slate-800 hover:text-white"
          >
            {panelCollapsed ? <ChevronDown className="h-4 w-4" /> : <ChevronUp className="h-4 w-4" />}
          </button>
        </div>

        {!panelCollapsed && (
          <div className="border-t border-slate-700/60 px-4 pb-3.5 pt-2.5">
            <p className="rounded-lg bg-slate-900/90 px-2.5 py-2 font-mono text-[11.5px] leading-snug text-sky-200">
              {evaluation.totalVolumeMl > 0 ? evaluation.equation : currentExperiment.equation}
            </p>

            {evaluation.activeReaction !== 'none' && (
              <div className="mt-2.5">
                <div className="flex items-center justify-between text-[11px] text-slate-400 tabular-nums">
                  <span className="inline-flex items-center gap-1">
                    {evaluation.isComplete && (
                      <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
                    )}
                    {evaluation.isComplete ? 'Phản ứng hoàn tất' : 'Tiến trình phản ứng'}
                  </span>
                  <span>{Math.round(evaluation.progress * 100)}%</span>
                </div>
                <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
                  <div
                    className={`h-full rounded-full transition-transform duration-150 ${
                      evaluation.isComplete ? 'bg-emerald-400' : 'bg-sky-400'
                    }`}
                    style={{
                      width: '100%',
                      transformOrigin: 'left center',
                      transform: `scaleX(${Math.max(0.02, evaluation.progress)})`,
                    }}
                  />
                </div>
              </div>
            )}

            <p className="mt-2.5 text-xs leading-relaxed text-slate-300">
              {evaluation.totalVolumeMl > 0 ? evaluation.observation : currentExperiment.goalSummary}
            </p>

            {evaluation.hintText && evaluation.totalVolumeMl > 0 && (
              <p className="mt-2 text-[11.5px] font-medium text-amber-300">
                Gợi ý: {evaluation.hintText}
              </p>
            )}

            {/* Quiet unboxed layer legend when liquid has separated into two distinct phases */}
            {evaluation.topLayer && (
              <div className="mt-2.5 flex flex-col gap-1 border-t border-slate-700/50 pt-2 text-[11px] text-slate-300">
                <div className="flex items-center gap-2">
                  <span
                    className="inline-block h-2.5 w-2.5 shrink-0 rounded-sm border border-white/25"
                    style={{ backgroundColor: evaluation.topLayer.color }}
                    aria-hidden="true"
                  />
                  <span className="truncate">Lớp trên: {evaluation.topLayer.label}</span>
                </div>
                <div className="flex items-center gap-2">
                  <span
                    className="inline-block h-2.5 w-2.5 shrink-0 rounded-sm border border-white/25"
                    style={{ backgroundColor: evaluation.bottomLayer.color }}
                    aria-hidden="true"
                  />
                  <span className="truncate">Lớp dưới: {evaluation.bottomLayer.label}</span>
                </div>
              </div>
            )}

            {activeFocusReagent && (
              <div className="mt-2 border-t border-slate-700/50 pt-2 text-[11px] text-slate-300">
                <span className="font-semibold text-white">
                  {grabbedReagent ? 'Đang cầm: ' : 'Đang trỏ: '}
                  {REAGENTS[activeFocusReagent].shortName} ({REAGENTS[activeFocusReagent].formula})
                </span>
                <span className="text-slate-400"> · {REAGENTS[activeFocusReagent].roleLabel}</span>
              </div>
            )}
          </div>
        )}
      </aside>

      {/* Layer 4: Collapsible Bottom Control Dock (Zero Mid-Screen Occlusion) */}
      <div className="pointer-events-none fixed inset-x-0 bottom-2.5 z-20 flex flex-col items-center px-2.5 md:bottom-5 md:px-3">
        <div className="mb-1 flex flex-wrap items-center justify-center gap-1.5">
          {(cameraMessage || activeGesture) && (
            <div
              role="status"
              aria-live="polite"
              className="pointer-events-none max-w-[calc(100vw-160px)] truncate rounded-lg border border-sky-500/50 px-2.5 py-1 text-[11px] font-medium text-sky-200 shadow-lg"
              style={{ backgroundColor: 'rgba(13, 20, 32, 0.92)' }}
            >
              {activeGesture
                ? getGestureLabelVi(activeGesture.gesture)
                : cameraMessage}
            </div>
          )}
          <button
            type="button"
            onClick={() => setDockOpen((v) => !v)}
            aria-expanded={dockOpen}
            className="pointer-events-auto inline-flex items-center gap-1.5 rounded-t-lg border border-b-0 border-slate-700/80 px-3 py-1 text-[11px] font-medium text-slate-300 transition-colors hover:text-white"
            style={{ backgroundColor: 'rgba(13, 20, 32, 0.90)' }}
          >
            {dockOpen ? (
              <>
                <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
                Ẩn bảng điều khiển
              </>
            ) : (
              <>
                <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
                Mở bảng điều khiển
              </>
            )}
          </button>
        </div>

        {dockOpen && (
          <div
            className="pointer-events-auto flex w-full max-w-[1140px] flex-col gap-2 rounded-2xl border border-slate-700/80 p-2 shadow-2xl md:flex-row md:items-center md:justify-between md:gap-4 md:px-4 md:py-3"
            style={{ backgroundColor: 'rgba(13, 20, 32, 0.92)' }}
          >
            {/* Quick Pour Reagent Buttons (accessible complement to 3D drag / AR pinch-tilt) */}
            <div
              role="group"
              aria-label="Rót nhanh hóa chất vào bình"
              className={`flex min-w-0 items-center gap-1.5 pb-0.5 md:pb-0 ${
                currentExperiment.reagents.length <= 6
                  ? 'flex-wrap justify-center md:flex-nowrap md:justify-start'
                  : 'overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden'
              }`}
            >
              {currentExperiment.reagents.map((id) => {
                const r = REAGENTS[id];
                const alreadyIn = (flask.contents[id] ?? 0) > 0;
                const showShortName = r.formula.length > 7 || r.id === 'H2_CAT';
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => handleQuickPourClick(id)}
                    title={`${r.shortName} (${r.formula})`}
                    aria-label={`Rót ${r.shortName} (${r.formula})`}
                    className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border px-2.5 py-2 text-xs font-medium transition-colors ${
                      alreadyIn
                        ? 'border-sky-500/60 bg-sky-500/15 text-sky-100 hover:bg-sky-500/25'
                        : 'border-slate-700 bg-slate-800/75 text-slate-100 hover:border-slate-500 hover:bg-slate-700/80'
                    }`}
                  >
                    <span
                      className="h-2.5 w-2.5 shrink-0 rounded-full border border-white/20"
                      style={{ backgroundColor: r.labelAccent }}
                      aria-hidden="true"
                    />
                    <span className={showShortName ? 'text-[12px] font-semibold' : 'font-mono text-[12px] font-semibold'}>
                      {showShortName ? r.shortName : r.formula}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="hidden h-7 w-px shrink-0 bg-slate-700/70 md:block" aria-hidden="true" />

            {/* Apparatus Controls */}
            <div className="flex shrink-0 items-center justify-between gap-1.5 md:justify-end">
              <button
                type="button"
                onClick={handleToggleHeater}
                aria-pressed={flask.heaterOn}
                className={`inline-flex flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border px-3 py-2 text-xs font-semibold transition-colors md:flex-none ${
                  flask.heaterOn
                    ? 'border-amber-400 bg-amber-500 text-slate-950 hover:bg-amber-400'
                    : 'border-slate-700 bg-slate-800/80 text-slate-100 hover:bg-slate-700'
                }`}
              >
                <Flame className="h-3.5 w-3.5" aria-hidden="true" />
                {flask.heaterOn ? 'Tắt đun' : 'Đun nóng'}
              </button>

              <button
                type="button"
                onClick={handleStirPulse}
                className="inline-flex flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-700 bg-slate-800/80 px-3 py-2 text-xs font-semibold text-slate-100 transition-colors hover:bg-slate-700 md:flex-none"
              >
                <Waves className="h-3.5 w-3.5 text-sky-400" aria-hidden="true" />
                Khuấy đều
              </button>

              <button
                type="button"
                onClick={handleResetFlask}
                aria-label="Làm mới bình phản ứng"
                className="inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-700 bg-slate-800/80 px-2.5 py-2 text-xs font-medium text-slate-300 transition-colors hover:bg-slate-700 hover:text-white"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                <span className="hidden sm:inline">Làm mới</span>
              </button>

              <button
                type="button"
                onClick={() => setGuideOpen(true)}
                aria-label="Mở hướng dẫn thao tác tay AR"
                className="inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-700 bg-slate-800/80 px-2.5 py-2 text-xs font-medium text-slate-300 transition-colors hover:bg-slate-700 hover:text-white"
              >
                <Hand className="h-3.5 w-3.5 text-sky-400" aria-hidden="true" />
                <span className="hidden sm:inline">Tay AR</span>
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Hand Gesture Guide Modal */}
      <HandGuideDialog open={guideOpen} onClose={() => setGuideOpen(false)} />
    </div>
  );
}
