import {
  BookOpen,
  ChartColumn,
  FileText,
  FolderOpen,
  House,
  MessageCircle,
  Mic,
  PencilLine,
  Settings,
  type LucideIcon,
} from "lucide-react";

export interface NavItem {
  href: string;
  label: string;
  /** Short label for the mobile bottom bar. */
  shortLabel?: string;
  icon: LucideIcon;
}

export interface NavSection {
  title?: string;
  items: NavItem[];
}

export const routes = {
  dashboard: "/",
  learn: "/learn",
  chapter: (id: string) => `/learn/${id}`,
  lesson: (chapterId: string, lessonId: string, blockId?: string) =>
    `/learn/${chapterId}/${lessonId}${blockId ? `#${blockId}` : ""}`,
  savedPlaces: "/learn/saved",
  practice: "/practice",
  /** The practice page with a type and a chapter already chosen. */
  practiceMode: (mode: string, chapterId?: string) =>
    `/practice?mode=${mode}${chapterId ? `&chapter=${chapterId}` : ""}`,
  practiceRound: (id: string) => `/practice/rounds/${id}`,
  tutor: "/tutor",
  tutorConversation: (id: string) => `/tutor?c=${id}`,
  oralExam: "/oral-exam",
  oralExamination: (id: string) => `/oral-exam/${id}`,
  simulator: "/simulator",
  /** The start, the waiting and the report of an exam. */
  exam: (id: string) => `/simulator/${id}`,
  /** The exam itself, without the menus of the app. */
  examRoom: (id: string) => `/simulator/${id}/take`,
  materials: "/materials",
  document: (id: string) => `/materials/${id}`,
  documentText: (id: string, page?: number) =>
    `/materials/${id}/text${page ? `#page-${page}` : ""}`,
  /** The original file. Browsers open a PDF at the given page. */
  documentFile: (id: string, page?: number) =>
    `/api/materials/${id}/file${page ? `#page=${page}` : ""}`,
  knowledge: "/materials/knowledge",
  knowledgeChapter: (id: string | null) => `/materials/knowledge/${id ?? "other"}`,
  statistics: "/statistics",
  history: (kind?: string, before?: string) => {
    const query = new URLSearchParams({ ...(kind && { kind }), ...(before && { before }) });
    return `/statistics/history${query.size > 0 ? `?${query}` : ""}`;
  },
  settings: "/settings",
  login: "/login",
  register: "/register",
  forgotPassword: "/forgot-password",
  resetPassword: "/reset-password",
} as const;

const dashboard: NavItem = {
  href: routes.dashboard,
  label: "דף הבית",
  shortLabel: "בית",
  icon: House,
};
const learn: NavItem = {
  href: routes.learn,
  label: "מרכז הלמידה",
  shortLabel: "למידה",
  icon: BookOpen,
};
const practice: NavItem = { href: routes.practice, label: "תרגול", icon: PencilLine };
const tutor: NavItem = {
  href: routes.tutor,
  label: "המורה האישי",
  shortLabel: "המורה",
  icon: MessageCircle,
};
const oralExam: NavItem = { href: routes.oralExam, label: "בחינה בעל פה", icon: Mic };
const simulator: NavItem = { href: routes.simulator, label: "סימולטור בגרות", icon: FileText };
const materials: NavItem = { href: routes.materials, label: "חומרי לימוד", icon: FolderOpen };
const statistics: NavItem = { href: routes.statistics, label: "ההתקדמות שלי", icon: ChartColumn };
const settings: NavItem = { href: routes.settings, label: "הגדרות", icon: Settings };

export const sidebarSections: NavSection[] = [
  { items: [dashboard] },
  { title: "לומדים", items: [learn, practice, tutor, materials] },
  { title: "נבחנים", items: [oralExam, simulator] },
  { title: "אישי", items: [statistics, settings] },
];

/** The four most used destinations; the rest open from "עוד". */
export const mobilePrimaryNav: NavItem[] = [dashboard, learn, practice, tutor];
export const mobileMoreNav: NavItem[] = [oralExam, simulator, materials, statistics, settings];

export function isActivePath(pathname: string, href: string) {
  return href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`);
}
