type AudioContextConstructor = typeof AudioContext;

// One shared context: browsers limit how many can exist, and creating one per
// move eventually stops the sound (and leaks audio resources) in long games.
let sharedContext: AudioContext | null = null;

const getContext = (): AudioContext | null => {
  if (sharedContext) return sharedContext;
  const AudioContextClass: AudioContextConstructor | undefined =
    window.AudioContext ??
    (window as Window & { webkitAudioContext?: AudioContextConstructor }).webkitAudioContext;
  if (!AudioContextClass) return null;
  sharedContext = new AudioContextClass();
  return sharedContext;
};

export const playMoveSound = (): void => {
  try {
    const ctx = getContext();
    if (!ctx) return;
    // Contexts start suspended until a user gesture; resume when we can.
    if (ctx.state === 'suspended') void ctx.resume();

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(800, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(300, ctx.currentTime + 0.1);

    gain.gain.setValueAtTime(0.1, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.1);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.1);
    osc.onended = () => {
      osc.disconnect();
      gain.disconnect();
    };
  } catch {
    // Ignore audio errors
  }
};
