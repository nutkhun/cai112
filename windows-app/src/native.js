// Blackhole Timer — phone and tablet glue (Capacitor). Schedules the time's-up alarm and the
// reminders as system notifications, so they still go off when the app is in the background,
// closed, or the phone is locked. Does nothing in the desktop app or a plain browser.
(() => {
  'use strict';

  const cap = window.Capacitor;
  if (!cap || !cap.isNativePlatform || !cap.isNativePlatform()) return;

  const plugin = (name) => (cap.Plugins && cap.Plugins[name]) || cap.registerPlugin(name);
  const notifications = plugin('LocalNotifications');
  const app = plugin('App');
  const platform = cap.getPlatform();

  let active = true;
  const isForeground = () => active && document.visibilityState === 'visible';
  const foregroundListeners = [];
  const cameForward = () => {
    if (!isForeground()) return;
    notifications.removeAllDelivered().catch(() => {});
    foregroundListeners.forEach((fn) => fn());
  };
  try {
    app.addListener('appStateChange', ({ isActive }) => { active = isActive; cameForward(); });
  } catch { /* the App plugin is optional */ }
  document.addEventListener('visibilitychange', cameForward);

  /** Asks for permission to show notifications (once; the system remembers the answer). */
  async function prepare() {
    try {
      const status = await notifications.checkPermissions();
      if (status.display !== 'granted') await notifications.requestPermissions();
    } catch (error) {
      console.warn('Notification permission', error);
    }
  }

  // Android: the sound belongs to the notification channel, so each sound has its own
  // channel (created when first used). The sounds live in res/raw (see scripts/make-sounds.mjs).
  const channels = new Set();
  async function channelFor(kind, tone) {
    const id = `${kind}_${tone.toLowerCase()}`;
    if (!channels.has(id)) {
      await notifications.createChannel({
        id,
        name: kind === 'alarm' ? `Time's up (${tone})` : `Reminders (${tone})`,
        description: kind === 'alarm' ? 'When a countdown finishes' : 'Minutes left before a countdown finishes',
        importance: kind === 'alarm' ? 5 : 4,
        visibility: 1,
        vibration: true,
        sound: `${id}.wav`,
      });
      channels.add(id);
    }
    return id;
  }

  let lastKey = null;
  let queue = Promise.resolve();

  /**
   * Makes the scheduled notifications match `list`: [{ id, at, title, body, kind, tone }].
   * Only while the app is in front — nothing changes while it is away, and whatever was
   * scheduled when it left keeps going off.
   */
  function schedule(list) {
    if (!isForeground()) return;
    const key = JSON.stringify(list);
    if (key === lastKey) return;
    lastKey = key;
    queue = queue.then(() => apply(list)).catch((error) => {
      console.warn('Could not schedule notifications', error);
      lastKey = null;  // try again on the next change
    });
  }

  async function apply(list) {
    const { notifications: pending } = await notifications.getPending();
    if (pending.length) await notifications.cancel({ notifications: pending.map((n) => ({ id: n.id })) });
    if (!list.length) return;
    const items = [];
    for (const n of list) {
      const item = {
        id: n.id,
        title: n.title,
        body: n.body,
        schedule: { at: new Date(n.at), allowWhileIdle: true },
      };
      if (platform === 'android') item.channelId = await channelFor(n.kind, n.tone);
      items.push(item);
    }
    await notifications.schedule({ notifications: items });
  }

  window.NativeAlerts = {
    platform,
    prepare,
    schedule,
    isForeground,
    onForeground: (fn) => foregroundListeners.push(fn),
    openWebsite: (url) => { window.location.href = url; },  // opens in the system browser
  };
})();
