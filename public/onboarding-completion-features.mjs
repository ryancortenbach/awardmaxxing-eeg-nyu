import { setupDiscoveryFeed, setupMatchPreview } from './home-assets/discovery-demos.mjs?v=23';

export const contestDiscoveryMarkup = `
  <div class="home-discovery onb-contest-discovery" data-home-discovery data-contest-feed-pending>
    <div class="home-discovery-window" role="region" aria-label="Scholarship notification demo" tabindex="0">
      <ul class="home-discovery-list">
        <li data-discovery-depth="0">
          <div class="home-discovery-card">
            <span class="home-discovery-sponsor-icon"><img src="/home-assets/discovery/equitable.webp?v=2" width="42" height="42" alt=""></span>
            <div class="home-discovery-card-copy">
              <strong title="Equitable Excellence Scholarship">Equitable Excellence Scholarship</strong>
              <span class="home-discovery-card-meta" title="Public high school seniors">Public high school seniors</span>
              <span class="home-discovery-stamp"><svg width="12" height="12" viewBox="0 0 18 18" fill="none" aria-hidden="true"><circle cx="9" cy="9" r="7.25"/><path d="M9 4.75V9l3.25 2.25"/></svg><time data-discovery-age="180" data-discovery-format="relative">3 hours ago</time></span>
            </div>
            <div class="home-discovery-award"><b>$5,000</b><span>per year</span></div>
          </div>
        </li>
        <li data-discovery-depth="1">
          <div class="home-discovery-card">
            <span class="home-discovery-sponsor-icon"><img src="/home-assets/discovery/dell-scholars.webp?v=2" width="42" height="42" alt=""></span>
            <div class="home-discovery-card-copy">
              <strong title="Dell Scholars Program">Dell Scholars Program</strong>
              <span class="home-discovery-card-meta" title="Pell-eligible Texas high school seniors">Pell-eligible Texas seniors</span>
              <span class="home-discovery-stamp"><svg width="12" height="12" viewBox="0 0 18 18" fill="none" aria-hidden="true"><circle cx="9" cy="9" r="7.25"/><path d="M9 4.75V9l3.25 2.25"/></svg><time data-discovery-age="72" data-discovery-format="clock">1 hour ago</time></span>
            </div>
            <div class="home-discovery-award"><b>$20,000</b><span>total</span></div>
          </div>
        </li>
        <li data-discovery-depth="2">
          <div class="home-discovery-card">
            <span class="home-discovery-sponsor-icon"><img src="/home-assets/logos/us/penn-state-128.webp" width="42" height="42" alt=""></span>
            <div class="home-discovery-card-copy">
              <strong title="Braddock Scholarship">Braddock Scholarship</strong>
              <span class="home-discovery-card-meta" title="Incoming science students at Penn State">Incoming science students</span>
              <span class="home-discovery-stamp"><svg width="12" height="12" viewBox="0 0 18 18" fill="none" aria-hidden="true"><circle cx="9" cy="9" r="7.25"/><path d="M9 4.75V9l3.25 2.25"/></svg><time data-discovery-age="300" data-discovery-format="relative">5 hours ago</time></span>
            </div>
            <div class="home-discovery-award"><b>$10,000</b><span>max per year</span></div>
          </div>
        </li>
        <li data-discovery-depth="3">
          <div class="home-discovery-card">
            <span class="home-discovery-sponsor-icon"><img src="/home-assets/logos/us/auburn-symbol-128.webp" width="42" height="42" alt=""></span>
            <div class="home-discovery-card-copy">
              <strong title="National Scholars Presidential Scholarship">National Scholars Presidential Scholarship</strong>
              <span class="home-discovery-card-meta" title="Alabama National Merit Finalists">Alabama National Merit Finalists</span>
              <span class="home-discovery-stamp"><svg width="12" height="12" viewBox="0 0 18 18" fill="none" aria-hidden="true"><circle cx="9" cy="9" r="7.25"/><path d="M9 4.75V9l3.25 2.25"/></svg><time data-discovery-age="1260" data-discovery-format="clock">21 hours ago</time></span>
            </div>
            <div class="home-discovery-award"><b>$11,000</b><span>per year</span></div>
          </div>
        </li>
        <li data-discovery-depth="4" hidden>
          <div class="home-discovery-card">
            <span class="home-discovery-sponsor-icon"><img src="/home-assets/discovery/horatio.webp" width="42" height="42" alt=""></span>
            <div class="home-discovery-card-copy">
              <strong title="Horatio Alger National Scholarship">Horatio Alger National Scholarship</strong>
              <span class="home-discovery-card-meta" title="High school juniors with financial need">Juniors with financial need</span>
              <span class="home-discovery-stamp"><svg width="12" height="12" viewBox="0 0 18 18" fill="none" aria-hidden="true"><circle cx="9" cy="9" r="7.25"/><path d="M9 4.75V9l3.25 2.25"/></svg><time data-discovery-age="40" data-discovery-format="relative">40 minutes ago</time></span>
            </div>
            <div class="home-discovery-award"><b>$25,000</b><span>total</span></div>
          </div>
        </li>
        <li data-discovery-depth="5" hidden>
          <div class="home-discovery-card">
            <span class="home-discovery-sponsor-icon"><img src="/home-assets/discovery/amazon-future-engineer.webp" width="42" height="42" alt=""></span>
            <div class="home-discovery-card-copy">
              <strong title="Amazon Future Engineer Scholarship">Amazon Future Engineer</strong>
              <span class="home-discovery-card-meta" title="Seniors studying computing or engineering">Computing or engineering</span>
              <span class="home-discovery-stamp"><svg width="12" height="12" viewBox="0 0 18 18" fill="none" aria-hidden="true"><circle cx="9" cy="9" r="7.25"/><path d="M9 4.75V9l3.25 2.25"/></svg><time data-discovery-age="205" data-discovery-format="clock">3 hours ago</time></span>
            </div>
            <div class="home-discovery-award"><b>$40,000</b><span>maximum</span></div>
          </div>
        </li>
      </ul>
    </div>
  </div>`;

