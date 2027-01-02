import { trailingAverages } from './categoryTrends';

it('averages each month with the two before it', () => {
  expect(trailingAverages([300, 0, 600, 900])).toEqual([300, 500]);
});

it('has nothing to say without a full window', () => {
  expect(trailingAverages([300, 600])).toEqual([]);
});
