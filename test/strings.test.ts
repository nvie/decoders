import * as fc from 'fast-check';
import { partition } from 'itertools';
import { describe, expect, test } from 'vitest';

import {
  array,
  decimal,
  email,
  endsWith,
  hexadecimal,
  httpsUrl,
  identifier,
  nanoid,
  nonEmptyString,
  number,
  setFromArray,
  sized,
  numeric,
  regex,
  startsWith,
  string,
  url,
  urlString,
  ksuid,
  uuid,
  uuidv1,
  uuidv4,
} from '~';

import { INPUTS } from './_fixtures';

describe('string', () => {
  const decoder = string;
  const [okay, not_okay] = partition(INPUTS, (x) => typeof x === 'string');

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
});

describe('regex', () => {
  const decoder = regex(/[0-9]{4}-[0-9]{2}-[0-9]{2}/, 'Must be YYYY-MM-DD');

  test('valid', () => {
    expect(decoder.verify('2017-12-16')).toBe('2017-12-16');
    expect(decoder.verify('1999-99-55')).toBe('1999-99-55'); // Remember, just regexes not valid dates! ;)
    expect(decoder.verify("Party like it's 1999-01-01")).toBe(
      "Party like it's 1999-01-01",
    ); // Remember, regex is unbounded
  });

  test('invalid', () => {
    expect(() => decoder.verify(42)).toThrow('Must be string'); // All regexes must be strings
    expect(() => decoder.verify('11-22-33')).toThrow('Must be YYYY-MM-DD');
    expect(() => decoder.verify('invalid')).toThrow('Must be YYYY-MM-DD');
  });

  test('global and sticky regexes can be reused', () => {
    const global = regex(/^a+$/g, "Must be all a's");
    expect(global.verify('aaa')).toBe('aaa');
    expect(global.verify('aaa')).toBe('aaa');
    expect(global.verify('aaa')).toBe('aaa');
    expect(() => global.verify('aab')).toThrow("Must be all a's");
    expect(global.verify('aaa')).toBe('aaa');

    const sticky = regex(/^a+$/y, "Must be all a's");
    expect(sticky.verify('aaa')).toBe('aaa');
    expect(sticky.verify('aaa')).toBe('aaa');
  });

  test("decoding does not disturb the caller's own use of the regex", () => {
    const digits = /\d+/g;
    const decoder = regex(digits, 'Must have digits');

    expect(digits.exec('1 22 333')?.[0]).toBe('1');
    expect(decoder.verify('4444')).toBe('4444');
    expect(digits.exec('1 22 333')?.[0]).toBe('22');
    expect(() => decoder.verify('nope')).toThrow('Must have digits');
    expect(digits.exec('1 22 333')?.[0]).toBe('333');
  });

  test('a regex that was already used elsewhere still matches from the start', () => {
    const letters = /^a+$/g;
    expect(letters.test('aaa')).toBe(true);

    const decoder = regex(letters, "Must be all a's");
    expect(decoder.verify('aaa')).toBe('aaa');
  });

  test('global regexes find a match anywhere, regardless of earlier inputs', () => {
    fc.assert(
      fc.property(fc.array(fc.string({ unit: fc.constantFrom('x', '7') })), (inputs) => {
        const decoder = regex(/7+/g, 'Must contain a 7');
        for (const input of inputs) {
          expect(decoder.decode(input).ok).toBe(input.includes('7'));
        }
      }),
    );
  });

  test('sticky regexes only match at the start of the string', () => {
    const decoder = regex(/a+/y, "Must start with a's");
    expect(decoder.verify('aab')).toBe('aab');
    expect(() => decoder.verify('baa')).toThrow("Must start with a's");
    expect(decoder.verify('aab')).toBe('aab');
  });
});

describe('startsWith', () => {
  const decoder = startsWith('foo');

  test('valid', () => {
    expect(decoder.verify('foo')).toBe('foo');
    expect(decoder.verify('fooooooo')).toBe('fooooooo');
    expect(decoder.verify('foo bar')).toBe('foo bar');
  });

  test('invalid', () => {
    expect(() => decoder.verify(42)).toThrow('Must be string');
    expect(() => decoder.verify('1234')).toThrow("Must start with 'foo'");
    expect(() => decoder.verify('ofoo')).toThrow("Must start with 'foo'");
    expect(() => decoder.verify('FoO')).toThrow("Must start with 'foo'");
    expect(() => decoder.verify('fo')).toThrow("Must start with 'foo'");
  });
});

describe('endsWith', () => {
  const decoder = endsWith('bar');

  test('valid', () => {
    expect(decoder.verify('bar')).toBe('bar');
    expect(decoder.verify('obar')).toBe('obar');
    expect(decoder.verify('bababar')).toBe('bababar');
    expect(decoder.verify('foo bar')).toBe('foo bar');
  });

  test('invalid', () => {
    expect(() => decoder.verify(42)).toThrow('Must be string');
    expect(() => decoder.verify('1234')).toThrow("Must end with 'bar'");
    expect(() => decoder.verify('baro')).toThrow("Must end with 'bar'");
    expect(() => decoder.verify('arb')).toThrow("Must end with 'bar'");
    expect(() => decoder.verify('BaR')).toThrow("Must end with 'bar'");
  });
});

