import type { PrecautionLevel } from '../../shared/precaution.js';
import type { FactKind, Intensity, Persona, Setting } from '../../shared/types.js';

export const PERSONA_LABEL: Record<Persona, string> = {
  child: 'Child (under 12)',
  parent: 'Parent of young children',
  senior: 'Senior (60+)',
  commuter: 'Daily commuter',
  student: 'Student',
};

export const SETTING_LABEL: Record<Setting, string> = {
  home: 'At home',
  outdoor: 'Outdoors',
  transit: 'In a vehicle',
};

export const INTENSITY_LABEL: Record<Intensity, string> = {
  sleep: 'Sleeping',
  sedentary: 'Sitting',
  light: 'Light (chores, slow walk)',
  moderate: 'Moderate (brisk walk, cycling)',
  high: 'Hard (running, sport)',
};

export const PRECAUTION_LABEL: Record<PrecautionLevel, string> = {
  unknown: 'Air reading unavailable',
  none: 'No special precaution',
  minor: 'Minor precaution',
  moderate: 'Moderate precaution',
  severe: 'Severe precaution',
};

export const PRECAUTION_ADVICE: Record<PrecautionLevel, string> = {
  unknown:
    'No PM2.5 or PM10 reading is available right now, so no precaution level is given. Check again shortly; until then, treat smoggy hours with care.',
  none: 'Air is acceptable for your household today. Normal routines are fine.',
  minor: 'Shorten hard outdoor exercise and keep windows shut during smoggy hours.',
  moderate:
    'Move outdoor play and walks to the cleaner hours below; keep sensitive members indoors at peaks.',
  severe:
    'Stay indoors as much as possible, avoid outdoor exercise, and run a purifier if you have one.',
};

export const KIND_LABEL: Record<FactKind, string> = {
  measured: 'Measured',
  model: 'Model estimate',
  calculated: 'Calculated',
  assumption: 'Assumption',
};

export const hourLabel = (hour: number): string => `${String(hour % 24).padStart(2, '0')}:00`;
