import { PointsLink } from "@/components/layout/points-link";
import { services } from "@/services";

/** All the points of the student, on every page. */
export async function PointsPill() {
  const { points } = await services.learning.getSummary();
  return <PointsLink points={points} />;
}
