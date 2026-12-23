// 같은 방에 짧은 시간 여러 번 보내는 무거운 메시지(명단 등)를 한 번으로 모음.
// 첫 번째는 바로 보내고, ms 안에 또 오면 마지막 상태를 ms 뒤에 한 번만 보냄 (학생 50명이 동시에 눌러도 명단 50번 → 몇 번)
module.exports = function coalesce(send, ms = 200) {
  const st = new WeakMap();
  return (r) => {
    let s = st.get(r); if (!s) st.set(r, s = { t: 0, timer: null });
    if (s.timer) return;
    const wait = s.t + ms - Date.now();
    if (wait <= 0) { s.t = Date.now(); send(r); }
    else s.timer = setTimeout(() => { s.timer = null; s.t = Date.now(); send(r); }, wait);
  };
};
