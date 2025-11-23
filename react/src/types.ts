export interface DocEntry {
  [x: string]: any;
  // general note can be freeform or structured (shimur/shipur)
  note?: any | { shimur?: string; shipur?: string };
  url?: string;
  filename?: string;
  size?: number;
  uploadedAt?: string | Date;
  uploadedBy?: string;
  metadata?: Record<string, any>;
}

export interface Soldier {
  booklets: number;
  courses: number;
  professionalTests: number;
  interviews: number;
  sportsScores: never[];
  mikraotScores: never[];
  professionalScores: never[];
  // motivationForm holds answers keyed by question id (optional)
  motivationForm?: Record<string, any>;
  _id?: string;
  displayName: string;
  email?: string;
  unitId?: string;
  rank?: string;
  serviceYears?: number;
  kaba?: number;
  gender?: string;
  stats?: any;
  documents?: { hod?: DocEntry; interview?: DocEntry };
  role?: string;
  avatar?: any;
  // ...other fields...
}

// Props for SoldierCard component (moved here)
export interface SoldierCardProps {
  soldier: Soldier;
  onClick?: (s: Soldier) => void;
}

// DocumentUploader props
export interface DocumentUploaderProps {
  soldierId: string;
  docs?: {
    hod?: DocEntry[];
    interview?: DocEntry[];
  };
  onUploaded?: (type: "hod" | "interview", entries: DocEntry[]) => void;
  openViewer?: (url: string) => void;
}

// ProfileAvatar props (moved here)
export interface ProfileAvatarProps {
  avatarUrl?: string;
  onUpload?: (file: File) => void;
}

//professsional question type
export type Option = {
  id: string;
  text: string;
  is_correct: boolean;
};

export type Question = {
  id: string;
  lang?: string;
  type: "single" | "multiple";
  prompt: string;
  options: Option[];
  shuffle_options?: boolean;
};

export type Task = {
  type: "single";
  title: string;
  details: string;
  done: boolean;
} | {
  type: "group";
  title: string;
  details: string;
  done: boolean;
  items: Array<{
    title: string;
    details: string;
    done: boolean;
  }>;
};