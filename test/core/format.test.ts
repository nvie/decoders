import { describe, expect, test } from 'vitest';

import { array, number, object, string } from '~';
import { __annotate, annotate, formatAsIssues, formatInline, formatShort } from '~/core';

const whitespace_re = /^\s*$/;

export function dedent(value: string): string {
  const lines = value.split('\n');
  if (lines.length > 0 && whitespace_re.test(lines[0])) {
    lines.shift();
  }
  if (lines.length > 0 && whitespace_re.test(lines[lines.length - 1])) {
    lines.pop();
  }
  const level = Math.min(...lines.filter((s) => !!s).map((s) => s.search(/\S/)));
  const dedented = lines.map((value) => (value ? value.substring(level) : ''));
  return dedented.join('\n');
}

class DefinitelyNotADate {
  getMonth() {}
}

function checkInline(input: unknown, expected: string) {
  expect(formatInline(annotate(input))).toEqual(dedent(expected));
}

describe('formatInline', () => {
  test('serializes scalar values', () => {
    checkInline(undefined, 'undefined');
    checkInline(null, 'null');
    checkInline(1234, '1234');
    checkInline(true, 'true');
    checkInline('foo', '"foo"');
    checkInline(Symbol('foo'), 'Symbol(foo)');
    checkInline(
      ['foo', 123],
      `
      [
        "foo",
        123,
      ]`,
    );
  });

  test('serializes functions', () => {
    checkInline(function () {}, '<function>');
    checkInline(() => {}, '<function>');
  });

  test('serializes annotated primitives', () => {
    checkInline(
      annotate(123, 'a number'),
      `
        123
        ^^^ a number
      `,
    );
    checkInline(
      annotate(true, 'not false'),
      `
        true
        ^^^^ not false
      `,
    );
    checkInline(
      annotate('foo', 'This is a foo'),
      `
        "foo"
        ^^^^^ This is a foo
      `,
    );
    checkInline(
      annotate(new Date(Date.UTC(2017, 11, 25)), 'Merry X-mas!'),
      `
        new Date('2017-12-25T00:00:00.000Z')
        ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^ Merry X-mas!
      `,
    );
    checkInline(
      annotate(new Date('not a date'), 'Nope'),
      `
        (Invalid Date)
        ^^^^^^^^^^^^^^ Nope
      `,
    );
    checkInline(
      annotate(new DefinitelyNotADate(), 'Nope'),
      `
        (unserializable)
        ^^^^^^^^^^^^^^^^ Nope
      `,
    );
    checkInline(
      annotate([], 'must not be empty'),
      `
        []
        ^^ must not be empty
      `,
    );
    checkInline(
      annotate({}, 'must not be empty'),
      `
        {}
        ^^ must not be empty
      `,
    );
    checkInline(
      annotate(() => {}, 'xxx'),
      `
        <function>
        ^^^^^^^^^^ xxx
      `,
    );
  });

  test('serializes w/ cyclical refs', () => {
    const value = {}; // just a dummy ref

    // Construct a fake circular ref by modifying the seen set directly
    const seen = new WeakSet();
    seen.add(value);
    checkInline(
      __annotate(value, 'xxx', seen),
      `
        <circular ref>
        ^^^^^^^^^^^^^^ xxx
      `,
    );
  });

  test('serializes w/ Promises', () => {
    checkInline(
      annotate(new Promise(() => void 0), 'xxx'),
      `
        <Promise>
        ^^^^^^^^^ xxx
      `,
    );
  });

  test('serializes w/ bigints', () => {
    checkInline(
      annotate(2643923467934223980832n, 'xxx'),
      `
        2643923467934223980832n
        ^^^^^^^^^^^^^^^^^^^^^^^ xxx
      `,
    );
  });

  test('serializes w/ unknown values', () => {
    checkInline(
      annotate(new Error('oops'), 'xxx'),
      `
        <Error>
        ^^^^^^^ xxx
      `,
    );

    checkInline(
      annotate(/a regular expression/, 'xxx'),
      `
        <RegExp>
        ^^^^^^^^ xxx
      `,
    );

    checkInline(
      annotate(new TextEncoder(), 'xxx'),
      `
        <TextEncoder>
        ^^^^^^^^^^^^^ xxx
      `,
    );
  });

  test('cannot format custom objects out of the box', () => {
    checkInline(
      annotate(Number.NEGATIVE_INFINITY, 'Not finite'),
      `
        -Infinity
        ^^^^^^^^^ Not finite
      `,
    );
  });

  test('prints annotations with multiple lines', () => {
    checkInline(
      [annotate(123, 'Must be one of:\n1. a float\n2. a string')],
      `
        [
          123,
          ^^^ (at index 0)
          Must be one of:
          1. a float
          2. a string
        ]
      `,
    );
    checkInline(
      { name: annotate(123, 'Must be one of:\n1. a float\n2. a string') },
      `
        {
          "name": 123,
                  ^^^
                  Must be one of:
                  1. a float
                  2. a string
        }
      `,
    );
  });

  test('cuts off long strings beyond a certain length', () => {
    checkInline(
      'Lorem ipsum dolor sit amet, consectetur adipiscing elit.  Etiam lacus ligula, accumsan id imperdiet rhoncus, dapibus vitae arcu.  Nulla non quam erat, luctus consequat nisi.  Integer hendrerit lacus sagittis erat fermentum tincidunt.  Cras vel dui neque.  In sagittis commodo luctus.  Mauris non metus dolor, ut suscipit dui.  Aliquam mauris lacus, laoreet et consequat quis, bibendum id ipsum.  Donec gravida, diam id imperdiet cursus, nunc nisl bibendum sapien, eget tempor neque elit in tortor.',
      `
        "Lorem ipsum dolor sit amet, consectetur adipiscing elit.  Etiam l..." [truncated]
      `,
    );
  });

  test('cuts off strings when longer than 80 chars, including quotes', () => {
    checkInline('x'.repeat(78), `"${'x'.repeat(78)}"`);
    checkInline('x'.repeat(79), `"${'x'.repeat(65)}..." [truncated]`);
  });

  test('serializes data inside arrays', () => {
    checkInline(
      [[annotate(1234, 'ABC')], annotate(true, 'not false')],
      `
              [
                [
                  1234,
                  ^^^^ ABC (at index 0)
                ],
                true,
                ^^^^ not false (at index 1)
              ]
            `,
    );
  });

  test('objects that are themselves annotated', () => {
    checkInline(
      [annotate({ name: 123 }, 'Missing key "foo"')],
      `
              [
                {
                  "name": 123,
                },
                ^ Missing key "foo" (at index 0)
              ]
            `,
    );
  });

  test('escapes quotes in object keys', () => {
    checkInline({ 'a"b': 1 }, '{\n  "a\\"b": 1,\n}');
  });

  test('serializes data inside objects', () => {
    checkInline(
      { name: annotate(123, 'The name should be a string') },
      `
              {
                "name": 123,
                        ^^^ The name should be a string
              }
            `,
    );
  });
});

