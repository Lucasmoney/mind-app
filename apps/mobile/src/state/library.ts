import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type {
  AiConversation,
  AiMessage,
  Collection,
  ConnectionStatus,
  KnowledgeConcept,
  KnowledgeConnection,
  MindMap,
  MindMapEdge,
  MindMapNode,
  Note,
  Quiz,
  QuizAttempt,
  SavedList,
  SavedVideo,
  Summary,
  Transcript,
  WatchProgress,
} from '@mind/core';
import { mindStorage } from '@/data/local/storage';
import { uid } from '@/lib/format';

interface LibraryStore {
  savedVideos: SavedVideo[];
  likedVideoIds: string[];
  progress: Record<string, WatchProgress>;
  notes: Note[];
  collections: Collection[];
  summaries: Summary[];
  mindmaps: MindMap[];
  concepts: KnowledgeConcept[];
  connections: KnowledgeConnection[];
  quizzes: Quiz[];
  attempts: QuizAttempt[];
  conversations: AiConversation[];
  transcripts: Record<string, Transcript>;

  savedList: (videoId: string) => SavedList | undefined;
  toggleSaved: (videoId: string, list?: SavedList) => void;
  toggleLike: (videoId: string) => void;
  recordProgress: (input: {
    videoId: string;
    positionSeconds: number;
    durationSeconds: number;
    foregroundDelta?: number;
    backgroundDelta?: number;
  }) => void;
  clearHistory: () => void;

  addNote: (input: { videoId?: string; title: string; body: string; tags?: string[] }) => Note;
  updateNote: (id: string, patch: Partial<Pick<Note, 'title' | 'body' | 'tags'>>) => void;
  deleteNote: (id: string) => void;

  addSummary: (summary: Summary) => void;
  deleteSummary: (id: string) => void;

  addMindMap: (input: { videoId?: string; title: string; nodes: MindMapNode[]; edges: MindMapEdge[]; source: 'ai' | 'user' }) => MindMap;
  updateMindMap: (id: string, patch: Partial<Pick<MindMap, 'title' | 'nodes' | 'edges'>>) => void;
  deleteMindMap: (id: string) => void;

  addConcept: (input: { name: string; explanation: string; categoryId?: string; videoId?: string; origin?: string }) => KnowledgeConcept;
  updateConcept: (id: string, patch: Partial<Pick<KnowledgeConcept, 'name' | 'explanation' | 'note' | 'categoryId'>>) => void;
  deleteConcept: (id: string) => void;
  addConnection: (input: { fromConceptId: string; toConceptId: string; relation: string; status?: ConnectionStatus; createdBy?: 'user' | 'ai' }) => void;
  setConnectionStatus: (id: string, status: ConnectionStatus) => void;

  createCollection: (name: string, description?: string) => Collection;
  addVideoToCollection: (collectionId: string, videoId: string) => void;
  addConceptToCollection: (collectionId: string, conceptId: string) => void;
  deleteCollection: (id: string) => void;

  saveQuiz: (quiz: Quiz) => void;
  recordAttempt: (attempt: QuizAttempt) => void;

  appendMessage: (input: { conversationId?: string; videoId?: string; message: AiMessage }) => string;
  clearConversation: (id: string) => void;

  saveTranscript: (transcript: Transcript) => void;

  exportAll: () => string;
  resetLibrary: () => void;
}

const empty = {
  savedVideos: [] as SavedVideo[],
  likedVideoIds: [] as string[],
  progress: {} as Record<string, WatchProgress>,
  notes: [] as Note[],
  collections: [] as Collection[],
  summaries: [] as Summary[],
  mindmaps: [] as MindMap[],
  concepts: [] as KnowledgeConcept[],
  connections: [] as KnowledgeConnection[],
  quizzes: [] as Quiz[],
  attempts: [] as QuizAttempt[],
  conversations: [] as AiConversation[],
  transcripts: {} as Record<string, Transcript>,
};