describe('email', () => {
  const decoder = email;

  test('valid', () => {
    const valids = [
      'test@yahoo.com',
      'foo-BAR@gmail.com',
      'no-reply+blah-12345678901234567@mail.foobar.qoz',
      'a@b.co',
      'first.last@nvie.com',
      '"john doe"@nvie.com',
      'me@[127.0.0.1]',
    ];
    for (const valid of valids) {
      expect(decoder.verify(valid)).toBe(valid);
    }
  });

  test('invalid', () => {
    const invalids = [
      '',
      'foo',
      'foobar@gmail',
      'me@nvie.com ', // Note the trailing space
      ' me@nvie.com', // Note the leading space
      'me@nvie.c',
      'a@b@nvie.com',
      '.me@nvie.com',
    ];
    for (const invalid of invalids) {
      expect(() => decoder.verify(invalid)).toThrow('Must be email');
    }
    expect(() => decoder.verify(123)).toThrow('Must be string');
  });
});

describe('urlString', () => {
  const decoder = urlString;

  test('valid', () => {
    expect(decoder.verify('https://nvie.com')).toBe('https://nvie.com');
    expect(decoder.verify('https://example.com/foo?q=foo/bar')).toBe(
      'https://example.com/foo?q=foo/bar',
    );
    expect(decoder.verify('http://nvie.com')).toBe('http://nvie.com');
    expect(decoder.verify('HTTPS://nvie.com')).toBe('HTTPS://nvie.com');
    expect(decoder.verify('https://my-host.com')).toBe('https://my-host.com');
    expect(decoder.verify('postgresql://localhost/db')).toBe('postgresql://localhost/db');
    expect(decoder.verify('git+ssh://user@github.com/foo/bar.git')).toBe(
      'git+ssh://user@github.com/foo/bar.git',
    );
    expect(decoder.verify('https://user:pass@nvie.com:443/foo?q=bar#qux')).toBe(
      'https://user:pass@nvie.com:443/foo?q=bar#qux',
    );

    // URLs with fragments
    expect(decoder.verify('https://example.com#section')).toBe(
      'https://example.com#section',
    );
    expect(decoder.verify('https://example.com/#section')).toBe(
      'https://example.com/#section',
    );
    expect(decoder.verify('https://example.com/page#section')).toBe(
      'https://example.com/page#section',
    );
    expect(decoder.verify('https://example.com/page?q=1#section')).toBe(
      'https://example.com/page?q=1#section',
    );
    expect(decoder.verify('https://do.dev/#further-reading')).toBe(
      'https://do.dev/#further-reading',
    );
    expect(decoder.verify('https://example.com/path#key=value&foo=bar!baz(1)')).toBe(
      'https://example.com/path#key=value&foo=bar!baz(1)',
    );

    // RFC 3986 sub-delims and special chars in path
    expect(decoder.verify('https://example.com/path/with!excl')).toBe(
      'https://example.com/path/with!excl',
    );
    expect(decoder.verify('https://example.com/path/$dollars')).toBe(
      'https://example.com/path/$dollars',
    );
    expect(decoder.verify("https://example.com/path/it's")).toBe(
      "https://example.com/path/it's",
    );
    expect(decoder.verify('https://example.com/path/(parens)')).toBe(
      'https://example.com/path/(parens)',
    );
    expect(decoder.verify('https://example.com/path/wild*card')).toBe(
      'https://example.com/path/wild*card',
    );
    expect(decoder.verify('https://example.com/path/a:b')).toBe(
      'https://example.com/path/a:b',
    );
    expect(decoder.verify('https://example.com/path/a;b')).toBe(
      'https://example.com/path/a;b',
    );
    expect(decoder.verify('https://example.com/path/a=b')).toBe(
      'https://example.com/path/a=b',
    );
    expect(decoder.verify('https://example.com/path/a&b')).toBe(
      'https://example.com/path/a&b',
    );

    // RFC 3986 sub-delims and special chars in query string
    expect(decoder.verify('https://example.com/?q=hello~world')).toBe(
      'https://example.com/?q=hello~world',
    );
    expect(decoder.verify('https://example.com/?q=hello!world')).toBe(
      'https://example.com/?q=hello!world',
    );
    expect(decoder.verify('https://example.com/?q=$100')).toBe(
      'https://example.com/?q=$100',
    );
    expect(decoder.verify("https://example.com/?q=it's")).toBe(
      "https://example.com/?q=it's",
    );
    expect(decoder.verify('https://example.com/?q=(grouped)')).toBe(
      'https://example.com/?q=(grouped)',
    );
    expect(decoder.verify('https://example.com/?q=wild*')).toBe(
      'https://example.com/?q=wild*',
    );
    expect(decoder.verify('https://example.com/?q=a:b')).toBe(
      'https://example.com/?q=a:b',
    );

    // Query strings directly after the host or port, without a path (RFC 3986 allows an
    // empty path)
    expect(decoder.verify('https://example.com?q=1')).toBe('https://example.com?q=1');
    expect(decoder.verify('http://localhost:3000?q=1&r=2')).toBe(
      'http://localhost:3000?q=1&r=2',
    );
    expect(decoder.verify('https://user:pass@example.com?q=a/b?c#section')).toBe(
      'https://user:pass@example.com?q=a/b?c#section',
    );
  });

  test('returns the original string unchanged', () => {
    // Unlike `url`, urlString does NOT transform the input
    const input = 'https://nvie.com';
    const result = decoder.verify(input);
    expect(typeof result).toBe('string');
    expect(result).toBe(input);
  });

  // The optional `user:pass@` group used to be written as two overlapping
  // "anything but @" runs, so on an @-less URL the engine tried every way to
  // split them: quadratic in the length of the input, and hit on valid URLs
  // just as hard as on invalid ones. These inputs took minutes; they now take
  // milliseconds, so a regression trips the test timeout rather than flaking.
  test('matches in linear time, regardless of length', () => {
    const long = 'a'.repeat(500_000);
    expect(decoder.verify(`https://example.com/search?q=${long}`)).toContain(long);
    expect(() => decoder.verify(`https://example.com/search?q=${long} `)).toThrow(
      'Must be URL',
    );
    expect(() => decoder.verify(`https://${long}!`)).toThrow('Must be URL');
  });

  test('invalid', () => {
    expect(() => decoder.verify('www.nvie.com')).toThrow('Must be URL');
    expect(() => decoder.verify('foo')).toThrow('Must be URL');
    expect(() => decoder.verify('/search?q=foo')).toThrow('Must be URL');
    expect(() => decoder.verify('')).toThrow('Must be URL');
    expect(() => decoder.verify(' https://nvie.com')).toThrow('Must be URL');
    expect(() => decoder.verify('https:///foo')).toThrow('Must be URL');
    expect(() => decoder.verify('https://?q=1')).toThrow('Must be URL');
    expect(() => decoder.verify('https://nvie.com?q=white space')).toThrow('Must be URL');
    expect(() => decoder.verify(123)).toThrow('Must be string');
    expect(() => decoder.verify('https://nvie.com/#white space')).toThrow('Must be URL');
  });

  test('rejects ports above 65535', () => {
    expect(decoder.verify('https://nvie.com:65535')).toBe('https://nvie.com:65535');
    expect(decoder.verify('postgresql://localhost:65535/db')).toBe(
      'postgresql://localhost:65535/db',
    );

    expect(() => decoder.verify('https://nvie.com:65536')).toThrow('Must be URL');
    expect(() => decoder.verify('https://nvie.com:99999')).toThrow('Must be URL');
    expect(() => decoder.verify('https://user:pass@nvie.com:65536/')).toThrow(
      'Must be URL',
    );
    expect(() => decoder.verify('postgresql://localhost:65536/db')).toThrow(
      'Must be URL',
    );
  });

  test('rejects invalid IPv4 hosts', () => {
    expect(decoder.verify('http://255.255.255.255')).toBe('http://255.255.255.255');

    expect(() => decoder.verify('http://1.2.3.256')).toThrow('Must be URL');
    expect(() => decoder.verify('http://256.256.256.256')).toThrow('Must be URL');
    expect(() => decoder.verify('http://1.2.3.4.5')).toThrow('Must be URL');
  });

  test('does not treat hosts as IPv4 addresses in non-web schemes', () => {
    // Per the WHATWG URL spec, only "special" schemes (http, https, ws, wss,
    // ftp, file) have IPv4 hosts. In any other scheme the host is opaque.
    expect(decoder.verify('postgresql://256.256.256.256/db')).toBe(
      'postgresql://256.256.256.256/db',
    );
  });
});

