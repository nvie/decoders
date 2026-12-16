import type { Decoder } from '~/core';
import { define } from '~/core';
import type { SizeOptions } from '~/lib/size-options';
import { sized } from '~/misc';
import { isString } from '~/lib/utils';

import { instanceOf } from './misc';
import { select } from './unions';
import { unknown } from './basics';

const url_re =
  /* #__PURE__ */
  /^[A-Za-z]{2,12}(?:[+][A-Za-z]{2,12})?:\/\/(?:[^@]*@)?[A-Za-z0-9.-]+(?::[0-9]{2,5})?(?:\/[-+~%/.,!$&'()*:;=@\w]*(?:\?[-+~%/.,!$&'()*:;=@?\w]*)?)?(?:#[^\s#]*)?$/;
//   scheme           +sub              ://      usr:pass@               :port            /path                       ?query                               #fragment
//                                                       host

/**
 * Polyfill for `URL.canParse()`, which browsers only support since late 2023.
 * The native method is a drop-in replacement for this function, once support
 * for older browsers is no longer needed.
 */
function canParseURL(s: string): boolean {
  try {
    new URL(s);
    return true;
  } catch {
    return false;
  }
}

/**
 * Accepts and returns strings.
 */
export const string: Decoder<string> = define((blob, ok, err) =>
  isString(blob) ? ok(blob) : err('Must be string'),
);

/**
 * Like `string`, but will reject the empty string or strings containing only whitespace.
 */
export const nonEmptyString: Decoder<string> = regex(/\S/, 'Must be non-empty string');

/**
 * Returns a stateless version of `regex.test()`, which always matches from the
 * start of the string.
 */
function stateless(regex: RegExp): (s: string) => boolean {
  return regex.global || regex.sticky
    ? (s) => s.search(regex) !== -1 // Always matches from start of string, even for global/sticky regexes
    : (s) => regex.test(s); // Still fastest for non-global/non-sticky regexes
}

/**
 * Accepts and returns strings that match the given regular expression.
 */
/* #__NO_SIDE_EFFECTS__ */
export function regex(regex: RegExp, msg: string): Decoder<string> {
  return string.refine(stateless(regex), msg);
}

/**
 * Accepts and returns strings that start with the given prefix.
 */
/* #__NO_SIDE_EFFECTS__ */
export function startsWith<P extends string>(prefix: P): Decoder<`${P}${string}`> {
  return string.refine(
    (s): s is `${P}${string}` => s.startsWith(prefix),
    `Must start with '${prefix}'`,
  );
}

/**
 * Accepts and returns strings that end with the given suffix.
 */
/* #__NO_SIDE_EFFECTS__ */
export function endsWith<S extends string>(suffix: S): Decoder<`${string}${S}`> {
  return string.refine(
    (s): s is `${string}${S}` => s.endsWith(suffix),
    `Must end with '${suffix}'`,
  );
}

/**
 * Accepts and returns strings that are syntactically valid email addresses.
 * (This will not mean that the email address actually exist.)
 */
export const email: Decoder<string> = /* #__PURE__ */ regex(
  // The almost perfect email regex, taken from https://emailregex.com/
  /^(?:[^<>()[\]\\.,;:\s@"]+(?:\.[^<>()[\]\\.,;:\s@"]+)*|".+")@(?:\[[0-9]{1,3}\.[0-9]{1,3}\.[0-9]{1,3}\.[0-9]{1,3}]|(?:[a-zA-Z\-0-9]+\.)+[a-zA-Z]{2,})$/,
  'Must be email',
);

/**
 * Accepts strings that are valid URLs.
 */
export const urlString: Decoder<string> = /* #__PURE__ */ string.refine(
  (s) => url_re.test(s) && canParseURL(s),
  'Must be URL',
);

/**
 * Accepts strings that are valid URLs, returns the value as a URL instance.
 */
export const url: Decoder<URL> = select(unknown, (blob) =>
  typeof blob === 'string'
    ? /* #__PURE__ */ urlString.transform((s) => new URL(s))
    : /* #__PURE__ */ instanceOf(URL).describe('Must be URL'),
);

/**
 * Accepts strings that are valid URLs, but only HTTPS ones. Returns the value
 * as a URL instance.
 */
