import { PAINT_COLORS, BIOMES, GOAL_DISTANCE_METERS, roadCenterX } from '../core/config.js';
import { STRINGS } from './i18n.js';

const LED_COUNT = 16;

export function createUI(callbacks) {
  let lang = 'en';

  const els = {
    hudTop: document.getElementById('hudTop'),
    minimapWrap: document.getElementById('minimapWrap'),
    cluster: document.getElementById('cluster'),
    touchControls: document.getElementById('touchControls'),
    biome: document.getElementById('biomeVal'),
    distance: document.getElementById('distanceVal'),
    distGoal: document.querySelector('.dist-goal'),
    progressFill: document.getElementById('progressFill'),
    fps: document.getElementById('fpsVal'),
    speed: document.getElementById('speedVal'),
    gear: document.getElementById('gearVal'),
    rpmStrip: document.getElementById('rpmStrip'),
    nitroFill: document.getElementById('nitroFill'),
    mapBtn: document.getElementById('mapBtn'),
    qualityBtn: document.getElementById('qualityBtn'),
    camBtn: document.getElementById('camBtn'),
    timeBtn: document.getElementById('timeBtn'),
    lightBtn: document.getElementById('lightBtn'),
    paintBtn: document.getElementById('paintBtn'),
    muteBtn: document.getElementById('muteBtn'),
    langBtn: document.getElementById('langBtn'),
    langBtnTitle: document.getElementById('langBtnTitle'),
    pauseBtn: document.getElementById('pauseBtn'),
    overlay: document.getElementById('overlay'),
    startBtn: document.getElementById('startBtn'),
    lblMap: document.getElementById('lblMap'),
    lblPaint: document.getElementById('lblPaint'),
    lblGfx: document.getElementById('lblGfx'),
    keyHint: document.getElementById('keyHint'),
    endOverlay: document.getElementById('endOverlay'),
    endPanel: document.querySelector('.end-panel'),
    endKicker: document.getElementById('endKicker'),
    endTitle: document.getElementById('endTitle'),
    endDist: document.getElementById('endDist'),
    endTopSpeed: document.getElementById('endTopSpeed'),
    endTime: document.getElementById('endTime'),
    endDrift: document.getElementById('endDrift'),
    endBest: document.getElementById('endBest'),
    endRecordBadge: document.getElementById('endRecordBadge'),
    endHint: document.getElementById('endHint'),
    retryBtn: document.getElementById('retryBtn'),
    turnAlert: document.getElementById('turnAlert'),
    turnLabel: document.getElementById('turnLabel'),
    paintPicker: document.getElementById('paintPicker'),
    mapPicker: document.getElementById('mapPicker'),
    toastArea: document.getElementById('toastArea'),
    vignette: document.getElementById('speedVignette'),
    crashFlash: document.getElementById('crashFlash'),
    minimapRoad: document.getElementById('minimapRoad'),
    minimapRoadGlow: document.getElementById('minimapRoadGlow'),
    qOpts: Array.from(document.querySelectorAll('.q-opt')),
  };

  let lastState = {
    mapId: 'alpine',
    qualityId: 'medium',
    timeId: 'day',
    lightsOn: false,
    muted: false,
    camName: 'ORBIT',
    resuming: false,
    endMode: null,
  };

  const rpmLeds = [];
  if (els.rpmStrip) {
    for (let i = 0; i < LED_COUNT; i++) {
      const led = document.createElement('div');
      led.className = 'rpm-led';
      els.rpmStrip.appendChild(led);
      rpmLeds.push(led);
    }
  }

  const swatchBtns = [];
  if (els.paintPicker) {
    PAINT_COLORS.forEach((c, idx) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'paint-swatch' + (idx === 0 ? ' active' : '');
      btn.style.background = `#${c.hex.toString(16).padStart(6, '0')}`;
      btn.title = c.label;
      btn.setAttribute('aria-label', c.label);
      btn.addEventListener('click', () => callbacks.onSetPaint(idx));
      els.paintPicker.appendChild(btn);
      swatchBtns.push(btn);
    });
  }

  const mapBtns = [];
  const mapIds = ['auto', ...BIOMES.map((b) => b.id)];
  if (els.mapPicker) {
    mapIds.forEach((id) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'm-opt';
      btn.dataset.mapId = id;
      btn.addEventListener('click', () => callbacks.onSetMap(id));
      els.mapPicker.appendChild(btn);
      mapBtns.push(btn);
    });
  }

  function applyStrings() {
    const s = STRINGS[lang];
    document.documentElement.lang = lang;
    if (els.langBtn) els.langBtn.textContent = lang === 'en' ? 'ENG' : 'VIE';
    if (els.langBtnTitle) els.langBtnTitle.textContent = lang === 'en' ? 'ENG' : 'VIE';
    if (els.lblMap) els.lblMap.textContent = s.map;
    if (els.lblPaint) els.lblPaint.textContent = s.paint;
    if (els.lblGfx) els.lblGfx.textContent = s.gfx;
    if (els.paintBtn) els.paintBtn.textContent = s.paint;
    if (els.pauseBtn) els.pauseBtn.textContent = s.menu;
    if (els.distGoal) els.distGoal.textContent = s.goalUnit;
    if (els.startBtn) els.startBtn.textContent = lastState.resuming ? s.resume : s.play;
    if (els.keyHint) {
      els.keyHint.innerHTML = s.hints.map(([k, v]) => `<span><b>${k}</b> ${v}</span>`).join('');
    }
    for (const btn of mapBtns) {
      const id = btn.dataset.mapId;
      btn.textContent = s.mapShort[id] || id.toUpperCase();
    }
    for (const btn of els.qOpts) {
      const qid = btn.dataset.quality;
      btn.textContent = s.gfxLabels[qid] || qid.toUpperCase();
    }
    if (els.mapBtn) els.mapBtn.textContent = s.mapShort[lastState.mapId] || lastState.mapId.toUpperCase();
    if (els.qualityBtn) els.qualityBtn.textContent = s.gfxLabels[lastState.qualityId] || lastState.qualityId.toUpperCase();
    if (els.timeBtn) els.timeBtn.textContent = s.time[lastState.timeId] || 'DAY';
    if (els.lightBtn) els.lightBtn.textContent = lastState.lightsOn ? s.lightsOn : s.lightsOff;
    if (els.muteBtn) els.muteBtn.textContent = lastState.muted ? s.mute : s.sfx;
    if (els.camBtn) els.camBtn.textContent = lastState.camName.toUpperCase();
    const nos = document.getElementById('nitroBtn');
    const brk = document.getElementById('brakeBtn');
    const gas = document.getElementById('gasBtn');
    if (nos) nos.textContent = s.touchNos;
    if (brk) brk.textContent = 'DRIFT';
    if (gas) gas.textContent = s.touchGas;
  }

  const input = {
    gas: false,
    brake: false,
    left: false,
    right: false,
    nitro: false,
    drift: false,
    tiltSteer: 0,
  };

  const keyMap = {
    KeyW: 'gas',
    ArrowUp: 'gas',
    KeyS: 'brake',
    ArrowDown: 'brake',
    KeyA: 'left',
    ArrowLeft: 'left',
    KeyD: 'right',
    ArrowRight: 'right',
    ShiftLeft: 'drift',
    ShiftRight: 'drift',
    Space: 'nitro',
  };

  window.addEventListener('keydown', (e) => {
    const tag = e.target?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA') return;
    if (keyMap[e.code]) {
      input[keyMap[e.code]] = true;
      e.preventDefault();
    }
    if (e.repeat) return;
    if (e.code === 'KeyN') toggleRadioPanel();
    if (e.code === 'KeyB') callbacks.onCycleMap();
    if (e.code === 'KeyC') callbacks.onCycleCamera();
    if (e.code === 'KeyT') callbacks.onCycleTime();
    if (e.code === 'KeyL') callbacks.onToggleLights();
    if (e.code === 'KeyM') callbacks.onToggleMute();
    if (e.code === 'KeyP') callbacks.onCyclePaint();
    if (e.code === 'KeyR' && els.endOverlay && !els.endOverlay.classList.contains('hidden')) {
      callbacks.onRestart();
    }
    if (e.code === 'Escape') callbacks.onToggleOverlay();
    if (e.code === 'Enter') {
      if (els.endOverlay && !els.endOverlay.classList.contains('hidden')) {
        callbacks.onRestart();
      } else if (els.overlay && !els.overlay.classList.contains('hidden')) {
        callbacks.onStart();
      }
    }
  });

  window.addEventListener('keyup', (e) => {
    const tag = e.target?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA') return;
    if (keyMap[e.code]) input[keyMap[e.code]] = false;
  });

  function bindHoldButton(id, field) {
    const btn = document.getElementById(id);
    if (!btn) return;
    const pointers = new Set();
    const down = (e) => {
      e.preventDefault();
      pointers.add(e.pointerId);
      input[field] = true;
      btn.classList.add('pressed');
      callbacks.onGesture();
    };
    const up = (e) => {
      pointers.delete(e.pointerId);
      if (pointers.size === 0) {
        input[field] = false;
        btn.classList.remove('pressed');
      }
    };
    btn.addEventListener('pointerdown', down);
    btn.addEventListener('pointerup', up);
    btn.addEventListener('pointercancel', up);
    btn.addEventListener('pointerleave', up);
  }

  bindHoldButton('leftBtn', 'left');
  bindHoldButton('rightBtn', 'right');
  bindHoldButton('gasBtn', 'gas');
  bindHoldButton('brakeBtn', 'drift');
  bindHoldButton('nitroBtn', 'nitro');

  // Optional mobile tilt-to-steer (DeviceOrientationEvent) with iOS 13+ permission & orientation support
  const tiltBtn = document.getElementById('tiltBtn');
  const touchLeft = document.getElementById('touchLeft');
  let tiltEnabled = false;
  let tiltGotData = false;
  let tiltCheckTimer = null;
  let smoothTilt = 0;
  let pendingRadioUrl = '';

  function showUiToast(text) {
    if (!els.toastArea) return;
    const el = document.createElement('div');
    el.className = 'toast';
    el.textContent = text;
    els.toastArea.appendChild(el);
    if (els.toastArea.children.length > 2) els.toastArea.firstElementChild?.remove();
    setTimeout(() => {
      el.classList.add('out');
      setTimeout(() => el.remove(), 260);
    }, 1700);
  }

  function handleDeviceOrientation(e) {
    if (!tiltEnabled) return;
    if (e.gamma === null && e.beta === null) return;
    tiltGotData = true;

    const angle = ((screen.orientation?.angle ?? window.orientation ?? 0) % 360 + 360) % 360;
    let rawDeg = 0;
    if (angle === 90) {
      rawDeg = e.beta ?? 0;
    } else if (angle === 270) {
      rawDeg = -(e.beta ?? 0);
    } else if (angle === 180) {
      rawDeg = -(e.gamma ?? 0);
    } else {
      rawDeg = e.gamma ?? 0;
    }

    // Deadzone ±2.5° for steady straight driving; full lock at ±22°
    const deadzone = 2.5;
    const maxAngle = 22;
    let norm = 0;
    if (Math.abs(rawDeg) > deadzone) {
      const mag = Math.min(1, (Math.abs(rawDeg) - deadzone) / (maxAngle - deadzone));
      // Tilting left (rawDeg < 0) -> positive steerInput (turn left)
      norm = -Math.sign(rawDeg) * mag;
    }
    smoothTilt += (norm - smoothTilt) * 0.25;
    input.tiltSteer = smoothTilt;
  }

  function setTiltActive(on) {
    tiltEnabled = on;
    if (tiltCheckTimer) {
      clearTimeout(tiltCheckTimer);
      tiltCheckTimer = null;
    }
    touchLeft?.classList.toggle('tilt-active', on);
    tiltBtn?.classList.toggle('active', on);
    if (tiltBtn) tiltBtn.textContent = on ? 'TILT ON' : 'TILT';
    if (!on) {
      smoothTilt = 0;
      input.tiltSteer = 0;
      window.removeEventListener('deviceorientation', handleDeviceOrientation);
      return;
    }
    tiltGotData = false;
    input.left = false;
    input.right = false;
    window.addEventListener('deviceorientation', handleDeviceOrientation);
    tiltCheckTimer = setTimeout(() => {
      if (tiltEnabled && !tiltGotData) {
        setTiltActive(false);
        showUiToast(lang === 'vi' ? 'Không có cảm biến nghiêng (cần HTTPS / đt)' : 'Tilt sensor unavailable (needs HTTPS / mobile)');
      }
    }, 1000);
  }

  tiltBtn?.addEventListener('click', async () => {
    callbacks.onGesture();
    if (tiltEnabled) {
      setTiltActive(false);
      showUiToast(lang === 'vi' ? 'Đã chuyển về nút bấm' : 'Button steering');
      return;
    }
    if (typeof window.DeviceOrientationEvent === 'undefined') {
      showUiToast(lang === 'vi' ? 'Thiết bị không hỗ trợ cảm biến nghiêng' : 'Tilt not supported on this device');
      return;
    }
    try {
      if (typeof DeviceOrientationEvent.requestPermission === 'function') {
        const res = await DeviceOrientationEvent.requestPermission();
        if (res !== 'granted') {
          showUiToast(lang === 'vi' ? 'Chưa cấp quyền cảm biến chuyển động' : 'Motion permission denied');
          return;
        }
      }
      setTiltActive(true);
      showUiToast(lang === 'vi' ? 'Nghiêng đt trái/phải để lái' : 'Tilt phone left/right to steer');
    } catch {
      showUiToast(lang === 'vi' ? 'Không bật được cảm biến nghiêng' : 'Could not enable tilt steering');
    }
  });

  const toggleLang = () => {
    lang = lang === 'en' ? 'vi' : 'en';
    applyStrings();
  };

  // Collapsible YouTube / Spotify Mini Radio Player (keeps iframe mounted when hidden!)
  const RADIO_STORAGE_KEY = 'alpine_horizon_radio_url';
  const radioToggleBtn = document.getElementById('radioToggleBtn');
  const radioPanel = document.getElementById('radioPanel');
  const radioMinBtn = document.getElementById('radioMinBtn');
  const radioClearBtn = document.getElementById('radioClearBtn');
  const radioForm = document.getElementById('radioForm');
  const radioUrlInput = document.getElementById('radioUrlInput');
  const radioEmbedWrap = document.getElementById('radioEmbedWrap');
  const radioIframe = document.getElementById('radioIframe');
  const radioEmpty = document.getElementById('radioEmpty');

  function toggleRadioPanel(forceOpen) {
    if (!radioPanel) return;
    const isHidden = radioPanel.classList.contains('hidden');
    const shouldOpen = typeof forceOpen === 'boolean' ? forceOpen : isHidden;
    radioPanel.classList.toggle('hidden', !shouldOpen);
    if (shouldOpen) {
      if (pendingRadioUrl && radioIframe && !radioIframe.src) {
        applyRadioUrl(pendingRadioUrl, false, false);
        pendingRadioUrl = '';
      }
      input.gas = false;
      input.brake = false;
      input.left = false;
      input.right = false;
      input.drift = false;
      input.nitro = false;
    }
  }

  function parseRadioEmbedUrl(raw, autoplay = true) {
    const s = String(raw || '').trim();
    if (!s) return null;
    try {
      const u = new URL(s.startsWith('http') ? s : `https://${s}`);
      const host = u.hostname.replace(/^www\./, '').toLowerCase();

      // Spotify playlist / album / track / episode / show
      if (host === 'open.spotify.com') {
        const m = u.pathname.match(/\/(playlist|album|track|episode|show)\/([A-Za-z0-9]+)/);
        if (m) {
          return {
            kind: 'spotify',
            src: `https://open.spotify.com/embed/${m[1]}/${m[2]}?utm_source=generator&theme=0`,
          };
        }
      }

      // YouTube / YouTube Music (ignore YouTube auto-Mix "RD..." lists which break videoseries embeds!)
      if (host === 'youtube.com' || host === 'music.youtube.com' || host === 'm.youtube.com' || host === 'youtu.be') {
        const ap = autoplay ? '&autoplay=1' : '';
        const listId = u.searchParams.get('list');
        const isEmbeddableList =
          listId &&
          /^(PL|OLAK5uy_|UU|FL|AL)[A-Za-z0-9_-]+$/.test(listId);
        let vidId = '';
        if (host === 'youtu.be') {
          vidId = u.pathname.replace(/^\//, '').split('/')[0];
        } else if (u.pathname.startsWith('/embed/')) {
          vidId = u.pathname.split('/')[2] || '';
        } else {
          vidId = u.searchParams.get('v') || '';
        }
        // Prefer single video embed when a real video ID is paired with an auto-Mix (RD) list
        if (isEmbeddableList && !vidId) {
          return {
            kind: 'youtube',
            src: `https://www.youtube.com/embed/videoseries?list=${encodeURIComponent(listId)}&rel=0${ap}`,
          };
        }
        if (vidId && /^[A-Za-z0-9_-]{6,}$/.test(vidId)) {
          const listParam = isEmbeddableList ? `&list=${encodeURIComponent(listId)}` : '';
          return {
            kind: 'youtube',
            src: `https://www.youtube.com/embed/${encodeURIComponent(vidId)}?rel=0${listParam}${ap}`,
          };
        }
        if (listId && /^[A-Za-z0-9_-]+$/.test(listId)) {
          return {
            kind: 'youtube',
            src: `https://www.youtube.com/embed/videoseries?list=${encodeURIComponent(listId)}&rel=0${ap}`,
          };
        }
      }
    } catch {
      return null;
    }
    return null;
  }

  function applyRadioUrl(raw, save = true, autoplay = true) {
    if (!radioIframe || !radioEmbedWrap || !radioEmpty) return false;
    const parsed = parseRadioEmbedUrl(raw, autoplay);
    if (!parsed) {
      if (raw && raw.trim()) {
        showUiToast(lang === 'vi' ? 'Link YouTube / Spotify chưa hợp lệ' : 'Invalid YouTube / Spotify URL');
      }
      return false;
    }
    radioIframe.src = parsed.src;
    radioEmbedWrap.classList.remove('hidden');
    radioEmbedWrap.classList.toggle('spotify', parsed.kind === 'spotify');
    radioEmpty.classList.add('hidden');
    radioToggleBtn?.classList.add('playing');
    if (radioUrlInput) radioUrlInput.value = raw.trim();
    if (save) {
      try {
        localStorage.setItem(RADIO_STORAGE_KEY, raw.trim());
      } catch {
        // ignore storage errors
      }
    }
    return true;
  }

  function clearRadio() {
    if (radioIframe) radioIframe.src = '';
    radioEmbedWrap?.classList.add('hidden');
    radioEmbedWrap?.classList.remove('spotify');
    radioEmpty?.classList.remove('hidden');
    radioToggleBtn?.classList.remove('playing');
    if (radioUrlInput) radioUrlInput.value = '';
    try {
      localStorage.removeItem(RADIO_STORAGE_KEY);
    } catch {
      // ignore storage errors
    }
  }

  // Volume slider + quick mute button (synced with EngineAudio & persisted in localStorage)
  const volQuickBtn = document.getElementById('volQuickBtn');
  const volQuickIcon = document.getElementById('volQuickIcon');
  const volMuteBtn = document.getElementById('volMuteBtn');
  const volSlider = document.getElementById('volSlider');
  const volPct = document.getElementById('volPct');

  function syncVolumeUI(vol01, muted) {
    const pct = Math.round(Math.max(0, Math.min(1, vol01)) * 100);
    if (volSlider) volSlider.value = String(muted ? 0 : pct);
    if (volPct) volPct.textContent = muted ? '0%' : `${pct}%`;
    if (volQuickIcon) volQuickIcon.textContent = muted || pct === 0 ? '🔇' : pct < 45 ? '🔉' : '🔊';
    volQuickBtn?.classList.toggle('muted', Boolean(muted || pct === 0));
    volMuteBtn?.classList.toggle('muted', Boolean(muted || pct === 0));
    if (volMuteBtn) volMuteBtn.textContent = muted || pct === 0 ? 'MUTE' : 'SFX';
  }

  volQuickBtn?.addEventListener('click', () => callbacks.onToggleMute());
  volMuteBtn?.addEventListener('click', () => callbacks.onToggleMute());
  volSlider?.addEventListener('input', () => {
    const v = Number(volSlider.value) / 100;
    callbacks.onSetVolume?.(v);
  });

  radioToggleBtn?.addEventListener('click', () => toggleRadioPanel());
  radioMinBtn?.addEventListener('click', () => toggleRadioPanel(false));
  radioClearBtn?.addEventListener('click', clearRadio);
  radioForm?.addEventListener('submit', (e) => {
    e.preventDefault();
    if (applyRadioUrl(radioUrlInput?.value || '')) {
      showUiToast(lang === 'vi' ? 'Đã tải Radio • Bấm N để thu gọn' : 'Radio loaded • Press N to hide');
    }
  });

  try {
    const savedRadio = localStorage.getItem(RADIO_STORAGE_KEY);
    if (savedRadio) {
      pendingRadioUrl = savedRadio;
      if (radioUrlInput) radioUrlInput.value = savedRadio;
    }
  } catch {
    // ignore storage errors
  }

  els.startBtn?.addEventListener('click', () => callbacks.onStart());
  els.retryBtn?.addEventListener('click', () => callbacks.onRestart());
  els.mapBtn?.addEventListener('click', () => callbacks.onCycleMap());
  els.camBtn?.addEventListener('click', () => callbacks.onCycleCamera());
  els.timeBtn?.addEventListener('click', () => callbacks.onCycleTime());
  els.lightBtn?.addEventListener('click', () => callbacks.onToggleLights());
  els.paintBtn?.addEventListener('click', () => callbacks.onCyclePaint());
  els.muteBtn?.addEventListener('click', () => callbacks.onToggleMute());
  els.langBtn?.addEventListener('click', toggleLang);
  els.langBtnTitle?.addEventListener('click', toggleLang);
  els.pauseBtn?.addEventListener('click', () => callbacks.onToggleOverlay());
  els.qualityBtn?.addEventListener('click', () => callbacks.onCycleQuality());

  for (const btn of els.qOpts) {
    btn.addEventListener('click', () => callbacks.onSetQuality(btn.dataset.quality));
  }

  applyStrings();

  return {
    input,
    setHudVisible(visible) {
      els.hudTop?.classList.toggle('hidden', !visible);
      els.minimapWrap?.classList.toggle('hidden', !visible);
      els.cluster?.classList.toggle('hidden', !visible);
      els.touchControls?.classList.toggle('hidden', !visible);
      if (!visible) radioPanel?.classList.add('hidden');
    },
    setOverlayVisible(visible, resuming = false) {
      lastState.resuming = resuming;
      els.overlay?.classList.toggle('hidden', !visible);
      if (els.startBtn) els.startBtn.textContent = resuming ? STRINGS[lang].resume : STRINGS[lang].play;
    },
    showEndScreen({
      finished,
      distanceMeters,
      topSpeedKmh = 0,
      driveTime = 0,
      maxDriftTime = 0,
      bestMeters = 0,
      isNewRecord = false,
    }) {
      const s = STRINGS[lang];
      lastState.endMode = finished ? 'finish' : 'crash';
      if (els.endDist) els.endDist.textContent = (distanceMeters / 1000).toFixed(2);
      if (els.endTopSpeed) els.endTopSpeed.textContent = `${Math.round(topSpeedKmh)} KM/H`;
      if (els.endTime) {
        const total = Math.max(0, Math.floor(driveTime));
        const mm = String(Math.floor(total / 60)).padStart(2, '0');
        const ss = String(total % 60).padStart(2, '0');
        els.endTime.textContent = `${mm}:${ss}`;
      }
      if (els.endDrift) els.endDrift.textContent = `${maxDriftTime.toFixed(1)}s`;
      if (els.endBest) els.endBest.textContent = `${(Math.max(bestMeters, distanceMeters) / 1000).toFixed(2)} KM`;
      if (els.endRecordBadge) els.endRecordBadge.classList.toggle('hidden', !isNewRecord);

      if (finished) {
        els.endPanel?.classList.add('finish');
        if (els.endKicker) els.endKicker.textContent = s.finishKicker;
        if (els.endTitle) els.endTitle.textContent = s.finishTitle;
        if (els.retryBtn) els.retryBtn.textContent = s.playAgain;
        if (els.endHint) els.endHint.textContent = s.finishHint;
      } else {
        els.endPanel?.classList.remove('finish');
        if (els.endKicker) els.endKicker.textContent = s.crashKicker;
        if (els.endTitle) els.endTitle.textContent = s.crashTitle;
        if (els.retryBtn) els.retryBtn.textContent = s.restart;
        if (els.endHint) els.endHint.textContent = s.crashHint();
      }
      els.endOverlay?.classList.remove('hidden');
      els.turnAlert?.classList.add('hidden');
    },
    updateCrashCountdown(sec) {
      if (els.endHint && lastState.endMode === 'crash') {
        els.endHint.textContent = STRINGS[lang].crashHint(sec);
      }
    },
    hideEndScreen() {
      lastState.endMode = null;
      els.endOverlay?.classList.add('hidden');
    },
    triggerCrashFlash() {
      if (!els.crashFlash) return;
      els.crashFlash.classList.add('active');
      setTimeout(() => els.crashFlash.classList.remove('active'), 240);
    },
    setMapLabel(mapId) {
      lastState.mapId = mapId;
      if (els.mapBtn) els.mapBtn.textContent = STRINGS[lang].mapShort[mapId] || mapId.toUpperCase();
      for (const b of mapBtns) b.classList.toggle('active', b.dataset.mapId === mapId);
    },
    setQualityLabel(id) {
      lastState.qualityId = id;
      if (els.qualityBtn) els.qualityBtn.textContent = STRINGS[lang].gfxLabels[id] || id.toUpperCase();
      for (const btn of els.qOpts) btn.classList.toggle('active', btn.dataset.quality === id);
    },
    setCameraLabel(name) {
      lastState.camName = name;
      if (els.camBtn) els.camBtn.textContent = name.toUpperCase();
    },
    setTimeLabel(_label, presetId = 'day') {
      lastState.timeId = presetId;
      if (els.timeBtn) els.timeBtn.textContent = STRINGS[lang].time[presetId] || 'DAY';
    },
    setLightsLabel(on) {
      lastState.lightsOn = on;
      const s = STRINGS[lang];
      if (els.lightBtn) els.lightBtn.textContent = on ? s.lightsOn : s.lightsOff;
    },
    setMuteIcon(muted, vol01) {
      lastState.muted = muted;
      const s = STRINGS[lang];
      if (els.muteBtn) els.muteBtn.textContent = muted ? s.mute : s.sfx;
      syncVolumeUI(vol01 ?? (Number(volSlider?.value || 72) / 100), muted);
    },
    setVolumeUI(vol01, muted) {
      lastState.muted = muted;
      syncVolumeUI(vol01, muted);
    },
    setPaintIndex(idx) {
      swatchBtns.forEach((b, i) => b.classList.toggle('active', i === idx));
    },
    pushToast(text) {
      if (!els.toastArea) return;
      const el = document.createElement('div');
      el.className = 'toast';
      el.textContent = text;
      els.toastArea.appendChild(el);
      if (els.toastArea.children.length > 2) els.toastArea.firstElementChild?.remove();
      setTimeout(() => {
        el.classList.add('out');
        setTimeout(() => el.remove(), 260);
      }, 1350);
    },
    updateTurnAlert(turn) {
      if (!els.turnAlert || !els.turnLabel) return;
      if (!turn) {
        els.turnAlert.classList.add('hidden');
        els.minimapRoad?.classList.remove('warn', 'sharp');
        return;
      }
      const s = STRINGS[lang];
      els.turnAlert.classList.remove('hidden');
      els.turnAlert.classList.toggle('right', turn.direction === 'right');
      els.turnAlert.classList.toggle('sharp', turn.sharp);
      els.turnLabel.textContent =
        turn.direction === 'left'
          ? turn.sharp ? s.hairpinLeft : s.sharpLeft
          : turn.sharp ? s.hairpinRight : s.sharpRight;
      els.minimapRoad?.classList.toggle('warn', !turn.sharp);
      els.minimapRoad?.classList.toggle('sharp', turn.sharp);
    },
    updateStats({ biome, distance, speedKmh, gear, rpmRatio, nitro, fps, speedRatio, nitroActive }) {
      if (els.biome) els.biome.textContent = biome;
      if (els.distance) els.distance.textContent = (distance / 1000).toFixed(2);
      if (els.progressFill) {
        const pct = Math.min(100, (distance / GOAL_DISTANCE_METERS) * 100);
        els.progressFill.style.width = `${pct.toFixed(4)}%`;
      }
      if (els.speed) els.speed.textContent = speedKmh;
      if (els.gear) els.gear.textContent = gear;

      const lit = Math.round(rpmRatio * LED_COUNT);
      for (let i = 0; i < LED_COUNT; i++) {
        const led = rpmLeds[i];
        if (!led) continue;
        if (i < lit) {
          led.className = 'rpm-led ' + (i >= 12 ? 'on-high' : i >= 8 ? 'on-mid' : 'on-low');
        } else {
          led.className = 'rpm-led';
        }
      }

      if (els.nitroFill) els.nitroFill.style.width = `${Math.round(nitro)}%`;
      if (els.vignette) els.vignette.classList.toggle('active', nitroActive || speedRatio > 0.8);
      if (fps !== null && els.fps) {
        els.fps.textContent = `${fps} FPS`;
        els.fps.className = 'fps-tag ' + (fps >= 45 ? '' : fps >= 25 ? 'fps-warn' : 'fps-bad');
      }
    },
    updateMinimap(playerX, playerZ) {
      if (!els.minimapRoad) return;
      let d = '';
      for (let i = 0; i <= 18; i++) {
        const dz = -i * 11;
        const rx = Math.max(-56, Math.min(56, (roadCenterX(playerZ + dz) - playerX) * 0.72));
        const ry = dz * 0.56 + 6;
        d += (i === 0 ? 'M ' : ' L ') + `${rx.toFixed(1)} ${ry.toFixed(1)}`;
      }
      els.minimapRoad.setAttribute('d', d);
      els.minimapRoadGlow?.setAttribute('d', d);
    },
  };
}
