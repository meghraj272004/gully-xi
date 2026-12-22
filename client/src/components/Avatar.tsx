import { initials, resolveAssetUrl } from '../lib/api';

type AvatarProps = {
  name: string;
  photoUrl?: string | null;
  index?: number;
  large?: boolean;
};

export function Avatar({ name, photoUrl, index = 0, large = false }: AvatarProps) {
  const src = resolveAssetUrl(photoUrl);
  return (
    <span className={`avatar tone-${index % 6} ${large ? 'large' : ''}`}>
      {src ? <img src={src} alt={name} /> : initials(name)}
    </span>
  );
}