export const useLibraryStore = create<LibraryStore>()(
  persist(
    (set, get) => ({
      ...empty,

      savedList: (videoId) => get().savedVideos.find((entry) => entry.videoId === videoId)?.list,

      toggleSaved: (videoId, list = 'favorites') =>
        set((state) => {
          const existing = state.savedVideos.find((entry) => entry.videoId === videoId);
          if (existing && existing.list === list) {
            return { savedVideos: state.savedVideos.filter((entry) => entry.videoId !== videoId) };
          }
          if (existing) {
            return {
              savedVideos: state.savedVideos.map((entry) =>
                entry.videoId === videoId ? { ...entry, list, savedAt: new Date().toISOString() } : entry,
              ),
            };
          }
          return {
            savedVideos: [{ videoId, list, savedAt: new Date().toISOString() }, ...state.savedVideos],
          };
        }),

      toggleLike: (videoId) =>
        set((state) => ({
          likedVideoIds: state.likedVideoIds.includes(videoId)
            ? state.likedVideoIds.filter((id) => id !== videoId)
            : [videoId, ...state.likedVideoIds],
        })),

      recordProgress: ({ videoId, positionSeconds, durationSeconds, foregroundDelta = 0, backgroundDelta = 0 }) =>        set((state) => {
          const previous = state.progress[videoId];
          const safeDuration = Math.max(1, durationSeconds);
          const position = Math.max(0, Math.min(positionSeconds, safeDuration));
          const next: WatchProgress = {
            videoId,
            positionSeconds: position,
            durationSeconds: safeDuration,
            completed: position / safeDuration >= 0.9,
            foregroundSeconds: (previous?.foregroundSeconds ?? 0) + Math.max(0, foregroundDelta),
            backgroundSeconds: (previous?.backgroundSeconds ?? 0) + Math.max(0, backgroundDelta),
            updatedAt: new Date().toISOString(),
          };
          return { progress: { ...state.progress, [videoId]: next } };
        }),

      clearHistory: () => set({ progress: {} }),

      addNote: (input) => {
        const now = new Date().toISOString();
        const note: Note = {
          id: uid('note'),
          title: input.title.trim() || 'Sem título',
          body: input.body,
          tags: input.tags ?? [],
          createdAt: now,
          updatedAt: now,
          ...(input.videoId ? { videoId: input.videoId } : {}),
        };
        set({ notes: [note, ...get().notes] });
        return note;
      },

      updateNote: (id, patch) =>
        set({
          notes: get().notes.map((note) =>
            note.id === id ? { ...note, ...patch, updatedAt: new Date().toISOString() } : note,
          ),
        }),

      deleteNote: (id) => set({ notes: get().notes.filter((note) => note.id !== id) }),

      addSummary: (summary) => set({ summaries: [summary, ...get().summaries] }),
      deleteSummary: (id) => set({ summaries: get().summaries.filter((summary) => summary.id !== id) }),

      addMindMap: (input) => {
        const now = new Date().toISOString();
        const map: MindMap = {
          id: uid('map'),
          title: input.title,
          nodes: input.nodes,
          edges: input.edges,
          source: input.source,
          createdAt: now,
          updatedAt: now,
          ...(input.videoId ? { videoId: input.videoId } : {}),
        };
        set({ mindmaps: [map, ...get().mindmaps] });
        return map;
      },

      updateMindMap: (id, patch) =>
        set({
          mindmaps: get().mindmaps.map((map) =>
            map.id === id ? { ...map, ...patch, updatedAt: new Date().toISOString() } : map,
          ),
        }),

      deleteMindMap: (id) => set({ mindmaps: get().mindmaps.filter((map) => map.id !== id) }),

      addConcept: (input) => {
        const concept: KnowledgeConcept = {
          id: uid('concept'),
          name: input.name.trim(),
          explanation: input.explanation.trim(),
          videoIds: input.videoId ? [input.videoId] : [],
          createdAt: new Date().toISOString(),
          ...(input.categoryId ? { categoryId: input.categoryId } : {}),
          ...(input.origin ? { origin: input.origin } : {}),
        };
        set({ concepts: [concept, ...get().concepts] });
        return concept;
      },

      updateConcept: (id, patch) =>
        set({
          concepts: get().concepts.map((concept) => (concept.id === id ? { ...concept, ...patch } : concept)),
        }),

      deleteConcept: (id) =>
        set({
          concepts: get().concepts.filter((concept) => concept.id !== id),
          connections: get().connections.filter(
            (connection) => connection.fromConceptId !== id && connection.toConceptId !== id,
          ),
        }),

      addConnection: (input) => {
        const exists = get().connections.some(
          (connection) =>
            connection.fromConceptId === input.fromConceptId &&
            connection.toConceptId === input.toConceptId,
        );
        if (exists) return;
        const connection: KnowledgeConnection = {
          id: uid('connection'),
          fromConceptId: input.fromConceptId,
          toConceptId: input.toConceptId,
          relation: input.relation,
          status: input.status ?? 'accepted',
          createdBy: input.createdBy ?? 'user',
        };
        set({ connections: [connection, ...get().connections] });
      },

      setConnectionStatus: (id, status) =>
        set({
          connections: get().connections.map((connection) =>
            connection.id === id ? { ...connection, status } : connection,
          ),
        }),

      createCollection: (name, description) => {
        const collection: Collection = {
          id: uid('collection'),
          name: name.trim() || 'Nova coleção',
          videoIds: [],
          conceptIds: [],
          createdAt: new Date().toISOString(),
          ...(description ? { description } : {}),
        };
        set({ collections: [collection, ...get().collections] });
        return collection;
      },

      addVideoToCollection: (collectionId, videoId) =>
        set({
          collections: get().collections.map((collection) =>
            collection.id === collectionId && !collection.videoIds.includes(videoId)
              ? { ...collection, videoIds: [...collection.videoIds, videoId] }
              : collection,
          ),
        }),

      addConceptToCollection: (collectionId, conceptId) =>
        set({
          collections: get().collections.map((collection) =>
            collection.id === collectionId && !collection.conceptIds.includes(conceptId)
              ? { ...collection, conceptIds: [...collection.conceptIds, conceptId] }
              : collection,
          ),
        }),

      deleteCollection: (id) =>
        set({ collections: get().collections.filter((collection) => collection.id !== id) }),

      saveQuiz: (quiz) =>
        set((state) => ({
          quizzes: state.quizzes.some((item) => item.id === quiz.id)
            ? state.quizzes.map((item) => (item.id === quiz.id ? quiz : item))
            : [quiz, ...state.quizzes],
        })),
      recordAttempt: (attempt) => set({ attempts: [attempt, ...get().attempts] }),

      appendMessage: ({ conversationId, videoId, message }) => {
        if (conversationId) {
          set({
            conversations: get().conversations.map((conversation) =>
              conversation.id === conversationId
                ? { ...conversation, messages: [...conversation.messages, message] }
                : conversation,
            ),
          });
          return conversationId;
        }
        const id = uid('conversation');
        set({
          conversations: [
            {
              id,
              messages: [message],
              createdAt: new Date().toISOString(),
              ...(videoId ? { videoId } : {}),
            },
            ...get().conversations,
          ],
        });
        return id;
      },

      clearConversation: (id) =>
        set({ conversations: get().conversations.filter((conversation) => conversation.id !== id) }),

      saveTranscript: (transcript) =>
        set({ transcripts: { ...get().transcripts, [transcript.videoId]: transcript } }),

      exportAll: () =>
        JSON.stringify(
          {
            exportedAt: new Date().toISOString(),
            app: 'MIND',
            library: {
              savedVideos: get().savedVideos,
              progress: get().progress,
              notes: get().notes,
              collections: get().collections,
              summaries: get().summaries,
              mindmaps: get().mindmaps,
              concepts: get().concepts,
              connections: get().connections,
              quizzes: get().quizzes,
              attempts: get().attempts,
              conversations: get().conversations,
            },
          },
          null,
          2,
        ),

      resetLibrary: () => set({ ...empty }),
    }),
    { name: 'mind.library', storage: mindStorage, version: 1 },
  ),
);
