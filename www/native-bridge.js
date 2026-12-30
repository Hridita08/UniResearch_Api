(function () {
  function getPlugins() {
    return (window.Capacitor && window.Capacitor.Plugins) ? window.Capacitor.Plugins : {};
  }

  window.URNative = {
    isNative: function () {
      return Boolean(window.Capacitor && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform());
    },

    verifyBiometric: async function (reason) {
      const { NativeBiometric } = getPlugins();
      if (!NativeBiometric) {
        throw new Error('Biometric plugin not initialized on this device.');
      }
      const avail = await NativeBiometric.isAvailable();
      if (!avail || !avail.isAvailable) {
        throw new Error('Fingerprint or Biometric unlock is not set up on this phone.');
      }
      await NativeBiometric.verifyIdentity({
        reason: reason || 'Verify your identity for UniResearch BD',
        title: 'UniResearch BD Security',
        subtitle: 'Fingerprint / Biometric Authentication',
        description: 'Confirm your fingerprint to access your university portal.',
      });
      return true;
    },

    enableNotifications: async function () {
      const { LocalNotifications, PushNotifications } = getPlugins();
      let statusMsg = 'Enabled';

      if (LocalNotifications) {
        const perm = await LocalNotifications.requestPermissions();
        if (perm.display !== 'granted') {
          throw new Error('Notification permission was not granted.');
        }
        await LocalNotifications.schedule({
          notifications: [
            {
              title: 'UniResearch BD Notifications Active',
              body: 'You will receive alerts for thesis approvals, password codes, and university passes.',
              id: Math.floor(Date.now() % 100000),
              schedule: { at: new Date(Date.now() + 800) },
            },
          ],
        });
        statusMsg = 'Local + Push Alerts Active';
      }

      if (PushNotifications) {
        try {
          const pushPerm = await PushNotifications.requestPermissions();
          if (pushPerm.receive === 'granted') {
            await PushNotifications.register();
          }
        } catch (_) {
          // Firebase google-services.json optional for local notifications
        }
      }

      return statusMsg;
    },

    capturePhoto: async function () {
      const { Camera } = getPlugins();
      if (!Camera) {
        throw new Error('Camera plugin not available on this device.');
      }
      const photo = await Camera.getPhoto({
        quality: 80,
        allowEditing: false,
        resultType: 'dataUrl',
        source: 'PROMPT',
      });
      return photo && photo.dataUrl ? photo.dataUrl : null;
    },
  };
})();
