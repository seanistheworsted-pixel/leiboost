import { STATUS_LABEL, STATUS_STYLE } from "@/lib/site";

export default function StatusBadge({ status }: { status: string }) {
  return (
    <span className={`inline-flex items-center whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset ${STATUS_STYLE[status] ?? STATUS_STYLE.cancelled}`}>
      {STATUS_LABEL[status] ?? status}
    </span>
  );
}
