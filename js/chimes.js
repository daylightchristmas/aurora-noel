// 极光圣诞树 · 内置旋律合成器（原创）
// 用 Web Audio 现场合成八音盒音色，播放 config.js 中的原创小调：不需要任何音频文件，
// 不发起网络请求；纯享链接只携带曲目 id（bgm=snowfall / waltz / sleigh）。
// 自动播放策略：AudioContext 必须在用户手势里创建或 resume，调用方在点击 / 首次触碰时调用 play()。

import { BGM_TRACKS } from './config.js';

const NOTE_BASE = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };

/** 音名 → MIDI 编号（如 'C4' → 60，'F#5' → 78，'Bb3' → 58）；非法返回 null */
export function noteToMidi(name) {
  const m = /^([A-G])([#b]?)(-?\d)$/.exec(String(name || '').trim());
  if (!m) return null;
  const semi = NOTE_BASE[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0);
  return (Number(m[3]) + 1) * 12 + semi;
}

function midiToFreq(m) {
  return 440 * Math.pow(2, (m - 69) / 12);
}

/** 把曲目数据展开成按时间排序的事件表，并计算一次循环的总时长 */
export function buildTimeline(track) {
  const beat = 60 / track.bpm;
  const events = [];
  let beatCursor = 0;
  for (const [note, beats] of track.lead) {
    const midi = note ? noteToMidi(note) : null;
    if (midi != null) events.push({ type: 'lead', t: beatCursor * beat, midi, beats });
    beatCursor += beats;
  }
  const bars = track.chords.length;
  track.chords.forEach((bar, i) => {
    const barStart = i * track.beatsPerBar * beat;
    const span = (track.beatsPerBar * beat) / bar.length;
    bar.forEach((chord, j) => {
      const midis = chord.map(noteToMidi).filter((n) => n != null);
      if (midis.length) events.push({ type: 'pad', t: barStart + j * span, midis, dur: span });
    });
  });
  if (track.jingle) {
    const steps = track.beatsPerBar * 2; // 八分音符一步
    for (let i = 0; i < bars; i++) {
      for (let s = 0; s < steps; s++) {
        events.push({
          type: 'jingle',
          t: (i * track.beatsPerBar + s * 0.5) * beat,
          gain: s % 2 === 0 ? 1 : 0.45,
        });
      }
    }
  }
  events.sort((a, b) => a.t - b.t);
  const bodyBeats = Math.max(bars * track.beatsPerBar, beatCursor);
  // 末尾留半小节呼吸，再循环
  const loopSeconds = (bodyBeats + track.beatsPerBar * 0.5) * beat;
  return { events, loopSeconds };
}

// 简单洗牌式缓存，避免重复构建
const timelineCache = new Map();
function timelineFor(track) {
  let tl = timelineCache.get(track.id);
  if (!tl) {
    tl = buildTimeline(track);
    timelineCache.set(track.id, tl);
  }
  return tl;
}

const clamp01 = (v) => Math.min(1, Math.max(0, v));

// 总线上的一级增益补偿：合成音整体偏轻，乘上这个系数让手机外放也听得清（压缩器会兜住峰值）
const MASTER_TRIM = 1.45;

export class ChimePlayer {
  /**
   * @param {{ volume?: number, onStateChange?: (state: 'playing'|'paused'|'stopped') => void, onError?: (err: Error) => void }} [opts]
   */
  constructor({ volume = 0.6, onStateChange = () => {}, onError = () => {} } = {}) {
    this.volume = clamp01(volume);
    this.onStateChange = onStateChange;
    this.onError = onError;
    this.ctx = null;
    this.master = null;
    this.dry = null;
    this.wet = null;
    this.padBus = null;
    this.noiseBuffer = null;
    this._out = null;
    this._events = [];
    this._loopSeconds = 0;
    this._loopStart = 0;
    this._index = 0;
    this._timer = 0;
    this._trackId = '';
    this._playing = false;
  }

  get supported() {
    return typeof window !== 'undefined' && !!(window.AudioContext || window.webkitAudioContext);
  }

  get playing() {
    return this._playing;
  }

  get trackId() {
    return this._trackId;
  }

  /** 首次调用时创建 AudioContext 与效果链；必须在用户手势内触发，浏览器才允许发声 */
  _ensure() {
    if (this.ctx) return true;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    const ctx = new AC();
    this.ctx = ctx;

    const master = ctx.createGain();
    master.gain.value = this.volume * MASTER_TRIM;
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -16;
    comp.knee.value = 22;
    comp.ratio.value = 3;
    comp.attack.value = 0.006;
    comp.release.value = 0.24;
    master.connect(comp);
    comp.connect(ctx.destination);
    this.master = master;

    // 干声总线
    const dry = ctx.createGain();
    dry.gain.value = 1;
    dry.connect(master);
    this.dry = dry;

    // 混响：程序生成的指数衰减噪声脉冲响应（约 2.1 秒）
    const wet = ctx.createGain();
    wet.gain.value = 0.9;
    const convolver = ctx.createConvolver();
    convolver.buffer = this._makeImpulse(ctx, 2.1, 2.4);
    wet.connect(convolver);
    convolver.connect(master);
    this.wet = wet;

    // 和弦垫音总线：低通滤掉高频，听感更柔和
    const padFilter = ctx.createBiquadFilter();
    padFilter.type = 'lowpass';
    padFilter.frequency.value = 1150;
    padFilter.Q.value = 0.5;
    padFilter.connect(dry);
    const padWet = ctx.createGain();
    padWet.gain.value = 0.55;
    padFilter.connect(padWet);
    padWet.connect(wet);
    this.padBus = padFilter;

    // 雪橇铃噪声缓冲
    const len = Math.floor(ctx.sampleRate * 0.6);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) {
      const white = Math.random() * 2 - 1;
      // 轻微高通，让白噪声更接近金属铃片
      last = white - last * 0.35;
      data[i] = last * 0.6;
    }
    this.noiseBuffer = buf;
    return true;
  }

  _makeImpulse(ctx, seconds, decay) {
    const rate = ctx.sampleRate;
    const len = Math.floor(rate * seconds);
    const buf = ctx.createBuffer(2, len, rate);
    for (let ch = 0; ch < 2; ch++) {
      const data = buf.getChannelData(ch);
      for (let i = 0; i < len; i++) {
        const x = i / len;
        const env = Math.pow(1 - x, decay) * (1 - Math.exp(-i / (rate * 0.012)));
        data[i] = (Math.random() * 2 - 1) * env * 0.5;
      }
    }
    return buf;
  }

  setVolume(v) {
    this.volume = clamp01(Number(v) || 0);
    if (this.master && this.ctx) {
      try {
        this.master.gain.setTargetAtTime(this.volume * MASTER_TRIM, this.ctx.currentTime, 0.03);
      } catch (err) { /* ignore */ }
    }
  }

  /** 若 AudioContext 因自动播放策略处于 suspended，在手势中再次 resume */
  async kick() {
    if (!this.ctx) return false;
    try {
      if (this.ctx.state === 'suspended') await this.ctx.resume();
      return this.ctx.state === 'running';
    } catch (err) {
      return false;
    }
  }

  /**
   * 播放指定内置旋律（循环）；重复调用会先停掉当前曲目
   * @param {string} trackId
   */
  async play(trackId) {
    const track = BGM_TRACKS[trackId];
    if (!track) throw new Error('未知的内置旋律：' + trackId);
    if (!this._ensure()) throw new Error('当前浏览器不支持 Web Audio');

    if (this._playing) this.pause({ silent: true });

    const ctx = this.ctx;
    try {
      if (ctx.state === 'suspended') await ctx.resume();
    } catch (err) { /* 自动播放被拦截时保持调度，等手势里 kick() */ }

    const tl = timelineFor(track);
    this._events = tl.events;
    this._loopSeconds = tl.loopSeconds;
    this._index = 0;
    this._trackId = track.id;
    this._loopStart = ctx.currentTime + 0.08;

    const out = ctx.createGain();
    out.gain.value = 1;
    out.connect(this.dry);
    out.connect(this.wet);
    this._out = out;

    this._playing = true;
    this.onStateChange('playing');

    clearInterval(this._timer);
    this._timer = setInterval(() => this._tick(), 55);
    this._tick();
    return true;
  }

  pause({ silent = false } = {}) {
    if (this._timer) { clearInterval(this._timer); this._timer = 0; }
    const was = this._playing;
    this._playing = false;
    const out = this._out;
    this._out = null;
    if (out && this.ctx) {
      try {
        const now = this.ctx.currentTime;
        out.gain.cancelScheduledValues(now);
        out.gain.setTargetAtTime(0, now, 0.025);
      } catch (err) { /* ignore */ }
      setTimeout(() => { try { out.disconnect(); } catch (err) { /* ignore */ } }, 260);
    }
    if (was && !silent) this.onStateChange('paused');
  }

  async toggle(trackId) {
    if (this._playing && this._trackId === trackId) {
      this.pause();
      return false;
    }
    await this.play(trackId);
    return true;
  }

  dispose() {
    this.pause({ silent: true });
    if (this.ctx) {
      try { this.ctx.close(); } catch (err) { /* ignore */ }
      this.ctx = null;
      this.master = null;
      this.dry = null;
      this.wet = null;
      this.padBus = null;
      this.noiseBuffer = null;
    }
  }

  _tick() {
    const ctx = this.ctx;
    const out = this._out;
    if (!ctx || !out || !this._playing || !this._events.length) return;
    const now = ctx.currentTime;
    const lookahead = 0.38;
    let guard = 0;
    while (guard++ < 48) {
      const ev = this._events[this._index];
      if (!ev) return;
      const when = this._loopStart + ev.t;
      if (when > now + lookahead) break;
      if (when >= now - 0.08) this._voice(ev, Math.max(when, now + 0.012), out);
      this._index++;
      if (this._index >= this._events.length) {
        this._index = 0;
        this._loopStart += this._loopSeconds;
      }
    }
  }

  _voice(ev, t, out) {
    const ctx = this.ctx;
    if (ev.type === 'lead') {
      const f = midiToFreq(ev.midi);
      const dur = Math.min(2.8, Math.max(0.85, 0.75 + ev.beats * 0.55));
      const g = ctx.createGain();
      g.connect(out);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.17, t + 0.008);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);

      const o1 = ctx.createOscillator();
      o1.type = 'sine';
      o1.frequency.setValueAtTime(f, t);
      const g1 = ctx.createGain();
      g1.gain.value = 1;
      o1.connect(g1); g1.connect(g);
      o1.start(t); o1.stop(t + dur + 0.05);

      // 八音盒的金属泛音：两倍频加一点失谐
      const o2 = ctx.createOscillator();
      o2.type = 'sine';
      o2.frequency.setValueAtTime(f * 2.004, t);
      const g2 = ctx.createGain();
      g2.gain.setValueAtTime(0, t);
      g2.gain.linearRampToValueAtTime(0.32, t + 0.006);
      g2.gain.exponentialRampToValueAtTime(0.001, t + Math.min(dur, 0.9));
      o2.connect(g2); g2.connect(g);
      o2.start(t); o2.stop(t + dur + 0.05);

      // 基频三角波让音头更柔
      const o3 = ctx.createOscillator();
      o3.type = 'triangle';
      o3.frequency.setValueAtTime(f, t);
      const g3 = ctx.createGain();
      g3.gain.value = 0.18;
      o3.connect(g3); g3.connect(g);
      o3.start(t); o3.stop(t + dur + 0.05);
      return;
    }

    if (ev.type === 'pad') {
      const dur = ev.dur;
      ev.midis.forEach((midi, idx) => {
        const f = midiToFreq(midi);
        const g = ctx.createGain();
        const peak = idx === 0 ? 0.05 : 0.036;
        g.gain.setValueAtTime(0.0001, t);
        g.gain.linearRampToValueAtTime(peak, t + Math.min(0.32, dur * 0.4));
        g.gain.setValueAtTime(peak, t + Math.max(0.32, dur - 0.22));
        g.gain.linearRampToValueAtTime(0.0001, t + dur + 0.18);
        g.connect(this.padBus);
        const o = ctx.createOscillator();
        o.type = 'sine';
        o.frequency.setValueAtTime(f, t);
        const o2 = ctx.createOscillator();
        o2.type = 'triangle';
        o2.frequency.setValueAtTime(f * 2, t);
        const g2 = ctx.createGain();
        g2.gain.value = 0.12;
        o.connect(g);
        o2.connect(g2); g2.connect(g);
        const end = t + dur + 0.24;
        o.start(t); o.stop(end);
        o2.start(t); o2.stop(end);
      });
      return;
    }

    if (ev.type === 'jingle' && this.noiseBuffer) {
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const hp = ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.setValueAtTime(4600, t);
      const g = ctx.createGain();
      const peak = 0.055 * (ev.gain || 1);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(peak, t + 0.006);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.2);
      src.connect(hp); hp.connect(g); g.connect(out);
      src.start(t, Math.random() * 0.3); src.stop(t + 0.24);
    }
  }
}
