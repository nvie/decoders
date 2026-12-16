import { describe, expect, test } from 'vitest';

import {
  array,
  formatInline,
  nonEmptyArray,
  number,
  object,
  setFromArray,
  string,
  tuple,
} from '~';

describe('array', () => {
  test('empty array', () => {
    // What type it is does not matter if the array is empty
    expect(array(string).verify([])).toEqual([]);
    expect(array(number).verify([])).toEqual([]);
    expect(array(array(array(array(number)))).verify([])).toEqual([]);
  });

  test('simple nesting', () => {
    const verifier1 = array(string);
    expect(verifier1.verify([])).toEqual([]);
    expect(verifier1.verify(['foo', 'bar'])).toEqual(['foo', 'bar']);

    const verifier2 = array(number);
    expect(verifier2.verify([])).toEqual([]);
    expect(verifier2.verify([0, 1, 2, Math.PI])).toEqual([0, 1, 2, Math.PI]);
  });

  test('complex nesting decoding', () => {
    const decoder = array(array(number));
    expect(decoder.verify([])).toEqual([]);
    expect(decoder.verify([[]])).toEqual([[]]);
    expect(decoder.verify([[1, 2], [], [3, 4, 5]])).toEqual([[1, 2], [], [3, 4, 5]]);
  });

  test('failure to unpack', () => {
    const decoder = array(string);
    expect(() => decoder.verify('boop')).toThrow('Must be an array');
    expect(() => decoder.verify([42])).toThrow('Must be string (at index 0)');
    expect(() => decoder.verify(['foo', 'bar', 42])).toThrow(
      'Must be string (at index 2)',
    );

    const decoder2 = array(object({ name: string }));
    expect(() => decoder2.verify([{ name: 123 }])).toThrow('Must be string');
  });

  test('reports at most 3 errors', () => {
    const result = array(number).decode([1, 'a', 2, 'b', 'c', 'd', 'e']);
    if (result.ok) throw new Error('Expected decoding to fail');
    expect(formatInline(result.error)).toEqual(
      [
        '[',
        '  1,',
        '  "a",',
        '  ^^^ Must be number (at index 1)',
        '  2,',
        '  "b",',
        '  ^^^ Must be number (at index 3)',
        '  "c",',
        '  ^^^ Must be number (at index 4)',
        '  "d",',
        '  "e",',
        ']',
      ].join('\n'),
    );
  });

  test('reports errors at the right index in sparse arrays', () => {
    // eslint-disable-next-line no-sparse-arrays
    const result = array(number).decode([1, , 'x']);
    if (result.ok) throw new Error('Expected decoding to fail');
    expect(formatInline(result.error)).toEqual(
      [
        '[',
        '  1,',
        '  undefined,',
        '  ^^^^^^^^^ Must be number (at index 1)',
        '  "x",',
        '  ^^^ Must be number (at index 2)',
        ']',
      ].join('\n'),
    );
  });
});

describe('nonEmptyArray', () => {
  const strings = nonEmptyArray(string);
  const numbers = nonEmptyArray(number);

  test('works like normal array', () => {
    expect(strings.verify(['foo', 'bar'])).toEqual(['foo', 'bar']);
    expect(numbers.verify([1, 2, 3])).toEqual([1, 2, 3]);

    expect(() => strings.verify([1])).toThrow('Must be string');
    expect(() => numbers.verify(['foo'])).toThrow('Must be number');
  });

  test('but empty array throw, too', () => {
    expect(() => strings.verify([])).toThrow('Must have at least 1 item');
    expect(() => numbers.verify([])).toThrow('Must have at least 1 item');
  });
});

describe('set', () => {
  const decoder = setFromArray(string);

  test('empty set', () => {
    expect(decoder.verify([]).size).toBe(0);
  });

  test('accepts', () => {
    const r = decoder.verify(['foo', 'bar']);
    expect(r.has('foo')).toBe(true);
    expect(r.has('bar')).toBe(true);
    expect(r.size).toBe(2);
  });

  test('rejects', () => {
    expect(decoder.decode([1]).ok).toBe(false);
    expect(decoder.decode(1).ok).toBe(false);
  });
});