describe('url', () => {
  const decoder = url;

  test('valid', () => {
    expect(decoder.verify('https://nvie.com').toString()).toEqual('https://nvie.com/');
    expect(decoder.verify('https://example.com/foo?q=foo/bar').toString()).toBe(
      'https://example.com/foo?q=foo/bar',
    );
    expect(
      decoder.verify('https://user:pass@nvie.com:443/foo?q=bar&b=baz#qux').toString(),
    ).toBe('https://user:pass@nvie.com/foo?q=bar&b=baz#qux');
    expect(decoder.verify('https://res.example.com/a_b,c_1d/foo.svg').toString()).toBe(
      'https://res.example.com/a_b,c_1d/foo.svg',
    );
    expect(decoder.verify('postgresql://localhost/db').toString()).toEqual(
      'postgresql://localhost/db',
    );
    expect(decoder.verify('at://localhost/db').toString()).toEqual('at://localhost/db');
    expect(
      decoder.verify('https://user.with.dots:passwd.with.dots@host:6543/').toString(),
    ).toBe('https://user.with.dots:passwd.with.dots@host:6543/');
  });

  test('sanitizes empty user/passwords', () => {
    // User, no password
    expect(decoder.verify('https://user:@host:6543/').toString()).toBe(
      'https://user@host:6543/',
    );
    // Password, no user
    expect(decoder.verify('https://:pwd@host:6543/').toString()).toBe(
      'https://:pwd@host:6543/',
    );
    // No user, no password
    expect(decoder.verify('https://:@host:6543/').toString()).toBe('https://host:6543/');
  });

  test('custom URL schemes', () => {
    const decoder = url.refine(
      (value) => ['http:', 'git+ssh:', 'ftp:'].includes(value.protocol),
      'Must be http, git+ssh, or ftp URL',
    );
    expect(decoder.verify('http://nvie.com').toString()).toBe('http://nvie.com/');
    expect(decoder.verify('ftp://nvie.com:80/').toString()).toBe('ftp://nvie.com:80/');
    expect(decoder.verify('git+ssh://foo@nvie.com/blah.git').toString()).toBe(
      'git+ssh://foo@nvie.com/blah.git',
    );
  });

  test('httpsUrl accepts HTTPS URLs', () => {
    const decoder = httpsUrl;

    expect(decoder.verify('https://nvie.com').toString()).toBe('https://nvie.com/');
    expect(decoder.verify(new URL('https://nvie.com/foo')).toString()).toBe(
      'https://nvie.com/foo',
    );
  });

  test('invalid', () => {
    const decoder = httpsUrl;

    // HTTP URLs are not accepted by default
    expect(() => decoder.verify('http://nvie.com')).toThrow();
    expect(() => decoder.verify('http://nvie.com:80')).toThrow();
    expect(() => decoder.verify('http://nvie.com:80/')).toThrow();

    expect(() => decoder.verify('www.nvie.com')).toThrow('Must be URL');
    expect(() => decoder.verify('bleh://nvie.com')).toThrow(); // Must be HTTPS scheme
    expect(() => decoder.verify('foo')).toThrow('Must be URL');
    expect(() => decoder.verify('me@nvie.com ')).toThrow('Must be URL');
    expect(() => decoder.verify(123)).toThrow('Must be URL');
  });

  test.each([
    ['url', url],
    ['httpsUrl', httpsUrl],
  ])('%s reports URL-like strings that do not parse as "Must be URL"', (_, decoder) => {
    expect(() => decoder.verify('https://nvie.com:65536')).toThrow('Must be URL');
    expect(() => decoder.verify('https://1.2.3.256')).toThrow('Must be URL');
  });

  test('url and urlString only accept valid IPv4 hosts and ports', () => {
    const octet = fc.integer({ min: 0, max: 300 });
    const port = fc.integer({ min: 10, max: 99_999 });

    fc.assert(
      fc.property(fc.tuple(octet, octet, octet, octet), port, (octets, port) => {
        const input = `http://${octets.join('.')}:${port}/`;
        const valid = octets.every((n) => n <= 255) && port <= 65_535;
        expect(urlString.decode(input).ok).toBe(valid);
        expect(url.decode(input).ok).toBe(valid);
      }),
    );
  });
});

