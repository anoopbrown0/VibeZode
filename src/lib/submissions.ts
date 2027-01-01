import {
  collection,
  deleteDoc,
  deleteField,
  doc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  type Timestamp,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from './firebase';
import { isValidCoverImageData } from './imageUpload';
import { resolveCoverFromMedia, sanitizeMediaList, type ProjectMediaItem } from './media';
import type { PromptSource } from '../data/promptAudit';
import type { ProjectCategory, ShowcaseProject } from '../data/projects';

export const SUBMISSIONS_COLLECTION = 'submissions';
export const URL_PATTERN = /^https?:\/\/[a-zA-Z0-9.-]+(:[0-9]+)?(\/.*)?$/;
export const MIN_SUBMISSION_PROMPT_WORDS = 1;

export interface SubmissionDoc {
  ownerId: string;
  title: string;
  category: ProjectCategory;
  genre?: string;
  summary: string;
  prompt: string;
  promptWords: number;
  aiPrompt?: string;
  promptSource?: PromptSource;
  websiteUrl: string;
  authorName: string;
  isPublic: boolean;
  coverImageData?: string;
  media?: ProjectMediaItem[];
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export function isValidWebsiteUrl(raw: string): boolean {
  const trimmed = raw.trim();
  if (trimmed.length < 8 || trimmed.length > 300) return false;
  return URL_PATTERN.test(trimmed);
}

export function normalizeWebsiteUrl(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  return `https://${trimmed}`;
}

export function mapSubmissionToProject(
  id: string,
  data: SubmissionDoc,
  indexNumber: number
): ShowcaseProject {
  const variantMap: Record<ProjectCategory, ShowcaseProject['proceduralVariant']> = {
    Game: 'vector-chess',
    App: 'monolith-grid',
    Dashboard: 'solar-arc',
  };

  let released = 'January 2027';
  let addedAtMs = Date.now();
  try {
    if (data.createdAt && typeof data.createdAt.toDate === 'function') {
      const dt = data.createdAt.toDate();
      addedAtMs = dt.getTime();
      released = dt.toLocaleDateString('en-US', {
        month: 'long',
        year: 'numeric',
      });
    } else if (data.createdAt && typeof data.createdAt.toMillis === 'function') {
      addedAtMs = data.createdAt.toMillis();
      released = new Date(addedAtMs).toLocaleDateString('en-US', {
        month: 'long',
        year: 'numeric',
      });
    }
  } catch {
    released = 'January 2027';
  }

  const sanitizedMedia = sanitizeMediaList(data.media);
  const coverFromData =
    data.coverImageData && isValidCoverImageData(data.coverImageData)
      ? data.coverImageData
      : undefined;
  const coverUrl = resolveCoverFromMedia(sanitizedMedia, coverFromData);
  const isRecent = Date.now() - addedAtMs < 14 * 24 * 60 * 60 * 1000;

  return {
    id,
    ownerId: data.ownerId,
    index: String(indexNumber).padStart(2, '0'),
    title: data.title,
    category: data.category,
    ...(data.genre?.trim() ? { genre: data.genre.trim().slice(0, 40) } : {}),
    summary: data.summary,
    description: data.summary,
    prompt: data.prompt,
    promptWords: data.promptWords,
    ...(data.aiPrompt ? { aiPrompt: data.aiPrompt } : {}),
    promptSource: data.promptSource ?? 'creator',
    websiteUrl: data.websiteUrl,
    year: new Date(addedAtMs).getFullYear(),
    released,
    addedAtMs,
    isNew: isRecent,
    author: data.authorName,
    highlights: [
      `Submitted live build hosted at ${data.websiteUrl.replace(/^https?:\/\//, '').split('/')[0]}`,
      `Generated from a single ${data.promptWords}-word prompt`,
      'Stored in the community showcase archive',
    ],
    imageUrl: coverUrl,
    imageAlt: coverUrl ? `${data.title} preview image` : undefined,
    ...(sanitizedMedia.length > 0 ? { media: sanitizedMedia } : {}),
    proceduralVariant: variantMap[data.category],
    span: 'normal',
    isUserSubmitted: true,
  };
}

export const REMOVED_AUTO_IMPORT_IDS = new Set<string>([
  'sub_1798813113559_mqx41i',
  'sub_1798813114506_hgckk5',
  'sub_1798813114791_upj8mi',
  'sub_1798813115110_t09lg4',
  'sub_1798813115404_cyhxw2',
  'sub_1798813115710_o2s4fg',
  'sub_1798813115974_uy4s49',
  'sub_1798813116242_gvjjpg',
  'sub_1798813116567_trko1e',
  'sub_1798813116833_k8kc8i',
  'sub_1798813117114_yxhz1g',
  'sub_1798813117393_bb4x6t',
]);

export async function purgeRemovedAutoImports(): Promise<void> {
  const storageKey = 'vibezode_purged_bitrunlog_batch_v1';
  try {
    if (localStorage.getItem(storageKey) === 'done') return;
  } catch {
    // ignore storage errors
  }

  let hadFailure = false;
  await Promise.all(
    Array.from(REMOVED_AUTO_IMPORT_IDS).map(async (id) => {
      try {
        await deleteDoc(doc(db, SUBMISSIONS_COLLECTION, id));
      } catch {
        hadFailure = true;
      }
    })
  );

  if (!hadFailure) {
    try {
      localStorage.setItem(storageKey, 'done');
    } catch {
      // ignore storage errors
    }
  }
}

export async function fetchPublicSubmissions(): Promise<Array<{ id: string; data: SubmissionDoc }>> {
  const path = SUBMISSIONS_COLLECTION;
  try {
    const q = query(
      collection(db, path),
      where('isPublic', '==', true),
      orderBy('createdAt', 'desc'),
      limit(40)
    );
    const snapshot = await getDocs(q);
    return snapshot.docs
      .filter((d) => !REMOVED_AUTO_IMPORT_IDS.has(d.id))
      .map((d) => ({ id: d.id, data: d.data() as SubmissionDoc }));
  } catch (error) {
    // Handle missing composite index gracefully by falling back to unordered scoped query
    if (error instanceof Error && error.message.toLowerCase().includes('index')) {
      try {
        const fallbackQ = query(
          collection(db, path),
          where('isPublic', '==', true),
          limit(40)
        );
        const snap = await getDocs(fallbackQ);
        const docs = snap.docs
          .filter((d) => !REMOVED_AUTO_IMPORT_IDS.has(d.id))
          .map((d) => ({ id: d.id, data: d.data() as SubmissionDoc }));
        docs.sort((a, b) => {
          const aMs = a.data.createdAt && typeof a.data.createdAt.toMillis === 'function'
            ? a.data.createdAt.toMillis()
            : 0;
          const bMs = b.data.createdAt && typeof b.data.createdAt.toMillis === 'function'
            ? b.data.createdAt.toMillis()
            : 0;
          return bMs - aMs;
        });
        return docs;
      } catch (innerError) {
        handleFirestoreError(innerError, OperationType.LIST, path);
      }
    }
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function createSubmission(input: {
  id: string;
  ownerId: string;
  title: string;
  category: ProjectCategory;
  genre?: string;
  summary: string;
  prompt: string;
  promptWords: number;
  promptSource?: PromptSource;
  websiteUrl: string;
  authorName: string;
  coverImageData?: string;
  media?: ProjectMediaItem[];
}): Promise<void> {
  const docPath = `${SUBMISSIONS_COLLECTION}/${input.id}`;
  const cleanPrompt = input.prompt.trim();
  const actualWords = cleanPrompt.split(/\s+/).filter(Boolean).length;
  if (actualWords < MIN_SUBMISSION_PROMPT_WORDS) {
    throw new Error('Please enter a prompt.');
  }

  const sanitizedMedia = sanitizeMediaList(input.media);
  const coverFromMedia = resolveCoverFromMedia(sanitizedMedia);
  const effectiveCover =
    input.coverImageData && isValidCoverImageData(input.coverImageData)
      ? input.coverImageData
      : coverFromMedia && coverFromMedia.startsWith('data:image/') && isValidCoverImageData(coverFromMedia)
        ? coverFromMedia
        : undefined;

  const payload: Record<string, unknown> = {
    ownerId: input.ownerId.slice(0, 128),
    title: input.title.trim().slice(0, 80),
    category: input.category,
    summary: input.summary.trim().slice(0, 240),
    prompt: cleanPrompt,
    promptWords: Math.max(1, actualWords),
    promptSource: input.promptSource ?? 'creator',
    websiteUrl: input.websiteUrl.trim().slice(0, 300),
    authorName: input.authorName.trim().slice(0, 60) || 'Creator',
    isPublic: true,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  const cleanGenre = input.genre?.trim().slice(0, 40);
  if (cleanGenre) {
    payload.genre = cleanGenre;
  }
  if (effectiveCover) {
    payload.coverImageData = effectiveCover;
  }
  if (sanitizedMedia.length > 0) {
    payload.media = sanitizedMedia;
  }

  try {
    await setDoc(doc(db, SUBMISSIONS_COLLECTION, input.id), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, docPath);
  }
}

export async function updateSubmissionCoverImage(
  id: string,
  coverImageData: string | null
): Promise<void> {
  const docPath = `${SUBMISSIONS_COLLECTION}/${id}`;
  if (coverImageData !== null && !isValidCoverImageData(coverImageData)) {
    throw new Error('Uploaded image failed format validation.');
  }

  try {
    await updateDoc(doc(db, SUBMISSIONS_COLLECTION, id), {
      coverImageData: coverImageData === null ? deleteField() : coverImageData,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, docPath);
  }
}

export async function removeSubmission(id: string): Promise<void> {
  const docPath = `${SUBMISSIONS_COLLECTION}/${id}`;
  try {
    await deleteDoc(doc(db, SUBMISSIONS_COLLECTION, id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, docPath);
  }
}

export async function fetchUserBookmarks(userId: string): Promise<string[]> {
  const path = `users/${userId}/bookmarks`;
  try {
    const q = query(
      collection(db, 'users', userId, 'bookmarks'),
      where('ownerId', '==', userId),
      limit(100)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.id);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function saveUserBookmark(userId: string, projectId: string): Promise<void> {
  const docPath = `users/${userId}/bookmarks/${projectId}`;
  try {
    await setDoc(doc(db, 'users', userId, 'bookmarks', projectId), {
      ownerId: userId,
      projectId,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, docPath);
  }
}

export async function deleteUserBookmark(userId: string, projectId: string): Promise<void> {
  const docPath = `users/${userId}/bookmarks/${projectId}`;
  try {
    await deleteDoc(doc(db, 'users', userId, 'bookmarks', projectId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, docPath);
  }
}