describe('tuples', () => {
  test('1-tuples', () => {
    const decoder = tuple(string);
    expect(decoder.verify(['foo'])).toEqual(['foo']);
    expect(decoder.decode(['foo', 'bar']).ok).toBe(false);
    expect(decoder.decode([42]).ok).toBe(false);
    expect(decoder.decode([42, 13]).ok).toBe(false);

    // Invalid
    expect(decoder.decode('not an array').ok).toBe(false);
    expect(decoder.decode(undefined).ok).toBe(false);

    // Wrong arity (not a 1-tuple)
    expect(decoder.decode([]).ok).toBe(false);
    expect(decoder.decode(['foo', 42, true]).ok).toBe(false);
  });

  test('2-tuples', () => {
    const decoder = tuple(string, number);
    expect(decoder.verify(['foo', 42])).toEqual(['foo', 42]);
    expect(decoder.decode(['foo', 'bar']).ok).toBe(false);
    expect(decoder.decode([42, 'foo']).ok).toBe(false);
    expect(decoder.decode([42, 13]).ok).toBe(false);

    // Invalid
    expect(decoder.decode('not an array').ok).toBe(false);
    expect(decoder.decode(undefined).ok).toBe(false);

    // Wrong arity (not a 2-tuple)
    expect(decoder.decode([]).ok).toBe(false);
    expect(decoder.decode(['foo']).ok).toBe(false);
    expect(decoder.decode(['foo', 42, true]).ok).toBe(false);
  });

  test('reports which items are invalid', () => {
    const decoder = tuple(string, number);
    expect(() => decoder.verify(['foo'])).toThrow('Must be a 2-tuple');
    expect(() => decoder.verify(['foo', 'bar'])).toThrow('Must be number (at index 1)');
  });

  test('3-tuples', () => {
    const decoder = tuple(number, number, number);
    expect(decoder.decode([1, 2, 3]).ok).toBe(true);
    expect(decoder.decode([]).ok).toBe(false);
    expect(decoder.decode([1]).ok).toBe(false);
    expect(decoder.decode([1, 2]).ok).toBe(false);
    expect(decoder.decode([1, 2, 'foo']).ok).toBe(false);
    expect(decoder.decode([1, 'foo', 2]).ok).toBe(false);
    expect(decoder.decode(['foo', 1, 2]).ok).toBe(false);
  });

  test('4-tuples', () => {
    const decoder = tuple(number, number, number, number);
    expect(decoder.decode([1, 2, 3, 4]).ok).toBe(true);
    expect(decoder.decode([]).ok).toBe(false);
    expect(decoder.decode([1]).ok).toBe(false);
    expect(decoder.decode([1, 2]).ok).toBe(false);
    expect(decoder.decode([1, 2, 3]).ok).toBe(false);
    expect(decoder.decode([1, 2, 3, 'foo']).ok).toBe(false);
    expect(decoder.decode([1, 2, 'foo', 3]).ok).toBe(false);
    expect(decoder.decode([1, 'foo', 2, 3]).ok).toBe(false);
    expect(decoder.decode(['foo', 1, 2, 3]).ok).toBe(false);
  });

  test('5-tuples', () => {
    const decoder = tuple(number, number, number, number, number);
    expect(decoder.decode([1, 2, 3, 4, 5]).ok).toBe(true);
    expect(decoder.decode([]).ok).toBe(false);
    expect(decoder.decode([1]).ok).toBe(false);
    expect(decoder.decode([1, 2]).ok).toBe(false);
    expect(decoder.decode([1, 2, 3]).ok).toBe(false);
    expect(decoder.decode([1, 2, 3, 4]).ok).toBe(false);
    expect(decoder.decode([1, 2, 3, 4, 'foo']).ok).toBe(false);
    expect(decoder.decode([1, 2, 3, 'foo', 4]).ok).toBe(false);
    expect(decoder.decode([1, 2, 'foo', 3, 4]).ok).toBe(false);
    expect(decoder.decode([1, 'foo', 2, 3, 4]).ok).toBe(false);
    expect(decoder.decode(['foo', 1, 2, 3, 4]).ok).toBe(false);
  });

  test('6-tuples', () => {
    const decoder = tuple(number, number, number, number, number, number);
    expect(decoder.decode([1, 2, 3, 4, 5, 6]).ok).toBe(true);
    expect(decoder.decode([]).ok).toBe(false);
    expect(decoder.decode([1]).ok).toBe(false);
    expect(decoder.decode([1, 2]).ok).toBe(false);
    expect(decoder.decode([1, 2, 3]).ok).toBe(false);
    expect(decoder.decode([1, 2, 3, 4]).ok).toBe(false);
    expect(decoder.decode([1, 2, 3, 4, 5]).ok).toBe(false);
    expect(decoder.decode([1, 2, 3, 4, 5, 'foo']).ok).toBe(false);
    expect(decoder.decode([1, 2, 3, 4, 'foo', 5]).ok).toBe(false);
    expect(decoder.decode([1, 2, 3, 'foo', 4, 5]).ok).toBe(false);
    expect(decoder.decode([1, 2, 'foo', 3, 4, 5]).ok).toBe(false);
    expect(decoder.decode([1, 'foo', 2, 3, 4, 5]).ok).toBe(false);
    expect(decoder.decode(['foo', 1, 2, 3, 4, 5]).ok).toBe(false);
  });
});

describe('array with size options', () => {
  test('rejects oversized input before validating items', () => {
    const decoder = array(string, { max: 20 });
    const huge = Array(1_000_000).fill('x');
    huge[999_999] = 42;

    expect(() => decoder.verify(huge)).toThrow('Must have at most 20 items');
  });

  test('rejects undersized input', () => {
    const decoder = array(string, { min: 2 });
    expect(() => decoder.verify([])).toThrow('Must have at least 2 items');
    expect(() => decoder.verify(['foo'])).toThrow('Must have at least 2 items');
    expect(decoder.verify(['foo', 'bar'])).toEqual(['foo', 'bar']);
  });

  test('still validates items when the size is acceptable', () => {
    const decoder = array(string, { min: 1, max: 20 });
    expect(decoder.verify(['foo', 'bar'])).toEqual(['foo', 'bar']);
    expect(() => decoder.verify(['foo', 42])).toThrow('Must be string (at index 1)');
  });

  test('accepts an exact size', () => {
    const decoder = array(string, { size: 2 });
    expect(decoder.verify(['foo', 'bar'])).toEqual(['foo', 'bar']);
    expect(() => decoder.verify(['foo'])).toThrow('Must have 2 items');
    expect(() => decoder.verify(['foo', 'bar', 'qux'])).toThrow('Must have 2 items');
  });

  test('checks the size before the item type', () => {
    const decoder = array(string, { max: 1 });
    expect(() => decoder.verify([42, 42])).toThrow('Must have at most 1 item');
  });
});
