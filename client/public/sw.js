const CACHE_NAME = 'cortex-clash-static-v1';
const DATA_CACHE_NAME = 'cortex-clash-data-v1';

// Static assets to precache on install
const PRECACHE_ASSETS = [
  '/',
  '/index.html',
  '/manifest.json',
  '/icon.svg',
  '/favicon.ico'
];

// 1. Install event - Precache baseline static shell files
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      console.log('[ServiceWorker] Pre-caching core application shell');
      return cache.addAll(PRECACHE_ASSETS);
    })
  );
  self.skipWaiting();
});

// 2. Activate event - Clean up legacy cache schemas
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keyList) => {
      return Promise.all(
        keyList.map((key) => {
          if (key !== CACHE_NAME && key !== DATA_CACHE_NAME) {
            console.log('[ServiceWorker] Removing obsolete cache:', key);
            return caches.delete(key);
          }
        })
      );
    })
  );
  self.clients.claim();
});

// 3. Fetch intercept - Implement offline-first and dynamic API caching
self.addEventListener('fetch', (event) => {
  const requestUrl = new URL(event.request.url);

  // A. Handle API requests (dynamic data) using a Network-First, Cache-Fallback strategy
  if (requestUrl.pathname.startsWith('/api/')) {
    event.respondWith(
      fetch(event.request)
        .then((response) => {
          // If response is valid, clone and write it to the data cache
          if (response.status === 200 && event.request.method === 'GET') {
            const responseClone = response.clone();
            caches.open(DATA_CACHE_NAME).then((cache) => {
              cache.put(event.request, responseClone);
            });
          }
          return response;
        })
        .catch(async () => {
          // Network failed, look up request in data cache
          const cachedResponse = await caches.match(event.request);
          if (cachedResponse) {
            console.log(`[ServiceWorker] serving offline data fallback for: ${requestUrl.pathname}`);
            return cachedResponse;
          }
          // Return offline state JSON if not cached
          return new Response(JSON.stringify({ offline: true, message: 'You are currently offline. Cached data unavailable.' }), {
            headers: { 'Content-Type': 'application/json' }
          });
        })
    );
    return;
  }

  // B. Handle static assets & page navigation (Cache-First strategy)
  event.respondWith(
    caches.match(event.request).then((cachedResponse) => {
      if (cachedResponse) {
        return cachedResponse;
      }

      // Fetch from network and write to static cache on-the-fly
      return fetch(event.request).then((response) => {
        if (!response || response.status !== 200 || response.type !== 'basic') {
          return response;
        }

        // Avoid caching POST/PUT/DELETE requests or browser extensions
        if (event.request.method === 'GET' && !event.request.url.startsWith('chrome-extension')) {
          const responseToCache = response.clone();
          caches.open(CACHE_NAME).then((cache) => {
            cache.put(event.request, responseToCache);
          });
        }

        return response;
      });
    }).catch(() => {
      // If index.html request fails (offline and not in cache), return cached index.html as fallback for React SPA
      if (event.request.mode === 'navigate') {
        return caches.match('/index.html') || caches.match('/');
      }
    })
  );
});

// 4. Push event listener - Receive web push notifications from server
self.addEventListener('push', (event) => {
  let payload = { title: 'Cortex Clash', body: 'New alert received!' };
  
  if (event.data) {
    try {
      payload = event.data.json();
    } catch (e) {
      payload = { title: 'Cortex Clash', body: event.data.text() };
    }
  }

  const options = {
    body: payload.body,
    icon: '/icon.svg',
    badge: '/icon.svg',
    data: payload.data || {},
    vibrate: [100, 50, 100],
    actions: [
      { action: 'open', title: 'View Details' }
    ]
  };

  event.waitUntil(
    self.registration.showNotification(payload.title, options)
  );
});

// 5. Notification click event listener - Redirect users to app pages
self.addEventListener('notificationclick', (event) => {
  event.notification.close();

  // Redirect path based on notification type details
  let redirectPath = '/#/dashboard';
  const data = event.notification.data || {};
  
  if (data.type === 'match_assigned' || data.type === 'match_started') {
    redirectPath = `/#/matches/${data.relatedId}`;
  } else if (data.type === 'tournament_started' || data.type === 'participant_joined') {
    redirectPath = `/#/tournaments/${data.relatedId}`;
  } else if (data.type === 'achievement_unlocked') {
    redirectPath = '/#/dashboard';
  } else if (data.type === 'team_invitation') {
    redirectPath = '/#/team';
  }

  event.waitUntil(
    clients.matchAll({ type: 'window', includeUncontrolled: true }).then((windowClients) => {
      // If a window is already open, focus it and redirect
      for (let i = 0; i < windowClients.length; i++) {
        const client = windowClients[i];
        const clientUrl = new URL(client.url);
        // If client matches scope, redirect and focus
        if ('focus' in client) {
          client.navigate(redirectPath);
          return client.focus();
        }
      }
      // Otherwise, open a new window
      if (clients.openWindow) {
        return clients.openWindow(redirectPath);
      }
    })
  );
});
