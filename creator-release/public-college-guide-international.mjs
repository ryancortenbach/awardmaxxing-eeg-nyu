const checked = '2026-11-26';
const ubcProfile = ['UBC Personal Profile requirements', 'https://you.ubc.ca/applying-ubc/how-to-apply/personal-profile/'];
const waterlooForms = ['Waterloo’s admission and supplementary forms', 'https://uwaterloo.ca/future-students/admissions/admission-information-form'];
const waterlooEngineering = ['Waterloo Engineering application instructions', 'https://uwaterloo.ca/engineering/future-students/applying'];
const torontoForms = ['University of Toronto supplemental applications', 'https://future.utoronto.ca/supplemental-applications'];
const torontoDates = ['University of Toronto 2027 deadlines', 'https://future.utoronto.ca/deadlines'];
const ucas = ['UCAS personal statement structure', 'https://www.ucas.com/applying/applying-to-university/writing-your-personal-statement/how-to-write-your-personal-statement'];

const waterlooPrompts = [
  'Describe a long-running interest and what it taught you.',
  'Explain what you contributed to a group or community.',
  'Reflect on how you responded to unfair treatment and what changed afterward.',
  'Explain your goal at Waterloo and what you’ve done to explore it.',
  'List activities outside class during the period specified on the form.',
];
const ucasPrompts = [
  'Explain why the subject interests you and how you want to explore it.',
  'Connect your classes and qualifications with skills or knowledge that prepare you for the course.',
  'Describe relevant experiences outside formal study and explain what they taught you.',
];

