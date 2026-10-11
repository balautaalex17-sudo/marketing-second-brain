import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Delta, DeltaIcon, DeltaValue } from "@/components/delta";

const vitals = [
  {
    label: "LCP",
    name: "Largest Contentful Paint",
    value: "1.9s",
    delta: 120,
    deltaLabel: "faster vs prior month",
    suffix: "ms",
  },
  {
    label: "INP",
    name: "Interaction to Next Paint",
    value: "142ms",
    delta: 18,
    deltaLabel: "faster vs prior month",
    suffix: "ms",
  },
  {
    label: "CLS",
    name: "Cumulative Layout Shift",
    value: "0.04",
    delta: 0.07,
    deltaLabel: "lower vs prior month",
    suffix: "",
  },
] as const;

export function WebVitals() {
  return (
    <Card className="sb:md:col-span-2 sb:lg:col-span-4 sb:dark:bg-transparent">
      <CardHeader className="sb:border-b">
        <CardTitle className="sb:text-balance">Core Web Vitals</CardTitle>
        <CardDescription className="sb:text-pretty">
          Field experience on real sessions, measured at the origin.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <ul className="sb:grid sb:gap-6 sb:sm:grid-cols-3">
          {vitals.map((v) => (
            <li className="sb:flex sb:flex-col sb:gap-1" key={v.label}>
              <p className="sb:text-pretty sb:font-medium sb:text-sm">{v.label}</p>
              <p className="sb:text-pretty sb:text-muted-foreground sb:text-xs">{v.name}</p>
              <p className="sb:text-balance sb:font-semibold sb:text-2xl sb:tabular-nums">
                {v.value}
              </p>
              <div className="sb:flex sb:items-center sb:gap-1.5 sb:text-pretty sb:text-muted-foreground sb:text-xs">
                <Delta value={v.delta} variant="default">
                  <DeltaIcon />
                  <DeltaValue suffix={v.suffix} />
                </Delta>
                <span>{v.deltaLabel}</span>
              </div>
            </li>
          ))}
        </ul>
      </CardContent>
    </Card>
  );
}
