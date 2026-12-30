export type ReagentId =
  | 'CH3COOH'
  | 'C2H5OH'
  | 'H2SO4'
  | 'CH3COOC2H5'
  | 'H2O'
  | 'NaOH'
  | 'NACL'
  | 'GLYCEROL'
  | 'H2_CAT'
  | 'TRIOLEIN'
  | 'TRILINOLEIN'
  | 'TRISTEARIN'
  | 'TRIPALMITIN'
  | 'TRIBUTYRIN'
  | 'TRIARACHIDIN'
  | 'OLEIC_ACID'
  | 'LINOLEIC_ACID'
  | 'STEARIC_ACID'
  | 'PALMITIC_ACID'
  | 'BR2'
  | 'PHENOL'
  | 'ISOAMYL_OH'
  | 'BUTYRIC_ACID'
  | 'BENZYL_OH';

export type ExperimentId =
  | 'esterification'
  | 'fragrant_esters'
  | 'acid_hydrolysis'
  | 'saponification'
  | 'lipid_soap'
  | 'bromine_test'
  | 'fatty_acids'
  | 'fat_synthesis'
  | 'hydrogenation'
  | 'sandbox';

export interface ReagentSpec {
  id: ReagentId;
  shortName: string;
  formula: string;
  fullName: string;
  roleLabel: string;
  molarMass: string;
  liquidColor: string;
  liquidOpacity: number;
  glassTint: string;
  labelAccent: string;
  capColor: string;
  density: number; // g/mL relative to water
  polar: boolean;
  hazardText: string;
  pourVolumeMl: number;
  smell?: string;
}

export interface ExperimentSpec {
  id: ExperimentId;
  tabLabel: string;
  title: string;
  subtitle: string;
  equation: string;
  reagents: ReagentId[];
  recommendedOrder: ReagentId[];
  needsHeat: boolean;
  needsStir: boolean;
  targetTempC: number;
  goalSummary: string;
}

