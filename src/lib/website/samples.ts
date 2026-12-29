import { cleanContent, type Template } from "./content";
import type { Site, SitePlan } from "./html";

const plan = (months: number, name: string, price: string, note = "", perMonth = "", best = false): SitePlan => ({ months, name, price, note, perMonth, best });
const shots = (template: Template, alts: string[]) =>
  alts.map((alt, i) => ({ src: `/build-your-website/img/${template}-${i + 1}.webp`, alt: `${alt} Your own photo goes here.` }));
const about = (typed: object) => ({ ...cleanContent({ trial: true, phone: "9000000000", ...typed }), color: 0, mode: "sample" as const, logo: "" });

/** The made-up gyms on gymscribe.in/build-your-website. None of this can reach a real gym's website. */
export const samples: Record<Template, Site> = {
  iron: {
    ...about({
      intro: "A bodybuilding and strength gym in Kondapur, Hyderabad. Trainers are on the floor all day.",
      deal: "Join for 3 months and get 1 month free",
      about: "Raghav Reddy opened this gym in 2016. Today we have six trainers. Every new member gets a trainer’s help for the first month.",
      facts: [{ title: "Members", text: "640" }, { title: "Gym size in square feet", text: "7,500" }, { title: "Open since", text: "2016" }],
      offers: [
        { title: "Muscle building", text: "A workout plan for your body, and a trainer to correct you." },
        { title: "Weight loss", text: "Cardio, weights and a diet plan with normal home food." },
        { title: "Strength training", text: "Learn squat, bench press and deadlift the right way." },
        { title: "Personal training", text: "One trainer only for you, one hour a day." },
      ],
      has: ["AC", "Parking", "Changing room", "Lockers", "Shower", "Cardio machines", "Free weights", "Diet plan", "Drinking water", "CCTV"],
      machines: "Dumbbells up to 50 kg\n6 squat racks\n8 treadmills\nCable and leg press machines",
      joining: "₹500, only once", training: "From ₹5,000 a month",
      results: [{ title: "Kiran", text: "Lost 14 kg in 8 months" }, { title: "Sameer", text: "Deadlift from 40 kg to 110 kg in 1 year" }],
      reviews: [
        { text: "I lost 14 kg while eating home food. The trainers helped me every week.", title: "Kiran, member since 2022" },
        { text: "The trainers correct you before you get hurt. Very good for beginners.", title: "Divya, member since 2024" },
        { text: "I come at 5 am every day before office. The gym always opens on time.", title: "Imran, member since 2019" },
      ],
      coaches: [{ title: "Raghav Reddy", text: "Head trainer, 14 years" }, { title: "Meena Joshi", text: "Weight loss, 8 years" }, { title: "Arif Khan", text: "Muscle building, 9 years" }],
      owner: { title: "Raghav Reddy, owner", text: "I train here every morning. If you have a doubt about any exercise, ask me." }, has_more: "Boxing bag",
      includes: "Cardio, Weights, Diet plan, Trainer on the floor", rules: "Bring a towel and clean indoor shoes.\nPut the weights back after your set.\nFees once paid are not refunded.",
      store: "We keep whey protein, creatine and mass gainers at the front desk. Ask us which one suits you.",
      awards: [{ title: "Mr. Telangana 2024", text: "Arif Khan, 2nd place, 80 kg" }, { title: "District powerlifting 2025", text: "3 of our members won medals" }],
      address: "2nd floor, Metro Plaza\nKondapur main road\nHyderabad 500084", city: "Hyderabad", who: "all", hours: "5 am to 10 pm", sunday: "6 am to 12 pm", ladies: "11 am to 3 pm",
    }),
    template: "iron", gym: "Iron House Gym",
    plans: [plan(1, "1 month", "₹1,500"), plan(3, "3 months", "₹4,000", "", "₹1,333 a month"), plan(6, "6 months", "₹7,000", "With a diet plan", "₹1,167 a month"), plan(12, "12 months", "₹12,000", "₹1,000 a month")],
    photos: shots("iron", ["A loaded barbell on the floor.", "Close view of a weight plate.", "Kettlebells in a row.", "Dumbbells on the floor."]),
  },
  titan: {
    ...about({
      intro: "A bodybuilding gym in Jubilee Hills, Hyderabad. Train with people who have competed.",
      about: "Vikram Rao competed in bodybuilding for eleven years and opened this gym in 2014. He makes a new workout plan for every member every six weeks.",
      facts: [{ title: "Members", text: "310" }, { title: "Trainers", text: "5" }, { title: "Dumbbells up to", text: "60 kg" }],
      offers: [
        { title: "Bodybuilding", text: "Train one or two body parts a day, with a trainer checking your form." },
        { title: "Competition training", text: "16 weeks of training, diet and posing for your first show." },
        { title: "Beginners", text: "Learn the main exercises in your first four weeks." },
        { title: "Diet plans", text: "High-protein Indian food, for vegetarians too." },
      ],
      has: ["AC", "Parking", "Changing room", "Lockers", "Shower", "Steam bath", "Free weights", "Diet plan", "Supplement shop", "Power backup"],
      machines: "Dumbbells up to 60 kg\nPlate-loaded chest and back machines\nHack squat and leg press\n4 cable machines",
      training: "From ₹8,000 a month",
      results: [{ title: "Harsha", text: "Gained 8 kg in 1 year" }, { title: "Joseph", text: "Won his first district show in 2025" }],
      reviews: [
        { text: "I gained 8 kg in one year. The diet plan was simple to follow.", title: "Harsha, member since 2024" },
        { text: "Vikram sir watches every exercise. I never feel lost.", title: "Joseph, member since 2020" },
      ],
      coaches: [{ title: "Vikram Rao", text: "Bodybuilding, 20 years" }, { title: "Neelima Das", text: "Beginners and diet" }, { title: "Salman Baig", text: "Competition training" }],
      owner: { title: "Vikram Rao, owner", text: "I made every mistake in my own training. You don’t have to." }, has_more: "Posing room",
      includes: "All machines, Workout plan, Diet plan", rules: "Carry a towel.\nNo dropping the dumbbells.\nYou can pause a plan once, for 15 days.",
      store: "Whey protein, creatine and pre-workout from known brands, with a bill.",
      awards: [{ title: "Mr. Hyderabad 2023", text: "Salman Baig, 1st place" }, { title: "South India championship 2025", text: "2 members in the top five" }],
      address: "Plot 18, Road no. 36\nJubilee Hills, Hyderabad 500033", city: "Hyderabad", who: "all", hours: "5 am to 11 pm", sunday: "Closed",
    }),
    template: "titan", gym: "Titan Physique",
    plans: [plan(1, "1 month", "₹2,000"), plan(3, "3 months", "₹5,400", "", "₹1,800 a month"), plan(6, "6 months", "₹9,600", "With a diet plan", "₹1,600 a month"), plan(12, "12 months", "₹16,800", "With a diet plan", "₹1,400 a month", true)],
    photos: shots("titan", ["A marble kettlebell.", "A marble dumbbell with gold lines.", "A marble plate with gold lines."]),
  },
  pulse: {
    ...about({
      intro: "A friendly gym in Baner, Pune, with machines, weights and group classes.",
      about: "We opened in 2019 with one floor. Now we have two floors and 500 members, from college students to grandparents.",
      facts: [{ title: "Members", text: "500" }, { title: "Trainers", text: "8" }],
      offers: [
        { title: "Weight loss", text: "Cardio, weights and group classes, with a diet plan you can follow at home." },
        { title: "Muscle building", text: "A workout plan for four days a week, and a trainer who checks your form." },
        { title: "General fitness", text: "Easy workouts to feel active, for any age. Good for back and knee problems too." },
      ],
      has: ["AC", "Parking", "Changing room", "Lockers", "Shower", "Cardio machines", "Free weights", "Women trainer", "Diet plan", "Music", "Wi-Fi"],
      joining: "No joining fee", training: "From ₹6,000 a month",
      week: ["7 am HIIT, 7 pm Zumba", "7 am Yoga, 7 pm Boxing", "7 am HIIT, 7 pm Zumba", "7 am Yoga, 7 pm Boxing", "7 am HIIT, 7 pm Zumba", "8 am Yoga", ""],
      reviews: [
        { text: "I was scared of gyms. Here the trainers are friendly and nobody laughs at you.", title: "Aishwarya, 8 months" },
        { text: "I lost 11 kg. Now I can climb the office stairs without knee pain.", title: "Nikhil, 1 year" },
        { text: "My mother and I come together in the morning. We both feel fitter.", title: "Tanvi, 5 months" },
      ],
      coaches: [{ title: "Rohan Kulkarni", text: "Weight loss" }, { title: "Sana Pathan", text: "Muscle building" }, { title: "Aditi More", text: "Yoga" }, { title: "Joel D’Souza", text: "Boxing" }],
      owner: { title: "Rohan Kulkarni, owner", text: "Come for one class. If you don’t enjoy it, tell me why." },
      includes: "Cardio, Weights, Zumba, Yoga, Diet plan", rules: "Please come 5 minutes before the class.\nWear indoor shoes on the gym floor.",
      address: "3rd floor, Orchid Arcade, Baner road, Pune 411045", city: "Pune", who: "all", hours: "5:30 am to 10:30 pm", sunday: "7 am to 12 pm", ladies: "12 pm to 4 pm",
    }),
    template: "pulse", gym: "Pulse Fitness Club",
    plans: [plan(1, "1 month", "₹2,200", "Gym and 8 classes"), plan(6, "6 months", "₹9,900", "Gym, all classes and a diet plan", "₹1,650 a month"), plan(12, "12 months", "₹16,800", "Gym, all classes, a diet plan and 4 personal training days", "₹1,400 a month", true)],
    photos: shots("pulse", ["Colourful kettlebells in a row.", "Dumbbells on the floor.", "Exercise balls."]),
  },
  rope: {
    ...about({
      intro: "A gym in Paldi, Ahmedabad, for strength, stamina and weight loss.",
      deal: "Bring a friend and both get 10% off",
      about: "Small batches, so the trainer has time for you. New to the gym? We start slowly and show you every exercise.",
      facts: [{ title: "People in one batch", text: "15" }, { title: "Batches a day", text: "9" }],
      offers: [
        { title: "Weight loss", text: "Battle ropes, rowing and short, fast exercises that burn fat." },
        { title: "Strength", text: "Kettlebells and barbells. We add a little more weight every week." },
        { title: "Beginners", text: "Easy exercises for your first month. No experience needed." },
      ],
      has: ["AC", "Parking", "Changing room", "Lockers", "Cardio machines", "Free weights", "Women trainer", "Drinking water", "Music"],
      machines: "Battle ropes\nRowing machines\nKettlebells up to 32 kg\nPunching bags",
      joining: "₹300, only once",
      week: ["6 am Ropes, 7 pm Strength", "6 am Stretching, 7 pm Ropes", "6 am Strength, 7 pm Zumba", "6 am Stretching, 7 pm Ropes", "6 am Ropes, 7 pm Strength", "8 am Full body", ""],
      reviews: [
        { text: "The trainer called me when I missed two days. That is why I never stopped.", title: "Megha, 7 months" },
        { text: "Hard workout, but fun. I have much more energy at work now.", title: "Rohit, 1 year" },
      ],
      coaches: [{ title: "Ishaan Mehta", text: "Ropes and weight loss" }, { title: "Leena George", text: "Strength" }, { title: "Bunty Verma", text: "Beginners" }],
      owner: { title: "Ishaan Mehta, owner", text: "Fifteen people in a batch, never more. That is how I can watch everyone." },
      includes: "Ropes, Weights, Cardio, Stretching", rules: "Bring your own water bottle.\nTell the trainer about any old injury.",
      awards: [{ title: "Gujarat fitness challenge 2025", text: "Our team came 3rd" }],
      address: "Shop 6, Riverfront Lane\nPaldi, Ahmedabad 380007", city: "Ahmedabad", who: "all", hours: "6 am to 9 pm", sunday: "Closed",
    }),
    template: "rope", gym: "Power Rope Gym",
    plans: [plan(1, "1 month", "₹1,400"), plan(3, "3 months", "₹3,600", "", "₹1,200 a month"), plan(6, "6 months", "₹6,600", "", "₹1,100 a month"), plan(12, "12 months", "₹11,400", "With a diet plan", "₹950 a month", true)],
    photos: shots("rope", ["Battle ropes on the floor.", "Battle ropes moving.", "Battle ropes from the side."]),
  },
  bloom: {
    ...about({
      intro: "A gym only for women in Banjara Hills, Hyderabad. All our trainers are women.",
      about_title: "A safe place for women to train",
      about: "Lakshmi Menon started this gym in 2018 for women who did not feel comfortable in other gyms. Come at any age and any weight.\nChildren can sit and draw while you train.",
      facts: [{ title: "Members", text: "260" }, { title: "Women trainers", text: "6" }],
      offers: [
        { title: "Weight loss", text: "Cardio and light weights, with a diet plan for home food." },
        { title: "Strength", text: "Train with weights in a small group. Good for your bones at any age." },
        { title: "Yoga", text: "Slow stretches and easy poses. You can use a chair if you need one." },
        { title: "After pregnancy", text: "Safe exercises for your stomach and back, after your doctor says yes." },
      ],
      has: ["AC", "Parking", "Changing room", "Lockers", "Shower", "Cardio machines", "Free weights", "Women trainer", "Diet plan", "Drinking water", "CCTV"],
      joining: "No joining fee", training: "From ₹5,000 a month",
      week: ["6:30 am Yoga, 6 pm Strength", "7 am Zumba, 6 pm Yoga", "6:30 am Yoga, 6 pm Strength", "7 am Zumba, 6 pm Yoga", "6:30 am Yoga, 6 pm Strength", "7 am Zumba", ""],
      reviews: [
        { text: "My back pain is gone, and I have one hour a day for myself.", title: "Swathi, member for 2 years" },
        { text: "I am 58 and I can lift 30 kg now. My family is so proud.", title: "Padma, member for 1 year" },
        { text: "The first gym where I felt comfortable.", title: "Zoya, member for 6 months" },
      ],
      coaches: [{ title: "Lakshmi Menon", text: "Yoga, 16 years" }, { title: "Farah Ali", text: "Strength" }, { title: "Ritu Shah", text: "Zumba and weight loss" }],
      owner: { title: "Lakshmi Menon, owner", text: "Come as you are. We will start with what your body can do today." }, has_more: "Children’s corner",
      includes: "Yoga, Zumba, Cardio, Light weights", rules: "Only women can come inside the gym.\nPlease keep phones away from the training area.",
      address: "1st floor, Jasmine House, Road no. 12, Banjara Hills, Hyderabad 500034", city: "Hyderabad", who: "women", hours: "6 am to 8 pm", sunday: "Closed",
    }),
    template: "bloom", gym: "Bloom Women’s Gym",
    plans: [plan(1, "1 month", "₹1,800"), plan(3, "3 months", "₹4,800", "With a diet plan"), plan(12, "12 months", "₹15,600", "With a diet plan and all classes")],
    photos: shots("bloom", ["Rolled yoga mats.", "An exercise ball and a mat.", "Light dumbbells."]),
  },
};
