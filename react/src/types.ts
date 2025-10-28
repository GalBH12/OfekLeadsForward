export interface Soldier {
  documents: {};
  role: string;
  unitId: string;
  gender: string;
  stats?: any;
  rank?: string;
  serviceYears?: string;
  kaba?: string;
  _id: string;
  displayName: string;
  email?: string;
  avatar?: { data?: string | Uint8Array; contentType?: string };
  motivationForm?: Record<string, any>;
}

export type DocEntry = { filename: string; url?: string } | undefined;