import { normalizeCode } from '../sync/code';

// The same alphabet as a sync code: no I, L, O or U, so a code can be read aloud and typed.
const ALPHABET = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
const PREFIX = 'WISH';
/** 20 characters of 5 bits each: far too many combinations to guess. */
const LENGTH = 20;

/**
 * A wishlist code starts with WISH, which a sync code never can, because a sync code has no I.
 * That keeps the two apart: a sync code opens a whole collection, a wishlist code one copy of a wishlist.
 */
export function generateShareCode(): string {
  // 256 is a multiple of 32, so every character is equally likely.
  return PREFIX + [...crypto.getRandomValues(new Uint8Array(LENGTH))].map((b) => ALPHABET[b % 32]).join('');
}

/** Groups of five, for showing to people: WISH-7K2QM-9XH4D-W3TRB-6PNVC. */
export const formatShareCode = (code: string): string => `${PREFIX}-${code.slice(PREFIX.length).match(/.{1,5}/g)?.join('-') ?? ''}`;

/** The address that opens the app on the sheet for adding this wishlist. */
export const shareLink = (code: string, base: string): string => `${base}#/follow/${formatShareCode(code)}`;

export type CodeCheck =
  | { kind: 'empty' }
  /** Not enough has been typed to tell. */
  | { kind: 'typing' }
  | { kind: 'wishlist'; code: string }
  /** A sync code, which must not be treated as a wishlist code, or shared by mistake. */
  | { kind: 'sync-code' }
  | { kind: 'bad' };

// WISH, then 20 characters that may be spread over groups and lines, then something that is not a letter or number.
const CODE = /WISH[-\s]*((?:[0-9A-Z][-\s]*){19}[0-9A-Z])(?![0-9A-Z])/g;

/**
 * Works out what was typed or pasted: a code, a link, or a message with one in it, such as
 * "Here is my wishlist: https://…". The code is looked for anywhere in the text.
 */
export function checkShareCode(input: string): CodeCheck {
  const text = input.toUpperCase();
  for (const match of text.matchAll(CODE)) {
    // Mistakes are forgiven in the random part only: the prefix has an I of its own.
    const body = match[1].replace(/[^0-9A-Z]/g, '').replace(/O/g, '0').replace(/[IL]/g, '1');
    if ([...body].every((c) => ALPHABET.includes(c))) return { kind: 'wishlist', code: PREFIX + body };
  }
  const letters = text.replace(/[^0-9A-Z]/g, '');
  if (!letters) return { kind: 'empty' };
  if (normalizeCode(input)) return { kind: 'sync-code' };
  // Not enough yet to tell, or too much to be one.
  return letters.length < PREFIX.length + LENGTH ? { kind: 'typing' } : { kind: 'bad' };
}

/** The code in its stored form, or null when the text is not a wishlist code. */
export function normalizeShareCode(input: string): string | null {
  const check = checkShareCode(input);
  return check.kind === 'wishlist' ? check.code : null;
}
