import Image from "next/image";
import { formatInteger } from "@/components/formater";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCaption,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { ArrowRightIcon } from "lucide-react";

const FLAGPACK_BASE = "https://flag.vercel.app";

const rows = [
  { code: "US", visits: 6120, delta: 5.2 },
  { code: "DE", visits: 2840, delta: 8.1 },
  { code: "GB", visits: 1960, delta: -1.4 },
  { code: "FR", visits: 1420, delta: 3.6 },
  { code: "CA", visits: 1180, delta: 0.9 },
  { code: "NL", visits: 890, delta: 12.2 },
] as const;

const regionNames = new Intl.DisplayNames(["en"], { type: "region" });

function flagUrl(countryCode: string) {
  return `${FLAGPACK_BASE}/s/${countryCode.toUpperCase()}.svg`;
}

export function TopCountries() {
  return (
    <Card className="sb:relative sb:md:col-span-2 sb:dark:bg-transparent">
      <CardHeader>
        <CardTitle className="sb:text-balance">Top countries</CardTitle>
        <CardDescription className="sb:text-pretty">
          Top countries in the last 12 months.
        </CardDescription>
      </CardHeader>
      <CardContent className="sb:mask-b-from-50% sb:mask-b-to-100% sb:p-0 sb:pb-2">
        <Table className="sb:border-t">
          <TableCaption className="sb:sr-only">
            Top countries by visits with year-over-year change.
          </TableCaption>
          <TableHeader>
            <TableRow>
              <TableHead className="sb:pl-6" scope="col">
                Country
              </TableHead>
              <TableHead className="sb:text-end sb:tabular-nums" scope="col">
                Visits
              </TableHead>
              <TableHead className="sb:pr-6 sb:text-end" scope="col">
                Change
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((row) => (
              <TableRow className="sb:hover:bg-transparent" key={row.code}>
                <TableCell className="sb:max-w-[220px] sb:truncate sb:pl-6 sb:font-medium">
                  <span className="sb:inline-flex sb:max-w-full sb:items-center sb:gap-2">
                    <Image
                      alt={`Flag of ${row.code}`}
                      className="sb:h-3.5 sb:w-5 sb:shrink-0 sb:rounded sb:object-cover"
                      height={14}
                      src={flagUrl(row.code)}
                      unoptimized
                      width={20}
                    />
                    <span className="sb:min-w-0 sb:truncate sb:text-xs">
                      {regionNames.of(row.code) ?? row.code}
                    </span>
                  </span>
                </TableCell>
                <TableCell className="sb:text-end sb:text-muted-foreground sb:text-xs sb:tabular-nums">
                  {formatInteger(row.visits)}
                </TableCell>
                <TableCell className="sb:pr-6 sb:text-end sb:text-muted-foreground sb:text-xs">
                  <span className="sb:tabular-nums">
                    {row.delta > 0 ? "+" : ""}
                    {row.delta}%
                  </span>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </CardContent>

      <div className="sb:mask-t-from-30% sb:absolute sb:inset-x-0 sb:bottom-0 sb:flex sb:h-1/5 sb:items-center sb:justify-center sb:bg-background">
        <Button asChild className="sb:relative" variant="ghost">
          <a href="#">
            View All
            <ArrowRightIcon aria-hidden="true" />
          </a>
        </Button>
      </div>
    </Card>
  );
}
