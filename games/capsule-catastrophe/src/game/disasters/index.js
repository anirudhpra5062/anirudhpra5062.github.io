// Disaster registry. A disaster module describes a timeline the host runs:
//   { id, name, duration, events: [{id, at | window:[a,b], run?}], levels(t, S) -> {zoneId: level}, sea(t, S), weather(t, S) }
// Version 1 ships only the tsunami; new disasters plug in here without touching the rest of the game.
import { TSUNAMI } from './tsunami.js';
export const DISASTERS = { tsunami: TSUNAMI };
