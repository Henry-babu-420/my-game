export class HUDManager {
  constructor() {
    this.hud = document.getElementById('hud');
    this.minimap = document.getElementById('minimap-canvas');
    this.mctx = this.minimap.getContext('2d');
    this.locationLabel = document.getElementById('location-label');
    this.roadLabel = document.getElementById('road-label');
    this.minimapHeading = document.getElementById('minimap-heading');
    this.minimapWpDist = document.getElementById('minimap-wp-dist');
    this.vehSpeedBar = document.getElementById('veh-speed-bar');
    this.worldMapModal = document.getElementById('world-map-modal');
    this.worldMapCanvas = document.getElementById('world-map-canvas');
    this.wmCtx = this.worldMapCanvas ? this.worldMapCanvas.getContext('2d') : null;
    this.worldMapPins = document.getElementById('world-map-pins');
    this.worldMapStatus = document.getElementById('world-map-status');
    this._onWaypointSelect = null;
    this._lastWorldMapState = null;

    const closeWm = document.getElementById('close-world-map');
    const clearWm = document.getElementById('world-map-clear');
    const openWmMinimap = document.getElementById('btn-world-map');
    const openWmHud = document.getElementById('btn-world-map-hud');
    if (closeWm) closeWm.onclick = () => this.toggleWorldMap(false);
    if (clearWm) {
      clearWm.onclick = () => {
        this.waypointPos = null;
        this.waypointName = '';
        if (this.worldMapStatus) this.worldMapStatus.textContent = 'GPS Waypoint cleared.';
        if (typeof this._onWaypointSelect === 'function') this._onWaypointSelect(null, null);
        if (this._lastWorldMapState) this.drawWorldMap(this._lastWorldMapState);
      };
    }
    if (openWmMinimap) openWmMinimap.onclick = () => this.toggleWorldMap(true);
    if (openWmHud) openWmHud.onclick = () => this.toggleWorldMap();
    if (this.minimap && typeof this.minimap.addEventListener === 'function') {
      this.minimap.addEventListener('click', () => this.toggleWorldMap(true));
    }
    if (this.worldMapCanvas && typeof this.worldMapCanvas.addEventListener === 'function') {
      this.worldMapCanvas.addEventListener('click', (ev) => this._handleWorldMapClick(ev));
    }
    this.chapterBadge = document.getElementById('chapter-badge');
    this.objectiveText = document.getElementById('objective-text');
    this.toastFeed = document.getElementById('toast-feed');
    this.btnModeDay = document.getElementById('btn-mode-day');
    this.btnModeNight = document.getElementById('btn-mode-night');
    this.phoneClock = document.getElementById('phone-clock');
    this.mpDot = document.getElementById('mp-dot');
    this.mpLabel = document.getElementById('mp-label');
    this.hpBar = document.getElementById('hp-bar');
    this.cashDisplay = document.getElementById('cash-display');
    this.wantedWrap = document.getElementById('wanted-stars');
    this.interactPrompt = document.getElementById('interact-prompt');
    this.interactKey = document.getElementById('interact-key');
    this.interactLabel = document.getElementById('interact-label');
    this.vehicleHud = document.getElementById('vehicle-hud');
    this.vehicleHint = document.getElementById('vehicle-hint');
    this.rideCamBar = document.getElementById('ride-cam-bar');
    this.rideCamTitle = document.getElementById('ride-cam-title');
    this.btnRideCenter = document.getElementById('btn-ride-center');
    this.btnRideExit = document.getElementById('btn-ride-exit');
    this._onRideCamSelect = null;
    this._onRideCenter = null;
    this._onRideExit = null;
    if (this.rideCamBar) {
      this.rideCamBar.querySelectorAll('.rc-btn[data-rcam]').forEach((btn) => {
        btn.onclick = () => this._onRideCamSelect?.(btn.dataset.rcam);
      });
    }
    if (this.btnRideCenter) this.btnRideCenter.onclick = () => this._onRideCenter?.();
    if (this.btnRideExit) this.btnRideExit.onclick = () => this._onRideExit?.();
    this.vehName = document.getElementById('veh-name');
    this.vehRegularWrap = document.getElementById('veh-regular-wrap');
    this.vehF1Cluster = document.getElementById('veh-f1-cluster');
    this.f1ArcRpm = document.getElementById('f1-arc-rpm');
    this.f1ArcErs = document.getElementById('f1-arc-ers');
    this.f1KmhVal = document.getElementById('f1-kmh-val');
    this.f1RpmVal = document.getElementById('f1-rpm-val');
    this.f1GearVal = document.getElementById('f1-gear-val');
    this.f1DeltaVal = document.getElementById('f1-delta-val');
    this.f1ErsVal = document.getElementById('f1-ers-val');
    this.f1OdChips = document.getElementById('f1-od-chips');
    this.f1ChipDrs = document.getElementById('f1-chip-drs');
    this.f1ChipSlip = document.getElementById('f1-chip-slip');
    this.f1ChipHarvest = document.getElementById('f1-chip-harvest');
    this.f1ChipOd = document.getElementById('f1-chip-od');
    this.f1ThrFill = document.getElementById('f1-thr-fill');
    this.f1BrkFill = document.getElementById('f1-brk-fill');
    this.f1GDot = document.getElementById('f1-g-dot');
    this.vehSpeed = document.getElementById('veh-speed');
    this.vehF1Delta = document.getElementById('veh-f1-delta');
    this.vehGearBadge = document.getElementById('veh-gear-badge');
    this.vehRpmWrap = document.getElementById('veh-rpm-wrap');
    this.vehRpmLeds = this.vehRpmWrap ? Array.from(this.vehRpmWrap.querySelectorAll('.veh-rpm-led')) : [];
    this.vehAltWrap = document.getElementById('veh-alt-wrap');
    this.vehAlt = document.getElementById('veh-alt');
    this.vehHpFill = document.getElementById('veh-hp-fill');
    this.vehBoostWrap = document.getElementById('veh-boost-wrap');
    this.vehBoostBar = document.getElementById('veh-boost-bar');
    this.vehBoostPct = document.getElementById('veh-boost-pct');
    this.vehOdWrap = document.getElementById('veh-od-chips');
    this.vehChipDrs = document.getElementById('veh-chip-drs');
    this.vehChipSlip = document.getElementById('veh-chip-slip');
    this.vehChipHarvest = document.getElementById('veh-chip-harvest');
    this.vehChipOd = document.getElementById('veh-chip-od');
    this.f1HudPill = document.getElementById('f1-hud-pill');
    this._lastSoloF1Hud = null;
    this.btnGfxPreset = document.getElementById('btn-gfx-preset');
    this.btnLobbyGfx = document.getElementById('btn-lobby-gfx');
    this.speedLinesCanvas = document.getElementById('speed-lines-canvas');
    this.slCtx = this.speedLinesCanvas ? this.speedLinesCanvas.getContext('2d') : null;
    this._slVisible = false;
    this._slSteerSmooth = 0;
    this._speedStreaks = Array.from({ length: 54 }, (_, i) => {
      const layer = i % 3;
      return {
        layer,
        angle: ((i / 54) * Math.PI * 2) + ((i % 5) - 2) * 0.025,
        phase: (i * 0.29) % 1,
        speed: layer === 0 ? (2.3 + (i % 4) * 0.32) : layer === 1 ? (1.7 + (i % 4) * 0.28) : (1.25 + (i % 4) * 0.22),
        lenScale: layer === 0 ? 0.68 : layer === 1 ? 0.95 : 1.32,
        width: layer === 0 ? (0.8 + (i % 2) * 0.25) : layer === 1 ? (1.15 + (i % 2) * 0.3) : (1.6 + (i % 2) * 0.4),
        alphaMul: layer === 0 ? 1.0 : layer === 1 ? 0.78 : 0.56,
      };
    });

    this.stealthPanel = document.getElementById('stealth-panel');
    this.noiseFill = document.getElementById('noise-fill');
    this.alertFill = document.getElementById('alert-fill');
    this.stealthStatus = document.getElementById('stealth-status');

    this.dialogueBox = document.getElementById('dialogue-box');
    this.dlgSpeaker = document.getElementById('dlg-speaker');
    this.dlgMood = document.getElementById('dlg-mood');
    this.dlgText = document.getElementById('dlg-text');
    this.dlgActions = document.getElementById('dlg-actions');
    this.dlgVoiceBar = document.getElementById('dlg-voice-bar');
    this.dlgTypeToggle = document.getElementById('dlg-type-toggle');
    this.dlgInput = document.getElementById('dlg-input');
    if (this.dlgTypeToggle && this.dlgVoiceBar) {
      this.dlgTypeToggle.onclick = () => {
        this.dlgVoiceBar.classList.toggle('hidden');
        if (!this.dlgVoiceBar.classList.contains('hidden') && this.dlgInput) this.dlgInput.focus();
      };
    }
    this.dlgSendBtn = document.getElementById('dlg-send-btn');
    this._passiveDlgTimer = null;
    this.activeDialogueNpc = null;
    this.onDialogueSubmit = null;

    this.romanceMenu = document.getElementById('romance-menu');
    this.btnRoomRest = document.getElementById('btn-room-rest');
    this.consentModal = document.getElementById('consent-modal');
    this.consentTitle = document.getElementById('consent-title');
    this.consentBody = document.getElementById('consent-body');
    this.consentAccept = document.getElementById('consent-accept');
    this.consentDecline = document.getElementById('consent-decline');

    this.canteenModal = document.getElementById('canteen-modal');
    this.canteenList = document.getElementById('canteen-list');
    const closeCan = document.getElementById('close-canteen');
    if (closeCan) closeCan.onclick = () => this.closeCanteenMenu();

    this.djMenuModal = document.getElementById('dj-menu-modal');
    this.djPlaylistEl = document.getElementById('dj-playlist');
    this.djNowPlayingEl = document.getElementById('dj-now-playing');
    this._onDJMenuSelect = null;
    this._onDJMenuClose = null;
    this._djTracksRef = [];
    const closeDJ = document.getElementById('close-dj-menu');
    const doneDJ = document.getElementById('dj-menu-done');
    if (closeDJ) closeDJ.onclick = () => this.closeDJMenu(true);
    if (doneDJ) doneDJ.onclick = () => this.closeDJMenu(true);

    this.phoneModal = document.getElementById('phone-modal');
    this.chatPartnerName = document.getElementById('chat-partner-name');
    this.chatDayBadge = document.getElementById('chat-day-badge');
    this.chatMessages = document.getElementById('chat-messages');
    this.chatQuickReplies = document.getElementById('chat-quick-replies');
    this.chatInput = document.getElementById('chat-input');
    this.chatSend = document.getElementById('chat-send');
    this.storyCards = document.getElementById('story-cards');
    this.gpsList = document.getElementById('gps-list');
    this.phoneCoopInfo = document.getElementById('phone-coop-info');

    this.fadeOverlay = document.getElementById('fade-overlay');
    this.fadeTitle = document.getElementById('fade-title');
    this.fadeSub = document.getElementById('fade-sub');
    this.damageVignette = document.getElementById('damage-vignette');

    this.btnMusicToggle = document.getElementById('btn-music-toggle');
    this.waypointPos = null;
    this.waypointName = '';
    this.waypointRadius = 12;
    this.setupTabs();
  }

  setupTabs() {
    const tabs = document.querySelectorAll('.ptab');
    tabs.forEach((btn) => {
      btn.addEventListener('click', () => {
        tabs.forEach((t) => t.classList.remove('active'));
        btn.classList.add('active');
        ['chat', 'gps', 'link'].forEach((id) => {
          const el = document.getElementById(`ptab-${id}`);
          if (el) el.classList.toggle('hidden', id !== btn.dataset.tab);
        });
      });
    });
  }

  setDayNightActive(mode) {
    const isNight = mode === 'night';
    if (this.btnModeDay) this.btnModeDay.classList.toggle('active', !isNight);
    if (this.btnModeNight) this.btnModeNight.classList.toggle('active', isNight);
    if (this.phoneClock) this.phoneClock.textContent = isNight ? '🌙 NIGHT MODE' : '☀️ DAY MODE';
  }

  showHUD() {
    document.getElementById('lobby-overlay').classList.add('hidden');
    this.hud.classList.remove('hidden');
  }

  toast(msg, duration = 3400) {
    const kids = this.toastFeed.children;
    const isPA = typeof msg === 'string' && msg.startsWith('PA:');
    if (kids) {
      for (let i = kids.length - 1; i >= 0; i--) {
        if (kids[i].textContent === msg || (isPA && kids[i].textContent.startsWith('PA:'))) kids[i].remove();
      }
      while (kids.length >= 2) {
        kids[0].remove();
      }
    }
    const el = document.createElement('div');
    el.className = 'toast-item';
    el.textContent = msg;
    this.toastFeed.appendChild(el);
    setTimeout(() => el.remove(), duration);
  }

  updateTopBar({ dayMode, hp, cash, wanted, mpOnline, mpText, locationName, roadLabel }) {
    const c = this._topCache || (this._topCache = {});
    if (dayMode && c.dayMode !== dayMode) {
      c.dayMode = dayMode;
      this.setDayNightActive(dayMode);
    }
    const hpPct = Math.round(Math.max(0, Math.min(100, hp)));
    if (c.hpPct !== hpPct) {
      c.hpPct = hpPct;
      this.hpBar.style.width = `${hpPct}%`;
      this.hpBar.style.background = hpPct > 40 ? '#46a758' : '#d9483b';
    }
    if (c.cash !== cash) { c.cash = cash; this.cashDisplay.textContent = `₹ ${cash.toLocaleString('en-IN')}`; }
    if (c.loc !== locationName) { c.loc = locationName; this.locationLabel.textContent = locationName; }
    if (roadLabel !== undefined && this.roadLabel && c.road !== roadLabel) {
      c.road = roadLabel;
      this.roadLabel.textContent = roadLabel;
    }
    if (c.mp !== mpOnline || c.mpText !== mpText) {
      c.mp = mpOnline; c.mpText = mpText;
      this.mpDot.className = `mp-dot ${mpOnline ? 'online' : 'offline'}`;
      this.mpLabel.textContent = mpText;
    }
    if (c.wanted !== wanted) {
      c.wanted = wanted;
      if (wanted > 0) {
        this.wantedWrap.classList.remove('hidden');
        this.wantedWrap.querySelectorAll('.star').forEach((s) => {
          s.classList.toggle('active', Number(s.dataset.idx) <= wanted);
        });
      } else {
        this.wantedWrap.classList.add('hidden');
      }
    }
  }

  updateObjective(chapterLabel, text) {
    if (this.chapterBadge) this.chapterBadge.textContent = chapterLabel;
    if (this.objectiveText) this.objectiveText.textContent = text;
  }

  setGfxPresetLabel(preset) {
    const lbl = `GFX: ${String(preset || 'med').toUpperCase()}`;
    if (this.btnGfxPreset) {
      this.btnGfxPreset.textContent = lbl;
      this.btnGfxPreset.classList.toggle('active', preset !== 'low');
    }
    if (this.btnLobbyGfx) {
      this.btnLobbyGfx.textContent = lbl;
      this.btnLobbyGfx.classList.toggle('active', preset !== 'low');
    }
  }

  updateVehicleHUD(vehicle, scubaState = null, raceSnap = null) {
    const vc = this._vehCache || (this._vehCache = {});
    if (!vehicle) {
      if (vc.shown !== false || vc.isF1 !== false || vc.hintF1 !== false) {
        vc.shown = false;
        vc.isF1 = false;
        vc.hintF1 = false;
        vc.vName = null;
        vc.f1GearLabel = null;
        vc.f1ShiftCue = null;
        vc.f1BAct = null;
        vc.f1HAct = null;
        vc.f1Drs = null;
        vc.f1Slip = null;
        vc.f1Harv = null;
        vc.f1Od = null;
        vc.f1DeltaShown = false;
        vc.f1DeltaCls = null;
        vc.f1DeltaTxt = null;
        vc.f1Kmh = null;
        vc.simRpm = null;
        vc.ersPct = null;
        vc.rpmDash = null;
        vc.ersDash = null;
        vc.thrPct = null;
        vc.brkPct = null;
        vc.gTransform = null;
        vc.lastF1GaugeMs = 0;
        vc.deltaShown = false;
        this.vehicleHud.classList.add('hidden');
        this.vehicleHud.classList.remove('f1-mode');
        if (this.vehRegularWrap) this.vehRegularWrap.classList.remove('hidden');
        if (this.vehF1Cluster) this.vehF1Cluster.classList.add('hidden');
        if (this.vehBoostWrap) this.vehBoostWrap.classList.add('hidden');
        if (this.vehGearBadge) this.vehGearBadge.classList.add('hidden');
        if (this.vehRpmWrap) this.vehRpmWrap.classList.add('hidden');
        if (this.vehF1Delta) this.vehF1Delta.classList.add('hidden');
      }
      if (scubaState && scubaState.inWater) {
        const depth = Math.max(0, ((scubaState.waterLevel ?? 14.5) - scubaState.y)).toFixed(1);
        const hText = `SWIM / SCUBA (${depth}m Depth): [WASD] Swim  •  [Q / C] Dive Deep  •  [SPACE / E] Swim Up`;
        if (vc.hintShown !== true) { vc.hintShown = true; this.vehicleHint.classList.remove('hidden'); }
        this.vehicleHint.classList.remove('f1-hint');
        if (vc.hintText !== hText) { vc.hintText = hText; this.vehicleHint.textContent = hText; }
      } else if (vc.hintShown !== false) {
        vc.hintShown = false;
        this.vehicleHint.classList.add('hidden');
        this.vehicleHint.classList.remove('f1-hint');
      }
      return;
    }
    const enteringNow = vc.shown !== true;
    if (enteringNow) {
      vc.shown = true;
      this.vehicleHud.classList.remove('hidden');
    }
    if (vc.hintShown !== true) {
      vc.hintShown = true;
      this.vehicleHint.classList.remove('hidden');
    }

    const isF1 = vehicle.type === 'f1';
    if (enteringNow || vc.hintF1 !== isF1 || vc.isF1 !== isF1) {
      vc.hintF1 = isF1;
      vc.isF1 = isF1;
      vc.lastF1GaugeMs = 0;
      this.vehicleHint.classList.toggle('f1-hint', isF1);
      this.vehicleHud.classList.toggle('f1-mode', isF1);
      if (this.vehRegularWrap) this.vehRegularWrap.classList.toggle('hidden', isF1);
      if (this.vehF1Cluster) this.vehF1Cluster.classList.toggle('hidden', !isF1);
      if (isF1 && this.f1OdChips) this.f1OdChips.classList.add('hidden');
    }
    const gearText = vehicle.gear ? (typeof vehicle.gear === 'number' ? `G${vehicle.gear}` : `${vehicle.gear}`) : 'N';
    const gearTag = !isF1 && vehicle.gear ? ` • ${gearText}` : '';
    const vNameText = `${vehicle.name}${gearTag}`;
    if (vc.vName !== vNameText) { vc.vName = vNameText; this.vehName.textContent = vNameText; }

    if (isF1 && this.vehF1Cluster) {
      const f1Kmh = Math.round(Math.abs(vehicle.speed || 0) * 3.6);
      const isIdleN = vehicle.gear === 'N' && f1Kmh < 2 && !(vehicle.throttlePedal > 0.05);
      const rpmNorm = isIdleN ? 0.04 : Math.max(0.04, Math.min(1, vehicle.rpmNorm ?? 0.04));
      const simRpm = Math.round((3800 + rpmNorm * 10700) / 50) * 50;
      const shiftCue = rpmNorm >= 0.90;
      const ersPct = Math.max(0, Math.min(100, Math.round(vehicle.boostMeter ?? 100)));
      const bAct = !!(vehicle.isBoosting || vehicle.autoPopActiveTimer > 0);
      const hAct = !!(vehicle.isHarvesting && !bAct);
      const showDrs = !!vehicle.drsOpen;
      const showSlip = !!vehicle.slipstreaming;
      const showOd = f1Kmh >= 340 || !!vehicle.isBoosting;
      const thrPct = Math.round(Math.max(0, Math.min(1, vehicle.throttlePedal ?? 0)) * 100);
      const brkPct = Math.round(Math.max(0, Math.min(1, vehicle.brakePedal ?? (vehicle.audioFlags?.braking ? 1 : 0))) * 100);
      const gxPx = Math.max(-7.5, Math.min(7.5, (vehicle.latAccel || 0) * 7.5)).toFixed(1);
      const gyPx = Math.max(-7.5, Math.min(7.5, -(vehicle.longAccel || 0) * 0.25)).toFixed(1);

      const f1GearLabel = typeof vehicle.gear === 'number' ? String(vehicle.gear) : `${vehicle.gear || 'N'}`;
      if (vc.f1GearLabel !== f1GearLabel && this.f1GearVal) {
        vc.f1GearLabel = f1GearLabel;
        this.f1GearVal.textContent = f1GearLabel;
      }
      if (vc.f1ShiftCue !== shiftCue && this.f1ArcRpm) {
        vc.f1ShiftCue = shiftCue;
        this.f1ArcRpm.classList.toggle('shift-flash', shiftCue);
      }
      if ((vc.f1BAct !== bAct || vc.f1HAct !== hAct)) {
        vc.f1BAct = bAct;
        vc.f1HAct = hAct;
        if (this.f1ArcErs) {
          this.f1ArcErs.classList.toggle('boosting', bAct);
          this.f1ArcErs.classList.toggle('harvesting', hAct);
        }
        if (this.f1ErsVal) {
          this.f1ErsVal.classList.toggle('boosting', bAct);
          this.f1ErsVal.classList.toggle('harvesting', hAct);
        }
      }
      if (vc.f1Drs !== showDrs || vc.f1Slip !== showSlip || vc.f1Harv !== hAct || vc.f1Od !== showOd) {
        vc.f1Drs = showDrs;
        vc.f1Slip = showSlip;
        vc.f1Harv = hAct;
        vc.f1Od = showOd;
        if (this.f1OdChips) this.f1OdChips.classList.toggle('hidden', !showDrs && !showSlip && !hAct && !showOd);
        if (this.f1ChipDrs) this.f1ChipDrs.classList.toggle('hidden', !showDrs);
        if (this.f1ChipSlip) this.f1ChipSlip.classList.toggle('hidden', !showSlip);
        if (this.f1ChipHarvest) this.f1ChipHarvest.classList.toggle('hidden', !hAct);
        if (this.f1ChipOd) this.f1ChipOd.classList.toggle('hidden', !showOd);
      }

      let dTxt = '';
      let dCls = 'veh-f1-delta';
      if (raceSnap && raceSnap.total >= 2) {
        dTxt = raceSnap.pos === 1 ? 'P1 LEAD' : `+${Number(raceSnap.gapSec || 0).toFixed(2)}s`;
        dCls = raceSnap.pos === 1 ? 'veh-f1-delta leader' : 'veh-f1-delta behind';
      } else if (this._lastSoloF1Hud && typeof this._lastSoloF1Hud.deltaMs === 'number') {
        const sec = this._lastSoloF1Hud.deltaMs / 1000;
        dTxt = `${sec <= 0 ? '' : '+'}${sec.toFixed(2)}s`;
        dCls = sec <= 0 ? 'veh-f1-delta ahead' : 'veh-f1-delta behind';
      }
      if (this.f1DeltaVal) {
        if (dTxt) {
          if (vc.f1DeltaShown !== true) { vc.f1DeltaShown = true; this.f1DeltaVal.classList.remove('hidden'); }
          if (vc.f1DeltaCls !== dCls) { vc.f1DeltaCls = dCls; this.f1DeltaVal.className = dCls; }
        } else if (vc.f1DeltaShown !== false) {
          vc.f1DeltaShown = false;
          this.f1DeltaVal.classList.add('hidden');
        }
      }

      const nowMs = performance.now();
      if (nowMs - (vc.lastF1GaugeMs || 0) >= 66 || vc.isF1 !== true) {
        vc.lastF1GaugeMs = nowMs;
        if (this.f1KmhVal && vc.f1Kmh !== f1Kmh) {
          vc.f1Kmh = f1Kmh;
          this.f1KmhVal.textContent = f1Kmh;
        }
        if (this.f1RpmVal && vc.simRpm !== simRpm) {
          vc.simRpm = simRpm;
          this.f1RpmVal.textContent = `${simRpm.toLocaleString()} RPM`;
        }
        if (this.f1ErsVal && (vc.ersPct !== ersPct || vc.f1ErsState !== (bAct ? 'dep' : hAct ? 'harv' : 'idle'))) {
          vc.ersPct = ersPct;
          vc.f1ErsState = bAct ? 'dep' : hAct ? 'harv' : 'idle';
          this.f1ErsVal.textContent = bAct ? `DEPLOY ${ersPct}%` : hAct ? `HARVEST ${ersPct}%` : `ERS ${ersPct}%`;
        }
        if (this.f1ThrFill && vc.thrPct !== thrPct) {
          vc.thrPct = thrPct;
          this.f1ThrFill.style.height = `${thrPct}%`;
        }
        if (this.f1BrkFill && vc.brkPct !== brkPct) {
          vc.brkPct = brkPct;
          this.f1BrkFill.style.height = `${brkPct}%`;
        }
        if (this.f1GDot) {
          const gTr = `translate(calc(-50% + ${gxPx}px), calc(-50% + ${gyPx}px))`;
          if (vc.gTransform !== gTr) {
            vc.gTransform = gTr;
            this.f1GDot.style.transform = gTr;
          }
        }
        if (this.f1ArcRpm) {
          const rpmDash = (289.03 * (1 - rpmNorm)).toFixed(1);
          if (vc.rpmDash !== rpmDash) {
            vc.rpmDash = rpmDash;
            this.f1ArcRpm.style.strokeDashoffset = rpmDash;
          }
        }
        if (this.f1ArcErs) {
          const ersDash = (229.34 * (1 - ersPct / 100)).toFixed(1);
          if (vc.ersDash !== ersDash) {
            vc.ersDash = ersDash;
            this.f1ArcErs.style.strokeDashoffset = ersDash;
          }
        }
        if (this.f1DeltaVal && dTxt && vc.f1DeltaTxt !== dTxt) {
          vc.f1DeltaTxt = dTxt;
          this.f1DeltaVal.textContent = dTxt;
        }
      }
    }

    if (this.vehGearBadge) {
      if (vc.isF1 !== isF1) this.vehGearBadge.classList.toggle('hidden', true);
    }
    if (!isF1) {
      if (this.vehRpmWrap && vc.isF1 !== isF1) this.vehRpmWrap.classList.add('hidden');
      if (this.vehF1Delta && vc.deltaShown !== false) { vc.deltaShown = false; this.vehF1Delta.classList.add('hidden'); }
      const kmh = Math.round(Math.abs(vehicle.speed) * 3.6);
      if (vc.kmh !== kmh) {
        vc.kmh = kmh;
        this.vehSpeed.textContent = kmh;
        if (this.vehSpeedBar) {
          const topKmh = vehicle.type === 'fighter' ? 520 : (vehicle.type === 'plane' || vehicle.type === 'jet') ? 240 : vehicle.type === 'heli' ? 140 : vehicle.type === 'truck' ? 105 : vehicle.type === 'auto' ? 68 : vehicle.type === 'cycle' ? 35 : 160;
          const spPct = Math.min(100, Math.round((kmh / topKmh) * 100));
          if (vc.spPct !== spPct) {
            vc.spPct = spPct;
            this.vehSpeedBar.style.width = `${spPct}%`;
          }
        }
      }
    }
    const kmh = Math.round(Math.abs(vehicle.speed) * 3.6);
    if (this.vehBoostWrap) {
      if (vc.isF1 !== isF1) this.vehBoostWrap.classList.toggle('hidden', !isF1);
      if (isF1) {
        const pct = Math.max(0, Math.min(100, Math.round(vehicle.boostMeter ?? 100)));
        const bAct = !!(vehicle.isBoosting || vehicle.autoPopActiveTimer > 0);
        const hAct = !!(vehicle.isHarvesting && !bAct);
        if (this.vehBoostBar) {
          if (vc.boostPct !== pct) this.vehBoostBar.style.width = `${pct}%`;
          if (vc.bAct !== bAct) { vc.bAct = bAct; this.vehBoostBar.classList.toggle('active', bAct); }
          if (vc.hAct !== hAct) { vc.hAct = hAct; this.vehBoostBar.classList.toggle('harvest', hAct); }
        }
        if (this.vehBoostPct && vc.boostPct !== pct) this.vehBoostPct.textContent = `${pct}%`;
        vc.boostPct = pct;

        const showDrs = !!vehicle.drsOpen;
        const showSlip = !!vehicle.slipstreaming;
        const showHarvest = hAct;
        const showOd = kmh >= 340 || !!vehicle.isBoosting;
        const odText = kmh >= 460 ? '⚡ 500 KM/H PEAK!' : '500 KM/H OVERDRIVE';
        if (this.vehOdWrap && (vc.showDrs !== showDrs || vc.showSlip !== showSlip || vc.showHarvest !== showHarvest || vc.showOd !== showOd)) {
          this.vehOdWrap.classList.toggle('hidden', !showDrs && !showSlip && !showHarvest && !showOd);
        }
        if (this.vehChipDrs && vc.showDrs !== showDrs) this.vehChipDrs.classList.toggle('hidden', !showDrs);
        if (this.vehChipSlip && vc.showSlip !== showSlip) this.vehChipSlip.classList.toggle('hidden', !showSlip);
        if (this.vehChipHarvest && vc.showHarvest !== showHarvest) this.vehChipHarvest.classList.toggle('hidden', !showHarvest);
        if (this.vehChipOd) {
          if (vc.showOd !== showOd) this.vehChipOd.classList.toggle('hidden', !showOd);
          if (vc.odText !== odText) { vc.odText = odText; this.vehChipOd.textContent = odText; }
        }
        vc.showDrs = showDrs;
        vc.showSlip = showSlip;
        vc.showHarvest = showHarvest;
        vc.showOd = showOd;
      }
    }
    vc.isF1 = isF1;

    const isAir = vehicle.type === 'heli' || vehicle.type === 'plane' || vehicle.type === 'jet' || vehicle.type === 'fighter' || vehicle.type === 'flight';
    if (vc.isAir !== isAir) { vc.isAir = isAir; this.vehAltWrap.classList.toggle('hidden', !isAir); }

    let hintStr = '';
    if (vehicle.type === 'train') {
      const rem = vehicle.dwellRemaining > 0 ? ` • Departs ${Math.floor(vehicle.dwellRemaining / 60)}:${String(Math.ceil(vehicle.dwellRemaining % 60)).padStart(2, '0')}` : '';
      const camLbl = vehicle.camMode && vehicle.camMode !== 'interior' ? ` • CAM: ${vehicle.camMode.toUpperCase()}` : '';
      hintStr = vehicle.seated
        ? `TRAIN SEAT (${vehicle.station || 'LOOP LINE'}${rem}${camLbl}): Drag Mouse 360° • [V] Window / Roof / Exterior • [E / WASD] Stand • [H] Horn • [F] Exit`
        : `TRAIN (${vehicle.station || 'LOOP LINE'}${rem}${camLbl}): [WASD] Walk • [V] Window / Roof / Exterior • [E] Sit • [SPACE] Jump • [H] Horn • [F] Exit`;
    } else if (vehicle.type === 'flight') {
      const altVal = Math.max(0, Math.round(vehicle.alt || 0));
      if (vc.altVal !== altVal) { vc.altVal = altVal; this.vehAlt.textContent = altVal; }
      const rem = vehicle.dwellRemaining > 0 ? ` • Departs 0:${String(Math.ceil(vehicle.dwellRemaining)).padStart(2, '0')}` : '';
      const phaseTxt = vehicle.phase === 'parked' ? `GATE BOARDING${rem}` : (vehicle.phase || 'IN FLIGHT').replace('_', ' ').toUpperCase();
      hintStr = vehicle.seated
        ? `SEAT ${vehicle.seatCode || ''} (${phaseTxt}): Drag Mouse Look 360° • [V] Window / Tail-Fin / Exterior • [E / WASD] Stand • [F] Exit`
        : `CABIN (${phaseTxt}): [WASD] Walk • Drag Mouse / Scroll Look Out • [V] Tail-Fin / Exterior • [E] Sit • [F] Exit`;
    } else if (isAir) {
      const altVal = Math.max(0, Math.round(vehicle.group.position.y));
      if (vc.altVal !== altVal) { vc.altVal = altVal; this.vehAlt.textContent = altVal; }
      hintStr = vehicle.type === 'heli'
        ? 'HELI: [E / SPACE] Fly Up  •  [Q / C] Descend  •  [WASD] Fly  •  [V] Cockpit Cam  •  [F] Exit'
        : vehicle.type === 'fighter'
        ? 'FIGHTER: [W / E] Climb  •  [Q / C] Dive  •  [A / D] Roll  •  [SHIFT] Afterburner  •  [SPACE / LMB] Cannon  •  [X / RMB] Missile  •  [V] Cam  •  [F] Exit'
        : `${vehicle.type === 'jet' ? 'EXEC JET' : 'PLANE'}: [E / W] Takeoff & Fly Up  •  [Q / C] Nose Down  •  [V] Cockpit Cam  •  [F] Exit`;
    } else if (vehicle.type === 'boat') {
      hintStr = 'BOAT: [W / S] Throttle  •  [A / D] Steer  •  [SPACE] Brake  •  [F] Exit / Dive';
    } else if (vehicle.type === 'truck') {
      hintStr = 'TRUCK: [WASD] Drive  •  [SPACE] Air Brake  •  [H] Highway Air Horn  •  [F] Exit';
    } else if (vehicle.type === 'auto') {
      hintStr = 'AUTO RICKSHAW: [WASD] Drive  •  [SPACE] Brake  •  [H] Klaxon Horn  •  [F] Exit';
    } else if (vehicle.type === 'f1') {
      hintStr = '[WASD] Drive  •  [W + E] 500km/h Overdrive  •  [C] Chase / Wide / T-Cam  •  [SPACE] Brake  •  [F] Exit';
    } else {
      hintStr = '[WASD] Drive  •  [SPACE] Brake  •  [H] Horn / Siren  •  [F] Exit';
    }
    if (vc.hintText !== hintStr) { vc.hintText = hintStr; this.vehicleHint.textContent = hintStr; }

    const maxHp = Math.max(1, vehicle.maxHp || 150);
    const hpPct = Math.round(Math.max(0, Math.min(100, (vehicle.hp / maxHp) * 100)));
    const justHit = Boolean(vehicle._lastHitFlashAtMs && (performance.now() - vehicle._lastHitFlashAtMs < 260));
    if (vc.hpPct !== hpPct) {
      vc.hpPct = hpPct;
      this.vehHpFill.style.width = `${hpPct}%`;
      const hpCol = hpPct > 45 ? '#5ca96c' : hpPct > 22 ? '#f59e0b' : '#d9483b';
      if (vc.hpCol !== hpCol) { vc.hpCol = hpCol; this.vehHpFill.style.background = hpCol; }
    }
    if (vc.justHit !== justHit) {
      vc.justHit = justHit;
      this.vehHpFill.classList.toggle('hit-flash', justHit);
    }
  }

  updateSpeedStreaks(dt, kmh, isBoosting = false, show = false, steer = 0) {
    if (!this.speedLinesCanvas || !this.slCtx) return;
    // Invisible < 65 km/h, alive 110-300 km/h, fierce radial tunnel rush 340-500 km/h
    const speedRatio = kmh < 65 ? 0 : Math.min(1, Math.pow((kmh - 65) / 415, 0.90));
    const intensity = Math.min(1, speedRatio + (isBoosting && kmh > 45 ? 0.24 : 0));
    if (!show || intensity <= 0.015) {
      if (this._slVisible) {
        this._slVisible = false;
        this.slCtx.clearRect(0, 0, this.speedLinesCanvas.width, this.speedLinesCanvas.height);
        this.speedLinesCanvas.classList.add('hidden');
      }
      return;
    }
    if (!this._slVisible) {
      this._slVisible = true;
      this.speedLinesCanvas.classList.remove('hidden');
    }
    const cw = this.speedLinesCanvas.clientWidth || window.innerWidth || 1280;
    const ch = this.speedLinesCanvas.clientHeight || window.innerHeight || 720;
    if (this.speedLinesCanvas.width !== cw || this.speedLinesCanvas.height !== ch) {
      this.speedLinesCanvas.width = cw;
      this.speedLinesCanvas.height = ch;
    }
    const ctx = this.slCtx;
    ctx.clearRect(0, 0, cw, ch);

    // Subtle steering-shifted vanishing point while keeping center ~56% crystal clear
    this._slSteerSmooth += (steer - this._slSteerSmooth) * Math.min(1, dt * 8);
    const vx = cw * (0.5 + this._slSteerSmooth * 0.065);
    const vy = ch * 0.48;
    const innerMin = Math.min(cw, ch) * 0.35;
    const outerMax = Math.hypot(cw * 0.5, ch * 0.5) * 1.06;
    const span = Math.max(40, outerMax - innerMin);
    ctx.lineCap = 'round';
    const rgbBase = isBoosting ? '148, 238, 255' : '240, 247, 255';
    const rgbTip = isBoosting ? '210, 250, 255' : '255, 255, 255';

    for (let i = 0; i < this._speedStreaks.length; i++) {
      const s = this._speedStreaks[i];
      s.phase = (s.phase + dt * s.speed * (0.62 + intensity * 1.55)) % 1;
      const layerOffset = s.layer * 0.045;
      const r0 = innerMin * (1 + layerOffset) + s.phase * span * (0.62 + s.layer * 0.08);
      const len = (22 + intensity * 112) * s.lenScale * (0.35 + s.phase * 0.92);
      const r1 = r0 + len;
      const cosA = Math.cos(s.angle);
      const sinA = Math.sin(s.angle);
      const alpha = intensity * s.alphaMul * (isBoosting ? 0.34 : 0.22) * Math.sin(s.phase * Math.PI);
      if (alpha <= 0.01) continue;

      const x0 = vx + cosA * r0;
      const y0 = vy + sinA * r0;
      const x1 = vx + cosA * r1;
      const y1 = vy + sinA * r1;
      const grad = ctx.createLinearGradient(x0, y0, x1, y1);
      grad.addColorStop(0.0, `rgba(${rgbBase}, 0)`);
      grad.addColorStop(0.35, `rgba(${rgbBase}, ${(alpha * 0.65).toFixed(3)})`);
      grad.addColorStop(0.85, `rgba(${rgbTip}, ${alpha.toFixed(3)})`);
      grad.addColorStop(1.0, `rgba(${rgbTip}, 0)`);
      ctx.strokeStyle = grad;
      ctx.lineWidth = s.width * (0.85 + intensity * 0.35);
      ctx.beginPath();
      ctx.moveTo(x0, y0);
      ctx.lineTo(x1, y1);
      ctx.stroke();
    }
  }

  setAmusementRideCallbacks({ onCam, onCenter, onExit } = {}) {
    this._onRideCamSelect = onCam || null;
    this._onRideCenter = onCenter || null;
    this._onRideExit = onExit || null;
  }

  updateAmusementRideHUD(rideState, camMode = 'chase', rideInfo = null) {
    if (!this.rideCamBar) return;
    if (!rideState) {
      this.rideCamBar.classList.add('hidden');
      return;
    }
    this.rideCamBar.classList.remove('hidden');
    if (this.rideCamTitle) {
      if (rideState.type === 'coaster' && rideInfo) {
        if (rideInfo.mode === 'BOARDING') {
          this.rideCamTitle.textContent = `🐉 BOARDING ${rideInfo.stationTimer}s • 5 ROUNDS • DRAG 360°`;
        } else if (rideInfo.mode === 'RIDING') {
          const curR = Math.min(rideInfo.roundsTarget || 5, (rideInfo.roundsDone || 0) + 1);
          this.rideCamTitle.textContent = `🐉 ROUND ${curR} / ${rideInfo.roundsTarget || 5} • 🔒 DRAG 360°`;
        } else if (rideInfo.mode === 'FINISHED') {
          this.rideCamTitle.textContent = '🎉 5 ROUNDS COMPLETE • STATION STOP';
        } else {
          this.rideCamTitle.textContent = '🐉 DRAGON COASTER • DRAG 360°';
        }
      } else {
        const names = {
          coaster: '🐉 DRAGON COASTER',
          ferris: '🎡 CHANDIL EYE 360°',
          pirate: '🚢 PIRATE SHIP',
          drop_tower: '⬇️ FREEFALL TOWER',
          carousel: '🎠 ROYAL CAROUSEL',
          swinger: '🌪️ WAVE SWINGER',
          bumper_car: '🚗 BUMPER CAR',
          ranger_360: '🛸 360° SKY SCREAMER',
        };
        this.rideCamTitle.textContent = `${names[rideState.type] || '🎢 360° RIDE'} • DRAG 360°`;
      }
    }
    if (this.btnRideExit) {
      if (rideState.type === 'coaster' && rideInfo?.exitLocked) {
        this.btnRideExit.textContent = rideInfo.mode === 'BOARDING'
          ? `🔒 Wait ${rideInfo.stationTimer}s`
          : `🔒 Locked (R${Math.min(5, (rideInfo.roundsDone || 0) + 1)}/5)`;
      } else {
        this.btnRideExit.textContent = 'Exit [F]';
      }
    }
    this.rideCamBar.querySelectorAll('.rc-btn[data-rcam]').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.rcam === camMode);
    });
  }

  setInteractPrompt(show, label = '', key = 'E') {
    this.interactPrompt.classList.toggle('hidden', !show);
    this.interactPrompt.classList.toggle('above-dlg', this.isDialogueOpen());
    if (show) {
      this.interactKey.textContent = key;
      this.interactLabel.textContent = label;
    }
  }

  updateStealth(active, noise, alert, statusMsg) {
    this.stealthPanel.classList.toggle('hidden', !active);
    if (!active) return;
    this.noiseFill.style.width = `${Math.min(100, noise)}%`;
    this.alertFill.style.width = `${Math.min(100, alert)}%`;
    if (statusMsg) this.stealthStatus.textContent = statusMsg;
  }

  showDialogue(speaker, text, options = [], npcCtx = null, passiveVoice = false) {
    clearTimeout(this._passiveDlgTimer);
    this.dialogueBox.classList.remove('hidden');
    if (this.interactPrompt) this.interactPrompt.classList.add('above-dlg');
    this.dlgSpeaker.textContent = speaker;
    this.dlgText.textContent = text;
    this.activeDialogueNpc = npcCtx;
    if (this.dlgMood) {
      this.dlgMood.textContent = npcCtx?.moodLabel || '🙂 CALM';
    }
    if (this.dlgTypeToggle) this.dlgTypeToggle.classList.toggle('hidden', !npcCtx);
    if (this.dlgVoiceBar) {
      this.dlgVoiceBar.classList.add('hidden');
      if (this.dlgInput && !passiveVoice) this.dlgInput.value = '';
    }
    this.dlgActions.innerHTML = '';
    options.forEach((opt) => {
      const btn = document.createElement('button');
      btn.className = 'dlg-btn';
      btn.textContent = opt.label;
      btn.onclick = () => {
        if (opt.close !== false) this.hideDialogue();
        if (opt.onClick) opt.onClick();
      };
      this.dlgActions.appendChild(btn);
    });
    if (options.length === 0) {
      const closeBtn = document.createElement('button');
      closeBtn.className = 'dlg-btn';
      closeBtn.textContent = 'Close [ESC]';
      closeBtn.onclick = () => this.hideDialogue();
      this.dlgActions.appendChild(closeBtn);
    }
    if (passiveVoice) {
      this._passiveDlgTimer = setTimeout(() => {
        const activeIn = typeof document !== 'undefined' ? document.activeElement : null;
        if (this.activeDialogueNpc === npcCtx && activeIn !== this.dlgInput) {
          this.hideDialogue();
        }
      }, 6800);
    }
  }

  setPartnerFollowUI() {}

  setWaypointStatus(zone, playerPos = null) {
    if (!zone) {
      this.waypointPos = null;
      this.waypointName = '';
      this.waypointRadius = 12;
      if (this.worldMapStatus) this.worldMapStatus.textContent = 'No active GPS waypoint. Select a location or click map!';
      if (this.minimapWpDist) this.minimapWpDist.classList.add('hidden');
      return;
    }
    this.waypointName = zone.name || 'GPS Pin';
    this.waypointRadius = Math.max(10, zone.radius || 12);
    if (this.worldMapStatus) {
      const d = playerPos ? ` • ${Math.round(Math.hypot(zone.pos.x - playerPos.x, zone.pos.z - playerPos.z))}m away` : '';
      this.worldMapStatus.textContent = `📍 GPS Target: ${this.waypointName}${d}`;
    }
  }

  setDialogueMood(moodLabel) {
    if (this.dlgMood && moodLabel) this.dlgMood.textContent = moodLabel;
  }

  hideDialogue() {
    clearTimeout(this._passiveDlgTimer);
    this.dialogueBox.classList.add('hidden');
    if (this.interactPrompt) this.interactPrompt.classList.remove('above-dlg');
    this.activeDialogueNpc = null;
  }

  isCanteenOpen() {
    return this.canteenModal ? !this.canteenModal.classList.contains('hidden') : false;
  }

  openCanteenMenu(items, onOrder, title = 'S.S. +2 College Canteen Menu', subtitle = 'Order fresh snacks & meals! Restores HP & stamina.') {
    if (!this.canteenModal || !this.canteenList) return;
    const headSpan = typeof this.canteenModal.querySelector === 'function'
      ? this.canteenModal.querySelector('.modal-head span')
      : null;
    const subP = typeof this.canteenModal.querySelector === 'function'
      ? this.canteenModal.querySelector('.modal-sub')
      : null;
    if (headSpan) headSpan.textContent = title;
    if (subP) subP.textContent = subtitle;
    this.canteenList.innerHTML = '';
    for (const item of items) {
      const btn = document.createElement('button');
      btn.className = 'canteen-item';
      btn.innerHTML = `<span>${item.name} <small style="color:#65c97a;">(+${item.hp} HP)</small></span><strong style="color:#d6a44e;">₹${item.price}</strong>`;
      btn.onclick = () => {
        if (onOrder) onOrder(item);
      };
      this.canteenList.appendChild(btn);
    }
    this.canteenModal.classList.remove('hidden');
  }

  closeCanteenMenu() {
    if (this.canteenModal) this.canteenModal.classList.add('hidden');
  }

  isDJMenuOpen() {
    return this.djMenuModal ? !this.djMenuModal.classList.contains('hidden') : false;
  }

  openDJMenu(tracks = [], activeIndex = 0, onSelect = null, onClose = null, opts = {}) {
    if (!this.djMenuModal || !this.djPlaylistEl) return;
    const headSpan = typeof this.djMenuModal.querySelector === 'function'
      ? this.djMenuModal.querySelector('.modal-head span')
      : null;
    const subP = typeof this.djMenuModal.querySelector === 'function'
      ? this.djMenuModal.querySelector('.modal-sub')
      : null;
    const doneBtn = document.getElementById('dj-menu-done');
    if (headSpan) headSpan.textContent = opts.header || '🎧 DJ KABIR • CLUB CHANDIL PLAYLIST';
    if (subP) subP.textContent = opts.subtitle || 'Sequential auto-loop (1 → 5) chal raha hai. Apni pasand ke kisi bhi gaane par click karein:';
    if (doneBtn) doneBtn.textContent = opts.doneLabel || 'Back to Dance Floor [ESC]';
    this._djTracksRef = tracks;
    this._onDJMenuSelect = onSelect;
    this._onDJMenuClose = onClose;
    this.djPlaylistEl.innerHTML = '';

    tracks.forEach((tr, idx) => {
      const btn = document.createElement('button');
      btn.className = `dj-track-item${idx === activeIndex ? ' active' : ''}`;
      btn.dataset.trackIndex = String(idx);

      const left = document.createElement('span');
      left.style.cssText = 'display:flex;flex-direction:column;gap:2px;';
      const titleLine = document.createElement('strong');
      titleLine.style.color = '#ffffff';
      titleLine.textContent = `${tr.number}. ${tr.title}`;
      const subLine = document.createElement('span');
      subLine.style.cssText = 'display:flex;align-items:center;gap:6px;font-size:11px;color:#aeb7c4;';
      const tag = document.createElement('span');
      tag.className = 'dj-track-tag';
      tag.textContent = tr.tag || 'DJ';
      const dur = document.createElement('span');
      dur.textContent = tr.durationLabel || '';
      subLine.append(tag, dur);
      left.append(titleLine, subLine);

      const badge = document.createElement('span');
      badge.className = 'dj-play-badge';
      badge.style.cssText = idx === activeIndex
        ? 'color:#49f3ff;font-weight:800;font-size:11px;white-space:nowrap;'
        : 'color:#c4cad4;font-weight:700;font-size:11px;white-space:nowrap;';
      badge.textContent = idx === activeIndex ? '▶ PLAYING' : 'Play ♪';

      btn.append(left, badge);
      btn.onclick = () => {
        if (this._onDJMenuSelect) this._onDJMenuSelect(tr, idx);
        this.updateDJMenuActive(idx, this._djTracksRef);
      };
      this.djPlaylistEl.appendChild(btn);
    });

    this.updateDJMenuActive(activeIndex, tracks);
    this.djMenuModal.classList.remove('hidden');
  }

  updateDJMenuActive(activeIndex = 0, tracks = this._djTracksRef) {
    const tr = (tracks || [])[activeIndex];
    if (this.djNowPlayingEl && tr) {
      this.djNowPlayingEl.textContent = `▶ Now Playing: #${tr.number} ${tr.title} (${tr.durationLabel || ''})`;
    }
    if (!this.djPlaylistEl) return;
    const buttons = this.djPlaylistEl.querySelectorAll('.dj-track-item');
    buttons.forEach((btn, idx) => {
      const active = idx === activeIndex;
      btn.classList.toggle('active', active);
      const badge = btn.querySelector('.dj-play-badge');
      if (badge) {
        badge.textContent = active ? '▶ PLAYING' : 'Play ♪';
        badge.style.color = active ? '#49f3ff' : '#c4cad4';
      }
    });
  }

  closeDJMenu(byUser = false) {
    if (this.djMenuModal) this.djMenuModal.classList.add('hidden');
    if (byUser && typeof this._onDJMenuClose === 'function') {
      this._onDJMenuClose();
    }
  }

  isDialogueOpen() {
    return !this.dialogueBox.classList.contains('hidden');
  }

  togglePhone(force) {
    const show = force !== undefined ? force : this.phoneModal.classList.contains('hidden');
    this.phoneModal.classList.toggle('hidden', !show);
    return show;
  }

  isPhoneOpen() {
    return !this.phoneModal.classList.contains('hidden');
  }

  isWorldMapOpen() {
    return this.worldMapModal ? !this.worldMapModal.classList.contains('hidden') : false;
  }

  toggleWorldMap(force) {
    if (!this.worldMapModal) return false;
    const show = force !== undefined ? force : this.worldMapModal.classList.contains('hidden');
    if (show) this.toggleRomanceMenu(false);
    this.worldMapModal.classList.toggle('hidden', !show);
    if (show && this._lastWorldMapState) {
      this.drawWorldMap(this._lastWorldMapState);
    }
    return show;
  }

  setWaypointCallback(cb) {
    this._onWaypointSelect = typeof cb === 'function' ? cb : null;
  }

  _handleWorldMapClick(ev) {
    if (!this.worldMapCanvas || !this._lastWorldMapState) return;
    const rect = this.worldMapCanvas.getBoundingClientRect();
    const px = ((ev.clientX - rect.left) / Math.max(1, rect.width)) * this.worldMapCanvas.width;
    const py = ((ev.clientY - rect.top) / Math.max(1, rect.height)) * this.worldMapCanvas.height;
    const { cx, cy, scale, centerX, centerZ } = this._getWorldMapTransform(this.worldMapCanvas.width, this.worldMapCanvas.height);
    const wx = Math.round(centerX + (px - cx) / scale);
    const wz = Math.round(centerZ + (py - cy) / scale);
    if (typeof this._onWaypointSelect === 'function') {
      this._onWaypointSelect({ name: `Custom GPS Pin (${wx}, ${wz})`, pos: { x: wx, y: 0, z: wz } }, 'Pin dropped');
    }
    if (this.worldMapStatus && this._lastWorldMapState.playerPos) {
      const dist = Math.round(Math.hypot(wx - this._lastWorldMapState.playerPos.x, wz - this._lastWorldMapState.playerPos.z));
      this.worldMapStatus.textContent = `📍 GPS Target: Custom (${wx}, ${wz}) • ${dist}m away`;
    }
    this.drawWorldMap(this._lastWorldMapState);
  }

  _getWorldMapTransform(W, H) {
    const worldSpanX = 1300; // -705 .. +595
    const worldSpanZ = 1200; // -695 .. +505
    const scale = Math.min(W / worldSpanX, H / worldSpanZ);
    return { cx: W / 2, cy: H / 2, scale, centerX: -55, centerZ: -95 };
  }

  _ensureStaticMapCache(ctx, trainSys) {
    if (typeof ctx?.drawImage !== 'function' || typeof document?.createElement !== 'function') return null;
    const hasTrack = !!(trainSys?.trackPoints2D?.length > 4);
    if (this._staticMapCache && (this._staticMapHasTrack || !hasTrack)) return this._staticMapCache;
    const cw = 520;
    const ch = 500;
    const canvas = document.createElement('canvas');
    canvas.width = cw;
    canvas.height = ch;
    const sctx = canvas.getContext('2d');
    if (!sctx || typeof sctx.fillRect !== 'function') return null;
    const cScale = 0.36;
    const minX = -710;
    const minZ = -780;
    const sx = (wx) => (wx - minX) * cScale;
    const sz = (wz) => (wz - minZ) * cScale;
    sctx.fillStyle = '#121b14';
    sctx.fillRect(0, 0, cw, ch);
    this._renderStaticGeography(sctx, sx, sz, cScale, trainSys);
    this._staticMapCache = { canvas, minX, minZ, scale: cScale };
    this._staticMapHasTrack = hasTrack;
    return this._staticMapCache;
  }

  _renderStaticGeography(ctx, sx, sz, scale, trainSys = null) {
    const drawRect = (wx, wz, ww, wd, color) => {
      ctx.fillStyle = color;
      ctx.fillRect(sx(wx) - (ww * scale) / 2, sz(wz) - (wd * scale) / 2, ww * scale, wd * scale);
    };
    const drawCircle = (wx, wz, r, fill, stroke = null, lw = 1) => {
      ctx.beginPath();
      ctx.arc(sx(wx), sz(wz), Math.max(1.2, r * scale), 0, Math.PI * 2);
      if (fill) { ctx.fillStyle = fill; ctx.fill(); }
      if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lw; ctx.stroke(); }
    };

    // 1. Dalma / Chandil Hills Layered Topographic Contours
    const hillContours = [
      [-280, -300, 155], [-280, -300, 115], [-280, -300, 72],
      [285, -295, 165], [285, -295, 120], [285, -295, 76],
      [-295, -145, 92], [-295, -145, 56],
      [245, -165, 84], [245, -165, 50],
    ];
    for (let i = 0; i < hillContours.length; i++) {
      const [hx, hz, hr] = hillContours[i];
      const tier = i % 3;
      drawCircle(hx, hz, hr, tier === 0 ? '#18241b' : tier === 1 ? '#1e2e22' : '#25392a', 'rgba(130, 172, 126, 0.16)', 0.9);
    }

    // 2. Bathymetric Blue Chandil Dam Reservoir, Spillway Basin & Flowing Subarnarekha River
    drawRect(0, -492, 1220, 540, '#0c4e8f');
    drawRect(-18.5, -432, 493, 424, '#0e5ca8');
    drawRect(-18.5, -238, 488, 36, '#1b79cf'); // Shallow shoreline shelf
    drawRect(-24, -176, 198, 48, '#1b7ad0');
    drawRect(-24, -184, 176, 22, '#3ba1ee'); // Spillway whitewater eddy
    drawRect(-94, 178, 22, 685, '#1974c7'); // Subarnarekha River bank channel
    drawRect(-94, 178, 13, 685, '#298ee2'); // Center stream

    // Chandil Dam Wall, Left/Right Retaining Wing Walls, 10 Spillway Sluice Gate Bays & Boat Marina
    drawRect(-219.5, -220.75, 113, 12.5, '#6e7680');
    drawRect(-268, -255, 16, 62, '#6e7680');
    drawRect(200.5, -220.75, 75, 12.5, '#6e7680');
    drawRect(230, -253, 16, 58, '#6e7680');
    drawRect(0, -210, 336, 24, '#6e7680');
    drawRect(0, -210, 332, 14, '#8e96a0');
    for (let g = -72; g <= 72; g += 16) {
      drawRect(g, -203, 5, 10, '#c8d2dc');
    }
    drawRect(-138, -233, 28, 22, '#8b6342');
    drawRect(-138, -236, 20, 8, '#b88b5a');

    // 3. Multi-Layer Tarmac Highways & Curved Mountain Ghat Approaches
    const straightRoads = [
      [50, -111, 460, 12],
      [-35, 0, 690, 14],
      [-12, 140, 584, 12],
      [-11, 260, 586, 14],
      [-9, 340, 742, 14],
      [0, 14.5, 14, 251],
      [0, 149, 14, 8],
      [0, 327.5, 14, 135],
      [-180, 114.5, 12, 451],
      [-304, 170, 13, 340],
      [-380, 114.5, 13, 451],
      [180, 148.5, 12, 519],
      [280, 100, 13, 480],
      [0, -205, 330, 12],
    ];

    const traceGhats = () => {
      ctx.beginPath();
      ctx.moveTo(sx(-186), sz(-111));
      ctx.lineTo(sx(-208), sz(-111.5));
      ctx.quadraticCurveTo(sx(-255), sz(-115), sx(-276), sz(-148));
      ctx.quadraticCurveTo(sx(-268), sz(-194), sx(-214), sz(-205));
      ctx.lineTo(sx(-165), sz(-205));
      ctx.moveTo(sx(165), sz(-205));
      ctx.quadraticCurveTo(sx(280), sz(-205), sx(280), sz(-140));
    };

    for (const [wx, wz, ww, wd] of straightRoads) drawRect(wx, wz, ww + 5.5, wd + 5.5, '#0b0e12');
    for (const [wx, wz, ww, wd] of straightRoads) drawRect(wx, wz, ww + 3.2, wd + 3.2, '#4e5662');
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = '#4e5662';
    ctx.lineWidth = Math.max(3, 15 * scale);
    traceGhats();
    ctx.stroke();

    for (const [wx, wz, ww, wd] of straightRoads) drawRect(wx, wz, ww, wd, '#262b33');
    ctx.strokeStyle = '#262b33';
    ctx.lineWidth = Math.max(2, 11 * scale);
    traceGhats();
    ctx.stroke();

    // F1-Style Perimeter Mountain Highway Loop + West Y-Junction + East Dam Connector
    const traceF1Loop = () => {
      ctx.beginPath();
      ctx.moveTo(sx(-635), sz(-310));
      ctx.lineTo(sx(-635), sz(-470));
      ctx.quadraticCurveTo(sx(-635), sz(-655), sx(-470), sz(-675));
      ctx.lineTo(sx(255), sz(-675));
      ctx.quadraticCurveTo(sx(520), sz(-675), sx(520), sz(-500));
      ctx.lineTo(sx(520), sz(330));
      ctx.quadraticCurveTo(sx(520), sz(465), sx(310), sz(465));
      ctx.lineTo(sx(-545), sz(465));
      ctx.quadraticCurveTo(sx(-635), sz(465), sx(-635), sz(355));
      ctx.closePath();
    };
    ctx.strokeStyle = '#4e5662';
    ctx.lineWidth = Math.max(4, 24 * scale);
    traceF1Loop();
    ctx.stroke();
    ctx.strokeStyle = '#232830';
    ctx.lineWidth = Math.max(3, 20 * scale);
    traceF1Loop();
    ctx.stroke();
    ctx.strokeStyle = 'rgba(239, 68, 68, 0.72)';
    ctx.lineWidth = Math.max(1, 2.2 * scale);
    ctx.setLineDash([4, 4]);
    traceF1Loop();
    ctx.stroke();
    ctx.setLineDash([]);

    // West Dam Y-Junction & East Dam Loop Connector
    ctx.strokeStyle = '#262b33';
    ctx.lineWidth = Math.max(2.5, 15 * scale);
    ctx.beginPath();
    ctx.moveTo(sx(-264), sz(-189));
    ctx.quadraticCurveTo(sx(-445), sz(-250), sx(-635), sz(-310));
    ctx.moveTo(sx(280), sz(-140));
    ctx.quadraticCurveTo(sx(405), sz(-230), sx(520), sz(-310));
    ctx.stroke();

    // 4 Mountain Highway Tunnels & Start/Finish Gantry
    drawRect(-286, -675, 108, 25, '#f59e0b');
    drawRect(195, -675, 114, 25, '#f59e0b');
    drawRect(520, 95, 25, 114, '#f59e0b');
    drawRect(-69, 465, 114, 25, '#f59e0b');
    drawRect(520, -160, 26, 6, '#ef4444');

    // Alternating Red/White F1 Chicanes across East, South, West & North straights
    const drawChicaneBar = (wx, wz, ww, vertical = false) => {
      if (vertical) {
        drawRect(wx, wz, 3.2, ww, '#f8fafc');
        drawRect(wx, wz - ww * 0.25, 3.2, ww * 0.45, '#ef4444');
      } else {
        drawRect(wx, wz, ww, 3.2, '#f8fafc');
        drawRect(wx - ww * 0.25, wz, ww * 0.45, 3.2, '#ef4444');
      }
    };
    drawChicaneBar(515.25, -44, 12.5);
    drawChicaneBar(524.75, -10, 12.5);
    drawChicaneBar(-355, 469.5, 12.5, true);
    drawChicaneBar(-395, 458.5, 12.5, true);
    drawChicaneBar(-639.95, 10, 12.5);
    drawChicaneBar(-630.45, -24, 12.5);
    drawChicaneBar(-639.85, -58, 12.5);
    drawChicaneBar(18, -682.5, 12.5, true);
    drawChicaneBar(56, -671.5, 12.5, true);

    // Concrete Subarnarekha Overbridges
    for (const bz of [-111, 0, 140, 260, 340]) {
      drawRect(-94, bz, 56, 16, '#7a838e');
      drawRect(-94, bz, 54, 11.5, '#343942');
    }

    // Center Highway Lane Stripes & Roundabouts
    ctx.strokeStyle = 'rgba(235, 198, 92, 0.55)';
    ctx.lineWidth = Math.max(0.7, 1.2 * scale * 2.5);
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.moveTo(sx(-375), sz(0)); ctx.lineTo(sx(305), sz(0));
    ctx.moveTo(sx(-175), sz(-111)); ctx.lineTo(sx(275), sz(-111));
    ctx.moveTo(sx(0), sz(-106)); ctx.lineTo(sx(0), sz(136));
    ctx.moveTo(sx(-180), sz(-106)); ctx.lineTo(sx(-180), sz(336));
    ctx.moveTo(sx(280), sz(-136)); ctx.lineTo(sx(280), sz(336));
    ctx.stroke();
    ctx.setLineDash([]);

    for (const [jx, jz] of [[-180, -111], [-180, 0], [0, 0], [180, 0], [280, 0], [0, 140], [280, -140]]) {
      drawCircle(jx, jz, 8.5, '#2b313a', '#e4b85a', 1.1);
    }

    // 4. Circular 4-Track City Railway Corridor, Stations & Live Moving Trains
    if (trainSys && trainSys.trackPoints2D && trainSys.trackPoints2D.length > 4) {
      ctx.strokeStyle = '#625341';
      ctx.lineWidth = Math.max(3, 18 * scale);
      ctx.beginPath();
      trainSys.trackPoints2D.forEach(([tx, tz], i) => {
        if (i === 0) ctx.moveTo(sx(tx), sz(tz));
        else ctx.lineTo(sx(tx), sz(tz));
      });
      ctx.closePath();
      ctx.stroke();

      ctx.strokeStyle = '#d5dfe8';
      ctx.lineWidth = 1.1;
      ctx.setLineDash([2.5, 2.5]);
      ctx.stroke();
      ctx.setLineDash([]);
    } else {
      drawRect(-348, 65, 8, 520, '#5a4e3e');
    }
    for (const [rx, rz] of [[-352.65, 0], [-352.65, 340], [0, -96.65], [180, -96.65], [280, -96.65], [0, 376.65], [180, 376.65]]) {
      drawRect(rx, rz, 14, 14, '#c29225');
    }
    // Elevated Chandil Dam Rail Viaduct Pull cleanly crossing OVER Western Lake Road (-180, -96.65)
    drawRect(-182, -96.65, 86, 17.5, '#0b0e12');
    drawRect(-182, -96.65, 84, 14.5, '#8f9aa6');
    drawRect(-182, -96.65, 84, 10.5, '#59616b');
    drawRect(-46, -84.95, 66, 11, '#2b6cb0');
    drawRect(-46, -104.35, 66, 3.1, '#3b82f6');
    drawRect(-338.75, 110, 15, 96, '#b8761c');
    drawRect(-364.45, 110, 11, 94, '#d97706');
    drawRect(445.4, 205, 9.8, 94, '#15803d');
    drawRect(468.8, 205, 11.4, 94, '#22c55e');

    // 5. National Airports (Runways + Threshold Markings + Terminals)
    drawRect(362, 90, 54, 304, '#4e545e');
    drawRect(408, 90, 38, 312, '#1f2329');
    drawRect(408, 90, 2.2, 286, '#cfd6df');
    drawRect(316, 54, 40, 116, '#8a94a0');
    drawRect(-468, 90, 54, 304, '#4e545e');
    drawRect(-514, 90, 38, 312, '#1f2329');
    drawRect(-514, 90, 2.2, 286, '#cfd6df');
    drawRect(-420, 54, 40, 116, '#8a94a0');
    drawRect(-393.5, 54, 15, 144, '#2c3037');
    drawRect(-322.4, 110, 18.2, 72, '#9e7d47');

    // 6. Architectural Landmarks (Houses, School, Ram Mandir, Club VIP, OYO, Police)
    drawRect(-65, -30, 16, 12, '#9c8b74');
    drawRect(-67, -14, 12, 8, '#c27a34');
    drawRect(75, -36, 18, 16, '#aba090');
    drawRect(0, 200, 148, 96, '#505752');
    drawRect(0, 171, 72, 27, '#35662f');
    drawRect(-55.5, 171, 27, 26, '#bd5428');
    drawRect(55.5, 171, 24, 23, '#a69a8b');
    drawRect(0, 213.5, 140, 37, '#998b70');
    drawRect(-125, 95, 24, 24, '#942f2f');
    drawRect(135, 42, 22, 14, '#415366');
    drawRect(-152, -28, 24, 18, '#c25729');

    // Ayodhya Shri Ram Mandir Saffron Nagara Floorplan
    drawRect(230, 72, 56, 44, '#c27c32');
    drawRect(230, 72, 34, 24, '#e6a652');
    drawCircle(230, 72, 7.5, '#ffd074', '#fff0c4', 1);

    // Club Chandil VIP Neon Arena
    drawRect(-242, 198, 64, 68, '#1b112c');
    ctx.strokeStyle = '#ff38ca';
    ctx.lineWidth = 1.4;
    ctx.strokeRect(sx(-242) - 32 * scale, sz(198) - 34 * scale, 64 * scale, 68 * scale);

    // Chandil Aqua World Mega Water Park (West Resort District -242, 70)
    drawRect(-242, 70, 86, 106, '#cbb99e');
    drawRect(-263, 91, 34, 51, '#0ea5e9');
    drawRect(-263, 110, 34, 14, '#0284c7');
    drawRect(-264, 51, 36, 15, '#22d3ee');
    drawRect(-276, 35, 12, 15, '#22d3ee');
    drawRect(-220, 37, 32, 22, '#38bdf8');
    drawCircle(-221, 84, 17, '#0ea5e9', '#bae6fd', 1.4);
    drawCircle(-221, 84, 11, '#3b7d3e');
    drawRect(-262, 37, 12, 10, '#facc15');
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 1.4;
    ctx.strokeRect(sx(-242) - 43 * scale, sz(70) - 53 * scale, 86 * scale, 106 * scale);

    // Chandil 360° Mega Amusement Park (Near Mandir: North Plot 147..253 + z=260 Tunnel Overpass + South Plot 267..333)
    drawRect(230, 200, 86, 105, '#cfc1ab');
    drawRect(230, 300, 86, 65, '#cfc1ab');
    drawRect(230, 260, 64, 21, '#94a3b8'); // z=260 Sky-Park Overpass Bridge
    drawCircle(252, 188, 9.5, '#0ea5e9', '#fde047', 1.3); // Ferris Wheel
    drawCircle(207, 299, 6.4, '#dc2626', '#fde047', 1.2); // Royal Carousel
    drawRect(252, 296, 19, 15.6, '#1e293b'); // Bumper Cars Arena
    ctx.strokeStyle = '#f43f5e';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(sx(192), sz(158), 76 * scale, 170 * scale);
    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = 1.4;
    ctx.strokeRect(sx(230) - 43 * scale, sz(240) - 93 * scale, 86 * scale, 186 * scale);
  }

  _renderWorldCartography(ctx, sx, sz, scale, { partnerPos, zones = [], npcs = [], wanted = 0, trainSys = null, playerPos = null, remotePlayers = null, playerHouses = null } = {}) {
    const cached = this._ensureStaticMapCache(ctx, trainSys);
    if (cached) {
      const ratio = scale / cached.scale;
      ctx.drawImage(
        cached.canvas,
        sx(cached.minX),
        sz(cached.minZ),
        cached.canvas.width * ratio,
        cached.canvas.height * ratio
      );
    } else {
      this._renderStaticGeography(ctx, sx, sz, scale, trainSys);
    }

    const drawCircle = (wx, wz, r, fill, stroke = null, lw = 1) => {
      ctx.beginPath();
      ctx.arc(sx(wx), sz(wz), Math.max(1.2, r * scale), 0, Math.PI * 2);
      if (fill) { ctx.fillStyle = fill; ctx.fill(); }
      if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lw; ctx.stroke(); }
    };

    const activeTrains = trainSys?.trains || (trainSys?.coaches ? [{ coaches: trainSys.coaches, id: 0 }] : []);
    const locoCols = ['#e63946', '#f2b718', '#ff6b35', '#2ec4b6', '#4ea8de', '#e07a5f'];
    for (let t = 0; t < activeTrains.length; t++) {
      const tCoaches = activeTrains[t].coaches || [];
      for (let i = 0; i < tCoaches.length; i++) {
        const c = tCoaches[i];
        ctx.save();
        ctx.translate(sx(c.group.position.x), sz(c.group.position.z));
        ctx.rotate(-c.group.rotation.y);
        ctx.fillStyle = i === 0 ? locoCols[t % locoCols.length] : '#4ea8de';
        ctx.fillRect(-1.7, -3.2, 3.4, 6.4);
        ctx.restore();
      }
    }

    if (this._airportTrafficRef) {
      for (const f of this._airportTrafficRef.flights || []) {
        ctx.save();
        ctx.translate(sx(f.pos.x), sz(f.pos.z));
        ctx.rotate(-f.yaw);
        ctx.fillStyle = f.phase === 'parked' ? '#ffd15c' : '#3df283';
        ctx.beginPath();
        ctx.moveTo(0, 4.5);
        ctx.lineTo(-3.4, -3);
        ctx.lineTo(3.4, -3);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
    }

    // Zone Markers
    for (const z of zones) {
      drawCircle(z.pos.x, z.pos.z, 5.2, '#e2e8f0', '#0f172a', 1);
    }

    // Active GPS Route Line + Pulsing Target
    if (this.waypointPos && playerPos) {
      const wx = sx(this.waypointPos.x);
      const wz = sz(this.waypointPos.z);
      ctx.strokeStyle = 'rgba(255, 212, 78, 0.86)';
      ctx.lineWidth = 2.0;
      ctx.setLineDash([5, 3]);
      ctx.beginPath();
      ctx.moveTo(sx(playerPos.x), sz(playerPos.z));
      ctx.lineTo(wx, wz);
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.strokeStyle = '#ffd15c';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(wx, wz, 6, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#49f3ff';
      ctx.beginPath();
      ctx.arc(wx, wz, 2.6, 0, Math.PI * 2);
      ctx.fill();
    }

    // Partner Pink Locator (Couple 2P) + Squad Remote Players & House Markers
    const squadPlayers = remotePlayers || null;
    if (playerHouses && squadPlayers && squadPlayers.length >= 0) {
      for (const h of playerHouses) {
        if (!h?.housePos) continue;
        const hx = sx(h.housePos.x);
        const hz = sz(h.housePos.z);
        ctx.fillStyle = h.color || '#38bdf8';
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 1.2;
        ctx.fillRect(hx - 4, hz - 4, 8, 8);
        ctx.strokeRect(hx - 4, hz - 4, 8, 8);
      }
    }
    if (squadPlayers && squadPlayers.length > 0) {
      for (const rp of squadPlayers) {
        if (!rp?.pos) continue;
        drawCircle(rp.pos.x, rp.pos.z, 11, rp.color || '#ff6896', '#ffffff', 1.1);
        if (rp.name) {
          ctx.fillStyle = rp.color || '#ffffff';
          ctx.font = 'bold 9px "Segoe UI", Arial, sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText(rp.name, sx(rp.pos.x), sz(rp.pos.z) - 8);
        }
      }
    } else if (partnerPos) {
      drawCircle(partnerPos.x, partnerPos.z, 12, '#ff6896', '#ffffff', 1.1);
    }

    // Wanted Police Blips
    if (wanted > 0) {
      ctx.fillStyle = '#3b82f6';
      for (const n of npcs) {
        if (n.role === 'police' || n.id === 'riya_papa') {
          ctx.fillRect(sx(n.pos.x) - 2.8, sz(n.pos.z) - 2.8, 5.6, 5.6);
        }
      }
    }
  }

  drawWorldMap(state) {
    if (!this.worldMapCanvas || !this.wmCtx || !state) return;
    this._lastWorldMapState = state;
    const { playerPos, playerYaw = 0, partnerPos, zones = [], npcs = [], wanted = 0, trainSys = null, remotePlayers = null, playerHouses = null } = state;
    const ctx = this.wmCtx;
    const W = this.worldMapCanvas.width;
    const H = this.worldMapCanvas.height;

    ctx.fillStyle = '#121b14';
    ctx.fillRect(0, 0, W, H);

    const { cx, cy, scale, centerX, centerZ } = this._getWorldMapTransform(W, H);
    const sx = (wx) => cx + (wx - centerX) * scale;
    const sz = (wz) => cy + (wz - centerZ) * scale;

    // Faint cartographic coordinate grid
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.04)';
    ctx.lineWidth = 1;
    for (let gx = -500; gx <= 500; gx += 100) {
      ctx.beginPath(); ctx.moveTo(sx(gx), 0); ctx.lineTo(sx(gx), H); ctx.stroke();
    }
    for (let gz = -400; gz <= 400; gz += 100) {
      ctx.beginPath(); ctx.moveTo(0, sz(gz)); ctx.lineTo(W, sz(gz)); ctx.stroke();
    }

    // Air Force Base Runway Strip (X=372, Z=-365..-605) on radar
    ctx.fillStyle = 'rgba(74, 222, 128, 0.25)';
    ctx.fillRect(sx(355), sz(-610), 95 * scale, 255 * scale);
    ctx.fillStyle = '#e2e8f0';
    ctx.fillRect(sx(368), sz(-605), 8 * scale, 240 * scale);

    this._renderWorldCartography(ctx, sx, sz, scale, { partnerPos, zones, npcs, wanted, trainSys, playerPos, remotePlayers, playerHouses });

    // Readable Map Labels
    const mapLabels = [
      ['CHANDIL DAM', -10, -245, '#7eeeff'],
      ['WEST AIRPORT T2', -470, -10, '#cbd5e1'],
      ['EAST AIRPORT T1', 375, 20, '#cbd5e1'],
      ['AIRBASE', 390, -480, '#4ade80'],
      ['CHANDIL JN.', -340, 62, '#fbbf24'],
      ['CLUB CHANDIL VIP', -242, 245, '#ff8bec'],
      ['OYO #104', -125, 118, '#fca5a5'],
      ['WEST VILLA', -65, -45, '#fde68a'],
      ['UPPER VILLA', 75, -52, '#fbcfe8'],
      ['S.S. +2 HIGH SCHOOL', 0, 224, '#d9f99d'],
      ['AYODHYA RAM MANDIR', 230, 114, '#fed7aa'],
      ['360° AMUSEMENT PARK', 230, 240, '#fde047'],
      ['AQUA WORLD WATER PARK', -242, 34, '#38bdf8'],
      ['NH-32 MAIN MARKET RD', -18, 0, '#94a3b8'],
      ['CAMPUS AVE', -95, 140, '#94a3b8'],
      ['SOUTH TOWN BLVD', -95, 272, '#94a3b8'],
      ['LAKE RD', -180, -35, '#94a3b8'],
      ['EASTERN BYPASS', 180, 35, '#94a3b8'],
      ['AIRPORT EXPWY', 280, -25, '#94a3b8'],
      ['F1 PERIMETER HWY', -90, -648, '#f87171'],
      ['NW DAM TUNNEL', -286, -675, '#fbbf24'],
      ['NE DALMA TUNNEL', 195, -675, '#fbbf24'],
      ['EAST MTN TUNNEL', 520, 95, '#fbbf24'],
      ['SOUTH RIDGE TUNNEL', -69, 465, '#fbbf24'],
      ['START / FINISH', 520, -160, '#f87171'],
      ['EAST CHICANE', 548, -27, '#fca5a5'],
      ['SOUTH CHICANE', -375, 492, '#fca5a5'],
      ['WEST CHICANE', -665, -24, '#fca5a5'],
      ['NORTH CHICANE', 37, -648, '#fca5a5'],
      ['WEST Y-JUNCTION', -255, -198, '#93c5fd'],
      ['EAST DAM MERGE', 325, -165, '#93c5fd'],
    ];
    ctx.font = 'bold 10px "Segoe UI", Arial, sans-serif';
    ctx.textAlign = 'center';
    for (const [label, lx, lz, col] of mapLabels) {
      const px = sx(lx);
      const pz = sz(lz);
      ctx.fillStyle = 'rgba(8, 12, 18, 0.78)';
      ctx.fillRect(px - label.length * 3.1 - 3, pz - 7, label.length * 6.2 + 6, 13);
      ctx.fillStyle = col;
      ctx.fillText(label, px, pz + 3);
    }

    // Player Chevron on North-Up World Map
    if (playerPos) {
      ctx.save();
      ctx.translate(sx(playerPos.x), sz(playerPos.z));
      ctx.rotate(-playerYaw + Math.PI);
      ctx.fillStyle = 'rgba(73, 243, 255, 0.25)';
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(-10, -22);
      ctx.lineTo(10, -22);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(0, -8);
      ctx.lineTo(-5.5, 6);
      ctx.lineTo(5.5, 6);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    // Populate Quick Destination Sidebar list once per zone-list change (update distances only without DOM churn)
    if (this.worldMapPins && playerPos) {
      const zoneKey = zones.map((z) => z.id || z.name).join('|');
      if (this._wmPinKey !== zoneKey || !this._wmPinCache || this._wmPinCache.length !== zones.length) {
        this._wmPinKey = zoneKey;
        this._wmPinCache = [];
        this.worldMapPins.innerHTML = '';
        zones.forEach((z) => {
          const entry = { zone: z, dist: 0 };
          const row = document.createElement('div');
          row.style.cssText = 'display:flex;gap:4px;align-items:center;';
          const btn = document.createElement('button');
          btn.className = 'wm-pin-btn';
          btn.style.flex = '1';
          const nameSpan = document.createElement('span');
          nameSpan.textContent = z.name;
          const distEl = document.createElement('strong');
          distEl.style.color = '#d6a44e';
          btn.appendChild(nameSpan);
          btn.appendChild(distEl);
          btn.onclick = () => {
            if (typeof this._onWaypointSelect === 'function') this._onWaypointSelect(entry.zone, 'GPS Waypoint');
            if (this.worldMapStatus) this.worldMapStatus.textContent = `📍 GPS Target: ${entry.zone.name} (${entry.dist}m)`;
            this.drawWorldMap(this._lastWorldMapState);
          };
          const goBtn = document.createElement('button');
          goBtn.className = 'wm-pin-btn';
          goBtn.style.cssText = 'width:auto;padding:6px 8px;color:#38bdf8;font-weight:700;';
          goBtn.textContent = '⚡Go';
          goBtn.title = `Fast Travel to ${z.name}`;
          goBtn.onclick = () => {
            if (typeof window.__chandilTeleport === 'function') {
              const targetZ = entry.zone;
              window.__chandilTeleport(targetZ.pos.x, targetZ.pos.z, 0, Math.PI, 0.16, 6.5, targetZ.pos.y + 2.0);
              this.toggleWorldMap(false);
              this.toast(`⚡ Fast Traveled to ${targetZ.name}`);
            }
          };
          row.appendChild(btn);
          row.appendChild(goBtn);
          this.worldMapPins.appendChild(row);
          entry.distEl = distEl;
          this._wmPinCache.push(entry);
        });
      }
      for (let i = 0; i < zones.length; i++) {
        const z = zones[i];
        const d = Math.round(playerPos.distanceTo(z.pos));
        const item = this._wmPinCache[i];
        item.zone = z;
        item.dist = d;
        item.distEl.textContent = `${d}m`;
      }
    }
  }

  toggleRomanceMenu(force, inPrivateRoom = false) {
    const show = force !== undefined ? force : this.romanceMenu.classList.contains('hidden');
    this.romanceMenu.classList.toggle('hidden', !show);
    this.btnRoomRest.classList.toggle('hidden', !inPrivateRoom);
    return show;
  }

  showConsentPrompt(title, body, onAccept, onDecline) {
    this.consentModal.classList.remove('hidden');
    this.consentTitle.textContent = title;
    this.consentBody.textContent = body;
    this.consentAccept.onclick = () => {
      this.consentModal.classList.add('hidden');
      if (onAccept) onAccept();
    };
    this.consentDecline.onclick = () => {
      this.consentModal.classList.add('hidden');
      if (onDecline) onDecline();
    };
  }

  showFade(title, sub, durationMs = 3400) {
    this.fadeTitle.textContent = title;
    this.fadeSub.textContent = sub;
    this.fadeOverlay.classList.remove('hidden');
    setTimeout(() => {
      this.fadeOverlay.classList.add('hidden');
    }, durationMs);
  }

  flashDamage(durationMs = 450) {
    this.damageVignette.classList.remove('hidden');
    clearTimeout(this.dmgTimer);
    this.dmgTimer = setTimeout(() => {
      this.damageVignette.classList.add('hidden');
    }, durationMs);
  }

  renderChat(messages, quickReplies, dayBadge, partnerLabel, onQuickReply) {
    this.chatPartnerName.textContent = partnerLabel;
    this.chatDayBadge.textContent = dayBadge;
    this.chatMessages.innerHTML = '';
    for (const m of messages) {
      const div = document.createElement('div');
      div.className = `msg-bubble ${m.fromMe ? 'me' : 'them'}`;
      div.textContent = m.text;
      this.chatMessages.appendChild(div);
    }
    this.chatMessages.scrollTop = this.chatMessages.scrollHeight;

    this.chatQuickReplies.innerHTML = '';
    for (const q of quickReplies) {
      const b = document.createElement('button');
      b.className = 'qreply-btn';
      b.textContent = q.label;
      b.onclick = () => onQuickReply(q);
      this.chatQuickReplies.appendChild(b);
    }
  }

  renderStoryCards(chapters, activeIdx) {
    if (!this.storyCards) return;
    this.storyCards.innerHTML = '';
    chapters.forEach((ch, idx) => {
      const card = document.createElement('div');
      const cls = idx < activeIdx ? 'done' : idx === activeIdx ? 'active' : '';
      card.className = `story-card ${cls}`;
      card.innerHTML = `<strong>${ch.title}</strong><div style="color:#a4adb6;margin-top:3px;">${ch.desc}</div>`;
      this.storyCards.appendChild(card);
    });
  }

  renderGPSPlaces(zones, playerPos, onSelect) {
    this.gpsList.innerHTML = '';
    zones.forEach((z) => {
      const d = Math.round(playerPos.distanceTo(z.pos));
      const row = document.createElement('div');
      row.className = 'gps-item';
      row.style.cssText = 'display:flex;align-items:center;gap:6px;';
      const lbl = document.createElement('span');
      lbl.style.flex = '1';
      lbl.innerHTML = `${z.name} <span style="color:#d6a44e;font-weight:700;float:right;">${d}m</span>`;
      lbl.onclick = () => onSelect(z);
      const goBtn = document.createElement('button');
      goBtn.className = 'qreply-btn';
      goBtn.style.cssText = 'padding:3px 7px;font-size:11px;color:#38bdf8;flex-shrink:0;';
      goBtn.textContent = '⚡Go';
      goBtn.onclick = (e) => {
        e.stopPropagation();
        if (typeof window.__chandilTeleport === 'function') {
          window.__chandilTeleport(z.pos.x, z.pos.z, 0, Math.PI, 0.16, 6.5, z.pos.y + 2.0);
          this.togglePhone(false);
          this.toast(`⚡ Fast Traveled to ${z.name}`);
        }
      };
      row.appendChild(lbl);
      row.appendChild(goBtn);
      this.gpsList.appendChild(row);
    });
  }

  drawMinimap(playerPos, playerYaw, partnerPos, zones, npcs, wanted, trainSys = null, remotePlayers = null, playerHouses = null) {
    this._lastWorldMapState = { playerPos, playerYaw, partnerPos, zones, npcs, wanted, trainSys, remotePlayers, playerHouses };
    if (this.isWorldMapOpen()) this.drawWorldMap(this._lastWorldMapState);

    const deg = (((Math.round((-playerYaw * 180) / Math.PI) % 360) + 360) % 360);
    if (this.minimapHeading && this._lastHeadingDeg !== deg) {
      this._lastHeadingDeg = deg;
      const dirs = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
      const card = dirs[Math.round(deg / 45) % 8];
      this.minimapHeading.textContent = `🧭 ${card} ${String(deg).padStart(3, '0')}°`;
    }
    if (this.minimapWpDist) {
      const wd = (this.waypointPos && playerPos)
        ? Math.round(Math.hypot(this.waypointPos.x - playerPos.x, this.waypointPos.z - playerPos.z))
        : -1;
      if (this._lastWpDist !== wd) {
        this._lastWpDist = wd;
        if (wd >= 0) {
          this.minimapWpDist.classList.remove('hidden');
          this.minimapWpDist.textContent = wd >= 1000 ? `📍 ${(wd / 1000).toFixed(1)}km` : `📍 ${wd}m`;
        } else {
          this.minimapWpDist.classList.add('hidden');
        }
      }
    }

    const nowMs = typeof performance !== 'undefined' ? performance.now() : Date.now();
    const movedSqMm = this._lastMmPos && playerPos
      ? ((playerPos.x - this._lastMmPos.x) ** 2 + (playerPos.z - this._lastMmPos.z) ** 2)
      : 9999;
    const yawDiffMm = typeof this._lastMmYaw === 'number' ? Math.abs(playerYaw - this._lastMmYaw) : 9;
    if (!this.isWorldMapOpen() && movedSqMm < 0.16 && yawDiffMm < 0.015 && (nowMs - (this._lastMmTime || 0)) < 350) {
      return;
    }
    if (!this._lastMmPos) this._lastMmPos = { x: 0, z: 0 };
    if (playerPos) { this._lastMmPos.x = playerPos.x; this._lastMmPos.z = playerPos.z; }
    this._lastMmYaw = playerYaw;
    this._lastMmTime = nowMs;

    const ctx = this.mctx;
    const W = this.minimap.width;
    const H = this.minimap.height;
    const scale = 0.24; // wide radar framing inside compact minimap box

    ctx.fillStyle = '#131d16';
    ctx.fillRect(0, 0, W, H);

    ctx.save();
    ctx.translate(W / 2, H / 2);
    ctx.rotate(playerYaw);

    const sx = (wx) => (wx - playerPos.x) * scale;
    const sz = (wz) => (wz - playerPos.z) * scale;

    // Subtle cartographic grid lines on radar
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.04)';
    ctx.lineWidth = 0.8;
    const gStep = 100;
    const xStart = Math.floor((playerPos.x - 450) / gStep) * gStep;
    const zStart = Math.floor((playerPos.z - 450) / gStep) * gStep;
    for (let gx = xStart; gx <= playerPos.x + 450; gx += gStep) {
      ctx.beginPath(); ctx.moveTo(sx(gx), -H); ctx.lineTo(sx(gx), H); ctx.stroke();
    }
    for (let gz = zStart; gz <= playerPos.z + 450; gz += gStep) {
      ctx.beginPath(); ctx.moveTo(-W, sz(gz)); ctx.lineTo(W, sz(gz)); ctx.stroke();
    }

    // Air Force Base Runway Strip (X=372, Z=-365..-605) on radar
    ctx.fillStyle = 'rgba(74, 222, 128, 0.25)';
    ctx.fillRect(sx(355), sz(-610), 95 * scale, 255 * scale);
    ctx.fillStyle = '#e2e8f0';
    ctx.fillRect(sx(368), sz(-605), 8 * scale, 240 * scale);

    this._renderWorldCartography(ctx, sx, sz, scale, { partnerPos, zones, npcs, wanted, trainSys, playerPos, remotePlayers, playerHouses });

    ctx.restore();

    // Directional edge pointer on minimap ring when active GPS waypoint lies outside radar bounds
    if (this.waypointPos && playerPos) {
      const dxw = (this.waypointPos.x - playerPos.x) * scale;
      const dzw = (this.waypointPos.z - playerPos.z) * scale;
      const c = Math.cos(playerYaw);
      const s = Math.sin(playerYaw);
      const rx = dxw * c - dzw * s;
      const ry = dxw * s + dzw * c;
      const edgeR = W / 2 - 14;
      const distPx = Math.hypot(rx, ry);
      if (distPx > edgeR) {
        const ang = Math.atan2(ry, rx);
        const ex = W / 2 + Math.cos(ang) * edgeR;
        const ey = H / 2 + Math.sin(ang) * edgeR;
        ctx.save();
        ctx.translate(ex, ey);
        ctx.rotate(ang);
        ctx.fillStyle = '#ffd15c';
        ctx.strokeStyle = '#0c1118';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(7, 0);
        ctx.lineTo(-5, -5);
        ctx.lineTo(-2.5, 0);
        ctx.lineTo(-5, 5);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }
    }

    // True North 'N' Compass Indicator + Subtle Cardinal Ticks on Outer Bezel
    const nAng = playerYaw - Math.PI / 2;
    const nx = W / 2 + Math.cos(nAng) * (W / 2 - 12);
    const ny = H / 2 + Math.sin(nAng) * (H / 2 - 12);
    ctx.fillStyle = 'rgba(9, 12, 17, 0.90)';
    ctx.beginPath();
    ctx.arc(nx, ny, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(214, 164, 78, 0.85)';
    ctx.lineWidth = 1.4;
    ctx.stroke();
    ctx.fillStyle = '#e8c067';
    ctx.font = 'bold 10.5px "Segoe UI", Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('N', nx, ny + 0.5);

    // Camera Forward FOV Vision Wedge & Center Player Chevron
    if (typeof ctx.createRadialGradient === 'function') {
      if (!this._fovWedgeGrad) {
        const vg = ctx.createRadialGradient(W / 2, H / 2, 2, W / 2, H / 2, 40);
        vg.addColorStop(0, 'rgba(73, 243, 255, 0.30)');
        vg.addColorStop(1, 'rgba(73, 243, 255, 0)');
        this._fovWedgeGrad = vg;
      }
      ctx.fillStyle = this._fovWedgeGrad;
      ctx.beginPath();
      ctx.moveTo(W / 2, H / 2);
      ctx.lineTo(W / 2 - 20, H / 2 - 38);
      ctx.lineTo(W / 2 + 20, H / 2 - 38);
      ctx.closePath();
      ctx.fill();
    }

    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = '#0c1118';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(W / 2, H / 2 - 7);
    ctx.lineTo(W / 2 - 4.8, H / 2 + 5.5);
    ctx.lineTo(W / 2, H / 2 + 2.8);
    ctx.lineTo(W / 2 + 4.8, H / 2 + 5.5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  updateF1Hud(data) {
    this._lastSoloF1Hud = data;
    const el = this.f1HudPill || document.getElementById('f1-hud-pill');
    if (!el) return;
    const fc = this._f1HudCache || (this._f1HudCache = {});
    if (!data) {
      if (fc.shown !== false) { fc.shown = false; el.classList.add('hidden'); }
      return;
    }
    if (fc.shown !== true) { fc.shown = true; el.classList.remove('hidden'); }
    const fmt = (ms) => {
      if (!ms || ms <= 0) return '--:--.-';
      const s = ms / 1000;
      const m = Math.floor(s / 60);
      const rem = (s % 60).toFixed(1).padStart(4, '0');
      return `${String(m).padStart(2, '0')}:${rem}`;
    };
    const posPrefix = (data.pos >= 1 && data.total >= 2) ? `POS ${data.pos}/${data.total}` : 'POS 1/1';
    const lastStr = data.lastMs > 0 ? ` • LAST ${fmt(data.lastMs)}` : '';
    const txt = `🏎️ ${posPrefix} • LAP ${data.lap} • ${fmt(data.elapsedMs)}${lastStr} • BEST ${fmt(data.bestMs)} • TOP ${data.topKmh || 0} km/h`;
    const cols = Array.isArray(data.sectorColors) ? data.sectorColors : ['none', 'none', 'none', 'none'];
    const cacheKey = `${txt}|${cols.join(',')}`;
    if (fc.cacheKey !== cacheKey) {
      fc.cacheKey = cacheKey;
      el.innerHTML = '';
      const spanTxt = document.createElement('span');
      spanTxt.textContent = txt;
      const chipsWrap = document.createElement('span');
      chipsWrap.className = 'f1-sec-chips';
      for (let i = 0; i < 4; i++) {
        const c = document.createElement('span');
        const col = cols[i] || 'none';
        c.className = `f1-sec-chip${col !== 'none' ? ` ${col}` : ''}`;
        c.textContent = `S${i + 1}`;
        chipsWrap.appendChild(c);
      }
      el.appendChild(spanTxt);
      el.appendChild(chipsWrap);
    }
  }

  bindF1RaceCallbacks({ onTrigger, onAccept, onDecline, onStartNow, onCancel, onFreeDrive, onRaceAgain }) {
    const bind = (id, fn) => {
      const el = document.getElementById(id);
      if (el) el.onclick = () => fn?.();
    };
    bind('btn-f1-race', onTrigger);
    bind('f1-invite-accept', onAccept);
    bind('f1-invite-decline', onDecline);
    bind('btn-f1-start-now', onStartNow);
    bind('btn-f1-cancel', onCancel);
    bind('btn-f1-free-drive', onFreeDrive);
    bind('btn-f1-race-again', onRaceAgain);
  }

  setF1RaceButtonVisible(visible) {
    const el = document.getElementById('btn-f1-race');
    if (el) el.classList.toggle('hidden', !visible);
  }

  setF1InvitePill(info) {
    const pill = document.getElementById('f1-invite-pill');
    if (!pill) return;
    if (!info) {
      pill.classList.add('hidden');
      return;
    }
    pill.classList.remove('hidden');
    const txt = document.getElementById('f1-invite-pill-text');
    const btnStart = document.getElementById('btn-f1-start-now');
    const btnCancel = document.getElementById('btn-f1-cancel');
    if (txt) txt.textContent = `🏁 Race Ready: ${info.readyCount}/${info.totalCount} (${info.secLeft}s)`;
    if (btnStart) btnStart.classList.toggle('hidden', !info.canStart);
    if (btnCancel) btnCancel.classList.toggle('hidden', !info.isHost);
  }

  showF1InviteModal({ hostName, laps, secLeft }) {
    const modal = document.getElementById('f1-invite-modal');
    if (!modal) return;
    modal.classList.remove('hidden');
    const body = document.getElementById('f1-invite-body');
    const timer = document.getElementById('f1-invite-timer');
    if (body) body.textContent = `${hostName} invited you to a ${laps}-Lap F1 Race!`;
    if (timer) timer.textContent = `Auto-declines in ${secLeft}s`;
  }

  hideF1InviteModal() {
    const modal = document.getElementById('f1-invite-modal');
    if (modal) modal.classList.add('hidden');
  }

  showF1Countdown(label, redLights = 5, isGo = false) {
    const wrap = document.getElementById('f1-countdown-overlay');
    const numEl = document.getElementById('f1-countdown-num');
    const lightsWrap = document.getElementById('f1-gantry-lights');
    if (!wrap || !numEl || !lightsWrap) return;
    wrap.classList.remove('hidden');
    numEl.textContent = String(label);
    numEl.classList.toggle('go', !!isGo);
    const bulbs = lightsWrap.children;
    for (let i = 0; i < bulbs.length; i++) {
      bulbs[i].classList.remove('red', 'green');
      if (isGo) bulbs[i].classList.add('green');
      else if (i < redLights) bulbs[i].classList.add('red');
    }
  }

  hideF1Countdown() {
    const wrap = document.getElementById('f1-countdown-overlay');
    if (wrap) wrap.classList.add('hidden');
  }

  showF1WreckBanner(show) {
    const el = document.getElementById('f1-wreck-banner');
    if (el) el.classList.toggle('hidden', !show);
  }

  updateF1RaceHUD(snap) {
    const pill = this.f1HudPill || document.getElementById('f1-hud-pill');
    const list = document.getElementById('f1-race-standings');
    if (!snap) {
      if (list) list.classList.add('hidden');
      if (pill) pill.classList.add('hidden');
      if (this._f1HudCache) this._f1HudCache.shown = false;
      return;
    }
    const fmt = (ms) => {
      const s = Math.max(0, ms) / 1000;
      const m = Math.floor(s / 60);
      const rem = (s % 60).toFixed(1).padStart(4, '0');
      return `${String(m).padStart(2, '0')}:${rem}`;
    };
    if (pill) {
      pill.classList.remove('hidden');
      pill.textContent = `🏁 POS ${snap.pos}/${snap.total} • LAP ${snap.lap}/${snap.laps} • S${snap.sector} • ${fmt(snap.elapsedMs)}`;
    }
    if (list && Array.isArray(snap.rows)) {
      list.classList.remove('hidden');
      list.innerHTML = '';
      for (const r of snap.rows) {
        const row = document.createElement('div');
        row.className = `f1-st-row${r.isLocal ? ' me' : ''}${r.left ? ' left' : ''}`;
        const leftSpan = document.createElement('span');
        leftSpan.textContent = `${r.rank}. ${r.name} (#${r.carNumber})`;
        const rightSpan = document.createElement('span');
        rightSpan.textContent = r.left ? 'LEFT' : `L${r.lap} · ${r.pct}%`;
        row.append(leftSpan, rightSpan);
        list.appendChild(row);
      }
    }
  }

  showF1ResultsModal({ standings, localKey, localSlot, lockedSec, rematchCount, totalPlayers, localRematchReady, isHost }) {
    const modal = document.getElementById('f1-results-modal');
    const rowsEl = document.getElementById('f1-results-rows');
    const lockEl = document.getElementById('f1-results-lock-note');
    const btnFree = document.getElementById('btn-f1-free-drive');
    const btnRace = document.getElementById('btn-f1-race-again');
    if (!modal || !rowsEl) return;

    modal.classList.remove('hidden');
    modal.style.display = '';
    modal.style.pointerEvents = 'auto';
    rowsEl.innerHTML = '';
    const medals = ['🥇 1st', '🥈 2nd', '🥉 3rd', '4th', '5th'];
    for (const r of (standings || [])) {
      const isMe = r.key === localKey || r.slot === localSlot;
      const row = document.createElement('div');
      row.className = `f1-res-row${isMe ? ' me' : ''}${!r.finished ? ' unfinished' : ''}`;
      const cPos = document.createElement('span');
      cPos.textContent = medals[r.pos - 1] || `${r.pos}th`;
      const cName = document.createElement('span');
      cName.textContent = r.name || `Player ${r.slot + 1}`;
      const cCar = document.createElement('span');
      cCar.className = 'f1-res-car';
      cCar.textContent = `#${r.carNumber || '01'}`;
      const cTime = document.createElement('span');
      cTime.className = 'f1-res-time';
      cTime.textContent = r.progressLabel || (r.left ? 'LEFT' : '');
      row.append(cPos, cName, cCar, cTime);
      rowsEl.appendChild(row);
    }

    const locked = lockedSec > 0;
    if (lockEl) {
      if (locked) {
        lockEl.textContent = `Cars stopped — choices unlock in ${lockedSec}...`;
      } else if (rematchCount > 0) {
        lockEl.textContent = isHost
          ? `${rematchCount}/${Math.max(1, totalPlayers)} ready for rematch — click Race Karo!`
          : (localRematchReady ? `Rematch Ready (${rematchCount}/${Math.max(1, totalPlayers)}) — Waiting for Host...` : `${rematchCount} player(s) want to Race Again!`);
      } else {
        lockEl.textContent = 'Choose: Free Drive or Race Again!';
      }
    }
    if (btnFree) btnFree.disabled = locked;
    if (btnRace) {
      btnRace.disabled = locked || (!isHost && localRematchReady);
      btnRace.textContent = (!isHost && localRematchReady) ? 'Ready ✓ (Waiting Host)' : 'Race Karo (Race Again)';
    }
  }

  hideF1ResultsModal() {
    const modal = document.getElementById('f1-results-modal');
    if (modal) {
      modal.classList.add('hidden');
      modal.style.display = 'none';
      modal.style.pointerEvents = 'none';
    }
  }

  isF1ResultsOpen() {
    const modal = document.getElementById('f1-results-modal');
    return Boolean(modal && !modal.classList.contains('hidden') && modal.style.display !== 'none');
  }

  bindVoiceCallbacks({ onToggleMic, onToggleSpeaker, onLeaveRoom } = {}) {
    const micBtn = document.getElementById('btn-voice-mic');
    const spkBtn = document.getElementById('btn-voice-speaker');
    const leaveBtn = document.getElementById('btn-leave-room');
    if (micBtn) micBtn.onclick = () => onToggleMic?.();
    if (spkBtn) spkBtn.onclick = () => onToggleSpeaker?.();
    if (leaveBtn) leaveBtn.onclick = () => onLeaveRoom?.();
  }

  updateVoiceHUD({ visible = false, micEnabled = false, micBlocked = false, speakerEnabled = true, localSpeaking = false } = {}) {
    const dock = document.getElementById('voice-dock');
    const micBtn = document.getElementById('btn-voice-mic');
    const spkBtn = document.getElementById('btn-voice-speaker');
    const iconMicOn = document.getElementById('icon-mic-on');
    const iconMicOff = document.getElementById('icon-mic-off');
    const micDot = document.getElementById('voice-mic-dot');
    const micLbl = document.getElementById('voice-mic-label');
    const iconSpkOn = document.getElementById('icon-spk-on');
    const iconSpkOff = document.getElementById('icon-spk-off');
    const spkLbl = document.getElementById('voice-spk-label');

    if (dock) dock.classList.toggle('hidden', !visible);
    if (micBtn) {
      micBtn.classList.toggle('active', !!micEnabled && !micBlocked);
      micBtn.classList.toggle('muted', !micEnabled && !micBlocked);
      micBtn.classList.toggle('blocked', !!micBlocked);
      micBtn.classList.toggle('speaking', !!(micEnabled && localSpeaking));
      const mText = micBlocked ? 'Mic Blocked' : (micEnabled ? 'Mic ON' : 'Mic OFF');
      micBtn.title = micBlocked ? 'Mic blocked — allow Microphone or use HTTPS/localhost' : (micEnabled ? 'Mic ON (Click to Mute)' : 'Mic OFF (Click to Talk)');
      micBtn.setAttribute('aria-label', mText);
      if (micLbl) micLbl.textContent = mText;
    }
    if (iconMicOn) iconMicOn.classList.toggle('hidden', !micEnabled || !!micBlocked);
    if (iconMicOff) iconMicOff.classList.toggle('hidden', !!micEnabled && !micBlocked);
    if (micDot) micDot.classList.toggle('hidden', !micEnabled || !!micBlocked);

    if (spkBtn) {
      spkBtn.classList.toggle('active', !!speakerEnabled);
      spkBtn.classList.toggle('muted', !speakerEnabled);
      const sText = speakerEnabled ? 'Speaker ON' : 'Muted';
      spkBtn.title = speakerEnabled ? 'Speaker ON (Click to Mute Voices)' : 'Speaker Muted (Click to Hear Voices)';
      spkBtn.setAttribute('aria-label', sText);
      if (spkLbl) spkLbl.textContent = sText;
    }
    if (iconSpkOn) iconSpkOn.classList.toggle('hidden', !speakerEnabled);
    if (iconSpkOff) iconSpkOff.classList.toggle('hidden', !!speakerEnabled);
  }

  updateRoomRoster(inRoom = false, roster = [], voicePeerStates = {}, isHost = false) {
    const wrap = document.getElementById('room-roster-wrap');
    const list = document.getElementById('room-roster-list');
    const leaveBtn = document.getElementById('btn-leave-room');
    if (!wrap || !list) return;
    wrap.classList.toggle('hidden', !inRoom);
    if (!inRoom) return;
    list.innerHTML = '';
    for (const p of roster) {
      const row = document.createElement('div');
      row.className = 'room-roster-item';
      const nameSpan = document.createElement('span');
      nameSpan.textContent = `${p.name || 'Player'}${p.isHost ? ' (Host)' : ''}${p.isLocal ? ' • You' : ''}`;
      if (p.color) nameSpan.style.color = p.color;

      const badge = document.createElement('span');
      badge.className = 'room-voice-badge';
      const dot = document.createElement('span');
      const vState = p.isLocal ? p.voice : voicePeerStates[p.peerId];
      const micOn = !!vState?.micOn;
      const speaking = !!vState?.speaking;
      dot.className = `room-voice-dot${speaking ? ' speaking' : micOn ? ' live' : ''}`;
      const lbl = document.createElement('span');
      lbl.textContent = p.reconnecting ? 'Reconnecting...' : (speaking ? 'Talking' : micOn ? 'Mic On' : 'Muted');
      badge.append(dot, lbl);
      row.append(nameSpan, badge);
      list.appendChild(row);
    }
    if (leaveBtn) {
      leaveBtn.textContent = isHost ? 'Leave & Close Room (All)' : 'Leave Room';
    }
  }

  updateFighterHUD(vehicle, fighterSys, abOn = false) {
    const el = document.getElementById('fighter-hud');
    if (!el) return;
    const isFighter = Boolean(vehicle && vehicle.type === 'fighter' && fighterSys);
    el.classList.toggle('hidden', !isFighter);
    if (!isFighter) return;

    const nameEl = document.getElementById('fh-jet-name');
    const spdEl = document.getElementById('fh-spd');
    const machEl = document.getElementById('fh-mach');
    const gEl = document.getElementById('fh-gload');
    const aoaEl = document.getElementById('fh-aoa');
    const altEl = document.getElementById('fh-alt');
    const vsiEl = document.getElementById('fh-vsi');
    const hdgEl = document.getElementById('fh-hdg');
    const abEl = document.getElementById('fh-ab');
    const abFill = document.getElementById('fh-ab-fill');
    const ladderEl = document.getElementById('fh-pitch-ladder');
    const rollPtrEl = document.getElementById('fh-roll-ptr');
    const fpmEl = document.getElementById('fh-fpm');
    const pipWrap = document.getElementById('fh-missiles');
    const lockBox = document.getElementById('fh-lock-box');
    const lockLbl = document.getElementById('fh-lock-label');
    const lockRng = document.getElementById('fh-lock-range');

    const spdMs = Math.abs(vehicle.speed || 0);
    const kmh = Math.round(spdMs * 3.6);
    const mach = (kmh / 1225).toFixed(2);
    const pitchDeg = (-vehicle.group.rotation.x * 180) / Math.PI;
    const rollDeg = (vehicle.group.rotation.z * 180) / Math.PI;
    const gLoad = Math.max(0.5, 1.0 + Math.abs(vehicle.group.rotation.z) * 4.2 + Math.max(0, vehicle.vy || 0) * 0.08).toFixed(1);
    const aoaDeg = Math.round(Math.max(-18, Math.min(22, (vehicle.vy || 0) * 0.35)));

    if (nameEl) nameEl.textContent = vehicle.name || 'CAF FIGHTER';
    if (spdEl) spdEl.textContent = kmh;
    if (machEl) machEl.textContent = mach;
    if (gEl) gEl.textContent = gLoad;
    if (aoaEl) aoaEl.textContent = `${aoaDeg}°`;
    if (altEl) altEl.textContent = Math.max(0, Math.round(vehicle.group.position.y));
    if (vsiEl) vsiEl.textContent = Math.round(vehicle.vy || 0);

    const hdg = (((Math.round((-vehicle.group.rotation.y * 180) / Math.PI) + 180) % 360) + 360) % 360;
    if (hdgEl) hdgEl.textContent = String(hdg).padStart(3, '0');
    if (abEl) {
      abEl.textContent = abOn ? 'MAX AB' : (spdMs > 18 ? 'MIL' : 'IDLE');
      abEl.style.color = abOn ? '#f59e0b' : '#4ade80';
    }
    if (abFill) {
      const pct = abOn ? 100 : Math.min(72, Math.round(18 + (spdMs / 110) * 54));
      abFill.style.width = `${pct}%`;
      abFill.style.background = abOn ? '#f59e0b' : '#4ade80';
    }
    if (ladderEl) {
      const yShift = Math.max(-75, Math.min(75, pitchDeg * 2.2));
      ladderEl.style.transform = `rotate(${rollDeg.toFixed(1)}deg) translateY(${yShift.toFixed(1)}px)`;
    }
    if (rollPtrEl) {
      rollPtrEl.style.transform = `translateX(-50%) rotate(${Math.max(-45, Math.min(45, rollDeg)).toFixed(1)}deg)`;
    }
    if (fpmEl) {
      const fpmY = Math.max(-36, Math.min(36, -aoaDeg * 1.6));
      fpmEl.style.transform = `translate(-50%, calc(-50% + ${fpmY.toFixed(1)}px))`;
    }
    if (pipWrap) {
      const stateKey = fighterSys.ammoLoaded.map((a) => (a ? '1' : '0')).join('');
      if (this._lastFighterPips !== stateKey) {
        this._lastFighterPips = stateKey;
        pipWrap.innerHTML = fighterSys.ammoLoaded.map((a) => `<span class="fh-pip${a ? '' : ' empty'}"></span>`).join('');
      }
    }
    const gunBtn = document.getElementById('fh-btn-gun');
    if (gunBtn) {
      const isFiring = fighterSys.cannonCooldown > 0.01;
      gunBtn.textContent = isFiring ? 'GUN · FIRING' : 'GUN · READY';
      gunBtn.classList.toggle('firing', isFiring);
    }
    const mslCnt = document.getElementById('fh-msl-cnt');
    const mslReload = document.getElementById('fh-msl-reload-fill');
    if (mslCnt || mslReload) {
      let ready = 0;
      let minCd = 99;
      for (let i = 0; i < 6; i++) {
        if (fighterSys.ammoLoaded[i]) ready++;
        else if (fighterSys.ammoCooldown[i] < minCd) minCd = fighterSys.ammoCooldown[i];
      }
      if (mslCnt) mslCnt.textContent = `${ready}/6`;
      if (mslReload) mslReload.style.width = `${ready === 6 ? 100 : Math.round((1 - minCd / 9.0) * 100)}%`;
    }
    if (lockBox) {
      const showLock = fighterSys.screenLockPos.visible && fighterSys.lockState !== 'NONE';
      lockBox.classList.toggle('hidden', !showLock);
      if (showLock) {
        lockBox.style.left = `${(fighterSys.screenLockPos.x * 100).toFixed(1)}%`;
        lockBox.style.top = `${(fighterSys.screenLockPos.y * 100).toFixed(1)}%`;
        lockBox.classList.toggle('locked', fighterSys.lockState === 'LOCKED');
        if (lockLbl) lockLbl.textContent = fighterSys.lockState;
        if (lockRng && fighterSys.lockTarget) {
          const dist = Math.round(vehicle.group.position.distanceTo(fighterSys.lockTarget.pos));
          lockRng.textContent = `${dist}m`;
        }
      }
    }
  }
}
