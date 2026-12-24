const { etbToMinor, minorToEtb } = require('../src/shared/etb');

describe('ETB conversion', () => {
  test.each([
    ['0', 0],
    ['0.01', 1],
    ['12.3', 1230],
    ['12550.99', 1255099],
  ])('converts %s without floating point arithmetic', (text, minor) => {
    expect(etbToMinor(text)).toBe(minor);
    expect(etbToMinor(minorToEtb(minor))).toBe(minor);
  });

  test.each(['-1', '1.001', '1e2', '', ' 2', 0.1, null, '90071992547410'])(
    'rejects unsupported decimal input %s',
    (value) => expect(() => etbToMinor(value)).toThrow(),
  );

  test.each([-1, 0.1, Infinity, Number.MAX_SAFE_INTEGER + 1])(
    'rejects invalid santim %s',
    (value) => expect(() => minorToEtb(value)).toThrow(),
  );
});
