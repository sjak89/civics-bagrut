import { Circle, CircleCheck, CircleDashed } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import type { CompletionStatus } from "@/types/domain";

export function StatusBadge({ status }: { status: CompletionStatus }) {
  switch (status) {
    case "completed":
      return (
        <Badge variant="success">
          <CircleCheck aria-hidden />
          הושלם
        </Badge>
      );
    case "in-progress":
      return (
        <Badge variant="primary">
          <CircleDashed aria-hidden />
          בתהליך
        </Badge>
      );
    case "not-started":
      return (
        <Badge>
          <Circle aria-hidden />
          טרם התחיל
        </Badge>
      );
  }
}
