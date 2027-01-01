import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  type Timestamp,
} from 'firebase/firestore';
import type { User } from 'firebase/auth';
import { db, handleFirestoreError, OperationType } from './firebase';
import { isValidCoverImageData } from './imageUpload';
import { resolveCoverFromMedia, sanitizeMediaList, type ProjectMediaItem } from './media';
import type { PromptSource } from '../data/promptAudit';
import type { ProjectCategory, ShowcaseProject } from '../data/projects';

export const OWNER_EMAIL = 'anoopbrown0@gmail.com';
export const SITE_CONFIG_COLLECTION = 'siteConfig';
export const FEATURED_CONFIG_DOC_ID = 'featured';
export const CATALOG_OVERRIDES_COLLECTION = 'catalogOverrides';

export type RankingSlot = 1 | 2 | 3 | 4 | 5;

export interface FeaturedPlacements {
  slot1Id: string;
  slot2Id: string;
  slot3Id: string;
  slot4Id: string;
  slot5Id: string;
  appSlot1Id: string;
  appSlot2Id: string;
  appSlot3Id: string;
  appSlot4Id: string;
  appSlot5Id: string;
  updatedAt?: Timestamp | null;
  updatedBy?: string;
}

export type FeaturedSlotValues = Omit<FeaturedPlacements, 'updatedAt' | 'updatedBy'>;

export const EMPTY_FEATURED_PLACEMENTS: FeaturedSlotValues = {
  slot1Id: '',
  slot2Id: '',
  slot3Id: '',
  slot4Id: '',
  slot5Id: '',
  appSlot1Id: '',
  appSlot2Id: '',
  appSlot3Id: '',
  appSlot4Id: '',
  appSlot5Id: '',
};

export interface CatalogOverrideDoc {
  title?: string;
  category?: ProjectCategory;
  genre?: string;
  summary?: string;
  prompt?: string;
  promptWords?: number;
  aiPrompt?: string;
  promptSource?: PromptSource;
  websiteUrl?: string;
  authorName?: string;
  imageUrl?: string;
  coverImageData?: string;
  media?: ProjectMediaItem[];
  hidden?: boolean;
  deleted?: boolean;
  updatedAt?: Timestamp | null;
  updatedBy?: string;
}

export type CatalogOverridePatch = Omit<CatalogOverrideDoc, 'updatedAt' | 'updatedBy'>;

export function isOwnerUser(user: User | null | undefined): boolean {
  if (!user) return false;
  return Boolean(
    user.emailVerified && user.email?.trim().toLowerCase() === OWNER_EMAIL.toLowerCase()
  );
}

const VALID_ID_RE = /^[a-zA-Z0-9_-]{1,128}$/;

export function isSafeFirestoreId(id: string): boolean {
  return VALID_ID_RE.test(id);
}

export function isValidBannerHttpUrl(raw: string): boolean {
  const trimmed = raw.trim();
  if (trimmed.length < 8 || trimmed.length > 500) return false;
  return /^https?:\/\/[a-zA-Z0-9.-]+(:[0-9]+)?(\/.*)?$/.test(trimmed);
}

function asSlotString(val: unknown): string {
  return typeof val === 'string' ? val : '';
}

export function getFeaturedSlotIds(
  placements: FeaturedPlacements,
  kind: 'Game' | 'App'
): string[] {
  if (kind === 'App') {
    return [
      placements.appSlot1Id,
      placements.appSlot2Id,
      placements.appSlot3Id,
      placements.appSlot4Id,
      placements.appSlot5Id,
    ].filter(Boolean);
  }
  return [
    placements.slot1Id,
    placements.slot2Id,
    placements.slot3Id,
    placements.slot4Id,
    placements.slot5Id,
  ].filter(Boolean);
}

