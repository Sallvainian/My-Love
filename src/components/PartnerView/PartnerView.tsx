/**
 * PartnerView -- the Partner page (`/partner`).
 *
 * Shows the couple's streak in place of the partner's moods. States, in order:
 *   - the partner is loading: a loading block;
 *   - no partner and the read failed (or offline with no saved copy):
 *     `PartnerLoadError`, never the Connect UI;
 *   - no partner, nothing failed: `PartnerConnect` alone (search, requests,
 *     linking), whatever the slice holds for the streak;
 *   - a partner: their name, then in place of the streak card a loading block
 *     while the streak is being read or has not been asked yet (a null answer with
 *     nothing loading or failed), the streak card once there is an `ok` answer,
 *     or an error box with a Retry (online only) when the read failed with
 *     nothing to show; then (when the history holds a day both partners picked)
 *     the Past questions card. An `unlinked` streak answer under a shown partner
 *     reads the partner again (once per answer), so the partner slice decides
 *     between the name and the Connect UI.
 *
 * The streak is read when a partner is present (keyed on the partner's id) and
 * kept current by `usePartnerStreakListener`. The slice shows the saved
 * `daily-streak` copy first, so the card stays up offline and after a failed
 * read, and its local-copy refresher reads the streak again on signed-in start
 * and on `online`. The copy is tagged with its partner and shown only for the
 * current one; when the partner changes to a new id in the session, the slice
 * clears the old pair's streak and past questions (and starts the streak read
 * again for the new one) before this effect re-reads. The past questions are
 * read in the same effect, so on the same keys. Their pages are merged into the
 * `daily-days` copy, and the slice shows the current partner's saved done days
 * first (`initializeApp` reads them before the start-up screen ends, and the
 * read lays them over nothing), so the card is up on its first frame; it hides
 * when the copy holds nothing. The old mood view
 * (`PartnerMoodView`) is no longer routed; its code stays for epic 10.
 *
 * @component
 */

import { Heart } from 'lucide-react';
import { useEffect, useLayoutEffect, useRef } from 'react';
import { usePartnerStreakListener } from '../../hooks/usePartnerStreakListener';
import { replaceWithPartnerTop } from '../../stores/slices/navigationSlice';
import { useAppStore } from '../../stores/useAppStore';
import { PartnerConnect } from './PartnerConnect';
import { PartnerLoadError } from './PartnerLoadError';
import { PastQuestionsCard } from './PastQuestionsCard';
import { PastQuestionsPage } from './PastQuestionsPage';
import { SECONDARY_BUTTON } from '../shared/kitClasses';
import { StreakCard } from './StreakCard';

