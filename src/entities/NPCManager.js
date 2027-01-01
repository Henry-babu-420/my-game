import * as THREE from 'three';
import { CharacterRig } from './CharacterRig.js';
import { MixamoFbxController } from './MixamoAnimator.js';
import { mergeStaticSubtree } from '../world/PBRMaps.js';
import {
  createSedanGeometry,
  createSuvGeometry,
  getCarCabinGeos,
  getTruckGeos,
  getAutoGeos,
  createWheelMesh,
  VEHICLE_PBR,
  VEHICLE_SHADOW_GEO,
  VEHICLE_SHADOW_MAT,
  SHARED_EXHAUST_METAL_MAT,
  SHARED_BRUSHED_CHROME_MAT,
  SHARED_DARK_TITANIUM_MAT,
} from './Vehicles.js';
import { SURAJ_POS, SURAJ_2_POS, PANDIT_POS, JAGATI_Y, GARBHAGRIHA_FLOOR_Y } from '../world/RamMandir.js';
import { DJ_KABIR_POS, BARTENDER_POS, BOUNCER_1_POS, BOUNCER_2_POS, CLUB_CX, CLUB_STAGE_Y } from '../world/DJClub.js';
import { LIFEGUARD_POS, RIDE_OPERATOR_POS, JUICE_SHACK_POS, WATER_PARK_DJ_POS } from '../world/WaterPark.js';

export class NPCManager {
  constructor(scene, map) {
    this.scene = scene;
    this.map = map;
    this.npcs = [];
    this.traffic = [];
    this.ejectedDrivers = [];
    this._respawnQueue = [];
    this._tmpDriverPos = new THREE.Vector3();
    // Removed stray red Mixamo Beta_Surface mannequin from West Villa courtyard;
    // shared FBX animation clips remain loaded for jeet.glb/valid characters.
    this.mixamoRig = null;
    this._mixamoActor = null;
    this.spawnTownNPCs();
    this.spawnTraffic();
  }

  playAnimation(name, fadeDuration = 0.22) {
    if (!this.mixamoRig) return false;
    const ok = this.mixamoRig.playAnimation(name, fadeDuration);
    if (ok && this._mixamoActor) {
      this._mixamoActor.manualTimer = 4.0;
    }
    return ok;
  }

  getMixamoDebugState() {
    if (!this.mixamoRig) return null;
    return {
      loaded: this.mixamoRig.loaded,
      currentClip: this.mixamoRig.currentClipName,
      clips: [...this.mixamoRig.clips.keys()],
      pos: {
        x: Number(this.mixamoRig.group.position.x.toFixed(2)),
        y: Number(this.mixamoRig.group.position.y.toFixed(2)),
        z: Number(this.mixamoRig.group.position.z.toFixed(2)),
      },
    };
  }

  dispose() {
    this.mixamoRig?.dispose?.();
  }

  addNPC(id, name, role, preset, pos, rotY = 0, meta = {}) {
    const rig = new CharacterRig(preset, name);
    rig.group.position.copy(pos);
    rig.group.rotation.y = rotY;
    this.scene.add(rig.group);
    const npc = {
      id,
      name,
      role,
      rig,
      homePos: pos.clone(),
      pos: rig.group.position,
      rotY,
      state: 'idle',
      patrolPts: meta.patrolPts || null,
      patrolIdx: 0,
      speed: meta.speed || 2.1,
      baseSpeed: (meta.speed || 1.6) * (0.86 + (this.npcs.length % 7) * 0.06),
      curSpeed: 0,
      velX: 0,
      velZ: 0,
      pauseTimer: 0,
      nextPauseIn: 8 + (this.npcs.length % 11) * 1.4,
      panicTimer: 0,
      panicDirX: 0,
      panicDirZ: 0,
      nightPos: meta.nightPos || pos.clone(),
      dayPos: pos.clone(),
      talkLine: meta.talkLine || `${name}: Sab badhiya hai.`,
      defaultAnim: meta.defaultAnim || 'idle',
      keepPose: !!meta.keepPose,
      isFamilyAlert: meta.isFamilyAlert || false,
      knockTimer: 0,
      attentionTimer: 0,
      inConversation: false,
      greetCooldown: 0,
      kvx: 0,
      kvz: 0,
    };
    this.npcs.push(npc);
    return npc;
  }

  spawnTownNPCs() {
    // West Villa & Fruit Market Residents
    this.addNPC('jeet_papa', 'Fruit Market Owner', 'family_jeet', 'fruit_papa', new THREE.Vector3(-64.2, 0, -13.2), 0, {
      talkLine: 'Fresh mangoes and apples arrived today at Chandil Bazaar!',
    });
    this.addNPC('jeet_maa', 'West Villa Aunty', 'family_jeet', 'maa', new THREE.Vector3(-60.5, 0, -22.5), 0.3, {
      talkLine: 'Have a great day exploring Chandil together!',
    });

    // Upper Villa Residents
    this.addNPC('riya_papa', 'Inspector Sharma (SI)', 'family_riya', 'police', new THREE.Vector3(75, 0, -26.5), 0, {
      isFamilyAlert: false,
      nightPos: new THREE.Vector3(74, 0, -28.5),
      patrolPts: [new THREE.Vector3(70, 0, -26.5), new THREE.Vector3(81, 0, -26.5)],
      talkLine: 'Chandil Police patrolling safely around the neighborhood.',
    });
    this.addNPC('riya_maa', 'Upper Villa Aunty', 'family_riya', 'maa', new THREE.Vector3(73.0, 0, -28.5), 0.4, {
      isFamilyAlert: false,
      nightPos: new THREE.Vector3(73.0, 4.4, -31.0),
      patrolPts: [new THREE.Vector3(70.5, 4.4, -31), new THREE.Vector3(73.5, 4.4, -38)],
      speed: 1.4,
      talkLine: 'Upper rooftop lounge is clean and peaceful today.',
    });
    this.addNPC('riya_bhai', 'Sunny (Kid)', 'family_riya', 'chota_bhai', new THREE.Vector3(77.5, 0, -29.0), -0.3, {
      isFamilyAlert: false,
      nightPos: new THREE.Vector3(77.5, 0, -29.0),
      talkLine: 'Hey! Have you tried the 360° Roller Coaster and Water Park yet?',
    });
    this.addNPC('riya_didi', 'Neha (Resident)', 'family_riya', 'didi', new THREE.Vector3(66.5, 0, -22.5), 0.8, {
      isFamilyAlert: false,
      nightPos: new THREE.Vector3(66.5, 4.4, -35),
      patrolPts: [new THREE.Vector3(66.5, 4.4, -29), new THREE.Vector3(66.5, 4.4, -40)],
      speed: 1.3,
      talkLine: 'Lovely weather in Chandil for a drive to the Dam!',
    });
    this.addNPC('riya_badi_didi', 'Anjali (Resident)', 'family_riya', 'badi_didi', new THREE.Vector3(83.5, 0, -24.0), -0.8, {
      isFamilyAlert: false,
      nightPos: new THREE.Vector3(83.5, 0, -25.5),
      talkLine: 'Enjoy the open world — feel free to visit anytime.',
    });

    // S.S. +2 High School Students
    this.addNPC('friend_rohan', 'Rohan (Classmate)', 'friend', 'student', new THREE.Vector3(-10, 0, 168), 0.5, {
      talkLine: 'Welcome to S.S. +2 High School campus! Morning assembly & classes run daily.',
    });
    this.addNPC('student_1', 'Aman (Student)', 'student', 'student', new THREE.Vector3(14, 0, 174), -0.4, {
      patrolPts: [new THREE.Vector3(14, 0, 166), new THREE.Vector3(14, 0, 184)],
      talkLine: 'Aaj Chandil Dam ghumne ka plan ban raha hai shaam ko.',
    });
    this.addNPC('student_2', 'Priya (Student)', 'student', 'didi', new THREE.Vector3(-16, 0, 182), 1.0, {
      talkLine: 'Great vibes around the college garden and canteen today!',
    });

    // Chandil Police HQ Force ("Police Army": Gate Guards, Watchtower Sentries, Courtyard Patrols, Helipad Crew, Jail Guards)
    this.addNPC('police_officer', 'Chandil Constable', 'police', 'police', new THREE.Vector3(132, 0, 29), Math.PI, {
      patrolPts: [new THREE.Vector3(132, 0, 22), new THREE.Vector3(132, 0, 39)],
      speed: 1.05,
      talkLine: 'Chandil Police HQ active 24x7. Drive safely!',
    });
    this.addNPC('hq_gate_guard_w', 'Gate Guard Tiwari', 'police', 'police', new THREE.Vector3(130.5, 0, 14.2), Math.PI, {
      talkLine: 'Welcome to Chandil Police Headquarters. Gate clear for official & civilian entry.',
    });
    this.addNPC('hq_gate_guard_e', 'Gate Guard Oraon', 'police', 'police', new THREE.Vector3(143.5, 0, 14.2), Math.PI, {
      talkLine: 'Main checkpoint secure! Park politely inside the courtyard.',
    });
    this.addNPC('hq_tower_nw', 'Watchtower Sentry NW', 'police', 'police', new THREE.Vector3(108.5, 4.725, 14.5), Math.PI, {
      keepPose: true,
      talkLine: 'North-West watchtower perimeter clear.',
    });
    this.addNPC('hq_tower_ne', 'Watchtower Sentry NE', 'police', 'police', new THREE.Vector3(165.5, 4.725, 14.5), Math.PI, {
      keepPose: true,
      talkLine: 'North-East watchtower scanning NH-32 corridor.',
    });
    this.addNPC('hq_patrol_1', 'SI Mahto', 'police', 'police', new THREE.Vector3(126, 0, 34), Math.PI / 2, {
      patrolPts: [new THREE.Vector3(125, 0, 34), new THREE.Vector3(143, 0, 34)],
      speed: 1.15,
      talkLine: 'Courtyard patrol squad checking fleet readiness.',
    });
    this.addNPC('hq_patrol_2', 'ASI Toppo', 'police', 'police', new THREE.Vector3(140, 0, 44), -Math.PI / 2, {
      patrolPts: [new THREE.Vector3(144, 0, 44), new THREE.Vector3(127, 0, 44)],
      speed: 1.1,
      talkLine: 'All Police SUVs and Riot Van are fueled and ready.',
    });
    this.addNPC('hq_patrol_3', 'Constable Verma', 'police', 'police', new THREE.Vector3(138, 0, 20), 0, {
      patrolPts: [new THREE.Vector3(138, 0, 18), new THREE.Vector3(138, 0, 42)],
      speed: 1.1,
      talkLine: '24x7 Control Room monitoring Chandil roads.',
    });
    this.addNPC('hq_heli_crew_1', 'Helipad Officer', 'police', 'police', new THREE.Vector3(145.5, 0, 27), Math.PI / 2, {
      talkLine: 'Police Interceptor Chopper on the H-pad is cleared for takeoff [F]!',
    });
    this.addNPC('hq_heli_crew_2', 'Aviation Tech', 'police', 'police', new THREE.Vector3(145.5, 0, 33), Math.PI / 2, {
      talkLine: 'Rotor clearance verified on Police HQ Helipad.',
    });
    this.addNPC('hq_jail_guard_1', 'Lock-Up Guard 1', 'police', 'police', new THREE.Vector3(116.5, 0, 49.5), -Math.PI / 2, {
      talkLine: 'Lock-up cells 1 to 3 secure behind steel bars.',
    });
    this.addNPC('hq_jail_guard_2', 'Lock-Up Guard 2', 'police', 'police', new THREE.Vector3(118.5, 0, 56.5), -Math.PI / 2, {
      talkLine: 'FIR desk and custody wing under 24x7 watch.',
    });
    this.addNPC('oyo_manager', 'OYO / PG Manager', 'oyo', 'student', new THREE.Vector3(-118.5, 0, 109.2), 0, {
      talkLine: 'Welcome to OYO Chandil Residency! Suite #104 ₹600 mein available hai.',
    });

    // Station 1 (Chandil Jn.) Staff & Waiting Passengers
    this.addNPC('stn1_master', 'Station Master Verma', 'station_staff', 'principal', new THREE.Vector3(-335.0, 0.78, 108), -Math.PI / 2, {
      talkLine: 'Chandil Jn. par sabhi 6 trains har chakkar mein 1 minute rukti hain, aaram se chadh sakte ho!',
    });
    this.addNPC('stn1_chai', 'Raju Chaiwala', 'canteen_staff', 'canteen_staff', new THREE.Vector3(-335.5, 0.78, 127.5), -Math.PI / 2, {
      talkLine: 'Garama garam adrak chai aur biscuit lo, train bas aane hi wali hai!',
    });
    this.addNPC('stn1_pass_1', 'Yatri Suresh', 'student', 'fruit_papa', new THREE.Vector3(-342.2, 0.78, 92), -Math.PI / 2, {
      patrolPts: [new THREE.Vector3(-342.2, 0.78, 86), new THREE.Vector3(-342.2, 0.78, 124)],
      speed: 1.1,
      talkLine: 'Ye circular express train poore Chandil city, Airport aur Dam ke paas se ghumti hai!',
    });
    this.addNPC('stn1_pass_2', 'Yatri Meena', 'student', 'didi', new THREE.Vector3(-342.2, 0.78, 122), -Math.PI / 2, {
      talkLine: 'Station par train 1 minute khadi rehti hai, aaram se coach mein baith sakte ho!',
    });

    // Station 2 (Chandil Dam Halt) Staff & Waiting Passengers (strictly ON PF 1, clear of tracks!)
    this.addNPC('stn2_master', 'Station Babu Mishra', 'station_staff', 'principal', new THREE.Vector3(-46.0, 0.78, -86.5), Math.PI, {
      talkLine: 'Chandil Dam Halt par swagat hai! Yahan se seedhe Chandil Jn. ya city round ja sakte hain.',
    });
    this.addNPC('stn2_pass_1', 'Passenger Kunal', 'student', 'student', new THREE.Vector3(-56.0, 0.78, -87.6), Math.PI, {
      patrolPts: [new THREE.Vector3(-62.0, 0.78, -87.6), new THREE.Vector3(-36.0, 0.78, -87.6)],
      speed: 1.15,
      talkLine: 'Dam Halt se train pakadne mein bahut aasani hoti hai!',
    });
    this.addNPC('stn2_pass_2', 'Passenger Kavita', 'student', 'maa', new THREE.Vector3(-34.0, 0.78, -86.8), Math.PI, {
      talkLine: 'Subah ki hawa aur Dam ke paas station ka nazara bahut sundar hai.',
    });

    // Station 3 (Manikui Airport Terminal) Staff & Waiting Passengers
    this.addNPC('stn3_master', 'Station Master Tiwari', 'station_staff', 'principal', new THREE.Vector3(445.0, 0.78, 204), Math.PI / 2, {
      talkLine: 'Manikui Airport Terminal par 6 trains circular loop mein har 1 minute rukti hain!',
    });
    this.addNPC('stn3_chai', 'Bhola Chaiwala', 'canteen_staff', 'canteen_staff', new THREE.Vector3(444.4, 0.78, 224.5), Math.PI / 2, {
      talkLine: 'Garama garam adrak chai aur samosa taiyaar hai, train aane hi wali hai!',
    });
    this.addNPC('stn3_pass_1', 'Traveler Rohit', 'student', 'student', new THREE.Vector3(447.2, 0.78, 212), Math.PI / 2, {
      patrolPts: [new THREE.Vector3(447.2, 0.78, 190), new THREE.Vector3(447.2, 0.78, 226)],
      speed: 1.1,
      talkLine: 'Manikui Terminal se seedhe Foot Overbridge chadho aur Platform 2 se Express pakdo!',
    });

    // Ambient Real Town, Market, Dam & Airport Pedestrians (strictly on sidewalks & plazas!)
    this.addNPC('ped_dam_1', 'Tourist Ankit', 'student', 'student', new THREE.Vector3(41, 18.0, -195), Math.PI, {
      talkLine: 'Chandil Dam ka neela pani aur uunchi laharain ekdum real lag rahi hain!',
    });
    this.addNPC('ped_dam_2', 'Visitor Sneha', 'student', 'didi', new THREE.Vector3(-14, 18.0, -199.8), Math.PI, {
      talkLine: 'Dam ke upar aur niche dono jagah log boating aur swimming enjoy kar rahe hain!',
    });
    this.addNPC('ped_mkt_1', 'Bazaar Shopper', 'student', 'maa', new THREE.Vector3(-56, 0, -12), -0.6, {
      talkLine: 'Chandil Bazaar Fruit Stall has the freshest mangoes and apples in town!',
    });
    this.addNPC('ped_mkt_2', 'Town Walker Ravi', 'student', 'student', new THREE.Vector3(11, 0, -35), 0, {
      patrolPts: [new THREE.Vector3(11, 0, -30), new THREE.Vector3(11, 0, -90)],
      speed: 1.35,
      talkLine: 'Chandil Main Chowk par aaj bahut chahal-pahal hai!',
    });
    this.addNPC('ped_mkt_3', 'Market Lady Asha', 'student', 'badi_didi', new THREE.Vector3(-11, 0, 28), 0, {
      patrolPts: [new THREE.Vector3(-11, 0, 24), new THREE.Vector3(-11, 0, 96)],
      speed: 1.25,
      talkLine: 'College aur Bazaar ke beech hamesha bheed rehti hai.',
    });
    this.addNPC('ped_airport_1', 'Airport Traveler Dev', 'student', 'fruit_papa', new THREE.Vector3(322, 0, 28), Math.PI / 2, {
      talkLine: 'Chandil Regional Airport ke piche se ab circular train bhi guzarti hai!',
    });
    this.addNPC('ped_lake_1', 'Lake Jogger Vicky', 'student', 'chota_bhai', new THREE.Vector3(-171, 0, 35), 0, {
      patrolPts: [new THREE.Vector3(-171, 0, 25), new THREE.Vector3(-171, 0, 118)],
      speed: 2.3,
      talkLine: 'Morning jogging aur Dam Lake ki hawa best combo hai!',
    });

    // Crowd BOTH Massive National Airports (Check-in Agents, Security, Pilots, Cabin Crew & Walking Travelers!)
    this._spawnNationalAirportCrowd({ idPrefix: 'ap1', label: 'East T1', tx: 316, s: 1 });
    this._spawnNationalAirportCrowd({ idPrefix: 'ap2', label: 'West T2', tx: -420, s: -1 });

    // Ayodhya Shri Ram Mandir: Pandit Ji, Seated Beggars (Suraj & Suraj 2), and Real Devotees (Bhakts)
    this._spawnRamMandirPeople();

    // Club Chandil VIP Nightclub: DJ Kabir on stage, Bartender Vicky, Bouncers & Dancing Crowd
    this._spawnDJClubCrowd();

    // Chandil Aqua World Water Park Crew (Lifeguard, Slide Tower Ride Guide, Juice Shack Vendor)
    this._spawnWaterParkCrew();
  }

