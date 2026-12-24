"use client";

import { useSyncExternalStore } from "react";
import { useText } from "@/components/text-provider";
import { Segmented } from "@/components/ui/segmented";
import { Switch } from "@/components/ui/switch";
import {
  getTextSize,
  isMotionReduced,
  setMotionReduced,
  setTextSize,
  TEXT_SIZES,
  watchDisplay,
} from "@/lib/display";
import { ThemeChoice } from "../theme-switch";
import { Group, Row, SwitchRow } from "./parts";

const SAMPLE = { standard: "text-base", large: "text-xl", larger: "text-2xl" };

const motionQuery = "(prefers-reduced-motion: reduce)";
function watchDevice(onChange: () => void) {
  const query = window.matchMedia(motionQuery);
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
}

export function AppearanceSection() {
  const { t } = useText();
  const size = useSyncExternalStore(watchDisplay, getTextSize, () => "standard" as const);
  const reduced = useSyncExternalStore(watchDisplay, isMotionReduced, () => false);
  const deviceReduces = useSyncExternalStore(
    watchDevice,
    () => window.matchMedia(motionQuery).matches,
    () => false,
  );
  return (
    <div className="space-y-9">
      <Group title={t("theme.title")} kept="account">
        <div className="py-4">
          <p id="theme-note" className="mb-4 text-sm text-text-muted">
            {t("settings.appearance.themeNote")}
          </p>
          <ThemeChoice />
        </div>
      </Group>
      <Group title={t("settings.appearance.comfort")} kept="device">
        <Row
          title={t("settings.appearance.textSize")}
          titleId="text-size-title"
          note={t("settings.appearance.textSizeNote")}
          below
        >
          <Segmented
            name="text-size"
            labelledBy="text-size-title"
            value={size}
            onChange={setTextSize}
            options={TEXT_SIZES.map((value) => ({
              value,
              label: (
                <>
                  <span aria-hidden className={`block font-display ${SAMPLE[value]} leading-9`}>
                    Aa
                  </span>
                  <span className="text-sm">{t(`settings.appearance.sizes.${value}`)}</span>
                </>
              ),
            }))}
          />
        </Row>
        <SwitchRow
          title={t("settings.appearance.motion")}
          titleId="motion-title"
          note={t(deviceReduces ? "settings.appearance.motionByDevice" : "settings.appearance.motionNote")}
          noteId="motion-note"
        >
          <Switch
            aria-labelledby="motion-title"
            aria-describedby="motion-note"
            checked={reduced || deviceReduces}
            disabled={deviceReduces}
            onCheckedChange={setMotionReduced}
          />
        </SwitchRow>
      </Group>
    </div>
  );
}
