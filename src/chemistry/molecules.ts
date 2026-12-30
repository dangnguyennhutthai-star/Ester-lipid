import type { ReagentId } from './data';

export type AtomElement = 'C' | 'H' | 'O' | 'Br' | 'Na' | 'Cl' | 'S' | 'Ni';
export type HighlightGroup = 'none' | 'ester' | 'acid' | 'alcohol' | 'double_bond';

export interface AtomNode {
  element: AtomElement;
  x: number;
  y: number;
  z: number;
  group?: HighlightGroup;
}

export interface BondEdge {
  from: number;
  to: number;
  order: 1 | 2;
  group?: HighlightGroup;
}

export interface MoleculeModelData {
  id: ReagentId;
  displayName: string;
  formula: string;
  structureNote: string;
  highlightLabel?: string;
  atoms: AtomNode[];
  bonds: BondEdge[];
}

export const ELEMENT_STYLE: Record<AtomElement, { color: string; radius: number; label: string }> = {
  C: { color: '#475569', radius: 0.34, label: 'Carbon (C)' },
  H: { color: '#e2e8f0', radius: 0.21, label: 'Hiđro (H)' },
  O: { color: '#ef4444', radius: 0.31, label: 'Oxi (O)' },
  Br: { color: '#b45309', radius: 0.42, label: 'Brom (Br)' },
  Na: { color: '#a855f7', radius: 0.40, label: 'Natri (Na)' },
  Cl: { color: '#22c55e', radius: 0.38, label: 'Clo (Cl)' },
  S: { color: '#eab308', radius: 0.39, label: 'Lưu huỳnh (S)' },
  Ni: { color: '#94a3b8', radius: 0.38, label: 'Niken (Ni)' },
};

const CH3COOH_MODEL: MoleculeModelData = {
  id: 'CH3COOH',
  displayName: 'Axit axetic',
  formula: 'CH₃COOH',
  structureNote: 'Chứa 1 nhóm cacboxyl (-COOH) gồm C=O và -OH.',
  highlightLabel: 'Nhóm -COOH',
  atoms: [
    { element: 'C', x: -1.1, y: 0, z: 0 },
    { element: 'C', x: 0.4, y: 0, z: 0, group: 'acid' },
    { element: 'O', x: 1.1, y: 1.1, z: 0, group: 'acid' },
    { element: 'O', x: 1.1, y: -1.1, z: 0, group: 'acid' },
    { element: 'H', x: 2.0, y: -0.9, z: 0, group: 'acid' },
    { element: 'H', x: -1.5, y: 0.9, z: 0.5 },
    { element: 'H', x: -1.5, y: -0.45, z: -0.8 },
    { element: 'H', x: -1.5, y: -0.45, z: 0.8 },
  ],
  bonds: [
    { from: 0, to: 1, order: 1 },
    { from: 1, to: 2, order: 2, group: 'acid' },
    { from: 1, to: 3, order: 1, group: 'acid' },
    { from: 3, to: 4, order: 1, group: 'acid' },
    { from: 0, to: 5, order: 1 },
    { from: 0, to: 6, order: 1 },
    { from: 0, to: 7, order: 1 },
  ],
};

