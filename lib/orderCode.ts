import { customAlphabet } from "nanoid";

// No I, O, 0 or 1 — buyers read these codes off a screen and retype them.
const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const block = customAlphabet(ALPHABET, 4);

export const makeOrderCode = () => `LB-${block()}-${block()}`;
export const makeTopupCode = () => `TOP-${block()}-${block()}`;

export function normalizeCode(input: string) {
  return input.trim().toUpperCase().replace(/\s+/g, "");
}

export const CODE_PATTERN = /^LB-[A-HJ-NP-Z2-9]{4}-[A-HJ-NP-Z2-9]{4}$/;
export const TOPUP_PATTERN = /^TOP-[A-HJ-NP-Z2-9]{4}-[A-HJ-NP-Z2-9]{4}$/;
