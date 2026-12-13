(() => {
  const key = 'awardmaxxing.homepageCta.v1';
  let arm;
  try {
    arm = localStorage.getItem(key);
  } catch {
    // Storage can be unavailable in private or restricted browser contexts.
  }
  if (arm !== 'control' && arm !== 'find') {
    arm = Math.random() < 0.7 ? 'control' : 'find';
    try {
      localStorage.setItem(key, arm);
    } catch {
      // The selected label can still be used for this page view.
    }
  }
  const hero = document.querySelector('[data-onboarding-cta="home_hero"]');
  for (const label of hero?.querySelectorAll('[data-homepage-arm]') ?? []) {
    label.hidden = label.dataset.homepageArm !== arm;
  }
})();
