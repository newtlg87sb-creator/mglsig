import datetime
import pandas as pd

def _calculate_macd_series(klines, fast=12, slow=26, signal=9):
    if not klines:
        raise ValueError("Kline data is empty")
    closes = pd.Series([float(kline[4]) for kline in klines])
    fast_ema = closes.ewm(span=int(fast), adjust=False).mean()
    slow_ema = closes.ewm(span=int(slow), adjust=False).mean()
    macd_line = fast_ema - slow_ema
    macd_signal = macd_line.ewm(span=int(signal), adjust=False).mean()
    return macd_line, macd_signal, macd_line - macd_signal

def calculate_macd_values_from_arrays(macd_line, macd_signal, macd_histogram):
    if len(macd_line) < 5:
        raise ValueError("At least five MACD values are required")
    return {
        "ml0r": f"{macd_line[-1]:.8f}",
        "ml1r": f"{macd_line[-2]:.8f}",
        "ml2r": f"{macd_line[-3]:.8f}",
        "ml3r": f"{macd_line[-4]:.8f}",
        "ml4r": f"{macd_line[-5]:.8f}",
        "ms0r": f"{macd_signal[-1]:.8f}",
        "ms1r": f"{macd_signal[-2]:.8f}",
        "ms2r": f"{macd_signal[-3]:.8f}",
        "ms3r": f"{macd_signal[-4]:.8f}",
        "ms4r": f"{macd_signal[-5]:.8f}",
        "mh0r": f"{macd_histogram[-1]:.8f}",
        "mh1r": f"{macd_histogram[-2]:.8f}",
        "mh2r": f"{macd_histogram[-3]:.8f}",
        "mh3r": f"{macd_histogram[-4]:.8f}",
        "mh4r": f"{macd_histogram[-5]:.8f}",
        "mlu": bool(macd_line[-2] > macd_line[-3]),
        "mld": bool(macd_line[-2] < macd_line[-3]),
        "ml0u": bool(macd_line[-2] > 0),
        "ml0d": bool(macd_line[-2] < 0),
        "mlsu": bool(macd_line[-2] > macd_signal[-2]),
        "mlsd": bool(macd_line[-2] < macd_signal[-2]),
        "mlsuc": bool(macd_line[-2] <= macd_signal[-2] and macd_line[-1] > macd_signal[-1]),
        "mlsdc": bool(macd_line[-2] >= macd_signal[-2] and macd_line[-1] < macd_signal[-1]),
    }

# ==================== MACD PEAKS ====================
def calculate_macd_peaks(
    klines, fast=12, slow=26, signal=9, macd_line_values=None
):
    """Return the last completed extrema and the currently forming extremum."""
    if macd_line_values is None:
        macd_line, _, _ = _calculate_macd_series(klines, fast, slow, signal)
        macd_line_values = macd_line.to_numpy()
    offset = len(klines) - len(macd_line_values)

    def point_at(index):
        kline_index = index + offset
        if not 0 <= kline_index < len(klines):
            return None
        return {
            "macd_value": float(macd_line_values[index]),
            "price": float(klines[kline_index][1]),
            "time": _format_time_gmt8(klines[kline_index][0]),
        }

    macd_peak = None
    macd_trough = None
    previous_macd_peak = None
    previous_macd_trough = None
    active_peak = None
    active_trough = None
    last_peak = None
    last_trough = None
    closed_length = max(0, len(macd_line_values) - 1)

    for index in range(closed_length):
        value = float(macd_line_values[index])
        previous = float(macd_line_values[index - 1]) if index else 0.0
        point = point_at(index)

        if previous >= 0 and value < 0:
            if active_peak is not None:
                previous_macd_peak = macd_peak
                macd_peak = active_peak
            active_peak = None
            active_trough = point
        elif previous <= 0 and value > 0:
            if active_trough is not None:
                previous_macd_trough = macd_trough
                macd_trough = active_trough
            active_trough = None
            active_peak = point
        elif value > 0:
            if active_peak is None or point["macd_value"] > active_peak["macd_value"]:
                active_peak = point
        elif value < 0:
            if active_trough is None or point["macd_value"] < active_trough["macd_value"]:
                active_trough = point

    latest_closed = (
        float(macd_line_values[-2]) if len(macd_line_values) > 1 else None
    )
    if latest_closed is not None and latest_closed > 0:
        last_peak = active_peak
    elif latest_closed is not None and latest_closed < 0:
        last_trough = active_trough

    peak_val = float(macd_peak["macd_value"]) if macd_peak else 0.0
    trough_val = float(macd_trough["macd_value"]) if macd_trough else 0.0
    mav_val = (peak_val + trough_val) / 2.0

    return {
        "mpk": f"{peak_val:.8f}" if macd_peak else f"{0.0:.8f}",
        "mpkp": f"{macd_peak['price']:.2f}" if macd_peak else f"{0.0:.2f}",
        "pmpk": f"{previous_macd_peak['macd_value']:.8f}" if previous_macd_peak else None,
        "pmpkp": f"{previous_macd_peak['price']:.2f}" if previous_macd_peak else None,
        "mtr": f"{trough_val:.8f}" if macd_trough else f"{0.0:.8f}",
        "mtrp": f"{macd_trough['price']:.2f}" if macd_trough else f"{0.0:.2f}",
        "pmtr": f"{previous_macd_trough['macd_value']:.8f}" if previous_macd_trough else None,
        "pmtrp": f"{previous_macd_trough['price']:.2f}" if previous_macd_trough else None,
        "mlpk": f"{last_peak['macd_value']:.8f}" if last_peak else None,
        "mlpkp": f"{last_peak['price']:.2f}" if last_peak else None,
        "mltr": f"{last_trough['macd_value']:.8f}" if last_trough else None,
        "mltrp": f"{last_trough['price']:.2f}" if last_trough else None,
        "mav": f"{mav_val:.8f}",
    }

