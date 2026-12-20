import { useState } from 'react';
import { Download, Share, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  compact?: boolean;
  className?: string;
}

export function PWAInstallButton({ compact = false, className = '' }: PWAInstallButtonProps) {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={() => void install()}
        className={`pointer-events-auto flex items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-3 py-2 text-xs font-extrabold text-white shadow-lg ring-1 ring-emerald-300/40 hover:bg-emerald-500 active:scale-95 ${className}`}
      >
        <Download className="h-3.5 w-3.5 stroke-[2.5]" />
        <span>{compact ? 'Install' : 'Install App'}</span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          className={`pointer-events-auto flex items-center justify-center gap-1.5 rounded-xl bg-[#2563a8] px-3 py-2 text-xs font-extrabold text-white shadow-lg ring-1 ring-white/25 hover:bg-[#2f74c2] active:scale-95 ${className}`}
        >
          <Download className="h-3.5 w-3.5 stroke-[2.5]" />
          <span>{compact ? 'Install' : 'Install App'}</span>
        </button>

        {showIOSGuide && (
          <div className="pointer-events-auto fixed inset-0 z-50 flex items-center justify-center bg-[#09121b]/80 p-4">
            <div className="w-full max-w-xs rounded-2xl border border-white/20 bg-[#101c28] p-5 text-left text-white shadow-2xl">
              <div className="mb-2 flex items-center justify-between">
                <h3 className="text-base font-extrabold">Install on iPhone / iPad</h3>
                <button
                  type="button"
                  onClick={() => setShowIOSGuide(false)}
                  className="rounded-lg bg-white/10 p-1.5 text-white hover:bg-white/20"
                  aria-label="Close"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <ol className="space-y-2 text-xs leading-relaxed text-sky-100/90">
                <li className="flex items-start gap-2">
                  <span className="mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-[#2563a8] text-[10px] font-bold">
                    1
                  </span>
                  <span>
                    Tap the <Share className="inline h-3.5 w-3.5 text-sky-300" /> <strong>Share</strong> button in Safari.
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-[#2563a8] text-[10px] font-bold">
                    2
                  </span>
                  <span>
                    Scroll down and tap <strong>Add to Home Screen</strong>.
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-[#2563a8] text-[10px] font-bold">
                    3
                  </span>
                  <span>
                    Tap <strong>Add</strong> for fullscreen bus icon launch.
                  </span>
                </li>
              </ol>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="mt-4 w-full rounded-xl bg-[#e35d28] py-2 text-xs font-extrabold text-white active:scale-95"
              >
                Got it
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
}
