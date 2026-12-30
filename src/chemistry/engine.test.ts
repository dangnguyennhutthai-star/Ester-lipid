import test from 'node:test';
import assert from 'node:assert/strict';
import {
  addReagent,
  advanceFlaskState,
  createInitialFlaskState,
  detectReaction,
  evaluateReaction,
  getTotalVolume,
  MAX_VESSEL_ML,
} from './engine';

test('initial flask starts empty at 25°C', () => {
  const state = createInitialFlaskState();
  assert.equal(getTotalVolume(state.contents), 0);
  assert.equal(state.temperatureC, 25);
  assert.equal(state.activeReaction, 'none');
  const evalState = evaluateReaction(state, 'esterification');
  assert.equal(evalState.phase, 'empty');
});

test('adding reagents respects MAX_VESSEL_ML capacity', () => {
  let state = createInitialFlaskState();
  for (let i = 0; i < 10; i++) {
    state = addReagent(state, 'H2O', 20);
  }
  assert.equal(getTotalVolume(state.contents), MAX_VESSEL_ML);
});

test('esterification detects reaction, heats up, and separates into 2 layers with water', () => {
  let state = createInitialFlaskState();
  state = addReagent(state, 'CH3COOH');
  state = addReagent(state, 'C2H5OH');
  state = addReagent(state, 'H2SO4');
  assert.equal(detectReaction(state.contents), 'esterification');

  state = { ...state, heaterOn: true };
  for (let i = 0; i < 120; i++) {
    state = advanceFlaskState(state, 0.2);
  }
  assert.ok(state.temperatureC > 75);
  assert.ok(state.reactionProgress >= 0.98);
  assert.ok(state.completedReactions.includes('esterification'));

  state = addReagent(state, 'H2O');
  const evalState = evaluateReaction(state, 'esterification');
  assert.equal(evalState.phase, 'two_layers');
  assert.ok(evalState.topLayer !== null);
  assert.equal(evalState.isComplete, true);
  assert.match(evalState.topLayer!.label, /Etyl axetat/);
});

test('ester saponification produces homogeneous single layer and reacts with phenolphthalein', () => {
  let state = createInitialFlaskState();
  state = addReagent(state, 'CH3COOC2H5');
  state = addReagent(state, 'NaOH');
  state = addReagent(state, 'PHENOL');
  assert.equal(detectReaction(state.contents), 'saponification');

  const initialEval = evaluateReaction(state, 'saponification');
  assert.equal(initialEval.phase, 'two_layers');
  assert.equal(initialEval.bottomLayer.color, '#ec4899');

  state = { ...state, heaterOn: true, stirIntensity: 0.9 };
  for (let i = 0; i < 120; i++) {
    state = advanceFlaskState(state, 0.2);
  }
  const doneEval = evaluateReaction(state, 'saponification');
  assert.equal(doneEval.phase, 'homogeneous');
  assert.equal(doneEval.topLayer, null);
  assert.equal(doneEval.isComplete, true);
});

test('lipid saponification forms soap foam and emulsion layer', () => {
  let state = createInitialFlaskState();
  state = addReagent(state, 'TRIOLEIN');
  state = addReagent(state, 'NaOH');
  assert.equal(detectReaction(state.contents), 'lipid_saponification');

  state = { ...state, heaterOn: true };
  for (let i = 0; i < 160; i++) {
    state = advanceFlaskState(state, 0.2);
  }
  const doneEval = evaluateReaction(state, 'lipid_soap');
  assert.equal(doneEval.phase, 'emulsion_foam');
  assert.ok(doneEval.foamAmount > 0.8);
  assert.equal(doneEval.isComplete, true);
});

test('bromine addition decolorizes Br2 at room temperature', () => {
  let state = createInitialFlaskState();
  state = addReagent(state, 'TRIOLEIN');
  state = addReagent(state, 'BR2');
  assert.equal(detectReaction(state.contents), 'bromine_addition');

  const before = evaluateReaction(state, 'bromine_test');
  assert.equal(before.bottomLayer.color, '#b43e1b');

  state = { ...state, stirIntensity: 1.0 };
  for (let i = 0; i < 80; i++) {
    state = advanceFlaskState(state, 0.2);
  }
  const after = evaluateReaction(state, 'bromine_test');
  assert.equal(after.isComplete, true);
  assert.notEqual(after.bottomLayer.color, '#b43e1b');
});

test('immiscible non-reacting mixture separates by density', () => {
  let state = createInitialFlaskState();
  state = addReagent(state, 'TRIOLEIN');
  state = addReagent(state, 'H2O');
  assert.equal(detectReaction(state.contents), 'none');
  const evalState = evaluateReaction(state, 'sandbox');
  assert.equal(evalState.phase, 'two_layers');
  assert.equal(evalState.topLayer?.label, 'Triolein');
});

