// Invented sample data, so every page and edge case can be tried. Loaded by `npm run dev` on an empty
// sample site and by `npm run db -- seed`. Every name, email and DOI here is made up (10.5555 is Crossref's test prefix).
import type pg from "pg";
import { nextSlug, personSlug, researchSlug } from "../src/lib/rules.ts";

const C = "School of Computing";
const E = "School of Engineering";
const S = "School of Physical Sciences";

type P = {
  key: string; name: string; username?: string; type?: string; designation?: string; school?: string; department?: string;
  qualification?: string; public_email?: string; bio?: string; interests?: string[];
  links?: { label: string; url: string }[]; other_info?: { title: string; text: string }[]; former?: boolean;
};

const people: P[] = [
  {
    key: "asha", name: "Dr. Asha Vinodini Menon", username: "asha.menon@sample.edu", designation: "Professor and Chair",
    school: C, department: "Computer Science and Engineering", qualification: "Ph.D.", public_email: "asha.menon@sample.edu",
    interests: ["Machine learning", "Natural language processing", "Healthcare AI", "Malayalam computing"],
    links: [
      { label: "LinkedIn", url: "https://www.linkedin.com/in/sample-asha-menon" },
      { label: "Bio page", url: "https://www.sample.edu/faculty/asha-menon" },
      { label: "Google Scholar", url: "https://scholar.google.com/citations?user=SAMPLE01" },
      { label: "ORCID", url: "https://orcid.org/0000-0000-0000-0001" },
    ],
    bio: [
      "Asha Vinodini Menon leads the **Language and Health Computing Lab**. Her group builds machine learning models that work",
      "for languages with little training data, and tools that help doctors read clinical notes faster.",
      "",
      "She has guided 9 Ph.D. scholars and more than 60 master's projects, and serves on the editorial board of two journals.",
      "Before joining the institute in 2012 she was a research scientist in industry for six years, working on search and",
      "speech products used by millions of people.",
      "",
      "Her current work looks at:",
      "",
      "- small language models that run on a phone",
      "- reading handwritten prescriptions",
      "- fair evaluation of models across Indian languages",
      "",
      "Students who want to join the lab can write to her with a short note on what they would like to build.",
    ].join("\n"),
    other_info: [
      { title: "Education", text: "- Ph.D., Computer Science, Sample University, 2010\n- M.Tech., Computer Science, Sample Institute of Technology, 2004\n- B.Tech., Computer Science, 2002" },
      { title: "Experience", text: "- Professor, Sample Institute of Technology, 2019 - now\n- Associate Professor, 2012 - 2019\n- Research Scientist, Sample Labs, 2006 - 2012" },
      { title: "Awards", text: "- Best Teacher Award, 2022\n- Young Scientist Award, Sample Academy of Sciences, 2015" },
      { title: "Courses taught", text: "Machine Learning, Natural Language Processing, Data Structures" },
    ],
  },
  { key: "ravi", name: "Dr. Ravi Kumar", username: "ravi.kumar@sample.edu", designation: "Associate Professor", school: C, department: "Computer Science and Engineering", qualification: "Ph.D.", interests: ["Distributed systems", "Cloud computing"], links: [{ label: "Google Scholar", url: "https://scholar.google.com/citations?user=SAMPLE02" }] },
  // Same name as above, in another school: the people box shows both with their department.
  { key: "ravi2", name: "Dr. Ravi Kumar", username: "ravi.k@sample.edu", designation: "Assistant Professor", school: E, department: "Electrical and Electronics Engineering", qualification: "Ph.D.", interests: ["Power electronics", "Electric vehicles"] },
  { key: "meera", name: "Prof. Meera Nair", username: "meera.nair@sample.edu", designation: "Dean", school: C, qualification: "Ph.D.", interests: ["Software engineering", "Computing education"], bio: "Dean of the School of Computing since 2021." },
  { key: "deepa", name: "Dr. Deepa Thomas", username: "deepa.thomas@sample.edu", designation: "Assistant Professor", school: C, department: "Computer Science and Engineering", interests: ["Computer vision"] },
  { key: "arjun", name: "Dr. Arjun Pillai", username: "arjun.pillai@sample.edu", designation: "Assistant Professor", school: C, department: "Artificial Intelligence", qualification: "Ph.D.", interests: ["Reinforcement learning", "Robotics"] },
  { key: "anita", name: "Dr. Anita George", username: "anita.george@sample.edu", designation: "Associate Professor", school: C, department: "Artificial Intelligence", interests: ["Speech processing"] },
  { key: "suresh", name: "Dr. Suresh Babu", username: "suresh.babu@sample.edu", designation: "Professor | Director, Centre for Cybersecurity", school: C, department: "Centre for Cybersecurity", interests: ["Network security", "Cryptography"], links: [{ label: "LinkedIn", url: "https://www.linkedin.com/in/sample-suresh-babu" }] },
  // A department with the same name under another school. The two stay separate everywhere.
  { key: "fathima", name: "Dr. Fathima Rahman", username: "fathima.rahman@sample.edu", designation: "Professor", school: E, department: "Artificial Intelligence", qualification: "Ph.D.", interests: ["Control systems", "Industrial AI"] },
  { key: "kavya", name: "Dr. Kavya Iyer", username: "kavya.iyer@sample.edu", designation: "Associate Professor", school: E, department: "Electrical and Electronics Engineering", interests: ["Smart grids", "Renewable energy"] },
  { key: "vikram", name: "Dr. Vikram Singh", username: "vikram.singh@sample.edu", designation: "Professor", school: E, department: "Electrical and Electronics Engineering", interests: ["VLSI design"] },
  { key: "rahul", name: "Dr. Rahul Verma", username: "rahul.verma@sample.edu", designation: "Associate Professor", school: E, department: "Mechanical Engineering", interests: ["Additive manufacturing"] },
  { key: "nikhil", name: "Dr. Nikhil Joshi", username: "nikhil.joshi@sample.edu", designation: "Assistant Professor", school: E, department: "Mechanical Engineering", interests: ["Thermal engineering"] },
  { key: "lakshmi", name: "Dr. Lakshmi Krishnan", username: "lakshmi.krishnan@sample.edu", designation: "Professor", school: S, department: "Physics", qualification: "Ph.D.", interests: ["Quantum materials", "Thin films"] },
  { key: "sneha", name: "Dr. Sneha Reddy", username: "sneha.reddy@sample.edu", designation: "Assistant Professor", school: S, department: "Physics", interests: ["Astrophysics"] },
  { key: "anand", name: "Dr. Anand Raj", username: "anand.raj@sample.edu", designation: "Associate Professor", school: S, department: "Mathematics", interests: ["Graph theory", "Optimisation"] },
  { key: "george", name: "Dr. George Mathew", username: "george.mathew@sample.edu", designation: "Professor", school: S, department: "Mathematics", interests: ["Statistics"] },
  // A centre with no school: listed last on the main page, without a school heading.
  { key: "priya", name: "Dr. Priya Sharma", username: "priya.sharma@sample.edu", designation: "Director", department: "Centre for Sustainable Futures", qualification: "Ph.D.", interests: ["Climate policy", "Water resources"] },
  { key: "hari", name: "Mr. Hari Prasad", username: "hari.prasad@sample.edu", designation: "Research Engineer", department: "Centre for Sustainable Futures" },
  // Has left: page and items stay, no access (a viewer), not on the main page.
  { key: "mohan", name: "Dr. Mohan Das", username: "mohan.das@sample.edu", designation: "Professor", school: C, department: "Computer Science and Engineering", former: true, interests: ["Databases"] },
  // Scholars and students: not on the main page; their pages open from items and search.
  { key: "karthik", name: "Karthik S", username: "karthik.s@students.sample.edu", type: "Scholar", designation: "Ph.D. Scholar", school: C, department: "Computer Science and Engineering", interests: ["Clinical NLP"] },
  { key: "divya", name: "Divya Menon", username: "divya.menon@students.sample.edu", type: "Scholar", designation: "Ph.D. Scholar", school: C, department: "Artificial Intelligence" },
  { key: "ananya", name: "Ananya R", username: "ananya.r@students.sample.edu", type: "Student", designation: "B.Tech. student", school: C, department: "Computer Science and Engineering" },
  { key: "rohan", name: "Rohan P", username: "rohan.p@students.sample.edu", type: "Student", designation: "M.Tech. student", school: E, department: "Mechanical Engineering" },
];

