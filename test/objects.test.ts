import { describe, expect, test } from 'vitest';

import type { Decoder } from '~';
import {
  always,
  boolean,
  decimal,
  exact,
  formatInline,
  inexact,
  mapping,
  nullable,
  number,
  object,
  optional,
  pojo,
  record,
  regex,
  string,
  unknown,
} from '~';

describe('objects', () => {
  test('decodes objects and fields', () => {
    const decoder = object({
      id: number,
      name: string,
    });

    expect(decoder.verify({ id: 1, name: 'test' })).toEqual({
      id: 1,
      name: 'test',
    });

    // Unexpected extra keys are just ignored
    expect(decoder.verify({ id: 1, name: 'test', extra: 'abundance' })).toEqual({
      id: 1,
      name: 'test',
    });
  });

  test('empty objects', () => {
    const decoder = object({});
    expect(decoder.verify({ id: 1, name: 'test' })).toEqual({});
    expect(decoder.verify({})).toEqual({});
  });

  test('decodes objects and fields (ignore unknown fields)', () => {
    // Unexpected extra keys are ignored
    const decoder = object({
      id: number,
      name: string,
      extra: optional(string),
    });

    expect(decoder.verify({ id: 1, name: 'test' })).toEqual({
      id: 1,
      name: 'test',
    });
    expect(decoder.verify({ id: 1, name: 'test', extra: 'foo' })).toEqual({
      id: 1,
      name: 'test',
      extra: 'foo',
    });
  });

  test('objects with optional fields will be implicit-undefined', () => {
    const defaults = {
      extra: 'default',
    };

    const decoder = object({
      id: number,
      name: string,
      extra: optional(string),
    });

    expect({
      ...defaults,
      ...decoder.verify({ id: 1, name: 'test' }),
    }).toEqual({
      id: 1,
      name: 'test',
      extra: 'default',
    });
  });

  test('reports all errors at once', () => {
    const decoder = object({
      id: number,
      name: string,
      extra: optional(string),
    });

    // All good (no missing/decoding errors)
    expect(() => decoder.verify({ id: 1, name: 'valid' })).not.toThrow('Must be string');
    expect(() => decoder.verify({ id: 1, name: 'valid' })).not.toThrow('Missing key');
    expect(() => decoder.verify({ id: 1, name: 'valid', extra: undefined })).not.toThrow(
      'Must be string',
    );
    expect(() => decoder.verify({ id: 1, name: 'valid', extra: undefined })).not.toThrow(
      'Missing key',
    );

    // Test missing key errors
    expect(() => decoder.verify({ name: 'valid' })).toThrow("Missing key: 'id'");
    expect(() => decoder.verify({ name: 'valid' })).not.toThrow('Must be string');
    expect(() => decoder.verify({ name: 'valid', extra: undefined })).toThrow(
      "Missing key: 'id'",
    );
    expect(() => decoder.verify({ name: 'valid', extra: undefined })).not.toThrow(
      'Must be string',
    );
    expect(() => decoder.verify({ extra: 'valid' })).toThrow(
      "Missing keys: 'id', 'name'",
    );
    expect(() => decoder.verify({ extra: 'valid' })).not.toThrow('Must be string');
    expect(() => decoder.verify({ name: undefined, extra: 'valid' })).toThrow(
      "Missing keys: 'id', 'name'",
    );
    expect(() => decoder.verify({ name: undefined, extra: 'valid' })).not.toThrow(
      'Must be string',
    );

    // Now test that both errors are part of the same error!
    expect(() => decoder.verify({ name: 42 })).toThrow('Must be string');
    expect(() => decoder.verify({ name: 42 })).toThrow("Missing key: 'id'");

    // Both of these messages are part of the same error!
    expect(() => decoder.verify({ extra: 42 })).toThrow('Must be string');

    // More than one error
    expect(() => decoder.verify({ name: 42, id: 'hi' })).toThrow();
  });

  test('errors on non-objects', () => {
    const decoder = object({ id: string });

    expect(decoder.decode('foo').ok).toBe(false);
    expect(decoder.decode(3.14).ok).toBe(false);
    expect(decoder.decode([]).ok).toBe(false);
    expect(decoder.decode(undefined).ok).toBe(false);
    expect(decoder.decode(NaN).ok).toBe(false);
    expect(decoder.decode({ foo: [1, 2, 3] }).ok).toBe(false); // Missing key "id"
    expect(decoder.decode({ id: 3 }).ok).toBe(false); // Invalid field value for "id"
  });
});

