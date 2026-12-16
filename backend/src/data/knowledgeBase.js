/**
 * Curated English & Language-Learning Knowledge Base for RAG.
 * Each document includes an explicit source citation and structured rules + examples.
 */
export const KNOWLEDGE_BASE_DOCS = [
  {
    docId: "grammar-subject-verb-agreement",
    title: "Subject-Verb Agreement Rules",
    topic: "subject-verb-agreement",
    category: "grammar",
    level: "beginner",
    source: "Kynara Grammar Guide: Unit 1 - Subject-Verb Agreement",
    content: `A singular subject takes a singular verb (e.g., "She writes daily"), while a plural subject takes a plural verb (e.g., "They write daily").
Indefinite pronouns such as everyone, everybody, someone, nobody, anyone, and each are always singular and take a singular verb. Example: "Everyone in the room is listening" (not "are listening").
When subjects are joined by "either...or" or "neither...nor", the verb agrees with the subject closest to the verb. Example: "Neither the teacher nor the students were late."
Collective nouns like team, committee, or family usually take a singular verb when acting as one unit ("The team is winning"). Prepositional phrases between the subject and verb do not change the subject number: "The box of apples is on the table."`,
  },
  {
    docId: "grammar-present-perfect-vs-past-simple",
    title: "Present Perfect vs. Past Simple",
    topic: "tenses",
    category: "grammar",
    level: "intermediate",
    source: "Kynara Grammar Guide: Unit 2 - Tense Aspect",
    content: `Use the Past Simple (verb + -ed or irregular past) for completed actions at a specific finished time in the past (yesterday, last year, in 2020, two days ago). Example: "I visited London in 2022."
Use the Present Perfect (have/has + past participle) for past actions with a connection to the present, life experiences without a specific time, or actions that started in the past and continue now. Example: "I have visited London twice" or "She has lived here for five years."
Common mistake: Do not use Present Perfect with finished time markers. Incorrect: "I have seen him yesterday." Correct: "I saw him yesterday."
Use "for" with a duration of time ("for three hours", "for two years") and "since" with a specific starting point ("since Monday", "since 2019").`,
  },
  {
    docId: "grammar-past-perfect",
    title: "Past Perfect Tense",
    topic: "tenses",
    category: "grammar",
    level: "intermediate",
    source: "Kynara Grammar Guide: Unit 3 - Past Perfect",
    content: `The Past Perfect (had + past participle) describes an action that happened before another action or time in the past. Example: "When I arrived at the station, the train had already left."
It is used to clarify the chronological order of two past events. The earlier event uses Past Perfect ("had left"), and the later event uses Past Simple ("arrived").
With "before" or "after", Past Simple is sometimes used if the order is already obvious, but Past Perfect makes the sequence unambiguous: "She had finished the report before the meeting started."`,
  },
  {
    docId: "grammar-articles",
    title: "Definite and Indefinite Articles (a, an, the)",
    topic: "articles",
    category: "grammar",
    level: "beginner",
    source: "Kynara Grammar Guide: Unit 4 - Articles",
    content: `Use "a" before consonant sounds ("a book", "a university" because university starts with a /juː/ sound) and "an" before vowel sounds ("an apple", "an hour" because the h is silent).
Use "the" when both speaker and listener know the specific noun, when a noun is mentioned a second time, with superlatives ("the best"), and with unique nouns ("the sun", "the internet").
Use no article (zero article) with plural countable nouns or uncountable nouns when speaking in general: "Coffee is popular" (not "The coffee is popular" in general), "Dogs are loyal animals."`,
  },
  {
    docId: "grammar-prepositions-time-place",
    title: "Prepositions of Time and Place (at, on, in)",
    topic: "prepositions",
    category: "grammar",
    level: "beginner",
    source: "Kynara Grammar Guide: Unit 5 - Prepositions",
    content: `For time: Use "at" for exact clock times and specific points ("at 7:30 PM", "at noon", "at midnight", "at the weekend" in UK English). Use "on" for days and dates ("on Monday", "on July 4th", "on my birthday"). Use "in" for months, years, seasons, and parts of the day ("in January", "in 2026", "in the morning").
For place: Use "at" for specific points or addresses ("at the bus stop", "at 221B Baker Street"). Use "on" for surfaces and streets ("on the table", "on Main Street"). Use "in" for enclosed spaces, cities, and countries ("in the room", "in Delhi", "in India").
Common collocation errors: Say "discuss the issue" (not "discuss about"), "depends on" (not "depends of"), "interested in" (not "interested on"), and "good at" (not "good in").`,
  },
  {
    docId: "grammar-conditionals",
    title: "English Conditionals (Zero, First, Second, Third)",
    topic: "conditionals",
    category: "grammar",
    level: "intermediate",
    source: "Kynara Grammar Guide: Unit 6 - Conditionals",
    content: `Zero Conditional (If + present simple, present simple): Used for general truths and scientific facts. Example: "If you heat water to 100°C, it boils."
First Conditional (If + present simple, will + base verb): Used for real and likely future situations. Example: "If it rains tomorrow, we will stay inside." Common mistake: Avoid "will" inside the if-clause ("If it will rain" is incorrect).
Second Conditional (If + past simple, would + base verb): Used for unreal or hypothetical present/future situations. Example: "If I had more time, I would learn Japanese." Formal English uses "were" for all subjects: "If I were you, I would accept the offer."
Third Conditional (If + past perfect, would have + past participle): Used for unreal past situations and regrets. Example: "If she had studied harder, she would have passed the exam."`,
  },
  {
    docId: "grammar-modals",
    title: "Modal Verbs (can, could, must, have to, should)",
    topic: "modals",
    category: "grammar",
    level: "intermediate",
    source: "Kynara Grammar Guide: Unit 7 - Modal Verbs",
    content: `Modal verbs (can, could, may, might, must, should, will, would) are followed directly by the base form of the verb without "to". Incorrect: "She must to go." Correct: "She must go."
"Must" expresses internal obligation or strong logical deduction ("You must wear a seatbelt"; "He must be tired after that trip"). "Have to" expresses external obligation.
Crucial negative difference: "Must not (mustn't)" means prohibition ("You mustn't smoke here"). "Don't have to" means no obligation ("You don't have to come early; it's optional").
"Should" and "ought to" give advice or recommendations ("You should practice speaking for 15 minutes daily").`,
  },
  {
    docId: "grammar-passive-voice",
    title: "Active vs. Passive Voice",
    topic: "passive-voice",
    category: "grammar",
    level: "intermediate",
    source: "Kynara Grammar Guide: Unit 8 - Voice",
    content: `In Active Voice, the subject performs the action: "The engineer deployed the update." In Passive Voice, the focus shifts to the receiver of the action using [be + past participle]: "The update was deployed by the engineer."
Use Passive Voice when the doer is unknown, obvious, or less important than the action (common in academic writing and news reports). Example: "The package was delivered this morning."
Keep the tense consistent when converting: Present Simple active ("writes") -> Present Simple passive ("is written"); Past Simple active ("wrote") -> Past Simple passive ("was written"); Present Continuous active ("is writing") -> Present Continuous passive ("is being written").`,
  },
  {
    docId: "vocab-commonly-confused-words",
    title: "Commonly Confused Words in English",
    topic: "vocabulary",
    category: "vocabulary",
    level: "intermediate",
    source: "Kynara Vocabulary Reference: Confused Pairs",
    content: `"Affect" is usually a verb meaning to influence ("The weather can affect your mood"). "Effect" is usually a noun meaning the result ("The effect of the policy was positive").
"Fewer" is used with plural countable nouns ("fewer mistakes", "fewer emails"). "Less" is used with uncountable nouns ("less time", "less water").
"Say" focuses on the words spoken without requiring a personal object ("She said that she was ready"). "Tell" requires a personal object ("She told me that she was ready" — never "She told that...").
"Advice" is an uncountable noun ("a piece of advice", never "advices"). "Advise" is a verb ("I advise you to check carefully").`,
  },
  {
    docId: "vocab-business-interview-english",
    title: "Professional & Interview Communication",
    topic: "business-english",
    category: "vocabulary",
    level: "advanced",
    source: "Kynara Career Communication Handbook: Interviews & Meetings",
    content: `In job interviews, use the STAR method (Situation, Task, Action, Result) to structure behavioral answers clearly and concisely.
Replace vague phrases with strong action verbs: instead of "I did a project", use "I spearheaded", "I engineered", "I streamlined", or "I collaborated across teams to deliver".
Polite disagreement in meetings: Avoid blunt "You are wrong." Use diplomatic phrasing such as "I see your point, though from another perspective...", "Have we considered...?", or "I'd like to build on that idea."
Useful phrasal verbs for work: "follow up on" (check progress), "touch base" (briefly connect), "zero in on" (focus closely), and "iron out" (resolve minor issues).`,
  },
  {
    docId: "fluency-pronunciation-fillers",
    title: "Speaking Fluency, Fillers, and Intonation",
    topic: "fluency",
    category: "speaking",
    level: "all",
    source: "Kynara Speaking Coach Manual: Fluency & Delivery",
    content: `Excessive filler words like "um", "uh", "like", "you know", and "actually" reduce perceived confidence. Replace fillers with a brief 0.5-second silent pause while organizing your next clause.
Stress content words (nouns, main verbs, adjectives, adverbs) and reduce function words (articles, prepositions, auxiliaries) to sound natural in English rhythm.
Use rising intonation for yes/no questions ("Are you ready?") and falling intonation for wh-questions ("Where do you live?") and declarative statements.`,
  },
];