export function PartnerView() {
  const partner = useAppStore((state) => state.partner);
  const isLoadingPartner = useAppStore((state) => state.isLoadingPartner);
  const partnerLoadError = useAppStore((state) => state.partnerLoadError);
  const partnerKnown = useAppStore((state) => state.partnerKnown);
  const isOnline = useAppStore((state) => state.syncStatus.isOnline);
  const loadPartner = useAppStore((state) => state.loadPartner);
  const loadPendingRequests = useAppStore((state) => state.loadPendingRequests);
  const coupleStreak = useAppStore((state) => state.coupleStreak);
  const coupleStreakLoading = useAppStore((state) => state.coupleStreakLoading);
  const coupleStreakError = useAppStore((state) => state.coupleStreakError);
  const loadCoupleStreak = useAppStore((state) => state.loadCoupleStreak);
  const dailyHistory = useAppStore((state) => state.dailyHistory);
  const loadDailyHistory = useAppStore((state) => state.loadDailyHistory);
  const partnerPath = useAppStore((state) => state.partnerPath);
  const showPartnerPage = useAppStore((state) => state.showPartnerPage);

  usePartnerStreakListener();

  // The partner loads online or offline: it shows the saved copy at once and
  // refreshes it from the server only when online. A layout effect so the
  // loading flag loadPartner raises synchronously lands before first paint; a
  // passive effect painted one frame of the Connect UI over a linked user while
  // the saved copy was still being read.
  useLayoutEffect(() => {
    void loadPartner();
  }, [loadPartner]);

  // Pending requests have no saved copy; they stay online-only.
  useEffect(() => {
    if (isOnline) {
      void loadPendingRequests();
    }
  }, [isOnline, loadPendingRequests]);

  // The streak and the past questions are read once a partner is present, and
  // again for a new partner. loadCoupleStreak shows the saved `daily-streak`
  // copy first; offline the read refuses and what is shown (the copy, if any)
  // stays. They are read offline too (not gated), and again when the device
  // comes back online. The history shows the `daily-days` copy first (the
  // current partner's saved rows, over nothing only). The server's first page
  // then takes the place of the newest rows: the saved rows older than a full
  // page stay under it when they and the page reach the streak's count of done
  // days, so the list never shrinks under the reader (DW-638); otherwise the
  // page replaces the whole list and the paging resumes. A refused first read
  // with rows shown appends the saved rows older than the oldest shown, and
  // the next online read treats that fill the same way. An online first read
  // of a full page also pages the older done days into that copy in the
  // background.
  const partnerId = partner?.id ?? null;
  useEffect(() => {
    if (partnerId) {
      void loadCoupleStreak();
      void loadDailyHistory();
    }
  }, [partnerId, isOnline, loadCoupleStreak, loadDailyHistory]);

  // The history page needs a partner: with none confirmed, `/partner/history`
  // is replaced by `/partner` (the Connect UI).
  // The first render has no partner and no loading flag yet (`loadPartner`
  // raises it from its layout effect, after which this render's effects still
  // run with its stale values), so "no partner" counts only after a load has
  // been seen under way.
  const sawLoading = useRef(false);
  useEffect(() => {
    // A partner already in the store, or an answer already in (a confirmed
    // "unlinked" is one), is never loaded afresh (`loadPartner` raises the flag
    // only while nothing has answered), so seeing either counts too.
    if (isLoadingPartner || partner || partnerKnown) sawLoading.current = true;
  }, [isLoadingPartner, partner, partnerKnown]);
  const unlinkedOnHistory =
    partnerPath === 'history' && !partner && !isLoadingPartner && !partnerLoadError;
  useEffect(() => {
    if (!unlinkedOnHistory || !sawLoading.current) return;
    // An entry the app created goes up with `history.back()`: replacing it would
    // leave two identical /partner entries. A fresh load has nothing below it.
    if (window.history.state?.inApp === true) window.history.back();
    else replaceWithPartnerTop();
    showPartnerPage('');
  }, [unlinkedOnHistory, showPartnerPage]);

  // The streak answers unlinked while a partner is shown (the server unlinked them, or
  // the partner read failed after one and the slice kept the name): ask the partner
  // slice again, which decides between the name and the Connect screen. Keyed on the
  // answer itself, so each fresh `unlinked` answer reads the partner once (a failed
  // partner read is tried again by the next streak read), and there is no loop: a
  // partner answer with the same id starts no streak read. The render in which the
  // partner's id changed is skipped: the answer then in the slice is the old pair's
  // (or the one from before a first link), and the streak read the id change starts
  // will answer for the new one.
  const unlinkedAnswer = coupleStreak?.status === 'unlinked' ? coupleStreak : null;
  const lastPartnerId = useRef<string | null>(null);
  useEffect(() => {
    const partnerChanged = lastPartnerId.current !== partnerId;
    lastPartnerId.current = partnerId;
    if (partnerChanged) return;
    if (partnerId && unlinkedAnswer) void loadPartner();
  }, [partnerId, unlinkedAnswer, loadPartner]);

  const streak = coupleStreak?.status === 'ok' ? coupleStreak.streak : null;

  if (partner && !isLoadingPartner && partnerPath === 'history') {
    return (
      <div className="min-h-screen bg-page" data-testid="partner-view">
        <PastQuestionsPage
          partnerName={partner.displayName}
          history={dailyHistory}
          streak={streak}
        />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-page" data-testid="partner-view">
      <div className="mx-auto flex max-w-2xl flex-col gap-4 px-4 pt-3 pb-6">
        {isLoadingPartner && (
          <div className="flex flex-col items-center gap-3 py-12 text-center">
            <Heart className="h-9 w-9 animate-pulse fill-current text-accent" aria-hidden="true" />
            <p className="text-sm text-muted">Loading partner information...</p>
          </div>
        )}

        {/* The partner could not be determined (read failed or offline, and no
            saved copy). Never the Connect UI: that is for a server-confirmed
            "unlinked" only. */}
        {!partner && !isLoadingPartner && partnerLoadError && (
          <PartnerLoadError isOnline={isOnline} onRetry={() => void loadPartner()} />
        )}

        {!partner && !isLoadingPartner && !partnerLoadError && <PartnerConnect />}

        {partner && !isLoadingPartner && (
          <>
            <header className="px-1 pt-1">
              <h1
                className="font-serif text-[30px] leading-[1.1] font-semibold wrap-break-word text-ink"
                data-testid="partner-name"
              >
                {partner.displayName}
              </h1>
            </header>

            {streak ? (
              <StreakCard streak={streak} />
            ) : coupleStreakLoading || (coupleStreak === null && !coupleStreakError) ? (
              <div
                className="flex flex-col items-center gap-3 rounded-[20px] border border-line bg-card px-5 py-10 text-center shadow-card"
                data-testid="partner-streak-loading"
              >
                <Heart
                  className="h-8 w-8 animate-pulse fill-current text-accent"
                  aria-hidden="true"
                />
                <p className="text-sm text-muted">Loading your streak...</p>
              </div>
            ) : coupleStreakError ? (
              <div
                className="flex flex-col gap-3 rounded-[20px] bg-dtint px-4 py-3 text-sm font-medium text-danger"
                data-testid="partner-streak-error"
              >
                <span>{coupleStreakError}</span>
                {isOnline && (
                  <button
                    type="button"
                    className={SECONDARY_BUTTON}
                    disabled={coupleStreakLoading}
                    onClick={() => void loadCoupleStreak()}
                    data-testid="partner-streak-retry"
                  >
                    Retry
                  </button>
                )}
              </div>
            ) : null}

            {dailyHistory && dailyHistory.length > 0 && <PastQuestionsCard history={dailyHistory} />}
          </>
        )}
      </div>
    </div>
  );
}
