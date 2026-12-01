export function Eq({ playing }: { playing: boolean }) {
  return (
    <span className={`eq ${playing ? '' : 'is-paused'}`} aria-hidden="true">
      <span />
      <span />
      <span />
    </span>
  );
}
