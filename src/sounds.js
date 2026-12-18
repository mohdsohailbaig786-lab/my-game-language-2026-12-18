// Named sound effects. Each one is a short list of tones: [frequency in Hz, length in ms,
// wave shape]. A frequency of 0 is a pause. Names are checked even when there is no sound
// support, so a typo shows up in the logic tests too.

export const SOUNDS = {
  coin: [[988, 70, 'square'], [1319, 110, 'square']],
  jump: [[330, 50, 'square'], [494, 50, 'square'], [659, 80, 'square']],
  shoot: [[1400, 35, 'square'], [700, 50, 'square']],
  hit: [[220, 90, 'sawtooth'], [110, 140, 'sawtooth']],
  explode: [[160, 120, 'sawtooth'], [0, 30, 'square'], [80, 220, 'sawtooth']],
  win: [[523, 90, 'triangle'], [659, 90, 'triangle'], [784, 180, 'triangle']],
  over: [[392, 160, 'triangle'], [330, 160, 'triangle'], [262, 320, 'triangle']],
  click: [[600, 25, 'sine']],
};

export function soundNames() {
  return Object.keys(SOUNDS);
}

// Plays the tones one after another on a WebAudio-style context. Errors are the caller's job.
export function playTones(audio, tones, volume = 0.12) {
  let t = audio.currentTime;
  for (const [freq, ms, wave] of tones) {
    const len = ms / 1000;
    if (freq > 0) {
      const osc = audio.createOscillator();
      const gain = audio.createGain();
      osc.type = wave;
      osc.frequency.value = freq;
      gain.gain.value = volume;
      osc.connect(gain);
      gain.connect(audio.destination);
      osc.start(t);
      osc.stop(t + len);
    }
    t += len;
  }
}