  _spawnWaterParkCrew() {
    this.addNPC('wp_lifeguard', 'Lifeguard Vikram', 'lifeguard', 'lifeguard', LIFEGUARD_POS.clone(), Math.PI / 2, {
      talkLine: 'Chandil Aqua World mein welcome! Wave Pool deep end 1.5m hai aur sabhi 4 mega slides full safe hain!',
    });
    this.addNPC('wp_ride_op', 'Slide Guide Neha', 'station_staff', 'wp_guide', RIDE_OPERATOR_POS.clone(), -Math.PI / 2, {
      talkLine: 'Seedhe Express Lift [E] lo ya stairs chadhkar 14.5m tower se King Cobra aur Blue Tsunami slides ride karo!',
    });
    this.addNPC('wp_juice_raju', 'Juicewala Raju', 'canteen_staff', 'wp_vendor', JUICE_SHACK_POS.clone(), Math.PI, {
      talkLine: 'Thandi Mango Lassi, Fresh Coconut ya Nimbu Pani lo! Counter ke paas [E] dabao!',
    });
    this.addNPC('wp_dj_aqua', 'DJ Aqua', 'dj', 'dj_pro', WATER_PARK_DJ_POS.clone(), 0, {
      defaultAnim: 'dj_mix',
      keepPose: true,
      talkLine: 'Rain Dance Arena mein welcome! Paani Wala Dance ya Aaj Blue Hai Paani Paani — console pe [E] dabake song change karo!',
    });
  }

  _spawnDJClubCrowd() {
    // 1. Live DJ on Elevated Console Stage with Turntables, Pyro Flame & Cryo Fog
    this.addNPC('dj_kabir', 'DJ Kabir', 'dj', 'dj_pro', DJ_KABIR_POS.clone(), Math.PI, {
      defaultAnim: 'dj_mix',
      keepPose: true,
      talkLine: 'Yo! Club Chandil VIP mein aaj live bass drop, aag aur fog show full tight hai!',
    });

    // 2. Bartender behind the Neon Cocktail & Daru Bar
    this.addNPC('club_bartender', 'Bartender Vicky', 'bartender', 'bartender', BARTENDER_POS.clone(), Math.PI / 2, {
      defaultAnim: 'bartender_pour',
      keepPose: true,
      talkLine: 'Welcome to VIP Bar! Whisky, Vodka, Craft Beer ya Mojito — bar counter pe [E] dabakar order karo!',
    });

    // 3. VIP Security Bouncers flanking Open Entrance Portal
    this.addNPC('club_bouncer_1', 'Bouncer Arjun', 'bouncer', 'bouncer', BOUNCER_1_POS.clone(), Math.PI, {
      talkLine: 'Club Chandil VIP mein aapka swagat hai! Seedhe andar dance floor par jao!',
    });
    this.addNPC('club_bouncer_2', 'Bouncer Vikram', 'bouncer', 'bouncer', BOUNCER_2_POS.clone(), Math.PI, {
      talkLine: 'Andar DJ Kabir full vibe baja raha hai — left mein Daru Bar aur right mein VIP sofa booths hain.',
    });

    // 4. Crowd of 30 Stylish Clubbers Actively Dancing on the Beat-Reactive LED Dance Floor + 4 VIP Booth Guests!
    const dancerPresets = ['club_f1', 'club_m1', 'club_f2', 'club_m2', 'club_f3', 'club_m3'];
    const dancerNames = [
      'Neha', 'Aarav', 'Rhea', 'Kabir', 'Simran', 'Rohan V',
      'Zoya', 'Devansh', 'Tara', 'Karan', 'Mehek', 'Varun',
      'Pooja V', 'Siddharth', 'Anika', 'Vikrant', 'Nandini', 'Aditya',
      'Kiara', 'Ishaan', 'Sanya', 'Arnav', 'Divya', 'Yash',
      'Kritika', 'Pranav', 'Nisha V', 'Dev V', 'Alia', 'Aryan',
    ];
    const dancerCoords = [
      [-255.0, 173.5, 0.2], [-249.0, 172.8, -0.1], [-242.0, 172.4, 0.0], [-235.0, 172.8, 0.2], [-229.0, 173.8, -0.2],
      [-254.5, 178.0, 0.2], [-248.5, 176.8, -0.2], [-242.0, 177.2, 0.1], [-235.5, 177.0, 0.3], [-230.0, 178.5, -0.3],
      [-255.5, 184.5, 0.4], [-249.5, 183.5, 0.1], [-242.2, 182.8, 0.0], [-234.5, 183.5, -0.1], [-228.5, 184.5, -0.4],
      [-255.0, 191.2, 0.2], [-248.2, 190.6, 0.1], [-242.0, 190.2, 0.0], [-235.8, 190.8, -0.1], [-229.0, 191.8, -0.2],
      [-254.2, 198.2, 0.1], [-248.0, 198.8, 0.0], [-242.0, 197.8, 0.1], [-236.0, 198.8, 0.0], [-229.8, 198.2, -0.1],
      [-251.5, 204.2, 0.2], [-245.5, 204.0, 0.1], [-242.0, 204.4, 0.0], [-238.5, 204.0, -0.1], [-232.5, 204.2, -0.2],
    ];
    dancerCoords.forEach(([dx, dz, rot], idx) => {
      const npc = this.addNPC(
        `club_dancer_${idx}`,
        dancerNames[idx % dancerNames.length],
        'club_dancer',
        dancerPresets[idx % dancerPresets.length],
        new THREE.Vector3(dx, 0.04, dz),
        rot,
        {
          defaultAnim: 'dance',
          talkLine: 'Kya DJ beat aur flame-fog show hai yaar! Dance floor pe khade ho jao aur naacho!',
        }
      );
      npc.rig.dancePhase = (idx * 0.61) % (Math.PI * 2);
      npc.rig.danceStyle = idx % 6;
    });

    // 5. VIP Guests hanging out at the Neon Cocktail Bar & Velvet VIP Lounge Booths
    const vipSpots = [
      ['club_vip_1', 'VIP Guest Rahul', 'club_m1', -261.2, 189.0, -Math.PI / 2, 5, 'VIP Bar ki Whisky aur Craft Beer ekdum mast hai!'],
      ['club_vip_2', 'VIP Guest Sana', 'club_f1', -221.2, 185.5, 0.8, 2, 'Yahan VIP booths aur lights bilkul real Mumbai/Ibiza nightclub jaise hain!'],
      ['club_vip_3', 'VIP Guest Ananya', 'club_f3', -221.2, 196.5, 1.0, 3, 'Mirror ball aur laser lights ke saath yeh floor ekdum aag laga raha hai!'],
      ['club_vip_4', 'VIP Guest Kabir S', 'club_m3', -261.2, 199.5, -Math.PI / 2, 1, 'DJ Kabir ka next track suno — bass drop mein poori floor vibrate hoti hai!'],
    ];
    vipSpots.forEach(([id, name, preset, x, z, rot, style, talkLine], idx) => {
      const vip = this.addNPC(id, name, 'club_dancer', preset, new THREE.Vector3(x, 0.04, z), rot, {
        defaultAnim: 'dance',
        talkLine,
      });
      vip.rig.danceStyle = style;
      vip.rig.dancePhase = idx * 1.1;
    });
  }

