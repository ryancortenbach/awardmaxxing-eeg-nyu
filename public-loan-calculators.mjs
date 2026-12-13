import { loanCalculatorMarkup } from './public/home-assets/loan-calculators.mjs';
import { scholarshipBreadcrumb } from './public-scholarship-layout.mjs';

const repaymentCalculator = 'https://studentaid.gov/articles/repayment-calculator/';
const repaymentPlans = 'https://studentaid.gov/manage-loans/repayment/plans';
const guides = {
  'student-loan-calculator': {
    mode: 'repayment',
    title: 'Student Loan Calculator',
    metaTitle: 'Student Loan Calculator: Monthly Payment & Total Interest',
    description: 'Estimate your monthly student loan payment, total interest, and time to payoff. See what an extra monthly payment can save.',
    heading: 'How your payment is calculated',
    guide: 'With fixed monthly payments, interest accrues on the outstanding balance. Each payment covers accrued interest and then reduces principal. Paying down principal sooner means less interest can accrue in later months.',
    note: `The sample uses a 10-year term. Enter the terms of your loan for a closer estimate or compare <a class="text-accent underline" href="${repaymentPlans}">federal repayment plans</a>. The calculator assumes monthly compounding and excludes fees, pauses, and rate changes.`,
    relatedLabel: 'Borrowing for school?',
    related: [['Estimate your federal aid first', '/tools/fafsa-estimator']],
    banner: 'Borrow less with scholarships',
    questions: [
      ['How is my monthly payment calculated?', 'The calculator uses your balance, annual rate, and repayment term to estimate a fixed monthly payment that pays off the balance by the end of the term.'],
      ['How much do extra payments actually help?', 'The amount saved depends on your balance, interest rate, and how long you have left. Enter an extra monthly payment to see the change. Ask your servicer how it applies amounts paid above the minimum.'],
      ['What interest rate should I enter?', 'Use the annual interest rate listed for your loan. If you have loans with different rates or terms, estimate each loan separately.'],
      ['What about income-driven repayment plans?', 'Federal income-driven plans can base payments on income and household size. Use the federal repayment calculator to compare those plans. This tool models fixed payments.'],
      ['How do I borrow less in the first place?', 'Compare your schools’ net prices and look for grants and scholarships before deciding how much to borrow.'],
    ],
  },
  'scholarship-vs-loan-calculator': {
    mode: 'scholarship',
    title: 'Scholarship vs. Loan Calculator',
    metaTitle: 'Scholarship vs. Loan Calculator: What a Scholarship Really Saves',
    description: 'See what a scholarship is worth when it replaces a loan, including the interest you would have paid over the repayment term.',
    heading: 'Why the true value beats the face value',
    guide: 'When a scholarship replaces part of a loan, it reduces both the amount you borrow and the interest you pay. The calculator adds those two savings. If you enter your application time, it also shows the savings per hour if you win.',
    note: 'Ask the financial aid office how an outside award affects your aid package. The savings shown here assume the full amount reduces borrowing.',
    relatedLabel: 'Compare your other college costs.',
    related: [['What loans cost to repay', '/tools/student-loan-calculator'], ['Your net price', '/tools/net-price-calculator']],
    banner: 'See which scholarships you could apply for',
    questions: [
      ['How much does a scholarship really save me?', 'If it replaces a loan dollar for dollar, it saves the award amount plus the interest that balance would have accrued. A $5,000 award replacing a 10-year loan at 6.53% saves about $6,822 in total payments.'],
      ['Do scholarships reduce my student loans?', 'They can. Ask your school whether a new scholarship changes the loans, work-study, or grants already in your aid package.'],
      ['Is applying for scholarships worth the time?', 'Compare the potential savings with the time needed to apply and your chances of winning. The hourly figure assumes you receive the scholarship.'],
      ['Do scholarships have to be paid back?', 'Scholarships generally do not require repayment when you meet the terms of the award. Check the award’s requirements, including any conditions tied to enrollment.'],
      ['Why apply for scholarships if I can borrow?', 'A scholarship can reduce the balance you have to repay after school. Compare the amount and timing of an award against your borrowing needs.'],
    ],
  },
};

export const loanCalculatorIds = new Set(Object.keys(guides));

export function loanCalculatorPage(id, path, origin) {
  const tool = guides[id];
  const trail = [['Home', '/'], ['Tools', '/tools'], [tool.title, path]];
  const contents = `<main id="main-content" tabindex="-1" class="mx-auto box-border w-full max-w-[940px] px-6 pb-16 pt-[40px] sm:px-8">
    ${scholarshipBreadcrumb(trail)}
    <h1 class="mt-5 text-page-title font-extrabold leading-[1.08] tracking-[-0.035em] sm:text-section-title">${tool.title}</h1>
    <p class="mt-3 max-w-[600px] text-body font-semibold leading-[1.55] text-muted text-pretty">${tool.description}</p>
    ${loanCalculatorMarkup(tool.mode)}
    <noscript><p class="mt-3 text-control text-muted">Enable JavaScript to update the estimate.</p></noscript>
    <section class="mt-14 max-w-[620px]">
      <h2 class="text-card-title font-extrabold tracking-[-0.02em]">${tool.heading}</h2>
      <p class="mt-3 text-control font-semibold leading-[1.65] text-muted">${tool.guide}</p>
      <p class="mt-4 text-control font-semibold leading-[1.6] text-muted">${tool.note}</p>
      <p class="mt-6 text-control font-semibold text-muted">${tool.relatedLabel}
        ${tool.related.map(([label, url]) => `<a class="text-accent underline" href="${url}">${label}</a>`).join(' · ')}</p>
    </section>
    <section class="mt-14 max-w-[620px]"><h2 class="text-card-title font-extrabold">Common questions</h2>
      <div class="mt-2">${tool.questions.map(([question, answer]) => `<div class="border-b border-border py-5">
        <h3 class="text-control font-bold tracking-[-0.01em]">${question}</h3><p class="mt-1.5 text-control font-semibold leading-[1.6] text-muted">${answer}</p></div>`).join('')}</div>
      <p class="mt-4 text-meta text-muted"><a class="text-accent underline" href="${repaymentCalculator}">Federal Student Aid Repayment Calculator</a></p>
    </section>
  </main>`;
  return { title: tool.title, metaTitle: tool.metaTitle, description: tool.description, trail, contents, questions: tool.questions, marketing: true,
    script: '/home-assets/loan-calculators.mjs', stylesheet: '/home-assets/loan-calculators.css',
    banner: { heading: tool.banner, description: 'Find scholarships you qualify for and get help preparing your applications.', action: 'Find My Scholarships' },
    structured: { '@context': 'https://schema.org', '@type': 'WebApplication', name: tool.title, url: origin + path, description: tool.description,
      applicationCategory: 'EducationalApplication', operatingSystem: 'Web browser', isAccessibleForFree: true, citation: [repaymentCalculator, repaymentPlans] },
  };
}
