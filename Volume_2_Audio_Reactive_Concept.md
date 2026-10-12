# Zer0lab Volume 2 — Audio-Reactive Visualizer Engine (Concept & Architecture Report)

**Zer0lab Volume 2** is the browser-based audio-reactive visualizer studio. Conceptualized as a "Digital DJ Deck for Visuals", it allows users to feed audio (via local files, microphone, or built-in analog ambient loops) and have generative canvas visuals, retro CRT effects, and analog shaders react in real-time to frequencies, beats, and amplitudes.

## 1. Core Vision & Experience
- **The DJ Metaphor:** Dual visual "decks", crossfader between two visualizers, knob-twiddling parameter response, and live audio reactivity.
- **Analog Nostalgia Aesthetic:** Visualizers look like decaying VHS tapes, warm analog oscilloscopes, glowing CRT phosphor tubes, and Boards of Canada-inspired pastoral silhouettes against shifting sunset skies.
- **Accessibility:** Runs entirely client-side in the browser using the Web Audio API and HTML5 Canvas 2D / WebGL.

---

## 2. Technical Architecture

### A. Audio Processing Pipeline (`Web Audio API`)
- **AudioContext & AnalyserNode:** Extracts real-time frequency and time-domain data.
- **Frequency Bins (FFT):** Split into 3 primary frequency bands for reactive mapping:
  - **Bass (Sub/Low - 20Hz to 250Hz):** Drives pulse scale, background throbbing, camera shake, and glitch bursts.
  - **Mids (Vocals/Melody - 250Hz to 4000Hz):** Drives color shifting, ASCII character density changes, and particle emission.
  - **Treble (Highs/Cymbals/Tape Hiss - 4000Hz to 20000Hz):** Drives scanline flicker, sparkle effects, and chromatic aberration spikes.
- **Transient / Beat Detection:** Peak amplitude algorithm on bass frequencies to trigger sudden visual glitches or frame flashes.

### B. Visualizer Modes (The Deck Library)
1. **The Analog Oscilloscope (Vector Scope):** Lissajous curves and glowing green/amber vector lines wrapping to soundwaves.
2. **The Horizon Silhouette (Boards of Canada Mood):** A warm gradient sunset with a silhouette (like your *Beautiful Place* artwork) whose horizon line and sun pulse directly to the beat.
3. **VHS Tape Spectrum:** Frequency bars rendered as decaying, static-heavy magnetic tape noise.
4. **Reactive Halftone / ASCII:** Newspaper dots and terminal characters that multiply and scale in density based on audio loudness.

---

## 3. Fremium Model & Features

- **Free Tier:**
  - Access to 3 built-in ambient audio tracks (Lo-fi analog loops).
  - 2 core visualizer decks (Oscilloscope & Horizon Silhouette).
  - Real-time parameter tweaking.
- **Pro Tier / Lab Member:**
  - **Custom Audio Upload:** Drag and drop any MP3/WAV file (`.mp3`, `.wav`, `.flac`).
  - **Microphone / Line-in Mode:** React to live instruments or external DJ mixers.
  - **Export / Recording Engine:** Record canvas output directly to WebM/GIF using `MediaRecorder` API to export music video clips.
  - **AI Texture Generation (Pollinations.ai):** Generate custom procedural background textures and album art via prompt or random generation seeded by audio metadata.

---

## 4. Proposed Next Steps for Development
1. Build a robust `AudioEngine.ts` wrapper class managing `AudioContext`, track loading, and frequency analysis arrays.
2. Create `AudioDeck.tsx` component combining an audio waveform player with real-time canvas reactive loops.
3. Integrate Pollinations.ai API for dynamic background generation based on track titles.
