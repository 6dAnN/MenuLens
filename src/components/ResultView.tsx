export default function ResultView({ text }: { text: string }) {
  return (
    <div className="bg-[var(--surface)] border border-[var(--line)] rounded-lg p-5 prose-result text-sm">
      {text}
    </div>
  );
}