describe('exact objects', () => {
  test('decodes objects and fields', () => {
    const decoder = exact({ id: number, name: string });
    expect(decoder.verify({ id: 1, name: 'test' })).toEqual({
      id: 1,
      name: 'test',
    });
  });

  test('fails on superfluous keys', () => {
    const decoder = exact({ id: number, name: string });
    expect(() =>
      decoder.verify({
        id: 1,
        name: 'test',
        superfluous: 'abundance',
        more: 'yo',
      }),
    ).toThrow("Unexpected extra keys: 'superfluous', 'more'");
  });

  test('fails on superfluous keys that are explicitly undefined', () => {
    const decoder = exact({ id: number });
    expect(() => decoder.verify({ id: 1, extra: undefined })).toThrow(
      "Unexpected extra keys: 'extra'",
    );
  });

  test('retains extra hardcoded fields', () => {
    const decoder = exact({
      id: number,
      name: string,
      extra: always('extra'),
    });
    expect(decoder.verify({ id: 1, name: 'test' })).toEqual({
      id: 1,
      name: 'test',
      extra: 'extra',
    });
    expect(decoder.verify({ id: 1, name: 'test', extra: 42 })).toEqual({
      id: 1,
      name: 'test',
      extra: 'extra',
    });
    expect(() =>
      decoder.verify({ id: 1, name: 'test', superfluous: 'abundance' }),
    ).toThrow("Unexpected extra keys: 'superfluous'");
    expect(() =>
      decoder.verify({ id: 1, name: 'test', extra: 42, superfluous: 'abundance' }),
    ).toThrow("Unexpected extra keys: 'superfluous'");
  });

  test('empty objects', () => {
    const decoder = exact({});
    expect(() => decoder.verify({ id: 1, name: 'test' })).toThrow();
    expect(decoder.verify({})).toEqual({});
  });

  test('errors on non-objects', () => {
    const decoder = exact({ id: string });

    expect(decoder.decode('foo').ok).toBe(false);
    expect(decoder.decode(3.14).ok).toBe(false);
    expect(decoder.decode([]).ok).toBe(false);
    expect(decoder.decode(undefined).ok).toBe(false);
    expect(decoder.decode(NaN).ok).toBe(false);
    expect(decoder.decode({ foo: [1, 2, 3] }).ok).toBe(false); // Missing key "id"
    expect(decoder.decode({ id: 3 }).ok).toBe(false); // Invalid field value for "id"
  });

  test('accepts missing fields if optional', () => {
    const decoder = exact({
      name: string,
      age: optional(number),
    });

    expect(decoder.value({ name: 'test', age: 42 })).toEqual({ name: 'test', age: 42 });
    expect(decoder.value({ name: 'test', age: 42 })).toEqual({ name: 'test', age: 42 });
    expect(decoder.value({ name: 'test' })).toEqual({ name: 'test' });
    expect(decoder.value({ name: 'test' })).toEqual({ name: 'test', age: undefined });
  });

  test('exact objects with optional fields will be implicit-undefined', () => {
    const defaults = {
      extra: 'default',
    };

    const decoder = exact({
      id: number,
      name: string,
      extra: optional(string),
    });

    expect({
      ...defaults,
      ...decoder.verify({ id: 1, name: 'test' }),
    }).toEqual({
      id: 1,
      name: 'test',
      extra: 'default',
    });
  });
});

