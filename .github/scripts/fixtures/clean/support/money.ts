import { Decimal } from 'decimal.js';
declare const brand: unique symbol;
export type Money = Decimal & { readonly [brand]: true };
export const money = (v: string): Money => new Decimal(v) as Money; // casts are fine in support/