  _spawnRamMandirPeople() {
    // 1. Chief Pujari inside Garbhagriha actively performing circular Diya Aarti before Shri Ram Lalla
    this.addNPC('mandir_pujari', 'Pandit Ji (Pujari)', 'pujari', 'pujari', PANDIT_POS.clone(), 0, {
      defaultAnim: 'aarti',
      talkLine: 'Jai Shri Ram! Garbhagriha mein aapka swagat hai, Bhagwan Ram Lalla ki Aarti aur Prasad grahan karein.',
    });

    // 2. Two Seated Beggars right outside the Singhdwar Entrance asking humbly for Bhiksha
    this.addNPC('beggar_suraj', 'Suraj', 'beggar', 'beggar_1', SURAJ_POS.clone(), 2.78, {
      defaultAnim: 'beg',
      keepPose: true,
      talkLine: 'Bhagwan ke naam pe kuchh madad kar do babu, Shri Ram ji aapka bhala karenge...',
    });
    this.addNPC('beggar_suraj_2', 'Suraj 2', 'beggar', 'beggar_2', SURAJ_2_POS.clone(), -2.78, {
      defaultAnim: 'beg',
      keepPose: true,
      talkLine: 'Babu ji subah se kuchh nahi khaya hai, Ram Mandir darshan karne aaye ho toh thodi madad kar do...',
    });

    // 3. Devotees standing in silent prayer (Namaste) inside Garbhagriha, Gudh, Rang, Kirtan & Prarthana Mandaps
    const staticBhakts = [
      { id: 'bhakt_1', name: 'Bhakt Mahesh', preset: 'bhakt_m', pos: [226.8, GARBHAGRIHA_FLOOR_Y, 84.5], line: 'Jai Shri Ram! Shri Ram Lalla ki murti aur Garbhagriha ka tez adbhut hai!' },
      { id: 'bhakt_2', name: 'Bhakt Sita Devi', preset: 'bhakt_f', pos: [233.2, GARBHAGRIHA_FLOOR_Y, 84.8], line: 'Pandit ji subah se Ram Lalla ki aarti aur pooja kar rahe hain, dil shant ho gaya.' },
      { id: 'bhakt_3', name: 'Bhakt Gopal', preset: 'bhakt_m', pos: [226.5, JAGATI_Y, 68.5], line: 'Itna bada Bansi Paharpur patthar aur white Makrana marble ka mandir bilkul Ayodhya jaisa hai!' },
      { id: 'bhakt_4', name: 'Bhakt Radha', preset: 'bhakt_f', pos: [233.5, JAGATI_Y, 58.2], line: 'Jai Siya Ram! Mandap ka ghanta bajake man ko bahut sukoon mila.' },
      { id: 'bhakt_5', name: 'Bhakt Mohan', preset: 'student', pos: [212.8, JAGATI_Y, 71.5], line: 'Kirtan Mandap aur Shikhara ki uunchai dekhkar aankhein bhar aayin.' },
      { id: 'bhakt_6', name: 'Bhakt Lakshmi', preset: 'maa', pos: [247.2, JAGATI_Y, 71.8], line: 'Prarthana Mandap mein sab bhakt milkar Prabhu Shri Ram ka naam le rahe hain.' },
    ];
    for (const b of staticBhakts) {
      this.addNPC(b.id, b.name, 'devotee', b.preset, new THREE.Vector3(b.pos[0], b.pos[1], b.pos[2]), 0, {
        defaultAnim: 'namaste',
        talkLine: b.line,
      });
    }

    // 4. Walking Devotees doing Clockwise Parikrama on Jagati & visiting Courtyard
    this.addNPC('bhakt_parikrama_1', 'Parikrama Bhakt Hari', 'devotee', 'bhakt_m', new THREE.Vector3(205.5, JAGATI_Y, 44), 0, {
      speed: 1.35,
      patrolPts: [
        new THREE.Vector3(205.5, JAGATI_Y, 44),
        new THREE.Vector3(205.5, JAGATI_Y, 102),
        new THREE.Vector3(254.5, JAGATI_Y, 102),
        new THREE.Vector3(254.5, JAGATI_Y, 44),
      ],
      talkLine: 'Main Garbhagriha ki Parikrama laga raha hoon, Jai Shri Ram!',
    });
    this.addNPC('bhakt_parikrama_2', 'Yatri Anjali', 'devotee', 'bhakt_f', new THREE.Vector3(254.5, JAGATI_Y, 96), Math.PI, {
      speed: 1.25,
      patrolPts: [
        new THREE.Vector3(254.5, JAGATI_Y, 96),
        new THREE.Vector3(254.5, JAGATI_Y, 42),
        new THREE.Vector3(205.5, JAGATI_Y, 42),
        new THREE.Vector3(205.5, JAGATI_Y, 96),
      ],
      talkLine: 'Ram Mandir ke charo taraf ghumne ke baad Bahar Suraj aur Suraj 2 ki bhi madad zaroor karna.',
    });
    this.addNPC('bhakt_yard_1', 'Shraddhalu Vivek', 'devotee', 'fruit_papa', new THREE.Vector3(218, 0.02, 31), 0, {
      speed: 1.3,
      patrolPts: [new THREE.Vector3(217.5, 0.02, 29), new THREE.Vector3(217.5, 0.02, 42), new THREE.Vector3(220.5, 0.02, 29)],
      talkLine: 'Singhdwar par elephant-lion dhwarpal aur uunchi seedhiyan ekdum shahi lagti hain!',
    });
    this.addNPC('bhakt_yard_2', 'Shraddhalu Kavya', 'devotee', 'didi', new THREE.Vector3(244, 0.02, 32), Math.PI, {
      speed: 1.25,
      patrolPts: [new THREE.Vector3(244, 0.02, 32), new THREE.Vector3(246, 0.02, 48), new THREE.Vector3(242, 0.02, 29)],
      talkLine: 'Jai Shri Ram! Pooja ka prasad lene Pandit Ji ke paas ja rahi hoon.',
    });
  }

  _spawnNationalAirportCrowd({ idPrefix, label, tx, s }) {
    const faceCheckin = s > 0 ? -Math.PI / 2 : Math.PI / 2;
    const faceApron = s > 0 ? Math.PI / 2 : -Math.PI / 2;
    const carriers = ['Air India', 'IndiGo', 'Akasa Air'];
    [14, 42, 80].forEach((dz, i) => {
      this.addNPC(`${idPrefix}_agent_${i}`, `${carriers[i]} Desk (${label})`, 'airport_staff', 'airport_agent', new THREE.Vector3(tx - s * 7.8, 0.08, dz), faceCheckin, {
        talkLine: `${carriers[i]} counter par aapka swagat hai! Flights har 25 second ke stop ke baad fly karti hain.`,
      });
    });
    [22, 86].forEach((sz, i) => {
      this.addNPC(`${idPrefix}_cisf_${i}`, `CISF Officer ${i + 1}`, 'airport_security', 'airport_security', new THREE.Vector3(tx - s * 0.8, 0.08, sz - 0.3), faceCheckin, {
        talkLine: 'Security check clear karke aap seedhe Gate 1, 2 ya 3 se runway dekh sakte hain.',
      });
    });
    this.addNPC(`${idPrefix}_pilot_1`, `Capt. Sharma (${label})`, 'airport_crew', 'pilot', new THREE.Vector3(tx + s * 14.5, 0.08, 12), faceApron, {
      patrolPts: [new THREE.Vector3(tx + s * 14.5, 0.08, 10), new THREE.Vector3(tx + s * 14.5, 0.08, 52)],
      speed: 1.5,
      talkLine: 'Flight deck ready hai! Aaj Chandil National aur Subarnarekha Airport dono par full traffic hai.',
    });
    this.addNPC(`${idPrefix}_pilot_2`, `Capt. Rao (${label})`, 'airport_crew', 'pilot', new THREE.Vector3(tx + s * 15.2, 0.08, 96), faceApron, {
      talkLine: 'Airbus takeoff aur landing ke liye Runway bilkul clear hai.',
    });
    this.addNPC(`${idPrefix}_crew_1`, `Crew Neha (${label})`, 'airport_crew', 'air_crew', new THREE.Vector3(tx + s * 13.5, 0.08, 55), faceApron, {
      talkLine: 'Namaste! Boarding Gate par flight 25 second rukti hai.',
    });
    this.addNPC(`${idPrefix}_crew_2`, `Crew Pooja (${label})`, 'airport_crew', 'air_crew', new THREE.Vector3(tx + s * 13.5, 0.08, 84), faceApron, {
      talkLine: 'Aap lounge seats par baith kar flight takeoff dekh sakte ho!',
    });
    const travelerSpecs = [
      { n: 'Passenger Raj', p: 'student', x: tx - s * 13.5, z: 50, pz: 18, spd: 1.35 },
      { n: 'Passenger Simran', p: 'didi', x: tx - s * 12.0, z: 32, pz: 68, spd: 1.25 },
      { n: 'Business Man Vikram', p: 'principal', x: tx - s * 5.0, z: 54, pz: 24, spd: 1.4 },
      { n: 'Traveler Ananya', p: 'badi_didi', x: tx + s * 7.5, z: 16, pz: 52, spd: 1.2 },
      { n: 'Student Kabir', p: 'chota_bhai', x: tx + s * 8.0, z: 90, pz: 56, spd: 1.3 },
      { n: 'Tourist Meera', p: 'maa', x: tx + s * 12.5, z: 24, pz: null, spd: 0 },
      { n: 'Traveler Arjun', p: 'fruit_papa', x: tx + s * 12.5, z: 68, pz: null, spd: 0 },
      { n: 'Flyer Nisha', p: 'didi', x: tx - s * 11.5, z: 82, pz: null, spd: 0 },
      { n: 'Ground Crew Ravi', p: 'peon', x: tx + s * 24.5, z: 42, pz: 94, spd: 1.45 },
    ];
    travelerSpecs.forEach((tr, i) => {
      this.addNPC(`${idPrefix}_pax_${i}`, tr.n, 'airport_passenger', tr.p, new THREE.Vector3(tr.x, 0.08, tr.z), faceApron, {
        patrolPts: tr.pz !== null ? [new THREE.Vector3(tr.x, 0.08, tr.z), new THREE.Vector3(tr.x, 0.08, tr.pz)] : null,
        speed: tr.spd || 1.2,
        talkLine: `${label} terminal kitna bada aur real hai! Planes har 25 second mein Gate par rukte hain.`,
      });
    });
  }

