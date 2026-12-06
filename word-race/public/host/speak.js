// 영어 단어 발음 (Web Speech API). en-US 목소리가 있으면 그걸로, 속도 0.9.
const synth = typeof window !== 'undefined' ? window.speechSynthesis : null;
let voice = null;
function pickVoice() {
  if (!synth) return null;
  const vs = synth.getVoices() || [];
  voice = vs.find(v => v.lang === 'en-US' && /google|samantha|natural|aria|jenny/i.test(v.name))
    || vs.find(v => v.lang === 'en-US') || vs.find(v => /^en[-_]/i.test(v.lang)) || null;
  return voice;
}
if (synth) { pickVoice(); try { synth.addEventListener('voiceschanged', pickVoice); } catch { synth.onvoiceschanged = pickVoice; } }

export const canSpeak = () => !!(synth && window.SpeechSynthesisUtterance);

/** 단어 하나를 읽는다. 앞에 읽던 것은 끊는다. */
export function say(text, { rate = 0.9 } = {}) {
  const t = String(text || '').trim();
  if (!t || !canSpeak()) return false;
  try {
    synth.cancel();
    const u = new SpeechSynthesisUtterance(t);
    u.lang = 'en-US'; u.rate = rate; u.pitch = 1; u.volume = 1;
    const v = voice || pickVoice();
    if (v) u.voice = v;
    synth.speak(u);
    return true;
  } catch { return false; }
}
export function hush() { try { synth?.cancel(); } catch { /* */ } }