test('saturated fats (Tristearin, Tripalmitin) do not decolorize Br2', () => {
  for (const fatId of ['TRISTEARIN', 'TRIPALMITIN'] as const) {
    let state = createInitialFlaskState();
    state = addReagent(state, fatId);
    state = addReagent(state, 'BR2');
    assert.equal(detectReaction(state.contents), 'bromine_no_reaction');
    state = { ...state, stirIntensity: 1.0 };
    for (let i = 0; i < 60; i++) {
      state = advanceFlaskState(state, 0.2);
    }
    assert.equal(state.reactionProgress, 0);
    const evalState = evaluateReaction(state, 'bromine_test');
    assert.equal(evalState.phase, 'two_layers');
    assert.equal(evalState.bottomLayer.color, '#b43e1b');
    assert.equal(evalState.isComplete, false);
  }
});

test('Trilinolein (6 C=C) decolorizes Br2 faster than Triolein (3 C=C)', () => {
  let tri = addReagent(addReagent(createInitialFlaskState(), 'TRIOLEIN'), 'BR2');
  let lin = addReagent(addReagent(createInitialFlaskState(), 'TRILINOLEIN'), 'BR2');
  for (let i = 0; i < 12; i++) {
    tri = advanceFlaskState(tri, 0.2);
    lin = advanceFlaskState(lin, 0.2);
  }
  assert.ok(lin.reactionProgress > tri.reactionProgress);
  const evalLin = evaluateReaction(lin, 'bromine_test');
  assert.match(evalLin.equation, /6Br₂/);
});

test('saturated NaCl salts out solid soap layer during lipid saponification', () => {
  let state = createInitialFlaskState();
  state = addReagent(state, 'TRISTEARIN');
  state = addReagent(state, 'NaOH');
  assert.equal(detectReaction(state.contents), 'lipid_saponification');

  state = { ...state, heaterOn: true, stirIntensity: 0.9 };
  for (let i = 0; i < 180; i++) {
    state = advanceFlaskState(state, 0.2);
  }
  const beforeSalt = evaluateReaction(state, 'lipid_soap');
  assert.equal(beforeSalt.phase, 'emulsion_foam');

  state = addReagent(state, 'NACL');
  const afterSalt = evaluateReaction(state, 'lipid_soap');
  assert.equal(afterSalt.phase, 'salted_soap');
  assert.match(afterSalt.equation, /C₁₇H₃₅COONa/);
  assert.match(afterSalt.topLayer!.label, /Xà phòng rắn/);
});

test('saturated NaCl enhances esterification two-layer separation', () => {
  let state = createInitialFlaskState();
  state = addReagent(state, 'CH3COOH');
  state = addReagent(state, 'C2H5OH');
  state = addReagent(state, 'H2SO4');
  state = { ...state, heaterOn: true };
  for (let i = 0; i < 120; i++) {
    state = advanceFlaskState(state, 0.2);
  }
  state = addReagent(state, 'NACL');
  const evalState = evaluateReaction(state, 'esterification');
  assert.equal(evalState.phase, 'two_layers');
  assert.match(evalState.phaseLabel, /NaCl/);
});

test('new saturated fats (Tributyrin, Triarachidin) saponify cleanly and do not decolorize Br2', () => {
  for (const fatId of ['TRIBUTYRIN', 'TRIARACHIDIN'] as const) {
    let br = addReagent(addReagent(createInitialFlaskState(), fatId), 'BR2');
    assert.equal(detectReaction(br.contents), 'bromine_no_reaction');
    br = advanceFlaskState(br, 0.2);
    assert.equal(br.reactionProgress, 0);

    let soap = addReagent(addReagent(createInitialFlaskState(), fatId), 'NaOH');
    assert.equal(detectReaction(soap.contents), 'lipid_saponification');
    soap = { ...soap, heaterOn: true, stirIntensity: 0.9 };
    for (let i = 0; i < 160; i++) soap = advanceFlaskState(soap, 0.2);
    soap = addReagent(soap, 'NACL');
    const ev = evaluateReaction(soap, 'lipid_soap');
    assert.equal(ev.phase, 'salted_soap');
  }
});

test('fatty acid neutralization occurs at room temperature and salts out soap with NaCl', () => {
  let state = addReagent(addReagent(createInitialFlaskState(), 'OLEIC_ACID'), 'NaOH');
  assert.equal(detectReaction(state.contents), 'fatty_acid_neutralization');
  state = { ...state, stirIntensity: 0.8 };
  for (let i = 0; i < 50; i++) state = advanceFlaskState(state, 0.2);
  assert.ok(state.reactionProgress >= 0.96);

  state = addReagent(state, 'NACL');
  const ev = evaluateReaction(state, 'fatty_acids');
  assert.equal(ev.phase, 'salted_soap');
  assert.match(ev.equation, /C₁₇H₃₃COONa/);
});

