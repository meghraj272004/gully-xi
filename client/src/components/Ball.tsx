export function Ball({ small = false }: { small?: boolean }) {
  return (
    <span className={`cricket-ball ${small ? 'small' : ''}`} aria-hidden="true">
      <span />
    </span>
  );
}
