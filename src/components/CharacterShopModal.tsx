import React, { useEffect, useRef, useState } from 'react';
import {
  BookOpen,
  Check,
  Coins,
  Cpu,
  Crown,
  Disc3,
  Footprints,
  Frown,
  Hand,
  Heart,
  Lock,
  MapPin,
  Music,
  Play,
  RotateCw,
  ShoppingBag,
  Smile,
  Sparkles,
  Ticket,
  Trophy,
  User,
  X,
} from 'lucide-react';
import {
  CHARACTER_ORDER,
  COSMETICS,
  DEFEAT_ANIMS,
  EMOTES,
  MAPS,
  MAP_ORDER,
  PETS,
  SKINS,
  TRAILS,
  VICTORY_ANIMS,
} from '../game/data';
import { TRANSLATIONS } from '../game/i18n';
import {
  EXOTIC_RADIAL_CARD_CLASS,
  formatKeyCodeLabel,
  getCosmeticQuestProgress,
  getEmoteDisplayKey,
  getSkinAbilityDef,
  RARITY_COLORS,
} from '../game/rules';
import {
  ensureThumbnailsGenerated,
  getCosmeticThumbnail,
  getMapThumbnail,
  getPetThumbnail,
  getSkinThumbnail,
} from '../game/SkinThumbnails';
import {
  CharacterId,
  CosmeticId,
  DefeatAnimId,
  EmoteAnimId,
  EmoteDef,
  MapId,
  PetDef,
  PetId,
  SaveData,
  SkinDef,
  TrailDef,
  TrailId,
  VictoryAnimId,
} from '../game/types';

function renderEmoteIcon(id: EmoteAnimId, className: string) {
  switch (id) {
    case 'wave':
      return <Hand className={className} />;
    case 'flip':
      return <RotateCw className={className} />;
    case 'breakdance':
      return <Disc3 className={className} />;
    case 'breakbeat':
      return <Music className={className} />;
    case 'moonwalk':
      return <Sparkles className={className} />;
    case 'robot':
      return <Cpu className={className} />;
    case 'victory_flex':
      return <Crown className={className} />;
  }
}

interface CharacterShopModalProps {
  initialTab: 'characters' | 'shop' | 'maps';
  initialCharacterFilter?: CharacterId | null;
  save: SaveData;
  previewSkinId: string | null;
  previewTrailId: TrailId | null;
  previewPetId: PetId | null;
  onPreviewSkin: (skinId: string) => void;
  onPreviewTrail: (trailId: TrailId | null) => void;
  onPreviewPet: (petId: PetId | null) => void;
  onPreviewWalkModeChange: (walking: boolean) => void;
  onClose: () => void;
  onSelectCharacter: (id: CharacterId) => void;
  onBuyOrSelectSkin: (skinId: string) => void;
  onBuyOrSelectMap: (mapId: MapId) => void;
  onBuyOrSelectTrail: (trailId: TrailId) => void;
  onBuyOrTogglePet: (petId: PetId) => void;
  onOpenCalendar?: () => void;
  onOpenIndex?: () => void;
  onBuyEmote: (emoteId: EmoteAnimId) => void;
  onSelectVictoryAnim: (animId: VictoryAnimId) => void;
  onSelectDefeatAnim: (animId: DefeatAnimId) => void;
  onPreviewEndAnim: (animId: VictoryAnimId | DefeatAnimId | null) => void;
  onTriggerEmote: (emoteId: EmoteAnimId) => void;
  onToggleCosmetic: (cosmeticId: CosmeticId) => void;
  onOpenPromoCodes?: () => void;
}

const TRAIL_SWATCHES: Record<TrailId, string> = {
  dust: 'from-slate-300 via-slate-400 to-slate-600',
  crumbs: 'from-amber-400 via-yellow-500 to-emerald-500',
  neon: 'from-cyan-300 via-sky-400 to-fuchsia-500',
  fire: 'from-yellow-300 via-orange-500 to-red-600',
  gold: 'from-yellow-200 via-amber-400 to-orange-500',
  diamond_dust: 'from-cyan-200 via-sky-300 to-indigo-500',
};

