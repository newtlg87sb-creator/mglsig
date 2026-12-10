(function () {
    "use strict";

    const palettes = [
        ["#26c98b", "#f05d68"],
        ["#38bdf8", "#fb7185"],
        ["#f0b90b", "#a78bfa"],
        ["#2dd4bf", "#fb923c"],
        ["#a3e635", "#ec4899"],
        ["#22d3ee", "#ef4444"]
    ];

    let paletteIndex = 0;

    function get(rising) {
        return palettes[paletteIndex][rising ? 0 : 1];
    }

    function randomize() {
        let nextIndex;
        do {
            nextIndex = Math.floor(Math.random() * palettes.length);
        } while (palettes.length > 1 && nextIndex === paletteIndex);
        paletteIndex = nextIndex;
        window.dispatchEvent(new CustomEvent("candleColorsChanged"));
    }

    const button = document.getElementById("toggle-candle-color");
    button?.addEventListener("click", randomize);

    window.ChartCandleColors = { get, randomize };
})();
