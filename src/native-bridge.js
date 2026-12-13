import { Filesystem, Directory } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';
import { AppUpdate, AppUpdateAvailability, FlexibleUpdateInstallStatus } from '@capawesome/capacitor-app-update';
import { LiveUpdate } from '@capawesome/capacitor-live-update';

const liveUpdateReady = window.Capacitor?.isNativePlatform?.()
  ? LiveUpdate.ready().catch(error => {
      console.warn('SIS live-update readiness check failed:', error);
      return null;
    })
  : Promise.resolve(null);

window.SchoolNative = {
  Filesystem,
  Directory,
  Share,
  AppUpdate,
  AppUpdateAvailability,
  FlexibleUpdateInstallStatus,
  LiveUpdate,
  liveUpdateReady
};
