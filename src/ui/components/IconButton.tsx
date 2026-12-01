import type { ButtonHTMLAttributes } from 'react';
import type { IconName } from '../icons';
import { Icon } from './Icon';

interface IconButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  icon: IconName;
  label: string;
  /** Keyboard shortcut shown in the tooltip. */
  shortcut?: string;
  iconSize?: number;
  pressed?: boolean;
  /** A short name under the icon, shown on a tablet, where there's no hover for the tooltip. */
  text?: string;
}

export function IconButton({
  icon,
  label,
  shortcut,
  iconSize = 16,
  pressed,
  text,
  className = 'icon-btn',
  ...rest
}: IconButtonProps) {
  return (
    <button
      type="button"
      className={className}
      aria-label={label}
      aria-pressed={pressed}
      data-tip={label}
      data-kbd={shortcut}
      {...rest}
    >
      <Icon name={icon} size={iconSize} />
      {text && <span className="icon-btn-text">{text}</span>}
    </button>
  );
}