export const REAGENTS: Record<ReagentId, ReagentSpec> = {
  CH3COOH: {
    id: 'CH3COOH',
    shortName: 'Axit axetic',
    formula: 'CH₃COOH',
    fullName: 'Axit axetic nguyên chất',
    roleLabel: 'Axit cacboxylic',
    molarMass: '60 g/mol',
    liquidColor: '#dbeafe',
    liquidOpacity: 0.56,
    glassTint: '#e8f1fb',
    labelAccent: '#3b82f6',
    capColor: '#2563eb',
    density: 1.05,
    polar: true,
    hazardText: 'Ăn mòn nhẹ',
    pourVolumeMl: 15,
    smell: 'Mùi giấm chua đặc trưng',
  },
  C2H5OH: {
    id: 'C2H5OH',
    shortName: 'Ancol etylic',
    formula: 'C₂H₅OH',
    fullName: 'Ancol etylic (Etanol)',
    roleLabel: 'Ancol đơn chức',
    molarMass: '46 g/mol',
    liquidColor: '#e0f2fe',
    liquidOpacity: 0.48,
    glassTint: '#eef8ff',
    labelAccent: '#0ea5e9',
    capColor: '#0284c7',
    density: 0.79,
    polar: true,
    hazardText: 'Dễ cháy',
    pourVolumeMl: 15,
    smell: 'Mùi cồn nhẹ',
  },
  H2SO4: {
    id: 'H2SO4',
    shortName: 'H₂SO₄ đặc',
    formula: 'H₂SO₄',
    fullName: 'Axit sunfuric đặc',
    roleLabel: 'Xúc tác · Hút nước',
    molarMass: '98 g/mol',
    liquidColor: '#f5dfb6',
    liquidOpacity: 0.72,
    glassTint: '#8a5219', // amber reagent bottle
    labelAccent: '#f59e0b',
    capColor: '#b45309',
    density: 1.84,
    polar: true,
    hazardText: 'Ăn mòn mạnh',
    pourVolumeMl: 5,
  },
  CH3COOC2H5: {
    id: 'CH3COOC2H5',
    shortName: 'Etyl axetat',
    formula: 'CH₃COOC₂H₅',
    fullName: 'Etyl axetat (Ester)',
    roleLabel: 'Ester no, đơn chức',
    molarMass: '88 g/mol',
    liquidColor: '#fef08a',
    liquidOpacity: 0.62,
    glassTint: '#f5f5dc',
    labelAccent: '#eab308',
    capColor: '#ca8a04',
    density: 0.90,
    polar: false,
    hazardText: 'Dễ bay hơi',
    pourVolumeMl: 15,
    smell: 'Mùi hoa quả chín (dầu chuối)',
  },
  H2O: {
    id: 'H2O',
    shortName: 'Nước cất',
    formula: 'H₂O',
    fullName: 'Nước cất tinh khiết',
    roleLabel: 'Dung môi phân cực',
    molarMass: '18 g/mol',
    liquidColor: '#bae6fd',
    liquidOpacity: 0.44,
    glassTint: '#f0f9ff',
    labelAccent: '#38bdf8',
    capColor: '#475569',
    density: 1.0,
    polar: true,
    hazardText: 'An toàn',
    pourVolumeMl: 20,
  },
  NaOH: {
    id: 'NaOH',
    shortName: 'NaOH 20%',
    formula: 'NaOH',
    fullName: 'Dung dịch Natri hiđroxit 20%',
    roleLabel: 'Kiềm · Thủy phân',
    molarMass: '40 g/mol',
    liquidColor: '#e2e8f0',
    liquidOpacity: 0.56,
    glassTint: '#e5e9f0',
    labelAccent: '#10b981',
    capColor: '#047857',
    density: 1.22,
    polar: true,
    hazardText: 'Ăn mòn kiềm',
    pourVolumeMl: 20,
  },
  NACL: {
    id: 'NACL',
    shortName: 'NaCl bão hòa',
    formula: 'NaCl (bh)',
    fullName: 'Dung dịch Natri clorua bão hòa',
    roleLabel: 'Tách xà phòng · Tăng tỉ trọng',
    molarMass: '58.5 g/mol',
    liquidColor: '#cffafe',
    liquidOpacity: 0.62,
    glassTint: '#ecfeff',
    labelAccent: '#06b6d4',
    capColor: '#0e7490',
    density: 1.20,
    polar: true,
    hazardText: 'An toàn',
    pourVolumeMl: 18,
  },
  GLYCEROL: {
    id: 'GLYCEROL',
    shortName: 'Glycerol',
    formula: 'C₃H₅(OH)₃',
    fullName: 'Glycerol',
    roleLabel: 'Ancol 3 chức · Tạo chất béo',
    molarMass: '92 g/mol',
    liquidColor: '#e0f2fe',
    liquidOpacity: 0.72,
    glassTint: '#f0f9ff',
    labelAccent: '#0284c7',
    capColor: '#0369a1',
    density: 1.26,
    polar: true,
    hazardText: 'An toàn',
    pourVolumeMl: 12,
    smell: 'Sánh, vị ngọt',
  },
  H2_CAT: {
    id: 'H2_CAT',
    shortName: 'H₂ (Ni, t°)',
    formula: 'H₂ / Ni',
    fullName: 'Khí Hiđro + xúc tác Ni',
    roleLabel: 'Cộng H₂ · Làm no nối đôi',
    molarMass: '2 g/mol',
    liquidColor: '#cbd5e1',
    liquidOpacity: 0.45,
    glassTint: '#e2e8f0',
    labelAccent: '#14b8a6',
    capColor: '#0f766e',
    density: 0.09,
    polar: false,
    hazardText: 'Dễ cháy',
    pourVolumeMl: 10,
  },
  TRIOLEIN: {
    id: 'TRIOLEIN',
    shortName: 'Triolein',
    formula: '(C₁₇H₃₃COO)₃C₃H₅',
    fullName: 'Triolein (dầu thực vật)',
    roleLabel: 'Chất béo không no · 3 C=C',
    molarMass: '884 g/mol',
    liquidColor: '#facc15',
    liquidOpacity: 0.84,
    glassTint: '#fef9c3',
    labelAccent: '#d97706',
    capColor: '#92400e',
    density: 0.91,
    polar: false,
    hazardText: 'An toàn',
    pourVolumeMl: 16,
    smell: 'Mùi dầu thực vật nhẹ',
  },
  TRILINOLEIN: {
    id: 'TRILINOLEIN',
    shortName: 'Trilinolein',
    formula: '(C₁₇H₃₁COO)₃C₃H₅',
    fullName: 'Trilinolein (dầu hạt lanh)',
    roleLabel: 'Chất béo không no · 6 C=C',
    molarMass: '878 g/mol',
    liquidColor: '#fbbf24',
    liquidOpacity: 0.82,
    glassTint: '#fffbeb',
    labelAccent: '#f59e0b',
    capColor: '#b45309',
    density: 0.92,
    polar: false,
    hazardText: 'An toàn',
    pourVolumeMl: 16,
    smell: 'Mùi dầu thực vật',
  },
  TRISTEARIN: {
    id: 'TRISTEARIN',
    shortName: 'Tristearin',
    formula: '(C₁₇H₃₅COO)₃C₃H₅',
    fullName: 'Tristearin (mỡ động vật)',
    roleLabel: 'Chất béo no · Rắn',
    molarMass: '890 g/mol',
    liquidColor: '#f5f0e1',
    liquidOpacity: 0.92,
    glassTint: '#f8fafc',
    labelAccent: '#94a3b8',
    capColor: '#64748b',
    density: 0.86,
    polar: false,
    hazardText: 'An toàn',
    pourVolumeMl: 16,
  },
  TRIPALMITIN: {
    id: 'TRIPALMITIN',
    shortName: 'Tripalmitin',
    formula: '(C₁₅H₃₁COO)₃C₃H₅',
    fullName: 'Tripalmitin (mỡ cọ / động vật)',
    roleLabel: 'Chất béo no · Rắn',
    molarMass: '806 g/mol',
    liquidColor: '#f1ece0',
    liquidOpacity: 0.9,
    glassTint: '#f1f5f9',
    labelAccent: '#64748b',
    capColor: '#475569',
    density: 0.87,
    polar: false,
    hazardText: 'An toàn',
    pourVolumeMl: 16,
  },
  TRIBUTYRIN: {
    id: 'TRIBUTYRIN',
    shortName: 'Tributyrin',
    formula: '(C₃H₇COO)₃C₃H₅',
    fullName: 'Tributyrin (bơ sữa)',
    roleLabel: 'Chất béo no mạch ngắn',
    molarMass: '302 g/mol',
    liquidColor: '#fef3c7',
    liquidOpacity: 0.78,
    glassTint: '#fffbeb',
    labelAccent: '#f59e0b',
    capColor: '#a16207',
    density: 1.03,
    polar: false,
    hazardText: 'An toàn',
    pourVolumeMl: 16,
    smell: 'Mùi bơ sữa béo nhẹ',
  },
  TRIARACHIDIN: {
    id: 'TRIARACHIDIN',
    shortName: 'Triarachidin',
    formula: '(C₁₉H₃₉COO)₃C₃H₅',
    fullName: 'Triarachidin (mỡ lạc hiđro hóa)',
    roleLabel: 'Chất béo no mạch dài · Rắn',
    molarMass: '974 g/mol',
    liquidColor: '#e2e8f0',
    liquidOpacity: 0.94,
    glassTint: '#f1f5f9',
    labelAccent: '#475569',
    capColor: '#334155',
    density: 0.85,
    polar: false,
    hazardText: 'An toàn',
    pourVolumeMl: 16,
  },
  OLEIC_ACID: {
    id: 'OLEIC_ACID',
    shortName: 'Acid oleic',
    formula: 'C₁₇H₃₃COOH',
    fullName: 'Axit oleic (Omega-9)',
    roleLabel: 'Acid béo không no · 1 C=C',
    molarMass: '282 g/mol',
    liquidColor: '#fde047',
    liquidOpacity: 0.76,
    glassTint: '#fef9c3',
    labelAccent: '#eab308',
    capColor: '#a16207',
    density: 0.89,
    polar: false,
    hazardText: 'An toàn',
    pourVolumeMl: 15,
    smell: 'Mùi dầu béo nhẹ',
  },
  LINOLEIC_ACID: {
    id: 'LINOLEIC_ACID',
    shortName: 'Acid linoleic',
    formula: 'C₁₇H₃₁COOH',
    fullName: 'Axit linoleic (Omega-6)',
    roleLabel: 'Acid béo không no · 2 C=C',
    molarMass: '280 g/mol',
    liquidColor: '#fb923c',
    liquidOpacity: 0.78,
    glassTint: '#ffedd5',
    labelAccent: '#f97316',
    capColor: '#c2410c',
    density: 0.90,
    polar: false,
    hazardText: 'An toàn',
    pourVolumeMl: 15,
  },
  STEARIC_ACID: {
    id: 'STEARIC_ACID',
    shortName: 'Acid stearic',
    formula: 'C₁₇H₃₅COOH',
    fullName: 'Axit stearic (sáp trắng)',
    roleLabel: 'Acid béo no · Rắn',
    molarMass: '284 g/mol',
    liquidColor: '#f8fafc',
    liquidOpacity: 0.92,
    glassTint: '#f1f5f9',
    labelAccent: '#cbd5e1',
    capColor: '#64748b',
    density: 0.85,
    polar: false,
    hazardText: 'An toàn',
    pourVolumeMl: 15,
  },
  PALMITIC_ACID: {
    id: 'PALMITIC_ACID',
    shortName: 'Acid panmitic',
    formula: 'C₁₅H₃₁COOH',
    fullName: 'Axit panmitic (dầu cọ)',
    roleLabel: 'Acid béo no · Rắn',
    molarMass: '256 g/mol',
    liquidColor: '#f1f5f9',
    liquidOpacity: 0.90,
    glassTint: '#e2e8f0',
    labelAccent: '#94a3b8',
    capColor: '#475569',
    density: 0.85,
    polar: false,
    hazardText: 'An toàn',
    pourVolumeMl: 15,
  },
  BR2: {
    id: 'BR2',
    shortName: 'Nước Brom',
    formula: 'Br₂',
    fullName: 'Dung dịch Brom (nước Brom)',
    roleLabel: 'Thuốc thử nối đôi C=C',
    molarMass: '160 g/mol',
    liquidColor: '#b43e1b',
    liquidOpacity: 0.9,
    glassTint: '#7c2d12', // amber/brown light-shielded bottle
    labelAccent: '#ea580c',
    capColor: '#7f1d1d',
    density: 1.04,
    polar: true,
    hazardText: 'Độc · Dễ bay hơi',
    pourVolumeMl: 10,
  },
  PHENOL: {
    id: 'PHENOL',
    shortName: 'Phenolphthalein',
    formula: 'C₂₀H₁₄O₄',
    fullName: 'Chỉ thị Phenolphthalein',
    roleLabel: 'Nhận biết môi trường kiềm',
    molarMass: '318 g/mol',
    liquidColor: '#fbcfe8',
    liquidOpacity: 0.54,
    glassTint: '#fdf2f8',
    labelAccent: '#ec4899',
    capColor: '#be185d',
    density: 0.98,
    polar: true,
    hazardText: 'An toàn',
    pourVolumeMl: 5,
  },
  ISOAMYL_OH: {
    id: 'ISOAMYL_OH',
    shortName: 'Ancol isoamylic',
    formula: 'C₅H₁₁OH',
    fullName: 'Ancol isoamylic (3-metylbutan-1-ol)',
    roleLabel: 'Tạo mùi chuối chín',
    molarMass: '88 g/mol',
    liquidColor: '#fef9c3',
    liquidOpacity: 0.56,
    glassTint: '#fefce8',
    labelAccent: '#eab308',
    capColor: '#a16207',
    density: 0.81,
    polar: true,
    hazardText: 'Dễ cháy',
    pourVolumeMl: 15,
    smell: 'Mùi hăng nhẹ, tạo ester mùi chuối chín',
  },
  BUTYRIC_ACID: {
    id: 'BUTYRIC_ACID',
    shortName: 'Acid butyric',
    formula: 'C₃H₇COOH',
    fullName: 'Acid butyric (acid butanoic)',
    roleLabel: 'Tạo mùi dứa chín',
    molarMass: '88 g/mol',
    liquidColor: '#fed7aa',
    liquidOpacity: 0.58,
    glassTint: '#fff7ed',
    labelAccent: '#f97316',
    capColor: '#c2410c',
    density: 0.96,
    polar: true,
    hazardText: 'Ăn mòn nhẹ · Mùi gắt',
    pourVolumeMl: 15,
    smell: 'Mùi bơ ôi nồng, tạo ester mùi dứa chín',
  },
  BENZYL_OH: {
    id: 'BENZYL_OH',
    shortName: 'Ancol benzylic',
    formula: 'C₆H₅CH₂OH',
    fullName: 'Ancol benzylic (phenylmetanol)',
    roleLabel: 'Tạo mùi hoa nhài',
    molarMass: '108 g/mol',
    liquidColor: '#f5d0fe',
    liquidOpacity: 0.56,
    glassTint: '#fdf4ff',
    labelAccent: '#c084fc',
    capColor: '#7e22ce',
    density: 1.04,
    polar: true,
    hazardText: 'Ít độc',
    pourVolumeMl: 15,
    smell: 'Mùi thơm dịu nhẹ, tạo ester mùi hoa nhài',
  },
};