/** "asha" links a person, "asha:Editor" adds a role, "Lena Fischer" is someone from outside, "asha=A. V. Menon" prints the name differently. */
type R = {
  c?: "Project"; type: string; title: string; year: number; end?: number | null; venue?: string; doi?: string; who: string;
  indexed?: string[]; funded?: string; abstract?: string; url?: string; d?: Record<string, string>; by?: string;
};

const ext = (n: number) => Array.from({ length: n }, (_, i) => ["Lena Fischer", "Tomás Ortega", "Yuki Tanaka", "Grace Okafor", "Pierre Martin", "Ingrid Larsen", "Omar Haddad", "Chen Wei", "Maria Rossi", "John Smith", "Aisha Bello", "Lucas Silva"][i % 12]).join(", ");

const research: R[] = [
  { type: "Journal Article", title: "Small Language Models for Clinical Notes in Low-Resource Languages", year: 2025, venue: "Journal of Biomedical Informatics", doi: "10.5555/sample.jbi.2025.0101", who: "asha:Corresponding Author, karthik, Lena Fischer, ravi", indexed: ["Scopus", "Web of Science", "PubMed"], d: { publisher: "Sample Press", volume: "151", issue: "2", pages: "104-118", issn: "1532-0464" },
    abstract: "Clinical notes in Indian hospitals mix English with regional languages. We train small language models that run on a phone and read such notes, and compare them with large models on four tasks. A 300M-parameter model reaches 92% of the large model's accuracy at one fortieth of the cost." },
  { type: "Conference Paper", title: "Reading Handwritten Prescriptions with Vision Transformers", year: 2024, venue: "Proceedings of the International Conference on Document Analysis", doi: "10.5555/sample.icda.2024.0042", who: "deepa, asha, ananya, Yuki Tanaka", indexed: ["Scopus"], d: { publisher: "Sample Society", pages: "220-229" } },
  // The same title as a journal version: the editor sees a warning, both can be kept.
  { type: "Conference Paper", title: "Fair Evaluation of Language Models Across Indian Languages", year: 2023, venue: "Workshop on Multilingual NLP", who: "asha=A. V. Menon, divya, anita", indexed: ["Scopus"], d: { pages: "12-19" } },
  { type: "Journal Article", title: "Fair Evaluation of Language Models Across Indian Languages", year: 2024, venue: "Transactions on Asian Language Processing", doi: "10.5555/sample.talp.2024.0007", who: "asha:Corresponding Author, divya, anita, Grace Okafor", indexed: ["Scopus", "Web of Science"], d: { volume: "23", issue: "4", pages: "1-24" } },
  { type: "Book Chapter", title: "Speech Interfaces for Rural Healthcare", year: 2024, venue: "Handbook of Inclusive Computing", doi: "10.5555/sample.hic.2024.ch9", who: "anita, asha, Pierre Martin:Editor, Ingrid Larsen:Editor", d: { publisher: "Sample Academic", pages: "201-230", isbn: "978-0-00-000001-1" } },
  { type: "Conference Proceedings", title: "Proceedings of the Sample Conference on Computing for Society 2023", year: 2023, who: "meera:Editor, suresh:Editor, ravi:Editor", d: { publisher: "Sample Society", isbn: "978-0-00-000002-8" } },
  { type: "Book", title: "Distributed Systems: A Practical Introduction", year: 2022, who: "ravi, mohan", d: { publisher: "Sample Academic", isbn: "978-0-00-000003-5" }, abstract: "A textbook for undergraduates, with labs that run on a laptop." },
  { type: "Patent", title: "System and Method for Low-Power Intrusion Detection in IoT Networks", year: 2023, who: "suresh, karthik", d: { patent_no: "IN 400001" }, url: "https://patents.sample.org/IN400001" },
  { type: "Thesis", title: "Secure Aggregation for Federated Learning on Edge Devices", year: 2024, who: "karthik, suresh:Supervisor", d: { publisher: "Sample Institute of Technology" } },
  { type: "Report", title: "Water Use in Kerala Agriculture: A Five-Year Survey", year: 2023, who: "priya, hari, Omar Haddad", d: { publisher: "Centre for Sustainable Futures" }, url: "https://www.sample.edu/csf/water-report-2023" },
  { type: "Preprint", title: "Curriculum Learning for Robot Grasping with Sparse Rewards", year: 2025, venue: "arXiv", who: "arjun, divya, Chen Wei", url: "https://arxiv.org/abs/2501.00001" },
  { type: "Magazine Article", title: "Why Your Phone Can Understand Malayalam Now", year: 2024, venue: "Sample Science Monthly", who: "asha", d: { pages: "34-37" } },
  // A title with no English letters: the address becomes publication-2023.
  { type: "Magazine Article", title: "മലയാളം കമ്പ്യൂട്ടിംഗ്: ഒരു പരിചയം", year: 2023, venue: "Sample Malayalam Weekly", who: "asha" },
  // A large collaboration: the item page shows the first 10, with "show all".
  { type: "Journal Article", title: "A Global Benchmark for Speech Recognition in 120 Languages", year: 2025, venue: "Nature Sample Intelligence", doi: "10.5555/sample.nsi.2025.0500", who: `John Smith, ${ext(8)}, anita, asha, Maria Rossi, Aisha Bello, Lucas Silva`, indexed: ["Scopus", "Web of Science"], d: { volume: "7", pages: "455-470" } },
  { type: "Journal Article", title: "Consensus Protocols for Edge Clouds", year: 2023, venue: "Journal of Parallel and Distributed Computing", doi: "10.5555/sample.jpdc.2023.0311", who: "ravi:Corresponding Author, deepa, mohan", indexed: ["Scopus", "Web of Science"], d: { volume: "180", pages: "33-47", issn: "0743-7315" } },
  { type: "Conference Paper", title: "Serverless Scheduling with Learned Cost Models", year: 2022, venue: "IEEE International Conference on Cloud Computing", doi: "10.5555/sample.cloud.2022.0088", who: "ravi, Tomás Ortega", indexed: ["Scopus"] },
  { type: "Journal Article", title: "Query Optimisation in Column Stores Revisited", year: 2019, venue: "Sample Journal of Databases", who: "mohan, ravi", d: { volume: "12", issue: "1", pages: "1-20" } },
  { type: "Conference Paper", title: "Lightweight Cryptography for Smart Meters", year: 2024, venue: "International Conference on Applied Cryptography", doi: "10.5555/sample.acns.2024.0019", who: "suresh, kavya, karthik", indexed: ["Scopus"] },
  { type: "Journal Article", title: "Detecting Phishing Sites with Graph Neural Networks", year: 2025, venue: "Computers and Security", doi: "10.5555/sample.cose.2025.0123", who: "suresh:Corresponding Author, anand, Lena Fischer", indexed: ["Scopus", "Web of Science"], d: { volume: "140", pages: "103-121" } },
  { type: "Journal Article", title: "Reinforcement Learning for Warehouse Robots", year: 2024, venue: "Robotics and Autonomous Systems", doi: "10.5555/sample.ras.2024.0456", who: "arjun, rahul, rohan", indexed: ["Scopus"] },
  { type: "Conference Paper", title: "Sim-to-Real Transfer for Low-Cost Robot Arms", year: 2023, venue: "Conference on Robot Learning", who: "arjun, divya" },
  { type: "Journal Article", title: "Predictive Maintenance of Induction Motors Using Vibration Data", year: 2024, venue: "IEEE Transactions on Industrial Electronics", doi: "10.5555/sample.tie.2024.0777", who: "fathima:Corresponding Author, kavya, ravi2", indexed: ["Scopus", "Web of Science"], d: { volume: "71", issue: "8", pages: "8890-8900" } },
  { type: "Conference Paper", title: "Explainable Control for Process Plants", year: 2025, venue: "IFAC World Congress", who: "fathima, George Mathew" },
  { type: "Journal Article", title: "Battery Health Estimation for Electric Two-Wheelers", year: 2025, venue: "Journal of Energy Storage", doi: "10.5555/sample.est.2025.0222", who: "ravi2:Corresponding Author, kavya, vikram", indexed: ["Scopus"], d: { volume: "88", pages: "111-125" } },
  { type: "Journal Article", title: "Demand Response in Campus Microgrids", year: 2022, venue: "Energy and Buildings", doi: "10.5555/sample.enb.2022.0909", who: "kavya, priya", indexed: ["Scopus", "Web of Science"] },
  { type: "Conference Paper", title: "A 12-bit SAR ADC for Wearable Sensors", year: 2023, venue: "International Symposium on Circuits and Systems", doi: "10.5555/sample.iscas.2023.0505", who: "vikram, Yuki Tanaka", indexed: ["Scopus", "IEEE Xplore"] },
  { type: "Journal Article", title: "Topology Optimisation for 3D-Printed Brackets", year: 2024, venue: "Additive Manufacturing", doi: "10.5555/sample.addma.2024.0314", who: "rahul:Corresponding Author, nikhil, rohan", indexed: ["Scopus", "Web of Science"], d: { volume: "79", pages: "103-115" } },
  { type: "Journal Article", title: "Heat Transfer in Microchannel Coolers", year: 2021, venue: "International Journal of Heat and Mass Transfer", doi: "10.5555/sample.ijhmt.2021.0042", who: "nikhil, Ingrid Larsen", indexed: ["Scopus"] },
  { type: "Journal Article", title: "Strain Tuning of Thin-Film Topological Insulators", year: 2025, venue: "Physical Review Sample", doi: "10.5555/sample.prs.2025.0606", who: "lakshmi:Corresponding Author, sneha, Pierre Martin", indexed: ["Scopus", "Web of Science"], d: { volume: "111", issue: "3", pages: "035102" } },
  { type: "Journal Article", title: "Variable Stars in the Sample Survey", year: 2023, venue: "Monthly Notices of the Sample Astronomical Society", doi: "10.5555/sample.mnsas.2023.0201", who: "sneha, John Smith, Maria Rossi", indexed: ["Scopus", "Web of Science"] },
  { type: "Book Chapter", title: "Thin Films for Solar Cells", year: 2022, venue: "Advances in Materials for Energy", who: "lakshmi, priya, George Mathew:Editor", d: { publisher: "Sample Academic", pages: "45-70" } },
  { type: "Journal Article", title: "Spectral Bounds for Planar Graphs", year: 2024, venue: "Journal of Graph Theory", doi: "10.5555/sample.jgt.2024.0055", who: "anand, george", indexed: ["Scopus", "Web of Science"], d: { volume: "105", issue: "1", pages: "77-95" } },
  { type: "Journal Article", title: "Bayesian Models for Crop Yield Forecasting", year: 2025, venue: "Statistics in Agriculture", who: "george:Corresponding Author, priya, hari", indexed: ["Scopus"] },
  { type: "Conference Paper", title: "Teaching Programming with Automatic Hints", year: 2024, venue: "ACM Conference on Computing Education", doi: "10.5555/sample.sigcse.2024.0303", who: "meera, deepa, ananya", indexed: ["Scopus"] },
  { type: "Journal Article", title: "Climate Risk Maps for Coastal Villages", year: 2024, venue: "Climate Services", doi: "10.5555/sample.cliser.2024.0404", who: "priya:Corresponding Author, hari, kavya", indexed: ["Scopus", "Web of Science"] },
  { type: "Conference Paper", title: "Keyword Spotting on Microcontrollers", year: 2022, venue: "Interspeech", who: "anita, vikram" },
  // Nobody from the institute is linked any more ("Not mine" was used). It stays in the lists and search.
  { type: "Journal Article", title: "A Survey of Edge AI Accelerators", year: 2021, venue: "Sample Computing Surveys", who: "Chen Wei, Omar Haddad", by: "admin@sample.edu" },

  { c: "Project", type: "Sponsored", title: "Clinical Language Models for Indian Hospitals", year: 2023, end: null, funded: "Department of Science and Technology (sample)", who: "asha:Principal Investigator, ravi:Co-Investigator, karthik", d: { grant_no: "DST/SAMPLE/2023/045" }, abstract: "A three-year project to build and test language tools for clinical notes in four partner hospitals." },
  { c: "Project", type: "Sponsored", title: "Secure Smart Metering for Kerala", year: 2021, end: 2024, funded: "State Electricity Board (sample)", who: "suresh:Principal Investigator, kavya:Co-Investigator", d: { grant_no: "KSEB/R&D/2021/12" } },
  { c: "Project", type: "Consultancy", title: "Predictive Maintenance Study for a Textile Mill", year: 2024, end: 2024, funded: "Sample Textiles Ltd.", who: "fathima:Principal Investigator, rahul" },
  { c: "Project", type: "Internal", title: "Seed Grant: Low-Cost Robot Arm for Teaching", year: 2023, end: 2025, funded: "Sample Institute of Technology", who: "arjun:Principal Investigator, rohan" },
  { c: "Project", type: "Sponsored", title: "Thin-Film Materials for Quantum Devices", year: 2022, end: null, funded: "Science and Engineering Research Board (sample)", who: "lakshmi:Principal Investigator, sneha:Co-Investigator", d: { grant_no: "SERB/CRG/2022/0099" } },
  { c: "Project", type: "Sponsored", title: "Coastal Climate Resilience Programme", year: 2024, end: null, funded: "Sample Climate Fund", who: "priya:Principal Investigator, george:Co-Investigator, hari" },
  { c: "Project", type: "Consultancy", title: "Cloud Cost Review for a State Portal", year: 2022, end: 2022, funded: "State IT Mission (sample)", who: "ravi:Principal Investigator" },
  { c: "Project", type: "Internal", title: "Automatic Hints in the First-Year Programming Lab", year: 2024, end: 2025, funded: "Sample Institute of Technology", who: "meera:Principal Investigator, deepa" },
  { c: "Project", type: "Sponsored", title: "Battery Swapping Network Design", year: 2025, end: null, funded: "Sample Mobility Foundation", who: "ravi2:Principal Investigator, vikram:Co-Investigator" },
  // The same title as a publication: no warning, because one is a project.
  { c: "Project", type: "Internal", title: "Fair Evaluation of Language Models Across Indian Languages", year: 2023, end: 2023, funded: "Sample Institute of Technology", who: "anita:Principal Investigator, divya" },
  { c: "Project", type: "Sponsored", title: "Speech Recognition for Malayalam and Tamil", year: 2019, end: 2022, funded: "Ministry of Electronics (sample)", who: "mohan:Principal Investigator, asha:Co-Investigator" },
];

