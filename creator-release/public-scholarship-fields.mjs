import { awardFields } from './public/catalog.mjs';

export const fieldHub = {
  path: '/scholarships/majors',
  name: 'Scholarships by field of study',
  short: 'Browse all fields',
  description: 'Find open scholarships by the major, program, or career path each sponsor lists in its eligibility rules.',
};

const visionaries = 'scholarship-america-essential-visionaries-fund-2027';
const nursingAwards = ['dar-1201', 'dar-1213', 'dar-1232', 'dar-1242', 'aacn-professional-nursing-december-2026', visionaries];
const amazon = 'amazon-future-engineer-2027';
const esser = 'gfoa-jeffrey-esser-2027';

// Named sponsor programs are grouped explicitly. The optional IDs cover older records with reviewed prose eligibility.
const families = [
  ['Engineering, computing, and design', [
    ['engineering', 'Engineering', 'Find awards for engineering majors and specific engineering disciplines. Campus awards can also require enrollment at the sponsoring school.',
      ['Engineering', 'Chemical Engineering', 'Civil Engineering', 'Computer Engineering', 'Electrical Engineering', 'Environmental Engineering',
        'Industrial Engineering', 'Materials Science and Engineering', 'Mechanical Engineering'], [amazon, 'ovc-ccf878f8dc4a1646', 'ca-ucalgary-ted-rogers-legacy-scholarship']],
    ['aerospace-engineering', 'Aerospace engineering', 'Browse awards that name aerospace or aeronautical engineering in their criteria.',
      ['Aerospace Engineering', 'Aeronautical Engineering', 'Astronautical Engineering'],
      ['aiaa-daedalus-88', 'aiaa-thompson-space-technology', 'aiaa-mary-w-jackson', 'aiaa-karman-aerospace-engineering',
        'aiaa-muellner-aerospace-engineering', 'aiaa-space-transportation', 'aiaa-roger-w-kahn-scholarship']],
    ['biomedical-engineering', 'Biomedical engineering', 'Browse awards that cover biomedical engineering or bioengineering.',
      ['Biomedical Engineering', 'Bioengineering']],
    ['environmental-engineering', 'Environmental engineering', 'Find funding that specifically accepts environmental engineering students.',
      ['Environmental Engineering']],
    ['nuclear-engineering', 'Nuclear engineering', 'Find awards that name nuclear or radiological engineering among their eligible fields.',
      ['Nuclear Engineering', 'Radiological Engineering']],
    ['software-engineering', 'Software engineering', 'Browse scholarships that specifically name software engineering or software development.',
      ['Software Engineering', 'Software Application Development', 'Software Development']],
    ['chemical-engineering', 'Chemical engineering', 'Browse awards that name chemical engineering among their eligible fields. Some sponsors also set a list of eligible colleges.',
      ['Chemical Engineering']],
    ['civil-engineering', 'Civil engineering', 'Find awards that include civil engineering. Review each sponsor’s degree and enrollment requirements.',
      ['Civil Engineering']],
    ['computer-engineering', 'Computer engineering', 'Browse awards that list computer engineering as an eligible degree, including options for students entering college.',
      ['Computer Engineering'], [amazon]],
    ['electrical-engineering', 'Electrical engineering', 'Find campus and national awards that name electrical engineering in their rules.',
      ['Electrical Engineering'], [amazon]],
    ['industrial-engineering', 'Industrial engineering', 'Browse awards with a verified industrial engineering pathway and check their other program requirements.',
      ['Industrial Engineering'], [amazon]],
    ['mechanical-engineering', 'Mechanical engineering', 'Find funding that explicitly includes mechanical engineering, with the sponsor’s school and academic requirements on each listing.',
      ['Mechanical Engineering'], [amazon]],
    ['computer-science', 'Computer science and computing', 'Compare scholarships for computer science, cybersecurity, data, software, and other named computing programs.',
      ['Computer Science', 'Cybersecurity', 'Computer Information Systems', 'Data Analytics', 'IT Management',
        'Network Systems Administration', 'Software Application Development'], [amazon]],
    ['information-systems', 'Information systems', 'Find awards that name computer information systems, IT management, or a related systems program in the eligibility rules.',
      ['Computer Information Systems', 'Information Systems', 'IT Management', 'Network Systems Administration'], [amazon]],
    ['architecture', 'Architecture and drafting', 'Browse awards for architecture and related design or drafting programs. Check which degree or certificate each sponsor accepts.',
      ['Architecture', 'Architectural Design and Drafting', 'Drafting Technology and Design']],
  ]],
  ['Science, mathematics, and agriculture', [
    ['natural-sciences', 'Natural sciences', 'Find scholarships for eligible programs in biology, chemistry, physics, geology, and other natural sciences.',
      ['Natural Sciences', 'Biology', 'Chemistry', 'Physics', 'Earth Science', 'Geology', 'Environmental Science'], ['dar-1207', 'dar-1235']],
    ['physical-sciences', 'Physical sciences', 'Browse awards for chemistry, physics, geology, and other named physical science fields.',
      ['Chemistry', 'Physics', 'Geology', 'Earth Science', 'Materials Science']],
    ['life-sciences', 'Biology and life sciences', 'Find funding for life-science programs such as biology, plant science, and other named disciplines.',
      ['Life Sciences', 'Biology', 'Biochemistry', 'Microbiology', 'Plant Science', 'Entomology', 'Plant Pathology']],
    ['biology', 'Biology', 'Find national and college awards that explicitly include biology. Individual sponsors may limit where you study.',
      ['Biology']],
    ['biochemistry', 'Biochemistry', 'Find awards that identify biochemistry as an eligible program.',
      ['Biochemistry']],
    ['microbiology', 'Microbiology', 'Browse funding that names microbiology among its qualifying programs.',
      ['Microbiology']],
    ['neuroscience', 'Neuroscience', 'Check scholarship requirements for neuroscience and related named disciplines.',
      ['Neuroscience', 'Neurobiology']],
    ['animal-science', 'Animal science', 'Browse awards whose eligible programs include animal science.',
      ['Animal Science', 'Animal Sciences']],
    ['nutrition', 'Nutrition', 'Find funding for eligible nutrition, dietetics, and food science programs.',
      ['Nutrition', 'Nutritional Sciences', 'Dietetics', 'Food Science']],
    ['mathematics-statistics', 'Mathematics and statistics', 'Browse awards that accept mathematics and statistics programs.',
      ['Mathematics', 'Applied Mathematics', 'Statistics', 'Mathematical Statistics', 'Biostatistics']],
    ['chemistry', 'Chemistry', 'Find scholarships with a chemistry pathway, including awards that accept chemistry alongside other science majors.',
      ['Chemistry']],
    ['mathematics', 'Mathematics', 'Browse funding for eligible mathematics students, including campus awards and awards for incoming college students.',
      ['Mathematics', 'Applied Mathematics']],
    ['physics', 'Physics', 'Find awards that name physics in their eligible programs. Review the listing for school and enrollment rules.',
      ['Physics']],
    ['agriculture', 'Agriculture', 'Browse agriculture awards, including agronomy, agribusiness, and degree programs within a named college of agriculture.',
      ['Agriculture', 'Agronomy', 'Agribusiness', 'Agricultural Communications', 'Agricultural Economics', 'Agricultural Education',
        'Agricultural Studies', 'Crop Science', 'Horticulture', 'Plant Science', 'Soil Science'],
      ['astate-5394', 'astate-5625', 'astate-5807']],
    ['horticulture', 'Horticulture', 'Find awards that explicitly cover horticulture and read the sponsor’s program and campus requirements.',
      ['Horticulture']],
    ['environmental-studies', 'Environmental studies', 'Find awards that name environmental studies, environmental science, or sustainability as an eligible program.',
      ['Environmental Studies', 'Environmental Science', 'Sustainability']],
    ['natural-resources', 'Natural resources', 'Browse scholarships for forestry, soils, and other programs tied to natural-resource study.',
      ['Natural Resources', 'Forestry', 'Soil Science', 'Sustainability']],
  ]],
  ['Business, law, and public service', [
    ['business', 'Business and marketing', 'Find scholarships for business programs, including business administration, marketing, management, and related degrees.',
      ['Business', 'Business Administration', 'MBA', 'Finance', 'Accounting', 'Marketing', 'Human Resources', 'Management',
        'Professional Selling', 'Real Estate'], ['dar-1203', 'dar-1307', esser]],
    ['accounting', 'Accounting', 'Browse funding that explicitly includes accounting study. Public-finance sponsors may require government work or related career plans.',
      ['Accounting', 'Governmental Accounting'], [esser]],
    ['finance', 'Finance', 'Find college and professional awards that accept finance programs. Eligibility can depend on a specific finance career path.',
      ['Finance'], [esser]],
    ['law-school', 'Law school', 'Find funding for students in accredited law programs and review the GPA and enrollment rules for each award.',
      ['Law', 'Juris Doctor'], ['dar-1206']],
    ['public-administration', 'Public administration', 'Find awards for public-administration students and related public-finance pathways. Read the sponsor’s work and study requirements.',
      ['Public Administration', 'Public Finance'], [esser]],
    ['criminal-justice', 'Criminal justice', 'Compare awards that name criminal justice or criminology. Some also specify coursework or an eligible campus.',
      ['Criminal Justice', 'Criminology']],
  ]],
  ['Education, health, and behavior', [
    ['education', 'Education and teaching', 'Find scholarships for students preparing to teach or work in a school system. Some awards require a teaching commitment after graduation.',
      ['Education', 'Elementary Education', 'Secondary Education'], ['dar-1240', 'dar-1204', 'golden-apple-scholars-illinois-2027', visionaries]],
    ['healthcare', 'Healthcare', 'Browse scholarships tied to nursing, medicine, pharmacy, dental hygiene, emergency medical services, and other named healthcare programs.',
      ['Health Professions', 'Health Sciences', 'Medicine', 'Osteopathic Medicine', 'Nursing', 'Nursing Practice',
        'Family Nurse Practitioner', 'Pharmacy', 'Dental Hygiene', 'Clinical Laboratory Science', 'Physical Therapy',
        'Paramedic', 'Emergency Medical Services', 'Communication Disorders', 'Communication Sciences and Disorders'],
      [...nursingAwards, 'dar-1197', 'dar-1198', 'dar-1210', 'dar-1236']],
    ['medicine', 'Medicine', 'Find scholarships for students admitted to or pursuing eligible medical or osteopathic degrees.',
      ['Medicine', 'Osteopathic Medicine'], ['dar-1197', 'dar-1198', 'dar-1210', 'dar-1213']],
    ['nursing', 'Nursing', 'Find scholarships for eligible nursing students. Sponsors may require membership, financial need, or a specified nursing program.',
      ['Nursing', 'Psychiatric Nursing', 'Nursing Practice', 'Family Nurse Practitioner'], nursingAwards],
    ['psychology', 'Psychology', 'Browse awards that name psychology. Some routes specify work in a K–12 setting or require enrollment in a particular school.',
      ['Psychology'], [visionaries]],
    ['social-sciences', 'Social sciences', 'Find scholarships for psychology, economics, political science, social work, and other named social-science programs.',
      ['Psychology', 'Economics', 'Political Science', 'Social Work', 'Sociology', 'Criminology', 'Anthropology'], [visionaries]],
  ]],
  ['Arts, humanities, and communication', [
    ['english-majors', 'English and literature', 'Find awards whose sponsors name English or literature as an eligible program.',
      ['English', 'English Literature']],
    ['history', 'History', 'Find scholarships for eligible history students, including named historical fields and school-based opportunities.',
      ['History', 'American History']],
    ['history-and-government', 'History and government', 'Find scholarships for history, American studies, government, political science, and historic preservation.',
      ['History', 'American Studies', 'Government', 'Political Science', 'Historic Preservation'], ['dar-1202', 'dar-1231', 'dar-1233', 'dar-1234', 'dar-1247']],
    ['journalism', 'Journalism and communication', 'Browse scholarships for journalism and named communications programs. Some sponsors recognize a journalism career plan.',
      ['Journalism', 'Multimedia Journalism', 'Broadcast Journalism', 'Communication Studies', 'Creative Media Production', 'Media'],
      ['npc-julie-schoo-diversity-2027', 'npc-richard-zimmerman-2027']],
    ['music', 'Music', 'Find music scholarships and awards for piano, voice, and other named performance programs.',
      ['Music', 'Piano', 'Voice', 'Keyboard Studies', 'Opera', 'Violin', 'Vocal Performance'], ['dar-1212', 'dar-1241']],
    ['visual-performing-arts', 'Visual and performing arts', 'Browse scholarships for art, dance, music, theatre, and other named performance programs.',
      ['Art', 'Visual Arts', 'Dance', 'Music', 'Piano', 'Voice', 'Keyboard Studies', 'Opera', 'Theatre', 'Violin', 'Vocal Performance'],
      ['dar-1212', 'dar-1241']],
  ]],
  ['Additional fields of study', [
    ['area-ethnic-gender-studies', 'Area, ethnic and gender studies', 'Browse awards that explicitly include an area, ethnic or gender studies program.',
      ['Area Studies', 'Ethnic Studies', 'Gender Studies', 'Women and Gender Studies', 'Indigenous Studies']],
    ['dentistry', 'Dentistry', 'Find awards whose published eligibility includes dental education.', ['Dentistry', 'Dental Surgery', 'Dental Medicine']],
    ['economics', 'Economics', 'Browse awards for named economics programs.', ['Economics']],
    ['environmental-science', 'Environmental science', 'Find awards that name environmental science or a related eligible program.',
      ['Environmental Science', 'Environmental Studies', 'Environmental Sciences']],
    ['french', 'French', 'Browse awards for eligible French degree programs.', ['French', 'French Studies', 'French Literature']],
    ['geology', 'Geology', 'Find awards that specifically accept geology and geoscience students.', ['Geology', 'Geoscience', 'Earth Science']],
    ['kinesiology-recreation', 'Kinesiology and recreation', 'Browse awards that name kinesiology or recreation in their program rules.',
      ['Kinesiology', 'Recreation', 'Kinesiology and Health Science']],
    ['liberal-arts', 'Liberal arts', 'Check which liberal arts programs each sponsor names.', ['Liberal Arts', 'Liberal Studies']],
    ['philosophy', 'Philosophy', 'Find funding for named philosophy programs.', ['Philosophy']],
    ['political-science', 'Political science', 'Browse funding for political science and government degree programs.', ['Political Science', 'Government']],
    ['social-work-public-administration', 'Social work and public administration', 'Browse awards that name social work or public administration programs.',
      ['Social Work', 'Public Administration', 'Public Policy']],
    ['veterinary-medicine', 'Veterinary medicine', 'Find awards whose conditions explicitly name veterinary medicine.', ['Veterinary Medicine', 'Veterinary Science']],
  ]],
  ['Trades and transportation', [
    ['skilled-trades', 'Skilled trades', 'Find scholarships whose rules identify trade programs such as welding, construction, manufacturing, and automotive service.',
      ['Welding', 'Construction Trades', 'Building Construction Technology', 'Electrical Trades', 'Machine Manufacturing Technology',
        'Automotive Technology', 'Diesel Service Technology', 'Electric Power Generation Service', 'Woodworking'],
      ['open-us-american-welding-society-scholarships', 'pccscholarships-10246']],
    ['culinary-arts', 'Culinary arts', 'Find awards that list culinary arts, baking, or pastry training.',
      ['Culinary Arts', 'Baking and Pastry Arts', 'Pastry Arts', 'Culinary Management']],
    ['aviation-transportation', 'Aviation and transportation', 'Browse awards that identify work in aviation, aircraft maintenance, or vehicle service and repair.',
      ['Aviation Science', 'Aviation Maintenance Technology', 'Automotive Technology', 'Diesel Service Technology']],
  ]],
];

