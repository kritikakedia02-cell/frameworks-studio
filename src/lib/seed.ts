import type { Actor, Booking, Db, Deliverable, Equipment, Expense, Member, Project } from "./types";

/** Rupees to paise, for readable seed values. */
const r = (rupees: number) => rupees * 100;

const members: Member[] = [
  { id: "m-aarav", name: "Aarav Mehta", role: "Director", kind: "Team", dayRate: null, phone: "+91 98200 11223" },
  { id: "m-riya", name: "Riya Sharma", role: "Producer", kind: "Team", dayRate: null, phone: "+91 98201 44556" },
  { id: "m-kabir", name: "Kabir Singh", role: "Cinematographer", kind: "Team", dayRate: null, phone: "+91 98670 22114" },
  { id: "m-neha", name: "Neha Iyer", role: "Editor", kind: "Team", dayRate: null, phone: "+91 99300 87412" },
  { id: "m-meera", name: "Meera Pillai", role: "Production assistant", kind: "Team", dayRate: null, phone: "+91 98190 55021" },
  { id: "m-arjun", name: "Arjun Rao", role: "Colourist", kind: "Freelancer", dayRate: r(9000), phone: "+91 97690 33018" },
  { id: "m-sana", name: "Sana Qureshi", role: "Motion designer", kind: "Freelancer", dayRate: r(7500), phone: "+91 98925 61177" },
  { id: "m-vikram", name: "Vikram Joshi", role: "Sound recordist", kind: "Freelancer", dayRate: r(6000), phone: "+91 98330 90045" },
  { id: "m-dev", name: "Dev Malhotra", role: "Gaffer", kind: "Freelancer", dayRate: r(5500), phone: "+91 99870 14239" },
];

const equipment: Equipment[] = [
  { id: "e-fx6", name: "Sony FX6 camera kit", category: "Camera", inMaintenance: false },
  { id: "e-fx3", name: "Sony FX3 camera kit", category: "Camera", inMaintenance: false },
  { id: "e-primes", name: "Sigma cine prime lens set", category: "Lenses", inMaintenance: false },
  { id: "e-ronin", name: "DJI RS 3 Pro gimbal", category: "Support", inMaintenance: false },
  { id: "e-aputure", name: "Aputure 600d light kit", category: "Lighting", inMaintenance: false },
  { id: "e-audio", name: "Sennheiser MKE 600 audio kit", category: "Audio", inMaintenance: false },
  { id: "e-drone", name: "DJI Mavic 3 Pro drone", category: "Aerial", inMaintenance: true },
  { id: "e-prompter", name: "Teleprompter", category: "Support", inMaintenance: false },
];

/** The primary demo project. Its figures are fixed: ₹2,00,000 contract, ₹1,20,000 spent, ₹80,000 profit, 40% margin. */
export const URBAN_PLANT_ID = "p-urban";

/** The demo's "Viewing as" choices: one real team member per role. */
export const PERSONAS: readonly Actor[] = [
  { memberId: "m-aarav", role: "Owner" },
  { memberId: "m-riya", role: "Producer" },
  { memberId: "m-neha", role: "Crew" },
];

