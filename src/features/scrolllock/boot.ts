import { startScrollLock } from './phone';

// The service keeps its own copy of the settings, so it works with lokin closed. Keep that copy fresh.
if (typeof jest === 'undefined') startScrollLock();
