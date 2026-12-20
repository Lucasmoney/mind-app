import {
  createGoogleRepository,
  type GoogleAccountRecord,
  type GoogleAccountTokenUpdate,
  type GoogleAccountUpsert,
  type GoogleRepository,
  type OAuthStateCreate,
  type OAuthStateRecord,
} from '../google/google.repository.js';
import type { PrismaClient } from '@prisma/client';

export type YoutubeOAuthAccountRecord = GoogleAccountRecord;
export type YoutubeOAuthAccountTokenUpdate = GoogleAccountTokenUpdate;
export type YoutubeOAuthAccountUpsert = GoogleAccountUpsert;
export type YoutubeOAuthStateCreate = OAuthStateCreate;
export type YoutubeOAuthStateRecord = OAuthStateRecord;
export type YoutubeOAuthRepository = GoogleRepository;

export function createYoutubeOAuthRepository(prisma: PrismaClient): YoutubeOAuthRepository {
  return createGoogleRepository(prisma);
}
