function _formatTimeGmt8(timestamp) {
  if (timestamp === null || timestamp === undefined) {
    return null;
  }

  const gmt8Ms = Number(timestamp) + 8 * 60 * 60 * 1000;
  const date = new Date(gmt8Ms);

  const pad2 = (n) => String(n).padStart(2, "0");
  const year = date.getUTCFullYear();
  const month = pad2(date.getUTCMonth() + 1);
  const day = pad2(date.getUTCDate());
  const hours = pad2(date.getUTCHours());
  const minutes = pad2(date.getUTCMinutes());
  const seconds = pad2(date.getUTCSeconds());

  return `${year}-${month}-${day} ${hours}:${minutes}:${seconds}`;
}

function _ewmSeries(values, alpha, minPeriods = 1) {
  const result = new Array(values.length).fill(NaN);
  if (values.length === 0) {
    return result;
  }

  const effectiveMin = Math.max(1, Number(minPeriods));
  let ema = Number(values[0]);

  for (let i = 0; i < values.length; i++) {
    const val = Number(values[i]);
    if (i === 0) {
      ema = val;
    } else {
      ema = alpha * val + (1.0 - alpha) * ema;
    }
    if (i + 1 >= effectiveMin) {
      result[i] = ema;
    }
  }

  return result;
}

function _calculateMacdSeries(klines, fast = 12, slow = 26, signal = 9) {
  if (!Array.isArray(klines) || klines.length === 0) {
    throw new Error("Kline data is empty");
  }

  const closes = klines.map((kline) => Number(kline[4]));
  const fastAlpha = 2.0 / (Number(fast) + 1.0);
  const slowAlpha = 2.0 / (Number(slow) + 1.0);
  const signalAlpha = 2.0 / (Number(signal) + 1.0);

  const fastEma = _ewmSeries(closes, fastAlpha, 1);
  const slowEma = _ewmSeries(closes, slowAlpha, 1);
  const macdLine = fastEma.map((v, idx) => v - slowEma[idx]);
  const macdSignal = _ewmSeries(macdLine, signalAlpha, 1);
  const macdHistogram = macdLine.map((v, idx) => v - macdSignal[idx]);

  return [macdLine, macdSignal, macdHistogram];
}

function calculateMacdValuesFromArrays(macdLine, macdSignal, macdHistogram) {
  if (!Array.isArray(macdLine) || macdLine.length < 5) {
    throw new Error("At least five MACD values are required");
  }

  const n = macdLine.length;
  return {
    ml0r: Number(macdLine[n - 1]).toFixed(8),
    ml1r: Number(macdLine[n - 2]).toFixed(8),
    ml2r: Number(macdLine[n - 3]).toFixed(8),
    ml3r: Number(macdLine[n - 4]).toFixed(8),
    ml4r: Number(macdLine[n - 5]).toFixed(8),
    ms0r: Number(macdSignal[n - 1]).toFixed(8),
    ms1r: Number(macdSignal[n - 2]).toFixed(8),
    ms2r: Number(macdSignal[n - 3]).toFixed(8),
    ms3r: Number(macdSignal[n - 4]).toFixed(8),
    ms4r: Number(macdSignal[n - 5]).toFixed(8),
    mh0r: Number(macdHistogram[n - 1]).toFixed(8),
    mh1r: Number(macdHistogram[n - 2]).toFixed(8),
    mh2r: Number(macdHistogram[n - 3]).toFixed(8),
    mh3r: Number(macdHistogram[n - 4]).toFixed(8),
    mh4r: Number(macdHistogram[n - 5]).toFixed(8),
    mlu: Boolean(macdLine[n - 2] > macdLine[n - 3]),
    mld: Boolean(macdLine[n - 2] < macdLine[n - 3]),
    ml0u: Boolean(macdLine[n - 2] > 0),
    ml0d: Boolean(macdLine[n - 2] < 0),
    mlsu: Boolean(macdLine[n - 2] > macdSignal[n - 2]),
    mlsd: Boolean(macdLine[n - 2] < macdSignal[n - 2]),
    mlsuc: Boolean(macdLine[n - 2] <= macdSignal[n - 2] && macdLine[n - 1] > macdSignal[n - 1]),
    mlsdc: Boolean(macdLine[n - 2] >= macdSignal[n - 2] && macdLine[n - 1] < macdSignal[n - 1]),
  };
}