describe('nonEmptyString', () => {
  const decoder = nonEmptyString;

  test('valid', () => {
    expect(decoder.verify('x')).toBe('x');
    expect(decoder.verify(' x')).toBe(' x');
    expect(decoder.verify('x ')).toBe('x ');
    expect(decoder.verify('hi')).toBe('hi');
    expect(decoder.verify('hi ')).toBe('hi ');
    expect(decoder.verify(' hi')).toBe(' hi');
    expect(decoder.verify(' hi   ')).toBe(' hi   ');
  });

  test('invalid', () => {
    expect(() => decoder.verify('')).toThrow();
    expect(() => decoder.verify(' ')).toThrow();
    expect(() => decoder.verify('	')).toThrow();
    expect(() => decoder.verify('\n')).toThrow();
    expect(() => decoder.verify('     \n ')).toThrow();
  });
});

describe('numeric', () => {
  const decoder = numeric;

  test('valid', () => {
    expect(decoder.verify('1234567890')).toBe(1234567890);
    expect(decoder.verify('0013')).toBe(13);
  });

  test('invalid', () => {
    expect(() => decoder.verify('')).toThrow();
    expect(() => decoder.verify('1x')).toThrow();
    expect(() => decoder.verify('0x1')).toThrow();
    expect(() => decoder.verify('7e4')).toThrow();
  });

  test('fuzz', () => {
    fc.assert(
      fc.property(fc.anything(), (input) => {
        if (typeof input === 'string' && /^[0-9]+$/.test(input)) {
          expect(decoder.verify(input)).toBe(Number(input));
        } else {
          expect(() => decoder.verify(input)).toThrow();
        }
      }),
      { examples: [['0 '], ['.0'], ['0.'], ['-0'], ['+0'], ['00']] },
    );
  });
});

