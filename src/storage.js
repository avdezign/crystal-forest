const STORAGE_KEY = 'crystal_forest_save_v1';

export function loadProgress() {
  const fallback = {
    muted: false,
    character: 'hero',
    highestLoop: 1,
    levels: {},
  };
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return fallback;
    return {
      muted: Boolean(parsed.muted),
      character: typeof parsed.character === 'string' ? parsed.character : 'hero',
      highestLoop: typeof parsed.highestLoop === 'number' && parsed.highestLoop >= 1 ? parsed.highestLoop : 1,
      levels: parsed.levels && typeof parsed.levels === 'object' ? parsed.levels : {},
    };
  } catch {
    return fallback;
  }
}

export function saveProgress(data) {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    // Ignore storage quota or private mode failures
  }
}

export function recordLevelCompletion(progress, levelId, stats) {
  const prev = progress.levels[levelId] || null;
  const isNewBestTime = !prev || stats.time < prev.bestTime;
  const isNewBestCoins = !prev || stats.coins > prev.bestCoins;
  const isNewBestGems = !prev || stats.gems > prev.bestGems;

  const updated = {
    completed: true,
    bestCoins: prev ? Math.max(prev.bestCoins, stats.coins) : stats.coins,
    totalCoins: stats.totalCoins,
    bestGems: prev ? Math.max(prev.bestGems, stats.gems) : stats.gems,
    totalGems: stats.totalGems,
    bestTime: prev ? Math.min(prev.bestTime, stats.time) : stats.time,
  };

  progress.levels[levelId] = updated;
  saveProgress(progress);

  return {
    record: updated,
    isNewBest: isNewBestTime || isNewBestCoins || isNewBestGems,
    isNewBestTime,
    isNewBestCoins,
    isNewBestGems,
  };
}
