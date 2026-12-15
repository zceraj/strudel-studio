export const HELP_KEY = 'strudel-sous:help-dismissed';
export function firstVisit(): boolean {
  try {
    return localStorage.getItem(HELP_KEY) !== 'yes';
  } catch {
    return true;
  }
}
