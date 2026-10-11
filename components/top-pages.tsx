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

const rows = [
  { path: "/", visits: 18_420, delta: 4.1 },
  { path: "/pricing", visits: 6280, delta: 12.4 },
  { path: "/blog/product-updates", visits: 4110, delta: -2.0 },
  { path: "/docs/getting-started", visits: 3920, delta: 6.8 },
  { path: "/changelog", visits: 2150, delta: 0.4 },
] as const;

export function TopPages() {
  return (
    <Card className="sb:relative sb:md:col-span-2 sb:dark:bg-transparent">
      <CardHeader>
        <CardTitle className="sb:text-balance">Top pages</CardTitle>
        <CardDescription className="sb:text-pretty">
          First page in session, ranked by visits.
        </CardDescription>
      </CardHeader>
      <CardContent className="sb:mask-b-from-50% sb:mask-b-to-100% sb:p-0 sb:pb-2">
        <Table className="sb:border-t">
          <TableCaption className="sb:sr-only">
            Top landing pages by visits with year-over-year change.
          </TableCaption>
          <TableHeader>
            <TableRow>
              <TableHead className="sb:pl-6" scope="col">
                Path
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
              <TableRow className="sb:hover:bg-transparent" key={row.path}>
                <TableCell className="sb:max-w-[200px] sb:truncate sb:pl-6 sb:font-medium">
                  <span className="sb:w-max sb:rounded sb:border sb:border-border sb:bg-muted/50 sb:px-1 sb:py-px sb:text-xs">
                    {row.path}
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
