const CACHE_NAME = 'cortex-clash-static-v__BUILD_VERSION__';
const DATA_CACHE_NAME = 'cortex-clash-data-v1';

// Static assets to precache on install
const PRECACHE_ASSETS = [
  '/',
  '/index.html',
  '/manifest.json',
  '/icon.svg',
  '/favicon.ico',
  /* __PRECACHE_ASSETS__ */
];

// 1. Install event - Precache baseline static shell files
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      console.log('[ServiceWorker] Pre-caching core application shell');
      // Fetch precached assets with { cache: 'reload' } to bypass browser cache
      const precachePromises = PRECACHE_ASSETS.map((url) => {
        return fetch(new Request(url, { cache: 'reload' }))
          .then((response) => {
            if (response.ok) {
              return cache.put(url, response);
            }
            throw new Error(`Failed to fetch ${url}`);
          })
          .catch((err) => {
            console.error(`[ServiceWorker] Precache failed for ${url}:`, err);
            // Fallback: try cache without reload
            return cache.add(url);
          });
      });
      return Promise.all(precachePromises);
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

  // Exclude service worker file from intercept
  if (requestUrl.pathname === '/sw.js') {
    return;
  }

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

  // B. Handle page navigation requests using a Network-First, Cache-Fallback strategy (App Shell pattern)
  if (event.request.mode === 'navigate') {
    event.respondWith(
      fetch(event.request)
        .then((response) => {
          if (response.status === 200) {
            const responseClone = response.clone();
            caches.open(CACHE_NAME).then((cache) => {
              cache.put(event.request, responseClone);
            });
          }
          return response;
        })
        .catch(async () => {
          // If offline, serve the cached index.html
          return caches.match('/index.html') || caches.match('/');
        })
    );
    return;
  }

  // C. Handle static assets & media (Cache-First strategy with Network fallback)
  event.respondWith(
    caches.match(event.request).then((cachedResponse) => {
      if (cachedResponse) {
        return cachedResponse;
      }

      return fetch(event.request).then((response) => {
        if (!response || response.status !== 200) {
          return response;
        }

        // Cache same-origin GET requests
        if (event.request.method === 'GET' && 
            response.type === 'basic' && 
            !event.request.url.startsWith('chrome-extension')) {
          const responseToCache = response.clone();
          caches.open(CACHE_NAME).then((cache) => {
            cache.put(event.request, responseToCache);
          });
        }

        return response;
      });
    }).catch(() => {
      const acceptHeader = event.request.headers.get('Accept');
      if (acceptHeader && acceptHeader.includes('image')) {
        return caches.match('/icon.svg');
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