// ==================== MACD PEAKS ====================
function calculateMacdPeaks(
  klines,
  fast = 12,
  slow = 26,
  signal = 9,
  macdLineValues = null
) {
  let values = macdLineValues;
  if (!values) {
    const [macdLine] = _calculateMacdSeries(klines, fast, slow, signal);
    values = macdLine;
  }

  const offset = klines.length - values.length;

  function pointAt(index) {
    const klineIndex = index + offset;
    if (klineIndex < 0 || klineIndex >= klines.length) {
      return null;
    }
    return {
      macd_value: Number(values[index]),
      price: Number(klines[klineIndex][1]),
      time: _formatTimeGmt8(klines[klineIndex][0]),
    };
  }

  let macdPeak = null;
  let macdTrough = null;
  let previousMacdPeak = null;
  let previousMacdTrough = null;
  let activePeak = null;
  let activeTrough = null;
  let lastPeak = null;
  let lastTrough = null;

  const closedLength = Math.max(0, values.length - 1);

  for (let index = 0; index < closedLength; index++) {
    const value = Number(values[index]);
    const previous = index > 0 ? Number(values[index - 1]) : 0.0;
    const point = pointAt(index);

    if (previous >= 0 && value < 0) {
      if (activePeak !== null) {
        previousMacdPeak = macdPeak;
        macdPeak = activePeak;
      }
      activePeak = null;
      activeTrough = point;
    } else if (previous <= 0 && value > 0) {
      if (activeTrough !== null) {
        previousMacdTrough = macdTrough;
        macdTrough = activeTrough;
      }
      activeTrough = null;
      activePeak = point;
    } else if (value > 0) {
      if (activePeak === null || point.macd_value > activePeak.macd_value) {
        activePeak = point;
      }
    } else if (value < 0) {
      if (activeTrough === null || point.macd_value < activeTrough.macd_value) {
        activeTrough = point;
      }
    }
  }

  const latestClosed = values.length > 1 ? Number(values[values.length - 2]) : null;
  if (latestClosed !== null && latestClosed > 0) {
    lastPeak = activePeak;
  } else if (latestClosed !== null && latestClosed < 0) {
    lastTrough = activeTrough;
  }

  const peakVal = macdPeak ? Number(macdPeak.macd_value) : 0.0;
  const troughVal = macdTrough ? Number(macdTrough.macd_value) : 0.0;
  const mavVal = (peakVal + troughVal) / 2.0;

  return {
    mpk: macdPeak ? peakVal.toFixed(8) : (0.0).toFixed(8),
    mpkp: macdPeak ? Number(macdPeak.price).toFixed(2) : (0.0).toFixed(2),
    pmpk: previousMacdPeak ? Number(previousMacdPeak.macd_value).toFixed(8) : null,
    pmpkp: previousMacdPeak ? Number(previousMacdPeak.price).toFixed(2) : null,
    mtr: macdTrough ? troughVal.toFixed(8) : (0.0).toFixed(8),
    mtrp: macdTrough ? Number(macdTrough.price).toFixed(2) : (0.0).toFixed(2),
    pmtr: previousMacdTrough ? Number(previousMacdTrough.macd_value).toFixed(8) : null,
    pmtrp: previousMacdTrough ? Number(previousMacdTrough.price).toFixed(2) : null,
    mlpk: lastPeak ? Number(lastPeak.macd_value).toFixed(8) : null,
    mlpkp: lastPeak ? Number(lastPeak.price).toFixed(2) : null,
    mltr: lastTrough ? Number(lastTrough.macd_value).toFixed(8) : null,
    mltrp: lastTrough ? Number(lastTrough.price).toFixed(2) : null,
    mav: mavVal.toFixed(8),
  };
}

