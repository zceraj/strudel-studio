/** Random ids survive file import, reload and independent browser sessions without collisions. */
export const newId = (prefix: string): string => prefix + '-' + crypto.randomUUID();
