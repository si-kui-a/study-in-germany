/**
 * Single owner of the resource-library data map: the category pages and the
 * board's community list both read from here, so a URL is edited in one JSON.
 */
import type { Recommendation } from './recommendation';
import financeData from '../data/recommendations/finance.json';
import transportData from '../data/recommendations/transport.json';
import telecomData from '../data/recommendations/telecom.json';
import housingData from '../data/recommendations/housing.json';
import lookupData from '../data/recommendations/lookup.json';
import scholarshipData from '../data/recommendations/scholarship.json';
import expenseData from '../data/recommendations/expense.json';
import immigrationData from '../data/recommendations/immigration.json';
import generalData from '../data/recommendations/general.json';
import germanLearningData from '../data/recommendations/german_learning.json';
import careerData from '../data/recommendations/career.json';

export const DATA_MAP: Record<string, Recommendation[]> = {
  finance: financeData as Recommendation[],
  transport: transportData as Recommendation[],
  telecom: telecomData as Recommendation[],
  housing: housingData as Recommendation[],
  lookup: lookupData as Recommendation[],
  scholarship: scholarshipData as Recommendation[],
  expense: expenseData as Recommendation[],
  immigration: immigrationData as Recommendation[],
  general: generalData as Recommendation[],
  german_learning: germanLearningData as Recommendation[],
  career: careerData as Recommendation[],
};

export const ALL_RECOMMENDATIONS: Recommendation[] = Object.values(DATA_MAP).flat();
