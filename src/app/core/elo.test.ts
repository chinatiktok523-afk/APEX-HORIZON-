import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyBattleVote,
  calculateEloPair,
  pickBlindPair,
  sortLeaderboard,
} from './elo';
import {ARENA_MODELS, INITIAL_LEADERBOARD} from './models';

test('calculateEloPair rewards winner and deducts from loser symmetrically on equal rating', () => {
  const res = calculateEloPair(1300, 1300, 'A', 24);
  assert.equal(res.deltaA, 12);
  assert.equal(res.deltaB, -12);
  assert.equal(res.nextA, 1312);
  assert.equal(res.nextB, 1288);
});

test('applyBattleVote updates overall and category Elo and increments win/loss/votes', () => {
  const updated = applyBattleVote(
    INITIAL_LEADERBOARD,
    'gemini-3-1-flash-lite',
    'gemini-4-hydrogen-deep',
    'A',
    'packages',
  );

  const winner = updated.find((e) => e.modelId === 'gemini-3-1-flash-lite');
  const loser = updated.find((e) => e.modelId === 'gemini-4-hydrogen-deep');
  assert.ok(winner && loser);
  assert.ok(winner.overallElo > 1228);
  assert.ok(winner.packagesElo > 1214);
  assert.equal(winner.wins, 20);
  assert.equal(loser.losses, 15);
  assert.equal(winner.votes, 54);
});

test('sortLeaderboard filters by query and orders descending by category Elo', () => {
  const spatial = sortLeaderboard(INITIAL_LEADERBOARD, 'spatial', '');
  assert.equal(spatial[0].modelId, 'hydrogen-3d-spatial');

  const filtered = sortLeaderboard(INITIAL_LEADERBOARD, 'overall', 'auditor');
  assert.equal(filtered.length, 1);
  assert.equal(filtered[0].modelId, 'hydrogen-apk-auditor');
});

test('pickBlindPair always returns two distinct models', () => {
  const [a, b] = pickBlindPair(ARENA_MODELS, () => 0.42);
  assert.notEqual(a.id, b.id);
});
