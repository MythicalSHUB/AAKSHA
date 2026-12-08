export type AppScreen = 'landing' | 'setup' | 'studio' | 'analysis' | 'compare' | 'practice';

export type ShootingMode =
  | 'Portrait'
  | 'Group'
  | 'Selfie'
  | 'Food'
  | 'Product'
  | 'Travel/Landscape'
  | 'Street';

export type SkillLevel = 'Beginner' | 'Hobbyist' | 'Enthusiast';

export type VisualStyle = 'Natural' | 'Bright & airy' | 'Moody' | 'Candid';

export type CoachLanguage = 'English' | 'Hindi' | 'Marathi';

export interface UserPreferences {
  consentGiven: boolean;
  voiceTipsEnabled: boolean;
  shootingMode: ShootingMode;
  skillLevel: SkillLevel;
  style: VisualStyle;
  language: CoachLanguage;
  setupCompleted: boolean;
}

export interface NormalizedBox {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface NormalizedPoint {
  x: number;
  y: number;
}

export interface LightArrow {
  fromX: number;
  fromY: number;
  toX: number;
  toY: number;
}

export interface PoseSuggestion {
  name: string;
  steps: string[];
}

export interface PhotoAnalysisResult {
  scene: {
    type: string;
    summary: string;
  };
  topFix: string;
  lighting: {
    condition: string;
    direction: string;
    quality: string;
    score: number;
    explanation: string;
    fixes: string[];
    lightArrow?: LightArrow;
  };
  composition: {
    score: number;
    subjectBox: NormalizedBox;
    suggestedSubjectPoint: NormalizedPoint;
    horizonTiltDeg: number;
    suggestedCrop: NormalizedBox;
    issues: string[];
    fixes: string[];
    shortNote?: string;
  };
  camera: {
    score: number;
    currentAngle: string;
    suggestedAngle: string;
    moveInstruction: string;
    distanceAdvice: string;
  };
  pose: {
    applicable: boolean;
    score: number;
    suggestions: PoseSuggestion[];
  };
  confidence: 'low' | 'medium' | 'high';
  unclearReason?: string;
}

export interface LiveCoachTip {
  tip: string;
  focusArea: 'light' | 'framing' | 'camera' | 'pose' | 'steady';
  point?: NormalizedPoint;
}

export interface CompareAnalysisResult {
  summary: string;
  improvements: string[];
  nextTry: string;
  beforeScore: number;
  afterScore: number;
}

export interface PracticeChallenge {
  id: string;
  title: string;
  targetSkill: string;
  brief: string;
  steps: string[];
  targetCount: number;
  completedCount?: number;
}

export interface FollowUpMessage {
  role: 'user' | 'coach';
  text: string;
}

export interface SessionPhoto {
  id: string;
  dataUrl: string;
  mimeType: string;
  label: string;
  mode: ShootingMode;
  createdAt: number;
  analysis?: PhotoAnalysisResult;
  followUps: FollowUpMessage[];
}

export type HighlightMarkCategory = 'all' | 'lighting' | 'composition' | 'camera' | 'pose';

export interface LiveMeters {
  exposureState: 'too-dark' | 'balanced' | 'too-bright';
  meanLuminance: number;
  histogram: number[];
  backlightWarning: boolean;
  blurWarning: boolean;
  sharpnessScore: number;
}

export const DEFAULT_PREFERENCES: UserPreferences = {
  consentGiven: false,
  voiceTipsEnabled: false,
  shootingMode: 'Portrait',
  skillLevel: 'Beginner',
  style: 'Natural',
  language: 'English',
  setupCompleted: false,
};