function makeLinearChainMolecule(
  id: ReagentId,
  displayName: string,
  formula: string,
  structureNote: string,
  carbonCount: number,
  doubleBondIndices: number[], // bond between C[i] and C[i+1]
  endType: 'COOH' | 'OH' | 'ESTER_ACETATE',
  highlightLabel: string,
): MoleculeModelData {
  const atoms: AtomNode[] = [];
  const bonds: BondEdge[] = [];

  let x = -((carbonCount - 1) * 0.52);
  let y = 0;
  let bendAngle = 0;
  for (let i = 0; i < carbonCount; i++) {
    const isDb = doubleBondIndices.includes(i) || doubleBondIndices.includes(i - 1);
    atoms.push({
      element: 'C',
      x,
      y,
      z: (i % 2 === 0 ? 1 : -1) * 0.14,
      group: isDb ? 'double_bond' : undefined,
    });
    if (i > 0) {
      const db = doubleBondIndices.includes(i - 1);
      bonds.push({
        from: i - 1,
        to: i,
        order: db ? 2 : 1,
        group: db ? 'double_bond' : undefined,
      });
    }
    if (doubleBondIndices.includes(i)) {
      // Introduce visible cis bend at C=C so unsaturated fatty acids visibly kink!
      bendAngle += 0.62;
    }
    const step = 0.92;
    x += Math.cos(bendAngle) * step;
    y += Math.sin(bendAngle) * step + (i % 2 === 0 ? 0.34 : -0.34);
  }

  // Attach functional end group on last carbon
  const lastC = carbonCount - 1;
  const lc = atoms[lastC];
  if (endType === 'COOH') {
    const o1 = atoms.length;
    atoms.push({ element: 'O', x: lc.x + 0.65, y: lc.y + 0.85, z: 0.1, group: 'acid' });
    const o2 = atoms.length;
    atoms.push({ element: 'O', x: lc.x + 0.85, y: lc.y - 0.65, z: -0.1, group: 'acid' });
    const h = atoms.length;
    atoms.push({ element: 'H', x: lc.x + 1.55, y: lc.y - 0.4, z: -0.1, group: 'acid' });
    atoms[lastC].group = 'acid';
    bonds.push(
      { from: lastC, to: o1, order: 2, group: 'acid' },
      { from: lastC, to: o2, order: 1, group: 'acid' },
      { from: o2, to: h, order: 1, group: 'acid' },
    );
  } else if (endType === 'OH') {
    const o = atoms.length;
    atoms.push({ element: 'O', x: lc.x + 0.85, y: lc.y + 0.35, z: 0.1, group: 'alcohol' });
    const h = atoms.length;
    atoms.push({ element: 'H', x: lc.x + 1.48, y: lc.y + 0.05, z: 0.1, group: 'alcohol' });
    bonds.push(
      { from: lastC, to: o, order: 1, group: 'alcohol' },
      { from: o, to: h, order: 1, group: 'alcohol' },
    );
  }

  // Center coordinates cleanly
  const avgX = atoms.reduce((s, a) => s + a.x, 0) / atoms.length;
  const avgY = atoms.reduce((s, a) => s + a.y, 0) / atoms.length;
  for (const a of atoms) {
    a.x -= avgX;
    a.y -= avgY;
  }

  return { id, displayName, formula, structureNote, highlightLabel, atoms, bonds };
}

function makeTriglycerideModel(
  id: ReagentId,
  displayName: string,
  formula: string,
  structureNote: string,
  armCarbons: number,
  doubleBondAt: number | null,
): MoleculeModelData {
  const atoms: AtomNode[] = [];
  const bonds: BondEdge[] = [];

  // Glycerol backbone on the left (3 vertically stacked carbons)
  const backY = [1.45, 0, -1.45];
  for (let r = 0; r < 3; r++) {
    const cGly = atoms.length;
    atoms.push({ element: 'C', x: -3.2, y: backY[r], z: 0, group: 'ester' });
    if (r > 0) bonds.push({ from: cGly - (armCarbons + 2), to: cGly, order: 1 });

    // Ester bridge -O-C(=O)-
    const oBridge = atoms.length;
    atoms.push({ element: 'O', x: -2.2, y: backY[r], z: 0.1, group: 'ester' });
    const cCarb = atoms.length;
    atoms.push({ element: 'C', x: -1.15, y: backY[r], z: 0, group: 'ester' });
    const oDouble = atoms.length;
    atoms.push({ element: 'O', x: -0.95, y: backY[r] + 0.82, z: 0.45, group: 'ester' });
    bonds.push(
      { from: cGly, to: oBridge, order: 1, group: 'ester' },
      { from: oBridge, to: cCarb, order: 1, group: 'ester' },
      { from: cCarb, to: oDouble, order: 2, group: 'ester' },
    );

    // Build fatty acid acyl chain extending right
    let prev = cCarb;
    let cx = -0.15;
    let cy = backY[r];
    let bend = 0;
    for (let j = 0; j < armCarbons - 1; j++) {
      const isDb = doubleBondAt !== null && (j === doubleBondAt || j === doubleBondAt + 1);
      const idx = atoms.length;
      atoms.push({
        element: 'C',
        x: cx,
        y: cy,
        z: (j % 2 === 0 ? 1 : -1) * 0.15,
        group: isDb ? 'double_bond' : undefined,
      });
      const bondIsDb = doubleBondAt !== null && j === doubleBondAt + 1;
      bonds.push({
        from: prev,
        to: idx,
        order: bondIsDb ? 2 : 1,
        group: bondIsDb ? 'double_bond' : undefined,
      });
      if (doubleBondAt !== null && j === doubleBondAt) {
        bend += 0.36;
      }
      prev = idx;
      cx += Math.cos(bend) * 0.86;
      cy += Math.sin(bend) * 0.86 + (j % 2 === 0 ? 0.24 : -0.24);
    }
  }

  // Re-wire glycerol backbone carbons properly
  const glyIndices = atoms
    .map((a, i) => (a.x === -3.2 && a.element === 'C' ? i : -1))
    .filter((i) => i >= 0);
  const cleanBonds = bonds.filter((b) => !(b.from < 0));
  if (glyIndices.length === 3) {
    cleanBonds.push(
      { from: glyIndices[0], to: glyIndices[1], order: 1 },
      { from: glyIndices[1], to: glyIndices[2], order: 1 },
    );
  }

  const avgX = atoms.reduce((s, a) => s + a.x, 0) / atoms.length;
  const avgY = atoms.reduce((s, a) => s + a.y, 0) / atoms.length;
  for (const a of atoms) {
    a.x -= avgX;
    a.y -= avgY;
  }

  return {
    id,
    displayName,
    formula,
    structureNote,
    highlightLabel: doubleBondAt !== null ? 'Nhóm -COO- & nối đôi C=C' : '3 nhóm ester -COO-',
    atoms,
    bonds: cleanBonds,
  };
}

