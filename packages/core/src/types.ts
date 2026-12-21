/**
 * MIND domain types.
 *
 * These types are shared by the mobile app and the API. They are deliberately
 * framework-free: no React, no Express, no database types. A Video here is the
 * same Video whether it came from the YouTube gateway, the demo catalog or a
 * Postgres row.
 */

export type Id = string;
export type ISODate = string;

/* -------------------------------------------------------------------------- */
/* Content                                                                    */
/* -------------------------------------------------------------------------- */

export type ContentBucket = 'knowledge' | 'discovery' | 'entertainment';

export type ContentKind =
  | 'educational'
  | 'reflection'
  | 'documentary'
  | 'tutorial'
  | 'analysis'
  | 'class'
  | 'interview'
  | 'entertainment'
  | 'gameplay'
  | 'music';

export interface Category {
  id: string;
  label: string;
  bucket: ContentBucket;
}

export interface Channel {
  id: Id;
  name: string;
  handle?: string;
  description?: string;
  avatarSeed?: string;
  avatarUrl?: string;
  subscriberCount?: number;
  videoCount?: number;
  /** Channels the user explicitly chose to see more of. */
  trusted?: boolean;
}

export interface Video {
  id: Id;
  /**
   * Official YouTube id when the video comes from the YouTube gateway.
   * Playback always happens through the official embed, never a stream URL.
   */
  youtubeId?: string;
  title: string;
  channelId: Id;
  channelName: string;
  description: string;
  thumbnailUrl?: string;
  durationSeconds: number;
  categoryIds: string[];
  kind: ContentKind;
  publishedAt: ISODate;
  viewCount?: number;
  likeCount?: number;
  isShort: boolean;
  isKids: boolean;
  /** 0 = calm and specific, 1 = pure clickbait. Used only to down-rank. */
  clickbaitScore: number;
  language?: string;
  /** True only for clearly labelled sample content, never for real data. */
  isDemo?: boolean;
}

export interface WatchProgress {
  videoId: Id;
  positionSeconds: number;
  durationSeconds: number;
  completed: boolean;
  foregroundSeconds: number;
  backgroundSeconds: number;
  updatedAt: ISODate;
}

export type SavedList = 'favorites' | 'watch_later' | 'history';

export interface SavedVideo {
  videoId: Id;
  list: SavedList;
  savedAt: ISODate;
}

/* -------------------------------------------------------------------------- */
/* Knowledge                                                                  */
/* -------------------------------------------------------------------------- */

export type SummaryMode = 'short' | 'detailed' | 'beginner' | 'deep';

export interface TimestampReference {
  seconds: number;
  label: string;
}

export interface SummaryContent {
  centralIdea: string;
  overview: string;
  keyPoints: string[];
  concepts: string[];
  arguments: string[];
  examples: string[];
  conclusion: string;
  timestamps: TimestampReference[];
}

export type TranscriptSource = 'official' | 'user_provided' | 'unavailable';

export interface Summary {
  id: Id;
  videoId: Id;
  mode: SummaryMode;
  content: SummaryContent;
  createdAt: ISODate;
  provider: string;
  model: string;
  /** An AI summary must be grounded in a transcript; false means no summary. */
  basedOnTranscript: boolean;
  transcriptSource: TranscriptSource;
}

export interface Note {
  id: Id;
  videoId?: Id;
  title: string;
  body: string;
  tags: string[];
  createdAt: ISODate;
  updatedAt: ISODate;
}

export interface Collection {
  id: Id;
  name: string;
  description?: string;
  videoIds: Id[];
  conceptIds: Id[];
  createdAt: ISODate;
}

export interface MindMapNode {
  id: Id;
  label: string;
  note?: string;
  parentId?: Id;
  /** Persisted layout. Re-computed by the pure layout engine when absent. */
  x?: number;
  y?: number;
}

export interface MindMapEdge {
  id: Id;
  from: Id;
  to: Id;
  label?: string;
}

export interface MindMap {
  id: Id;
  videoId?: Id;
  title: string;
  nodes: MindMapNode[];
  edges: MindMapEdge[];
  createdAt: ISODate;
  updatedAt: ISODate;
  source: 'ai' | 'user';
}

export interface KnowledgeConcept {
  id: Id;
  name: string;
  explanation: string;
  origin?: string;
  categoryId?: string;
  videoIds: Id[];
  note?: string;
  createdAt: ISODate;
}