const projects: Project[] = [
  {
    id: URBAN_PLANT_ID,
    code: "FW-106",
    name: "Monthly Video Production",
    type: "Social content",
    client: { name: "Urban Plant", contactName: "Ananya Desai", email: "ananya@urbanplant.in", phone: "+91 98100 22334" },
    scope:
      "Five 30-second promotional videos for Urban Plant's December social calendar. Shot at the Andheri nursery with product close-ups and a care-tips voice-over. Two revision rounds per video.",
    contractValue: r(200000),
    estimatedBudget: r(130000),
    startDate: "2026-12-01",
    deadline: "2026-12-20",
    status: "Post-production",
    team: [
      { memberId: "m-aarav", role: "Director" },
      { memberId: "m-kabir", role: "Cinematographer" },
      { memberId: "m-vikram", role: "Sound recordist" },
      { memberId: "m-neha", role: "Editor" },
      { memberId: "m-sana", role: "Motion designer" },
      { memberId: "m-arjun", role: "Colourist" },
    ],
    createdAt: "2026-11-28T11:00:00.000Z",
  },
  {
    id: "p-brew",
    code: "FW-101",
    name: "Winter Menu Campaign",
    type: "Brand campaign",
    client: { name: "Brew & Co. Coffee", contactName: "Ishaan Kapoor", email: "ishaan@brewandco.in", phone: "+91 98111 20304" },
    scope: "One 60-second hero film and two 15-second cut-downs for Instagram, shot at the Bandra outlet.",
    contractValue: r(350000),
    estimatedBudget: r(240000),
    startDate: "2026-11-20",
    deadline: "2026-12-28",
    status: "Production",
    team: [
      { memberId: "m-aarav", role: "Director" },
      { memberId: "m-kabir", role: "Cinematographer" },
      { memberId: "m-neha", role: "Editor" },
      { memberId: "m-dev", role: "Gaffer" },
    ],
    createdAt: "2026-11-18T10:30:00.000Z",
  },
  {
    id: "p-nimbus",
    code: "FW-102",
    name: "Product Explainer Series",
    type: "Corporate film",
    client: { name: "Nimbus Fintech", contactName: "Priya Menon", email: "priya.menon@nimbus.finance", phone: "+91 99201 56780" },
    scope: "Three 90-second explainer videos mixing screen recordings, motion graphics and a presenter.",
    contractValue: r(280000),
    estimatedBudget: r(160000),
    startDate: "2026-11-02",
    deadline: "2026-12-15",
    status: "Post-production",
    team: [
      { memberId: "m-riya", role: "Producer" },
      { memberId: "m-kabir", role: "Cinematographer" },
      { memberId: "m-sana", role: "Motion designer" },
      { memberId: "m-neha", role: "Editor" },
    ],
    createdAt: "2026-10-28T09:00:00.000Z",
  },
  {
    id: "p-lumen",
    code: "FW-103",
    name: "Serum Launch Film",
    type: "Product film",
    client: { name: "Lumen Skincare", contactName: "Tara Bhatia", email: "tara@lumenskin.co", phone: "+91 98765 01234" },
    scope: "A 45-second macro product film and a set of stills for the January launch.",
    contractValue: r(500000),
    estimatedBudget: r(320000),
    startDate: "2026-12-05",
    deadline: "2027-01-15",
    status: "Pre-production",
    team: [
      { memberId: "m-aarav", role: "Director" },
      { memberId: "m-riya", role: "Producer" },
      { memberId: "m-arjun", role: "Colourist" },
    ],
    createdAt: "2026-12-02T12:15:00.000Z",
  },
  {
    id: "p-kalaa",
    code: "FW-104",
    name: "Wedding Season Ads",
    type: "Brand campaign",
    client: { name: "Kalaa Jewellers", contactName: "Rohan Shah", email: "rohan@kalaajewellers.com", phone: "+91 98200 77881" },
    scope: "Two 30-second TV spots and four reels for the wedding season.",
    contractValue: r(420000),
    estimatedBudget: r(290000),
    startDate: "2026-10-01",
    deadline: "2026-11-30",
    status: "Delivered",
    team: [
      { memberId: "m-aarav", role: "Director" },
      { memberId: "m-kabir", role: "Cinematographer" },
      { memberId: "m-arjun", role: "Colourist" },
    ],
    createdAt: "2026-09-25T11:00:00.000Z",
  },
  {
    id: "p-greenfield",
    code: "FW-105",
    name: "Annual Day Film",
    type: "Event coverage",
    client: { name: "Greenfield International School", contactName: "Mrs. Lata Rao", email: "admin@greenfield.edu.in", phone: "+91 22 2640 1100" },
    scope: "Multi-camera coverage of the annual day and a 5-minute highlights film.",
    contractValue: r(150000),
    estimatedBudget: r(90000),
    startDate: "2026-12-20",
    deadline: "2027-01-25",
    status: "Planning",
    team: [{ memberId: "m-meera", role: "Production assistant" }],
    createdAt: "2026-12-08T16:45:00.000Z",
  },
];

const d = (
  id: string,
  projectId: string,
  name: string,
  ownerId: string | null,
  dueDate: string,
  status: Deliverable["status"],
  approval: Deliverable["approval"],
  revisions = 0,
): Deliverable => ({ id, projectId, name, ownerId, dueDate, status, approval, revisions });