describe('inexact objects', () => {
  test('decodes objects and fields', () => {
    const decoder = inexact({ id: number, name: string });
    expect(decoder.verify({ id: 1, name: 'test' })).toEqual({
      id: 1,
      name: 'test',
    });

    // Extra properties will be retained, but "unknown"
    expect(decoder.verify({ id: 1, name: 'test', extra1: 123, extra2: 'hey' })).toEqual({
      id: 1,
      name: 'test',
      extra1: 123,
      extra2: 'hey',
    });
  });

  test('retains extra hardcoded fields', () => {
    const decoder = inexact({ id: number, name: string, extra: always('extra') });
    expect(decoder.verify({ id: 1, name: 'test', extra: 42 })).toEqual({
      id: 1,
      name: 'test',
      extra: 'extra',
    });
    expect(decoder.verify({ id: 1, name: 'test' })).toEqual({
      id: 1,
      name: 'test',
      extra: 'extra',
    });

    // Extra properties will be retained, but "unknown"
    expect(decoder.verify({ id: 1, name: 'test', extra1: 123, extra2: 'hey' })).toEqual({
      id: 1,
      name: 'test',
      extra: 'extra',
      extra1: 123,
      extra2: 'hey',
    });
  });

  test('known fields that decode to undefined do not leak the raw input', () => {
    const decoder = inexact({ secret: string.transform(() => undefined) });
    expect(Object.keys(decoder.verify({ secret: 'xyz', foo: 1 }))).toEqual(['foo']);
  });

  test('empty objects', () => {
    const decoder = inexact({});
    expect(decoder.verify({ id: 1, name: 'test' })).toEqual({ id: 1, name: 'test' });
    expect(decoder.verify({})).toEqual({});
  });

  test('errors on non-objects', () => {
    const decoder = inexact({ id: string });

    expect(decoder.decode('foo').ok).toBe(false);
    expect(decoder.decode(3.14).ok).toBe(false);
    expect(decoder.decode([]).ok).toBe(false);
    expect(decoder.decode(undefined).ok).toBe(false);
    expect(decoder.decode(NaN).ok).toBe(false);
    expect(decoder.decode({ foo: [1, 2, 3] }).ok).toBe(false); // Missing key "id"
    expect(decoder.decode({ id: 3 }).ok).toBe(false); // Invalid field value for "id"
  });

  test('inexact objects with optional fields will be implicit-undefined', () => {
    const defaults = {
      foo: 'default',
      bar: 'default',
    };

    const decoder = inexact({
      foo: optional(string),
    });

    expect({
      ...defaults,
      ...decoder.verify({ foo: undefined, bar: undefined }),
    }).toEqual({
      foo: 'default', // 'foo' is known and allowed-optional, so this will be implicit-undefined
      bar: undefined, // 'bar' is ignored so the explicit-undefined will override here
    });
  });
});

describe('pojo', () => {
  test('decodes objects and fields', () => {
    const decoder = pojo;
    expect(decoder.verify({})).toEqual({});
    expect(decoder.verify({ a: 1 })).toEqual({ a: 1 });

    // Objects without a prototype are fine too
    const bare = Object.create(null);
    expect(decoder.verify(bare)).toBe(bare);

    // Not
    expect(() => decoder.verify(null)).toThrow();
    expect(() => decoder.verify(42)).toThrow();
  });
});

describe('objects w/ circular refs', () => {
  // Take any decoder and pass in some self-referential object
  const value = { foo: 42 };
  const self = value;
  (value as any).self = self;

  test('valid', () => {
    expect(object({ foo: number }).verify(value)).toEqual({ foo: 42 });
    expect(object({ foo: number, self: unknown }).verify(value)).toEqual({
      foo: 42,
      self,
    });
    expect(object({ foo: number, self: pojo }).verify(value)).toEqual({
      foo: 42,
      self,
    });
    expect(object({ foo: number, self: object({ foo: number }) }).verify(value)).toEqual({
      foo: 42,
      self: { foo: 42 },
    });
    expect(
      object({
        foo: number,
        self: object({
          foo: number,
          self: object({ self: object({ foo: number }) }),
        }),
      }).verify(value),
    ).toEqual({
      foo: 42,
      self: {
        foo: 42,
        self: {
          self: {
            foo: 42,
          },
        },
      },
    });
  });

  test('invalid', () => {
    expect(object({ foo: string }).decode(value).ok).toBe(false);
    expect(object({ foo: string, self: unknown }).decode(value).ok).toBe(false);
    expect(object({ foo: string, self: pojo }).decode(value).ok).toBe(false);
    expect(object({ foo: number, self: object({ foo: string }) }).decode(value).ok).toBe(
      false,
    );
    expect(
      object({
        foo: number,
        self: object({
          foo: number,
          self: object({ self: object({ foo: string }) }),
        }),
      }).decode(value).ok,
    ).toBe(false);
  });
});