// ==================== MACD LIMITS ====================
function calculateMacdLimits(
  klines,
  fast = 12,
  slow = 26,
  signal = 9,
  macdLineValues = null,
  macdSignalValues = null
) {
  let lineVals = macdLineValues;
  let sigVals = macdSignalValues;

  if (!lineVals || !sigVals) {
    const [macdLine, macdSignal] = _calculateMacdSeries(klines, fast, slow, signal);
    lineVals = macdLine;
    sigVals = macdSignal;
  }

  if (lineVals.length < 5) {
    throw new Error("At least five MACD values are required");
  }

  let upLimit = null;
  let downLimit = null;
  let upCrossLine = null;
  let downCrossLine = null;

  for (let index = lineVals.length - 2; index > 2; index--) {
    const previousMacdLine = lineVals[index];
    const previous2MacdLine = lineVals[index - 1];
    const previousMacdSignal = sigVals[index];
    const previous2MacdSignal = sigVals[index - 1];
    const window = lineVals.slice(index - 3, index + 1);

    if (
      upLimit === null &&
      previousMacdLine > previousMacdSignal &&
      previous2MacdLine < previous2MacdSignal
    ) {
      upLimit = Math.min(...window);
      upCrossLine = previousMacdLine;
    }

    if (
      downLimit === null &&
      previousMacdLine < previousMacdSignal &&
      previous2MacdLine > previous2MacdSignal
    ) {
      downLimit = Math.max(...window);
      downCrossLine = previousMacdLine;
    }

    if (upLimit !== null && downLimit !== null) {
      break;
    }
  }

  return {
    mul: upLimit !== null ? Number(upLimit).toFixed(8) : null,
    mdl: downLimit !== null ? Number(downLimit).toFixed(8) : null,
    mulcl: upCrossLine !== null ? Number(upCrossLine).toFixed(8) : null,
    mdlcl: downCrossLine !== null ? Number(downCrossLine).toFixed(8) : null,
  };
}

// ==================== MACD INITIAL CROSSES ====================
function calculateMacdInitialCrosses(
  klines,
  fast = 12,
  slow = 26,
  signal = 9,
  macdLineValues = null,
  macdSignalValues = null
) {
  let lineVals = macdLineValues;
  let sigVals = macdSignalValues;

  if (!lineVals || !sigVals) {
    const [macdLine, macdSignal] = _calculateMacdSeries(klines, fast, slow, signal);
    lineVals = macdLine;
    sigVals = macdSignal;
  }

  const offset = klines.length - lineVals.length;
  let macdInitialUp = null;
  let macdInitialDown = null;
  let signalInitialUp = null;
  let signalInitialDown = null;

  for (let index = lineVals.length - 2; index > 0; index--) {
    const previousMacdLine = lineVals[index];
    const previous2MacdLine = lineVals[index - 1];
    const previousMacdSignal = sigVals[index];
    const previous2MacdSignal = sigVals[index - 1];
    const klineIndex = index + offset;

    if (klineIndex < 0 || klineIndex >= klines.length) {
      continue;
    }

    const item = {
      price: Number(klines[klineIndex][1]),
      time: _formatTimeGmt8(klines[klineIndex][0]),
    };

    if (macdInitialUp === null && previous2MacdLine < 0 && previousMacdLine > 0) {
      macdInitialUp = item;
    }
    if (macdInitialDown === null && previous2MacdLine > 0 && previousMacdLine < 0) {
      macdInitialDown = item;
    }
    if (signalInitialUp === null && previous2MacdSignal < 0 && previousMacdSignal > 0) {
      signalInitialUp = item;
    }
    if (signalInitialDown === null && previous2MacdSignal > 0 && previousMacdSignal < 0) {
      signalInitialDown = item;
    }

    if (
      macdInitialUp !== null &&
      macdInitialDown !== null &&
      signalInitialUp !== null &&
      signalInitialDown !== null
    ) {
      break;
    }
  }

  return {
    mlup: macdInitialUp ? Number(macdInitialUp.price).toFixed(2) : null,
    mldp: macdInitialDown ? Number(macdInitialDown.price).toFixed(2) : null,
    msup: signalInitialUp ? Number(signalInitialUp.price).toFixed(2) : null,
    msdp: signalInitialDown ? Number(signalInitialDown.price).toFixed(2) : null,
  };
}