  spawnTraffic() {
    const carColors = [0xe2e8f0, 0x94a3b8, 0x475569, 0x7f1d1d, 0x1e3a5f, 0xd6d3d1, 0x3b4d3e, 0x52525b];
    const truckColors = [0xd97706, 0x1d4ed8, 0xb91c1c, 0x047857, 0x7c2d12];
    const busColors = [0xf59e0b, 0x1d4ed8, 0xdc2626, 0x0f766e];
    const bikeColors = [0xb22222, 0x1e40af, 0x1f2937, 0xd97706, 0x0f766e, 0x4b5563];
    const cycleColors = [0x15803d, 0x1d4ed8, 0xb91c1c, 0x475569];
    // 34 mixed Indian road traffic slots (16 active on LOW, 26 on MED, 34 on HIGH) — left-side driving, shoulder cycles, heavy outer lanes
    const loops = [
      // Core 16 (LOW + MED + HIGH): balanced mix of all 6 archetypes
      { type: 'car', label: 'City Sedan', axis: 'x', fixed: -3.4, dir: 1, pos: -220, color: carColors[0], min: -270, max: 270, spd: 12.2 },
      { type: 'truck', label: 'Tata Cargo Truck', axis: 'x', fixed: 3.4, dir: -1, pos: 185, color: truckColors[0], min: -270, max: 270, spd: 9.4 },
      { type: 'bus', label: 'Chandil City Bus', axis: 'x', fixed: -3.4, dir: 1, pos: 35, color: busColors[0], min: -270, max: 270, spd: 9.8 },
      { type: 'auto', label: 'Bajaj Auto', axis: 'x', fixed: 3.4, dir: -1, pos: -55, color: 0xfacc15, min: -270, max: 270, spd: 8.6 },
      { type: 'bike', label: 'Splendor Bike', axis: 'x', fixed: -2.4, dir: 1, pos: -95, color: bikeColors[0], min: -270, max: 270, spd: 13.8 },
      { type: 'cycle', label: 'Hero Cycle', axis: 'x', fixed: -5.2, dir: 1, pos: -20, color: cycleColors[0], min: -270, max: 270, spd: 3.9 },
      { type: 'suv', label: 'Chandil SUV', axis: 'z', fixed: 3.4, dir: 1, pos: 40, color: carColors[4], min: -102, max: 130, spd: 12.0 },
      { type: 'truck', label: 'Highway Lorry', axis: 'z', fixed: 176.5, dir: -1, pos: 95, color: truckColors[1], min: -102, max: 325, spd: 9.6 },
      { type: 'bus', label: 'Jharkhand State Bus', axis: 'x', fixed: 143, dir: 1, pos: -110, color: busColors[1], min: -270, max: 270, spd: 10.2 },
      { type: 'car', label: 'Market Sedan', axis: 'x', fixed: 263, dir: -1, pos: 110, color: carColors[3], min: -270, max: 270, spd: 12.4 },
      { type: 'police_car', label: 'Police Patrol', axis: 'x', fixed: 3.4, dir: -1, pos: 95, color: 0xf1f5f9, min: -270, max: 270, spd: 13.2 },
      { type: 'auto', label: 'Station Auto', axis: 'z', fixed: 283, dir: 1, pos: 25, color: 0xfacc15, min: -102, max: 325, spd: 8.8 },
      { type: 'bike', label: 'Pulsar Bike', axis: 'x', fixed: 2.4, dir: -1, pos: -145, color: bikeColors[1], min: -270, max: 270, spd: 14.2 },
      { type: 'cycle', label: 'Atlas Cycle', axis: 'x', fixed: 5.2, dir: -1, pos: 65, color: cycleColors[1], min: -270, max: 270, spd: 3.8 },
      { type: 'suv', label: 'Dam Link SUV', axis: 'x', fixed: -108.5, dir: 1, pos: -140, color: carColors[5], min: -170, max: 265, spd: 12.6 },
      { type: 'bike', label: 'Apache Bike', axis: 'z', fixed: 177.2, dir: -1, pos: 230, color: bikeColors[2], min: -102, max: 325, spd: 13.6 },
      // Tier +10 (MED + HIGH -> 26 total)
      { type: 'car', label: 'Town Sedan', axis: 'x', fixed: -3.4, dir: 1, pos: -165, color: carColors[2], min: -270, max: 270, spd: 12.8 },
      { type: 'truck', label: 'Cement Carrier', axis: 'x', fixed: 263, dir: -1, pos: -60, color: truckColors[2], min: -270, max: 270, spd: 9.2 },
      { type: 'bus', label: 'Express Bus', axis: 'z', fixed: 283, dir: 1, pos: 160, color: busColors[2], min: -102, max: 325, spd: 10.0 },
      { type: 'auto', label: 'Bazaar Auto', axis: 'x', fixed: 143, dir: 1, pos: 45, color: 0xfacc15, min: -270, max: 270, spd: 8.4 },
      { type: 'suv', label: 'Station SUV', axis: 'z', fixed: 283, dir: 1, pos: -45, color: carColors[6], min: -102, max: 325, spd: 12.5 },
      { type: 'bike', label: 'Street Scooter', axis: 'x', fixed: 142.2, dir: 1, pos: 140, color: bikeColors[3], min: -270, max: 270, spd: 12.8 },
      { type: 'cycle', label: 'Campus Cycle', axis: 'z', fixed: 5.2, dir: 1, pos: -45, color: cycleColors[2], min: -102, max: 130, spd: 4.1 },
      { type: 'car', label: 'Metro Hatchback', axis: 'x', fixed: 3.4, dir: -1, pos: -180, color: carColors[7], min: -270, max: 270, spd: 11.9 },
      { type: 'truck', label: 'Timber Lorry', axis: 'x', fixed: -108.5, dir: 1, pos: 95, color: truckColors[3], min: -170, max: 265, spd: 9.5 },
      { type: 'bike', label: 'Commuter Bike', axis: 'z', fixed: -3.0, dir: -1, pos: 75, color: bikeColors[4], min: -102, max: 130, spd: 13.4 },
      // Tier +8 (HIGH -> 34 total)
      { type: 'car', label: 'Bypass Sedan', axis: 'z', fixed: 176.5, dir: -1, pos: -10, color: carColors[1], min: -102, max: 325, spd: 13.0 },
      { type: 'bus', label: 'School Transit Bus', axis: 'x', fixed: -3.4, dir: 1, pos: 165, color: busColors[3], min: -270, max: 270, spd: 9.6 },
      { type: 'truck', label: 'Freight Truck', axis: 'x', fixed: 143, dir: 1, pos: -210, color: truckColors[4], min: -270, max: 270, spd: 9.1 },
      { type: 'auto', label: 'Subarnarekha Auto', axis: 'x', fixed: -108.5, dir: 1, pos: -40, color: 0xfacc15, min: -170, max: 265, spd: 8.7 },
      { type: 'suv', label: 'Executive SUV', axis: 'x', fixed: 263, dir: -1, pos: 210, color: carColors[0], min: -270, max: 270, spd: 13.2 },
      { type: 'bike', label: 'City Scooter', axis: 'x', fixed: 262.2, dir: -1, pos: -195, color: bikeColors[5], min: -270, max: 270, spd: 13.0 },
      { type: 'cycle', label: 'Bazaar Cycle', axis: 'x', fixed: -110.5, dir: 1, pos: 60, color: cycleColors[3], min: -170, max: 265, spd: 3.7 },
      { type: 'car', label: 'Riverfront Sedan', axis: 'z', fixed: -176.5, dir: 1, pos: 45, color: carColors[4], min: -102, max: 325, spd: 12.1 },
    ];
    const makeTrafficTex = (w, h, fn, srgb = true) => {
      const c = document.createElement('canvas');
      c.width = w;
      c.height = h;
      fn(c.getContext('2d'), w, h);
      const tex = new THREE.CanvasTexture(c);
      if (srgb) tex.colorSpace = THREE.SRGBColorSpace;
      tex.anisotropy = 4;
      return tex;
    };
    const plateTex = makeTrafficTex(256, 64, (ctx, w, h) => {
      ctx.fillStyle = '#f1f5f9';
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 5;
      ctx.strokeRect(2, 2, w - 4, h - 4);
      ctx.fillStyle = '#1d4ed8';
      ctx.fillRect(4, 4, 28, h - 8);
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 12px sans-serif';
      ctx.fillText('IND', 7, 42);
      ctx.fillStyle = '#0f172a';
      ctx.font = 'bold 26px monospace';
      ctx.fillText('JH 05 AM 2408', 40, 42);
    });
    const busRouteTex = makeTrafficTex(256, 64, (ctx, w, h) => {
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#f59e0b';
      ctx.font = 'bold 22px monospace';
      ctx.textAlign = 'center';
      ctx.fillText('CHANDIL - JAMSHEDPUR', w / 2, 40);
    });
    const busSideTex = makeTrafficTex(512, 256, (ctx, w, h) => {
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(0, 0, w, h);
      // Window band with framed sliding mullions & dark seat silhouettes
      ctx.fillStyle = '#0f2538';
      ctx.fillRect(16, 28, w - 32, 92);
      ctx.fillStyle = '#1e293b';
      for (let x = 24; x < w - 36; x += 56) {
        ctx.fillRect(x + 8, 56, 32, 60); // seat-back silhouette
        ctx.fillStyle = '#334155';
        ctx.fillRect(x + 50, 28, 6, 92); // mullion
        ctx.fillStyle = '#1e293b';
      }
      // Lower transit stripe + grime
      ctx.fillStyle = '#d97706';
      ctx.fillRect(0, 134, w, 24);
      ctx.fillStyle = '#1e3a5f';
      ctx.fillRect(0, 158, w, 74);
      const gg = ctx.createLinearGradient(0, h - 42, 0, h);
      gg.addColorStop(0, 'rgba(20,18,16,0)');
      gg.addColorStop(1, 'rgba(20,18,16,0.45)');
      ctx.fillStyle = gg;
      ctx.fillRect(0, h - 42, w, 42);
    });

    this._trafficShared = {
      sedanGeo: createSedanGeometry(),
      suvGeo: createSuvGeometry(),
      cabinGeos: getCarCabinGeos(),
      truckGeos: getTruckGeos(),
      autoGeos: getAutoGeos(),
      glassMat: new THREE.MeshStandardMaterial({
        color: 0x0d2238,
        metalness: 0.28,
        roughness: 0.04,
        envMapIntensity: 2.0,
        transparent: true,
        opacity: 0.38,
        depthWrite: false,
      }),
      driverClothMat: new THREE.MeshStandardMaterial({ color: 0x3b4d63, roughness: 0.82 }),
      driverShirtAlt: new THREE.MeshStandardMaterial({ color: 0x8f3a2e, roughness: 0.82 }),
      skinMat: new THREE.MeshStandardMaterial({ color: 0xc58c64, roughness: 0.65 }),
      helmetMat: new THREE.MeshStandardMaterial({ color: 0x161920, metalness: 0.48, roughness: 0.20, envMapIntensity: 1.4 }),
      chromeMat: SHARED_BRUSHED_CHROME_MAT,
      darkMat: new THREE.MeshStandardMaterial({ color: 0x161a20, roughness: 0.90 }),
      seatMat: new THREE.MeshStandardMaterial({ color: 0x241d18, roughness: 0.72 }),
      hlMat: new THREE.MeshStandardMaterial({ color: 0xfff6dc, emissive: 0xffeec0, emissiveIntensity: 1.0 }),
      tlMat: new THREE.MeshStandardMaterial({ color: 0xb91c1c, emissive: 0xff2222, emissiveIntensity: 1.05 }),
      tlBrakeMat: new THREE.MeshStandardMaterial({ color: 0xff2222, emissive: 0xff3322, emissiveIntensity: 2.85 }),
      hlConeMat: new THREE.MeshBasicMaterial({ color: 0xfff5d6, transparent: true, opacity: 0.08, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }),
      plateMat: new THREE.MeshStandardMaterial({ map: plateTex, roughness: 0.45, metalness: 0.15 }),
      busRouteMat: new THREE.MeshStandardMaterial({ map: busRouteTex, emissive: 0xf59e0b, emissiveIntensity: 0.35 }),
      busSideMat: new THREE.MeshStandardMaterial({ map: busSideTex, roughness: 0.36, metalness: 0.24 }),
      truckRearMat: new THREE.MeshStandardMaterial({ map: VEHICLE_PBR.truckRearTex, roughness: 0.46, metalness: 0.16, normalMap: VEHICLE_PBR.timberNorm, roughnessMap: VEHICLE_PBR.timberRough }),
      truckMotifMat: new THREE.MeshStandardMaterial({ map: VEHICLE_PBR.truckMotifTex, roughness: 0.42, metalness: 0.20 }),
      timberMat: new THREE.MeshStandardMaterial({ color: 0x7a4e2a, roughness: 0.84, metalness: 0.05, normalMap: VEHICLE_PBR.timberNorm, roughnessMap: VEHICLE_PBR.timberRough }),
      tarpMat: new THREE.MeshStandardMaterial({ color: 0x2e3b4e, roughness: 0.90, metalness: 0.02, normalMap: VEHICLE_PBR.canopyNorm, roughnessMap: VEHICLE_PBR.canopyRough }),
      autoCanopyMat: new THREE.MeshStandardMaterial({ color: 0x1a1e24, roughness: 0.90, metalness: 0.02, normalMap: VEHICLE_PBR.canopyNorm, roughnessMap: VEHICLE_PBR.canopyRough, side: THREE.DoubleSide }),
      bodyMatCache: new Map(),
      staticTemplates: new Map(),
    };
    for (const cfg of loops) {
      this._spawnSingleTraffic(cfg);
    }
  }

