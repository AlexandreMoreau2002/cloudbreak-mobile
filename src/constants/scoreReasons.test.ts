import { isClearSky, isOvercastSummit } from '@/constants/scoreReasons';

describe('scoreReasons', () => {
  it('isClearSky : vrai uniquement pour none + score.context.none.clear_sky', () => {
    expect(isClearSky({ verdict: 'none', context_code: 'score.context.none.clear_sky' })).toBe(true);
    expect(isClearSky({ verdict: 'none', context_code: 'score.context.none.overcast_summit' })).toBe(false);
    expect(isClearSky({ verdict: 'none', context_code: null })).toBe(false);
    expect(isClearSky({ verdict: 'low', context_code: 'score.context.none.clear_sky' })).toBe(false);
  });

  it('isOvercastSummit : vrai uniquement pour none + score.context.none.overcast_summit', () => {
    expect(isOvercastSummit({ verdict: 'none', context_code: 'score.context.none.overcast_summit' })).toBe(true);
    expect(isOvercastSummit({ verdict: 'none', context_code: 'score.context.none.clear_sky' })).toBe(false);
    expect(isOvercastSummit({ verdict: 'high', context_code: 'score.context.none.overcast_summit' })).toBe(false);
  });
});
