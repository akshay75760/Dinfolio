import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Cloud,
  CloudOff,
  RefreshCw,
  AlertTriangle,
  AlertCircle,
  CheckCircle2,
  Loader2,
  Lock,
  X,
  RotateCcw,
  Trash2,
} from 'lucide-react';
import { useSyncStatus } from '../hooks/useSyncStatus';

export default function SyncStatusWidget({ compact = false }) {
  const {
    effectiveStatus,
    pendingCount,
    conflictCount,
    failedCount,
    lastSyncedAt,
    historicalComplete,
    bootstrapProgress,
    failedOps,
    conflicts,
    lastError,
    storageQuotaWarning,
    triggerSync,
    retryFailedOperation,
    discardFailedOperation,
    resolveConflict,
  } = useSyncStatus();

  const [isOpen, setIsOpen] = useState(false);

  const getBadgeMeta = () => {
    if (conflictCount > 0 || effectiveStatus === 'CONFLICT') {
      return {
        label: `${conflictCount} Conflict${conflictCount === 1 ? '' : 's'}`,
        cls: 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/35',
        Icon: AlertTriangle,
      };
    }
    if (failedCount > 0 || effectiveStatus === 'FAILED') {
      return {
        label: 'Sync Failed',
        cls: 'bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-500/35',
        Icon: AlertCircle,
      };
    }
    if (effectiveStatus === 'AUTH_REQUIRED') {
      return {
        label: 'Re-login Needed',
        cls: 'bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-500/35',
        Icon: Lock,
      };
    }
    if (effectiveStatus === 'OFFLINE') {
      return {
        label: pendingCount > 0 ? `Offline (${pendingCount})` : 'Offline',
        cls: 'bg-slate-500/15 text-[#435269] dark:text-slate-300 border-[#CCD3DE] dark:border-slate-700',
        Icon: CloudOff,
      };
    }
    if (effectiveStatus === 'CONNECTING') {
      return {
        label: pendingCount > 0 ? `Waking (${pendingCount})` : 'Connecting...',
        cls: 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30',
        Icon: Loader2,
        spin: true,
      };
    }
    if (effectiveStatus === 'INITIAL_SYNCING') {
      return {
        label: `Syncing ${bootstrapProgress?.pct || 0}%`,
        cls: 'bg-sky-500/15 text-sky-700 dark:text-sky-300 border-sky-500/30',
        Icon: RefreshCw,
        spin: true,
      };
    }
    if (effectiveStatus === 'SYNCING') {
      return {
        label: 'Syncing...',
        cls: 'bg-sky-500/15 text-sky-700 dark:text-sky-300 border-sky-500/30',
        Icon: RefreshCw,
        spin: true,
      };
    }
    if (pendingCount > 0) {
      return {
        label: `${pendingCount} Pending`,
        cls: 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30',
        Icon: Cloud,
      };
    }
    return {
      label: 'Synced',
      cls: 'bg-[#CDEFE4] text-[#006C60] dark:bg-emerald-500/15 dark:text-emerald-300 border-[#00B98B]/35',
      Icon: CheckCircle2,
    };
  };

  const meta = getBadgeMeta();
  const Icon = meta.Icon;

  const formattedTime = lastSyncedAt
    ? new Intl.DateTimeFormat('en-IN', {
        hour: '2-digit',
        minute: '2-digit',
        day: 'numeric',
        month: 'short',
        timeZone: 'Asia/Kolkata',
      }).format(new Date(lastSyncedAt))
    : 'Not synced yet';

  return (
    <>
      <button
        type="button"
        onClick={() => setIsOpen(true)}
        title={`Sync status: ${meta.label}`}
        className={`flex items-center gap-1.5 rounded-lg border font-bold transition cursor-pointer ${meta.cls} ${
          compact ? 'px-2 py-1 text-[10px]' : 'w-full justify-between px-2.5 py-1.5 text-xs'
        }`}
      >
        <span className="flex items-center gap-1.5 min-w-0">
          <Icon className={`h-3.5 w-3.5 shrink-0 ${meta.spin ? 'animate-spin' : ''}`} />
          <span className="truncate">{meta.label}</span>
        </span>
        {!compact && pendingCount > 0 && (
          <span className="px-1.5 py-0.5 rounded-full text-[10px] bg-black/10 dark:bg-white/10">
            {pendingCount}
          </span>
        )}
      </button>

      {isOpen &&
        createPortal(
          <div
            onClick={(e) => {
              if (e.target === e.currentTarget) setIsOpen(false);
            }}
            className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/55 backdrop-blur-sm"
            role="dialog"
            aria-modal="true"
            aria-label="Offline and Sync Status"
          >
            <div className="w-full max-w-lg rounded-[22px] bg-[#EFF1F5] dark:bg-slate-900 border border-[#CCD3DE] dark:border-slate-800 shadow-2xl max-h-[85vh] overflow-y-auto">
              <div className="sticky top-0 z-10 flex items-center justify-between px-6 pt-5 pb-3 bg-[#EFF1F5] dark:bg-slate-900 border-b border-[#CCD3DE]/70 dark:border-slate-800">
                <div className="flex items-center gap-2">
                  <Icon className={`h-5 w-5 text-[#008F7B] ${meta.spin ? 'animate-spin' : ''}`} />
                  <h2 className="text-base sm:text-lg font-extrabold text-[#111923] dark:text-white">
                    Offline &amp; Sync Status
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => setIsOpen(false)}
                  aria-label="Close sync dialog"
                  className="p-2 rounded-xl bg-[#E3E7ED] dark:bg-slate-800 text-[#435269] dark:text-slate-300 hover:text-[#111923] dark:hover:text-white cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="p-6 space-y-4">
                <div className="p-4 rounded-xl bg-[#E5E9F0] dark:bg-slate-950 border border-[#CCD3DE] dark:border-slate-800 space-y-2 text-xs">
                  <div className="flex justify-between">
                    <span className="text-[#435269] dark:text-slate-400">State</span>
                    <span className="font-extrabold text-[#111923] dark:text-white">{meta.label}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[#435269] dark:text-slate-400">Last Synced</span>
                    <span className="font-bold text-[#111923] dark:text-white">{formattedTime}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[#435269] dark:text-slate-400">Pending Queue</span>
                    <span className="font-bold text-[#111923] dark:text-white">{pendingCount} operations</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[#435269] dark:text-slate-400">Historical Dataset</span>
                    <span className="font-bold text-[#111923] dark:text-white">
                      {historicalComplete ? 'Complete' : `Background Sync (${bootstrapProgress?.pct || 0}%)`}
                    </span>
                  </div>
                </div>

                {!historicalComplete && (
                  <div className="space-y-1">
                    <div className="w-full h-2 rounded-full bg-[#DCE1E9] dark:bg-slate-800 overflow-hidden">
                      <div
                        className="h-full bg-[#00B98B] transition-all"
                        style={{ width: `${bootstrapProgress?.pct || 5}%` }}
                      />
                    </div>
                    <p className="text-[11px] text-[#435269] dark:text-slate-400">
                      Downloading historical records in background batches ({bootstrapProgress?.completedModules || 0}/
                      {bootstrapProgress?.totalModules || 10} modules).
                    </p>
                  </div>
                )}

                {storageQuotaWarning && (
                  <div className="p-3 rounded-xl bg-amber-500/15 border border-amber-500/35 text-xs text-amber-800 dark:text-amber-300 font-semibold">
                    Browser storage quota is low. Free up space to keep offline storage intact.
                  </div>
                )}

                {lastError && (
                  <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-xs text-rose-600 dark:text-rose-400 font-semibold">
                    {lastError}
                  </div>
                )}

                {conflicts.length > 0 && (
                  <div className="space-y-2">
                    <h3 className="text-xs font-extrabold text-amber-700 dark:text-amber-300">
                      Unresolved Conflicts ({conflicts.length})
                    </h3>
                    {conflicts.map((c) => (
                      <div
                        key={c.id}
                        className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/30 space-y-2 text-xs"
                      >
                        <p className="font-bold text-[#111923] dark:text-white">
                          {c.module} (#{c.recordId}) — {c.errorMessage}
                        </p>
                        <div className="flex flex-wrap gap-2">
                          <button
                            type="button"
                            onClick={() => resolveConflict(c.id, 'KEEP_MINE')}
                            className="px-2.5 py-1 rounded-lg bg-[#00B98B] text-[#071C17] font-bold cursor-pointer"
                          >
                            Keep Mine
                          </button>
                          <button
                            type="button"
                            onClick={() => resolveConflict(c.id, 'USE_SERVER')}
                            className="px-2.5 py-1 rounded-lg bg-[#E3E7ED] dark:bg-slate-800 text-[#111923] dark:text-white font-bold cursor-pointer"
                          >
                            Use Server Version
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {failedOps.length > 0 && (
                  <div className="space-y-2">
                    <h3 className="text-xs font-extrabold text-rose-600 dark:text-rose-400">
                      Failed Operations ({failedOps.length})
                    </h3>
                    {failedOps.map((op) => (
                      <div
                        key={op.seq}
                        className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 flex items-center justify-between gap-2 text-xs"
                      >
                        <div className="min-w-0">
                          <p className="font-bold text-[#111923] dark:text-white truncate">
                            {op.operationType} {op.module}
                          </p>
                          <p className="text-[11px] text-rose-600 dark:text-rose-400">{op.lastError}</p>
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => retryFailedOperation(op.seq)}
                            title="Retry"
                            className="p-1.5 rounded-lg bg-[#E3E7ED] dark:bg-slate-800 cursor-pointer"
                          >
                            <RotateCcw className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => discardFailedOperation(op.seq)}
                            title="Discard"
                            className="p-1.5 rounded-lg bg-rose-500/20 text-rose-600 cursor-pointer"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                <div className="flex items-center justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setIsOpen(false)}
                    className="px-4 py-2 rounded-xl text-xs font-bold bg-[#E3E7ED] hover:bg-[#DCE1E9] dark:bg-slate-800 dark:hover:bg-slate-700 text-[#111923] dark:text-white cursor-pointer"
                  >
                    Close
                  </button>
                  <button
                    type="button"
                    onClick={triggerSync}
                    className="px-4 py-2 rounded-xl text-xs font-bold bg-[#00B98B] hover:bg-[#059669] text-[#071C17] flex items-center gap-1.5 cursor-pointer"
                  >
                    <RefreshCw className={`h-3.5 w-3.5 ${meta.spin ? 'animate-spin' : ''}`} />
                    <span>Sync Now</span>
                  </button>
                </div>
              </div>
            </div>
          </div>,
          document.body
        )}
    </>
  );
}
