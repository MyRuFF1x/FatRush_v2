import assert from 'node:assert/strict';
import test from 'node:test';
import { RoomManager, sanitizeNickname } from './RoomManager.ts';

test('nickname sanitization enforces 2-16 chars and strips control chars', () => {
  assert.equal(sanitizeNickname('  Юра\n '), 'Юра');
  assert.equal(sanitizeNickname('A'), null);
  assert.equal(sanitizeNickname('   '), null);
  assert.equal(sanitizeNickname('VeryLongNicknameBeyondLimit')?.length, 16);
});

test('room creation, joining, max 4 players, kick, and host migration work cleanly', () => {
  const mgr = new RoomManager();
  const created = mgr.createRoom('s1', {
    nickname: 'YuraHost',
    characterId: 'yura',
    skinId: 'yura_fat',
    mapId: 'kitchen',
    mode: 'weight_king',
  });
  assert.equal(created.ok, true);
  if (!created.ok) return;
  assert.match(created.code, /^[A-Z0-9]{5}$/);
  assert.equal(created.snapshot.maxPlayers, 4);
  assert.equal(created.snapshot.players.length, 1);
  assert.equal(created.snapshot.players[0].isHost, true);

  // Join 3 more players -> fills 4 slots
  for (let i = 2; i <= 4; i++) {
    const res = mgr.joinRoom(`s${i}`, { code: created.code, nickname: `Player${i}` });
    assert.equal(res.ok, true);
  }
  const fifth = mgr.joinRoom('s5', { code: created.code, nickname: 'Player5' });
  assert.deepEqual(fifth, { ok: false, error: 'ROOM_FULL' });

  // Non-existent room error
  const missing = mgr.joinRoom('s10', { code: 'ZZZZZ', nickname: 'Ghost' });
  assert.deepEqual(missing, { ok: false, error: 'ROOM_NOT_FOUND' });

  // Host kicks Player2
  const snapBeforeKick = mgr.getRoomSnapshot(created.code)!;
  const targetId = snapBeforeKick.players[1].id;
  const kickRes = mgr.kickPlayer('s1', targetId);
  assert.equal(kickRes.ok, true);
  assert.equal(kickRes.kickedSocketId, 's2');
  assert.equal(kickRes.snapshot?.players.length, 3);

  // Host leaves -> migrates host to next player
  const leaveRes = mgr.leaveBySocket('s1');
  assert.equal(leaveRes?.deleted, false);
  assert.equal(leaveRes?.snapshot?.players.length, 2);
  assert.equal(leaveRes?.snapshot?.players[0].isHost, true);
});

test('reconnect grace period preserves player for 30s and prunes after expiry', () => {
  const mgr = new RoomManager();
  const created = mgr.createRoom('s1', { nickname: 'Host' });
  assert.equal(created.ok, true);
  if (!created.ok) return;

  const t0 = 100_000;
  mgr.handleDisconnect('s1', t0);
  const snapOffline = mgr.getRoomSnapshot(created.code);
  assert.equal(snapOffline?.players[0].connected, false);

  // Reconnect within 10s succeeds
  const rec = mgr.reconnectPlayer('s1_new', { code: created.code, playerToken: created.playerToken }, t0 + 10_000);
  assert.equal(rec.ok, true);
  if (rec.ok) {
    assert.equal(rec.snapshot.players[0].connected, true);
  }

  // Disconnect again and advance past 30s -> room pruned when empty
  mgr.handleDisconnect('s1_new', t0 + 15_000);
  const pruned = mgr.pruneExpiredDisconnects(t0 + 50_000);
  assert.equal(pruned.length, 1);
  assert.equal(pruned[0].deleted, true);
  assert.equal(mgr.getRoomCount(), 0);
});

test('countdown transitions to playing, steps match, and rematch resets to lobby', () => {
  const mgr = new RoomManager();
  const c = mgr.createRoom('s1', { nickname: 'Yura', mode: 'last_standing' });
  assert.equal(c.ok, true);
  if (!c.ok) return;

  // Cannot start with 1 player
  const soloStart = mgr.startCountdown('s1');
  assert.equal(soloStart.ok, false);
  assert.equal(soloStart.reason, 'NEED_PLAYERS');

  const j = mgr.joinRoom('s2', { code: c.code, nickname: 'Sanya' });
  assert.equal(j.ok, true);

  // Not ready yet
  const notReady = mgr.startCountdown('s1');
  assert.equal(notReady.ok, false);
  assert.equal(notReady.reason, 'NOT_READY');

  mgr.setReady('s2', true);
  const started = mgr.startCountdown('s1');
  assert.equal(started.ok, true);

  // Step 3.2 seconds to cross countdown -> playing
  let began = false;
  for (let i = 0; i < 65; i++) {
    const ups = mgr.stepAllRooms(0.05);
    if (ups.some((u) => u.phaseChanged === 'playing')) began = true;
  }
  assert.equal(began, true);

  const tick = mgr.getMatchTickPayload(c.code)!;
  assert.equal(tick.phase, 'playing');
  assert.equal(tick.players.length, 2);
  const evs = mgr.consumePendingEvents(c.code);
  assert.ok(tick.junk.length >= 1 || evs.some((e) => e.type === 'junk'));

  // Joining mid-match without spectator flag returns MATCH_IN_PROGRESS
  const late = mgr.joinRoom('s3', { code: c.code, nickname: 'Late' });
  assert.deepEqual(late, { ok: false, error: 'MATCH_IN_PROGRESS' });

  // Joining as spectator succeeds
  const spec = mgr.joinRoom('s3', { code: c.code, nickname: 'Watcher', asSpectator: true });
  assert.equal(spec.ok, true);

  // Rematch returns room to lobby
  const rematchSnap = mgr.rematch('s1');
  assert.equal(rematchSnap?.phase, 'lobby');
  assert.equal(rematchSnap?.players.find((p) => p.id === (spec.ok ? spec.playerId : ''))?.spectator, false);
});

