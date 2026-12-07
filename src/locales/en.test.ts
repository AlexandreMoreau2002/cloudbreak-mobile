import en from '@/locales/en';

describe('locale en', () => {
  it('expose les clés critiques de navigation, profile et home', () => {
    expect(en.nav.home).toBe('Home');
    expect(en.profile.languageFr).toBe('FR');
    expect(en.home.today).toBe('Today');
  });

  it('expose les libellés de score attendus', () => {
    expect(en.score.label.none).toBe('No clouds');
    expect(en.score.context.none.clear_sky).toContain('No clouds');
    expect(en.score.context.none.overcast_summit).toContain('at or above the summit');
  });

  it('expose the reset namespace with critical labels', () => {
    expect(en.reset.requestTitle).toBe('Reset your password');
    expect(en.reset.send).toBe('Send code');
    expect(en.reset.resendWait).toBe('Resend in {{count}}s');
    expect(en.reset.errorPassword).toBe('Use at least 8 characters, including uppercase, lowercase, a number, and a symbol.');
    expect(en.reset.errorRateLimit).toBe('Too many requests. Try again in a few minutes.');
  });
});
