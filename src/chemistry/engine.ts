import {
  FAT_IDS,
  FAT_SPECS,
  FATTY_ACID_IDS,
  FATTY_ACID_SPECS,
  REAGENTS,
  type ExperimentId,
  type FatSpec,
  type FattyAcidSpec,
  type ReagentId,
} from './data';

export type ReactionId =
  | 'none'
  | 'esterification'
  | 'acid_hydrolysis'
  | 'saponification'
  | 'lipid_saponification'
  | 'lipid_hydrolysis_acid'
  | 'bromine_addition'
  | 'bromine_no_reaction'
  | 'fatty_acid_neutralization'
  | 'fatty_acid_esterification'
  | 'fatty_acid_bromine_addition'
  | 'fatty_acid_bromine_no_reaction'
  | 'hydrogenation'
  | 'hydrogenation_no_reaction'
  | 'isoamyl_acetate_synthesis'
  | 'ethyl_butyrate_synthesis'
  | 'benzyl_acetate_synthesis';

export type PhaseKind = 'empty' | 'homogeneous' | 'two_layers' | 'emulsion_foam' | 'salted_soap';

export interface FlaskState {
  contents: Partial<Record<ReagentId, number>>; // volume in mL
  temperatureC: number;
  heaterOn: boolean;
  stirIntensity: number; // 0..1
  reactionProgress: number; // 0..1 for the active reaction
  activeReaction: ReactionId;
  completedReactions: ReactionId[];
}

export interface LiquidLayerVisual {
  color: string;
  opacity: number;
  fraction: number; // 0..1 of total height
  label: string;
}

export interface ReactionEvaluation {
  totalVolumeMl: number;
  activeReaction: ReactionId;
  reactionTitle: string;
  equation: string;
  conditionText: string;
  phase: PhaseKind;
  phaseLabel: string;
  observation: string;
  progress: number; // 0..1
  isComplete: boolean;
  bubbleIntensity: number; // 0..1
  vaporIntensity: number; // 0..1
  vaporTint?: string;
  aromaLabel?: string;
  foamAmount: number; // 0..1
  bottomLayer: LiquidLayerVisual;
  topLayer: LiquidLayerVisual | null;
  reagentList: Array<{ id: ReagentId; volumeMl: number; formula: string; shortName: string }>;
  hintText: string;
}

export const MAX_VESSEL_ML = 120;

export function createInitialFlaskState(): FlaskState {
  return {
    contents: {},
    temperatureC: 25,
    heaterOn: false,
    stirIntensity: 0,
    reactionProgress: 0,
    activeReaction: 'none',
    completedReactions: [],
  };
}

export function getTotalVolume(contents: Partial<Record<ReagentId, number>>): number {
  let sum = 0;
  for (const key of Object.keys(contents) as ReagentId[]) {
    sum += contents[key] ?? 0;
  }
  return Math.round(sum * 10) / 10;
}

export function getPrimaryFat(contents: Partial<Record<ReagentId, number>>): FatSpec | null {
  // Prefer unsaturated fats when multiple are mixed with Br₂ or H₂ so addition is detected accurately
  const hasAdditive = (contents.BR2 ?? 0) > 0 || (contents.H2_CAT ?? 0) > 0;
  if (hasAdditive) {
    if ((contents.TRILINOLEIN ?? 0) > 0) return FAT_SPECS.TRILINOLEIN;
    if ((contents.TRIOLEIN ?? 0) > 0) return FAT_SPECS.TRIOLEIN;
  }
  let bestId: FatSpec['id'] | null = null;
  let bestVol = 0;
  for (const id of FAT_IDS) {
    const v = contents[id] ?? 0;
    if (v > bestVol) {
      bestVol = v;
      bestId = id;
    }
  }
  return bestId ? FAT_SPECS[bestId] : null;
}

export function getPrimaryFattyAcid(contents: Partial<Record<ReagentId, number>>): FattyAcidSpec | null {
  const hasAdditive = (contents.BR2 ?? 0) > 0 || (contents.H2_CAT ?? 0) > 0;
  if (hasAdditive) {
    if ((contents.LINOLEIC_ACID ?? 0) > 0) return FATTY_ACID_SPECS.LINOLEIC_ACID;
    if ((contents.OLEIC_ACID ?? 0) > 0) return FATTY_ACID_SPECS.OLEIC_ACID;
  }
  let bestId: FattyAcidSpec['id'] | null = null;
  let bestVol = 0;
  for (const id of FATTY_ACID_IDS) {
    const v = contents[id] ?? 0;
    if (v > bestVol) {
      bestVol = v;
      bestId = id;
    }
  }
  return bestId ? FATTY_ACID_SPECS[bestId] : null;
}

export function detectReaction(contents: Partial<Record<ReagentId, number>>): ReactionId {
  const has = (id: ReagentId) => (contents[id] ?? 0) > 0;
  const fat = getPrimaryFat(contents);
  const fattyAcid = getPrimaryFattyAcid(contents);

  if (fat && has('BR2')) {
    return fat.saturated ? 'bromine_no_reaction' : 'bromine_addition';
  }
  if (fattyAcid && has('BR2')) {
    return fattyAcid.saturated ? 'fatty_acid_bromine_no_reaction' : 'fatty_acid_bromine_addition';
  }
  if (fat && has('H2_CAT')) {
    return fat.saturated ? 'hydrogenation_no_reaction' : 'hydrogenation';
  }
  if (fattyAcid && has('H2_CAT')) {
    return fattyAcid.saturated ? 'hydrogenation_no_reaction' : 'hydrogenation';
  }
  if (fat && has('NaOH')) {
    return 'lipid_saponification';
  }
  if (fattyAcid && has('NaOH')) {
    return 'fatty_acid_neutralization';
  }
  if (fattyAcid && has('GLYCEROL')) {
    return 'fatty_acid_esterification';
  }
  if (fat && has('H2O') && has('H2SO4')) {
    return 'lipid_hydrolysis_acid';
  }
  if (has('CH3COOH') && has('ISOAMYL_OH')) {
    return 'isoamyl_acetate_synthesis';
  }
  if (has('BUTYRIC_ACID') && has('C2H5OH')) {
    return 'ethyl_butyrate_synthesis';
  }
  if (has('CH3COOH') && has('BENZYL_OH')) {
    return 'benzyl_acetate_synthesis';
  }
  if (has('CH3COOC2H5') && has('NaOH')) {
    return 'saponification';
  }
  if (has('CH3COOH') && has('C2H5OH') && !has('CH3COOC2H5')) {
    return 'esterification';
  }
  if (has('CH3COOC2H5') && has('H2O')) {
    return 'acid_hydrolysis';
  }
  if (has('CH3COOH') && has('C2H5OH')) {
    return 'esterification';
  }
  return 'none';
}

export function addReagent(state: FlaskState, reagentId: ReagentId, customVolumeMl?: number): FlaskState {
  const spec = REAGENTS[reagentId];
  const currentTotal = getTotalVolume(state.contents);
  const amount = Math.min(customVolumeMl ?? spec.pourVolumeMl, Math.max(0, MAX_VESSEL_ML - currentTotal));
  if (amount <= 0) {
    return state;
  }

  const nextContents: Partial<Record<ReagentId, number>> = {
    ...state.contents,
    [reagentId]: (state.contents[reagentId] ?? 0) + amount,
  };

  const nextReaction = detectReaction(nextContents);
  const resetProgress = nextReaction !== state.activeReaction;

  return {
    ...state,
    contents: nextContents,
    activeReaction: nextReaction,
    reactionProgress: resetProgress ? 0 : state.reactionProgress,
  };
}

