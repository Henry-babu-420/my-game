// Real-Time Hinglish / Hindi / English Voice & Text Dialogue + Emotion Engine for Every NPC

const MOOD_EMOJIS = {
  happy: '😊 HAPPY',
  proud: '🎓 PROUD',
  sad: '😔 SAD',
  angry: '😠 ANGRY',
  neutral: '🙂 CALM',
};

const NEGATIVE_WORDS = ['pagal', 'bewakoof', 'idiot', 'stupid', 'shut up', 'marunga', 'gussa', 'bekar', 'bakwas', 'hate', 'badtameez', 'chor', 'chal hatt'];
const SAD_WORDS = ['sad', 'dukhi', 'udas', 'tension', 'fail', 'cry', 'rona', 'mushkil', 'akela', 'problem', 'sorry', 'maaf'];
const GREETING_WORDS = ['namaste', 'pranam', 'hello', 'hi ', 'hey', 'good morning', 'good afternoon', 'kaise ho', 'kaisi ho', 'kya haal', 'bhai', 'yaar', 'sunno', 'suno'];
const KIND_WORDS = ['namaste', 'hello', 'hi', 'hey', 'sir', 'maam', 'bhaiya', 'didi', 'please', 'shukriya', 'thank', 'thanks', 'acha', 'achha', 'badhiya', 'best', 'love', 'pyar', 'khush', 'good', 'mast', 'wah'];
const FAREWELL_REGEX = /\b(bye|by|goodbye|alvida|ta ta|tata|see you|baad mein|chalta hoon|chalti hoon|nikalta hoon|kaam karo|jaao)\b/i;

export class NPCDialogueEngine {
  constructor(soundEngine) {
    this.sound = soundEngine;
    this.recognition = null;
    this.listening = false;
    this.alwaysOnMic = false;
    this.alwaysOnHandlers = null;
    this.restartTimer = null;
    this.micBlocked = false;
    this.echoCooldownUntil = 0;
    this.turnCount = 0;
    this.npcMoods = new Map();
  }

  getMood(npcId) {
    return this.npcMoods.get(npcId) || 'neutral';
  }

  getMoodLabel(mood) {
    return MOOD_EMOJIS[mood] || MOOD_EMOJIS.neutral;
  }

  setMood(npcId, mood, rig = null) {
    this.npcMoods.set(npcId, mood);
    if (rig && typeof rig.setMood === 'function') rig.setMood(mood);
  }

  isMicSupported() {
    return false; // Mic input removed: characters speak to the player automatically!
  }

  async requestMicPermission() {
    return false;
  }

  async startListening({ onEnd }) {
    this.listening = false;
    this.alwaysOnMic = false;
    this.micBlocked = false;
    if (onEnd) onEnd();
    return false;
  }

  async startContinuousMic() {
    this.alwaysOnMic = false;
    this.listening = false;
    this.micBlocked = false;
    return false;
  }

  _spawnContinuousSession() {
    return false;
  }

  stopContinuousMic() {
    this.alwaysOnMic = false;
    clearTimeout(this.restartTimer);
    this.restartTimer = null;
    this.stopListening();
  }

  stopListening() {
    this.listening = false;
    if (this.recognition) {
      try { this.recognition.onend = null; this.recognition.stop(); } catch (_) {}
    }
  }

  detectSentiment(lower) {
    if (NEGATIVE_WORDS.some((w) => lower.includes(w))) return 'angry';
    if (SAD_WORDS.some((w) => lower.includes(w))) return 'sad';
    if (KIND_WORDS.some((w) => lower.includes(w))) return 'happy';
    return null;
  }

  detectGesture(mood, role, lower, action) {
    if (mood === 'angry') return 'angry';
    if (mood === 'sad') return 'sad';
    if (role === 'pujari' || role === 'devotee') return 'namaste';
    if (role === 'dj' || role === 'club_dancer') return 'cheer';
    if (role === 'bartender') return 'welcome';
    if (role === 'bouncer') return 'salute';
    if (role === 'beggar') return mood === 'happy' ? 'namaste' : 'sad';
    if (role === 'police' || lower.includes('salute') || lower.includes('jai hind')) return 'salute';
    if (lower.includes('namaste') || lower.includes('pranam')) return 'namaste';
    if (action === 'grant_principal_entry' || action === 'open_canteen_menu' || role === 'canteen_staff') return 'welcome';
    if (mood === 'proud' || action === 'principal_scholarship') return 'proud';
    if (GREETING_WORDS.some((w) => lower.includes(w)) || lower.includes('love') || lower.includes('miss')) return 'wave';
    return 'explain';
  }

