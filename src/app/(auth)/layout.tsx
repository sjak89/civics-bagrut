import { Aurora } from "@/components/layout/aurora";
import { Brand } from "@/components/layout/brand";
import { siteConfig } from "@/config/site";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col justify-center px-4 pt-[calc(2rem+env(safe-area-inset-top))] pb-[calc(2rem+env(safe-area-inset-bottom))]">
      <Aurora />
      <div className="mb-7 flex flex-col items-center gap-1.5 text-center">
        <Brand />
        <p className="text-muted-foreground">{siteConfig.tagline}</p>
      </div>
      {children}
    </main>
  );
}
