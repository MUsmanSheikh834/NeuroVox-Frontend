import Image from "next/image";
import { type PropsWithChildren } from "react";
import { MAIN_CONTENT_ID } from "@/components/layout/skip-link";

/**
 * Auth pages: decorative split panel + centred form.
 *
 * Server component — nothing here is interactive.
 */
export default function AuthLayout({ children }: PropsWithChildren) {
  return (
    <div className="flex min-h-screen flex-col md:flex-row">
      {/* Decorative only: empty alt + aria-hidden keeps it out of the
          accessibility tree rather than announcing a meaningless label. */}
      <div className="relative hidden h-screen w-full md:block md:w-[70%]" aria-hidden="true">
        <Image
          src="/images/auth-image.jpg"
          alt=""
          fill
          priority
          className="object-cover"
          sizes="(max-width: 768px) 0vw, 70vw"
        />
      </div>

      <main
        id={MAIN_CONTENT_ID}
        tabIndex={-1}
        className="flex min-h-screen w-full items-center justify-center p-6 focus:outline-none md:w-[30%]"
      >
        <div className="w-full max-w-sm space-y-6">{children}</div>
      </main>
    </div>
  );
}