const normalize = value => value.normalize('NFKD').replace(/\p{M}+/gu, '').toLowerCase()
  .replace(/[^\p{L}\p{N}]+/gu, ' ').trim();

const programsByAward = new WeakMap();
function awardPrograms(award) {
  if (!programsByAward.has(award)) {
    const values = awardFields(award);
    programsByAward.set(award, Array.isArray(values) ? values.filter(field => typeof field === 'string')
      .map(field => [normalize(field), field]) : []);
  }
  return programsByAward.get(award);
}

const fields = families.flatMap(([family, definitions]) => definitions.map(([id, name, description, majors, ids = []]) => {
  const accepted = new Set(majors.map(normalize));
  const verified = new Set(ids);
  const programs = award => awardPrograms(award).filter(([key]) => accepted.has(key));
  const includes = award => verified.has(award.id) || awardPrograms(award).some(([key]) => accepted.has(key));
  const title = normalize(name);
  const search = normalize([name, ...majors].join(' '));
  return { path: '/scholarships/' + id, name: name + ' scholarships', short: name, family, description,
    includes, queryRank: query => {
      const key = normalize(query);
      if (key === title) return 3;
      if (accepted.has(key)) return 2;
      return key && key.split(' ').every(term => search.includes(term)) ? 1 : 0;
    },
    awardNote: award => programs(award).map(([, name]) => name).join(', ') };
}));

export function publicScholarshipFields(open) {
  return fields.map(group => ({ ...group, awards: open.filter(group.includes) }));
}
