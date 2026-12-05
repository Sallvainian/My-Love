/**
 * NewerVersionToast
 *
 * Shown in a website window that another window, on a newer build, has moved
 * past: the newer build raised `DB_VERSION`, so this window can no longer read
 * or save anything on the device (services/newerVersionOpen.ts, DW-610). It
 * says a newer version is open and offers Refresh, which reloads this window
 * onto the new build. Nothing reloads by itself, so typed text stays, and the
 * toast stays until Refresh: closing it would leave a window that silently
 * fails every save.
 *
 * Styled and placed as UpdateToast is: its bottom edge 12px above
 * `--dock-top`, or on Love Notes above the composer (`--composer-clearance`),
 * `--dock-left`/`--dock-right` keep it clear of the side column, and z-100
 * keeps it above the dock and header. The two never meet: UpdateToast shows
 * only in the native shell, which runs one window.
 */
import { AnimatePresence, m as motion, useReducedMotion } from 'motion/react';
import { RefreshCw } from 'lucide-react';
import { useSyncExternalStore } from 'react';
import { getNewerVersionOpen, subscribeNewerVersionOpen } from '../../services/newerVersionOpen';

const NEWER_VERSION_MESSAGE = 'A newer version of the app is open in another window.';

export function NewerVersionToast() {
  const open = useSyncExternalStore(subscribeNewerVersionOpen, getNewerVersionOpen);
  const reduceMotion = useReducedMotion();

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          key="newer-version-toast"
          // UpdateToast's spring; Reduce Motion fades only.
          initial={reduceMotion ? { opacity: 0 } : { opacity: 0, y: 40, scale: 0.95 }}
          animate={reduceMotion ? { opacity: 1 } : { opacity: 1, y: 0, scale: 1 }}
          transition={
            reduceMotion ? { duration: 0.2 } : { type: 'spring', stiffness: 500, damping: 30 }
          }
          className="fixed right-[calc(var(--dock-right)+1rem)] bottom-[calc(var(--composer-clearance,var(--dock-top))+12px)] left-[calc(var(--dock-left)+1rem)] z-100 mx-auto max-w-sm overflow-hidden rounded-[20px] border border-line bg-card shadow-float"
          role="status"
          aria-live="polite"
          data-testid="newer-version-toast"
        >
          <div className="flex items-center gap-3 py-2 pr-2 pl-4">
            <RefreshCw className="h-5 w-5 shrink-0 text-accent" aria-hidden="true" />
            <span className="flex-1 text-sm font-medium text-ink">{NEWER_VERSION_MESSAGE}</span>
            <button
              type="button"
              onClick={() => location.reload()}
              className="h-11 shrink-0 rounded-full bg-fill px-5 text-[15px] font-semibold text-white transition-opacity hover:opacity-90 focus:outline-hidden focus-visible:ring-2 focus-visible:ring-accent"
              data-testid="newer-version-refresh"
            >
              Refresh
            </button>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