export interface FatSpec {
  id: Extract<
    ReagentId,
    'TRIOLEIN' | 'TRILINOLEIN' | 'TRISTEARIN' | 'TRIPALMITIN' | 'TRIBUTYRIN' | 'TRIARACHIDIN'
  >;
  name: string;
  formula: string;
  soapFormula: string;
  soapName: string;
  acidFormula: string;
  acidName: string;
  doubleBonds: number; // 0 = saturated (no), 3 = triolein, 6 = trilinolein
  saturated: boolean;
  bromineProduct: string;
  hydrogenProductName: string;
  hydrogenProductFormula: string;
  stateDesc: string;
}

export const FAT_SPECS: Record<FatSpec['id'], FatSpec> = {
  TRIOLEIN: {
    id: 'TRIOLEIN',
    name: 'Triolein',
    formula: '(C₁₇H₃₃COO)₃C₃H₅',
    soapFormula: 'C₁₇H₃₃COONa',
    soapName: 'natri oleat',
    acidFormula: 'C₁₇H₃₃COOH',
    acidName: 'acid oleic',
    doubleBonds: 3,
    saturated: false,
    bromineProduct: '(C₁₇H₃₃Br₂COO)₃C₃H₅',
    hydrogenProductName: 'Tristearin',
    hydrogenProductFormula: '(C₁₇H₃₅COO)₃C₃H₅',
    stateDesc: 'lỏng màu vàng óng',
  },
  TRILINOLEIN: {
    id: 'TRILINOLEIN',
    name: 'Trilinolein',
    formula: '(C₁₇H₃₁COO)₃C₃H₅',
    soapFormula: 'C₁₇H₃₁COONa',
    soapName: 'natri linoleat',
    acidFormula: 'C₁₇H₃₁COOH',
    acidName: 'acid linoleic',
    doubleBonds: 6,
    saturated: false,
    bromineProduct: '(C₁₇H₃₁Br₄COO)₃C₃H₅',
    hydrogenProductName: 'Tristearin',
    hydrogenProductFormula: '(C₁₇H₃₅COO)₃C₃H₅',
    stateDesc: 'lỏng màu vàng hổ phách',
  },
  TRISTEARIN: {
    id: 'TRISTEARIN',
    name: 'Tristearin',
    formula: '(C₁₇H₃₅COO)₃C₃H₅',
    soapFormula: 'C₁₇H₃₅COONa',
    soapName: 'natri stearat',
    acidFormula: 'C₁₇H₃₅COOH',
    acidName: 'acid stearic',
    doubleBonds: 0,
    saturated: true,
    bromineProduct: '',
    hydrogenProductName: '',
    hydrogenProductFormula: '',
    stateDesc: 'rắn màu trắng ngà',
  },
  TRIPALMITIN: {
    id: 'TRIPALMITIN',
    name: 'Tripalmitin',
    formula: '(C₁₅H₃₁COO)₃C₃H₅',
    soapFormula: 'C₁₅H₃₁COONa',
    soapName: 'natri panmitat',
    acidFormula: 'C₁₅H₃₁COOH',
    acidName: 'acid panmitic',
    doubleBonds: 0,
    saturated: true,
    bromineProduct: '',
    hydrogenProductName: '',
    hydrogenProductFormula: '',
    stateDesc: 'rắn màu trắng kem',
  },
  TRIBUTYRIN: {
    id: 'TRIBUTYRIN',
    name: 'Tributyrin',
    formula: '(C₃H₇COO)₃C₃H₅',
    soapFormula: 'C₃H₇COONa',
    soapName: 'natri butyrat',
    acidFormula: 'C₃H₇COOH',
    acidName: 'acid butyric',
    doubleBonds: 0,
    saturated: true,
    bromineProduct: '',
    hydrogenProductName: '',
    hydrogenProductFormula: '',
    stateDesc: 'mềm/lỏng nhẹ (bơ sữa)',
  },
  TRIARACHIDIN: {
    id: 'TRIARACHIDIN',
    name: 'Triarachidin',
    formula: '(C₁₉H₃₉COO)₃C₃H₅',
    soapFormula: 'C₁₉H₃₉COONa',
    soapName: 'natri arachidat',
    acidFormula: 'C₁₉H₃₉COOH',
    acidName: 'acid arachidic',
    doubleBonds: 0,
    saturated: true,
    bromineProduct: '',
    hydrogenProductName: '',
    hydrogenProductFormula: '',
    stateDesc: 'rắn trắng mạch dài',
  },
};

