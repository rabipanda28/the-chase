import { version } from '../package.json';

/** The version, kept in package.json only. Semantic Versioning: 0.x is the beta, and 1.0.0 is the day it leaves it. How it goes up is in the README. */
export const VERSION = version;
export const BETA = VERSION.startsWith('0.');

/** The version, and the phone's and browser's versions, as index.html reads them. */
export const about = (): string => (globalThis as { about?: () => string }).about?.() ?? `v${VERSION}`;
