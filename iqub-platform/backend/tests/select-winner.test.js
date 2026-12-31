const { selectWinner } = require('../src/modules/draws/select-winner');

test('selects from the eligible list using the supplied random index', () => {
  const randomIndex = jest.fn(() => 1);
  expect(selectWinner(['a', 'b'], randomIndex)).toBe('b');
  expect(randomIndex).toHaveBeenCalledWith(2);
});

test('uses the default random source for a single candidate', () => {
  expect(selectWinner(['only'])).toBe('only');
});

test('rejects an empty list and an invalid index', () => {
  expect(() => selectWinner([])).toThrow('NO_ELIGIBLE_MEMBERS');
  expect(() => selectWinner(['a'], () => 1)).toThrow(RangeError);
});