# ==================== MACD LIMITS ====================
def calculate_macd_limits(
    klines,
    fast=12,
    slow=26,
    signal=9,
    macd_line_values=None,
    macd_signal_values=None,
):
    """Return the latest MACD/signal cross limits from closed candles."""
    if macd_line_values is None or macd_signal_values is None:
        macd_line, macd_signal, _ = _calculate_macd_series(
            klines, fast, slow, signal
        )
        macd_line_values = macd_line.to_numpy()
        macd_signal_values = macd_signal.to_numpy()
    if len(macd_line_values) < 5:
        raise ValueError("At least five MACD values are required")

    up_limit = None
    down_limit = None
    up_cross_line = None
    down_cross_line = None
    for index in range(len(macd_line_values) - 2, 2, -1):
        previous_macd_line = macd_line_values[index]
        previous_2_macd_line = macd_line_values[index - 1]
        previous_macd_signal = macd_signal_values[index]
        previous_2_macd_signal = macd_signal_values[index - 1]
        window = macd_line_values[index - 3 : index + 1]

        if up_limit is None and previous_macd_line > previous_macd_signal and previous_2_macd_line < previous_2_macd_signal:
            up_limit = float(min(window))
            up_cross_line = float(previous_macd_line)
        if down_limit is None and previous_macd_line < previous_macd_signal and previous_2_macd_line > previous_2_macd_signal:
            down_limit = float(max(window))
            down_cross_line = float(previous_macd_line)
        if up_limit is not None and down_limit is not None:
            break

    return {
        "mul": f"{up_limit:.8f}" if up_limit is not None else None,
        "mdl": f"{down_limit:.8f}" if down_limit is not None else None,
        "mulcl": f"{up_cross_line:.8f}" if up_cross_line is not None else None,
        "mdlcl": f"{down_cross_line:.8f}" if down_cross_line is not None else None,
    }

