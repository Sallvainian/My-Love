/**
 * Store fields for the sign-in wait (story 16.3): the three reads
 * `waitForFirstScreen` watches, each failed. A failed read counts as answered,
 * so setting these lets the wait end without any read being sent.
 */
export const FIRST_SCREEN_ANSWERED = {
  coupleStreakError: 'failed',
  ownProfileLoadFailed: true,
  partnerLoadError: true,
};
