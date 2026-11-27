import { useEffect, useState } from 'react';
import { BadgeCheck } from 'lucide-react';

interface AvatarProps {
  src: string | null;
  name: string;
  monogram: string;
  accentColor?: string;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
  verified?: boolean;
}

const SIZE_CLASSES: Record<NonNullable<AvatarProps['size']>, string> = {
  xs: 'w-6 h-6 text-[10px]',
  sm: 'w-8 h-8 text-xs',
  md: 'w-11 h-11 text-sm',
  lg: 'w-14 h-14 text-base',
  xl: 'w-20 h-20 text-xl',
};

export function Avatar({
  src,
  name,
  monogram,
  accentColor = '#FF3B5C',
  size = 'md',
  verified = false,
}: AvatarProps) {
  const [imgError, setImgError] = useState(false);

  useEffect(() => {
    setImgError(false);
  }, [src]);

  return (
    <div className="relative shrink-0 inline-flex">
      {src && !imgError ? (
        <img
          src={src}
          alt={name}
          referrerPolicy="no-referrer"
          onError={() => setImgError(true)}
          className={`${SIZE_CLASSES[size]} rounded-full object-cover border border-white/15 bg-[#161923]`}
        />
      ) : (
        <div
          aria-label={name}
          style={{
            background: `linear-gradient(135deg, ${accentColor}33 0%, #161923 100%)`,
            borderColor: `${accentColor}66`,
          }}
          className={`${SIZE_CLASSES[size]} rounded-full border flex items-center justify-center font-display font-bold text-white select-none`}
        >
          {monogram}
        </div>
      )}
      {verified && (
        <span
          title="Verified profile"
          className="absolute -bottom-0.5 -right-0.5 bg-[#0B0D13] rounded-full p-0.5"
        >
          <BadgeCheck className="w-3.5 h-3.5 text-[#FF3B5C]" aria-hidden="true" />
        </span>
      )}
    </div>
  );
}