describe('decimal', () => {
  const decoder = decimal;

  test('valid', () => {
    expect(decoder.verify('1234567890')).toBe('1234567890');
    expect(decoder.verify('1')).toBe('1');
  });

  test('invalid', () => {
    expect(() => decoder.verify('')).toThrow();
    expect(() => decoder.verify('1x')).toThrow();
    expect(() => decoder.verify('0x1')).toThrow();
  });

  test('fuzz', () => {
    fc.assert(
      fc.property(
        fc.anything().filter((x) => typeof x !== 'string' || !/^[0-9]+$/.test(x)),
        (input) => {
          expect(() => decoder.verify(input)).toThrow();
        },
      ),
    );
  });
});

describe('hexadecimal', () => {
  const decoder = hexadecimal;

  test('valid', () => {
    expect(decoder.verify('1234567890abcdef')).toBe('1234567890abcdef');
    expect(decoder.verify('1234567890ABCDEF')).toBe('1234567890ABCDEF');
    expect(decoder.verify('1234567890')).toBe('1234567890');
    expect(decoder.verify('deadBEEF')).toBe('deadBEEF');
    expect(decoder.verify('badCAFE')).toBe('badCAFE');
    expect(decoder.verify('0ff1ce')).toBe('0ff1ce');
    expect(decoder.verify('1')).toBe('1');
  });

  test('invalid', () => {
    expect(() => decoder.verify('')).toThrow();
    expect(() => decoder.verify('1x')).toThrow();
    expect(() => decoder.verify('0xdeadbeef')).toThrow();
  });

  test('fuzz', () => {
    fc.assert(
      fc.property(
        fc.anything().filter((x) => typeof x !== 'string' || !/^[0-9a-fA-F]+$/.test(x)),
        (input) => {
          expect(() => decoder.verify(input)).toThrow();
        },
      ),
    );
  });
});

describe('identifier', () => {
  const decoder = identifier;

  test('default accepts', () => {
    expect(decoder.verify('x')).toEqual('x');
    expect(decoder.verify('abc123')).toEqual('abc123');
    expect(decoder.verify('ABC123')).toEqual('ABC123');
    expect(decoder.verify('_123')).toEqual('_123');
    expect(decoder.verify('a_b_C_1_2_3')).toEqual('a_b_C_1_2_3');
  });

  test('rejects', () => {
    expect(() => decoder.verify('')).toThrow();
    expect(() => decoder.verify('1x')).toThrow();
    expect(() => decoder.verify('123xyz')).toThrow();
    expect(() => decoder.verify('xyz$')).toThrow();
    expect(() => decoder.verify('xyz ')).toThrow();
    expect(() => decoder.verify(' xyz')).toThrow();
    expect(() => decoder.verify('!@#$%^&*()=+')).toThrow();
    expect(() => decoder.verify('🤯')).toThrow();
    expect(() => decoder.verify(42)).toThrow();
  });

  test('fuzz', () => {
    fc.assert(
      fc.property(
        fc.anything().filter((x) => typeof x !== 'string'),
        (input) => {
          expect(() => decoder.verify(input)).toThrow();
        },
      ),
    );
  });
});

describe('nanoid', () => {
  test('default accepts', () => {
    expect(nanoid().verify('1-QskICa3CaPGcKuYYTm1')).toEqual('1-QskICa3CaPGcKuYYTm1');
    expect(nanoid().verify('vA4mt7CUWnouU6jTGbMP_')).toEqual('vA4mt7CUWnouU6jTGbMP_');
    expect(nanoid({ min: 7 }).verify('yH8mx-7')).toEqual('yH8mx-7');
    expect(nanoid({ max: 7 }).verify('yH8mx-7')).toEqual('yH8mx-7');
    expect(nanoid({ min: 7, max: 10 }).verify('yH8mx-7')).toEqual('yH8mx-7');
    expect(nanoid({ min: 7, max: 10 }).verify('yH8mx-7890')).toEqual('yH8mx-7890');
  });

  test('rejects', () => {
    expect(() => nanoid().verify('x'.repeat(22))).toThrow(/Too long, must be 21 chars/);
    expect(() => nanoid().verify('x'.repeat(20))).toThrow(/Too short, must be 21 chars/);

    // 21 is the default
    expect(() => nanoid({ size: 21 }).verify('x'.repeat(22))).toThrow(
      /Too long, must be 21 chars/,
    );
    expect(() => nanoid({ size: 21 }).verify('x'.repeat(20))).toThrow(
      /Too short, must be 21 chars/,
    );
    expect(() => nanoid({ min: 21 }).verify('x'.repeat(20))).toThrow(
      /Too short, must be at least 21 chars/,
    );
    expect(() => nanoid({ max: 21 }).verify('x'.repeat(22))).toThrow(
      /Too long, must be at most 21 chars/,
    );
    expect(() => nanoid({ min: 21, max: 21 }).verify('x'.repeat(20))).toThrow(
      /Too short, must be 21 chars/,
    );
    expect(() => nanoid({ min: 21, max: 21 }).verify('x'.repeat(22))).toThrow(
      /Too long, must be 21 chars/,
    );

    // other size
    expect(() => nanoid({ size: 7 }).verify('x'.repeat(20))).toThrow(
      /Too long, must be 7 chars/,
    );
    expect(() => nanoid({ size: 7 }).verify('x'.repeat(5))).toThrow(
      /Too short, must be 7 chars/,
    );

    // range
    expect(() => nanoid({ min: 3, max: 10 }).verify('x')).toThrow(
      /Too short, must be at least 3 chars/,
    );
    expect(() => nanoid({ min: 3, max: 10 }).verify('x'.repeat(12))).toThrow(
      /Too long, must be at most 10 chars/,
    );

    expect(() => nanoid({ size: 5 }).verify('$'.repeat(5))).toThrow(/Must be nano ID/);
    expect(() => nanoid({ size: 5 }).verify('$xxxx')).toThrow(/Must be nano ID/);
    expect(() => nanoid({ size: 5 }).verify('xxxx$')).toThrow(/Must be nano ID/);
    expect(() => nanoid().verify(42)).toThrow(/Must be string/);
  });
});

