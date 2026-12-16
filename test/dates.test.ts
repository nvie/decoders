import { partition } from 'itertools';
import { describe, expect, test } from 'vitest';

import { date, flexDate, isoDate, isoDateString } from '~';

import { INPUTS } from './_fixtures';

describe('pure dates', () => {
  const decoder = date;
  const [okay, not_okay] = partition(
    INPUTS,
    (o) => Object.prototype.toString.call(o) === '[object Date]' && !isNaN(o as any),
  );

  test('valid', () => {
    expect(okay.length).not.toBe(0);
    for (const value of okay) {
      expect(decoder.verify(value)).toBe(value);
    }
  });

  test('accepts dates from other realms', () => {
    // A date from e.g. an iframe has a different Date.prototype
    const value = Object.setPrototypeOf(
      new Date(0),
      Object.create(Object.prototype, Object.getOwnPropertyDescriptors(Date.prototype)),
    );
    expect(value).not.toBeInstanceOf(Date);
    expect(decoder.verify(value)).toBe(value);
  });

  test('invalid', () => {
    expect(not_okay.length).not.toBe(0);
    for (const value of not_okay) {
      expect(() => decoder.verify(value)).toThrow();
    }
  });
});

describe('isoDateString', () => {
  const decoder = isoDateString;

  test('invalid', () => {
    // None of the values in INPUTS are valid ISO8601 strings
    const not_okay = INPUTS;
    for (const value of not_okay) {
      expect(() => decoder.verify(value)).toThrow();
    }
  });

  test('decodes ISO dates', () => {
    expect(decoder.verify('2020-06-22T10:57:33Z')).toEqual('2020-06-22T10:57:33Z');
    expect(decoder.verify('2020-06-22T10:57:33+02:00')).toEqual(
      '2020-06-22T10:57:33+02:00',
    );

    // Note: Feb 30 does not exist, but a new Date() constructor would "fix"
    // that, so we do consider it valid
    expect(decoder.verify('2020-02-30T10:57:33+02:00')).toEqual(
      '2020-02-30T10:57:33+02:00',
    );
  });

  test('decodes fractional seconds', () => {
    expect(decoder.verify('2020-06-22T10:57:33.1Z')).toBe('2020-06-22T10:57:33.1Z');
    expect(decoder.verify('2020-06-22T10:57:33.123Z')).toBe('2020-06-22T10:57:33.123Z');
  });

  test('decodes negative and colonless UTC offsets', () => {
    expect(decoder.verify('2020-06-22T10:57:33-05:00')).toBe('2020-06-22T10:57:33-05:00');
    expect(decoder.verify('2020-06-22T10:57:33+0200')).toBe('2020-06-22T10:57:33+0200');
  });

  test('rejects invalid dates', () => {
    // Syntactically invalid
    expect(() => decoder.verify('03/04/2000')).toThrow();
    expect(() => decoder.verify('2020-06-22T10:57:33')).toThrow();
    expect(() => decoder.verify('2020-06-22')).toThrow();
    expect(() => decoder.verify(' 2020-06-22T10:57:33Z')).toThrow('Must be ISO8601');
    expect(() => decoder.verify('2020-06-22T10:57:33Z ')).toThrow('Must be ISO8601');
    expect(() => decoder.verify('2020-06-22T10:57:33,123Z')).toThrow('Must be ISO8601');
    expect(() => decoder.verify('2020-06-22T10:57:3302:00')).toThrow('Must be ISO8601');

    // Semantically invalid (these dates don't exist)
    expect(() => decoder.verify('2020-03-32T10:57:33Z')).toThrow();
    expect(() => decoder.verify('0099-16-48T10:57:33Z')).toThrow();
  });
});

describe('isoDate', () => {
  const decoder = isoDate;

  test('invalid', () => {
    // None of the values in INPUTS are valid ISO8601 strings
    const not_okay = INPUTS;
    for (const value of not_okay) {
      expect(() => decoder.verify(value)).toThrow();
    }
  });

  test('decodes ISO dates', () => {
    expect(decoder.verify('2020-06-22T10:57:33Z')).toEqual(
      new Date('2020-06-22T10:57:33Z'),
    );
    expect(decoder.verify('2020-06-22T10:57:33+02:00')).toEqual(
      new Date('2020-06-22T08:57:33Z'),
    );

    // Note: Feb 30 does not exist, but the Date constructor "fixes" that
    expect(decoder.verify('2020-02-30T10:57:33+02:00')).toEqual(
      new Date('2020-03-01T08:57:33Z'),
    );
  });

  test('rejects invalid dates', () => {
    // Syntactically invalid
    expect(() => decoder.verify('03/04/2000')).toThrow();
    expect(() => decoder.verify('2020-06-22T10:57:33')).toThrow();
    expect(() => decoder.verify('2020-06-22')).toThrow();

    // Semantically invalid (these dates don't exist)
    expect(() => decoder.verify('2020-03-32T10:57:33Z')).toThrow();
    expect(() => decoder.verify('0099-16-48T10:57:33Z')).toThrow();
  });
});

describe('flexDate', () => {
  const decoder = flexDate;

  const [okay, not_okay] = partition(
    INPUTS,
    (o) => Object.prototype.toString.call(o) === '[object Date]' && !isNaN(o as any),
  );

  test('valid', () => {
    expect(okay.length).not.toBe(0);
    for (const value of okay) {
      expect(decoder.verify(value)).toBe(value);
    }
  });

  test('invalid', () => {
    expect(not_okay.length).not.toBe(0);
    for (const value of not_okay) {
      expect(() => decoder.verify(value)).toThrow();
    }
  });

  test('decodes ISO date strings', () => {
    expect(decoder.verify('2020-06-22T10:57:33Z')).toEqual(
      new Date('2020-06-22T10:57:33Z'),
    );
    expect(decoder.verify('2020-06-22T10:57:33+02:00')).toEqual(
      new Date('2020-06-22T08:57:33Z'),
    );

    // Note: Feb 30 does not exist, but the Date constructor "fixes" that
    expect(decoder.verify('2020-02-30T10:57:33+02:00')).toEqual(
      new Date('2020-03-01T08:57:33Z'),
    );
  });

  test('decodes Date instances', () => {
    expect(decoder.verify(new Date('2020-06-22T10:57:33Z'))).toEqual(
      new Date('2020-06-22T10:57:33Z'),
    );
    expect(decoder.verify(new Date('2020-06-22T10:57:33+02:00'))).toEqual(
      new Date('2020-06-22T08:57:33Z'),
    );

    // Note: Feb 30 does not exist, but the Date constructor "fixes" that
    expect(decoder.verify(new Date('2020-02-30T10:57:33+02:00'))).toEqual(
      new Date('2020-03-01T08:57:33Z'),
    );
  });

  test('rejects semantically invalid values', () => {
    expect(() => decoder.verify(new Date(NaN))).toThrow('Must be a Date or date string');

    // Syntactically invalid
    expect(() => decoder.verify(new Error())).toThrow('Must be a Date or date string');
    expect(() => decoder.verify('03/04/2000')).toThrow('Must be ISO8601 format');
    expect(() => decoder.verify('2020-06-22T10:57:33')).toThrow('Must be ISO8601 format');
    expect(() => decoder.verify('2020-06-22')).toThrow('Must be ISO8601 format');

    // Semantically invalid (these dates don't exist)
    expect(() => decoder.verify('2020-03-32T10:57:33Z')).toThrow(
      'Must be valid date/time value',
    );
    expect(() => decoder.verify('0099-16-48T10:57:33Z')).toThrow(
      'Must be valid date/time value',
    );
  });
});
