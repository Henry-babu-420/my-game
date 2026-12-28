// Couple Open World Activity & Partner Chat Manager (Pure Sandbox — Zero Forced Story)

export const STORY_CHAPTERS = [
  {
    id: 0,
    title: 'Couple Open World',
    desc: 'Roam freely across Chandil City, Villas, Dam, High School, Theme Park, Water Park & OYO.',
    waypoint: null,
  },
  {
    id: 1,
    title: 'Dam Lake & Boating',
    desc: 'Ride together up Chandil Ghat to enjoy speedboat rides & scuba diving.',
    waypoint: 'dam',
  },
  {
    id: 2,
    title: '360° Coaster & Water Park',
    desc: 'Try the Dragon Coaster, SkyWheel, Tsunami Wave Pool & Rain Dance Floor.',
    waypoint: 'amusement_park',
  },
  {
    id: 3,
    title: 'DJ Club & Private Lounge',
    desc: 'Dance at Club Chandil VIP or relax together inside OYO Suite #104 & Upper Villa.',
    waypoint: 'oyo',
  },
];

export class StoryManager {
  constructor() {
    this.chapter = 0; // Pure Couple Open World (no linear chapters/stealth progression)
    this.chatCount = 0;
    this.proposed = false;
    this.stealthActive = false;
    this.noise = 0;
    this.alert = 0;
    this.oyoBooked = false;
    this.rumorSpread = false;
    this.messages = [
      { fromMe: false, text: 'Hey! Ready to roam Chandil together? Meet at the Dam, Theme Park, Water Park or Home!' },
    ];
  }

  getCurrentChapter() {
    return STORY_CHAPTERS[this.chapter] || STORY_CHAPTERS[0];
  }

  getQuickReplies() {
    return [
      { label: 'Meet at Chandil Dam Lake!', reply: 'On my way! Chandil Dam lake par boating aur view enjoy karte hain.' },
      { label: 'Let’s ride 360° Theme Park!', reply: 'Yes! Dragon Coaster, SkyWheel aur Freefall dono saath karte hain.' },
      { label: 'Chill at Water Park / OYO', reply: 'Sounds perfect! Main ready hoon, jaldi milte hain.' },
    ];
  }

  advanceChatDay(playerText, partnerReply, isRemoteConnected = false) {
    this.messages.push({ fromMe: true, text: playerText });
    this.chatCount += 1;
    if (!isRemoteConnected && partnerReply) {
      this.messages.push({ fromMe: false, text: partnerReply });
    }
    return false;
  }

  receivePartnerChat(text) {
    this.messages.push({ fromMe: false, text });
    this.chatCount += 1;
  }
}
