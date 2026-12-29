// Shared-link encoding: each child is packed into one byte, `id << CHILD_STATUS_BITS | status`.
export const CHILD_ID_BITS = 6;     // ids 0-63
export const CHILD_STATUS_BITS = 2; // statuses 0-3

// Time
export const ONE_SECOND_MS = 1000;
export const FIVE_MINUTES_MS = 5 * 60 * ONE_SECOND_MS;
export const ONE_DAY_MS = 24 * 60 * 60 * ONE_SECOND_MS;

// UI
export const DEV_MODE_CLICK_COUNT = 3;
export const DEV_MODE_CLICK_WINDOW_MS = ONE_SECOND_MS;
export const COPY_CHECK_MARK_MS = 2 * ONE_SECOND_MS;
export const CONFETTI_MS = 3 * ONE_SECOND_MS;
export const EMOJI_MS = 5 * ONE_SECOND_MS;
export const EMOJI_CLICKS_TO_DISMISS = 3;
export const INSTALL_PROMPT_TIMEOUT_MS = ONE_SECOND_MS;
export const MAX_HISTORY_HOURS_SHOWN = 4;