describe('sized', () => {
  test('exact size (string)', () => {
    const decoder = sized(string, { size: 5 });
    expect(decoder.verify('hello')).toBe('hello');
    expect(() => decoder.verify('hi')).toThrow('Too short, must be 5 chars');
    expect(() => decoder.verify('toolong')).toThrow('Too long, must be 5 chars');
  });

  test('min and max (string)', () => {
    const decoder = sized(string, { min: 2, max: 5 });
    expect(decoder.verify('hi')).toBe('hi');
    expect(decoder.verify('hello')).toBe('hello');
    expect(() => decoder.verify('x')).toThrow('Too short, must be at least 2 chars');
    expect(() => decoder.verify('toolong')).toThrow('Too long, must be at most 5 chars');
  });

  test('max of zero', () => {
    expect(() => sized(string, { max: 0 }).verify('x')).toThrow(
      'Too long, must be at most 0 chars',
    );
    expect(() => sized(array(number), { max: 0 }).verify([1])).toThrow(
      'Must have at most 0 items',
    );
  });

  test('works with other string decoders', () => {
    const decoder = sized(identifier, { min: 2, max: 10 });
    expect(decoder.verify('foo')).toBe('foo');
    expect(() => decoder.verify('x')).toThrow('Too short');
    expect(() => decoder.verify('123')).toThrow('Must be valid identifier');
  });

  test('exact size (array)', () => {
    const decoder = sized(array(number), { size: 3 });
    expect(decoder.verify([1, 2, 3])).toEqual([1, 2, 3]);
    expect(() => decoder.verify([1])).toThrow('Must have 3 items');
    expect(() => decoder.verify([1, 2, 3, 4])).toThrow('Must have 3 items');
  });

  test('min and max (array)', () => {
    const decoder = sized(array(number), { min: 2, max: 5 });
    expect(decoder.verify([1, 2])).toEqual([1, 2]);
    expect(decoder.verify([1, 2, 3, 4, 5])).toEqual([1, 2, 3, 4, 5]);
    expect(() => decoder.verify([1])).toThrow('Must have at least 2 items');
    expect(() => decoder.verify([1, 2, 3, 4, 5, 6])).toThrow('Must have at most 5 items');
  });

  test('singular item/char messages', () => {
    expect(() => sized(array(number), { min: 1 }).verify([])).toThrow(
      'Must have at least 1 item',
    );
    expect(() => sized(array(number), { max: 1 }).verify([1, 2])).toThrow(
      'Must have at most 1 item',
    );
    expect(() => sized(array(number), { size: 1 }).verify([])).toThrow(
      'Must have 1 item',
    );
    expect(() => sized(string, { min: 1 }).verify('')).toThrow(
      'Too short, must be at least 1 char',
    );
    expect(() => sized(string, { max: 1 }).verify('abc')).toThrow(
      'Too long, must be at most 1 char',
    );
    expect(() => sized(string, { size: 1 }).verify('')).toThrow(
      'Too short, must be 1 char',
    );
  });

  test('exact size (set)', () => {
    const decoder = sized(setFromArray(number), { size: 3 });
    expect(decoder.verify([1, 2, 3])).toEqual(new Set([1, 2, 3]));
    expect(() => decoder.verify([1])).toThrow('Must have 3 items');
    expect(() => decoder.verify([1, 2, 3, 4])).toThrow('Must have 3 items');
  });

  test('min and max (set)', () => {
    const decoder = sized(setFromArray(number), { min: 2, max: 5 });
    expect(decoder.verify([1, 2])).toEqual(new Set([1, 2]));
    expect(() => decoder.verify([1])).toThrow('Must have at least 2 items');
    expect(() => decoder.verify([1, 2, 3, 4, 5, 6])).toThrow('Must have at most 5 items');
  });

  test('negative size', () => {
    const decoder = sized(string, { size: -3 });
    expect(() => decoder.verify('')).toThrow('Too long, must be -3 chars'); // nonsensical but hey, it's what you said
    expect(() => decoder.verify('hello')).toThrow('Too long, must be -3 chars'); // nonsensical but hey, it's what you said
  });

  test('invalid range where min > max (string)', () => {
    const decoder = sized(string, { min: 5, max: -3 });
    // Nothing can pass: short strings fail min, long strings fail max
    expect(() => decoder.verify('')).toThrow('Too short, must be at least 5 chars');
    expect(() => decoder.verify('hi')).toThrow('Too short, must be at least 5 chars');
    expect(() => decoder.verify('hello')).toThrow('Too long, must be at most -3 chars'); // nonsensical but hey, it's what you said
  });

  test('invalid range where min > max (array)', () => {
    const decoder = sized(array(number), { min: 5, max: -3 });
    expect(() => decoder.verify([])).toThrow('Must have at least 5 items'); // nonsensical but hey, it's what you said
    expect(() => decoder.verify([1, 2, 3])).toThrow('Must have at least 5 items'); // nonsensical but hey, it's what you said
  });

  test('size takes precedence over min', () => {
    const decoder = sized(
      string,
      // @ts-expect-error - size + min is not a valid combo
      { size: 3, min: 10 },
    );
    expect(decoder.verify('abc')).toBe('abc');
    expect(() => decoder.verify('ab')).toThrow('Too short, must be 3 chars');
    expect(() => decoder.verify('abcd')).toThrow('Too long, must be 3 chars');
  });

  test('size takes precedence over max', () => {
    const decoder = sized(
      string,
      // @ts-expect-error - size + max is not a valid combo
      { size: 3, max: 1 },
    );
    expect(decoder.verify('abc')).toBe('abc');
    expect(() => decoder.verify('ab')).toThrow('Too short, must be 3 chars');
    expect(() => decoder.verify('abcd')).toThrow('Too long, must be 3 chars');
  });
});

