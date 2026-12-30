import test from 'node:test';
import assert from 'node:assert/strict';
import { addReagent, advanceFlaskState, createInitialFlaskState, evaluateReaction } from './engine';
import {
  CHALLENGES,
  computeTotalPoints,
  createDefaultProgress,
  getQuickFaqs,
  recordJournalEntry,
} from './studyContent';

test('challenge evaluator detects completed banana aroma and salted soap missions', () => {
  let banana = addReagent(addReagent(addReagent(createInitialFlaskState(), 'CH3COOH'), 'ISOAMYL_OH'), 'H2SO4');
  banana = { ...banana, heaterOn: true };
  for (let i = 0; i < 120; i++) banana = advanceFlaskState(banana, 0.2);
  const evBanana = evaluateReaction(banana, 'fragrant_esters');
  const bananaMission = CHALLENGES.find((c) => c.id === 'banana_aroma')!;
  assert.equal(bananaMission.check(banana, evBanana), true);

  let soap = addReagent(addReagent(createInitialFlaskState(), 'TRIOLEIN'), 'NaOH');
  soap = { ...soap, heaterOn: true, stirIntensity: 0.9 };
  for (let i = 0; i < 180; i++) soap = advanceFlaskState(soap, 0.2);
  soap = addReagent(soap, 'NACL');
  const evSoap = evaluateReaction(soap, 'lipid_soap');
  const soapMission = CHALLENGES.find((c) => c.id === 'soap_from_triolein')!;
  assert.equal(soapMission.check(soap, evSoap), true);
});

test('quick FAQs return relevant context-sensitive answers', () => {
  const estFaqs = getQuickFaqs('esterification', ['CH3COOH', 'C2H5OH', 'H2SO4', 'NACL']);
  assert.ok(estFaqs.some((f) => /H₂SO₄/.test(f.question)));
  const brFaqs = getQuickFaqs('bromine_addition', ['TRIOLEIN', 'BR2']);
  assert.ok(brFaqs.some((f) => /Br₂/.test(f.question)));
});

test('computeTotalPoints sums challenges and quiz bonuses accurately', () => {
  const prog = createDefaultProgress();
  prog.completedChallenges = ['make_ethyl_acetate', 'banana_aroma']; // 100 + 100
  prog.correctQuizIds = ['q_est_1', 'q_iso_1']; // 2 * 25 = 50
  assert.equal(computeTotalPoints(prog), 250);
});

test('recordJournalEntry deduplicates rapid duplicate completions', () => {
  const first = recordJournalEntry([], {
    reactionId: 'esterification',
    title: 'Phản ứng ester hóa',
    equation: 'CH₃COOH + C₂H₅OH ⇌ CH₃COOC₂H₅ + H₂O',
    temperatureC: 75,
    totalVolumeMl: 35,
  }, 1000);
  assert.equal(first.length, 1);

  const dup = recordJournalEntry(first, {
    reactionId: 'esterification',
    title: 'Phản ứng ester hóa',
    equation: 'CH₃COOH + C₂H₅OH ⇌ CH₃COOC₂H₅ + H₂O',
    temperatureC: 76,
    totalVolumeMl: 35,
  }, 5000);
  assert.equal(dup.length, 1);

  const later = recordJournalEntry(dup, {
    reactionId: 'esterification',
    title: 'Phản ứng ester hóa',
    equation: 'CH₃COOH + C₂H₅OH ⇌ CH₃COOC₂H₅ + H₂O',
    temperatureC: 76,
    totalVolumeMl: 35,
  }, 25000);
  assert.equal(later.length, 2);
});
