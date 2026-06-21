export function LoadingState({ label = "Loading receipts" }: { label?: string }) {
  return (
    <div className="skeleton-stack" aria-label={label}>
      {Array.from({ length: 5 }, (_, index) => (
        <div className="skeleton" key={index} />
      ))}
    </div>
  );
}

export function ErrorState({ message }: { message: string }) {
  return (
    <div className="empty-state error" role="alert">
      <strong>Could not reach AgentReceipts server</strong>
      <p>{message}</p>
    </div>
  );
}

export function EmptyState({ message }: { message: string }) {
  return <div className="empty-state">{message}</div>;
}
