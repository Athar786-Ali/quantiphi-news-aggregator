import { normalize } from './normalize.js';
// Original fictional scenarios. These are never represented as current reporting.
const stories = {
  tech: [
    [
      'Small language models find a home on everyday devices',
      'The fictional Willow Lab is testing an assistant that runs entirely on a laptop.',
      'The prototype answers questions about documents without sending their contents to a remote server.',
      'Researchers are measuring battery consumption and response accuracy before a wider pilot.',
    ],
    [
      'A repairable laptop puts the next upgrade in your hands',
      'Fictional hardware studio Modul has designed a laptop with replaceable memory and ports.',
      'Owners can change a damaged connector with a standard screwdriver instead of replacing the motherboard.',
      'The studio will publish repair instructions alongside its first community test units.',
    ],
    [
      'An open data map makes city air easier to understand',
      'Volunteers in the fictional town of Elmbridge are building a public air-quality dashboard.',
      'Low-cost sensors send hourly observations to a shared dataset with quality flags.',
      'The team warns that the sensors need calibration and cannot replace official health measurements.',
    ],
    [
      'Community libraries explore a quieter kind of technology',
      'The fictional Fern Library is piloting digital catalog kiosks with accessible controls.',
      'Readers can search the collection using large text and a simplified navigation layout.',
      'Librarians are collecting feedback before deciding whether to expand the pilot.',
    ],
    [
      'A new toolkit helps teams measure software energy use',
      'Fictional developer collective Greenbyte released an experimental performance toolkit.',
      'It compares energy estimates for common data-processing tasks under controlled conditions.',
      'The maintainers say results vary by hardware and should guide investigation rather than universal rankings.',
    ],
    [
      'Students build an offline translation prototype',
      'A student team at fictional Northlake Institute built a small offline translation application.',
      'The prototype supports a limited vocabulary for navigating campus and finding classrooms.',
      'The team is asking language teachers to evaluate errors before expanding its vocabulary.',
    ],
    [
      'Digital gardens give researchers a shared notebook',
      'Fictional research group Commonfield is testing an open notebook for project documentation.',
      'Team members can link observations to source material and track changes over time.',
      'The pilot focuses on making uncertain findings distinguishable from confirmed results.',
    ],
    [
      'Designing interfaces that work at any age',
      'Fictional studio Clearform is studying how older adults navigate appointment software.',
      'Early interviews identified confusing labels and small controls as recurring obstacles.',
      'The next prototype uses plain language and larger controls for a supervised usability study.',
    ],
  ],
  finance: [
    [
      'The neighborhood fund backing small business ideas',
      'Fictional cooperative Cedar Fund is inviting local businesses to submit improvement proposals.',
      'Members will vote on a small set of projects after reviewing costs and repayment plans.',
      'The cooperative will publish decisions and progress reports for its members.',
    ],
    [
      'Making household budgets easier to talk about',
      'Fictional nonprofit Open Ledger is running workshops on household cash flow.',
      'Participants work through sample budgets and identify predictable expenses before setting savings targets.',
      'The program provides educational examples rather than personal investment recommendations.',
    ],
    [
      'A market for reusable packaging takes shape',
      'Fictional startup Loopcrate is testing a reusable shipping-box service with three local shops.',
      'The pilot measures return rates and cleaning costs before setting a long-term price.',
      'Participating shops will compare the service with their existing packaging expenses.',
    ],
    [
      'Local shops share the cost of a delivery route',
      'Retailers in fictional Brookhaven are trialing a shared delivery schedule.',
      'A single route combines orders from several stores to reduce duplicate trips.',
      'The group will review fuel costs and customer feedback at the end of the trial.',
    ],
    [
      'A clearer invoice can mean fewer payment delays',
      'Fictional accounting cooperative Plainbooks is testing simplified invoices with freelancers.',
      'The templates separate payment dates, bank details, and itemized work into distinct sections.',
      'The cooperative will compare payment questions before and after the template change.',
    ],
    [
      'Understanding the cost of a community solar project',
      'The fictional Sunstead council published a sample budget for a small solar installation.',
      'The budget includes maintenance and replacement costs alongside the initial equipment price.',
      'Residents can submit questions before the council decides whether to commission a feasibility study.',
    ],
    [
      'Student founders learn to price their first product',
      'A fictional entrepreneurship club at Northlake is hosting a pricing workshop.',
      'Teams must account for materials, labor, and delivery when estimating their unit costs.',
      'Mentors encourage teams to test customer interest before committing to large orders.',
    ],
    [
      'Cooperatives experiment with transparent purchasing',
      'The fictional Meadow cooperative has opened its purchasing records to members.',
      'A shared report shows supplier selection criteria and recurring operating expenses.',
      'Members will use the report to propose changes at the next general meeting.',
    ],
  ],
  global: [
    [
      'A shared river brings two communities to the same table',
      'The fictional towns of Eastbank and Westbank have formed a joint river monitoring group.',
      'Volunteers will collect water samples at agreed locations using a common checklist.',
      'The towns plan to publish observations together and seek expert advice when results differ.',
    ],
    [
      'Cities exchange ideas for cooler public spaces',
      'Three fictional municipalities are sharing designs for shaded pedestrian areas.',
      'The proposals combine tree planting with seating and access to drinking water.',
      'Each city will adapt the designs to local climate and maintenance capacity.',
    ],
    [
      'A seed library preserves more than a harvest',
      'Gardeners in fictional Alder Valley have opened a community seed exchange.',
      'Donors record growing conditions and collection dates so future growers can evaluate suitability.',
      'Organizers are documenting local knowledge alongside the seed collection.',
    ],
    [
      'Public transit maps get a more human redesign',
      'The fictional city of Portwell is testing a new transit map with residents.',
      'The prototype highlights transfer points and accessible routes using consistent symbols.',
      'Transport staff will revise the map after collecting feedback from first-time riders.',
    ],
    [
      'A coastal classroom turns observation into learning',
      'Teachers in fictional Tidemark have created a shoreline observation program.',
      'Students record tides, litter, and visible wildlife during supervised visits.',
      'The school shares the observations with families while keeping student identities private.',
    ],
    [
      'Restoring a walking trail through collective effort',
      'Volunteers in fictional Hillcross are repairing a trail after a seasonal closure.',
      'The work includes drainage improvements and replacement signs at confusing junctions.',
      'Local organizers will reopen sections only after a safety inspection.',
    ],
    [
      'A traveling exhibition connects community archives',
      'Museums in three fictional towns are exchanging copies of historical photographs.',
      'Each exhibition includes notes explaining where the photographs came from and what remains unknown.',
      'Visitors can contribute corrections to help improve the shared archive.',
    ],
    [
      'A language exchange starts with everyday stories',
      'The fictional Bridgehouse center is hosting weekly language exchanges for residents.',
      'Participants discuss ordinary activities using prompts prepared by volunteer teachers.',
      'Organizers aim to make newcomers comfortable without turning the sessions into formal examinations.',
    ],
  ],
  sports: [
    [
      'The community track opening doors to new runners',
      'Fictional athletics club Stride is introducing a beginner-friendly running session.',
      'Coaches will offer several pacing groups and allow participants to alternate walking and running.',
      'The club will review attendance and participant feedback before adding more sessions.',
    ],
    [
      'A football team puts recovery on the training schedule',
      'The fictional Lakeside team is testing a revised weekly training plan.',
      'The schedule alternates technical practice with lower-intensity recovery sessions.',
      'Coaches will monitor player feedback and consult qualified staff about injury concerns.',
    ],
    [
      'Chess meets the park in a weekend community league',
      'The fictional Oak Square club is organizing an outdoor chess series.',
      'Players are paired by experience and receive time to discuss their games afterward.',
      'Organizers will move matches indoors if weather makes the park unsuitable.',
    ],
    [
      'Young cyclists learn the craft behind the race',
      'Fictional club Spoke is offering basic bicycle maintenance sessions for junior riders.',
      'Participants practice checking brakes and repairing punctures under supervision.',
      'Coaches say mechanical confidence complements the club’s existing road-safety lessons.',
    ],
    [
      'A shared court welcomes a new badminton league',
      'The fictional Maple recreation center is piloting a mixed-experience badminton league.',
      'Teams rotate partners so new players can learn from more experienced members.',
      'The center will adjust scheduling after reviewing court demand.',
    ],
    [
      'Swimmers use training journals to find a rhythm',
      'Fictional swim club Current is introducing optional practice journals.',
      'Athletes record effort and technique goals after each session rather than comparing only race times.',
      'Coaches will use the entries to discuss individual training experiences.',
    ],
    [
      'A local tournament gives volunteers their moment',
      'The fictional Meadow Games is creating a training program for event volunteers.',
      'Sessions cover clear directions, accessible facilities, and communicating schedule changes.',
      'Organizers hope the program will make the small community tournament easier to navigate.',
    ],
    [
      'Basketball practice becomes a lesson in teamwork',
      'The fictional Riverside youth team is adding cooperative drills to its practice sessions.',
      'Players earn points for successful passes and communication as well as baskets.',
      'Coaches will ask participants whether the format helps them feel more involved.',
    ],
  ],
};
export const demoArticles = Object.entries(stories).flatMap(([category, items], categoryIndex) =>
  items.map(([title, description, ...sentences], index) => {
    const a = normalize(
      {
        title,
        description,
        content: [description, ...sentences].join(' '),
        url: `https://example.com/newspulse-demo/${category}/${index + 1}`,
        source: { name: 'NewsPulse Demo Studio' },
        author: 'Fictional editorial team',
        publishedAt: new Date(
          Date.UTC(2026, 11, 1, 14, 55) - (index * 4 + categoryIndex) * 3600000,
        ).toISOString(),
      },
      'demo',
      category,
    );
    return {
      ...a,
      imageUrl: `/images/${category}.svg`,
      contentNotice:
        'Original synthetic demonstration article. This is fiction, not real or current news.',
    };
  }),
);
