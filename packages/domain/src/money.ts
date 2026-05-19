import { Decimal } from "decimal.js";

Decimal.set({
  precision: 28,
  rounding: Decimal.ROUND_HALF_UP
});

export const ZERO = new Decimal(0);

export function decimal(value: Decimal.Value): Decimal {
  return new Decimal(value || 0);
}

export function money(value: Decimal.Value): string {
  return decimal(value).toDecimalPlaces(2).toFixed(2);
}

export function quantity(value: Decimal.Value): string {
  return decimal(value).toDecimalPlaces(4).toFixed(4);
}

export function eqMoney(a: Decimal.Value, b: Decimal.Value): boolean {
  return decimal(a).toDecimalPlaces(2).equals(decimal(b).toDecimalPlaces(2));
}

export function add(values: Decimal.Value[]): string {
  return money(values.reduce<Decimal>((sum, value) => sum.plus(decimal(value)), ZERO));
}

export function isPositive(value: Decimal.Value): boolean {
  return decimal(value).greaterThan(0);
}

export function isZero(value: Decimal.Value): boolean {
  return decimal(value).toDecimalPlaces(2).equals(0);
}
