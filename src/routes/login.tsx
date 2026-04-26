import { useAuth } from '@/hooks/useAuth';

export function Component() {
  const { signIn } = useAuth();

  return (
    <div className="flex h-screen flex-col items-center justify-center gap-6">
      <div className="text-center">
        <h1 className="text-2xl font-semibold">Home Accounting</h1>
        <p className="text-muted-foreground mt-2 text-sm">Sign in to continue</p>
      </div>
      <button
        onClick={signIn}
        className="rounded-md bg-primary px-6 py-2.5 text-sm font-medium text-primary-foreground hover:bg-primary/90"
      >
        Sign in with Google
      </button>
    </div>
  );
}
