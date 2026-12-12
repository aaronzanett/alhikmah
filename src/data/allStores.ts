/**
 * Importing this module registers every persisted store, so `npm run db:seed:data` sees all modules
 * even though their pages are lazy-loaded. (Backups are made on the server: server/backup.ts.)
 */
import "@/data/studentStore";
import "@/data/tahfidzData";
import "@/data/disciplineData";
import "@/data/leaveData";
import "@/data/clinicData";
import "@/data/visitorData";
import "@/data/teacherData";
import "@/data/pocketMoneyData";
import "@/data/communicationData";
import "@/data/complianceData";
import "@/data/attendanceData";
import "@/data/financeData";
import "@/data/heroData";
import "@/data/homeContentData";
import "@/data/programsData";
import "@/data/registrationData";
import "@/data/schoolData";
import "@/data/settingsData";
import "@/data/admissionData";
import "@/lib/audit";

export { defaultSnapshot } from "@/lib/store";