// ==================== RSI SERIES ====================
function _getRsiSeries(klines, window = 7) {
  if (!Array.isArray(klines) || klines.length === 0) {
    throw new Error("Kline data is empty");
  }

  const win = Number(window);
  const closes = klines.map((kline) => Number(kline[4]));
  const deltas = closes.map((val, idx) => (idx === 0 ? NaN : val - closes[idx - 1]));
  const upward = deltas.map((d) => (Number.isNaN(d) ? NaN : d > 0 ? d : 0.0));
  const downward = deltas.map((d) => (Number.isNaN(d) ? NaN : d < 0 ? -d : 0.0));

  const alpha = 1.0 / win;

  // ta.momentum.RSIIndicator initializes with SMA over `window` periods (index win) then Wilder EWM
  const avgUp = new Array(closes.length).fill(NaN);
  const avgDown = new Array(closes.length).fill(NaN);

  if (closes.length > win) {
    let sumUp = 0.0;
    let sumDown = 0.0;
    for (let i = 1; i <= win; i++) {
      sumUp += upward[i];
      sumDown += downward[i];
    }
    avgUp[win] = sumUp / win;
    avgDown[win] = sumDown / win;

    for (let i = win + 1; i < closes.length; i++) {
      avgUp[i] = alpha * upward[i] + (1.0 - alpha) * avgUp[i - 1];
      avgDown[i] = alpha * downward[i] + (1.0 - alpha) * avgDown[i - 1];
    }
  }

  const rsiArray = [];
  for (let i = 0; i < closes.length; i++) {
    if (!Number.isNaN(avgUp[i]) && !Number.isNaN(avgDown[i])) {
      const rsi =
        avgDown[i] === 0
          ? 100.0
          : 100.0 - 100.0 / (1.0 + avgUp[i] / avgDown[i]);
      rsiArray.push(rsi);
    }
  }

  return rsiArray;
}

function calculateRsiValuesFromArray(rsiValues) {
  if (!Array.isArray(rsiValues) || rsiValues.length < 5) {
    throw new Error("At least five RSI values are required");
  }

  const latest = rsiValues.slice(-5).map((v) => Number(v));
  const [r4r, r3r, r2r, r1r, r0r] = latest;

  return {
    r0r: r0r.toFixed(2),
    r1r: r1r.toFixed(2),
    r2r: r2r.toFixed(2),
    r3r: r3r.toFixed(2),
    r4r: r4r.toFixed(2),
    c3u: r2r <= 30 && r1r > 30 ? "UP" : "--",
    c7u: r2r <= 70 && r1r > 70 ? "UP" : "--",
    c3d: r2r >= 30 && r1r < 30 ? "DOWN" : "--",
    c7d: r2r >= 70 && r1r < 70 ? "DOWN" : "--",
  };
}

// ==================== RSI VALUES ====================
function calculateRsiValues(klines, window = 7) {
  const rsiSeries = _getRsiSeries(klines, window);
  return calculateRsiValuesFromArray(rsiSeries);
}

// ==================== RSI STATES ====================
function calculateRsiStates(klines, window = 7, rsiValues = null) {
  const values = rsiValues || _getRsiSeries(klines, window);

  if (!Array.isArray(values) || values.length < 5) {
    return {
      s30u0: null,
      s30u1: null,
      s30d0: null,
      s30d1: null,
      s70u0: null,
      s70u1: null,
      s70d0: null,
      s70d1: null,
    };
  }

  const offset = klines.length - values.length;
  const priceHistory = {
    rsi_30_up: [],
    rsi_30_down: [],
    rsi_70_up: [],
    rsi_70_down: [],
  };
  const timeHistory = {
    rsi_30_up: [],
    rsi_30_down: [],
    rsi_70_up: [],
    rsi_70_down: [],
  };

  for (let index = values.length - 2; index > 2; index--) {
    const previousRsi = Number(values[index - 1]);
    const currentRsi = Number(values[index]);
    const windowKlines = klines.slice(index + offset - 3, index + offset + 1);
    const opens = windowKlines.map((kline) => Number(kline[1]));

    if (opens.length < 4) {
      continue;
    }

    const matchedTime = _formatTimeGmt8(klines[index + offset][0]);
    if (previousRsi <= 30 && currentRsi > 30) {
      priceHistory.rsi_30_up.push(Math.min(...opens));
      timeHistory.rsi_30_up.push(matchedTime);
    } else if (previousRsi >= 30 && currentRsi < 30) {
      priceHistory.rsi_30_down.push(Math.max(...opens));
      timeHistory.rsi_30_down.push(matchedTime);
    } else if (previousRsi <= 70 && currentRsi > 70) {
      priceHistory.rsi_70_up.push(Math.min(...opens));
      timeHistory.rsi_70_up.push(matchedTime);
    } else if (previousRsi >= 70 && currentRsi < 70) {
      priceHistory.rsi_70_down.push(Math.max(...opens));
      timeHistory.rsi_70_down.push(matchedTime);
    }
  }

  return {
    s30u0: priceHistory.rsi_30_up.length > 0 ? priceHistory.rsi_30_up[0] : null,
    s30u1: priceHistory.rsi_30_up.length > 1 ? priceHistory.rsi_30_up[1] : null,
    s30d0: priceHistory.rsi_30_down.length > 0 ? priceHistory.rsi_30_down[0] : null,
    s30d1: priceHistory.rsi_30_down.length > 1 ? priceHistory.rsi_30_down[1] : null,
    s70u0: priceHistory.rsi_70_up.length > 0 ? priceHistory.rsi_70_up[0] : null,
    s70u1: priceHistory.rsi_70_up.length > 1 ? priceHistory.rsi_70_up[1] : null,
    s70d0: priceHistory.rsi_70_down.length > 0 ? priceHistory.rsi_70_down[0] : null,
    s70d1: priceHistory.rsi_70_down.length > 1 ? priceHistory.rsi_70_down[1] : null,
  };
}

