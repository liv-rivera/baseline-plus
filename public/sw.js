// Shows the daily check-in reminder and opens the dashboard when it's tapped.
// It doesn't cache or intercept any pages.
self.addEventListener("push", (event) => {
  const { title = "Baseline+", body = "" } = event.data ? event.data.json() : {};
  event.waitUntil(
    self.registration.showNotification(title, {
      body,
      icon: "/icons/icon-192.png",
      badge: "/icons/badge-96.png",
      tag: "check-in-reminder", // A new one replaces yesterday's.
    }),
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  event.waitUntil(
    (async () => {
      const pages = await self.clients.matchAll({ type: "window" });
      const open = pages.find((page) => new URL(page.url).pathname === "/home");
      return open ? open.focus() : self.clients.openWindow("/home");
    })(),
  );
});
