import type { RoundOutcome } from "@/data/types";
import type { WorkshopOutcomePayload } from "@/types/session";

export function toWorkshopOutcomePayload(o: RoundOutcome): WorkshopOutcomePayload {
  return {
    label: o.label,
    subtitle: o.subtitle,
    merchScore: o.merchScore,
    salesScore: o.salesScore,
    planningScore: o.planningScore,
    supplyScore: o.supplyScore,
    systemScore: o.systemScore,
    otif: o.otif,
    peakInventory: o.peakInventory,
    capacityUtilization: o.capacityUtilization,
    bookingDollars: o.bookingDollars,
    stockoutWeeks: o.stockoutWeeks,
    prebuildWeeks: o.prebuildWeeks,
  };
}
