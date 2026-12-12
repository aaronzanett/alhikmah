import { Link } from "react-router-dom";
import { Compass, Home, Newspaper } from "lucide-react";
import { Button } from "@/components/ui/button";

/** Shown for unknown addresses and for records that no longer exist (e.g. a removed article). */
const NotFound = ({ title = "Halaman tidak ditemukan", message }: { title?: string; message?: string }) => (
  <section className="mx-auto flex min-h-[60vh] max-w-xl flex-col items-center justify-center px-4 py-16 text-center">
    <div className="mb-5 flex h-14 w-14 items-center justify-center rounded-2xl bg-primary/10">
      <Compass className="h-7 w-7 text-primary" aria-hidden="true" />
    </div>
    <p className="mb-2 text-xs font-semibold uppercase tracking-widest text-primary">404</p>
    <h1 className="mb-3 font-display text-2xl font-bold text-foreground lg:text-3xl">{title}</h1>
    <p className="mb-8 text-sm text-muted-foreground">
      {message ?? "Alamat yang Anda buka tidak ada atau sudah dipindahkan. Periksa kembali tautannya, atau lanjutkan dari halaman berikut."}
    </p>
    <div className="flex flex-wrap justify-center gap-2">
      <Button asChild>
        <Link to="/"><Home className="mr-1.5 h-4 w-4" aria-hidden="true" />Ke beranda</Link>
      </Button>
      <Button asChild variant="outline">
        <Link to="/news"><Newspaper className="mr-1.5 h-4 w-4" aria-hidden="true" />Berita terbaru</Link>
      </Button>
    </div>
  </section>
);

export default NotFound;
