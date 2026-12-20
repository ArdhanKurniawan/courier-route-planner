import type { ReactNode } from "react";

export default function ScrollableTable({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) {
  return (
    <div
      role="region"
      aria-label={label}
      tabIndex={0}
      className="max-w-full overflow-x-auto focus-visible:outline-offset-[-2px]"
    >
      {children}
    </div>
  );
}
