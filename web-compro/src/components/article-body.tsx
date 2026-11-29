import type { ArticleBlock } from "@/types";
import { linkifyText } from "@/lib/linkify";

interface ArticleBodyProps {
  blocks: ArticleBlock[];
  /** Dipakai sebagai alt gambar yang tidak punya keterangan. */
  title: string;
}

/**
 * Isi artikel dari daftar blok. Semua teks dirender sebagai teks biasa (React meng-escape),
 * bukan HTML, sehingga isi dari CMS tidak bisa menyuntikkan markup.
 */
export function ArticleBody({ blocks, title }: ArticleBodyProps) {
  return (
    <div className="space-y-6">
      {blocks.map((block, index) => {
        if (block.tipe === "subjudul") {
          return (
            <h2
              key={index}
              className="pt-4 font-heading text-2xl font-bold leading-snug text-coffee-900 [overflow-wrap:anywhere]"
            >
              {block.teks}
            </h2>
          );
        }

        if (block.tipe === "gambar") {
          if (!block.foto_url) return null;
          return (
            <figure key={index} className="my-8">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={block.foto_url}
                alt={block.keterangan || title}
                loading="lazy"
                decoding="async"
                className="w-full rounded-media border border-border object-cover"
              />
              {block.keterangan && (
                <figcaption className="mt-2 text-center text-sm text-text-muted [overflow-wrap:anywhere]">
                  {block.keterangan}
                </figcaption>
              )}
            </figure>
          );
        }

        return (
          <p key={index} className="whitespace-pre-line text-lg leading-relaxed text-coffee-900 [overflow-wrap:anywhere]">
            {linkifyText(block.teks ?? "").map((part, partIndex) =>
              part.type === "link" ? (
                <a
                  key={partIndex}
                  href={part.href}
                  target="_blank"
                  rel="noopener noreferrer nofollow"
                  className="font-semibold text-primary underline underline-offset-2 hover:text-primary-hover"
                >
                  {part.value}
                </a>
              ) : (
                part.value
              ),
            )}
          </p>
        );
      })}
    </div>
  );
}
