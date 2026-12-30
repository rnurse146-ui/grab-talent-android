// Equipment a performer can bring to an event — picked at talent setup and
// shown on their public profile so bookers know what's included.
export const EQUIPMENT_OPTIONS = [
  { value: 'sound_system', label: 'Sound System', icon: '🔊' },
  { value: 'lighting', label: 'Lighting', icon: '💡' },
  { value: 'microphones', label: 'Microphones', icon: '🎤' },
  { value: 'back_lights', label: 'Back Lights', icon: '🔦' },
  { value: 'fog_machine', label: 'Fog Machine', icon: '🌫️' },
  { value: 'stage', label: 'Stage', icon: '🎪' },
];

export function equipmentOption(value) {
  return EQUIPMENT_OPTIONS.find(e => e.value === value) || { value, label: value, icon: '🎛️' };
}