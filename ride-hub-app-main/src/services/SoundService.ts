import { Image, Vibration, Platform } from 'react-native';

let Sound: any = null;
try {
  const soundMod = require('react-native-sound');
  Sound = soundMod?.default || soundMod;
  if (Sound && Sound.setCategory) {
    // Use 'Playback' so ringtone plays loudly via media stream even if phone ringer is muted
    Sound.setCategory('Playback', true);
  }
} catch (e) {
  console.log('[SoundService] react-native-sound initialization notice:', e);
}

export type AlertToneKey =
  | 'default'
  | 'delivery'
  | 'supplier'
  | 'cancel'
  | 'confirm'
  | 'order_update'
  | 'rider_arrived';

class SoundServiceManager {
  private activeSound: any = null;
  private isAlertPlaying: boolean = false;
  private replayTimer: any = null;
  private alertVolume: number = 1.0;
  private isSilentMode: boolean = false;
  private playGeneration: number = 0;
  private activeToneKey: string = '';

  public isSupplierAlertLooping(): boolean {
    return this.isAlertPlaying && this.activeToneKey === 'supplier';
  }

  public setAlertPreferences(opts: { silentMode?: boolean; volume?: number }) {
    if (typeof opts.silentMode === 'boolean') {
      this.isSilentMode = opts.silentMode;
    }
    if (typeof opts.volume === 'number' && !Number.isNaN(opts.volume)) {
      this.alertVolume = Math.max(0, Math.min(1, opts.volume));
    }
  }

  private getToneAssetAndRaw(toneKey: AlertToneKey) {
    switch (toneKey) {
      case 'delivery':
        return { asset: require('../tone/delivery_request_tone.mp3'), rawName: 'delivery_request_tone' };
      case 'supplier':
        return { asset: require('../tone/supplier_new_order_tone.m4a'), rawName: 'supplier_new_order_tone' };
      case 'cancel':
        return { asset: require('../tone/order_cancel_tone.m4a'), rawName: 'order_cancel_tone' };
      case 'confirm':
        return { asset: require('../tone/order_confirm_tone.m4a'), rawName: 'order_confirm_tone' };
      case 'order_update':
        return { asset: require('../tone/short_sms.mp3'), rawName: 'order_update_tone' };
      case 'rider_arrived':
        return { asset: require('../tone/galaxy-s3-sms-tone-wapking-fm-17290.mp3'), rawName: 'rider_arrived_tone' };
      default:
        return { asset: require('../tone/whats_ringtone.mp3'), rawName: 'whats_ringtone' };
    }
  }

