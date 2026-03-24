import React, { useEffect, useRef, useState } from "react";

const DEFAULTS = {
  observedFreq: 314,
  sourceFreq: 290,
  temperature: 17,
  angle: 0,
  sampleRate: 8000,
  passDistance: 12,
};

const round = (v, d = 1) => v.toFixed(d);
const speedOfSound = (t) => 331.3 * Math.sqrt(1 + t / 273);
const dopplerSpeed = (fo, fs, c) => c * (1 - fs / fo);
const toMph = (mps) => mps * 2.236936;
const correctedFreq = (fo, actual, playback = 8000) =>
  fo * (playback / actual);
const actualFromAngle = (radial, deg) => {
  const cos = Math.cos((deg * Math.PI) / 180);
  return cos <= 0.01 ? Infinity : radial / cos;
};
const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

function Slider({ label, value, min, max, step, unit, onChange }) {
  return (
    <label className="slider-field">
      <div className="slider-label">
        <span>{label}</span>
        <span className="slider-value">
          {value}
          {unit}
        </span>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={onChange}
      />
    </label>
  );
}

/* ---------- dynamic SVG diagram ---------- */
function CaseDiagram({
  state,
  c,
  effectiveObservedFreq,
  displaySpeed,
  playing,
  animationProgress,
}) {
  const roadX = 245;
  const roadY = 26;
  const roadW = 220;
  const roadH = 292;
  const laneDividerX = roadX + roadW / 2;
  const laneCenterX = roadX + roadW * 0.61;
  const speedRatio = Math.min(Math.abs(displaySpeed) / 55, 1);
  const parkedTruckY = 232 - speedRatio * 12;
  const passStartY = 272;
  const passEndY = 58;
  const truckY = playing
    ? passStartY + (passEndY - passStartY) * animationProgress
    : parkedTruckY;

  const carX = 114;
  const carY = 118;
  const micX = 166;
  const micY = 140;
  const truckPassedMic = truckY < micY;
  const truckPassedCar = truckY < carY;

  const arrowStartY = truckPassedMic ? micY - 28 : truckY + 18;
  const arrowEndY = truckPassedMic ? truckY + 18 : micY - 28;

  const waveSpacing = Math.max(12, 34 - Math.abs(displaySpeed) * 0.24);
  const waveCount = 5;
  const wavePhase = playing ? animationProgress * waveSpacing * 3 : 0;

  return (
    <svg
      className="case-diagram"
      viewBox="0 0 700 340"
      role="img"
      aria-label="Top-down Doppler case diagram"
    >
      <defs>
        <marker
          id="arr"
          markerWidth="10"
          markerHeight="10"
          refX="9"
          refY="5"
          orient="auto"
        >
          <path d="M0,1 L9,5 L0,9z" fill="var(--orange)" />
        </marker>
        <linearGradient id="roadGrad" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#2a2e33" />
          <stop offset="52%" stopColor="#353941" />
          <stop offset="100%" stopColor="#292d34" />
        </linearGradient>
      </defs>

      <rect
        x={roadX}
        y={roadY}
        width={roadW}
        height={roadH}
        rx="30"
        fill="url(#roadGrad)"
        opacity="0.94"
      />
      <line
        x1={roadX + 26}
        y1={roadY + 14}
        x2={roadX + 26}
        y2={roadY + roadH - 14}
        stroke="rgba(255,255,255,0.14)"
        strokeWidth="2"
      />
      <line
        x1={laneDividerX}
        y1={roadY + 14}
        x2={laneDividerX}
        y2={roadY + roadH - 14}
        stroke="rgba(255,255,255,0.52)"
        strokeWidth="3"
        strokeDasharray="16 12"
      />
      <line
        x1={roadX + roadW - 24}
        y1={roadY + 14}
        x2={roadX + roadW - 24}
        y2={roadY + roadH - 14}
        stroke="rgba(255,255,255,0.14)"
        strokeWidth="2"
      />

      {Array.from({ length: waveCount }).map((_, i) => {
        const r = Math.max(8, (i + 1) * waveSpacing - wavePhase);
        return (
          <circle
            key={i}
            cx={laneCenterX}
            cy={truckY}
            r={r}
            fill="none"
            stroke="var(--orange)"
            strokeWidth="1"
            opacity={Math.max(0.05, 0.28 - i * 0.04)}
          />
        );
      })}

      <rect
        x={carX}
        y={carY - 18}
        width="88"
        height="40"
        rx="4"
        fill="#313844"
        stroke="rgba(255,255,255,0.2)"
        strokeWidth="2"
      />
      <text x={carX + 14} y={carY + 1} className="dia-sketch">
        Stalled
      </text>
      <text x={carX + 22} y={carY + 15} className="dia-sketch">
        car
      </text>

      <circle cx={micX} cy={micY} r="7" fill="var(--teal)" opacity="0.92" />
      <text x={micX - 4} y={micY - 16} textAnchor="end" className="dia-sub">
        mic
      </text>

      {playing && (
        <line
          x1={laneCenterX}
          y1={Math.min(passStartY, truckY)}
          x2={laneCenterX}
          y2={Math.max(passStartY, truckY)}
          className="dia-trail"
        />
      )}

      <g
        className={playing ? "truck-group is-animating" : "truck-group"}
        style={{ "--truck-bob": `${Math.sin(animationProgress * Math.PI * 8) * 1.5}px` }}
      >
      <rect
        x={laneCenterX - 50}
        y={truckY - 18}
        width="112"
        height="66"
        rx="12"
        fill="#313844"
        stroke="rgba(255,255,255,0.2)"
        strokeWidth="2.5"
      />
      <rect
        x={laneCenterX - 58}
        y={truckY + 28}
        width="6"
        height="40"
        rx="3"
        fill="rgba(18,22,29,0.9)"
      />
      <text x={laneCenterX - 16} y={truckY + 19} className="dia-truck-sketch">
        Truck
      </text>
      </g>

      <line
        x1={laneCenterX}
        y1={arrowStartY}
        x2={laneCenterX}
        y2={arrowEndY}
        stroke="var(--orange)"
        strokeWidth="3"
        markerEnd="url(#arr)"
        opacity="0.78"
      />
      <text
        x={laneDividerX + 16}
        y={roadY + 18}
        className="dia-speed"
      >
        {round(displaySpeed)} m/s
      </text>
      <text
        x={laneDividerX + 16}
        y={roadY + 34}
        textAnchor="middle"
        className="dia-sub"
      >
        {round(toMph(displaySpeed))} mph
      </text>

      {playing && (
        <text
          x={roadX + roadW / 2}
          y="20"
          textAnchor="middle"
          className="dia-status"
        >
          {truckPassedCar
            ? "Truck has passed the car"
            : truckPassedMic
              ? "Truck is passing the microphone"
              : "Truck is approaching the microphone"}
        </text>
      )}

      <line
        x1={roadX}
        y1={micY}
        x2={micX + 8}
        y2={micY}
        stroke="rgba(63, 184, 160, 0.4)"
        strokeWidth="2"
        strokeDasharray="5 5"
      />

      <text
        x={laneDividerX + 20}
        y={roadY + roadH + 18}
        className="dia-sub"
      >
        moving lane
      </text>

      <rect
        x={laneCenterX + 112}
        y={truckY - 4}
        width="132"
        height="42"
        rx="10"
        className="callout-bg"
      />
      <text
        x={laneCenterX + 178}
        y={truckY + 14}
        textAnchor="middle"
        className="dia-callout-title"
      >
        Horn source
      </text>
      <text
        x={laneCenterX + 178}
        y={truckY + 30}
        textAnchor="middle"
        className="dia-callout-val"
      >
        f₀ = {round(state.sourceFreq)} Hz
      </text>

      <rect
        x="34"
        y={carY + 28}
        width="170"
        height="42"
        rx="10"
        className="callout-bg"
      />
      <text
        x="119"
        y={carY + 46}
        textAnchor="middle"
        className="dia-callout-title"
      >
        Observed
      </text>
      <text
        x="119"
        y={carY + 62}
        textAnchor="middle"
        className="dia-callout-val"
      >
        f = {round(effectiveObservedFreq)} Hz
      </text>

      {state.angle > 0 && (
        <>
          <line
            x1={micX}
            y1={micY}
            x2={micX + 74}
            y2={micY - 64}
            stroke="var(--teal)"
            strokeWidth="1.5"
            strokeDasharray="4 4"
            opacity="0.6"
          />
          <text
            x={micX + 56}
            y={micY - 52}
            className="dia-angle"
          >
            θ = {state.angle}°
          </text>
        </>
      )}

      <rect x="530" y="20" width="136" height="32" rx="10" className="callout-bg" />
      <text x="598" y="40" textAnchor="middle" className="dia-callout-val">
        c = {round(c)} m/s
      </text>
    </svg>
  );
}