function checkShort(input: unknown, expected: string) {
  expect(formatShort(annotate(input))).toEqual(expected);
}

describe('formatShort', () => {
  test('summarizes normal JS values', () => {
    checkShort(1234, '');
    checkShort(true, '');
    checkShort('foo', '');
    checkShort(['foo', 123], '');
  });

  test('serializes annotated primitives', () => {
    checkShort(annotate(123, 'a number'), 'a number');
    checkShort(annotate(true, 'not false'), 'not false');
    checkShort(annotate('foo', 'This is a foo'), 'This is a foo');
  });

  test('prints annotations with multiple lines', () => {
    checkShort([annotate(123, 'Must be string')], 'Value at index 0: Must be string');
    checkShort(
      { name: annotate(123, 'Must be string') },
      "Value at key 'name': Must be string",
    );
  });

  test('multiple annotations, deeply nested', () => {
    checkShort(
      [[{ name: annotate(1234, 'ABC') }], annotate(true, 'not false')],
      "Value at keypath '0.0.name': ABC\nValue at index 1: not false",
    );
  });

  test('objects/arrays that are themselves annotated', () => {
    checkShort(
      [
        {
          name: annotate(
            [1, 2, annotate('3', 'Must be number')],
            'Must have at most 2 values',
          ),
        },
      ],
      "Value at keypath '0.name.2': Must be number\nValue at keypath '0.name': Must have at most 2 values",
    );
    checkShort(
      [annotate({ name: annotate(123, 'Must be number') }, "Missing key 'foo'")],
      "Value at keypath '0.name': Must be number\nValue at index 0: Missing key 'foo'",
    );
  });
});

describe('formatting decoder errors', () => {
  test('field errors, index errors, missing keys, and untouched subtrees', () => {
    const decoder = object({
      name: string,
      tags: array(string),
      meta: object({ id: string }),
    });
    const input = {
      name: 1,
      tags: ['a', 2],
      meta: { extra: [1, { deep: true }] },
      other: { x: 1 },
    };
    const result = decoder.decode(input);
    if (result.ok) throw new Error('Expected decoding to fail');

    expect(formatInline(result.error)).toEqual(
      dedent(`
        {
          "name": 1,
                  ^ Must be string
          "tags": [
            "a",
            2,
            ^ Must be string (at index 1)
          ],
          "meta": {
            "extra": [
              1,
              {
                "deep": true,
              },
            ],
          },
                  ^ Missing key: 'id'
          "other": {
            "x": 1,
          },
        }
      `),
    );
    expect(formatShort(result.error)).toEqual(
      dedent(`
        Value at key 'name': Must be string
        Value at keypath 'tags.1': Must be string
        Value at key 'meta': Missing key: 'id'
      `),
    );
    expect(formatAsIssues(result.error)).toEqual([
      { message: 'Must be string', path: ['name'] },
      { message: 'Must be string', path: ['tags', 1] },
      { message: "Missing key: 'id'", path: ['meta'] },
    ]);
  });

  test('array items with only nested errors', () => {
    const decoder = array(object({ a: number }));
    const result = decoder.decode([{ a: 1 }, { a: 'x' }]);
    if (result.ok) throw new Error('Expected decoding to fail');

    expect(formatInline(result.error)).toEqual(
      dedent(`
        [
          {
            "a": 1,
          },
          {
            "a": "x",
                 ^^^ Must be number
          },
        ]
      `),
    );
    expect(formatShort(result.error)).toEqual("Value at keypath '1.a': Must be number");
    expect(formatAsIssues(result.error)).toEqual([
      { message: 'Must be number', path: [1, 'a'] },
    ]);
  });
});
