import { deliveryRouteHash } from './recipes.mjs';

// This in-memory fixture exercises billing gates without sending a scholarship application.
export function recipesWithTestDelivery(award, recipe) {
  const receipt = 'AP-12345678';
  const proof = { routeHash: deliveryRouteHash(award, recipe), sponsorReceipt: receipt,
    reloadedReceipt: receipt, retryReceipt: receipt, observedSends: 1 };
  return {
    get: id => id === award.id ? recipe : null,
    ids: () => [award.id],
    deliveryProof: id => id === award.id ? proof : null,
  };
}