export const CharacterShopModal: React.FC<CharacterShopModalProps> = ({
  initialTab,
  initialCharacterFilter = null,
  save,
  previewSkinId,
  previewTrailId,
  previewPetId,
  onPreviewSkin,
  onPreviewTrail,
  onPreviewPet,
  onPreviewWalkModeChange,
  onClose,
  onSelectCharacter,
  onBuyOrSelectSkin,
  onBuyOrSelectMap,
  onBuyOrSelectTrail,
  onBuyOrTogglePet,
  onOpenCalendar,
  onOpenIndex,
  onBuyEmote,
  onSelectVictoryAnim,
  onSelectDefeatAnim,
  onPreviewEndAnim,
  onTriggerEmote,
  onToggleCosmetic,
  onOpenPromoCodes,
}) => {
  const dict = TRANSLATIONS[save.language];
  const [tab, setTab] = useState<'characters' | 'skins' | 'maps'>(
    initialTab === 'shop' ? 'skins' : initialTab,
  );
  const [lockerSubTab, setLockerSubTab] = useState<
    'skins' | 'cosmetics' | 'pets' | 'emotes' | 'end_anims' | 'trails'
  >('skins');
  const [shopSubTab, setShopSubTab] = useState<'skins' | 'pets' | 'emotes' | 'trails'>('skins');
  const [shopCharFilter, setShopCharFilter] = useState<CharacterId | 'all'>(
    initialCharacterFilter ?? 'all',
  );
  const [feedback, setFeedback] = useState<string | null>(null);
  const [thumbsReady, setThumbsReady] = useState(false);

  const callbacksRef = useRef({
    onPreviewWalkModeChange,
    onPreviewTrail,
    onPreviewPet,
    onPreviewEndAnim,
  });
  callbacksRef.current = {
    onPreviewWalkModeChange,
    onPreviewTrail,
    onPreviewPet,
    onPreviewEndAnim,
  };

  useEffect(() => {
    ensureThumbnailsGenerated();
    setThumbsReady(true);
  }, []);

  const isTrailSubTabActive =
    (tab === 'characters' && lockerSubTab === 'trails') ||
    (tab === 'skins' && shopSubTab === 'trails');

  const isEndAnimSubTabActive = tab === 'characters' && lockerSubTab === 'end_anims';

  useEffect(() => {
    callbacksRef.current.onPreviewWalkModeChange(isTrailSubTabActive);
  }, [isTrailSubTabActive]);

  useEffect(() => {
    if (!isEndAnimSubTabActive) {
      callbacksRef.current.onPreviewEndAnim(null);
    }
  }, [isEndAnimSubTabActive]);

  useEffect(() => {
    return () => {
      callbacksRef.current.onPreviewWalkModeChange(false);
      callbacksRef.current.onPreviewTrail(null);
      callbacksRef.current.onPreviewPet(null);
      callbacksRef.current.onPreviewEndAnim(null);
    };
  }, []);

  const selectedChar = save.selectedCharacter;
  const charSkins = SKINS.filter((s) => s.characterId === selectedChar);
  const activeEquippedSkin = save.selectedSkins[selectedChar];
  const ownedTrails = TRAILS.filter((t) => save.unlockedTrails.includes(t.id));
  const abilityKeyLabel = formatKeyCodeLabel(save.keybindings?.skinAbility ?? 'KeyF', save.language);
  const previewOrEquippedSkinId = previewSkinId || activeEquippedSkin;
  const previewSkinChar =
    SKINS.find((s) => s.id === previewOrEquippedSkinId)?.characterId ?? selectedChar;

  const dynamicBannerTitle =
    tab === 'characters'
      ? dict.shopLabels.titleLocker
      : tab === 'skins'
        ? dict.shopLabels.titleShop
        : dict.shopLabels.titleMaps;

  const handleSkinAction = (e: React.MouseEvent, skin: SkinDef, owned: boolean) => {
    e.stopPropagation();
    if (!owned && save.coins < skin.price) {
      onPreviewSkin(skin.id);
      setFeedback(dict.shopLabels.notEnoughCoins);
      window.setTimeout(() => setFeedback(null), 1600);
      return;
    }
    onBuyOrSelectSkin(skin.id);
  };

  const handleMapAction = (mapId: MapId, price: number, owned: boolean) => {
    if (!owned && save.coins < price) {
      setFeedback(dict.shopLabels.notEnoughCoins);
      window.setTimeout(() => setFeedback(null), 1600);
      return;
    }
    onBuyOrSelectMap(mapId);
  };

  const handleTrailAction = (e: React.MouseEvent, trail: TrailDef, owned: boolean) => {
    e.stopPropagation();
    if (!owned && trail.leagueExclusive) {
      onPreviewTrail(trail.id);
      setFeedback(dict.lobby.leagueExclusiveBadge);
      window.setTimeout(() => setFeedback(null), 1800);
      return;
    }
    if (!owned && save.coins < trail.price) {
      onPreviewTrail(trail.id);
      setFeedback(dict.shopLabels.notEnoughCoins);
      window.setTimeout(() => setFeedback(null), 1600);
      return;
    }
    onPreviewTrail(trail.id);
    onBuyOrSelectTrail(trail.id);
  };

  const handleEmoteBuy = (emote: EmoteDef) => {
    const owned = save.unlockedEmotes.includes(emote.id);
    if (owned) {
      onTriggerEmote(emote.id);
      return;
    }
    if (save.coins < emote.price) {
      onTriggerEmote(emote.id);
      setFeedback(dict.shopLabels.notEnoughCoins);
      window.setTimeout(() => setFeedback(null), 1600);
      return;
    }
    onBuyEmote(emote.id);
    onTriggerEmote(emote.id);
  };

  const handlePetAction = (e: React.MouseEvent, pet: PetDef, owned: boolean) => {
    e.stopPropagation();
    if (!owned) {
      if (pet.indexExclusive) {
        onOpenIndex?.();
        return;
      }
      if (pet.calendarOnly) {
        onPreviewPet(pet.id);
        onOpenCalendar?.();
        return;
      }
      if (save.coins < pet.price) {
        onPreviewPet(pet.id);
        setFeedback(dict.shopLabels.notEnoughCoins);
        window.setTimeout(() => setFeedback(null), 1600);
        return;
      }
    }
    onPreviewPet(null);
    onBuyOrTogglePet(pet.id);
  };

  const renderPetCard = (pet: PetDef) => {
    const owned = (save.unlockedPets ?? []).includes(pet.id);
    const equipped = save.selectedPet === pet.id;
    const isSecretMystery = pet.id === 'pet_disco_ball' && !owned;
    const isPreviewing = !isSecretMystery && (previewPetId ?? save.selectedPet) === pet.id;
    const rarity = RARITY_COLORS[pet.rarity];
    const info = dict.petsData[pet.id];
    const thumb = thumbsReady ? getPetThumbnail(pet.id) : null;
    const isExotic = pet.rarity === 'exotic';

    return (
      <div
        key={pet.id}
        role="button"
        tabIndex={0}
        data-testid={`pet-card-${pet.id}`}
        onClick={() => {
          if (isSecretMystery) {
            onOpenIndex?.();
          } else {
            onPreviewPet(pet.id);
          }
        }}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            if (isSecretMystery) {
              onOpenIndex?.();
            } else {
              onPreviewPet(pet.id);
            }
          }
        }}
        className={`group relative rounded-2xl border-[3px] ${
          isExotic ? EXOTIC_RADIAL_CARD_CLASS : `bg-gradient-to-b ${rarity.cardBg}`
        } ${rarity.cardGlow} ${
          equipped
            ? 'border-emerald-300 ring-2 ring-emerald-300/80'
            : isPreviewing
              ? 'border-amber-200 ring-2 ring-amber-300/90 scale-[1.01]'
              : rarity.border
        } p-3 flex flex-col justify-between gap-2.5 overflow-hidden cursor-pointer transition-all duration-150 hover:-translate-y-1`}
      >
        <div className="flex items-center justify-between gap-1">
          <span
            className={`text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded-full shadow-sm ${rarity.badge}`}
          >
            {dict.shopLabels.rarities[pet.rarity]}
          </span>
          {equipped ? (
            <span className="text-[9px] font-black uppercase tracking-wider px-2 py-0.5 rounded-full bg-emerald-400 text-slate-950 shadow">
              {dict.shopLabels.petEquippedLabel}
            </span>
          ) : isPreviewing ? (
            <span className="text-[9px] font-black uppercase tracking-wider px-2 py-0.5 rounded-full bg-amber-300 text-slate-950 shadow">
              {dict.shopLabels.previewBadge}
            </span>
          ) : null}
        </div>

        <div className="flex flex-col items-center text-center gap-1.5 my-0.5">
          <div className="relative w-24 h-24 rounded-2xl bg-slate-950/75 border border-white/25 flex items-center justify-center overflow-hidden shadow-inner">
            {isSecretMystery ? (
              <div className="relative flex items-center justify-center w-full h-full">
                <div className="absolute inset-2 rounded-full bg-emerald-400/20 blur-md animate-pulse" />
                <span className="relative font-black text-4xl text-emerald-300 drop-shadow-[0_0_12px_rgba(0,255,136,0.95)] select-none">
                  ❓
                </span>
              </div>
            ) : thumb ? (
              <img
                src={thumb}
                alt={info.name}
                draggable={false}
                className="w-full h-full object-contain drop-shadow-[0_8px_10px_rgba(0,0,0,0.65)] transition-transform duration-200 group-hover:scale-105"
              />
            ) : (
              <Heart className="w-8 h-8 text-amber-300" />
            )}
            {!owned && (pet.calendarOnly || pet.indexExclusive) && (
              <span className="absolute top-1.5 right-1.5 w-5 h-5 rounded-full bg-slate-950/90 border border-amber-400 flex items-center justify-center">
                {pet.indexExclusive ? (
                  <BookOpen className="w-3 h-3 text-emerald-300" />
                ) : (
                  <Crown className="w-3 h-3 text-amber-300" />
                )}
              </span>
            )}
          </div>
          <div className="font-black text-sm sm:text-base text-white leading-tight drop-shadow-[0_2px_3px_rgba(0,0,0,0.75)]">
            {isSecretMystery ? dict.indexAlbum.secretPetName : info.name}
          </div>
          <p className="text-[11px] text-white/95 font-semibold leading-snug drop-shadow-[0_1px_2px_rgba(0,0,0,0.7)]">
            {isSecretMystery ? dict.indexAlbum.secretPetShopHint : info.desc}
          </p>
          {pet.id === 'pet_disco_ball' && owned && (
            <div className="flex flex-wrap items-center justify-center gap-1 pt-0.5">
              <span className="px-1.5 py-0.5 rounded-md bg-slate-950/85 border border-amber-300/70 text-[9px] font-black text-amber-200">
                {dict.indexAlbum.petBuffCoinsScore}
              </span>
              <span className="px-1.5 py-0.5 rounded-md bg-slate-950/85 border border-emerald-300/70 text-[9px] font-black text-emerald-200">
                {dict.indexAlbum.petBuffWeight}
              </span>
            </div>
          )}
        </div>

        <button
          type="button"
          data-testid={`pet-action-${pet.id}`}
          onClick={(e) => handlePetAction(e, pet, owned)}
          className={`w-full py-2 px-2.5 rounded-xl border-b-4 font-black text-xs tracking-wide flex items-center justify-center gap-1.5 cursor-pointer transition active:translate-y-0.5 ${
            equipped
              ? 'bg-gradient-to-b from-emerald-300 via-emerald-400 to-green-600 border-b-emerald-800 text-slate-950 shadow-md'
              : owned
                ? 'bg-gradient-to-b from-sky-300 via-sky-400 to-blue-600 border-b-blue-900 text-white hover:brightness-110 shadow-md'
                : pet.indexExclusive
                  ? 'bg-slate-950/90 border-b-slate-950 border border-emerald-300/80 text-emerald-200 hover:bg-slate-900'
                  : pet.calendarOnly
                    ? 'bg-slate-950/85 border-b-slate-950 border border-amber-400/70 text-amber-200 hover:bg-slate-900'
                    : 'bg-gradient-to-b from-yellow-300 via-amber-400 to-orange-500 border-b-amber-800 text-slate-950 hover:brightness-105 shadow-md'
          }`}
        >
          {equipped ? (
            <>
              <Check className="w-4 h-4 stroke-[3]" />
              <span className="uppercase">{dict.shopLabels.cosmeticUnequip}</span>
            </>
          ) : owned ? (
            <span className="uppercase">{dict.shopLabels.select}</span>
          ) : pet.indexExclusive ? (
            <>
              <BookOpen className="w-3.5 h-3.5 text-emerald-300 shrink-0" />
              <span className="uppercase text-[11px]">🔒 {dict.indexAlbum.button} 100%</span>
            </>
          ) : pet.calendarOnly ? (
            <>
              <Crown className="w-3.5 h-3.5 text-amber-300 shrink-0" />
              <span className="uppercase text-[11px]">{dict.shopLabels.petCalendarOnlyBadge}</span>
            </>
          ) : (
            <>
              <Coins className="w-4 h-4 shrink-0" />
              <span>{pet.price}</span>
              <span className="uppercase">{dict.shopLabels.buyCaps}</span>
            </>
          )}
        </button>
      </div>
    );
  };

  const renderSkinCard = (skin: SkinDef, showCharSubtitle: boolean) => {
    const owned = save.unlockedSkins.includes(skin.id);
    const equipped =
      save.selectedCharacter === skin.characterId &&
      save.selectedSkins[skin.characterId] === skin.id;
    const isPreviewing = (previewSkinId || activeEquippedSkin) === skin.id;
    const rarity = RARITY_COLORS[skin.rarity];
    const thumb = thumbsReady ? getSkinThumbnail(skin.id) : null;

    return (
      <div
        key={skin.id}
        role="button"
        tabIndex={0}
        onClick={() => onPreviewSkin(skin.id)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            onPreviewSkin(skin.id);
          }
        }}
        className={`group relative rounded-2xl border-[3px] bg-gradient-to-b ${rarity.cardBg} ${rarity.cardGlow} ${
          isPreviewing
            ? 'border-amber-200 ring-2 ring-amber-300/90 scale-[1.01]'
            : rarity.border
        } p-2.5 sm:p-3 flex flex-col justify-between overflow-hidden cursor-pointer transition-all duration-150 hover:-translate-y-1`}
      >
        {(skin.rarity === 'epic' || skin.rarity === 'legendary') && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 opacity-35"
            style={{
              background:
                'repeating-conic-gradient(from 0deg at 50% 42%, rgba(255,255,255,0.28) 0deg 12deg, transparent 12deg 28deg)',
            }}
          />
        )}
        {skin.rarity === 'rare' && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 opacity-30"
            style={{
              background:
                'radial-gradient(circle at 50% 38%, rgba(255,255,255,0.55) 0%, transparent 65%)',
            }}
          />
        )}

        <div className="relative z-10 flex items-center justify-between min-h-[20px]">
          {showCharSubtitle ? (
            <span className="text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded-full bg-slate-950/55 text-white/90">
              {dict.charactersData[skin.characterId].name}
            </span>
          ) : (
            <span />
          )}
          {isPreviewing && !equipped && (
            <span className="text-[9px] font-black uppercase tracking-wider px-2 py-0.5 rounded-full bg-amber-300 text-slate-950 shadow">
              {dict.shopLabels.previewBadge}
            </span>
          )}
        </div>

        <div className="relative z-10 flex items-center justify-center h-32 sm:h-36 my-1">
          {thumb ? (
            <img
              src={thumb}
              alt={dict.skinsNames[skin.id]}
              draggable={false}
              className="h-full w-auto object-contain drop-shadow-[0_12px_14px_rgba(0,0,0,0.48)] transition-transform duration-200 group-hover:scale-105"
            />
          ) : (
            <div className="w-20 h-20 rounded-full bg-white/20 animate-pulse" />
          )}
        </div>

        <div className="relative z-10 flex flex-col items-center text-center gap-1.5 mt-1">
          <div className="font-black text-sm sm:text-base text-white leading-tight drop-shadow-[0_2px_2px_rgba(0,0,0,0.85)]">
            {dict.skinsNames[skin.id]}
          </div>

          <span
            className={`text-[10px] font-black uppercase tracking-wider px-2.5 py-0.5 rounded-full shadow-sm ${rarity.badge}`}
          >
            {dict.shopLabels.rarities[skin.rarity]}
          </span>

          {(() => {
            const ability = getSkinAbilityDef(skin.id);
            if (!ability) return null;
            return (
              <div className="w-full px-2 py-1 rounded-xl bg-slate-950/85 border border-amber-300/75 text-[10px] font-black text-amber-200 flex items-center justify-center gap-1 shadow">
                <span className="px-1.5 py-0.5 rounded bg-amber-400 text-slate-950 text-[9px] font-black leading-none">
                  [{abilityKeyLabel}]
                </span>
                <span>{ability.icon}</span>
                <span className="truncate">{dict.skinAbilities[ability.id].name}</span>
              </div>
            );
          })()}

          <button
            type="button"
            onClick={(e) => handleSkinAction(e, skin, owned)}
            className={`w-full mt-1 py-2 px-2.5 rounded-xl border-b-4 font-black text-xs sm:text-sm tracking-wide flex items-center justify-center gap-1.5 cursor-pointer transition active:translate-y-0.5 ${
              equipped
                ? 'bg-gradient-to-b from-emerald-300 via-emerald-400 to-green-600 border-b-emerald-800 text-slate-950 shadow-md'
                : owned
                  ? 'bg-gradient-to-b from-sky-300 via-sky-400 to-blue-600 border-b-blue-900 text-white hover:brightness-110 shadow-md'
                  : 'bg-gradient-to-b from-yellow-300 via-amber-400 to-orange-500 border-b-amber-800 text-slate-950 hover:brightness-105 shadow-md'
            }`}
          >
            {equipped ? (
              <>
                <Check className="w-4 h-4 stroke-[3]" />
                <span className="uppercase">{dict.shopLabels.selected}</span>
              </>
            ) : owned ? (
              <span className="uppercase">{dict.shopLabels.select}</span>
            ) : (
              <>
                <Coins className="w-4 h-4 shrink-0" />
                <span>{skin.price}</span>
                <span className="uppercase">{dict.shopLabels.buyCaps}</span>
              </>
            )}
          </button>
        </div>
      </div>
    );
  };

  const renderTrailCard = (trail: TrailDef) => {
    const owned = save.unlockedTrails.includes(trail.id);
    const equipped = save.selectedTrail === trail.id;
    const isPreviewing = (previewTrailId ?? save.selectedTrail) === trail.id;
    const rarity = RARITY_COLORS[trail.rarity];
    const info = dict.trailsData[trail.id];

    return (
      <div
        key={trail.id}
        role="button"
        tabIndex={0}
        onClick={() => onPreviewTrail(trail.id)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            onPreviewTrail(trail.id);
          }
        }}
        className={`group relative rounded-2xl border-[3px] bg-gradient-to-b ${rarity.cardBg} ${rarity.cardGlow} ${
          isPreviewing
            ? 'border-amber-200 ring-2 ring-amber-300/90 scale-[1.01]'
            : rarity.border
        } p-3 flex flex-col justify-between gap-2.5 overflow-hidden cursor-pointer transition-all duration-150 hover:-translate-y-1`}
      >
        <div className="flex items-center justify-between">
          <span
            className={`text-[10px] font-black uppercase tracking-wider px-2.5 py-0.5 rounded-full shadow-sm ${rarity.badge}`}
          >
            {dict.shopLabels.rarities[trail.rarity]}
          </span>
          {isPreviewing && !equipped && (
            <span className="text-[9px] font-black uppercase tracking-wider px-2 py-0.5 rounded-full bg-amber-300 text-slate-950 shadow">
              {dict.shopLabels.previewBadge}
            </span>
          )}
        </div>

        <div className="flex flex-col items-center text-center gap-2 my-1">
          <div
            className={`w-16 h-16 rounded-2xl bg-gradient-to-br ${TRAIL_SWATCHES[trail.id]} border-2 border-white/60 shadow-lg flex items-center justify-center`}
          >
            <Footprints className="w-8 h-8 text-slate-950 drop-shadow" />
          </div>
          <div className="font-black text-base text-white leading-tight drop-shadow">
            {info.name}
          </div>
          <p className="text-xs text-white/85 leading-snug">{info.desc}</p>
        </div>

        <button
          type="button"
          onClick={(e) => handleTrailAction(e, trail, owned)}
          className={`w-full py-2 px-2.5 rounded-xl border-b-4 font-black text-xs sm:text-sm tracking-wide flex items-center justify-center gap-1.5 cursor-pointer transition active:translate-y-0.5 ${
            equipped
              ? 'bg-gradient-to-b from-emerald-300 via-emerald-400 to-green-600 border-b-emerald-800 text-slate-950 shadow-md'
              : owned
                ? 'bg-gradient-to-b from-sky-300 via-sky-400 to-blue-600 border-b-blue-900 text-white hover:brightness-110 shadow-md'
                : trail.leagueExclusive
                  ? 'bg-gradient-to-b from-slate-700 via-slate-800 to-slate-900 border-b-slate-950 text-sky-200 hover:brightness-110 shadow-md'
                  : 'bg-gradient-to-b from-yellow-300 via-amber-400 to-orange-500 border-b-amber-800 text-slate-950 hover:brightness-105 shadow-md'
          }`}
        >
          {equipped ? (
            <>
              <Check className="w-4 h-4 stroke-[3]" />
              <span className="uppercase">{dict.shopLabels.selected}</span>
            </>
          ) : owned ? (
            <span className="uppercase">{dict.shopLabels.select}</span>
          ) : trail.leagueExclusive ? (
            <>
              <Lock className="w-3.5 h-3.5 shrink-0 text-sky-300" />
              <span className="uppercase text-[11px]">{dict.lobby.leagueExclusiveBadge}</span>
            </>
          ) : (
            <>
              <Coins className="w-4 h-4 shrink-0" />
              <span>{trail.price}</span>
              <span className="uppercase">{dict.shopLabels.buyCaps}</span>
            </>
          )}
        </button>
      </div>
    );
  };

  return (
    <div className="fixed inset-0 z-40 pointer-events-none flex items-center justify-center lg:justify-end p-2.5 sm:p-5 lg:pr-6">
      {/* Positioned to the right on wide desktop so the live 3D fighter stands visibly on the left */}
      <div className="pointer-events-auto relative w-full lg:w-[69%] xl:w-[66%] max-w-[900px] max-h-[86vh] mt-4 bg-slate-900/90 backdrop-blur-md border-[3px] border-slate-500/75 rounded-[28px] shadow-[0_24px_70px_rgba(0,0,0,0.72)] flex flex-col">
        {/* Top Overlapping Arcade Dynamic Title Banner */}
        <div className="absolute -top-6 left-1/2 -translate-x-1/2 z-20 pointer-events-none">
          <div className="px-6 py-1.5 rounded-2xl bg-gradient-to-b from-slate-800 to-slate-950 border-[3px] border-amber-400 shadow-[0_6px_0_#78350f]">
            <h2
              data-testid="modal-dynamic-title"
              className="font-black text-lg sm:text-2xl tracking-wider uppercase whitespace-nowrap bg-gradient-to-b from-yellow-200 via-amber-400 to-orange-500 bg-clip-text text-transparent drop-shadow-[0_2px_0_rgba(0,0,0,0.9)]"
            >
              {dynamicBannerTitle}
            </h2>
          </div>
        </div>

        {/* Top-Right Coin Pill & Close Button */}
        <div className="flex items-center justify-between px-4 sm:px-6 pt-5 pb-2">
          <div className="hidden sm:flex items-center gap-1.5 text-xs font-bold text-sky-300/90">
            <Sparkles className="w-4 h-4 text-amber-300" />
            <span>{dict.shopLabels.dragToRotate}</span>
          </div>
          <div className="sm:hidden" />

          <div className="flex items-center gap-2">
            {onOpenIndex && (
              <button
                type="button"
                data-testid="locker-open-index-btn"
                onClick={onOpenIndex}
                className="flex items-center gap-1.5 bg-gradient-to-b from-emerald-400/30 to-teal-900/70 hover:brightness-110 border-2 border-teal-300/80 rounded-full px-3 py-1 text-xs font-black text-teal-100 cursor-pointer shadow"
              >
                <BookOpen className="w-3.5 h-3.5 text-teal-200 shrink-0" />
                <span>{dict.indexAlbum.button}</span>
              </button>
            )}

            {onOpenPromoCodes && (
              <button
                type="button"
                data-testid="shop-promo-btn"
                onClick={onOpenPromoCodes}
                className="flex items-center gap-1.5 bg-gradient-to-b from-amber-500/30 to-purple-900/60 hover:brightness-110 border-2 border-amber-400/80 rounded-full px-3 py-1 text-xs font-black text-amber-200 cursor-pointer shadow"
              >
                <Ticket className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                <span className="hidden sm:inline">{dict.promo.button}</span>
              </button>
            )}

            <div className="flex items-center gap-1.5 bg-slate-950/90 border-2 border-amber-400/80 rounded-full px-3.5 py-1 shadow-inner">
              <Coins className="w-4 h-4 sm:w-5 sm:h-5 text-amber-400" />
              <span className="text-sm sm:text-base font-black text-amber-300 tabular-nums">
                {save.coins}
              </span>
            </div>

            <button
              type="button"
              aria-label={dict.settingsLabels.close}
              onClick={onClose}
              className="w-9 h-9 sm:w-10 sm:h-10 rounded-full bg-gradient-to-b from-rose-400 to-red-600 border-2 border-white/90 text-white shadow-[0_4px_0_#7f1d1d] active:translate-y-0.5 flex items-center justify-center cursor-pointer hover:brightness-110 transition"
            >
              <X className="w-5 h-5 stroke-[3]" />
            </button>
          </div>
        </div>

        {/* Centered Pill Navigation Strip */}
        <div className="px-4 flex flex-col items-center gap-2 pb-3 border-b border-slate-700/70">
          <div className="inline-flex items-center gap-1.5 bg-slate-950/85 border border-slate-700/90 rounded-full p-1 shadow-inner">
            <button
              type="button"
              data-testid="tab-characters"
              onClick={() => setTab('characters')}
              className={`flex items-center gap-1.5 px-3.5 sm:px-5 py-1.5 rounded-full text-xs sm:text-sm font-black uppercase tracking-wide cursor-pointer transition ${
                tab === 'characters'
                  ? 'bg-gradient-to-b from-yellow-300 via-amber-400 to-orange-500 text-slate-950 shadow'
                  : 'text-slate-300 hover:text-white hover:bg-slate-800/80'
              }`}
            >
              <User className="w-4 h-4" />
              <span>{dict.characters}</span>
            </button>

            <button
              type="button"
              data-testid="tab-shop"
              onClick={() => setTab('skins')}
              className={`flex items-center gap-1.5 px-3.5 sm:px-5 py-1.5 rounded-full text-xs sm:text-sm font-black uppercase tracking-wide cursor-pointer transition ${
                tab === 'skins'
                  ? 'bg-gradient-to-b from-yellow-300 via-amber-400 to-orange-500 text-slate-950 shadow'
                  : 'text-slate-300 hover:text-white hover:bg-slate-800/80'
              }`}
            >
              <ShoppingBag className="w-4 h-4" />
              <span>{dict.shop}</span>
            </button>

            <button
              type="button"
              data-testid="tab-maps"
              onClick={() => setTab('maps')}
              className={`flex items-center gap-1.5 px-3.5 sm:px-5 py-1.5 rounded-full text-xs sm:text-sm font-black uppercase tracking-wide cursor-pointer transition ${
                tab === 'maps'
                  ? 'bg-gradient-to-b from-yellow-300 via-amber-400 to-orange-500 text-slate-950 shadow'
                  : 'text-slate-300 hover:text-white hover:bg-slate-800/80'
              }`}
            >
              <MapPin className="w-4 h-4" />
              <span>{dict.shopLabels.mapsTab}</span>
            </button>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-3 text-xs sm:text-sm font-semibold text-slate-200/90">
            <span>
              {isTrailSubTabActive ? dict.shopLabels.trailPreviewHint : dict.shopLabels.shopSubtitle}
            </span>
            {feedback && (
              <span className="px-2.5 py-0.5 rounded-full bg-rose-500/90 text-white font-black text-xs animate-pulse">
                {feedback}
              </span>
            )}
          </div>
        </div>

        {/* Scrollable Showcase Grid */}
        <div className="p-3.5 sm:p-5 overflow-y-auto flex-1 space-y-4">
          {tab === 'characters' && (
            <>
              {/* Locker Sub-Tabs: Skins | Cosmetics | Pets | Emotes | End Anims | Trails */}
              <div className="flex flex-wrap items-center justify-center gap-1.5 sm:gap-2">
                {(
                  [
                    { key: 'skins', label: dict.shopLabels.skinsSubTab, icon: <Sparkles className="w-3.5 h-3.5" /> },
                    { key: 'cosmetics', label: dict.shopLabels.cosmeticsSubTab, icon: <Crown className="w-3.5 h-3.5" /> },
                    { key: 'pets', label: dict.shopLabels.petsSubTab, icon: <Heart className="w-3.5 h-3.5" /> },
                    { key: 'emotes', label: dict.shopLabels.emotesSubTab, icon: <Smile className="w-3.5 h-3.5" /> },
                    { key: 'end_anims', label: dict.shopLabels.endAnimsSubTab, icon: <Trophy className="w-3.5 h-3.5" /> },
                    { key: 'trails', label: dict.shopLabels.trailsSubTab, icon: <Footprints className="w-3.5 h-3.5" /> },
                  ] as const
                ).map((sub) => (
                  <button
                    key={sub.key}
                    type="button"
                    data-testid={`locker-subtab-${sub.key}`}
                    onClick={() => setLockerSubTab(sub.key)}
                    className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-black uppercase tracking-wide border-2 cursor-pointer transition ${
                      lockerSubTab === sub.key
                        ? 'bg-sky-400 border-sky-200 text-slate-950 shadow'
                        : 'bg-slate-800/90 border-slate-700 text-slate-200 hover:bg-slate-700'
                    }`}
                  >
                    {sub.icon}
                    <span>{sub.label}</span>
                  </button>
                ))}
              </div>

              {lockerSubTab === 'skins' && (
                <>
                  <div className="grid grid-cols-5 gap-2">
                    {CHARACTER_ORDER.map((cid) => {
                      const active = cid === selectedChar;
                      return (
                        <button
                          key={cid}
                          type="button"
                          onClick={() => onSelectCharacter(cid)}
                          className={`py-2.5 px-1.5 rounded-2xl text-xs sm:text-sm font-black uppercase tracking-wide cursor-pointer border-2 border-b-4 transition ${
                            active
                              ? 'bg-gradient-to-b from-amber-300 to-orange-500 text-slate-950 border-amber-100 border-b-amber-800 shadow-lg'
                              : 'bg-slate-800/90 text-slate-200 border-slate-600 border-b-slate-950 hover:bg-slate-700'
                          }`}
                        >
                          {dict.charactersData[cid].name}
                        </button>
                      );
                    })}
                  </div>

                  <div className="bg-slate-950/75 border border-slate-700/80 rounded-2xl px-4 py-3 flex flex-col gap-2">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <div>
                        <div className="font-black text-base sm:text-lg text-amber-300">
                          {dict.charactersData[selectedChar].name}
                        </div>
                        <p className="text-xs sm:text-sm text-slate-300">
                          {dict.charactersData[selectedChar].bio}
                        </p>
                      </div>
                    </div>
                    {(() => {
                      const previewSkinForChar =
                        previewSkinId && SKINS.some((s) => s.id === previewSkinId && s.characterId === selectedChar)
                          ? previewSkinId
                          : activeEquippedSkin;
                      const ability = getSkinAbilityDef(previewSkinForChar);
                      const abilityInfo = ability ? dict.skinAbilities[ability.id] : null;

                      return (
                        <div
                          data-testid="locker-skin-ability-card"
                          className={`rounded-xl border px-3 py-2.5 flex flex-col gap-1.5 ${
                            ability
                              ? 'bg-gradient-to-r from-amber-950/80 via-orange-950/60 to-emerald-950/55 border-amber-400/75'
                              : 'bg-slate-900/90 border-slate-700/80'
                          }`}
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="px-2 py-0.5 rounded-md bg-gradient-to-r from-yellow-300 via-amber-400 to-orange-500 text-slate-950 text-[10px] font-black uppercase tracking-wider shrink-0 shadow">
                                ⚡ {dict.shopLabels.skinAbilityTitle} [{abilityKeyLabel}]
                              </span>
                              {ability && abilityInfo && (
                                <span className="font-black text-xs sm:text-sm text-amber-200 flex items-center gap-1">
                                  <span>{ability.icon}</span>
                                  <span>{abilityInfo.name}</span>
                                </span>
                              )}
                            </div>

                            {ability && (
                              <span className="px-2.5 py-0.5 rounded-xl bg-emerald-400/20 border border-emerald-400/70 text-emerald-300 text-[10px] font-black uppercase flex items-center gap-1 shrink-0">
                                <Check className="w-3 h-3 stroke-[3]" />
                                <span>{dict.shopLabels.skinAbilityAutoBadge}</span>
                              </span>
                            )}
                          </div>

                          <p className="text-xs text-slate-200 leading-snug">
                            {abilityInfo ? abilityInfo.desc : dict.shopLabels.skinAbilityEmptyHint}
                          </p>
                        </div>
                      );
                    })()}
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-3.5">
                    {charSkins.map((skin) => renderSkinCard(skin, false))}
                  </div>
                </>
              )}

              {lockerSubTab === 'cosmetics' && (
                <div className="space-y-3">
                  <div className="bg-slate-950/75 border border-slate-700/80 rounded-2xl px-4 py-2.5 text-xs sm:text-sm font-bold text-amber-200 text-center">
                    {dict.shopLabels.cosmeticsHint}
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                    {COSMETICS.map((cos) => {
                      const unlocked = (save.unlockedCosmetics ?? []).includes(cos.id);
                      const equipped = save.equippedCosmetics?.[cos.slot] === cos.id;
                      const rarity = RARITY_COLORS[cos.rarity];
                      const info = dict.cosmeticsData[cos.id];
                      const questDesc = dict.questsLabels.cosmeticQuestDesc[cos.id];
                      const progress = getCosmeticQuestProgress(save, cos);
                      const pct = Math.min(100, Math.round((progress / cos.questTarget) * 100));

                      const cosThumb = thumbsReady ? getCosmeticThumbnail(cos.id) : null;

                      return (
                        <div
                          key={cos.id}
                          data-testid={`cosmetic-card-${cos.id}`}
                          className={`rounded-2xl border-[3px] bg-gradient-to-b ${rarity.cardBg} ${rarity.cardGlow} ${
                            equipped
                              ? 'border-emerald-300 ring-2 ring-emerald-300/80'
                              : rarity.border
                          } p-3.5 flex flex-col justify-between gap-2.5 shadow-lg`}
                        >
                          <div className="flex items-center justify-between gap-1.5">
                            <span className="px-2 py-0.5 rounded-full bg-slate-950/75 border border-white/25 text-[10px] font-black uppercase text-sky-200">
                              {dict.shopLabels.cosmeticSlots[cos.slot]}
                            </span>
                            <span
                              className={`text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded-full ${rarity.badge}`}
                            >
                              {dict.shopLabels.rarities[cos.rarity]}
                            </span>
                          </div>

                          <div className="text-center space-y-1.5 my-1">
                            <div className="relative w-24 h-24 mx-auto rounded-2xl bg-slate-950/70 border border-white/25 flex items-center justify-center overflow-hidden shadow-inner">
                              {cosThumb ? (
                                <img
                                  src={cosThumb}
                                  alt={info.name}
                                  draggable={false}
                                  className={`w-full h-full object-contain drop-shadow-[0_6px_10px_rgba(0,0,0,0.65)] ${
                                    unlocked ? '' : 'opacity-80'
                                  }`}
                                />
                              ) : (
                                <Crown className="w-8 h-8 text-amber-300" />
                              )}
                              {!unlocked && (
                                <span className="absolute top-1.5 right-1.5 w-5 h-5 rounded-full bg-slate-950/90 border border-slate-500 flex items-center justify-center">
                                  <Lock className="w-3 h-3 text-slate-200" />
                                </span>
                              )}
                            </div>
                            <div className="font-black text-sm sm:text-base text-white leading-tight">
                              {info.name}
                            </div>
                            <p className="text-[11px] text-white/85 leading-snug">{info.desc}</p>
                          </div>

                          {unlocked ? (
                            <button
                              type="button"
                              data-testid={`toggle-cosmetic-${cos.id}`}
                              onClick={() => onToggleCosmetic(cos.id)}
                              className={`w-full py-2 px-3 rounded-xl border-b-4 font-black text-xs uppercase flex items-center justify-center gap-1.5 cursor-pointer transition active:translate-y-0.5 ${
                                equipped
                                  ? 'bg-gradient-to-b from-emerald-300 via-emerald-400 to-green-600 border-b-emerald-800 text-slate-950'
                                  : 'bg-gradient-to-b from-sky-300 via-sky-400 to-blue-600 border-b-blue-900 text-white hover:brightness-110'
                              }`}
                            >
                              {equipped ? (
                                <>
                                  <Check className="w-4 h-4 stroke-[3]" />
                                  <span>{dict.shopLabels.cosmeticUnequip}</span>
                                </>
                              ) : (
                                <span>{dict.shopLabels.select}</span>
                              )}
                            </button>
                          ) : (
                            <div className="space-y-1.5 bg-slate-950/75 border border-white/15 rounded-xl p-2">
                              <div className="text-[10px] font-bold text-amber-200 leading-tight text-center">
                                {questDesc}
                              </div>
                              <div className="flex items-center gap-1.5">
                                <div className="flex-1 h-1.5 bg-slate-800 rounded-full overflow-hidden">
                                  <div
                                    className="h-full bg-amber-400"
                                    style={{ width: `${pct}%` }}
                                  />
                                </div>
                                <span className="text-[10px] font-black text-slate-200 tabular-nums">
                                  {progress}/{cos.questTarget}
                                </span>
                              </div>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {lockerSubTab === 'emotes' && (
                <div className="space-y-3">
                  <div className="bg-slate-950/70 border border-slate-700/80 rounded-2xl px-4 py-2.5 text-xs sm:text-sm font-bold text-amber-200 text-center">
                    {dict.shopLabels.useEmoteHint}
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                    {EMOTES.filter((emote) => save.unlockedEmotes.includes(emote.id)).map((emote) => {
                      const info = dict.emotesData[emote.id];
                      const rarity = RARITY_COLORS[emote.rarity];
                      return (
                        <div
                          key={emote.id}
                          className={`rounded-2xl border-[3px] ${rarity.border} bg-gradient-to-b ${rarity.cardBg} p-3.5 flex flex-col justify-between gap-3 shadow-lg`}
                        >
                          <div className="flex items-center justify-between">
                            <span className="px-2.5 py-0.5 rounded-lg bg-slate-950/80 border border-amber-300/70 text-xs font-black text-amber-300">
                              [{getEmoteDisplayKey(emote.id, emote.keyHint, save.keybindings, save.language)}]
                            </span>
                            <span className="px-2 py-0.5 rounded-full bg-emerald-400 text-slate-950 text-[10px] font-black uppercase">
                              {dict.shopLabels.equippedLabel}
                            </span>
                          </div>

                          <div className="text-center space-y-1">
                            <div className="w-14 h-14 mx-auto rounded-2xl bg-slate-950/55 border border-white/30 flex items-center justify-center">
                              {renderEmoteIcon(emote.id, 'w-8 h-8 text-amber-300')}
                            </div>
                            <div className="font-black text-base text-white">{info.name}</div>
                            <p className="text-xs text-slate-200">{info.desc}</p>
                            <div className="text-[10px] font-black uppercase text-emerald-300">
                              {emote.price === 0 ? dict.shopLabels.freeLabel : dict.shopLabels.owned}
                            </div>
                          </div>

                          <button
                            type="button"
                            data-testid={`preview-emote-${emote.id}`}
                            onClick={() => onTriggerEmote(emote.id)}
                            className="w-full py-2 px-3 rounded-xl border-b-4 border-b-amber-800 bg-gradient-to-b from-yellow-300 via-amber-400 to-orange-500 text-slate-950 font-black text-xs uppercase flex items-center justify-center gap-1.5 cursor-pointer hover:brightness-105 active:translate-y-0.5"
                          >
                            <Play className="w-3.5 h-3.5 fill-slate-950" />
                            <span>{dict.shopLabels.previewEmoteBtn}</span>
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {lockerSubTab === 'end_anims' && (
                <div className="space-y-4">
                  <div className="bg-slate-950/70 border border-slate-700/80 rounded-2xl px-4 py-2.5 text-xs sm:text-sm font-bold text-amber-200 text-center">
                    {dict.shopLabels.endAnimsHint}
                  </div>

                  {/* Victory Animations */}
                  <div className="space-y-2">
                    <div className="flex items-center gap-2 text-xs font-black uppercase tracking-wider text-emerald-300 px-1">
                      <Trophy className="w-4 h-4" />
                      <span>{dict.shopLabels.victoryAnimsHeading}</span>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      {VICTORY_ANIMS.map((anim) => {
                        const selected = save.selectedVictoryAnim === anim.id;
                        const info = dict.victoryAnimsData[anim.id];
                        return (
                          <button
                            key={anim.id}
                            type="button"
                            data-testid={`victory-anim-${anim.id}`}
                            onClick={() => {
                              onSelectVictoryAnim(anim.id);
                              onPreviewEndAnim(anim.id);
                            }}
                            className={`rounded-2xl border-[3px] p-3.5 text-left flex flex-col justify-between gap-2.5 cursor-pointer transition ${
                              selected
                                ? 'border-emerald-300 bg-gradient-to-b from-emerald-500/80 via-teal-700/90 to-slate-900 ring-2 ring-emerald-300/80'
                                : 'border-slate-600 bg-slate-800/85 hover:border-amber-300/80'
                            }`}
                          >
                            <div className="flex items-center justify-between">
                              <Trophy className="w-5 h-5 text-amber-300" />
                              {selected && (
                                <span className="px-2 py-0.5 rounded-full bg-emerald-400 text-slate-950 text-[10px] font-black uppercase flex items-center gap-1">
                                  <Check className="w-3 h-3 stroke-[3]" />
                                  {dict.shopLabels.selected}
                                </span>
                              )}
                            </div>
                            <div>
                              <div className="font-black text-sm text-white">{info.name}</div>
                              <p className="text-xs text-slate-200 mt-0.5 leading-snug">{info.desc}</p>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Defeat Animations */}
                  <div className="space-y-2">
                    <div className="flex items-center gap-2 text-xs font-black uppercase tracking-wider text-rose-300 px-1">
                      <Frown className="w-4 h-4" />
                      <span>{dict.shopLabels.defeatAnimsHeading}</span>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      {DEFEAT_ANIMS.map((anim) => {
                        const selected = save.selectedDefeatAnim === anim.id;
                        const info = dict.defeatAnimsData[anim.id];
                        return (
                          <button
                            key={anim.id}
                            type="button"
                            data-testid={`defeat-anim-${anim.id}`}
                            onClick={() => {
                              onSelectDefeatAnim(anim.id);
                              onPreviewEndAnim(anim.id);
                            }}
                            className={`rounded-2xl border-[3px] p-3.5 text-left flex flex-col justify-between gap-2.5 cursor-pointer transition ${
                              selected
                                ? 'border-rose-300 bg-gradient-to-b from-rose-600/80 via-rose-800/90 to-slate-900 ring-2 ring-rose-300/80'
                                : 'border-slate-600 bg-slate-800/85 hover:border-amber-300/80'
                            }`}
                          >
                            <div className="flex items-center justify-between">
                              <Frown className="w-5 h-5 text-rose-300" />
                              {selected && (
                                <span className="px-2 py-0.5 rounded-full bg-rose-400 text-slate-950 text-[10px] font-black uppercase flex items-center gap-1">
                                  <Check className="w-3 h-3 stroke-[3]" />
                                  {dict.shopLabels.selected}
                                </span>
                              )}
                            </div>
                            <div>
                              <div className="font-black text-sm text-white">{info.name}</div>
                              <p className="text-xs text-slate-200 mt-0.5 leading-snug">{info.desc}</p>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              )}

              {lockerSubTab === 'pets' && (
                <div className="space-y-3">
                  <div className="bg-slate-950/75 border border-slate-700/80 rounded-2xl px-4 py-2.5 text-xs sm:text-sm font-bold text-amber-200 text-center">
                    {dict.shopLabels.petsHint}
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                    {PETS.map((pet) => renderPetCard(pet))}
                  </div>
                </div>
              )}

              {lockerSubTab === 'trails' && (
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3.5">
                  {ownedTrails.map((trail) => renderTrailCard(trail))}
                </div>
              )}
            </>
          )}

          {tab === 'skins' && (
            <>
              {/* Shop Sub-Tabs: Skins | Pets | Dances & Emotes | Trails */}
              <div className="flex flex-wrap items-center justify-center gap-1.5 sm:gap-2">
                {(
                  [
                    { key: 'skins', label: dict.shopLabels.skinsSubTab, icon: <Sparkles className="w-3.5 h-3.5" /> },
                    { key: 'pets', label: dict.shopLabels.petsSubTab, icon: <Heart className="w-3.5 h-3.5" /> },
                    { key: 'emotes', label: dict.shopLabels.dancesSubTab, icon: <Music className="w-3.5 h-3.5" /> },
                    { key: 'trails', label: dict.shopLabels.trailsSubTab, icon: <Footprints className="w-3.5 h-3.5" /> },
                  ] as const
                ).map((sub) => (
                  <button
                    key={sub.key}
                    type="button"
                    data-testid={`shop-subtab-${sub.key}`}
                    onClick={() => setShopSubTab(sub.key)}
                    className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-black uppercase tracking-wide border-2 cursor-pointer transition ${
                      shopSubTab === sub.key
                        ? 'bg-sky-400 border-sky-200 text-slate-950 shadow'
                        : 'bg-slate-800/90 border-slate-700 text-slate-200 hover:bg-slate-700'
                    }`}
                  >
                    {sub.icon}
                    <span>{sub.label}</span>
                  </button>
                ))}
              </div>

              {shopSubTab === 'pets' && (
                <div className="space-y-3">
                  <div className="bg-slate-950/75 border border-slate-700/80 rounded-2xl px-4 py-2.5 text-xs sm:text-sm font-bold text-amber-200 text-center">
                    {dict.shopLabels.petsHint}
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                    {PETS.map((pet) => renderPetCard(pet))}
                  </div>
                </div>
              )}

              {shopSubTab === 'skins' && (
                <>
                  {(() => {
                    const ability = getSkinAbilityDef(previewOrEquippedSkinId);
                    const abilityInfo = ability ? dict.skinAbilities[ability.id] : null;
                    return (
                      <div
                        data-testid="shop-skin-ability-card"
                        className="rounded-2xl bg-slate-950/90 border border-amber-400/65 px-3.5 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                      >
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="px-2 py-0.5 rounded-md bg-gradient-to-r from-yellow-300 via-amber-400 to-orange-500 text-slate-950 text-[10px] font-black uppercase tracking-wider shrink-0">
                            {dict.charactersData[previewSkinChar].name} · ⚡ {dict.shopLabels.skinAbilityTitle} [{abilityKeyLabel}]
                          </span>
                          {ability && abilityInfo ? (
                            <>
                              <span className="font-black text-xs sm:text-sm text-amber-200 flex items-center gap-1">
                                <span>{ability.icon}</span>
                                <span>{abilityInfo.name}</span>
                              </span>
                              <span className="px-1.5 py-0.5 rounded-md bg-emerald-500/20 border border-emerald-400/60 text-emerald-300 text-[9px] font-black uppercase">
                                {dict.shopLabels.skinAbilityAutoBadge}
                              </span>
                            </>
                          ) : null}
                        </div>
                        <span className="text-xs text-slate-200">
                          {abilityInfo ? abilityInfo.desc : dict.shopLabels.skinAbilityEmptyHint}
                        </span>
                      </div>
                    );
                  })()}
                  <div className="flex flex-wrap items-center justify-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setShopCharFilter('all')}
                      className={`px-3 py-1 rounded-xl text-[11px] font-black uppercase border cursor-pointer transition ${
                        shopCharFilter === 'all'
                          ? 'bg-amber-400 border-yellow-100 text-slate-950 shadow'
                          : 'bg-slate-800/90 border-slate-700 text-slate-300 hover:bg-slate-700'
                      }`}
                    >
                      ★
                    </button>
                    {CHARACTER_ORDER.map((cid) => (
                      <button
                        key={cid}
                        type="button"
                        onClick={() => setShopCharFilter(cid)}
                        className={`px-3 py-1 rounded-xl text-[11px] font-black uppercase border cursor-pointer transition ${
                          shopCharFilter === cid
                            ? 'bg-amber-400 border-yellow-100 text-slate-950 shadow'
                            : 'bg-slate-800/90 border-slate-700 text-slate-300 hover:bg-slate-700'
                        }`}
                      >
                        {dict.charactersData[cid].name}
                      </button>
                    ))}
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3.5">
                    {SKINS.filter((skin) => shopCharFilter === 'all' || skin.characterId === shopCharFilter).map(
                      (skin) => renderSkinCard(skin, true),
                    )}
                  </div>
                </>
              )}

              {shopSubTab === 'emotes' && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  {EMOTES.filter((e) => e.price > 0).map((emote) => {
                    const owned = save.unlockedEmotes.includes(emote.id);
                    const rarity = RARITY_COLORS[emote.rarity];
                    const info = dict.emotesData[emote.id];
                    return (
                      <div
                        key={emote.id}
                        className={`rounded-2xl border-[3px] bg-gradient-to-b ${rarity.cardBg} ${rarity.cardGlow} ${rarity.border} p-3.5 flex flex-col justify-between gap-3 shadow-lg`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="px-2.5 py-0.5 rounded-lg bg-slate-950/80 border border-amber-300/70 text-xs font-black text-amber-300">
                            [{getEmoteDisplayKey(emote.id, emote.keyHint, save.keybindings, save.language)}]
                          </span>
                          <span
                            className={`text-[10px] font-black uppercase tracking-wider px-2.5 py-0.5 rounded-full shadow-sm ${rarity.badge}`}
                          >
                            {dict.shopLabels.rarities[emote.rarity]}
                          </span>
                        </div>

                        <div className="flex items-center gap-3">
                          <div className="w-14 h-14 rounded-2xl bg-slate-950/55 border border-white/30 flex items-center justify-center shrink-0">
                            {renderEmoteIcon(emote.id, 'w-7 h-7 text-amber-300')}
                          </div>
                          <div className="min-w-0">
                            <div className="font-black text-base text-white leading-tight">
                              {info.name}
                            </div>
                            <p className="text-xs text-white/85 mt-0.5 leading-snug">{info.desc}</p>
                          </div>
                        </div>

                        <div className="grid grid-cols-2 gap-2">
                          <button
                            type="button"
                            data-testid={`shop-preview-emote-${emote.id}`}
                            onClick={() => onTriggerEmote(emote.id)}
                            className="py-2 px-2.5 rounded-xl border-b-4 border-b-slate-950 bg-slate-900/90 hover:bg-slate-800 text-white font-black text-xs uppercase flex items-center justify-center gap-1.5 cursor-pointer"
                          >
                            <Play className="w-3.5 h-3.5 fill-white" />
                            <span>{dict.shopLabels.previewEmoteBtn}</span>
                          </button>
                          <button
                            type="button"
                            data-testid={`shop-buy-emote-${emote.id}`}
                            onClick={() => handleEmoteBuy(emote)}
                            className={`py-2 px-2.5 rounded-xl border-b-4 font-black text-xs uppercase flex items-center justify-center gap-1.5 cursor-pointer transition active:translate-y-0.5 ${
                              owned
                                ? 'bg-gradient-to-b from-emerald-300 via-emerald-400 to-green-600 border-b-emerald-800 text-slate-950'
                                : 'bg-gradient-to-b from-yellow-300 via-amber-400 to-orange-500 border-b-amber-800 text-slate-950 hover:brightness-105'
                            }`}
                          >
                            {owned ? (
                              <>
                                <Check className="w-4 h-4 stroke-[3]" />
                                <span>{dict.shopLabels.owned}</span>
                              </>
                            ) : (
                              <>
                                <Coins className="w-4 h-4 shrink-0" />
                                <span>{emote.price}</span>
                                <span>{dict.shopLabels.buyCaps}</span>
                              </>
                            )}
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {shopSubTab === 'trails' && (
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3.5">
                  {TRAILS.map((trail) => renderTrailCard(trail))}
                </div>
              )}
            </>
          )}

          {tab === 'maps' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
              {MAP_ORDER.map((mid) => {
                const map = MAPS[mid];
                const mapInfo = dict.mapsData[mid];
                const owned = save.unlockedMaps.includes(mid);
                const selected = save.selectedMap === mid;
                const rarity = RARITY_COLORS[map.rarity];
                const mapThumb = thumbsReady ? getMapThumbnail(mid) : null;

                return (
                  <div
                    key={mid}
                    className={`rounded-2xl border-[3px] bg-gradient-to-b ${rarity.cardBg} ${rarity.cardGlow} ${
                      selected ? 'border-emerald-300 ring-2 ring-emerald-400/70' : rarity.border
                    } p-3 flex flex-col justify-between gap-2.5 overflow-hidden`}
                  >
                    <div>
                      <div className="relative rounded-xl overflow-hidden border-2 border-white/25 bg-slate-950/60 h-28 mb-2.5">
                        {mapThumb ? (
                          <img
                            src={mapThumb}
                            alt={mapInfo.name}
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <div className="w-full h-full bg-slate-800/70" />
                        )}
                        <span
                          className={`absolute top-2 right-2 text-[10px] font-black uppercase px-2 py-0.5 rounded-full shadow ${rarity.badge}`}
                        >
                          {dict.shopLabels.rarities[map.rarity]}
                        </span>
                      </div>

                      <div className="font-black text-base text-white drop-shadow">
                        {mapInfo.name}
                      </div>
                      <div className="text-xs font-extrabold text-amber-200 mt-0.5">
                        {mapInfo.mechanicName}
                      </div>
                      <p className="text-xs text-white/85 mt-1 leading-snug">
                        {mapInfo.desc}
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleMapAction(mid, map.price, owned)}
                      className={`w-full py-2 px-3 rounded-xl border-b-4 font-black text-xs sm:text-sm uppercase tracking-wide flex items-center justify-center gap-1.5 cursor-pointer transition active:translate-y-0.5 ${
                        selected
                          ? 'bg-gradient-to-b from-emerald-300 to-green-600 border-b-emerald-800 text-slate-950'
                          : owned
                            ? 'bg-gradient-to-b from-sky-300 to-blue-600 border-b-blue-900 text-white'
                            : 'bg-gradient-to-b from-yellow-300 via-amber-400 to-orange-500 border-b-amber-800 text-slate-950'
                      }`}
                    >
                      {selected ? (
                        <>
                          <Check className="w-4 h-4 stroke-[3]" />
                          <span>{dict.shopLabels.selected}</span>
                        </>
                      ) : owned ? (
                        <span>{dict.shopLabels.select}</span>
                      ) : (
                        <>
                          <Lock className="w-3.5 h-3.5" />
                          <Coins className="w-3.5 h-3.5" />
                          <span>
                            {map.price} {dict.shopLabels.buyCaps}
                          </span>
                        </>
                      )}
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
