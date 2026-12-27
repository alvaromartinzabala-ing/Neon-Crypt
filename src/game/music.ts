import { FloorNumber } from './types';

export type MusicTrackId =
  | 'title'
  | 'crypt_a'
  | 'crypt_b'
  | 'reactor'
  | 'void'
  | 'foundry'
  | 'cryo'
  | 'boss';

interface NoteStep {
  midi: number | null;
  len: number;
  vel?: number;
}

interface MusicSection {
  padChord: readonly number[];
  padChordB: readonly number[];
  bass: readonly (number | null)[];
  arp: readonly (number | null)[];
  lead: readonly NoteStep[];
  kickMask: readonly number[];
  snareMask: readonly number[];
  hatMask: readonly number[];
  filterHz: number;
}

interface TrackSpec {
  id: MusicTrackId;
  bpm: number;
  stepsPerBar: number;
  chordSplitStep: number;
  bassWave: OscillatorType;
  leadWave: OscillatorType;
  arpWave: OscillatorType;
  swing: number;
  tapeCents: number;
  sections: readonly [MusicSection, MusicSection, MusicSection, MusicSection];
  transitions: readonly (readonly number[])[];
}

export function midiToHz(midi: number): number {
  if (!Number.isFinite(midi)) return 440;
  const clamped = Math.max(24, Math.min(108, midi));
  return Number((440 * Math.pow(2, (clamped - 69) / 12)).toFixed(3));
}

export function selectTrackForContext(
  phase: 'title' | 'playing' | 'paused' | 'upgrade' | 'gameover' | 'victory',
  floorNumber: FloorNumber,
  isBossRoom: boolean,
  roomRotation = 0
): MusicTrackId | null {
  if (phase === 'title') return 'title';
  if (phase === 'gameover' || phase === 'victory') return null;
  if (isBossRoom) return 'boss';
  if (floorNumber === 2) return 'reactor';
  if (floorNumber === 3) return 'void';
  if (floorNumber === 4) return 'foundry';
  if (floorNumber === 5) return 'cryo';
  return Math.abs(Math.floor(roomRotation)) % 2 === 0 ? 'crypt_a' : 'crypt_b';
}