export const FAT_IDS: Array<FatSpec['id']> = [
  'TRIOLEIN',
  'TRILINOLEIN',
  'TRISTEARIN',
  'TRIPALMITIN',
  'TRIBUTYRIN',
  'TRIARACHIDIN',
];

export interface FattyAcidSpec {
  id: Extract<ReagentId, 'OLEIC_ACID' | 'LINOLEIC_ACID' | 'STEARIC_ACID' | 'PALMITIC_ACID'>;
  name: string;
  formula: string;
  soapFormula: string;
  soapName: string;
  fatName: string;
  fatFormula: string;
  doubleBonds: number; // 0 = saturated, 1 = oleic, 2 = linoleic
  saturated: boolean;
  bromineProduct: string;
  hydrogenProductName: string;
  hydrogenProductFormula: string;
  stateDesc: string;
}

export const FATTY_ACID_SPECS: Record<FattyAcidSpec['id'], FattyAcidSpec> = {
  OLEIC_ACID: {
    id: 'OLEIC_ACID',
    name: 'Acid oleic',
    formula: 'C₁₇H₃₃COOH',
    soapFormula: 'C₁₇H₃₃COONa',
    soapName: 'natri oleat',
    fatName: 'Triolein',
    fatFormula: '(C₁₇H₃₃COO)₃C₃H₅',
    doubleBonds: 1,
    saturated: false,
    bromineProduct: 'C₁₇H₃₃Br₂COOH',
    hydrogenProductName: 'Acid stearic',
    hydrogenProductFormula: 'C₁₇H₃₅COOH',
    stateDesc: 'lỏng màu vàng nhạt (omega-9)',
  },
  LINOLEIC_ACID: {
    id: 'LINOLEIC_ACID',
    name: 'Acid linoleic',
    formula: 'C₁₇H₃₁COOH',
    soapFormula: 'C₁₇H₃₁COONa',
    soapName: 'natri linoleat',
    fatName: 'Trilinolein',
    fatFormula: '(C₁₇H₃₁COO)₃C₃H₅',
    doubleBonds: 2,
    saturated: false,
    bromineProduct: 'C₁₇H₃₁Br₄COOH',
    hydrogenProductName: 'Acid stearic',
    hydrogenProductFormula: 'C₁₇H₃₅COOH',
    stateDesc: 'lỏng màu vàng cam (omega-6)',
  },
  STEARIC_ACID: {
    id: 'STEARIC_ACID',
    name: 'Acid stearic',
    formula: 'C₁₇H₃₅COOH',
    soapFormula: 'C₁₇H₃₅COONa',
    soapName: 'natri stearat',
    fatName: 'Tristearin',
    fatFormula: '(C₁₇H₃₅COO)₃C₃H₅',
    doubleBonds: 0,
    saturated: true,
    bromineProduct: '',
    hydrogenProductName: '',
    hydrogenProductFormula: '',
    stateDesc: 'rắn sáp màu trắng ngà',
  },
  PALMITIC_ACID: {
    id: 'PALMITIC_ACID',
    name: 'Acid panmitic',
    formula: 'C₁₅H₃₁COOH',
    soapFormula: 'C₁₅H₃₁COONa',
    soapName: 'natri panmitat',
    fatName: 'Tripalmitin',
    fatFormula: '(C₁₅H₃₁COO)₃C₃H₅',
    doubleBonds: 0,
    saturated: true,
    bromineProduct: '',
    hydrogenProductName: '',
    hydrogenProductFormula: '',
    stateDesc: 'rắn sáp màu trắng kem',
  },
};