describe('arrays are not objects', () => {
  const decoder1 = object({});
  const decoder2 = object({
    opt: optional(string),
  });

  test('valid', () => {
    expect(decoder1.verify({ what: 'ever' })).toEqual({});
    expect(decoder2.verify({ what: 'ever' })).toEqual({});
  });

  test('invalid (basic types)', () => {
    expect(() => decoder1.verify([])).toThrow('Must be an object');
    expect(() => decoder2.verify([])).toThrow('Must be an object');
    expect(() => decoder1.verify('an string')).toThrow('Must be an object');
    expect(() => decoder2.verify('an string')).toThrow('Must be an object');
  });

  test('invalid (custom classes)', () => {
    expect(() => decoder1.verify(new String())).toThrow('Must be an object');
    expect(() => decoder2.verify(new String())).toThrow('Must be an object');
    expect(() => decoder1.verify(new Error('foo'))).toThrow('Must be an object');
    expect(() => decoder2.verify(new Error('foo'))).toThrow('Must be an object');
    expect(() => decoder1.verify(new Date())).toThrow('Must be an object');
    expect(() => decoder2.verify(new Date())).toThrow('Must be an object');
  });
});

describe('mapping', () => {
  const decoder = mapping(object({ name: string }));

  test('valid', () => {
    const input = {
      '18': { name: 'foo' },
      '23': { name: 'bar' },
      key: { name: 'value' },
    };
    const output = new Map([
      ['18', { name: 'foo' }],
      ['23', { name: 'bar' }],
      ['key', { name: 'value' }],
    ]);
    expect(decoder.verify(input)).toEqual(output);
  });

  test('invalid', () => {
    expect(() => decoder.verify('foo')).toThrow('Must be an object');
    expect(() => decoder.verify({ foo: 1 })).toThrow('Must be an object');
    expect(() => decoder.verify({ foo: {} })).toThrow("Missing key: 'name'");
    expect(() =>
      decoder.verify({
        '124': { invalid: true },
        '125': { name: 'bar' },
      }),
    ).toThrow("Missing key: 'name'");

    // More than one error
    expect(() => decoder.verify({ foo: 42, bar: 42 })).toThrow();
  });
});

// Single-argument form of record() only specifies value type
describe('record', () => {
  const decoder = record(object({ name: string }));

  test('valid', () => {
    const input = {
      '18': { name: 'foo' },
      '23': { name: 'bar' },
      key: { name: 'value' },
    };
    expect(decoder.verify(input)).toEqual(input);
  });

  test('invalid', () => {
    expect(() => decoder.verify('foo')).toThrow('Must be an object');
    expect(() => decoder.verify({ foo: 1 })).toThrow('Must be an object');
    expect(() => decoder.verify({ foo: {} })).toThrow("Missing key: 'name'");
    expect(() =>
      decoder.verify({
        '124': { invalid: true },
        '125': { name: 'bar' },
      }),
    ).toThrow("Missing key: 'name'");
  });

  test('reports at most 3 errors', () => {
    const result = record(number).decode({
      a: 1,
      b: 'x',
      c: 'x',
      d: 'x',
      e: 'x',
      f: 'x',
      g: 'x',
      h: 'x',
    });
    if (result.ok) throw new Error('Expected decoding to fail');
    expect(formatInline(result.error)).toEqual(
      [
        '{',
        '  "a": 1,',
        '  "b": "x",',
        '       ^^^ Must be number',
        '  "c": "x",',
        '       ^^^ Must be number',
        '  "d": "x",',
        '       ^^^ Must be number',
        '  "e": "x",',
        '  "f": "x",',
        '  "g": "x",',
        '  "h": "x",',
        '}',
      ].join('\n'),
    );
  });
});

