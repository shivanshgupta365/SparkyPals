import Image from "next/image";

import { cn } from "@/lib/utils";

export type NexPose = "welcome" | "idle" | "success";

export function ClubhouseBackdrop({ className }: { className?: string }) {
  return <div className={cn("pointer-events-none absolute inset-0 bg-[#f4f7ff]", className)} aria-hidden="true" />;
}

export const CosmicBackdrop = ClubhouseBackdrop;

function LogoImage({ size = 44, className }: { size?: number; className?: string }) {
  return (
    <Image
      src="/sparkypals-logo.png"
      alt="SparkyPals logo"
      width={170}
      height={168}
      style={{ width: size, height: "auto" }}
      className={cn("rounded-[14px]", className)}
      priority
    />
  );
}

export function SparkyPalsMark({ className }: { className?: string }) {
  return <LogoImage className={className} size={40} />;
}

export function SparkyPalsLogo({
  className,
  compact = false,
  theme = "light",
}: {
  className?: string;
  compact?: boolean;
  theme?: "light" | "dark";
}) {
  return (
    <div className={cn("flex items-center gap-3", className)}>
      <div
        className={cn(
          "grid h-11 w-11 place-items-center rounded-[15px] border shadow-sm",
          theme === "dark" ? "border-white/15 bg-white/10" : "border-[#dfe5f3] bg-white",
        )}
      >
        <LogoImage size={36} />
      </div>
      {!compact ? (
        <div>
          <p className={cn("text-base font-bold tracking-[-0.03em]", theme === "dark" ? "text-white" : "text-[#17214b]")}>SparkyPals</p>
          <p className={cn("text-xs", theme === "dark" ? "text-[#bdc8ef]" : "text-[#697392]")}>Your safer digital clubhouse</p>
        </div>
      ) : null}
    </div>
  );
}

export function NexMascot({
  speech,
  compact = false,
  className,
  pose = "idle",
}: {
  speech?: string;
  compact?: boolean;
  className?: string;
  pose?: NexPose;
}) {
  const size = compact ? 230 : 360;

  return (
    <div className={cn("relative mx-auto flex w-full items-end justify-center", compact ? "max-w-[280px]" : "max-w-[420px]", className)}>
      <Image
        src={`/illustrations/nex-${pose}.png`}
        alt={`Nex, the SparkyPals robot, in a ${pose} pose`}
        width={size}
        height={size}
        sizes={compact ? "230px" : "(max-width: 768px) 260px, 360px"}
        className="h-auto w-full object-contain drop-shadow-[0_24px_36px_rgba(54,77,155,0.18)] motion-safe:animate-[nex-float_5s_ease-in-out_infinite]"
        priority
      />
      {speech ? (
        <p className="absolute right-0 top-2 max-w-[178px] rounded-[20px] border border-[#dfe5f3] bg-white px-4 py-3 text-sm font-semibold leading-5 text-[#222d58] shadow-[0_16px_34px_rgba(41,54,106,0.12)]">
          {speech}
        </p>
      ) : null}
    </div>
  );
}
