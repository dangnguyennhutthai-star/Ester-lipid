import { useState } from 'react';
import { ClipboardList, Download, Share2, Trash2, X } from 'lucide-react';
import {
  CHALLENGES,
  type JournalEntry,
  type LabProgressState,
} from '../chemistry/studyContent';

interface JournalDrawerProps {
  open: boolean;
  progress: LabProgressState;
  totalPoints: number;
  onDeleteEntry: (id: string) => void;
  onClearJournal: () => void;
  onClose: () => void;
}

function formatTimeVi(ts: number): string {
  try {
    return new Date(ts).toLocaleString('vi-VN', {
      hour: '2-digit',
      minute: '2-digit',
      day: '2-digit',
      month: '2-digit',
    });
  } catch {
    return '';
  }
}

async function generateReportCanvasBlob(
  progress: LabProgressState,
  totalPoints: number,
): Promise<Blob | null> {
  const width = 1080;
  const rows = Math.max(1, Math.min(8, progress.journal.length));
  const height = 430 + rows * 92;

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  // Deep slate laboratory report background
  ctx.fillStyle = '#0d1420';
  ctx.fillRect(0, 0, width, height);

  // Subtle top accent bar
  ctx.fillStyle = '#38bdf8';
  ctx.fillRect(0, 0, width, 12);

  // Outer hairline frame
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 2;
  ctx.strokeRect(36, 36, width - 72, height - 72);

  // Title
  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 44px system-ui, -apple-system, sans-serif';
  ctx.fillText('Phiếu báo cáo thực hành · EsterLab AR', 72, 110);

  ctx.fillStyle = '#94a3b8';
  ctx.font = '24px system-ui, -apple-system, sans-serif';
  const dateStr = new Date().toLocaleDateString('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });
  ctx.fillText(`Hóa học 12 – Chương 1: Ester – Lipid · Ngày xuất: ${dateStr}`, 72, 152);

  // Summary strip
  ctx.fillStyle = '#152033';
  ctx.fillRect(72, 184, width - 144, 100);
  ctx.strokeStyle = '#334155';
  ctx.strokeRect(72, 184, width - 144, 100);

  const stats = [
    { label: 'Tổng điểm', value: `${totalPoints}` },
    { label: 'Nhiệm vụ đạt', value: `${progress.completedChallenges.length}/${CHALLENGES.length}` },
    { label: 'Câu hỏi đúng', value: `${progress.correctQuizIds.length}` },
    { label: 'Lượt phản ứng', value: `${progress.journal.length}` },
  ];
  stats.forEach((st, idx) => {
    const x = 108 + idx * 232;
    ctx.fillStyle = '#38bdf8';
    ctx.font = 'bold 34px system-ui, sans-serif';
    ctx.fillText(st.value, x, 232);
    ctx.fillStyle = '#94a3b8';
    ctx.font = '20px system-ui, sans-serif';
    ctx.fillText(st.label, x, 264);
  });

  // Journal list heading
  ctx.fillStyle = '#e2e8f0';
  ctx.font = 'bold 26px system-ui, sans-serif';
  ctx.fillText('Các phản ứng đã thực hành gần đây', 72, 336);

  if (progress.journal.length === 0) {
    ctx.fillStyle = '#94a3b8';
    ctx.font = '22px system-ui, sans-serif';
    ctx.fillText('Chưa có phản ứng nào hoàn tất trong nhật ký.', 72, 392);
  } else {
    progress.journal.slice(0, 8).forEach((entry: JournalEntry, i: number) => {
      const y = 362 + i * 92;
      ctx.fillStyle = '#131d2e';
      ctx.fillRect(72, y, width - 144, 78);
      ctx.strokeStyle = '#293548';
      ctx.strokeRect(72, y, width - 144, 78);

      ctx.fillStyle = '#f8fafc';
      ctx.font = 'bold 23px system-ui, sans-serif';
      ctx.fillText(entry.title, 96, y + 32);

      ctx.fillStyle = '#7dd3fc';
      ctx.font = '19px ui-monospace, SFMono-Regular, monospace';
      ctx.fillText(entry.equation, 96, y + 60);

      ctx.fillStyle = '#94a3b8';
      ctx.font = '18px system-ui, sans-serif';
      const meta = `${Math.round(entry.temperatureC)}°C · ${Math.round(entry.totalVolumeMl)} mL · ${formatTimeVi(entry.timestamp)}`;
      const tw = ctx.measureText(meta).width;
      ctx.fillText(meta, width - 96 - tw, y + 32);
    });
  }

  return new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));
}