// Only people above viewer. Former people get no row; viewer@sample.edu is the sample viewer, also not listed.
const access: [string, "member" | "admin"][] = [
  ["admin@sample.edu", "admin"],          // research office: admin, has no page of their own
  ["meera.nair@sample.edu", "admin"],
  ["asha.menon@sample.edu", "member"],
  ["ravi.kumar@sample.edu", "member"],
  ["karthik.s@students.sample.edu", "member"],
];

/** Empties every table and loads the sample. */
export async function loadSample(c: pg.Client | pg.PoolClient) {
  await c.query("begin");
  try {
    await c.query("truncate research_person, research, person, access, audit_log restart identity cascade");
    const ids = new Map<string, number>();
    const slugs: string[] = [];
    for (const p of people) {
      const slug = nextSlug(personSlug(p.name), slugs);
      slugs.push(slug);
      const res = await c.query(
        `insert into person (username, slug, name, type, designation, school, department, qualification, public_email, bio, interests, links, other_info, former)
         values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14) returning id`,
        [p.username ?? null, slug, p.name, p.type ?? "Faculty", p.designation ?? null, p.school ?? null, p.department ?? null, p.qualification ?? null,
          p.public_email ?? null, p.bio ?? null, p.interests ?? [], JSON.stringify(p.links ?? []), JSON.stringify(p.other_info ?? []), p.former ?? false]);
      ids.set(p.key, res.rows[0].id);
    }
    const made = new Set<string>();
    const everyone = [...access, ...people.filter((x) => x.username && !x.former && !access.some((a) => a[0] === x.username)).map((p) => [p.username!, "member"] as const)];
    for (const [username, level] of everyone) {
      if (made.has(username)) continue;
      made.add(username);
      await c.query("insert into access (username, level) values ($1, $2)", [username, level]);
    }

    const rslugs: string[] = [];
    let n = 0;
    for (const r of research) {
      const classification = r.c ?? "Publication";
      const slug = nextSlug(researchSlug(r.title, classification, r.year), rslugs);
      rslugs.push(slug);
      const who = r.who.split(",").map((s) => s.trim()).filter(Boolean);
      const firstLinked = who.map((w) => w.split(/[:=]/)[0]).find((k) => ids.has(k));
      const addedBy = r.by ?? people.find((p) => p.key === firstLinked)?.username ?? "admin@sample.edu";
      // Spread the times out so "updated" dates look real.
      const at = new Date(Date.UTC(Math.min(r.year, 2025), (n * 5) % 12, 1 + (n % 27)));
      n++;
      const res = await c.query(
        `insert into research (classification, type, slug, title, year, end_year, abstract, url, details, venue, doi, indexed_in, funded_by, added_by, added_at, updated_at)
         values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $15) returning id`,
        [classification, r.type, slug, r.title, r.year, classification === "Project" ? r.end ?? null : null, r.abstract ?? null, r.url ?? null,
          JSON.stringify(r.d ?? {}), r.venue ?? null, r.doi ?? null, r.indexed ?? [], r.funded ?? null, addedBy, at]);
      const id = res.rows[0].id;
      let pos = 0;
      for (const w of who) {
        const [left, role] = w.split(":").map((s) => s.trim());
        const [key, printed] = left.split("=").map((s) => s.trim());
        const personId = ids.get(key) ?? null;
        await c.query("insert into research_person (research_id, position, person_id, name, role) values ($1, $2, $3, $4, $5)",
          [id, ++pos, personId, personId ? printed ?? null : key, role ?? null]);
      }
    }
    await c.query("commit");
  } catch (e) {
    await c.query("rollback");
    throw e;
  }
}
