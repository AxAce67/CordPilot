// A paragraph that is an array renders as a bulleted list; CONTACT renders the contact paragraph with the Issues link.
export type Section = { title: string; body: (string | string[])[] };
export type Doc = { title: string; lead: string; sections: Section[] };
export interface LegalText {
  contact: [string, string];
  terms: Doc;
  privacy: Doc;
}
export const CONTACT = "CONTACT";
