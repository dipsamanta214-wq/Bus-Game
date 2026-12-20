import { WifiOff } from 'lucide-react';
import { useOnlineStatus } from '../hooks/usePWAInstall';

export function OfflineIndicator() {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div className="pointer-events-none fixed left-1/2 top-2.5 z-50 flex -translate-x-1/2 items-center gap-1.5 rounded-xl border border-amber-300/60 bg-[#101c28]/95 px-3 py-1.5 text-[11px] font-bold text-amber-200 shadow-xl">
      <WifiOff className="h-3.5 w-3.5 text-amber-400" />
      <span>Offline Mode</span>
    </div>
  );
}
