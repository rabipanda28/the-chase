/** The number of the release, as in the log on the board (docs/board/index.html). Shown at the foot of the front page. */
export const RELEASE = 46;

/** The release, and the phone's and browser's versions, as index.html reads them. */
export const about = (): string => (globalThis as { about?: () => string }).about?.() ?? `Update ${RELEASE}`;