export const FATTY_ACID_IDS: Array<FattyAcidSpec['id']> = [
  'OLEIC_ACID',
  'LINOLEIC_ACID',
  'STEARIC_ACID',
  'PALMITIC_ACID',
];

export const EXPERIMENTS: ExperimentSpec[] = [
  {
    id: 'esterification',
    tabLabel: 'Điều chế ester',
    title: 'Phản ứng ester hóa',
    subtitle: 'Điều chế etyl axetat từ axit axetic và ancol etylic',
    equation: 'CH₃COOH + C₂H₅OH ⇌ CH₃COOC₂H₅ + H₂O',
    reagents: ['CH3COOH', 'C2H5OH', 'H2SO4', 'H2O', 'NACL'],
    recommendedOrder: ['CH3COOH', 'C2H5OH', 'H2SO4', 'NACL'],
    needsHeat: true,
    needsStir: false,
    targetTempC: 70,
    goalSummary: 'Rót CH₃COOH, C₂H₅OH, H₂SO₄ đặc rồi đun nóng. Thêm H₂O hoặc NaCl bão hòa để lớp etyl axetat tách nổi rõ hơn.',
  },
  {
    id: 'fragrant_esters',
    tabLabel: 'Ester mùi thơm',
    title: 'Điều chế ester có mùi thơm tự nhiên',
    subtitle: 'Tổng hợp hương chuối chín, hương dứa và hương hoa nhài',
    equation: 'RCOOH + R′OH ⇌ RCOOR′ + H₂O',
    reagents: ['CH3COOH', 'ISOAMYL_OH', 'C2H5OH', 'BUTYRIC_ACID', 'BENZYL_OH', 'H2SO4', 'NACL'],
    recommendedOrder: ['CH3COOH', 'ISOAMYL_OH', 'H2SO4', 'NACL'],
    needsHeat: true,
    needsStir: false,
    targetTempC: 72,
    goalSummary: 'Phối hợp CH₃COOH + Ancol isoamylic (chuối), Acid butyric + C₂H₅OH (dứa), hoặc CH₃COOH + Ancol benzylic (hoa nhài) cùng H₂SO₄ đặc rồi đun nóng.',
  },
  {
    id: 'acid_hydrolysis',
    tabLabel: 'Thủy phân axit',
    title: 'Thủy phân ester trong môi trường axit',
    subtitle: 'Phản ứng thuận nghịch tạo axit và ancol',
    equation: 'CH₃COOC₂H₅ + H₂O ⇌ CH₃COOH + C₂H₅OH',
    reagents: ['CH3COOC2H5', 'H2O', 'H2SO4'],
    recommendedOrder: ['CH3COOC2H5', 'H2O', 'H2SO4'],
    needsHeat: true,
    needsStir: true,
    targetTempC: 72,
    goalSummary: 'Rót etyl axetat và nước (tách 2 lớp), thêm H₂SO₄ đặc rồi đun và khuấy để hỗn hợp tiến tới cân bằng đồng nhất dần.',
  },
  {
    id: 'saponification',
    tabLabel: 'Xà phòng hóa ester',
    title: 'Thủy phân ester trong môi trường kiềm',
    subtitle: 'Phản ứng một chiều hoàn toàn',
    equation: 'CH₃COOC₂H₅ + NaOH → CH₃COONa + C₂H₅OH',
    reagents: ['CH3COOC2H5', 'NaOH', 'PHENOL', 'H2O'],
    recommendedOrder: ['CH3COOC2H5', 'NaOH', 'PHENOL'],
    needsHeat: true,
    needsStir: true,
    targetTempC: 75,
    goalSummary: 'Rót etyl axetat và NaOH (có thể nhỏ thêm phenolphthalein), đun nóng & khuấy để hỗn hợp đồng nhất thành 1 lớp.',
  },
  {
    id: 'lipid_soap',
    tabLabel: 'Xà phòng hóa béo',
    title: 'Xà phòng hóa & tách xà phòng bằng NaCl bão hòa',
    subtitle: 'Thí nghiệm với Triolein, Tristearin, Tripalmitin, Tributyrin',
    equation: '(RCOO)₃C₃H₅ + 3NaOH → 3RCOONa + C₃H₅(OH)₃',
    reagents: ['TRIOLEIN', 'TRISTEARIN', 'TRIPALMITIN', 'TRIBUTYRIN', 'NaOH', 'NACL'],
    recommendedOrder: ['TRIOLEIN', 'NaOH', 'NACL'],
    needsHeat: true,
    needsStir: true,
    targetTempC: 82,
    goalSummary: 'Chọn 1 chất béo (có cả Tributyrin từ bơ sữa), rót thêm NaOH 20%, bật Đun nóng & Khuấy đều, sau đó rót NaCl bão hòa để tách lớp xà phòng trắng nổi lên trên.',
  },
  {
    id: 'bromine_test',
    tabLabel: 'Cộng Br₂',
    title: 'Phân biệt chất béo & acid béo bằng Br₂',
    subtitle: 'Thử phản ứng cộng nối đôi C=C với nước Brom nâu đỏ',
    equation: 'Chất không no + nBr₂ → Sản phẩm bão hòa (mất màu)',
    reagents: ['TRIOLEIN', 'TRILINOLEIN', 'TRISTEARIN', 'OLEIC_ACID', 'STEARIC_ACID', 'BR2'],
    recommendedOrder: ['TRIOLEIN', 'BR2'],
    needsHeat: false,
    needsStir: true,
    targetTempC: 25,
    goalSummary: 'So sánh Br₂ nâu đỏ với chất béo không no (Triolein, Trilinolein), acid oleic (mất màu) và chất no (Tristearin, acid stearic — không mất màu).',
  },
  {
    id: 'fatty_acids',
    tabLabel: 'Acid béo',
    title: 'Phản ứng trung hòa acid béo tạo xà phòng',
    subtitle: 'Acid oleic, linoleic, stearic và panmitic với NaOH & NaCl bão hòa',
    equation: 'RCOOH + NaOH → RCOONa + H₂O',
    reagents: ['OLEIC_ACID', 'LINOLEIC_ACID', 'STEARIC_ACID', 'PALMITIC_ACID', 'NaOH', 'NACL'],
    recommendedOrder: ['OLEIC_ACID', 'NaOH', 'NACL'],
    needsHeat: false,
    needsStir: true,
    targetTempC: 35,
    goalSummary: 'Chọn 1 acid béo, rót NaOH 20% và khuấy đều để tạo xà phòng ngay ở nhiệt độ thường. Thêm NaCl bão hòa để tách lớp xà phòng rắn nổi lên.',
  },
  {
    id: 'fat_synthesis',
    tabLabel: 'Tổng hợp béo',
    title: 'Tổng hợp & thủy phân axit chất béo',
    subtitle: 'Phản ứng ester hóa acid béo với glycerol và thủy phân ngược lại',
    equation: '3RCOOH + C₃H₅(OH)₃ ⇌ (RCOO)₃C₃H₅ + 3H₂O',
    reagents: ['OLEIC_ACID', 'STEARIC_ACID', 'TRIOLEIN', 'GLYCEROL', 'H2SO4', 'H2O'],
    recommendedOrder: ['OLEIC_ACID', 'GLYCEROL', 'H2SO4'],
    needsHeat: true,
    needsStir: true,
    targetTempC: 80,
    goalSummary: 'Rót Acid béo + Glycerol + H₂SO₄ đặc rồi đun nóng để tạo chất béo nổi lên trên; hoặc rót Triolein + H₂O + H₂SO₄ để thủy phân thuận nghịch.',
  },
  {
    id: 'hydrogenation',
    tabLabel: 'Hiđro hóa',
    title: 'Hiđro hóa chất béo & acid béo không no',
    subtitle: 'Chuyển hóa dầu lỏng không no thành mỡ rắn no với H₂ (Ni, t°)',
    equation: '(C₁₇H₃₃COO)₃C₃H₅ + 3H₂ → (C₁₇H₃₅COO)₃C₃H₅',
    reagents: ['TRIOLEIN', 'TRILINOLEIN', 'TRIARACHIDIN', 'OLEIC_ACID', 'STEARIC_ACID', 'H2_CAT'],
    recommendedOrder: ['TRIOLEIN', 'H2_CAT'],
    needsHeat: true,
    needsStir: true,
    targetTempC: 82,
    goalSummary: 'Rót H₂ (Ni, t°) vào Triolein, Trilinolein hoặc Acid oleic rồi bật Đun nóng để chuyển từ lỏng vàng sang rắn trắng no (Tristearin / Acid stearic).',
  },
  {
    id: 'sandbox',
    tabLabel: 'Tự do',
    title: 'Khám phá tự do Ester – Lipid',
    subtitle: 'Phối trộn tùy ý chất béo, acid béo và thuốc thử Chương 1',
    equation: 'Chọn & rót hóa chất để khám phá phản ứng',
    reagents: [
      'TRIOLEIN',
      'TRILINOLEIN',
      'TRISTEARIN',
      'TRIBUTYRIN',
      'OLEIC_ACID',
      'LINOLEIC_ACID',
      'STEARIC_ACID',
      'GLYCEROL',
      'H2SO4',
      'NaOH',
      'NACL',
      'BR2',
      'H2_CAT',
    ],
    recommendedOrder: [],
    needsHeat: false,
    needsStir: false,
    targetTempC: 25,
    goalSummary: 'Tự do phối trộn chất béo, acid béo no/không no, glycerol, H₂SO₄ đặc, NaOH, NaCl bão hòa, Br₂ và H₂ (Ni, t°) để quan sát mọi phản ứng Chương 1.',
  },
];

export const EXPERIMENT_BY_ID: Record<ExperimentId, ExperimentSpec> = Object.fromEntries(
  EXPERIMENTS.map((exp) => [exp.id, exp]),
) as Record<ExperimentId, ExperimentSpec>;