# ==================== MACD INITIAL CROSSES ====================
def calculate_macd_initial_crosses(
    klines,
    fast=12,
    slow=26,
    signal=9,
    macd_line_values=None,
    macd_signal_values=None,
):
    """Return initial zero-line crosses for MACD line and signal line."""
    if macd_line_values is None or macd_signal_values is None:
        macd_line, macd_signal, _ = _calculate_macd_series(
            klines, fast, slow, signal
        )
        macd_line_values = macd_line.to_numpy()
        macd_signal_values = macd_signal.to_numpy()
    offset = len(klines) - len(macd_line_values)
    macd_initial_up = None
    macd_initial_down = None
    signal_initial_up = None
    signal_initial_down = None

    for index in range(len(macd_line_values) - 2, 0, -1):
        previous_macd_line = macd_line_values[index]
        previous_2_macd_line = macd_line_values[index - 1]
        previous_macd_signal = macd_signal_values[index]
        previous_2_macd_signal = macd_signal_values[index - 1]
        kline_index = index + offset
        if not 0 <= kline_index < len(klines):
            continue

        item = {
            "price": float(klines[kline_index][1]),
            "time": _format_time_gmt8(klines[kline_index][0]),
        }
        if macd_initial_up is None and previous_2_macd_line < 0 and previous_macd_line > 0:
            macd_initial_up = item
        if macd_initial_down is None and previous_2_macd_line > 0 and previous_macd_line < 0:
            macd_initial_down = item
        if signal_initial_up is None and previous_2_macd_signal < 0 and previous_macd_signal > 0:
            signal_initial_up = item
        if signal_initial_down is None and previous_2_macd_signal > 0 and previous_macd_signal < 0:
            signal_initial_down = item
        if all(value is not None for value in [
            macd_initial_up,
            macd_initial_down,
            signal_initial_up,
            signal_initial_down,
        ]):
            break

    return {
        "mlup": f"{macd_initial_up['price']:.2f}" if macd_initial_up else None,
        "mldp": f"{macd_initial_down['price']:.2f}" if macd_initial_down else None,
        "msup": f"{signal_initial_up['price']:.2f}" if signal_initial_up else None,
        "msdp": f"{signal_initial_down['price']:.2f}" if signal_initial_down else None,
    }

##########################################################################################

from collections import deque
from datetime import datetime, timedelta, timezone
import pandas as pd
from ta.momentum import RSIIndicator

def _format_time_gmt8(timestamp):
    """Convert a millisecond timestamp to a readable GMT+8 time."""
    if timestamp is None:
        return None

    gmt8 = timezone(timedelta(hours=8))
    return datetime.fromtimestamp(float(timestamp) / 1000.0, tz=gmt8).strftime(
        "%Y-%m-%d %H:%M:%S"
    )

def _get_rsi_series(klines, window=7):
    """Нэгдсэн байдлаар RSI цувааг тооцоолох туслах функц."""
    if not klines:
        raise ValueError("Kline data is empty")

    closes = [float(kline[4]) for kline in klines]
    return RSIIndicator(
        close=pd.Series(closes),
        window=int(window),
    ).rsi().dropna()

def calculate_rsi_values_from_array(rsi_values):
    if len(rsi_values) < 5:
        raise ValueError("At least five RSI values are required")
    latest = [float(value) for value in rsi_values[-5:]]
    r0r, r1r, r2r, r3r, r4r = reversed(latest)
    return {
        "r0r": f"{r0r:.2f}",
        "r1r": f"{r1r:.2f}",
        "r2r": f"{r2r:.2f}",
        "r3r": f"{r3r:.2f}",
        "r4r": f"{r4r:.2f}",
        "c3u": "UP" if (r2r <= 30 and r1r > 30) else "--",
        "c7u": "UP" if (r2r <= 70 and r1r > 70) else "--",
        "c3d": "DOWN" if (r2r >= 30 and r1r < 30) else "--",
        "c7d": "DOWN" if (r2r >= 70 and r1r < 70) else "--",
    }

    # ==================== RSI VALUES ====================
def calculate_rsi_values(klines, window=7):
    """Return the latest four RSI values from kline data."""
    rsi_series = _get_rsi_series(klines, window)
    return calculate_rsi_values_from_array(rsi_series.tolist())

