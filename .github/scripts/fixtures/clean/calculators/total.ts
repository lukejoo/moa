import { v5 as uuidv5 } from "uuid";
import type { Money } from '../support/money.ts';
export * as moneyHelpers from "../support/money.ts";
export { uuidv5 as makeId };
export const KINDS = ["income", "expense"] as const;
// Not a cast: "treat this as Money" is prose in a comment.
/* new Date() and Math.random() in a block comment are fine too. */
export const note = "paid as agreed, process.env untouched";
export const label = (m: Money) => `total as ${String(m)} via Date.now`;
import Decimal, { Decimal as D } from "decimal.js";
import Temporal, * as temporal from "temporal-polyfill";
export { Decimal, D, Temporal, temporal };
export const paid = "paid from 'cash'";
export const literal = `${`Date.now`} and ${"Math.random"}`;
export const doc = "use import 'fs' or require('pg') here";
