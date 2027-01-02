import type { Db, Report } from './reports';

/** The owner's Google Form, and the number of its one question. Used only where there is no claude.ai database: the public web page. */
export const FORM: { id: string; entry: string } | null = { id: '1FAIpQLSenWqkVgukoWmdwgSVB0N-GuRMWUulYn41mcDv1KbvlHPSf9g', entry: '353001494' };

/** Writes to the form as if it were a database. Nothing comes back from it, and a browser only says whether the post left the phone. */
export const formDb = (form: { id: string; entry: string }, words: (r: Report) => string, post: typeof fetch = (...a) => fetch(...a)): Db => ({
  collection: () => ({ get: async () => ({ docs: [] }) }),
  doc: () => ({
    set: async (r) => { await post(`https://docs.google.com/forms/d/e/${form.id}/formResponse`, { method: 'POST', mode: 'no-cors', body: new URLSearchParams({ [`entry.${form.entry}`]: words(r as unknown as Report) }) }); },
    delete: async () => {},
  }),
});