export function JournalDrawer({
  open,
  progress,
  totalPoints,
  onDeleteEntry,
  onClearJournal,
  onClose,
}: JournalDrawerProps) {
  const [exportMsg, setExportMsg] = useState('');

  if (!open) return null;

  const handleExport = async (tryShare: boolean) => {
    setExportMsg('');
    const blob = await generateReportCanvasBlob(progress, totalPoints);
    if (!blob) {
      setExportMsg('Không thể tạo ảnh báo cáo trên trình duyệt này.');
      return;
    }
    const file = new File([blob], 'phieu-bao-cao-esterlab.png', { type: 'image/png' });
    if (tryShare && navigator.share && navigator.canShare?.({ files: [file] })) {
      try {
        await navigator.share({
          title: 'Phiếu báo cáo thực hành EsterLab AR',
          text: `Đã đạt ${totalPoints} điểm và hoàn thành ${progress.completedChallenges.length}/${CHALLENGES.length} nhiệm vụ.`,
          files: [file],
        });
        setExportMsg('Đã mở menu chia sẻ phiếu báo cáo.');
        return;
      } catch {
        // Fallback to download if user canceled or share blocked
      }
    }
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'phieu-bao-cao-esterlab.png';
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    setExportMsg('Đã tải ảnh phiếu báo cáo PNG về máy.');
  };

  return (
    <section
      aria-label="Nhật ký thí nghiệm và xuất báo cáo"
      className="pointer-events-auto mb-2 flex max-h-[56dvh] w-full max-w-[1140px] flex-col overflow-hidden rounded-2xl border border-slate-700/85 text-slate-100 shadow-2xl"
      style={{ backgroundColor: 'rgba(13, 20, 32, 0.96)' }}
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-700/70 px-4 py-2.5 sm:px-5 sm:py-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <ClipboardList className="h-4 w-4 shrink-0 text-emerald-400" aria-hidden="true" />
            <h2 className="truncate text-sm font-semibold text-white sm:text-base">
              Nhật ký thực hành & Báo cáo
            </h2>
          </div>
          <p className="mt-0.5 text-[11px] text-slate-400 tabular-nums">
            {totalPoints} điểm · {progress.completedChallenges.length}/{CHALLENGES.length} nhiệm vụ · {progress.correctQuizIds.length} câu đúng
          </p>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => handleExport(false)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-sky-500 px-3 py-1.5 text-xs font-semibold text-slate-950 transition-colors hover:bg-sky-400"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            <span className="hidden sm:inline">Xuất phiếu PNG</span>
            <span className="sm:hidden">Xuất PNG</span>
          </button>
          <button
            type="button"
            onClick={() => handleExport(true)}
            aria-label="Chia sẻ phiếu báo cáo thực hành"
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800 px-2.5 py-1.5 text-xs font-medium text-slate-200 transition-colors hover:bg-slate-700 hover:text-white"
          >
            <Share2 className="h-3.5 w-3.5 text-sky-400" aria-hidden="true" />
            <span className="hidden sm:inline">Chia sẻ</span>
          </button>
          {progress.journal.length > 0 && (
            <button
              type="button"
              onClick={onClearJournal}
              aria-label="Xóa toàn bộ nhật ký"
              className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-700 bg-slate-800 text-slate-400 transition-colors hover:bg-rose-950/60 hover:text-rose-300"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng nhật ký thí nghiệm"
            className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-slate-800 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      {exportMsg && (
        <div
          role="status"
          className="border-b border-emerald-500/30 bg-emerald-950/35 px-4 py-1.5 text-xs font-medium text-emerald-200"
        >
          {exportMsg}
        </div>
      )}

      <div className="overflow-y-auto p-3 sm:p-4">
        {progress.journal.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-700/80 px-4 py-8 text-center text-xs text-slate-400 sm:text-sm">
            Chưa có phản ứng hoàn tất nào. Hãy hoàn thành một thí nghiệm để hệ thống tự động lưu vào nhật ký!
          </div>
        ) : (
          <ul className="space-y-2">
            {progress.journal.map((item) => (
              <li
                key={item.id}
                className="flex items-start justify-between gap-3 rounded-xl border border-slate-700/75 bg-slate-900/65 px-3.5 py-2.5"
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-x-2 text-xs">
                    <span className="font-semibold text-white">{item.title}</span>
                    {item.aromaLabel && (
                      <span className="text-[11px] text-amber-300">· {item.aromaLabel}</span>
                    )}
                  </div>
                  <p className="mt-0.5 font-mono text-[11px] text-sky-300">{item.equation}</p>
                  <p className="mt-1 text-[11px] text-slate-400 tabular-nums">
                    {formatTimeVi(item.timestamp)} · {Math.round(item.temperatureC)}°C · {Math.round(item.totalVolumeMl)} mL
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onDeleteEntry(item.id)}
                  aria-label={`Xóa mục ${item.title}`}
                  className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-slate-500 transition-colors hover:bg-slate-800 hover:text-rose-300"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