function HelpModal({ onClose }) {
  useEffect(() => {
    const handleKey = (e) => { if (e.key === "Escape") onClose(); };
    document.addEventListener("keydown", handleKey);
    return () => document.removeEventListener("keydown", handleKey);
  }, [onClose]);

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h2>How This Works</h2>
          <button type="button" className="modal-close" onClick={onClose}>
            &times;
          </button>
        </div>
        <div className="modal-body">
          <h3>Scenario</h3>
          <p>
            A truck sounds its horn while passing a stationary roadside
            microphone. The horn sounds higher-pitched on approach and
            lower-pitched after passing. Comparing the recorded frequency to
            the horn's known rest frequency, the Doppler equation solves for
            the truck's speed.
          </p>

          <h3>The Formula</h3>
          <p className="formula-block">v = c (1 − f₀ / f)</p>
          <ul>
            <li><strong>v</strong> — truck's radial velocity toward the receiver</li>
            <li><strong>c</strong> — speed of sound in air (temperature-dependent)</li>
            <li><strong>f₀</strong> — horn frequency at rest</li>
            <li><strong>f</strong> — observed (recorded) frequency</li>
          </ul>

          <h3>Parameters</h3>
          <dl>
            <dt>Observed frequency</dt>
            <dd>The pitch measured in the recording during approach — always higher than the rest frequency.</dd>
            <dt>Horn frequency (rest)</dt>
            <dd>The horn's true pitch when stationary. This is the baseline for comparison.</dd>
            <dt>Air temperature</dt>
            <dd>Warmer air raises the speed of sound, which affects the calculated truck speed.</dd>
            <dt>Approach angle</dt>
            <dd>When the truck approaches at an angle, only the radial component is Doppler-shifted. Correcting for the angle gives the true ground speed: v_true = v_radial / cos(θ).</dd>
            <dt>Sample rate</dt>
            <dd>A recording digitized at a rate other than 8 000 Hz shifts the effective pitch. This slider compensates.</dd>
            <dt>Pass distance</dt>
            <dd>Distance from the road lane to the microphone. Affects the audio simulation only, not the speed calculation.</dd>
          </dl>

          <h3>Audio Simulation</h3>
          <p>
            Press <strong>Play Doppler Pass</strong> to hear a synthesized
            flyby. The tone sweeps from high to low pitch, matching the
            calculated speed. Stereo panning tracks the truck from right to
            left.
          </p>
        </div>
      </div>
    </div>
  );
}

