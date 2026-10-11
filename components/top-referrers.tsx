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
  { host: "news.ycombinator.com", sessions: 1420 },
  { host: "t.co", sessions: 980 },
  { host: "github.com", sessions: 760 },
  { host: "producthunt.com", sessions: 540 },
  { host: "reddit.com", sessions: 410 },
] as const;

export function TopReferrers() {
  return (
    <Card className="sb:relative sb:dark:bg-transparent">
      <CardHeader>
        <CardTitle className="sb:text-balance">Top referrers</CardTitle>
        <CardDescription className="sb:text-pretty">
          External sites sending the most attributed sessions.
        </CardDescription>
      </CardHeader>
      <CardContent className="sb:mask-b-from-50% sb:mask-b-to-100% sb:p-0 sb:pb-2">
        <Table className="sb:border-t">
          <TableCaption className="sb:sr-only">
            Top referrer domains by attributed sessions.
          </TableCaption>
          <TableHeader>
            <TableRow>
              <TableHead className="sb:pl-6" scope="col">
                Host
              </TableHead>
              <TableHead className="sb:pr-6 sb:text-end sb:tabular-nums" scope="col">
                Sessions
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((row) => (
              <TableRow className="sb:hover:bg-transparent" key={row.host}>
                <TableCell className="sb:max-w-[220px] sb:truncate sb:pl-6 sb:font-medium">
                  <span className="sb:text-xs">{row.host}</span>
                </TableCell>
                <TableCell className="sb:pr-6 sb:text-end sb:text-muted-foreground sb:text-xs sb:tabular-nums">
                  {formatInteger(row.sessions)}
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