const entries = {
  ubc: {
    name: 'University of British Columbia', region: 'Canada',
    essays: {
      title: 'UBC Personal Profile',
      format: 'Short responses of 500–2,100 characters, plus two referees',
      summary: 'Most high school applicants to UBC’s Vancouver and Okanagan campuses complete a Personal Profile. UBC publishes degree-specific questions and a separate character limit for each answer.',
      facts: [['Application cycle', 'Current published guidance'], ['Response limits', '500–2,100 characters per question'], ['References', 'Two referees']],
      promptHeading: 'UBC Personal Profile topics',
      prompts: ['Describe your character and what makes you proud.', 'Explain what matters to you and why.',
        'Choose activities that show your responsibilities and explain what you learned from one or two of them.',
        'Review the prompts specific to your selected degree.'],
      sections: [
        ['Who submits the profile?', 'UBC lists exceptions for Design in Architecture, Landscape Architecture, and Urbanism, Dental Hygiene, and Music. Some transfer applicants in other degrees must also submit it.'],
        ['Who can be a referee?', 'Choose two people who can speak to your answers and get their permission. If you attend high school, one referee must be a school official.'],
      ],
      sources: [ubcProfile],
    },
  },
  waterloo: {
    name: 'University of Waterloo', region: 'Canada',
    essays: {
      title: 'Waterloo Admission Information Form',
      format: 'Four 150-word answers and an activities record for programs that require the AIF',
      summary: 'Waterloo uses one Admission Information Form for all programs that ask you for it. Supplementary requirements and deadlines depend on the program.',
      facts: [['Entry term', '2027 entry'], ['Written answers', 'Four answers with a 150-word limit each'],
        ['Activity reporting period', 'January 1 to December 31, 2026']],
      promptHeading: 'Waterloo Admission Information Form topics', prompts: waterlooPrompts,
      sections: [
        ['Which applicants submit it?', 'Waterloo lists Engineering programs other than Architecture, programs in the Faculty of Mathematics, and Computing and Financial Management. Check your personalized portal checklist.'],
        ['Where do I send the form?', 'Submit it in the Waterloo applicant portal. You can submit it once. If you are applying to more than one program, confirm the earliest relevant deadline before submitting.'],
      ],
      sources: [waterlooForms],
    },
  },
  'waterloo-engineering': {
    name: 'University of Waterloo · Engineering', region: 'Canada',
    essays: {
      title: 'Waterloo Engineering Admission Information Form and interview',
      format: 'Admission Information Form and online video interview',
      summary: 'Waterloo’s Engineering application requires an Admission Information Form and an online video interview. Architecture follows a separate process. Software Engineering also requests a supplementary form about programming.',
      facts: [['Entry term', '2027 entry'], ['Supplementary deadline', 'February 1, 2027'],
        ['Written answers', 'Four 150-word responses and an activities record']],
      promptHeading: 'What to draft for the Engineering application', prompts: waterlooPrompts,
      sections: [
        ['Where will I find the interview?', 'Open the personalized checklist in the Waterloo applicant portal. Waterloo provides an interview link after you access the portal.'],
        ['What if I also applied to Mathematics?', 'For the combined route, Waterloo lists February 1, 2027 at 11:59 p.m. Eastern Time for the AIF, interview, and supplementary forms.'],
      ],
      sources: [waterlooForms, waterlooEngineering],
    },
  },
  'waterloo-mathematics': {
    name: 'University of Waterloo · Mathematics', region: 'Canada',
    essays: {
      title: 'Waterloo Mathematics Admission Information Form',
      format: 'Admission Information Form and Supplementary Information Form',
      summary: 'Waterloo’s Faculty of Mathematics uses the Admission Information Form and a separate form about mathematics contests. The same Admission Information Form is submitted once across the programs that request it.',
      facts: [['Entry term', '2027 entry'], ['Standard supplementary deadline', 'February 15, 2027'],
        ['Applicants also applying to Engineering', 'February 1, 2027 at 11:59 p.m. Eastern Time']],
      promptHeading: 'What to prepare for Mathematics', prompts: waterlooPrompts,
      sections: [
        ['Do I need to take a contest?', 'Waterloo says the Euclid and Canadian Senior Mathematics contests are optional for admission. Some Faculty of Mathematics scholarships use contest participation as a separate eligibility requirement.'],
        ['Where should I check my deadline?', 'Use the dates on your portal checklist. The earlier Engineering deadline applies if you are also applying to Engineering.'],
      ],
      sources: [waterlooForms],
    },
  },
  toronto: {
    name: 'University of Toronto', region: 'Canada',
    essays: {
      title: 'University of Toronto supplemental applications',
      format: 'Program-specific forms or statements through the applicant portal',
      summary: 'The University of Toronto uses supplemental applications for some programs. The required form, deadline, and submission site depend on the campus and admission category.',
      facts: [['Entry term', '2027 entry'], ['Engineering supplemental application', 'January 15, 2027'],
        ['Rotman Commerce and St. George Computer Science supplements', 'February 1, 2027']],
      sections: [
        ['Which programs have supplemental writing?', 'The published list includes Engineering, Rotman Commerce, St. George Computer Science, and Kinesiology. Check the official list for other programs and do not use one program’s requirements for another.'],
        ['Where do I see my own requirements?', 'After applying, follow the instructions in Join U of T or the Engineering Applicant Portal. Open the program-specific form to verify the questions and limits.'],
      ],
      sources: [torontoForms, torontoDates],
    },
  },
  oxford: {
    name: 'University of Oxford', region: 'United Kingdom',
    essays: {
      title: 'University of Oxford UCAS personal statement',
      format: 'Three UCAS answers, 350 characters each minimum and 4,000 characters total',
      summary: 'Oxford applicants write the three-part personal statement in UCAS. Oxford asks applicants to show how they have engaged with the subject they want to study.',
      facts: [['Entry term', '2027 entry'], ['Minimum per answer', '350 characters'], ['Total across answers', '4,000 characters including spaces']],
      promptHeading: 'Three parts of the UCAS statement', prompts: ucasPrompts,
      sections: [
        ['How can I make the statement useful for several choices?', 'UCAS sends one statement to the universities you choose. Focus on the subject and provide examples that are relevant across related courses.'],
        ['Is there other writing to submit?', 'Check the course page for separate written work or admissions tests. These steps can have instructions outside the UCAS statement.'],
      ],
      sources: [['Oxford’s UCAS application guidance', 'https://www.ox.ac.uk/admissions/undergraduate/applying/guide-for-applicants/ucas-application'], ucas],
    },
  },
  cambridge: {
    name: 'University of Cambridge', region: 'United Kingdom',
    essays: {
      title: 'University of Cambridge personal statement and additional statement',
      format: 'Three UCAS answers and an optional Cambridge statement of up to 1,200 characters',
      summary: 'Cambridge reads the required three-part UCAS statement. My Cambridge Application offers an optional additional statement for material specific to the Cambridge course.',
      facts: [['Entry term', '2027 entry'], ['UCAS total across answers', '4,000 characters including spaces'],
        ['Optional Cambridge statement', '1,200 characters']],
      promptHeading: 'What to cover in the UCAS statement', prompts: ucasPrompts,
      sections: [
        ['When is the additional statement helpful?', 'Use the optional space when your Cambridge course differs from your other choices or you have relevant academic material that would not fit in the UCAS statement.'],
        ['What should I leave out of the Cambridge statement?', 'Avoid repeating your UCAS text or using the space to explain a preference for a particular Cambridge college.'],
      ],
      sources: [['Cambridge’s personal statement instructions', 'https://www.undergraduate.study.cam.ac.uk/apply/how/ucas-personal-statement'],
        ['My Cambridge Application instructions', 'https://www.undergraduate.study.cam.ac.uk/apply/how/cambridge-application'], ucas],
    },
  },
};

export const internationalColleges = Object.fromEntries(Object.entries(entries).map(([id, item]) =>
  [id, { ...item, essays: { ...item.essays, checked } }]));
