export type DemoProject = {
  id: string;
  title: string;
  description: string;
  category: string;
  skills: string[];
  budget_min: number | null;
  budget_max: number | null;
  deadline: string | null;
  deliverables: string | null;
  status: string;
  created_at: string;
};

export type DemoDeveloper = {
  id: string;
  full_name: string;
  college_name: string;
  course: string;
  department: string;
  study_year: string;
  bio: string;
  skills: string[];
  portfolio_url: string;
  avatar_url: string;
  role: "both" | "client" | "developer";
  verification_status: "verified" | "pending" | "not_submitted";
  completed_count: number;
  rating_avg: number;
  review_count: number;
};

export const DEMO_PROJECTS: DemoProject[] = [
  {
    id: "demo-1",
    title: "AI Attendance Dashboard",
    description:
      "Build a clean dashboard for attendance analytics with CSV export, semester filtering, and role-based views for faculty and class representatives.",
    category: "AI & Data",
    skills: ["Python", "React", "Analytics"],
    budget_min: 4000,
    budget_max: 8000,
    deadline: null,
    deliverables: "Next.js/React frontend, FastAPI analytics service, sample CSV importer, and README.",
    status: "open",
    created_at: "2026-10-01T10:00:00Z",
  },
  {
    id: "demo-2",
    title: "Campus Event Mobile App",
    description:
      "Student event discovery, club registrations, push notifications, QR check-in passes, and an organizer dashboard for tech fests.",
    category: "Mobile Apps",
    skills: ["Flutter", "Firebase", "UI/UX"],
    budget_min: 5000,
    budget_max: 10000,
    deadline: null,
    deliverables: "Flutter APK + source repository, organizer web view, and setup guide.",
    status: "open",
    created_at: "2026-10-03T10:00:00Z",
  },
  {
    id: "demo-3",
    title: "Portfolio Website",
    description:
      "Responsive personal portfolio with interactive case study cards, markdown blog, contact form, and lightweight CMS configuration.",
    category: "Web Development",
    skills: ["Next.js", "CSS", "TypeScript"],
    budget_min: 2000,
    budget_max: 4500,
    deadline: null,
    deliverables: "Responsive Next.js codebase deployed preview and documentation.",
    status: "open",
    created_at: "2026-10-04T10:00:00Z",
  },
  {
    id: "demo-4",
    title: "IoT Energy Monitor Prototype",
    description:
      "Prototype an energy monitoring dashboard for hostel lab benches and document ESP32-to-dashboard MQTT/HTTP data flow.",
    category: "IoT & Hardware",
    skills: ["IoT", "Python", "Charts"],
    budget_min: 3500,
    budget_max: 7000,
    deadline: null,
    deliverables: "Telemetry ingestion API, live chart UI, circuit wiring schematic, and test payload script.",
    status: "open",
    created_at: "2026-10-05T10:00:00Z",
  },
  {
    id: "demo-5",
    title: "Student Club Management",
    description:
      "Create a member directory, events calendar, attendance log, and committee handover workflow for campus societies.",
    category: "Web Development",
    skills: ["React", "PostgreSQL", "UX"],
    budget_min: 3000,
    budget_max: 6500,
    deadline: null,
    deliverables: "Database schema, React admin portal, role permissions, and user walkthrough.",
    status: "open",
    created_at: "2026-10-06T10:00:00Z",
  },
  {
    id: "demo-6",
    title: "ML Model Evaluation UI",
    description:
      "A compact interface to compare validation metrics, confusion matrices, ROC curves, and model checkpoint versions side by side.",
    category: "AI & Data",
    skills: ["Python", "ML", "Data Viz"],
    budget_min: 4500,
    budget_max: 9000,
    deadline: null,
    deliverables: "Interactive evaluation web UI, JSON metric loader, and exportable report PDF/HTML.",
    status: "open",
    created_at: "2026-10-07T10:00:00Z",
  },
];

export const DEMO_DEVELOPERS: DemoDeveloper[] = [
  {
    id: "demo-dev-1",
    full_name: "Aarav Menon",
    college_name: "NIT Trichy",
    course: "B.Tech",
    department: "Computer Science & Engineering",
    study_year: "3rd Year",
    bio: "Full-stack builder focused on Next.js, TypeScript, and Postgres RLS architectures. Built three campus SaaS tools and hackathon finalists.",
    skills: ["Next.js", "TypeScript", "PostgreSQL", "Supabase", "Tailwind CSS"],
    portfolio_url: "https://github.com/example-aarav",
    avatar_url: "",
    role: "developer",
    verification_status: "verified",
    completed_count: 6,
    rating_avg: 4.9,
    review_count: 6,
  },
  {
    id: "demo-dev-2",
    full_name: "Diya Sharma",
    college_name: "IIIT Hyderabad",
    course: "B.Tech",
    department: "Artificial Intelligence",
    study_year: "4th Year",
    bio: "Applied ML and data visualization developer. Experienced with PyTorch, FastAPI, Scikit-learn, and interactive evaluation dashboards.",
    skills: ["Python", "PyTorch", "FastAPI", "Data Viz", "React"],
    portfolio_url: "https://github.com/example-diya",
    avatar_url: "",
    role: "both",
    verification_status: "verified",
    completed_count: 4,
    rating_avg: 4.8,
    review_count: 4,
  },
  {
    id: "demo-dev-3",
    full_name: "Rohan Kulkarni",
    college_name: "COEP Technological University",
    course: "B.Tech",
    department: "Electronics & Telecommunication",
    study_year: "3rd Year",
    bio: "Embedded systems & cross-platform mobile developer bridging ESP32/MQTT hardware telemetry with Flutter apps.",
    skills: ["Flutter", "IoT", "ESP32", "Python", "Firebase"],
    portfolio_url: "https://github.com/example-rohan",
    avatar_url: "",
    role: "developer",
    verification_status: "verified",
    completed_count: 3,
    rating_avg: 4.7,
    review_count: 3,
  },
  {
    id: "demo-dev-4",
    full_name: "Meera Nair",
    college_name: "NID Ahmedabad",
    course: "B.Des",
    department: "Interaction Design",
    study_year: "4th Year",
    bio: "Product designer and frontend prototyper crafting accessible design systems, Figma prototypes, and responsive React interfaces.",
    skills: ["UI/UX", "Figma", "Design Systems", "React", "CSS"],
    portfolio_url: "https://github.com/example-meera",
    avatar_url: "",
    role: "developer",
    verification_status: "verified",
    completed_count: 5,
    rating_avg: 5.0,
    review_count: 5,
  },
];