describe('uuid', () => {
  const decoder = uuid;

  test('accepts', () => {
    expect(decoder.verify('123e4567-e89b-12d3-a456-426614174000')).toBe(
      '123e4567-e89b-12d3-a456-426614174000',
    );
    expect(decoder.verify('123e4567-e89b-42d3-a456-426614174000')).toBe(
      '123e4567-e89b-42d3-a456-426614174000',
    );
    expect(decoder.verify('123E4567-E89B-12D3-A456-426614174000')).toBe(
      '123E4567-E89B-12D3-A456-426614174000',
    );
    expect(decoder.verify('123E4567-E89B-42d3-A456-426614174000')).toBe(
      '123E4567-E89B-42d3-A456-426614174000',
    );
  });

  test('accepts every RFC 9562 version, and the Nil and Max UUIDs', () => {
    for (const value of [
      '1ec9414c-232a-6b00-b3c8-9f6bdeced846', // v6
      '017f22e2-79b0-7cc3-98c4-dc0c0c07398f', // v7
      '2489e9ad-2ee2-8e00-8ec9-32d5f69181c0', // v8
      '00000000-0000-0000-0000-000000000000', // Nil
      'ffffffff-ffff-ffff-ffff-ffffffffffff', // Max
      'FFFFFFFF-FFFF-FFFF-FFFF-FFFFFFFFFFFF', // Max
    ]) {
      expect(decoder.verify(value)).toBe(value);
    }
  });

  test('rejects', () => {
    expect(decoder.decode('123e4567-e89b-12d3-a456-42661417400x').ok).toBe(false);
    expect(decoder.decode('123e4567e89b12d3a456426614174000').ok).toBe(false);
    expect(decoder.decode('x123e4567-e89b-12d3-a456-426614174000').ok).toBe(false);
    expect(decoder.decode('123e4567-e89b-12d3-a456-426614174000x').ok).toBe(false);
  });

  test('rejects an out-of-range version', () => {
    expect(decoder.decode('123e4567-e89b-02d3-a456-426614174000').ok).toBe(false);
    expect(decoder.decode('123e4567-e89b-92d3-a456-426614174000').ok).toBe(false);
    expect(decoder.decode('123e4567-e89b-f2d3-a456-426614174000').ok).toBe(false);
  });

  test('rejects an out-of-range variant', () => {
    expect(decoder.decode('123e4567-e89b-42d3-0456-426614174000').ok).toBe(false);
    expect(decoder.decode('123e4567-e89b-42d3-7456-426614174000').ok).toBe(false);
    expect(decoder.decode('123e4567-e89b-42d3-c456-426614174000').ok).toBe(false);
  });

  test('rejects strings that only look like Nil or Max', () => {
    expect(decoder.decode('00000000-0000-0000-0000-000000000001').ok).toBe(false);
    expect(decoder.decode('ffffffff-ffff-ffff-ffff-fffffffffffe').ok).toBe(false);
  });
});