export const MOLECULE_MODELS: Record<ReagentId, MoleculeModelData> = {
  CH3COOH: CH3COOH_MODEL,
  C2H5OH: makeLinearChainMolecule(
    'C2H5OH',
    'Ancol etylic (Etanol)',
    'C₂H₅OH',
    'Ancol no, đơn chức với 1 nhóm hiđroxyl (-OH) phân cực tan tốt trong nước.',
    2,
    [],
    'OH',
    'Nhóm -OH',
  ),
  CH3COOC2H5: {
    id: 'CH3COOC2H5',
    displayName: 'Etyl axetat',
    formula: 'CH₃COOC₂H₅',
    structureNote: 'Nhóm chức ester -COO- không tạo liên kết hiđro nên nhẹ hơn nước, dễ bay hơi.',
    highlightLabel: 'Nhóm ester -COO-',
    atoms: [
      { element: 'C', x: -2.2, y: 0.1, z: 0 },
      { element: 'C', x: -0.9, y: 0.1, z: 0, group: 'ester' },
      { element: 'O', x: -0.5, y: 1.25, z: 0.2, group: 'ester' },
      { element: 'O', x: 0.1, y: -0.75, z: -0.1, group: 'ester' },
      { element: 'C', x: 1.4, y: -0.5, z: 0, group: 'ester' },
      { element: 'C', x: 2.35, y: 0.45, z: 0.1 },
    ],
    bonds: [
      { from: 0, to: 1, order: 1 },
      { from: 1, to: 2, order: 2, group: 'ester' },
      { from: 1, to: 3, order: 1, group: 'ester' },
      { from: 3, to: 4, order: 1, group: 'ester' },
      { from: 4, to: 5, order: 1 },
    ],
  },
  H2SO4: {
    id: 'H2SO4',
    displayName: 'Axit sunfuric đặc',
    formula: 'H₂SO₄',
    structureNote: 'Cấu trúc tứ diện quanh nguyên tử lưu huỳnh (S), tính háo nước và xúc tác H⁺ cực mạnh.',
    highlightLabel: 'Nhóm axit',
    atoms: [
      { element: 'S', x: 0, y: 0, z: 0, group: 'acid' },
      { element: 'O', x: 0, y: 1.2, z: 0.6, group: 'acid' },
      { element: 'O', x: 0, y: 1.2, z: -0.6, group: 'acid' },
      { element: 'O', x: -1.15, y: -0.75, z: 0, group: 'acid' },
      { element: 'O', x: 1.15, y: -0.75, z: 0, group: 'acid' },
      { element: 'H', x: -1.85, y: -0.35, z: 0.3 },
      { element: 'H', x: 1.85, y: -0.35, z: -0.3 },
    ],
    bonds: [
      { from: 0, to: 1, order: 2, group: 'acid' },
      { from: 0, to: 2, order: 2, group: 'acid' },
      { from: 0, to: 3, order: 1, group: 'acid' },
      { from: 0, to: 4, order: 1, group: 'acid' },
      { from: 3, to: 5, order: 1 },
      { from: 4, to: 6, order: 1 },
    ],
  },
  H2O: {
    id: 'H2O',
    displayName: 'Nước cất',
    formula: 'H₂O',
    structureNote: 'Cấu trúc góc 104.5°, phân cực mạnh nên hòa tan tốt muối và ancol ngắn.',
    atoms: [
      { element: 'O', x: 0, y: 0.35, z: 0, group: 'alcohol' },
      { element: 'H', x: -0.9, y: -0.35, z: 0 },
      { element: 'H', x: 0.9, y: -0.35, z: 0 },
    ],
    bonds: [
      { from: 0, to: 1, order: 1 },
      { from: 0, to: 2, order: 1 },
    ],
  },
  NaOH: {
    id: 'NaOH',
    displayName: 'Natri hiđroxit',
    formula: 'NaOH',
    structureNote: 'Hợp chất ion phân ly hoàn toàn cho ion OH⁻ gây phản ứng xà phòng hóa một chiều.',
    highlightLabel: 'Ion OH⁻',
    atoms: [
      { element: 'Na', x: -1.1, y: 0, z: 0 },
      { element: 'O', x: 0.35, y: 0, z: 0, group: 'alcohol' },
      { element: 'H', x: 1.25, y: 0.35, z: 0, group: 'alcohol' },
    ],
    bonds: [
      { from: 0, to: 1, order: 1 },
      { from: 1, to: 2, order: 1, group: 'alcohol' },
    ],
  },
  NACL: {
    id: 'NACL',
    displayName: 'Natri clorua bão hòa',
    formula: 'NaCl',
    structureNote: 'Cặp ion Na⁺ và Cl⁻ làm tăng tỉ trọng nước, đẩy ester và kết tinh xà phòng nổi lên trên.',
    atoms: [
      { element: 'Na', x: -0.9, y: 0, z: 0 },
      { element: 'Cl', x: 0.9, y: 0, z: 0 },
    ],
    bonds: [{ from: 0, to: 1, order: 1 }],
  },
  GLYCEROL: {
    id: 'GLYCEROL',
    displayName: 'Glycerol',
    formula: 'C₃H₅(OH)₃',
    structureNote: 'Ancol 3 chức có 3 nhóm -OH liền kề, là "xương sống" của mọi phân tử chất béo.',
    highlightLabel: '3 nhóm -OH',
    atoms: [
      { element: 'C', x: -1.35, y: 0.25, z: 0 },
      { element: 'C', x: 0, y: -0.25, z: 0.2 },
      { element: 'C', x: 1.35, y: 0.25, z: 0 },
      { element: 'O', x: -1.8, y: 1.3, z: 0.2, group: 'alcohol' },
      { element: 'O', x: 0, y: -1.38, z: -0.1, group: 'alcohol' },
      { element: 'O', x: 1.8, y: 1.3, z: -0.2, group: 'alcohol' },
      { element: 'H', x: -2.55, y: 1.2, z: 0.2, group: 'alcohol' },
      { element: 'H', x: 0.72, y: -1.65, z: -0.1, group: 'alcohol' },
      { element: 'H', x: 2.55, y: 1.2, z: -0.2, group: 'alcohol' },
    ],
    bonds: [
      { from: 0, to: 1, order: 1 },
      { from: 1, to: 2, order: 1 },
      { from: 0, to: 3, order: 1, group: 'alcohol' },
      { from: 1, to: 4, order: 1, group: 'alcohol' },
      { from: 2, to: 5, order: 1, group: 'alcohol' },
      { from: 3, to: 6, order: 1, group: 'alcohol' },
      { from: 4, to: 7, order: 1, group: 'alcohol' },
      { from: 5, to: 8, order: 1, group: 'alcohol' },
    ],
  },
  H2_CAT: {
    id: 'H2_CAT',
    displayName: 'Khí Hiđro + xúc tác Ni',
    formula: 'H₂ / Ni',
    structureNote: 'Hai nguyên tử H gắn lên bề mặt xúc tác Niken (Ni) để cộng vào nối đôi C=C.',
    highlightLabel: 'Phân tử H₂',
    atoms: [
      { element: 'H', x: -0.55, y: 0.75, z: 0, group: 'double_bond' },
      { element: 'H', x: 0.55, y: 0.75, z: 0, group: 'double_bond' },
      { element: 'Ni', x: -0.8, y: -0.65, z: 0 },
      { element: 'Ni', x: 0, y: -0.65, z: 0 },
      { element: 'Ni', x: 0.8, y: -0.65, z: 0 },
    ],
    bonds: [{ from: 0, to: 1, order: 1, group: 'double_bond' }],
  },
  BR2: {
    id: 'BR2',
    displayName: 'Nước Brom',
    formula: 'Br₂',
    structureNote: 'Phân tử Br₂ màu nâu đỏ cộng mở vào liên kết đôi C=C làm mất màu dung dịch.',
    highlightLabel: 'Phân tử Br₂',
    atoms: [
      { element: 'Br', x: -0.95, y: 0, z: 0, group: 'double_bond' },
      { element: 'Br', x: 0.95, y: 0, z: 0, group: 'double_bond' },
    ],
    bonds: [{ from: 0, to: 1, order: 1, group: 'double_bond' }],
  },
  PHENOL: {
    id: 'PHENOL',
    displayName: 'Phenolphthalein',
    formula: 'C₂₀H₁₄O₄',
    structureNote: 'Chất chỉ thị chuyển hồng trong môi trường kiềm (NaOH) và nhạt màu khi kiềm hết.',
    highlightLabel: 'Vòng thơm',
    atoms: [
      { element: 'C', x: 0, y: 0, z: 0 },
      { element: 'C', x: -1.1, y: 0.9, z: 0 },
      { element: 'C', x: 1.1, y: 0.9, z: 0 },
      { element: 'C', x: 0, y: -1.2, z: 0.2 },
      { element: 'O', x: -1.8, y: 1.75, z: 0, group: 'alcohol' },
      { element: 'O', x: 1.8, y: 1.75, z: 0, group: 'alcohol' },
      { element: 'O', x: 0.95, y: -1.85, z: 0.2, group: 'ester' },
      { element: 'O', x: -0.95, y: -1.85, z: 0.2, group: 'ester' },
    ],
    bonds: [
      { from: 0, to: 1, order: 1 },
      { from: 0, to: 2, order: 1 },
      { from: 0, to: 3, order: 1 },
      { from: 1, to: 4, order: 1, group: 'alcohol' },
      { from: 2, to: 5, order: 1, group: 'alcohol' },
      { from: 3, to: 6, order: 2, group: 'ester' },
      { from: 3, to: 7, order: 1, group: 'ester' },
    ],
  },
  ISOAMYL_OH: makeLinearChainMolecule(
    'ISOAMYL_OH',
    'Ancol isoamylic',
    'C₅H₁₁OH',
    'Mạch cacbon phân nhánh gắn nhóm -OH; khi ester hóa với CH₃COOH cho mùi chuối chín.',
    5,
    [],
    'OH',
    'Nhóm -OH',
  ),
  BUTYRIC_ACID: makeLinearChainMolecule(
    'BUTYRIC_ACID',
    'Acid butyric',
    'C₃H₇COOH',
    'Axit mạch ngắn 4C mùi bơ ôi nồng; phản ứng với etanol tạo ethyl butyrate mùi dứa chín.',
    4,
    [],
    'COOH',
    'Nhóm -COOH',
  ),
  BENZYL_OH: {
    id: 'BENZYL_OH',
    displayName: 'Ancol benzylic',
    formula: 'C₆H₅CH₂OH',
    structureNote: 'Gồm vòng benzen gắn nhóm -CH₂OH; ester hóa với CH₃COOH tạo benzyl acetate mùi hoa nhài.',
    highlightLabel: 'Nhóm -OH',
    atoms: [
      { element: 'C', x: -2.1, y: 0.65, z: 0 },
      { element: 'C', x: -2.1, y: -0.65, z: 0 },
      { element: 'C', x: -0.95, y: -1.3, z: 0 },
      { element: 'C', x: 0.2, y: -0.65, z: 0 },
      { element: 'C', x: 0.2, y: 0.65, z: 0 },
      { element: 'C', x: -0.95, y: 1.3, z: 0 },
      { element: 'C', x: 1.45, y: 0, z: 0 },
      { element: 'O', x: 2.35, y: 0.65, z: 0.1, group: 'alcohol' },
      { element: 'H', x: 3.05, y: 0.35, z: 0.1, group: 'alcohol' },
    ],
    bonds: [
      { from: 0, to: 1, order: 2 },
      { from: 1, to: 2, order: 1 },
      { from: 2, to: 3, order: 2 },
      { from: 3, to: 4, order: 1 },
      { from: 4, to: 5, order: 2 },
      { from: 5, to: 0, order: 1 },
      { from: 4, to: 6, order: 1 },
      { from: 6, to: 7, order: 1, group: 'alcohol' },
      { from: 7, to: 8, order: 1, group: 'alcohol' },
    ],
  },
  OLEIC_ACID: makeLinearChainMolecule(
    'OLEIC_ACID',
    'Acid oleic (Omega-9)',
    'C₁₇H₃₃COOH',
    'Mô hình đại diện hiển thị rõ 1 liên kết đôi cis C=C làm mạch bị bẻ cong → ở trạng thái lỏng và làm mất màu Br₂.',
    8,
    [3],
    'COOH',
    '1 nối đôi C=C & -COOH',
  ),
  LINOLEIC_ACID: makeLinearChainMolecule(
    'LINOLEIC_ACID',
    'Acid linoleic (Omega-6)',
    'C₁₇H₃₁COOH',
    'Mô hình đại diện có 2 liên kết đôi cis C=C → mất màu nước Brom nhanh hơn acid oleic.',
    9,
    [2, 5],
    'COOH',
    '2 nối đôi C=C & -COOH',
  ),
  STEARIC_ACID: makeLinearChainMolecule(
    'STEARIC_ACID',
    'Acid stearic (no)',
    'C₁₇H₃₅COOH',
    'Mạch cacbon bão hòa thẳng (0 liên kết đôi C=C) xếp khít nhau nên là chất rắn sáp và không làm mất màu Br₂.',
    8,
    [],
    'COOH',
    'Nhóm -COOH (0 C=C)',
  ),
  PALMITIC_ACID: makeLinearChainMolecule(
    'PALMITIC_ACID',
    'Acid panmitic (no)',
    'C₁₅H₃₁COOH',
    'Acid béo no mạch 16C thẳng đều, tồn tại ở trạng thái rắn trắng kem.',
    7,
    [],
    'COOH',
    'Nhóm -COOH (0 C=C)',
  ),
  TRIOLEIN: makeTriglycerideModel(
    'TRIOLEIN',
    'Triolein (chất béo không no)',
    '(C₁₇H₃₃COO)₃C₃H₅',
    'Khung glycerol gắn 3 gốc acid béo chứa nối đôi cis C=C (mô hình đại diện), làm mất màu Br₂ và cộng H₂ tạo tristearin rắn.',
    6,
    2,
  ),
  TRILINOLEIN: makeTriglycerideModel(
    'TRILINOLEIN',
    'Trilinolein (6 C=C)',
    '(C₁₇H₃₁COO)₃C₃H₅',
    'Mỗi gốc chứa 2 nối đôi C=C (tổng cộng 6 liên kết đôi/phân tử), phản ứng với Br₂ cực nhanh.',
    7,
    1,
  ),
  TRISTEARIN: makeTriglycerideModel(
    'TRISTEARIN',
    'Tristearin (chất béo no)',
    '(C₁₇H₃₅COO)₃C₃H₅',
    '3 nhánh acid béo no hoàn toàn thẳng đều, xếp chặt nên tồn tại dạng rắn và không cộng Br₂.',
    6,
    null,
  ),
  TRIPALMITIN: makeTriglycerideModel(
    'TRIPALMITIN',
    'Tripalmitin (chất béo no)',
    '(C₁₅H₃₁COO)₃C₃H₅',
    'Chất béo no từ dầu cọ/mỡ động vật, chỉ có liên kết đơn C–C trong mạch hiđrocacbon.',
    5,
    null,
  ),
  TRIBUTYRIN: makeTriglycerideModel(
    'TRIBUTYRIN',
    'Tributyrin (bơ sữa)',
    '(C₃H₇COO)₃C₃H₅',
    'Chất béo no mạch ngắn đặc trưng trong bơ sữa, mềm và dễ thủy phân.',
    3,
    null,
  ),
  TRIARACHIDIN: makeTriglycerideModel(
    'TRIARACHIDIN',
    'Triarachidin (no mạch dài)',
    '(C₁₉H₃₉COO)₃C₃H₅',
    'Chất béo no mạch rất dài (20C/gốc), tồn tại ở dạng rắn cứng.',
    7,
    null,
  ),
};
