import Link from "next/link";
import type { LucideIcon } from "lucide-react";
import { ArrowLeft, Clock } from "lucide-react";
import { Button } from "@/components/ui/button";

export interface ComingSoonProps {
  icon: LucideIcon;
  title: string;
  description: string;
}

/** Pengganti isi halaman untuk fitur yang belum dirilis. */
export function ComingSoon({ icon: Icon, title, description }: ComingSoonProps) {
  return (
    <div className="mx-auto flex max-w-xl flex-col items-center rounded-2xl border border-dashed border-border bg-surface px-6 py-14 text-center">
      <div className="flex h-14 w-14 items-center justify-center rounded-full bg-primary-tint text-primary">
        <Icon className="h-7 w-7" />
      </div>

      <span className="mt-5 inline-flex items-center gap-1.5 rounded-full bg-warning-tint px-3 py-1 text-xs font-bold uppercase tracking-wider text-warning-ink">
        <Clock className="h-3.5 w-3.5" />
        Segera Hadir
      </span>

      <h1 className="mt-3 font-heading text-xl font-bold tracking-tight text-coffee-900">
        {title}
      </h1>
      <p className="mt-2 max-w-md text-sm text-text-muted">{description}</p>

      <Button asChild variant="outline" className="mt-6 gap-2 text-xs">
        <Link href="/dashboard">
          <ArrowLeft className="h-4 w-4" />
          Kembali ke Ringkasan
        </Link>
      </Button>
    </div>
  );
}
