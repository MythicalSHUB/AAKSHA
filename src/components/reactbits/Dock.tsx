import React, { useRef } from 'react';
import {
  motion,
  MotionValue,
  useMotionValue,
  useSpring,
  useTransform,
} from 'motion/react';
import { useReducedMotion } from '../../hooks/useReducedMotion';

export interface DockItemData {
  id: string;
  icon: React.ReactNode;
  label: string;
  onClick: () => void;
  active?: boolean;
}

export interface DockProps {
  items: DockItemData[];
  className?: string;
  magnification?: number;
  distance?: number;
  panelHeight?: number;
  baseItemSize?: number;
}

interface DockItemProps {
  item: DockItemData;
  mouseX: MotionValue<number>;
  baseItemSize: number;
  magnification: number;
  distance: number;
  reducedMotion: boolean;
}

const DockItem: React.FC<DockItemProps> = ({
  item,
  mouseX,
  baseItemSize,
  magnification,
  distance,
  reducedMotion,
}) => {
  const ref = useRef<HTMLButtonElement | null>(null);

  const mouseDistance = useTransform(mouseX, (val) => {
    const rect = ref.current?.getBoundingClientRect();
    if (!rect || val === Infinity) return Infinity;
    return val - rect.x - rect.width / 2;
  });

  const targetSize = useTransform(
    mouseDistance,
    [-distance, 0, distance],
    [baseItemSize, reducedMotion ? baseItemSize : magnification, baseItemSize]
  );

  const size = useSpring(targetSize, { mass: 0.12, stiffness: 190, damping: 14 });

  return (
    <motion.button
      ref={ref}
      type="button"
      onClick={item.onClick}
      aria-pressed={item.active}
      title={item.label}
      style={{ width: size, height: size }}
      className={`group relative flex shrink-0 items-center justify-center rounded-md border transition-colors ${
        item.active
          ? 'border-[#D7262E] bg-[#D7262E] text-white'
          : 'border-[#8E98A1]/35 bg-[#262C33] text-[#E9EEF2] hover:border-[#E9EEF2]/60'
      }`}
    >
      <span className="flex items-center justify-center">{item.icon}</span>
      <span className="pointer-events-none absolute -top-9 left-1/2 -translate-x-1/2 whitespace-nowrap rounded bg-[#1C2126] px-2 py-1 text-xs font-medium text-[#F5F8FA] opacity-0 shadow-sm ring-1 ring-[#8E98A1]/40 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100">
        {item.label}
      </span>
    </motion.button>
  );
};

export const Dock: React.FC<DockProps> = ({
  items,
  className = '',
  magnification = 56,
  distance = 130,
  panelHeight = 60,
  baseItemSize = 44,
}) => {
  const mouseX = useMotionValue(Infinity);
  const reducedMotion = useReducedMotion();

  return (
    <div
      role="toolbar"
      aria-label="Shooting mode switcher"
      onMouseMove={(e) => mouseX.set(e.pageX)}
      onMouseLeave={() => mouseX.set(Infinity)}
      style={{ height: panelHeight }}
      className={`inline-flex items-end gap-2 rounded-md border border-[#8E98A1]/35 bg-[#1C2126] px-3 pb-2 ${className}`}
    >
      {items.map((item) => (
        <DockItem
          key={item.id}
          item={item}
          mouseX={mouseX}
          baseItemSize={baseItemSize}
          magnification={magnification}
          distance={distance}
          reducedMotion={reducedMotion}
        />
      ))}
    </div>
  );
};

export default Dock;
