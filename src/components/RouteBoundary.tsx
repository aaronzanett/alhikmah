import { Component, Suspense, type ErrorInfo, type ReactNode } from "react";
import { AlertTriangle, Loader2 } from "lucide-react";
import { useLocation } from "react-router-dom";
import { Button } from "@/components/ui/button";

export function PageLoader() {
  return (
    <div className="flex min-h-[40vh] items-center justify-center" role="status" aria-live="polite">
      <Loader2 className="h-6 w-6 animate-spin text-primary" />
      <span className="sr-only">Memuat halaman…</span>
    </div>
  );
}

interface State {
  error: Error | null;
}

/** Catches render errors and failed lazy chunks so one broken page doesn't blank the whole app. */
class ErrorBoundary extends Component<{ children: ReactNode; resetKey: string }, State> {
  state: State = { error: null };

  componentDidUpdate(prev: { resetKey: string }) {
    // Leaving a broken page (sidebar, back button) must show the next page, not the old error.
    if (this.state.error && prev.resetKey !== this.props.resetKey) this.setState({ error: null });
  }

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error("Route error:", error, info.componentStack);
  }

  render() {
    const { error } = this.state;
    if (!error) return this.props.children;
    const chunkFailed = /Loading chunk|dynamically imported module|Failed to fetch/i.test(error.message);
    return (
      <div className="mx-auto max-w-md py-16 px-4 text-center space-y-3">
        <div className="mx-auto h-12 w-12 rounded-full bg-destructive/10 flex items-center justify-center">
          <AlertTriangle className="h-6 w-6 text-destructive" />
        </div>
        <h2 className="text-base font-semibold">{chunkFailed ? "Versi aplikasi telah diperbarui" : "Terjadi kesalahan pada halaman ini"}</h2>
        <p className="text-sm text-muted-foreground">
          {chunkFailed ? "Muat ulang untuk mendapatkan versi terbaru." : "Silakan muat ulang. Jika berulang, hubungi admin."}
        </p>
        <Button onClick={() => window.location.reload()}>Muat ulang</Button>
      </div>
    );
  }
}

export function RouteBoundary({ children }: { children: ReactNode }) {
  const { pathname } = useLocation();
  return (
    <ErrorBoundary resetKey={pathname}>
      <Suspense fallback={<PageLoader />}>{children}</Suspense>
    </ErrorBoundary>
  );
}
