import { FlaskConical } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { capabilities } from "@/config/capabilities";

/** Marks the whole app as a demo until real accounts and progress exist. */
export function DemoBadge({ className }: { className?: string }) {
  if (capabilities.database) return null;
  return (
    <Badge variant="warning" className={className}>
      <FlaskConical aria-hidden />
      גרסת הדגמה, הנתונים לדוגמה בלבד
    </Badge>
  );
}
