import { defaultSettings, type Settings } from './types';

/** Music and Sounds are ON/OFF switches. ON keeps the saved level (or the default); OFF is 0. */
export type AudioSwitch = 'musicVolume' | 'effectsVolume';

export function isOn(settings: Settings, key: AudioSwitch): boolean {
  return settings[key] > 0;
}

export function toggled(settings: Settings, key: AudioSwitch): Settings {
  const next = { ...settings };
  next[key] = isOn(settings, key) ? 0 : defaultSettings()[key];
  return next;
}