  /**
   * Start looping sound alert and vibration for incoming orders / requests
   */
  public playIncomingOrderAlert(toneKey: AlertToneKey = 'default') {
    if (this.isSilentMode) {
      try { Vibration.vibrate(250); } catch (_) { }
      return;
    }
    if (this.isAlertPlaying && this.activeToneKey === toneKey) {
      // Already playing this exact alert tone — do not overlap or restart
      return;
    }
    const gen = ++this.playGeneration;
    this.activeToneKey = toneKey;
    if (this.isAlertPlaying && this.activeSound) {
      // Stop any existing sound first so two tones NEVER play simultaneously
      this.stopSoundOnly();
      if (this.replayTimer) {
        clearInterval(this.replayTimer);
        this.replayTimer = null;
      }
    }
    this.isAlertPlaying = true;

    // 1. Continuous pulsing vibration
    try {
      if (Platform.OS === 'android') {
        Vibration.vibrate([0, 1000, 800, 1000, 800, 1000], true);
      } else {
        Vibration.vibrate([1000, 1000], true);
      }
    } catch (e) {
      console.warn('[SoundService] Vibration error:', e);
    }

    // 2. Play continuous looping audio sound
    if (!Sound) {
      console.log('[SoundService] react-native-sound not available, vibration active');
      return;
    }

    try {
      this.stopSoundOnly();

      const playInstance = (soundInstance: any) => {
        if (!soundInstance) return;
        if (!this.isAlertPlaying || gen !== this.playGeneration) {
          try { soundInstance.release(); } catch (_) { }
          return;
        }
        this.stopSoundOnly();
        this.activeSound = soundInstance;

        const startLoop = () => {
          if (!this.isAlertPlaying || gen !== this.playGeneration || this.activeSound !== soundInstance) return;
          try {
            if (soundInstance.setSpeakerphoneOn) {
              soundInstance.setSpeakerphoneOn(true);
            }
            soundInstance.setNumberOfLoops(-1); // Infinite loop until stopped
            soundInstance.setVolume(this.alertVolume);
            soundInstance.play((success: boolean) => {
              if (!this.isAlertPlaying || this.activeSound !== soundInstance) return;
              if (!success) {
                console.warn('[SoundService] Audio playback did not succeed, retrying...');
              }
              try {
                soundInstance.setCurrentTime(0);
              } catch (_) { }
              setTimeout(() => {
                startLoop();
              }, 250);
            });
          } catch (playErr) {
            console.warn('[SoundService] playInstance error:', playErr);
          }
        };

        startLoop();

        if (this.replayTimer) {
          clearInterval(this.replayTimer);
          this.replayTimer = null;
        }
        this.replayTimer = setInterval(() => {
          if (!this.isAlertPlaying || !this.activeSound) {
            if (this.replayTimer) {
              clearInterval(this.replayTimer);
              this.replayTimer = null;
            }
            return;
          }
          try {
            if (typeof this.activeSound.isPlaying === 'function' && !this.activeSound.isPlaying()) {
              try { this.activeSound.setCurrentTime(0); } catch (_) { }
              startLoop();
            }
          } catch (_) { }
        }, 3500);

        console.log('🔊 [SoundService] Ringtone started successfully in continuous loop');
      };

      const tryRawResource = () => {
        try {
          // On Android res/raw, file names are identifiers without extension
          const rawSound = new Sound('whats_ringtone', Sound.MAIN_BUNDLE, (rawErr: any) => {
            if (!rawErr && rawSound) {
              playInstance(rawSound);
              return;
            }
            console.log('[SoundService] whats_ringtone raw failed, trying tone:', rawErr);
            const toneSound = new Sound('tone', Sound.MAIN_BUNDLE, (tErr: any) => {
              if (!tErr && toneSound) {
                playInstance(toneSound);
                return;
              }
              console.log('[SoundService] tone raw failed, trying with extension:', tErr);
              const extSound = new Sound('whats_ringtone.mp3', Sound.MAIN_BUNDLE, (extErr: any) => {
                if (!extErr && extSound) {
                  playInstance(extSound);
                  return;
                }
                console.log('[SoundService] extSound failed, trying asset require:', extErr);
                tryAssetRequire();
              });
            });
          });
        } catch (rErr) {
          tryAssetRequire();
        }
      };

      const tryAssetRequire = () => {
        try {
          const assetSound = new Sound(require('../tone/whats_ringtone.mp3'), (assetErr: any) => {
            if (!assetErr && assetSound) {
              playInstance(assetSound);
              return;
            }
            try {
              const bannerSound = new Sound(require('../banner/tone.mp3'), (bErr: any) => {
                if (!bErr && bannerSound) {
                  playInstance(bannerSound);
                } else {
                  console.warn('[SoundService] All sound loading attempts failed:', bErr);
                }
              });
            } catch (bCatch) {
              console.warn('[SoundService] bannerSound catch:', bCatch);
            }
          });
        } catch (aCatch) {
          console.warn('[SoundService] assetSound catch:', aCatch);
        }
      };

      const tryCustomTone = () => {
        try {
          const { asset, rawName } = this.getToneAssetAndRaw(toneKey);
          // 1. Prefer bundled Android res/raw resource first for instant offline playback
          if (Platform.OS === 'android') {
            const rawCustom = new Sound(rawName, Sound.MAIN_BUNDLE, (rErr: any) => {
              if (!rErr && rawCustom) {
                playInstance(rawCustom);
                return;
              }
              const resolved = Image.resolveAssetSource(asset);
              const resolvedUri = resolved?.uri;
              if (resolvedUri && typeof resolvedUri === 'string' && /^(https?:|file:|asset:)/.test(resolvedUri)) {
                const uriSound = new Sound(resolvedUri, '', (uErr: any) => {
                  if (!uErr && uriSound) {
                    playInstance(uriSound);
                    return;
                  }
                  tryRawResource();
                });
              } else {
                tryRawResource();
              }
            });
            return;
          }
          const resolved = Image.resolveAssetSource(asset);
          const resolvedUri = resolved?.uri;
          if (resolvedUri && typeof resolvedUri === 'string' && /^(https?:|file:|asset:)/.test(resolvedUri)) {
            const uriSound = new Sound(resolvedUri, '', (uErr: any) => {
              if (!uErr && uriSound) {
                playInstance(uriSound);
                return;
              }
              tryRawResource();
            });
            return;
          }
          tryRawResource();
        } catch (dCatch) {
          console.warn(`[SoundService] ${toneKey} tone catch:`, dCatch);
          tryRawResource();
        }
      };

      if (toneKey !== 'default') {
        tryCustomTone();
      } else if (Platform.OS === 'android') {
        tryRawResource();
      } else {
        tryAssetRequire();
      }
    } catch (e) {
      console.warn('[SoundService] Exception while playing incoming order sound:', e);
    }
  }