// Two-argument form of record() specifies keys and value types
describe('record with key validation', () => {
  const decoder = record(decimal, boolean);

  test('valid', () => {
    const input = { '1': false, '2': true };
    expect(decoder.verify(input)).toEqual(input);
  });

  test('valid (another example)', () => {
    const key = regex(/^a+$/, "Must be all a's");
    const decoder = record(key, boolean);
    expect(decoder.verify({ a: true })).toEqual({ a: true });
    expect(decoder.verify({ aa: true })).toEqual({ aa: true });
    expect(decoder.verify({ aaaaa: true })).toEqual({ aaaaa: true });
    expect(() => decoder.verify({ abc: true })).toThrow(
      "Invalid key 'abc': Must be all a's",
    );
  });

  test('valid (another example with key transformations)', () => {
    const key = regex(/^a+$/, "Must be all a's");
    const decoder = record(
      key.transform(() => 'a'),
      boolean,
    );
    expect(decoder.verify({ a: true })).toEqual({ a: true });
    expect(decoder.verify({ a: true, aa: false })).toEqual({ a: false });
    expect(() => decoder.verify({ a: true, 1: false })).toThrow(
      "Invalid key '1': Must be all a's",
    );
  });

  test('invalid', () => {
    expect(() => decoder.verify('foo')).toThrow('Must be an object');
    expect(() => decoder.verify({ 13: 1 })).toThrow('Must be boolean');
    expect(() => decoder.verify({ 42: {} })).toThrow('Must be boolean');
    expect(() => decoder.verify({ x: true })).toThrow(
      "Invalid key 'x': Must only contain digits",
    );
    expect(() => decoder.verify({ '': true })).toThrow(
      "Invalid key '': Must only contain digits",
    );
  });
});

// A `__proto__` key is an ordinary string key as far as JSON is concerned, but
// assigning it with `obj[key] = value` would reassign the prototype instead of
// adding an own property. These inputs must be built with JSON.parse: an object
// literal `{ __proto__: ... }` sets the prototype at parse time.
describe('__proto__ keys', () => {
  // Build these with JSON.parse: in an object literal, `__proto__` sets the
  // prototype rather than defining a key.
  const payload = () => JSON.parse('{"safe": 1, "__proto__": {"isAdmin": true}}');

  test('object() ignores it, like any other unknown key', () => {
    const rv = object({ safe: number }).verify(payload());
    expect(Object.keys(rv)).toEqual(['safe']);
    expect(Object.getPrototypeOf(rv)).toBe(Object.prototype);
    expect((rv as Record<string, unknown>).isAdmin).toBeUndefined();
  });

  test('exact() rejects it as a disallowed key, not merely an extra one', () => {
    expect(() => exact({ safe: number }).verify(payload())).toThrow('Unsafe key');

    // ...while genuinely unknown keys keep their own message
    expect(() => exact({ safe: number }).verify({ safe: 1, other: 2 })).toThrow(
      "Unexpected extra keys: 'other'",
    );
  });

  test('inexact() rejects it instead of passing it through', () => {
    expect(() => inexact({ safe: number }).verify(payload())).toThrow('Unsafe key');
  });

  test('record() rejects it', () => {
    expect(() => record(unknown).verify(payload())).toThrow('Unsafe key');
  });

  test('mapping() rejects it too, being built on record()', () => {
    expect(() => mapping(unknown).verify(payload())).toThrow('Unsafe key');
  });

  test.each([
    ['exact', exact({ safe: number })],
    ['inexact', inexact({ safe: number })],
    ['record', record(unknown)],
  ])('%s() reports the error on the offending field', (_, decoder) => {
    const result = decoder.decode(payload());
    if (result.ok) throw new Error('Expected decoding to fail');
    expect(formatInline(result.error)).toBe(
      [
        '{',
        '  "safe": 1,',
        '  "__proto__": {',
        '    "isAdmin": true,',
        '  },',
        '               ^ Unsafe key',
        '}',
      ].join('\n'),
    );
  });

  test('declaring one in the definition is refused outright', () => {
    expect(() => object({ ['__proto__']: number })).toThrow('Unsafe key');
    expect(() => exact({ ['__proto__']: number })).toThrow('Unsafe key');
    expect(() => inexact({ ['__proto__']: number })).toThrow('Unsafe key');
  });

  test('the global Object.prototype is never touched', () => {
    object({ safe: number }).verify(payload());
    expect(() => record(unknown).verify(payload())).toThrow();
    expect(() => inexact({ safe: number }).verify(payload())).toThrow();
    expect(({} as Record<string, unknown>).isAdmin).toBeUndefined();
  });
});

