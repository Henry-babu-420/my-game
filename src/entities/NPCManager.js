import * as THREE from 'three';
import { CharacterRig } from './CharacterRig.js';
import { createSedanGeometry, createSuvGeometry, createWheelMesh } from './Vehicles.js';
import { SURAJ_POS, SURAJ_2_POS, PANDIT_POS, JAGATI_Y, GARBHAGRIHA_FLOOR_Y } from '../world/RamMandir.js';
import { DJ_KABIR_POS, BARTENDER_POS, BOUNCER_1_POS, BOUNCER_2_POS, CLUB_CX, CLUB_STAGE_Y } from '../world/DJClub.js';

export class NPCManager {
  constructor(scene, map) {
    this.scene = scene;
    this.map = map;
    this.npcs = [];
    this.traffic = [];
    this.ejectedDrivers = [];
    this._respawnQueue = [];
    this.spawnTownNPCs();
    this.spawnTraffic();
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
    // Jeet's Family (Papa at Fruit Shop, Maa at Jeet's House)
    this.addNPC('jeet_papa', "Jeet's Papa", 'family_jeet', 'fruit_papa', new THREE.Vector3(-67, 0, -14.2), 0, {
      talkLine: 'Beta Jeet, aaj aam aur seb fresh aaye hain. Thoda dukan sambhal le ya college ja!',
    });
    this.addNPC('jeet_maa', "Jeet's Maa", 'family_jeet', 'maa', new THREE.Vector3(-60.5, 0, -22.5), 0.3, {
      talkLine: 'Time se ghar aa jana Jeet, aur chup-chaap padhai pe dhyan de.',
    });

    // Riya's Family (Policeman Papa, Maa, Chota Bhai, Didi, Badi Didi)
    this.addNPC('riya_papa', "Riya's Papa (SI)", 'family_riya', 'police', new THREE.Vector3(75, 0, -26.5), 0, {
      isFamilyAlert: true,
      nightPos: new THREE.Vector3(74, 0, -28.5),
      patrolPts: [new THREE.Vector3(70, 0, -26.5), new THREE.Vector3(81, 0, -26.5)],
      talkLine: 'Chandil Thana duty strict hai! Koi shararat kare toh seedha andar.',
    });
    this.addNPC('riya_maa', "Riya's Maa", 'family_riya', 'maa', new THREE.Vector3(72, 0, -28), 0.4, {
      isFamilyAlert: true,
      nightPos: new THREE.Vector3(72, 4.4, -30.5), // Patrols near upper stairs/balcony at night!
      patrolPts: [new THREE.Vector3(68.5, 4.4, -31), new THREE.Vector3(71.5, 4.4, -38)],
      speed: 1.4,
      talkLine: 'Riya upar padh rahi hai. Ghar mein shor nahi hona chahiye.',
    });
    this.addNPC('riya_bhai', 'Chota Bhai', 'family_riya', 'chota_bhai', new THREE.Vector3(79, 0, -27.5), -0.3, {
      isFamilyAlert: true,
      nightPos: new THREE.Vector3(78, 0, -27),
      talkLine: 'Didi! Mere liye chocolate layi ho kya?',
    });
    this.addNPC('riya_didi', 'Riya ki Didi', 'family_riya', 'didi', new THREE.Vector3(70, 0, -24), 0.8, {
      isFamilyAlert: true,
      nightPos: new THREE.Vector3(67.2, 4.4, -35),
      patrolPts: [new THREE.Vector3(67.2, 4.4, -29), new THREE.Vector3(67.2, 4.4, -40)],
      speed: 1.3,
      talkLine: 'College ki padhai kaisi chal rahi hai?',
    });
    this.addNPC('riya_badi_didi', 'Badi Didi', 'family_riya', 'badi_didi', new THREE.Vector3(82, 0, -25), -0.8, {
      isFamilyAlert: true,
      nightPos: new THREE.Vector3(81, 0, -27),
      talkLine: 'Papa duty se aa gaye hain, sab time se andar aao.',
    });

    // S.S. +2 High School Friend (Rohan) & Classmates
    this.addNPC('friend_rohan', 'Rohan (Classmate)', 'friend', 'student', new THREE.Vector3(-10, 0, 168), 0.5, {
      talkLine: 'Bro Jeet! S.S. +2 High School mein aaj naya semester start hua hai.',
    });
    this.addNPC('student_1', 'Aman (Student)', 'student', 'student', new THREE.Vector3(14, 0, 174), -0.4, {
      patrolPts: [new THREE.Vector3(14, 0, 166), new THREE.Vector3(14, 0, 184)],
      talkLine: 'Aaj Chandil Dam ghumne ka plan ban raha hai shaam ko.',
    });
    this.addNPC('student_2', 'Priya (Student)', 'student', 'didi', new THREE.Vector3(-16, 0, 182), 1.0, {
      talkLine: 'Riya upar garden ke paas khadi thi abhi!',
    });

    // Chandil Police Station Constable & OYO Receptionist
    this.addNPC('police_officer', 'Chandil Constable', 'police', 'police', new THREE.Vector3(132, 0, 29), Math.PI, {
      talkLine: 'Chandil Police patrolling on duty. Drive safely!',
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
      talkLine: 'Jeet ke Papa ki dukan ke aam aur seb poore Chandil mein famous hain!',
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
      patrolPts: [new THREE.Vector3(214, 0.02, 29), new THREE.Vector3(214, 0.02, 42), new THREE.Vector3(220, 0.02, 29)],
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
    const carColors = [0x6e7880, 0x8c3932, 0x2f4b63, 0xb8b2a6, 0x3b4d3e, 0x3c434d, 0x7c6244, 0x4b6375];
    const bikeColors = [0xb22222, 0x1e40af, 0x1f2937, 0xd97706];
    const cycleColors = [0x15803d, 0x1d4ed8, 0xb91c1c, 0x475569];
    const loops = [
      { type: 'car', label: 'City Sedan', axis: 'x', fixed: 3.5, dir: 1, pos: -220, color: carColors[0], min: -270, max: 270, spd: 11.2 },
      { type: 'car', label: 'Chandil Sedan', axis: 'x', fixed: -3.5, dir: -1, pos: 180, color: carColors[1], min: -270, max: 270, spd: 11.8 },
      { type: 'suv', label: 'Chandil SUV', axis: 'z', fixed: 3.5, dir: 1, pos: 40, color: carColors[2], min: -102, max: 130, spd: 10.6 },
      { type: 'car', label: 'Town Sedan', axis: 'z', fixed: 176.5, dir: -1, pos: 90, color: carColors[3], min: -102, max: 325, spd: 11.4 },
      { type: 'suv', label: 'Highway SUV', axis: 'x', fixed: 143, dir: 1, pos: -90, color: carColors[4], min: -270, max: 270, spd: 12.2 },
      { type: 'car', label: 'Market Sedan', axis: 'x', fixed: 263, dir: -1, pos: 110, color: carColors[5], min: -270, max: 270, spd: 11.0 },
      { type: 'suv', label: 'Station SUV', axis: 'z', fixed: 283, dir: 1, pos: 20, color: carColors[6], min: -130, max: 325, spd: 11.5 },
      { type: 'car', label: 'Dam Link Sedan', axis: 'x', fixed: -108.5, dir: 1, pos: -140, color: carColors[7], min: -170, max: 265, spd: 11.9 },
      { type: 'bike', label: 'Splendor Motorbike', axis: 'x', fixed: 3.5, dir: 1, pos: 25, color: bikeColors[0], min: -270, max: 270, spd: 12.8 },
      { type: 'bike', label: 'Pulsar Bike', axis: 'x', fixed: -3.5, dir: -1, pos: -75, color: bikeColors[1], min: -270, max: 270, spd: 13.2 },
      { type: 'bike', label: 'Apache Bike', axis: 'x', fixed: 143, dir: 1, pos: 120, color: bikeColors[2], min: -270, max: 270, spd: 12.6 },
      { type: 'bike', label: 'Street Motorbike', axis: 'z', fixed: 176.5, dir: -1, pos: 230, color: bikeColors[3], min: -102, max: 325, spd: 12.4 },
      { type: 'cycle', label: 'Hero Ranger Cycle', axis: 'z', fixed: 3.5, dir: 1, pos: -45, color: cycleColors[0], min: -102, max: 130, spd: 5.4 },
      { type: 'cycle', label: 'Atlas City Cycle', axis: 'x', fixed: 263, dir: -1, pos: -135, color: cycleColors[1], min: -270, max: 270, spd: 5.2 },
      { type: 'cycle', label: 'Campus Cycle', axis: 'z', fixed: 283, dir: 1, pos: 180, color: cycleColors[2], min: -130, max: 325, spd: 5.6 },
      { type: 'cycle', label: 'Bazaar Cycle', axis: 'x', fixed: -108.5, dir: 1, pos: 60, color: cycleColors[3], min: -170, max: 265, spd: 5.1 },
    ];
    this._trafficShared = {
      sedanGeo: createSedanGeometry(),
      suvGeo: createSuvGeometry(),
      glassMat: new THREE.MeshStandardMaterial({
        color: 0x09131d,
        metalness: 0.55,
        roughness: 0.06,
        envMapIntensity: 1.45,
        transparent: true,
        opacity: 0.80,
      }),
      driverClothMat: new THREE.MeshStandardMaterial({ color: 0x3b4d63, roughness: 0.82 }),
      driverShirtAlt: new THREE.MeshStandardMaterial({ color: 0x8f3a2e, roughness: 0.82 }),
      skinMat: new THREE.MeshStandardMaterial({ color: 0xc58c64, roughness: 0.65 }),
      helmetMat: new THREE.MeshStandardMaterial({ color: 0x161920, metalness: 0.45, roughness: 0.25 }),
      chromeMat: new THREE.MeshStandardMaterial({ color: 0xd0d7de, roughness: 0.16, metalness: 0.90 }),
      darkMat: new THREE.MeshStandardMaterial({ color: 0x181b20, roughness: 0.85 }),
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
      const frameMat = new THREE.MeshStandardMaterial({ color: cfg.color, metalness: 0.6, roughness: 0.26 });
      for (const wz of [0.62, -0.62]) {
        const w = createWheelMesh(0.35, 0.06, true);
        w.position.set(0, 0.35, wz);
        group.add(w);
        wheels.push(w);
      }
      const bar = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.06, 0.96), frameMat);
      bar.position.set(0, 0.84, 0.04);
      const downBar = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.64, 8), frameMat);
      downBar.rotation.x = 0.78;
      downBar.position.set(0, 0.58, 0.22);
      const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.65, 8), sh.chromeMat);
      stem.position.set(0, 0.68, 0.50);
      stem.rotation.x = 0.24;
      const hBar = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.56, 8), sh.chromeMat);
      hBar.rotation.z = Math.PI / 2;
      hBar.position.set(0, 0.98, 0.42);
      const sprocket = new THREE.Mesh(new THREE.CylinderGeometry(0.10, 0.10, 0.02, 12), sh.chromeMat);
      sprocket.rotation.z = Math.PI / 2;
      sprocket.position.set(0.04, 0.36, -0.04);
      const rack = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.02, 0.42), sh.chromeMat);
      rack.position.set(0, 0.72, -0.54);
      // NPC Pedaling Rider on Cycle!
      const torso = new THREE.Mesh(new THREE.BoxGeometry(0.30, 0.46, 0.20), sh.driverShirtAlt);
      torso.position.set(0, 1.18, -0.14);
      torso.rotation.x = 0.18;
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.12, 10, 8), sh.skinMat);
      head.position.set(0, 1.50, -0.08);
      group.add(bar, downBar, stem, hBar, sprocket, rack, torso, head);
    } else if (tType === 'bike') {
      const tankMat = new THREE.MeshStandardMaterial({ color: cfg.color, metalness: 0.72, roughness: 0.18 });
      for (const wz of [0.72, -0.72]) {
        const w = createWheelMesh(0.35, 0.15, false);
        w.position.set(0, 0.35, wz);
        group.add(w);
        wheels.push(w);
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
      const hBar = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.62, 8), sh.darkMat);
      hBar.rotation.z = Math.PI / 2;
      hBar.position.set(0, 1.03, 0.46);
      const muffler = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.86, 8), sh.chromeMat);
      muffler.rotation.x = Math.PI / 2;
      muffler.position.set(0.17, 0.39, -0.32);
      const lamp = new THREE.Mesh(new THREE.CircleGeometry(0.10, 10), new THREE.MeshStandardMaterial({ color: 0xfff5dc, emissive: 0xffe9b5, emissiveIntensity: 0.8 }));
      lamp.position.set(0, 0.94, 0.62);
      // Helmeted Motorbike Rider!
      const torso = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.48, 0.22), sh.driverClothMat);
      torso.position.set(0, 1.18, -0.10);
      torso.rotation.x = 0.24;
      const helmet = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 8), sh.helmetMat);
      helmet.position.set(0, 1.52, -0.02);
      group.add(engine, tank, seat, hBar, muffler, lamp, torso, helmet);
    } else {
      const isSuv = tType === 'suv';
      const body = new THREE.Mesh(
        isSuv ? sh.suvGeo : sh.sedanGeo,
        new THREE.MeshStandardMaterial({
          color: cfg.color,
          metalness: 0.65,
          roughness: 0.22,
          envMapIntensity: 1.35,
        })
      );
      body.castShadow = true;
      body.receiveShadow = true;
      group.add(body);

      const fGlass = new THREE.Mesh(new THREE.BoxGeometry(1.66, 0.06, isSuv ? 0.82 : 0.90), sh.glassMat);
      fGlass.position.set(0, isSuv ? 1.39 : 1.26, isSuv ? 0.85 : 0.77);
      fGlass.rotation.x = isSuv ? 0.84 : 0.69;
      const rGlass = new THREE.Mesh(new THREE.BoxGeometry(1.62, 0.06, isSuv ? 0.80 : 0.90), sh.glassMat);
      rGlass.position.set(0, isSuv ? 1.36 : 1.28, isSuv ? -1.89 : -1.16);
      rGlass.rotation.x = isSuv ? -0.88 : -0.62;
      const sideWin = new THREE.Mesh(new THREE.BoxGeometry(isSuv ? 1.98 : 1.88, isSuv ? 0.42 : 0.36, isSuv ? 2.12 : 1.48), sh.glassMat);
      sideWin.position.set(0, isSuv ? 1.37 : 1.23, isSuv ? -0.52 : -0.2);
      // Visible Seated NPC Driver + Headrest + Bumpers + ORVM Side Mirrors + Chrome Grille!
      const drvTorso = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.38, 0.20), sh.driverClothMat);
      drvTorso.position.set(-0.40, isSuv ? 1.06 : 0.92, 0.05);
      const drvHead = new THREE.Mesh(new THREE.SphereGeometry(0.115, 8, 8), sh.skinMat);
      drvHead.position.set(-0.40, isSuv ? 1.34 : 1.20, 0.06);
      const grille = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.22, 0.08), sh.darkMat);
      grille.position.set(0, isSuv ? 0.74 : 0.60, 2.21);
      const bumperF = new THREE.Mesh(new THREE.BoxGeometry(1.88, 0.16, 0.12), sh.darkMat);
      bumperF.position.set(0, 0.42, 2.19);
      const bumperR = new THREE.Mesh(new THREE.BoxGeometry(1.88, 0.16, 0.12), sh.darkMat);
      bumperR.position.set(0, 0.44, -2.16);
      for (const sx of [-0.96, 0.96]) {
        const mirror = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.08, 0.11), sh.darkMat);
        mirror.position.set(sx, isSuv ? 1.14 : 1.02, 0.74);
        group.add(mirror);
      }
      group.add(fGlass, rGlass, sideWin, drvTorso, drvHead, grille, bumperF, bumperR);

      for (const [wx, wz] of [[-0.94, 1.32], [0.94, 1.32], [-0.94, -1.32], [0.94, -1.32]]) {
        const w = createWheelMesh(0.37, 0.24, false);
        w.position.set(wx, 0.37, wz);
        group.add(w);
        wheels.push(w);
      }

      const hl = new THREE.Mesh(
        new THREE.BoxGeometry(1.5, 0.14, 0.08),
        new THREE.MeshStandardMaterial({ color: 0xfff6dc, emissive: 0xffeec0, emissiveIntensity: 0.7 })
      );
      hl.position.set(0, isSuv ? 0.82 : 0.72, 2.14);
      const tl = new THREE.Mesh(
        new THREE.BoxGeometry(1.5, 0.14, 0.08),
        new THREE.MeshStandardMaterial({ color: 0xaa1515, emissive: 0xff1f1f, emissiveIntensity: 1.0 })
      );
      tl.position.set(0, isSuv ? 0.86 : 0.76, -2.14);
      group.add(hl, tl);
    }

    const tHalfW = tType === 'cycle' ? 0.28 : tType === 'bike' ? 0.36 : tType === 'suv' ? 0.96 : 0.90;
    const tHalfL = tType === 'cycle' ? 0.92 : tType === 'bike' ? 1.06 : tType === 'suv' ? 2.22 : 2.15;
    const initX = cfg.axis === 'x' ? cfg.pos : cfg.fixed;
    const initZ = cfg.axis === 'z' ? cfg.pos : cfg.fixed;
    const initY = this.map ? Math.max(0, this.map.getSurfaceHeight(initX, initZ, 6.0)) : 0;
    group.position.set(initX, initY, initZ);
    this.scene.add(group);
    this.traffic.push({
      ...cfg,
      cfg,
      halfW: tHalfW,
      halfL: tHalfL,
      group,
      wheels,
      speed: cfg.spd || (9 + Math.random() * 4),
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
    const result = {
      type: t.type || 'car',
      color: t.color,
      name: t.label || 'CITY VEHICLE',
      pos: pos.clone(),
      yaw,
    };

    // Remove NPC traffic mesh cleanly and eject a panicking NPC driver right beside the door!
    this.scene.remove(t.group);

    const outX = -Math.cos(yaw);
    const outZ = Math.sin(yaw);
    const driverPos = pos.clone().add(new THREE.Vector3(outX * 1.45, 0, outZ * 1.45));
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
        npc.talkLine = 'Arre bhai! Chandil Dam pe tum aur Riya saath dikhe the — pure college mein sabko pata chal gaya!';
      } else if (npc.id === 'student_2') {
        npc.talkLine = 'S.S. +2 High School mein ab sab bol rahe hain ki Jeet aur Riya couple hain!';
      } else if (npc.id === 'friend_rohan') {
        npc.talkLine = 'Haha! Maine tum dono ko Dam pe dekh liya tha — best jodi hai college ki!';
      }
    }
  }

  update(dt, isNight, stealthMode, playerPos, vehicles = []) {
    // Distance-cull visible & animated NPCs (only animate <= 90m, cast shadows <= 45m, show <= 155m -> -80% draw/shadow overhead!)
    const animDistSq = 90 * 90;
    const visDistSq = 155 * 155;
    const labelDistSq = 24 * 24;
    const shadowDistSq = 45 * 45;
    for (const npc of this.npcs) {
      const distSqPlayer = playerPos ? npc.pos.distanceToSquared(playerPos) : 0;
      const visibleNow = distSqPlayer <= visDistSq || (stealthMode && npc.isFamilyAlert);
      npc.rig.group.visible = visibleNow;
      if (npc.rig.labelSprite) npc.rig.labelSprite.visible = visibleNow && distSqPlayer <= labelDistSq;
      if (npc.rig.setCastShadow) npc.rig.setCastShadow(distSqPlayer <= shadowDistSq);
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
            npc.pos.x += (dx / dist) * npc.speed * dt;
            npc.pos.z += (dz / dist) * npc.speed * dt;
            npc.rig.group.rotation.y = Math.atan2(dx, dz);
          }
          if (inAnimRange) npc.rig.animate('walk', dt, npc.speed);
        } else {
          npc.pos.lerp(npc.nightPos, dt * 1.5);
          if (inAnimRange) npc.rig.animate('idle', dt, 0);
        }
      } else if (npc.patrolPts && npc.patrolPts.length > 1 && !npc.isFamilyAlert) {
        const target = npc.patrolPts[npc.patrolIdx];
        const dx = target.x - npc.pos.x;
        const dz = target.z - npc.pos.z;
        const dist = Math.hypot(dx, dz);
        if (dist < 0.35) {
          npc.patrolIdx = (npc.patrolIdx + 1) % npc.patrolPts.length;
        } else {
          npc.pos.x += (dx / dist) * npc.speed * dt;
          npc.pos.z += (dz / dist) * npc.speed * dt;
          npc.rig.group.rotation.y = Math.atan2(dx, dz);
        }
        if (inAnimRange) npc.rig.animate('walk', dt, npc.speed);
      } else {
        npc.pos.lerp(npc.dayPos, dt * 1.5);
        const rDiff = Math.atan2(Math.sin(npc.rotY - npc.rig.group.rotation.y), Math.cos(npc.rotY - npc.rig.group.rotation.y));
        npc.rig.group.rotation.y += rDiff * Math.min(1, dt * 4.5);
        if (inAnimRange) npc.rig.animate(npc.defaultAnim || 'idle', dt, 0);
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

    // Update Ambient Road Traffic (yield smoothly for player, nearby hijacker, parked vehicles, OR closed Railway Fatak!)
    for (const t of this.traffic) {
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

      if (!blocked) {
        t.pos += t.dir * t.speed * dt;
        if (t.pos > maxB) t.pos = minB;
        if (t.pos < minB) t.pos = maxB;
        if (t.wheels && t.wheels.length) {
          const wRot = t.speed * dt * 2.1;
          for (const w of t.wheels) w.rotation.x += wRot;
        }
      }

      if (t.axis === 'x') {
        const y = this.map.getSurfaceHeight(t.pos, t.fixed, t.group.position.y);
        const yAhead = this.map.getSurfaceHeight(t.pos + t.dir * 1.5, t.fixed, y);
        t.group.position.set(t.pos, y, t.fixed);
        t.group.rotation.y = t.dir > 0 ? Math.PI / 2 : -Math.PI / 2;
        t.group.rotation.x = THREE.MathUtils.lerp(t.group.rotation.x, Math.atan2(y - yAhead, 1.5) * 0.9, dt * 10);
      } else {
        const y = this.map.getSurfaceHeight(t.fixed, t.pos, t.group.position.y);
        t.group.position.set(t.fixed, y, t.pos);
        t.group.rotation.y = t.dir > 0 ? 0 : Math.PI;
        t.group.rotation.x = 0;
      }
    }
  }
}
