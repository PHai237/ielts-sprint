/** Base URL of the deployed site ('./' — every asset path is relative). */
export const BASE_URL: string = (import.meta as { env?: { BASE_URL?: string } }).env?.BASE_URL ?? './';
export const asset = (p: string) => `${BASE_URL}${p.replace(/^\//, '')}`;
