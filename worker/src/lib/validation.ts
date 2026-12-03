/**
 * Minimal declarative validator that reproduces what the NestJS backend did with
 * class-validator + ValidationPipe({ whitelist, forbidNonWhitelisted, transform }):
 *
 * - same default messages ("x must be a string", "x must be one of the following values: …"),
 * - custom messages where the original DTO defined them,
 * - nested paths prefixed as "sender.<message>",
 * - unknown properties rejected with "property x should not exist",
 * - every failed rule of a property reported, not just the first,
 * - optional properties skipped when null or undefined.
 *
 * Failures are thrown as a 400 with `details`, rendered by the error handler.
 */
import { validationError } from './errors';

type Check = (value: unknown, prop: string) => string | null;

export interface FieldSpec {
  optional?: boolean;
  /** Runs before the checks (class-transformer @Type(() => Number)). */
  toNumber?: boolean;
  checks: Check[];
  nested?: Schema;
}
export type Schema = Record<string, FieldSpec>;

const isStr = (v: unknown): v is string => typeof v === 'string';
const isNum = (v: unknown): v is number => typeof v === 'number';

export const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
// Practical subset of validator.js isEmail (local@domain.tld, no spaces).
const EMAIL_RE = /^[a-z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)*\.[a-z]{2,}$/i;

export const v = {
  isDefined: (): Check => (val, p) =>
    val === null || val === undefined ? `${p} should not be null or undefined` : null,
  isString: (msg?: string): Check => (val, p) => (isStr(val) ? null : (msg ?? `${p} must be a string`)),
  minLength: (n: number, msg?: string): Check => (val, p) =>
    isStr(val) && val.length >= n ? null : (msg ?? `${p} must be longer than or equal to ${n} characters`),
  maxLength: (n: number, msg?: string): Check => (val, p) =>
    isStr(val) && val.length <= n ? null : (msg ?? `${p} must be shorter than or equal to ${n} characters`),
  matches: (re: RegExp, msg?: string): Check => (val, p) =>
    isStr(val) && re.test(val) ? null : (msg ?? `${p} must match ${re} regular expression`),
  isEmail: (msg?: string): Check => (val, p) =>
    isStr(val) && val.length <= 254 && EMAIL_RE.test(val) ? null : (msg ?? `${p} must be an email`),
  isIn: (list: readonly unknown[], msg?: string): Check => (val, p) =>
    list.includes(val) ? null : (msg ?? `${p} must be one of the following values: ${list.join(', ')}`),
  isNumber: (opts: { maxDecimalPlaces?: number } = {}, msg?: string): Check => (val, p) => {
    const fail = msg ?? `${p} must be a number conforming to the specified constraints`;
    if (!isNum(val) || !Number.isFinite(val)) return fail;
    if (opts.maxDecimalPlaces !== undefined) {
      const decimals = (String(val).split('.')[1] ?? '').length;
      if (decimals > opts.maxDecimalPlaces) return fail;
    }
    return null;
  },
  isInt: (msg?: string): Check => (val, p) =>
    isNum(val) && Number.isInteger(val) ? null : (msg ?? `${p} must be an integer number`),
  min: (n: number, msg?: string): Check => (val, p) =>
    isNum(val) && val >= n ? null : (msg ?? `${p} must not be less than ${n}`),
  max: (n: number, msg?: string): Check => (val, p) =>
    isNum(val) && val <= n ? null : (msg ?? `${p} must not be greater than ${n}`),
  isBoolean: (msg?: string): Check => (val, p) =>
    typeof val === 'boolean' ? null : (msg ?? `${p} must be a boolean value`),
  isArray: (msg?: string): Check => (val, p) => (Array.isArray(val) ? null : (msg ?? `${p} must be an array`)),
  arrayMinSize: (n: number): Check => (val, p) =>
    Array.isArray(val) && val.length >= n ? null : `${p} must contain at least ${n} elements`,
  arrayMaxSize: (n: number): Check => (val, p) =>
    Array.isArray(val) && val.length <= n ? null : `${p} must contain no more than ${n} elements`,
  eachUuid: (): Check => (val, p) =>
    Array.isArray(val) && val.every((x) => isStr(x) && UUID_RE.test(x)) ? null : `each value in ${p} must be a UUID`,
};

const isPlainObject = (x: unknown): x is Record<string, unknown> =>
  typeof x === 'object' && x !== null && !Array.isArray(x);

function collect(schema: Schema, input: Record<string, unknown>, prefix: string, out: string[]) {
  const pre = (m: string) => (prefix ? `${prefix}.${m}` : m);
  const result: Record<string, unknown> = {};

  for (const key of Object.keys(input)) {
    if (!(key in schema)) out.push(pre(`property ${key} should not exist`));
  }

  for (const [key, spec] of Object.entries(schema)) {
    let value = input[key];
    if (spec.toNumber && value !== undefined && value !== null) value = Number(value);
    if (spec.optional && (value === undefined || value === null)) continue;

    for (const check of spec.checks) {
      const msg = check(value, key);
      if (msg) out.push(pre(msg));
    }
    // class-validator skips nested validation for undefined (isDefined reports it instead).
    if (spec.nested && value !== undefined) {
      if (isPlainObject(value)) {
        value = collect(spec.nested, value, prefix ? `${prefix}.${key}` : key, out);
      } else {
        out.push(pre(`nested property ${key} must be either object or array`));
      }
    }
    result[key] = value;
  }
  return result;
}

/** Validates and returns only the whitelisted (and converted) properties. */
export function validate<T>(schema: Schema, input: unknown): T {
  const out: string[] = [];
  if (!isPlainObject(input)) {
    throw validationError(['El cuerpo de la solicitud debe ser un objeto JSON.']);
  }
  const data = collect(schema, input, '', out);
  if (out.length) throw validationError(out);
  return data as T;
}
