import { HistoricalTopic, LearningCard } from '../types/models';
import { HISTORICAL_MODULES } from './modules';
import { SPECIAL_CARDS } from './specialCards';
import { TOPICS_PART_1 } from './topicsPart1';
import { TOPICS_PART_2 } from './topicsPart2';
import { TOPICS_PART_3 } from './topicsPart3';

export const ALL_TOPICS: HistoricalTopic[] = [
  ...TOPICS_PART_1,
  ...TOPICS_PART_2,
  ...TOPICS_PART_3,
].sort((a, b) => a.order - b.order);

export { HISTORICAL_MODULES };

function generateTopicCards(topics: HistoricalTopic[]): LearningCard[] {
  const nowIso = new Date().toISOString();
  const cards: LearningCard[] = [];

  for (const topic of topics) {
    // 1. Key dates cards (date_to_event and event_to_date)
    topic.keyDates.slice(0, 3).forEach((kd, idx) => {
      cards.push({
        id: `${topic.id}-date-${idx + 1}`,
        topicId: topic.id,
        moduleId: topic.moduleId,
        cardType: idx % 2 === 0 ? 'date_to_event' : 'event_to_date',
        thematicGroup: topic.thematicGroup,
        question:
          idx % 2 === 0
            ? `Какое историческое событие произошло в ${kd.year} году? (Тема: ${topic.title})`
            : `В каком году произошло событие: «${kd.event}»?`,
        answer: idx % 2 === 0 ? `${kd.event}` : `${kd.year} г.`,
        explanation: `${kd.year} г. — ${kd.event}. ${kd.significance ? kd.significance + '.' : topic.content.significance}`,
        historicalContext: topic.content.context,
        errorReasonHint: `Привяжите дату к эпохе «${topic.period}» и правлению ключевого деятеля темы.`,
        relatedEventHint: topic.content.mainEvents[0],
        box: 1,
        nextReview: nowIso,
        lastReview: null,
        correctCount: 0,
        incorrectCount: 0,
        returnToBox1Count: 0,
        difficulty: 1,
        history: [],
        verified: topic.verified,
        verificationStatus: topic.verificationStatus,
        source: topic.source,
      });
    });

    // 2. Personality cards
    topic.personalities.slice(0, 2).forEach((person, idx) => {
      cards.push({
        id: `${topic.id}-pers-${idx + 1}`,
        topicId: topic.id,
        moduleId: topic.moduleId,
        cardType: 'personality',
        thematicGroup: topic.thematicGroup,
        question: `Охарактеризуйте роль исторического деятеля: ${person.name} (${person.years ?? topic.period}).`,
        answer: `${person.role}. Основные факты: ${person.keyFacts.join('; ')}.`,
        explanation: `${person.name} — ${person.role}. Ключевые направления деятельности в рамках темы «${topic.title}»: ${person.keyFacts.join('; ')}.`,
        historicalContext: topic.content.courseOfEvents,
        errorReasonHint: 'На ЕГЭ важно не путать однофамильцев и чётко связывать деятеля с его реформами или сражениями.',
        box: 1,
        nextReview: nowIso,
        lastReview: null,
        correctCount: 0,
        incorrectCount: 0,
        returnToBox1Count: 0,
        difficulty: 2,
        history: [],
        verified: topic.verified,
        verificationStatus: topic.verificationStatus,
        source: topic.source,
      });
    });

    // 3. Concept / Term cards
    topic.concepts.slice(0, 2).forEach((concept, idx) => {
      cards.push({
        id: `${topic.id}-term-${idx + 1}`,
        topicId: topic.id,
        moduleId: topic.moduleId,
        cardType: 'term',
        thematicGroup: topic.thematicGroup,
        question: `Дайте точное определение исторического понятия (для задания 19 ЕГЭ): «${concept.term}».`,
        answer: concept.definition,
        explanation: `${concept.term} — ${concept.definition} Обязательно подкрепляйте термин конкретным историческим фактом из периода ${topic.period}.`,
        historicalContext: topic.content.context,
        trapNote: topic.egeTasks.typicalTraps[0],
        box: 1,
        nextReview: nowIso,
        lastReview: null,
        correctCount: 0,
        incorrectCount: 0,
        returnToBox1Count: 0,
        difficulty: 2,
        history: [],
        verified: topic.verified,
        verificationStatus: topic.verificationStatus,
        source: topic.source,
      });
    });

    // 4. Cause & Consequence card
    if (topic.causes.length > 0 && topic.consequences.length > 0) {
      cards.push({
        id: `${topic.id}-cause-1`,
        topicId: topic.id,
        moduleId: topic.moduleId,
        cardType: 'cause_effect',
        thematicGroup: topic.thematicGroup,
        question: `Назовите основные причины и исторические последствия событий темы «${topic.title}» (${topic.period}).`,
        answer: `Причины: ${topic.causes.join('; ')}. Последствия: ${topic.consequences.join('; ')}.`,
        explanation: `Понимание причинно-следственных связей ключевое для задания 18 ЕГЭ. ${topic.content.outcomes}`,
        historicalContext: topic.content.significance,
        box: 1,
        nextReview: nowIso,
        lastReview: null,
        correctCount: 0,
        incorrectCount: 0,
        returnToBox1Count: 0,
        difficulty: 3,
        history: [],
        verified: topic.verified,
        verificationStatus: topic.verificationStatus,
        source: topic.source,
      });
    }

    // 5. Multiple-choice EGE-aligned comprehension cards from the topic's quiz bank
    topic.comprehensionCheck.slice(0, 2).forEach((q, idx) => {
      cards.push({
        id: `${topic.id}-mc-${idx + 1}`,
        topicId: topic.id,
        moduleId: topic.moduleId,
        cardType: 'qa',
        thematicGroup: topic.thematicGroup,
        question: q.question,
        options: q.options,
        correctOptionIndex: q.correctIndex,
        answer: q.options[q.correctIndex],
        explanation: q.explanation,
        mnemonic: q.mnemonic,
        historicalContext: topic.content.context,
        trapNote: topic.egeTasks.typicalTraps[0],
        box: 1,
        nextReview: nowIso,
        lastReview: null,
        correctCount: 0,
        incorrectCount: 0,
        returnToBox1Count: 0,
        difficulty: 2,
        history: [],
        verified: topic.verified,
        verificationStatus: topic.verificationStatus,
        source: topic.source,
      });
    });
  }

  return cards;
}

export const ALL_SEED_CARDS: LearningCard[] = [
  ...SPECIAL_CARDS,
  ...generateTopicCards(ALL_TOPICS),
];
