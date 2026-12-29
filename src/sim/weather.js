// Rain, standing water and a drying line.
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v),
  mix = (a, b, t) => a + (b - a) * t;
export const WEATHER = {
  clear: { name: 'Clear', cloud: 0.18, rain: 0, wind: 2 },
  cloudy: { name: 'Overcast', cloud: 0.85, rain: 0, wind: 4 },
  light: { name: 'Light rain', cloud: 0.92, rain: 0.3, wind: 4, start: 0.28 },
  heavy: { name: 'Heavy rain', cloud: 1, rain: 1, wind: 8, start: 1.15 },
  drying: { name: 'Drying track', cloud: 0.5, rain: 0, wind: 3, start: 0.55 },
  change: { name: 'Changeable', cloud: 0.6, rain: 0, wind: 5, dynamic: true },
};
export const TIMES = {
  morning: { name: 'Morning', air: 13, sun: 0.55, elev: 17, azim: 70 },
  midday: { name: 'Midday', air: 23, sun: 1, elev: 52, azim: 150 },
  evening: { name: 'Golden hour', air: 19, sun: 0.4, elev: 9, azim: 255 },
  night: { name: 'Night', air: 11, sun: 0, elev: -12, azim: 280 },
};
export class Weather {
  constructor(mode = 'clear', tod = 'midday', seed = 1) {
    this.mode = mode;
    this.tod = tod;
    this.def = WEATHER[mode];
    this.time = TIMES[tod];
    this.rnd = seed * 9301 + 49297;
    this.rain = this.def.rain;
    this.cloud = this.def.cloud;
    this.B = this.def.start || 0;
    this.Ln = this.B * (mode === 'drying' ? 0.7 : 0.82);
    this.tgRain = this.rain;
    this.tgCloud = this.cloud;
    this.next = this.def.dynamic ? 35 + this.r() * 40 : 1e9;
    this.t = 0;
    this.grip = 1;
    this.windDir = this.r() * 6.28;
    this.phase = 0;
    this.gust = 0;
    this.film = this.film.bind(this);
    this.update(0.001);
  }
  r() {
    this.rnd = (this.rnd * 1664525 + 1013904223) % 4294967296;
    return this.rnd / 4294967296;
  }
  update(dt) {
    this.t += dt;
    if (this.def.dynamic && this.t > this.next) {
      const wet = this.tgRain > 0.05;
      this.phase++;
      if (wet) {
        this.tgRain = this.r() < 0.3 ? clamp(this.tgRain + 0.4, 0, 1) : 0;
        this.tgCloud = this.tgRain > 0 ? 1 : 0.35 + this.r() * 0.35;
      } else {
        this.tgRain = 0.22 + this.r() * 0.7;
        this.tgCloud = 0.95;
      }
      this.next = this.t + 70 + this.r() * 130;
    }
    const k = 1 - Math.exp(-dt / 14);
    this.cloud += (this.tgCloud - this.cloud) * k * (this.def.dynamic ? 1 : 0);
    if (this.def.dynamic) {
      const ready = this.tgRain > this.rain ? clamp((this.cloud - 0.72) * 6, 0, 1) : 1;
      this.rain += (this.tgRain - this.rain) * (1 - Math.exp(-dt / 16)) * ready;
      if (this.rain < 0.004 && this.tgRain === 0) this.rain = 0;
    }
    const sun = this.time.sun * (1 - this.cloud * 0.8);
    this.tAir = this.time.air - this.rain * 4 - this.cloud * 1.5;
    this.tTrack = this.tAir + sun * 17 - Math.min(1, this.B * 2) * 4 + 1;
    const dry = 0.0011 * (0.7 + sun + this.def.wind * 0.05);
    this.B = Math.max(0, this.B + (this.rain * 0.0195 - 0.0125 * this.B - (this.B > 0 ? dry : 0)) * dt);
    this.Ln = clamp(this.Ln + (this.rain * 0.0195 - 0.0185 * this.Ln - (this.Ln > 0 ? dry * 2.1 : 0)) * dt, 0, this.B);
    this.wetness = clamp(this.B / 0.35, 0, 1);
    this.lineWet = clamp(this.Ln / 0.35, 0, 1);
    this.rho = (1.225 * 288) / (273 + this.tAir);
    this.gust += ((this.r() - 0.5) * 2 - this.gust) * Math.min(1, dt / 2);
    const w = this.def.wind * (1 + 0.35 * this.gust);
    this.windX = Math.cos(this.windDir) * w;
    this.windZ = Math.sin(this.windDir) * w;
  }
  // water film in mm at a point on the track
  film(s, lat, t) {
    if (this.B < 0.002) return 0;
    const i = Math.min(t.N - 1, Math.max(0, Math.round(s / t.ds))),
      d = (lat - t.lineLat[i]) / 1.7,
      w = Math.exp(-d * d);
    const f = this.B + (this.Ln - this.B) * w;
    return f * (1 + 1.9 * puddle(s, lat) * clamp((this.B - 0.12) * 3, 0, 1));
  }
}
// where water collects: shared with the road shader
export function puddle(s, lat) {
  const v =
    Math.sin(s * 0.061 + 1.7) * Math.sin(s * 0.0173 + lat * 0.21) +
    0.55 * Math.sin(s * 0.19 + lat * 0.83 + 0.6) * Math.sin(lat * 0.47 - s * 0.043);
  return clamp((v - 0.55) * 2.2, 0, 1);
}