// ==================== RSI LAST STATUS ====================
function calculateRsiLaststatus(klines, window = 7, rsiValues = null) {
  const values = rsiValues || _getRsiSeries(klines, window);

  if (!Array.isArray(values) || values.length < 4) {
    return { rls: "None" };
  }

  const offset = klines.length - values.length;
  for (let index = values.length - 2; index > 0; index--) {
    const previousRsi = values[index - 1];
    const currentRsi = values[index];
    const _statusTime = _formatTimeGmt8(klines[index + offset][0]);

    if (previousRsi <= 30 && currentRsi > 30) {
      return { rls: "30U" };
    }
    if (previousRsi >= 30 && currentRsi < 30) {
      return { rls: "30D" };
    }
    if (previousRsi <= 70 && currentRsi > 70) {
      return { rls: "70U" };
    }
    if (previousRsi >= 70 && currentRsi < 70) {
      return { rls: "70D" };
    }
  }

  return { rls: "None" };
}

// ==================== RSI TREND ====================
function calculateRsiTrend(klines, window = 7, rsiValues = null) {
  const values = rsiValues || _getRsiSeries(klines, window);

  if (!Array.isArray(values) || values.length < 4) {
    return { trend: "None" };
  }

  const maxLen = 10;
  const trendStatusHistory = [];

  for (let index = values.length - 2; index > 0; index--) {
    const previousRsi = values[index - 1];
    const currentRsi = values[index];
    let status = null;

    if (previousRsi <= 30 && currentRsi > 30) {
      status = "30U";
    } else if (previousRsi >= 30 && currentRsi < 30) {
      status = "30D";
    } else if (previousRsi <= 50 && currentRsi > 50) {
      status = "50U";
    } else if (previousRsi >= 50 && currentRsi < 50) {
      status = "50D";
    } else if (previousRsi <= 70 && currentRsi > 70) {
      status = "70U";
    } else if (previousRsi >= 70 && currentRsi < 70) {
      status = "70D";
    }

    if (status && (trendStatusHistory.length === 0 || trendStatusHistory[0] !== status)) {
      trendStatusHistory.unshift(status);
      if (trendStatusHistory.length > maxLen) {
        trendStatusHistory.pop();
      }
    }
  }

  let trend = "None";
  for (let index = trendStatusHistory.length - 1; index > 0; index--) {
    const currentStatus = trendStatusHistory[index];
    const previousStatus = trendStatusHistory[index - 1];

    if (previousStatus === "30U" && currentStatus === "50U") {
      trend = "uptrand1";
      break;
    }
    if (previousStatus === "50U" && currentStatus === "70U") {
      trend = "uptrand2";
      break;
    }
    if (previousStatus === "70D" && currentStatus === "50D") {
      trend = "downtrand1";
      break;
    }
    if (previousStatus === "50D" && currentStatus === "30D") {
      trend = "downtrand2";
      break;
    }
  }

  return { rtr: trend };
}

