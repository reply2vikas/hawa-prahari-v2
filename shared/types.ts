import type { SourceId } from './sources.js';

export type Pollutant = 'pm25' | 'pm10' | 'no2' | 'o3' | 'so2' | 'co';

export type Persona = 'child' | 'parent' | 'senior' | 'commuter' | 'student';

export type Intensity = 'sleep' | 'sedentary' | 'light' | 'moderate' | 'high';

/** Where an activity happens; decides which concentration the person breathes. */
export type Setting = 'home' | 'outdoor' | 'transit';

export interface Member {
  id: string;
  name: string;
  age: number;
  persona: Persona;
}

export interface Activity {
  id: string;
  memberId: string;
  label: string;
  setting: Setting;
  intensity: Intensity;
  /** Local hour 0–23 the activity starts. */
  startHour: number;
  durationMin: number;
  /** True when the activity can move to another hour (e.g. a walk), false when fixed (school). */
  flexible: boolean;
}

export type FactKind = 'measured' | 'model' | 'calculated' | 'assumption';

/** A number the UI may show. Gemini refers to facts by id and never writes numbers itself. */
export interface Fact {
  id: string;
  label: string;
  value: number;
  unit: string;
  kind: FactKind;
  source: SourceId;
}