# ==================== RSI STATES ====================
def calculate_rsi_states(klines, window=7, rsi_values=None):
    """Return cross states and min/max open values for the latest RSI crosses."""
    if rsi_values is None:
        rsi_values = _get_rsi_series(klines, window).to_numpy()

    if len(rsi_values) < 5:
        return {
            "s30u0": None,
            "s30u1": None,
            "s30d0": None,
            "s30d1": None,
            "s70u0": None,
            "s70u1": None,
            "s70d0": None,
            "s70d1": None,
        }

    offset = len(klines) - len(rsi_values)
    price_history = {
        "rsi_30_up": [],
        "rsi_30_down": [],
        "rsi_70_up": [],
        "rsi_70_down": [],
    }
    time_history = {
        "rsi_30_up": [],
        "rsi_30_down": [],
        "rsi_70_up": [],
        "rsi_70_down": [],
    }

    for index in range(len(rsi_values) - 2, 2, -1):
        previous_rsi = float(rsi_values[index - 1])
        current_rsi = float(rsi_values[index])
        window_klines = klines[index + offset - 3 : index + offset + 1]
        opens = [float(kline[1]) for kline in window_klines]
        if len(opens) < 4:
            continue

        matched_time = _format_time_gmt8(klines[index + offset][0])
        if previous_rsi <= 30 and current_rsi > 30:
            price_history["rsi_30_up"].append(min(opens))
            time_history["rsi_30_up"].append(matched_time)
        elif previous_rsi >= 30 and current_rsi < 30:
            price_history["rsi_30_down"].append(max(opens))
            time_history["rsi_30_down"].append(matched_time)
        elif previous_rsi <= 70 and current_rsi > 70:
            price_history["rsi_70_up"].append(min(opens))
            time_history["rsi_70_up"].append(matched_time)
        elif previous_rsi >= 70 and current_rsi < 70:
            price_history["rsi_70_down"].append(max(opens))
            time_history["rsi_70_down"].append(matched_time)

    return {
        "s30u0": price_history["rsi_30_up"][0] if price_history["rsi_30_up"] else None,
        "s30u1": price_history["rsi_30_up"][1] if len(price_history["rsi_30_up"]) > 1 else None,
        "s30d0": price_history["rsi_30_down"][0] if price_history["rsi_30_down"] else None,
        "s30d1": price_history["rsi_30_down"][1] if len(price_history["rsi_30_down"]) > 1 else None,
        "s70u0": price_history["rsi_70_up"][0] if price_history["rsi_70_up"] else None,
        "s70u1": price_history["rsi_70_up"][1] if len(price_history["rsi_70_up"]) > 1 else None,
        "s70d0": price_history["rsi_70_down"][0] if price_history["rsi_70_down"] else None,
        "s70d1": price_history["rsi_70_down"][1] if len(price_history["rsi_70_down"]) > 1 else None,
    }


# ==================== RSI LAST STATUS ====================
def calculate_rsi_laststatus(klines, window=7, rsi_values=None):
    """Return the latest closed-candle RSI status and its timestamp."""
    if rsi_values is None:
        rsi_values = _get_rsi_series(klines, window).to_numpy()
    if len(rsi_values) < 4:
        return {"rls": "None"}

    offset = len(klines) - len(rsi_values)
    for index in range(len(rsi_values) - 2, 0, -1):
        previous_rsi = rsi_values[index - 1]
        current_rsi = rsi_values[index]
        status_time = _format_time_gmt8(klines[index + offset][0])

        if previous_rsi <= 30 and current_rsi > 30:
            return {"rls": "30U"}
        if previous_rsi >= 30 and current_rsi < 30:
            return {"rls": "30D"}
        if previous_rsi <= 70 and current_rsi > 70:
            return {"rls": "70U"}
        if previous_rsi >= 70 and current_rsi < 70:
            return {"rls": "70D"}

    return {"rls": "None"}


# ==================== RSI TREND ====================
def calculate_rsi_trend(klines, window=7, rsi_values=None):
    """Return the RSI trend independently from the other RSI calculations."""
    if rsi_values is None:
        rsi_values = _get_rsi_series(klines, window).to_numpy()
    if len(rsi_values) < 4:
        return {"trend": "None"}

    trend_status_history = deque(maxlen=10)
    for index in range(len(rsi_values) - 2, 0, -1):
        previous_rsi = rsi_values[index - 1]
        current_rsi = rsi_values[index]
        status = None

        if previous_rsi <= 30 and current_rsi > 30:
            status = "30U"
        elif previous_rsi >= 30 and current_rsi < 30:
            status = "30D"
        elif previous_rsi <= 50 and current_rsi > 50:
            status = "50U"
        elif previous_rsi >= 50 and current_rsi < 50:
            status = "50D"
        elif previous_rsi <= 70 and current_rsi > 70:
            status = "70U"
        elif previous_rsi >= 70 and current_rsi < 70:
            status = "70D"

        if status and (not trend_status_history or trend_status_history[0] != status):
            trend_status_history.appendleft(status)

    trend = "None"
    for index in range(len(trend_status_history) - 1, 0, -1):
        current_status = trend_status_history[index]
        previous_status = trend_status_history[index - 1]
        if previous_status == "30U" and current_status == "50U":
            trend = "uptrand1"
            break
        if previous_status == "50U" and current_status == "70U":
            trend = "uptrand2"
            break
        if previous_status == "70D" and current_status == "50D":
            trend = "downtrand1"
            break
        if previous_status == "50D" and current_status == "30D":
            trend = "downtrand2"
            break

    return {"rtr": trend}

