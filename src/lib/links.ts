/** Addresses that open a record's detail window on its page (see CrudPage ?detail=). */
export const studentLink = (s: { id?: string | number; nis: string }) => `/students?detail=${encodeURIComponent(String(s.id ?? s.nis))}`;
export const guardianLink = (g: { id: string | number }) => `/guardians?detail=${encodeURIComponent(String(g.id))}`;