// ==================== RSI AVERAGE ====================
function calculateRsiAverage(klines, window = 7, rsiValues = null) {
  const values = rsiValues || _getRsiSeries(klines, window);

  if (!Array.isArray(values) || values.length < 4) {
    return { average_status: null };
  }

  const offset = klines.length - values.length;
  const priceHistory = {
    rsi_30_up: [],
    rsi_30_down: [],
    rsi_70_up: [],
    rsi_70_down: [],
  };

  for (let index = values.length - 2; index > 2; index--) {
    const previousRsi = Number(values[index - 1]);
    const currentRsi = Number(values[index]);
    const windowKlines = klines.slice(index + offset - 3, index + offset + 1);
    const opens = windowKlines.map((kline) => Number(kline[1]));

    if (previousRsi <= 30 && currentRsi > 30) {
      priceHistory.rsi_30_up.push(Math.min(...opens));
    }
    if (previousRsi >= 30 && currentRsi < 30) {
      priceHistory.rsi_30_down.push(Math.max(...opens));
    }
    if (previousRsi <= 70 && currentRsi > 70) {
      priceHistory.rsi_70_up.push(Math.min(...opens));
    }
    if (previousRsi >= 70 && currentRsi < 70) {
      priceHistory.rsi_70_down.push(Math.max(...opens));
    }
  }

  const s30u = priceHistory.rsi_30_up.length > 0 ? priceHistory.rsi_30_up[0] : null;
  const s70d = priceHistory.rsi_70_down.length > 0 ? priceHistory.rsi_70_down[0] : null;

  return {
    ravs: s30u !== null && s70d !== null ? ((s30u + s70d) / 2.0).toFixed(2) : null,
  };
}

// ==================== ADVANCED OHLC TRACKER ====================
function calculateOhlcTrackerReport(klines, symbol = "UNKNOWN", _stateDict = null) {
  try {
    if (!Array.isArray(klines) || klines.length < 4) {
      return { error: "Not enough kline data for OHLC tracker" };
    }

    const last4 = klines.slice(-4);
    const rows = last4.map((kline) => ({
      open: Number(kline[1]),
      high: Number(kline[2]),
      low: Number(kline[3]),
      close: Number(kline[4]),
    }));

    const o0r = rows[3].open;
    const h0r = rows[3].high;
    const l0r = rows[3].low;
    const c0r = rows[3].close;

    const o1r = rows[2].open;
    const h1r = rows[2].high;
    const l1r = rows[2].low;
    const c1r = rows[2].close;

    const o2r = rows[1].open;
    const h2r = rows[1].high;
    const l2r = rows[1].low;
    const c2r = rows[1].close;

    const o3r = rows[0].open;
    const h3r = rows[0].high;
    const l3r = rows[0].low;
    const c3r = rows[0].close;

    const opens = [o0r, o1r, o2r, o3r];
    const highs = [h0r, h1r, h2r, h3r];
    const lows = [l0r, l1r, l2r, l3r];
    const closes = [c0r, c1r, c2r, c3r];

    return {
      symbol,
      o0r,
      h0r,
      l0r,
      c0r,
      o1r,
      h1r,
      l1r,
      c1r,
      o2r,
      h2r,
      l2r,
      c2r,
      o3r,
      h3r,
      l3r,
      c3r,
      mino: Math.min(...opens),
      maxo: Math.max(...opens),
      minc: Math.min(...closes),
      maxc: Math.max(...closes),
      maxh: Math.max(...highs),
      minl: Math.min(...lows),
      o_u: Boolean(o0r > o1r),
      o_d: Boolean(o0r < o1r),
    };
  } catch (e) {
    return { error: String(e && e.message ? e.message : e) };
  }
}