  /**
   * Stop incoming order sound alert and cancel vibration
   */
  public stopIncomingOrderAlert() {
    this.playGeneration++;
    this.activeToneKey = '';
    this.isAlertPlaying = false;
    try {
      Vibration.cancel();
    } catch (e) { }
    this.stopSoundOnly();
  }

  private stopSoundOnly() {
    if (this.replayTimer) {
      clearInterval(this.replayTimer);
      this.replayTimer = null;
    }
    if (this.activeSound) {
      try {
        const soundToStop = this.activeSound;
        this.activeSound = null;
        soundToStop.stop(() => {
          try {
            soundToStop.release();
          } catch (e) { }
        });
      } catch (e) {
        try {
          this.activeSound?.release();
        } catch (relErr) { }
        this.activeSound = null;
      }
    }
  }

  /**
   * Play a crisp 2-3 second event alert tune for any order state transition.
   * Stops an ongoing loop only if explicitly requested or on cancellation.
   */
  public playEventTune(
    toneKey: AlertToneKey = 'order_update',
    opts?: { durationMs?: number; stopActiveLoop?: boolean }
  ) {
    const durationMs = opts?.durationMs ?? 2800;
    if (opts?.stopActiveLoop || toneKey === 'cancel') {
      this.stopIncomingOrderAlert();
    }
    if (this.isSilentMode || !Sound) {
      try { Vibration.vibrate(250); } catch (_) { }
      return;
    }
    try { Vibration.vibrate(250); } catch (_) { }
    try {
      const { asset, rawName } = this.getToneAssetAndRaw(toneKey);
      const playOnce = (s: any) => {
        try {
          if (s.setSpeakerphoneOn) s.setSpeakerphoneOn(true);
          s.setNumberOfLoops(0);
          s.setVolume(this.alertVolume);
          const capTimer = setTimeout(() => {
            try { s.stop(() => s.release()); } catch (_) { }
          }, durationMs);
          s.play(() => {
            clearTimeout(capTimer);
            try { s.release(); } catch (_) { }
          });
        } catch (_) { }
      };

      if (Platform.OS === 'android') {
        const sRaw = new Sound(rawName, Sound.MAIN_BUNDLE, (rErr: any) => {
          if (!rErr && sRaw) return playOnce(sRaw);
          const resolved = Image.resolveAssetSource(asset);
          const resolvedUri = resolved?.uri;
          if (resolvedUri && typeof resolvedUri === 'string' && /^(https?:|file:|asset:)/.test(resolvedUri)) {
            const sUri = new Sound(resolvedUri, '', (uErr: any) => {
              if (!uErr && sUri) return playOnce(sUri);
            });
          }
        });
        return;
      }

      const resolved = Image.resolveAssetSource(asset);
      const resolvedUri = resolved?.uri;
      if (resolvedUri && typeof resolvedUri === 'string' && /^(https?:|file:|asset:)/.test(resolvedUri)) {
        const sUri = new Sound(resolvedUri, '', (uErr: any) => {
          if (!uErr && sUri) return playOnce(sUri);
          const sRaw = new Sound(rawName, Sound.MAIN_BUNDLE, (rErr: any) => {
            if (!rErr && sRaw) return playOnce(sRaw);
          });
        });
        return;
      }
      const sRaw = new Sound(rawName, Sound.MAIN_BUNDLE, (rErr: any) => {
        if (!rErr && sRaw) return playOnce(sRaw);
      });
    } catch (_) { }
  }

