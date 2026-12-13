import { admissionAwards } from './admission-awards.mjs';
import { interviewReviewedAwards } from './interview-reviewed-awards.mjs';
import { mergeFacebookPublication } from './facebook-collector/publication-catalog.mjs';
import { reviewedBackgroundAwards } from './reviewed-background-awards.mjs';
import { reviewedReferenceAwards, withReferenceSponsorReview } from './reviewed-reference-awards.mjs';
import { withReviewedStudyRequirements } from './sponsor-study-requirements.mjs';
import { graduateAssistantships, withReviewedGraduateFunding } from './graduate-funding-awards.mjs';
import ucaNursing from './public-uca-nursing-awards.json' with { type: 'json' };

export function mergeReviewedPublication(snapshot, facebook, now) {
  const reviewed = [...interviewReviewedAwards, ...graduateAssistantships, ...facebook, ...admissionAwards,
    ...reviewedBackgroundAwards, ...reviewedReferenceAwards, ...ucaNursing.awards];
  return mergeFacebookPublication(snapshot, reviewed, now)
    .map(record => withReviewedGraduateFunding(withReviewedStudyRequirements(withReferenceSponsorReview(record))));
}
