import React, { useEffect, useState } from 'react';
import {
  BookOpen,
  Check,
  Coins,
  Crown,
  Disc3,
  ExternalLink,
  Gift,
  Lock,
  Sparkles,
  Trophy,
  X,
} from 'lucide-react';
import { AudioEngine } from '../game/Audio';
import { CHARACTER_ORDER, GAME_CONSTANTS } from '../game/data';
import { TRANSLATIONS } from '../game/i18n';
import {
  EXOTIC_RADIAL_CARD_CLASS,
  getCharacterIndexProgress,
  getFullIndexProgress,
  RARITY_COLORS,
} from '../game/rules';
import {
  ensureThumbnailsGenerated,
  getPetThumbnail,
  getSkinThumbnail,
} from '../game/SkinThumbnails';
import { CharacterId, PetId, SaveData } from '../game/types';

interface CharacterIndexModalProps {
  save: SaveData;
  onClaimCharacterReward: (characterId: CharacterId) => { ok: boolean; coinsAwarded: number };
  onClaimMasterPet: () => { ok: boolean; petId: PetId | null };
  onJumpToShopSkin: (skinId: string, characterId: CharacterId) => void;
  onClose: () => void;
}

export const CharacterIndexModal: React.FC<CharacterIndexModalProps> = ({
  save,
  onClaimCharacterReward,
  onClaimMasterPet,
  onJumpToShopSkin,
  onClose,
}) => {
  const lang = save?.language && TRANSLATIONS[save.language] ? save.language : 'ru';
  const dict = TRANSLATIONS[lang];
  const [selectedChar, setSelectedChar] = useState<CharacterId>(
    CHARACTER_ORDER.includes(save.selectedCharacter) ? save.selectedCharacter : 'yura',
  );
  const [thumbsReady, setThumbsReady] = useState(false);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [justRevealedPet, setJustRevealedPet] = useState(false);

  useEffect(() => {
    try {
      ensureThumbnailsGenerated();
    } catch {
      // ignore thumbnail fallback errors
    }
    setThumbsReady(true);
  }, []);

  const fullProgress = getFullIndexProgress(save);
  const fullPct =
    fullProgress.totalCount > 0
      ? Math.min(100, Math.round((fullProgress.ownedCount / fullProgress.totalCount) * 100))
      : 0;

  const activeProgress = getCharacterIndexProgress(save, selectedChar);
  const activeCharPct =
    activeProgress.totalCount > 0
      ? Math.min(100, Math.round((activeProgress.ownedCount / activeProgress.totalCount) * 100))
      : 0;

  const ownedSkinSet = new Set(Array.isArray(save.unlockedSkins) ? save.unlockedSkins : []);
  const isDiscoUnlocked =
    (save.unlockedPets ?? []).includes('pet_disco_ball') || fullProgress.masterPetClaimed;
  const discoThumb = thumbsReady ? getPetThumbnail('pet_disco_ball') : null;
  const discoInfo = dict.petsData.pet_disco_ball;

  const showToast = (msg: string) => {
    setToastMsg(msg);
    window.setTimeout(() => setToastMsg(null), 3200);
  };

  const handleClaimMaster = () => {
    AudioEngine.playClick();
    const res = onClaimMasterPet();
    if (res.ok) {
      AudioEngine.playBuy();
      setJustRevealedPet(true);
      showToast(`${dict.indexAlbum.secretPetRevealTitle} ${discoInfo.name}`);
    }
  };

  const handleClaimChar = () => {
    AudioEngine.playClick();
    const res = onClaimCharacterReward(selectedChar);
    if (res.ok) {
      AudioEngine.playBuy();
      showToast(
        `${dict.indexAlbum.rewardPopupTitle} +${res.coinsAwarded.toLocaleString()} 🪙`,
      );
    }
  };

  return (
    <div
      data-testid="character-index-modal"
      className="fixed inset-0 z-50 flex items-center justify-center p-2.5 sm:p-5 bg-slate-950/85 backdrop-blur-md"
    >
      <div className="relative w-full max-w-4xl max-h-[90vh] bg-slate-950 border-[3px] border-teal-400/90 rounded-[28px] shadow-[0_24px_80px_rgba(0,210,255,0.28)] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-800 bg-gradient-to-r from-amber-950/60 via-slate-950 to-teal-950/70">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-2xl bg-gradient-to-br from-amber-300 via-teal-400 to-cyan-500 text-slate-950 flex items-center justify-center shadow">
              <BookOpen className="w-5 h-5 stroke-[2.5]" />
            </div>
            <div>
              <h2 className="font-black text-base sm:text-xl tracking-wide text-amber-300 uppercase leading-none">
                {dict.indexAlbum.title}
              </h2>
              <p className="text-[11px] sm:text-xs text-slate-300 font-semibold mt-0.5">
                {dict.indexAlbum.subtitle}
              </p>
            </div>
          </div>

          <button
            type="button"
            aria-label={dict.indexAlbum.close}
            onClick={() => {
              AudioEngine.playClick();
              onClose();
            }}
            className="w-9 h-9 rounded-full bg-gradient-to-b from-rose-400 to-red-600 border-2 border-white/90 text-white shadow-[0_3px_0_#7f1d1d] flex items-center justify-center cursor-pointer hover:brightness-110 transition shrink-0"
          >
            <X className="w-5 h-5 stroke-[3]" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="p-4 sm:p-5 overflow-y-auto flex-1 space-y-4">
          {toastMsg && (
            <div
              data-testid="index-reward-toast"
              className="rounded-2xl border-2 border-emerald-400 bg-emerald-950/85 px-4 py-2.5 flex items-center justify-center gap-2 text-emerald-200 font-black text-xs sm:text-sm shadow-lg"
            >
              <Sparkles className="w-4 h-4 text-amber-300 shrink-0" />
              <span>{toastMsg}</span>
            </div>
          )}

          {/* Top Golden-Turquoise Grand Collection Banner (100% -> Exotic Disco Ball) */}
          <div
            data-testid="index-full-collection-banner"
            className="relative rounded-3xl border-[3px] border-amber-300 bg-gradient-to-r from-amber-900/55 via-teal-900/60 to-cyan-950/75 p-4 shadow-[0_0_32px_rgba(0,210,255,0.24)] overflow-hidden"
          >
            <div className="flex flex-col md:flex-row items-center gap-4">
              {/* Exotic Pet Showcase Card (Secret Mystery until unlocked) */}
              <div
                data-testid="index-exotic-pet-showcase"
                className={`relative w-28 h-28 sm:w-32 sm:h-32 rounded-3xl border-[3px] border-white/90 ${EXOTIC_RADIAL_CARD_CLASS} shadow-[0_0_26px_rgba(0,255,136,0.55)] flex items-center justify-center shrink-0 overflow-hidden ${
                  justRevealedPet ? 'animate-secret-reveal' : ''
                }`}
              >
                {isDiscoUnlocked ? (
                  discoThumb ? (
                    <img
                      src={discoThumb}
                      alt={discoInfo.name}
                      draggable={false}
                      className="w-full h-full object-contain drop-shadow-[0_8px_12px_rgba(0,0,0,0.55)]"
                    />
                  ) : (
                    <Disc3 className="w-12 h-12 text-white animate-spin" />
                  )
                ) : (
                  <div className="relative flex flex-col items-center justify-center w-full h-full bg-slate-950/55">
                    <div className="absolute inset-3 rounded-full bg-emerald-400/20 blur-md animate-pulse" />
                    <span
                      data-testid="secret-pet-question-mark"
                      className="relative font-black text-5xl sm:text-6xl leading-none text-emerald-300 drop-shadow-[0_0_14px_rgba(0,255,136,0.95)] select-none"
                    >
                      ❓
                    </span>
                  </div>
                )}
                <span className="absolute top-1.5 left-1.5 px-2 py-0.5 rounded-full bg-slate-950/90 border border-emerald-300 text-[9px] font-black uppercase tracking-wider text-[#00ff88]">
                  {dict.shopLabels.rarities.exotic}
                </span>
              </div>

              <div className="flex-1 w-full space-y-2 text-center md:text-left">
                <div className="flex flex-wrap items-center justify-center md:justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Crown className="w-5 h-5 text-amber-300 shrink-0" />
                    <span className="font-black text-sm sm:text-base uppercase tracking-wider text-amber-200">
                      {dict.indexAlbum.fullCollectionBanner}
                    </span>
                  </div>
                  <span
                    data-testid="index-full-progress-text"
                    className="px-3 py-0.5 rounded-full bg-slate-950/85 border border-teal-300/70 text-xs font-black text-teal-200 tabular-nums"
                  >
                    {fullProgress.ownedCount} / {fullProgress.totalCount}{' '}
                    {dict.indexAlbum.fullCollectionProgress}
                  </span>
                </div>

                {/* Progress Bar */}
                <div className="w-full h-3 rounded-full bg-slate-950/90 border border-white/20 overflow-hidden">
                  <div
                    className={`h-full transition-all duration-300 ${EXOTIC_RADIAL_CARD_CLASS}`}
                    style={{ width: `${fullPct}%` }}
                  />
                </div>

                <div className="flex flex-wrap items-center justify-center md:justify-start gap-2 pt-0.5">
                  <span className="font-black text-sm text-white">
                    {isDiscoUnlocked ? discoInfo.name : dict.indexAlbum.secretPetName}
                  </span>
                  {isDiscoUnlocked ? (
                    <>
                      <span className="px-2 py-0.5 rounded-full bg-amber-400/20 border border-amber-300/70 text-[11px] font-black text-amber-200">
                        {dict.indexAlbum.petBuffCoinsScore}
                      </span>
                      <span className="px-2 py-0.5 rounded-full bg-emerald-400/20 border border-emerald-300/70 text-[11px] font-black text-emerald-200">
                        {dict.indexAlbum.petBuffWeight}
                      </span>
                    </>
                  ) : (
                    <span className="text-[11px] font-bold text-teal-200/95">
                      {dict.indexAlbum.secretPetDesc}
                    </span>
                  )}
                </div>

                <div className="pt-1 flex justify-center md:justify-start">
                  {isDiscoUnlocked ? (
                    <div
                      data-testid="master-pet-claimed-badge"
                      className={`inline-flex items-center gap-2 px-4 py-2 rounded-2xl bg-emerald-500/25 border-2 border-emerald-300 text-emerald-200 font-black text-xs sm:text-sm uppercase ${
                        justRevealedPet ? 'animate-secret-reveal' : ''
                      }`}
                    >
                      <Check className="w-4 h-4 stroke-[3]" />
                      <span>{dict.indexAlbum.masterPetClaimedBadge}</span>
                    </div>
                  ) : (
                    <button
                      type="button"
                      data-testid="claim-master-pet-btn"
                      disabled={!fullProgress.isComplete}
                      onClick={handleClaimMaster}
                      className={`px-5 py-2.5 rounded-2xl border-2 border-b-[5px] font-black text-xs sm:text-sm uppercase tracking-wide flex items-center gap-2 transition ${
                        fullProgress.isComplete
                          ? `${EXOTIC_RADIAL_CARD_CLASS} border-white border-b-cyan-900 text-slate-950 shadow-xl hover:brightness-110 active:translate-y-0.5 cursor-pointer`
                          : 'bg-slate-900/90 border-slate-700 border-b-slate-950 text-slate-300 cursor-not-allowed'
                      }`}
                    >
                      <Lock className="w-4 h-4 shrink-0 text-emerald-300" />
                      <span>{dict.indexAlbum.secretPetClaimBtn}</span>
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* 5 Character Album Tabs */}
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
            {CHARACTER_ORDER.map((cid) => {
              const prog = getCharacterIndexProgress(save, cid);
              const active = cid === selectedChar;
              const charName = dict.charactersData[cid].name;
              return (
                <button
                  key={cid}
                  type="button"
                  data-testid={`index-tab-${cid}`}
                  onClick={() => {
                    AudioEngine.playClick();
                    setSelectedChar(cid);
                  }}
                  className={`relative rounded-2xl px-2.5 py-2.5 border-2 border-b-4 font-black text-xs transition cursor-pointer flex flex-col items-center justify-center gap-1 ${
                    active
                      ? 'bg-gradient-to-b from-amber-300 via-amber-400 to-orange-500 text-slate-950 border-yellow-100 border-b-orange-900 shadow-lg'
                      : 'bg-slate-900/90 text-slate-200 border-slate-700 border-b-slate-950 hover:bg-slate-800'
                  }`}
                >
                  <div className="flex items-center gap-1">
                    {prog.rewardClaimed && (
                      <Trophy
                        className={`w-3.5 h-3.5 shrink-0 ${active ? 'text-slate-950' : 'text-amber-300'}`}
                      />
                    )}
                    <span className="truncate">
                      {dict.indexAlbum.tabPrefix} {charName}
                    </span>
                  </div>
                  <span
                    className={`px-2 py-0.5 rounded-full text-[10px] font-black tabular-nums ${
                      prog.isComplete
                        ? active
                          ? 'bg-slate-950/20 text-slate-950'
                          : 'bg-emerald-500/25 text-emerald-300'
                        : active
                          ? 'bg-slate-950/15 text-slate-900'
                          : 'bg-slate-950/80 text-slate-400'
                    }`}
                  >
                    {prog.ownedCount} / {prog.totalCount}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Selected Character Album Progress & Claim Banner */}
          <div className="rounded-2xl bg-slate-900/90 border-2 border-slate-700/90 p-3.5 sm:p-4 flex flex-col sm:flex-row items-center justify-between gap-3">
            <div className="w-full sm:flex-1 space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-black text-base sm:text-lg text-amber-300">
                  {dict.indexAlbum.tabPrefix} {dict.charactersData[selectedChar].name}
                </span>
                <span className="text-xs font-black text-slate-300 tabular-nums">
                  ({activeProgress.ownedCount} / {activeProgress.totalCount}{' '}
                  {dict.indexAlbum.skinsCollected})
                </span>
                {activeProgress.rewardClaimed && (
                  <span
                    data-testid={`char-master-badge-${selectedChar}`}
                    className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-amber-400/25 border border-amber-300 text-amber-200 text-[11px] font-black"
                  >
                    <Trophy className="w-3 h-3" />
                    <span>
                      {dict.indexAlbum.charMasterBadgePrefix}{' '}
                      {dict.charactersData[selectedChar].name}
                    </span>
                  </span>
                )}
              </div>
              <div className="w-full h-2.5 rounded-full bg-slate-950 border border-slate-700 overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-amber-300 via-amber-400 to-emerald-400 transition-all duration-300"
                  style={{ width: `${activeCharPct}%` }}
                />
              </div>
              {!activeProgress.isComplete && (
                <p className="text-[11px] text-slate-400 font-semibold">
                  {dict.indexAlbum.needAllSkinsHint}
                </p>
              )}
            </div>

            <div className="shrink-0">
              {activeProgress.rewardClaimed ? (
                <div className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-500/20 border border-emerald-400/70 text-emerald-300 text-xs font-black uppercase">
                  <Check className="w-4 h-4 stroke-[3]" />
                  <span>
                    {dict.indexAlbum.charMasterBadgePrefix} {dict.charactersData[selectedChar].name}
                  </span>
                </div>
              ) : activeProgress.isComplete ? (
                <button
                  type="button"
                  data-testid="claim-char-index-btn"
                  onClick={handleClaimChar}
                  className="px-4 py-2.5 rounded-2xl border-2 border-yellow-100 border-b-[5px] border-b-orange-900 bg-gradient-to-b from-yellow-300 via-amber-400 to-orange-500 text-slate-950 font-black text-xs uppercase tracking-wide shadow-xl hover:brightness-105 active:translate-y-0.5 cursor-pointer flex items-center gap-1.5"
                >
                  <Gift className="w-4 h-4 shrink-0" />
                  <span>{dict.indexAlbum.claimCharRewardBtn}</span>
                </button>
              ) : (
                <div className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-950 border border-slate-700 text-amber-300 text-xs font-black tabular-nums">
                  <Coins className="w-4 h-4" />
                  <span>+{GAME_CONSTANTS.INDEX_CHARACTER_REWARD_COINS.toLocaleString()}</span>
                </div>
              )}
            </div>
          </div>

          {/* Character Skin Album Grid */}
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
            {activeProgress.skins.map((skin) => {
              const owned = ownedSkinSet.has(skin.id);
              const rarity = RARITY_COLORS[skin.rarity];
              const thumb = thumbsReady ? getSkinThumbnail(skin.id) : null;
              const skinName = dict.skinsNames[skin.id] ?? skin.id;

              return (
                <div
                  key={skin.id}
                  data-testid={`index-skin-${skin.id}`}
                  className={`relative rounded-2xl border-[3px] p-2.5 flex flex-col justify-between gap-2 overflow-hidden transition ${
                    owned
                      ? `bg-gradient-to-b ${rarity.cardBg} ${rarity.cardGlow} ${rarity.border}`
                      : 'bg-slate-900/85 border-slate-700/80'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1">
                    <span
                      className={`text-[9px] font-black uppercase tracking-wider px-2 py-0.5 rounded-full ${
                        owned ? rarity.badge : 'bg-slate-800 text-slate-400 border border-slate-700'
                      }`}
                    >
                      {dict.shopLabels.rarities[skin.rarity]}
                    </span>
                    {owned ? (
                      <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full bg-emerald-400 text-slate-950 text-[9px] font-black uppercase">
                        <Check className="w-3 h-3 stroke-[3]" />
                        {dict.indexAlbum.ownedBadge}
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full bg-slate-950 text-slate-400 text-[9px] font-black uppercase border border-slate-700">
                        <Lock className="w-2.5 h-2.5" />
                        {dict.indexAlbum.lockedBadge}
                      </span>
                    )}
                  </div>

                  <div className="h-28 flex items-center justify-center my-0.5">
                    {thumb ? (
                      <img
                        src={thumb}
                        alt={skinName}
                        draggable={false}
                        className={`h-full w-auto object-contain transition ${
                          owned
                            ? 'drop-shadow-[0_10px_12px_rgba(0,0,0,0.48)]'
                            : 'opacity-40 grayscale contrast-75'
                        }`}
                      />
                    ) : (
                      <div className="w-16 h-16 rounded-full bg-slate-800" />
                    )}
                  </div>

                  <div className="text-center space-y-1.5">
                    <div
                      className={`font-black text-xs sm:text-sm leading-tight ${
                        owned ? 'text-white drop-shadow' : 'text-slate-400'
                      }`}
                    >
                      {skinName}
                    </div>

                    {!owned && (
                      <button
                        type="button"
                        data-testid={`index-shop-jump-${skin.id}`}
                        onClick={() => {
                          AudioEngine.playClick();
                          onJumpToShopSkin(skin.id, skin.characterId);
                        }}
                        className="w-full py-1.5 px-2 rounded-xl bg-slate-800 hover:bg-amber-400 hover:text-slate-950 border border-amber-400/60 text-amber-300 font-black text-[10px] uppercase flex items-center justify-center gap-1 cursor-pointer transition"
                      >
                        <ExternalLink className="w-3 h-3 shrink-0" />
                        <span className="truncate">{dict.indexAlbum.goToShopBtn}</span>
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