# ==================== RSI AVERAGE ====================
def calculate_rsi_average(klines, window=7, rsi_values=None):
    """Return average_status, MAXU, and MIND independently."""
    if rsi_values is None:
        rsi_values = _get_rsi_series(klines, window).to_numpy()
    if len(rsi_values) < 4:
        return {"average_status": None}

    offset = len(klines) - len(rsi_values)
    price_history = {
        "rsi_30_up": [],
        "rsi_30_down": [],
        "rsi_70_up": [],
        "rsi_70_down": [],
    }

    for index in range(len(rsi_values) - 2, 2, -1):
        previous_rsi = rsi_values[index - 1]
        current_rsi = rsi_values[index]
        window_klines = klines[index + offset - 3 : index + offset + 1]
        opens = [float(kline[1]) for kline in window_klines]

        if previous_rsi <= 30 and current_rsi > 30:
            price_history["rsi_30_up"].append(min(opens))
        if previous_rsi >= 30 and current_rsi < 30:
            price_history["rsi_30_down"].append(max(opens))
        if previous_rsi <= 70 and current_rsi > 70:
            price_history["rsi_70_up"].append(min(opens))
        if previous_rsi >= 70 and current_rsi < 70:
            price_history["rsi_70_down"].append(max(opens))

    s30u = price_history["rsi_30_up"][0] if price_history["rsi_30_up"] else None
    s70d = price_history["rsi_70_down"][0] if price_history["rsi_70_down"] else None

    return {
        "ravs": f"{(s30u + s70d) / 2.0:.2f}" if s30u and s70d else None,
    }

# ==================== ADVANCED OHLC TRACKER ====================

import pandas as pd

def calculate_ohlc_tracker_report(klines, symbol="UNKNOWN", state_dict=None):
    """
    OHLC tracker-ийг нэг функцээр тооцоолох функц.
    """
    try:
        if not klines or len(klines) < 4:
            return {"error": "Not enough kline data for OHLC tracker"}

        last_4 = klines[-4:]
        ohlc_list_for_df = [
            {
                "open": float(kline[1]),
                "high": float(kline[2]),
                "low": float(kline[3]),
                "close": float(kline[4]),
            }
            for kline in last_4
        ]

        df = pd.DataFrame(ohlc_list_for_df)

        o0r, h0r, l0r, c0r = (float(df["open"].iloc[-1]), float(df["high"].iloc[-1]), float(df["low"].iloc[-1]), float(df["close"].iloc[-1]),)
        o1r, h1r, l1r, c1r = (float(df["open"].iloc[-2]), float(df["high"].iloc[-2]), float(df["low"].iloc[-2]), float(df["close"].iloc[-2]),)
        o2r, h2r, l2r, c2r = (float(df["open"].iloc[-3]), float(df["high"].iloc[-3]), float(df["low"].iloc[-3]), float(df["close"].iloc[-3]),)
        o3r, h3r, l3r, c3r = (float(df["open"].iloc[-4]), float(df["high"].iloc[-4]), float(df["low"].iloc[-4]), float(df["close"].iloc[-4]),)

        opens = [o0r, o1r, o2r, o3r]
        highs = [h0r, h1r, h2r, h3r]
        lows = [l0r, l1r, l2r, l3r]
        closes = [c0r, c1r, c2r, c3r]

        return {
            "symbol": symbol,
            "o0r": o0r, "h0r": h0r, "l0r": l0r, "c0r": c0r,
            "o1r": o1r, "h1r": h1r, "l1r": l1r, "c1r": c1r,
            "o2r": o2r, "h2r": h2r, "l2r": l2r, "c2r": c2r,
            "o3r": o3r, "h3r": h3r, "l3r": l3r, "c3r": c3r,
            "mino": min(opens), "maxo": max(opens), "minc": min(closes), "maxc": max(closes),
            "maxh": max(highs), "minl": min(lows),
            "o_u": bool(o0r > o1r), "o_d": bool(o0r < o1r),
        }
    except Exception as e:
        return {"error": str(e)}