const deliverables: Deliverable[] = [
  d("d-up-1", URBAN_PLANT_ID, "Promo video 1: Monstera care", "m-neha", "2026-12-16", "Delivered", "Approved", 1),
  d("d-up-2", URBAN_PLANT_ID, "Promo video 2: Balcony garden setup", "m-neha", "2026-12-17", "Client review", "Pending"),
  d("d-up-3", URBAN_PLANT_ID, "Promo video 3: Winter watering tips", "m-sana", "2026-12-18", "In progress", "Changes requested", 1),
  d("d-up-4", URBAN_PLANT_ID, "Promo video 4: Gifting plants", "m-sana", "2026-12-19", "In progress", "Not sent"),
  d("d-up-5", URBAN_PLANT_ID, "Promo video 5: Nursery tour", "m-neha", "2026-12-20", "Not started", "Not sent"),
  d("d-brew-1", "p-brew", "Hero film (60 s)", "m-neha", "2026-12-22", "Editing", "Not sent"),
  d("d-brew-2", "p-brew", "Instagram cut-down A (15 s)", "m-neha", "2026-12-26", "Not started", "Not sent"),
  d("d-brew-3", "p-brew", "Instagram cut-down B (15 s)", "m-neha", "2026-12-28", "Not started", "Not sent"),
  d("d-nim-1", "p-nimbus", "Explainer 1: Opening an account", "m-sana", "2026-12-08", "Delivered", "Approved", 1),
  d("d-nim-2", "p-nimbus", "Explainer 2: Auto-invest", "m-sana", "2026-12-12", "Approved", "Approved", 1),
  d("d-nim-3", "p-nimbus", "Explainer 3: Tax reports", "m-neha", "2026-12-15", "In progress", "Changes requested", 2),
  d("d-lum-1", "p-lumen", "Launch film (45 s)", "m-aarav", "2027-01-12", "Not started", "Not sent"),
  d("d-lum-2", "p-lumen", "Product stills (20 images)", "m-kabir", "2027-01-15", "Not started", "Not sent"),
  d("d-kal-1", "p-kalaa", "TV spot: The Bride (30 s)", "m-arjun", "2026-11-25", "Delivered", "Approved", 1),
  d("d-kal-2", "p-kalaa", "TV spot: The Family (30 s)", "m-arjun", "2026-11-25", "Delivered", "Approved"),
  d("d-kal-3", "p-kalaa", "Reels pack (4 reels)", "m-neha", "2026-11-30", "Delivered", "Approved", 2),
  d("d-grf-1", "p-greenfield", "Highlights film (5 min)", null, "2027-01-25", "Not started", "Not sent"),
];

const b = (
  id: string,
  projectId: string,
  title: string,
  kind: Booking["kind"],
  start: string,
  end: string,
  location: string,
  memberIds: string[],
  equipmentIds: string[],
): Booking => ({ id, projectId, title, kind, start, end, location, memberIds, equipmentIds });

/** b-nim-pickup and b-brew-shoot share Kabir and the FX6 on 15 Dec: a deliberate conflict for the demo. */
const bookings: Booking[] = [
  b("b-up-shoot", URBAN_PLANT_ID, "Promo shoot, nursery", "Shoot", "2026-12-05", "2026-12-06", "Urban Plant nursery, Andheri", ["m-aarav", "m-kabir", "m-vikram", "m-meera"], ["e-fx3", "e-primes", "e-aputure", "e-audio"]),
  b("b-up-grade", URBAN_PLANT_ID, "Colour and finishing", "Edit", "2026-12-15", "2026-12-18", "Studio grading suite", ["m-arjun"], []),
  b("b-up-review", URBAN_PLANT_ID, "Final client review", "Review", "2026-12-19", "2026-12-19", "Urban Plant office", ["m-riya"], []),
  b("b-brew-recce", "p-brew", "Location recce, Bandra outlet", "Recce", "2026-12-04", "2026-12-04", "Bandra West", ["m-aarav", "m-kabir"], []),
  b("b-brew-shoot", "p-brew", "Hero film shoot", "Shoot", "2026-12-14", "2026-12-15", "Bandra West", ["m-aarav", "m-kabir", "m-dev", "m-meera"], ["e-fx6", "e-primes", "e-aputure", "e-ronin"]),
  b("b-brew-edit", "p-brew", "Offline edit", "Edit", "2026-12-16", "2026-12-21", "Studio edit suite", ["m-neha"], []),
  b("b-nim-pickup", "p-nimbus", "Presenter pick-up shots", "Shoot", "2026-12-15", "2026-12-15", "Nimbus office, Lower Parel", ["m-kabir", "m-vikram"], ["e-fx6", "e-audio", "e-prompter"]),
  b("b-nim-edit", "p-nimbus", "Motion graphics and edit", "Edit", "2026-12-07", "2026-12-14", "Studio edit suite", ["m-sana", "m-neha"], []),
  b("b-lum-shoot", "p-lumen", "Macro product shoot", "Shoot", "2027-01-05", "2027-01-06", "Studio floor", ["m-aarav", "m-kabir"], ["e-fx3", "e-primes", "e-aputure"]),
  b("b-grf-event", "p-greenfield", "Annual day coverage", "Shoot", "2026-12-20", "2026-12-20", "Greenfield school auditorium", ["m-meera", "m-vikram"], ["e-fx3", "e-audio"]),
];

const e = (
  id: string,
  projectId: string,
  date: string,
  category: Expense["category"],
  description: string,
  paidTo: string,
  rupees: number,
): Expense => ({ id, projectId, date, category, description, paidTo, amount: r(rupees) });

