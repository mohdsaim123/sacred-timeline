export type LifeCategory =
  | 'Achievements & Awards'
  | 'Events Hosted / Organized'
  | 'Certifications & Licenses'
  | 'Academic Records & Education'
  | 'Work Experience & Internships'
  | 'Projects & Publications'
  | 'Skills'
  | 'Volunteering'
  | 'Custom Personal Milestones';

export const LIFE_CATEGORIES: LifeCategory[] = [
  'Achievements & Awards',
  'Events Hosted / Organized',
  'Certifications & Licenses',
  'Academic Records & Education',
  'Work Experience & Internships',
  'Projects & Publications',
  'Skills',
  'Volunteering',
  'Custom Personal Milestones',
];

export interface LifeRecord {
  id: string;
  title: string;
  category: LifeCategory;
  organization: string;
  startDate: string; // YYYY-MM-DD
  endDate?: string;
  description: string;
  impact?: string;
  link?: string;
  mediaKey?: string; // Stored in active storage adapter or asset URL
}

export type ThreePresetId = 'orbital-core' | 'brass-compass' | 'monolith-prism' | 'vintage-camera' | 'traveler-totem';

export interface GoalAppearance {
  type: 'photo' | '3d-preset' | '3d-glb';
  mediaKey?: string; // URL or storage media key for photo or .glb/.gltf
  presetId?: ThreePresetId;
  accentColor?: string;
}

export interface TinyMilestone {
  id: string;
  title: string;
  completed: boolean;
  completedAt?: string;
}

export interface GoalChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: string;
}

export interface GoalMemoryPhoto {
  id: string;
  mediaKey: string;
  caption?: string;
  addedAt: string;
}

export interface GoalNode {
  id: string;
  title: string;
  description: string;
  notes: string;
  parentId: string | null; // null only for Rank 1 Purpose (or orphan branch)
  mergeTargetId: string | null; // Goal ID where this branch visually curves back and merges into
  isPurpose?: boolean;
  isOrphan?: boolean; // Unmerged stray branch
  targetDate: string;
  completed?: boolean;
  completedDate?: string; // YYYY-MM-DD
  memoryPhotos?: GoalMemoryPhoto[];
  appearance: GoalAppearance;
  milestones: TinyMilestone[];
  chatHistory: GoalChatMessage[];
  createdAt: string;
  updatedAt: string;
}

export type TvaCharacterId = 'loki' | 'mobius' | 'he-who-remains' | 'sylvie' | 'ravonna';

export interface AvatarConfig {
  mode: 'photo' | '3d-preset' | '3d-glb';
  name: string;
  characterId?: TvaCharacterId; // Built-in low-poly 3D timeline figure (default: 'loki')
  timelineMessage?: string; // Custom message shown above the future Sacred Timeline
  mediaKey?: string;
  presetId?: ThreePresetId;
}

export type PhotoEffect = 'none' | 'digicam' | 'old-film';

export interface FilmFrame {
  id: string;
  name: string;
  mediaType: 'image' | 'video';
  mediaKey: string; // Storage key or asset URL
  mimeType: string;
  caption?: string;
  capturedAt: string;
  photoEffect?: PhotoEffect; // Photos only — ignored/disabled for videos
}

export interface FilmRoll {
  id: string;
  title: string;
  theme: string;
  date: string;
  canisterColor: string;
  frames: FilmFrame[];
  createdAt: string;
}

export interface StartingPointConfig {
  mode: 'auto' | 'manual';
  manualDate?: string;
  label: string;
}

export interface LifeDatabase {
  version: number;
  updatedAt: string;
  isSampleData: boolean;
  startingPoint: StartingPointConfig;
  avatar: AvatarConfig;
  lifeRecords: LifeRecord[];
  goals: GoalNode[];
  filmRolls: FilmRoll[];
}

export interface SuggestedGoal {
  title: string;
  description: string;
  rationale: string;
  targetDate: string;
  suggestedParentId?: string;
  milestones: string[];
}

export type StorageMode = 'sandbox' | 'local-fs' | 'google-drive';

export interface StorageStatus {
  mode: StorageMode;
  connected: boolean;
  label: string;
  detail?: string;
  lastSyncedAt?: string;
}
