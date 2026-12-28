/*
 * The service worker of the installed app. It does two things: when there is no connection, a page
 * that cannot open is replaced with an explanation in Hebrew, and it shows the daily reminder.
 * Pages and answers of the API are never kept, because they are private and belong to whoever is
 * signed in.
 * After a change of offline.html, raise the number in the name of the cache.
 */
const CACHE = "offline-2";
const OFFLINE_PAGE = "/offline.html";

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      .then((cache) => cache.add(new Request(OFFLINE_PAGE, { cache: "reload" })))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const names = await caches.keys();
      await Promise.all(names.filter((name) => name !== CACHE).map((name) => caches.delete(name)));
      // The page is requested while the worker starts, so opening the app is not slower.
      await self.registration.navigationPreload?.enable();
      await self.clients.claim();
    })(),
  );
});

self.addEventListener("fetch", (event) => {
  if (event.request.mode !== "navigate") return;
  event.respondWith(
    (async () => {
      try {
        return (await event.preloadResponse) ?? (await fetch(event.request));
      } catch {
        return (await caches.match(OFFLINE_PAGE)) ?? Response.error();
      }
    })(),
  );
});

/** The daily reminder, sent by supabase/functions/study-reminder. */
self.addEventListener("push", (event) => {
  let message = {};
  try {
    message = event.data?.json() ?? {};
  } catch {
    // An iPhone stops the reminders of an app that shows nothing, so something is always shown.
  }
  event.waitUntil(
    self.registration.showNotification(message.title ?? "הגיע הזמן ללמוד", {
      body: message.body,
      lang: "he",
      dir: "rtl",
      icon: "/icons/icon-192.png",
      // A reminder that was not opened is replaced by the next one.
      tag: "study-reminder",
      renotify: true,
    }),
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  event.waitUntil(
    (async () => {
      const [open] = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
      // An open app comes back where it was, which may be the middle of a lesson.
      if (open) await open.focus();
      else await self.clients.openWindow("/");
    })(),
  );
});
