require("dotenv").config();
const mongoose = require("mongoose");
const User  = require("../models/User.model");
const Issue = require("../models/Issue.model");

const COIMBATORE = { lat: 11.0168, lng: 76.9558 };
const rand = (min, max) => Math.random() * (max - min) + min;
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];

const CATEGORIES = ["pothole","streetlight","garbage","water_leakage","fallen_tree","illegal_construction"];
const STATUSES   = ["pending","assigned","in_progress","resolved"];
const ZONES      = ["Ward 1","Ward 2","Ward 3","Ward 4","Ward 5"];
const ADDRESSES  = [
  "RS Puram Main Road","Gandhipuram Bus Stand","Peelamedu Junction",
  "Ukkadam Bypass","Saibaba Colony","Race Course Road",
  "Singanallur Lake Road","Vadavalli Main St","Hopes College Road",
];
const TITLES = {
  pothole:              ["Large pothole on main road","Deep crater near junction","Road cave-in after rain"],
  streetlight:          ["Street light not working","Broken lamp post","Dark area near park"],
  garbage:              ["Garbage pile near school","Uncollected waste for 3 days","Overflowing dustbin"],
  water_leakage:        ["Water pipe burst on road","Leaking water main","Flooding near subway"],
  fallen_tree:          ["Tree blocking road","Uprooted tree after storm","Fallen branch on footpath"],
  illegal_construction: ["Illegal building on footpath","Encroachment on public land","Unauthorized construction"],
};

async function seed() {
  await mongoose.connect(process.env.MONGO_URI);
  console.log("Connected to MongoDB");

  await Promise.all([User.deleteMany(), Issue.deleteMany()]);
  console.log("Cleared existing data");

  // Use User.create() for ALL users so the pre("save") bcrypt hook runs
  const admin = await User.create({ name: "Admin User", email: "admin@fixmycity.com", password: "admin123", role: "admin", zone: "Ward 1" });

  const w1 = await User.create({ name: "Ravi Kumar",  email: "ravi@fixmycity.com",   password: "worker123", role: "worker", zone: "Ward 1", phone: "9876543210" });
  const w2 = await User.create({ name: "Priya Devi",  email: "priya@fixmycity.com",  password: "worker123", role: "worker", zone: "Ward 2", phone: "9876543211" });
  const w3 = await User.create({ name: "Suresh Babu", email: "suresh@fixmycity.com", password: "worker123", role: "worker", zone: "Ward 3", phone: "9876543212" });
  const workers = [w1, w2, w3];

  const c1 = await User.create({ name: "Ananya Raj", email: "ananya@gmail.com",  password: "citizen123", role: "citizen" });
  const c2 = await User.create({ name: "Karthik M",  email: "karthik@gmail.com", password: "citizen123", role: "citizen" });
  const c3 = await User.create({ name: "Meena S",    email: "meena@gmail.com",   password: "citizen123", role: "citizen" });
  const c4 = await User.create({ name: "Vijay T",    email: "vijay@gmail.com",   password: "citizen123", role: "citizen" });
  const c5 = await User.create({ name: "Lakshmi P",  email: "lakshmi@gmail.com", password: "citizen123", role: "citizen" });
  const citizens = [c1, c2, c3, c4, c5];

  console.log(`Created: 1 admin, ${workers.length} workers, ${citizens.length} citizens`);

  const issueDocs = [];
  for (let i = 0; i < 30; i++) {
    const cat = pick(CATEGORIES); const status = pick(STATUSES);
    const citizen = pick(citizens); const worker = pick(workers);
    const daysAgo = Math.floor(rand(0, 30));

    const issue = new Issue({
      title: pick(TITLES[cat]),
      description: "This issue has been present for several days causing inconvenience to the public. Immediate attention required.",
      category: cat, address: pick(ADDRESSES), zone: pick(ZONES),
      severity: Math.ceil(rand(1, 5)),
      location: { type: "Point", coordinates: [COIMBATORE.lng + rand(-0.05, 0.05), COIMBATORE.lat + rand(-0.05, 0.05)] },
      reportedBy: citizen._id,
      upvoteCount: Math.floor(rand(0, 20)),
      createdAt: new Date(Date.now() - daysAgo * 86400000),
    });

    if (["assigned","in_progress","resolved"].includes(status)) {
      issue.assignedTo = worker._id;
      issue.status = status;
    }
    if (status === "resolved") {
      issue.resolvedAt = new Date(Date.now() - Math.floor(rand(0, daysAgo)) * 86400000);
      issue.remarks = "Issue has been resolved. Area cleaned and repaired.";
    }
    issue.recalcPriority();
    issueDocs.push(issue);
  }

  await Issue.insertMany(issueDocs);
  console.log(`Created ${issueDocs.length} issues`);

  console.log("\n✅ Seed complete! Demo accounts:");
  console.log("   Admin:   admin@fixmycity.com  / admin123");
  console.log("   Worker:  ravi@fixmycity.com   / worker123");
  console.log("   Citizen: ananya@gmail.com     / citizen123");

  await mongoose.disconnect();
  process.exit(0);
}

seed().catch((err) => { console.error(err); process.exit(1); });
