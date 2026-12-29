// The story, in seconds. The picture (reel.js) and the sound (sound.mjs) both read it. 120 beats a minute.
export const FPS = 30;
export const LENGTH = 51;

/** The line at the top of the picture. */
export const captions = [
  [0.15, 2, "1 tareekh. Fees time."],
  [2, 4, "Har gym owner ka sawaal"],
  [4, 6, "Gym bro"], [6, 8, "Office wale sir"], [8, 10, "Yoga wali didi"], [10, 12, "Naya member"],
  [12, 15, "Aur register? Woh bhi chup."],
  [15, 17, "Ab GymScribe sambhalega"],
  [17, 20, "Poora gym, ek screen par"],
  [20, 23.5, "Har member par nazar"],
  [23.5, 27, "Plan, payment, poori history"],
  [27, 30, "Kiska plan kab khatam?"],
  [30, 35, "5 WhatsApp message, apne aap"],
  [35, 38, "Receipt, aapke logo ke saath"],
  [38, 41, "Kitna aaya, kitna baaki"],
  [41, 45, "Wahi members. Is baar…"],
  [45, 48, "Aap training do. Baaki hum."],
];
/** Who says what: start, end, person, words. */
export const speech = [
  [2.4, 3.95, "owner", "Fees kab doge?"],
  [4.4, 5.95, "bro", "Kal pakka, bhai."], [6.4, 7.95, "sir", "Salary aane do."], [8.4, 9.95, "didi", "UPI nahi chal raha."], [10.4, 11.95, "newbie", "Maine toh de diya tha!"],
  [15.3, 16.9, "host", "Bas. Ab nahi!"],
  [41.4, 42.3, "bro", "Bhej diya, bhai!"], [42.3, 43.2, "sir", "Salary se pehle!"], [43.2, 44.1, "didi", "UPI chal gaya!"], [44.1, 45, "newbie", "Receipt bhi aa gayi!"],
  [45.6, 47.9, "owner", "Ek chai aur, bhaiya."],
];
export const paid = [41.4, 42.3, 43.2, 44.1];
export const rows = [12.5, 13, 13.5, 14];
/** Status tags over the people in the gym. */
export const tags = [20.5, 20.9, 21.3, 21.7, 22.1, 22.5];
/** The phone: when it is up, what it shows, and the notes pointing at it (css pixels on the screen). */
export const phoneUp = [[15.4, 20], [23.5, 30], [35, 41]];
export const screens = [
  [15, "home", [[17.2, 0], [18.8, 0], [19.6, 330]]],
  [23, "members", [[23.9, 0], [24.6, 330], [24.9, 330], [25.05, 330]]],
  [25.1, "member", [[25.4, 0], [26, 0], [26.7, 480]]],
  [27, "renewals", [[27, 0], [28.6, 0], [29.2, 340]]],
  [35, "receipt", [[35, 0]]],
  [38, "reports", [[38, 0], [39.3, 0], [40, 310]]],
];
export const tap = [24.95, 175, 457];
export const notes = [
  [17.1, 17.75, 70, 217, "Kitne members", 1], [17.8, 18.45, 268, 322, "Is mahine aaya"], [18.5, 19.05, 273, 392, "Abhi baaki"], [19.35, 19.8, 41, 583, "Aaj khatam", 1],
  [25.4, 26.05, 170, 321, "7 din baaki", 1], [26.5, 27, 127, 975, "Payment mil gaya", 1],
  [27.4, 28, 205, 299, "Aaj khatam"], [28.05, 28.7, 98, 369, "Ek tap mein WhatsApp"], [29.15, 29.75, 66, 897, "₹800 baaki", 1],
  [35.5, 36.15, 65, 122, "Aapka logo", 1], [36.2, 36.85, 110, 206, "Aapka address"], [36.9, 37.7, 250, 548, "Aapki signature"],
  [38.6, 39.3, 294, 530, "Is mahine"], [39.95, 40.7, 128, 897, "Inse lena hai", 1],
];
/** WhatsApp messages GymScribe really sends by itself. */
export const messages = [
  [30.5, "Welcome", "Naya member join hua"],
  [31.2, "3 din pehle", "Plan khatam hone wala hai"],
  [31.9, "Aakhri din", "Plan aaj khatam hai"],
  [32.6, "2 din baad", "Plan khatam ho gaya"],
  [33.3, "Payment ke baad", "Receipt ka PDF"],
];
export const END = 48;
