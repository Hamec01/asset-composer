import type { CharacterAppearance } from "@/domain/types";

/** How stout a painted chibi is: -1 thin, 0 as painted, 1 stout. The engine reads the same number from the rig pack. */
export function tokenGirth(appearance?: Pick<CharacterAppearance, "fat" | "slimness">) {
  return Math.max(-1, Math.min(1, (appearance?.fat ?? 0) - (appearance?.slimness ?? 0)));
}
/** Width of the body and of what is worn on it, about the chest. Keep equal to ChibiRig.WidthOf in the engine. */
export const tokenGirthWidth = (appearance?: Pick<CharacterAppearance, "fat" | "slimness">) => 1 + tokenGirth(appearance) * .24;
