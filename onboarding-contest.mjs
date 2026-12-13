import { nextChapterAwardAmount, nextChapterAwardId, nextChapterAwardName, nextChapterWordCount } from './public/reference-practice-application.mjs';

export function nextChapterOnboardingContest(origin) {
  return {
    id: nextChapterAwardId,
    name: nextChapterAwardName,
    amount: nextChapterAwardAmount,
    currency: 'USD',
    deadline: '2026-12-08',
    deadlineTimeZone: 'America/New_York',
    sourceName: 'AwardMaxxing',
    sourceUrl: new URL('/onboarding', origin).href,
    countries: ['United States', 'Canada'],
    levels: ['High school', 'Undergraduate', 'Graduate school', 'Continuing or nontraditional'],
    essayRequirements: 'Describe a moment that changed how you learn. What did you do next, and how will it shape what you hope to study or build?',
    essayPolicy: 'draft',
    essayMaxWords: nextChapterWordCount,
  };
}
