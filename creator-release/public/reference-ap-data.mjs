// Starting values and weights from Award Scholar’s public AP practice calculators.
export const apExams = [
  {
    path: "/tools/ap-score-calculator/ap-biology",
    name: "AP Biology", short: "Biology",
    source: "https://apcentral.collegeboard.org/courses/ap-biology/exam", sourceLabel: "College Board AP Biology exam format",
    sections: [
      { label: "Multiple-choice questions", weight: 50, earned: 42, possible: 60 },
      { label: "Free-response questions", weight: 50, earned: 25, possible: 36 },
    ],
  },
  {
    path: "/tools/ap-score-calculator/ap-calculus-ab",
    name: "AP Calculus AB", short: "Calculus AB",
    source: "https://apcentral.collegeboard.org/courses/ap-calculus-ab/exam", sourceLabel: "College Board AP Calculus AB exam format",
    year: "May 2027 format",
    sections: [
      { label: "Multiple-choice questions", weight: 50, earned: 29, possible: 42 },
      { label: "Free-response questions", weight: 50, earned: 38, possible: 54 },
    ],
  },
  {
    path: "/tools/ap-score-calculator/ap-calculus-bc",
    name: "AP Calculus BC", short: "Calculus BC",
    source: "https://apcentral.collegeboard.org/courses/ap-calculus-bc/exam", sourceLabel: "College Board AP Calculus BC exam format",
    year: "May 2027 format",
    sections: [
      { label: "Multiple-choice questions", weight: 50, earned: 29, possible: 42 },
      { label: "Free-response questions", weight: 50, earned: 38, possible: 54 },
    ],
  },
  {
    path: "/tools/ap-score-calculator/ap-chemistry",
    name: "AP Chemistry", short: "Chemistry",
    source: "https://apcentral.collegeboard.org/courses/ap-chemistry/exam", sourceLabel: "College Board AP Chemistry exam format",
    sections: [
      { label: "Multiple-choice questions", weight: 50, earned: 42, possible: 60 },
      { label: "Free-response questions", weight: 50, earned: 32, possible: 46 },
    ],
  },
  {
    path: "/tools/ap-score-calculator/ap-computer-science-a",
    name: "AP Computer Science A", short: "Computer Science A",
    source: "https://apcentral.collegeboard.org/courses/ap-computer-science-a/exam", sourceLabel: "College Board AP Computer Science A exam format",
    sections: [
      { label: "Multiple-choice questions", weight: 55, earned: 29, possible: 42 },
      { label: "Free-response questions", weight: 45, earned: 20, possible: 28 },
    ],
  },
  {
    path: "/tools/ap-score-calculator/ap-english-language",
    name: "AP English Language and Composition", short: "English Language and Composition",
    source: "https://apcentral.collegeboard.org/courses/ap-english-language-and-composition/exam", sourceLabel: "College Board AP English Language exam format",
    sections: [
      { label: "Multiple-choice questions", weight: 45, earned: 31, possible: 45 },
      { label: "Free-response essays", weight: 55, earned: 13, possible: 18 },
    ],
  },
  {
    path: "/tools/ap-score-calculator/ap-english-literature",
    name: "AP English Literature and Composition", short: "English Literature and Composition",
    source: "https://apcentral.collegeboard.org/courses/ap-english-literature-and-composition/exam", sourceLabel: "College Board AP English Literature exam format",
    sections: [
      { label: "Multiple-choice questions", weight: 45, earned: 39, possible: 55 },
      { label: "Free-response essays", weight: 55, earned: 13, possible: 18 },
    ],
  },
  {
    path: "/tools/ap-score-calculator/ap-environmental-science",
    name: "AP Environmental Science", short: "Environmental Science",
    source: "https://apcentral.collegeboard.org/courses/ap-environmental-science/exam", sourceLabel: "College Board AP Environmental Science exam format",
    sections: [
      { label: "Multiple-choice questions", weight: 60, earned: 56, possible: 80 },
      { label: "Free-response questions", weight: 40, earned: 21, possible: 30 },
    ],
  },
  {
    path: "/tools/ap-score-calculator/ap-human-geography",
    name: "AP Human Geography", short: "Human Geography",
    source: "https://apcentral.collegeboard.org/courses/ap-human-geography/exam", sourceLabel: "College Board AP Human Geography exam format",
    sections: [
      { label: "Multiple-choice questions", weight: 50, earned: 42, possible: 60 },
      { label: "Free-response questions", weight: 50, earned: 15, possible: 21 },
    ],
  },
  {
    path: "/tools/ap-score-calculator/ap-macroeconomics",
    name: "AP Macroeconomics", short: "Macroeconomics",
    source: "https://apcentral.collegeboard.org/courses/ap-macroeconomics/exam", sourceLabel: "College Board AP Macroeconomics exam format",
    sections: [
      { label: "Multiple-choice questions", weight: 66.7, earned: 42, possible: 60 },
      { label: "Free-response questions", weight: 33.3, earned: 14, possible: 20 },
    ],
  },
  {
    path: "/tools/ap-score-calculator/ap-microeconomics",
    name: "AP Microeconomics", short: "Microeconomics",
    source: "https://apcentral.collegeboard.org/courses/ap-microeconomics/exam", sourceLabel: "College Board AP Microeconomics exam format",
    sections: [
      { label: "Multiple-choice questions", weight: 66.7, earned: 42, possible: 60 },
      { label: "Free-response questions", weight: 33.3, earned: 14, possible: 20 },
    ],
  },
  {
    path: "/tools/ap-score-calculator/ap-physics-1",
    name: "AP Physics 1", short: "Physics 1",
    source: "https://apcentral.collegeboard.org/courses/media/pdf/ap-physics-1-course-and-exam-description-clarifications-effective-fall-2026.pdf", sourceLabel: "College Board AP Physics 1 May 2027 update",
    year: "May 2027 format",
    sections: [
      { label: "Multiple-choice questions", weight: 50, earned: 29, possible: 42 },
      { label: "Free-response questions", weight: 50, earned: 28, possible: 40 },
    ],
  },
  {
    path: "/tools/ap-score-calculator/ap-precalculus",
    name: "AP Precalculus", short: "Precalculus",
    source: "https://apcentral.collegeboard.org/courses/media/pdf/ap-precalculus-ced-clarification-and-guidance-effective-fall-2026.pdf", sourceLabel: "College Board AP Precalculus May 2027 update",
    year: "May 2027 format",
    sections: [
      { label: "Multiple-choice questions", weight: 62.5, earned: 29, possible: 42 },
      { label: "Free-response questions", weight: 37.5, earned: 17, possible: 24 },
    ],
  },
  {
    path: "/tools/ap-score-calculator/ap-psychology",
    name: "AP Psychology", short: "Psychology",
    source: "https://apcentral.collegeboard.org/courses/ap-psychology/exam", sourceLabel: "College Board AP Psychology exam format",
    sections: [
      { label: "Multiple-choice questions", weight: 66.7, earned: 53, possible: 75 },
      { label: "Free-response questions", weight: 33.3, earned: 10, possible: 14 },
    ],
  },
  {
    path: "/tools/ap-score-calculator/ap-statistics",
    name: "AP Statistics", short: "Statistics",
    source: "https://apcentral.collegeboard.org/courses/ap-statistics/future-revisions", sourceLabel: "College Board AP Statistics May 2027 revisions",
    year: "May 2027 format",
    sections: [
      { label: "Multiple-choice questions", weight: 50, earned: 29, possible: 42 },
      { label: "Free-response questions", weight: 50, earned: 28, possible: 40 },
    ],
  },
  {
    path: "/tools/ap-score-calculator/ap-us-government",
    name: "AP United States Government and Politics", short: "United States Government and Politics",
    source: "https://apcentral.collegeboard.org/courses/ap-united-states-government-and-politics/exam", sourceLabel: "College Board AP US Government exam format",
    sections: [
      { label: "Multiple-choice questions", weight: 50, earned: 39, possible: 55 },
      { label: "Free-response questions", weight: 50, earned: 12, possible: 17 },
    ],
  },
  {
    path: "/tools/ap-score-calculator/ap-us-history",
    name: "AP United States History", short: "United States History",
    source: "https://apcentral.collegeboard.org/courses/ap-united-states-history/exam", sourceLabel: "College Board AP US History exam format",
    sections: [
      { label: "Multiple-choice questions", weight: 40, earned: 39, possible: 55 },
      { label: "Short-answer questions", weight: 20, earned: 6, possible: 9 },
      { label: "Document-based question", weight: 25, earned: 5, possible: 7 },
      { label: "Long essay question", weight: 15, earned: 4, possible: 6 },
    ],
  },
  {
    path: "/tools/ap-score-calculator/ap-world-history",
    name: "AP World History: Modern", short: "World History: Modern",
    source: "https://apcentral.collegeboard.org/courses/ap-world-history-modern/exam", sourceLabel: "College Board AP World History exam format",
    sections: [
      { label: "Multiple-choice questions", weight: 40, earned: 39, possible: 55 },
      { label: "Short-answer questions", weight: 20, earned: 6, possible: 9 },
      { label: "Document-based question", weight: 25, earned: 5, possible: 7 },
      { label: "Long essay question", weight: 15, earned: 4, possible: 6 },
    ],
  },
];
