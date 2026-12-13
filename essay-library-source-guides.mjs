const frenchResults = 'https://french-future.org/essay-contest/2025-2026-national-essay-contest-winners';
const frenchTexts = 'https://french-future.org/hubfs/Website-Images/CNR%20Files/R%C3%A9dactions%20gagnants%202025-2026/';
const bclaResults = 'https://bcla.org/arthur-terry-postgraduate-essay-prize-winners-2019/';
const branchEssay = 'https://www.cambridge.org/core/services/aop-cambridge-core/content/view/7BD5475B79AC6E69F7B585A333A0317E/S2515045624000427a.pdf/union_exemption_nonprofit_work_and_the_boundaries_of_the_commercial_economy_19511976.pdf';
const purposeResults = 'https://ggsc.berkeley.edu/what_we_do/major_initiatives/purpose_challenge';
const purposeEssays = 'https://ggsc.berkeley.edu/images/uploads/';
const carrollEssay = 'https://www.carroll.edu/news-events/news/2023-presidents-scholarship-recognition-essay-winners';
const ccBy = { label: 'CC BY 4.0', url: 'https://creativecommons.org/licenses/by/4.0/' };
const reviewedOn = '2026-12-04';

const frenchContest = {
  kind: 'scholarship-source', topic: 'argument', level: 'High school', language: 'fr',
  country: 'Canada', length: 'long', prompt: 'Choose which matters most among taking action, listening, and speaking, and defend your choice.',
  award: 'National Essay Contest', sponsor: 'French for the Future', cycle: '2025–26',
  resultUrl: frenchResults, reviewedOn,
};
const bclaPrize = {
  kind: 'prize-source', topic: 'argument', level: 'Graduate', language: 'en', country: 'United Kingdom', length: 'long',
  prompt: 'Develop an original argument on a topic in comparative literature.',
  award: 'Arthur Terry Postgraduate Essay Prize', sponsor: 'British Comparative Literature Association',
  resultUrl: bclaResults, license: { ...ccBy, notice: bclaResults }, reviewedOn,
};
const immersePrize = {
  kind: 'scholarship-source', topic: 'argument', level: 'High school', language: 'en', country: 'International',
  award: 'Immerse Education Essay Competition', sponsor: 'Immerse Education',
  amountLabel: '100% scholarship for an Immerse course', reviewedOn,
};
const purposePrize = {
  kind: 'scholarship-source', level: 'High school', language: 'en', country: 'United States', length: 'long',
  prompt: 'Describe your sense of purpose and how you plan to put it into practice.',
  award: 'Purpose Challenge Scholarship', sponsor: 'UC Berkeley Greater Good Science Center',
  amountLabel: 'US$5,000 scholarship', cycle: '2018', resultUrl: purposeResults, reviewedOn,
};
const gloryPrize = {
  kind: 'scholarship-source', topic: 'narrative', level: 'High school', language: 'en', length: 'long',
  country: 'United States', prompt: 'Tell the story of a vivid Iowa experience using sensory details.',
  award: 'Glory of the Senses: Paul Engle Essay Contest', sponsor: 'Iowa City UNESCO City of Literature',
  amountLabel: 'First place · One year of University of Iowa tuition', reviewedOn,
};
const gloryPdfs = 'https://www.iowacityofliterature.org/wp-content/uploads/';