// Balatro-inspired hypnotic retro-lounge / dark-synth-jazz soundtrack:
// Warm detuned electric piano 9th/13th chords, 7/4 odd-meter swing, walking bass,
// brushed vinyl drums, and gliding tape-warbled melodies.
const TRACKS: Record<MusicTrackId, TrackSpec> = {
  title: {
    id: 'title',
    bpm: 112,
    stepsPerBar: 14,
    chordSplitStep: 8,
    bassWave: 'triangle',
    leadWave: 'sine',
    arpWave: 'triangle',
    swing: 0.14,
    tapeCents: 6,
    transitions: [[1, 2], [2, 3], [0, 3], [0, 1]],
    sections: [
      {
        padChord: [50, 53, 57, 60, 64],
        padChordB: [43, 53, 57, 59, 64],
        bass: [38, null, 45, null, 38, null, 41, null, 43, null, 47, null, 45, null],
        arp: [64, null, 69, null, 65, null, 72, null, 64, null, 69, null, 67, null],
        lead: [
          { midi: 74, len: 3, vel: 0.78 }, { midi: 76, len: 1, vel: 0.65 }, { midi: 72, len: 4, vel: 0.72 },
          { midi: 69, len: 4, vel: 0.76 }, { midi: 71, len: 2, vel: 0.66 },
        ],
        kickMask: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 0, 0],
        snareMask: [0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1, 0],
        hatMask: [1, 1, 1, 0, 1, 1, 1, 0, 1, 1, 1, 0, 1, 1],
        filterHz: 1450,
      },
      {
        padChord: [48, 52, 55, 59, 62],
        padChordB: [45, 55, 58, 61, 64],
        bass: [36, null, 43, null, 40, null, 43, null, 45, null, 49, null, 43, null],
        arp: [62, null, 67, null, 64, null, 71, null, 61, null, 64, null, 70, null],
        lead: [
          { midi: 71, len: 4, vel: 0.75 }, { midi: 74, len: 2, vel: 0.78 }, { midi: 72, len: 2, vel: 0.7 },
          { midi: 73, len: 4, vel: 0.8 }, { midi: 69, len: 2, vel: 0.65 },
        ],
        kickMask: [1, 0, 0, 0, 0, 0, 1, 0, 1, 0, 0, 0, 0, 0],
        snareMask: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 1, 0, 0],
        hatMask: [1, 0, 1, 1, 1, 0, 1, 0, 1, 0, 1, 1, 1, 0],
        filterHz: 1620,
      },
      {
        padChord: [46, 50, 53, 57, 60],
        padChordB: [40, 50, 53, 56, 62],
        bass: [34, null, 41, null, 38, null, 41, null, 40, null, 44, null, 40, null],
        arp: [60, null, 65, null, 62, null, 69, null, 62, null, 65, null, 68, null],
        lead: [
          { midi: 69, len: 4, vel: 0.74 }, { midi: 72, len: 4, vel: 0.76 },
          { midi: 68, len: 4, vel: 0.72 }, { midi: 65, len: 2, vel: 0.62 },
        ],
        kickMask: [1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 1, 0],
        snareMask: [0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0],
        hatMask: [1, 0, 0, 1, 0, 1, 1, 0, 1, 0, 0, 1, 0, 1],
        filterHz: 1220,
      },
      {
        padChord: [43, 50, 53, 58, 60],
        padChordB: [45, 53, 55, 61, 64],
        bass: [31, null, 38, null, 34, null, 41, null, 45, null, 43, null, 40, null],
        arp: [60, null, 65, null, 62, null, 69, null, 61, null, 65, null, 69, null],
        lead: [
          { midi: 74, len: 2, vel: 0.8 }, { midi: 77, len: 2, vel: 0.82 }, { midi: 72, len: 4, vel: 0.76 },
          { midi: 73, len: 3, vel: 0.78 }, { midi: 69, len: 3, vel: 0.72 },
        ],
        kickMask: [1, 0, 0, 1, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0],
        snareMask: [0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 1],
        hatMask: [1, 1, 1, 1, 1, 0, 1, 1, 1, 1, 1, 0, 1, 1],
        filterHz: 1850,
      },
    ],
  },
  crypt_a: {
    id: 'crypt_a',
    bpm: 124,
    stepsPerBar: 14,
    chordSplitStep: 8,
    bassWave: 'triangle',
    leadWave: 'triangle',
    arpWave: 'sine',
    swing: 0.12,
    tapeCents: 7,
    transitions: [[1, 2], [2, 3], [1, 3], [0, 1]],
    sections: [
      {
        padChord: [52, 55, 59, 62, 66],
        padChordB: [45, 55, 59, 61, 66],
        bass: [40, null, 47, 43, 40, null, 45, null, 45, null, 49, null, 43, null],
        arp: [66, null, 71, 67, 66, null, 74, null, 64, null, 69, 66, 67, null],
        lead: [
          { midi: 76, len: 3, vel: 0.8 }, { midi: 74, len: 1, vel: 0.68 }, { midi: 71, len: 4, vel: 0.78 },
          { midi: 73, len: 3, vel: 0.76 }, { midi: 71, len: 3, vel: 0.72 },
        ],
        kickMask: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0],
        snareMask: [0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1, 0],
        hatMask: [1, 0, 1, 1, 1, 0, 1, 1, 1, 0, 1, 1, 1, 0],
        filterHz: 1850,
      },
      {
        padChord: [48, 52, 55, 59, 62],
        padChordB: [42, 52, 57, 60, 64],
        bass: [36, null, 43, null, 40, null, 43, null, 42, null, 45, null, 40, null],
        arp: [64, 67, 71, null, 62, 67, 71, null, 60, 64, 69, null, 62, 66, null],
        lead: [
          { midi: 79, len: 3, vel: 0.82 }, { midi: 76, len: 1, vel: 0.7 }, { midi: 74, len: 4, vel: 0.76 },
          { midi: 72, len: 3, vel: 0.75 }, { midi: 74, len: 3, vel: 0.78 },
        ],
        kickMask: [1, 0, 0, 1, 1, 0, 0, 0, 1, 0, 0, 0, 0, 0],
        snareMask: [0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 1, 0, 1, 0],
        hatMask: [1, 1, 1, 0, 1, 1, 1, 0, 1, 1, 1, 0, 1, 1],
        filterHz: 2100,
      },
      {
        padChord: [45, 52, 55, 60, 62],
        padChordB: [47, 51, 57, 60, 63],
        bass: [33, null, null, 40, null, null, 38, null, 35, null, null, 42, null, null],
        arp: [64, null, null, 69, null, null, 67, null, 63, null, null, 69, null, null],
        lead: [
          { midi: 72, len: 6, vel: 0.68 }, { midi: 71, len: 4, vel: 0.7 }, { midi: 66, len: 4, vel: 0.65 },
        ],
        kickMask: [1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0],
        snareMask: [0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0],
        hatMask: [0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 1, 0],
        filterHz: 1180,
      },
      {
        padChord: [48, 52, 55, 59, 62],
        padChordB: [47, 51, 57, 62, 66],
        bass: [36, 40, 43, null, 36, null, 43, 47, 47, null, 42, 45, 47, null],
        arp: [71, 67, 64, 62, 71, 67, 64, null, 74, 69, 66, 63, 74, null],
        lead: [
          { midi: 76, len: 2, vel: 0.8 }, { midi: 79, len: 2, vel: 0.85 }, { midi: 78, len: 2, vel: 0.82 }, { midi: 74, len: 2, vel: 0.76 },
          { midi: 75, len: 3, vel: 0.82 }, { midi: 71, len: 3, vel: 0.76 },
        ],
        kickMask: [1, 0, 1, 0, 1, 0, 0, 0, 1, 0, 1, 0, 1, 0],
        snareMask: [0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1, 1],
        hatMask: [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1],
        filterHz: 2350,
      },
    ],
  },
  crypt_b: {
    id: 'crypt_b',
    bpm: 102,
    stepsPerBar: 16,
    chordSplitStep: 8,
    bassWave: 'triangle',
    leadWave: 'sine',
    arpWave: 'triangle',
    swing: 0.16,
    tapeCents: 8,
    transitions: [[1, 2], [0, 3], [3, 0], [1, 2]],
    sections: [
      {
        padChord: [53, 56, 60, 63, 67],
        padChordB: [46, 56, 60, 62, 67],
        bass: [41, null, 48, null, 44, null, 41, null, 46, null, 50, null, 48, null, 44, null],
        arp: [67, null, 72, null, 68, null, 75, null, 67, null, 72, null, 69, null, 74, null],
        lead: [
          { midi: 72, len: 4, vel: 0.76 }, { midi: 75, len: 4, vel: 0.8 },
          { midi: 74, len: 4, vel: 0.76 }, { midi: 72, len: 4, vel: 0.72 },
        ],
        kickMask: [1, 0, 0, 1, 0, 0, 1, 0, 1, 0, 0, 0, 0, 0, 1, 0],
        snareMask: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
        hatMask: [1, 0, 1, 0, 1, 0, 1, 1, 1, 0, 1, 0, 1, 0, 1, 1],
        filterHz: 1450,
      },
      {
        padChord: [49, 53, 56, 60, 63],
        padChordB: [48, 58, 61, 64, 67],
        bass: [37, null, 44, null, 41, null, 44, null, 36, null, 43, null, 40, null, 46, null],
        arp: [65, null, 68, null, 63, null, 72, null, 64, null, 67, null, 70, null, 73, null],
        lead: [
          { midi: 77, len: 3, vel: 0.8 }, { midi: 75, len: 1, vel: 0.68 }, { midi: 72, len: 4, vel: 0.75 },
          { midi: 73, len: 4, vel: 0.78 }, { midi: 70, len: 4, vel: 0.72 },
        ],
        kickMask: [1, 0, 0, 0, 1, 0, 0, 1, 1, 0, 0, 0, 1, 0, 0, 0],
        snareMask: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 1, 0],
        hatMask: [1, 0, 1, 1, 1, 0, 1, 0, 1, 0, 1, 1, 1, 0, 1, 0],
        filterHz: 1750,
      },
      {
        padChord: [46, 53, 56, 60, 63],
        padChordB: [48, 55, 58, 63, 67],
        bass: [34, null, null, null, 41, null, null, null, 36, null, null, null, 43, null, null, null],
        arp: [68, null, null, 72, null, null, 67, null, 67, null, null, 70, null, null, 64, null],
        lead: [
          { midi: 75, len: 8, vel: 0.66 }, { midi: 72, len: 8, vel: 0.68 },
        ],
        kickMask: [1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0],
        snareMask: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
        hatMask: [0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 1, 0],
        filterHz: 1080,
      },
      {
        padChord: [51, 55, 58, 61, 67],
        padChordB: [48, 52, 58, 63, 67],
        bass: [39, null, 46, 43, 39, null, 46, null, 36, null, 40, 43, 48, null, 46, null],
        arp: [70, 67, 63, null, 69, 67, 63, null, 70, 67, 64, null, 73, 70, 67, null],
        lead: [
          { midi: 75, len: 2, vel: 0.78 }, { midi: 79, len: 2, vel: 0.84 }, { midi: 77, len: 4, vel: 0.8 },
          { midi: 75, len: 2, vel: 0.76 }, { midi: 73, len: 2, vel: 0.78 }, { midi: 72, len: 4, vel: 0.74 },
        ],
        kickMask: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 1, 0, 1, 0, 0, 0],
        snareMask: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 1, 0],
        hatMask: [1, 1, 1, 0, 1, 1, 1, 0, 1, 1, 1, 1, 1, 1, 1, 1],
        filterHz: 1980,
      },
    ],
  },
  reactor: {
    id: 'reactor',
    bpm: 132,
    stepsPerBar: 14,
    chordSplitStep: 8,
    bassWave: 'triangle',
    leadWave: 'triangle',
    arpWave: 'sine',
    swing: 0.1,
    tapeCents: 4,
    transitions: [[1, 3], [2, 3], [0, 1], [0, 2]],
    sections: [
      {
        padChord: [52, 55, 59, 62, 66],
        padChordB: [48, 52, 55, 59, 64],
        bass: [40, 40, null, 47, 40, null, 43, null, 36, 36, null, 43, 38, null],
        arp: [64, 67, 71, 74, 71, 67, 74, null, 60, 64, 67, 71, 67, 64],
        lead: [
          { midi: 76, len: 2, vel: 0.8 }, { midi: 79, len: 2, vel: 0.82 }, { midi: 74, len: 4, vel: 0.78 },
          { midi: 71, len: 3, vel: 0.76 }, { midi: 74, len: 3, vel: 0.8 },
        ],
        kickMask: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0],
        snareMask: [0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1, 0],
        hatMask: [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1],
        filterHz: 2300,
      },
      {
        padChord: [45, 52, 55, 59, 64],
        padChordB: [47, 54, 57, 63, 66],
        bass: [33, null, 40, 36, 33, null, 40, null, 35, null, 42, 39, 47, null],
        arp: [67, 64, 69, 71, 76, 71, 69, null, 66, 63, 69, 71, 75, 71],
        lead: [
          { midi: 79, len: 2, vel: 0.84 }, { midi: 76, len: 2, vel: 0.78 }, { midi: 74, len: 2, vel: 0.76 }, { midi: 76, len: 2, vel: 0.8 },
          { midi: 78, len: 3, vel: 0.82 }, { midi: 75, len: 3, vel: 0.78 },
        ],
        kickMask: [1, 0, 1, 0, 1, 0, 0, 0, 1, 0, 1, 0, 1, 0],
        snareMask: [0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 1],
        hatMask: [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1],
        filterHz: 2650,
      },
      {
        padChord: [50, 54, 57, 61, 64],
        padChordB: [48, 52, 55, 59, 62],
        bass: [38, null, null, 45, null, null, 42, null, 36, null, null, 43, null, null],
        arp: [73, null, 69, null, 66, null, 69, null, 71, null, 67, null, 64, null],
        lead: [
          { midi: 78, len: 4, vel: 0.72 }, { midi: 76, len: 4, vel: 0.74 }, { midi: 71, len: 6, vel: 0.72 },
        ],
        kickMask: [1, 0, 0, 0, 0, 0, 1, 0, 1, 0, 0, 0, 0, 0],
        snareMask: [0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1, 0],
        hatMask: [1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0],
        filterHz: 1450,
      },
      {
        padChord: [52, 55, 59, 62, 66],
        padChordB: [47, 51, 57, 62, 66],
        bass: [40, 43, 45, 47, 40, null, 47, 45, 47, 42, 39, 42, 47, null],
        arp: [76, 74, 71, 67, 79, 76, 71, 67, 75, 71, 69, 66, 75, 71],
        lead: [
          { midi: 83, len: 2, vel: 0.86 }, { midi: 79, len: 2, vel: 0.82 }, { midi: 76, len: 2, vel: 0.8 }, { midi: 79, len: 2, vel: 0.82 },
          { midi: 81, len: 3, vel: 0.84 }, { midi: 78, len: 3, vel: 0.8 },
        ],
        kickMask: [1, 0, 0, 1, 1, 0, 0, 0, 1, 0, 0, 1, 1, 0],
        snareMask: [0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1, 1],
        hatMask: [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1],
        filterHz: 2900,
      },
    ],
  },
  void: {
    id: 'void',
    bpm: 108,
    stepsPerBar: 14,
    chordSplitStep: 8,
    bassWave: 'sine',
    leadWave: 'sine',
    arpWave: 'sine',
    swing: 0.14,
    tapeCents: 11,
    transitions: [[1, 2], [2, 3], [0, 3], [0, 1]],
    sections: [
      {
        padChord: [49, 52, 56, 59, 63],
        padChordB: [50, 54, 57, 61, 64],
        bass: [37, null, null, 44, null, null, 40, null, 38, null, null, 45, null, null],
        arp: [68, null, 71, null, 63, null, 73, null, 69, null, 73, null, 64, null],
        lead: [
          { midi: 75, len: 4, vel: 0.7 }, { midi: 76, len: 4, vel: 0.72 },
          { midi: 73, len: 4, vel: 0.68 }, { midi: 71, len: 2, vel: 0.64 },
        ],
        kickMask: [1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0],
        snareMask: [0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1, 0],
        hatMask: [1, 0, 0, 1, 0, 1, 0, 1, 0, 0, 1, 0, 1, 0],
        filterHz: 1150,
      },
      {
        padChord: [47, 51, 54, 58, 61],
        padChordB: [45, 52, 56, 59, 63],
        bass: [35, null, 42, null, 39, null, 42, null, 33, null, 40, null, 37, null],
        arp: [66, null, 70, null, 73, null, 66, null, 64, null, 68, null, 71, null],
        lead: [
          { midi: 78, len: 4, vel: 0.74 }, { midi: 75, len: 2, vel: 0.68 }, { midi: 73, len: 2, vel: 0.68 },
          { midi: 76, len: 4, vel: 0.74 }, { midi: 71, len: 2, vel: 0.64 },
        ],
        kickMask: [1, 0, 0, 1, 0, 0, 1, 0, 1, 0, 0, 0, 0, 0],
        snareMask: [0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1, 0],
        hatMask: [1, 0, 1, 0, 1, 0, 1, 1, 0, 1, 0, 1, 0, 1],
        filterHz: 1380,
      },
      {
        padChord: [44, 51, 54, 59, 63],
        padChordB: [49, 52, 56, 61, 64],
        bass: [32, null, null, null, 39, null, null, null, 37, null, null, null, 44, null],
        arp: [71, null, null, 75, null, null, 68, null, 73, null, null, 76, null, null],
        lead: [
          { midi: 80, len: 6, vel: 0.66 }, { midi: 75, len: 8, vel: 0.68 },
        ],
        kickMask: [1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0],
        snareMask: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0],
        hatMask: [0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 1],
        filterHz: 940,
      },
      {
        padChord: [50, 54, 57, 61, 64],
        padChordB: [44, 48, 54, 59, 63],
        bass: [38, null, 45, 42, 38, null, 45, null, 32, null, 39, 36, 44, null],
        arp: [69, 73, 76, null, 68, 73, 76, null, 66, 71, 75, null, 73, null],
        lead: [
          { midi: 76, len: 3, vel: 0.78 }, { midi: 73, len: 1, vel: 0.68 }, { midi: 75, len: 4, vel: 0.76 },
          { midi: 78, len: 4, vel: 0.78 }, { midi: 76, len: 2, vel: 0.7 },
        ],
        kickMask: [1, 0, 1, 0, 0, 0, 1, 0, 1, 0, 1, 0, 0, 0],
        snareMask: [0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1, 0],
        hatMask: [1, 0, 1, 1, 1, 0, 1, 1, 1, 0, 1, 1, 1, 1],
        filterHz: 1620,
      },
    ],
  },
  foundry: {
    id: 'foundry',
    bpm: 120,
    stepsPerBar: 16,
    chordSplitStep: 8,
    bassWave: 'triangle',
    leadWave: 'sawtooth',
    arpWave: 'triangle',
    swing: 0.12,
    tapeCents: 6,
    transitions: [[1, 3], [2, 3], [1, 0], [0, 1]],
    sections: [
      {
        padChord: [48, 51, 55, 58, 62],
        padChordB: [43, 53, 55, 59, 63],
        bass: [36, 36, null, 43, 39, null, 36, null, 31, 31, null, 38, 35, null, 38, null],
        arp: [62, null, 67, null, 63, null, 70, null, 59, null, 62, null, 67, null, 65, null],
        lead: [
          { midi: 72, len: 3, vel: 0.8 }, { midi: 70, len: 1, vel: 0.72 }, { midi: 67, len: 4, vel: 0.78 },
          { midi: 68, len: 4, vel: 0.78 }, { midi: 67, len: 4, vel: 0.74 },
        ],
        kickMask: [1, 0, 0, 0, 1, 0, 0, 1, 1, 0, 0, 0, 1, 0, 0, 0],
        snareMask: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 1, 0],
        hatMask: [1, 0, 1, 1, 1, 0, 1, 0, 1, 0, 1, 1, 1, 0, 1, 1],
        filterHz: 1950,
      },
      {
        padChord: [51, 55, 58, 62, 65],
        padChordB: [49, 53, 56, 60, 63],
        bass: [39, null, 46, 43, 39, null, 46, null, 37, null, 44, 41, 37, null, 43, null],
        arp: [65, 67, 70, null, 62, 67, 70, null, 63, 65, 68, null, 60, 65, 68, null],
        lead: [
          { midi: 75, len: 3, vel: 0.84 }, { midi: 74, len: 1, vel: 0.72 }, { midi: 70, len: 4, vel: 0.8 },
          { midi: 73, len: 4, vel: 0.82 }, { midi: 72, len: 4, vel: 0.78 },
        ],
        kickMask: [1, 0, 1, 0, 1, 0, 0, 0, 1, 0, 1, 0, 1, 0, 1, 0],
        snareMask: [0, 0, 0, 0, 1, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 1],
        hatMask: [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1],
        filterHz: 2250,
      },
      {
        padChord: [48, 55, 58, 62],
        padChordB: [43, 50, 53, 59],
        bass: [36, null, null, 43, null, null, 39, null, 31, null, null, 38, null, null, 35, null],
        arp: [67, null, 62, null, 63, null, 70, null, 65, null, 59, null, 62, null, 67, null],
        lead: [
          { midi: 72, len: 8, vel: 0.72 }, { midi: 71, len: 8, vel: 0.74 },
        ],
        kickMask: [1, 0, 0, 0, 0, 0, 1, 0, 1, 0, 0, 0, 0, 0, 0, 0],
        snareMask: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
        hatMask: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 1, 0],
        filterHz: 1200,
      },
      {
        padChord: [48, 51, 55, 58, 62],
        padChordB: [43, 47, 53, 58, 63],
        bass: [36, 39, 43, null, 36, null, 43, 48, 43, 38, 35, 38, 43, null, 47, null],
        arp: [72, 70, 67, 63, 75, 72, 67, 63, 71, 67, 65, 62, 71, 67, 62, null],
        lead: [
          { midi: 79, len: 2, vel: 0.85 }, { midi: 75, len: 2, vel: 0.8 }, { midi: 74, len: 2, vel: 0.78 }, { midi: 72, len: 2, vel: 0.8 },
          { midi: 74, len: 4, vel: 0.84 }, { midi: 71, len: 4, vel: 0.8 },
        ],
        kickMask: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 1, 0, 1, 0, 1, 0],
        snareMask: [0, 0, 1, 0, 1, 0, 0, 1, 0, 0, 1, 0, 1, 0, 1, 1],
        hatMask: [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1],
        filterHz: 2450,
      },
    ],
  },
  cryo: {
    id: 'cryo',
    bpm: 116,
    stepsPerBar: 14,
    chordSplitStep: 8,
    bassWave: 'triangle',
    leadWave: 'sine',
    arpWave: 'sine',
    swing: 0.14,
    tapeCents: 6,
    transitions: [[1, 3], [2, 3], [0, 1], [0, 2]],
    sections: [
      {
        padChord: [57, 60, 64, 67, 71],
        padChordB: [53, 57, 60, 64, 67],
        bass: [45, null, 52, null, 48, null, 45, null, 41, null, 48, null, 45, null],
        arp: [71, null, 76, null, 79, null, 76, null, 69, null, 72, null, 76, null],
        lead: [
          { midi: 81, len: 3, vel: 0.78 }, { midi: 79, len: 1, vel: 0.68 }, { midi: 76, len: 4, vel: 0.74 },
          { midi: 77, len: 3, vel: 0.76 }, { midi: 76, len: 3, vel: 0.72 },
        ],
        kickMask: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0],
        snareMask: [0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1, 0],
        hatMask: [1, 0, 1, 1, 1, 0, 1, 1, 1, 0, 1, 1, 1, 0],
        filterHz: 2150,
      },
      {
        padChord: [55, 59, 62, 66, 69],
        padChordB: [52, 55, 59, 62, 66],
        bass: [43, null, 50, null, 47, null, 43, null, 40, null, 47, null, 43, null],
        arp: [74, null, 78, null, 81, null, 74, null, 71, null, 74, null, 78, null],
        lead: [
          { midi: 83, len: 4, vel: 0.8 }, { midi: 81, len: 2, vel: 0.74 }, { midi: 79, len: 2, vel: 0.74 },
          { midi: 78, len: 3, vel: 0.76 }, { midi: 76, len: 3, vel: 0.72 },
        ],
        kickMask: [1, 0, 0, 1, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0],
        snareMask: [0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0],
        hatMask: [1, 1, 1, 0, 1, 1, 1, 0, 1, 1, 1, 0, 1, 1],
        filterHz: 2450,
      },
      {
        padChord: [53, 57, 60, 64, 67],
        padChordB: [52, 56, 59, 64, 68],
        bass: [41, null, null, 48, null, null, 45, null, 40, null, null, 47, null, null],
        arp: [76, null, null, 81, null, null, 79, null, 76, null, null, 80, null, null],
        lead: [
          { midi: 84, len: 6, vel: 0.7 }, { midi: 83, len: 4, vel: 0.72 }, { midi: 80, len: 4, vel: 0.68 },
        ],
        kickMask: [1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0],
        snareMask: [0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0],
        hatMask: [0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 1, 0],
        filterHz: 1450,
      },
      {
        padChord: [57, 60, 64, 67, 71],
        padChordB: [52, 56, 59, 62, 68],
        bass: [45, null, 52, 48, 45, null, 52, null, 40, null, 47, 44, 52, null],
        arp: [79, 76, 72, 69, 81, 76, 72, null, 76, 74, 71, 68, 76, 71],
        lead: [
          { midi: 84, len: 2, vel: 0.84 }, { midi: 83, len: 2, vel: 0.8 }, { midi: 81, len: 2, vel: 0.8 }, { midi: 79, len: 2, vel: 0.76 },
          { midi: 81, len: 3, vel: 0.82 }, { midi: 76, len: 3, vel: 0.78 },
        ],
        kickMask: [1, 0, 1, 0, 1, 0, 0, 0, 1, 0, 1, 0, 1, 0],
        snareMask: [0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1, 1],
        hatMask: [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1],
        filterHz: 2650,
      },
    ],
  },
  boss: {
    id: 'boss',
    bpm: 148,
    stepsPerBar: 14,
    chordSplitStep: 8,
    bassWave: 'sawtooth',
    leadWave: 'triangle',
    arpWave: 'sine',
    swing: 0.08,
    tapeCents: 6,
    transitions: [[1, 3], [2, 3], [3, 0], [0, 1]],
    sections: [
      {
        padChord: [50, 53, 57, 60, 64],
        padChordB: [45, 51, 55, 61, 64],
        bass: [38, 38, 50, 38, 41, null, 45, 38, 45, 45, 52, 43, 45, 37],
        arp: [69, 72, 74, 76, 74, 72, 69, null, 67, 70, 73, 76, 73, 70],
        lead: [
          { midi: 74, len: 2, vel: 0.9 }, { midi: 77, len: 2, vel: 0.94 }, { midi: 76, len: 2, vel: 0.9 }, { midi: 74, len: 2, vel: 0.88 },
          { midi: 73, len: 3, vel: 0.92 }, { midi: 69, len: 3, vel: 0.86 },
        ],
        kickMask: [1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0],
        snareMask: [0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1, 1],
        hatMask: [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1],
        filterHz: 2700,
      },
      {
        padChord: [46, 50, 53, 57, 62],
        padChordB: [43, 49, 55, 58, 64],
        bass: [34, 34, 46, 38, 41, 38, 46, 34, 31, 31, 43, 37, 43, 33],
        arp: [70, 74, 77, 81, 77, 74, 70, null, 70, 73, 76, 79, 76, 73],
        lead: [
          { midi: 81, len: 2, vel: 0.92 }, { midi: 77, len: 2, vel: 0.9 }, { midi: 79, len: 2, vel: 0.92 }, { midi: 74, len: 2, vel: 0.88 },
          { midi: 76, len: 3, vel: 0.94 }, { midi: 73, len: 3, vel: 0.9 },
        ],
        kickMask: [1, 1, 0, 1, 1, 0, 1, 0, 1, 1, 0, 1, 1, 0],
        snareMask: [0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 1, 0, 1, 1],
        hatMask: [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1],
        filterHz: 3100,
      },
      {
        padChord: [50, 53, 57, 62],
        padChordB: [45, 52, 55, 61],
        bass: [38, null, 38, 45, null, 38, 41, null, 45, null, 43, 40, 37, null],
        arp: [74, null, 69, null, 72, null, 76, null, 73, null, 69, null, 76, null],
        lead: [
          { midi: 74, len: 4, vel: 0.84 }, { midi: 77, len: 4, vel: 0.86 }, { midi: 73, len: 6, vel: 0.88 },
        ],
        kickMask: [1, 0, 0, 1, 0, 0, 1, 0, 1, 0, 0, 1, 0, 0],
        snareMask: [0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1, 0],
        hatMask: [1, 0, 1, 1, 1, 0, 1, 1, 1, 0, 1, 1, 1, 1],
        filterHz: 1850,
      },
      {
        padChord: [50, 53, 57, 60, 64],
        padChordB: [46, 50, 55, 61, 64],
        bass: [38, 41, 43, 45, 38, 45, 48, 45, 46, 43, 41, 38, 45, 37],
        arp: [81, 77, 74, 72, 84, 81, 77, 74, 82, 79, 76, 73, 81, 76],
        lead: [
          { midi: 86, len: 2, vel: 0.96 }, { midi: 81, len: 2, vel: 0.92 }, { midi: 84, len: 2, vel: 0.94 }, { midi: 79, len: 2, vel: 0.9 },
          { midi: 81, len: 3, vel: 0.96 }, { midi: 73, len: 3, vel: 0.92 },
        ],
        kickMask: [1, 0, 1, 0, 1, 0, 1, 0, 1, 1, 1, 0, 1, 1],
        snareMask: [0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 1, 1],
        hatMask: [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1],
        filterHz: 3350,
      },
    ],
  },
};