export const contestFilterMarkup = `
      <div class="home-match-demo onb-contest-feature" data-home-match-demo>
        <div class="home-match-filters" role="group" aria-label="Filter scholarships">
          <div class="home-match-filter-set" data-filter-set>
          <button type="button" class="home-match-filter" data-match-filter="stem" data-match-more-count="40+" aria-controls="onb-feature-match-results" aria-label="STEM" aria-pressed="true">
            <svg width="16" height="16" viewBox="0 0 18 18" fill="currentColor" aria-hidden="true"><rect x="4" y="4" width="10" height="10" rx="2.4" opacity=".42"/><path d="M7 1h1.5v4H7zm2.5 0H11v4H9.5zM7 13h1.5v4H7zm2.5 0H11v4H9.5zM1 7h4v1.5H1zm0 2.5h4V11H1zM13 7h4v1.5h-4zm0 2.5h4V11h-4z"/><rect x="7" y="7" width="4" height="4" rx="1"/></svg>
            <span>STEM</span>
          </button>
          <button type="button" class="home-match-filter" data-match-filter="first-gen" data-match-more-count="62+" aria-controls="onb-feature-match-results" aria-label="First-generation students" aria-pressed="false">
            <svg width="16" height="16" aria-hidden="true"><use href="/onboarding-choice-icons.svg#education-undergraduate"/></svg>
            <span>First Gen</span>
          </button>
          <button type="button" class="home-match-filter" data-match-filter="seniors" data-match-more-count="99+" aria-controls="onb-feature-match-results" aria-label="High school seniors" aria-pressed="false">
            <svg width="16" height="16" aria-hidden="true"><use href="/onboarding-choice-icons.svg#school-year-four"/></svg>
            <span>HS Seniors</span>
          </button>
          </div>
        </div>
        <div class="onb-filter-results">
          <ul class="home-match-results" id="onb-feature-match-results" aria-label="Example scholarship results">
          <li class="home-discovery-card" data-match-tags="stem">
        <span class="home-discovery-sponsor-icon"><img src="/home-assets/discovery/amazon-future-engineer.webp" width="42" height="42" alt=""></span>
        <div class="home-discovery-card-copy">
          <strong title="Amazon Future Engineer">Amazon Future Engineer</strong>
          <span class="home-discovery-card-meta" title="Computing or engineering">CS or engineering</span>
        </div>
        <div class="home-discovery-award"><b>$40,000</b><span>maximum</span></div>
      </li>
          <li class="home-discovery-card" data-match-tags="stem">
        <span class="home-discovery-sponsor-icon"><img src="/home-assets/discovery/rosso-service.webp" width="42" height="42" alt=""></span>
        <div class="home-discovery-card-copy">
          <strong title="Engineering Excellence">Engineering Excellence</strong>
          <span class="home-discovery-card-meta" title="Engineering undergrads">Engineering undergrads</span>
        </div>
        <div class="home-discovery-award"><b>$1,000</b></div>
      </li>
          <li class="home-discovery-card" data-match-tags="stem">
        <span class="home-discovery-sponsor-icon"><img src="/home-assets/discovery/aiaa.webp" width="42" height="42" alt=""></span>
        <div class="home-discovery-card-copy">
          <strong title="Steve L. Karman Jr. Scholarship">Steve L. Karman Jr. Scholarship</strong>
          <span class="home-discovery-card-meta" title="Aerospace engineering">Aerospace engineering</span>
        </div>
        <div class="home-discovery-award"><b>$10,000</b></div>
      </li>
          <li class="home-discovery-card" data-match-tags="stem">
        <span class="home-discovery-sponsor-icon" aria-hidden="true"><img src="/home-assets/logos/us/penn-state-128.webp" width="42" height="42" alt=""></span>
        <div class="home-discovery-card-copy"><strong title="Braddock Scholarship">Braddock Scholarship</strong><span class="home-discovery-card-meta" title="Incoming science students">Science freshmen</span></div>
        <div class="home-discovery-award"><b>$10,000</b><span>max per year</span></div>
      </li>
          <li class="home-discovery-card" data-match-tags="first-gen" hidden>
        <span class="home-discovery-sponsor-icon"><img src="/home-assets/discovery/john-ramirez.webp" width="42" height="42" alt=""></span>
        <div class="home-discovery-card-copy">
          <strong title="John Ramirez Jr. Scholarship">John Ramirez Jr. Scholarship</strong>
          <span class="home-discovery-card-meta" title="First-generation college students">First-gen college students</span>
        </div>
        <div class="home-discovery-award"><b>$1,000</b></div>
      </li>
          <li class="home-discovery-card" data-match-tags="first-gen" hidden>
        <span class="home-discovery-sponsor-icon"><img src="/home-assets/discovery/rsm-us.webp" width="42" height="42" alt=""></span>
        <div class="home-discovery-card-copy">
          <strong title="RSM First Generation Scholarship">RSM First Generation</strong>
          <span class="home-discovery-card-meta" title="First-gen business or tech students">Business or tech majors</span>
        </div>
        <div class="home-discovery-award"><b>$30,000</b><span>maximum</span></div>
      </li>
          <li class="home-discovery-card" data-match-tags="first-gen" hidden>
        <span class="home-discovery-sponsor-icon"><img src="/home-assets/discovery/aspireopen.webp" width="42" height="42" alt=""></span>
        <div class="home-discovery-card-copy">
          <strong title="Reyes Family Scholarship">Reyes Family Scholarship</strong>
          <span class="home-discovery-card-meta" title="First-generation seniors and undergrads">Seniors and undergrads</span>
        </div>
        <div class="home-discovery-award"><b>$5,000</b></div>
      </li>
          <li class="home-discovery-card" data-match-tags="first-gen" hidden>
        <span class="home-discovery-sponsor-icon" aria-hidden="true"><img src="/home-assets/discovery/apia-scholars.webp" width="42" height="42" alt=""></span>
        <div class="home-discovery-card-copy"><strong title="APIA Scholars Scholarship">APIA Scholars Scholarship</strong><span class="home-discovery-card-meta" title="Priority includes first-generation students">First-gen focus</span></div>
        <div class="home-discovery-award"><b>$20,000</b><span>maximum</span></div>
      </li>
          <li class="home-discovery-card" data-match-tags="seniors" hidden>
        <span class="home-discovery-sponsor-icon"><img src="/home-assets/discovery/amazon-future-engineer.webp" width="42" height="42" alt=""></span>
        <div class="home-discovery-card-copy">
          <strong title="Amazon Future Engineer">Amazon Future Engineer</strong>
          <span class="home-discovery-card-meta" title="Computing or engineering">CS or engineering</span>
        </div>
        <div class="home-discovery-award"><b>$40,000</b><span>maximum</span></div>
      </li>
          <li class="home-discovery-card" data-match-tags="seniors" hidden>
        <span class="home-discovery-sponsor-icon"><img src="/home-assets/discovery/equitable.webp?v=2" width="42" height="42" alt=""></span>
        <div class="home-discovery-card-copy">
          <strong title="Equitable Excellence Scholarship">Equitable Excellence Scholarship</strong>
          <span class="home-discovery-card-meta" title="Public high school seniors">Public high school seniors</span>
        </div>
        <div class="home-discovery-award"><b>$5,000</b><span>per year</span></div>
      </li>
          <li class="home-discovery-card" data-match-tags="seniors" hidden>
        <span class="home-discovery-sponsor-icon"><img src="/home-assets/discovery/dell-scholars.webp?v=2" width="42" height="42" alt=""></span>
        <div class="home-discovery-card-copy">
          <strong title="Dell Scholars Program">Dell Scholars Program</strong>
          <span class="home-discovery-card-meta" title="Pell-eligible Texas seniors">Pell-eligible seniors</span>
        </div>
        <div class="home-discovery-award"><b>$20,000</b><span>total</span></div>
      </li>
          <li class="home-discovery-card" data-match-tags="seniors" hidden>
        <span class="home-discovery-sponsor-icon" aria-hidden="true"><img src="/home-assets/logos/us/auburn-symbol-128.webp" width="42" height="42" alt=""></span>
        <div class="home-discovery-card-copy"><strong title="National Scholars Presidential Scholarship">National Scholars Presidential Scholarship</strong><span class="home-discovery-card-meta" title="Alabama National Merit Finalists">AL Merit Finalists</span></div>
        <div class="home-discovery-award"><b>$11,000</b><span>per year</span></div>
      </li>
          </ul>
          <p class="onb-filter-more" data-match-more>40+ more scholarships</p>
        </div>
        <span class="home-match-cursor" aria-hidden="true"><svg width="20" height="24" viewBox="0 0 20 24" fill="none"><path d="M2 2 17.8 11.1 10.6 12.7 7.2 19.3Z" fill="#121723" stroke="#fff" stroke-width="1.6" stroke-linejoin="round"/></svg></span>
      </div>`;

export function mountContestFeatures(root) {
  const discovery = root.querySelector('[data-home-discovery]');
  if (discovery) {
    const start = () => {
      discovery.removeAttribute('data-contest-feed-pending');
      return setupDiscoveryFeed(discovery);
    };
    const intro = root.querySelector('.onb-contest-intro');
    const move = intro?.getAnimations().find(animation => animation.animationName === 'onb-contest-intro-up');
    if (!move) return start();
    let active = true;
    let stop;
    const show = () => {
      if (active) stop = start();
    };
    void move.finished.then(show, show);
    return () => {
      active = false;
      stop?.();
    };
  }
  return setupMatchPreview(root.querySelector('[data-home-match-demo]'));
}