  _resolveGender(role, npcCtx = {}) {
    if (npcCtx.gender === 'female' || npcCtx.gender === 'male') return npcCtx.gender;
    const id = String(npcCtx.id || '').toLowerCase();
    const nm = String(npcCtx.name || '').toLowerCase();
    const femHints = ['maa', 'didi', 'badi_didi', 'riya', 'girl', 'sunita', 'priya', 'mrs.', 'miss ', 'shukla', 'mahato', 'sen', 'verma', 'roy'];
    if (femHints.some((k) => role === k || id.includes(k) || nm.includes(k))) return 'female';
    return 'male';
  }

  speakReply(text, role, mood, npcCtx = {}) {
    if (!this.sound || !this.sound.characterVoiceEnabled || typeof this.sound.speakPhrase !== 'function') return;
    const gender = this._resolveGender(role, npcCtx);
    const baseRate = gender === 'female' ? 0.98 : 0.96;
    this.sound.speakPhrase(text, {
      gender,
      mood,
      rate: baseRate,
      volume: 0.94,
      rig: npcCtx.rig || null,
      isCharacter: true,
    });
  }

  generateReply(npcCtx, rawInput, gameState = {}) {
    const text = (rawInput || '').trim();
    const lower = text.toLowerCase();
    const { role = 'student', id = 'npc', name = 'Friend', room = null, concept = null, rig = null } = npcCtx;
    const playerName = (gameState.playerName && String(gameState.playerName).trim())
      || (gameState.localChar === 'riya' ? 'Female Partner' : 'Male Partner');
    const partnerName = (gameState.partnerName && String(gameState.partnerName).trim())
      || (gameState.localChar === 'riya' ? 'Male Partner' : 'Female Partner');
    const gender = this._resolveGender(role, npcCtx);
    const partnerNearby = !!gameState.partnerNearby;
    const timeStr = gameState.timeStr || '';
    const sent = this.detectSentiment(lower);
    const isFarewell = FAREWELL_REGEX.test(lower);
    const isGreeting = GREETING_WORDS.some((w) => lower.includes(w)) || lower === 'hello' || lower === 'hi';
    const asksTime = lower.includes('time') || lower.includes('kitne baje') || lower.includes('samay');
    const asksName = lower.includes('tumhara naam') || lower.includes('kaun ho') || lower.includes('your name');
    const asksWork = lower.includes('kya kar rahe') || lower.includes('kya kar rahi') || lower.includes('kaam');
    const asksMoney = lower.includes('paisa') || lower.includes('paise') || lower.includes('rupees') || lower.includes('pocket money');
    const mentionsLove = lower.includes('love') || lower.includes('pyar') || lower.includes('pyaar') || lower.includes('riya') || lower.includes('jeet') || lower.includes('girlfriend') || lower.includes('gf') || lower.includes('bf') || lower.includes('propose') || lower.includes('date');
    this.turnCount++;

    let mood = sent || this.getMood(id);
    let reply = '';
    let action = null;
    let cashDelta = 0;

    // 0. UNIVERSAL "BYE" FAREWELL -> End conversation so NPC returns to normal work!
    if (isFarewell) {
      mood = 'happy';
      action = 'end_conversation';
      if (role === 'partner') {
        reply = `Bye ${playerName}, apna khayal rakhna, main yahi paas mein hoon!`;
      } else if (role === 'family_jeet' || role === 'family_riya') {
        reply = `Theek hai beta ${playerName}, dhyan se jaana, main ab apna kaam sambhalta hoon.`;
      } else if (role === 'principal' || role === 'teacher') {
        reply = `Ok beta ${playerName}, dhyan se padhai karo, main apni class dekhta hoon.`;
      } else if (role === 'canteen_staff') {
        reply = `Theek hai beta, dubara bhookh lage toh zaroor aana, ab main kitchen dekh raha hoon!`;
      } else if (role === 'pujari') {
        reply = `Pranam beta ${playerName}, Bhagwan Shri Ram Lalla ki kripa tum par aur ${partnerName} par sada bani rahe.`;
      } else if (role === 'beggar') {
        reply = `Bhagwan Shri Ram aapki har manokamna poori karein babu, sada khush raho!`;
      } else {
        reply = `Ok bye ${playerName}, main ab apna kaam karta hoon, baad mein milte hain!`;
      }
      this.setMood(id, mood, rig);
      if (rig && typeof rig.triggerGesture === 'function') rig.triggerGesture('wave', 2.4);
      this.speakReply(reply, role, mood, npcCtx);
      return { reply, mood, gesture: 'wave', moodLabel: this.getMoodLabel(mood), action, cashDelta };
    }

    if (asksName) {
      mood = 'happy';
      reply = `Mera naam ${name} hai ${playerName}, bolo main kya help kar sakta hoon?`;
      this.setMood(id, mood, rig);
      if (rig && typeof rig.triggerGesture === 'function') rig.triggerGesture('namaste', 2.6);
      this.speakReply(reply, role, mood, npcCtx);
      return { reply, mood, gesture: 'namaste', moodLabel: this.getMoodLabel(mood), action, cashDelta };
    }

    if (asksTime && timeStr) {
      mood = 'happy';
      reply = `Abhi ghadi mein ${timeStr} baj rahe hain ${playerName}!`;
      this.setMood(id, mood, rig);
      if (rig && typeof rig.triggerGesture === 'function') rig.triggerGesture('explain', 2.6);
      this.speakReply(reply, role, mood, npcCtx);
      return { reply, mood, gesture: 'explain', moodLabel: this.getMoodLabel(mood), action, cashDelta };
    }

    // 1. PRINCIPAL R.K. SHARMA & OFFICE PEON ("May I come in Sir?" permission flow)
    if (role === 'principal' || role === 'peon') {
      if (lower.includes('come in') || lower.includes('may i') || lower.includes('andar') || lower.includes('permission')) {
        mood = 'proud';
        action = 'grant_principal_entry';
        reply = `Yes ${playerName}, please come in! Bahut achhe sanskar hain beta. Baitho, batao padhai aur school kaisa chal raha hai?`;
      } else if (sent === 'angry') {
        mood = 'angry';
        reply = `Discipline mat bhulo ${playerName}! S S plus 2 High School mein tamiz se baat karo, warna parents ko bulana padega!`;
      } else if (lower.includes('fee') || lower.includes('paisa') || lower.includes('scholarship') || lower.includes('prize')) {
        mood = 'happy';
        action = 'principal_scholarship';
        cashDelta = 100;
        reply = `Shabash ${playerName}! Tumhari regularity aur attendance badhiya hai. Ye 100 rupees College Merit Scholarship lo aur man laga kar padho!`;
      } else if (lower.includes('sorry') || lower.includes('maaf') || sent === 'sad') {
        mood = 'sad';
        reply = `Koi baat nahi beta ${playerName}, himmat rakho aur galtiyon se seekho. Principal office humesha students ki madad ke liye khula hai.`;
      } else if (lower.includes('class') || lower.includes('time') || lower.includes('teacher')) {
        mood = 'proud';
        reply = `Ground floor par Class 1 se 10 aur upar First Floor par 11 aur 12 Science, Arts, Commerce ke 20 classrooms subah 9 se shaam 3 baje tak chalte hain beta.`;
      } else {
        mood = 'happy';
        action = 'grant_principal_entry';
        reply = `Namaste ${playerName}! Andar aao, exam, class timetable ya scholarship ke baare mein kuch bhi poochho.`;
      }
    }

    // 2. CANTEEN STAFF (Friendly greeting to Jeet & Riya, real food ordering!)
    else if (role === 'canteen_staff') {
      if (sent === 'angry') {
        mood = 'angry';
        reply = `Arre beta gussa mat karo, sab students ke liye fresh khana bana rahe hain, line se sabko turant milega!`;
      } else if (lower.includes('samosa') || lower.includes('maggi') || lower.includes('chai') || lower.includes('thali') || lower.includes('sandwich') || lower.includes('drink') || lower.includes('khaa') || lower.includes('order') || lower.includes('bhookh')) {
        mood = 'happy';
        action = 'open_canteen_menu';
        reply = partnerNearby
          ? `Bilkul ${playerName} aur ${partnerName} beti! Abhi menu khol raha hoon, garama garam Samosa, Maggi, Chai aur Thali sab taiyaar hai!`
          : `Haan beta ${playerName}, abhi garam lagata hoon! Batao menu se kya kya khaoge?`;
      } else if (sent === 'sad') {
        mood = 'sad';
        reply = `Udas mat ho beta, ek cup garam masala chai aur samosa khao, saari thakan aur tension door ho jayegi!`;
      } else {
        mood = 'happy';
        action = 'open_canteen_menu';
        reply = partnerNearby
          ? `Haan ${playerName} beta, aur ${partnerName} beti bhi saath aayi hai! Dono batao aaj kya khaoge?`
          : `Haan beta ${playerName}, batao aaj kya khaoge? Garam Samosa, Maggi aur Chai taiyaar hai!`;
      }
    }

    // 3. CLASS 1-12 TEACHERS (Teaches real grade-appropriate concepts & rewards quiz participation!)
    else if (role === 'teacher') {
      const rTitle = room?.title || 'Class';
      const subjName = concept?.subject || 'General Studies';
      const teachLine = concept?.explain || 'Aaj ka topic dhyan se samjho aur notes likho.';
      if (sent === 'angry') {
        mood = 'angry';
        reply = `Class mein shor aur badtameezi nahi ${playerName}! Board par dhyan do warna Principal Sir ke paas bhejna padega!`;
      } else if (sent === 'sad') {
        mood = 'sad';
        reply = `Tension mat lo ${playerName}, agar ${subjName} mushkil lag rahi hai toh main dubara easy example se samjhata hoon, ${teachLine}`;
      } else if (lower.includes('samjh') || lower.includes('concept') || lower.includes('kya') || lower.includes('padh') || lower.includes('teach') || lower.includes('question') || lower.includes('explain')) {
        mood = 'proud';
        cashDelta = 50;
        reply = `${rTitle} mein ${subjName} chal raha hai. ${teachLine} Bahut achha sawal puchha ${playerName}, class stipend 50 rupees mila!`;
      } else if (lower.includes('may i') || lower.includes('come in') || isGreeting) {
        mood = 'happy';
        reply = `Hello ${playerName}, andar aao aur khaali desk par baitho! Abhi ${rTitle} mein ${subjName} padha rahe hain.`;
      } else {
        mood = 'happy';
        reply = `Good ${playerName}! ${rTitle} mein abhi ${subjName} period chal raha hai. ${teachLine}`;
      }
    }

    // 4. PARTNER (RIYA / JEET)
    else if (role === 'partner') {
      const suffix = gender === 'female' ? 'rahi hoon' : 'raha hoon';
      if (sent === 'angry') {
        mood = 'angry';
        reply = `Hey ${playerName}, aise gussa kyun kar rahe ho? Mujhse aaram se baat karo na, warna main naraz ho jaungi!`;
      } else if (sent === 'sad') {
        mood = 'sad';
        reply = `Arey ${playerName}, udas mat ho, main humesha tumhare saath hoon. Chalo Chandil Dam ya Canteen chalte hain.`;
      } else if (mentionsLove || lower.includes('miss') || lower.includes('hug') || lower.includes('kiss')) {
        mood = 'happy';
        reply = gender === 'female'
          ? `Aww ${playerName}, main bhi tumse bahut pyaar karti hoon! Chalo school ke baad Chandil Dam Lake par boating karein?`
          : `Aww ${playerName}, main bhi tumse bahut pyaar karta hoon! Chalo shaam ko Chandil Dam ghumne chalte hain!`;
      } else if (lower.includes('canteen') || lower.includes('khaa') || lower.includes('maggi') || lower.includes('chai')) {
        mood = 'happy';
        reply = `Haan chalo! Mujhe college canteen ki garama garam Maggi aur Masala Chai bahut pasand hai.`;
      } else if (isGreeting) {
        mood = 'happy';
        reply = `Hey ${playerName}! Main tumhara hi wait kar ${suffix}. Bolo aaj class karein ya bike lekar Chandil Dam chalein?`;
      } else {
        mood = 'happy';
        reply = `Haan ${playerName}, tumhare saath S S plus 2 High School aur Chandil ghumne mein bahut maza aata hai. Bolo abhi kahan chalein?`;
      }
    }

    // 5. POLICE / RIYA'S PAPA SI
    else if (role === 'police' || id === 'riya_papa') {
      if (sent === 'angry') {
        mood = 'angry';
        reply = `Zabaan sambhal kar baat karo! Police officer ke saamne awaaz oonchi ki toh seedha Chandil Thana lockup!`;
      } else if (sent === 'sad') {
        mood = 'sad';
        reply = `Ghabrao mat beta, Chandil Police tumhari suraksha ke liye hai. Koi pareshani ho toh seedhe Thana aana.`;
      } else if (mentionsLove && id === 'riya_papa') {
        mood = 'angry';
        reply = `Kya kaha? Ghar aur college mein sirf padhai par dhyan do, warna main khud ghar aakar baat karunga!`;
      } else {
        mood = 'happy';
        reply = `Haan ${playerName}, helmet aur seatbelt pehen kar chalna, aur S S plus 2 College mein padhai time se karna!`;
      }
    }

    // 5.5. RAM MANDIR: PANDIT JI, BEGGARS (SURAJ & SURAJ 2) & DEVOTEES
    else if (role === 'pujari') {
      if (sent === 'angry') {
        mood = 'sad';
        reply = `Shant ho jao vats ${playerName}, Prabhu Shri Ram ke darbar mein prem aur shraddha se baat karo.`;
      } else if (lower.includes('prasad') || lower.includes('aarti') || lower.includes('ashirwad') || lower.includes('blessing')) {
        mood = 'happy';
        reply = `Jai Shri Ram ${playerName}! Yeh lo Prabhu Ram Lalla ki Aarti aur charanamrit prasad. Tumhara jeevan mangalmay ho!`;
      } else {
        mood = 'happy';
        reply = `Jai Shri Ram ${playerName}! Aaj Ayodhya Dham Ram Mandir mein pooja aur aarti ho rahi hai, mandir ghanta bajakar prasad lo.`;
      }
    } else if (role === 'beggar') {
      if (lower.includes('donate') || lower.includes('bhiksha') || lower.includes('madad') || lower.includes('paise') || lower.includes('rupees') || lower.includes('le lo')) {
        mood = 'happy';
        reply = `Dhanyavaad malik! ${name} aapko dil se dua deta hai, Bhagwan Shri Ram aapko aur ${partnerName} ko hamesha sukhi rakhein!`;
      } else if (sent === 'angry') {
        mood = 'sad';
        reply = `Maaf kar do babu ji, main ${name} bas pet bharne ke liye yahin mandir ke bahar baitha hoon...`;
      } else {
        mood = 'sad';
        reply = `Babu ji mujhe pehchana? Main ${name} hoon, subah se bhookha baitha hoon... Bhagwan ke naam pe thodi madad kar do.`;
      }
    } else if (role === 'devotee') {
      mood = 'happy';
      reply = `Jai Shri Ram ${playerName}! Ram Mandir ka Makrana marble Garbhagriha aur Shikhara dekh kar man gadgad ho gaya!`;
    }

    // 5.6. CLUB CHANDIL VIP NIGHTCLUB: DJ KABIR, BARTENDER VICKY, BOUNCERS & DANCERS
    else if (role === 'dj') {
      mood = 'happy';
      reply = `Arey ${playerName} bhai! Club Chandil VIP floor par welcome! Bass drop, pyro flame aur fog show full enjoy karo!`;
    } else if (role === 'bartender') {
      mood = 'happy';
      reply = `Welcome to VIP Bar ${playerName}! Whisky, Vodka, Beer aur Mocktails sab ready hai — counter pe [E] dabakar order karo!`;
    } else if (role === 'bouncer') {
      mood = 'proud';
      reply = `VIP Entry clear hai ${playerName}! Andar DJ Kabir full vibe baja raha hai, Bar left side aur VIP booths right side par hain.`;
    } else if (role === 'club_dancer') {
      mood = 'happy';
      reply = `Whoa ${playerName}! Kya beat chal rahi hai yaar — dance floor pe aao aur saath mein naacho!`;
    } else if (id === 'wp_lifeguard' || id === 'wp_ride_op' || id === 'wp_juice_raju') {
      mood = 'happy';
      reply = id === 'wp_lifeguard'
        ? `Hey ${playerName}! Tsunami Wave Pool, Lazy River tubes aur sabhi 4 water slides full safe aur active hain!`
        : id === 'wp_ride_op'
          ? `Arey ${playerName}! Express Lift [E] lekar 14.5m tower par jao aur King Cobra Yellow Spiral ya Blue Tsunami ride karo!`
          : `Welcome ${playerName}! Thandi Mango Lassi, Nimbu Pani ya Coconut Water ke liye counter par [E] dabao!`;
    }

    // 6. JEET / RIYA FAMILY, FRIENDS, STUDENTS & OYO MANAGER (Natural conversation — zero echo!)
    else {
      if (sent === 'angry') {
        mood = 'angry';
        reply = `Arre bhai aise gusse mein kyun bol rahe ho? Shanti se baat karo, sab apne hi dost hain yahan!`;
      } else if (sent === 'sad') {
        mood = 'sad';
        reply = `Arre ${playerName}, dil chhota mat karo yaar. Chalo canteen mein garam chai peete hain, sab theek ho jayega.`;
      } else if (mentionsLove) {
        mood = id.startsWith('family_riya') || role === 'family_riya' ? 'angry' : 'happy';
        if (mood === 'angry') {
          reply = `Dekho beta, ghar mein abhi sirf padhai aur izzat par dhyan do, faltu baatein nahi!`;
        } else if (role === 'oyo' || id === 'oyo_manager') {
          reply = `Ji bilkul, Suite 104 ekdum saaf aur taiyaar hai, 600 rupees mein aaram se stay kar sakte hain!`;
        } else {
          reply = `Arre wah ${playerName}! ${partnerName} ke liye dil ki baat bol di, main full support mein hoon! Jaake usey pyaar se propose karo ya Dam ghumne le jao!`;
        }
      } else if (lower.includes('dam') || lower.includes('boat') || lower.includes('airport') || lower.includes('scuba')) {
        mood = 'happy';
        reply = `Chandil Dam ke 8 gates, pahadon wali ghat road aur blue lake mein boating aur scuba diving dekhne layak hai!`;
      } else if (lower.includes('canteen') || lower.includes('samosa') || lower.includes('chai') || lower.includes('maggi') || lower.includes('khana')) {
        mood = 'happy';
        reply = `College canteen mein Ramesh Bhaiya aaj garama garam Samosa aur Masala Chai bana rahe hain, chalo chalte hain!`;
      } else if (lower.includes('school') || lower.includes('college') || lower.includes('vande') || lower.includes('class')) {
        mood = 'happy';
        reply = `Subah 9 baje S S plus 2 Playground mein Vande Mataram aur Bharat Mata Ki Jai sunke dil khush ho jaata hai!`;
      } else if (role === 'oyo' || id === 'oyo_manager') {
        mood = 'happy';
        reply = `Welcome to Chandil OYO Residency! Suite 104 600 rupees mein available hai, counter par [E] dabakar book karein.`;
      } else if (role === 'family_jeet') {
        mood = 'happy';
        if (asksMoney) {
          cashDelta = 100;
          reply = `Yeh lo ${playerName}, 100 rupees rakho, bazaar aur campus ke liye kaam aayenge!`;
        } else if (asksWork) {
          reply = id === 'jeet_papa'
            ? `Main fruit stall par fresh aam aur seb bech raha hoon, mast din hai aaj.`
            : `Main ghar ka kaam dekh rahi hoon, garam khana taiyaar hai.`;
        } else {
          reply = id === 'jeet_papa'
            ? `Hello ${playerName}, aaj Chandil ghumne ka kya plan hai?`
            : `Hello ${playerName}, ghar aur bazaar mein sab badhiya hai!`;
        }
      } else if (role === 'family_riya') {
        mood = 'happy';
        if (asksWork) {
          reply = `Main villa par aaram se ghar dekh rahi hoon, upper lounge bilkul saaf hai.`;
        } else {
          reply = `Hello ${playerName}, sab badhiya hai yahan! Chandil ghumo aaram se.`;
        }
      } else if (isGreeting) {
        mood = 'happy';
        reply = `Hello ${playerName}! Main bilkul badhiya hoon yaar, tum sunao kaise ho? Bolo abhi kya plan hai?`;
      } else if (asksWork) {
        mood = 'happy';
        reply = `Bas abhi campus aur Chandil ghum raha tha ${playerName}, tumse baat karke achha laga!`;
      } else {
        mood = 'happy';
        const naturalLines = [
          `Haan ${playerName}, bilkul sahi baat kahi tumne! Bolo abhi campus mein ghumna hai ya kahin bahar chalna hai?`,
          `Achha aisi baat hai? Waise aaj S S plus 2 High School aur Chandil dono jagah bahut achha mausam hai!`,
          `Bilkul yaar ${playerName}! Main yahin tumhare saamne khada hoon, jab tak bye nahi bologe yahin baat karte rahenge!`,
        ];
        reply = naturalLines[this.turnCount % naturalLines.length];
      }
    }

    const gesture = this.detectGesture(mood, role, lower, action);
    this.setMood(id, mood, rig);
    if (rig && typeof rig.triggerGesture === 'function') rig.triggerGesture(gesture, 3.0);
    this.speakReply(reply, role, mood, npcCtx);
    return { reply, mood, gesture, moodLabel: this.getMoodLabel(mood), action, cashDelta };
  }
}
