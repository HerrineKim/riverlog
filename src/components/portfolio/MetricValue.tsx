export default function MetricValue({ value }: { value: string }) {
  if (!/\d/.test(value)) return value;
  return value.split(/([가-힣]+)/).map((part, index) =>
    index % 2 ? (
      <span key={index} className="font-sans text-[0.55em] font-medium">
        {part}
      </span>
    ) : part,
  );
}