export const essaySourceGuides = [
  {
    ...gloryPrize, id: 'glory-of-the-senses-ahan-tandon-2026', title: 'Streaking Across Summer Skies',
    attribution: 'Ahan Tandon', cycle: '2026',
    sourceUrl: gloryPdfs + '2026/08/Ahan-Tandon-Streaking-Across-Summer-Skies.pdf',
    resultUrl: 'https://www.iowacityofliterature.org/winners-named-in-glory-of-the-senses-student-essay-contest-2/',
    lesson: 'Write a scene with someone you know well. Choose one detail the two of you would notice differently, then bring it back after the reader understands why it matters.',
    notes: [
      { location: 'PDF page 1 · Opening at the lake', page: 1, title: 'Begin with an action and a place',
        text: 'The afternoon hike ends with a swim. That small change in temperature places the reader in the scene before the essay introduces what the outing has meant to the writer.' },
      { location: 'PDF page 2 · Watching the night sky', page: 2, title: 'Use a scene to carry the bigger idea',
        text: 'Watching the sky with his father gives the writer a reason to move between a present moment, a story about the stars, and a memory of his grandfather.' },
      { location: 'PDF page 3 · Closing image', page: 3, title: 'Return to an image with a changed meaning',
        text: 'The insects from the opening return after the reader has learned more about the family. Their reappearance gives the final comparison a foundation.' },
    ],
  },
  {
    ...gloryPrize, id: 'glory-of-the-senses-reed-hagan-2025', title: 'Taste of July',
    attribution: 'Reed Hagan', cycle: '2025',
    sourceUrl: gloryPdfs + '2025/08/Reed-Hagan-Taste-of-July.pdf',
    resultUrl: 'https://www.iowacityofliterature.org/winners-named-in-city-of-literature-student-essay-contest-2/',
    lesson: 'Give the person in your scene a small goal. Build the middle around a first attempt, a detail that changes their plan, and the result of trying again.',
    notes: [
      { location: 'PDF page 1 · A goal by the pond', page: 1, title: 'Make the ordinary stakes clear',
        text: 'The grandfather promises a meal from the fish the cousins catch. Once the reader knows everyone else has caught one, the long wait by the pond carries a personal stake.' },
      { location: 'PDF page 2 · A second attempt', page: 2, title: 'Make the observation change the action',
        text: 'The wind and the insects have been part of the scene. Watching how birds and a spider feed gives the writer a reason to try different bait.' },
      { location: 'PDF page 3 · Dinner', page: 3, title: 'Fulfill the promise of the opening',
        text: 'The catch turns into the dinner promised at the pond. The last sensory detail connects the physical scene to what the child learned he could do.' },
    ],
  },
  {
    ...gloryPrize, id: 'glory-of-the-senses-palen-stream-2014', title: 'The Trail of Senses That Leads Me Home',
    attribution: 'Palen Stream', cycle: '2014',
    sourceUrl: gloryPdfs + '2022/06/2014-Palen-Stream.pdf',
    resultUrl: 'https://now.uiowa.edu/news/2014/06/students-essay-yields-years-tuition-ui',
    lesson: 'Choose three places that mean home to you. Give each its own sensory detail and show a different part of your relationship to the place in each scene.',
    notes: [
      { location: 'PDF page 1 · Coming home on the road', page: 1, title: 'Choose details with personal meaning',
        text: 'The farm smells and road dust mark the point where arriving starts to feel like returning. Other people might notice the same details and attach a different meaning.' },
      { location: 'PDF page 2 · The home gym', page: 2, title: 'Turn a familiar place into a social scene',
        text: 'The floor, banners, and spectators connect the writer’s experience of playing basketball to the people who have supported the team over time.' },
      { location: 'PDF pages 4 and 5 · Changes at home', page: 4, title: 'Ask what could change',
        text: 'After establishing what feels rooted, the closing reflects on habits that might make those details easier to miss. It gives the earlier scenes a shared question.' },
    ],
  },
  {
    ...purposePrize, id: 'purpose-challenge-camryn-morrow-2018', title: 'From a classroom experience to a purpose',
    attribution: 'Camryn Morrow', topic: 'service', amountLabel: 'First place · US$25,000 scholarship',
    sourceUrl: purposeEssays + 'Morrow_Camryn_Essay.pdf',
    lesson: 'Describe one experience that shaped your goal. Identify who receives less of the same support, then say how your education could help you act on the difference.',
    notes: [
      { location: 'PDF page 1 · Personal experience with teachers', page: 1, title: 'Give a broad problem a personal starting point',
        text: 'The writer explains what teachers gave her before turning to students who had less access to that support. The comparison establishes why the problem matters to her.' },
      { location: 'End of PDF page 1 and page 2 · Future role in education', page: 1, title: 'Name the role you want to play',
        text: 'The ending brings the idea of a classroom advocate back as a role the writer wants to take on. A recurring image can turn a broad ambition into a specific responsibility.' },
    ],
  },
  {
    ...purposePrize, id: 'purpose-challenge-jordan-bucknor-2018', title: 'From watching stories to making them',
    attribution: 'Jordan Bucknor', topic: 'project', sourceUrl: purposeEssays + 'Bucknor_Jordan_Essay.pdf',
    lesson: 'Describe a gap in something you know well. Name one thing you already make to address it, then trace a realistic path from that work to your next step.',
    notes: [
      { location: 'PDF page 1 · Opening and first writing projects', page: 1, title: 'Show where the ambition began',
        text: 'The writer describes a stock role she repeatedly saw on television and connects it to stories she has begun writing. The project gives the ambition evidence the reader can evaluate.' },
      { location: 'PDF page 2 · Path to a production company', page: 2, title: 'Make the long-term goal specific',
        text: 'The writer connects a future company to the skills, internships, and working relationships needed to build it. Give the reader a sequence they can picture.' },
    ],
  },
  {
    ...purposePrize, id: 'purpose-challenge-liam-conrad-2018', title: 'Narrowing a broad goal into a career plan',
    attribution: 'Liam Conrad', topic: 'funding', sourceUrl: purposeEssays + 'Conrad_Liam_Essay.pdf',
    lesson: 'Start with a goal you can state plainly. Show the experience that narrowed it, then connect two choices in your education to specific abilities the work requires.',
    notes: [
      { location: 'Top half of PDF page 1', page: 1, title: 'Show how an assumption changed',
        text: 'A friendship gives the writer a concrete reason to revisit an earlier assumption. That change prepares the reader for the essay’s shift toward diplomacy.' },
      { location: 'Bottom half of PDF page 1', page: 1, title: 'Give coursework a purpose',
        text: 'The degree and language plans are tied to communicating abroad. Each educational choice supports an ability the writer expects to use.' },
    ],
  },
  {
    ...purposePrize, id: 'purpose-challenge-mariah-jordan-2018', title: 'Revisiting an early belief through research',
    attribution: 'Mariah Jordan', topic: 'project', sourceUrl: purposeEssays + 'Jordan_Mariah_Essay.pdf',
    lesson: 'Use a brief scene to show what you once assumed. Give one example of research or work that changed your view, then explain how it will shape your practice.',
    notes: [
      { location: 'PDF page 1 · Childhood opening and family experience', page: 1, title: 'Put two perspectives in the same scene',
        text: 'The writer contrasts her childhood ideal of medicine with how her grandmother experienced care. That tension gives her later research a question to answer.' },
      { location: 'PDF page 2 · Practical goals', page: 2, title: 'Connect two strands of experience',
        text: 'The conclusion joins the writer’s interest in biomedical research with how she intends to care for patients. Each goal follows from a different experience developed earlier.' },
    ],
  },
  {
    ...purposePrize, id: 'purpose-challenge-devan-roper-2018', title: 'Defining what responsible service looks like',
    attribution: 'Devan Roper', topic: 'service', sourceUrl: purposeEssays + 'Roper_Devan_Essay.pdf',
    lesson: 'Give two experiences that taught you different things about service. Explain a principle those experiences gave you and the next decision it will guide.',
    notes: [
      { location: 'PDF page 1 · New York and El Salvador', page: 1, title: 'Make each place do different work',
        text: 'The New York commute raises a question about how to help. The conversations with farmers in El Salvador add listening and environmental stewardship to the answer.' },
      { location: 'PDF pages 1–2 · Work with a community', page: 2, title: 'Explain how you would put a value into practice',
        text: 'The writer names language, study, and local knowledge as preparation for working with others respectfully. Those choices give the stated value practical consequences.' },
    ],
  },
  {
    ...purposePrize, id: 'purpose-challenge-tyler-zangaglia-2018', title: 'From a first volunteer shift to leading a project',
    attribution: 'Tyler Zangaglia', topic: 'leadership', sourceUrl: purposeEssays + 'Zangaglia_Tyler_Essay2.pdf',
    lesson: 'Describe the first task you took on, the moment your responsibility changed, and one concrete measure of what the team accomplished.',
    notes: [
      { location: 'PDF page 1 · The first festival', page: 1, title: 'Start with the work you actually did',
        text: 'The writer recalls greeting visitors and helping with activities before describing the nonprofit. This lets the reader see how a small role led to a larger commitment.' },
      { location: 'PDF page 1 · Taking responsibility for the event', page: 1, title: 'Give growth a turning point',
        text: 'The organizer’s move creates a clear moment when the writer could step up. The later count of events and people served makes the scale of that decision visible.' },
    ],
  },
  {
    id: 'carroll-transcending-time-2023', kind: 'scholarship-source', title: 'Transcending Time',
    attribution: 'Magdalen Toeckes', topic: 'project', level: 'High school', language: 'en', country: 'United States', length: 'long',
    prompt: 'Pick a year in the past or future to spend a full year in, and explain your choice.',
    award: 'President’s Scholarship Recognition written essay', sponsor: 'Carroll College', cycle: '2023',
    amountLabel: 'Additional scholarship', resultUrl: carrollEssay, sourceUrl: carrollEssay + '#:~:text=Transcending%20Time', reviewedOn,
    lesson: 'Let a setting, object, or activity carry the reader into an imagined scene. Return to it at the end and show what the experience clarified about your own interests.',
    notes: [
      { location: 'The shift from painting to the imagined cabin', anchor: 'I imagined what it would have been like', title: 'Use a physical detail to bridge two scenes',
        text: 'The spring and cabin are present before the narrator imagines waking there in an earlier year. Details that survive the transition help orient the reader.' },
      { location: 'The return to the hillside', anchor: 'I then called myself back to the present', title: 'Connect the answer to a lasting interest',
        text: 'The narrator returns to the painting with a clearer idea of the stories she wants her art to tell. The time-travel premise creates room to explain that motivation.' },
    ],
  },
  {
    ...frenchContest, id: 'french-future-listening-2026', title: 'L’écoute : la clé du monde',
    attribution: 'Bernice Zoungrana', amountLabel: 'C$8,000 scholarship · University of Ottawa',
    sourceUrl: frenchTexts + 'FLM/1248.pdf',
    lesson: 'Choose two words that a reader might treat as synonyms. Explain the practical difference between them, then use that difference to make your argument clearer.',
    notes: [
      { location: 'First page', title: 'Define the distinction', text: 'Watch for the difference between receiving sound and actively trying to understand another speaker. That distinction gives the essay a specific idea to defend.' },
      { location: 'End of page 1 into page 2', title: 'Make the abstract visible', text: 'The writer turns listening into a character. Consider what the switch from argument to storytelling adds to the conclusion and how you would make a similar transition earn its place.' },
    ],
  },
  {
    ...frenchContest, id: 'french-future-action-2026', title: 'L’action fait toute la différence',
    attribution: 'Dorcas Olatunji', amountLabel: 'C$12,000 scholarship · University of Ottawa',
    sourceUrl: frenchTexts + 'FLS/2138.pdf',
    lesson: 'Give one everyday example that tests your claim. Then identify a plausible exception and explain how it changes the claim you would defend.',
    notes: [
      { location: 'First page', title: 'Test a claim with a small example', text: 'The essay uses helping a friend and learning a skill to test a general claim in two familiar settings. Ask whether each example demonstrates a different part of the argument.' },
      { location: 'Second page', title: 'Make room for a counterargument', text: 'The writer considers when acting too quickly can backfire. The qualification explains when the main claim holds and strengthens the final recommendation.' },
    ],
  },
  {
    id: 'jdm-community-2025', kind: 'scholarship-source', title: 'Showing up for a community',
    attribution: 'Jimmy Fusaro', topic: 'service', level: 'High school', language: 'en', country: 'United States',
    prompt: 'Explain what community means to you.', award: 'Essay Scholarship', sponsor: 'JDM Foundation',
    cycle: '2025', resultUrl: 'https://www.jdmfoundation.org/about-4', sourceUrl: 'https://www.jdmfoundation.org/about-4#:~:text=Jimmy%20Fusaro',
    reviewedOn,
    lesson: 'Start with a specific time you experienced community support, then use one example of what you did to support someone else.',
    notes: [
      { location: 'Opening of Jimmy Fusaro’s essay', title: 'Give the reader a scene', text: 'The football game gives the reader one moment to picture. The contrast with the previous season helps explain why the community’s support mattered.' },
      { location: 'Middle of the essay', title: 'Connect belonging to responsibility', text: 'The writer moves from receiving support to helping younger athletes. This gives the essay a personal definition of community and a specific example of acting on it.' },
    ],
  },
  {
    id: 'kanoski-distracted-driving-funches-polk', kind: 'scholarship-source', title: 'From a personal experience to a prevention proposal',
    attribution: 'Deja Funches Polk', topic: 'service', level: 'Undergraduate', language: 'en', country: 'United States',
    length: 'long', prompt: 'Share an experience with distracted driving and explain how you would help young drivers recognize or prevent it.',
    award: 'Stand Up to Distracted Driving Scholarship', amountLabel: 'US$1,000 scholarship', sponsor: 'Kanoski Bresney',
    cycle: 'Fall 2026', resultUrl: 'https://www.kanoski.com/scholarship-past-winners',
    sourceUrl: 'https://www.kanoski.com/scholarship-past-winners#:~:text=Deja%20Funches%20Polk', reviewedOn,
    lesson: 'Keep the personal scene focused on what you learned. Give the reader one proposed action, who would carry it out, and how you could tell if it helped.',
    notes: [
      { location: 'Opening of Deja Funches Polk’s essay', title: 'Establish the ordinary routine', text: 'The author describes the commute before discussing why it mattered. That setup gives the reader a reference point for the change in the story.' },
      { location: 'Prevention discussion', title: 'Return to the sponsor’s question', text: 'Look for the move from personal experience to what young drivers can do. If you draft on a similar prompt, budget space for the proposed response.' },
    ],
  },
  {
    id: 'afsa-diplomacy-2025', kind: 'scholarship-source', title: 'Drawing a current argument from a historical case',
    attribution: 'Jackson Simmons-Furlati', topic: 'argument', level: 'High school', language: 'en', country: 'United States',
    length: 'long', prompt: 'Examine how the Vietnam War changed U.S. diplomacy and how those lessons matter today.',
    award: 'National High School Essay Contest', amountLabel: 'US$2,500 cash prize and funded Semester at Sea voyage',
    sponsor: 'American Foreign Service Association', cycle: '2025',
    resultUrl: 'https://afsa.org/sites/default/files/flipping_book/111225/80/',
    sourceUrl: 'https://afsa.org/2025-high-school-essay-contest-winning-essay', reviewedOn,
    lesson: 'State your present-day question early. Give each historical example a job in answering it, then explain where the comparison stops being reliable.',
    notes: [
      { location: 'Opening paragraphs', title: 'Name the present-day question', text: 'The introduction sets up a question about current diplomacy before delving into the historical case. That gives the background material a purpose.' },
      { location: 'Comparisons with later conflicts', title: 'Bring the reader back to the claim', text: 'Look at how examples from later conflicts are grouped around specific diplomatic challenges. A comparison earns its space when the reader can name the lesson it tests.' },
    ],
  },
  {
    ...immersePrize, id: 'immerse-anais-protagonists-2022', title: 'What makes a protagonist likeable?',
    attribution: 'Anais W', cycle: '2022',
    prompt: 'Explain the characteristics that draw a reader to a protagonist.',
    resultUrl: 'https://www.immerse.education/about/programmes/scholarship-winner-stories',
    sourceUrl: 'https://www.immerse.education/essay-competition/winners/2022-essay-competition-winner-anais-w',
    lesson: 'Give your argument a difficult example. Explain which part of your original definition it tests and how your definition changes after the test.',
    notes: [
      { location: 'The comparison with Scrooge', anchor: 'Scrooge initially commands little sympathy', title: 'Separate first impressions from a character arc',
        text: 'The essay turns to a character whose appeal develops over time. Use the example to ask whether readers are drawn to who the character is at the start or to the choices they make later.' },
      { location: 'The discussion of Rebecca', anchor: 'In Rebecca, the obsessive', title: 'Stress-test the definition',
        text: 'The narrator’s obsession puts pressure on the idea that a reader must admire a protagonist. A difficult example can make a definition more precise than another example that simply fits it.' },
    ],
  },
  {
    ...immersePrize, id: 'immerse-shandra-farming-2023', title: 'How climate change affects farming',
    attribution: 'Shandra H', cycle: '2023',
    prompt: 'Explain how a changing climate affects agriculture.',
    resultUrl: 'https://www.immerse.education/essay-competition/winners/2023-winning-essay-shandra-h',
    sourceUrl: 'https://www.immerse.education/essay-competition/winners/2023-winning-essay-shandra-h',
    lesson: 'Choose two places affected by the same broad problem. Give each example a distinct mechanism, then check that each number matches the scale and conditions of its source.',
    notes: [
      { location: 'The examples from Java, New South Wales, and Michigan', anchor: 'In Java, Indonesia', title: 'Give each example a different role',
        text: 'The examples shift between heat, rainfall, and crop loss. On reread, ask what each case lets the author explain and which details are needed to compare the cases.' },
      { location: 'The transition to proposed responses', anchor: 'changes in both life patterns and infrastructure', title: 'Match recommendations to the evidence',
        text: 'The essay shifts from describing farm conditions to suggesting a response. A revision could make the connection explicit by naming which risk each proposal addresses and who can act on it.' },
    ],
  },
  {
    ...immersePrize, id: 'immerse-sofia-neural-networks-2024', title: 'How closely do neural networks resemble the brain?',
    attribution: 'Sofia P', cycle: '2024',
    prompt: 'Assess the extent to which artificial neural networks imitate the human brain.',
    resultUrl: 'https://www.immerse.education/essay-competition/winners/2024-winning-essay-sofia-p',
    sourceUrl: 'https://www.immerse.education/essay-competition/winners/2024-winning-essay-sofia-p',
    lesson: 'Pick two criteria for an analogy and assess them separately. Name one comparison that supports the analogy and one that shows its limit.',
    notes: [
      { location: 'The example comparing changes in learning', anchor: 'a bear that lost its hearing', title: 'Make a technical limit visible',
        text: 'The example shows the reader what it would mean to keep a learned ability after the available input changes. Use a small case like this when a technical term alone would leave the reader guessing.' },
      { location: 'The final paragraph', anchor: 'Overall, ANNs currently mimic', title: 'Answer the question of degree',
        text: 'The closing judgment returns to the terms of the original comparison. The word indicating time matters because it leaves room for a later system to change the answer.' },
    ],
  },
  {
    id: 'ifpri-angeles-youth-writing-2011', kind: 'prize-source', title: 'From a farm visit to a proposal',
    attribution: 'Anjeline Angeles', topic: 'service', level: 'High school', language: 'en', country: 'Philippines', length: 'long',
    prompt: 'Explain how agriculture could support a more abundant, nutritious food supply and improve health.',
    award: 'IFPRI Youth Writing Contest', sponsor: 'International Food Policy Research Institute', cycle: '2011',
    amountLabel: 'First prize · US$500', resultUrl: 'https://2020conference.ifpri.info/youth-writing-contest/',
    sourceUrl: 'https://2020conference.ifpri.info/writing-contest-winning-essay/', reviewedOn,
    lesson: 'Describe an observation, then write one response that needs institutional support and one that someone at your own scale can start.',
    notes: [
      { location: 'The Tarlac farm visit', anchor: 'Our fourth year field trip', title: 'Choose an observation that earns its place',
        text: 'The school trip introduces the author as a participant. It gives the discussion of farm work a point of view before the essay asks who can improve conditions.' },
      { location: 'The move from government measures to local action', anchor: 'Which is why I turn the challenge towards myself', title: 'Change the scale of the solution',
        text: 'After proposing government actions, the writer asks what a student could do. The school garden proposal brings the answer back to an institution the writer knows.' },
    ],
  },
  {
    id: 'cambridge-branch-union-exemption-2024', kind: 'prize-source', title: 'Union Exemption',
    attribution: 'John Miles Branch', topic: 'argument', level: 'Graduate', language: 'en', country: 'United States', length: 'long',
    prompt: 'Develop a historical argument about the post-1890 United States using original research.',
    award: 'Brooke L. Blower and Sarah T. Phillips Essay Prize', sponsor: 'Modern American History · Cambridge University Press', cycle: '2024',
    amountLabel: 'Essay prize winner', license: { ...ccBy, notice: branchEssay + '#page=1' }, reviewedOn,
    resultUrl: 'https://www.cambridge.org/core/journals/modern-american-history/announcements/prizes-and-awards/winner-of-the-2024-brooke-l-blower-and-sarah-t-phillips-essay-prize',
    sourceUrl: branchEssay,
    lesson: 'Identify a category whose meaning changed. Find a document from the transition and explain both what it shows and what additional evidence would test your reading.',
    notes: [
      { location: 'PDF page 2 · The scope of the exemption', page: 2, title: 'Define a category through its consequences',
        excerpt: 'Through union exemption, nonprofit employers were regulated distinctly from the industrial ones',
        text: 'The article describes which workers fell outside labor protections. That consequence gives concrete stakes to an argument that might otherwise seem to be about institutional labels.' },
      { location: 'PDF page 4 · Early decisions and the 1947 law', page: 4, title: 'Test an origin story against a preceding case',
        text: 'The author places an earlier labor-board decision beside the later legal framework. The earlier case makes the change visible and tests whether the outcome was inevitable.' },
    ],
  },
  {
    ...bclaPrize, id: 'bcla-stateless-literatures-2021', title: 'Stateless Literatures',
    attribution: 'Benjamin Owen', cycle: '2021', amountLabel: 'First prize',
    sourceUrl: 'https://bcla.org/wp-content/uploads/2021/09/Benjamin-Owen-Stateless-Literatures.pdf',
    lesson: 'Choose one example that puts a widely used category under pressure. Explain what the category misses and why a different definition helps.',
    notes: [
      { location: 'Opening pages', title: 'Start with a category under pressure', text: 'The introduction uses writers whose languages and publishing histories complicate national labels. The examples give the question about world literature a specific problem to solve.' },
      { location: 'Discussion after the opening examples', title: 'Make the sources speak to one another', text: 'The paper puts theorists in conversation about how a literary canon gets defined. Notice which piece of the problem each source lets the writer make more precise.' },
    ],
  },
  {
    ...bclaPrize, id: 'bcla-renaissance-world-makers-2020', title: 'Renaissance World Makers',
    attribution: 'Clio-Ragna Takas', cycle: '2020', amountLabel: 'First prize',
    sourceUrl: 'https://bcla.org/wp-content/uploads/2022/08/Renaissance-World-Makers-World-Desire-Before-Goethe.pdf',
    lesson: 'Name one convention that limits the evidence you can consider. Define how you will use the disputed term and what your approach lets you compare.',
    notes: [
      { location: 'Second page of the PDF', title: 'Explain why a gap exists', text: 'The writer gives a reason modern world-literature scholarship may avoid the Renaissance. Explaining how that gap formed makes the research question more substantial.' },
      { location: 'Opening discussion of historical periods', title: 'Define the scope of the claim', text: 'The essay gives its working dates and acknowledges that a fixed period will fit different literary traditions unevenly. Readers can see both the boundary and the problem with it.' },
    ],
  },
  {
    ...bclaPrize, id: 'bcla-wit-as-a-weapon-2019', title: 'Wit as a Weapon',
    attribution: 'Joanna Cresswell', cycle: '2019', amountLabel: 'Prize winner',
    sourceUrl: 'https://bcla.org/wp-content/uploads/2022/08/Joanna-Cresswell-%E2%80%93-Wit-As-A-Weapon-Essay.pdf',
    lesson: 'Find a small recurring detail in your sources. Make an argument about what changes when it appears in different settings, and say what each section will test.',
    notes: [
      { location: 'Opening discussion of laughter in epic', title: 'Turn a detail into a research question', text: 'The essay asks who can laugh, who becomes the subject of laughter, and what is at stake. Repeated details become evidence because the writer identifies how their effects vary.' },
      { location: 'Overview of the three sections', title: 'Outline the work each section does', text: 'The writer moves from close readings to questions of language and then to modern rewritings. That sequence explains how the argument will grow instead of just listing topics.' },
    ],
  },
];