  /**
   * Play a single non-looping event tone (e.g. 'cancel' or 'confirm')
   */
  public playOneShotTone(toneKey: AlertToneKey) {
    this.playEventTune(toneKey, { stopActiveLoop: true });
  }

  /**
   * Play a one-shot test ringtone at the selected volume for Booking Preferences Test button
   */
  public playTestRingtone(volume = 1.0, onFinish?: () => void) {
    const safeVol = Math.max(0, Math.min(1, volume));
    try { Vibration.vibrate(250); } catch (_) { }
    if (!Sound || safeVol <= 0) {
      if (onFinish) setTimeout(onFinish, 600);
      return;
    }
    const playOneShot = (s: any) => {
      try {
        if (s.setSpeakerphoneOn) s.setSpeakerphoneOn(true);
        s.setNumberOfLoops(0);
        s.setVolume(safeVol);
        const timer = setTimeout(() => {
          try { s.stop(() => s.release()); } catch (_) { }
          if (onFinish) onFinish();
        }, 3500);
        s.play(() => {
          clearTimeout(timer);
          try { s.release(); } catch (_) { }
          if (onFinish) onFinish();
        });
      } catch (_) {
        if (onFinish) onFinish();
      }
    };
    try {
      const resolved = Image.resolveAssetSource(require('../tone/delivery_request_tone.mp3'));
      const resolvedUri = resolved?.uri;
      if (resolvedUri && typeof resolvedUri === 'string' && /^(https?:|file:|asset:)/.test(resolvedUri)) {
        const sUri = new Sound(resolvedUri, '', (uErr: any) => {
          if (!uErr && sUri) return playOneShot(sUri);
          const sRaw = new Sound('delivery_request_tone', Sound.MAIN_BUNDLE, (rErr: any) => {
            if (!rErr && sRaw) return playOneShot(sRaw);
            if (onFinish) onFinish();
          });
        });
        return;
      }
      const s1 = new Sound('delivery_request_tone', Sound.MAIN_BUNDLE, (err: any) => {
        if (!err && s1) return playOneShot(s1);
        const s2 = new Sound('whats_ringtone', Sound.MAIN_BUNDLE, (err2: any) => {
          if (!err2 && s2) return playOneShot(s2);
          if (onFinish) onFinish();
        });
      });
    } catch (_) {
      if (onFinish) onFinish();
    }
  }

  /**
   * Short notification beep
   */
  public playShortBeep() {
    try {
      Vibration.vibrate(300);
      if (Sound) {
        const beep = new Sound('whats_ringtone', Sound.MAIN_BUNDLE, (error: any) => {
          if (!error) {
            beep.setVolume(1.0);
            beep.play(() => beep.release());
          } else {
            const rawBeep = new Sound('tone', Sound.MAIN_BUNDLE, (rawErr: any) => {
              if (!rawErr) {
                rawBeep.setVolume(1.0);
                rawBeep.play(() => rawBeep.release());
              }
            });
          }
        });
      }
    } catch (e) { }
  }
}

export const SoundService = new SoundServiceManager();
export default SoundService;
