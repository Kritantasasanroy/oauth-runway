import Image from "next/image";

export function AppLogo({ logo, name, size }: { logo: string | null; name: string; size: number }) {
  if (logo === null) {
    return (
      <span
        aria-hidden="true"
        className="inline-flex shrink-0 items-center justify-center rounded-lg border border-line bg-page font-semibold text-muted"
        style={{ width: size, height: size }}
      >
        {name.slice(0, 1)}
      </span>
    );
  }
  return <Image src={logo} alt="" width={size} height={size} unoptimized className="shrink-0 rounded-md object-contain" />;
}