export function advanceFlaskState(state: FlaskState, dtSeconds: number): FlaskState {
  const dt = Math.min(Math.max(dtSeconds, 0), 0.25);
  const targetTemp = state.heaterOn ? 82 : 25;
  const tempRate = state.heaterOn ? 11.5 : 4.5;
  const nextTemp =
    state.temperatureC < targetTemp
      ? Math.min(targetTemp, state.temperatureC + tempRate * dt)
      : Math.max(targetTemp, state.temperatureC - tempRate * dt);

  const nextStir = Math.max(0, state.stirIntensity - dt * 0.22);

  const reaction = detectReaction(state.contents);
  const has = (id: ReagentId) => (state.contents[id] ?? 0) > 0;
  const fat = getPrimaryFat(state.contents);
  const fattyAcid = getPrimaryFattyAcid(state.contents);
  let nextProgress = state.reactionProgress;

  if (reaction !== state.activeReaction) {
    nextProgress = 0;
  }

  // Compute realistic kinetic rate based on catalyst, temperature, unsaturation, and stirring
  let rate = 0;
  if (
    reaction === 'esterification' ||
    reaction === 'isoamyl_acetate_synthesis' ||
    reaction === 'ethyl_butyrate_synthesis' ||
    reaction === 'benzyl_acetate_synthesis'
  ) {
    const catalystBoost = has('H2SO4') ? 1.8 : 0.15;
    if (nextTemp >= 52) {
      const thermal = (nextTemp - 48) / 34;
      rate = 0.18 * catalystBoost * thermal;
    }
  } else if (reaction === 'acid_hydrolysis') {
    const catalystBoost = has('H2SO4') ? 1.5 : 0.2;
    if (nextTemp >= 50) {
      const thermal = (nextTemp - 45) / 35;
      rate = 0.14 * catalystBoost * thermal * (1 + nextStir * 0.9);
    }
  } else if (reaction === 'saponification') {
    const baseRate = nextTemp >= 45 ? 0.22 * ((nextTemp - 35) / 45) : 0.03;
    rate = baseRate * (1 + nextStir * 1.1);
  } else if (reaction === 'lipid_saponification') {
    // Saturated solid fats need slightly higher heat / stirring to saponify well
    const satFactor = fat?.saturated ? 0.85 : 1.0;
    if (nextTemp >= 56) {
      const thermal = (nextTemp - 50) / 32;
      rate = 0.15 * satFactor * thermal * (0.7 + nextStir * 1.4);
    } else if (nextStir > 0.2) {
      rate = 0.025 * nextStir;
    }
  } else if (reaction === 'lipid_hydrolysis_acid') {
    if (nextTemp >= 55) {
      const thermal = (nextTemp - 50) / 32;
      rate = 0.14 * thermal * (0.8 + nextStir * 1.1);
    }
  } else if (reaction === 'fatty_acid_neutralization') {
    // Acid-base neutralization occurs readily even at room temperature, faster when warmed/stirred
    const heatBoost = nextTemp >= 40 ? 1.45 : 1.0;
    rate = (0.24 + nextStir * 0.48) * heatBoost;
  } else if (reaction === 'fatty_acid_esterification') {
    const catalystBoost = has('H2SO4') ? 1.75 : 0.12;
    if (nextTemp >= 54) {
      const thermal = (nextTemp - 50) / 32;
      rate = 0.16 * catalystBoost * thermal * (0.75 + nextStir * 0.8);
    }
  } else if (reaction === 'bromine_addition') {
    // Trilinolein (6 C=C) reacts significantly faster with Br₂ than Triolein (3 C=C)!
    const unsatBoost = fat?.id === 'TRILINOLEIN' ? 1.65 : 1.0;
    rate = (0.16 + nextStir * 0.48) * unsatBoost;
  } else if (reaction === 'fatty_acid_bromine_addition') {
    const unsatBoost = fattyAcid?.id === 'LINOLEIC_ACID' ? 1.55 : 1.0;
    rate = (0.2 + nextStir * 0.48) * unsatBoost;
  } else if (reaction === 'hydrogenation') {
    // Catalytic hydrogenation requires heating with Ni catalyst
    if (nextTemp >= 55) {
      const thermal = (nextTemp - 50) / 32;
      const doubleBonds = fat?.doubleBonds ?? fattyAcid?.doubleBonds ?? 1;
      const complexityFactor = doubleBonds >= 6 ? 0.78 : doubleBonds >= 3 ? 0.92 : 1.15;
      rate = 0.16 * thermal * complexityFactor * (0.85 + nextStir * 0.9);
    }
  } else if (
    reaction === 'bromine_no_reaction' ||
    reaction === 'fatty_acid_bromine_no_reaction' ||
    reaction === 'hydrogenation_no_reaction'
  ) {
    rate = 0; // Saturated compounds do NOT undergo addition reactions
  }

  if (rate > 0) {
    nextProgress = Math.min(1, nextProgress + rate * dt);
  }

  const noReaction =
    reaction === 'none' ||
    reaction === 'bromine_no_reaction' ||
    reaction === 'fatty_acid_bromine_no_reaction' ||
    reaction === 'hydrogenation_no_reaction';

  let completed = state.completedReactions;
  if (!noReaction && nextProgress >= 0.98 && !completed.includes(reaction)) {
    completed = [...completed, reaction];
  }

  return {
    ...state,
    temperatureC: nextTemp,
    stirIntensity: nextStir,
    activeReaction: reaction,
    reactionProgress: nextProgress,
    completedReactions: completed,
  };
}

