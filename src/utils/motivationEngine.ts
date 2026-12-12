const QUEUE_STORAGE_KEY = 'mylife_motivation_shuffle_queue_v1';

/**
 * 56 extraordinary, high-energy Hinglish & English motivational lines
 * focused on discipline, crushing laziness, building an empire, and immediate action.
 */
export const EXTRAORDINARY_MOTIVATIONS: readonly string[] = [
  'Uth ja! Comfort zone me sirf regret milta hai — empire banane wale bahane nahi, action lete hain!',
  'Aalas tera sabse bada dushman hai. Abhi shuru kar, 5 minute baad khud par garv hoga!',
  'No one is coming to save you. Stand up right now and finish what you promised yourself!',
  'Kal par talna losers ki aadat hai. Tu apna future aaj bana raha hai — abhi complete kar!',
  'Every skipped task is a brick stolen from your own empire. Put that brick back right now!',
  'Mood ka wait mat kar! Discipline ka matlab hi hai mood na hone par bhi kaam khatam karna!',
  'Tere sapne bade hain toh mehnat bhi extraordinary honi chahiye. Phone rakh aur action le!',
  'Laziness feels good for 10 minutes; winning feels good for a lifetime. Choose winning right now!',
  'Aaj ka ek skip kal ki aadat ban jaati hai. Chain tootne mat de — abhi complete kar!',
  'Champions are built in the exact moments they wanted to quit and still showed up!',
  'Duniya unhe yaad rakhti hai jo har roz bina ruke kaam karte hain. Aaj apna hissa poora kar!',
  'Stop negotiating with weakness. You set this time for a reason — execute it right now!',
  'Jab sab so rahe hote hain ya scroll kar rahe hote hain, tabhi asli winners aage nikalte hain!',
  'Your future self is watching right now. Make them proud, not disappointed!',
  'Thoda mushkil hai, isi liye toh har koi nahi kar paata. Tu alag hai — karke dikha!',
  'Discipline weighs ounces, regret weighs tons. Get moving immediately!',
  'Ek din me zindagi nahi badalti, par aaj ka ek sahi decision poora game palat sakta hai!',
  'Excuses never built a bank balance, a strong body, or a respected name. Action does!',
  'Apni zaban ki izzat kar! Khud se jo wada kiya tha, use abhi poora kar!',
  'Winners execute when tired. Average people wait for motivation. Which one are you today?',
  'Bas 2 minute lagte hain start karne me — ek baar shuru kar, momentum khud kheench lega!',
  'You did not come this far just to stop because today felt inconvenient. Move!',
  'Aaj ka pain kal ki power hai. Comfort chhod, apni growth ko priority de!',
  'Scroll karna band kar! Doosron ki success dekhne se acha apni story likh!',
  'Small daily victories build unbreakable empires. Claim today’s victory right now!',
  'Agar aaj bhi skip kiya toh 6 mahine baad bhi wahin khada milega. Pattern tod de abhi!',
  'Self-respect is earned every time you obey your own schedule. Earn it right now!',
  'Teri race kisi aur se nahi, apne kal ke version se hai. Aaj usko hara ke dikha!',
  'The clock is ticking whether you act or stall. Turn the next 15 minutes into pure progress!',
  'Zindagi me bada khel khelna hai toh chhote tasks me 100% imandari rakhni padegi!',
  'Push through the resistance! The version of you that wins is waiting on the other side of this task.',
  'Haar maan lena aasaan hai, par jeetne ka maza sirf unhe milta hai jo aakhri tak tike rehte hain!',
  'Don’t downgrade your dream to match your laziness — upgrade your discipline to match your dream!',
  'Jab thakan bole ruk ja, tabhi asli growth shuru hoti hai. Uth aur complete kar!',
  'Hard choices now create an easy life later. Easy choices now create a hard life later!',
  'Aaj agar tu 100% dega toh raat ko sukoon ki neend aayegi. Abhi khatam kar aur jeet!',
  'Greatness is never accidental — it is a daily appointment. You are 15 minutes late; show up now!',
  'Jo log khud par control nahi rakh sakte, un par waqt control karta hai. Command le abhi!',
  'Stop waiting for the perfect Monday. Today is the day you prove you are serious!',
  'Ek chhota sa task nahi, ye tere character ka test hai. Pass karke dikha!',
  'Momentum loves speed. Drop every distraction and knock this task out right now!',
  'Sapne dekhna free hai, par unhe sach karne ki keemat daily discipline hai. Keemat chuka!',
  'You are always one focused hour away from a completely different mindset. Start now!',
  'Bheed se alag dikhna hai toh bheed wale bahane band kar. Action mode ON kar!',
  'An empire is built by people who finish their checklist even on ordinary days!',
  'Aalas ko bol: "Aaj nahi!" Aaj sirf progress, focus aur results bolenge!',
  'Delay is the deadliest form of denial. Beat the delay and finish this right now!',
  'Tere andar aag hai, bas usko bahano ki raakh ke neeche mat dabne de. Uth aur kar!',
  'Consistency beats talent every single time when talent gets lazy. Stay consistent today!',
  'Har baar jab tu task complete karta hai, tera confidence level +10x badhta hai. Take that win!',
  'Do not let a temporary feeling destroy a permanent goal. Execute your plan!',
  'Kaam chhota ho ya bada, adhoora mat chhod. Finishers hi history likhte hain!',
  'Prove to yourself right now that your ambition is louder than your excuses!',
  'Waqt kisi ka wait nahi karta — ya toh use apni growth me laga, ya phir pachtata reh!',
  'Lock in! Zero excuses, zero scrolling, 100% execution — finish this task now!',
  'Tu kisi se kam nahi hai, bas consistency ko apna superpower bana le. Shuru kar abhi!',
];

