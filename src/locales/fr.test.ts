import en from '@/locales/en';
import fr from '@/locales/fr';

describe('locale fr', () => {
  it('expose les clés critiques de navigation, profile et home', () => {
    expect(fr.nav.home).toBe('Accueil');
    expect(fr.profile.languageEn).toBe('EN');
    expect(fr.home.today).toBe("Aujourd'hui");
  });

  it('expose les libellés de score attendus', () => {
    expect(fr.score.label.none).toBe('Pas de nuages');
    expect(fr.score.context.none.clear_sky).toContain('Pas de nuages');
    expect(fr.score.context.none.overcast_summit).toContain('niveau du sommet');
    expect(fr.score.overcast).toBe('Couvert');
  });

  it('ne garde plus les codes none disparus du contrat 11.1', () => {
    expect(Object.keys(fr.score.context.none).sort()).toEqual(['clear_sky', 'overcast_summit']);
    expect(Object.keys(en.score.context.none).sort()).toEqual(['clear_sky', 'overcast_summit']);
  });

  it('expose le namespace reset avec les libellés critiques', () => {
    expect(fr.reset.requestTitle).toBe('Réinitialise ton mot de passe');
    expect(fr.reset.send).toBe('Envoyer le code');
    expect(fr.reset.resendWait).toBe('Renvoyer dans {{count}} s');
    expect(fr.reset.errorPassword).toBe('Utilise au moins 8 caractères, avec une majuscule, une minuscule, un chiffre et un symbole.');
    expect(fr.reset.errorRateLimit).toBe('Trop de demandes. Réessaie dans quelques minutes.');
  });

  it('garde la parité des clés reset avec la locale anglaise', () => {
    expect(Object.keys(fr.reset).sort()).toEqual(Object.keys(en.reset).sort());
  });
});