export const ALL_MUSIC_TRACK_IDS: readonly MusicTrackId[] = [
  'title',
  'crypt_a',
  'crypt_b',
  'reactor',
  'void',
  'foundry',
  'cryo',
  'boss',
];

export function getMusicTrackMeta(id: MusicTrackId): {
  bpm: number;
  sectionCount: number;
  stepsPerBar: number;
} {
  const t = TRACKS[id];
  return { bpm: t.bpm, sectionCount: t.sections.length, stepsPerBar: t.stepsPerBar };
}

export class ProceduralMusicPlayer {
  private ctx: AudioContext | null = null;
  private outNode: AudioNode | null = null;
  private filterNode: BiquadFilterNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private currentTrack: MusicTrackId | null = null;
  private sectionIndex = 0;
  private stepIndex = 0;
  private phraseCount = 0;
  private nextNoteTime = 0;
  private timerId: ReturnType<typeof setInterval> | null = null;
  private ducked = false;
  private combatIntensity = false;

  public getCurrentTrack(): MusicTrackId | null {
    return this.currentTrack;
  }

  public isDucked(): boolean {
    return this.ducked;
  }

  public isCombatIntensity(): boolean {
    return this.combatIntensity;
  }

  public setCombatIntensity(active: boolean): void {
    this.combatIntensity = active;
    if (!this.ctx || !this.filterNode) return;
    try {
      const targetHz = this.ducked ? 580 : active ? 3450 : 1850;
      this.filterNode.frequency.setTargetAtTime(targetHz, this.ctx.currentTime, 0.2);
    } catch {
      // Ignore
    }
  }