export const httpsUrl: Decoder<URL> = /* #__PURE__ */ url.refine(
  (value) => value.protocol === 'https:',
  'Must be HTTPS URL',
);

/**
 * Accepts and returns strings that are valid identifiers in most programming
 * languages.
 */
export const identifier: Decoder<string> = regex(
  /^[a-z_][a-z0-9_]*$/i,
  'Must be valid identifier',
);

/**
 * Accepts and returns [Nano ID](https://zelark.github.io/nano-id-cc) string
 * values. By default, expects a standard 21-char nanoid, but you can
 * optionally specify different size constraints. It assumes the default nanoid
 * alphabet.
 */
/* #__NO_SIDE_EFFECTS__ */
export function nanoid(options?: SizeOptions): Decoder<string> {
  return sized(regex(/^[a-z0-9_-]+$/i, 'Must be nano ID'), options ?? { size: 21 });
}

/**
 * Accepts strings that are valid
 * [UUIDs](https://en.wikipedia.org/wiki/universally_unique_identifier)
 * (universally unique identifier).
 */
export const uuid: Decoder<string> = regex(
  // https://www.rfc-editor.org/rfc/rfc9562#section-4
  // Version 1-8 with variant 8, 9, a, or b, plus the Nil and Max UUIDs (sections 5.9, 5.10)
  /^(?:[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}|00000000-0000-0000-0000-000000000000|ffffffff-ffff-ffff-ffff-ffffffffffff)$/i,
  'Must be uuid',
);

/**
 * Like `uuid`, but only accepts
 * [UUIDv1](https://en.wikipedia.org/wiki/Universally_unique_identifier#Version_1_%28date-time_and_MAC_address%29)
 * strings.
 */
export const uuidv1: Decoder<string> =
  /* #__PURE__ */
  // https://en.wikipedia.org/wiki/Universally_unique_identifier#Version_1_(date-time_and_MAC_address)
  uuid.refine((value) => value[14] === '1', 'Must be uuidv1');

/**
 * Like `uuid`, but only accepts
 * [UUIDv4](https://en.wikipedia.org/wiki/Universally_unique_identifier#Version_4_%28random%29)
 * strings.
 */
export const uuidv4: Decoder<string> =
  /* #__PURE__ */
  // https://en.wikipedia.org/wiki/Universally_unique_identifier#Version_4_(random)
  uuid.refine((value) => value[14] === '4', 'Must be uuidv4');

function isKsuid(value: string): boolean {
  return (
    /^[0-9a-z]{27}$/i.test(value) &&
    // Base62 alphabet sorts like ASCII, so the 2^160 - 1 upper bound is a
    // string comparison
    value <= 'aWgEPTl1tmebfsQzFP4bxwgy80V'
  );
}

/**
 * Accepts and returns [KSUID](https://github.com/segmentio/ksuid) strings
 * (K-Sortable Unique IDentifier): 27 base62 chars, encoding a 160-bit value.
 * Optionally, specify a prefix the KSUID must be preceded by, e.g.
 * `ksuid({ prefix: 'msg_' })` accepts `msg_0ujtsYcgvSTl8PAuAdqWYSMnLOv`.
 */
export function ksuid(): Decoder<string>;
export function ksuid<P extends string>(options: { prefix: P }): Decoder<`${P}${string}`>;
/* #__NO_SIDE_EFFECTS__ */
export function ksuid(options?: { prefix: string }): Decoder<string> {
  const prefix = options?.prefix;
  return prefix
    ? startsWith(prefix).refine((s) => isKsuid(s.slice(prefix.length)), 'Must be ksuid')
    : string.refine(isKsuid, 'Must be ksuid');
}

/**
 * Accepts and returns strings with decimal digits only (base-10).
 * To convert these to numbers, use the `numeric` decoder.
 */
export const decimal: Decoder<string> = regex(/^[0-9]+$/, 'Must only contain digits');

/**
 * Accepts and returns strings with hexadecimal digits only (base-16).
 */
export const hexadecimal: Decoder<string> = regex(
  /^[0-9a-f]+$/i,
  'Must only contain hexadecimal digits',
);

/**
 * Accepts valid numerical strings (in base-10) and returns them as a number.
 * To only accept numerical strings and keep them as string values, use the
 * `decimal` decoder.
 */
export const numeric: Decoder<number> = /* #__PURE__ */ decimal.transform(Number);