// ==================== INCREMENTAL INDICATOR STATE ====================
function initializeIncrementalIndicatorState(
  klines,
  fast = 12,
  slow = 26,
  signal = 9,
  rsiWindow = 7
) {
  if (!Array.isArray(klines) || klines.length < 2) {
    throw new Error("At least two klines are required");
  }

  const win = Number(rsiWindow);
  const closes = klines.map((kline) => Number(kline[4]));
  const fastAlpha = 2.0 / (Number(fast) + 1.0);
  const slowAlpha = 2.0 / (Number(slow) + 1.0);
  const signalAlpha = 2.0 / (Number(signal) + 1.0);
  const rsiAlpha = 1.0 / win;

  const fastEma = _ewmSeries(closes, fastAlpha, 1);
  const slowEma = _ewmSeries(closes, slowAlpha, 1);
  const macdLine = fastEma.map((v, idx) => v - slowEma[idx]);
  const macdSignal = _ewmSeries(macdLine, signalAlpha, 1);

  const avgUp = new Array(closes.length).fill(0.0);
  const avgDown = new Array(closes.length).fill(0.0);

  if (closes.length >= win) {
    let upSeed = 0.0;
    let downSeed = 0.0;
    const seedStart = Math.max(1, closes.length - win);
    for (let i = seedStart; i < closes.length; i++) {
      const diff = closes[i] - closes[i - 1];
      if (diff > 0) upSeed += diff;
      if (diff < 0) downSeed += -diff;
    }
    const count = Math.max(1, closes.length - seedStart);
    avgUp[win - 1] = upSeed / count;
    avgDown[win - 1] = downSeed / count;

    for (let i = win; i < closes.length; i++) {
      const diff = closes[i] - closes[i - 1];
      const upVal = diff > 0 ? diff : 0.0;
      const downVal = diff < 0 ? -diff : 0.0;
      avgUp[i] = rsiAlpha * upVal + (1.0 - rsiAlpha) * avgUp[i - 1];
      avgDown[i] = rsiAlpha * downVal + (1.0 - rsiAlpha) * avgDown[i - 1];
    }
  }

  const baseIndex = closes.length - 2;
  return {
    timestamp: Number(klines[klines.length - 1][0]),
    sample_count: klines.length,
    rsi_window: win,
    base: {
      close: Number(closes[baseIndex]),
      fast_ema: Number(fastEma[baseIndex]),
      slow_ema: Number(slowEma[baseIndex]),
      signal_ema: Number(macdSignal[baseIndex]),
      average_up: Number(avgUp[baseIndex]),
      average_down: Number(avgDown[baseIndex]),
    },
  };
}

function _stepIncrementalIndicatorState(
  base,
  close,
  fast,
  slow,
  signal,
  rsiWindow
) {
  const fastAlpha = 2.0 / (Number(fast) + 1.0);
  const slowAlpha = 2.0 / (Number(slow) + 1.0);
  const signalAlpha = 2.0 / (Number(signal) + 1.0);
  const rsiAlpha = 1.0 / Number(rsiWindow);

  const fastEma = fastAlpha * close + (1.0 - fastAlpha) * base.fast_ema;
  const slowEma = slowAlpha * close + (1.0 - slowAlpha) * base.slow_ema;
  const macdLine = fastEma - slowEma;
  const signalEma = signalAlpha * macdLine + (1.0 - signalAlpha) * base.signal_ema;

  const change = close - base.close;
  const upward = Math.max(change, 0.0);
  const downward = Math.max(-change, 0.0);
  const averageUp = rsiAlpha * upward + (1.0 - rsiAlpha) * base.average_up;
  const averageDown = rsiAlpha * downward + (1.0 - rsiAlpha) * base.average_down;
  const rsi =
    averageDown === 0
      ? 100.0
      : 100.0 - 100.0 / (1.0 + averageUp / averageDown);

  return {
    close,
    fast_ema: fastEma,
    slow_ema: slowEma,
    macd_line: macdLine,
    signal_ema: signalEma,
    histogram: macdLine - signalEma,
    average_up: averageUp,
    average_down: averageDown,
    rsi,
  };
}

function updateIncrementalIndicatorState(
  state,
  candle,
  previousCandle = null,
  fast = 12,
  slow = 26,
  signal = 9,
  rsiWindow = 7
) {
  const timestamp = Number(candle[0]);
  if (timestamp !== state.timestamp) {
    if (!previousCandle || Number(previousCandle[0]) !== state.timestamp) {
      throw new Error("Previous candle does not match indicator state");
    }
    state.base = _stepIncrementalIndicatorState(
      state.base,
      Number(previousCandle[4]),
      fast,
      slow,
      signal,
      rsiWindow
    );
    state.timestamp = timestamp;
    state.sample_count += 1;
  }

  const current = _stepIncrementalIndicatorState(
    state.base,
    Number(candle[4]),
    fast,
    slow,
    signal,
    rsiWindow
  );
  current.rsi_ready = state.sample_count >= Number(rsiWindow);
  state.current = current;
  return current;
}

export {
  _calculateMacdSeries,
  calculateMacdValuesFromArrays,
  calculateMacdPeaks,
  calculateMacdLimits,
  calculateMacdInitialCrosses,
  _getRsiSeries,
  calculateRsiValuesFromArray,
  calculateRsiStates,
  calculateRsiLaststatus,
  calculateRsiTrend,
  calculateRsiAverage,
  calculateOhlcTrackerReport,
  initializeIncrementalIndicatorState,
  updateIncrementalIndicatorState,
};