  public attach(ctx: AudioContext, output: AudioNode, noiseBuffer: AudioBuffer | null): void {
    if (this.ctx === ctx && this.outNode === output) {
      this.noiseBuffer = noiseBuffer;
      return;
    }
    this.detach();
    this.ctx = ctx;
    this.outNode = output;
    this.noiseBuffer = noiseBuffer;
    try {
      const f = ctx.createBiquadFilter();
      f.type = 'lowpass';
      f.Q.setValueAtTime(0.7, ctx.currentTime);
      f.frequency.setValueAtTime(this.ducked ? 620 : 1950, ctx.currentTime);
      f.connect(output);
      this.filterNode = f;
    } catch {
      this.filterNode = null;
    }
    if (this.currentTrack) {
      this.startLoop();
    }
  }

  public detach(): void {
    if (this.timerId !== null) {
      clearInterval(this.timerId);
      this.timerId = null;
    }
    if (this.filterNode) {
      try {
        this.filterNode.disconnect();
      } catch {
        // Already disconnected
      }
      this.filterNode = null;
    }
    this.ctx = null;
    this.outNode = null;
    this.noiseBuffer = null;
  }

  public setDucked(ducked: boolean): void {
    this.ducked = ducked;
    if (!this.ctx || !this.filterNode) return;
    try {
      const targetHz = ducked ? 580 : 1950;
      this.filterNode.frequency.setTargetAtTime(targetHz, this.ctx.currentTime, 0.16);
    } catch {
      // Ignore
    }
  }