test('triggerAnimEmote enforces 4-second cooldown between emotes', () => {
  const mgr = new RoomManager();
  const created = mgr.createRoom('s1', { nickname: 'BlackFriday' });
  assert.equal(created.ok, true);

  const t0 = 500_000;
  const first = mgr.triggerAnimEmote('s1', 'wave', t0);
  assert.equal(first?.emoteId, 'wave');

  // Blocked within 4 seconds even for a different emote
  const blocked = mgr.triggerAnimEmote('s1', 'flip', t0 + 2_000);
  assert.equal(blocked, null);

  // Allowed once 4 seconds have elapsed
  const allowed = mgr.triggerAnimEmote('s1', 'breakdance', t0 + 4_100);
  assert.equal(allowed?.emoteId, 'breakdance');
});

test('online match applies Sahurnya passive shield only when unlocked and emits belly_bump when players collide', () => {
  const mgr = new RoomManager();
  const c = mgr.createRoom('s1', {
    nickname: 'SahurnyaHost',
    characterId: 'svyatik',
    skinId: 'svyatik_astro',
    passiveUnlocked: true,
    mode: 'weight_king',
  });
  assert.equal(c.ok, true);
  if (!c.ok) return;

  const j = mgr.joinRoom('s2', {
    code: c.code,
    nickname: 'SahurnyaLocked',
    characterId: 'svyatik',
    skinId: 'svyatik_fat',
    passiveUnlocked: false,
  });
  assert.equal(j.ok, true);
  mgr.setReady('s2', true);
  mgr.startCountdown('s1');

  for (let i = 0; i < 65; i++) {
    mgr.stepAllRooms(0.05);
  }

  const startTick = mgr.getMatchTickPayload(c.code)!;
  const hostLive = startTick.players.find((p) => p.id === c.playerId);
  const guestLive = startTick.players.find((p) => p.id !== c.playerId);
  assert.equal(hostLive?.passiveShieldActive, true);
  assert.equal(guestLive?.passiveShieldActive, false);

  // Move both players toward center until they collide and trigger belly_bump
  let bumped = false;
  for (let i = 0; i < 60; i++) {
    const tick = mgr.getMatchTickPayload(c.code)!;
    const p1 = tick.players[0];
    const p2 = tick.players[1];
    mgr.setPlayerInput('s1', { ix: Math.sign(-p1.x), iz: Math.sign(-p1.z), dash: i === 5 });
    mgr.setPlayerInput('s2', { ix: Math.sign(-p2.x), iz: Math.sign(-p2.z), dash: false });
    mgr.stepAllRooms(0.05);
    const evs = mgr.consumePendingEvents(c.code);
    if (evs.some((e) => e.type === 'belly_bump')) {
      bumped = true;
      break;
    }
  }
  assert.equal(bumped, true);
});

test('room syncs dance emotes and victory/defeat podium animations into standings', () => {
  const mgr = new RoomManager();
  const c = mgr.createRoom('s1', {
    nickname: 'BlackFriday',
    victoryAnim: 'victory_champ',
    defeatAnim: 'defeat_knees',
    mode: 'last_standing',
  });
  assert.equal(c.ok, true);
  if (!c.ok) return;
  assert.equal(c.snapshot.players[0].victoryAnim, 'victory_champ');
  assert.equal(c.snapshot.players[0].defeatAnim, 'defeat_knees');

  const j = mgr.joinRoom('s2', {
    code: c.code,
    nickname: 'Lupychinho',
    victoryAnim: 'victory_flip',
    defeatAnim: 'defeat_shrug',
  });
  assert.equal(j.ok, true);

  const updated = mgr.updatePlayerProfile('s2', { victoryAnim: 'victory_dance' });
  const p2 = updated?.players.find((p) => p.nickname === 'Lupychinho');
  assert.equal(p2?.victoryAnim, 'victory_dance');
  assert.equal(p2?.defeatAnim, 'defeat_shrug');

  const dance = mgr.triggerAnimEmote('s1', 'robot', 1_000_000);
  assert.equal(dance?.emoteId, 'robot');

  // Force a last_standing finish by disconnecting p2 and checking results
  mgr.setReady('s2', true);
  mgr.startCountdown('s1');
  for (let i = 0; i < 65; i++) mgr.stepAllRooms(0.05);
  mgr.leaveBySocket('s2');
  const results = mgr.getLastResults(c.code);
  assert.ok(results);
  assert.equal(results.standings[0].victoryAnim, 'victory_champ');
  assert.equal(results.standings[0].isWinner, true);
});

