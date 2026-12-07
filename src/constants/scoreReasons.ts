/**
 * Codes de raison du contrat score (story 11.1) utilisés par l'affichage.
 *
 * Le soleil n'est affiché que pour `none.clear_sky` : on voit le ciel d'en bas.
 * Une couche au niveau ou au-dessus du sommet (`none.overcast_summit`) ou une
 * base nuageuse absente (`cloud_base === null`) ne donnent jamais de soleil.
 */
import type { ScoreResponse } from '@/services/mockData/types';

export const CONTEXT_CLEAR_SKY = 'score.context.none.clear_sky';
export const CONTEXT_OVERCAST_SUMMIT = 'score.context.none.overcast_summit';
export const REASON_WEATHER_INCOMPLETE = 'score.unavailable.weather_incomplete';

export function isClearSky(score: Pick<ScoreResponse, 'verdict' | 'context_code'>): boolean {
  return score.verdict === 'none' && score.context_code === CONTEXT_CLEAR_SKY;
}

export function isOvercastSummit(score: Pick<ScoreResponse, 'verdict' | 'context_code'>): boolean {
  return score.verdict === 'none' && score.context_code === CONTEXT_OVERCAST_SUMMIT;
}
