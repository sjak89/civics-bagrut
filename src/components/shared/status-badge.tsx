import { Circle, CircleCheck, CircleDashed } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import type { CompletionStatus } from "@/types/domain";

export function StatusBadge({
  status,
  onPoster = false,
}: {
  status: CompletionStatus;
  /** On the colours of a chapter the badge is white glass. */
  onPoster?: boolean;
}) {
  switch (status) {
    case "completed":
      return (
        <Badge variant={onPoster ? "inverse" : "success"}>
          <CircleCheck aria-hidden />
          הושלם
        </Badge>
      );
    case "in-progress":
      return (
        <Badge variant={onPoster ? "inverse" : "primary"}>
          <CircleDashed aria-hidden />
          בתהליך
        </Badge>
      );
    case "not-started":
      return (
        <Badge variant={onPoster ? "inverse" : "neutral"}>
          <Circle aria-hidden />
          טרם התחיל
        </Badge>
      );
  }
}
