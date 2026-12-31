import { graphemes } from '../ui.js';

export const interactive = () => !!(process.stdin.isTTY && process.stdout.isTTY && process.env.TERM !== 'dumb');

export class Cancelled extends Error {}

export function backspace(value) {
  let last = 0;
  for (const { index } of graphemes(value)) last = index;
  return value.slice(0, last);
}