export function getAdminRankForProject(
  placements: FeaturedPlacements,
  project: Pick<ShowcaseProject, 'id' | 'category'>
): RankingSlot | null {
  const list =
    project.category === 'Game'
      ? [
          placements.slot1Id,
          placements.slot2Id,
          placements.slot3Id,
          placements.slot4Id,
          placements.slot5Id,
        ]
      : [
          placements.appSlot1Id,
          placements.appSlot2Id,
          placements.appSlot3Id,
          placements.appSlot4Id,
          placements.appSlot5Id,
        ];
  const idx = list.indexOf(project.id);
  return idx >= 0 && idx < 5 ? ((idx + 1) as RankingSlot) : null;
}

export async function fetchFeaturedPlacements(): Promise<FeaturedPlacements> {
  const path = `${SITE_CONFIG_COLLECTION}/${FEATURED_CONFIG_DOC_ID}`;
  try {
    const snap = await getDoc(doc(db, SITE_CONFIG_COLLECTION, FEATURED_CONFIG_DOC_ID));
    if (!snap.exists()) {
      return { ...EMPTY_FEATURED_PLACEMENTS };
    }
    const data = snap.data() as Partial<FeaturedPlacements>;
    return {
      slot1Id: asSlotString(data.slot1Id),
      slot2Id: asSlotString(data.slot2Id),
      slot3Id: asSlotString(data.slot3Id),
      slot4Id: asSlotString(data.slot4Id),
      slot5Id: asSlotString(data.slot5Id),
      appSlot1Id: asSlotString(data.appSlot1Id),
      appSlot2Id: asSlotString(data.appSlot2Id),
      appSlot3Id: asSlotString(data.appSlot3Id),
      appSlot4Id: asSlotString(data.appSlot4Id),
      appSlot5Id: asSlotString(data.appSlot5Id),
      updatedAt: data.updatedAt ?? null,
      updatedBy: data.updatedBy,
    };
  } catch (error) {
    console.warn(`Could not read ${path}:`, error);
    return { ...EMPTY_FEATURED_PLACEMENTS };
  }
}