  public playTrack(track: MusicTrackId | null): void {
    if (track === this.currentTrack) {
      if (track && this.ctx && this.timerId === null) {
        this.startLoop();
      }
      return;
    }
    this.currentTrack = track;
    this.sectionIndex = 0;
    this.stepIndex = 0;
    this.phraseCount = 0;

    if (!track) {
      if (this.timerId !== null) {
        clearInterval(this.timerId);
        this.timerId = null;
      }
      return;
    }
    if (this.ctx) {
      this.startLoop();
    }
  }

  private startLoop(): void {
    if (!this.ctx || typeof setInterval === 'undefined') return;
    if (this.timerId !== null) {
      clearInterval(this.timerId);
      this.timerId = null;
    }
    this.nextNoteTime = this.ctx.currentTime + 0.06;
    this.timerId = setInterval(() => this.schedulerTick(), 95);
  }

  private schedulerTick(): void {
    if (!this.ctx || !this.currentTrack || !this.filterNode) return;
    if ((this.ctx.state as string) !== 'running') return;
    const spec = TRACKS[this.currentTrack];
    const stepDur = 60 / spec.bpm / 2;
    const lookahead = 0.28;

    if (this.nextNoteTime < this.ctx.currentTime - 0.18) {
      this.nextNoteTime = this.ctx.currentTime + 0.04;
    }

    while (this.nextNoteTime < this.ctx.currentTime + lookahead) {
      this.scheduleStep(spec, this.sectionIndex, this.stepIndex, this.nextNoteTime, stepDur);
      const swingOffset = this.stepIndex % 2 === 0 ? spec.swing * stepDur : -spec.swing * stepDur;
      this.nextNoteTime += Math.max(0.06, stepDur + swingOffset);
      this.stepIndex++;
      if (this.stepIndex >= spec.stepsPerBar) {
        this.stepIndex = 0;
        this.phraseCount++;
        const opts = spec.transitions[this.sectionIndex];
        const pick = opts[(this.phraseCount + Math.floor(Math.random() * opts.length)) % opts.length];
        this.sectionIndex = pick ?? 0;
      }
    }
  }