export type ConnectionStatus = 'suggested' | 'accepted' | 'rejected';

export interface KnowledgeConnection {
  id: Id;
  fromConceptId: Id;
  toConceptId: Id;
  relation: string;
  status: ConnectionStatus;
  createdBy: 'user' | 'ai';
}

/* -------------------------------------------------------------------------- */
/* Quiz                                                                       */
/* -------------------------------------------------------------------------- */

export interface QuizQuestionBase {
  id: Id;
  prompt: string;
  explanation: string;
  timestampSeconds?: number;
}

export interface MultipleChoiceQuestion extends QuizQuestionBase {
  type: 'multiple_choice';
  options: string[];
  correctOptionIndex: number;
}

export interface TrueFalseQuestion extends QuizQuestionBase {
  type: 'true_false';
  correct: boolean;
}

export interface OpenQuestion extends QuizQuestionBase {
  type: 'open';
  /** Rubric keywords are guidance, never an automatic grade of the person. */
  expectedIdeas: string[];
}

export type QuizQuestion = MultipleChoiceQuestion | TrueFalseQuestion | OpenQuestion;

export interface Quiz {
  id: Id;
  videoId?: Id;
  title: string;
  questions: QuizQuestion[];
  createdAt: ISODate;
  source: 'ai' | 'user' | 'demo' | 'local';
}

export interface QuizAnswer {
  questionId: Id;
  optionIndex?: number;
  boolean?: boolean;
  text?: string;
}

export interface QuizAttempt {
  id: Id;
  quizId: Id;
  answers: QuizAnswer[];
  score: number;
  maxScore: number;
  completedAt: ISODate;
}

/* -------------------------------------------------------------------------- */
/* Missions                                                                   */
/* -------------------------------------------------------------------------- */

export type MissionKind = 'daily' | 'weekly' | 'challenge' | 'custom' | 'ai' | 'video';

export type MissionMetric =
  | 'watch_educational'
  | 'watch_documentary'
  | 'explore_category'
  | 'note'
  | 'mindmap'
  | 'quiz'
  | 'apply'
  | 'project'
  | 'concept'
  | 'any_learning';

export interface Mission {
  id: Id;
  title: string;
  description: string;
  kind: MissionKind;
  metric: MissionMetric;
  target: number;
  progress: number;
  xpReward: number;
  coinReward: number;
  expiresAt?: ISODate;
  completedAt?: ISODate;
  claimedAt?: ISODate;
  sourceVideoId?: Id;
  createdAt: ISODate;
  /** Distinct categories already counted, for explore_category missions. */
  progressContexts?: string[];
}

export interface MissionEvent {
  metric: MissionMetric;
  amount: number;
  categoryId?: string;
  occurredAt: ISODate;
}

/* -------------------------------------------------------------------------- */
/* Economy                                                                    */
/* -------------------------------------------------------------------------- */

export type Currency = 'xp' | 'coins';

export type RewardActivity =
  | 'watch_educational'
  | 'watch_documentary'
  | 'watch_philosophy'
  | 'watch_entertainment'
  | 'note'
  | 'mindmap'
  | 'quiz'
  | 'apply'
  | 'project';

export type LedgerSource = RewardActivity | 'mission' | 'purchase' | 'redeem' | 'admin_adjustment' | 'signup_bonus';

export interface LedgerEntry {
  id: Id;
  userId: Id;
  currency: Currency;
  amount: number;
  source: LedgerSource;
  /** Idempotency key of the originating action (video id, mission id...). */
  sourceId: string;
  balanceAfter: number;
  createdAt: ISODate;
  metadata?: Record<string, string | number | boolean>;
}

/* -------------------------------------------------------------------------- */
/* RPG / profile                                                              */
/* -------------------------------------------------------------------------- */

export type Rarity = 'common' | 'uncommon' | 'rare' | 'epic' | 'legendary';

export type EquipmentSlot =
  | 'head'
  | 'armor'
  | 'cape'
  | 'weapon'
  | 'shield'
  | 'ring'
  | 'amulet'
  | 'book'
  | 'accessory'
  | 'special';

export interface Equipment {
  id: Id;
  name: string;
  slot: EquipmentSlot;
  rarity: Rarity;
  description: string;
  priceCoins: number;
  artKey: string;
  unlockCondition?: string;
  minLevel?: number;
}