type ObjectLike = (
  decoders: Record<string, Decoder<unknown>>,
) => Decoder<Record<string, unknown>>;

const objectLikes: [string, ObjectLike][] = [
  ['object', object],
  ['exact', exact],
  ['inexact', inexact],
];

describe.each(objectLikes)('missing keys in %s()', (_, objectLike) => {
  function errorOf(decoder: Decoder<unknown>, input: unknown): string {
    const result = decoder.decode(input);
    if (result.ok) throw new Error('Expected decoding to fail');
    return formatInline(result.error);
  }

  test('absent key, rejected undefined → missing key', () => {
    const decoder = objectLike({ id: number });
    expect(errorOf(decoder, {})).toBe("{}\n^^ Missing key: 'id'");
  });

  test('explicit undefined, rejected undefined → missing key (not an inline error)', () => {
    const decoder = objectLike({ id: number });
    expect(errorOf(decoder, { id: undefined })).toBe(
      '{\n  "id": undefined,\n}\n^ Missing key: \'id\'',
    );
  });

  test('absent key or explicit undefined, accepted undefined → not missing', () => {
    const decoder = objectLike({ a: optional(string), b: unknown, c: always(42) });
    expect(decoder.verify({})).toEqual({ c: 42 });
    expect(Object.keys(decoder.verify({}))).toEqual(['c']);
    expect(decoder.verify({ a: undefined, b: undefined })).toEqual({ c: 42 });
  });

  test('absent key, undefined replaced by a default → not missing', () => {
    const decoder = objectLike({ a: optional(string, 'default') });
    expect(decoder.verify({})).toEqual({ a: 'default' });
  });

  test('present but invalid value → inline error only, not missing', () => {
    const decoder = objectLike({ id: number });
    expect(errorOf(decoder, { id: 'x' })).toBe(
      '{\n  "id": "x",\n        ^^^ Must be number\n}',
    );
  });

  test('accepted null → retained', () => {
    const decoder = objectLike({ a: nullable(string) });
    expect(decoder.verify({ a: null })).toEqual({ a: null });
  });

  test('rejected null → inline error, not missing', () => {
    const decoder = objectLike({ id: number });
    expect(errorOf(decoder, { id: null })).toBe(
      '{\n  "id": null,\n        ^^^^ Must be number\n}',
    );
  });

  test('inline errors and missing keys are reported together', () => {
    const decoder = objectLike({ id: number, name: string });
    expect(errorOf(decoder, { name: 42 })).toBe(
      '{\n  "name": 42,\n          ^^ Must be string\n}\n^ Missing key: \'id\'',
    );
  });

  test('missing keys are listed in definition order', () => {
    const decoder = objectLike({ id: number, name: string });
    expect(errorOf(decoder, {})).toBe("{}\n^^ Missing keys: 'id', 'name'");

    // Explicit undefineds don't affect the order
    expect(errorOf(decoder, { id: undefined })).toBe(
      "{\n  \"id\": undefined,\n}\n^ Missing keys: 'id', 'name'",
    );
  });

  describe('keys that also exist on Object.prototype', () => {
    test('an inherited value is read as if it were present', () => {
      // Known quirk: values are read with `plainObj[key]`, which includes
      // inherited properties, so an absent `toString` key decodes as
      // `Object.prototype.toString`
      const decoder = objectLike({ toString: unknown });
      expect(decoder.verify({}).toString).toBe(Object.prototype.toString);
      expect(() => objectLike({ toString: optional(string) }).verify({})).toThrow(
        'Must be string',
      );
    });

    test('a rejected inherited value is an inline error, not a missing key', () => {
      const decoder = objectLike({ toString: string });
      expect(errorOf(decoder, {})).not.toContain('Missing key');
      expect(errorOf(decoder, {})).toContain('Must be string');
    });
  });
});