test('party invites enforce online 1v1 lock and keep party members on same team in 2v2', () => {
  const mgr = new RoomManager();
  mgr.registerIdentity('p1', { nickname: 'Leader', characterId: 'yura', skinId: 'yura_fat' });
  mgr.registerIdentity('p2', { nickname: 'Buddy', characterId: 'dima', skinId: 'dima_fat' });

  const inv = mgr.inviteToParty('p1', 'Buddy');
  assert.equal(inv.ok, true);
  if (!inv.ok) return;

  const acc = mgr.acceptPartyInvite('p2', inv.party.id);
  assert.equal(acc.ok, true);
  if (!acc.ok) return;
  assert.equal(acc.party.members.length, 2);

  // 2-player party cannot queue 1v1 Online
  const blocked1v1 = mgr.queueOnlineTeamMatch('p1', {
    teamFormat: '1v1',
    nickname: 'Leader',
    characterId: 'yura',
    skinId: 'yura_fat',
  });
  assert.equal(blocked1v1.ok, false);
  if (!blocked1v1.ok) {
    assert.equal(blocked1v1.error, 'PARTY_LOCKED');
  }

  // 2-player party can queue 2v2 Online and lands on the same team
  const queued2v2 = mgr.queueOnlineTeamMatch('p1', {
    teamFormat: '2v2',
    nickname: 'Leader',
    characterId: 'yura',
    skinId: 'yura_fat',
  });
  assert.equal(queued2v2.ok, true);
  if (!queued2v2.ok) return;
  assert.equal(queued2v2.memberBindings.length, 2);
  const p1 = queued2v2.snapshot.players.find((p) => p.nickname === 'Leader');
  const p2 = queued2v2.snapshot.players.find((p) => p.nickname === 'Buddy');
  assert.equal(p1?.team, p2?.team);

  // Start match -> Online Dual Platform enters 7s voting phase, then transitions to countdown -> playing
  const startVote = mgr.startCountdown('p1', { fillBots: true });
  assert.equal(startVote.ok, true);
  assert.equal(startVote.snapshot?.phase, 'voting');
  assert.equal(startVote.snapshot?.voting?.options.length, 3);

  const chosenId = startVote.snapshot!.voting!.options[1].id;
  const voted = mgr.submitVote('p1', chosenId);
  assert.equal(voted?.voting?.votes[p1!.id], chosenId);

  let enteredCountdown = false;
  let enteredPlaying = false;
  for (let i = 0; i < 220; i++) {
    const ups = mgr.stepAllRooms(0.05);
    if (ups.some((u) => u.phaseChanged === 'countdown')) enteredCountdown = true;
    if (ups.some((u) => u.phaseChanged === 'playing')) enteredPlaying = true;
  }
  assert.equal(enteredCountdown, true);
  assert.equal(enteredPlaying, true);
});

test('custom dual-platform lobby clamps duration <= 300s, assigns teams, and manages AI bots', () => {
  const mgr = new RoomManager();
  const created = mgr.createRoom('h1', {
    nickname: 'HostOne',
    teamFormat: '2v2',
    matchType: 'custom',
    ruleMode: 'target_race',
    roundDurationSec: 360, // out-of-range > 300s must fallback cleanly
    isDualPlatform: true,
    mode: 'team_battle',
  });
  assert.equal(created.ok, true);
  if (!created.ok) return;
  assert.equal(created.snapshot.roundDurationSec, 180);
  assert.equal(created.snapshot.ruleMode, 'target_race');

  const updatedDur = mgr.setRoomSettings('h1', { roundDurationSec: 300, ruleMode: 'survival' });
  assert.equal(updatedDur?.roundDurationSec, 300);
  assert.equal(updatedDur?.ruleMode, 'survival');

  const withBot = mgr.addBot('h1', 'red');
  assert.equal(withBot?.players.length, 2);
  const bot = withBot?.players.find((p) => p.isBot);
  assert.ok(bot);
  assert.equal(bot?.team, 'red');

  // Reassign host to red and remove bot
  const swapped = mgr.assignPlayerTeam('h1', created.playerId, 'red');
  assert.equal(swapped?.players.find((p) => p.id === created.playerId)?.team, 'red');

  const removed = mgr.removeBot('h1', bot!.id);
  assert.equal(removed?.players.length, 1);

  // Fill bots automatically and verify custom game skips voting and enters countdown directly
  const startCustom = mgr.startCountdown('h1', { fillBots: true });
  assert.equal(startCustom.ok, true);
  assert.equal(startCustom.snapshot?.phase, 'countdown');
  assert.equal(startCustom.snapshot?.players.length, 4);
});


