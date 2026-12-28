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
    this.vehSpeed = document.getElementById('veh-speed');
    this.vehAltWrap = document.getElementById('veh-alt-wrap');
    this.vehAlt = document.getElementById('veh-alt');
    this.vehHpFill = document.getElementById('veh-hp-fill');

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

  updateVehicleHUD(vehicle, scubaState = null) {
    if (!vehicle) {
      this.vehicleHud.classList.add('hidden');
      if (scubaState && scubaState.inWater) {
        this.vehicleHint.classList.remove('hidden');
        const depth = Math.max(0, ((scubaState.waterLevel ?? 14.5) - scubaState.y)).toFixed(1);
        this.vehicleHint.textContent = `SWIM / SCUBA (${depth}m Depth): [WASD] Swim  •  [Q / C] Dive Deep  •  [SPACE / E] Swim Up`;
      } else {
        this.vehicleHint.classList.add('hidden');
      }
      return;
    }
    this.vehicleHud.classList.remove('hidden');
    this.vehicleHint.classList.remove('hidden');
    this.vehName.textContent = vehicle.name;
    const kmh = Math.round(Math.abs(vehicle.speed) * 3.6);
    this.vehSpeed.textContent = kmh;
    if (this.vehSpeedBar) {
      const topKmh = vehicle.type === 'plane' || vehicle.type === 'jet' ? 240 : vehicle.type === 'heli' ? 140 : 120;
      this.vehSpeedBar.style.width = `${Math.min(100, Math.round((kmh / topKmh) * 100))}%`;
    }
    const isAir = vehicle.type === 'heli' || vehicle.type === 'plane' || vehicle.type === 'jet' || vehicle.type === 'flight';
    this.vehAltWrap.classList.toggle('hidden', !isAir);
    if (vehicle.type === 'train') {
      const rem = vehicle.dwellRemaining > 0 ? ` • Departs ${Math.floor(vehicle.dwellRemaining / 60)}:${String(Math.ceil(vehicle.dwellRemaining % 60)).padStart(2, '0')}` : '';
      const camLbl = vehicle.camMode && vehicle.camMode !== 'interior' ? ` • CAM: ${vehicle.camMode.toUpperCase()}` : '';
      this.vehicleHint.textContent = vehicle.seated
        ? `TRAIN SEAT (${vehicle.station || 'LOOP LINE'}${rem}${camLbl}): Drag Mouse 360° • [V] Window / Roof / Exterior • [E / WASD] Stand • [H] Horn • [F] Exit`
        : `TRAIN (${vehicle.station || 'LOOP LINE'}${rem}${camLbl}): [WASD] Walk • [V] Window / Roof / Exterior • [E] Sit • [SPACE] Jump • [H] Horn • [F] Exit`;
    } else if (vehicle.type === 'flight') {
      this.vehAlt.textContent = Math.max(0, Math.round(vehicle.alt || 0));
      const rem = vehicle.dwellRemaining > 0 ? ` • Departs 0:${String(Math.ceil(vehicle.dwellRemaining)).padStart(2, '0')}` : '';
      const phaseTxt = vehicle.phase === 'parked' ? `GATE BOARDING${rem}` : (vehicle.phase || 'IN FLIGHT').replace('_', ' ').toUpperCase();
      this.vehicleHint.textContent = vehicle.seated
        ? `SEAT ${vehicle.seatCode || ''} (${phaseTxt}): Drag Mouse Look 360° • [V] Window / Tail-Fin / Exterior • [E / WASD] Stand • [F] Exit`
        : `CABIN (${phaseTxt}): [WASD] Walk • Drag Mouse / Scroll Look Out • [V] Tail-Fin / Exterior • [E] Sit • [F] Exit`;
    } else if (isAir) {
      this.vehAlt.textContent = Math.max(0, Math.round(vehicle.group.position.y));
      this.vehicleHint.textContent = vehicle.type === 'heli'
        ? 'HELI: [E / SPACE] Fly Up  •  [Q / C] Descend  •  [WASD] Fly  •  [V] Cockpit Cam  •  [F] Exit'
        : `${vehicle.type === 'jet' ? 'EXEC JET' : 'PLANE'}: [E / W] Takeoff & Fly Up  •  [Q / C] Nose Down  •  [V] Cockpit Cam  •  [F] Exit`;
    } else if (vehicle.type === 'boat') {
      this.vehicleHint.textContent = 'BOAT: [W / S] Throttle  •  [A / D] Steer  •  [SPACE] Brake  •  [F] Exit / Dive';
    } else if (vehicle.type === 'truck') {
      this.vehicleHint.textContent = 'TRUCK: [WASD] Drive  •  [SPACE] Air Brake  •  [H] Highway Air Horn  •  [F] Exit';
    } else if (vehicle.type === 'auto') {
      this.vehicleHint.textContent = 'AUTO RICKSHAW: [WASD] Drive  •  [SPACE] Brake  •  [H] Klaxon Horn  •  [F] Exit';
    } else {
      this.vehicleHint.textContent = '[WASD] Drive  •  [SPACE] Brake  •  [H] Horn / Siren  •  [F] Exit';
    }
    this.vehHpFill.style.width = `${Math.max(0, vehicle.hp)}%`;
    this.vehHpFill.style.background = vehicle.hp > 35 ? '#5ca96c' : '#d9483b';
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
    const worldSpanX = 1120; // -560 .. +560
    const worldSpanZ = 820;  // -410 .. +410
    const scale = Math.min(W / worldSpanX, H / worldSpanZ);
    return { cx: W / 2, cy: H / 2, scale, centerX: -20, centerZ: -10 };
  }

  _ensureStaticMapCache(ctx, trainSys) {
    if (typeof ctx?.drawImage !== 'function' || typeof document?.createElement !== 'function') return null;
    const hasTrack = !!(trainSys?.trackPoints2D?.length > 4);
    if (this._staticMapCache && (this._staticMapHasTrack || !hasTrack)) return this._staticMapCache;
    const cw = 960;
    const ch = 900;
    const canvas = document.createElement('canvas');
    canvas.width = cw;
    canvas.height = ch;
    const sctx = canvas.getContext('2d');
    if (!sctx || typeof sctx.fillRect !== 'function') return null;
    const cScale = 0.72;
    const minX = -660;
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

  _renderWorldCartography(ctx, sx, sz, scale, { partnerPos, zones = [], npcs = [], wanted = 0, trainSys = null, playerPos = null } = {}) {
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

    // Partner Pink Locator
    if (partnerPos) {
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
    const { playerPos, playerYaw = 0, partnerPos, zones = [], npcs = [], wanted = 0, trainSys = null } = state;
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

    this._renderWorldCartography(ctx, sx, sz, scale, { partnerPos, zones, npcs, wanted, trainSys, playerPos });

    // Readable Map Labels
    const mapLabels = [
      ['CHANDIL DAM', -10, -245, '#7eeeff'],
      ['WEST AIRPORT T2', -465, 20, '#cbd5e1'],
      ['EAST AIRPORT T1', 375, 20, '#cbd5e1'],
      ['CHANDIL JN.', -340, 62, '#fbbf24'],
      ['CLUB CHANDIL VIP', -242, 245, '#ff8bec'],
      ['OYO #104', -125, 118, '#fca5a5'],
      ['WEST VILLA', -65, -45, '#fde68a'],
      ['UPPER VILLA', 75, -52, '#fbcfe8'],
      ['S.S. +2 HIGH SCHOOL', 0, 268, '#d9f99d'],
      ['AYODHYA RAM MANDIR', 230, 114, '#fed7aa'],
      ['360° AMUSEMENT PARK', 230, 240, '#fde047'],
      ['AQUA WORLD WATER PARK', -242, 14, '#38bdf8'],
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

    // Populate Quick Destination Sidebar list when opened
    if (this.worldMapPins && playerPos) {
      this.worldMapPins.innerHTML = '';
      zones.forEach((z) => {
        const d = Math.round(playerPos.distanceTo(z.pos));
        const btn = document.createElement('button');
        btn.className = 'wm-pin-btn';
        btn.innerHTML = `<span>${z.name}</span><strong style="color:#d6a44e;">${d}m</strong>`;
        btn.onclick = () => {
          if (typeof this._onWaypointSelect === 'function') this._onWaypointSelect(z, 'GPS Waypoint');
          if (this.worldMapStatus) this.worldMapStatus.textContent = `📍 GPS Target: ${z.name} (${d}m)`;
          this.drawWorldMap(this._lastWorldMapState);
        };
        this.worldMapPins.appendChild(btn);
      });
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
      row.innerHTML = `<span>${z.name}</span><span style="color:#d6a44e;font-weight:700;">${d}m</span>`;
      row.onclick = () => onSelect(z);
      this.gpsList.appendChild(row);
    });
  }

  drawMinimap(playerPos, playerYaw, partnerPos, zones, npcs, wanted, trainSys = null) {
    this._lastWorldMapState = { playerPos, playerYaw, partnerPos, zones, npcs, wanted, trainSys };
    if (this.isWorldMapOpen()) this.drawWorldMap(this._lastWorldMapState);

    const deg = (((Math.round((-playerYaw * 180) / Math.PI) % 360) + 360) % 360);
    const dirs = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
    const card = dirs[Math.round(deg / 45) % 8];
    if (this.minimapHeading) {
      this.minimapHeading.textContent = `🧭 ${card} ${String(deg).padStart(3, '0')}°`;
    }
    if (this.minimapWpDist) {
      if (this.waypointPos && playerPos) {
        const wd = Math.round(Math.hypot(this.waypointPos.x - playerPos.x, this.waypointPos.z - playerPos.z));
        this.minimapWpDist.classList.remove('hidden');
        this.minimapWpDist.textContent = wd >= 1000 ? `📍 ${(wd / 1000).toFixed(1)}km` : `📍 ${wd}m`;
      } else {
        this.minimapWpDist.classList.add('hidden');
      }
    }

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

    this._renderWorldCartography(ctx, sx, sz, scale, { partnerPos, zones, npcs, wanted, trainSys, playerPos });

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
      const vg = ctx.createRadialGradient(W / 2, H / 2, 2, W / 2, H / 2, 40);
      vg.addColorStop(0, 'rgba(73, 243, 255, 0.30)');
      vg.addColorStop(1, 'rgba(73, 243, 255, 0)');
      ctx.fillStyle = vg;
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
}
