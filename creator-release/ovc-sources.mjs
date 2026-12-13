// Public sponsor origins checked against the OVC directory on November 22, 2026.
// New origins remain browsable leads until they are reviewed for automated requests.
export const ovcSponsorHosts = new Set([
  'www.ackerwarren.com', 'www.alexdentalart.com', 'www.bettersworthlaw.com',
  'www.bihmfirm.com', 'www.blossomlaw.com', 'www.callrobinson.com',
  'www.carolinenormanfrost.com', 'www.castellanolawfirm.com', 'www.collinsrupp.law',
  'www.coovandassoc.com', 'www.crowdercriminalfirm.com', 'www.dfwinjurylawyer.com',
  'www.dgalawfirm.com', 'www.diquattrolawoffices.com', 'www.dmfamilylaw.com',
  'www.donaldbellaw.com', 'www.dougmurphylaw.com', 'www.elitelawyer.com',
  'www.estevezlawfirm.com', 'www.familydivorcelaw.com', 'www.fawelllaw.com',
  'www.fedemploymentlaw.com', 'www.fightsforright.com', 'www.firstteestaffing.com',
  'www.fortworth-civil-attorney.com', 'www.freedlawfirm.com', 'www.henleylaw.net',
  'www.hillfamilylaw.com', 'www.hoggattlaw.com', 'www.illinois-criminal-defense-attorney.com',
  'www.immigrationabogado.com', 'www.jasonkisnerlaw.com', 'www.jgmarkslaw.com',
  'www.jjblawoffice.com', 'www.jmleelaw.com', 'www.johnmorrisonlaw.com',
  'www.johntfieldsdivorceattorney.com', 'www.kadishlawfirm.com', 'www.kadzailawgroup.com',
  'www.kanoski.com', 'www.karifawcettlaw.com', 'www.keyscriminaldefense.com',
  'www.knoxvillecriminaldefenselaw.com', 'www.lawserafini.com', 'www.lbakerlawfirm.com',
  'www.locklincolemanlaw.com', 'www.lucaslaw.com', 'www.mallonsnyderlaw.com',
  'www.mcswainrapplaw.com', 'www.mdcriminaldefenselawyer.com', 'www.melehylaw.com',
  'www.merrickbrock.com', 'www.mezalawfirm.com', 'www.missduiarizona.com',
  'www.mkfmlaw.com', 'www.moghullaw.com', 'www.mwfamilylaw.com',
  'www.mytexasfirm.com', 'www.neuwirthlaw.com', 'www.newlandlaw.com',
  'www.noorishadlaw.com', 'www.ovclawyermarketing.com', 'www.ovcscholarshipnetwork.com',
  'www.powelllawoffices.com', 'www.pullanyoung.com', 'www.pwm-law.com',
  'www.robertspc.com', 'www.rossoservice.com', 'www.salvadolaw.com',
  'www.schwartzinjurylaw.com', 'www.shevlinsmith.com', 'www.silvermanthompson.com',
  'www.skuroslaw.com', 'www.southernmarylandlawfirm.com', 'www.strolenylaw.com',
  'www.texasdefensefirm.com', 'www.thedoanlawfirmflorida.com', 'www.theforayfirm.com',
  'www.thegoldlawfirm.net', 'www.thehoffmanfirm.net', 'www.tkklaw.com',
  'www.tremontsheldon.com', 'www.valorinjurylaw.com', 'www.whitlocklawllc.com',
  'www.zarabilaw.com', 'www.zidelawgroup.com',
]);

const undergraduate = ['Undergraduate'];
const college = ['Undergraduate', 'Graduate'];
const training = ['Undergraduate', 'Trade or vocational'];

// These sponsor pages describe cross-school eligibility in forms the general rule does not recognize.
export const ovcReviewedEligibility = new Map([
  ['https://www.silvermanthompson.com/scholarships/public-service-scholarship', [undergraduate, 'For undergraduates with financial need pursuing a public service career.']],
  ['https://www.mdcriminaldefenselawyer.com/scholarship', [undergraduate, 'For social science undergraduates enrolled at an accredited U.S. college.']],
  ['https://www.rossoservice.com/scholarship', [training, 'For full-time undergraduate engineering students at a university or trade school in the United States.']],
  ['https://www.powelllawoffices.com/scholarship', [undergraduate, 'For political science undergraduates. The sponsor requests proof of enrollment, GPA, and household income.']],
  ['https://www.tremontsheldon.com/scholarship', [training, 'For students enrolled at accredited four-year colleges or trade schools.']],
  ['https://www.strolenylaw.com/scholarship', [college, 'For pre-law or law students with a current or past internship at a state attorney’s office, public defender’s office, or criminal defense firm.']],
  ['https://www.fawelllaw.com/scholarship', [college, 'For students attending a college or university in a different state from where they attended high school or grew up.']],
  ['https://www.fortworth-civil-attorney.com/scholarship', [undergraduate, 'For pre-law undergraduates interested in becoming family law attorneys.']],
  ['https://www.estevezlawfirm.com/scholarship', [college, 'For undergraduate and graduate students age 17 or older who are U.S. citizens. Check the remaining sponsor requirements.']],
  ['https://www.jasonkisnerlaw.com/scholarship', [undergraduate, 'For first-generation college students who held a job in high school and plan to pursue a two- or four-year degree.']],
  ['https://www.freedlawfirm.com/scholarship', [college, 'For students at accredited colleges or universities with an interest in civil rights.']],
  ['https://www.knoxvillecriminaldefenselaw.com/scholarship', [undergraduate, 'For undergraduates who have completed at least one year of college and improved their GPA by at least one point.']],
  ['https://www.callrobinson.com/scholarship', [college, 'For students admitted to or enrolled at accredited U.S. universities. Review the sponsor’s law career and eligibility rules.']],
  ['https://www.familydivorcelaw.com/scholarship', [college, 'For college or university students who can document financial need and enrollment at a U.S. institution.']],
  ['https://www.jmleelaw.com/scholarship', [training, 'For current or incoming college freshmen with an immigrant background and demonstrated financial need.']],
  ['https://www.dougmurphylaw.com/scholarship', [['Graduate'], 'For full-time students at accredited U.S. law programs with an interest in criminal justice.']],
  ['https://www.lawserafini.com/scholarship', [undergraduate, 'For college freshmen reflecting on how a mentor or teacher influenced their education.']],
  ['https://www.dgalawfirm.com/scholarship', [college, 'For Jewish college students with a 3.5 GPA or higher and a record of leadership and community service.']],
  ['https://www.mallonsnyderlaw.com/scholarship', [college, 'For college students who pay part or all of their own higher education costs.']],
  ['https://www.bettersworthlaw.com/scholarship', [college, 'For undergraduates, graduate students, or law students pursuing careers in law, law enforcement, or government.']],
]);
