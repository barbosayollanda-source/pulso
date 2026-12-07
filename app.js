(() => {
  const DURATIONS = { focus: 25 * 60, short: 5 * 60, long: 15 * 60 };
  const LABELS = { focus: "PRONTO PARA COMEÇAR", short: "HORA DE RESPIRAR", long: "DESCANSO SEM PRESSA" };
  const NAMES = { focus: "Começar foco", short: "Começar pausa", long: "Começar pausa" };
  const ring = document.querySelector(".ring-progress");
  const circumference = 2 * Math.PI * 108;
  ring.style.strokeDasharray = `${circumference}`;
  const time = document.querySelector(".time");
  const label = document.querySelector(".timer-label");
  const startButton = document.querySelector(".start-button");
  const startLabel = document.querySelector(".start-label");
  const toast = document.querySelector(".toast");
  let mode = "focus", remaining = DURATIONS.focus, running = false, endAt = 0, interval = null, toastTimeout = null;
  let sessions = Number(localStorage.getItem("pulso-sessions") || 0);
  const today = new Date().toLocaleDateString("sv-SE");
  if (localStorage.getItem("pulso-day") !== today) { sessions = 0; localStorage.setItem("pulso-day", today); localStorage.setItem("pulso-sessions", "0"); }
  const paintSessions = () => {
    document.querySelector(".sessions").textContent = sessions;
    document.querySelectorAll(".session-dots i").forEach((dot, i) => dot.classList.toggle("done", i < sessions % 5 || (sessions > 0 && sessions % 5 === 0 && i === 3)));
  };
  function render() {
    const mins = Math.floor(remaining / 60), secs = remaining % 60;
    time.textContent = `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
    ring.style.strokeDashoffset = `${circumference * (1 - remaining / DURATIONS[mode])}`;
    label.textContent = running ? (mode === "focus" ? "VOCÊ ESTÁ NO SEU RITMO" : "DESCANSO MERECIDO") : LABELS[mode];
    startLabel.textContent = running ? "Pausar" : (remaining === DURATIONS[mode] ? NAMES[mode] : "Continuar");
    startButton.classList.toggle("running", running);
    startButton.setAttribute("aria-label", running ? "Pausar timer" : startLabel.textContent);
    startButton.querySelector(".play-icon").innerHTML = running ? '<svg viewBox="0 0 16 16"><path d="M5 3v10M11 3v10"/></svg>' : '<svg viewBox="0 0 16 16"><path d="M5 3.5 12 8l-7 4.5v-9Z"/></svg>';
    document.title = `${time.textContent} — PULSO`;
  }
  function announce(message) { toast.textContent = message; toast.classList.add("show"); clearTimeout(toastTimeout); toastTimeout = setTimeout(() => toast.classList.remove("show"), 3200); }
  function finish() {
    clearInterval(interval); interval = null; running = false; remaining = 0;
    if (mode === "focus") { sessions += 1; localStorage.setItem("pulso-sessions", String(sessions)); paintSessions(); announce("Sessão concluída. Você fez o suficiente por agora."); }
    else announce("Pausa encerrada. Volte no seu tempo.");
    render();
  }
  function tick() { remaining = Math.max(0, Math.ceil((endAt - Date.now()) / 1000)); if (remaining <= 0) finish(); else render(); }
  function toggle() { if (running) { clearInterval(interval); interval = null; running = false; } else { endAt = Date.now() + remaining * 1000; running = true; interval = setInterval(tick, 250); } render(); }
  function reset() { clearInterval(interval); interval = null; running = false; remaining = DURATIONS[mode]; render(); }
  document.querySelectorAll(".mode-tab").forEach(tab => tab.addEventListener("click", () => {
    if (tab.dataset.mode === mode) return;
    clearInterval(interval); interval = null; running = false; mode = tab.dataset.mode; remaining = DURATIONS[mode];
    document.querySelectorAll(".mode-tab").forEach(item => { const active = item === tab; item.classList.toggle("active", active); item.setAttribute("aria-pressed", String(active)); });
    ring.style.stroke = mode === "focus" ? "var(--accent)" : "#d4b882"; render();
  }));
  startButton.addEventListener("click", toggle);
  document.querySelector(".reset-button").addEventListener("click", reset);
  paintSessions(); render();

  let audioContext = null, masterGain = null, audioTimer = null, noteIndex = 0;
  const soundButton = document.querySelector(".sound-toggle");
  function playNote() {
    if (!audioContext || audioContext.state !== "running") return;
    const scale = [130.81, 164.81, 196, 220, 261.63, 220, 196, 164.81];
    const osc = audioContext.createOscillator(), gain = audioContext.createGain();
    osc.type = "sine"; osc.frequency.value = scale[noteIndex++ % scale.length];
    gain.gain.setValueAtTime(0, audioContext.currentTime); gain.gain.linearRampToValueAtTime(.055, audioContext.currentTime + 1.1); gain.gain.exponentialRampToValueAtTime(.001, audioContext.currentTime + 5.5);
    osc.connect(gain); gain.connect(masterGain); osc.start(); osc.stop(audioContext.currentTime + 5.6);
  }
  soundButton.addEventListener("click", async () => {
    if (audioContext && audioContext.state === "running") {
      await audioContext.suspend(); clearInterval(audioTimer); audioTimer = null;
      soundButton.setAttribute("aria-pressed", "false"); soundButton.setAttribute("aria-label", "Ativar som"); announce("Som ambiente desativado."); return;
    }
    try {
      audioContext ||= new (window.AudioContext || window.webkitAudioContext)();
      await audioContext.resume();
      masterGain ||= audioContext.createGain(); masterGain.gain.value = .55; masterGain.connect(audioContext.destination);
      playNote(); audioTimer = setInterval(playNote, 2700);
      soundButton.setAttribute("aria-pressed", "true"); soundButton.setAttribute("aria-label", "Desativar som"); announce("Som ambiente ativado. Encontre seu ritmo.");
    } catch { announce("O áudio não está disponível neste navegador."); }
  });
})();