export default function App() {
  const [state, setState] = useState(DEFAULTS);
  const audioCtxRef = useRef(null);
  const audioNodesRef = useRef(null);
  const timerRef = useRef(null);
  const [playing, setPlaying] = useState(false);
  const [animationProgress, setAnimationProgress] = useState(0);
  const [showHelp, setShowHelp] = useState(false);

  const c = speedOfSound(state.temperature);
  const effFreq = correctedFreq(state.observedFreq, state.sampleRate);
  const radial = dopplerSpeed(effFreq, state.sourceFreq, c);
  const actual = actualFromAngle(radial, state.angle);
  const speed = Number.isFinite(actual) ? actual : radial;

  const set = (key) => (e) =>
    setState((s) => ({ ...s, [key]: Number(e.target.value) }));

  /* audio */
  const stopAudio = () => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    const ctx = audioCtxRef.current;
    const nodes = audioNodesRef.current;
    if (ctx && nodes) {
      const now = ctx.currentTime;
      nodes.master.gain.cancelScheduledValues(now);
      nodes.master.gain.setTargetAtTime(0.0001, now, 0.05);
      nodes.osc1.stop(now + 0.15);
      nodes.osc2.stop(now + 0.15);
      audioNodesRef.current = null;
    }
    setPlaying(false);
    setAnimationProgress(0);
  };

  useEffect(() => () => stopAudio(), []);

  const playAudio = async () => {
    stopAudio();
    const Ctor = window.AudioContext || window.webkitAudioContext;
    const ctx = audioCtxRef.current || new Ctor();
    audioCtxRef.current = ctx;
    await ctx.resume();

    const travelDistance = 180;
    const visualSpeed = Math.max(Math.abs(speed), 1);
    const dur = clamp(travelDistance / visualSpeed, 2.4, 8);
    const startX = 120, endX = -120;
    const master = ctx.createGain();
    const osc1 = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    const g1 = ctx.createGain();
    const g2 = ctx.createGain();
    const filt = ctx.createBiquadFilter();
    const pan = ctx.createStereoPanner();

    osc1.type = "sawtooth";
    osc2.type = "square";
    g1.gain.value = 0.06;
    g2.gain.value = 0.018;
    filt.type = "lowpass";
    filt.frequency.value = 900;
    master.gain.value = 0.0001;

    osc1.connect(g1).connect(filt);
    osc2.connect(g2).connect(filt);
    filt.connect(pan).connect(master).connect(ctx.destination);

    const now = ctx.currentTime;
    master.gain.setTargetAtTime(0.18, now, 0.08);
    osc1.start(now);
    osc2.start(now);
    audioNodesRef.current = { osc1, osc2, master };
    setPlaying(true);
    setAnimationProgress(0);

    const t0 = performance.now();
    timerRef.current = setInterval(() => {
      const p = Math.min((performance.now() - t0) / 1000 / dur, 1);
      setAnimationProgress(p);
      const x = startX + (endX - startX) * p;
      const range = Math.sqrt(x * x + state.passDistance ** 2);
      const radComp = (speed * x) / range;
      const freq = state.sourceFreq * (c / (c - radComp));
      const loud = Math.min(0.24, 1.7 / Math.max(range / 10, 1));

      osc1.frequency.setTargetAtTime(freq, ctx.currentTime, 0.03);
      osc2.frequency.setTargetAtTime(freq * 2, ctx.currentTime, 0.03);
      master.gain.setTargetAtTime(loud, ctx.currentTime, 0.04);
      pan.pan.setTargetAtTime(Math.max(-1, Math.min(1, x / 90)), ctx.currentTime, 0.05);

      if (p >= 1) stopAudio();
    }, 40);
  };

  return (
    <div className="app">
      <header className="top-bar">
        <h1>Doppler Speed Reconstruction</h1>
        <span className="formula-badge">v = c (1 − f₀ / f)</span>
        <button
          type="button"
          className="help-btn"
          onClick={() => setShowHelp(true)}
        >
          ?
        </button>
      </header>

      <div className="diagram-panel">
        <CaseDiagram
          state={state}
          c={c}
          effectiveObservedFreq={effFreq}
          displaySpeed={speed}
          playing={playing}
          animationProgress={animationProgress}
        />
      </div>

      <div className="main-grid">
        <div className="controls-panel">
          <h2>Parameters</h2>
          <Slider label="Observed frequency" value={state.observedFreq.toFixed(1)} min="308" max="320" step="0.1" unit=" Hz" onChange={set("observedFreq")} />
          <Slider label="Horn frequency (rest)" value={state.sourceFreq.toFixed(1)} min="270" max="300" step="0.1" unit=" Hz" onChange={set("sourceFreq")} />
          <Slider label="Air temperature" value={state.temperature.toFixed(1)} min="0" max="35" step="0.1" unit=" °C" onChange={set("temperature")} />
          <Slider label="Approach angle" value={state.angle} min="0" max="75" step="1" unit="°" onChange={set("angle")} />
          <Slider label="Sample rate" value={state.sampleRate} min="8000" max="8192" step="1" unit=" Hz" onChange={set("sampleRate")} />

          <div className="audio-row">
            <button type="button" onClick={playing ? stopAudio : playAudio}>
              {playing ? "■  Stop" : "▶  Play Doppler Pass"}
            </button>
            <Slider label="Pass distance" value={state.passDistance} min="4" max="40" step="1" unit=" m" onChange={set("passDistance")} />
          </div>
        </div>

        <div className="results-panel">
          <h2>Result</h2>
          <div className="result-cards">
            <div className="result-card primary">
              <span className="result-label">Truck speed</span>
              <div className="result-value">
                <strong>{Number.isFinite(actual) ? round(speed) : "∞"}</strong>
                <span>m/s</span>
              </div>
            </div>
            <div className="result-card accent">
              <span className="result-label">Equivalent</span>
              <div className="result-value">
                <strong>{Number.isFinite(actual) ? round(toMph(speed)) : "∞"}</strong>
                <span>mph</span>
              </div>
            </div>
            <div className="result-card">
              <span className="result-label">Speed of sound</span>
              <div className="result-value">
                <strong>{round(c)}</strong>
                <span>m/s</span>
              </div>
            </div>
            <div className="result-card">
              <span className="result-label">Radial velocity</span>
              <div className="result-value">
                <strong>{round(radial)}</strong>
                <span>m/s</span>
              </div>
            </div>
          </div>

          <div className="insight">
            {Number.isFinite(actual)
              ? `At ${round(c)} m/s sound speed, the ${round(effFreq)} Hz observed vs ${round(state.sourceFreq)} Hz rest frequency yields ${round(speed)} m/s (${round(toMph(speed))} mph).${
                  state.angle > 0
                    ? ` The ${state.angle}° angle increases true speed above radial.`
                    : ""
                }${
                  state.sampleRate !== 8000
                    ? ` Sample rate ${state.sampleRate} Hz shifts effective pitch to ${round(effFreq)} Hz.`
                    : ""
                }`
              : `At ${state.angle}°, cosine approaches zero — speed cannot be reliably estimated.`}
          </div>
        </div>
      </div>

      {showHelp && <HelpModal onClose={() => setShowHelp(false)} />}
    </div>
  );
}
