import Image from 'next/image';
import { cn } from '@/lib/utils';

interface BrandLogoProps {
  size?: number;
  className?: string;
}

export function BrandLogo({ size = 32, className }: BrandLogoProps) {
  return (
    <Image
      src="/icons/icon-192.png"
      alt="FazOfertas"
      width={size}
      height={size}
      priority
      className={cn('shrink-0 object-cover shadow-sm', className)}
    />
  );
}
