import { X, Hand, Grab, RotateCw, RefreshCw, Flame } from 'lucide-react';

interface HandGuideDialogProps {
  open: boolean;
  onClose: () => void;
}

const GESTURES = [
  {
    icon: Hand,
    title: 'Trỏ AR (Giơ ngón trỏ)',
    desc: 'Di chuyển vòng ngắm trên màn hình camera để chọn đúng lọ hóa chất 3D.',
  },
  {
    icon: Grab,
    title: 'Chụm ngón cái & trỏ (Pinch)',
    desc: 'Nắm giữ và nhấc lọ hóa chất di chuyển đến phía trên bình phản ứng ở giữa.',
  },
  {
    icon: RotateCw,
    title: 'Đưa lên trên bình & nghiêng tay',
    desc: 'Lọ sẽ mở nắp, nghiêng và rót dòng hóa chất vào bình thủy tinh.',
  },
  {
    icon: RefreshCw,
    title: 'Nắm chặt bàn tay (Fist)',
    desc: 'Kích hoạt khuấy/lắc đều dung dịch để tăng tốc độ phản ứng và tạo bọt xà phòng.',
  },
  {
    icon: Flame,
    title: 'Giơ 2 ngón tay (Chữ V)',
    desc: 'Giữ nhẹ trong khoảnh khắc để bật hoặc tắt bếp đun nóng dung dịch.',
  },
  {
    icon: RefreshCw,
    title: 'Lắc tay ngang',
    desc: 'Lắc nhẹ bàn tay qua lại trước camera để khuấy đều dung dịch nhanh hơn.',
  },
  {
    icon: Hand,
    title: 'Xòe mở 5 ngón tay',
    desc: 'Giữ nguyên bàn tay mở khoảng 1 giây để làm mới sạch bình phản ứng.',
  },
];

export function HandGuideDialog({ open, onClose }: HandGuideDialogProps) {
  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="hand-guide-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      style={{ backgroundColor: 'rgba(6, 10, 18, 0.76)' }}
      onClick={onClose}
    >
      <div
        className="max-h-[calc(100dvh-2rem)] w-full max-w-lg overflow-y-auto rounded-2xl border border-slate-700/80 p-4 text-slate-100 shadow-2xl sm:p-6"
        style={{ backgroundColor: '#131d2d' }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 border-b border-slate-700/70 pb-3 sm:pb-4">
          <div>
            <h2 id="hand-guide-title" className="text-base font-semibold text-white sm:text-lg">
              Hướng dẫn thao tác tay AR
            </h2>
            <p className="mt-1 text-xs text-slate-400 sm:text-sm">
              Áp dụng khi bật Camera AR hoặc thao tác kéo thả bằng chuột / cảm ứng.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng hướng dẫn"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-slate-700 text-slate-300 transition-colors hover:bg-slate-800 hover:text-white sm:h-9 sm:w-9"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <ul className="mt-4 space-y-3 sm:mt-5 sm:space-y-4">
          {GESTURES.map(({ icon: Icon, title, desc }) => (
            <li key={title} className="flex items-start gap-3">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-slate-700/80 bg-slate-800/80 text-sky-400 sm:h-10 sm:w-10">
                <Icon className="h-4.5 w-4.5 sm:h-5 sm:w-5" />
              </div>
              <div>
                <div className="text-xs font-semibold text-slate-100 sm:text-sm">{title}</div>
                <p className="mt-0.5 text-xs leading-relaxed text-slate-400 sm:text-sm">{desc}</p>
              </div>
            </li>
          ))}
        </ul>

        <div className="mt-4 rounded-xl border border-slate-700/60 bg-slate-900/70 px-3.5 py-2.5 text-xs leading-relaxed text-slate-300 sm:mt-5 sm:px-4 sm:py-3">
          Không có webcam? Bạn vẫn có thể kéo trực tiếp các lọ 3D lên trên bình để rót, hoặc nhấn các nút rót nhanh trong bảng điều khiển phía dưới.
        </div>

        <div className="mt-4 flex justify-end sm:mt-5">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg bg-sky-500 px-5 py-2 text-xs font-semibold text-slate-950 transition-colors hover:bg-sky-400 sm:text-sm"
          >
            Đã hiểu
          </button>
        </div>
      </div>
    </div>
  );
}
