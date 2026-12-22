import type { AnimationClip } from '@/domain/types';

const flexibleProps = new Set(['daisies', 'poppies', 'cornflowers', 'wildflowers', 'reeds']);
export function natureHasWind(key: string, group: string) {
  return group === 'trees' || group === 'bushes' || flexibleProps.has(key.replace('nature_v1_', ''));
}

/** Rotation about the ground origin: no translation, scale pulsing or moving feet. */
export function natureWindClips(id: string, group: string, variant: number): AnimationClip[] {
  if (!natureHasWind(id, group)) return [];
  const stiff = /dead_tree|snow_|cedar/.test(id);
  const amplitude = (group === 'trees' ? .65 : group === 'bushes' ? 1.3 : 2.1) * (stiff ? .55 : 1);
  const duration = 3600 + variant % 7 * 200;
  return ([['idle', 'Покой · лёгкий ветер', 1, duration], ['wind', 'Порыв ветра', 2.2, duration + 800]] as const)
    .map(([name, label, strength, durationMs]) => ({
      id: `${id}__${name}`, templateId: id, name, label,
      skeletonFamily: 'custom_2d_v1', durationMs, fps: 12, loops: true,
      layers: [{ mask: 'full_body', tracks: [{ boneId: 'root', rotationMode: 'unwrapped',
        keyframes: [0, .7, -.35, 1, -.8, .25, -.5, 0].map((value, index, wave) => ({
          timeMs: Math.round(index * durationMs / (wave.length - 1)),
          transform: { tx: 0, ty: 0, rotation: value === 0 ? 0 : value * amplitude * strength * (variant % 2 ? -1 : 1), scaleX: 1, scaleY: 1 },
          easing: 'ease_in_out' as const,
        })),
      }] }],
    }));
}