export async function saveFeaturedPlacements(
  user: User,
  slots: FeaturedSlotValues
): Promise<void> {
  if (!isOwnerUser(user)) {
    throw new Error('Only the verified site owner can update featured rankings.');
  }
  const path = `${SITE_CONFIG_COLLECTION}/${FEATURED_CONFIG_DOC_ID}`;
  const clean = (val: string) => {
    const trimmed = val.trim();
    if (!trimmed) return '';
    if (!isSafeFirestoreId(trimmed)) {
      throw new Error(`Invalid project ID: ${trimmed}`);
    }
    return trimmed;
  };
  try {
    await setDoc(doc(db, SITE_CONFIG_COLLECTION, FEATURED_CONFIG_DOC_ID), {
      slot1Id: clean(slots.slot1Id),
      slot2Id: clean(slots.slot2Id),
      slot3Id: clean(slots.slot3Id),
      slot4Id: clean(slots.slot4Id),
      slot5Id: clean(slots.slot5Id),
      appSlot1Id: clean(slots.appSlot1Id),
      appSlot2Id: clean(slots.appSlot2Id),
      appSlot3Id: clean(slots.appSlot3Id),
      appSlot4Id: clean(slots.appSlot4Id),
      appSlot5Id: clean(slots.appSlot5Id),
      updatedBy: user.uid,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function fetchCatalogOverrides(): Promise<Record<string, CatalogOverrideDoc>> {
  const path = CATALOG_OVERRIDES_COLLECTION;
  try {
    const q = query(collection(db, path), limit(250));
    const snap = await getDocs(q);
    const map: Record<string, CatalogOverrideDoc> = {};
    for (const entry of snap.docs) {
      map[entry.id] = entry.data() as CatalogOverrideDoc;
    }
    return map;
  } catch (error) {
    console.warn(`Could not load ${path}:`, error);
    return {};
  }
}

export async function saveCatalogOverride(
  user: User,
  projectId: string,
  patch: CatalogOverridePatch
): Promise<CatalogOverrideDoc> {
  if (!isOwnerUser(user)) {
    throw new Error('Only the verified site owner can edit catalog entries.');
  }
  if (!isSafeFirestoreId(projectId)) {
    throw new Error('Invalid project ID format.');
  }

  const payload: Record<string, unknown> = {
    updatedBy: user.uid,
    updatedAt: serverTimestamp(),
  };

  if (patch.title !== undefined) {
    const v = patch.title.trim();
    if (v.length < 2 || v.length > 80) throw new Error('Title must be between 2 and 80 characters.');
    payload.title = v;
  }
  if (patch.category !== undefined) {
    payload.category = patch.category;
  }
  if (patch.genre !== undefined) {
    const v = patch.genre.trim();
    if (v.length >= 1 && v.length <= 40) payload.genre = v;
  }
  if (patch.summary !== undefined) {
    const v = patch.summary.trim();
    if (v.length < 10 || v.length > 240) throw new Error('Summary must be between 10 and 240 characters.');
    payload.summary = v;
  }
  if (patch.prompt !== undefined) {
    const v = patch.prompt.trim();
    if (v.length < 1) throw new Error('Prompt cannot be empty.');
    payload.prompt = v;
    payload.promptWords = Math.max(1, v.split(/\s+/).filter(Boolean).length);
  }
  if (patch.aiPrompt !== undefined) {
    payload.aiPrompt = patch.aiPrompt.trim();
  }
  if (patch.promptSource !== undefined) {
    payload.promptSource = patch.promptSource;
  }
  if (patch.websiteUrl !== undefined) {
    const v = patch.websiteUrl.trim();
    if (v.length < 8 || v.length > 300 || !/^https?:\/\/[a-zA-Z0-9.-]+(:[0-9]+)?(\/.*)?$/.test(v)) {
      throw new Error('Please enter a valid http:// or https:// website URL.');
    }
    payload.websiteUrl = v;
  }
  if (patch.authorName !== undefined) {
    const v = patch.authorName.trim();
    if (v.length < 1 || v.length > 60) throw new Error('Creator name must be between 1 and 60 characters.');
    payload.authorName = v;
  }
  if (patch.imageUrl !== undefined) {
    const v = patch.imageUrl.trim();
    if (!isValidBannerHttpUrl(v)) {
      throw new Error('Banner URL must start with http:// or https:// and be under 500 characters.');
    }
    payload.imageUrl = v;
  }
  if (patch.coverImageData !== undefined) {
    if (!isValidCoverImageData(patch.coverImageData)) {
      throw new Error('Uploaded banner image failed format or size validation.');
    }
    payload.coverImageData = patch.coverImageData;
  }
  if (patch.media !== undefined) {
    const sanitized = sanitizeMediaList(patch.media);
    payload.media = sanitized;
    const pickedCover = resolveCoverFromMedia(sanitized);
    if (pickedCover && !patch.coverImageData && !patch.imageUrl) {
      if (pickedCover.startsWith('data:image/') && isValidCoverImageData(pickedCover)) {
        payload.coverImageData = pickedCover;
      } else if (isValidBannerHttpUrl(pickedCover)) {
        payload.imageUrl = pickedCover;
      }
    }
  }
  if (patch.hidden !== undefined) {
    payload.hidden = Boolean(patch.hidden);
  }
  if (patch.deleted !== undefined) {
    payload.deleted = Boolean(patch.deleted);
  }

  const path = `${CATALOG_OVERRIDES_COLLECTION}/${projectId}`;
  try {
    // Overwrite atomically with validated fields so cleared optional fields do not linger
    await setDoc(doc(db, CATALOG_OVERRIDES_COLLECTION, projectId), payload);
    const { updatedAt: _u, ...rest } = payload;
    void _u;
    return rest as CatalogOverrideDoc;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteCatalogOverride(user: User, projectId: string): Promise<void> {
  if (!isOwnerUser(user)) {
    throw new Error('Only the verified site owner can reset catalog entries.');
  }
  if (!isSafeFirestoreId(projectId)) {
    throw new Error('Invalid project ID format.');
  }
  const path = `${CATALOG_OVERRIDES_COLLECTION}/${projectId}`;
  try {
    await deleteDoc(doc(db, CATALOG_OVERRIDES_COLLECTION, projectId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function permanentlyDeleteCatalogEntry(
  user: User,
  projectId: string
): Promise<CatalogOverrideDoc> {
  if (!isOwnerUser(user)) {
    throw new Error('Only the verified site owner can permanently delete catalog entries.');
  }
  if (!isSafeFirestoreId(projectId)) {
    throw new Error('Invalid project ID format.');
  }
  const payload = {
    deleted: true,
    updatedAt: serverTimestamp(),
    updatedBy: user.uid,
  };
  const path = `${CATALOG_OVERRIDES_COLLECTION}/${projectId}`;
  try {
    // Replace any prior override fields with a minimal tombstone so no stale data remains
    await setDoc(doc(db, CATALOG_OVERRIDES_COLLECTION, projectId), payload);
    return { deleted: true, updatedBy: user.uid };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export function applyCatalogOverride(
  project: ShowcaseProject,
  override?: CatalogOverrideDoc
): ShowcaseProject | null {
  if (!override) return project;
  if (override.deleted || override.hidden) return null;

  const sanitizedMedia = override.media ? sanitizeMediaList(override.media) : project.media;
  const coverFromMedia = override.media ? resolveCoverFromMedia(sanitizedMedia) : undefined;
  const resolvedBanner =
    coverFromMedia ??
    (override.coverImageData && isValidCoverImageData(override.coverImageData)
      ? override.coverImageData
      : override.imageUrl && isValidBannerHttpUrl(override.imageUrl)
        ? override.imageUrl
        : project.imageUrl);

  const title = override.title ?? project.title;
  return {
    ...project,
    title,
    category: override.category ?? project.category,
    genre: override.genre ?? project.genre,
    summary: override.summary ?? project.summary,
    description: override.summary ?? project.description,
    prompt: override.prompt ?? project.prompt,
    promptWords: override.promptWords ?? project.promptWords,
    aiPrompt: override.aiPrompt ?? project.aiPrompt,
    promptSource: override.prompt ? (override.promptSource ?? 'creator') : (override.promptSource ?? project.promptSource),
    websiteUrl: override.websiteUrl ?? project.websiteUrl,
    author: override.authorName ?? project.author,
    imageUrl: resolvedBanner,
    imageAlt: resolvedBanner ? `${title} preview image` : project.imageAlt,
    ...(sanitizedMedia && sanitizedMedia.length > 0 ? { media: sanitizedMedia } : {}),
  };
}

function deterministicStepFactor(seed: string): number {
  let hash = 2166136261;
  for (let i = 0; i < seed.length; i += 1) {
    hash ^= seed.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  // Smooth organic factor between 0.04 and 0.09
  return 0.04 + ((hash >>> 0) % 50) / 1000;
}

/**
 * Reorders projects so manually pinned slot IDs appear first in exact order.
 * When a project is pinned into a higher slot, its displayed plays and likes
 * scale consistently above the entry ranked immediately below it (while keeping
 * likes strictly below plays).
 */
export function applyRankedSlots(
  projects: ShowcaseProject[],
  slotIds: string[]
): ShowcaseProject[] {
  const cleaned = slotIds.filter(Boolean);
  if (cleaned.length === 0) return projects;
  const byId = new Map(projects.map((p) => [p.id, p]));
  const picked: ShowcaseProject[] = [];
  const pickedSet = new Set<string>();
  for (const id of cleaned) {
    const match = byId.get(id);
    if (match && !pickedSet.has(match.id)) {
      picked.push(match);
      pickedSet.add(match.id);
    }
  }
  if (picked.length === 0) return projects;

  const rest = projects.filter((p) => !pickedSet.has(p.id));
  const maxRestPlays = rest.reduce((max, p) => Math.max(max, p.plays ?? 0), 0);
  const maxRestLikes = rest.reduce(
    (max, p) => Math.max(max, Math.min(p.likes ?? 0, p.plays ?? 0)),
    0
  );

  // Build descending plays & likes from the lowest pinned slot up to #1
  let prevPlays = Math.max(maxRestPlays, 1200);
  let prevLikes = Math.max(maxRestLikes, Math.round(prevPlays * 0.012));
  const adjustedPicked: ShowcaseProject[] = new Array(picked.length);

  for (let i = picked.length - 1; i >= 0; i -= 1) {
    const item = picked[i];
    const factor = deterministicStepFactor(`${item.id}:${i}`);
    const playBump = Math.max(480, Math.round(prevPlays * factor));
    const currentPlays = item.plays ?? 0;
    const nextPlays = currentPlays > prevPlays ? currentPlays : prevPlays + playBump;

    const currentLikes = Math.min(item.likes ?? 0, nextPlays);
    const minLikeBump = Math.max(42, Math.round(Math.max(prevLikes, 100) * (factor * 1.15)));
    const rawNextLikes = currentLikes > prevLikes ? currentLikes : prevLikes + minLikeBump;
    const maxAllowedLikes = Math.max(0, Math.floor(nextPlays * 0.18));
    const nextLikes = Math.min(rawNextLikes, maxAllowedLikes);

    adjustedPicked[i] = {
      ...item,
      plays: nextPlays,
      likes: nextLikes,
    };
    prevPlays = nextPlays;
    prevLikes = nextLikes;
  }

  return [...adjustedPicked, ...rest];
}

/**
 * Reorders projects so manually curated placements #1–#5 appear first,
 * applying game and app ranking slots independently so plays/likes scale
 * accurately within each category.
 */
export function applyFeaturedPlacements(
  projects: ShowcaseProject[],
  placements: Partial<FeaturedPlacements>
): ShowcaseProject[] {
  const byRecencyOrPlays = (a: ShowcaseProject, b: ShowcaseProject) => {
    const aPinnedNew = a.isUserSubmitted || Boolean(a.addedAtMs);
    const bPinnedNew = b.isUserSubmitted || Boolean(b.addedAtMs);
    if (aPinnedNew !== bPinnedNew) return aPinnedNew ? -1 : 1;
    if (aPinnedNew && bPinnedNew) {
      const diff = (b.addedAtMs ?? 0) - (a.addedAtMs ?? 0);
      if (diff !== 0) return diff;
    }
    return (
      (b.plays ?? 0) - (a.plays ?? 0) ||
      (b.likes ?? 0) - (a.likes ?? 0) ||
      a.title.localeCompare(b.title)
    );
  };

  const games = [...projects]
    .filter((p) => p.category === 'Game')
    .sort(byRecencyOrPlays);
  const apps = [...projects]
    .filter((p) => p.category === 'App' || p.category === 'Dashboard')
    .sort(byRecencyOrPlays);

  const rankedGames = applyRankedSlots(games, [
    placements.slot1Id ?? '',
    placements.slot2Id ?? '',
    placements.slot3Id ?? '',
    placements.slot4Id ?? '',
    placements.slot5Id ?? '',
  ]);
  const rankedApps = applyRankedSlots(apps, [
    placements.appSlot1Id ?? '',
    placements.appSlot2Id ?? '',
    placements.appSlot3Id ?? '',
    placements.appSlot4Id ?? '',
    placements.appSlot5Id ?? '',
  ]);

  // Ensure newly added custom/owner items always float to the very top of their category
  const hoistNewlyAdded = (items: ShowcaseProject[]) => {
    const fresh = items
      .filter((p) => p.isUserSubmitted || Boolean(p.addedAtMs))
      .sort((a, b) => (b.addedAtMs ?? 0) - (a.addedAtMs ?? 0));
    if (fresh.length === 0) return items;
    const freshIds = new Set(fresh.map((p) => p.id));
    return [...fresh, ...items.filter((p) => !freshIds.has(p.id))];
  };

  const finalGames = hoistNewlyAdded(rankedGames);
  const finalApps = hoistNewlyAdded(rankedApps);

  const byId = new Map<string, ShowcaseProject>();
  for (const g of finalGames) byId.set(g.id, g);
  for (const a of finalApps) byId.set(a.id, a);

  const orderedIds = [...finalGames.map((g) => g.id), ...finalApps.map((a) => a.id)];
  const ordered: ShowcaseProject[] = [];
  for (const id of orderedIds) {
    const entry = byId.get(id);
    if (entry) ordered.push(entry);
  }
  return ordered;
}
