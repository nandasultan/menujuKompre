export type UserRole = 'student' | 'owner' | 'admin';
export type ProgressStatus = 'Not Started' | 'In Progress' | 'Done' | 'Deadline Review';
export type SkdiLevel = '4A' | '3B' | '3A' | '2' | '1' | 'Tidak Ada';
export type SkdLevel = 'Tuntas' | 'Campuran' | 'Tx Awal & Rujuk' | 'Tidak Ada';
export type PriorityLevel = 'Tinggi' | 'Sedang' | 'Rendah';

export interface Profile {
  id: string;
  email: string;
  full_name: string;
  avatar_url: string | null;
  role: UserRole;
}

export interface Field {
  id: string;
  name: string;
  slug: string;
  icon: string;
  sort_order: number;
}

export interface Material {
  id: string;
  field_id: string;
  topic_id: string;
  title: string;
  skdi_2012: SkdiLevel;
  skd_2026: SkdLevel;
  priority: PriorityLevel;
  gdrive_url: string | null;
}

export interface ExamDate {
  id: string;
  exam_name: 'UKNPDPD' | 'AKTAPRO' | 'KOMPRE UMY';
  exam_date: string | null;
}
