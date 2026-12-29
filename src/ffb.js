// Force feedback for wheels that speak the standard USB PID protocol, over WebHID.
// Reads the wheel's own report descriptor, so it does not depend on one brand.
const PID = 0x0f,
  clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const u = (id, page = PID) => (page << 16) | id;
export function packReport(rep, val) {
  let bits = 0;
  for (const it of rep.items) bits += it.reportSize * it.reportCount;
  const out = new Uint8Array(Math.ceil(bits / 8));
  let pos = 0;
  const put = (v, n) => {
    let q = BigInt.asUintN(n, BigInt(Math.trunc(v)));
    for (let i = 0; i < n; i++) {
      if (q & 1n) out[pos >> 3] |= 1 << (pos & 7);
      q >>= 1n;
      pos++;
    }
  };
  for (const it of rep.items)
    for (let j = 0; j < it.reportCount; j++) {
      if (it.isConstant) {
        put(0, it.reportSize);
        continue;
      }
      const list = it.isRange ? null : it.usages || [];
      if (it.isArray) {
        const w = val({ array: true, usages: list || [], item: it }, j);
        let v = 0;
        if (w !== undefined) {
          const k = it.isRange ? w - it.usageMinimum : list.indexOf(w);
          if (k >= 0) v = it.logicalMinimum + k;
        }
        put(v, it.reportSize);
      } else {
        const us = it.isRange ? it.usageMinimum + j : list.length ? list[Math.min(j, list.length - 1)] : 0,
          v = val({ usage: us, item: it }, j);
        put(v === undefined ? 0 : v, it.reportSize);
      }
    }
  return out;
}
export class ForceFeedback {
  constructor() {
    this.ok = false;
    this.busy = false;
    this.status = 'off';
    this.level = 0;
    this.sent = 0;
  }
  static supported() {
    return typeof navigator !== 'undefined' && 'hid' in navigator;
  }
  async connect(ask) {
    let ds = await navigator.hid.getDevices();
    let d = ds.find((x) => this.find(x));
    if (!d && ask) {
      ds = await navigator.hid.requestDevice({
        filters: [{ usagePage: 1, usage: 4 }, { usagePage: 1, usage: 5 }, { usagePage: 1, usage: 8 }, { usagePage: PID }],
      });
      d = ds.find((x) => this.find(x));
      if (!d) {
        if (ds.length) throw new Error('That device does not offer standard force feedback.');
        throw new Error('No wheel was chosen.');
      }
    }
    if (!d) return false;
    if (!d.opened) await d.open();
    this.dev = d;
    this.R = this.find(d);
    await this.setup();
    this.ok = true;
    this.status = d.productName || 'Wheel';
    return true;
  }
  find(d) {
    const by = {},
      full = {};
    const walk = (c) => {
      for (const k of ['outputReports', 'featureReports'])
        for (const r of c[k] || []) {
          const id = k + r.reportId;
          if (!full[id] || full[id].items.length < r.items.length) full[id] = r;
          if (c.usagePage === PID && !(c.usage in by) && c.usage !== 1) by[c.usage] = id;
        }
      for (const x of c.children || []) walk(x);
    };
    for (const c of d.collections || []) walk(c);
    // some descriptors flatten the tree: recognise a report by a usage only it carries
    const sig = (need) =>
      Object.keys(full).find((id) => full[id].items.some((it) => (it.usages || []).includes(need > 0xffff ? need : u(need))));
    const get = (coll, need) => full[by[coll]] || full[sig(need)];
    const R = {
      effect: get(0x21, 0x50),
      force: get(0x73, 0x70),
      op: get(0x77, 0x79),
      ctrl: get(0x95, 0x97),
      gain: get(0x7d, 0x7e),
      create: get(0xab, 0x1003b),
      load: get(0x89, 0x8c),
    };
    return R.effect && R.force && R.op ? R : null;
  }
  async setup() {
    const D = this.dev,
      R = this.R,
      ctl = async (c) => {
        if (R.ctrl)
          await D.sendReport(
            R.ctrl.reportId,
            packReport(R.ctrl, (f, j) => (f.array ? (j === 0 ? u(c) : undefined) : f.usage === u(c) ? 1 : 0)),
          );
      };
    await ctl(0x9a);
    await new Promise((r) => setTimeout(r, 60));
    await ctl(0x97);
    if (R.gain)
      await D.sendReport(
        R.gain.reportId,
        packReport(R.gain, (f) => (f.usage === u(0x7e) ? f.item.logicalMaximum : 0)),
      );
    this.idx = 1;
    if (R.create) {
      try {
        await D.sendFeatureReport(
          R.create.reportId,
          packReport(R.create, (f, j) => (f.array ? (j === 0 ? u(0x26) : undefined) : 0)),
        );
        if (R.load) {
          const v = await D.receiveFeatureReport(R.load.reportId);
          let n = 0;
          for (const it of R.load.items) n += it.reportSize * it.reportCount;
          const o = v.byteLength > Math.ceil(n / 8) ? 1 : 0;
          const k = v.getUint8(o);
          if (k > 0 && k < 64) this.idx = k;
        }
      } catch (e) {}
    }
    await D.sendReport(
      R.effect.reportId,
      packReport(R.effect, (f, j) => {
        if (f.array) return f.usages.includes(u(0x26)) ? u(0x26) : undefined;
        const it = f.item,
          ones = 2 ** it.reportSize - 1;
        switch (f.usage) {
          case u(0x22):
            return this.idx;
          case u(0x50):
            return ones;
          case u(0x52):
            return it.logicalMaximum;
          case u(0x53):
            return ones;
          case u(0x56):
            return 1;
          case u(0x30, 1):
            return 1;
          case u(1, 10):
            return Math.round(it.logicalMinimum + (it.logicalMaximum - it.logicalMinimum) * 0.25);
          default:
            return 0;
        }
      }),
    );
    await this.write(0);
    await D.sendReport(
      R.op.reportId,
      packReport(R.op, (f) =>
        f.array ? (f.usages.includes(u(0x79)) ? u(0x79) : undefined) : f.usage === u(0x22) ? this.idx : f.usage === u(0x7c) ? 1 : 0,
      ),
    );
  }
  write(v) {
    const R = this.R.force;
    return this.dev.sendReport(
      R.reportId,
      packReport(R, (f) =>
        f.usage === u(0x22) ? this.idx : f.usage === u(0x70) ? Math.round(clamp(v, -1, 1) * f.item.logicalMaximum) : 0,
      ),
    );
  }
  // v in -1..1, already scaled by strength. Slew-limited so that nothing can snap the wheel round.
  send(v, dt) {
    if (!this.ok || this.busy) return;
    const m = 14 * dt;
    this.level += clamp(v - this.level, -m, m);
    this.busy = true;
    this.write(this.level).then(
      () => {
        this.busy = false;
        this.sent++;
      },
      () => {
        this.busy = false;
        this.fail = (this.fail || 0) + 1;
        if (this.fail > 20) {
          this.ok = false;
          this.status = 'lost';
        }
      },
    );
  }
  stop() {
    this.level = 0;
    if (this.ok) this.write(0).catch(() => {});
  }
}
