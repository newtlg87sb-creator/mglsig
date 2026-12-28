export function calculateMacdSeries(klines, fast = 12, slow = 26, signalPeriod = 9) {
  const closes = klines.map(candle => Number(candle[4]));
  const ema = (values, span) => {
    const alpha = 2 / (span + 1);
    const result = [];
    let previous = Number(values[0]);
    result.push(previous);
    for (let index = 1; index < values.length; index += 1) {
      previous = alpha * Number(values[index]) + (1 - alpha) * previous;
      result.push(previous);
    }
    return result;
  };
  const fastEma = ema(closes, fast);
  const slowEma = ema(closes, slow);
  const macd = fastEma.map((value, index) => value - slowEma[index]);
  const macdSignal = ema(macd, signalPeriod);
  return { macd, macdSignal, histogram: macd.map((value, index) => value - macdSignal[index]) };
}

export function calculateVanguardPositions(klines) {
  if (!Array.isArray(klines) || klines.length < 35) {
    return [];
  }

  const { macd } = calculateMacdSeries(klines);
  const offset = klines.length - macd.length;
  const positions = [];
  let activePeak = null;
  let activeTrough = null;
  let completedTrough = null;
  let completedPeak = null;
  let previousPeak = null;

  for (let index = 1; index < macd.length - 1; index += 1) {
    const value = macd[index];
    const previous = macd[index - 1];
    const candleIndex = index + offset;
    const openPrice = Number(klines[candleIndex]?.[1]);
    if (!Number.isFinite(openPrice)) continue;

    if (previous >= 0 && value < 0) {
      if (activePeak) {
        previousPeak = completedPeak;
        completedPeak = activePeak;

        if (completedPeak.maxPrice > (previousPeak?.maxPrice ?? -Infinity)) {
          const entryIndex = completedPeak.startIndex;
          for (const openPosition of positions) {
            if (openPosition.closed || openPosition.entryIndex > completedPeak.peakIndex) continue;
            const highest = openPosition.tpLevels.at(-1);
            if (!highest || completedPeak.maxPrice > highest) {
              openPosition.tpLevels.push(completedPeak.maxPrice);
              openPosition.tpLevelIndices.push(completedPeak.peakIndex);
              openPosition.tpLevels.sort((left, right) => left - right);
              openPosition.tpLevelIndices.sort((left, right) => left - right);
            }
          }
          positions.push({
            timestamp: Number(klines[entryIndex]?.[0]),
            entryIndex,
            entry: Number(klines[entryIndex]?.[1]),
            stopLoss: completedTrough?.minPrice > 0 ? completedTrough.minPrice : null,
            tpLevels: [completedPeak.maxPrice],
            tpLevelIndices: [completedPeak.peakIndex],
            endIndex: candleIndex,
            closed: false
          });
        }
      }
      activePeak = null;
      activeTrough = { startIndex: candleIndex, minPrice: openPrice };
    } else if (previous <= 0 && value > 0) {
      completedTrough = activeTrough;
      activeTrough = null;
      activePeak = { startIndex: candleIndex, peakIndex: candleIndex, maxPrice: openPrice, macdValue: value };
    } else if (value > 0) {
      if (!activePeak) {
        activePeak = { startIndex: candleIndex, peakIndex: candleIndex, maxPrice: openPrice, macdValue: value };
      } else {
        activePeak.maxPrice = Math.max(activePeak.maxPrice, openPrice);
        if (value > activePeak.macdValue) {
          activePeak.peakIndex = candleIndex;
          activePeak.macdValue = value;
        }
      }
    } else if (value < 0) {
      if (!activeTrough) {
        activeTrough = { startIndex: candleIndex, minPrice: openPrice };
      } else {
        activeTrough.minPrice = Math.min(activeTrough.minPrice, openPrice);
      }
    }
  }

  for (const position of positions) {
    for (let index = position.entryIndex + 1; index < klines.length; index += 1) {
      const openPrice = Number(klines[index]?.[1]);
      if (Number.isFinite(openPrice) && position.stopLoss && openPrice < position.stopLoss) {
        position.closed = true;
        position.closedIndex = index;
        position.closedAt = openPrice;
        position.endIndex = index;
        const reachedIndices = position.tpLevelIndices.filter(levelIndex => levelIndex <= index);
        position.tpLevels = position.tpLevels.filter((_, levelIndex) =>
          position.tpLevelIndices[levelIndex] <= index
        );
        position.tpLevelIndices = reachedIndices;
        break;
      }
      if (!position.closed) position.endIndex = klines.length - 1;
    }
  }

  return positions.map(position => ({
    timestamp: position.timestamp,
    entryTime: Number(klines[position.entryIndex]?.[0]),
    entryIndex: position.entryIndex,
    entry: position.entry,
    stopLoss: position.stopLoss,
    tpLevels: position.tpLevels,
    endTime: Number(klines[position.endIndex]?.[0]),
    endIndex: position.endIndex,
    closed: position.closed,
    closedIndex: position.closedIndex ?? null,
    closedAt: position.closedAt ?? null
  }));
}
