export type UserRole = "admin" | "profesor" | "parinte" | "elev" | "anonim";

export interface UserProfile {
  id: string;
  display_name: string;
  role: UserRole;
  /** Cerere de rol în așteptare (doar „profesor”), aprobată de un admin. */
  requested_role?: UserRole | null;
  school_id: string | null;
  /** Baza din Lumea Online: codul județului, ex. „CJ” */
  county_code: string | null;
  /** Școala aleasă la bază: codul din registrul ministerului, ca pe hartă */
  school_code: string | null;
  xp: number;
  created_at: string;
}