  private scheduleNote(
    type: OscillatorType,
    freq: number,
    time: number,
    duration: number,
    gainPeak: number,
    detuneCents = 0,
    attackSec = 0.018,
    endFreq?: number
  ): void {
    const ctx = this.ctx;
    const out = this.filterNode ?? this.outNode;
    if (!ctx || !out) return;
    try {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(Math.max(24, freq), time);
      if (detuneCents !== 0) {
        osc.detune.setValueAtTime(detuneCents, time);
      }
      if (endFreq !== undefined) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(24, endFreq), time + duration * 0.92);
      }
      const atk = Math.min(attackSec, duration * 0.35);
      gain.gain.setValueAtTime(0.0006, time);
      gain.gain.linearRampToValueAtTime(gainPeak, time + atk);
      gain.gain.exponentialRampToValueAtTime(0.0006, time + duration);

      osc.connect(gain);
      gain.connect(out);
      osc.onended = () => {
        osc.onended = null;
        try {
          osc.disconnect();
          gain.disconnect();
        } catch {
          // Ignore
        }
      };
      osc.start(time);
      osc.stop(time + duration + 0.015);
    } catch {
      // Ignore synthesis errors
    }
  }

  private scheduleRhodesChord(
    chord: readonly number[],
    time: number,
    duration: number,
    gainPeak: number,
    tapeCents: number
  ): void {
    for (let i = 0; i < chord.length; i++) {
      const hz = midiToHz(chord[i]);
      const strum = i * 0.014;
      const spread = (i % 2 === 0 ? 1 : -1) * tapeCents;
      this.scheduleNote('sine', hz, time + strum, duration, gainPeak, spread, 0.045);
      this.scheduleNote('triangle', hz * 2, time + strum, duration * 0.48, gainPeak * 0.24, -spread * 0.7, 0.02);
    }
  }

  private scheduleNoise(
    filterType: BiquadFilterType,
    freq: number,
    time: number,
    duration: number,
    gainPeak: number,
    q = 1.0
  ): void {
    const ctx = this.ctx;
    const out = this.filterNode ?? this.outNode;
    if (!ctx || !out || !this.noiseBuffer) return;
    try {
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const filter = ctx.createBiquadFilter();
      filter.type = filterType;
      filter.Q.setValueAtTime(q, time);
      filter.frequency.setValueAtTime(freq, time);
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(gainPeak, time);
      gain.gain.exponentialRampToValueAtTime(0.0006, time + duration);

      src.connect(filter);
      filter.connect(gain);
      gain.connect(out);
      src.onended = () => {
        src.onended = null;
        try {
          src.disconnect();
          filter.disconnect();
          gain.disconnect();
        } catch {
          // Ignore
        }
      };
      src.start(time);
      src.stop(time + duration + 0.015);
    } catch {
      // Ignore
    }
  }

  private scheduleStep(
    spec: TrackSpec,
    secIdx: number,
    step: number,
    time: number,
    stepDur: number
  ): void {
    const sec = spec.sections[secIdx];
    const duckScale = this.ducked ? 0.52 : 1;
    const isEpic = this.combatIntensity || spec.id === 'boss';
    const epicBoost = isEpic ? 1.24 : 1;
    const wobble = Math.sin(this.phraseCount * 1.7 + step * 0.35) * spec.tapeCents * 0.6;

    if (step === 0 && this.ctx && this.filterNode) {
      const targetBase = isEpic ? sec.filterHz + 1300 : sec.filterHz;
      const breathe = this.ducked ? 580 : targetBase + Math.sin(this.phraseCount * 0.9) * 320;
      try {
        this.filterNode.frequency.setTargetAtTime(Math.max(480, Math.min(5400, breathe)), time, 0.28);
      } catch {
        // Ignore
      }
    }

    if (step === 0) {
      this.scheduleRhodesChord(
        sec.padChord,
        time,
        stepDur * spec.chordSplitStep * 0.98,
        (isEpic ? 0.048 : 0.04) * duckScale,
        spec.tapeCents
      );
      if (isEpic) {
        // Epic soaring brass power-fifth drone hit on bar downbeat
        const rootHz = midiToHz(sec.padChord[0] - 12);
        this.scheduleNote('sawtooth', rootHz, time, stepDur * 3.6, 0.048 * duckScale, 3, 0.04);
        this.scheduleNote('sawtooth', rootHz * 1.5, time, stepDur * 3.2, 0.036 * duckScale, -3, 0.05);
      }
    } else if (step === spec.chordSplitStep) {
      this.scheduleRhodesChord(
        sec.padChordB,
        time,
        stepDur * (spec.stepsPerBar - spec.chordSplitStep) * 0.98,
        (isEpic ? 0.048 : 0.04) * duckScale,
        spec.tapeCents
      );
    }

    const bassMidi = sec.bass[step];
    if (bassMidi !== null && bassMidi !== undefined) {
      const lift = this.phraseCount % 4 === 3 && step === spec.stepsPerBar - 2 ? 12 : 0;
      const hz = midiToHz(bassMidi + lift);
      this.scheduleNote(
        isEpic ? 'sawtooth' : spec.bassWave,
        hz,
        time,
        stepDur * (isEpic ? 1.5 : 1.85),
        (isEpic ? 0.145 : 0.155) * duckScale,
        wobble * 0.4,
        0.01
      );
      if (isEpic) {
        // Sub-octave anchor + driving off-beat pulse for epic battle weight
        this.scheduleNote('triangle', hz * 0.5, time, stepDur * 1.4, 0.13 * duckScale, 0, 0.008);
      }
    } else if (isEpic && step % 2 === 1 && sec.bass[step - 1] != null) {
      // Relentless galloping octave bass pulse during active fights!
      const prevMidi = sec.bass[step - 1]!;
      this.scheduleNote('triangle', midiToHz(prevMidi + 12), time, stepDur * 0.72, 0.08 * duckScale, 0, 0.006);
    }

    const arpMidi = sec.arp[step];
    if (arpMidi !== null && arpMidi !== undefined && !(this.phraseCount % 5 === 4 && step % 3 === 1)) {
      const oct = this.phraseCount % 6 === 5 ? 12 : 0;
      this.scheduleNote(
        isEpic ? 'triangle' : spec.arpWave,
        midiToHz(arpMidi + oct),
        time,
        stepDur * (isEpic ? 1.1 : 1.45),
        (isEpic ? 0.046 : 0.036) * duckScale,
        -wobble,
        0.008
      );
    }

    let cursor = 0;
    for (let i = 0; i < sec.lead.length; i++) {
      const note = sec.lead[i];
      if (cursor === step && note.midi !== null) {
        const oct = this.phraseCount % 8 === 7 ? 12 : 0;
        const bend = note.len >= 3 ? wobble * 1.15 : wobble * 0.4;
        const hz = midiToHz(note.midi + oct);
        this.scheduleNote(
          isEpic ? 'sawtooth' : spec.leadWave,
          hz,
          time,
          stepDur * Math.max(1.2, note.len - 0.12),
          0.072 * (note.vel ?? 0.8) * epicBoost * duckScale,
          bend,
          0.022
        );
        if (isEpic) {
          // Heroic detuned fifth / octave brass lead layer during combat!
          this.scheduleNote(
            'triangle',
            hz * 2,
            time + 0.008,
            stepDur * Math.max(1.1, note.len - 0.15),
            0.042 * (note.vel ?? 0.8) * duckScale,
            -bend - 5,
            0.024
          );
          if (note.len >= 3) {
            this.scheduleNote('triangle', hz * 1.5, time + 0.015, stepDur * (note.len - 0.2), 0.026 * duckScale, 4, 0.035);
          }
        } else if (note.len >= 4) {
          this.scheduleNote(
            'sine',
            hz * 2,
            time + 0.02,
            stepDur * (note.len - 0.3),
            0.018 * duckScale,
            -bend,
            0.055
          );
        }
        break;
      }
      cursor += note.len;
    }

    const kickActive = sec.kickMask[step] || (isEpic && step % 4 === 0);
    if (kickActive) {
      this.scheduleNote('sine', isEpic ? 128 : 112, time, 0.15, (isEpic ? 0.26 : 0.2) * duckScale, 0, 0.003, 38);
    }
    if (sec.snareMask[step]) {
      this.scheduleNoise('bandpass', spec.id === 'foundry' ? 1150 : 1950, time, isEpic ? 0.16 : 0.13, (isEpic ? 0.12 : 0.08) * duckScale, 1.2);
      this.scheduleNote('triangle', 220, time, 0.05, (isEpic ? 0.068 : 0.042) * duckScale, 0, 0.003, 108);
    } else if (isEpic && step >= spec.stepsPerBar - 2 && this.phraseCount % 2 === 1) {
      // Dramatic combat snare/tom fill into the next bar!
      this.scheduleNote('triangle', step === spec.stepsPerBar - 2 ? 185 : 145, time, 0.11, 0.095 * duckScale, 0, 0.004, 72);
      this.scheduleNoise('bandpass', 1500, time, 0.08, 0.055 * duckScale, 1.4);
    }
    if (sec.hatMask[step] || isEpic) {
      const accent = step % 2 === 0 ? 1.0 : 0.65;
      this.scheduleNoise('highpass', 6400, time, 0.042, (isEpic ? 0.036 : 0.028) * accent * duckScale, 0.8);
    }
    if ((step + this.phraseCount) % 7 === 0 && Math.random() < 0.28) {
      this.scheduleNoise('bandpass', 4200, time + 0.04, 0.012, 0.014 * duckScale, 3.0);
    }
  }
}