const expenses: Expense[] = [
  e("x-up-1", URBAN_PLANT_ID, "2026-12-06", "Crew & freelancers", "Cinematographer, sound and assistant, 2 shoot days", "Crew payroll", 45000),
  e("x-up-2", URBAN_PLANT_ID, "2026-12-04", "Equipment rental", "Lens and light rental", "Lightbox Rentals", 30000),
  e("x-up-3", URBAN_PLANT_ID, "2026-12-03", "Location", "Nursery permit and set-up", "Urban Plant", 15000),
  e("x-up-4", URBAN_PLANT_ID, "2026-12-10", "Post-production", "Motion graphics and music licence", "Sana Qureshi", 20000),
  e("x-up-5", URBAN_PLANT_ID, "2026-12-06", "Travel & food", "Crew travel and meals", "Petty cash", 10000),
  e("x-brew-1", "p-brew", "2026-12-04", "Travel & food", "Recce travel and lunch", "Petty cash", 4500),
  e("x-brew-2", "p-brew", "2026-12-06", "Location", "Outlet booking fee, 2 days", "Brew & Co. Bandra", 30000),
  e("x-brew-3", "p-brew", "2026-12-08", "Props & set", "Set dressing and winter props", "Crawford Market vendors", 22000),
  e("x-brew-4", "p-brew", "2026-12-09", "Equipment rental", "Extra lighting rental", "Lightbox Rentals", 18500),
  e("x-nim-1", "p-nimbus", "2026-11-10", "Crew & freelancers", "Motion designer, 8 days", "Sana Qureshi", 60000),
  e("x-nim-2", "p-nimbus", "2026-11-14", "Location", "Studio floor, 1 day", "Frame Floor Studios", 25000),
  e("x-nim-3", "p-nimbus", "2026-11-20", "Post-production", "Voice-over artist and music licence", "SoundBay", 38000),
  e("x-nim-4", "p-nimbus", "2026-12-02", "Crew & freelancers", "Sound recordist, 2 days", "Vikram Joshi", 12000),
  e("x-nim-5", "p-nimbus", "2026-12-05", "Travel & food", "Crew meals and cabs", "Petty cash", 9500),
  e("x-lum-1", "p-lumen", "2026-12-07", "Props & set", "Acrylic sets and macro rig parts", "Props Studio Mumbai", 26000),
  e("x-lum-2", "p-lumen", "2026-12-09", "Crew & freelancers", "Food stylist advance", "Anjali Rao", 15000),
  e("x-kal-1", "p-kalaa", "2026-10-12", "Location", "Heritage bungalow, 3 days", "Alibaug Estates", 90000),
  e("x-kal-2", "p-kalaa", "2026-10-15", "Crew & freelancers", "Talent and styling", "Casting Bay", 85000),
  e("x-kal-3", "p-kalaa", "2026-10-16", "Equipment rental", "Crane and dolly", "Lightbox Rentals", 42000),
  e("x-kal-4", "p-kalaa", "2026-11-05", "Post-production", "Colour grade and online", "Arjun Rao", 54000),
  e("x-kal-5", "p-kalaa", "2026-10-16", "Travel & food", "Crew travel to Alibaug", "Petty cash", 34000),
  e("x-grf-1", "p-greenfield", "2026-12-09", "Miscellaneous", "Event pass printing", "Print Hub", 2500),
];

export function seedDb(): Db {
  const activity = projects.map((p) => ({
    id: `act-seed-${p.id}`,
    projectId: p.id,
    at: p.createdAt,
    text: `Project created for ${p.client.name}`,
    actorId: "m-aarav",
    role: "Owner" as const,
  }));
  const urbanPlantHistory = [
    ["2026-12-05T04:30:00.000Z", "Shoot scheduled: Promo shoot, nursery (2026-12-05 to 2026-12-06)"],
    ["2026-12-06T13:00:00.000Z", "Expense recorded: ₹45,000 for Crew & freelancers (Cinematographer, sound and assistant, 2 shoot days)"],
    ["2026-12-09T10:15:00.000Z", "Promo video 1: Monstera care: approved by client and delivered"],
    ["2026-12-10T08:40:00.000Z", "Promo video 3: Winter watering tips: client requested changes"],
    ["2026-12-11T06:20:00.000Z", "Promo video 2: Balcony garden setup: sent for client review"],
  ].map(([at, text], i) => ({ id: `act-seed-up-${i}`, projectId: URBAN_PLANT_ID, at, text, actorId: "m-riya", role: "Producer" as const }));
  // Newest first, as the reducer writes them.
  const all = [...activity, ...urbanPlantHistory].sort((a, b) => b.at.localeCompare(a.at));
  return structuredClone({ projects, deliverables, members, equipment, bookings, expenses, activity: all });
}
