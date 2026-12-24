export const STORY_CHAPTERS = [
  {
    id: 0,
    badge: 'CH 1',
    title: 'S.S. +2 High School',
    desc: 'College campus jao, Riya/Jeet se dosti karo aur phone number lo.',
    waypoint: 'school',
  },
  {
    id: 1,
    badge: 'CH 2',
    title: '6 Din Ki Baatein',
    desc: 'Phone [M] kholo aur 6 din tak messages pe baat karke bonding badhao.',
    waypoint: null,
  },
  {
    id: 2,
    badge: 'CH 3',
    title: '05/05/2024 Proposal',
    desc: 'S.S. +2 High School Garden Bench par milo aur propose karo [05/05/2024].',
    waypoint: 'school_garden',
  },
  {
    id: 3,
    badge: 'CH 4',
    title: 'Raat Ko Chhupke Milan',
    desc: 'Raat (23:00) ko Riya ke ghar ki upar wali floor par bina shor ke jao.',
    waypoint: 'riya_room',
  },
  {
    id: 4,
    badge: 'CH 5',
    title: 'Chandil Dam Date & Rumors',
    desc: 'College ke baad Chandil Dam ghumne jao — savdhaan, koi friend dekh sakta hai!',
    waypoint: 'chandil_dam',
  },
  {
    id: 5,
    badge: 'CH 6',
    title: 'College Mein Sab Jaan Gaye',
    desc: 'S.S. +2 High School wapas jao — classmates ki baatein suno!',
    waypoint: 'school',
  },
  {
    id: 6,
    badge: 'FREE',
    title: 'Chandil Open Life',
    desc: 'Ab poora Chandil aapka hai: Dam ghumo, OYO/PG jao, Helicopter udao, saath raho.',
    waypoint: null,
  },
];

export class StoryManager {
  constructor() {
    this.chapter = 6; // Open World Free Roam for Jeet & Riya (no chapter barriers)
    this.chatDay = 6;
    this.messages = [
      { fromMe: false, text: 'Hey! Main Chandil mein hi hoon — chalo College, Dam ya Train ghumne chalein!' },
    ];
    this.proposed = true;
    this.oyoBooked = false;
    this.rumorSpread = true;
    this.noise = 0;
    this.alert = 0;
    this.hiding = false;
  }

  getCurrentChapter() {
    return {
      id: 'FREE',
      badge: 'OPEN WORLD',
      title: 'Chandil Open World (Jeet & Riya)',
      desc: 'Explore Chandil Dam, S.S. +2 High School, Train & City freely together!',
      waypoint: null,
    };
  }

  getQuickReplies(localChar) {
    void localChar;
    return [
      { label: 'Kahan ho abhi?', reply: 'Chandil mein hi hoon, chalo saath ghumte hain!' },
      { label: 'Chandil Dam chalein?', reply: 'Haan chalo! Bike ya car leke aao.' },
      { label: 'College campus chalein?', reply: 'Haan chalo S.S. +2 High School mein prayer aur classes dekhte hain!' },
      { label: 'OYO / PG mein milein?', reply: 'Okay, reception par milte hain!' },
    ];
  }

  advanceChatDay(textSent, autoReplyText, isMultiplayer) {
    this.messages.push({ fromMe: true, text: textSent });
    if (!isMultiplayer && autoReplyText) {
      this.messages.push({ fromMe: false, text: autoReplyText });
    }
    if (this.chapter === 1) {
      if (this.chatDay < 6) {
        this.chatDay += 1;
        return { dayAdvanced: true, completedChatChapter: false };
      }
      this.chapter = 2; // Unlock 05/05/2024 Proposal!
      return { dayAdvanced: true, completedChatChapter: true };
    }
    return { dayAdvanced: false, completedChatChapter: false };
  }

  receivePartnerChat(text) {
    this.messages.push({ fromMe: false, text });
    if (this.chapter === 1) {
      if (this.chatDay < 6) this.chatDay += 1;
      else this.chapter = 2;
    }
  }
}