describe('uuidv1', () => {
  const decoder = uuidv1;

  test('accepts', () => {
    expect(uuidv1.verify('123e4567-e89b-12d3-a456-426614174000')).toBe(
      '123e4567-e89b-12d3-a456-426614174000',
    );
    expect(uuidv1.verify('123E4567-E89B-12D3-A456-426614174000')).toBe(
      '123E4567-E89B-12D3-A456-426614174000',
    );
  });

  test('rejects', () => {
    expect(decoder.decode('123e4567-e89b-12d3-a456-42661417400x').ok).toBe(false);
    expect(decoder.decode('123E4567-E89B-42d3-A456-426614174000').ok).toBe(false);
    expect(decoder.decode('123e4567e89b12d3a456426614174000').ok).toBe(false);
  });

  test('rejects an out-of-range variant', () => {
    expect(decoder.decode('123e4567-e89b-12d3-c456-426614174000').ok).toBe(false);
  });
});

describe('uuidv4', () => {
  const decoder = uuidv4;

  test('accepts', () => {
    expect(decoder.verify('123e4567-e89b-42d3-a456-426614174000')).toBe(
      '123e4567-e89b-42d3-a456-426614174000',
    );
    expect(decoder.verify('123E4567-E89B-42D3-A456-426614174000')).toBe(
      '123E4567-E89B-42D3-A456-426614174000',
    );
  });

  test('rejects', () => {
    expect(decoder.decode('123e4567-e89b-42d3-a456-42661417400x').ok).toBe(false);
    expect(decoder.decode('123E4567-E89B-12d3-A456-426614174000').ok).toBe(false);
    expect(decoder.decode('123e4567e89b42d3a456426614174000').ok).toBe(false);
  });

  test('rejects an out-of-range variant', () => {
    expect(decoder.decode('123e4567-e89b-42d3-c456-426614174000').ok).toBe(false);
  });
});

describe('ksuid', () => {
  const decoder = ksuid();

  test('accepts', () => {
    for (const value of [
      '0ujtsYcgvSTl8PAuAdqWYSMnLOv',
      '2Mqa4pQkW8bKyL0y8ZeTXlNb6Xm',
      '000000000000000000000000000', // Nil
      'aWgEPTl1tmebfsQzFP4bxwgy80V', // Max
    ]) {
      expect(decoder.verify(value)).toBe(value);
    }
  });

  test('rejects', () => {
    expect(decoder.decode('0ujtsYcgvSTl8PAuAdqWYSMnLO').ok).toBe(false); // too short
    expect(decoder.decode('0ujtsYcgvSTl8PAuAdqWYSMnLOvx').ok).toBe(false); // too long
    expect(decoder.decode('0ujtsYcgvSTl8PAuAdqWYSMnLO-').ok).toBe(false);
    expect(decoder.decode('0ujtsYcgvSTl8PAuAdqWYSMnLO_').ok).toBe(false);
    expect(decoder.decode('').ok).toBe(false);
    expect(decoder.decode(42).ok).toBe(false);
  });

  test('rejects values above the 160-bit max', () => {
    expect(decoder.decode('aWgEPTl1tmebfsQzFP4bxwgy80W').ok).toBe(false);
    expect(decoder.decode('zzzzzzzzzzzzzzzzzzzzzzzzzzz').ok).toBe(false);
    expect(() => decoder.verify('zzzzzzzzzzzzzzzzzzzzzzzzzzz')).toThrow('Must be ksuid');
  });

  test('with prefix', () => {
    const decoder = ksuid({ prefix: 'msg_' });
    expect(decoder.verify('msg_0ujtsYcgvSTl8PAuAdqWYSMnLOv')).toBe(
      'msg_0ujtsYcgvSTl8PAuAdqWYSMnLOv',
    );
    expect(() => decoder.verify('0ujtsYcgvSTl8PAuAdqWYSMnLOv')).toThrow(
      "Must start with 'msg_'",
    );
    expect(() => decoder.verify('usr_0ujtsYcgvSTl8PAuAdqWYSMnLOv')).toThrow(
      "Must start with 'msg_'",
    );
    expect(() => decoder.verify('msg_0ujtsYcgvSTl8PAuAdqWYSMnLO')).toThrow(
      'Must be ksuid',
    );
    expect(() => decoder.verify('msg_x0ujtsYcgvSTl8PAuAdqWYSMnLOv')).toThrow(
      'Must be ksuid',
    );
    expect(() => decoder.verify('msg_zzzzzzzzzzzzzzzzzzzzzzzzzzz')).toThrow(
      'Must be ksuid',
    );
    expect(() => decoder.verify(42)).toThrow('Must be string');
  });
});
