import {
  ArenaModel,
  BattleWinner,
  LeaderboardCategory,
  LeaderboardEntry,
} from './models';

export function expectedScore(ratingA: number, ratingB: number): number {
  return 1 / (1 + Math.pow(10, (ratingB - ratingA) / 400));
}

export function calculateEloPair(
  ratingA: number,
  ratingB: number,
  winner: BattleWinner,
  kFactor = 24,
): {nextA: number; nextB: number; deltaA: number; deltaB: number} {
  const expA = expectedScore(ratingA, ratingB);
  const expB = 1 - expA;

  let actualA = 0.5;
  let actualB = 0.5;

  if (winner === 'A') {
    actualA = 1;
    actualB = 0;
  } else if (winner === 'B') {
    actualA = 0;
    actualB = 1;
  } else if (winner === 'both_bad') {
    actualA = 0.25;
    actualB = 0.25;
  }

  const deltaA = Math.round(kFactor * (actualA - expA));
  const deltaB = Math.round(kFactor * (actualB - expB));

  return {
    nextA: ratingA + deltaA,
    nextB: ratingB + deltaB,
    deltaA,
    deltaB,
  };
}

export function applyBattleVote(
  entries: LeaderboardEntry[],
  modelAId: string,
  modelBId: string,
  winner: BattleWinner,
  category: LeaderboardCategory = 'overall',
): LeaderboardEntry[] {
  const entryA = entries.find((e) => e.modelId === modelAId);
  const entryB = entries.find((e) => e.modelId === modelBId);
  if (!entryA || !entryB || modelAId === modelBId) {
    return entries;
  }

  const overall = calculateEloPair(entryA.overallElo, entryB.overallElo, winner);
  const coding =
    category === 'coding'
      ? calculateEloPair(entryA.codingElo, entryB.codingElo, winner)
      : null;
  const packages =
    category === 'packages'
      ? calculateEloPair(entryA.packagesElo, entryB.packagesElo, winner)
      : null;
  const spatial =
    category === 'spatial'
      ? calculateEloPair(entryA.spatialElo, entryB.spatialElo, winner)
      : null;

  return entries.map((entry) => {
    if (entry.modelId === modelAId) {
      return {
        ...entry,
        overallElo: overall.nextA,
        codingElo: coding ? coding.nextA : entry.codingElo,
        packagesElo: packages ? packages.nextA : entry.packagesElo,
        spatialElo: spatial ? spatial.nextA : entry.spatialElo,
        wins: entry.wins + (winner === 'A' ? 1 : 0),
        losses: entry.losses + (winner === 'B' || winner === 'both_bad' ? 1 : 0),
        ties: entry.ties + (winner === 'tie' ? 1 : 0),
        votes: entry.votes + 1,
      };
    }
    if (entry.modelId === modelBId) {
      return {
        ...entry,
        overallElo: overall.nextB,
        codingElo: coding ? coding.nextB : entry.codingElo,
        packagesElo: packages ? packages.nextB : entry.packagesElo,
        spatialElo: spatial ? spatial.nextB : entry.spatialElo,
        wins: entry.wins + (winner === 'B' ? 1 : 0),
        losses: entry.losses + (winner === 'A' || winner === 'both_bad' ? 1 : 0),
        ties: entry.ties + (winner === 'tie' ? 1 : 0),
        votes: entry.votes + 1,
      };
    }
    return entry;
  });
}

export function getCategoryRating(
  entry: LeaderboardEntry,
  category: LeaderboardCategory,
): number {
  switch (category) {
    case 'coding':
      return entry.codingElo;
    case 'packages':
      return entry.packagesElo;
    case 'spatial':
      return entry.spatialElo;
    default:
      return entry.overallElo;
  }
}

export function sortLeaderboard(
  entries: LeaderboardEntry[],
  category: LeaderboardCategory,
  searchQuery = '',
): LeaderboardEntry[] {
  const q = searchQuery.trim().toLowerCase();
  const filtered = q
    ? entries.filter(
        (e) =>
          e.name.toLowerCase().includes(q) ||
          e.provider.toLowerCase().includes(q) ||
          e.modelId.toLowerCase().includes(q),
      )
    : entries;

  return [...filtered].sort(
    (a, b) => getCategoryRating(b, category) - getCategoryRating(a, category),
  );
}

export function pickBlindPair(
  models: ArenaModel[],
  rng: () => number = Math.random,
): [ArenaModel, ArenaModel] {
  if (models.length < 2) {
    throw new Error('At least two models are required for a battle pair.');
  }
  const idxA = Math.floor(rng() * models.length);
  let idxB = Math.floor(rng() * (models.length - 1));
  if (idxB >= idxA) {
    idxB += 1;
  }
  return [models[idxA], models[idxB]];
}