export interface Pet {
  id: Id;
  name: string;
  species: string;
  rarity: Rarity;
  description: string;
  priceCoins: number;
  artKey: string;
  evolvesTo?: Id;
}

export interface InventoryEntry {
  itemId: Id;
  kind: 'equipment' | 'pet' | 'egg' | 'potion' | 'cosmetic';
  quantity: number;
  acquiredAt: ISODate;
  equipped: boolean;
  /** Equipment slot, when the item is equipment. */
  slot?: EquipmentSlot;
}

export interface User {
  id: Id;
  email: string;
  displayName: string;
  createdAt: ISODate;
}

export interface Profile {
  userId: Id;
  avatarSeed: string;
  level: number;
  xp: number;
  coins: number;
  title: string;
  equipped: Partial<Record<EquipmentSlot, Id>>;
  activePetId?: Id;
  knowledgeApplied: number;
}

export interface RecommendationMix {
  knowledge: number;
  discovery: number;
  entertainment: number;
}

export interface UserPreferences {
  userId: Id;
  favoriteCategoryIds: string[];
  hiddenCategoryIds: string[];
  hiddenChannelIds: string[];
  blockedKeywords: string[];
  trustedChannelIds: string[];
  hideShorts: boolean;
  hideKids: boolean;
  prioritizeEducational: boolean;
  reduceEntertainment: boolean;
  mix: RecommendationMix;
  autoplay: boolean;
  notificationsEnabled: boolean;
  reminderHour?: number;
  theme: 'dark';
}

export interface KnowledgeLevel {
  categoryId: string;
  level: number;
  evidencePoints: number;
  updatedAt: ISODate;
}

export interface PracticalApplication {
  id: Id;
  title: string;
  categoryId: string;
  subcategoryId?: string;
  description: string;
  result: string;
  date: ISODate;
  relatedContentId?: Id;
  relatedContentTitle?: string;
  createdAt: ISODate;
}

export interface EvolutionEvent {
  id: Id;
  kind: 'level_up' | 'title_unlocked' | 'branch_level_up' | 'application' | 'achievement';
  title: string;
  subtitle: string;
  level?: number;
  categoryId?: string;
  occurredAt: ISODate;
}

/* -------------------------------------------------------------------------- */
/* Personal rewards                                                           */
/* -------------------------------------------------------------------------- */

export interface PersonalReward {
  id: Id;
  userId: Id;
  title: string;
  costCoins: number;
  icon: string;
  createdAt: ISODate;
}

export interface RewardRedemption {
  id: Id;
  userId: Id;
  rewardId: Id;
  rewardTitle: string;
  costCoins: number;
  redeemedAt: ISODate;
}

/* -------------------------------------------------------------------------- */
/* AI                                                                         */
/* -------------------------------------------------------------------------- */

export type AiTask =
  | 'summary'
  | 'explain'
  | 'mindmap'
  | 'chat'
  | 'quiz'
  | 'apply_today'
  | 'compare';

export interface AiReference {
  seconds: number;
  label: string;
}

export interface AiMessage {
  id: Id;
  role: 'user' | 'assistant' | 'system';
  content: string;
  createdAt: ISODate;
  references?: AiReference[];
}

export interface AiConversation {
  id: Id;
  videoId?: Id;
  messages: AiMessage[];
  createdAt: ISODate;
}

export interface AiUsage {
  id: Id;
  userId: Id;
  task: AiTask;
  provider: string;
  model: string;
  inputTokens: number;
  outputTokens: number;
  costUsd?: number;
  status: 'ok' | 'error' | 'rate_limited';
  createdAt: ISODate;
}

/* -------------------------------------------------------------------------- */
/* Music                                                                      */
/* -------------------------------------------------------------------------- */

export interface MusicTrack {
  id: Id;
  title: string;
  artist: string;
  album?: string;
  durationSeconds: number;
  artworkSeed: string;
  /** Local asset URI or an officially licensed stream. Never a scraped URL. */
  audioUri: string;
  source: 'local' | 'licensed' | 'user';
}

export interface Playlist {
  id: Id;
  name: string;
  description?: string;
  trackIds: Id[];
  createdAt: ISODate;
  system?: boolean;
}

export interface MusicReference {
  id: Id;
  title: string;
  artist?: string;
  url: string;
  source: 'external_youtube_music';
  createdAt: ISODate;
}
