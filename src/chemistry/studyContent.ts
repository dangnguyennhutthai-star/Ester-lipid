import type { ExperimentId, ReagentId } from './data';
import type { FlaskState, ReactionEvaluation, ReactionId } from './engine';

export type StudyCategory = 'ester' | 'fragrant' | 'lipid' | 'fatty_acid';

export interface QuizQuestion {
  id: string;
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

export interface NotebookEntry {
  reactionId: ReactionId;
  category: StudyCategory;
  experimentId: ExperimentId;
  title: string;
  equation: string;
  condition: string;
  phenomenon: string;
  application: string;
  reagents: ReagentId[];
  quizzes: QuizQuestion[];
}

export interface ChallengeSpec {
  id: string;
  title: string;
  description: string;
  difficulty: 'Dễ' | 'Vừa' | 'Khó';
  points: number;
  experimentId: ExperimentId;
  targetHint: string;
  check: (flask: FlaskState, ev: ReactionEvaluation) => boolean;
}

export interface QuickFaq {
  id: string;
  question: string;
  answer: string;
}

export interface JournalEntry {
  id: string;
  timestamp: number;
  reactionId: ReactionId;
  title: string;
  equation: string;
  temperatureC: number;
  totalVolumeMl: number;
  aromaLabel?: string;
}

export interface LabProgressState {
  completedReactions: ReactionId[];
  completedChallenges: string[];
  correctQuizIds: string[];
  journal: JournalEntry[];
  soundEnabled: boolean;
}

export const PROGRESS_STORAGE_KEY = 'esterlab_progress_v2';
const LEGACY_STORAGE_KEY = 'esterlab_completed_reactions_v1';

export const CHALLENGES: ChallengeSpec[] = [
  {
    id: 'make_ethyl_acetate',
    title: 'Điều chế ethyl acetate',
    description: 'Tổng hợp ester có mùi dầu chuối và thêm NaCl bão hòa để tách 2 lớp rõ rệt.',
    difficulty: 'Dễ',
    points: 100,
    experimentId: 'esterification',
    targetHint: 'CH₃COOH + C₂H₅OH + H₂SO₄ đặc → đun nóng → NaCl bão hòa',
    check: (flask, ev) =>
      ev.activeReaction === 'esterification' &&
      ev.isComplete &&
      (flask.contents.NACL ?? 0) > 0,
  },
  {
    id: 'banana_aroma',
    title: 'Chế tạo hương chuối chín',
    description: 'Tổng hợp isoamyl acetate từ acid axetic và ancol isoamylic.',
    difficulty: 'Dễ',
    points: 100,
    experimentId: 'fragrant_esters',
    targetHint: 'CH₃COOH + Ancol isoamylic + H₂SO₄ đặc → đun nóng',
    check: (_flask, ev) =>
      ev.activeReaction === 'isoamyl_acetate_synthesis' && ev.isComplete,
  },
  {
    id: 'pineapple_aroma',
    title: 'Chế tạo hương dứa chín',
    description: 'Biến mùi gắt của acid butyric thành ester ethyl butyrate thơm mát.',
    difficulty: 'Vừa',
    points: 120,
    experimentId: 'fragrant_esters',
    targetHint: 'Acid butyric + C₂H₅OH + H₂SO₄ đặc → đun nóng',
    check: (_flask, ev) =>
      ev.activeReaction === 'ethyl_butyrate_synthesis' && ev.isComplete,
  },
  {
    id: 'jasmine_aroma',
    title: 'Chế tạo hương hoa nhài',
    description: 'Điều chế benzyl acetate dùng trong công nghiệp nước hoa.',
    difficulty: 'Vừa',
    points: 120,
    experimentId: 'fragrant_esters',
    targetHint: 'CH₃COOH + Ancol benzylic + H₂SO₄ đặc → đun nóng',
    check: (_flask, ev) =>
      ev.activeReaction === 'benzyl_acetate_synthesis' && ev.isComplete,
  },
  {
    id: 'soap_from_triolein',
    title: 'Điều chế xà phòng từ triolein',
    description: 'Xà phòng hóa hoàn toàn triolein rồi tách lớp xà phòng trắng đặc bằng NaCl bão hòa.',
    difficulty: 'Vừa',
    points: 150,
    experimentId: 'lipid_soap',
    targetHint: 'Triolein + NaOH 20% → đun nóng & khuấy → NaCl bão hòa',
    check: (flask, ev) =>
      ev.activeReaction === 'lipid_saponification' &&
      (flask.contents.TRIOLEIN ?? 0) > 0 &&
      ev.phase === 'salted_soap',
  },
  {
    id: 'detect_unsaturated_acid',
    title: 'Nhận biết acid béo không no',
    description: 'Làm mất màu hoàn toàn dung dịch Br₂ bằng acid oleic hoặc acid linoleic.',
    difficulty: 'Dễ',
    points: 100,
    experimentId: 'bromine_test',
    targetHint: 'Acid oleic (hoặc Trilinolein) + Nước Brom → khuấy đều',
    check: (_flask, ev) =>
      (ev.activeReaction === 'fatty_acid_bromine_addition' ||
        ev.activeReaction === 'bromine_addition') &&
      ev.isComplete,
  },
  {
    id: 'fat_from_glycerol',
    title: 'Tổng hợp chất béo từ glycerol',
    description: 'Ester hóa acid béo với glycerol trong môi trường H₂SO₄ đặc có đun nóng.',
    difficulty: 'Khó',
    points: 160,
    experimentId: 'fat_synthesis',
    targetHint: 'Acid oleic (hoặc stearic) + Glycerol + H₂SO₄ đặc → đun nóng',
    check: (flask, ev) =>
      ev.activeReaction === 'fatty_acid_esterification' &&
      (flask.contents.H2SO4 ?? 0) > 0 &&
      ev.isComplete,
  },
  {
    id: 'harden_vegetable_oil',
    title: 'Hiđro hóa dầu lỏng thành mỡ rắn',
    description: 'Cộng H₂ (xúc tác Ni, t°) vào chất béo không no để tạo tristearin rắn.',
    difficulty: 'Khó',
    points: 160,
    experimentId: 'hydrogenation',
    targetHint: 'Triolein / Trilinolein + H₂ (Ni, t°) → đun nóng',
    check: (_flask, ev) =>
      ev.activeReaction === 'hydrogenation' && ev.isComplete,
  },
];

export const NOTEBOOK_ENTRIES: NotebookEntry[] = [
  {
    reactionId: 'esterification',
    category: 'ester',
    experimentId: 'esterification',
    title: 'Phản ứng ester hóa (Etyl axetat)',
    equation: 'CH₃COOH + C₂H₅OH ⇌ CH₃COOC₂H₅ + H₂O',
    condition: 'H₂SO₄ đặc, đun nóng (65–75°C)',
    phenomenon: 'Có chất lỏng nhẹ, không tan nổi lên trên, mùi thơm hoa quả chín.',
    application: 'Làm dung môi pha sơn, hương liệu thực phẩm, sản xuất nước hoa.',
    reagents: ['CH3COOH', 'C2H5OH', 'H2SO4', 'NACL'],
    quizzes: [
      {
        id: 'q_est_1',
        question: 'Trong phản ứng điều chế ethyl acetate, H₂SO₄ đặc có vai trò gì?',
        options: [
          'Chỉ làm dung môi hòa tan',
          'Vừa làm xúc tác vừa hút nước để cân bằng chuyển dịch theo chiều thuận',
          'Làm giảm nhiệt độ sôi của ester',
          'Tăng độ tan của ester trong nước',
        ],
        correctIndex: 1,
        explanation: 'H₂SO₄ đặc cung cấp H⁺ làm xúc tác và hút nước sinh ra, giúp cân bằng chuyển dịch sang phải tạo thêm ester.',
      },
      {
        id: 'q_est_2',
        question: 'Vì sao thêm dung dịch NaCl bão hòa ở cuối thí nghiệm điều chế ester?',
        options: [
          'Để hòa tan hoàn toàn ester',
          'Để trung hòa hết ancol etylic',
          'Để tăng khối lượng riêng lớp dưới và giảm độ tan của ester giúp tách lớp rõ hơn',
          'Để tạo kết tủa trắng với ester',
        ],
        correctIndex: 2,
        explanation: 'Dung dịch NaCl bão hòa đặc hơn nước nên đẩy ester (nhẹ hơn, ít tan hơn trong nước muối) nổi rõ lên trên.',
      },
    ],
  },
  {
    reactionId: 'isoamyl_acetate_synthesis',
    category: 'fragrant',
    experimentId: 'fragrant_esters',
    title: 'Tổng hợp Isoamyl acetate (Hương chuối chín)',
    equation: 'CH₃COOH + C₅H₁₁OH ⇌ CH₃COOC₅H₁₁ + H₂O',
    condition: 'H₂SO₄ đặc, đun nóng',
    phenomenon: 'Xuất hiện lớp dầu vàng óng nổi lên mặt nước, tỏa mùi chuối chín rõ rệt.',
    application: 'Hương liệu bánh kẹo, đồ uống và làm dung môi công nghiệp.',
    reagents: ['CH3COOH', 'ISOAMYL_OH', 'H2SO4'],
    quizzes: [
      {
        id: 'q_iso_1',
        question: 'Ester nào sau đây có mùi chuối chín đặc trưng?',
        options: [
          'Ethyl butyrate',
          'Isoamyl acetate',
          'Benzyl acetate',
          'Methyl salicylate',
        ],
        correctIndex: 1,
        explanation: 'Isoamyl acetate (CH₃COOC₅H₁₁) còn gọi là dầu chuối, tạo mùi chuối chín rất quen thuộc.',
      },
    ],
  },
  {
    reactionId: 'ethyl_butyrate_synthesis',
    category: 'fragrant',
    experimentId: 'fragrant_esters',
    title: 'Tổng hợp Ethyl butyrate (Hương dứa chín)',
    equation: 'C₃H₇COOH + C₂H₅OH ⇌ C₃H₇COOC₂H₅ + H₂O',
    condition: 'H₂SO₄ đặc, đun nóng',
    phenomenon: 'Mùi hăng của acid butyric biến mất, thay bằng hương dứa chín thơm mát.',
    application: 'Tạo hương trái cây tổng hợp trong nước giải khát và thực phẩm.',
    reagents: ['BUTYRIC_ACID', 'C2H5OH', 'H2SO4'],
    quizzes: [
      {
        id: 'q_but_1',
        question: 'Ethyl butyrate được tổng hợp từ cặp chất nào?',
        options: [
          'Acid axetic và etanol',
          'Acid butyric và etanol',
          'Acid axetic và ancol benzylic',
          'Acid oleic và glycerol',
        ],
        correctIndex: 1,
        explanation: 'C₃H₇COOH (acid butyric) + C₂H₅OH (etanol) tạo ethyl butyrate có mùi dứa chín.',
      },
    ],
  },
  {
    reactionId: 'benzyl_acetate_synthesis',
    category: 'fragrant',
    experimentId: 'fragrant_esters',
    title: 'Tổng hợp Benzyl acetate (Hương hoa nhài)',
    equation: 'CH₃COOH + C₆H₅CH₂OH ⇌ CH₃COOCH₂C₆H₅ + H₂O',
    condition: 'H₂SO₄ đặc, đun nóng',
    phenomenon: 'Tạo lớp ester thơm nhẹ, tỏa mùi hoa nhài dịu ngọt.',
    application: 'Thành phần phổ biến trong nước hoa, xà phòng thơm và mỹ phẩm.',
    reagents: ['CH3COOH', 'BENZYL_OH', 'H2SO4'],
    quizzes: [
      {
        id: 'q_ben_1',
        question: 'Ester có mùi hoa nhài là:',
        options: [
          'Benzyl acetate',
          'Isoamyl acetate',
          'Ethyl acetate',
          'Ethyl propionate',
        ],
        correctIndex: 0,
        explanation: 'Benzyl acetate (CH₃COOCH₂C₆H₅) là ester đặc trưng tạo mùi hoa nhài.',
      },
    ],
  },
  {
    reactionId: 'acid_hydrolysis',
    category: 'ester',
    experimentId: 'acid_hydrolysis',
    title: 'Thủy phân ester (môi trường axit)',
    equation: 'CH₃COOC₂H₅ + H₂O ⇌ CH₃COOH + C₂H₅OH',
    condition: 'H₂SO₄ loãng/đặc làm xúc tác, t°',
    phenomenon: 'Ban đầu tách 2 lớp; khi đun lâu, lớp ester thu hẹp dần nhưng không biến mất hoàn toàn.',
    application: 'Hiểu bản chất cân bằng hóa học thuận nghịch của ester.',
    reagents: ['CH3COOC2H5', 'H2O', 'H2SO4'],
    quizzes: [
      {
        id: 'q_hyd_1',
        question: 'Đặc điểm của phản ứng thủy phân ester trong môi trường axit là:',
        options: [
          'Phản ứng một chiều hoàn toàn',
          'Phản ứng thuận nghịch',
          'Không cần đun nóng',
          'Tạo muối và ancol',
        ],
        correctIndex: 1,
        explanation: 'Thủy phân ester trong môi trường axit là phản ứng thuận nghịch (nghịch của ester hóa).',
      },
    ],
  },
  {
    reactionId: 'saponification',
    category: 'ester',
    experimentId: 'saponification',
    title: 'Xà phòng hóa ester (môi trường kiềm)',
    equation: 'CH₃COOC₂H₅ + NaOH → CH₃COONa + C₂H₅OH',
    condition: 'Đun nóng (một chiều hoàn toàn)',
    phenomenon: 'Lớp ester tan hết tạo dung dịch 1 lớp đồng nhất; phenolphthalein nhạt màu dần.',
    application: 'Nền tảng của phản ứng điều chế xà phòng công nghiệp.',
    reagents: ['CH3COOC2H5', 'NaOH', 'PHENOL'],
    quizzes: [
      {
        id: 'q_sap_1',
        question: 'Thủy phân hoàn toàn ethyl acetate trong dung dịch NaOH đun nóng thu được:',
        options: [
          'CH₃COOH và C₂H₅OH',
          'CH₃COONa và C₂H₅OH',
          'CH₃COONa và H₂O',
          'HCOONa và C₂H₅OH',
        ],
        correctIndex: 1,
        explanation: 'Phản ứng xảy ra một chiều hoàn toàn tạo muối natri axetat (CH₃COONa) và etanol.',
      },
    ],
  },
  {
    reactionId: 'lipid_saponification',
    category: 'lipid',
    experimentId: 'lipid_soap',
    title: 'Xà phòng hóa chất béo & tách xà phòng',
    equation: '(RCOO)₃C₃H₅ + 3NaOH → 3RCOONa + C₃H₅(OH)₃',
    condition: 'Đun nóng, khuấy đều; thêm NaCl bão hòa để tách lớp',
    phenomenon: 'Tạo nhũ tương bọt xà phòng; sau khi thêm NaCl bão hòa xuất hiện khối xà phòng rắn nổi trên lớp glycerol.',
    application: 'Sản xuất xà phòng bánh và thu hồi glycerol cho mỹ phẩm, dược phẩm.',
    reagents: ['TRIOLEIN', 'TRISTEARIN', 'NaOH', 'NACL'],
    quizzes: [
      {
        id: 'q_lip_1',
        question: 'Sản phẩm phụ luôn thu được khi xà phòng hóa bất kỳ chất béo nào là:',
        options: ['Etanol', 'Glycerol', 'Glucose', 'Ethylene glycol'],
        correctIndex: 1,
        explanation: 'Chất béo là triester của glycerol nên khi thủy phân luôn tạo ra glycerol C₃H₅(OH)₃.',
      },
    ],
  },
  {
    reactionId: 'bromine_addition',
    category: 'lipid',
    experimentId: 'bromine_test',
    title: 'Cộng Br₂ nhận biết chất béo không no',
    equation: '(C₁₇H₃₃COO)₃C₃H₅ + 3Br₂ → (C₁₇H₃₃Br₂COO)₃C₃H₅',
    condition: 'Nhiệt độ thường (lắc/khuấy)',
    phenomenon: 'Triolein và Trilinolein làm mất màu nâu đỏ của nước Brom; Tristearin (no) không làm mất màu.',
    application: 'Phân biệt nhanh dầu thực vật (chất béo không no) và mỡ động vật (no).',
    reagents: ['TRIOLEIN', 'TRILINOLEIN', 'TRISTEARIN', 'BR2'],
    quizzes: [
      {
        id: 'q_br_1',
        question: 'Chất nào sau đây KHÔNG làm mất màu dung dịch nước Brom?',
        options: ['Triolein', 'Trilinolein', 'Acid oleic', 'Tristearin'],
        correctIndex: 3,
        explanation: 'Tristearin là chất béo no (chỉ chứa liên kết đơn C–C) nên không tham gia phản ứng cộng Br₂.',
      },
    ],
  },
  {
    reactionId: 'fatty_acid_neutralization',
    category: 'fatty_acid',
    experimentId: 'fatty_acids',
    title: 'Trung hòa acid béo tạo xà phòng',
    equation: 'RCOOH + NaOH → RCOONa + H₂O',
    condition: 'Xảy ra ngay ở nhiệt độ thường',
    phenomenon: 'Tạo bọt xà phòng nhanh; thêm NaCl bão hòa tách lớp muối natri của acid béo nổi lên trên.',
    application: 'Sản xuất xà phòng trực tiếp từ acid béo tinh chế.',
    reagents: ['OLEIC_ACID', 'STEARIC_ACID', 'NaOH', 'NACL'],
    quizzes: [
      {
        id: 'q_fa_1',
        question: 'So với xà phòng hóa chất béo, phản ứng trung hòa acid béo với NaOH khác ở điểm nào?',
        options: [
          'Không tạo ra xà phòng',
          'Xảy ra dễ dàng ngay ở nhiệt độ thường và không tạo glycerol',
          'Cần xúc tác H₂SO₄ đặc',
          'Cần áp suất rất cao',
        ],
        correctIndex: 1,
        explanation: 'Acid béo có sẵn nhóm -COOH nên phản ứng axit-bazơ với NaOH xảy ra nhanh tạo muối xà phòng và nước (không tạo glycerol).',
      },
    ],
  },
  {
    reactionId: 'fatty_acid_esterification',
    category: 'fatty_acid',
    experimentId: 'fat_synthesis',
    title: 'Tổng hợp chất béo từ acid béo & glycerol',
    equation: '3RCOOH + C₃H₅(OH)₃ ⇌ (RCOO)₃C₃H₅ + 3H₂O',
    condition: 'H₂SO₄ đặc, đun nóng (thuận nghịch)',
    phenomenon: 'Lớp chất béo mới tạo thành nổi lên trên hỗn hợp glycerol và H₂SO₄.',
    application: 'Giải thích mối liên hệ giữa acid béo, glycerol và cấu trúc triester.',
    reagents: ['OLEIC_ACID', 'GLYCEROL', 'H2SO4'],
    quizzes: [
      {
        id: 'q_syn_1',
        question: 'Cần bao nhiêu mol acid oleic để phản ứng vừa đủ với 1 mol glycerol tạo triolein?',
        options: ['1 mol', '2 mol', '3 mol', '4 mol'],
        correctIndex: 2,
        explanation: 'Glycerol có 3 nhóm -OH nên cần 3 mol acid oleic để tạo thành 1 mol triolein.',
      },
    ],
  },
  {
    reactionId: 'hydrogenation',
    category: 'lipid',
    experimentId: 'hydrogenation',
    title: 'Hiđro hóa dầu lỏng thành mỡ rắn',
    equation: '(C₁₇H₃₃COO)₃C₃H₅ + 3H₂ → (C₁₇H₃₅COO)₃C₃H₅',
    condition: 'Xúc tác Ni, t° cao',
    phenomenon: 'Chất lỏng vàng óng (Triolein) đặc dần và chuyển sang rắn màu trắng ngà (Tristearin).',
    application: 'Sản xuất bơ thực vật (margarine), rút ngắn thời gian bảo quản chất béo.',
    reagents: ['TRIOLEIN', 'TRILINOLEIN', 'H2_CAT'],
    quizzes: [
      {
        id: 'q_h2_1',
        question: 'Hiđro hóa hoàn toàn Triolein (lỏng) với xúc tác Ni, t° thu được chất nào?',
        options: ['Tripalmitin', 'Tristearin (rắn)', 'Acid oleic', 'Glycerol'],
        correctIndex: 1,
        explanation: '3 liên kết đôi C=C trong gốc oleat cộng H₂ thành gốc stearat no, tạo tristearin rắn.',
      },
    ],
  },
];

export function getQuickFaqs(
  reaction: ReactionId,
  reagentIds: ReagentId[],
): QuickFaq[] {
  const has = (id: ReagentId) => reagentIds.includes(id);
  const faqs: QuickFaq[] = [];

  if (
    reaction === 'esterification' ||
    reaction === 'isoamyl_acetate_synthesis' ||
    reaction === 'ethyl_butyrate_synthesis' ||
    reaction === 'benzyl_acetate_synthesis' ||
    reaction === 'fatty_acid_esterification'
  ) {
    faqs.push({
      id: 'why_h2so4',
      question: 'Vì sao phải dùng H₂SO₄ đặc?',
      answer: 'H₂SO₄ đặc vừa cung cấp H⁺ làm chất xúc tác tăng tốc phản ứng, vừa hút nước sinh ra để kéo cân bằng sang phía tạo nhiều ester hơn.',
    });
    faqs.push({
      id: 'why_nacl_ester',
      question: 'Vì sao cho thêm NaCl bão hòa?',
      answer: 'Dung dịch NaCl bão hòa có khối lượng riêng lớn và làm giảm độ tan của ester trong nước, giúp lớp ester thơm nổi tách biệt rất rõ.',
    });
  } else if (reaction === 'lipid_saponification' || reaction === 'fatty_acid_neutralization') {
    faqs.push({
      id: 'why_nacl_soap',
      question: 'Vì sao phải cho NaCl bão hòa khi làm xà phòng?',
      answer: 'NaCl bão hòa làm giảm độ tan của muối xà phòng (RCOONa) và tăng tỉ trọng lớp dưới, đẩy khối xà phòng rắn nổi hẳn lên mặt trên.',
    });
    faqs.push({
      id: 'why_stir_heat',
      question: 'Vì sao cần đun nóng & khuấy đều?',
      answer: 'Chất béo không tan trong dung dịch NaOH nên cần khuấy để tăng diện tích tiếp xúc và đun nóng giúp phản ứng xà phòng hóa diễn ra nhanh.',
    });
  } else if (reaction === 'bromine_addition' || reaction === 'bromine_no_reaction' || reaction === 'fatty_acid_bromine_addition' || reaction === 'fatty_acid_bromine_no_reaction') {
    faqs.push({
      id: 'why_br2_decolor',
      question: 'Vì sao Triolein mất màu Br₂ còn Tristearin thì không?',
      answer: 'Triolein có 3 liên kết đôi C=C nên cộng hợp được Br₂ làm mất màu nâu đỏ; Tristearin mạch no (chỉ có liên kết đơn C–C) nên không phản ứng.',
    });
    faqs.push({
      id: 'why_linoleic_faster',
      question: 'Vì sao Trilinolein mất màu Br₂ nhanh hơn Triolein?',
      answer: 'Mỗi phân tử Trilinolein có tới 6 liên kết đôi C=C (gấp đôi Triolein) nên tốc độ cộng hợp Br₂ nhanh rõ rệt hơn.',
    });
  } else if (reaction === 'hydrogenation' || reaction === 'hydrogenation_no_reaction') {
    faqs.push({
      id: 'why_oil_solidifies',
      question: 'Vì sao dầu lỏng chuyển thành mỡ rắn khi cộng H₂?',
      answer: 'Liên kết đôi cis C=C làm mạch bị bẻ cong khó xếp khít; khi cộng H₂ thành liên kết đơn, mạch thẳng hơn nên xếp chặt và đông đặc ở nhiệt độ thường.',
    });
  } else if (reaction === 'saponification') {
    faqs.push({
      id: 'why_one_way',
      question: 'Vì sao xà phòng hóa là phản ứng một chiều?',
      answer: 'Axit sinh ra lập tức bị kiềm NaOH trung hòa thành muối RCOONa bền, không thể tác dụng ngược lại với ancol để tái tạo ester.',
    });
  } else {
    if (has('H2SO4')) {
      faqs.push({
        id: 'faq_h2so4',
        question: 'Vai trò của H₂SO₄ đặc trong Chương 1?',
        answer: 'Vừa là xúc tác cho phản ứng ester hóa và thủy phân axit, vừa hút nước để tăng hiệu suất tạo ester.',
      });
    }
    if (has('NACL')) {
      faqs.push({
        id: 'faq_nacl',
        question: 'Vì sao thường dùng NaCl bão hòa?',
        answer: 'Giúp tách lớp rõ hơn: đẩy ester nổi lên trên hoặc kết tinh tách khối xà phòng rắn nổi lên khỏi dung dịch glycerol.',
      });
    }
    if (faqs.length === 0) {
      faqs.push({
        id: 'faq_ester_smell',
        question: 'Vì sao các ester thường có mùi thơm dễ chịu?',
        answer: 'Phân tử ester không có liên kết hiđro giữa chúng nên dễ bay hơi, tạo mùi hoa quả chín như chuối (isoamyl acetate), dứa (ethyl butyrate), hoa nhài.',
      });
    }
  }

  return faqs;
}

export function createDefaultProgress(): LabProgressState {
  return {
    completedReactions: [],
    completedChallenges: [],
    correctQuizIds: [],
    journal: [],
    soundEnabled: true,
  };
}

export function loadProgressState(): LabProgressState {
  if (typeof window === 'undefined') return createDefaultProgress();
  try {
    const raw = window.localStorage.getItem(PROGRESS_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<LabProgressState>;
      return {
        completedReactions: Array.isArray(parsed.completedReactions) ? parsed.completedReactions : [],
        completedChallenges: Array.isArray(parsed.completedChallenges) ? parsed.completedChallenges : [],
        correctQuizIds: Array.isArray(parsed.correctQuizIds) ? parsed.correctQuizIds : [],
        journal: Array.isArray(parsed.journal) ? parsed.journal : [],
        soundEnabled: typeof parsed.soundEnabled === 'boolean' ? parsed.soundEnabled : true,
      };
    }
    const legacy = window.localStorage.getItem(LEGACY_STORAGE_KEY);
    if (legacy) {
      const arr = JSON.parse(legacy);
      if (Array.isArray(arr)) {
        return { ...createDefaultProgress(), completedReactions: arr };
      }
    }
  } catch {
    // ignore invalid storage data
  }
  return createDefaultProgress();
}

export function saveProgressState(state: LabProgressState) {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(PROGRESS_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // ignore storage quota errors
  }
}

export function computeTotalPoints(state: LabProgressState): number {
  const challengePts = CHALLENGES.filter((c) => state.completedChallenges.includes(c.id)).reduce(
    (sum, c) => sum + c.points,
    0,
  );
  const quizPts = state.correctQuizIds.length * 25;
  return challengePts + quizPts;
}

export function recordJournalEntry(
  prev: JournalEntry[],
  entry: Omit<JournalEntry, 'id' | 'timestamp'>,
  nowMs = Date.now(),
): JournalEntry[] {
  // Avoid duplicate consecutive logs for the exact same reaction within 20 seconds
  const latest = prev[0];
  if (latest && latest.reactionId === entry.reactionId && nowMs - latest.timestamp < 20_000) {
    return prev;
  }
  const nextItem: JournalEntry = {
    ...entry,
    id: `${entry.reactionId}_${nowMs}`,
    timestamp: nowMs,
  };
  return [nextItem, ...prev].slice(0, 40);
}