##########################################################################################

def initialize_incremental_indicator_state(klines, fast=12, slow=26,
                                           signal=9, rsi_window=7):
    """Create the closed-candle EMA/RSI state used for live candle updates."""
    if len(klines) < 2:
        raise ValueError("At least two klines are required")

    closes = pd.Series([float(kline[4]) for kline in klines])
    fast_ema = closes.ewm(span=int(fast), adjust=False).mean()
    slow_ema = closes.ewm(span=int(slow), adjust=False).mean()
    macd_line = fast_ema - slow_ema
    macd_signal = macd_line.ewm(span=int(signal), adjust=False).mean()

    delta = closes.diff(1)
    upward = delta.where(delta > 0, 0.0)
    downward = -delta.where(delta < 0, 0.0)
    average_up = upward.ewm(
        alpha=1 / int(rsi_window),
        min_periods=int(rsi_window),
        adjust=False,
    ).mean()
    average_down = downward.ewm(
        alpha=1 / int(rsi_window),
        min_periods=int(rsi_window),
        adjust=False,
    ).mean()
    base_index = len(closes) - 2
    return {
        "timestamp": int(klines[-1][0]),
        "sample_count": len(klines),
        "rsi_window": int(rsi_window),
        "base": {
            "close": float(closes.iloc[base_index]),
            "fast_ema": float(fast_ema.iloc[base_index]),
            "slow_ema": float(slow_ema.iloc[base_index]),
            "signal_ema": float(macd_signal.iloc[base_index]),
            "average_up": float(average_up.iloc[base_index]),
            "average_down": float(average_down.iloc[base_index]),
        },
    }

def _step_incremental_indicator_state(base, close, fast, slow, signal,
                                      rsi_window):
    fast_alpha = 2.0 / (int(fast) + 1.0)
    slow_alpha = 2.0 / (int(slow) + 1.0)
    signal_alpha = 2.0 / (int(signal) + 1.0)
    rsi_alpha = 1.0 / int(rsi_window)

    fast_ema = fast_alpha * close + (1.0 - fast_alpha) * base["fast_ema"]
    slow_ema = slow_alpha * close + (1.0 - slow_alpha) * base["slow_ema"]
    macd_line = fast_ema - slow_ema
    signal_ema = (
        signal_alpha * macd_line
        + (1.0 - signal_alpha) * base["signal_ema"]
    )

    change = close - base["close"]
    upward = max(change, 0.0)
    downward = max(-change, 0.0)
    average_up = rsi_alpha * upward + (1.0 - rsi_alpha) * base["average_up"]
    average_down = (
        rsi_alpha * downward + (1.0 - rsi_alpha) * base["average_down"]
    )
    rsi = (
        100.0
        if average_down == 0
        else 100.0 - (100.0 / (1.0 + average_up / average_down))
    )

    return {
        "close": close,
        "fast_ema": fast_ema,
        "slow_ema": slow_ema,
        "macd_line": macd_line,
        "signal_ema": signal_ema,
        "histogram": macd_line - signal_ema,
        "average_up": average_up,
        "average_down": average_down,
        "rsi": rsi,
    }

def update_incremental_indicator_state(state, candle, previous_candle=None,
                                       fast=12, slow=26, signal=9,
                                       rsi_window=7):
    """Update indicator state for a replaced or newly opened live candle."""
    timestamp = int(candle[0])
    if timestamp != state["timestamp"]:
        if (
            previous_candle is None
            or int(previous_candle[0]) != state["timestamp"]
        ):
            raise ValueError("Previous candle does not match indicator state")
        state["base"] = _step_incremental_indicator_state(
            state["base"],
            float(previous_candle[4]),
            fast,
            slow,
            signal,
            rsi_window,
        )
        state["timestamp"] = timestamp
        state["sample_count"] += 1

    current = _step_incremental_indicator_state(
        state["base"],
        float(candle[4]),
        fast,
        slow,
        signal,
        rsi_window,
    )
    current["rsi_ready"] = state["sample_count"] >= int(rsi_window)
    state["current"] = current
    return current