test('fatty acid bromine test distinguishes unsaturated (linoleic faster than oleic) from saturated acids', () => {
  let ol = addReagent(addReagent(createInitialFlaskState(), 'OLEIC_ACID'), 'BR2');
  let lin = addReagent(addReagent(createInitialFlaskState(), 'LINOLEIC_ACID'), 'BR2');
  assert.equal(detectReaction(ol.contents), 'fatty_acid_bromine_addition');
  assert.equal(detectReaction(lin.contents), 'fatty_acid_bromine_addition');
  for (let i = 0; i < 10; i++) {
    ol = advanceFlaskState(ol, 0.2);
    lin = advanceFlaskState(lin, 0.2);
  }
  assert.ok(lin.reactionProgress > ol.reactionProgress);

  for (const sat of ['STEARIC_ACID', 'PALMITIC_ACID'] as const) {
    const s = addReagent(addReagent(createInitialFlaskState(), sat), 'BR2');
    assert.equal(detectReaction(s.contents), 'fatty_acid_bromine_no_reaction');
  }
});

test('fatty acid esterification with glycerol synthesizes triglyceride fat', () => {
  let state = createInitialFlaskState();
  state = addReagent(state, 'OLEIC_ACID');
  state = addReagent(state, 'GLYCEROL');
  state = addReagent(state, 'H2SO4');
  assert.equal(detectReaction(state.contents), 'fatty_acid_esterification');

  state = { ...state, heaterOn: true, stirIntensity: 0.7 };
  for (let i = 0; i < 160; i++) state = advanceFlaskState(state, 0.2);
  const ev = evaluateReaction(state, 'fat_synthesis');
  assert.equal(ev.isComplete, true);
  assert.match(ev.equation, /C₃H₅\(OH\)₃/);
  assert.match(ev.topLayer!.label, /Triolein/);
});

test('acid lipid hydrolysis produces fatty acid and glycerol', () => {
  let state = createInitialFlaskState();
  state = addReagent(state, 'TRIOLEIN');
  state = addReagent(state, 'H2O');
  state = addReagent(state, 'H2SO4');
  assert.equal(detectReaction(state.contents), 'lipid_hydrolysis_acid');

  state = { ...state, heaterOn: true, stirIntensity: 0.8 };
  for (let i = 0; i < 160; i++) state = advanceFlaskState(state, 0.2);
  const ev = evaluateReaction(state, 'fat_synthesis');
  assert.equal(ev.isComplete, true);
  assert.match(ev.equation, /C₁₇H₃₃COOH/);
});

test('catalytic hydrogenation hardens unsaturated fats/acids and ignores saturated ones', () => {
  let unsatFat = addReagent(addReagent(createInitialFlaskState(), 'TRIOLEIN'), 'H2_CAT');
  assert.equal(detectReaction(unsatFat.contents), 'hydrogenation');
  unsatFat = { ...unsatFat, heaterOn: true, stirIntensity: 0.8 };
  for (let i = 0; i < 160; i++) unsatFat = advanceFlaskState(unsatFat, 0.2);
  const evFat = evaluateReaction(unsatFat, 'hydrogenation');
  assert.equal(evFat.isComplete, true);
  assert.equal(evFat.phase, 'salted_soap');
  assert.match(evFat.topLayer!.label, /Tristearin/);

  let unsatAcid = addReagent(addReagent(createInitialFlaskState(), 'OLEIC_ACID'), 'H2_CAT');
  assert.equal(detectReaction(unsatAcid.contents), 'hydrogenation');
  unsatAcid = { ...unsatAcid, heaterOn: true };
  for (let i = 0; i < 160; i++) unsatAcid = advanceFlaskState(unsatAcid, 0.2);
  assert.match(evaluateReaction(unsatAcid, 'hydrogenation').topLayer!.label, /Acid stearic/);

  for (const sat of ['TRIARACHIDIN', 'STEARIC_ACID'] as const) {
    const s = addReagent(addReagent(createInitialFlaskState(), sat), 'H2_CAT');
    assert.equal(detectReaction(s.contents), 'hydrogenation_no_reaction');
  }
});

test('fragrant ester syntheses produce aroma labels and tinted vapor', () => {
  const cases = [
    { a: 'CH3COOH' as const, b: 'ISOAMYL_OH' as const, rxn: 'isoamyl_acetate_synthesis' as const, aroma: /chuối/i },
    { a: 'BUTYRIC_ACID' as const, b: 'C2H5OH' as const, rxn: 'ethyl_butyrate_synthesis' as const, aroma: /dứa/i },
    { a: 'CH3COOH' as const, b: 'BENZYL_OH' as const, rxn: 'benzyl_acetate_synthesis' as const, aroma: /hoa nhài/i },
  ];
  for (const c of cases) {
    let st = addReagent(addReagent(addReagent(createInitialFlaskState(), c.a), c.b), 'H2SO4');
    assert.equal(detectReaction(st.contents), c.rxn);
    st = { ...st, heaterOn: true };
    for (let i = 0; i < 120; i++) st = advanceFlaskState(st, 0.2);
    const ev = evaluateReaction(st, 'fragrant_esters');
    assert.equal(ev.isComplete, true);
    assert.ok(ev.vaporTint);
    assert.match(ev.aromaLabel ?? '', c.aroma);
  }
});
