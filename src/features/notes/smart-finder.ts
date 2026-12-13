import type { Note } from './types';

export interface SearchOptions {
  searchIn?: ReadonlyArray<'title' | 'content' | 'tags'>;
  maxResults?: number;
  minScore?: number;
  boostRecent?: boolean;
}

export interface SearchResult {
  note: Note;
  score: number;
  matchType: 'exact_title' | 'title_contains' | 'tag_match' | 'content_match' | 'fuzzy_match';
}

const DEFAULT_OPTIONS: Required<SearchOptions> = {
  searchIn: ['title', 'content', 'tags'],
  maxResults: 20,
  minScore: 20,
  boostRecent: true,
};

function fuzzySubsequenceScore(query: string, target: string): number {
  let qi = 0;
  for (let ti = 0; ti < target.length && qi < query.length; ti++) {
    if (target[ti] === query[qi]) qi++;
  }
  return qi === query.length ? 30 : 0;
}

/**
 * Pure TypeScript SmartNoteFinder engine ported from shared-notes.
 * Executes safely on the Server (RSC) or Client without side effects.
 */
export function searchNotes(
  notes: readonly Note[],
  rawQuery: string,
  options: SearchOptions = {},
): SearchResult[] {
  const query = rawQuery.trim().toLowerCase();
  if (!query) return [];

  const opts = { ...DEFAULT_OPTIONS, ...options };
  const results: SearchResult[] = [];
  const now = Date.now();

  for (const note of notes) {
    let score = 0;
    let matchType: SearchResult['matchType'] = 'content_match';

    const title = note.title.toLowerCase();
    const content = note.content.toLowerCase();

    if (opts.searchIn.includes('title')) {
      if (title === query) {
        score += 100;
        matchType = 'exact_title';
      } else if (title.includes(query)) {
        score += 65;
        matchType = 'title_contains';
      }
    }

    if (opts.searchIn.includes('tags')) {
      if (note.tags.some((t) => t.toLowerCase().includes(query))) {
        score += 70;
        if (score === 70) matchType = 'tag_match';
      }
    }

    if (opts.searchIn.includes('content') && content.includes(query)) {
      score += 35;
    }

    if (score === 0 && opts.searchIn.includes('title')) {
      const fuzzy = fuzzySubsequenceScore(query, title);
      if (fuzzy > 0) {
        score += fuzzy;
        matchType = 'fuzzy_match';
      }
    }

    if (score > 0 && opts.boostRecent) {
      const ageDays = (now - new Date(note.createdAt).getTime()) / (1000 * 60 * 60 * 24);
      if (Number.isFinite(ageDays) && ageDays <= 7) {
        score += 10;
      }
    }

    if (score >= opts.minScore) {
      results.push({ note, score, matchType });
    }
  }

  return results.sort((a, b) => b.score - a.score).slice(0, opts.maxResults);
}