function parseHex(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  const n = parseInt(clean, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function toHex(r: number, g: number, b: number): string {
  const clamp = (v: number) => Math.max(0, Math.min(255, Math.round(v)));
  return (
    '#' +
    ((1 << 24) + (clamp(r) << 16) + (clamp(g) << 8) + clamp(b))
      .toString(16)
      .slice(1)
  );
}

export function lerpHexColor(a: string, b: string, t: number): string {
  const clamped = Math.max(0, Math.min(1, t));
  const [ar, ag, ab] = parseHex(a);
  const [br, bg, bb] = parseHex(b);
  return toHex(ar + (br - ar) * clamped, ag + (bg - ag) * clamped, ab + (bb - ab) * clamped);
}

export function evaluateReaction(
  state: FlaskState,
  experimentId: ExperimentId,
): ReactionEvaluation {
  const totalVolumeMl = getTotalVolume(state.contents);
  const has = (id: ReagentId) => (state.contents[id] ?? 0) > 0;
  const p = state.reactionProgress;
  const isComplete = p >= 0.96;

  const reagentList = (Object.keys(state.contents) as ReagentId[])
    .filter((id) => (state.contents[id] ?? 0) > 0)
    .map((id) => ({
      id,
      volumeMl: Math.round((state.contents[id] ?? 0) * 10) / 10,
      formula: REAGENTS[id].formula,
      shortName: REAGENTS[id].shortName,
    }));

  if (totalVolumeMl <= 0) {
    return {
      totalVolumeMl: 0,
      activeReaction: 'none',
      reactionTitle: 'Bình phản ứng trống',
      equation: 'Chưa có hóa chất trong bình',
      conditionText: 'Sẵn sàng',
      phase: 'empty',
      phaseLabel: 'Chưa có chất lỏng',
      observation: 'Hãy nắm và nghiêng lọ hóa chất vào bình (hoặc nhấn nút đổ nhanh ở thanh công cụ phía dưới).',
      progress: 0,
      isComplete: false,
      bubbleIntensity: 0,
      vaporIntensity: 0,
      foamAmount: 0,
      bottomLayer: { color: '#94a3b8', opacity: 0.0, fraction: 0, label: 'Trống' },
      topLayer: null,
      reagentList: [],
      hintText: experimentId === 'sandbox' ? 'Chọn bất kỳ hóa chất nào để bắt đầu.' : 'Bắt đầu rót hóa chất từ trái sang phải.',
    };
  }

  const phenolAdded = has('PHENOL');
  const saltAdded = has('NACL');
  const waterAdded = has('H2O');
  const hotBoiling = state.temperatureC >= 60 ? Math.min(1, (state.temperatureC - 55) / 25) : 0;
  const reaction = state.activeReaction;
  const fat = getPrimaryFat(state.contents);
  const fattyAcid = getPrimaryFattyAcid(state.contents);

  const alkalinePinkStrength = has('NaOH') && phenolAdded ? 1 : 0;

  if (reaction === 'esterification') {
    const hasCat = has('H2SO4');
    const esterCreated = p > 0.28;
    const showsTwoLayers = esterCreated && (waterAdded || saltAdded || p > 0.55);

    const lowerColor = saltAdded ? '#d5f3f8' : hasCat ? '#f1e4c9' : '#d6e9fb';
    const upperColor = lerpHexColor('#ede8b8', '#facc15', Math.min(1, p * 0.75 + 0.15));

    let hint = '';
    if (!hasCat) hint = 'Thêm xúc tác H₂SO₄ đặc để phản ứng nhanh và hiệu quả hơn.';
    else if (!state.heaterOn && p < 0.96) hint = 'Bật nút Đun nóng (đạt ~70°C) để phản ứng ester hóa xảy ra.';
    else if (p >= 0.96 && !waterAdded && !saltAdded) {
      hint = 'Đổ thêm NaCl bão hòa (hoặc H₂O) để lớp etyl axetat tách nổi càng rõ rệt.';
    }

    return {
      totalVolumeMl,
      activeReaction: reaction,
      reactionTitle: 'Phản ứng ester hóa',
      equation: 'CH₃COOH + C₂H₅OH ⇌ CH₃COOC₂H₅ + H₂O',
      conditionText: hasCat ? 'H₂SO₄ đặc, t°' : 'Thiếu xúc tác H₂SO₄ đặc',
      phase: showsTwoLayers ? 'two_layers' : 'homogeneous',
      phaseLabel: showsTwoLayers
        ? saltAdded
          ? 'Tách 2 lớp rõ (NaCl bão hòa)'
          : 'Tách 2 lớp rõ rệt'
        : 'Hỗn hợp đồng nhất',
      observation: isComplete
        ? saltAdded
          ? 'Dung dịch NaCl bão hòa làm tăng tỉ trọng lớp dưới và giảm độ tan của ester, khiến lớp etyl axetat nổi lên trên cực kỳ rõ rệt.'
          : 'Đã tạo etyl axetat (CH₃COOC₂H₅) nhẹ hơn nước, không tan, nổi lên lớp trên với mùi hoa quả chín.'
        : p > 0.15
          ? 'Phản ứng đang diễn ra: bọt khí nhỏ và hơi thơm mùi dầu chuối bốc lên.'
          : hasCat
            ? 'Đã có axit, ancol và xúc tác H₂SO₄ đặc. Hãy đun nóng để phản ứng bắt đầu.'
            : 'Axit axetic và ancol etylic tan hoàn toàn vào nhau tạo dung dịch đồng nhất.',
      progress: p,
      isComplete,
      bubbleIntensity: Math.max(hotBoiling * 0.75, p > 0.05 && p < 0.96 ? 0.55 : 0.08),
      vaporIntensity: Math.max(hotBoiling * 0.6, p > 0.25 ? 0.7 : 0),
      vaporTint: p > 0.28 ? '#fef08a' : undefined,
      aromaLabel: p > 0.28 ? 'Mùi hoa quả chín (dầu chuối)' : undefined,
      foamAmount: 0,
      bottomLayer: {
        color: lowerColor,
        opacity: 0.6,
        fraction: showsTwoLayers ? (saltAdded ? 0.66 : 0.68) : 1,
        label: showsTwoLayers
          ? saltAdded
            ? 'Lớp NaCl bão hòa & H₂SO₄'
            : 'Lớp nước, axit & H₂SO₄'
          : 'Dung dịch phản ứng',
      },
      topLayer: showsTwoLayers
        ? {
            color: upperColor,
            opacity: saltAdded ? 0.86 : 0.78,
            fraction: saltAdded ? 0.34 : 0.32,
            label: 'Etyl axetat (CH₃COOC₂H₅)',
          }
        : null,
      reagentList,
      hintText: hint,
    };
  }

  if (
    reaction === 'isoamyl_acetate_synthesis' ||
    reaction === 'ethyl_butyrate_synthesis' ||
    reaction === 'benzyl_acetate_synthesis'
  ) {
    const config =
      reaction === 'isoamyl_acetate_synthesis'
        ? {
            title: 'Tổng hợp Isoamyl acetate',
            equation: 'CH₃COOH + C₅H₁₁OH ⇌ CH₃COOC₅H₁₁ + H₂O',
            productName: 'Isoamyl acetate',
            productFormula: 'CH₃COOC₅H₁₁',
            topHex: '#fde047',
            vaporHex: '#fef08a',
            aroma: 'Mùi chuối chín thơm ngát',
            obsDone: 'Đã tổng hợp isoamyl acetate (dầu chuối) nhẹ hơn nước, nổi lớp vàng óng kèm mùi chuối chín rõ rệt.',
          }
        : reaction === 'ethyl_butyrate_synthesis'
          ? {
              title: 'Tổng hợp Ethyl butyrate',
              equation: 'C₃H₇COOH + C₂H₅OH ⇌ C₃H₇COOC₂H₅ + H₂O',
              productName: 'Ethyl butyrate',
              productFormula: 'C₃H₇COOC₂H₅',
              topHex: '#fbbf24',
              vaporHex: '#fed7aa',
              aroma: 'Mùi dứa chín tươi mát',
              obsDone: 'Đã tạo ethyl butyrate có mùi dứa chín đặc trưng, xóa tan mùi gắt ban đầu của acid butyric.',
            }
          : {
              title: 'Tổng hợp Benzyl acetate',
              equation: 'CH₃COOH + C₆H₅CH₂OH ⇌ CH₃COOCH₂C₆H₅ + H₂O',
              productName: 'Benzyl acetate',
              productFormula: 'CH₃COOCH₂C₆H₅',
              topHex: '#e9d5ff',
              vaporHex: '#f5d0fe',
              aroma: 'Mùi hoa nhài dịu ngọt',
              obsDone: 'Đã tạo benzyl acetate nổi lên lớp trên với hương thơm hoa nhài đặc trưng (dùng trong nước hoa).',
            };

    const hasCat = has('H2SO4');
    const esterCreated = p > 0.25;
    const showsTwoLayers = esterCreated && (waterAdded || saltAdded || p > 0.5);
    const lowerColor = saltAdded ? '#d5f3f8' : hasCat ? '#f1e4c9' : '#e0f2fe';
    const upperColor = lerpHexColor('#f1f5f9', config.topHex, Math.min(1, p * 0.8 + 0.15));

    let hint = '';
    if (!hasCat) hint = 'Thêm xúc tác H₂SO₄ đặc để phản ứng ester hóa xảy ra nhanh hơn.';
    else if (!state.heaterOn && p < 0.96) hint = 'Bật Đun nóng (đạt ~72°C) để tạo ester và giải phóng hương thơm.';
    else if (p >= 0.96 && !saltAdded) {
      hint = 'Rót thêm NaCl bão hòa để lớp ester thơm nổi tách biệt rõ hơn.';
    }

    return {
      totalVolumeMl,
      activeReaction: reaction,
      reactionTitle: config.title,
      equation: config.equation,
      conditionText: hasCat ? 'H₂SO₄ đặc, t°' : 'Thiếu xúc tác H₂SO₄ đặc',
      phase: showsTwoLayers ? 'two_layers' : 'homogeneous',
      phaseLabel: showsTwoLayers
        ? saltAdded
          ? 'Tách 2 lớp rõ (NaCl bão hòa)'
          : 'Tách lớp ester thơm'
        : 'Hỗn hợp đang đun',
      observation: isComplete
        ? saltAdded
          ? `${config.obsDone} NaCl bão hòa giúp lớp ester nổi tách hoàn toàn.`
          : config.obsDone
        : p > 0.12
          ? `Phản ứng đang tạo ${config.productName}, hơi thơm (${config.aroma.toLowerCase()}) bốc lên.`
          : hasCat
            ? 'Đã có đủ chất phản ứng và H₂SO₄ đặc. Hãy bật Đun nóng.'
            : 'Các chất đã hòa trộn. Nên thêm H₂SO₄ đặc làm xúc tác & hút nước.',
      progress: p,
      isComplete,
      bubbleIntensity: Math.max(hotBoiling * 0.72, p > 0.05 && p < 0.96 ? 0.52 : 0.08),
      vaporIntensity: Math.max(hotBoiling * 0.58, p > 0.2 ? 0.82 : 0),
      vaporTint: p > 0.2 ? config.vaporHex : undefined,
      aromaLabel: p > 0.2 ? config.aroma : undefined,
      foamAmount: 0,
      bottomLayer: {
        color: lowerColor,
        opacity: 0.6,
        fraction: showsTwoLayers ? 0.66 : 1,
        label: showsTwoLayers
          ? saltAdded
            ? 'Lớp NaCl bão hòa & H₂SO₄'
            : 'Lớp nước, axit & H₂SO₄'
          : 'Dung dịch phản ứng',
      },
      topLayer: showsTwoLayers
        ? {
            color: upperColor,
            opacity: saltAdded ? 0.88 : 0.8,
            fraction: 0.34,
            label: `${config.productName} (${config.productFormula})`,
          }
        : null,
      reagentList,
      hintText: hint,
    };
  }

  if (reaction === 'acid_hydrolysis') {
    const hasCat = has('H2SO4');
    const becomesSingleLayer = p > 0.78;
    const topFraction = Math.max(0.08, 0.42 * (1 - p * 0.82));

    let hint = '';
    if (!hasCat) hint = 'Nên thêm xúc tác H₂SO₄ để tăng tốc độ thủy phân.';
    else if (!state.heaterOn && p < 0.96) hint = 'Bật Đun nóng và nhấn Khuấy đều để quan sát sự đồng nhất.';

    return {
      totalVolumeMl,
      activeReaction: reaction,
      reactionTitle: 'Thủy phân ester (môi trường axit)',
      equation: 'CH₃COOC₂H₅ + H₂O ⇌ CH₃COOH + C₂H₅OH',
      conditionText: hasCat ? 'H₂SO₄, t° (thuận nghịch)' : 't° (rất chậm)',
      phase: becomesSingleLayer ? 'homogeneous' : 'two_layers',
      phaseLabel: becomesSingleLayer ? 'Đồng nhất (cân bằng)' : 'Tách 2 lớp',
      observation: isComplete
        ? 'Lớp ester thu hẹp tối đa do phản ứng thuận nghịch tạo axit axetic và ancol etylic tan tốt trong nước.'
        : 'Ban đầu etyl axetat nổi lên trên nước do nhẹ hơn và không tan. Khi đun và khuấy, lớp ester tan dần.',
      progress: p,
      isComplete,
      bubbleIntensity: Math.max(hotBoiling * 0.65, state.stirIntensity * 0.35),
      vaporIntensity: hotBoiling * 0.55,
      foamAmount: 0,
      bottomLayer: {
        color: lerpHexColor('#bae6fd', '#e0f2fe', p),
        opacity: 0.56,
        fraction: becomesSingleLayer ? 1 : 1 - topFraction,
        label: becomesSingleLayer ? 'Hỗn hợp cân bằng' : 'Lớp nước & H₂SO₄',
      },
      topLayer: becomesSingleLayer
        ? null
        : {
            color: '#f7ea8b',
            opacity: 0.76,
            fraction: topFraction,
            label: 'Etyl axetat chưa thủy phân',
          },
      reagentList,
      hintText: hint,
    };
  }

  if (reaction === 'saponification') {
    const isHomogeneous = p > 0.72;
    const topFraction = Math.max(0.06, 0.44 * (1 - p));
    const lowerBase = '#dbeafe';
    const lowerColor = alkalinePinkStrength > 0
      ? lerpHexColor('#ec4899', '#f9a8d4', p * 0.72)
      : lerpHexColor(lowerBase, '#e2e8f0', p);

    let hint = '';
    if (!state.heaterOn && p < 0.96) hint = 'Bật Đun nóng (75°C) và khuấy đều để thủy phân hoàn toàn.';
    else if (p < 0.96 && !phenolAdded && experimentId === 'saponification') {
      hint = 'Có thể nhỏ thêm Phenolphthalein để thấy sự thay đổi màu môi trường kiềm.';
    }

    return {
      totalVolumeMl,
      activeReaction: reaction,
      reactionTitle: 'Xà phòng hóa ester',
      equation: 'CH₃COOC₂H₅ + NaOH → CH₃COONa + C₂H₅OH',
      conditionText: 't° (một chiều hoàn toàn)',
      phase: isHomogeneous ? 'homogeneous' : 'two_layers',
      phaseLabel: isHomogeneous ? 'Đồng nhất hoàn toàn' : 'Tách 2 lớp',
      observation: isComplete
        ? 'Phản ứng hoàn toàn tạo natri axetat và ancol etylic tan hoàn toàn thành 1 lớp chất lỏng đồng nhất.'
        : 'Khi đun nóng với kiềm NaOH, ranh giới 2 lớp mờ dần và lớp ester biến mất nhanh hơn môi trường axit.',
      progress: p,
      isComplete,
      bubbleIntensity: Math.max(hotBoiling * 0.8, state.stirIntensity * 0.45),
      vaporIntensity: hotBoiling * 0.6,
      foamAmount: 0,
      bottomLayer: {
        color: lowerColor,
        opacity: alkalinePinkStrength > 0 ? 0.66 : 0.56,
        fraction: isHomogeneous ? 1 : 1 - topFraction,
        label: isHomogeneous ? 'Dung dịch CH₃COONa + C₂H₅OH' : alkalinePinkStrength > 0 ? 'NaOH + Phenolphthalein' : 'Dung dịch NaOH',
      },
      topLayer: isHomogeneous
        ? null
        : {
            color: '#f7ea8b',
            opacity: 0.78,
            fraction: topFraction,
            label: 'Etyl axetat (CH₃COOC₂H₅)',
          },
      reagentList,
      hintText: hint,
    };
  }

  if (reaction === 'lipid_saponification' && fat) {
    const saltedOut = saltAdded && p > 0.35;
    const foamAmount = saltedOut ? 0.85 : p > 0.2 ? Math.min(1, (p - 0.15) * 1.18) : 0;
    const isEmulsion = p > 0.48;
    const topFraction = saltedOut ? 0.38 : Math.max(0.24, 0.48 - p * 0.12);

    const lowerBaseColor = saltedOut
      ? alkalinePinkStrength > 0
        ? '#f5d0fe'
        : '#cffafe'
      : alkalinePinkStrength > 0
        ? lerpHexColor('#ec4899', '#f5d0fe', p * 0.8)
        : lerpHexColor('#e2e8f0', '#f1f5f9', p);

    const fatStartColor = REAGENTS[fat.id].liquidColor;
    const topColor = saltedOut
      ? '#f8fafc' // Solid creamy white soap cake separated on top!
      : lerpHexColor(fatStartColor, '#f8fafc', p * 0.88);

    let hint = '';
    if (!state.heaterOn && p < 0.96) {
      hint = 'Bật Đun nóng (80°C) để quá trình xà phòng hóa chất béo diễn ra.';
    } else if (state.stirIntensity < 0.15 && p < 0.96) {
      hint = 'Nhấn Khuấy đều (hoặc nắm tay lắc AR) để đánh tan chất béo và tạo xà phòng.';
    } else if (p >= 0.45 && !saltAdded) {
      hint = 'Rót thêm NaCl bão hòa để tách riêng lớp xà phòng trắng đặc nổi lên trên!';
    }

    return {
      totalVolumeMl,
      activeReaction: reaction,
      reactionTitle: saltedOut ? `Tách xà phòng từ ${fat.name}` : `Xà phòng hóa ${fat.name}`,
      equation: `${fat.formula} + 3NaOH → 3${fat.soapFormula} + C₃H₅(OH)₃`,
      conditionText: saltedOut ? 'Đã thêm NaCl bão hòa (tách lớp)' : 'Đun nóng, khuấy đều',
      phase: saltedOut ? 'salted_soap' : isEmulsion ? 'emulsion_foam' : 'two_layers',
      phaseLabel: saltedOut
        ? 'Tách lớp xà phòng rắn'
        : isEmulsion
          ? 'Bọt xà phòng & nhũ tương'
          : `${fat.name} nổi trên NaOH`,
      observation: saltedOut
        ? `Dung dịch NaCl bão hòa làm giảm độ tan của muối ${fat.soapName} và tăng tỉ trọng lớp dưới, tách hẳn khối xà phòng trắng đặc nổi lên trên lớp glycerol + NaCl.`
        : isComplete
          ? `Tạo thành hỗn hợp đặc sệt gồm xà phòng (${fat.soapName}) và glycerol. Thêm NaCl bão hòa để kết tinh tách lớp xà phòng rõ rệt.`
          : p > 0.25
            ? `${fat.name} đang phản ứng với NaOH, hỗn hợp đục sánh và bắt đầu nổi bọt xà phòng.`
            : `${fat.name} (${fat.stateDesc}) nhẹ hơn và không tan nên nổi lên trên lớp dung dịch NaOH.`,
      progress: p,
      isComplete,
      bubbleIntensity: saltedOut ? hotBoiling * 0.25 : Math.max(hotBoiling * 0.72, p > 0.25 ? 0.55 : 0.05),
      vaporIntensity: hotBoiling * 0.58,
      foamAmount,
      bottomLayer: {
        color: lowerBaseColor,
        opacity: saltedOut ? 0.6 : isEmulsion ? 0.78 : 0.62,
        fraction: 1 - topFraction,
        label: saltedOut ? 'Dung dịch glycerol + NaCl' : isComplete ? 'Dung dịch chứa glycerol' : 'Dung dịch NaOH 20%',
      },
      topLayer: {
        color: topColor,
        opacity: saltedOut ? 0.96 : 0.9,
        fraction: topFraction,
        label: saltedOut
          ? `Xà phòng rắn (${fat.soapFormula})`
          : isComplete
            ? `Xà phòng (${fat.soapFormula})`
            : fat.name,
      },
      reagentList,
      hintText: hint,
    };
  }

  if (reaction === 'bromine_addition' && fat) {
    const bromColor = lerpHexColor('#b43e1b', '#fef3c7', p);
    const bromOpacity = 0.9 - p * 0.34;
    const hint = !isComplete && state.stirIntensity < 0.15
      ? 'Nhấn Khuấy đều (hoặc lắc tay) để Br₂ cộng vào nối đôi C=C nhanh hơn.'
      : '';

    return {
      totalVolumeMl,
      activeReaction: reaction,
      reactionTitle: `Cộng Br₂ với ${fat.name}`,
      equation: `${fat.formula} + ${fat.doubleBonds}Br₂ → ${fat.bromineProduct}`,
      conditionText: `${fat.doubleBonds} liên kết đôi C=C · Nhiệt độ thường`,
      phase: 'homogeneous',
      phaseLabel: isComplete ? 'Đã mất màu Br₂' : 'Đang mất màu dần',
      observation: isComplete
        ? `Nước Brom nâu đỏ đã mất màu hoàn toàn chứng tỏ ${fat.name} là chất béo không no (${fat.doubleBonds} liên kết đôi C=C).`
        : `${fat.name} đang cộng Br₂ vào ${fat.doubleBonds} liên kết đôi C=C${fat.id === 'TRILINOLEIN' ? ' (nhanh hơn Triolein do có nhiều nối đôi hơn)' : ''}, làm màu nâu đỏ nhạt dần.`,
      progress: p,
      isComplete,
      bubbleIntensity: state.stirIntensity * 0.3,
      vaporIntensity: 0,
      foamAmount: 0,
      bottomLayer: {
        color: bromColor,
        opacity: bromOpacity,
        fraction: 1,
        label: isComplete ? `Dẫn xuất bão hòa brom` : `Hỗn hợp ${fat.name} + Br₂`,
      },
      topLayer: null,
      reagentList,
      hintText: hint,
    };
  }

  if (reaction === 'bromine_no_reaction' && fat) {
    return {
      totalVolumeMl,
      activeReaction: reaction,
      reactionTitle: `Thử Br₂ với ${fat.name} (chất béo no)`,
      equation: `${fat.formula} + Br₂ → Không xảy ra phản ứng`,
      conditionText: '0 liên kết đôi C=C (mạch bão hòa)',
      phase: 'two_layers',
      phaseLabel: 'Không mất màu Br₂',
      observation: `${fat.name} là chất béo no (chỉ có liên kết đơn C–C) nên KHÔNG làm mất màu nước Brom. Dung dịch Br₂ vẫn giữ màu nâu đỏ đặc trưng ở lớp dưới.`,
      progress: 0,
      isComplete: false,
      bubbleIntensity: state.stirIntensity * 0.12,
      vaporIntensity: 0,
      foamAmount: 0,
      bottomLayer: {
        color: '#b43e1b',
        opacity: 0.9,
        fraction: 0.58,
        label: 'Nước Brom giữ nguyên màu',
      },
      topLayer: {
        color: REAGENTS[fat.id].liquidColor,
        opacity: 0.92,
        fraction: 0.42,
        label: `${fat.name} (no, không tan)`,
      },
      reagentList,
      hintText: 'Hãy thử thêm Triolein hoặc Trilinolein để so sánh phản ứng làm mất màu Br₂.',
    };
  }

  if (reaction === 'lipid_hydrolysis_acid' && fat) {
    const topColor = lerpHexColor(REAGENTS[fat.id].liquidColor, '#fef08a', p * 0.65);
    const hint = !state.heaterOn && p < 0.96
      ? 'Bật Đun nóng (t° ~75°C) và khuấy đều để thủy phân chất béo trong môi trường axit.'
      : '';

    return {
      totalVolumeMl,
      activeReaction: reaction,
      reactionTitle: `Thủy phân ${fat.name} (môi trường axit)`,
      equation: `${fat.formula} + 3H₂O ⇌ 3${fat.acidFormula} + C₃H₅(OH)₃`,
      conditionText: 'H₂SO₄ đặc, t° (thuận nghịch)',
      phase: 'two_layers',
      phaseLabel: isComplete ? 'Cân bằng: Acid béo + Glycerol' : 'Đang thủy phân thuận nghịch',
      observation: isComplete
        ? `Phản ứng thuận nghịch tạo ${fat.acidName} không tan nổi lên trên và glycerol tan trong lớp nước có H₂SO₄ phía dưới.`
        : `${fat.name} đang được thủy phân bởi nước có xúc tác H₂SO₄ đặc tạo dần ${fat.acidName} và glycerol.`,
      progress: p,
      isComplete,
      bubbleIntensity: Math.max(hotBoiling * 0.62, state.stirIntensity * 0.35),
      vaporIntensity: hotBoiling * 0.5,
      foamAmount: 0,
      bottomLayer: {
        color: '#e0f2fe',
        opacity: 0.6,
        fraction: 0.62,
        label: isComplete ? 'Glycerol + H₂O + H₂SO₄' : 'H₂O + H₂SO₄ đặc',
      },
      topLayer: {
        color: topColor,
        opacity: 0.85,
        fraction: 0.38,
        label: isComplete ? `${fat.acidName} (${fat.acidFormula})` : fat.name,
      },
      reagentList,
      hintText: hint,
    };
  }

  if (reaction === 'fatty_acid_neutralization' && fattyAcid) {
    const saltedOut = saltAdded && p > 0.25;
    const foamAmount = saltedOut ? 0.88 : p > 0.15 ? Math.min(1, (p - 0.1) * 1.15) : 0;
    const topFraction = saltedOut ? 0.38 : Math.max(0.24, 0.45 - p * 0.1);
    const acidStartColor = REAGENTS[fattyAcid.id].liquidColor;
    const lowerColor = saltedOut
      ? '#cffafe'
      : alkalinePinkStrength > 0
        ? lerpHexColor('#ec4899', '#f5d0fe', p * 0.85)
        : '#e2e8f0';

    let hint = '';
    if (!isComplete && state.stirIntensity < 0.15) {
      hint = 'Nhấn Khuấy đều để trung hòa acid béo thành xà phòng nhanh hơn.';
    } else if (p >= 0.45 && !saltAdded) {
      hint = 'Rót thêm NaCl bão hòa để tách khối xà phòng trắng đặc nổi lên trên!';
    }

    return {
      totalVolumeMl,
      activeReaction: reaction,
      reactionTitle: saltedOut
        ? `Tách xà phòng từ ${fattyAcid.name}`
        : `Trung hòa ${fattyAcid.name}`,
      equation: `${fattyAcid.formula} + NaOH → ${fattyAcid.soapFormula} + H₂O`,
      conditionText: saltedOut ? 'Đã thêm NaCl bão hòa' : 'Xảy ra ngay ở nhiệt độ thường',
      phase: saltedOut ? 'salted_soap' : p > 0.35 ? 'emulsion_foam' : 'two_layers',
      phaseLabel: saltedOut
        ? 'Tách lớp xà phòng rắn'
        : p > 0.35
          ? 'Tạo bọt xà phòng'
          : `${fattyAcid.name} nổi trên NaOH`,
      observation: saltedOut
        ? `NaCl bão hòa đẩy muối ${fattyAcid.soapName} kết tinh nổi hẳn thành lớp xà phòng rắn trắng đặc ở trên.`
        : isComplete
          ? `${fattyAcid.name} phản ứng trực tiếp với NaOH tạo muối xà phòng (${fattyAcid.soapName}) và nước mà không cần đun nóng mạnh.`
          : `${fattyAcid.name} (${fattyAcid.stateDesc}) đang trung hòa với NaOH tạo bọt xà phòng.`,
      progress: p,
      isComplete,
      bubbleIntensity: saltedOut ? 0.15 : Math.max(hotBoiling * 0.5, state.stirIntensity * 0.45),
      vaporIntensity: hotBoiling * 0.4,
      foamAmount,
      bottomLayer: {
        color: lowerColor,
        opacity: 0.62,
        fraction: 1 - topFraction,
        label: saltedOut ? 'Dung dịch NaCl bão hòa' : isComplete ? 'Dung dịch nước' : 'Dung dịch NaOH 20%',
      },
      topLayer: {
        color: saltedOut ? '#f8fafc' : lerpHexColor(acidStartColor, '#f8fafc', p * 0.85),
        opacity: saltedOut ? 0.96 : 0.88,
        fraction: topFraction,
        label: saltedOut
          ? `Xà phòng rắn (${fattyAcid.soapFormula})`
          : isComplete
            ? `Xà phòng (${fattyAcid.soapFormula})`
            : fattyAcid.name,
      },
      reagentList,
      hintText: hint,
    };
  }

  if (reaction === 'fatty_acid_esterification' && fattyAcid) {
    const hasCat = has('H2SO4');
    const topColor = lerpHexColor(REAGENTS[fattyAcid.id].liquidColor, '#facc15', p * 0.65);

    let hint = '';
    if (!hasCat) hint = 'Thêm H₂SO₄ đặc làm xúc tác và hút nước để tạo chất béo hiệu quả.';
    else if (!state.heaterOn && p < 0.96) hint = 'Bật Đun nóng (t° ~75°C) để phản ứng ester hóa tạo chất béo diễn ra.';

    return {
      totalVolumeMl,
      activeReaction: reaction,
      reactionTitle: `Tổng hợp ${fattyAcid.fatName}`,
      equation: `3${fattyAcid.formula} + C₃H₅(OH)₃ ⇌ ${fattyAcid.fatFormula} + 3H₂O`,
      conditionText: hasCat ? 'H₂SO₄ đặc, t°' : 'Thiếu xúc tác H₂SO₄ đặc',
      phase: 'two_layers',
      phaseLabel: isComplete ? `Đã tạo ${fattyAcid.fatName}` : 'Đang tạo chất béo',
      observation: isComplete
        ? `3 phân tử ${fattyAcid.name} đã ester hóa với glycerol tạo triglixerit ${fattyAcid.fatName} nổi lên lớp trên.`
        : hasCat
          ? `${fattyAcid.name} đang phản ứng với glycerol trong môi trường H₂SO₄ đặc khi đun nóng.`
          : 'Cần thêm xúc tác H₂SO₄ đặc để đẩy nhanh phản ứng tạo chất béo.',
      progress: p,
      isComplete,
      bubbleIntensity: Math.max(hotBoiling * 0.65, p > 0.1 && p < 0.96 ? 0.45 : 0.06),
      vaporIntensity: hotBoiling * 0.55,
      foamAmount: 0,
      bottomLayer: {
        color: hasCat ? '#f1e4c9' : '#e0f2fe',
        opacity: 0.62,
        fraction: 0.58,
        label: hasCat ? 'Glycerol + H₂O + H₂SO₄' : 'Glycerol (C₃H₅(OH)₃)',
      },
      topLayer: {
        color: topColor,
        opacity: 0.88,
        fraction: 0.42,
        label: isComplete ? `${fattyAcid.fatName} (${fattyAcid.fatFormula})` : fattyAcid.name,
      },
      reagentList,
      hintText: hint,
    };
  }

  if (reaction === 'fatty_acid_bromine_addition' && fattyAcid) {
    const bromColor = lerpHexColor('#b43e1b', '#fef3c7', p);
    const bromOpacity = 0.9 - p * 0.34;
    const hint = !isComplete && state.stirIntensity < 0.15
      ? 'Nhấn Khuấy đều để Br₂ cộng vào nối đôi C=C của acid béo nhanh hơn.'
      : '';

    return {
      totalVolumeMl,
      activeReaction: reaction,
      reactionTitle: `Cộng Br₂ với ${fattyAcid.name}`,
      equation: `${fattyAcid.formula} + ${fattyAcid.doubleBonds}Br₂ → ${fattyAcid.bromineProduct}`,
      conditionText: `${fattyAcid.doubleBonds} liên kết đôi C=C · Nhiệt độ thường`,
      phase: 'homogeneous',
      phaseLabel: isComplete ? 'Đã mất màu Br₂' : 'Đang mất màu dần',
      observation: isComplete
        ? `Nước Brom mất màu hoàn toàn chứng tỏ ${fattyAcid.name} là acid béo không no (${fattyAcid.doubleBonds} liên kết đôi C=C).`
        : `${fattyAcid.name} đang cộng Br₂ vào ${fattyAcid.doubleBonds} nối đôi C=C${fattyAcid.id === 'LINOLEIC_ACID' ? ' (nhanh hơn acid oleic)' : ''}, màu nâu đỏ nhạt dần.`,
      progress: p,
      isComplete,
      bubbleIntensity: state.stirIntensity * 0.28,
      vaporIntensity: 0,
      foamAmount: 0,
      bottomLayer: {
        color: bromColor,
        opacity: bromOpacity,
        fraction: 1,
        label: isComplete ? 'Dẫn xuất acid béo bão hòa brom' : `${fattyAcid.name} + Br₂`,
      },
      topLayer: null,
      reagentList,
      hintText: hint,
    };
  }

  if (reaction === 'fatty_acid_bromine_no_reaction' && fattyAcid) {
    return {
      totalVolumeMl,
      activeReaction: reaction,
      reactionTitle: `Thử Br₂ với ${fattyAcid.name} (acid béo no)`,
      equation: `${fattyAcid.formula} + Br₂ → Không xảy ra phản ứng`,
      conditionText: '0 liên kết đôi C=C (mạch bão hòa)',
      phase: 'two_layers',
      phaseLabel: 'Không mất màu Br₂',
      observation: `${fattyAcid.name} là acid béo no nên KHÔNG làm mất màu nước Brom. Dung dịch Br₂ vẫn giữ màu nâu đỏ ở lớp dưới.`,
      progress: 0,
      isComplete: false,
      bubbleIntensity: state.stirIntensity * 0.12,
      vaporIntensity: 0,
      foamAmount: 0,
      bottomLayer: {
        color: '#b43e1b',
        opacity: 0.9,
        fraction: 0.58,
        label: 'Nước Brom giữ nguyên màu',
      },
      topLayer: {
        color: REAGENTS[fattyAcid.id].liquidColor,
        opacity: 0.92,
        fraction: 0.42,
        label: `${fattyAcid.name} (no, không tan)`,
      },
      reagentList,
      hintText: 'Hãy thử thêm Acid oleic hoặc Acid linoleic để thấy hiện tượng mất màu Br₂.',
    };
  }

  if (reaction === 'hydrogenation') {
    const target = fat ?? fattyAcid;
    if (target && !target.saturated) {
      const startColor = REAGENTS[target.id].liquidColor;
      const blendedColor = lerpHexColor(startColor, '#f8fafc', p);
      const hint = !state.heaterOn && p < 0.96
        ? 'Bật Đun nóng (giơ 2 ngón tay hoặc bấm Đun nóng) để xúc tác Ni, t° kích hoạt cộng H₂.'
        : '';

      return {
        totalVolumeMl,
        activeReaction: reaction,
        reactionTitle: `Hiđro hóa ${target.name}`,
        equation: `${target.formula} + ${target.doubleBonds}H₂ → ${target.hydrogenProductFormula}`,
        conditionText: 'Xúc tác Ni, t° cao',
        phase: p > 0.65 ? 'salted_soap' : 'two_layers',
        phaseLabel: isComplete ? `Đã hóa rắn thành ${target.hydrogenProductName}` : 'Đang cộng H₂ làm no',
        observation: isComplete
          ? `${target.name} lỏng không no đã cộng đủ ${target.doubleBonds} mol H₂ tạo ${target.hydrogenProductName} rắn màu trắng ngà (ứng dụng làm bơ thực vật / mỡ rắn).`
          : `Khi đun nóng có Ni, khí H₂ cộng dần vào ${target.doubleBonds} liên kết đôi C=C khiến chất lỏng vàng đặc dần và chuyển sang trắng ngà.`,
        progress: p,
        isComplete,
        bubbleIntensity: Math.max(hotBoiling * 0.72, p > 0.05 && p < 0.96 ? 0.55 : 0.15),
        vaporIntensity: hotBoiling * 0.45,
        foamAmount: p > 0.5 ? Math.min(0.85, (p - 0.5) * 1.7) : 0,
        bottomLayer: {
          color: '#cbd5e1',
          opacity: 0.42,
          fraction: 0.35,
          label: 'Khí H₂ & xúc tác Ni',
        },
        topLayer: {
          color: blendedColor,
          opacity: 0.78 + p * 0.18,
          fraction: 0.65,
          label: isComplete ? `${target.hydrogenProductName} (rắn, no)` : `${target.name} đang hiđro hóa`,
        },
        reagentList,
        hintText: hint,
      };
    }
  }

  if (reaction === 'hydrogenation_no_reaction') {
    const target = fat ?? fattyAcid;
    if (target) {
      return {
        totalVolumeMl,
        activeReaction: reaction,
        reactionTitle: `Thử H₂ với ${target.name} (đã no)`,
        equation: `${target.formula} + H₂ → Không xảy ra phản ứng`,
        conditionText: '0 liên kết đôi C=C (mạch bão hòa)',
        phase: 'two_layers',
        phaseLabel: 'Không cộng H₂',
        observation: `${target.name} đã là mạch cacbon no (không có liên kết đôi C=C) nên KHÔNG thể tham gia phản ứng hiđro hóa.`,
        progress: 0,
        isComplete: false,
        bubbleIntensity: hotBoiling * 0.25,
        vaporIntensity: 0,
        foamAmount: 0,
        bottomLayer: {
          color: '#cbd5e1',
          opacity: 0.4,
          fraction: 0.35,
          label: 'H₂ dư (Ni, t°)',
        },
        topLayer: {
          color: REAGENTS[target.id].liquidColor,
          opacity: 0.92,
          fraction: 0.65,
          label: `${target.name} (đã no)`,
        },
        reagentList,
        hintText: 'Hãy thử rót Triolein, Trilinolein hoặc Acid oleic để quan sát hiđro hóa tạo chất rắn.',
      };
    }
  }

  // Non-reacting physical mixtures (e.g., Fat / Fatty Acid + NaCl bão hòa, Fat + Water, Ester + Water)
  const hasNonPolar = fat !== null || fattyAcid !== null || has('CH3COOC2H5');
  const hasPolar =
    has('H2O') ||
    has('NaOH') ||
    has('NACL') ||
    has('GLYCEROL') ||
    has('H2SO4') ||
    has('CH3COOH') ||
    has('C2H5OH') ||
    has('BR2') ||
    has('PHENOL');

  if (hasNonPolar && hasPolar) {
    const topSpec = fat
      ? REAGENTS[fat.id]
      : fattyAcid
        ? REAGENTS[fattyAcid.id]
        : REAGENTS.CH3COOC2H5;
    let bottomColor = '#bae6fd';
    let bottomLabel = 'Lớp chất lỏng phân cực';
    if (has('BR2')) {
      bottomColor = '#b43e1b';
      bottomLabel = 'Dung dịch Br₂';
    } else if (has('PHENOL') && has('NaOH')) {
      bottomColor = '#ec4899';
      bottomLabel = 'NaOH + Phenolphthalein';
    } else if (has('NACL')) {
      bottomColor = '#cffafe';
      bottomLabel = 'Dung dịch NaCl bão hòa';
    } else if (has('GLYCEROL')) {
      bottomColor = '#e0f2fe';
      bottomLabel = 'Glycerol (C₃H₅(OH)₃)';
    } else if (has('H2SO4')) {
      bottomColor = '#f1e4c9';
      bottomLabel = 'Dung dịch H₂SO₄';
    }

    return {
      totalVolumeMl,
      activeReaction: 'none',
      reactionTitle: has('NACL') ? 'Tách lớp với NaCl bão hòa' : 'Hỗn hợp không tan',
      equation: 'Chưa đủ chất phản ứng để xảy ra biến đổi hóa học',
      conditionText: 'Phân tách vật lý theo khối lượng riêng',
      phase: 'two_layers',
      phaseLabel: 'Tách 2 lớp',
      observation: has('NACL')
        ? `Dung dịch NaCl bão hòa có tỉ trọng lớn (1.20 g/mL), đẩy ${topSpec.shortName} (${topSpec.density} g/mL) nổi tách biệt hẳn lên lớp trên.`
        : `${topSpec.shortName} (${topSpec.density} g/mL) nhẹ hơn và không tan trong lớp nước nên nổi lên trên.`,
      progress: 0,
      isComplete: false,
      bubbleIntensity: hotBoiling * 0.5,
      vaporIntensity: hotBoiling * 0.35,
      foamAmount: 0,
      bottomLayer: { color: bottomColor, opacity: 0.64, fraction: 0.6, label: bottomLabel },
      topLayer: { color: topSpec.liquidColor, opacity: topSpec.liquidOpacity, fraction: 0.4, label: topSpec.shortName },
      reagentList,
      hintText: fat
        ? 'Rót thêm NaOH (xà phòng hóa), Br₂ (thử nối đôi), H₂/Ni (hiđro hóa) hoặc H₂O + H₂SO₄ (thủy phân).'
        : fattyAcid
          ? 'Rót thêm NaOH (trung hòa), Glycerol + H₂SO₄ (tạo chất béo), Br₂ hoặc H₂/Ni.'
          : 'Rót thêm thuốc thử phù hợp để kích hoạt phản ứng hóa học.',
    };
  }

  // Single reagent or miscible mixture
  const ids = Object.keys(state.contents) as ReagentId[];
  let blendColor = REAGENTS[ids[0]].liquidColor;
  let blendOpacity = REAGENTS[ids[0]].liquidOpacity;
  if (has('BR2')) {
    blendColor = '#b43e1b';
    blendOpacity = 0.88;
  } else if (has('PHENOL') && has('NaOH')) {
    blendColor = '#ec4899';
    blendOpacity = 0.72;
  } else if (fat) {
    blendColor = REAGENTS[fat.id].liquidColor;
    blendOpacity = REAGENTS[fat.id].liquidOpacity;
  } else if (fattyAcid) {
    blendColor = REAGENTS[fattyAcid.id].liquidColor;
    blendOpacity = REAGENTS[fattyAcid.id].liquidOpacity;
  } else if (has('NACL')) {
    blendColor = '#cffafe';
    blendOpacity = 0.64;
  }

  return {
    totalVolumeMl,
    activeReaction: 'none',
    reactionTitle: ids.length === 1 ? REAGENTS[ids[0]].fullName : 'Hỗn hợp đồng nhất',
    equation: ids.length === 1 ? REAGENTS[ids[0]].formula : ids.map((id) => REAGENTS[id].formula).join(' + '),
    conditionText: ids.length === 1 ? REAGENTS[ids[0]].roleLabel : 'Tan hoàn toàn vào nhau',
    phase: 'homogeneous',
    phaseLabel: 'Đồng nhất',
    observation: ids.length === 1
      ? `Đang có ${REAGENTS[ids[0]].shortName} trong bình.${REAGENTS[ids[0]].smell ? ` ${REAGENTS[ids[0]].smell}.` : ''}`
      : 'Các chất đã tan đều vào nhau nhưng chưa tạo thành cặp phản ứng Chương 1.',
    progress: 0,
    isComplete: false,
    bubbleIntensity: hotBoiling * 0.45,
    vaporIntensity: hotBoiling * 0.3,
    foamAmount: 0,
    bottomLayer: {
      color: blendColor,
      opacity: blendOpacity,
      fraction: 1,
      label: ids.length === 1 ? REAGENTS[ids[0]].shortName : 'Dung dịch trộn',
    },
    topLayer: null,
    reagentList,
    hintText: fat
      ? 'Thêm NaOH (xà phòng hóa), Br₂ (thử nối đôi C=C), H₂/Ni (hiđro hóa) hoặc H₂O + H₂SO₄.'
      : fattyAcid
        ? 'Thêm NaOH (trung hòa), Glycerol + H₂SO₄ (tổng hợp chất béo), Br₂ hoặc H₂/Ni.'
        : 'Thêm chất phản ứng tiếp theo vào bình.',
  };
}
