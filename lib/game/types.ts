export type FurnitureCategory =
  | 'chair'
  | 'sofa'
  | 'tv'
  | 'table'
  | 'lamp'
  | 'plant';

export type TroubleKind =
  | 'packages'
  | 'dust'
  | 'tv_glitch'
  | 'plant_dry'
  | 'recycling'
  | 'breaker';

export type Season = 'spring' | 'summer' | 'autumn' | 'winter';

export type WeatherKind = 'clear' | 'rain' | 'typhoon' | 'hail' | 'thunder';

export type GameScreenState = 'title' | 'playing' | 'paused' | 'gameover';

export type InteractionMode =
  | 'idle'
  | 'sitting'
  | 'watching_tv'
  | 'fixing'
  | 'repairing'
  | 'working_out';

export type HairStyle = 'short_layered' | 'ponytail' | 'bob' | 'buzz_part';

export type BodyBuild = 'slim' | 'athletic' | 'broad';

export type OutfitStyle = 'home_casual' | 'athleisure' | 'pro_gym';

export type WorkoutKind = 'squat' | 'pushup' | 'dumbbell' | 'jumping_jack';

export interface CharacterProfile {
  presetId: string;
  name: string;
  hairStyle: HairStyle;
  hairColor: string;
  skinTone: string;
  topColor: string;
  bottomColor: string;
  accentColor: string;
  bodyBuild: BodyBuild;
  outfitStyle: OutfitStyle;
  hasHeadband: boolean;
}

export interface CharacterPresetSpec {
  id: string;
  label: string;
  tagline: string;
  profile: CharacterProfile;
}

export interface WorkoutSpec {
  kind: WorkoutKind;
  label: string;
  description: string;
  durationSec: number;
  baseReward: number;
  xpGain: number;
  energyCost: number;
}

export interface SeasonSpec {
  season: Season;
  label: string;
  skyColor: string;
  groundColor: string;
  foliagePrimary: string;
  foliageSecondary: string;
  lightColor: string;
  ambientSky: string;
}

export interface WeatherSpec {
  kind: WeatherKind;
  label: string;
  description: string;
  isDisaster: boolean;
  damagePerSecond: number;
  burstDamage: number;
  durationSec: number;
  skyDarken: number; // 0..1
  fogDensity: number;
  windStrength: number;
}

export interface FurnitureTierSpec {
  tier: 1 | 2 | 3 | 4;
  name: string;
  description: string;
  price: number; // Upgrade/buy cost in KRW
  comfortScore: number;
  passiveBonus: number; // Bonus money per cozy tick while using
  sizeW: number; // Grid width in 1m cells (at rotation 0)
  sizeD: number; // Grid depth in 1m cells (at rotation 0)
  primaryColor: string;
  accentColor: string;
  interactable: boolean;
  sitOffsetY?: number;
}

export interface FurnitureCategorySpec {
  category: FurnitureCategory;
  label: string;
  roleLabel: string;
  tiers: FurnitureTierSpec[];
}

export interface PlacedFurniture {
  id: string;
  category: FurnitureCategory;
  tier: 1 | 2 | 3 | 4;
  gx: number;
  gz: number;
  rotation: 0 | 1 | 2 | 3; // 0, 90, 180, 270 deg
}

export interface HouseStepSpec {
  step: 1 | 2 | 3 | 4;
  name: string;
  subtitle: string;
  gridW: number;
  gridD: number;
  wallHeight: number;
  floorTheme: 'linoleum' | 'oak' | 'herringbone' | 'marble';
  wallColor: string;
  rugColor: string;
  skyColor: string;
  moveCost: number;
  requiredScore: number;
  housewarmingBonus: number;
  troubleBaseReward: number;
  troubleIntervalSec: number;
}

export interface TroubleEvent {
  id: string;
  kind: TroubleKind;
  title: string;
  description: string;
  gx: number;
  gz: number;
  baseReward: number;
  fixDurationSec: number;
  createdAt: number;
}

export interface GameState {
  houseStep: 1 | 2 | 3 | 4;
  money: number;
  totalEarned: number;
  troublesSolved: number;
  furniture: PlacedFurniture[];
  activeTrouble: TroubleEvent | null;
  penthouseCleared: boolean;
  nextIdCounter: number;
  tutorialStep: 0 | 1 | 2 | 3 | 4; // 0: rest/TV, 1: solve trouble, 2: shop/upgrade, 3: place/move, 4: done
  season: Season;
  weather: WeatherKind;
  houseDurability: number; // 0..100
  repairsCompleted: number;
  disastersSurvived: number;
  character: CharacterProfile;
  fitnessLevel: number;
  fitnessXp: number;
  workoutsCompleted: number;
  energy: number; // 0..100
}

export interface HouseStats {
  interiorScore: number;
  rewardMultiplier: number;
  passiveTickIncome: number;
  nextStep: HouseStepSpec | null;
  canMove: boolean;
  scoreProgress: number; // 0..1
  moneyProgress: number; // 0..1
  repairCost: number;
  needsRepair: boolean;
  durabilityPenaltyActive: boolean;
  fitnessBonusPercent: number;
}
