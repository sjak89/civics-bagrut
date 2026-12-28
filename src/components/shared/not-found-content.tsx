import Link from "@/components/shared/link";
import { Button } from "@/components/ui/button";

export function NotFoundContent() {
  return (
    <div className="flex flex-col items-center px-4 py-24 text-center">
      <p className="text-6xl font-bold tracking-tight text-primary">404</p>
      <h1 className="mt-4 text-2xl font-bold">העמוד לא נמצא</h1>
      <p className="mt-2 max-w-[40ch] leading-relaxed text-muted-foreground">
        ייתכן שהקישור שגוי או שהעמוד הוסר. מדף הבית אפשר להגיע לכל חלקי האפליקציה.
      </p>
      <Button asChild className="mt-6">
        <Link href="/">לדף הבית</Link>
      </Button>
    </div>
  );
}
