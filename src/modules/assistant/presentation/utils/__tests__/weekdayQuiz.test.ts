import { quizVerdict, rankDays } from '../weekdayQuiz';

// November's averages, Monday first: Saturday is the top, Friday the runner-up.
const AVG = [57_200, 53_500, 99_500, 88_000, 121_500, 173_500, 83_300];
const SATURDAY = 5;
const FRIDAY = 4;
const MONDAY = 0;

describe('rankDays', () => {
  it('orders the week from most to least expensive', () => {
    expect(rankDays(AVG)).toEqual([5, 4, 2, 3, 6, 0, 1]);
  });

  it('keeps the week order on a tie', () => {
    expect(rankDays([10, 20, 20])).toEqual([1, 2, 0]);
  });
});

describe('quizVerdict', () => {
  it('right on the day', () => {
    expect(quizVerdict(SATURDAY, AVG, SATURDAY)).toBe('hit');
  });

  it('the runner-up is «casi»', () => {
    expect(quizVerdict(FRIDAY, AVG, SATURDAY)).toBe('close');
  });

  it('anything else is «ni cerca»', () => {
    expect(quizVerdict(MONDAY, AVG, SATURDAY)).toBe('miss');
  });

  it('skipping is its own answer', () => {
    expect(quizVerdict(null, AVG, SATURDAY)).toBe('skipped');
  });

  it('a day that costs exactly as much as the top one counts as right', () => {
    expect(quizVerdict(2, [10, 30, 30], 1)).toBe('hit');
  });
});
