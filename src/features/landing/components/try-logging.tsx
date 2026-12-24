"use client";

import { useEffect, useRef, useState } from "react";
import { useText } from "@/components/text-provider";
import { Button } from "@/components/ui/button";
import { Chip } from "@/components/ui/chip";
import { HeadFigure } from "@/features/episodes/components/head-figure";
import { SeverityPicker } from "@/features/episodes/components/severity-picker";
import { StartButton } from "@/features/episodes/components/start-button";
import { severityText } from "@/features/episodes/domain/describe";
import { deviceTimeZone, localTimeOf } from "@/lib/dates";

const SYMPTOMS = ["nausea", "light_sensitivity", "sound_sensitivity"] as const;

type Step = "before" | "during" | "after";

/**
 * The app's own controls, holding their answers only in this component. It
 * says so on screen: nobody should think that a real attack was kept.
 */
export function TryLogging() {
  const text = useText();
  const { t } = text;
  const [step, setStep] = useState<Step>("before");
  const [started, setStarted] = useState("");
  const [severity, setSeverity] = useState<number | null>(null);
  const [symptoms, setSymptoms] = useState<readonly (typeof SYMPTOMS)[number][]>([]);
  const heading = useRef<HTMLHeadingElement>(null);
  const moved = useRef(false);

  // The button that was pressed is gone, so the focus moves to what replaced it.
  useEffect(() => {
    if (moved.current) heading.current?.focus({ preventScroll: true });
  }, [step]);
  const go = (next: Step) => {
    moved.current = true;
    setStep(next);
  };

  function start() {
    setStarted(localTimeOf(new Date(), deviceTimeZone()));
    setSeverity(null);
    setSymptoms([]);
    go("during");
  }
  const toggle = (name: (typeof SYMPTOMS)[number]) =>
    setSymptoms(symptoms.includes(name) ? symptoms.filter((s) => s !== name) : [...symptoms, name]);

  const title = (text: string) => (
    <h2 ref={heading} tabIndex={-1} className="text-xl font-semibold outline-none">
      {text}
    </h2>
  );
  return (
    <section
      aria-label={t("landing.try.label")}
      className="mx-auto w-full max-w-[24rem] lg:mr-0"
    >
      {/* A fixed smallest height, so that the page below does not jump. */}
      <div className="flex min-h-[35rem] flex-col rounded-[2.25rem] border border-border bg-surface p-5 shadow-soft">
        {step === "before" && (
          <>
            {title(t("landing.try.title"))}
            <p className="mt-1 text-text-muted">{t("home.noEpisode")}</p>
            <HeadFigure side="front" className="mx-auto my-auto w-44" />
            <div className="mb-2">
              <StartButton another={false} onClick={start} />
              <p className="mt-4 text-center text-text-muted">{t("home.firstUse")}</p>
            </div>
          </>
        )}
        {step === "during" && (
          <>
            {title(t("quickLog.started", { when: text.time(started) }))}
            <p className="mt-1 mb-4 text-text-muted">{t("landing.try.complete")}</p>
            <SeverityPicker value={severity} onChange={setSeverity} />
            <div role="group" aria-label={t("episode.symptoms")} className="mt-4 mb-5 flex flex-wrap gap-2">
              {SYMPTOMS.map((name) => (
                <Chip key={name} pressed={symptoms.includes(name)} onClick={() => toggle(name)}>
                  {t(`options.symptom.${name}`)}
                </Chip>
              ))}
            </div>
            <Button size="lg" variant="secondary" className="mt-auto w-full" onClick={() => go("after")}>
              {t("home.over")}
            </Button>
          </>
        )}
        {step === "after" && (
          <>
            {title(t("landing.try.keep"))}
            <dl className="mt-5 divide-y divide-border">
              <Row name={t("insights.started")} value={text.time(started)} />
              <Row
                name={t("episode.severity")}
                value={severity === null ? t("common.notRecorded") : severityText(text, severity)}
              />
              <Row
                name={t("episode.symptoms")}
                value={
                  symptoms.map((name) => t(`options.symptom.${name}`)).join(", ") ||
                  t("common.notRecorded")
                }
              />
            </dl>
            <p className="mt-5 text-text-muted">{t("landing.try.skip")}</p>
            <Button size="lg" variant="outline" className="mt-auto w-full" onClick={() => go("before")}>
              {t("common.tryAgain")}
            </Button>
          </>
        )}
      </div>
      <p className="mt-3 text-center text-sm text-text-muted">{t("landing.try.note")}</p>
    </section>
  );
}

function Row({ name, value }: { name: string; value: string }) {
  return (
    <div className="flex justify-between gap-4 py-3">
      <dt className="text-text-muted">{name}</dt>
      <dd className="text-right font-medium">{value}</dd>
    </div>
  );
}
