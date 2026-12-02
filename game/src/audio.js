// Audio: everything is synthesised with the Web Audio API, so the game
// ships no sound files. Engine hum follows speed, the skid is filtered
// noise, and the countdown, lap and finish cues are short beeps.

import { AUDIO } from './config.js';

export function makeAudio() {
  const audio = {
    ctx: null,
    engineOsc: null,
    engineGain: null,
    skidSource: null,
    skidGain: null,
    skidFilter: null,
    started: false,
  };
  return audio;
}

function ensureContext(audio) {
  if (audio.ctx) return audio.ctx;
  const Ctx = window.AudioContext || window.webkitAudioContext;
  if (!Ctx) return null;
  const ctx = new Ctx();
  audio.ctx = ctx;

  // Engine: two detuned sawtooths through a low-pass filter.
  audio.engineOsc = ctx.createOscillator();
  audio.engineOsc.type = 'sawtooth';
  audio.engineOsc.frequency.value = AUDIO.engineBaseHz;
  const engineOsc2 = ctx.createOscillator();
  engineOsc2.type = 'square';
  engineOsc2.frequency.value = AUDIO.engineBaseHz * 0.5;
  const engineFilter = ctx.createBiquadFilter();
  engineFilter.type = 'lowpass';
  engineFilter.frequency.value = 700;
  audio.engineGain = ctx.createGain();
  audio.engineGain.gain.value = 0;
  const engineGain2 = ctx.createGain();
  engineGain2.gain.value = 0.35;
  audio.engineOsc.connect(engineFilter);
  engineOsc2.connect(engineGain2);
  engineGain2.connect(engineFilter);
  engineFilter.connect(audio.engineGain);
  audio.engineGain.connect(ctx.destination);
  audio.engineOsc.start();
  engineOsc2.start();
  audio.engineOsc2 = engineOsc2;

  // Skid: looping white noise through a band-pass filter.
  const buffer = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  audio.skidSource = ctx.createBufferSource();
  audio.skidSource.buffer = buffer;
  audio.skidSource.loop = true;
  audio.skidFilter = ctx.createBiquadFilter();
  audio.skidFilter.type = 'bandpass';
  audio.skidFilter.frequency.value = 900;
  audio.skidGain = ctx.createGain();
  audio.skidGain.gain.value = 0;
  audio.skidSource.connect(audio.skidFilter);
  audio.skidFilter.connect(audio.skidGain);
  audio.skidGain.connect(ctx.destination);
  audio.skidSource.start();
  return ctx;
}

// Call from the first user gesture; browsers block audio before one.
export function unlockAudio(audio) {
  const ctx = ensureContext(audio);
  if (ctx && ctx.state === 'suspended') void ctx.resume();
  audio.started = true;
}

export function updateEngineSound(audio, speedRatio, drifting, offTrack, muted) {
  if (!audio.ctx || !audio.started) return;
  audio.muted = muted;
  const ctx = audio.ctx;
  if (ctx.state === 'suspended') return;
  const now = ctx.currentTime;
  const freq = AUDIO.engineBaseHz + (AUDIO.engineTopHz - AUDIO.engineBaseHz) * speedRatio;
  audio.engineOsc.frequency.setTargetAtTime(freq, now, 0.06);
  audio.engineOsc2.frequency.setTargetAtTime(freq * 0.5, now, 0.06);
  const engineLevel = muted ? 0 : 0.05 + speedRatio * 0.06;
  audio.engineGain.gain.setTargetAtTime(engineLevel, now, 0.1);
  const skidLevel = muted || !drifting ? 0 : 0.09;
  audio.skidGain.gain.setTargetAtTime(skidLevel, now, 0.08);
  void offTrack;
}

function beep(audio, freq, startIn, duration, volume) {
  if (!audio.ctx || !audio.started || audio.muted) return;
  const ctx = audio.ctx;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'sine';
  osc.frequency.value = freq;
  gain.gain.setValueAtTime(0, ctx.currentTime + startIn);
  gain.gain.linearRampToValueAtTime(volume, ctx.currentTime + startIn + 0.02);
  gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + startIn + duration);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(ctx.currentTime + startIn);
  osc.stop(ctx.currentTime + startIn + duration + 0.05);
}

export function playCountdownBeep(audio, isGo) {
  beep(audio, isGo ? 880 : 440, 0, isGo ? 0.5 : 0.18, 0.25);
}

export function playLapChime(audio) {
  beep(audio, 660, 0, 0.15, 0.2);
  beep(audio, 990, 0.12, 0.25, 0.2);
}

export function playFinishFanfare(audio) {
  const notes = [523, 659, 784, 1046];
  notes.forEach((freq, i) => beep(audio, freq, i * 0.14, 0.35, 0.22));
}
