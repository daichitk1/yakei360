// mode: 0 自動、1 最高、2 軽い。lite は前回の起動に失敗した場合の保護。
export function qualityFor(mode, deviceDpr, touch, lite = false) {
  const best = mode === 1, light = mode === 2;
  const maxDpr = Math.min(deviceDpr || 1, best ? 2 : light ? .8 : lite ? 1 : touch ? 1.6 : 1.75);
  const maxMap = best ? 1.35 : light ? .5 : touch ? .62 : 1;
  return {
    auto: mode === 0, hq: best ? 1 : light || touch ? 0 : 1,
    maxDpr, maxMap, dpr: maxDpr, map: maxMap, slow: 0, fast: 0
  };
}

/** @param {ReturnType<typeof qualityFor>} state
 *  @param {number|null} interval 操作中の描画間隔 (ms)。null は計測の中断。 */
export function nextQuality(state, interval) {
  if (!state.auto) return state;
  const { dpr, maxDpr, map, maxMap, slow, fast } = state;
  if (interval === null) {
    return slow || fast ? { ...state, slow: 0, fast: 0 } : state;
  }
  // 長い処理を挟んでも、それ以前に観測した遅いフレームは捨てない。
  if (interval >= 400) return fast ? { ...state, fast: 0 } : state;
  if (interval > 30) {
    if (dpr <= .7) return fast ? { ...state, fast: 0 } : state;
    if (slow < 12) return { ...state, slow: slow + 1, fast: 0 };
    return { ...state, dpr: Math.max(.7, dpr * .8), map: Math.max(.45, map * .88), slow: 0, fast: 0 };
  }
  if (interval < 19) {
    if (dpr === maxDpr && !slow) return state;
    if (fast < 240) return { ...state, fast: fast + 1, slow: Math.max(0, slow - 1) };
    const restored = Math.min(maxDpr, dpr * 1.15);
    return { ...state, dpr: restored, map: restored === maxDpr ? maxMap : Math.min(maxMap, map / .88), slow: 0, fast: 0 };
  }
  return state;
}
