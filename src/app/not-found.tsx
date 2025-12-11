import Link from 'next/link';
import { AlertCircle } from 'lucide-react';

export default function NotFound() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-verse-void">
      <div className="text-center space-y-4 max-w-md px-4">
        <AlertCircle className="w-16 h-16 text-destructive mx-auto" />
        <h1 className="text-4xl font-bold text-verse-glow">404</h1>
        <h2 className="text-2xl font-semibold">Page Not Found</h2>
        <p className="text-muted-foreground">
          The page you're looking for doesn't exist or has been moved.
        </p>
        <Link
          href="/dashboard"
          className="inline-flex items-center gap-2 px-6 py-3 rounded-lg bg-verse-glow text-verse-void font-semibold hover:bg-verse-glow/80 transition-colors mt-4"
        >
          Go to Dashboard
        </Link>
      </div>
    </div>
  );
}







