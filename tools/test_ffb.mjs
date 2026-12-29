import { ForceFeedback, packReport } from '../src/ffb.js';
// a wheel base with a typical PID descriptor (two layouts: nested and flattened)
const P = (id) => (0x0f << 16) | id,
  it = (o) => ({
    isConstant: false,
    isArray: false,
    isRange: false,
    usages: [],
    logicalMinimum: 0,
    logicalMaximum: 255,
    reportSize: 8,
    reportCount: 1,
    ...o,
  });
const effectItems = [
  it({ usages: [P(0x22)], logicalMinimum: 1, logicalMaximum: 40 }),
  it({ isArray: true, usages: [0x26, 0x27, 0x30, 0x31].map(P), logicalMinimum: 1, logicalMaximum: 4 }),
  it({ usages: [P(0x50)], reportSize: 16, logicalMaximum: 32767 }),
  it({ usages: [P(0x54)], reportSize: 16, logicalMaximum: 32767 }),
  it({ usages: [P(0x51)], reportSize: 16, logicalMaximum: 32767 }),
  it({ usages: [P(0x52)] }),
  it({ usages: [P(0x53)] }),
  it({ usages: [0x10030, 0x10031], reportSize: 1, reportCount: 2, logicalMaximum: 1 }),
  it({ usages: [P(0x56)], reportSize: 1, logicalMaximum: 1 }),
  it({ isConstant: true, reportSize: 1, reportCount: 5 }),
  it({ usages: [0xa0001, 0xa0002], reportSize: 16, reportCount: 2, logicalMaximum: 35999 }),
];
const reps = {
  0x21: ['outputReports', 1, effectItems],
  0x73: [
    'outputReports',
    5,
    [it({ usages: [P(0x22)] }), it({ usages: [P(0x70)], reportSize: 16, logicalMinimum: -10000, logicalMaximum: 10000 })],
  ],
  0x77: [
    'outputReports',
    10,
    [
      it({ usages: [P(0x22)] }),
      it({ isArray: true, usages: [0x79, 0x7a, 0x7b].map(P), logicalMinimum: 1, logicalMaximum: 3 }),
      it({ usages: [P(0x7c)] }),
    ],
  ],
  0x95: [
    'outputReports',
    12,
    [it({ isArray: true, usages: [0x97, 0x98, 0x99, 0x9a, 0x9b, 0x9c].map(P), logicalMinimum: 1, logicalMaximum: 6 })],
  ],
  0x7d: ['outputReports', 13, [it({ usages: [P(0x7e)] })]],
  0xab: [
    'featureReports',
    17,
    [
      it({ isArray: true, usages: [0x26, 0x27, 0x30].map(P), logicalMinimum: 1, logicalMaximum: 3 }),
      it({ usages: [0x1003b], reportSize: 10, logicalMaximum: 511 }),
      it({ isConstant: true, reportSize: 6 }),
    ],
  ],
  0x89: [
    'featureReports',
    18,
    [
      it({ usages: [P(0x22)] }),
      it({ isArray: true, usages: [0x8c, 0x8d, 0x8e].map(P), logicalMinimum: 1, logicalMaximum: 3 }),
      it({ usages: [P(0xac)], reportSize: 16 }),
    ],
  ],
};
for (const mode of ['nested', 'flat']) {
  const kids = Object.entries(reps).map(([c, [k, id, items]]) => ({
      usagePage: 0x0f,
      usage: +c,
      children: [],
      outputReports: [],
      featureReports: [],
      [k]: [{ reportId: id, items }],
    })),
    top = { usagePage: 1, usage: 4, children: mode === 'nested' ? kids : [], outputReports: [], featureReports: [] };
  for (const [k, id, items] of Object.values(reps)) top[k].push({ reportId: id, items });
  const log = [],
    dev = {
      opened: false,
      collections: [top],
      productName: 'Test base',
      open: async () => {
        dev.opened = true;
      },
      sendReport: async (id, d) => log.push([id, Buffer.from(d).toString('hex')]),
      sendFeatureReport: async (id, d) => log.push(['F' + id, Buffer.from(d).toString('hex')]),
      receiveFeatureReport: async () => new DataView(Uint8Array.from([18, 3, 1, 0, 0]).buffer),
    };
  Object.defineProperty(globalThis, 'navigator', { value: { hid: { getDevices: async () => [dev] } }, configurable: true });
  const f = new ForceFeedback();
  console.log(mode, 'connected', await f.connect(false), 'block', f.idx);
  for (let i = 0; i < 3; i++) {
    f.send(-0.5, 0.05);
    await new Promise((r) => setTimeout(r, 1));
  }
  console.log(log.map((l) => l.join(':')).join('  '));
}