interface StoredQueue {
  remainingIndices: number[];
  lastIndex: number | null;
}

function fisherYatesShuffle(indices: number[]): number[] {
  const arr = [...indices];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function buildFreshQueue(avoidFirstIndex: number | null): number[] {
  const all = Array.from(
    { length: EXTRAORDINARY_MOTIVATIONS.length },
    (_, i) => i
  );
  const shuffled = fisherYatesShuffle(all);
  // Avoid repeating the exact last quote immediately across a reshuffle boundary
  if (
    avoidFirstIndex !== null &&
    shuffled.length > 1 &&
    shuffled[0] === avoidFirstIndex
  ) {
    const swapIdx = Math.floor(Math.random() * (shuffled.length - 1)) + 1;
    [shuffled[0], shuffled[swapIdx]] = [shuffled[swapIdx], shuffled[0]];
  }
  return shuffled;
}

function loadQueue(): StoredQueue {
  try {
    const raw = localStorage.getItem(QUEUE_STORAGE_KEY);
    if (!raw) {
      return { remainingIndices: buildFreshQueue(null), lastIndex: null };
    }
    const parsed = JSON.parse(raw) as Partial<StoredQueue>;
    const valid = Array.isArray(parsed.remainingIndices)
      ? parsed.remainingIndices.filter(
          (idx): idx is number =>
            typeof idx === 'number' &&
            Number.isInteger(idx) &&
            idx >= 0 &&
            idx < EXTRAORDINARY_MOTIVATIONS.length
        )
      : [];
    const lastIndex =
      typeof parsed.lastIndex === 'number' ? parsed.lastIndex : null;

    if (valid.length === 0) {
      return {
        remainingIndices: buildFreshQueue(lastIndex),
        lastIndex,
      };
    }

    return { remainingIndices: valid, lastIndex };
  } catch {
    return { remainingIndices: buildFreshQueue(null), lastIndex: null };
  }
}

function saveQueue(queue: StoredQueue): void {
  try {
    localStorage.setItem(QUEUE_STORAGE_KEY, JSON.stringify(queue));
  } catch {
    // Safe fallback if storage quota exceeded
  }
}

export interface NextMotivationResult {
  quote: string;
  body: string;
  remainingInCycle: number;
  totalQuotes: number;
}

/**
 * Zero-Repeat Shuffle Queue:
 * Picks an unused quote from the persisted shuffle queue, removes it so it is
 * NEVER repeated until all 56 quotes have been used, reshuffles automatically
 * on exhaustion, and injects `taskTitle` into the notification body.
 */
export function getNextMotivation(taskTitle: string): NextMotivationResult {
  const queue = loadQueue();
  let remaining = queue.remainingIndices;
  if (remaining.length === 0) {
    remaining = buildFreshQueue(queue.lastIndex);
  }

  const nextIdx = remaining[0];
  const nextRemaining = remaining.slice(1);
  saveQueue({
    remainingIndices: nextRemaining,
    lastIndex: nextIdx,
  });

  const quote = EXTRAORDINARY_MOTIVATIONS[nextIdx];
  const cleanTask = taskTitle.trim() || 'your routine task';
  const body = `Task pending: "${cleanTask}" — ${quote}`;

  return {
    quote,
    body,
    remainingInCycle: nextRemaining.length,
    totalQuotes: EXTRAORDINARY_MOTIVATIONS.length,
  };
}

/**
 * Non-destructive preview of today's motivational line for UI display.
 */
export function getDailyMotivationPreview(dateKey: string): string {
  const seed = Number(dateKey.replace(/-/g, '')) || 0;
  return EXTRAORDINARY_MOTIVATIONS[seed % EXTRAORDINARY_MOTIVATIONS.length];
}