  _spawnSingleTraffic(cfg) {
    const sh = this._trafficShared;
    const group = new THREE.Group();
    const wheels = [];
    const tType = cfg.type || 'car';

    if (tType === 'cycle') {
      for (const wz of [0.62, -0.62]) {
        const w = createWheelMesh(0.35, 0.06, true, 'traffic_thin');
        w.position.set(0, 0.35, wz);
        group.add(w);
        wheels.push(w);
      }
    } else if (tType === 'bike') {
      for (const wz of [0.72, -0.72]) {
        const w = createWheelMesh(0.35, 0.15, false, 'traffic');
        w.position.set(0, 0.35, wz);
        group.add(w);
        wheels.push(w);
      }
    } else if (tType === 'auto') {
      const wf = createWheelMesh(0.26, 0.16, false, 'traffic');
      wf.position.set(0, 0.26, 1.05);
      group.add(wf);
      wheels.push(wf);
      for (const wx of [-0.60, 0.60]) {
        const wr = createWheelMesh(0.26, 0.16, false, 'traffic');
        wr.position.set(wx, 0.26, -0.92);
        group.add(wr);
        wheels.push(wr);
      }
    } else if (tType === 'truck') {
      for (const [wx, wz] of [[-1.02, 2.05], [1.02, 2.05], [-1.02, -0.85], [1.02, -0.85], [-1.02, -2.05], [1.02, -2.05]]) {
        const w = createWheelMesh(0.50, 0.30, false, 'traffic');
        w.position.set(wx, 0.50, wz);
        group.add(w);
        wheels.push(w);
      }
    } else if (tType === 'bus') {
      for (const [wx, wz] of [[-1.05, 2.55], [1.05, 2.55], [-1.05, -2.35], [1.05, -2.35]]) {
        const w = createWheelMesh(0.48, 0.28, false, 'traffic');
        w.position.set(wx, 0.48, wz);
        group.add(w);
        wheels.push(w);
      }
    } else {
      for (const [wx, wz] of [[-0.92, 1.32], [0.92, 1.32], [-0.92, -1.32], [0.92, -1.32]]) {
        const w = createWheelMesh(0.37, 0.24, false, 'traffic');
        w.position.set(wx, 0.37, wz);
        group.add(w);
        wheels.push(w);
      }
    }

    const tmplKey = `${tType}:${cfg.color}`;
    let tmpl = sh.staticTemplates.get(tmplKey);
    if (!tmpl) {
      tmpl = new THREE.Group();
      if (tType === 'cycle') {
        const fKey = `cycle:${cfg.color}`;
        let frameMat = sh.bodyMatCache.get(fKey);
        if (!frameMat) {
          frameMat = new THREE.MeshStandardMaterial({ color: cfg.color, metalness: 0.65, roughness: 0.28 });
          sh.bodyMatCache.set(fKey, frameMat);
        }
        // Thin diamond tubular steel frame (top tube, down tube, seat tube, chainstays, seatstays, fork)
        const topTube = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.62, 6), frameMat);
        topTube.rotation.x = Math.PI / 2;
        topTube.position.set(0, 0.80, 0.10);
        const downTube = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.68, 6), frameMat);
        downTube.rotation.x = 0.78;
        downTube.position.set(0, 0.56, 0.18);
        const seatTube = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.54, 6), frameMat);
        seatTube.rotation.x = -0.22;
        seatTube.position.set(0, 0.60, -0.14);
        const fork = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.014, 0.62, 6), frameMat);
        fork.position.set(0, 0.66, 0.50);
        fork.rotation.x = 0.22;
        for (const sx of [-0.04, 0.04]) {
          const stay = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.54, 6), frameMat);
          stay.rotation.x = Math.PI / 2;
          stay.position.set(sx, 0.36, -0.34);
          const sStay = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.60, 6), frameMat);
          sStay.rotation.x = -0.82;
          sStay.position.set(sx, 0.56, -0.38);
          tmpl.add(stay, sStay);
        }
        // Curved thin mudguards + sprung saddle + chrome handlebars + grips + carrier
        for (const mz of [0.62, -0.62]) {
          const guard = new THREE.Mesh(new THREE.TorusGeometry(0.37, 0.016, 6, 12, Math.PI * 0.72), frameMat);
          guard.rotation.y = Math.PI / 2;
          guard.position.set(0, 0.35, mz);
          tmpl.add(guard);
        }
        const saddle = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.05, 0.24), sh.seatMat);
        saddle.position.set(0, 0.89, -0.22);
        const hBar = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.54, 8), sh.chromeMat);
        hBar.rotation.z = Math.PI / 2;
        hBar.position.set(0, 0.98, 0.42);
        const rack = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.02, 0.40), sh.chromeMat);
        rack.position.set(0, 0.73, -0.54);
        const torso = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.44, 0.18), sh.driverShirtAlt);
        torso.position.set(0, 1.18, -0.14);
        torso.rotation.x = 0.18;
        const head = new THREE.Mesh(new THREE.SphereGeometry(0.115, 10, 8), sh.skinMat);
        head.position.set(0, 1.50, -0.08);
        tmpl.add(topTube, downTube, seatTube, fork, saddle, hBar, rack, torso, head);
      } else if (tType === 'bike') {
        const bKey = `bike:${cfg.color}`;
        let tankMat = sh.bodyMatCache.get(bKey);
        if (!tankMat) {
          tankMat = new THREE.MeshStandardMaterial({ color: cfg.color, metalness: 0.72, roughness: 0.18 });
          sh.bodyMatCache.set(bKey, tankMat);
        }
        const engine = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 0.30, 10), sh.chromeMat);
        engine.rotation.z = Math.PI / 2;
        engine.position.set(0, 0.48, 0.06);
        const tank = new THREE.Mesh(new THREE.SphereGeometry(0.24, 14, 10), tankMat);
        tank.scale.set(0.76, 0.64, 1.36);
        tank.position.set(0, 0.88, 0.24);
        const seat = new THREE.Mesh(new THREE.CapsuleGeometry(0.14, 0.52, 4, 8), sh.darkMat);
        seat.rotation.x = Math.PI / 2;
        seat.scale.set(1.0, 0.66, 1.0);
        seat.position.set(0, 0.78, -0.28);
        for (const fx of [-0.09, 0.09]) {
          const forkTube = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.020, 0.68, 8), sh.chromeMat);
          forkTube.position.set(fx, 0.66, 0.56);
          forkTube.rotation.x = 0.24;
          const mirror = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.04, 0.03), sh.darkMat);
          mirror.position.set(fx * 2.8, 1.12, 0.46);
          tmpl.add(forkTube, mirror);
        }
        const fGuard = new THREE.Mesh(new THREE.TorusGeometry(0.37, 0.04, 6, 12, Math.PI * 0.72), tankMat);
        fGuard.rotation.y = Math.PI / 2;
        fGuard.position.set(0, 0.35, 0.72);
        const hBar = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.62, 8), sh.darkMat);
        hBar.rotation.z = Math.PI / 2;
        hBar.position.set(0, 1.03, 0.46);
        const muffler = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.86, 8), sh.chromeMat);
        muffler.rotation.x = Math.PI / 2;
        muffler.position.set(0.17, 0.39, -0.32);
        const lamp = new THREE.Mesh(new THREE.CircleGeometry(0.10, 10), sh.hlMat);
        lamp.position.set(0, 0.94, 0.62);
        const torso = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.48, 0.22), sh.driverClothMat);
        torso.position.set(0, 1.18, -0.10);
        torso.rotation.x = 0.24;
        const helmet = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 8), sh.helmetMat);
        helmet.position.set(0, 1.52, -0.02);
        tmpl.add(engine, tank, seat, fGuard, hBar, muffler, lamp, torso, helmet);
      } else if (tType === 'auto') {
        let greenMat = sh.bodyMatCache.get('auto_green');
        if (!greenMat) {
          greenMat = new THREE.MeshStandardMaterial({ color: 0x0f6d3a, roughness: 0.44, metalness: 0.16 });
          sh.bodyMatCache.set('auto_green', greenMat);
        }
        let yellowMat = sh.bodyMatCache.get('auto_yellow');
        if (!yellowMat) {
          yellowMat = new THREE.MeshStandardMaterial({ color: 0xf5c418, roughness: 0.38, metalness: 0.20 });
          sh.bodyMatCache.set('auto_yellow', yellowMat);
        }
        const tub = new THREE.Mesh(sh.autoGeos.tubGeo, greenMat);
        const cowl = new THREE.Mesh(sh.autoGeos.cowlGeo, greenMat);
        const cowlBrow = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.11, 0.42), yellowMat);
        cowlBrow.position.set(0, 1.05, 0.94);
        const waistL = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.15, 1.58), yellowMat);
        waistL.position.set(-0.62, 0.72, -0.44);
        const waistR = waistL.clone();
        waistR.position.x = 0.62;
        // Ribbed matte canvas canopy + curved windshield + wiper + driver + guard bars
        const canopyTop = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.64, 1.72, 12, 1, false, -Math.PI / 2, Math.PI), sh.autoCanopyMat);
        canopyTop.rotation.z = Math.PI / 2;
        canopyTop.rotation.y = Math.PI / 2;
        canopyTop.position.set(0, 1.54, -0.22);
        const canopyRear = new THREE.Mesh(new THREE.BoxGeometry(1.22, 0.64, 0.08), sh.autoCanopyMat);
        canopyRear.position.set(0, 1.24, -1.24);
        const windshield = new THREE.Mesh(new THREE.PlaneGeometry(0.96, 0.56), sh.glassMat);
        windshield.position.set(0, 1.32, 0.88);
        windshield.rotation.x = -0.30;
        const drvTorso = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.38, 0.20), sh.driverClothMat);
        drvTorso.position.set(0, 1.02, 0.42);
        const drvHead = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 8), sh.skinMat);
        drvHead.position.set(0, 1.32, 0.42);
        const hl = new THREE.Mesh(new THREE.CircleGeometry(0.12, 10), sh.hlMat);
        hl.position.set(0, 0.74, 1.22);
        const plateR = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.09, 0.03), sh.plateMat);
        plateR.position.set(0, 0.52, -1.32);
        tmpl.add(tub, cowl, cowlBrow, waistL, waistR, canopyTop, canopyRear, windshield, drvTorso, drvHead, hl, plateR);
      } else if (tType === 'truck') {
        let cabMat = sh.bodyMatCache.get(`truck:${cfg.color}`);
        if (!cabMat) {
          cabMat = new THREE.MeshStandardMaterial({ color: cfg.color, metalness: 0.45, roughness: 0.32 });
          sh.bodyMatCache.set(`truck:${cfg.color}`, cabMat);
        }
        // Sculpted Indian Highway Truck Cab (reusing truckGeos.cabLowerGeo!) + Slatted Timber Bed + Creased Tarp + HORN OK PLEASE
        const cabLower = new THREE.Mesh(sh.truckGeos.cabLowerGeo, cabMat);
        cabLower.scale.set(0.94, 0.94, 0.88);
        cabLower.position.set(0, 0, -0.35);
        cabLower.castShadow = true;
        const cabUpper = new THREE.Mesh(new THREE.BoxGeometry(2.10, 0.98, 1.72), cabMat);
        cabUpper.position.set(0, 2.08, 1.56);
        cabUpper.castShadow = true;
        const visor = new THREE.Mesh(new THREE.BoxGeometry(2.14, 0.08, 0.22), sh.chromeMat);
        visor.position.set(0, 2.50, 2.52);
        visor.rotation.x = 0.22;
        const chassis = new THREE.Mesh(new THREE.BoxGeometry(1.96, 0.28, 6.2), sh.darkMat);
        chassis.position.set(0, 0.62, -0.1);
        const fuelTank = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 1.05, 10), sh.chromeMat);
        fuelTank.rotation.x = Math.PI / 2;
        fuelTank.position.set(0.92, 0.68, 0.45);
        const stack = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 2.1, 8), SHARED_EXHAUST_METAL_MAT);
        stack.position.set(-1.02, 1.95, 0.62);
        const bed = new THREE.Mesh(new THREE.BoxGeometry(2.22, 1.24, 4.15), sh.timberMat);
        bed.position.set(0, 1.42, -1.12);
        bed.castShadow = true;
        const tarp = new THREE.Mesh(new THREE.BoxGeometry(2.16, 0.92, 4.08), sh.tarpMat);
        tarp.position.set(0, 2.42, -1.12);
        const rearArt = new THREE.Mesh(new THREE.PlaneGeometry(2.14, 1.20), sh.truckRearMat);
        rearArt.position.set(0, 1.42, -3.21);
        rearArt.rotation.y = Math.PI;
        const motif = new THREE.Mesh(new THREE.PlaneGeometry(2.04, 0.42), sh.truckMotifMat);
        motif.position.set(0, 2.68, 2.44);
        const wGlass = new THREE.Mesh(new THREE.PlaneGeometry(1.86, 0.72), sh.glassMat);
        wGlass.position.set(0, 2.08, 2.44);
        const grille = new THREE.Mesh(new THREE.BoxGeometry(1.52, 0.44, 0.08), sh.chromeMat);
        grille.position.set(0, 1.18, 2.75);
        const hl = new THREE.Mesh(new THREE.BoxGeometry(1.86, 0.18, 0.08), sh.hlMat);
        hl.position.set(0, 0.96, 2.75);
        const plateF = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.12, 0.04), sh.plateMat);
        plateF.position.set(0, 0.68, 2.78);
        tmpl.add(cabLower, cabUpper, visor, chassis, fuelTank, stack, bed, tarp, rearArt, motif, wGlass, grille, hl, plateF);
      } else if (tType === 'bus') {
        let busMat = sh.bodyMatCache.get(`bus:${cfg.color}`);
        if (!busMat) {
          busMat = new THREE.MeshStandardMaterial({ color: cfg.color, metalness: 0.38, roughness: 0.30 });
          sh.bodyMatCache.set(`bus:${cfg.color}`, busMat);
        }
        const lowerBody = new THREE.Mesh(new THREE.BoxGeometry(2.28, 1.12, 8.1), busMat);
        lowerBody.position.set(0, 1.04, 0);
        lowerBody.castShadow = true;
        const upperBody = new THREE.Mesh(new THREE.BoxGeometry(2.26, 1.56, 8.04), sh.busSideMat);
        upperBody.position.set(0, 2.38, 0);
        upperBody.castShadow = true;
        const roof = new THREE.Mesh(new THREE.BoxGeometry(2.22, 0.14, 7.98), busMat);
        roof.position.set(0, 3.20, 0);
        const roofRack = new THREE.Mesh(new THREE.BoxGeometry(1.92, 0.16, 4.8), sh.darkMat);
        roofRack.position.set(0, 3.34, -0.8);
        const acPod = new THREE.Mesh(new THREE.BoxGeometry(1.52, 0.24, 1.85), sh.chromeMat);
        acPod.position.set(0, 3.38, 1.9);
        const routeBoard = new THREE.Mesh(new THREE.PlaneGeometry(1.65, 0.28), sh.busRouteMat);
        routeBoard.position.set(0, 2.98, 4.04);
        const fGlass = new THREE.Mesh(new THREE.PlaneGeometry(2.04, 0.98), sh.glassMat);
        fGlass.position.set(0, 2.32, 4.04);
        const rGlass = new THREE.Mesh(new THREE.PlaneGeometry(1.92, 0.72), sh.glassMat);
        rGlass.position.set(0, 2.45, -4.04);
        rGlass.rotation.y = Math.PI;
        const hl = new THREE.Mesh(new THREE.BoxGeometry(1.92, 0.18, 0.08), sh.hlMat);
        hl.position.set(0, 0.92, 4.06);
        const plateF = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.12, 0.04), sh.plateMat);
        plateF.position.set(0, 0.68, 4.06);
        tmpl.add(lowerBody, upperBody, roof, roofRack, acPod, routeBoard, fGlass, rGlass, hl, plateF);
      } else {
        const isSuv = tType === 'suv' || tType === 'police_car';
        const isPoliceCar = tType === 'police_car';
        let bodyMat = sh.bodyMatCache.get(cfg.color);
        if (!bodyMat) {
          bodyMat = new THREE.MeshStandardMaterial({
            color: cfg.color,
            metalness: 0.68,
            roughness: 0.14,
            envMapIntensity: 1.75,
          });
          sh.bodyMatCache.set(cfg.color, bodyMat);
        }
        const body = new THREE.Mesh(isSuv ? sh.suvGeo : sh.sedanGeo, bodyMat);
        body.castShadow = true;
        body.receiveShadow = true;
        const roof = new THREE.Mesh(isSuv ? sh.cabinGeos.suvRoofGeo : sh.cabinGeos.sedanRoofGeo, bodyMat);
        const trimM = new THREE.Mesh(isSuv ? sh.cabinGeos.suvTrimGeo : sh.cabinGeos.sedanTrimGeo, sh.darkMat);
        const intM = new THREE.Mesh(isSuv ? sh.cabinGeos.suvIntGeo : sh.cabinGeos.sedanIntGeo, sh.seatMat);
        tmpl.add(body, roof, trimM, intM);
        if (isPoliceCar) {
          let pBlue = sh.bodyMatCache.get('pol_stripe');
          if (!pBlue) {
            pBlue = new THREE.MeshStandardMaterial({ color: 0x1b3052, roughness: 0.3 });
            sh.bodyMatCache.set('pol_stripe', pBlue);
          }
          let pRed = sh.bodyMatCache.get('pol_red');
          if (!pRed) {
            pRed = new THREE.MeshStandardMaterial({ color: 0xff2222, emissive: 0xff2222, emissiveIntensity: 1.6 });
            sh.bodyMatCache.set('pol_red', pRed);
          }
          let pLightBlue = sh.bodyMatCache.get('pol_blue');
          if (!pLightBlue) {
            pLightBlue = new THREE.MeshStandardMaterial({ color: 0x2266ff, emissive: 0x2266ff, emissiveIntensity: 1.6 });
            sh.bodyMatCache.set('pol_blue', pLightBlue);
          }
          const stripe = new THREE.Mesh(new THREE.BoxGeometry(1.92, 0.16, 1.56), pBlue);
          stripe.position.set(0, 0.90, 0);
          const barR = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.14, 0.24), pRed);
          barR.position.set(-0.28, 1.78, -0.3);
          const barB = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.14, 0.24), pLightBlue);
          barB.position.set(0.28, 1.78, -0.3);
          tmpl.add(stripe, barR, barB);
        }

        const pBeltY = isSuv ? 1.07 : 0.97;
        const pRoofY = isSuv ? 1.64 : 1.46;
        const pSideX = isSuv ? 0.80 : 0.76;
        const dashY = isSuv ? 1.12 : 1.01;
        const fGlass = new THREE.Mesh(new THREE.PlaneGeometry(1.50, isSuv ? 0.72 : 0.74), sh.glassMat);
        fGlass.position.set(0, (pBeltY + pRoofY) * 0.5, isSuv ? 0.78 : 0.69);
        fGlass.rotation.x = isSuv ? -0.76 : -0.82;
        const rGlass = new THREE.Mesh(new THREE.PlaneGeometry(1.48, isSuv ? 0.68 : 0.72), sh.glassMat);
        rGlass.position.set(0, (pBeltY + pRoofY) * 0.5, isSuv ? -1.78 : -1.10);
        rGlass.rotation.y = Math.PI;
        rGlass.rotation.x = isSuv ? -0.62 : -0.78;
        tmpl.add(fGlass, rGlass);
        for (const sx of [-1, 1]) {
          const sWin = new THREE.Mesh(new THREE.PlaneGeometry(isSuv ? 2.16 : 1.54, isSuv ? 0.52 : 0.44), sh.glassMat);
          sWin.rotation.y = sx > 0 ? Math.PI / 2 : -Math.PI / 2;
          sWin.position.set(sx * pSideX, (pBeltY + pRoofY) * 0.5, isSuv ? -0.52 : -0.22);
          const mirror = new THREE.Mesh(new THREE.SphereGeometry(0.08, 10, 8), bodyMat);
          mirror.scale.set(1.2, 0.65, 0.72);
          mirror.position.set(sx * 1.00, isSuv ? 1.14 : 1.02, 0.74);
          const exhaustTip = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.048, 0.18, 10), SHARED_EXHAUST_METAL_MAT);
          exhaustTip.rotation.x = Math.PI / 2;
          exhaustTip.position.set(sx * 0.50, 0.32, -2.18);
          tmpl.add(sWin, mirror, exhaustTip);
        }

        const drvTorso = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.34, 0.18), sh.driverClothMat);
        drvTorso.position.set(-0.42, dashY - 0.14, 0.08);
        const drvHead = new THREE.Mesh(new THREE.SphereGeometry(0.105, 8, 8), sh.skinMat);
        drvHead.position.set(-0.42, dashY + 0.10, 0.09);
        tmpl.add(drvTorso, drvHead);

        const hl = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.14, 0.08), sh.hlMat);
        hl.position.set(0, isSuv ? 0.82 : 0.72, 2.14);
        const plateF = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.12, 0.04), sh.plateMat);
        plateF.position.set(0, 0.48, 2.24);
        const plateR = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.12, 0.04), sh.plateMat);
        plateR.position.set(0, 0.56, -2.18);
        tmpl.add(hl, plateF, plateR);
      }
      mergeStaticSubtree(tmpl);
      sh.staticTemplates.set(tmplKey, tmpl);
    }
    group.add(tmpl.clone(true));

    const tHalfW = tType === 'cycle' ? 0.28 : tType === 'bike' ? 0.36 : tType === 'auto' ? 0.68 : (tType === 'truck' || tType === 'bus') ? 1.15 : tType === 'suv' || tType === 'police_car' ? 0.96 : 0.90;
    const tHalfL = tType === 'cycle' ? 0.92 : tType === 'bike' ? 1.06 : tType === 'auto' ? 1.35 : tType === 'truck' ? 3.25 : tType === 'bus' ? 4.08 : (tType === 'suv' || tType === 'police_car') ? 2.22 : 2.15;
    const wheelRad = tType === 'cycle' ? 0.35 : tType === 'bike' ? 0.35 : tType === 'auto' ? 0.26 : tType === 'truck' ? 0.50 : tType === 'bus' ? 0.48 : 0.37;

    // Grounded Contact AO Shadow Decal (zero shadow lights, polygonOffset enabled)
    const aoShadow = new THREE.Mesh(VEHICLE_SHADOW_GEO, VEHICLE_SHADOW_MAT);
    aoShadow.rotation.x = -Math.PI / 2;
    aoShadow.position.y = 0.03;
    aoShadow.scale.set(tHalfW * 2.35, tHalfL * 2.15, 1);
    aoShadow.castShadow = false;
    group.add(aoShadow);

    // Dynamic Brake Light Mesh + Dusk/Night Headlight Cone + Bicycle Crankset
    let brakeMesh = null;
    let hlCone = null;
    let crankGrp = null;
    if (tType === 'cycle') {
      crankGrp = new THREE.Group();
      crankGrp.position.set(0, 0.36, -0.04);
      const ring = new THREE.Mesh(new THREE.CylinderGeometry(0.10, 0.10, 0.02, 12), sh.chromeMat);
      ring.rotation.z = Math.PI / 2;
      ring.position.x = 0.04;
      const pedalL = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.02, 0.06), sh.darkMat);
      pedalL.position.set(-0.09, -0.14, 0);
      const pedalR = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.02, 0.06), sh.darkMat);
      pedalR.position.set(0.09, 0.14, 0);
      crankGrp.add(ring, pedalL, pedalR);
      group.add(crankGrp);
    } else {
      const tlW = tType === 'bike' ? 0.16 : tType === 'auto' ? 1.04 : (tType === 'truck' || tType === 'bus') ? 1.94 : 1.48;
      const tlY = tType === 'bike' ? 0.74 : tType === 'auto' ? 0.56 : tType === 'truck' ? 0.84 : tType === 'bus' ? 0.96 : (tType === 'suv' || tType === 'police_car' ? 0.86 : 0.76);
      const tlZ = tType === 'bike' ? -0.92 : tType === 'auto' ? -1.32 : tType === 'truck' ? -3.22 : tType === 'bus' ? -4.06 : -2.14;
      brakeMesh = new THREE.Mesh(new THREE.BoxGeometry(tlW, 0.13, 0.07), sh.tlMat);
      brakeMesh.position.set(0, tlY, tlZ);
      group.add(brakeMesh);

      const hlZ = tType === 'bike' ? 0.62 : tType === 'auto' ? 1.24 : tType === 'truck' ? 2.76 : tType === 'bus' ? 4.06 : 2.15;
      const hlY = tType === 'bike' ? 0.94 : tType === 'auto' ? 0.74 : tType === 'truck' ? 0.96 : tType === 'bus' ? 0.92 : 0.76;
      hlCone = new THREE.Mesh(new THREE.ConeGeometry(tType === 'bike' ? 1.1 : 2.0, tType === 'bike' ? 5.5 : 8.5, 10, 1, true), sh.hlConeMat);
      hlCone.rotation.x = Math.PI / 2;
      hlCone.position.set(0, hlY - 0.18, hlZ + (tType === 'bike' ? 2.75 : 4.25));
      hlCone.visible = false;
      hlCone.castShadow = false;
      group.add(hlCone);
    }

    const initX = cfg.axis === 'x' ? cfg.pos : cfg.fixed;
    const initZ = cfg.axis === 'z' ? cfg.pos : cfg.fixed;
    const initY = this.map ? Math.max(0, this.map.getSurfaceHeight(initX, initZ, 6.0)) : 0;
    group.position.set(initX, initY, initZ);
    this.scene.add(group);
    const baseSpd = cfg.spd || (9 + Math.random() * 4);
    this.traffic.push({
      ...cfg,
      cfg,
      halfW: tHalfW,
      halfL: tHalfL,
      wheelRad,
      group,
      wheels,
      brakeMesh,
      hlCone,
      crankGrp,
      braking: false,
      speed: baseSpd,
      curSpeed: baseSpd,
      crashTimer: 0,
      kvx: 0,
      kvz: 0,
      spinOffset: 0,
      honkCooldown: 0,
    });
  }

  getNearestTrafficVehicle(playerPos, maxDist = 4.4) {
    if (!playerPos) return null;
    let best = null;
    let bestD = maxDist;
    for (const t of this.traffic) {
      if (Math.abs(t.group.position.y - playerPos.y) > 2.4) continue;
      const d = playerPos.distanceTo(t.group.position);
      if (d < bestD) {
        bestD = d;
        best = t;
      }
    }
    return best;
  }

  hijackTrafficVehicle(t) {
    const idx = this.traffic.indexOf(t);
    if (idx < 0) return null;
    this.traffic.splice(idx, 1);

    const pos = t.group.position.clone();
    const yaw = t.group.rotation.y;
    const vehType = t.type === 'bus' ? 'truck' : t.type === 'police_car' ? 'police' : (t.type || 'car');
    const result = {
      type: vehType,
      color: t.color,
      name: t.label || 'CITY VEHICLE',
      pos: pos.clone(),
      yaw,
    };

    // Remove NPC traffic mesh cleanly and eject a panicking NPC driver right beside the door!
    this.scene.remove(t.group);

    const outX = -Math.cos(yaw);
    const outZ = Math.sin(yaw);
    const driverPos = this._tmpDriverPos.set(pos.x + outX * 1.45, pos.y, pos.z + outZ * 1.45);
    this.map.resolveHorizontalCollision(driverPos, 0.42, driverPos.y);
    driverPos.y = this.map.getSurfaceHeight(driverPos.x, driverPos.z, driverPos.y);

    const driverRig = new CharacterRig(t.type === 'cycle' ? 'student' : 'fruit_papa', 'Driver');
    driverRig.group.position.copy(driverPos);
    driverRig.group.rotation.y = Math.atan2(outX, outZ);
    this.scene.add(driverRig.group);
    this.ejectedDrivers.push({
      rig: driverRig,
      pos: driverRig.group.position,
      vx: outX * 4.4,
      vz: outZ * 4.4,
      timer: 5.5,
    });

    // Queue distant respawn so road traffic stays lively!
    if (t.cfg) this._respawnQueue.push({ cfg: t.cfg, delay: 22 });
    return result;
  }

  hitTraffic(t, pushX, pushZ, impactMag) {
    t.crashTimer = 3.5;
    t.kvx = pushX * Math.max(4, impactMag * 0.65);
    t.kvz = pushZ * Math.max(4, impactMag * 0.65);
    t.spinOffset = (Math.random() - 0.5) * 0.85;
  }

  hitNPC(npc, pushX, pushZ, impactMag) {
    npc.knockTimer = 2.6;
    npc.kvx = pushX * Math.max(3.5, impactMag * 0.5);
    npc.kvz = pushZ * Math.max(3.5, impactMag * 0.5);
  }

  moveRohanToDam() {
    const rohan = this.npcs.find((n) => n.id === 'friend_rohan');
    if (rohan) {
      rohan.patrolPts = null;
      rohan.pos.set(56, 18.0, -205);
      rohan.rig.group.rotation.y = -Math.PI / 2;
    }
  }

  updateRumorDialogues() {
    for (const npc of this.npcs) {
      if (npc.id === 'student_1') {
        npc.talkLine = 'Chandil Dam lake view is awesome for couples!';
      } else if (npc.id === 'student_2') {
        npc.talkLine = 'Everyone loves hanging out at the Theme Park and Water Park!';
      } else if (npc.id === 'friend_rohan') {
        npc.talkLine = 'Best open world hangout spots are right here in Chandil!';
      }
    }
  }

  update(dt, isNight, stealthMode, playerPos, vehicles = []) {
    // Distance-cull visible & animated NPCs (declared before Mixamo actor block to avoid TDZ)
    const animDistSq = 24 * 24;
    const visDistSq = 48 * 48;
    const labelDistSq = 15 * 15;
    const shadowDistSq = 14 * 14;

    // Update single shared Mixamo X Bot promenade actor (distance-culled, 4 renamed FBX clips)
    if (this.mixamoRig && this.mixamoRig.loaded && !this.mixamoRig.disposed) {
      const ma = this._mixamoActor;
      const distSqM = playerPos ? ma.pos.distanceToSquared(playerPos) : 0;
      const mVis = distSqM <= visDistSq;
      this.mixamoRig.group.visible = mVis;
      this.mixamoRig.setCastShadow(distSqM <= shadowDistSq);
      if (mVis) {
        if (ma.manualTimer > 0) {
          ma.manualTimer = Math.max(0, ma.manualTimer - dt);
        } else if (ma.sitTimer > 0) {
          ma.sitTimer = Math.max(0, ma.sitTimer - dt);
          this.mixamoRig.playAnimation('stand', 0.25);
        } else {
          const tgt = ma.pts[ma.ptIdx];
          const dx = tgt.x - ma.pos.x;
          const dz = tgt.z - ma.pos.z;
          const d = Math.hypot(dx, dz);
          if (d < 0.45) {
            ma.ptIdx = (ma.ptIdx + 1) % ma.pts.length;
            ma.sitTimer = 2.8;
            ma.phase = 'run';
            ma.speed = 3.2;
          } else {
            const aim = Math.atan2(dx, dz);
            const rDiff = Math.atan2(Math.sin(aim - this.mixamoRig.group.rotation.y), Math.cos(aim - this.mixamoRig.group.rotation.y));
            this.mixamoRig.group.rotation.y += rDiff * (1 - Math.exp(-8.0 * dt));
            ma.pos.x += (dx / d) * ma.speed * dt;
            ma.pos.z += (dz / d) * ma.speed * dt;
            this.map.resolveHorizontalCollision(ma.pos, 0.42, ma.pos.y);
            ma.pos.y = this.map.getSurfaceHeight(ma.pos.x, ma.pos.z, ma.pos.y);
            ma.jumpTimer -= dt;
            if (ma.jumpTimer <= 0) {
              ma.jumpTimer = 9.0 + Math.random() * 4.0;
              this.mixamoRig.playAnimation('jump', 0.16);
            } else if (this.mixamoRig.currentClipName !== 'jump') {
              this.mixamoRig.playAnimation(ma.phase, 0.22);
            }
          }
        }
        if (distSqM <= animDistSq) {
          this.mixamoRig.update(dt);
        }
      }
    }

    for (const npc of this.npcs) {
      const distSqPlayer = playerPos ? npc.pos.distanceToSquared(playerPos) : 0;
      const visibleNow = distSqPlayer <= visDistSq || (stealthMode && npc.isFamilyAlert);
      npc.rig.group.visible = visibleNow;
      if (npc.rig.setLabelVisible) npc.rig.setLabelVisible(visibleNow && distSqPlayer <= labelDistSq);
      else if (npc.rig.labelSprite) npc.rig.labelSprite.visible = visibleNow && distSqPlayer <= labelDistSq;
      if (npc.rig.setCastShadow) npc.rig.setCastShadow(distSqPlayer <= shadowDistSq);
      if (distSqPlayer > 120 * 120 && !(stealthMode && npc.isFamilyAlert)) continue;
      const inAnimRange = visibleNow && distSqPlayer <= animDistSq;
      if (npc.knockTimer > 0) {
        npc.knockTimer -= dt;
        npc.pos.x += npc.kvx * dt;
        npc.pos.z += npc.kvz * dt;
        npc.kvx *= Math.pow(0.84, dt * 60);
        npc.kvz *= Math.pow(0.84, dt * 60);
        this.map.resolveHorizontalCollision(npc.pos, 0.45, npc.pos.y);
        npc.rig.group.position.copy(npc.pos);
        npc.rig.animate('crouch', dt, 0);
        continue;
      }
      if (npc.greetCooldown > 0) npc.greetCooldown = Math.max(0, npc.greetCooldown - dt);
      if (npc.attentionTimer > 0) npc.attentionTimer = Math.max(0, npc.attentionTimer - dt);
      if (npc.inConversation && (!playerPos || playerPos.distanceTo(npc.pos) > 12.5)) {
        npc.inConversation = false;
      }
      if ((npc.inConversation || npc.attentionTimer > 0 || npc.rig.isSpeaking || npc.rig.gestureTimer > 0) && playerPos && playerPos.distanceTo(npc.pos) < 12.5) {
        const aim = Math.atan2(playerPos.x - npc.pos.x, playerPos.z - npc.pos.z);
        const diff = Math.atan2(Math.sin(aim - npc.rig.group.rotation.y), Math.cos(aim - npc.rig.group.rotation.y));
        npc.rig.group.rotation.y += diff * Math.min(1, dt * 8.0);
        if (inAnimRange) npc.rig.animate(npc.keepPose ? npc.defaultAnim : 'idle', dt, 0);
        continue;
      }
      // Startled check: nearby fast speeding or honking vehicles startle roaming pedestrians into a natural jog/run away
      if (visibleNow && !npc.isFamilyAlert && !npc.keepPose && npc.panicTimer <= 0 && vehicles.length) {
        for (let vi = 0; vi < vehicles.length; vi++) {
          const v = vehicles[vi];
          if (v.destroyed || Math.abs(npc.pos.y - v.group.position.y) > 2.2) continue;
          const vSpd = Math.abs(v.speed || 0);
          const honkDanger = !!v.sirenOn || !!v.audioFlags?.horn;
          if (vSpd < 8.5 && !honkDanger) continue;
          const vdx = npc.pos.x - v.group.position.x;
          const vdz = npc.pos.z - v.group.position.z;
          const d2 = vdx * vdx + vdz * vdz;
          const scareR = honkDanger ? 7.5 : 9.2;
          if (d2 < scareR * scareR && d2 > 0.01) {
            const dInv = 1 / Math.sqrt(d2);
            npc.panicTimer = 3.2 + Math.random() * 1.4;
            npc.pauseTimer = 0;
            npc.panicDirX = vdx * dInv;
            npc.panicDirZ = vdz * dInv;
            break;
          }
        }
      }

      if (npc.panicTimer > 0 && !npc.isFamilyAlert) {
        npc.panicTimer = Math.max(0, npc.panicTimer - dt);
        const fleeTargetSpd = 4.2;
        npc.curSpeed += (fleeTargetSpd - (npc.curSpeed || 0)) * (1 - Math.exp(-9.0 * dt));
        const px = npc.pos.x;
        const pz = npc.pos.z;
        npc.pos.x += npc.panicDirX * npc.curSpeed * dt;
        npc.pos.z += npc.panicDirZ * npc.curSpeed * dt;
        this.map.resolveHorizontalCollision(npc.pos, 0.42, npc.pos.y);
        if (Math.hypot(npc.pos.x - px, npc.pos.z - pz) < npc.curSpeed * dt * 0.25) {
          const tx = -npc.panicDirZ;
          const tz = npc.panicDirX;
          npc.panicDirX = tx;
          npc.panicDirZ = tz;
        }
        const aim = Math.atan2(npc.panicDirX, npc.panicDirZ);
        const diff = Math.atan2(Math.sin(aim - npc.rig.group.rotation.y), Math.cos(aim - npc.rig.group.rotation.y));
        npc.rig.group.rotation.y += diff * (1 - Math.exp(-10.5 * dt));
        if (inAnimRange) npc.rig.animate('run', dt, npc.curSpeed);
        continue;
      }

      if (npc.isFamilyAlert && isNight) {
        // Move to night patrol points when night falls
        if (npc.patrolPts && npc.patrolPts.length > 1) {
          const target = npc.patrolPts[npc.patrolIdx];
          const dx = target.x - npc.pos.x;
          const dz = target.z - npc.pos.z;
          const dist = Math.hypot(dx, dz);
          npc.pos.y = target.y;
          if (dist < 0.35) {
            npc.patrolIdx = (npc.patrolIdx + 1) % npc.patrolPts.length;
          } else {
            const px = npc.pos.x;
            const pz = npc.pos.z;
            npc.curSpeed += (npc.speed - (npc.curSpeed || 0)) * (1 - Math.exp(-7.0 * dt));
            let stepX = (dx / dist) * npc.curSpeed * dt;
            let stepZ = (dz / dist) * npc.curSpeed * dt;
            npc.pos.x += stepX;
            npc.pos.z += stepZ;
            this.map.resolveHorizontalCollision(npc.pos, 0.42, npc.pos.y);
            if (Math.hypot(npc.pos.x - px, npc.pos.z - pz) < npc.curSpeed * dt * 0.3) {
              const side = npc._steerSign || 1;
              npc.pos.x = px + (-stepZ * side + stepX * 0.35);
              npc.pos.z = pz + (stepX * side + stepZ * 0.35);
              this.map.resolveHorizontalCollision(npc.pos, 0.42, npc.pos.y);
              if (Math.hypot(npc.pos.x - px, npc.pos.z - pz) < 0.01) npc._steerSign = -side;
            }
            const aim = Math.atan2(npc.pos.x - px || dx, npc.pos.z - pz || dz);
            const rDiff = Math.atan2(Math.sin(aim - npc.rig.group.rotation.y), Math.cos(aim - npc.rig.group.rotation.y));
            npc.rig.group.rotation.y += rDiff * (1 - Math.exp(-8.0 * dt));
          }
          if (inAnimRange) npc.rig.animate('walk', dt, npc.curSpeed);
        } else {
          npc.pos.lerp(npc.nightPos, dt * 1.5);
          if (inAnimRange) npc.rig.animate('idle', dt, 0);
        }
      } else if (npc.patrolPts && npc.patrolPts.length > 1 && !npc.isFamilyAlert) {
        // Occasional natural idle pause to look around before resuming walk
        if (npc.pauseTimer > 0) {
          npc.pauseTimer = Math.max(0, npc.pauseTimer - dt);
          npc.curSpeed *= Math.exp(-9.0 * dt);
          if (inAnimRange) npc.rig.animate(npc.curSpeed > 0.35 ? 'walk' : 'idle', dt, npc.curSpeed);
          continue;
        }
        npc.nextPauseIn = (npc.nextPauseIn ?? 12) - dt;
        if (npc.nextPauseIn <= 0) {
          npc.pauseTimer = 1.6 + Math.random() * 2.2;
          npc.nextPauseIn = 11 + Math.random() * 11;
        }

        const target = npc.patrolPts[npc.patrolIdx];
        const dx = target.x - npc.pos.x;
        const dz = target.z - npc.pos.z;
        const dist = Math.hypot(dx, dz);
        if (dist < 0.45) {
          npc.patrolIdx = (npc.patrolIdx + 1) % npc.patrolPts.length;
        } else {
          const px = npc.pos.x;
          const pz = npc.pos.z;
          const desiredSpd = npc.baseSpeed || npc.speed;
          npc.curSpeed += (desiredSpd - (npc.curSpeed || 0)) * (1 - Math.exp(-6.5 * dt));

          // Desired direction + soft peer/player/vehicle avoidance steering
          let dirX = dx / dist;
          let dirZ = dz / dist;
          if (visibleNow) {
            if (playerPos && Math.abs(npc.pos.y - playerPos.y) < 1.8) {
              const pdx = npc.pos.x - playerPos.x;
              const pdz = npc.pos.z - playerPos.z;
              const pDist = Math.hypot(pdx, pdz);
              if (pDist < 1.35 && pDist > 0.01) {
                const push = (1.35 - pDist) * 1.4;
                dirX += (pdx / pDist) * push;
                dirZ += (pdz / pDist) * push;
              }
            }
            for (let ni = 0; ni < this.npcs.length; ni++) {
              const other = this.npcs[ni];
              if (other === npc || !other.rig.group.visible || Math.abs(npc.pos.y - other.pos.y) > 1.5) continue;
              const odx = npc.pos.x - other.pos.x;
              const odz = npc.pos.z - other.pos.z;
              const oD2 = odx * odx + odz * odz;
              if (oD2 < 1.44 && oD2 > 0.0001) {
                const oD = Math.sqrt(oD2);
                const w = (1.2 - oD) * 1.25;
                dirX += (odx / oD) * w;
                dirZ += (odz / oD) * w;
              }
            }
          }
          const dMag = Math.hypot(dirX, dirZ) || 1;
          dirX /= dMag;
          dirZ /= dMag;

          let moveX = dirX * npc.curSpeed * dt;
          let moveZ = dirZ * npc.curSpeed * dt;
          npc.pos.x += moveX;
          npc.pos.z += moveZ;
          this.map.resolveHorizontalCollision(npc.pos, 0.42, npc.pos.y);
          if (visibleNow) {
            for (let vi = 0; vi < vehicles.length; vi++) {
              const v = vehicles[vi];
              if (Math.abs(npc.pos.y - v.group.position.y) > 1.8) continue;
              const vdx = npc.pos.x - v.group.position.x;
              const vdz = npc.pos.z - v.group.position.z;
              const vd = Math.hypot(vdx, vdz);
              const minV = (v.halfW || 0.9) + 0.55;
              if (vd < minV && vd > 0.001) {
                npc.pos.x = v.group.position.x + (vdx / vd) * minV;
                npc.pos.z = v.group.position.z + (vdz / vd) * minV;
              }
            }
          }
          if (Math.hypot(npc.pos.x - px, npc.pos.z - pz) < npc.curSpeed * dt * 0.3) {
            const side = npc._steerSign || 1;
            npc.pos.x = px + (-moveZ * side + moveX * 0.35);
            npc.pos.z = pz + (moveX * side + moveZ * 0.35);
            this.map.resolveHorizontalCollision(npc.pos, 0.42, npc.pos.y);
            if (Math.hypot(npc.pos.x - px, npc.pos.z - pz) < 0.01) npc._steerSign = -side;
          }
          const mdx = npc.pos.x - px;
          const mdz = npc.pos.z - pz;
          const aim = (mdx * mdx + mdz * mdz > 0.0001) ? Math.atan2(mdx, mdz) : Math.atan2(dx, dz);
          const rDiff = Math.atan2(Math.sin(aim - npc.rig.group.rotation.y), Math.cos(aim - npc.rig.group.rotation.y));
          npc.rig.group.rotation.y += rDiff * (1 - Math.exp(-7.5 * dt));
        }
        if (inAnimRange) npc.rig.animate(npc.curSpeed >= 3.2 ? 'run' : 'walk', dt, npc.curSpeed);
      } else {
        if (visibleNow) {
          npc.pos.lerp(npc.dayPos, dt * 1.5);
          const rDiff = Math.atan2(Math.sin(npc.rotY - npc.rig.group.rotation.y), Math.cos(npc.rotY - npc.rig.group.rotation.y));
          npc.rig.group.rotation.y += rDiff * Math.min(1, dt * 4.5);
          if (inAnimRange) npc.rig.animate(npc.defaultAnim || 'idle', dt, 0);
        }
      }
    }

    // Animate ejected panicking drivers & replenish distant road traffic smoothly
    for (let e = this.ejectedDrivers.length - 1; e >= 0; e--) {
      const ed = this.ejectedDrivers[e];
      ed.timer -= dt;
      if (ed.timer <= 0) {
        this.scene.remove(ed.rig.group);
        this.ejectedDrivers.splice(e, 1);
        continue;
      }
      ed.pos.x += ed.vx * dt;
      ed.pos.z += ed.vz * dt;
      this.map.resolveHorizontalCollision(ed.pos, 0.42, ed.pos.y);
      ed.pos.y = this.map.getSurfaceHeight(ed.pos.x, ed.pos.z, ed.pos.y);
      ed.rig.animate('run', dt, 4.2);
    }
    for (let rq = this._respawnQueue.length - 1; rq >= 0; rq--) {
      this._respawnQueue[rq].delay -= dt;
      if (this._respawnQueue[rq].delay <= 0) {
        const cfg = this._respawnQueue[rq].cfg;
        const rx = cfg.axis === 'x' ? cfg.pos : cfg.fixed;
        const rz = cfg.axis === 'z' ? cfg.pos : cfg.fixed;
        if (!playerPos || Math.hypot(playerPos.x - rx, playerPos.z - rz) > 65) {
          this._spawnSingleTraffic(cfg);
          this._respawnQueue.splice(rq, 1);
        }
      }
    }

    // Update Ambient Road Traffic (yield smoothly + traffic-to-traffic spacing + GFX tier cap + distance cull!)
    const gfxTier = (typeof window !== 'undefined' && window.__chandilGfxTier) || 'MED';
    const maxActiveTraffic = gfxTier === 'LOW' ? 16 : gfxTier === 'HIGH' ? 34 : 26;
    const visTrafficSq = 95 * 95;
    const activeTrafficLogicSq = 155 * 155;
    for (let tIdx = 0; tIdx < this.traffic.length; tIdx++) {
      const t = this.traffic[tIdx];
      if (tIdx >= maxActiveTraffic) {
        if (t.group.visible) t.group.visible = false;
        continue;
      }
      const distSqTr = playerPos ? t.group.position.distanceToSquared(playerPos) : 0;
      const trafficVis = !playerPos || distSqTr <= visTrafficSq;
      if (t.group.visible !== trafficVis) t.group.visible = trafficVis;
      if (!trafficVis && t.crashTimer <= 0 && distSqTr > activeTrafficLogicSq) {
        t.curSpeed = t.speed;
        t.pos += t.dir * t.curSpeed * dt;
        const minB = t.min ?? -240;
        const maxB = t.max ?? 240;
        if (t.pos > maxB) t.pos = minB;
        if (t.pos < minB) t.pos = maxB;
        const cx = t.axis === 'x' ? t.pos : t.fixed;
        const cz = t.axis === 'x' ? t.fixed : t.pos;
        t.group.position.x = cx;
        t.group.position.z = cz;
        continue;
      }
      if (t.honkCooldown > 0) t.honkCooldown = Math.max(0, t.honkCooldown - dt);
      if (t.crashTimer > 0) {
        t.crashTimer -= dt;
        t.group.position.x += t.kvx * dt;
        t.group.position.z += t.kvz * dt;
        t.kvx *= Math.pow(0.86, dt * 60);
        t.kvz *= Math.pow(0.86, dt * 60);
        t.group.rotation.y += t.spinOffset * dt * 2.0;
        t.spinOffset *= Math.pow(0.9, dt * 60);
        this.map.resolveHorizontalCollision(t.group.position, Math.min(0.92, t.halfW || 0.9), t.group.position.y);
        t.group.position.y = this.map.getSurfaceHeight(t.group.position.x, t.group.position.z, t.group.position.y);
        if (t.crashTimer <= 0 && playerPos && t.group.position.distanceTo(playerPos) < 42) {
          t.crashTimer = 1.5; // Hold wrecked pose until player moves away (prevents sudden teleport pop!)
        }
        continue;
      }

      const minB = t.min ?? -240;
      const maxB = t.max ?? 240;

      // Look ahead ~9.5m in lane (or close beside vehicle if player walks up to stop & board!)
      let blocked = false;
      const lookX = t.axis === 'x' ? t.pos + t.dir * 5.2 : t.fixed;
      const lookZ = t.axis === 'z' ? t.pos + t.dir * 5.2 : t.fixed;
      const stopCheckX = t.axis === 'x' ? t.pos + t.dir * 9.8 : t.fixed;
      const stopCheckZ = t.axis === 'z' ? t.pos + t.dir * 9.8 : t.fixed;
      if (
        this.map.train &&
        this.map.train.isCrossingClosed(stopCheckX, stopCheckZ, 13.5) &&
        !this.map.train.isCrossingClosed(t.group.position.x, t.group.position.z, 7.2)
      ) {
        blocked = true;
      }
      if (!blocked && playerPos && Math.abs(playerPos.y - t.group.position.y) < 2.2) {
        const fx = t.axis === 'x' ? t.dir : 0;
        const fz = t.axis === 'z' ? t.dir : 0;
        const rx = -fz;
        const rz = fx;
        const dx = playerPos.x - t.group.position.x;
        const dz = playerPos.z - t.group.position.z;
        const fwdProj = dx * fx + dz * fz;
        const latProj = Math.abs(dx * rx + dz * rz);
        const tHW = t.halfW || 0.9;
        const tHL = t.halfL || 2.15;
        if ((fwdProj > 0.2 && fwdProj < 7.6 && latProj < tHW + 0.72) || (Math.abs(fwdProj) <= tHL + 0.55 && latProj < tHW + 0.68)) {
          blocked = true;
        }
      }
      if (!blocked && vehicles.length) {
        const fx = t.axis === 'x' ? t.dir : 0;
        const fz = t.axis === 'z' ? t.dir : 0;
        const rx = -fz;
        const rz = fx;
        const tHW = t.halfW || 0.9;
        const tHL = t.halfL || 2.15;
        for (let i = 0; i < vehicles.length; i++) {
          const v = vehicles[i];
          if (Math.abs(v.group.position.y - t.group.position.y) > 2.2 || Math.abs(v.speed) >= 3.5) continue;
          const dx = v.group.position.x - t.group.position.x;
          const dz = v.group.position.z - t.group.position.z;
          const fwdProj = dx * fx + dz * fz;
          const latProj = Math.abs(dx * rx + dz * rz);
          const vHW = v.halfW || 0.95;
          const vHL = v.halfL || 2.15;
          if (fwdProj > 0.2 && fwdProj < tHL + vHL + 3.4 && latProj < tHW + vHW + 0.5) {
            blocked = true;
            break;
          }
        }
      }

      let targetSpd = blocked ? 0 : t.speed;
      if (!blocked) {
        const fx = t.axis === 'x' ? t.dir : 0;
        const fz = t.axis === 'z' ? t.dir : 0;
        const rx = -fz;
        const rz = fx;
        const tHW = t.halfW || 0.9;
        const tHL = t.halfL || 2.15;
        for (let oIdx = 0; oIdx < maxActiveTraffic && oIdx < this.traffic.length; oIdx++) {
          if (oIdx === tIdx) continue;
          const o = this.traffic[oIdx];
          if (Math.abs(o.group.position.y - t.group.position.y) > 2.2) continue;
          const dx = o.group.position.x - t.group.position.x;
          const dz = o.group.position.z - t.group.position.z;
          const fwdProj = dx * fx + dz * fz;
          if (fwdProj <= 0.4 || fwdProj > 22.0) continue;
          const latProj = Math.abs(dx * rx + dz * rz);
          const oHW = o.halfW || 0.9;
          const oHL = o.halfL || 2.15;
          if (latProj < tHW + oHW + 0.42) {
            const gap = fwdProj - (tHL + oHL);
            if (gap < 4.5) {
              targetSpd = 0;
              break;
            } else if (gap < 14.0) {
              const oSpd = o.curSpeed ?? o.speed ?? 0;
              targetSpd = Math.min(targetSpd, Math.max(0, oSpd * 0.96));
            }
          }
        }
      }

      const prevSpd = t.curSpeed ?? t.speed;
      t.curSpeed = THREE.MathUtils.lerp(prevSpd, targetSpd, 1 - Math.exp(-5.0 * dt));
      if (t.curSpeed < 0.08 && targetSpd === 0) t.curSpeed = 0;
      const isBraking = targetSpd < prevSpd - 0.3 || targetSpd === 0;
      t.braking = isBraking;
      if (t.brakeMesh) {
        const wantMat = isBraking ? this._trafficShared.tlBrakeMat : this._trafficShared.tlMat;
        if (t.brakeMesh.material !== wantMat) t.brakeMesh.material = wantMat;
      }
      if (t.hlCone) {
        const isNightNow = Boolean(this.map?.skyWeather?.isNight?.());
        const showHl = trafficVis && isNightNow;
        if (t.hlCone.visible !== showHl) t.hlCone.visible = showHl;
      }
      if (t.curSpeed > 0.05) {
        t.pos += t.dir * t.curSpeed * dt;
        if (t.pos > maxB) t.pos = minB;
        if (t.pos < minB) t.pos = maxB;
        const wRot = (t.curSpeed * dt) / (t.wheelRad || 0.37);
        if (t.wheels && t.wheels.length) {
          for (const w of t.wheels) w.rotation.x += wRot;
        }
        if (t.crankGrp) t.crankGrp.rotation.x += wRot * 0.65;
      }

      const suspDive = isBraking && prevSpd > 1.2 ? 0.022 : (targetSpd > prevSpd + 0.5 ? -0.014 : 0);
      if (trafficVis) {
        if (t.axis === 'x') {
          const y = this.map.getSurfaceHeight(t.pos, t.fixed, t.group.position.y);
          const yAhead = this.map.getSurfaceHeight(t.pos + t.dir * 1.5, t.fixed, y);
          t.group.position.set(t.pos, y, t.fixed);
          t.group.rotation.y = t.dir > 0 ? Math.PI / 2 : -Math.PI / 2;
          t.group.rotation.x = THREE.MathUtils.lerp(t.group.rotation.x, Math.atan2(y - yAhead, 1.5) * 0.9 + suspDive, Math.min(1, dt * 10));
        } else {
          const y = this.map.getSurfaceHeight(t.fixed, t.pos, t.group.position.y);
          t.group.position.set(t.fixed, y, t.pos);
          t.group.rotation.y = t.dir > 0 ? 0 : Math.PI;
          t.group.rotation.x = THREE.MathUtils.lerp(t.group.rotation.x, suspDive, Math.min(1, dt * 10));
        }
      } else {
        const cx = t.axis === 'x' ? t.pos : t.fixed;
        const cz = t.axis === 'x' ? t.fixed : t.pos;
        t.group.position.set(cx, this.map.getSurfaceHeight(cx, cz, t.group.position.y), cz);
      }
    }
  }
}
