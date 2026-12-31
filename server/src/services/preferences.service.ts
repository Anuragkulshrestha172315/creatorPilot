import { AppError } from '../utils/AppError.js';
import { creativeBrief } from './production.service.js';

function invalid(): never {
  throw new AppError(400, 'Check your preference values.');
}
function choice(value: unknown, allow: string[]) {
  return typeof value === 'string' && allow.includes(value) ? value : invalid();
}
function flag(value: unknown) {
  return typeof value === 'boolean' ? value : invalid();
}
function integer(value: unknown, min: number, max: number) {
  return typeof value === 'number' && Number.isInteger(value) && value >= min && value <= max
    ? value
    : invalid();
}
// Whitelist the group and each property. Never use a client key as a MongoDB path.
export function preferenceUpdate(body: Record<string, unknown>) {
  const value = body.value;
  if (!value || typeof value !== 'object' || Array.isArray(value)) return invalid();
  const v = value as Record<string, unknown>;
  switch (body.group) {
    case 'writing': {
      if (!v.brief || typeof v.brief !== 'object') return invalid();
      return {
        writing: {
          brief: creativeBrief(v.brief),
          length: choice(v.length, ['short', 'medium', 'long']),
          followLanguage: flag(v.followLanguage),
        },
      };
    }
    case 'discovery':
      return {
        discovery: {
          sort: choice(v.sort, ['random', 'views', 'comments', 'latest']),
          duration: choice(v.duration, ['any', 'short', 'medium', 'long']),
          ideas: flag(v.ideas),
          subscriptions: flag(v.subscriptions),
        },
      };
    case 'recording':
      return {
        recording: {
          wpm: integer(v.wpm, 80, 240),
          speed: integer(v.speed, 10, 110),
          size: integer(v.size, 22, 70),
          mirror: flag(v.mirror),
        },
      };
    default:
      return invalid();
  }
}
type Change = ReturnType<typeof preferenceUpdate>;
export type Preferences = { [Key in keyof Change]?: Change[Key] };
